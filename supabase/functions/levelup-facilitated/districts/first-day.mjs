/* First Day Challenge: one native journey, two presentation modes. */
(function(root){
'use strict';
const groups=[
 {id:'welcome',native:[1,2]},
 {id:'night',native:[3,4,19],branch:19,cards:['missedCommunication','lostTrust'],activities:['missedShiftRecovery']},
 {id:'prepare',native:[5],cards:['uniform','badge','shoes','essentials'],activities:['loadoutPlan']},
 {id:'route',native:[6,21],activities:['route'],clock:true},
 {id:'morning',native:[7,20],branch:20,cards:['firstImpression','lateTrust','teamImpact','harderRoad'],activities:['lateRecovery','punctuality']},
 {id:'orientation',native:[8],activities:['orientation','team']},
 ...['connections','rush','help','teamwork','customer','initiative','gossip','feedback','growth'].map((activity,i)=>({id:activity,native:[9+i],activities:[activity]})),
 {id:'first30',native:[18]}
];
const make=(scenes,lessons)=>{
 const ids=new Set([...Object.keys(lessons),'branch-19','branch-20','branch-21','clocktower','reflection']);
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
 const list=x=>Array.isArray(x)?x.filter(v=>typeof v==='string'):[];
 const union=(a,b)=>[...new Set([...list(a),...list(b)])];
 const pts=x=>Math.max(0,Number.isFinite(Number(x))?Number(x):0);
 const current=x=>Number.isInteger(x)&&x>=1&&x<=21?x:1;
 const has=(s,k)=>list(s.completed).includes(k);
 const key=(type,id)=>{const sc=scenes.find(s=>s.spots.some(h=>h[5]===type&&h[6]===id));const h=sc?.spots.find(h=>h[5]===type&&h[6]===id);return h?sc.n+'-'+h[0]:null};
 const infoKey=id=>key('info',id),branchKey=id=>key('branch',id);
 const returnKey=id=>{const s=scenes.find(x=>x.n===id);const h=s?.spots.find(h=>['return','nextstate'].includes(h[5]));return h?id+'-'+h[0]:null};
 const seen=(s,k)=>!!k&&list(s.explored).includes(k);
 const score=(id,answers)=>id.startsWith('branch-')?25:id==='clocktower'?40:id==='reflection'?50:lessons[id]?.[2]?.includes(answers[id])?(answers[id]===lessons[id][2][lessons[id][3]]?25:10):null;
 const knownAward=(id,n)=>id.startsWith('branch-')?n===25:id==='clocktower'?n===40:id==='reflection'?n===50:!!lessons[id]&&(n===10||n===25);
 const sectionIndex=n=>Math.max(0,groups.findIndex(g=>g.native.includes(current(n))));
 function decisions(s){
   const d={...obj(s.classicState?.decisions)},idx=sectionIndex(s.current);
   if(idx>0||seen(s,key('go',3))||s.complete)d.welcome=true;
   for(const b of [19,20]){
    const index=groups.findIndex(g=>g.branch===b),g=groups[index],done=has(s,'branch-'+b)&&g.cards.every(k=>seen(s,infoKey(k)))&&has(s,g.activities[0]);
    if(done&&(idx>index||seen(s,returnKey(b))||s.current===4||s.complete))d['branch-'+b]=true;
   }
   return d;
 }
 function ready(s,i,d=decisions(s)){
  const g=groups[i];
  if(i===0)return !!d.welcome;
  if(i===15)return s.complete===true||has(s,'reflection');
  if(g.branch&&(!has(s,'branch-'+g.branch)||!d['branch-'+g.branch]))return false;
  return (g.cards||[]).every(k=>seen(s,infoKey(k)))&&(g.activities||[]).every(k=>has(s,k));
 }
 function unlocked(s,d=decisions(s)){if(s.complete||has(s,'reflection'))return 15;const i=groups.findIndex((g,i)=>!ready(s,i,d));return i===-1?15:i}
 function normalize(s={}){
   s=obj(s);
   const complete=!!s.complete||has(s,'reflection');
   const completed=union(s.completed,complete?['reflection']:[]);
   const awards=Object.fromEntries(Object.entries(obj(s.awards)).filter(([id,n])=>completed.includes(id)&&ids.has(id)&&knownAward(id,n)));
   // Preserve the exact historical total. Only infer old item-level credits if the
   // inferred sum agrees with the saved total; old replays could change answers.
   const inferred={...awards};for(const id of completed){if(ids.has(id)&&!Object.hasOwn(inferred,id)){const v=score(id,obj(s.answers));if(v!==null)inferred[id]=v}}
   const exact=Object.values(inferred).reduce((n,k)=>n+k,0)===pts(s.xp)&&completed.every(id=>!ids.has(id)||Object.hasOwn(inferred,id));
   return {...s,current:current(s.current),xp:pts(s.xp),completed,explored:union(s.explored,[]),answers:{...obj(s.answers)},awards:exact?inferred:awards,classicState:{...obj(s.classicState),decisions:decisions({...s,completed,complete}),roundAnswers:validRounds(s.classicState?.roundAnswers)},complete,completedAt:s.completedAt||null};
 }
 function validRounds(a){const out=[];if(Array.isArray(a))for(let i=0;i<Math.min(a.length,4);i++){if(!Number.isInteger(a[i])||a[i]<0||a[i]>2)break;out.push(a[i])}return out}
 function snapshot(raw){
   const s=normalize(raw),d=decisions(s);
   return {version:1,index:Math.min(sectionIndex(s.current),unlocked(s,d)),xp:s.xp,completed:s.completed,explored:s.explored,answers:s.answers,awards:s.awards,decisions:d,roundAnswers:s.classicState.roundAnswers,complete:s.complete,completedAt:s.completedAt};
 }
 function mergeClassic(raw,frame){
  const s=normalize(raw);if(frame?.version!==1||!Array.isArray(frame.completed)||!Array.isArray(frame.explored))return s;
  const requested=new Set(list(frame.completed)),explorations=new Set(list(frame.explored)),a=obj(frame.answers),d={...s.classicState.decisions};
  const mark=(id,n)=>{if(has(s,id))return;s.completed.push(id);s.awards[id]=n;s.xp+=n};
  const explore=k=>{if(k&&explorations.has(k)&&!seen(s,k))s.explored.push(k)};
  const answer=id=>{if(!requested.has(id)||has(s,id)||!lessons[id]?.[2].includes(a[id]))return;s.answers[id]=a[id];mark(id,score(id,a))};
  if(frame.decisions?.welcome===true)d.welcome=true;
  for(let i=1;i<15;i++){
   if(i>unlocked(s,d))break;
   const g=groups[i];
   if(g.branch&&requested.has('branch-'+g.branch)){
    mark('branch-'+g.branch,25);explore(branchKey(g.branch));
    for(const c of g.cards)explore(infoKey(c));
    if(g.cards.every(k=>seen(s,infoKey(k))))answer(g.activities[0]);
    if(has(s,g.activities[0])&&g.cards.every(k=>seen(s,infoKey(k)))&&frame.decisions?.['branch-'+g.branch]===true){d['branch-'+g.branch]=true;const k=returnKey(g.branch);if(k&&!seen(s,k))s.explored.push(k)}
    if(d['branch-'+g.branch])for(const id of g.activities.slice(1))answer(id);
   }else if(!g.branch){
    for(const c of g.cards||[])explore(infoKey(c));
    if((g.cards||[]).every(k=>seen(s,infoKey(k))))for(const id of g.activities||[])answer(id);
   }
   if(g.clock&&requested.has('branch-21')){
    mark('branch-21',25);explore(branchKey(21));
    const r=validRounds(frame.roundAnswers);if(r.length>=s.classicState.roundAnswers.length)s.classicState.roundAnswers=r;
    if(requested.has('clocktower')&&r.length===4&&!has(s,'clocktower')){s.answers.clocktower='Four time-management rounds completed';mark('clocktower',40)}
   }
  }
  if(requested.has('reflection')&&!has(s,'reflection')&&groups.slice(0,-1).every((_,i)=>ready(s,i,d))){
   mark('reflection',50);s.complete=true;s.completedAt=new Date().toISOString();s.answers.reflection={replacedBy:'first30',completedVia:'scene18-handoff'};
  }
  s.classicState.decisions=d;
  const i=Math.max(0,Math.min(unlocked(s,d),Number.isInteger(frame.index)?frame.index:sectionIndex(s.current))),g=groups[i];
  s.current=g.native[0];
  if(i===0&&d.welcome)s.current=2;
  if(g.branch&&has(s,'branch-'+g.branch)&&!d['branch-'+g.branch])s.current=g.branch;
  if(g.branch===19&&d['branch-19'])s.current=4;
  if(g.branch===20&&d['branch-20'])s.current=7;
  return s;
 }
 function mergeCloud(local,remote,preferLocalCursor=false){
   if(!remote)return normalize(local);if(!local)return normalize(remote);
   const l=normalize(local),r=normalize(remote),latest=preferLocalCursor||Date.parse(l.savedAt||0)>=Date.parse(r.savedAt||0)?l:r,older=latest===l?r:l;
   // Start from the larger historic total; add only unique, identifiable activities.
   const base=l.xp>=r.xp?l:r,other=base===l?r:l;
   let added=0;for(const id of other.completed)if(!has(base,id)&&ids.has(id))added+=other.awards[id]??score(id,other.answers)??0;
   const xp=Math.max(l.xp,r.xp,Math.min(565,base.xp+added));
   const complete=l.complete||r.complete;
   const awards={...other.awards,...base.awards};
   const decisions={...l.classicState.decisions,...r.classicState.decisions};
   for(const k of Object.keys(l.classicState.decisions))if(l.classicState.decisions[k])decisions[k]=true;
   return normalize({...older,...latest,xp,completed:union(l.completed,r.completed),explored:union(l.explored,r.explored),answers:{...older.answers,...latest.answers},awards,classicState:{...latest.classicState,decisions,roundAnswers:l.classicState.roundAnswers.length>=r.classicState.roundAnswers.length?l.classicState.roundAnswers:r.classicState.roundAnswers},complete,completedAt:l.completedAt&&r.completedAt?(l.completedAt<r.completedAt?l.completedAt:r.completedAt):l.completedAt||r.completedAt});
 }
 return {snapshot,mergeClassic,mergeCloud,normalize,unlocked,ready,sectionIndex,groups,score};
};
if(typeof module!=='undefined')module.exports={make};else root.FDCProgress={make};
})(typeof window!=='undefined'?window:globalThis);
