import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GUIDES} from '../public/classroom-facilitator-guides.js';
import {DISTRICTS} from '../public/classroom-district-catalog.js';
import {createFacilitatorConsole} from '../public/classroom-facilitator-console.js';
import {installClassroomVideoTelemetry} from './classroom-video-telemetry.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
assert.equal(GUIDES.discovery.length,32);
assert.equal(Object.values(GUIDES).flat().length,101);
for(const [module,d] of Object.entries(DISTRICTS))assert.equal(GUIDES[module].length,d.pages.length);
for(const [module,lessons] of Object.entries(GUIDES)){
 assert.equal(new Set(lessons.map(l=>l.why)).size,lessons.length);
 assert(lessons.every(x=>x.group&&x.why.length>35&&(x.ask.endsWith('?')||x.ask.endsWith('.'))));
 assert(lessons.every(x=>x.debrief.length>35&&x.minutes>0));
 const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,{textContent:'',innerHTML:'',style:{},classList:{toggle(){}},setAttribute(){},scrollTop:0});return elements.get(id)};
 const nav=el('nav'),commands=[],offset=module==='discovery'?-1:0;
 const g=createFacilitatorConsole({module,titles:lessons.map((_,i)=>'Lesson '+i),offset,nav,element:el,onPage:()=>{},sendCommand:c=>commands.push(c)});
 for(let i=0;i<lessons.length;i++){g.setPage(i+offset);assert.equal(el('guideWhy').textContent,lessons[i].why);assert.equal(el('guideAsk').textContent,lessons[i].ask);assert.equal(el('guideDebrief').textContent,lessons[i].debrief)}
 const p=lessons.length-1+offset;
 g.setLinked(true);g.takePreview(p,{duration:85,elapsed:67,muted:true});assert.equal(el('videoClock').textContent,'0:00 / 1:25');
 g.takeRemote(p,{duration:85,elapsed:23,muted:false,status:'Playing on shared screen'});assert.equal(el('videoClock').textContent,'0:23 / 1:25');assert.equal(el('videoProgress').value,23);assert.equal(el('audioToggle').textContent,'Display audio on');assert.equal(el('displayStatus').textContent,'Display connected');
 el('audioToggle').onclick();assert.equal(commands.at(-1),'mute');
 g.takeRemote(p,{duration:85,elapsed:30,muted:true,status:'Paused'});assert.equal(el('audioToggle').textContent,'Display audio off');assert.equal(el('videoStatus').textContent,'Paused');
 el('audioToggle').onclick();assert.equal(commands.at(-1),'unmute');
 g.takeRemote(p-1,{duration:20,elapsed:9,status:'Stale'});assert.equal(el('videoClock').textContent,'0:30 / 1:25');
 g.setPage(offset);assert.equal(el('videoClock').textContent,'— / —');assert(nav.innerHTML.includes('guideVisited'));assert(nav.innerHTML.includes('guideGroup'));
 g.setLinked(false);assert.equal(el('displayStatus').textContent,'Display not connected');assert(el('audioToggle').disabled);
}
const events={},reported=[];globalThis.document={addEventListener:(name,listener)=>events[name]=listener};
let active=true,page=3,v={duration:89.4,currentTime:20.5,paused:false,ended:false,muted:false,volume:1};
const telemetry=installClassroomVideoTelemetry({active:()=>active,page:()=>page,video:()=>v,report:m=>reported.push(m)});
events.loadedmetadata({target:v});assert.equal(reported.at(-1).duration,89.4);assert.equal(reported.at(-1).elapsed,20.5);assert.equal(reported.at(-1).page,3);assert(reported.at(-1).playing);
v.paused=true;events.pause({target:v});assert.equal(reported.at(-1).status,'Paused');
telemetry.setMuted(true);assert(v.muted&&reported.at(-1).muted);
page=4;v={...v,currentTime:0,muted:false};events.loadedmetadata({target:v});assert(v.muted);assert.equal(reported.at(-1).page,4);
telemetry.setMuted(false);assert(!v.muted);active=false;const size=reported.length;events.timeupdate({target:v});assert.equal(reported.length,size);delete globalThis.document;
for(const path of ['public/facilitator-classic-discovery-test.html','public/classroom-district.html']){
 const html=read(path);assert(html.indexOf('id="guideWhy"')<html.indexOf('id="videoClock"'));assert(html.indexOf('id="videoClock"')<html.indexOf('id="participantControls"'));assert(html.indexOf('id="participantControls"')<html.indexOf('<aside'));assert(html.includes('classroom-facilitator-console.css'));assert(html.includes('id="displayStatus"'));
}
console.log('PASS: facilitator-only guides for 101 lessons; grouped navigation, actual player timing, stale page rejection, persistent display mute, contextual control layout.');
