import assert from 'node:assert/strict';
import {createFacilitatedDiscoverySync} from '../src/classic-facilitated-sync.mjs';
const copy = x => structuredClone(x);
const original = {drafts:{strengths:{story:''},values:{reason:''}},completed:[]};
let server={revision:1,snapshot:copy(original)},cache=[],writes=0;
const transport={load:async()=>copy(server),compareAndSwap:async(rev,snapshot)=>{if(rev!==server.revision)return {ok:false,reason:'stale'};server={revision:rev+1,snapshot:copy(snapshot)};writes++;return {ok:true,revision:server.revision}},cache:{write:async value=>cache.push(copy(value))}};
const sync=createFacilitatedDiscoverySync(transport);
let result=await sync.save({drafts:{strengths:{story:'offline'},values:{reason:''}},completed:[]});
assert.equal(result.reason,'not_ready');assert.equal(cache[0].drafts.strengths.story,'offline');assert.equal(writes,0);
await sync.open();
let first=copy(original),second=copy(original);first.drafts.strengths.story='draft one';second.drafts.strengths.story='draft two';
const [one,two]=await Promise.all([sync.save(first),sync.save(second)]);
assert.equal(one.ok,true);assert.equal(two.ok,true);assert.equal(server.snapshot.drafts.strengths.story,'draft two');assert.equal(writes,2);
const local=copy(server.snapshot);local.drafts.values.reason='participant edit';server.snapshot.drafts.values.reason='other device edit';server.revision++;
result=await sync.save(local);assert.equal(result.reason,'conflict');assert.equal(server.snapshot.drafts.values.reason,'other device edit');assert.equal(cache.at(-1).drafts.values.reason,'participant edit');assert.equal(writes,2);
const newer=copy(local);newer.drafts.strengths.story='still local';result=await sync.save(newer);assert.equal(result.reason,'resolution_required');assert.equal(cache.at(-1).drafts.strengths.story,'still local');assert.equal(writes,2);
let cached;const offline=createFacilitatedDiscoverySync({load:async()=>({revision:1,snapshot:copy(original)}),compareAndSwap:async()=>{throw new Error('network down')},cache:{write:async s=>{cached=copy(s)}}});await offline.open();await assert.rejects(offline.save(first),/network down/);assert.equal(cached.drafts.strengths.story,'draft one');
// A later edit must reach the device cache even while the first network save is blocked.
let release,started;const startedPromise=new Promise(r=>{started=r}),networkGate=new Promise(r=>{release=r});let latestCache,slowServer={revision:1,snapshot:copy(original)},slowCalls=0;
const slow=createFacilitatedDiscoverySync({load:async()=>copy(slowServer),compareAndSwap:async(rev,snapshot)=>{slowCalls++;if(slowCalls===1){started();await networkGate}if(rev!==slowServer.revision)return {ok:false,reason:'stale'};slowServer={revision:rev+1,snapshot:copy(snapshot)};return {ok:true,revision:slowServer.revision}},cache:{write:async s=>{latestCache=copy(s)}}});
await slow.open();const slowFirst=slow.save(first);await startedPromise;const slowSecond=slow.save(second);await new Promise(r=>setImmediate(r));assert.equal(latestCache.drafts.strengths.story,'draft two');release();await Promise.all([slowFirst,slowSecond]);assert.equal(slowServer.snapshot.drafts.strengths.story,'draft two');
await assert.rejects(slow.open(),/already open/);
// Queued edits must not erase an independent remote change merged by the first save.
let raceStore={revision:1,snapshot:copy(original)},raceRelease,raceStarted;
const raceGate=new Promise(r=>{raceRelease=r}),raceStart=new Promise(r=>{raceStarted=r});let raceCalls=0;
const race=createFacilitatedDiscoverySync({load:async()=>copy(raceStore),compareAndSwap:async(rev,snapshot)=>{raceCalls++;if(raceCalls===1){raceStarted();await raceGate}if(rev!==raceStore.revision)return {ok:false,reason:'stale'};raceStore={revision:rev+1,snapshot:copy(snapshot)};return {ok:true,revision:raceStore.revision}},cache:{write:async()=>{}}});
await race.open();raceStore.snapshot.drafts.values.reason='independent remote work';raceStore.revision++;
const raceOne=race.save(first);await raceStart;const raceTwo=race.save(second);raceRelease();const raceResult=await Promise.all([raceOne,raceTwo]);assert.equal(raceResult[1].ok,true);assert.equal(raceStore.snapshot.drafts.values.reason,'independent remote work');assert.equal(raceStore.snapshot.drafts.strengths.story,'draft two');

assert.throws(()=>createFacilitatedDiscoverySync({load(){},compareAndSwap(){}}));
console.log('Passed: local recovery, queued saves, conflict blocking and network-failure preservation.');
