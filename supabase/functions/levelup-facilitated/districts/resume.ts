// The Classic frame submits activity state; the existing journey remains authoritative.
export const CLASSIC_AWARDS: Readonly<Record<string, number>> = Object.freeze({
  'skill-teamwork':25,'skill-leadership':25,'skill-communication':25,'skill-reliability':25,'skill-problem':25,
  'source-sports':50,'source-volunteering':50,'source-school-projects':50,'source-teamwork':50,'source-caregiving':50,
  translator:125,email:75,anatomy:50,
  'tip-too-long':25,'tip-no-focus':25,'tip-unprofessional':25,'tip-confusing-templates':25,
  'tip-ats-scanner':25,'tip-ats-approved':25,'tip-right-path':25,'tip-r-sum-quest-tip':25,
  'recruiter-bonus':100,keywords:75,brand:50,integrity:75,builder:50,reflection:100,
});
const names=['Sports','Volunteering','School Projects','Teamwork','Caregiving'];
const sourceId=(name:string)=>'source-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
const tips=Object.keys(CLASSIC_AWARDS).filter(id=>id.startsWith('tip-'));
const required=Object.keys(CLASSIC_AWARDS).filter(id=>id!=='reflection'&&id!=='recruiter-bonus');
type Dict=Record<string,unknown>;
type Snapshot={xp:number;completed:string[];answers:object;completionDate:string;classicState?:Dict};
const obj=(x:unknown):Dict=>x&&typeof x==='object'&&!Array.isArray(x)?x as Dict:{};
const str=(x:unknown)=>typeof x==='string'?x.slice(0,10000):'';
const int=(x:unknown,min:number,max:number)=>typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max;
const indices=(x:unknown,max:number)=>Array.isArray(x)?[...new Set(x.filter(n=>int(n,0,max)))]:[];
const picks=(x:unknown,keys:string[],max:number)=>Object.fromEntries(keys.filter(k=>int(obj(x)[k],0,max)).map(k=>[k,obj(x)[k]]));
const stringKeys=['task','action','skill','result','bullet','recruiterStack','recruiterTakeaway','keywordTakeaway','digitalTakeaway','integrityTakeaway','emailTakeaway','support','lesson','addThisWeek','nextAction'];
function cleanState(raw:Dict):Dict{
  const survey=obj(raw.survey);
  return {
    page:int(raw.page,0,16)?raw.page:0,
    visited:indices(raw.visited,16),anatomySeen:indices(raw.anatomySeen,4),
    emailIndex:int(raw.emailIndex,0,4)?raw.emailIndex:0,emailPicks:picks(raw.emailPicks,['0','1','2','3','4'],1),
    quizPicks:picks(raw.quizPicks,tips,1),
    comparisonSeen:indices(raw.comparisonSeen,2),
    savedSources:Object.fromEntries(names.filter(n=>obj(raw.savedSources)[n]===true).map(n=>[n,true])),
    survey:{ratings:Array.from({length:3},(_,i)=>Array.isArray(survey.ratings)&&int(survey.ratings[i],0,5)?survey.ratings[i]:0),comment:str(survey.comment),status:survey.status==='saved'||survey.status==='skipped'?survey.status:''},
    video:raw.video!==false,videoDefaultV2:true,
  };
}
export function classicSnapshot(j:Snapshot){
  const c=obj(j.classicState),earned=Array.isArray(c.classicAwarded)?c.classicAwarded:[];
  // Recognize equivalent activities performed in Immersive or in the previous Classic module.
  const legacy=j.completed.filter(id=>Object.hasOwn(CLASSIC_AWARDS,id)&&!earned.includes(id));
  const a=obj(j.answers);
  return {...cleanState(c),page:int(c.page,0,16)?c.page:0,
    xp:j.xp,completed:j.completed.filter(id=>Object.hasOwn(CLASSIC_AWARDS,id)),completionDate:j.completionDate,
    answers:{...a,experienceFit:obj(a.experienceFit),experienceResponses:obj(a.experienceResponses),
      skillReflections:obj(a.skillReflections),skillRecognition:obj(c.skillRecognition)},
    legacy,anatomySeen:legacy.includes('anatomy')?[0,1,2,3,4]:indices(c.anatomySeen,4),
    comparisonSeen:tips.every(id=>legacy.includes(id))?[0,1,2]:indices(c.comparisonSeen,2),
  };
}
export function mergeClassic<T extends Snapshot>(j:T,payload:unknown):T{
  const raw=obj(payload);
  if(!Array.isArray(raw.completed)||!raw.answers||typeof raw.answers!=='object')return j;
  const c=cleanState(raw),a=obj(raw.answers),prev=obj(j.answers),old=obj(j.classicState);
  const answers:Dict={...prev};
  for(const key of stringKeys)if(typeof a[key]==='string')answers[key]=str(a[key]);
  if(names.includes(a.experienceSource as string))answers.experienceSource=a.experienceSource;
  if(Array.isArray(a.experienceSkills))answers.experienceSkills=a.experienceSkills.filter(x=>typeof x==='string').slice(0,10).map(str);
  if(typeof a.experienceNote==='string')answers.experienceNote=str(a.experienceNote);
  const fit={...obj(prev.experienceFit)},responses={...obj(prev.experienceResponses)};
  for(const name of names){
    const f=obj(a.experienceFit)[name];
    if(f==='use'||f==='not-me')fit[name]=f;
    const r=obj(obj(a.experienceResponses)[name]);
    if(Array.isArray(r.skills)&&typeof r.note==='string')responses[name]={skills:r.skills.filter(x=>typeof x==='string').slice(0,10).map(str),note:str(r.note)};
  }
  answers.experienceFit=fit;answers.experienceResponses=responses;
  const recognition=picks(a.skillRecognition,['teamwork','leadership','communication','reliability','problem'],2);
  const completed=new Set(j.completed),earned=new Set(Array.isArray(old.classicAwarded)?old.classicAwarded.filter(id=>typeof id==='string'):[]);
  let xp=j.xp;
  const requested=new Set(raw.completed.filter(id=>typeof id==='string'));
  for(const [id,points] of Object.entries(CLASSIC_AWARDS)){
    if(!requested.has(id)||completed.has(id))continue;
    if(id.startsWith('source-')){
      const name=names.find(n=>sourceId(n)===id)!;
      const r=obj(responses[name]);
      if(fit[name]!=='not-me'&&!(fit[name]==='use'&&Array.isArray(r.skills)&&r.skills.length&&str(r.note).trim()&&obj(c.savedSources)[name]===true))continue;
    }
    if(id.startsWith('skill-')){
      const skill=id.slice(6),correct:Dict={teamwork:1,leadership:0,communication:2,reliability:1,problem:0};
      if(recognition[skill]!==correct[skill])continue;
    }
    if(id==='anatomy'&&indices(c.anatomySeen,4).length!==5)continue;
    if(id==='email'&&Object.keys(obj(c.emailPicks)).length!==5)continue;
    if(id==='recruiter-bonus'&&(!completed.has('anatomy')||tips.filter(t=>completed.has(t)).length<3))continue;
    if(id==='reflection'){
      if(!required.every(k=>completed.has(k))||!str(answers.lesson).trim()||!str(answers.addThisWeek).trim()||!str(answers.nextAction).trim())continue;
      const legacyTips=tips.filter(t=>j.completed.includes(t)&&!earned.has(t));
      if(!tips.every(t=>legacyTips.includes(t)||int(obj(c.quizPicks)[t],0,1)))continue;
      if(legacyTips.length!==tips.length&&indices(c.comparisonSeen,2).length!==3)continue;
      if(!names.every(n=>{const id=sourceId(n),r=obj(responses[n]);return (j.completed.includes(id)&&!earned.has(id))||fit[n]==='not-me'||(fit[n]==='use'&&Array.isArray(r.skills)&&r.skills.length&&str(r.note).trim()&&obj(c.savedSources)[n]===true)}))continue;
    }
    completed.add(id);earned.add(id);xp+=points;
  }
  const next={...j,xp,completed:[...completed],answers,completionDate:j.completionDate||(completed.has('reflection')?new Date().toISOString():''),
    classicState:{...c,skillRecognition:recognition,classicAwarded:[...earned]}};
  return JSON.stringify(next)===JSON.stringify(j)?j:next as T;
}
