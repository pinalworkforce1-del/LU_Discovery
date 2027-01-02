import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.115.0/+esm';
import {initFacilitatedIdentity} from './facilitated-identity.js?v=soft101-1';
import {createWorkshopConsole} from './classroom-workshop-console-v2.js';
import {WORKSHOP,RECORD,MEDIA_ROOT,PAGES,SKILLS,BEHAVIORS,CORRECT,POLLS,GUIDES,FULL_MASK,pollFor,validState,progressPayload,completionReady,receiptPayload,resultFor} from './soft-skills-classroom.js?v=soft101-1';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),room=(params.get('room')||'').toUpperCase().replace(/[^A-Z2-9]/g,''),role=params.get('role')||'participant',fac=role==='facilitator',display=role==='display',participant=!fac&&!display;
if(room.length<8||room.length>32)throw Error('Open a valid classroom link.');
document.body.classList.add(fac?'facilitator':display?'display':'participant');if(fac)document.body.classList.add('facilitator-console','district-console');
$('room').textContent=room;$('map').href='level-up-live.html?style=classic&room='+encodeURIComponent(room);$('map').hidden=!fac;
const client=createClient('https://dnijrzotfyvmmnmueknk.supabase.co','sb_publishable_qSEo4iczJBozMaSIvTKisw_BsJy-iPc',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const cacheKey='levelup-workshop-device:'+room+':'+role;let clientId=crypto.randomUUID();try{clientId=sessionStorage.getItem(cacheKey)||clientId;sessionStorage.setItem(cacheKey,clientId)}catch{}
const ch=client.channel('levelup:facilitator:'+room,{config:{broadcast:{self:false,ack:true},presence:{key:clientId}}});
let state=fac?{room,module:WORKSHOP,page:0,card:null,activity:null,revision:Date.now(),revealed:false,result:null}:null;
let connected=false,mapMode=false,displayPresent=false,lastDisplayHello=0,online=new Set(),audience=new Set(),votes=new Map(),completions=new Set(),finishedHere=new Set(),reviewedCards=new Set(),reviewedMatches=new Set(),identity=null,store='',record={mask:0,match:false,reflectionDone:false,planDone:false,finished:false,receipts:{},reflection:{ratings:{},best:'',practice:''},plan:{skill:'',action:'',evidence:''}},editing=false,activeRound=null,selected=null,mediaPage=-1,lastCommand=0,commandRev=0,desiredAudio=true,dirty=false,saving=false,finishRequested=false,assignmentRetry=false,identityBusy=false,pendingSwitch=null;
const pendingAcks=new Map();
const video=$('video'),CORE=new Set(['resume-district','confidence-checkpoint','interview-arena','first-day-challenge','money-moves']);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(label,fn,cls='')=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(cls)b.className=cls;b.onclick=fn;return b};
const send=async(event,payload={})=>{if(!connected)return false;try{return await ch.send({type:'broadcast',event,payload:{room,module:WORKSHOP,...payload}})==='ok'}catch{return false}};
const guide=fac?createWorkshopConsole({module:WORKSHOP,titles:PAGES.map(x=>x.title),guidesOverride:GUIDES,nav:$('lessons'),element:$,onPage:changePage,sendCommand:onVideo}):null;
const workshopPath=r=>'classroom-workshop-v2.html?room='+encodeURIComponent(room)+'&role='+r;
const joinPath=()=>new URL('join-classic-discovery.html?room='+encodeURIComponent(room),location.href).href;
const presentPath=()=>new URL('presenter-classic.html?room='+encodeURIComponent(room)+'&v=soft101-2',location.href).href;
const directDisplay=display&&window.top===window.self;
function linkDisplay(){if(fac)guide.setLinked(connected&&(displayPresent||Date.now()-lastDisplayHello<15000))}
function displayHello(){if(display&&connected)void send('workshop_display_ready',{clientId,page:state?.page??null,revision:state?.revision??null})}
function returnDisplay(){if(directDisplay)location.replace(presentPath())}
function bump(patch){state={...state,...patch,revision:Math.max(Date.now(),state.revision+1)}}
function announce(){
 if(!fac||!connected||!state)return;
 void send('classic_district_state',state);
 void ch.track({role:'facilitator',module:WORKSHOP,classicDistrict:true,classroomState:state,clientId,online_at:new Date().toISOString()});
}
function result(){return resultFor(state,votes,completions,audience)}
function resultsHTML(r){
 if(!r)return '';
 const n=Math.max(0,Number(r.total)||0),a=Math.max(n,Number(r.participants)||0);
 if(r.kind==='completion')return '<h3>'+esc(r.title)+'</h3><p><b>'+n+' of '+a+' participants completed</b></p><p>Individual responses remain private.</p>';
 return '<h3>Anonymous group results</h3><p>'+n+' of '+a+' participants responded</p><p><b>'+esc(r.prompt)+'</b></p>'+r.options.map((o,i)=>'<div class="resultRow"><div class="'+(i===r.correct?'correct':'')+'"><span>'+(i===r.correct?'✓ ':'')+esc(o)+'</span><b>'+Number(r.counts[i]||0)+'</b></div><div class="bar"><i style="width:'+Math.min(100,n?100*Number(r.counts[i]||0)/n:0)+'%"></i></div></div>').join('')+'<p class="takeaway"><b>Teaching point:</b> '+esc(r.why)+'</p>';
}
function updateResults(){
 if(!fac)return;
 const r=result();$('facResults').hidden=!r;$('facResults').innerHTML=r?state.revealed?resultsHTML(r):'<b>'+r.total+' of '+Math.max(r.total,r.participants)+' '+(r.kind==='poll'?'responses received':'private completions received')+'</b><p class="sub">Reveal group results when ready.</p>':'';
 $('activeCount').textContent=r?r.total+' / '+Math.max(r.total,r.participants):'Ready to open';
 if(state.revealed){$('sharedResults').hidden=!r;$('sharedResults').innerHTML=resultsHTML(r);if(JSON.stringify(state.result)!==JSON.stringify(r)){bump({result:r});announce()}}
}
function pageContent(){
 const p=PAGES[state.page],host=$('lessonContent');
 if(state.page===3){
  host.innerHTML='<div class="skillGrid" id="skillGrid"></div><div id="skillFocus" class="skillFocus" hidden></div>';
  const grid=$('skillGrid');
  SKILLS.forEach(([name],i)=>{const node=fac?button((reviewedCards.has(i)?'✓ ':'')+name,()=>{reviewedCards.add(i);bump({card:state.card===i?null:i});pageContent();announce()},'skillCard'):document.createElement('div');if(!fac){node.className='skillCard';node.textContent=name}if(state.card===i)node.classList.add('active');grid.append(node)});
  if(state.card!==null){const n=state.card;$('skillFocus').hidden=false;$('skillFocus').innerHTML='<h2>'+esc(SKILLS[n][0])+'</h2><p>'+esc(SKILLS[n][1])+'</p><p><b>At work:</b> '+esc(BEHAVIORS[CORRECT[n]])+'</p>'}
  return;
 }
 const q=state.activity?.kind==='poll'?pollFor(state.activity.id,state.page):null;
 if(state.page===4){
  if(q)host.innerHTML='<div class="matchQuestion"><div class="eyebrow">'+esc(q.title)+'</div><h2>'+esc(q.prompt)+'</h2><ol type="A">'+q.options.map(o=>'<li>'+esc(o)+'</li>').join('')+'</ol><p class="sub">Respond on your participant device when ready.</p></div>';
  else host.innerHTML='<div class="lessonCard"><h3>Which skill does the behavior demonstrate?</h3><p>Think about the specific action in each situation. Your facilitator will open a match on your phone, then discuss the strongest response with the class.</p></div>';
  return;
 }
 host.innerHTML=(p.cards?'<div class="lessonCards">'+p.cards.map(([h,t])=>'<article class="lessonCard"><h3>'+esc(h)+'</h3><p>'+esc(t)+'</p></article>').join('')+'</div>':'')+(p.takeaway?'<div class="takeaway">'+esc(p.takeaway)+'</div>':'');
 if(q)host.insertAdjacentHTML('beforeend','<div class="matchQuestion"><h3>'+esc(q.prompt)+'</h3><ol type="A">'+q.options.map(o=>'<li>'+esc(o)+'</li>').join('')+'</ol></div>');
 if(state.activity?.kind==='reflection'||state.activity?.kind==='plan')host.insertAdjacentHTML('beforeend','<div class="takeaway">Complete this private activity on your device. Your own answers will not appear here.</div>');
}
function mediaForPage(){
 if(mediaPage===state.page)return;mediaPage=state.page;video.pause();video.removeAttribute('src');video.replaceChildren();$('unlock').hidden=true;$('mediaMessage').hidden=true;
 const p=PAGES[state.page];video.src=MEDIA_ROOT+p.clip+'.mp4';video.muted=fac||!desiredAudio;
 if(state.page!==2){const track=document.createElement('track');track.kind='captions';track.srclang='en';track.label='English';track.default=true;track.src=MEDIA_ROOT+p.clip+'.vtt';video.append(track)}
 else {$('mediaMessage').textContent='Captions are unavailable for this original clip; the lesson text below covers the concepts.';$('mediaMessage').hidden=false}
 video.load();
}
function renderLesson(){
 if(!state)return;$('lesson').hidden=false;$('waiting').hidden=true;
 const p=PAGES[state.page];$('sectionLabel').textContent='Section '+(state.page+1)+' of '+PAGES.length+' · '+p.title;$('heading').textContent=p.heading;$('intro').textContent=p.intro;mediaForPage();pageContent();
 $('sharedResults').hidden=!state.revealed||!state.result;$('sharedResults').innerHTML=state.revealed&&state.result?resultsHTML(state.result):'';
}
function renderFac(){
 if(!fac)return;renderLesson();guide.setPage(state.page);$('online').textContent=online.size+' participants online';$('finishedCount').textContent=finishedHere.size+' completed here';$('prev').disabled=state.page===0;$('next').disabled=state.page===PAGES.length-1;
 const a=state.activity,host=$('activityButtons'),polls=$('pollChoices');host.replaceChildren();polls.replaceChildren();
 $('activityHint').textContent=!a?'Participant devices display “Look at the shared screen.”':a.kind==='poll'?'Collect classroom choices and reveal anonymous group totals.':'Allow quiet work time. Only completion is shared; written answers and personal ratings stay private.';
 if(state.page===4){
  const heading=document.createElement('h3');heading.textContent='Match the skill to the behavior';polls.append(heading);const grid=document.createElement('div');grid.className='matchList';for(const p of POLLS.filter(x=>x.page===4)){const b=button((reviewedMatches.has(p.id)?'✓ ':'')+p.title,()=>openActivity('poll',p.id),a?.id===p.id?'active':'');grid.append(b)}polls.append(grid);
  if(a?.kind==='poll'){const index=Number(a.id.split('-')[1]);if(index<14)host.append(button('Next match →',()=>openActivity('poll','match-'+(index+1)),'primary'))}
 }else if(state.page===5)host.append(button('Open private reflection',()=>openActivity('reflection','reflection'),'primary'));
 else if(state.page===6)host.append(button('Open private growth plan',()=>openActivity('plan','plan'),'primary'));
 else for(const p of POLLS.filter(p=>p.page===state.page))host.append(button('Open group question',()=>openActivity('poll',p.id),'primary'));
 $('closeActivity').hidden=!a;$('reveal').hidden=!a||state.revealed;$('hideResults').hidden=!a||!state.revealed;updateResults();
}
function changePage(page){
 if(!fac||!PAGES[page]||page===state.page)return;
 void send('workshop_video',{page:state.page,command:'pause',commandRevision:commandRev=Math.max(Date.now(),commandRev+1)});
 bump({page,card:null,activity:null,revealed:false,result:null});votes.clear();completions.clear();audience=new Set(online);renderFac();announce();
}
function openActivity(kind,id){
 if(!fac)return;if(state.activity?.kind===kind&&state.activity.id===id)return;const round=Math.max(Date.now(),state.revision+1);bump({activity:{kind,id,round},revealed:false,result:null});votes.clear();completions.clear();audience=new Set(online);void send('workshop_video',{page:state.page,command:'pause',commandRevision:commandRev=Math.max(Date.now(),commandRev+1)});renderFac();announce();
}
function closeActivity(){if(!fac)return;bump({activity:null,revealed:false,result:null});votes.clear();completions.clear();renderFac();announce()}
function onVideo(command){if(!fac)return;guide.request(command);void send('workshop_video',{page:state.page,command,commandRevision:commandRev=Math.max(Date.now(),commandRev+1)})}
let lastMediaReport=0;
function reportMedia(status){
 const meta={page:mediaPage,status,duration:Number.isFinite(video.duration)?video.duration:null,elapsed:video.currentTime||0,muted:video.muted,playing:!video.paused};
 if(fac)guide.takePreview(mediaPage,meta);else if(display)void send('workshop_video_status',meta);
}
for(const event of ['loadedmetadata','durationchange','play','pause','ended','volumechange','error','timeupdate'])video.addEventListener(event,()=>{if(event==='timeupdate'&&Date.now()-lastMediaReport<1000)return;lastMediaReport=Date.now();reportMedia(event==='error'?'Video could not load; use the lesson text.':video.ended?'Narration complete':video.paused?'Video paused or ready':'Narration playing')});
async function playDisplay(restart=false){if(!display)return;try{if(restart)video.currentTime=0;await video.play();$('unlock').hidden=true;reportMedia('Narration playing')}catch{$('unlock').hidden=false;reportMedia('Playback blocked — enable playback on the shared display')}}
$('unlock').onclick=()=>playDisplay();
function applyState(next){
 if(fac||!validState(next,room))return;
 if(state&&next.revision<state.revision)return;
 const previous=state,changed=!state||next.revision!==state.revision,wasMap=mapMode;state=next;mapMode=false;
 if(display){if(changed||wasMap){renderLesson();reportMedia(video.error?'Video could not load; use the lesson text.':video.paused?'Video paused or ready':'Narration playing')}return}
 if(!participant||!identity)return;
 const changedPage=!previous||previous.page!==state.page||wasMap;
 if(changedPage)markSection(state.page);
 const round=state.activity?.round||null;
 if(round!==activeRound||wasMap){activeRound=round;editing=false;selected=null;renderPhone();if(state.activity&&record.receipts[round])void resendReceipt()}
 else if(changedPage)renderPhone();
 // Result-only state messages deliberately do not redraw participant input.
}
function storeRecord(){if(!store)return;try{sessionStorage.setItem(store,JSON.stringify(record))}catch{}}
function markSection(page){if(!identity||!PAGES[page])return;const bit=1<<page;if(!(record.mask&bit)){record.mask|=bit;storeRecord();queueSave()}renderProgress()}
function readRecord(){try{const old=JSON.parse(sessionStorage.getItem(store)||'null');if(old&&typeof old==='object')record={...record,...old,reflection:{...record.reflection,...old.reflection},plan:{...record.plan,...old.plan},receipts:old.receipts||{}}}catch{}}
function renderProgress(){
 if(!participant)return;$('phoneProgress').hidden=false;const count=(record.mask&FULL_MASK).toString(2).replace(/0/g,'').length;$('sectionCount').textContent=count+' / 7 sections';$('sectionProgress').value=count;
 $('finishParticipant').hidden=!identity||record.finished||!completionReady(record);$('completionHelp').hidden=!identity||record.finished||completionReady(record);$('completionHelp').textContent='To complete: visit all 7 sections, respond to a behavior match, and confirm your reflection and growth plan.';$('finishParticipant').disabled=saving||finishRequested;$('printPlan').hidden=!record.planDone||!record.plan.action;
}
function setSave(message,retry=false){$('saveStatus').textContent=message;$('retry').hidden=!retry;renderProgress()}
function queueSave(){if(!identity)return;dirty=true;if(!saving)void flushSave()}
async function flushSave(){
 if(!identity||saving||(!dirty&&!assignmentRetry))return;saving=true;renderProgress();
 try{while(dirty||assignmentRetry){dirty=false;const finishing=finishRequested;const snapshot={...record,finished:record.finished||finishing};
  setSave(finishing?'Saving your workshop completion…':'Saving workshop progress…');
  await identity.saveProgress(RECORD,progressPayload(snapshot,room));
  if(finishing){record.finished=true;finishRequested=false;storeRecord();void send('workshop_finished',{clientId});renderPhone()}
  let assignment={status:'not-assigned'};try{assignment=await identity.syncWorkshopAssignment('soft-skills',snapshot.mask&FULL_MASK,snapshot.finished);assignmentRetry=false}catch(e){assignmentRetry=true;setSave((snapshot.finished?'Workshop complete and saved. ':'Progress saved. ')+'Assigned-workshop sync needs retry.',true);break}
  setSave(snapshot.finished?'Workshop complete · saved to Level Up'+(assignment.status==='saved'?' and your assigned workshop.':'.'):('Progress saved to Level Up'+(assignment.status==='saved'?' and your assigned workshop.':'.')));
 }}catch(e){dirty=true;finishRequested=false;setSave(e.message||'Progress could not be saved. Retry when connected.',true)}
 finally{saving=false;renderProgress();if(!dirty&&pendingSwitch){location.replace(pendingSwitch)}}
}
async function loadIdentity(){
 if(identityBusy)return;identityBusy=true;setSave('Connecting to your Level Up record…');
 try{identity=await initFacilitatedIdentity({room});if(!identity?.participant?.id)throw Error('Participant identity unavailable.');store='levelup-softskills-classroom:v1:'+room+':'+identity.participant.id;readRecord();activeRound=state?.activity?.round??null;editing=false;selected=null;if(state&&!mapMode)markSection(state.page);if(record.finished)void send('workshop_finished',{clientId});setSave(record.finished?'Workshop complete · saved to Level Up':'Connected to your Level Up record.');renderPhone();if(state?.activity&&record.receipts[state.activity.round])void resendReceipt()}
 catch(e){identity=null;setSave(e.message||'Could not connect your Level Up record.',true);renderPhone()}
 finally{identityBusy=false}
}
function wait(title='Look at the shared screen',message='Follow your facilitator. Your next activity will open automatically on this device.',receipt=''){
 $('waiting').hidden=false;$('phoneActivity').hidden=true;$('waitTitle').textContent=title;$('waitText').textContent=message;$('receipt').hidden=!receipt;$('receipt').textContent=receipt;$('waitActions').replaceChildren();
}
function openPhone(title,body){
 $('waiting').hidden=true;$('phoneActivity').hidden=false;$('phoneActivity').innerHTML='<h2>'+esc(title)+'</h2>'+body+'<p class="notice" role="status" id="activityStatus"></p>';
}
function activityStatus(msg){const e=$('activityStatus');if(e)e.textContent=msg}
function pickOptions(value,placeholder='Choose a skill'){return '<option value="">'+esc(placeholder)+'</option>'+SKILLS.map(([s])=>'<option value="'+esc(s)+'" '+(value===s?'selected':'')+'>'+esc(s)+'</option>').join('')}
function renderPhone(){
 if(!participant)return;renderProgress();
 if(!identity){wait('Look at the shared screen','Connect your Level Up record to participate in classroom activities.');return}
 if(record.finished){wait('Look at the shared screen','Your workshop is complete. You can print your private plan below or follow your facilitator to the next activity.','✓ Workshop complete');return}
 const a=!mapMode&&state?.activity;
 if(!a){wait('Look at the shared screen',state&&!mapMode?PAGES[state.page].heading+' Follow your facilitator.':'Stay connected while your facilitator chooses the next activity.');return}
 if(record.receipts[a.round]&&!editing){wait('Look at the shared screen',a.kind==='poll'?'Your classroom choice was sent. Follow the discussion on the shared display.':'Your work stays on this device. Only completion was sent.',a.kind==='poll'?'✓ Response sent':'✓ Private activity complete');$('waitActions').append(button('Review or change response',()=>{editing=true;selected=record.receipts[a.round]?.choice??null;renderPhone()}));return}
 if(a.kind==='poll'){
  const q=pollFor(a.id,state.page);openPhone(q.title,'<p>'+esc(q.prompt)+'</p><div class="options" id="options"></div><button id="sendChoice" class="primary" type="button" disabled>Send response</button>');
  q.options.forEach((label,i)=>{const b=button(label,()=>{selected=i;for(const [k,n] of [...$('options').children].entries())n.setAttribute('aria-pressed',String(k===i));$('sendChoice').disabled=false});b.setAttribute('aria-pressed',String(selected===i));$('options').append(b)});
  $('sendChoice').disabled=selected===null;$('sendChoice').onclick=()=>submit(a,selected);return;
 }
 if(a.kind==='reflection'){
  const d=record.reflection;
  openPhone('Private soft skill reflection','<p>Rate any skills that you want to reflect on today. There is no correct rating. Nothing you enter is shared with the class.</p><div id="ratings">'+SKILLS.map(([name],i)=>'<div class="ratingRow"><label for="rate'+i+'">'+esc(name)+'</label><select id="rate'+i+'" data-rating="'+i+'"><option value="">Not rated</option>'+[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(String(d.ratings?.[i]||'')===String(n)?'selected':'')+'>'+n+(n===1?' · Developing':n===5?' · Strong':'')+'</option>').join('')+'</select></div>').join('')+'</div><label>My strongest soft skill<select id="bestSkill">'+pickOptions(d.best)+'</select></label><label>The skill I want to strengthen<select id="practiceSkill">'+pickOptions(d.practice)+'</select></label><div class="actions"><button id="saveReflection" class="primary" type="button">Save private reflection</button><button id="offlineReflection" type="button">I reflected offline</button></div>');
  for(const x of $('phoneActivity').querySelectorAll('select'))x.onchange=()=>{record.reflection={ratings:Object.fromEntries([...$('ratings').querySelectorAll('select')].filter(x=>x.value).map(x=>[x.dataset.rating,x.value])),best:$('bestSkill').value,practice:$('practiceSkill').value};storeRecord()};
  $('saveReflection').onclick=()=>{if(!Object.keys(record.reflection.ratings||{}).length&&!record.reflection.best&&!record.reflection.practice){activityStatus('Choose a skill or rating, or confirm you reflected offline.');return}void submit(a,null)};$('offlineReflection').onclick=()=>submit(a,null);return;
 }
 if(a.kind==='plan'){
  const p=record.plan;openPhone('My private growth plan','<p>Choose one observable behavior to practice. Your plan is saved in this tab and can be printed; it is never projected or sent to the facilitator.</p><label>Skill I want to strengthen<select id="planSkill">'+pickOptions(p.skill||record.reflection.practice)+'</select></label><label>I will practice it by…<textarea id="planAction" maxlength="500" placeholder="Example: Ask a clarifying question before responding.">'+esc(p.action)+'</textarea></label><label>I will know I am improving when…<textarea id="planEvidence" maxlength="500" placeholder="Example: Summarize what I heard and confirm my understanding.">'+esc(p.evidence)+'</textarea></label><div class="actions"><button id="savePlan" class="primary" type="button">Save my growth plan</button><button id="offlinePlan" type="button">I made my plan offline</button></div>');
  const capture=()=>{record.plan={skill:$('planSkill').value,action:$('planAction').value,evidence:$('planEvidence').value};storeRecord()};
  for(const id of ['planSkill','planAction','planEvidence'])$(id).oninput=capture;
  $('savePlan').onclick=()=>{capture();if(!record.plan.skill||!record.plan.action.trim()||!record.plan.evidence.trim()){activityStatus('Choose a skill, action and evidence of improvement first.');return}void submit(a,null)};$('offlinePlan').onclick=()=>submit(a,null)
 }
}
async function submit(a,choice){
 if(!identity||state?.activity?.round!==a.round)return;
 const payload=receiptPayload(state,clientId,choice);if(!payload||pendingAcks.has(a.round))return;activityStatus('Sending to the classroom…');
 let resolveAck;const ack=new Promise(resolve=>{resolveAck=resolve});pendingAcks.set(a.round,resolveAck);const timeout=setTimeout(()=>resolveAck(false),6000);
 const sent=await send('workshop_response',payload);const confirmed=sent&&await ack;clearTimeout(timeout);pendingAcks.delete(a.round);
 if(!confirmed){activityStatus('Classroom receipt not confirmed. Your entry stays on this device; retry when connected.');return}
 record.receipts[a.round]=a.kind==='poll'?{choice,id:a.id}:{id:a.id};if(a.kind==='poll'&&a.id.startsWith('match-'))record.match=true;else if(a.kind==='reflection')record.reflectionDone=true;else if(a.kind==='plan')record.planDone=true;
 storeRecord();queueSave();editing=false;if(state?.activity?.round===a.round)renderPhone();
}
async function resendReceipt(){const a=state?.activity,r=a&&record.receipts[a.round];if(!r)return;const p=receiptPayload(state,clientId,r.choice);if(p)await send('workshop_response',p)}
function printPlan(){
 if(!record.plan.action)return;const win=window.open('','_blank');if(!win){setSave('Allow pop-ups to print your plan.');return}
 const pre=win.document.createElement('pre');pre.style.cssText='font:17px/1.5 Arial,sans-serif;white-space:pre-wrap;padding:32px';pre.textContent='My Soft Skill Growth Plan\n\nSkill to strengthen: '+record.plan.skill+'\n\nI will practice it by: '+record.plan.action+'\n\nI will know I am improving when: '+record.plan.evidence;win.document.title='Soft Skills 101 · My growth plan';win.document.body.append(pre);win.print();
}
function switchTo(module){
 if(!participant)return;const dest=module==='discovery'?joinPath():CORE.has(module)?new URL('classroom-district.html?room='+encodeURIComponent(room)+'&module='+encodeURIComponent(module)+'&role=participant',location.href).href:null;
 if(!dest)return;if(saving||dirty){pendingSwitch=dest;setSave('Finish syncing your workshop progress before continuing.',true);return}location.replace(dest);
}
$('retry').onclick=()=>identity?queueSave():loadIdentity();
$('finishParticipant').onclick=()=>{if(!identity||!completionReady(record)||record.finished)return;finishRequested=true;queueSave()};
$('printPlan').onclick=printPlan;
$('prev').onclick=()=>changePage(state.page-1);$('next').onclick=()=>changePage(state.page+1);$('play').onclick=()=>onVideo('play');$('pause').onclick=()=>onVideo('pause');$('restart').onclick=()=>onVideo('restart');$('closeActivity').onclick=closeActivity;
$('reveal').onclick=()=>{if(!fac||!state.activity)return;if(state.activity.id.startsWith('match-'))reviewedMatches.add(state.activity.id);bump({revealed:true,result:result()});renderFac();announce()};
$('hideResults').onclick=()=>{if(!fac)return;bump({revealed:false,result:null});renderFac();announce()};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(joinPath());$('copy').textContent='Student link copied'}catch{$('copy').textContent='Copy unavailable'}};
$('display').onclick=()=>window.open(new URL(workshopPath('display'),location.href).href,'levelup-workshop-display','noopener');$('studentTest').onclick=()=>window.open(joinPath(),'_blank','noopener');
$('finish').onclick=async()=>{if(!fac)return;if(!confirm('Return to the classroom map? Confirm participants have saved their workshop completion first.'))return;await send('classic_display_map',{room});location.href=$('map').href};
// Attach room listeners before rendering the facilitator interface.
if(fac){$('staffControls').hidden=false;$('remote').hidden=false}else if(display){wait('Soft Skills 101','Waiting for the facilitator to launch the workshop.')}else{renderPhone();void loadIdentity()}
ch.on('broadcast',{event:'classic_district_state'},({payload:s})=>{if(!s||s.room!==room||fac)return;if(s.module===WORKSHOP)applyState(s);else if(CORE.has(s.module)){if(participant)switchTo(s.module);else returnDisplay()}})
.on('broadcast',{event:'classic_district_hello'},({payload:p})=>{if(fac&&p?.room===room)announce()})
.on('broadcast',{event:'classic_discovery_page'},({payload:p})=>{if(p?.room===room){if(participant)switchTo('discovery');else if(display)returnDisplay()}})
.on('broadcast',{event:'classic_display_map'},({payload:p})=>{if(p?.room!==room||fac)return;mapMode=true;if(display){video.pause();$('lesson').hidden=true;wait('Soft Skills 101','The facilitator returned to the classroom map.');returnDisplay()}else renderPhone()})
.on('broadcast',{event:'session_ended'},()=>{if(!fac){mapMode=true;video.pause();$('lesson').hidden=true;wait('Session ended','Thank you for participating. Save or print your plan before closing this tab.')}})
.on('broadcast',{event:'workshop_response'},({payload:p})=>{if(!fac||!state.activity||p?.room!==room||p.module!==WORKSHOP||p.round!==state.activity.round||p.activity!==state.activity.id||!online.has(p.clientId))return;const a=state.activity;if(a.kind==='poll'){const q=pollFor(a.id,state.page);if(!Number.isInteger(p.choice)||p.choice<0||p.choice>=q.options.length)return;votes.set(p.clientId,p.choice)}else{if(Object.hasOwn(p,'choice'))return;completions.add(p.clientId)}audience.add(p.clientId);updateResults();void send('workshop_receipt_ack',{clientId:p.clientId,round:p.round})})
.on('broadcast',{event:'workshop_receipt_ack'},({payload:p})=>{if(participant&&p?.room===room&&p.module===WORKSHOP&&p.clientId===clientId)pendingAcks.get(p.round)?.(true)})
.on('broadcast',{event:'workshop_finished'},({payload:p})=>{if(fac&&p?.room===room&&p.module===WORKSHOP&&online.has(p.clientId)){finishedHere.add(p.clientId);$('finishedCount').textContent=finishedHere.size+' completed here'}})
.on('broadcast',{event:'workshop_video'},({payload:p})=>{if(!display||p?.room!==room||p.module!==WORKSHOP||p.page!==state?.page||!Number.isSafeInteger(p.commandRevision)||p.commandRevision<=lastCommand)return;lastCommand=p.commandRevision;if(p.command==='play'||p.command==='restart')void playDisplay(p.command==='restart');else if(p.command==='pause')video.pause();else if(['mute','unmute'].includes(p.command)){desiredAudio=p.command==='unmute';video.muted=!desiredAudio;reportMedia('Display audio '+(desiredAudio?'on':'off'))}})
.on('broadcast',{event:'workshop_display_ready'},({payload:p})=>{if(!fac||p?.room!==room||p.module!==WORKSHOP||!p.clientId)return;lastDisplayHello=Date.now();linkDisplay();void send('classic_district_state',state)})
.on('broadcast',{event:'workshop_video_status'},({payload:p})=>{if(fac&&p?.room===room&&p.module===WORKSHOP&&p.page===state.page){lastDisplayHello=Date.now();linkDisplay();guide.takeRemote(p.page,p)}})
.on('presence',{event:'sync'},()=>{const peers=Object.values(ch.presenceState()).flat();if(fac){online=new Set(peers.filter(p=>p.role==='participant'&&p.module===WORKSHOP).map(p=>p.clientId).filter(Boolean));for(const id of online)audience.add(id);displayPresent=peers.some(p=>p.role==='display'&&p.module===WORKSHOP);linkDisplay();$('online').textContent=online.size+' participants online';updateResults()}else{const latest=peers.filter(p=>p.classicDistrict&&p.classroomState).sort((a,b)=>b.classroomState.revision-a.classroomState.revision)[0];if(latest){const s=latest.classroomState;if(s.module===WORKSHOP&&!mapMode)applyState(s);else if(participant&&CORE.has(s.module))switchTo(s.module)}}})
.subscribe(async status=>{connected=status==='SUBSCRIBED';$('connection').textContent=connected?'Classroom connected':'Classroom: '+status;if(!connected){displayPresent=false;lastDisplayHello=0;if(fac)guide.setLinked(false);return}if(fac){announce();linkDisplay()}else{try{await ch.track({role:display?'display':'participant',module:WORKSHOP,clientId,online_at:new Date().toISOString()})}finally{await send('classic_district_hello');if(display)displayHello();if(participant){await resendReceipt();if(record.finished)await send('workshop_finished',{clientId})}else if(mediaPage>=0)reportMedia(video.error?'Video could not load; use the lesson text.':'Display ready')}}});
// The direct readiness heartbeat also recovers shared screens that were open before the facilitator.
if(fac){renderFac();setInterval(linkDisplay,5000)}else if(display){setInterval(displayHello,5000);}
window.addEventListener('online',()=>{if(participant&&identity&&(dirty||assignmentRetry))queueSave()});window.addEventListener('beforeunload',e=>{if(participant&&(dirty||saving)){e.preventDefault();e.returnValue=''}});
