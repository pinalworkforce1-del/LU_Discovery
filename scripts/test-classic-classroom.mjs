import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createFacilitatorConsole} from '../public/classroom-facilitator-console.js';
import {CLASSROOM_ACTIVITIES as ACTIVITIES,CLASSROOM_POLLS as POLLS,CLASSROOM_CUES as CUES,CLASSROOM_REFLECTIONS as REFLECTIONS,CLASSROOM_INTEREST_ITEMS as INTEREST,CLASSROOM_INTEREST_AREAS as AREAS,CLASSROOM_INTEREST_LABELS as SCALE,CLASSROOM_SUPPORT_THEMES as SUPPORT,CLASSROOM_FEEDBACK as FEEDBACK} from '../public/classic-classroom-catalog.js';
const read=name=>fs.readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
const course=read('classic-course.html'), data=JSON.parse(course.match(/^const DATA=(.*);$/m)[1]),media=JSON.parse(course.match(/^const MEDIA_CATALOG=(.*);$/m)[1]);
assert.equal(CUES.length,32);
assert.equal(Object.keys(ACTIVITIES).length,15);
assert.equal(Object.keys(POLLS).length,39);
assert.deepEqual(REFLECTIONS,data.activities);
assert.deepEqual(INTEREST,data.onet);
assert.equal(INTEREST.length,30);
assert.equal(Object.values(POLLS).filter(p=>p.id.startsWith('strength:')).length,7);
assert.equal(Object.values(POLLS).filter(p=>p.id.startsWith('value:')).length,6);
assert.equal(Object.values(POLLS).filter(p=>p.id.startsWith('why:')).length,8);
assert.equal(Object.values(POLLS).filter(p=>p.id.startsWith('match:')).length,11);
assert.equal(Object.values(POLLS).filter(p=>p.id.startsWith('balance:')).length,3);
const codeForPage={3:'S04',8:'V03',9:'V04',10:'V05',15:'P03'};
for(const poll of Object.values(POLLS)){
 assert.equal(ACTIVITIES[poll.activity].kind,'poll');
 assert(poll.options.length>=2);
 if(poll.imageKey)assert(media['DC_'+codeForPage[ACTIVITIES[poll.activity].page]].contextImages[poll.imageKey],poll.id+' artwork missing from approved media');
 if(poll.id.startsWith('match:'))assert.equal(poll.options[poll.correct],data.matchCases[Number(poll.id.split(':')[1])][0],poll.id);
}
for(const a of Object.values(ACTIVITIES))if(a.defaultPoll)assert.equal(POLLS[a.defaultPoll].activity,Object.keys(ACTIVITIES).find(k=>ACTIVITIES[k]===a));
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const moduleScript=name=>read(name).match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^import .*?;\s*$/gm,'');
function element(tag='div'){
 return {tag,style:{},attrs:{},hidden:false,disabled:false,children:[],className:'',textContent:'',value:'',classList:{set:new Set(),add(...s){s.forEach(x=>this.set.add(x))},remove(...s){s.forEach(x=>this.set.delete(x))},contains(x){return this.set.has(x)},toggle(x,force){const add=force??!this.set.has(x);add?this.add(x):this.remove(x);return add}},
 append(...xs){this.children.push(...xs)},appendChild(x){this.children.push(x);return x},replaceChildren(...xs){this.children=xs;if(this.tag==='select')this.value=xs[0]?.value||''},
 getAttribute(k){return this.attrs[k]??null},removeAttribute(k){delete this.attrs[k]},setAttribute(k,v){this.attrs[k]=v},get src(){return this.attrs.src||''},set src(v){this.attrs.src=v},
 addEventListener(k,fn){this[k]=fn},querySelectorAll(sel){return sel==='[data-choice]'?this.children.filter(c=>c.dataset?.choice!==undefined):[]},querySelector(){return null}};
}
function dom(){
 const elements=new Map();
 const doc={body:element(),getElementById(id){if(!elements.has(id)){const el=element(id==='activityChoice'?'select':'div');elements.set(id,el)}return elements.get(id)},createElement:element,querySelector(){return null}};
 return {doc,elements,$:id=>doc.getElementById(id)};
}
function roomMock(){
 const sent=[],listeners=new Map(),presence={'phone-A':[{role:'participant',module:'classic-discovery',clientId:'phone-A'}],'phone-B':[{role:'participant',module:'classic-discovery',clientId:'phone-B'}]};
 let subscribe;
 const channel={on(kind,filter,fn){listeners.set(kind+':'+filter.event,fn);return this},presenceState(){return presence},async send(m){sent.push(m);return 'ok'},async track(){return 'ok'},async untrack(){},subscribe(fn){subscribe=fn;return this}};
 return {sent,listeners,channel,presence,connect:()=>subscribe('SUBSCRIBED'),emit(event,payload){listeners.get('broadcast:'+event)?.({payload})},sync(){listeners.get('presence:sync')?.()}};
}
const shared={ACTIVITIES,POLLS,CUES,FEEDBACK,REFLECTIONS,INTEREST,AREAS,SCALE,SUPPORT,createFacilitatorConsole};
function baseEnv(d,m,role){
 const storage=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 const location={href:'https://test.local/page.html?room=TEST2345&role='+role,search:'?room=TEST2345&role='+role,origin:'https://test.local'};
 return {...shared,document:d.doc,location,localStorage,sessionStorage:localStorage,window:{addEventListener(){},open(){},scrollTo(){}},createClient:()=>({channel:()=>m.channel,removeChannel(){}}),initFacilitatedIdentity:async()=>({participant:{id:'test'},loadClassicDiscovery:async()=>({snapshot:{completed:[],answers:{}}}),saveClassicDiscovery:async()=>({snapshot:{completed:[]}})}),fetch:async()=>({ok:true,json:async()=>({})}),navigator:{clipboard:{}},setInterval:()=>1,clearInterval(){},scrollY:0,console};
}
async function runModule(name,env,extra){
 const code=moduleScript(name);
 const fn=new AsyncFunction(...Object.keys(env),code+'\n'+extra);
 return fn(...Object.values(env));
}
const fdom=dom(),fm=roomMock(),fenv=baseEnv(fdom,fm,'facilitator');
fenv.localStorage.setItem('levelup-coach-staff-token-v1','mock');fdom.$('course').contentWindow={postMessage(){}};
const f=await runModule('facilitator-classic-discovery-test.html',fenv,'return {advanceSharedLesson,setPollFocus,currentResults,activityState,reveal:()=>$("revealResults").onclick(),hide:()=>$("hideResults").onclick()};');
await fm.connect();fm.sync();
fm.emit('classic_media_status',{room:'TEST2345',page:-1,duration:42,elapsed:7,muted:false,status:'Playing on shared screen'});
assert.equal(fdom.$('videoClock').textContent,'0:07 / 0:42');assert.equal(fdom.$('displayStatus').textContent,'Display connected');
fdom.$('audioToggle').onclick();assert.equal(fm.sent.findLast(m=>m.event==='classic_media_command').payload.command,'mute');
fm.emit('classic_media_status',{room:'TEST2345',page:-1,duration:42,elapsed:8,muted:true,status:'Playing on shared screen'});
assert.equal(fdom.$('audioToggle').textContent,'Display audio off');

for(const [page,activity] of Object.entries(Object.fromEntries(Object.entries(ACTIVITIES).map(([id,a])=>[a.page,id])))){
 f.advanceSharedLesson(Number(page));assert.equal(f.activityState().activity,activity);
}
f.advanceSharedLesson(3);f.setPollFocus('strength:listen-connect',3);let st=f.activityState();
fm.emit('classic_poll_response',{room:'TEST2345',revision:st.revision,pollId:st.pollId,clientId:'phone-A',choices:[1]});
fm.emit('classic_poll_response',{room:'TEST2345',revision:st.revision,pollId:st.pollId,clientId:'phone-A',choices:[2]});
assert.deepEqual(f.currentResults().counts,[0,0,1,0]);assert.equal(f.currentResults().participants,2);assert.equal(f.currentResults().total,1);
await f.reveal();assert.equal(fm.sent.findLast(m=>m.event==='classic_results_reveal').payload.visible,true);
f.setPollFocus('strength:repair-persist',3);assert.equal(fm.sent.findLast(m=>m.event==='classic_results_reveal').payload.visible,false);
fm.emit('classic_poll_response',{room:'TEST2345',revision:st.revision,pollId:st.pollId,clientId:'phone-B',choices:[1]});assert.equal(f.currentResults().total,0);
f.advanceSharedLesson(9);f.setPollFocus('value:belonging-to-a-team',9);assert.equal(f.activityState().pollId,'value:belonging-to-a-team');f.setPollFocus('values-themes',9);st=f.activityState();
fm.emit('classic_poll_response',{room:'TEST2345',revision:st.revision,pollId:st.pollId,clientId:'phone-B',choices:[0,2]});
assert.equal(f.currentResults().total,1);assert.equal(f.currentResults().counts[0],1);assert.equal(f.currentResults().counts[2],1);
for(const [page,id] of [[8,'match:1'],[10,'balance:2'],[15,'why:empowering']]){f.advanceSharedLesson(page);f.setPollFocus(id,page);assert.equal(f.activityState().pollId,id);}
f.advanceSharedLesson(21);st=f.activityState();
fm.emit('classic_activity_complete',{room:'TEST2345',revision:st.revision,activity:st.activity,clientId:'phone-A',status:'completed',privateText:'SECRET'});
assert.deepEqual(Object.keys(f.currentResults()).sort(),['activity','completed','deferred','kind','participants','room','total'].sort());
assert.equal(f.currentResults().completed,1);
f.advanceSharedLesson(24);st=f.activityState();fm.emit('classic_activity_complete',{room:'TEST2345',revision:st.revision,activity:st.activity,clientId:'phone-A',status:'deferred'});assert.equal(f.currentResults().deferred,1);assert.equal(f.currentResults().completed,0);
f.advanceSharedLesson(30);st=f.activityState();fm.emit('classic_activity_complete',{room:'TEST2345',revision:st.revision,activity:st.activity,clientId:'phone-A',status:'completed'});fm.emit('classic_feedback_response',{room:'TEST2345',revision:st.revision,clientId:'phone-A',ratings:[5,4,3]});
assert.deepEqual(f.currentResults().counts,[[0,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0]]);
await f.reveal();const feedbackReveal=fm.sent.findLast(m=>m.event==='classic_results_reveal').payload;
assert(!JSON.stringify(fm.sent).includes('SECRET'));
console.log('PASS facilitator auto-launch, poll focus, deduplication, stale rejection, multi-choice aggregation, privacy, defer and feedback.');
const pdom=dom(),pm=roomMock(),penv=baseEnv(pdom,pm,'display');
const source=element('img');source.alt='Classroom artwork';source.src='https://example.test/signed-art.webp';source.classList.add('dialogArt');
pdom.$('course').contentDocument={getElementById(){return {contentDocument:{querySelectorAll(){return [source]}}}}};
const p=await runModule('presenter-classic.html',penv,'return {startDiscovery,showResults,clearResults};');p.startDiscovery();
p.showResults({room:'TEST2345',visible:true,resultRevision:1,kind:'poll',activity:'valueLens',pollId:'value:belonging-to-a-team',counts:[0,1,0,0],total:1,participants:2});
assert.equal(pdom.$('resultsTitle').textContent,'Belonging to a Team');assert.equal(pdom.$('resultsImage').src,source.src);pdom.$('resultsImage').load();assert.equal(pdom.$('resultsImage').hidden,false);
assert.equal(pdom.$('resultsChart').children[1].children[2].children[0].style.width,'100%');
p.showResults({room:'TEST2345',visible:false,resultRevision:2});assert(!pdom.$('resultsOverlay').classList.contains('visible'));
p.showResults({room:'TEST2345',visible:true,resultRevision:3,kind:'poll',activity:'valueMatch',pollId:'match:0',counts:[0,1,0],total:1,participants:2});
assert(pdom.$('resultsExplanation').textContent.includes('Best match: Stability'));
p.showResults({room:'TEST2345',visible:true,resultRevision:4,kind:'completion',activity:'support',completed:1,deferred:0,participants:2});assert(pdom.$('resultsExplanation').textContent.includes('private'));
p.showResults(feedbackReveal);assert.equal(pdom.$('resultsTitle').textContent,'Discovery feedback');assert.equal(pdom.$('resultsChart').children[0].children[1].textContent,'5.0/5');
console.log('PASS projector named illustration, results chart, correct-answer explanation, hide and completion-only display.');
const jdom=dom(),jm=roomMock(),jenv=baseEnv(jdom,jm,'participant');
// Simulate the rendered phone controls; browser visual interaction is tested separately.
const host=jdom.$('lensHost');
Object.defineProperty(host,'innerHTML',{set(html){this.markup=html;this.children=[...html.matchAll(/data-choice="(\d+)"/g)].map(m=>Object.assign(element('button'),{dataset:{choice:m[1]}}))},get(){return this.markup}});
const j=await runModule('join-classic-discovery.html',jenv,'return {applyState,scoreInterest,sendReceipt,sendVote,privateQuestions,setPrivate(id,revision,answers){active=id;lastRevision=revision;saved[id]=answers;saved.classroomReceipts={[id]:{revision,status:"completed"}}}};');
await jm.connect();
j.applyState({room:'TEST2345',revision:10,activity:'purposeLens',pollId:'why:empowering'});
assert.equal(jdom.$('heading').textContent,'Empowering others');assert(host.markup.includes('How meaningful'));
await host.children[0].onclick();await new Promise(r=>setTimeout(r,0));
const vote=jm.sent.findLast(m=>m.event==='classic_poll_response');assert.deepEqual(vote.payload.choices,[0]);assert.equal(vote.payload.pollId,'why:empowering');assert.equal(vote.payload.revision,10);
j.applyState({room:'TEST2345',revision:9,activity:'strengthLens',pollId:'strength:listen-connect'});assert.equal(jdom.$('heading').textContent,'Empowering others');
const scores=j.scoreInterest(Object.fromEntries(INTEREST.map((_,i)=>[i+1,i%6===0?5:1])));assert.equal(scores.scores.R,20);assert.equal(scores.top[0],'R');
j.setPrivate('support',11,{biggest_difference:'PRIVATE TEXT SENTINEL'});await j.sendReceipt();
const receipt=jm.sent.findLast(m=>m.event==='classic_activity_complete');assert.deepEqual(Object.keys(receipt.payload).sort(),['room','clientId','activity','revision','status'].sort());assert(!JSON.stringify(jm.sent).includes('PRIVATE TEXT SENTINEL'));
assert(j.privateQuestions('values').some(q=>q.min===5&&q.max===5));assert(j.privateQuestions('support').some(q=>q.exclusive.length===2));
console.log('PASS phone choice, stale state, 30-item scoring, exact private reflection prompts, completion-only payload.');
