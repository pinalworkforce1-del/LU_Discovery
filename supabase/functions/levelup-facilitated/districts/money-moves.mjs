/* One Money Moves journey for Classic and Immersive. Existing historical point totals are preserved. */
(function(root){
'use strict';
const Income=typeof module!=='undefined'?require('./money-moves-income-v1.js')||globalThis.MoneyMovesIncome:root.MoneyMovesIncome;
const I=Income.normalizeScenario?Income:globalThis.MoneyMovesIncome;
const ids=['enter','journey','start','freedom','boss','tenpct','credit','minimum','mirage','emergency','timeline','reputation','career','habits','commitments','calculator'];
const awards={start:50,freedom:75,boss:100,tenpct:50,credit:100,minimum:75,mirage:75,emergency:100,timeline:50,reputation:75,career:50,habits:75,commitments:100,calculator:125};
const required=['enter','start','boss','credit','habits','commitments'];
const knownCareers=['Healthcare','Skilled Trades','Information Technology','Advanced Manufacturing','Business','Entrepreneurship'];
const legacyPicks=['Food Service','Warehouse','Student','Retail','Gamer','Entrepreneur'].map(x=>'pick:'+x);
const allowed=new Set([...ids,'richLeft','richRight',...knownCareers.map(x=>'career:'+x),...legacyPicks]);
const list=x=>Array.isArray(x)?x:[],uniq=x=>[...new Set(x)],str=(v,n=140)=>typeof v==='string'?v.slice(0,n):'',finite=(v,d=0)=>Number.isFinite(Number(v))?Math.max(0,Math.floor(Number(v))):d;
const cursor=x=>Math.min(15,finite(x)),date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?x:null;
const pickList=(x,n)=>uniq(list(x).filter(v=>typeof v==='string').map(v=>str(v))).slice(0,n);
const validSavings=s=>{const calc=I.calculate(s?.wage,s?.hours);return calc?{...calc,incomeRevision:finite(s.incomeRevision)}:null};
const index=k=>k==='richLeft'||k==='richRight'?3:k.startsWith('career:')?12:k.startsWith('pick:')?2:ids.indexOf(k);
const has=(s,k)=>s.done.includes(k);
const sum=done=>Object.entries(awards).reduce((n,[id,v])=>n+(done.includes(id)?v:0),0);
const gate=(done,i)=>required.every(id=>index(id)>=i||done.includes(id));
function normalize(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 const done=uniq(list(raw.done).filter(k=>typeof k==='string'&&allowed.has(k)));
 if(done.some(k=>legacyPicks.includes(k))&&!done.includes('start'))done.push('start');
 const finished=raw.finished===true||done.includes('calculator');
 if(finished&&!done.includes('calculator'))done.push('calculator');
 const scene=cursor(raw.scene),explicit=Object.hasOwn(raw,'furthest');
 const evidence=Math.max(0,...done.map(index),...list(raw.reviewed).filter(Number.isInteger).map(i=>Math.min(15,i+1)));
 const furthest=finished?15:Math.max(scene,cursor(raw.furthest),evidence);
 const reviewed=uniq([...list(raw.reviewed).filter(i=>Number.isInteger(i)&&i>=0&&i<=15),...(!explicit||finished?Array.from({length:finished?16:furthest},(_,i)=>i):[])]);
 const n=I.normalizeScenario(raw.incomeScenario);
 const career=knownCareers.includes(raw.career)?raw.career:'';
 const careerExplored=uniq([...list(raw.careerExplored).filter(c=>knownCareers.includes(c)),...knownCareers.filter(c=>done.includes('career:'+c))]);
 return {version:1,scene,furthest,reviewed,done,xp:finite(raw.xp),muted:raw.muted===true,startingPoint:str(raw.startingPoint,60),incomeScenario:n,incomeRevision:finite(raw.incomeRevision),triggers:pickList(raw.triggers,2),career,careerExplored,leaveHabit:str(raw.leaveHabit),buildHabit:str(raw.buildHabit),commitments:pickList(raw.commitments,2),moneyMove:str(raw.moneyMove),lastSavings:validSavings(raw.lastSavings),finished,emergencyEvent:Number.isInteger(raw.emergencyEvent)&&raw.emergencyEvent>=0&&raw.emergencyEvent<4?raw.emergencyEvent:null,accountId:typeof raw.accountId==='string'?raw.accountId:null,startedAt:date(raw.startedAt),savedAt:date(raw.savedAt),completedAt:date(raw.completedAt)};
}
function mergeClassic(raw,frame){
 const base=normalize(raw);
 if(frame?.version!==1||!Array.isArray(frame.done)||!Array.isArray(frame.reviewed))return base;
 const incoming=normalize(frame),req=new Set(incoming.done),next={...base,done:[...base.done],reviewed:[...base.reviewed]};
 const mark=k=>{if(!has(next,k)){next.done.push(k);next.xp+=awards[k]||0}};
 const maxClaim=Math.max(base.furthest,incoming.furthest);
 let reached=base.furthest;
 for(let i=0;i<=15;i++){
  if(i>maxClaim||i>base.furthest&&!gate(next.done,i))break;
  reached=Math.max(reached,i);
  for(const k of ['richLeft','richRight',...knownCareers.map(c=>'career:'+c)])if(index(k)===i&&req.has(k))mark(k);
  const k=ids[i];
  if(!req.has(k))continue;
  if(k==='start'&&!has(base,k)&&!incoming.incomeScenario)continue;
  if(k==='freedom'&&!(has(next,'richLeft')&&has(next,'richRight')))continue;
  if(k==='boss'&&incoming.triggers.length!==2&&!has(base,k))continue;
  if(k==='career'&&!incoming.career&&!has(base,k))continue;
  if(k==='habits'&&(!incoming.leaveHabit||!incoming.buildHabit)&&!has(base,k))continue;
  if(k==='commitments'&&incoming.commitments.length!==2&&!has(base,k))continue;
  if(k==='calculator'&&!has(base,k)&&(!incoming.finished||!incoming.lastSavings||!incoming.moneyMove||!gate(next.done,15)))continue;
  mark(k);
 }
 // Copy only data supporting an earned activity. Legacy pick identifiers are never newly awarded.
 if(has(next,'start')&&incoming.incomeScenario){
  if(!I.sameScenario(base.incomeScenario,incoming.incomeScenario)){next.incomeScenario=incoming.incomeScenario;next.incomeRevision=Math.max(base.incomeRevision+1,incoming.incomeRevision)}
 }
 if(has(next,'boss')&&incoming.triggers.length===2)next.triggers=incoming.triggers;
 next.careerExplored=uniq([...base.careerExplored,...incoming.careerExplored.filter(c=>has(next,'career:'+c))]);
 if(has(next,'career')&&incoming.career)next.career=incoming.career;
 if(has(next,'habits')&&incoming.leaveHabit&&incoming.buildHabit){next.leaveHabit=incoming.leaveHabit;next.buildHabit=incoming.buildHabit}
 if(has(next,'commitments')&&incoming.commitments.length===2)next.commitments=incoming.commitments;
 if(has(next,'calculator')&&incoming.finished&&incoming.lastSavings&&incoming.moneyMove){
  next.finished=true;next.moneyMove=incoming.moneyMove;next.lastSavings=incoming.lastSavings;
  // Frame may still carry an older calculation after a paycheck change.
  if(incoming.lastSavings.incomeRevision===incoming.incomeRevision)next.lastSavings={...incoming.lastSavings,incomeRevision:next.incomeRevision};
  next.completedAt=base.completedAt||new Date().toISOString();
 }
 if(reached>=9&&incoming.emergencyEvent!==null)next.emergencyEvent=incoming.emergencyEvent;
 next.furthest=Math.max(base.furthest,reached);next.scene=Math.min(incoming.scene,next.furthest);
 next.reviewed=uniq([...base.reviewed,...incoming.reviewed.filter(i=>i<=next.furthest&&(i===15?next.finished:!required.includes(ids[i])||has(next,ids[i])))]);
 return normalize(next);
}
function mergeCloud(local,remote,preferLocalCursor=false){
 if(!local)return normalize(remote);if(!remote)return normalize(local);
 const l=normalize(local),r=normalize(remote);
 const lt=Date.parse(l.savedAt||'1970-01-01'),rt=Date.parse(r.savedAt||'1970-01-01');
 const newer=lt>rt||lt===rt&&(l.furthest>r.furthest||l.furthest===r.furthest&&l.done.length>=r.done.length)?l:r,older=newer===l?r:l;
 const base=l.xp>=r.xp?l:r,other=base===l?r:l,done=uniq([...base.done,...other.done]);
 const gained=Object.entries(awards).reduce((n,[k,v])=>n+(has(other,k)&&!has(base,k)?v:0),0);
 // Never lower an existing total (early character choices could be awarded more than once).
 const xp=base.xp+gained;
 const chosenIncome=newer.incomeScenario?newer:older;
 let incomeRevision=chosenIncome.incomeRevision;
 if(l.incomeScenario&&r.incomeScenario&&!I.sameScenario(l.incomeScenario,r.incomeScenario)&&incomeRevision<=(chosenIncome===l?r:l).incomeRevision)incomeRevision=Math.max(l.incomeRevision,r.incomeRevision)+1;
 const final=newer.lastSavings&&newer.finished?newer:older.lastSavings?older:newer;
 let lastSavings=final.lastSavings;
 if(lastSavings&&I.sameScenario(final.incomeScenario,chosenIncome.incomeScenario)&&lastSavings.incomeRevision===final.incomeRevision)lastSavings={...lastSavings,incomeRevision};
 else if(lastSavings&&lastSavings.incomeRevision===incomeRevision&&chosenIncome.incomeScenario)incomeRevision++;
 const completedAt=l.completedAt&&r.completedAt?[l.completedAt,r.completedAt].sort()[0]:l.completedAt||r.completedAt;
 return normalize({...older,...newer,scene:preferLocalCursor?l.scene:newer.scene,furthest:Math.max(l.furthest,r.furthest),done,xp,reviewed:uniq([...l.reviewed,...r.reviewed]),incomeScenario:chosenIncome.incomeScenario,incomeRevision,startingPoint:newer.startingPoint||older.startingPoint,triggers:newer.triggers.length?newer.triggers:older.triggers,career:newer.career||older.career,careerExplored:uniq([...l.careerExplored,...r.careerExplored]),leaveHabit:newer.leaveHabit||older.leaveHabit,buildHabit:newer.buildHabit||older.buildHabit,commitments:newer.commitments.length?newer.commitments:older.commitments,moneyMove:final.moneyMove||newer.moneyMove||older.moneyMove,lastSavings,finished:l.finished||r.finished,startedAt:l.startedAt&&r.startedAt?[l.startedAt,r.startedAt].sort()[0]:l.startedAt||r.startedAt,completedAt});
}
const api={normalize,mergeClassic,mergeCloud,gate,ids,awards,sum};
if(typeof module!=='undefined')module.exports=api;else root.MoneyMovesProgress=api;
})(typeof window!=='undefined'?window:globalThis);
