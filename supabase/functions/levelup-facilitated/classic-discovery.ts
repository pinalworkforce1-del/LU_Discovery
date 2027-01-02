import {classicSnapshot, discoveryComplete, discoveryPoints, mergeClassic, normalizeDiscovery, reconcileDiscovery, REFLECTION_IDS, validReflection} from "./discovery-classic-progress.ts";
import type {SharedDiscovery, ReflectionId} from "./discovery-classic-progress.ts";
import {CLASSROOM_POLLS as POLLS, CLASSROOM_SUPPORT_THEMES as SUPPORT} from "./classic-classroom-catalog.js";

export const CLASSIC_MARKER = "_facilitatedClassicV1";
export const pendingLink=(row:any)=>!!row?.journey_state?.[CLASSIC_MARKER]&&!row.journey_state._classicLinked;
const defaults:SharedDiscovery={completed:[],answers:{strengths:{},values:{},purpose:{},support:{},nextQuest:{}},exploredStrengths:[],strengthLensResponses:{},exploredVisuals:{},explorationSelections:{},completionDate:""};
export class ClassicError extends Error { status:number; constructor(message:string,status=400){super(message);this.status=status} }
const requireThat=(ok:unknown,message:string)=>{if(!ok)throw new ClassicError(message)};
const object=(v:any)=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
export function journey(row:any):SharedDiscovery {
  return normalizeDiscovery(defaults,row?.journey_state||{},Number(row?.xp||0),!!row?.is_complete,row?.completed_at||"");
}
export function snapshot(row:any){return classicSnapshot(journey(row))}
export function mergeLinked(prior:any,facilitated:any):SharedDiscovery {
  const remote=journey(prior);
  if(!pendingLink(facilitated))return remote;
  const local=journey(facilitated);
  const merged=reconcileDiscovery(remote,local,false);
  // Preserve distinct practice entries on account linking; prefer existing account for conflicts.
  const r:any=classicSnapshot(remote),l:any=classicSnapshot(local),s:any=classicSnapshot(merged);
  const rp=r.practice,lp=l.practice;
  s.practice={...lp,...rp};
  for(const key of ["valueResponses","whyResponses","match","conflicts","supportCases"])s.practice[key]={...lp[key],...rp[key]};
  if(!rp.feedback.status&&lp.feedback.status)s.practice.feedback=lp.feedback;
  s.drafts=Object.fromEntries(REFLECTION_IDS.map(id=>[id,{...l.drafts[id],...r.drafts[id]}]));
  s.visited=[...new Set([...l.visited,...r.visited])];
  return mergeClassic(merged,s);
}
const valueMap:Record<string,string>={"belonging-to-a-team":"comfort-friend","honest-conversation":"honest-talk","handling-responsibilities":"responsibility","solving-something-together":"shared-project","investing-in-the-future":"think-it-through","empathy-being-present":"support-family"};
const multiPage:Record<string,number>={"values-everyday":7,"values-themes":9,"purpose-moments":12,"purpose-themes":13};
const mark=(s:any,page:number,id:string)=>{s.exploredVisuals[page]=[...new Set([...(s.exploredVisuals[page]||[]),id])]};
export function applyOperation(j:SharedDiscovery,raw:any):SharedDiscovery{
  const o=object(raw),s:any=structuredClone(classicSnapshot(j)),p=s.practice;
  // Mutate only the requested activity on the server's current snapshot.
  if(o.kind==="poll"){
    const poll=Object.hasOwn(POLLS,o.id)?(POLLS as any)[o.id]:null,choices=o.choices;
    requireThat(poll&&Array.isArray(choices)&&choices.length>0&&choices.length<=poll.options.length&&new Set(choices).size===choices.length&&choices.every((n:any)=>Number.isInteger(n)&&n>=0&&n<poll.options.length)&&(poll.multi||choices.length===1),"Invalid classroom choice.");
    const [type,id]=String(o.id).split(":");const labels=choices.map((n:number)=>poll.options[n]),choice=labels[0];
    if(type==="strength"){s.exploredStrengths=[...new Set([...s.exploredStrengths,id])];s.strengthLensResponses={...s.strengthLensResponses,[id]:choice}}
    else if(type==="match")p.match[id]={choice,correct:choices[0]===poll.correct};
    else if(type==="value"){p.valueResponses[id]=choice;mark(s,9,valueMap[id])}
    else if(type==="why"){p.whyResponses[id]=choice;mark(s,13,id)}
    else if(type==="balance")p.conflicts[id]=choices[0];
    else if(Object.hasOwn(multiPage,o.id))s.explorationSelections={...s.explorationSelections,[multiPage[o.id]]:labels};
    else throw new ClassicError("Unknown classroom choice.");
  }else if(o.kind==="reflection"){
    requireThat(REFLECTION_IDS.includes(o.id),"Unknown reflection.");
    const id=o.id as ReflectionId,answer=object(o.answers);
    requireThat(JSON.stringify(answer).length<=25000,"Reflection is too long.");
    requireThat(Object.values(answer).every(v=>typeof v==="string"||Array.isArray(v)&&v.every(x=>typeof x==="string")),"Invalid reflection answers.");
    requireThat(validReflection(id,answer,j.answers[id]),"Complete the required reflection choices first.");
    s.completed=[...new Set([...s.completed,id])];s.answers={...s.answers,[id]:answer};s.drafts={...s.drafts,[id]:answer};
    const updated=mergeClassic(j,s);
    if(!updated.completed.includes(id))throw new ClassicError(id==="nextQuest"?"Complete or defer the interest assessment and finish the previous reflections first.":"Finish the previous Discovery reflections first.",409);
    return updated;
  }else if(o.kind==="supportThemes"){
    requireThat(Array.isArray(o.choices)&&o.choices.every((x:any)=>SUPPORT.includes(x)),"Invalid support selection.");
    s.explorationSelections={...s.explorationSelections,17:[...new Set(o.choices)]};
  }else if(o.kind==="interest"){
    requireThat(["draft","completed","deferred"].includes(o.status),"Invalid interest status.");
    const answers:Record<string,number>={...s.interest.answers};
    for(const [k,v] of Object.entries(object(o.answers))){requireThat(/^([1-9]|[12][0-9]|30)$/.test(k)&&Number.isInteger(v)&&Number(v)>=1&&Number(v)<=5,"Invalid interest rating.");answers[k]=Number(v)}
    if(o.status==="completed")requireThat(Object.keys(answers).length===30,"Complete all 30 interest ratings first.");
    s.interest={...s.interest,answers,page:Number.isInteger(o.page)&&o.page>=0&&o.page<=4?o.page:s.interest.page,complete:o.status==="completed",deferred:o.status==="deferred"||(o.status==="draft"&&s.interest.deferred)};
  }else if(o.kind==="feedback"){
    requireThat(["completed","skipped"].includes(o.status),"Invalid feedback status.");
    const ratings=o.ratings;
    if(o.status==="completed")requireThat(Array.isArray(ratings)&&ratings.length===3&&ratings.every((n:any)=>Number.isInteger(n)&&n>=1&&n<=5),"Complete the three feedback ratings.");
    p.feedback=o.status==="skipped"?{...p.feedback,status:"skipped"}:{ratings,comment:String(o.comment??"").slice(0,1000),status:"saved"};
  }else throw new ClassicError("Unknown Discovery operation.");
  return mergeClassic(j,s);
}
export function canonicalPayload(prior:any,j:SharedDiscovery,extra:any={}){
  const xp=discoveryPoints(j),is_complete=discoveryComplete(j),now=new Date(Math.max(Date.now(),Date.parse(prior?.updated_at||"") + 1 || 0)).toISOString();
  return {...extra,journey_state:j,xp,is_complete,started_at:prior?.started_at||now,completed_at:prior?.completed_at||(is_complete?j.completionDate||now:null),updated_at:now};
}
// Compare-and-swap on the same row revision used by the self-paced client.
export async function changeRow(db:any,table:string,key:string,id:string,mutate:(prior:any)=>any,moduleId="discovery"){
  for(let attempt=0;attempt<5;attempt++){
    const {data:prior,error:readError}=await db.from(table).select("*").eq(key,id).eq("module_id",moduleId).maybeSingle();
    if(readError)throw readError;
    const payload={...mutate(prior),[key]:id,module_id:moduleId};
    if(prior){
      const q=db.from(table).update(payload).eq(key,id).eq("module_id",moduleId);
      const {data,error}=await (prior.updated_at?q.eq("updated_at",prior.updated_at):q.is("updated_at",null)).select().maybeSingle();
      if(error)throw error;if(data)return data;
    }else{
      const {data,error}=await db.from(table).insert(payload).select().single();
      if(!error&&data)return data;if(error?.code!=="23505")throw error||new Error("Discovery save unavailable");
    }
  }
  throw new ClassicError("Another device is updating Discovery. Retry your save.",409);
}
export function summaryPayload(prior:any,source:any,sessionId?:string,state?:any){
  const now=new Date(Math.max(Date.now(),Date.parse(prior?.updated_at||"")+1||0)).toISOString();
  return {journey_state:state??prior?.journey_state??{},xp:Math.max(Number(prior?.xp||0),Number(source.xp||0)),is_complete:!!(prior?.is_complete||source.is_complete),started_at:prior?.started_at||source.started_at||now,completed_at:prior?.completed_at||(source.is_complete?source.completed_at||now:null),updated_at:now,...(sessionId?{last_session_id:sessionId}:{})};
}
// Generic resume and generic gameplay responses must not carry the private Classic state.
export function publicProgress(row:any){return (row?.module_id==="discovery"&&row.journey_state?.[CLASSIC_MARKER]||row?.journey_state?._facilitatedDistrictV1)?{...row,journey_state:row.journey_state.facilitatedSession||{}}:row}
