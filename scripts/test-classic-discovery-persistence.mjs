import assert from 'node:assert/strict';
import fs from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {CLASSIC_MARKER,applyOperation,journey,mergeLinked,canonicalPayload,snapshot,publicProgress,changeRow,summaryPayload,pendingLink} from '../supabase/functions/levelup-facilitated/classic-discovery.ts';
import {CLASSIC_QUESTIONS as questions} from '../supabase/functions/levelup-facilitated/discovery-classic-questions.ts';
import {discoveryComplete,discoveryPoints} from '../supabase/functions/levelup-facilitated/discovery-classic-progress.ts';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const root='supabase/functions/levelup-facilitated/';
assert.equal(read(root+'discovery-classic-progress.ts'),read('src/discovery-classic-progress.ts').replace('"./discovery-classic-questions"','"./discovery-classic-questions.ts"'));
assert.equal(read(root+'discovery-classic-questions.ts'),read('src/discovery-classic-questions.ts'));
assert.equal(read(root+'classic-classroom-catalog.js'),read('public/classic-classroom-catalog.js'));
stripTypeScriptTypes(read(root+'index.ts'),{mode:'strip'});
const answers=Object.fromEntries(questions.map(a=>[a.id,Object.fromEntries(a.questions.map(q=>[q.id,q.type==='text'?'Synthetic private reflection':q.type==='single'?q.options[0]:q.options.slice(0,q.min||1)]))]));
const poll=(id,choices=[0])=>({kind:'poll',id,choices});
const ref=(id)=>({kind:'reflection',id,answers:answers[id]});
let j=journey(null);
assert.throws(()=>applyOperation(j,ref('values')),/previous/);
assert.throws(()=>applyOperation(j,poll('invented')),/Invalid/);
assert.throws(()=>applyOperation(j,poll('strength:listen-connect',[8])),/Invalid/);
assert.throws(()=>applyOperation(j,{kind:'reflection',id:'strengths',answers:{}}),/required/);
const keys=['build-teach','listen-connect','repair-persist','create-design','solve-together','learn-help','show-up'];
for(const id of keys)j=applyOperation(j,poll('strength:'+id));
assert.equal(discoveryPoints(j),700);
j=applyOperation(j,poll('strength:build-teach',[1]));assert.equal(discoveryPoints(j),700);
for(const op of [poll('values-everyday',[0,1]),poll('value:honest-conversation'),poll('why:empowering'),poll('match:0',[1]),poll('balance:1',[2]),{kind:'supportThemes',choices:['Transportation']},{kind:'feedback',status:'completed',ratings:[5,4,3],comment:'private comment'}])j=applyOperation(j,op);
let snap=snapshot({journey_state:j});assert.deepEqual(snap.exploredVisuals[9],['honest-talk']);assert.equal(snap.practice.match[0].correct,true);assert.equal(snap.practice.conflicts[1],2);assert.deepEqual(snap.explorationSelections[17],['Transportation']);assert.equal(snap.practice.feedback.comment,'private comment');
for(const id of ['strengths','values','purpose','support'])j=applyOperation(j,ref(id));
assert.throws(()=>applyOperation(j,ref('nextQuest')),/interest assessment/);
assert.throws(()=>applyOperation(j,{kind:'interest',status:'completed',answers:{1:5}}),/30/);
j=applyOperation(j,{kind:'interest',status:'draft',answers:{1:5},page:0});assert.equal(snapshot({journey_state:j}).interest.answers[1],5);
j=applyOperation(j,{kind:'interest',status:'completed',answers:Object.fromEntries(Array.from({length:30},(_,i)=>[i+1,i%6===0?5:1]))});
assert.equal(j.interest.scores.R,20);j=applyOperation(j,ref('nextQuest'));assert(discoveryComplete(j));assert.equal(discoveryPoints(j),1200);
j=applyOperation(j,ref('nextQuest'));assert.equal(discoveryPoints(j),1200);
let deferred=journey(null);for(const id of ['strengths','values','purpose','support'])deferred=applyOperation(deferred,ref(id));deferred=applyOperation(deferred,{kind:'interest',status:'deferred',answers:{}});deferred=applyOperation(deferred,ref('nextQuest'));assert(discoveryComplete(deferred));
const frow={...canonicalPayload(null,{...j,[CLASSIC_MARKER]:true}),module_id:'discovery'};
assert(pendingLink(frow));assert(!JSON.stringify(publicProgress(frow)).includes('Synthetic private reflection'));
const prior={journey_state:{...applyOperation(journey(null),ref('strengths')),scene:8,answers:{strengths:{...answers.strengths,strength_story:'Existing self-paced answer'}}},xp:100};
const merged=mergeLinked(prior,frow);assert.equal(merged.answers.strengths.strength_story,'Existing self-paced answer');assert.equal(merged.scene,8);assert.equal(discoveryPoints(merged),1200);assert(discoveryComplete(merged));assert.equal(merged.classicState.practice.feedback.comment,'private comment');
assert(!pendingLink({...frow,journey_state:{...frow.journey_state,_classicLinked:true}}));
// CAS mock injects a simultaneous self-paced update before the first write.
let row={...prior,module_id:'discovery',user_id:'test',updated_at:'2027-01-01T00:00:00.000Z'},attempts=0;
const db={from(){return {select(){return this},eq(k,v){if(k==='updated_at')this.rev=v;return this},is(){return this},update(p){this.patch=p;return this},async maybeSingle(){if(!this.patch)return {data:structuredClone(row)};attempts++;if(attempts===1){row={...row,journey_state:{...row.journey_state,scene:9},updated_at:'2027-01-01T00:00:00.001Z'};return {data:null}}if(this.rev!==row.updated_at)return {data:null};row={...row,...this.patch};return {data:structuredClone(row)}}}}};
const updated=await changeRow(db,'module_progress','user_id','test',p=>canonicalPayload(p,applyOperation(journey(p),poll('strength:build-teach'))));
assert.equal(attempts,2);assert.equal(updated.journey_state.scene,9);assert.equal(updated.xp,200);
const summary=summaryPayload(frow,{xp:100,is_complete:false},'room',{...frow.journey_state,facilitatedSession:{mode:'immersive'}});
assert.equal(summary.xp,1200);assert(summary.is_complete);assert(summary.journey_state[CLASSIC_MARKER]);
console.log('PASS: all activity types, private persistence, existing completion gates, one-time points, interest scoring/defer, account linking, generic progress redaction, concurrent save retry and parity with self-paced code.');
// Exercise the actual Edge request handler against a fake database, never production participant data.
const helpers={...await import('../supabase/functions/levelup-facilitated/classic-discovery.ts'),...await import('../supabase/functions/levelup-facilitated/districts/adapter.ts')};
const tokenHash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('test-token'))).toString('hex');
const tables={
 facilitated_access_tokens:[{id:'token',participant_id:'person',token_hash:tokenHash,revoked_at:null}],
 facilitated_participants:[{id:'person',auth_user_id:null,display_name:'Test',email:'test@example.invalid'}],
 facilitated_sessions:[{id:'session',room_code:'TEST2345',status:'active'}],
 facilitated_session_participants:[],facilitated_progress:[],module_progress:[]
};
class Query{
 constructor(table){this.table=table;this.filters=[];this.kind='read'}
 select(){return this}eq(k,v){this.filters.push([k,v]);return this}is(k,v){return this.eq(k,v)}update(p){this.patch=p;this.kind='update';return this}insert(p){this.patch=p;this.kind='insert';return this}upsert(p){this.patch=p;this.kind='upsert';return this}
 async run(single=false){
  const table=tables[this.table];if(!table)throw Error('Unexpected table '+this.table);
  let found=table.filter(r=>this.filters.every(([k,v])=>r[k]===v));
  if(this.kind==='update'){for(const r of found)Object.assign(r,structuredClone(this.patch))}
  else if(this.kind==='insert'||this.kind==='upsert'){const r=structuredClone(this.patch);table.push(r);found=[r]}
  return {data:structuredClone(single?found[0]??null:found),error:null}
 }
 maybeSingle(){return this.run(true)}single(){return this.run(true)}then(resolve,reject){return this.run().then(resolve,reject)}
}
let handler;
const fakeDb={from:t=>new Query(t),auth:{getUser:async jwt=>({data:{user:{id:jwt==='verified-jwt'?'account':'wrong-account'}}})}};
const deno={env:{get:()=>''},serve:fn=>{handler=fn}};
const script=stripTypeScriptTypes(read(root+'index.ts').replace(/^import .*;\r?\n/gm,''),{mode:'strip'});
new Function('Deno','createClient',...Object.keys(helpers),script)(deno,()=>fakeDb,...Object.values(helpers));
const call=async(action,extra={},jwt='',token='test-token')=>{
 const res=await handler(new Request('https://example.invalid',{method:'POST',headers:{'Content-Type':'application/json',...(jwt?{Authorization:'Bearer '+jwt}:{})},body:JSON.stringify({action,token,room:'TEST2345',...extra})}));
 return {status:res.status,data:await res.json()};
};
assert.equal((await call('classic_discovery_load',{},'','invalid-token')).status,401);
assert.equal((await call('classic_discovery_save',{operation:ref('strengths')})).status,200);
assert.equal(tables.facilitated_progress[0].xp,100);
assert(tables.facilitated_progress[0].journey_state.answers.strengths.strength_story.includes('Synthetic'));
assert(!JSON.stringify((await call('resume')).data).includes('Synthetic'));
tables.facilitated_participants[0].auth_user_id='account';
assert.equal((await call('classic_discovery_load')).status,403);
assert.equal((await call('classic_discovery_load',{},'wrong-jwt')).status,403);
const loaded=await call('classic_discovery_load',{},'verified-jwt');assert.equal(loaded.status,200);assert.deepEqual(loaded.data.snapshot.completed,['strengths']);
assert(tables.module_progress[0].journey_state.answers.strengths.strength_story.includes('Synthetic'));
assert.equal((await call('classic_discovery_save',{operation:poll('strength:listen-connect')},'verified-jwt')).status,200);
assert.equal((await call('classic_discovery_save',{operation:poll('strength:listen-connect')},'verified-jwt')).data.xp,200);
assert.equal(tables.module_progress[0].xp,200);assert.equal(tables.facilitated_progress[0].xp,200);
assert.equal((await call('save_progress',{module_id:'discovery',journey_state:{mode:'immersive'},xp:100})).status,200);
assert(tables.module_progress[0].journey_state.answers.strengths.strength_story.includes('Synthetic'));
assert.equal((await call('classic_discovery_save',{operation:ref('nextQuest')},'verified-jwt')).status,409);
assert(!JSON.stringify((await call('resume')).data).includes('Synthetic'));
console.log('PASS: actual Edge handler: invalid token, verified account ownership, private load/save, unlinked recovery, verified account linking, same-row updates, existing immersive summary and invalid early completion.');
// Native district persistence via the same actual Edge handler (synthetic identities only).
const district='resume-district';
let loadedDistrict=await call('classic_district_load',{module_id:district},'verified-jwt');
assert.equal(loadedDistrict.status,200);
assert.equal((await call('classic_district_load',{module_id:district},'wrong-jwt')).status,403);
let districtFrame=loadedDistrict.data.snapshot;districtFrame.completed=['skill-teamwork'];districtFrame.answers.skillRecognition={teamwork:1};
const savedDistrict=await call('classic_district_save',{module_id:district,snapshot:districtFrame,revision:loadedDistrict.data.revision},'verified-jwt');
assert.equal(savedDistrict.status,200);assert.equal(savedDistrict.data.xp,25);
assert.equal((await call('classic_district_save',{module_id:district,snapshot:districtFrame,revision:loadedDistrict.data.revision},'verified-jwt')).status,409);
const replay=await call('classic_district_save',{module_id:district,snapshot:districtFrame,revision:savedDistrict.data.revision},'verified-jwt');assert.equal(replay.data.xp,25);
assert.equal(tables.module_progress.find(x=>x.module_id===district).xp,25);
assert.equal(tables.facilitated_progress.find(x=>x.module_id===district).xp,25);
for(const module_id of ['confidence-checkpoint','interview-arena','first-day-challenge','money-moves']){
 const loaded=await call('classic_district_load',{module_id},'verified-jwt');
 assert.equal(loaded.status,200);assert.equal(loaded.data.is_complete,false);
 const saved=await call('classic_district_save',{module_id,snapshot:loaded.data.snapshot,revision:loaded.data.revision},'verified-jwt');
 assert.equal(saved.status,200);assert.equal(saved.data.is_complete,false);assert.equal(saved.data.xp,0);
}
console.log('PASS: native district endpoints for all five, verified ownership, stale revision rejection and no duplicate points.');
