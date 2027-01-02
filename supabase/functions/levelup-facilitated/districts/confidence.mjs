/* One Confidence Checkpoint journey, shared by both presentation modes. */
(function(root){
'use strict';
const groups=[
 {id:'welcome',native:[0]},{id:'scan',native:[1,2]},{id:'icons',native:[3,4,5]},
 {id:'needs',native:[6,7]},{id:'kit',native:[8,9,10]},
 {id:'situations',native:[11,12]},{id:'routine',native:[13]},{id:'reflection',native:[14,15]}
];
const awards=Object.freeze({scan:50,needs:75,kit:50,situations:75,routine:50,reflection:75});
const iconKeys=['4-0','4-1','4-2','4-3'],MAX=435;
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const keys=Object.keys(awards),finite=x=>Number.isFinite(Number(x))?Math.max(0,Math.round(Number(x))):0;
const scene=x=>Number.isInteger(x)&&x>=0&&x<16?x:0;
const index=n=>groups.findIndex(g=>g.native.includes(scene(n)));
const credit=s=>keys.reduce((n,k)=>n+(s.earned[k]?awards[k]:0),0)+iconKeys.reduce((n,k)=>n+(s.viewed[k]?15:0),0);
const knownFlags=(v,allowed)=>Object.fromEntries(allowed.filter(k=>!!obj(v)[k]).map(k=>[k,true]));
function normalize(raw={}){
 const s=obj(raw),complete=s.complete===true||!!obj(s.earned).reflection;
 const earned={...obj(s.earned)},viewed={...obj(s.viewed)};
 // Prior native completion is authoritative: all preceding activities were gated.
 // Restore missing historical flags without awarding new points or inventing answers.
 if(complete){for(const k of keys)earned[k]=true;for(const k of iconKeys)viewed[k]=true}
 return {...s,scene:scene(s.scene),xp:finite(s.xp),earned,viewed,answers:{...obj(s.answers)},narrated:{...obj(s.narrated)},settings:{...obj(s.settings)},classicState:{...obj(s.classicState),welcome:!!(obj(s.classicState).welcome||scene(s.scene)>0||complete)},complete,completionDate:s.completionDate||null};
}
const done=(s,id)=>id==='welcome'?s.classicState.welcome:id==='icons'?iconKeys.every(k=>s.viewed[k]):!!s.earned[id];
function unlocked(s){if(s.complete)return 7;const i=groups.findIndex((g,i)=>i>0&&!done(s,g.id));return i<0?7:i}
function snapshot(raw){
 const s=normalize(raw);
 return {version:1,section:Math.min(index(s.scene),unlocked(s)),xp:s.xp,pointAdjustment:s.xp-credit(s),earned:knownFlags(s.earned,keys),viewed:knownFlags(s.viewed,iconKeys),answers:{...s.answers},reviewed:{welcome:s.classicState.welcome,...Object.fromEntries(groups.slice(1).filter(g=>done(s,g.id)).map(g=>[g.id,true]))},complete:s.complete,completionDate:s.completionDate,settings:{large:!!s.settings.large}};
}
const answerKeys={scan:['scanHabits','habitGoal'],needs:['needs','supportNote'],kit:['kit'],situations:['situations'],routine:['clothesWhen','washWhen','teethWhen','bagWhen','reminder'],reflection:['confidence','practice']};
const choices={
 scanHabits:['Set out clean clothes','Bathed or showered','Brush teeth and check breath','Clean hands and nails','Pack what I need','Plan enough travel time'],
 needs:['Cost of hygiene products','Access to laundry','Access to a shower or reliable housing','Transportation','Work, school, or family schedule','Help building a routine','Nothing right now','Something I want to discuss privately with my Career Coach'],
 kit:['Clean shirt or uniform','Deodorant','Toothbrush or breath care','Hair care item','Water bottle','Documents or identification','Notebook and pen','Transportation plan']
};
const times=['','The night before','In the morning','Before leaving','At the workplace'],confidence=['Extremely confident','Somewhat confident','Neutral','Somewhat not confident','Extremely not confident'];
function safeAnswer(k,v){
 if(choices[k])return Array.isArray(v)?[...new Set(v.filter(x=>choices[k].includes(x)))]:undefined;
 if(k==='situations')return v==='All three readiness situations completed'?v:undefined;
 if(k==='confidence')return confidence.includes(v)?v:undefined;
 if(['clothesWhen','washWhen','teethWhen','bagWhen'].includes(k))return times.includes(v)?v:undefined;
 if(typeof v!=='string')return undefined;
 return v.slice(0,['supportNote','practice'].includes(k)?1500:500);
}
function add(s,n){if(!s.complete)s.xp=Math.max(s.xp,Math.min(MAX,s.xp+n))}
function mergeClassic(raw,frame){
 const s=normalize(raw);
 if(frame?.version!==1||!frame.earned||!frame.viewed||!frame.answers)return s;
 const f=obj(frame),ans=obj(f.answers),earned=knownFlags(f.earned,keys),viewed=knownFlags(f.viewed,iconKeys);
 if(f.reviewed?.welcome===true)s.classicState.welcome=true;
 for(let i=1;i<groups.length;i++){
  if(i>unlocked(s))break;
  const id=groups[i].id;
  if(id==='icons'){for(const k of iconKeys)if(viewed[k]&&!s.viewed[k]){s.viewed[k]=true;add(s,15)}continue}
  if(!earned[id])continue;
  if(id==='situations'&&!s.earned[id]&&(!Array.isArray(f.scenarioProof)||f.scenarioProof.join(',')!=='1,0,2'))continue;
  const supplied={};
  for(const k of answerKeys[id])if(Object.hasOwn(ans,k)){const v=safeAnswer(k,ans[k]);if(v!==undefined)supplied[k]=v}
  if(id==='reflection'&&!s.earned.reflection&&(!supplied.confidence||!supplied.practice?.trim()))continue;
  if(id==='reflection'&&s.complete&&(!supplied.confidence||!supplied.practice?.trim()))continue;
  if(id==='situations'&&supplied.situations!=='All three readiness situations completed')continue;
  if(id==='needs'&&supplied.needs?.includes('Nothing right now')&&supplied.needs.length>1)supplied.needs=supplied.needs.filter(v=>v!=='Nothing right now');
  Object.assign(s.answers,supplied);
  if(!s.earned[id]){s.earned[id]=true;add(s,awards[id])}
  if(id==='reflection'){s.complete=true;s.completionDate=s.completionDate||new Date().toISOString()}
 }
 if(typeof f.settings?.large==='boolean')s.settings.large=f.settings.large;
 const i=Math.max(0,Math.min(unlocked(s),Number.isInteger(f.section)?f.section:index(s.scene)));
 if(index(s.scene)!==i)s.scene=groups[i].native[0];
 if(i===7&&s.complete)s.scene=15;
 return s;
}
function mergeCloud(local,remote,preferLocalCursor=false){
 if(!local)return normalize(remote);if(!remote)return normalize(local);
 const l=normalize(local),r=normalize(remote);
 const stamp=s=>Date.parse(s.updatedAt||'')||0;
 const latest=preferLocalCursor||stamp(l)>=stamp(r)?l:r,older=latest===l?r:l;
 const base=l.xp>=r.xp?l:r,other=base===l?r:l;
 let delta=0;
 if(!base.complete){
  for(const k of keys)if(other.earned[k]&&!base.earned[k])delta+=awards[k];
  for(const k of iconKeys)if(other.viewed[k]&&!base.viewed[k])delta+=15;
 }
 const complete=l.complete||r.complete;
 // Preserve answers from the state that actually completed a given activity.
 const answers={...older.answers,...latest.answers};
 for(const [id,fields] of Object.entries(answerKeys)){
  if(older.earned[id]&&!latest.earned[id])for(const k of fields)if(Object.hasOwn(older.answers,k))answers[k]=older.answers[k];
 }
 const dates=[l.completionDate,r.completionDate].filter(Boolean).sort();
 return normalize({...older,...latest,scene:latest.scene,xp:Math.max(l.xp,r.xp,Math.min(MAX,base.xp+delta)),
   earned:{...older.earned,...latest.earned,...knownFlags(l.earned,keys),...knownFlags(r.earned,keys)},
   viewed:{...older.viewed,...latest.viewed,...knownFlags(l.viewed,iconKeys),...knownFlags(r.viewed,iconKeys)},
   narrated:{...older.narrated,...latest.narrated,...Object.fromEntries([...Object.keys(l.narrated),...Object.keys(r.narrated)].filter(k=>l.narrated[k]||r.narrated[k]).map(k=>[k,true]))},
   answers,settings:{...older.settings,...latest.settings},classicState:{...older.classicState,...latest.classicState,welcome:l.classicState.welcome||r.classicState.welcome},
   complete,completionDate:dates[0]||null});
}
const api={groups,awards,MAX,normalize,snapshot,mergeClassic,mergeCloud,credit};
root.CCProgress=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
