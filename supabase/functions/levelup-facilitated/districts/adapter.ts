// Use the same native progress implementations as each district's Classic host.
import {classicSnapshot as resumeSnapshot,mergeClassic as resumeMerge} from "./resume.ts";
import "./confidence.mjs";
import "./interview.mjs";
import "./first-day.mjs";
import "./money-moves-income-v1.mjs";
import "./money-moves.mjs";
import {source} from "./first-day-data.mjs";
const G=globalThis as any;
const fdc=G.FDCProgress.make(source.scenes,source.lessons);
const ids=["resume-district","confidence-checkpoint","interview-arena","first-day-challenge","money-moves"];
export const isDistrict=(id:string)=>ids.includes(id);
export const DISTRICT_MARKER="_facilitatedDistrictV1";
export const pendingDistrict=(row:any)=>!!row?.journey_state?.[DISTRICT_MARKER]&&!row.journey_state._districtLinked;
const arr=(v:any)=>Array.isArray(v)?v:[];
const obj=(v:any)=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
export function districtJourney(id:string,row:any,linked=true){
 const raw=linked||row?.journey_state?.[DISTRICT_MARKER]?obj(row?.journey_state):{};
 const xp=Math.max(Number(row?.xp)||0,Number(raw.xp)||0),done=row?.is_complete===true;
 const date=row?.completed_at||raw.completedAt||raw.completionDate||null;
 if(id==="resume-district")return {...raw,xp,completed:arr(raw.completed),answers:obj(raw.answers),completionDate:date||"",...(done?{_districtLegacyComplete:true}:{})};
 if(id==="confidence-checkpoint")return G.CCProgress.normalize({...raw,xp,complete:done||raw.complete===true,completionDate:date});
 if(id==="interview-arena")return {...raw,xp,scene:Number(raw.scene)||0,earned:arr(raw.earned),done:arr(raw.done),answers:obj(raw.answers),flips:arr(raw.flips),videos:arr(raw.videos),reflection:obj(raw.reflection),complete:done||raw.complete===true,startedAt:raw.startedAt||row?.started_at||new Date().toISOString(),completedAt:date};
 if(id==="first-day-challenge")return fdc.normalize({...raw,xp,complete:done||raw.complete===true,completedAt:date});
 if(id==="money-moves")return G.MoneyMovesProgress.normalize({...raw,xp,finished:done||raw.finished===true,completedAt:date});
 throw Error("Unknown district");
}
export function districtSnapshot(id:string,j:any){
 if(id==="resume-district")return resumeSnapshot(j);
 if(id==="confidence-checkpoint")return G.CCProgress.snapshot(j);
 if(id==="interview-arena")return G.IAProgress.snapshot(j);
 if(id==="first-day-challenge")return fdc.snapshot(j);
 if(id==="money-moves")return G.MoneyMovesProgress.normalize(j);
 throw Error("Unknown district");
}
export function districtMerge(id:string,j:any,frame:any){
 if(!frame||typeof frame!=="object"||Array.isArray(frame))throw Error("Invalid district snapshot");
 if(id==="resume-district")return resumeMerge(j,frame);
 if(id==="confidence-checkpoint")return G.CCProgress.mergeClassic(j,frame);
 if(id==="interview-arena")return G.IAProgress.merge(j,frame);
 if(id==="first-day-challenge")return fdc.mergeClassic(j,frame);
 if(id==="money-moves")return G.MoneyMovesProgress.mergeClassic(j,frame);
 throw Error("Unknown district");
}
export function districtComplete(id:string,j:any){
 if(id==="resume-district")return j._districtLegacyComplete===true||arr(j.completed).includes("reflection");
 if(id==="money-moves")return j.finished===true;
 return j.complete===true;
}
export function districtMergeLinked(id:string,prior:any,fac:any){
 const remote=districtJourney(id,prior),local=districtJourney(id,fac,false);
 if(!pendingDistrict(fac))return remote;
 let merged;
 if(id==="resume-district") {
   merged=resumeMerge(remote,resumeSnapshot(local));
   // Preserve existing account answers for overlapping completed work.
   const answers={...merged.answers};
   for(const [k,v] of Object.entries(remote.answers||{})){if(v&&typeof v==="object"&&!Array.isArray(v))answers[k]={...obj(answers[k]),...obj(v)};else if(typeof v==="string"?v.trim():Array.isArray(v)?v.length:v!=null)answers[k]=v}
   merged={...merged,answers,xp:Math.max(merged.xp,remote.xp,local.xp),_districtLegacyComplete:districtComplete(id,remote)||districtComplete(id,local)};
 }else{
   const api=id==="confidence-checkpoint"?G.CCProgress:id==="interview-arena"?G.IAProgress:id==="first-day-challenge"?fdc:G.MoneyMovesProgress;
   merged=api.mergeCloud(local,remote);
 }
 delete merged[DISTRICT_MARKER];delete merged._districtLinked;delete merged.facilitatedSession;
 return merged;
}
export function districtPayload(id:string,prior:any,j:any,extra:any={}){
 const xp=Math.max(Number(prior?.xp)||0,Number(j.xp)||0),is_complete=!!(prior?.is_complete||districtComplete(id,j));
 const now=new Date(Math.max(Date.now(),Date.parse(prior?.updated_at||"")+1||0)).toISOString();
 return {...extra,journey_state:{...j,xp},xp,is_complete,started_at:prior?.started_at||now,completed_at:prior?.completed_at||(is_complete?j.completedAt||j.completionDate||now:null),updated_at:now};
}
// Authoritative counts for classroom activities; no private answers leave the progress endpoint.
export function districtLessonDone(id:string,j:any,page:number){
 const s:any=districtSnapshot(id,j);
 if(id==="resume-district"){
 const required=[[],[],[],[],["skill-teamwork","skill-leadership","skill-communication","skill-reliability","skill-problem"],["source-sports","source-volunteering","source-school-projects","source-teamwork","source-caregiving"],["translator"],["email"],["anatomy"],["tip-too-long","tip-no-focus","tip-unprofessional","tip-confusing-templates","tip-ats-scanner","tip-ats-approved","tip-right-path","tip-r-sum-quest-tip"],["recruiter-bonus"],["keywords"],["brand"],["integrity"],["builder"],["reflection"],[]];
 return page===16?["saved","skipped"].includes(s.survey?.status):Boolean(required[page]?.length&&required[page].every(k=>s.completed.includes(k)))}
 if(id==="confidence-checkpoint"){const k=["welcome","scan","icons","needs","kit","situations","routine","reflection"][page];return k==="welcome"?!!s.reviewed.welcome:k==="icons"?Object.keys(s.viewed).length>=4:!!s.earned[k]}
 if(id==="interview-arena"){const required=[["entry"],["awareness"],["phone","email"],["flip:outfit","flip:resume","flip:notebook","flip:questions","flip:route","flip:pma"],["energy"],["lobby"],["one"],["panel"],["virtual"],["follow"],["complete"],["reflection"]];return !!required[page]?.every(k=>s.done.includes(k))}
 if(id==="first-day-challenge")return !!fdc.ready(j,page);
 if(id==="money-moves")return s.done.includes(G.MoneyMovesProgress.ids[page])||s.reviewed.includes(page);
 return false;
}
export function districtResult(id:string,row:any,linked=true){
 const j=districtJourney(id,row,linked);
 const lengths=[17,8,12,16,16],n=lengths[ids.indexOf(id)];
 return {snapshot:districtSnapshot(id,j),xp:Number(row?.xp)||0,is_complete:!!row?.is_complete,revision:row?.updated_at||null,lessons:Array.from({length:n},(_,i)=>districtLessonDone(id,j,i))};
}
