import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as data from '../public/soft-skills-classroom.js';
import {createWorkshopConsole} from '../public/classroom-workshop-console-v2.js';

const code=fs.readFileSync(new URL('../public/classroom-workshop-v2.js',import.meta.url),'utf8').replace(/^import .+;$/gm,'');
const room='CLASSROOM28',peers=[],events=[];
let id=0;
function element(){
 return {hidden:false,disabled:false,children:[],textContent:'',innerHTML:'',classList:{add(){},toggle(){}},style:{},dataset:{},paused:true,currentTime:0,duration:90,muted:false,scrollTop:0,
  replaceChildren(...n){this.children=n},append(...n){this.children.push(...n)},insertAdjacentHTML(_pos,html){this.innerHTML+=html},setAttribute(){},removeAttribute(){},addEventListener(){},querySelectorAll(){return[]},
  load(){},pause(){this.paused=true},async play(){this.paused=false}};
}
function createRole(role){
 const nodes=new Map(),storage=new Map(),timers=[],handlers=new Map();
 const getElementById=name=>{if(!nodes.has(name))nodes.set(name,element());return nodes.get(name)};
 const window={addEventListener(){},open(){},top:null,self:null};window.top=window.self=window;
 const ch={
  on(type,filter,fn){handlers.set(type+':'+filter.event,fn);return ch},
  subscribe(fn){ch.callback=fn;return ch},
  async track(){return 'ok'},
  async send(m){events.push({role,...m});for(const peer of peers){if(peer!==ch){const fn=peer.handlers.get(m.type+':'+m.event);if(fn)queueMicrotask(()=>fn({payload:structuredClone(m.payload)}))}}return 'ok'},
  presenceState(){return{}},handlers
 };
 peers.push(ch);
 const ctx=vm.createContext({...data,createWorkshopConsole,createClient:()=>({channel:()=>ch}),URL,URLSearchParams,structuredClone,crypto:{randomUUID:()=>role+'-'+(++id)},document:{getElementById,createElement:element,body:element()},window,location:{search:'?room='+room+'&role='+role,href:'https://example.test/classroom-workshop-v2.html?room='+room+'&role='+role,replace(){}},sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setInterval:fn=>timers.push(fn),setTimeout,clearTimeout,console});
 // The previous Classic controller is intentionally absent: this workshop must boot with its dedicated controller.
 vm.runInContext(code+'\n;globalThis.test={changePage,openActivity,displayHello,reportMedia};',ctx,{filename:'classroom-workshop-v2.js'});
 return {ctx,ch,nodes,getElementById,timers};
}
const flush=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r))};
const fac=createRole('facilitator');
assert.match(fac.getElementById('guideWhy').textContent,/observable/i);
assert.match(fac.getElementById('lessons').innerHTML,/Build your plan/);
assert.equal(fac.getElementById('play').disabled,true);
await fac.ch.callback('SUBSCRIBED');
const display=createRole('display');
await display.ch.callback('SUBSCRIBED');await flush();
assert.equal(fac.getElementById('displayStatus').textContent,'Display connected');
assert.equal(fac.getElementById('play').disabled,false);
assert.equal(display.getElementById('heading').textContent,data.PAGES[0].heading);
fac.ctx.test.changePage(3);await flush();
assert.equal(display.getElementById('heading').textContent,data.PAGES[3].heading);
fac.getElementById('skillGrid').children[1].onclick();await flush();
assert.match(display.getElementById('skillFocus').innerHTML,/Active listening/);
fac.ctx.test.changePage(4);fac.ctx.test.openActivity('poll','match-0');await flush();
assert.match(display.getElementById('lessonContent').innerHTML,/Which workplace behavior/);
display.ctx.test.reportMedia('Display ready');await flush();
assert.match(fac.getElementById('videoClock').textContent,/1:30/);
fac.getElementById('play').onclick();await flush();
assert.equal(display.getElementById('video').paused,false);
await fac.ch.callback('CHANNEL_ERROR');
assert.equal(fac.getElementById('play').disabled,true);
await fac.ch.callback('SUBSCRIBED');display.ctx.test.displayHello();await flush();
assert.equal(fac.getElementById('play').disabled,false);
assert(events.some(x=>x.event==='workshop_display_ready'));
console.log('PASS: fresh facilitator cue/navigation initialization; direct display connection without presence; page, card, question and playback sync; reconnect handshake.');
