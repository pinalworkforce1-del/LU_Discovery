import { CLASSIC_QUESTIONS } from "./discovery-classic-questions.ts";

export const REFLECTION_IDS = ["strengths","values","purpose","support","nextQuest"] as const;
export type ReflectionId = typeof REFLECTION_IDS[number];
export const LENS_IDS = ["build-teach","listen-connect","repair-persist","create-design","solve-together","learn-help","show-up"] as const;
type Dict = Record<string, unknown>;
type Response = Record<string, string | string[]>;
export type Interest = {answers:Record<string,number>;scores:Record<string,number>;top:string[];page:number;complete:boolean;completedAt:string;deferred:boolean};
export type SharedDiscovery = {
  completed: ReflectionId[]; answers: Record<ReflectionId,Response>;
  exploredStrengths:string[]; strengthLensResponses:Record<string,string>;
  exploredVisuals: Record<number,string[]>; explorationSelections: Record<number,string[]>;
  completionDate:string; pointsFloor?:number; legacyComplete?:boolean; classicState?:Dict; interest?:Interest;
};
const obj=(v:unknown):Dict=>v&&typeof v==="object"&&!Array.isArray(v)?v as Dict:{};
const str=(v:unknown,max=4000)=>typeof v==="string"?v.slice(0,max):"";
const int=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=min&&v<=max;
const strings=(v:unknown,max=40):string[]=>Array.isArray(v)?[...new Set(v.filter((x):x is string=>typeof x==="string").map(x=>x.slice(0,500)))].slice(0,max):[];
const union=(a:string[],b:string[])=>[...new Set([...a,...b])];
const date=(v:unknown)=>typeof v==="string"&&v.length<40&&Number.isFinite(Date.parse(v))?v:"";
const safeKey=(k:string)=>k!=="__proto__"&&k!=="constructor"&&k!=="prototype"&&k.length<120;
function response(v:unknown):Response {
  return Object.fromEntries(Object.entries(obj(v)).filter(([k,x])=>safeKey(k)&&(typeof x==="string"||Array.isArray(x))).slice(0,50).map(([k,x])=>[k,typeof x==="string"?str(x):strings(x)]));
}
function mapStrings(v:unknown):Record<string,string>{
  return Object.fromEntries(Object.entries(obj(v)).filter(([k,x])=>safeKey(k)&&typeof x==="string").slice(0,100).map(([k,x])=>[k,str(x,500)]));
}
function mapLists(v:unknown):Record<number,string[]> {
  return Object.fromEntries(Object.entries(obj(v)).filter(([k,x])=>/^\d{1,2}$/.test(k)&&Array.isArray(x)).map(([k,x])=>[k,strings(x,100)]));
}
function listsUnion(a:Record<number,string[]>,b:Record<number,string[]>){
  return Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,union(a[Number(k)]||[],b[Number(k)]||[])]));
}
function cleanInterest(raw:unknown):Interest {
  const r=obj(raw),answers:Record<string,number>={};
  for(let i=1;i<=30;i++)if(int(obj(r.answers)[i],1,5))answers[i]=obj(r.answers)[i] as number;
  const complete=r.complete===true&&Object.keys(answers).length===30;
  const scores:Record<string,number>=complete?{R:0,I:0,A:0,S:0,E:0,C:0}:{};
  if(complete)for(let i=1;i<=30;i++)scores["RIASEC"[(i-1)%6]]+=answers[i]-1;
  return {answers,scores,top:complete?Object.keys(scores).sort((a,b)=>scores[b]-scores[a]||a.localeCompare(b)).slice(0,3):[],page:int(r.page,0,4)?r.page:0,complete,completedAt:complete?(date(r.completedAt)||new Date().toISOString()):"",deferred:!complete&&r.deferred===true};
}
function cleanState(raw:unknown):Dict{
  const c=obj(raw),p=obj(c.practice),f=obj(p.feedback);
  const picks=(v:unknown,n:number)=>Object.fromEntries(Object.entries(obj(v)).filter(([k,x])=>/^\d{1,2}$/.test(k)&&int(x,0,n)));
  const match=Object.fromEntries(Object.entries(obj(p.match)).filter(([k])=>/^\d{1,2}$/.test(k)).map(([k,x])=>[k,{choice:str(obj(x).choice,100),correct:obj(x).correct===true}]));
  return {page:int(c.page,-1,30)?c.page:-1,visited:Array.isArray(c.visited)?[...new Set(c.visited.filter(x=>int(x,-1,30)))]:[-1],
    video:c.video!==false,videoDefaultV2:true,
    drafts:Object.fromEntries(REFLECTION_IDS.map(k=>[k,response(obj(c.drafts)[k])])),
    steps:Object.fromEntries(REFLECTION_IDS.map(k=>{const s=obj(c.steps)[k],length=CLASSIC_QUESTIONS.find(q=>q.id===k)!.questions.length;return [k,int(s,0,length-1)?s:0]})),
    practice:{valueResponses:mapStrings(p.valueResponses),whyResponses:mapStrings(p.whyResponses),match,conflicts:picks(p.conflicts,2),lifeStage:int(p.lifeStage,0,2)?p.lifeStage:0,matchIndex:int(p.matchIndex,0,10)?p.matchIndex:0,conflictIndex:int(p.conflictIndex,0,2)?p.conflictIndex:0,supportCases:mapStrings(p.supportCases),feedback:{ratings:Array.from({length:3},(_,i)=>Array.isArray(f.ratings)&&int(f.ratings[i],0,5)?f.ratings[i]:0),comment:str(f.comment,1000),status:f.status==="saved"||f.status==="skipped"?f.status:""}},
    audioTimes:{},audioEnabled:c.audioEnabled!==false};
}
export function discoveryPoints(j:Pick<SharedDiscovery,"completed"|"exploredStrengths"|"pointsFloor">){
  return Math.max(int(j.pointsFloor,0,10000000)?j.pointsFloor:0,100*(REFLECTION_IDS.filter(id=>j.completed.includes(id)).length+LENS_IDS.filter(id=>j.exploredStrengths.includes(id)).length));
}
export const discoveryComplete=(j:SharedDiscovery)=>j.legacyComplete===true||REFLECTION_IDS.every(id=>j.completed.includes(id));
export function normalizeDiscovery<T extends SharedDiscovery>(defaults:T,raw:unknown,xp=0,isComplete=false,completedAt=""):T {
  const r=obj(raw);
  const completed=REFLECTION_IDS.filter(id=>strings(r.completed).includes(id));
  const lenses=LENS_IDS.filter(id=>strings(r.exploredStrengths).includes(id));
  return {...defaults,...r,completed,exploredStrengths:lenses,
    answers:Object.fromEntries(REFLECTION_IDS.map(k=>[k,response(obj(r.answers)[k])])) as SharedDiscovery["answers"],
    strengthLensResponses:mapStrings(r.strengthLensResponses),exploredVisuals:mapLists(r.exploredVisuals),explorationSelections:mapLists(r.explorationSelections),
    completionDate:date(r.completionDate)||date(completedAt),pointsFloor:Math.max(int(r.pointsFloor,0,10000000)?r.pointsFloor:0,int(xp,0,10000000)?xp:0),
    legacyComplete:isComplete||r.legacyComplete===true,
    ...(r.classicState?{classicState:{...cleanState(r.classicState),...(obj(r.classicState).interestDraft?{interestDraft:cleanInterest(obj(r.classicState).interestDraft)}:{})}}:{}),
    ...(r.interest?{interest:cleanInterest(r.interest)}:{})} as T;
}
// Prefer the cloud copy for conflicting completed reflections. A cached copy from the
// same cloud revision can safely restore unsynced edits; otherwise only merge unique work.
export function reconcileDiscovery<T extends SharedDiscovery>(remote:T,local:T,matchingRevision:boolean):T{
  if(matchingRevision)return {...local,completed:REFLECTION_IDS.filter(id=>remote.completed.includes(id)||local.completed.includes(id)),
    exploredStrengths:union(remote.exploredStrengths,local.exploredStrengths),pointsFloor:Math.max(discoveryPoints(remote),discoveryPoints(local)),legacyComplete:discoveryComplete(remote)||local.legacyComplete,completionDate:remote.completionDate||local.completionDate} as T;
  const answers={...remote.answers};
  for(const id of REFLECTION_IDS)if(!remote.completed.includes(id)&&local.completed.includes(id))answers[id]=local.answers[id];
  return {...remote,completed:REFLECTION_IDS.filter(id=>remote.completed.includes(id)||local.completed.includes(id)),
    answers,exploredStrengths:union(remote.exploredStrengths,local.exploredStrengths),strengthLensResponses:{...local.strengthLensResponses,...remote.strengthLensResponses},
    exploredVisuals:listsUnion(remote.exploredVisuals,local.exploredVisuals),explorationSelections:listsUnion(remote.explorationSelections,local.explorationSelections),
    pointsFloor:Math.max(discoveryPoints(remote),discoveryPoints(local)),legacyComplete:discoveryComplete(remote)||local.legacyComplete,completionDate:remote.completionDate||local.completionDate,
    classicState:remote.classicState||local.classicState,interest:remote.interest?.complete?remote.interest:local.interest?.complete?local.interest:remote.interest||local.interest} as T;
}
export function classicSnapshot(j:SharedDiscovery){
  const c=obj(j.classicState),draft=cleanInterest(c.interestDraft||j.interest);
  if(j.completed.includes("nextQuest")&&!draft.complete)draft.deferred=true;
  return {...cleanState(c),completed:j.completed,answers:j.answers,exploredStrengths:j.exploredStrengths,strengthLensResponses:j.strengthLensResponses,
    exploredVisuals:j.exploredVisuals,explorationSelections:j.explorationSelections,completionDate:j.completionDate,pointsFloor:discoveryPoints(j),legacyComplete:j.legacyComplete===true,interest:draft};
}
export function validReflection(id:ReflectionId,draft:Response,prior:Response):boolean{
  const activity=CLASSIC_QUESTIONS.find(x=>x.id===id)!;
  return activity.questions.every(q=>{
    const v=draft[q.id],a=Array.isArray(v)?v:v?[v]:[];
    if(q.type==="text")return !q.required||typeof v==="string"&&v.trim().length>0;
    const old=prior[q.id],legacy=Array.isArray(old)?old:old?[old]:[];
    const opts=q.id==="brightest_star"?strings(draft.guiding_stars):[...(q.options||[]),...legacy];
    if(q.type==="single"&&a.length>1)return false;
    if((q.required||q.id==="brightest_star")&&!a.length)return false;
    if(q.min&&a.length<q.min||q.max&&a.length>q.max)return false;
    if(q.exclusive&&a.some(x=>q.exclusive!.includes(x))&&a.length!==1)return false;
    if(a.some(x=>!opts.includes(x)&&!(q.allowOther&&x==="Other")))return false;
    return !a.includes("Other")||!q.allowOther||Boolean(str(draft[q.id+"__other"]).trim());
  });
}
export function mergeClassic<T extends SharedDiscovery>(j:T,payload:unknown):T {
  const r=obj(payload);
  if(!Array.isArray(r.completed)||!r.answers||typeof r.answers!=="object")return j;
  const completed=new Set(j.completed),answers={...j.answers},requested=strings(r.completed);
  const rawInterest=cleanInterest(r.interest);
  const interest=rawInterest.complete?rawInterest:j.interest?.complete?j.interest:rawInterest;
  for(const id of REFLECTION_IDS){
    if(!requested.includes(id))continue;
    const candidate=response(obj(r.answers)[id]);
    if(!validReflection(id,candidate,j.answers[id]))continue;
    const index=REFLECTION_IDS.indexOf(id);
    if(!completed.has(id)&&(!REFLECTION_IDS.slice(0,index).every(x=>completed.has(x))||id==="nextQuest"&&!rawInterest.complete&&!rawInterest.deferred))continue;
    completed.add(id);
    answers[id]={...j.answers[id],...candidate};
  }
  const lens=LENS_IDS.filter(id=>strings(r.exploredStrengths).includes(id));
  const c=cleanState(r);
  if(!rawInterest.complete&&interest.complete)c.interestDraft=rawInterest;
  const next={...j,completed:[...completed],answers,interest,classicState:c,exploredStrengths:union(j.exploredStrengths,lens),
    strengthLensResponses:{...j.strengthLensResponses,...mapStrings(r.strengthLensResponses)},
    exploredVisuals:listsUnion(j.exploredVisuals,mapLists(r.exploredVisuals)),explorationSelections:mapLists(r.explorationSelections),
    completionDate:j.completionDate|| (REFLECTION_IDS.every(id=>completed.has(id))?new Date().toISOString():"")} as T;
  return JSON.stringify(j)===JSON.stringify(next)?j:next;
}
