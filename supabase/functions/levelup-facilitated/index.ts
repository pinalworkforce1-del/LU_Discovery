import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

import {CLASSIC_MARKER, ClassicError, applyOperation, canonicalPayload, changeRow, journey, mergeLinked, pendingLink, publicProgress, snapshot, summaryPayload} from "./classic-discovery.ts";

import {isDistrict,DISTRICT_MARKER,pendingDistrict,districtJourney,districtMerge,districtMergeLinked,districtPayload,districtResult} from "./districts/adapter.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, x-client-info, apikey, x-levelup-staff-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });

function normalizeEmail(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}
function cleanName(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, " ").slice(0, 100);
}
function cleanRoom(value: unknown) {
  return String(value ?? "").toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 32);
}
function cleanModule(value: unknown) {
  return String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9-_]/g, "").slice(0, 80);
}
function cleanCounty(value: unknown) {
  const v = String(value ?? "").trim();
  return ["Pinal","Northern","UFO - Eastern New Mexico"].includes(v) ? v : null;
}
function randomCode(groups = 2) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(groups * 4));
  const parts:string[] = [];
  for (let g = 0; g < groups; g++) {
    let s = "";
    for (let i = 0; i < 4; i++) s += alphabet[bytes[g * 4 + i] % alphabet.length];
    parts.push(s);
  }
  return parts.join("-");
}
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}
async function sha256(value:string) {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
}
function validEmail(email:string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 320;
}
async function ensureSession(room:string) {
  const now = new Date().toISOString();
  const { data: existing, error: findError } = await db.from("facilitated_sessions").select("id,status").eq("room_code", room).maybeSingle();
  if (findError) throw findError;
  if (existing) {
    const { error } = await db.from("facilitated_sessions").update({ last_active_at: now, updated_at: now, status: "active", ended_at: null }).eq("id", existing.id);
    if (error) throw error;
    return existing.id as string;
  }
  const { data, error } = await db.from("facilitated_sessions").insert({ room_code: room, status: "active", last_active_at: now }).select("id").single();
  if (error) throw error;
  return data.id as string;
}
async function authenticate(token:unknown) {
  const raw = String(token ?? "").trim();
  if (!raw) return null;
  const hash = await sha256(raw);
  const { data, error } = await db.from("facilitated_access_tokens")
    .select("id,participant_id,revoked_at")
    .eq("token_hash", hash).maybeSingle();
  if (error || !data || data.revoked_at) return null;
  await db.from("facilitated_access_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return { participantId: data.participant_id as string };
}
async function attachToSession(participantId:string, room:string) {
  const sessionId = await ensureSession(room);
  const now = new Date().toISOString();
  const { error } = await db.from("facilitated_session_participants").upsert({
    session_id: sessionId, participant_id: participantId, last_seen_at: now
  }, { onConflict: "session_id,participant_id" });
  if (error) throw error;
  await db.from("facilitated_participants").update({ last_seen_at: now, updated_at: now }).eq("id", participantId);
  return sessionId;
}
async function profile(participantId:string) {
  const { data, error } = await db.from("facilitated_participants")
    .select("id,display_name,email,county,auth_user_id,created_at,last_seen_at")
    .eq("id", participantId).single();
  if (error) throw error;
  return data;
}

async function authenticateStaffToken(rawToken:string) {
  const token=String(rawToken||"").trim();
  if(!token) return null;
  const tokenHash=await sha256(token);
  const now=new Date().toISOString();
  const {data:row,error}=await db.from("levelup_staff_sessions")
    .select("id,staff_id,expires_at,revoked_at")
    .eq("token_hash",tokenHash).maybeSingle();
  if(error||!row||row.revoked_at||!row.expires_at||row.expires_at<=now) return null;
  const {data:p,error:pError}=await db.from("levelup_staff_directory")
    .select("id,profile_user_id,email_normalized,display_name,role,enabled,county_scope")
    .eq("id",row.staff_id).maybeSingle();
  if(pError||!p||!p.enabled||!["coach","admin"].includes(p.role)) return null;
  await db.from("levelup_staff_sessions").update({last_used_at:now}).eq("id",row.id);
  return {user_id:p.profile_user_id,email:p.email_normalized,display_name:p.display_name,role:p.role,county_scope:p.county_scope,staff_id:p.id};
}
async function requireCoach(req:Request) {
  const staffToken=req.headers.get("X-Levelup-Staff-Token")||"";
  if(staffToken){
    const staff=await authenticateStaffToken(staffToken);
    if(staff)return staff;
  }
  const jwt=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"").trim();
  if(!jwt)return null;
  const {data:userData,error:userError}=await db.auth.getUser(jwt);
  if(userError||!userData?.user?.id||!userData.user.email)return null;
  const {data:p,error:pError}=await db.from("profiles")
    .select("user_id,email,display_name,role").eq("user_id",userData.user.id).maybeSingle();
  if(pError||!p||!["coach","admin"].includes(p.role))return null;
  const {data:staff,error:sErr}=await db.from("levelup_staff_directory")
    .select("email_normalized,display_name,profile_user_id,role,county_scope,enabled")
    .eq("email_normalized",normalizeEmail(userData.user.email)).maybeSingle();
  if(sErr)return null;
  if(staff){
    if(!staff.enabled||!["coach","admin"].includes(staff.role))return null;
    if(staff.profile_user_id&&staff.profile_user_id!==userData.user.id)return null;
    if(normalizeEmail(p.email)!==normalizeEmail(staff.email_normalized))return null;
    return {user_id:p.user_id,email:staff.email_normalized,display_name:staff.display_name,role:staff.role,county_scope:staff.county_scope};
  }
  return {...p,county_scope:null};
}
const STAFF_AREAS=["Pinal","Northern","UFO - Eastern New Mexico"];
function parseStaffScope(input:unknown):string|null|undefined{
  if(input===null||input===""||input==="all")return null;
  const scope=String(input??"").trim();
  return STAFF_AREAS.includes(scope)?scope:undefined;
}
async function requireAdmin(req:Request,body:any){
  const token=String(body.staff_token??req.headers.get("X-Levelup-Staff-Token")??"");
  let admin=await authenticateStaffToken(token);
  if(admin?.role==="admin")return admin;
  const jwt=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"").trim();
  if(!jwt)return null;
  const {data:userData,error:userError}=await db.auth.getUser(jwt);
  if(userError||!userData?.user?.id||!userData.user.email)return null;
  const {data:p}=await db.from("profiles").select("user_id,email,role").eq("user_id",userData.user.id).maybeSingle();
  const {data:staff}=await db.from("levelup_staff_directory")
    .select("id,email_normalized,profile_user_id,role,county_scope,enabled")
    .eq("profile_user_id",userData.user.id).maybeSingle();
  if(p?.role!=="admin"||staff?.role!=="admin"||staff.enabled!==true)return null;
  if(normalizeEmail(p.email)!==normalizeEmail(staff.email_normalized)||normalizeEmail(userData.user.email)!==normalizeEmail(staff.email_normalized))return null;
  return {user_id:userData.user.id,email:staff.email_normalized,role:"admin",county_scope:staff.county_scope};
}
async function participantCounty(personKey:string):Promise<string|null>{
  if(/^auth:[0-9a-fA-F-]{36}$/.test(personKey)){
    const userId=personKey.slice(5);
    const {data:p,error:e}=await db.from("profiles").select("county").eq("user_id",userId).maybeSingle();
    if(e)throw e;
    if(p?.county)return p.county;
    const {data:f,error:fErr}=await db.from("facilitated_participants").select("county").eq("auth_user_id",userId).limit(1);
    if(fErr)throw fErr;
    return f?.[0]?.county||null;
  }
  if(/^fac:[0-9a-fA-F-]{36}$/.test(personKey)){
    const {data:p,error:e}=await db.from("facilitated_participants").select("county").eq("id",personKey.slice(4)).maybeSingle();
    if(e)throw e;
    return p?.county||null;
  }
  return null;
}
async function withinStaffScope(coach:any,personKey:string){
  if(!coach.county_scope)return true;
  return (await participantCounty(personKey))===coach.county_scope;
}
function safeProgress(row:any, delivery_mode:string) {
  return {
    module_id: row.module_id,
    delivery_mode,
    xp: Number(row.xp || 0),
    is_complete: Boolean(row.is_complete),
    started_at: row.started_at || null,
    completed_at: row.completed_at || null,
    updated_at: row.updated_at || null
  };
}

function pick(obj:any, path:string, fallback:any=null){
  try{return path.split(".").reduce((v,k)=>v?.[k],obj) ?? fallback}catch{return fallback}
}
function compact(value:any){
  if(Array.isArray(value)) return value.filter(v=>v!==null&&v!==undefined&&v!=="");
  if(value && typeof value==="object"){
    const out:any={}; for(const [k,v] of Object.entries(value)){ if(v!==null&&v!==undefined&&v!=="" && (!Array.isArray(v)||v.length)) out[k]=v; }
    return out;
  }
  return value;
}
function discoveryInterests(state:any){
  const interest=state?.interest;
  if(!interest||typeof interest!=="object")return null;
  const labels:any={R:"Realistic",I:"Investigative",A:"Artistic",S:"Social",E:"Enterprising",C:"Conventional"};
  const answers=interest.answers||{};
  if(interest.complete===true&&Array.from({length:30},(_,i)=>answers[i+1]).every(v=>Number.isInteger(v)&&v>=1&&v<=5)){
    const scores:any={R:0,I:0,A:0,S:0,E:0,C:0};
    for(let i=0;i<30;i++)scores["RIASEC"[i%6]]+=answers[i+1]-1;
    const top=Object.keys(scores).sort((a,b)=>scores[b]-scores[a]||a.localeCompare(b)).slice(0,3);
    return {status:"Completed",top_interest_areas:top.map(k=>labels[k]),scores_out_of_20:Object.fromEntries(Object.entries(scores).map(([k,v])=>[labels[k],v]))};
  }
  return interest.deferred===true?{status:"Deferred for now"}:Object.keys(answers).length?{status:"In progress"}:null;
}
function curateSelfPaced(moduleId:string,state:any){
  const s=state||{};
  if(moduleId==="discovery") return compact({
    strengths:compact({
      proudest_strength:pick(s,"answers.strengths.proudest_strength"),
      most_like_me:pick(s,"answers.strengths.most_like_me"),
      growth_skill:pick(s,"answers.strengths.growth_skill"),
      strength_setting:pick(s,"answers.strengths.strength_setting")
    }),
    values:compact({
      guiding_stars:pick(s,"answers.values.guiding_stars"),
      brightest_star:pick(s,"answers.values.brightest_star")
    }),
    purpose:compact({
      purpose_statement:pick(s,"answers.purpose.purpose_statement"),
      five_years:pick(s,"answers.purpose.five_years"),
      keep_going:pick(s,"answers.purpose.keep_going")
    }),
    support:compact({
      challenges:pick(s,"answers.support.challenges"),
      biggest_difference:pick(s,"answers.support.biggest_difference")
    }),
    career_interests:discoveryInterests(s),
    next_step:compact({
      goal:pick(s,"answers.nextQuest.goal"),
      goal_reason:pick(s,"answers.nextQuest.goal_reason")
    })
  });
  if(moduleId==="resume-district") return compact({
    experience_source:pick(s,"answers.experienceSource"),
    experience_skills:pick(s,"answers.experienceSkills"),
    created_resume:pick(s,"answers.createdResume"),
    next_action:pick(s,"answers.nextAction"),
    support_requested:pick(s,"answers.support"),
    skill_reflections:pick(s,"answers.skillReflections")
  });
  if(moduleId==="confidence-checkpoint") return compact({
    confidence:pick(s,"answers.confidence"),
    preparation_practice:pick(s,"answers.practice"),
    support_needs:pick(s,"answers.needs"),
    habit_goal:pick(s,"answers.habitGoal"),
    readiness_habits:pick(s,"answers.scanHabits")
  });
  if(moduleId==="interview-arena") return compact({
    confidence:pick(s,"reflection.confidence"),
    strength:pick(s,"reflection.strength"),
    next_step:pick(s,"reflection.next"),
    coach_help:pick(s,"reflection.coach"),
    follow_up_practice:pick(s,"answers.follow")
  });
  if(moduleId==="first-day-challenge") return compact({
    first_day:compact({
      xp:pick(s,"xp",0),
      completed_activities:Array.isArray(s.completed)?s.completed:pick(s,"completed",[]),
      reflection:pick(s,"answers.reflection")
    })
  });
  if(moduleId==="money-moves") return compact({
    starting_point:pick(s,"startingPoint"),
    spending_pressures:pick(s,"triggers"),
    habit_to_leave:pick(s,"leaveHabit"),
    habit_to_build:pick(s,"buildHabit"),
    commitments:pick(s,"commitments"),
    money_move:pick(s,"moneyMove"),
    note:"Personal wage and savings calculations are intentionally not shown in Coach View."
  });
  if(moduleId==="shadow-passage") return compact({
    completed:Array.isArray(s.completed)?s.completed:pick(s,"finished",false),
    explored:pick(s,"explored")
  });
  return {};
}
function firstDayLabel(id:string){
  const labels:any={
    loadoutPlan:"Preparation plan",route:"Arrival planning",punctuality:"Punctuality",orientation:"Orientation",
    team:"Team connection",connections:"Professional relationships",rush:"Working under pressure",help:"Asking for help",
    teamwork:"Teamwork",customer:"Customer service",initiative:"Initiative",gossip:"Workplace trust",feedback:"Receiving feedback",
    growth:"Growth mindset",clocktower:"Time planning",missedShiftRecovery:"Recovery after a missed shift",
    lateRecovery:"Recovery after lateness",reflection:"First-day reflection"
  }; return labels[id]||null;
}
function summarizeFirst30(state:any){
  const s=state||{},history=Array.isArray(s.history)?s.history:[],stats=s.stats&&typeof s.stats==="object"?s.stats:{};
  const positive:any={Time:0,Energy:0,Money:0,Reliability:0,Support:0},pressure:any={Time:0,Energy:0,Money:0,Reliability:0,Support:0};
  for(const h of history) for(const [k,v] of Object.entries(h?.impact||{})){
    const n=Number(v)||0;if(n>0)positive[k]=(positive[k]||0)+n;if(n<0)pressure[k]=(pressure[k]||0)+Math.abs(n);
  }
  const rank=(obj:any)=>Object.entries(obj).sort((a:any,b:any)=>Number(b[1])-Number(a[1]));
  const protectedRank=rank(positive).filter((x:any)=>Number(x[1])>0),pressureRank=rank(pressure).filter((x:any)=>Number(x[1])>0);
  const top=protectedRank.slice(0,2).map((x:any)=>x[0]),pressed=pressureRank.slice(0,2).map((x:any)=>x[0]);
  const topText=top.length?top.join(" and "):"available resources",pressureText=pressed.length?pressed.join(" and "):"no single resource";
  return compact({
    status:s.complete?"Complete":history.length?"In progress":"Not started",
    completed_checkpoints:history.length,
    top_protections:top,
    pressure_points:pressed,
    final_resources:stats,
    analysis:"In these simulations, the participant's decisions most often protected "+topText+". The biggest tradeoffs showed up around "+pressureText+". This is a coaching snapshot of the choices made when priorities competed, not a grade or personality label.",
    coaching_prompt:top.length?"What helps you keep protecting "+String(top[0]).toLowerCase()+" without letting "+String(pressed[0]||"another priority").toLowerCase()+" run too low?":"Which resource do you want to protect more intentionally during your next month of work?",
    decision_highlights:history.map((h:any)=>compact({day:h.day,title:h.title,choice:h.choice,why:h.why,outcome:h.outcome,impact:h.impact}))
  });
}
function combineFirstDayAndFirst30(fdcState:any,first30State:any){
  const completed=Array.isArray(fdcState?.completed)?fdcState.completed:[],areas=completed.map((x:any)=>firstDayLabel(String(x))).filter(Boolean);
  const first30=summarizeFirst30(first30State);
  return compact({
    first_day:compact({
      xp:Number(fdcState?.xp||0),
      completed_count:completed.length,
      readiness_areas:[...new Set(areas)],
      reflection:fdcState?.answers?.reflection||null
    }),
    first30,
    combined_analysis:areas.length
      ?"The First Day Challenge built practice around "+areas.slice(0,4).join(", ")+(areas.length>4?", and other first-day skills.":".")+" The First 30 then shows how those skills were balanced against real-world pressures."
      :"The First 30 shows how the participant balanced workplace reliability, support, time, energy, and money across realistic early-employment decisions."
  });
}

async function mirrorFacilitatedRowToAuthenticated(participantId:string,userId:string,moduleId:string,row:any){
  if(!userId || !moduleId || !row) return;
  if(isDistrict(moduleId)){
    await changeRow(db,"module_progress","user_id",userId,prior=>{
      if(pendingDistrict(row))return districtPayload(moduleId,prior,districtMergeLinked(moduleId,prior,row));
      return summaryPayload(prior,row,undefined,prior?.journey_state||{});
    },moduleId);
    if(pendingDistrict(row)&&row.updated_at){
      const {error}=await db.from("facilitated_progress").update({journey_state:{...row.journey_state,_districtLinked:true},updated_at:new Date(Math.max(Date.now(),Date.parse(row.updated_at)+1)).toISOString()}).eq("participant_id",participantId).eq("module_id",moduleId).eq("updated_at",row.updated_at);
      if(error)throw error;
    }
    return;
  }
  if(moduleId==="discovery"){
    await changeRow(db,"module_progress","user_id",userId,prior=>{
      if(pendingLink(row))return canonicalPayload(prior,mergeLinked(prior,row));
      return summaryPayload(prior,row,undefined,prior?.journey_state||{});
    });
    // Mark only the exact source revision that was merged. New unlinked writes remain eligible.
    if(pendingLink(row)&&row.updated_at){
      const {error}=await db.from("facilitated_progress").update({journey_state:{...row.journey_state,_classicLinked:true},updated_at:new Date(Math.max(Date.now(),Date.parse(row.updated_at)+1)).toISOString()}).eq("participant_id",participantId).eq("module_id","discovery").eq("updated_at",row.updated_at);
      if(error)throw error;
    }
    return;
  }
  const {data:prior,error:priorError}=await db.from("module_progress")
    .select("journey_state,xp,is_complete,started_at,completed_at")
    .eq("user_id",userId).eq("module_id",moduleId).maybeSingle();
  if(priorError) throw priorError;
  const now=new Date().toISOString();
  const payload={
    user_id:userId,
    module_id:moduleId,
    journey_state:prior?.journey_state && typeof prior.journey_state==="object" ? prior.journey_state : {},
    xp:Math.max(Number(prior?.xp||0),Number(row.xp||0)),
    is_complete:Boolean(prior?.is_complete||row.is_complete),
    started_at:prior?.started_at||row.started_at||now,
    completed_at:prior?.completed_at||(row.is_complete?(row.completed_at||now):null),
    updated_at:now
  };
  const {error}=await db.from("module_progress").upsert(payload,{onConflict:"user_id,module_id"});
  if(error) throw error;
}
async function mirrorAllFacilitatedProgress(participantId:string,userId:string){
  const {data:rows,error}=await db.from("facilitated_progress")
    .select("module_id,journey_state,xp,is_complete,started_at,completed_at,updated_at")
    .eq("participant_id",participantId);
  if(error) throw error;
  for(const row of rows||[]) await mirrorFacilitatedRowToAuthenticated(participantId,userId,row.module_id,row);
}

async function coachDetail(personKey:string,moduleId:string){
  if(personKey.startsWith("auth:")){
    const userId=personKey.slice(5);
    const {data:profile,error:pErr}=await db.from("profiles").select("user_id,email,display_name,county,role").eq("user_id",userId).single();
    if(pErr) throw pErr;
    const {data:row,error:rErr}=await db.from("module_progress").select("module_id,xp,is_complete,started_at,completed_at,updated_at,journey_state").eq("user_id",userId).eq("module_id",moduleId).maybeSingle();
    if(rErr) throw rErr;
    let first30Row:any=null;
    if(moduleId==="first-day-challenge"){
      const {data:f30,error:f30Err}=await db.from("module_progress").select("module_id,xp,is_complete,started_at,completed_at,updated_at,journey_state").eq("user_id",userId).eq("module_id","first30").maybeSingle();
      if(f30Err) throw f30Err; first30Row=f30;
    }
    let facilitated:any=null,insights:any[]=[];
    const {data:fp}=await db.from("facilitated_participants").select("id").eq("auth_user_id",userId).maybeSingle();
    if(fp?.id){
      const {data:frow}=await db.from("facilitated_progress").select("module_id,xp,is_complete,started_at,completed_at,updated_at").eq("participant_id",fp.id).eq("module_id",moduleId).maybeSingle();
      facilitated=frow?safeProgress(frow,"facilitated"):null;
      const {data:ins}=await db.from("facilitated_insights").select("insight_key,insight_type,insight_value,updated_at").eq("participant_id",fp.id).eq("module_id",moduleId).eq("share_scope","coach");
      insights=ins||[];
    }
    const coachingView=row
      ?(moduleId==="first-day-challenge"
        ?combineFirstDayAndFirst30(row.journey_state,first30Row?.journey_state||{})
        :curateSelfPaced(moduleId,row.journey_state))
      :null;
    return {profile,self_paced:row?{...safeProgress(row,"self_paced"),coaching_view:coachingView}:null,facilitated,coach_insights:insights};
  }
  if(personKey.startsWith("fac:")){
    const pid=personKey.slice(4);
    const {data:profile,error:pErr}=await db.from("facilitated_participants").select("id,email,display_name,county,auth_user_id,last_seen_at").eq("id",pid).single();
    if(pErr) throw pErr;
    const {data:frow,error:fErr}=await db.from("facilitated_progress").select("module_id,xp,is_complete,started_at,completed_at,updated_at").eq("participant_id",pid).eq("module_id",moduleId).maybeSingle();
    if(fErr) throw fErr;
    const {data:ins,error:iErr}=await db.from("facilitated_insights").select("insight_key,insight_type,insight_value,updated_at").eq("participant_id",pid).eq("module_id",moduleId).eq("share_scope","coach");
    if(iErr) throw iErr;
    return {profile,self_paced:null,facilitated:frow?safeProgress(frow,"facilitated"):null,coach_insights:ins||[]};
  }
  throw new Error("Invalid participant key");
}
async function coachRoster() {
  const [
    { data: authProfiles, error: profileError },
    { data: selfProgress, error: selfError },
    { data: facilitatedPeople, error: facilitatedError },
    { data: facilitatedProgress, error: fpError },
    { data: insights, error: insightError },
    { data: assignments, error: assignmentError },
    { data: staffList, error: staffListError }
  ] = await Promise.all([
    db.from("profiles").select("user_id,email,display_name,county,role,created_at"),
    db.from("module_progress").select("user_id,module_id,xp,is_complete,started_at,completed_at,updated_at"),
    db.from("facilitated_participants").select("id,display_name,email,county,auth_user_id,created_at,last_seen_at"),
    db.from("facilitated_progress").select("participant_id,module_id,xp,is_complete,started_at,completed_at,updated_at"),
    db.from("facilitated_insights").select("participant_id,module_id,insight_key,insight_type,insight_value,updated_at").eq("share_scope","coach"),
    db.from("levelup_participant_assignments").select("person_key,primary_staff_email,assigned_at,updated_at"),
    db.from("levelup_staff_directory").select("email_normalized,display_name,role,enabled,county_scope").eq("enabled",true).in("role",["coach","admin"])
  ]);
  if (profileError) throw profileError;
  if (selfError) throw selfError;
  if (facilitatedError) throw facilitatedError;
  if (fpError) throw fpError;
  if (insightError) throw insightError;
  if (assignmentError) throw assignmentError;
  if (staffListError) throw staffListError;

  const assignmentByKey=new Map<string,any>();
  for(const a of assignments??[])assignmentByKey.set(a.person_key,a);

  const byAuth = new Map<string,any>();
  for (const p of authProfiles ?? []) {
    byAuth.set(p.user_id,{
      person_key:"auth:"+p.user_id,
      auth_user_id:p.user_id,
      facilitated_participant_id:null,
      display_name:p.display_name || (p.email ? p.email.split("@")[0] : "Participant"),
      email:p.email || null,
      county:p.county || null,
      role:p.role || "participant",
      linked:true,
      modalities:["self_paced"],
      progress:[],
      coach_insights:[],
      last_seen_at:null,
      created_at:p.created_at || null
    });
  }
  for (const row of selfProgress ?? []) {
    const person=byAuth.get(row.user_id);
    if(person) person.progress.push(safeProgress(row,"self_paced"));
  }

  const output=[...byAuth.values()];
  for (const p of facilitatedPeople ?? []) {
    let person=p.auth_user_id ? byAuth.get(p.auth_user_id) : null;
    if(person){
      person.facilitated_participant_id=p.id;
      if(!person.county && p.county) person.county=p.county;
      if(!person.modalities.includes("facilitated")) person.modalities.push("facilitated");
      person.last_seen_at=p.last_seen_at || person.last_seen_at;
    } else {
      person={
        person_key:"fac:"+p.id,
        auth_user_id:null,
        facilitated_participant_id:p.id,
        display_name:p.display_name,
        email:p.email,
        county:p.county || null,
        role:"participant",
        linked:false,
        modalities:["facilitated"],
        progress:[],
        coach_insights:[],
        last_seen_at:p.last_seen_at || null,
        created_at:p.created_at || null
      };
      output.push(person);
    }
  }
  const byFac = new Map<string,any>();
  for(const person of output) if(person.facilitated_participant_id) byFac.set(person.facilitated_participant_id,person);
  for(const row of facilitatedProgress ?? []){
    const person=byFac.get(row.participant_id);
    if(person) person.progress.push(safeProgress(row,"facilitated"));
  }
  for(const insight of insights ?? []){
    const person=byFac.get(insight.participant_id);
    if(person) person.coach_insights.push({
      module_id:insight.module_id,
      insight_key:insight.insight_key,
      insight_type:insight.insight_type,
      insight_value:insight.insight_value,
      updated_at:insight.updated_at
    });
  }
  for(const person of output){
    person.progress.sort((a:any,b:any)=>String(b.updated_at||"").localeCompare(String(a.updated_at||"")));
    const authKey=person.auth_user_id?"auth:"+person.auth_user_id:null,facKey=person.facilitated_participant_id?"fac:"+person.facilitated_participant_id:null;
    const assignment=(authKey&&assignmentByKey.get(authKey))||(facKey&&assignmentByKey.get(facKey))||null;
    person.primary_staff_email=assignment?.primary_staff_email||null;
    person.assignment_key=assignment?.person_key||person.person_key;
    person.assigned_at=assignment?.assigned_at||null;
  }
  output.sort((a:any,b:any)=>String(b.last_seen_at||b.created_at||"").localeCompare(String(a.last_seen_at||a.created_at||"")));
  const assignable_staff=(staffList??[]).map((s:any)=>({email:s.email_normalized,display_name:s.display_name,role:s.role,county_scope:s.county_scope})).sort((a:any,b:any)=>String(a.display_name||a.email).localeCompare(String(b.display_name||b.email)));
  return {participants:output,assignable_staff};
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method === "GET") return json({mailer_configured:Boolean(Deno.env.get("RESEND_API_KEY"))});
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? "");


    if (action === "mailer_status") return json({configured:Boolean(Deno.env.get("RESEND_API_KEY"))});

    if (action === "staff_login") {
      const email=normalizeEmail(body.email);
      const secret=String(body.access_code??"").toUpperCase().replace(/[^A-Z2-9]/g,"");
      if(!validEmail(email)||secret.length<12) return json({error:"Staff email and access code are required."},400);
      const {data:staff,error:sErr}=await db.from("levelup_staff_directory")
        .select("id,email_normalized,display_name,role,enabled")
        .eq("email_normalized",email).maybeSingle();
      if(sErr) throw sErr;
      if(!staff||!staff.enabled) return json({error:"Staff access is not authorized."},403);
      const {data:cred,error:cErr}=await db.from("levelup_staff_credentials")
        .select("staff_id,secret_hash,expires_at,failed_attempts,locked_until")
        .eq("staff_id",staff.id).maybeSingle();
      if(cErr) throw cErr;
      if(!cred) return json({error:"Staff access is not configured."},403);
      const now=new Date();
      if(cred.expires_at && new Date(cred.expires_at)<=now) return json({error:"This staff access code has expired. Ask a Level Up administrator to rotate it."},403);
      if(cred.locked_until && new Date(cred.locked_until)>now) return json({error:"Too many failed attempts. Try again later."},429);
      const suppliedHash=await sha256(secret);
      if(suppliedHash!==cred.secret_hash){
        const attempts=Number(cred.failed_attempts||0)+1;
        const lock=attempts>=5?new Date(now.getTime()+15*60*1000).toISOString():null;
        await db.from("levelup_staff_credentials").update({failed_attempts:attempts>=5?0:attempts,locked_until:lock,updated_at:now.toISOString()}).eq("staff_id",staff.id);
        return json({error:lock?"Too many failed attempts. Try again in 15 minutes.":"Staff email or access code was not recognized."},lock?429:401);
      }
      if(!["coach","admin"].includes(staff.role)) return json({error:"Staff access is not authorized."},403);
      const token=randomToken(),tokenHash=await sha256(token),expiresAt=new Date(now.getTime()+12*60*60*1000).toISOString();
      await db.from("levelup_staff_sessions").update({revoked_at:now.toISOString()}).eq("staff_id",staff.id).is("revoked_at",null);
      const {error:tErr}=await db.from("levelup_staff_sessions").insert({staff_id:staff.id,token_hash:tokenHash,expires_at:expiresAt,last_used_at:now.toISOString()});
      if(tErr) throw tErr;
      await db.from("levelup_staff_credentials").update({failed_attempts:0,locked_until:null,last_login_at:now.toISOString(),updated_at:now.toISOString()}).eq("staff_id",staff.id);
      return json({staff_token:token,expires_at:expiresAt,staff:{display_name:staff.display_name,email:staff.email_normalized,role:staff.role}});
    }

    if (action === "staff_resume") {
      const token=String(body.staff_token??req.headers.get("X-Levelup-Staff-Token")??"");
      const staff=await authenticateStaffToken(token);
      if(!staff) return json({error:"Staff session expired."},401);
      return json({staff:{display_name:staff.display_name,email:staff.email,role:staff.role,county_scope:staff.county_scope||null}});
    }

    if (action === "staff_logout") {
      const token=String(body.staff_token??req.headers.get("X-Levelup-Staff-Token")??"");
      if(token){
        const tokenHash=await sha256(token);
        await db.from("levelup_staff_sessions").update({revoked_at:new Date().toISOString()}).eq("token_hash",tokenHash);
      }
      return json({ok:true});
    }

    if(action==="admin_list_staff"){
      const admin=await requireAdmin(req,body);
      if(!admin)return json({error:"Level Up administrator access required."},403);
      // Expose only non-secret credential metadata to verified administrators.
      // Never return a secret_hash or an access code to the browser.
      const [
        {data:staff,error:staffError},
        {data:credentials,error:credentialsError}
      ]=await Promise.all([
        db.from("levelup_staff_directory")
          .select("id,email_normalized,display_name,role,county_scope,enabled")
          .order("display_name",{ascending:true}),
        db.from("levelup_staff_credentials").select("staff_id,expires_at")
      ]);
      if(staffError||credentialsError)throw staffError||credentialsError;
      const expiryByStaff=new Map((credentials||[]).map((row:any)=>[row.staff_id,row.expires_at]));
      return json({ok:true,staff:(staff||[]).map(({id,...row}:any)=>({
        ...row,
        credential_configured:expiryByStaff.has(id),
        credential_expires_at:expiryByStaff.get(id)||null
      }))});
    }

    if(action==="admin_update_staff"){
      const admin=await requireAdmin(req,body);
      if(!admin)return json({error:"Level Up administrator access required."},403);
      const email=normalizeEmail(body.email),name=cleanName(body.display_name),role=String(body.role??"").trim().toLowerCase();
      const scope=parseStaffScope(body.county_scope);
      if(!validEmail(email)||!name||!["coach","admin"].includes(role)||scope===undefined)
        return json({error:"Valid staff email, name, role and area are required."},400);
      if(normalizeEmail(admin.email)===email&&role!=="admin")
        return json({error:"You cannot remove your own administrator role."},400);
      const {data:staff,error}=await db.from("levelup_staff_directory").update({
        display_name:name,role,county_scope:scope,updated_at:new Date().toISOString()
      }).eq("email_normalized",email)
        .select("email_normalized,display_name,role,county_scope,enabled").maybeSingle();
      if(error)throw error;
      if(!staff)return json({error:"Staff account not found. Use Generate Access Code to add new staff."},404);
      return json({ok:true,staff});
    }

    if (action === "admin_provision_staff") {
      const admin=await requireAdmin(req,body);
      if(!admin) return json({error:"Level Up administrator access required."},403);
      const email=normalizeEmail(body.email),displayName=cleanName(body.display_name),role=String(body.role??"coach").toLowerCase();
      const scopeProvided=Object.prototype.hasOwnProperty.call(body,"county_scope");
      const scope=scopeProvided?parseStaffScope(body.county_scope):null;
      if(!validEmail(email)||!displayName||!["coach","admin"].includes(role)||scope===undefined) return json({error:"Valid staff email, display name, role and area are required."},400);
      const now=new Date();
      const changes:any={email_normalized:email,display_name:displayName,role,enabled:true,updated_at:now.toISOString()};
      // Older provisioning clients omit county_scope; explicitly carry it over
      // so an upsert cannot clear an existing staff member's assigned area.
      if(scopeProvided)changes.county_scope=scope;
      else {
        const {data:priorScope,error:scopeError}=await db.from("levelup_staff_directory")
          .select("county_scope").eq("email_normalized",email).maybeSingle();
        if(scopeError)throw scopeError;
        changes.county_scope=priorScope?.county_scope||null;
      }
      const {data:staff,error:sErr}=await db.from("levelup_staff_directory").upsert(changes,
        {onConflict:"email_normalized"}).select("id,email_normalized,display_name,role,enabled,county_scope").single();
      if(sErr) throw sErr;
      const preserve=Boolean(body.preserve_existing);
      const {data:existing,error:eErr}=await db.from("levelup_staff_credentials").select("staff_id,expires_at").eq("staff_id",staff.id).maybeSingle();
      if(eErr) throw eErr;
      if(!(preserve&&existing)){
        const secret=String(body.access_code??"").toUpperCase().replace(/[^A-Z2-9]/g,"");
        if(secret.length<12)return json({error:"A valid access code is required for a new or rotated credential."},400);
        const expiresAt=body.expires_at?new Date(String(body.expires_at)):new Date(now.getTime()+90*24*60*60*1000);
        if(Number.isNaN(expiresAt.getTime())||expiresAt<=now)return json({error:"Credential expiration must be in the future."},400);
        const secretHash=await sha256(secret);
        const {error:cErr}=await db.from("levelup_staff_credentials").upsert({
          staff_id:staff.id,secret_hash:secretHash,expires_at:expiresAt.toISOString(),failed_attempts:0,locked_until:null,updated_at:now.toISOString()
        },{onConflict:"staff_id"});
        if(cErr)throw cErr;
      }
      const {data:finalCred}=await db.from("levelup_staff_credentials").select("expires_at").eq("staff_id",staff.id).maybeSingle();
      return json({ok:true,staff:{email:staff.email_normalized,display_name:staff.display_name,role:staff.role,county_scope:staff.county_scope,expires_at:finalCred?.expires_at||null}});
    }

    if (action === "join_authenticated") {
      const header = req.headers.get("Authorization") || "";
      const jwt = header.replace(/^Bearer\s+/i, "").trim();
      const room = cleanRoom(body.room);
      if (!jwt || room.length < 6) return json({ error: "Authenticated Level Up session and room are required." }, 401);

      const { data: userData, error: userError } = await db.auth.getUser(jwt);
      if (userError || !userData?.user?.email) return json({ error: "Authenticated Level Up session required." }, 401);
      const user = userData.user;
      const email = normalizeEmail(user.email);

      const { data: profileRow, error: profileError } = await db.from("profiles")
        .select("user_id,email,display_name,county,role")
        .eq("user_id", user.id).maybeSingle();
      if (profileError) throw profileError;
      if (profileRow?.role && profileRow.role !== "participant") {
        return json({ error: "This signed-in Level Up account is a staff account, not a participant account.", reason: "staff_account" }, 403);
      }

      const suppliedName = cleanName(body.display_name);
      const suppliedCounty = cleanCounty(body.county);
      const profileName = cleanName(profileRow?.display_name);
      const profileCounty = cleanCounty(profileRow?.county);

      let fp:any = null;
      const { data: byAuth, error: authLookupError } = await db.from("facilitated_participants")
        .select("id,display_name,email,county,auth_user_id,created_at")
        .eq("auth_user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(1);
      if (authLookupError) throw authLookupError;
      if (byAuth?.length) fp = byAuth[0];

      if (!fp) {
        const { data: byEmail, error: emailLookupError } = await db.from("facilitated_participants")
          .select("id,display_name,email,county,auth_user_id,created_at")
          .eq("email_normalized", email)
          .order("created_at", { ascending: true })
          .limit(1);
        if (emailLookupError) throw emailLookupError;
        if (byEmail?.length) fp = byEmail[0];
      }

      if (fp?.auth_user_id && fp.auth_user_id !== user.id) {
        return json({ error: "This facilitated record is already linked to another Level Up account." }, 409);
      }
      if (profileCounty && fp?.county && profileCounty !== fp.county) {
        return json({ linked:false, reason:"location_conflict", self_paced_county:profileCounty, facilitated_county:fp.county },409);
      }

      const displayName = profileName || cleanName(fp?.display_name) || suppliedName;
      const county = profileCounty || cleanCounty(fp?.county) || suppliedCounty;
      const missing:string[] = [];
      if (!displayName) missing.push("display_name");
      if (!county) missing.push("county");
      if (missing.length) {
        return json({ linked:false, reason:"profile_incomplete", missing, email, display_name:displayName || "", county:county || null },409);
      }

      const now = new Date().toISOString();
      if (!profileRow) {
        const { error: createProfileError } = await db.from("profiles").insert({
          user_id:user.id,email,display_name:displayName,county,role:"participant",created_at:now,updated_at:now
        });
        if (createProfileError) throw createProfileError;
      } else if (!profileName || !profileCounty) {
        const { error: profileUpdateError } = await db.from("profiles").update({
          display_name: profileName || displayName,
          county: profileCounty || county,
          updated_at: now
        }).eq("user_id",user.id);
        if (profileUpdateError) throw profileUpdateError;
      }

      let recoveryCode:string|null = null;
      if (!fp) {
        recoveryCode = randomCode(2);
        const recoveryHash = await sha256(recoveryCode);
        const { data: created, error: createError } = await db.from("facilitated_participants").insert({
          display_name:displayName,
          email,
          email_normalized:email,
          auth_user_id:user.id,
          county,
          recovery_code_hash:recoveryHash,
          last_seen_at:now,
          updated_at:now
        }).select("id,display_name,email,county,auth_user_id,created_at,last_seen_at").single();
        if (createError) throw createError;
        fp = created;
      } else {
        const { data: updated, error: updateError } = await db.from("facilitated_participants").update({
          auth_user_id:user.id,
          display_name:displayName,
          email,
          email_normalized:email,
          county,
          last_seen_at:now,
          updated_at:now
        }).eq("id",fp.id).select("id,display_name,email,county,auth_user_id,created_at,last_seen_at").single();
        if (updateError) throw updateError;
        fp = updated;
      }

      const token = randomToken();
      const tokenHash = await sha256(token);
      const { error: tokenError } = await db.from("facilitated_access_tokens").insert({
        participant_id:fp.id,
        token_hash:tokenHash
      });
      if (tokenError) throw tokenError;

      const sessionId = await attachToSession(fp.id, room);
      const { data: progress, error: progressError } = await db.from("facilitated_progress")
        .select("module_id,journey_state,xp,is_complete,started_at,completed_at,updated_at")
        .eq("participant_id",fp.id);
      if (progressError) throw progressError;
      await mirrorAllFacilitatedProgress(fp.id,user.id);

      return json({
        token,
        recovery_code:recoveryCode,
        participant:fp,
        progress:(progress ?? []).map(publicProgress),
        session_id:sessionId,
        authenticated:true,
        linked:true,
        new_participant:Boolean(recoveryCode)
      });
    }

    if (action === "link_authenticated") {
      const header = req.headers.get("Authorization") || "";
      const jwt = header.replace(/^Bearer\s+/i, "").trim();
      if (!jwt) return json({ error: "Authenticated Level Up session required." }, 401);
      const { data: userData, error: userError } = await db.auth.getUser(jwt);
      if (userError || !userData?.user?.email) return json({ error: "Authenticated Level Up session required." }, 401);
      const user = userData.user;
      const email = normalizeEmail(user.email);
      const { data: fp, error: fpError } = await db.from("facilitated_participants")
        .select("id,display_name,email,county,auth_user_id")
        .eq("email_normalized", email)
        .maybeSingle();
      if (fpError) throw fpError;
      if (!fp) return json({ linked: false, reason: "no_facilitated_record" });
      if (fp.auth_user_id && fp.auth_user_id !== user.id) return json({ error: "This facilitated record is already linked to another Level Up account." }, 409);

      const { data: profileRow, error: profileError } = await db.from("profiles")
        .select("user_id,email,display_name,county")
        .eq("user_id", user.id).single();
      if (profileError) throw profileError;

      const resolvedCounty = profileRow.county || fp.county || null;
      if (profileRow.county && fp.county && profileRow.county !== fp.county) {
        return json({ linked:false, reason:"location_conflict", self_paced_county:profileRow.county, facilitated_county:fp.county },409);
      }

      const now = new Date().toISOString();
      const { error: linkError } = await db.from("facilitated_participants")
        .update({ auth_user_id:user.id, county:resolvedCounty, updated_at:now })
        .eq("id",fp.id);
      if (linkError) throw linkError;
      if (!profileRow.county && resolvedCounty) {
        const { error: countyError } = await db.from("profiles").update({ county:resolvedCounty, updated_at:now }).eq("user_id",user.id);
        if (countyError) throw countyError;
      }
      await mirrorAllFacilitatedProgress(fp.id,user.id);
      const { data: linkedProgress, error: linkedProgressError } = await db.from("facilitated_progress")
        .select("module_id,xp,is_complete,started_at,completed_at,updated_at")
        .eq("participant_id",fp.id);
      if (linkedProgressError) throw linkedProgressError;
      return json({ linked:true, participant_id:fp.id, auth_user_id:user.id, county:resolvedCounty, progress:(linkedProgress ?? []).map((row:any)=>safeProgress(row,"facilitated")) });
    }

    if (action === "coach_roster") {
      const coach = await requireCoach(req);
      if (!coach) return json({ error: "Coach access required." }, 403);
      const roster = await coachRoster();
      const scope=coach.county_scope||null;
      const visible=scope?roster.participants.filter((p:any)=>p.county===scope):roster.participants;
      const assignable=scope?roster.assignable_staff.filter((s:any)=>!s.county_scope||s.county_scope===scope):roster.assignable_staff;
      return json({coach:{display_name:coach.display_name,email:coach.email,role:coach.role,county_scope:scope},participants:visible,assignable_staff:assignable});
    }

    if (action === "assign_participant") {
      const coach=await requireCoach(req);
      if(!coach) return json({error:"Coach access required."},403);
      const personKey=String(body.person_key??"").trim();
      const target=body.staff_email?normalizeEmail(body.staff_email):null;
      if(!/^(auth|fac):[0-9a-fA-F-]{36}$/.test(personKey)) return json({error:"Valid participant key is required."},400);
      if(!(await withinStaffScope(coach,personKey)))return json({error:"Participant is outside your assigned area."},403);
      const personArea=await participantCounty(personKey);
      if(target){
        const {data:targetStaff,error:tErr}=await db.from("levelup_staff_directory").select("email_normalized,enabled,role,county_scope").eq("email_normalized",target).maybeSingle();
        if(tErr)throw tErr;
        if(!targetStaff||!targetStaff.enabled||!["coach","admin"].includes(targetStaff.role))return json({error:"Selected staff member is not available for assignment."},400);
        if(targetStaff.county_scope&&targetStaff.county_scope!==personArea)return json({error:"Selected staff member is assigned to a different area."},400);
      }
      const now=new Date().toISOString();
      const {data:prior,error:pErr}=await db.from("levelup_participant_assignments").select("primary_staff_email,assigned_at").eq("person_key",personKey).maybeSingle();
      if(pErr)throw pErr;
      if(target){
        const {error:aErr}=await db.from("levelup_participant_assignments").upsert({
          person_key:personKey,primary_staff_email:target,assigned_by_email:normalizeEmail(coach.email),
          assigned_at:prior?.assigned_at||now,updated_at:now
        },{onConflict:"person_key"});
        if(aErr)throw aErr;
      }else{
        const {error:dErr}=await db.from("levelup_participant_assignments").delete().eq("person_key",personKey);
        if(dErr)throw dErr;
      }
      const action=target?(prior?.primary_staff_email?"reassigned":"assigned"):"unassigned";
      const {error:hErr}=await db.from("levelup_assignment_history").insert({
        person_key:personKey,action,staff_email:target,previous_staff_email:prior?.primary_staff_email||null,
        changed_by_email:normalizeEmail(coach.email),created_at:now
      });
      if(hErr)throw hErr;
      return json({ok:true,person_key:personKey,primary_staff_email:target});
    }

    if (action === "coach_detail") {
      const coach = await requireCoach(req);
      if (!coach) return json({ error: "Coach access required." }, 403);
      const personKey = String(body.person_key ?? "");
      const moduleId = cleanModule(body.module_id);
      if(!personKey || !moduleId) return json({error:"Participant and module are required."},400);
      if(!(await withinStaffScope(coach,personKey)))return json({error:"Participant is outside your assigned area."},403);
      const detail = await coachDetail(personKey,moduleId);
      return json({detail});
    }

    if (action === "join") {
      const displayName = cleanName(body.display_name);
      const email = normalizeEmail(body.email);
      const room = cleanRoom(body.room);
      const county = cleanCounty(body.county);
      if (!displayName || !validEmail(email) || room.length < 6 || !county) return json({ error: "Name, valid email, county, and room are required." }, 400);

      const { data: existing, error: existingError } = await db.from("facilitated_participants")
        .select("id,display_name,email_normalized,auth_user_id")
        .eq("email_normalized", email)
        .order("created_at", { ascending: true })
        .limit(1);
      if (existingError) throw existingError;
      if (existing?.length) {
        return json({
          recovery_required: true,
          linked_account: Boolean(existing[0].auth_user_id),
          message: "We found prior facilitated Level Up progress for this email. Use your recovery code to reconnect it on this device."
        }, 409);
      }

      const { data: authProfile, error: authProfileError } = await db.from("profiles")
        .select("user_id,email,display_name,county,role")
        .eq("email", email)
        .maybeSingle();
      if (authProfileError) throw authProfileError;
      if (authProfile?.user_id) {
        return json({
          authenticated_account_exists: true,
          reason: "authenticated_account_exists",
          message: "This email already belongs to a Level Up account. Verify that account before joining the facilitated session so your progress stays under one participant record."
        }, 409);
      }

      const recoveryCode = randomCode(2);
      const token = randomToken();
      const [recoveryHash, tokenHash] = await Promise.all([sha256(recoveryCode), sha256(token)]);
      const now = new Date().toISOString();
      const { data: participant, error } = await db.from("facilitated_participants").insert({
        display_name: displayName,
        email,
        email_normalized: email,
        county,
        recovery_code_hash: recoveryHash,
        last_seen_at: now,
        updated_at: now
      }).select("id,display_name,email,county").single();
      if (error) throw error;
      const { error: tokenError } = await db.from("facilitated_access_tokens").insert({
        participant_id: participant.id,
        token_hash: tokenHash
      });
      if (tokenError) throw tokenError;
      const sessionId = await attachToSession(participant.id, room);
      return json({ token, recovery_code: recoveryCode, participant, session_id: sessionId, new_participant: true });
    }

    if (action === "recover") {
      const email = normalizeEmail(body.email);
      const recovery = String(body.recovery_code ?? "").toUpperCase().replace(/[^A-Z2-9]/g, "");
      const room = cleanRoom(body.room);
      if (!validEmail(email) || recovery.length !== 8 || room.length < 6) return json({ error: "Email, recovery code, and room are required." }, 400);
      const { data: candidates, error } = await db.from("facilitated_participants")
        .select("id,display_name,email,county,recovery_code_hash")
        .eq("email_normalized", email);
      if (error) throw error;
      const hash = await sha256(recovery);
      const participant = (candidates ?? []).find((x:any) => x.recovery_code_hash === hash);
      if (!participant) return json({ error: "Recovery code did not match." }, 401);
      const token = randomToken();
      const tokenHash = await sha256(token);
      const { error: tokenError } = await db.from("facilitated_access_tokens").insert({ participant_id: participant.id, token_hash: tokenHash });
      if (tokenError) throw tokenError;
      const sessionId = await attachToSession(participant.id, room);
      return json({ token, participant: { id: participant.id, display_name: participant.display_name, email: participant.email, county: participant.county }, session_id: sessionId, recovered: true });
    }

    const auth = await authenticate(body.token);
    if (!auth) return json({ error: "Participant access expired or is invalid." }, 401);
    const participantId = auth.participantId;

    if(action==="classic_district_load"||action==="classic_district_save"){
      const moduleId=cleanModule(body.module_id),room=cleanRoom(body.room);
      if(!isDistrict(moduleId)||room.length<8)return json({error:"Valid classroom and district required."},400);
      const participant=await profile(participantId),userId=participant.auth_user_id;
      if(userId){
        const jwt=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"").trim();
        const {data,error}=jwt?await db.auth.getUser(jwt):{data:null,error:null};
        if(error||data?.user?.id!==userId)return json({error:"Verify your Level Up account to access your private progress.",verify_account:true},403);
      }
      const sessionId=await attachToSession(participantId,room);
      const table=userId?"module_progress":"facilitated_progress",key=userId?"user_id":"participant_id",owner=userId||participantId;
      try{
        if(userId){
          const {data:fac,error}=await db.from("facilitated_progress").select("*").eq("participant_id",participantId).eq("module_id",moduleId).maybeSingle();
          if(error)throw error;
          if(pendingDistrict(fac))await mirrorFacilitatedRowToAuthenticated(participantId,userId,moduleId,fac);
        }
        if(action==="classic_district_load"){
          const {data,error}=await db.from(table).select("*").eq(key,owner).eq("module_id",moduleId).maybeSingle();
          if(error)throw error;
          return json(districtResult(moduleId,data,!!userId));
        }
        if(!body.snapshot||typeof body.snapshot!=="object"||JSON.stringify(body.snapshot).length>250000)return json({error:"Invalid activity state."},400);
        const row=await changeRow(db,table,key,owner,prior=>{
          if((prior?.updated_at||null)!==(body.revision||null))throw new ClassicError("Progress changed on another device. Reconnect to load your latest progress.",409);
          const base=districtJourney(moduleId,prior,!!userId);
          const next=districtMerge(moduleId,base,body.snapshot);
          if(!userId)Object.assign(next,{[DISTRICT_MARKER]:true,_districtLinked:false,facilitatedSession:prior?.journey_state?.facilitatedSession||(!prior?.journey_state?.[DISTRICT_MARKER]?prior?.journey_state||{}:{})});
          return districtPayload(moduleId,prior,next,userId?{}:{last_session_id:sessionId});
        },moduleId);
        if(userId)await changeRow(db,"facilitated_progress","participant_id",participantId,prior=>summaryPayload(prior,row,sessionId),moduleId);
        else{
          const current=await profile(participantId);
          if(current.auth_user_id)await mirrorFacilitatedRowToAuthenticated(participantId,current.auth_user_id,moduleId,row);
        }
        return json(districtResult(moduleId,row,!!userId));
      }catch(e){if(e instanceof ClassicError)return json({error:e.message},e.status);console.error("Classic district progress failed");return json({error:"Progress could not be saved. Please retry."},500)}
    }

    // Participant-only canonical Discovery actions. The room broadcast never receives this data.
    if (action === "classic_discovery_load" || action === "classic_discovery_save") {
      const room=cleanRoom(body.room);
      if(room.length<6)return json({error:"Room is required."},400);
      const participant=await profile(participantId);
      const userId=participant.auth_user_id;
      if(userId){
        const jwt=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"").trim();
        const {data,error}=jwt?await db.auth.getUser(jwt):{data:null,error:null};
        if(error||data?.user?.id!==userId)return json({error:"Verify your Level Up account to access private Discovery progress.",verify_account:true},403);
      }
      const sessionId=await attachToSession(participantId,room);
      const table=userId?"module_progress":"facilitated_progress",key=userId?"user_id":"participant_id",owner=userId||participantId;
      if(action==="classic_discovery_load"){
        if(userId){
          const {data:fac,error:facErr}=await db.from("facilitated_progress").select("*").eq("participant_id",participantId).eq("module_id","discovery").maybeSingle();
          if(facErr)throw facErr;
          if(pendingLink(fac))await mirrorFacilitatedRowToAuthenticated(participantId,userId,"discovery",fac);
        }
        const {data,error}=await db.from(table).select("*").eq(key,owner).eq("module_id","discovery").maybeSingle();
        if(error)throw error;
        const canonical=userId||data?.journey_state?.[CLASSIC_MARKER]?data:data?{...data,journey_state:{}}:null;
        return json({snapshot:snapshot(canonical),xp:Number(data?.xp||0),is_complete:!!data?.is_complete});
      }
      try{
        const {data:facilitated,error:facError}=userId?await db.from("facilitated_progress").select("*").eq("participant_id",participantId).eq("module_id","discovery").maybeSingle():{data:null,error:null};
        if(facError)throw facError;
        if(userId&&pendingLink(facilitated))await mirrorFacilitatedRowToAuthenticated(participantId,userId,"discovery",facilitated);
        const row=await changeRow(db,table,key,owner,prior=>{
          const base=journey(userId||prior?.journey_state?.[CLASSIC_MARKER]?prior:prior?{...prior,journey_state:{}}:null);
          const next=applyOperation(base,body.operation);
          if(!userId)Object.assign(next,{[CLASSIC_MARKER]:true,_classicLinked:false,facilitatedSession:prior?.journey_state?.facilitatedSession||(!prior?.journey_state?.[CLASSIC_MARKER]?prior?.journey_state||{}:{})});
          return canonicalPayload(prior,next,userId?{}:{last_session_id:sessionId});
        });
        if(userId){
          await changeRow(db,"facilitated_progress","participant_id",participantId,prior=>summaryPayload(prior,row,sessionId));
        }else{
          // If account linking raced a classroom save, merge the completed write into the verified account.
          const current=await profile(participantId);
          if(current.auth_user_id)await mirrorFacilitatedRowToAuthenticated(participantId,current.auth_user_id,"discovery",row);
        }
        return json({snapshot:snapshot(row),xp:row.xp,is_complete:row.is_complete});
      }catch(e){if(e instanceof ClassicError)return json({error:e.message},e.status);console.error("Classic Discovery save failed");return json({error:"Discovery progress could not be saved. Please retry."},500)}
    }

    if (action === "resume") {
      const room = cleanRoom(body.room);
      if (room.length < 6) return json({ error: "Room is required." }, 400);
      const sessionId = await attachToSession(participantId, room);
      const [{ data: progress, error: pError }, participant] = await Promise.all([
        db.from("facilitated_progress").select("module_id,journey_state,xp,is_complete,started_at,completed_at,updated_at").eq("participant_id", participantId),
        profile(participantId)
      ]);
      if (pError) throw pError;
      return json({ participant, progress:(progress ?? []).map(publicProgress), session_id: sessionId });
    }

    if (action === "save_progress") {
      const room = cleanRoom(body.room);
      const moduleId = cleanModule(body.module_id);
      if (room.length < 6 || !moduleId) return json({ error: "Room and module are required." }, 400);
      const sessionId = await attachToSession(participantId, room);
      const now = new Date().toISOString();
      const isComplete = Boolean(body.is_complete);
      const xp = Math.max(0, Math.floor(Number(body.xp) || 0));
      const state = body.journey_state && typeof body.journey_state === "object" ? body.journey_state : {};
      if(isDistrict(moduleId)){
        const data=await changeRow(db,"facilitated_progress","participant_id",participantId,prior=>{
          const { [DISTRICT_MARKER]:_marker,_districtLinked:_link,...metadata}=state;
          const nextState=prior?.journey_state?.[DISTRICT_MARKER]?{...prior.journey_state,facilitatedSession:metadata}:metadata;
          return summaryPayload(prior,{xp,is_complete:isComplete,completed_at:now},sessionId,nextState);
        },moduleId);
        const linked=await profile(participantId);
        if(linked.auth_user_id)await mirrorFacilitatedRowToAuthenticated(participantId,linked.auth_user_id,moduleId,data);
        return json({progress:publicProgress(data),mirrored_to_authenticated:Boolean(linked.auth_user_id)});
      }
      if(moduleId==="discovery"){
        const data=await changeRow(db,"facilitated_progress","participant_id",participantId,prior=>{
          const priorState=prior?.journey_state;
          const { [CLASSIC_MARKER]:_reserved, _classicLinked:_reservedLink, ...metadata }=state;
          const nextState=priorState?.[CLASSIC_MARKER]?{...priorState,facilitatedSession:metadata}:metadata;
          return summaryPayload(prior,{xp,is_complete:isComplete,completed_at:now},sessionId,nextState);
        });
        const linked=await profile(participantId);
        if(linked.auth_user_id)await mirrorFacilitatedRowToAuthenticated(participantId,linked.auth_user_id,moduleId,data);
        return json({progress:publicProgress(data),mirrored_to_authenticated:Boolean(linked.auth_user_id)});
      }
      const { data: prior, error: priorError } = await db.from("facilitated_progress")
        .select("started_at,completed_at,xp,is_complete")
        .eq("participant_id", participantId).eq("module_id", moduleId).maybeSingle();
      if (priorError) throw priorError;
      const payload = {
        participant_id: participantId,
        module_id: moduleId,
        journey_state: state,
        xp: Math.max(xp, Number(prior?.xp || 0)),
        is_complete: Boolean(prior?.is_complete || isComplete),
        started_at: prior?.started_at || now,
        completed_at: prior?.completed_at || (isComplete ? now : null),
        updated_at: now,
        last_session_id: sessionId
      };
      const { data, error } = await db.from("facilitated_progress").upsert(payload, { onConflict: "participant_id,module_id" }).select().single();
      if (error) throw error;
      const {data:linkedParticipant,error:linkedParticipantError}=await db.from("facilitated_participants")
        .select("auth_user_id").eq("id",participantId).maybeSingle();
      if(linkedParticipantError) throw linkedParticipantError;
      if(linkedParticipant?.auth_user_id) await mirrorFacilitatedRowToAuthenticated(participantId,linkedParticipant.auth_user_id,moduleId,data);
      return json({ progress: data, mirrored_to_authenticated:Boolean(linkedParticipant?.auth_user_id) });
    }

    if (action === "save_insight") {
      const room = cleanRoom(body.room);
      const moduleId = cleanModule(body.module_id);
      const insightKey = String(body.insight_key ?? "").trim().slice(0, 120);
      const scope = ["private","participant","coach"].includes(body.share_scope) ? body.share_scope : "participant";
      if (room.length < 6 || !moduleId || !insightKey) return json({ error: "Room, module, and insight key are required." }, 400);
      const sessionId = await attachToSession(participantId, room);
      const value = body.insight_value && typeof body.insight_value === "object" ? body.insight_value : { value: body.insight_value ?? null };
      const { data, error } = await db.from("facilitated_insights").upsert({
        participant_id: participantId,
        module_id: moduleId,
        insight_key: insightKey,
        insight_type: String(body.insight_type ?? "participant_priority").slice(0, 80),
        insight_value: value,
        share_scope: scope,
        source_session_id: sessionId,
        updated_at: new Date().toISOString()
      }, { onConflict: "participant_id,module_id,insight_key" }).select().single();
      if (error) throw error;
      return json({ insight: data });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: "Facilitated Level Up service error." }, 500);
  }
});
