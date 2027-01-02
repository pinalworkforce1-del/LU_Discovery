import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const source=read('src/discovery-classic-progress.ts').replace('import { CLASSIC_QUESTIONS } from "./discovery-classic-questions";',read('src/discovery-classic-questions.ts'));
let code;
try {const ts=await import('typescript');code=ts.default.transpileModule(source,{compilerOptions:{target:ts.default.ScriptTarget.ES2022,module:ts.default.ModuleKind.ESNext}}).outputText}
catch{const {stripTypeScriptTypes}=await import('node:module');code=stripTypeScriptTypes(source,{mode:'strip'})}
const {CLASSIC_QUESTIONS:questions,REFLECTION_IDS:ids,LENS_IDS:lenses,classicSnapshot,normalizeDiscovery,mergeClassic,discoveryPoints,discoveryComplete,reconcileDiscovery}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const defaults={completed:[],answers:Object.fromEntries(ids.map(id=>[id,{}])),exploredStrengths:[],strengthLensResponses:{},exploredVisuals:{},explorationSelections:{},completionDate:'',scene:0,name:'Test'};
const fresh=()=>normalizeDiscovery(defaults,{});
const answers=Object.fromEntries(questions.map(a=>[a.id,Object.fromEntries(a.questions.map(q=>[q.id,q.type==='text'?'Synthetic test response':q.type==='single'?q.options[0]:q.options.slice(0,q.min||1)]))]));
const old=normalizeDiscovery(defaults,{completed:['strengths'],answers:{strengths:answers.strengths},exploredStrengths:[lenses[0]],scene:7},200,false);
const snap=classicSnapshot(old);
assert.equal(snap.page,-1);assert.equal(snap.pointsFloor,200);assert.deepEqual(snap.answers.strengths,answers.strengths);
let j=mergeClassic(old,{...snap,exploredStrengths:[lenses[0],lenses[1],lenses[1],'invented']});
assert.equal(discoveryPoints(j),300);assert.equal(j.scene,7);assert.equal(discoveryPoints(mergeClassic(j,classicSnapshot(j))),300);
assert.equal(discoveryPoints(mergeClassic(j,{...classicSnapshot(j),completed:[],exploredStrengths:[],pointsFloor:99999})),300);
assert(!mergeClassic(fresh(),{...classicSnapshot(fresh()),completed:['values'],answers}).completed.includes('values'));
assert(!mergeClassic(fresh(),{...classicSnapshot(fresh()),completed:['strengths'],answers:{strengths:{}}}).completed.length);
j=mergeClassic(j,{...classicSnapshot(j),completed:ids,answers});
assert.deepEqual(j.completed,ids.slice(0,4));assert(!discoveryComplete(j));
const assessment=Object.fromEntries(Array.from({length:30},(_,i)=>[i+1,i%6===0?5:1]));
j=mergeClassic(j,{...classicSnapshot(j),completed:ids,answers,interest:{complete:true,answers:assessment,scores:{R:999},top:['X']}});
assert(discoveryComplete(j));assert.equal(j.interest.scores.R,20);assert.equal(j.interest.top[0],'R');assert.equal(discoveryPoints(j),700);
let revisited=mergeClassic(j,{...classicSnapshot(j),interest:{answers:{1:3},complete:false,deferred:true}});
assert(revisited.interest.complete);assert(!classicSnapshot(revisited).interest.complete);assert.equal(classicSnapshot(revisited).interest.answers[1],3);assert.equal(discoveryPoints(revisited),700);
const legacy=normalizeDiscovery(defaults,{},500,true,'2026-01-01T00:00:00Z');
assert(discoveryComplete(legacy));assert.equal(discoveryPoints(legacy),500);assert.deepEqual(legacy.completed,[]);
assert.equal(discoveryPoints(mergeClassic(legacy,{...classicSnapshot(legacy),completed:[],answers:{}})),500);
assert.equal(discoveryPoints(normalizeDiscovery(defaults,{},25,false)),25);
assert(classicSnapshot(normalizeDiscovery(defaults,{completed:ids},500,true)).interest.deferred);
const local=normalizeDiscovery(defaults,{completed:['strengths','values'],answers:{...answers,strengths:{...answers.strengths,strength_story:'local'}},exploredStrengths:[lenses[1]],scene:12});
const remote=normalizeDiscovery(defaults,{completed:['strengths'],answers:{...answers,strengths:{...answers.strengths,strength_story:'remote'}},exploredStrengths:[lenses[0]],scene:5});
assert.equal(reconcileDiscovery(remote,local,false).answers.strengths.strength_story,'remote');
assert.deepEqual(reconcileDiscovery(remote,local,false).completed,['strengths','values']);
assert.equal(discoveryPoints(reconcileDiscovery(remote,local,false)),400);
assert.equal(reconcileDiscovery(remote,local,true).answers.strengths.strength_story,'local');
const bad={...classicSnapshot(j),completed:ids,answers:{...answers,values:{guiding_stars:['fake','fake','fake','fake','fake'],brightest_star:'fake',value_reason:'bad'}}};
assert.deepEqual(mergeClassic(j,bad).answers.values,j.answers.values);
const html=read('public/classic-course.html'),preview=read('public/discovery-classic-media-test.html');
const data=s=>JSON.parse(s.match(/^const DATA=(.*);$/m)[1]);
assert.deepEqual(data(html),data(preview),'Approved curriculum must remain unchanged');
assert.equal(Object.keys(data(html).nova).length,32);
new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
assert(!html.includes('id="reset"'));assert(!html.includes('id="verify-media"'));assert(!html.includes('level-up-discovery-classic-media-test-v1'));
assert(html.includes('levelup-dc-classic-v1'));assert(html.includes('Return to Opportunity City'));
console.log('PASS: shared reflection IDs, single awards, legacy completion/points, mode reconciliation, interest gating/scoring/retakes, invalid payload rejection, approved media parity, live HTML syntax.');

// Guard the shared Immersive participant join script against parse and routing regressions.
await import('./test-immersive-join.mjs');

// Cover the facilitator-only teaching guide and player telemetry in the production build.
await import('./test-classic-facilitator-console.mjs');
