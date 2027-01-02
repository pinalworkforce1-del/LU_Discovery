import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.115.0/+esm';
import {initFacilitatedIdentity} from './facilitated-identity.js?v=classic-district-v1';
import {createFacilitatorConsole} from './classroom-facilitator-console.js?v=1';
import {DISTRICTS} from './classroom-district-catalog.js?v=1';
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),room=(q.get('room')||'').toUpperCase().replace(/[^A-Z2-9]/g,''),id=q.get('module'),d=DISTRICTS[id],role=q.get('role')||'participant',fac=role==='facilitator',display=role==='display',participant=!fac&&!display;
if(!d||room.length<8||room.length>16)throw new Error('Valid classroom district required.');
document.body.classList.add(role);if(fac){document.body.classList.add('facilitator-console','district-console');$('staffControls').hidden=false}$('brand').textContent='Level Up Live · '+d.title;$('room').textContent=room;$('map').href='level-up-live.html?style=classic&room='+room;if(participant)$('map').hidden=true;
const ROOT='https://dnijrzotfyvmmnmueknk.supabase.co',KEY='sb_publishable_qSEo4iczJBozMaSIvTKisw_BsJy-iPc',client=createClient(ROOT,KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}),key='levelup-classic-device:'+room;
let clientId;try{clientId=sessionStorage.getItem(key)||crypto.randomUUID();sessionStorage.setItem(key,clientId)}catch{clientId=crypto.randomUUID()}
const ch=client.channel('levelup:facilitator:'+room,{config:{broadcast:{self:false},presence:{key:clientId}}});
const frame=$('course'),nonce=crypto.randomUUID(),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={room,module:id,page:0,open:false,poll:null,revision:Date.now()},online=new Set(),audience=new Set(),completion=new Map(),votes=new Map(),connected=false,frameReady=false,frameStarted=false,identity=null,staffToken='',progress=null,queue=null,saving=false,needsVerify=false,store='',position=0,lastSeq=-1,lastCommand=0,pollSelection=[],phoneRevision=-1,showResults=false,pendingSwitch=null,lastStatus='';
const guideConsole=fac?createFacilitatorConsole({module:id,titles:d.pages.map(p=>p.title),nav:$('lessons'),element:$,onPage:changePage,sendCommand:onVideo}):null;
const send=(event,payload={})=>connected?ch.send({type:'broadcast',event,payload:{room,module:id,...payload}}):Promise.resolve('not-connected');
const post=(type,extra={})=>frame.contentWindow?.postMessage({channel:d.channel,nonce,type,...extra},location.origin);
const setStatus=(message,retry=false,verify=false)=>{$('progress').textContent=message;$('retry').hidden=!retry;$('verify').hidden=!verify;needsVerify=verify;lastStatus=message};
const path=(m,r)=>'classroom-district.html?room='+encodeURIComponent(room)+'&module='+encodeURIComponent(m)+'&role='+r;
function startFrame(){
 if(frameStarted)return;frameStarted=true;
 frame.src='classroom-courses/'+d.file+'?role='+role+'&v=fac-guide-1#'+nonce;
 frame.hidden=false;if(!participant)$('waiting').hidden=true;
}
function pageLabel(){const p=d.pages[state.page];if(fac)guideConsole.setPage(state.page);$('title').textContent=p.title;$('cue').textContent=p.cue||'';$('teachingCue').textContent=p.cue||p.title}
function announce(){
 if(!fac)return;void send('classic_district_state',state);
 void ch.track({role:'facilitator',module:id,classicDistrict:true,classroomState:state,clientId,online_at:new Date().toISOString()});
}
function changePage(i){
 if(!fac||i<0||i>=d.pages.length)return;
 void send('classic_district_video',{page:state.page,command:'pause',commandRevision:localVideoRevision=Math.max(Date.now(),localVideoRevision+1)});
 state={...state,page:i,open:false,poll:null,revision:Math.max(Date.now(),state.revision+1)};
 completion.clear();votes.clear();audience=new Set(online);showResults=false;
 void send('classic_district_result',{visible:false});void send('classic_district_youtube',{command:'close'});
 pageLabel();if(frameReady)post('district_navigate',{page:i});renderFac();announce();
}
function setActivity(open,poll=null){if(!fac)return;state={...state,open,poll,revision:Math.max(Date.now(),state.revision+1)};completion.clear();votes.clear();audience=new Set(online);showResults=false;void send('classic_district_result',{visible:false});renderFac();announce()}
function activePoll(){return state.poll?d.polls.find(p=>p.id===state.poll&&p.page===state.page):null}
function result(){const poll=activePoll();if(poll){const counts=poll.options.map((_,i)=>[...votes.values()].filter(a=>a.includes(i)).length);return {kind:'poll',title:poll.title,prompt:poll.prompt,labels:poll.options,counts,correct:poll.correct,why:poll.why,total:votes.size,participants:audience.size}}return {kind:'completion',title:d.pages[state.page].title,total:completion.size,participants:audience.size}}
function resultMarkup(r){const list=r.kind==='poll'?r.labels.map((v,i)=>'<div class="resultrow"><span>'+esc(v)+'</span><b>'+Number(r.counts[i]||0)+'</b></div><div class="bar"><i style="width:'+100*(r.total?Math.min(1,Number(r.counts[i]||0)/r.total):0)+'%"></i></div>').join(''):'<p>Individual answers remain private.</p>';return '<div class="kicker">Anonymous classroom results</div><h2>'+esc(r.title)+'</h2><p class="sub">'+Number(r.total||0)+' of '+Number(r.participants||0)+' participants '+(r.kind==='poll'?'responded':'completed')+'</p>'+(r.prompt?'<p>'+esc(r.prompt)+'</p>':'')+list+(r.kind==='poll'&&r.why?'<p class="sub"><b>Teaching point:</b> '+esc(r.why)+'</p>':'')}
function renderFac(){
 if(!fac)return;
 $('online').textContent=online.size+' participants online';$('count').textContent=state.open?(activePoll()?votes.size:completion.size)+' of '+audience.size+(activePoll()?' responded':' completed'):'Ready to open';
 const focused=activePoll();$('teachingCue').textContent=focused?.why?'Question teaching point: '+focused.why:d.pages[state.page].cue||'';
 const hasActivity=!!d.pages[state.page].activity,hasPoll=d.polls.some(p=>p.page===state.page);$('participantControls').hidden=!hasActivity&&!hasPoll;$('groupQuestions').hidden=!hasPoll;$('open').hidden=!hasActivity;$('open').disabled=state.open&&!state.poll;$('close').disabled=!state.open;
 $('prev').disabled=state.page===0;$('next').disabled=state.page===d.pages.length-1;
 $('polls').replaceChildren(...d.polls.filter(p=>p.page===state.page).map(p=>{const b=document.createElement('button');b.className='pollbutton';b.textContent=(state.poll===p.id?'✓ ':'')+p.title+' — '+p.prompt;b.onclick=()=>setActivity(true,p.id);return b}));
 
 $('bonus').replaceChildren(...d.bonus.filter(b=>b.page==null||b.page===state.page).map(v=>{const b=document.createElement('button');b.className='pollbutton';b.textContent='▶ '+v.title;b.onclick=()=>{showResults=false;void send('classic_district_result',{visible:false});void send('classic_district_video',{page:state.page,command:'pause',commandRevision:localVideoRevision=Math.max(Date.now(),localVideoRevision+1)});void send('classic_district_youtube',{command:'play',video:v.id,page:state.page});$('videoStatus').textContent='Supplemental video requested on shared display.'};return b}));
 if(d.bonus.some(b=>b.page==null||b.page===state.page)){const b=document.createElement('button');b.textContent='Close supplemental video';b.onclick=()=>send('classic_district_youtube',{command:'close'});$('bonus').append(b)}
 $('localResults').innerHTML=state.open?resultMarkup(result()):'';$('reveal').disabled=!state.open;$('hide').disabled=!showResults;
 if(showResults)void send('classic_district_result',{visible:true,result:result(),revision:state.revision});
}
function renderPhone(){
 if(!participant||!progress)return;
 $('phone').hidden=false;const p=activePoll();$('follow').hidden=!state.open||position===state.page;;$('waiting').hidden=state.open;frame.hidden=!state.open;
 if(state.open&&frameReady)post('district_navigate',{page:state.page});
 if(phoneRevision!==state.revision){phoneRevision=state.revision;pollSelection=[]}
 $('phonePoll').innerHTML='';
 if(p&&state.open){
  const h=document.createElement('h3');h.textContent=p.prompt;$('phonePoll').append(h);
  for(const [i,label] of p.options.entries()){const b=document.createElement('button');b.className='pollbutton';b.textContent=label;b.setAttribute('aria-pressed',String(pollSelection.includes(i)));b.onclick=()=>{if(p.correct.length>1){pollSelection=pollSelection.includes(i)?pollSelection.filter(x=>x!==i):[...pollSelection,i];b.setAttribute('aria-pressed',String(pollSelection.includes(i)))}else{pollSelection=[i];void vote()}};$('phonePoll').append(b)}
  if(p.correct.length>1){const b=document.createElement('button');b.className='primary';b.textContent='Send selected responses';b.onclick=vote;$('phonePoll').append(b)}
 }
 if(state.open&&progress.lessons?.[state.page])void receipt();
}
async function vote(){const p=activePoll();if(!p||!pollSelection.length||!connected)return;await send('classic_district_vote',{clientId,revision:state.revision,poll:p.id,choices:pollSelection});setStatus('Classroom choice sent. Complete the original activity below to save your learning.')}
function receipt(){if(!participant||!state.open||!progress?.lessons?.[state.page])return;return send('classic_district_receipt',{clientId,revision:state.revision,page:state.page})}
function applyState(s){
 if(!s||s.room!==room||!Number.isSafeInteger(s.revision)||fac)return;
 if(s.module!==id){if(DISTRICTS[s.module]||s.module==='soft-skills-101')switchDistrict(s.module);return}
 if(s.revision<state.revision&&frameReady&&display&&state.received)return;
 if(state.received&&s.revision<state.revision)return;
 if(!d.pages[s.page]||s.poll&&!d.polls.some(p=>p.id===s.poll&&p.page===s.page))return;
 const changed=!state.received||s.revision!==state.revision;state={...s,received:true};pageLabel();
 if(display){startFrame();if(changed)frame.style.pointerEvents='';if(frameReady&&changed)post('district_navigate',{page:state.page})}
 else if(participant&&changed)renderPhone();else if(participant&&state.open&&progress?.lessons?.[state.page])void receipt();
}
function switchDistrict(m){
 const dest=m==='discovery'?'join-classic-discovery.html?room='+room:m==='soft-skills-101'?'classroom-workshop-v2.html?room='+encodeURIComponent(room)+'&role=participant':path(m,'participant');
 if(!participant||m===id)return;
 if(saving||queue){pendingSwitch=dest;setStatus('Saving your current activity before moving to the next district…',true);return}
 location.replace(dest);
}
function persistQueue(){if(!store)return;try{queue?localStorage.setItem(store,JSON.stringify(queue)):localStorage.removeItem(store)}catch{}}
async function flush(){
 if(saving||!queue||!progress||!identity)return;saving=true;
 try{while(queue){const item=queue;setStatus('Saving private activity to Level Up…');
  const response=await identity.saveClassicDistrict(id,item.snapshot,progress.revision);
  progress=response;if(queue===item)queue=null;else queue.revision=progress.revision;persistQueue();
  setStatus('Saved to Level Up · '+progress.xp+' Learning Points'+(progress.is_complete?' · District complete':''));
  post('status',{sync:'saved',text:'Saved to Level Up'});await receipt();
 }}catch(e){setStatus(e.status===409?'Progress changed on another device. Your draft is retained here. Reconnect to review before retrying.':e.message||'Progress not synced. Retry to save.',true,!!e.data?.verify_account)}finally{saving=false;if(!queue&&pendingSwitch)location.replace(pendingSwitch)}
}
async function loadProgress(){
 try{if(!identity)identity=await initFacilitatedIdentity({room});
  progress=await identity.loadClassicDistrict(id);store='levelup-classic-district-pending:'+identity.participant.id+':'+id;
  let pending=null;try{pending=JSON.parse(localStorage.getItem(store)||'null')}catch{}
  if(pending&&pending.revision===progress.revision)queue=pending;
  else if(pending){setStatus('An older unsynced draft remains on this device. Your latest saved account progress has been loaded. Review the activity before submitting again.');}
  else setStatus('Connected to your Level Up record · '+progress.xp+' Learning Points');
  startFrame();if(queue)void flush();renderPhone();
 }catch(e){setStatus(e.message||'Could not load your progress. Retry to continue.',true,!!e.data?.verify_account)}
}
async function media(m){
 if(!d.mediaIds.includes(m.lessonId)||typeof m.requestId!=='string'||m.requestId.length>80)return;
 try{const token=participant?localStorage.getItem('levelup-facilitated-access-v1'):staffToken;if(!token)throw Error('Classroom identity required');
 const r=await fetch(ROOT+'/functions/v1/levelup-classic-facilitated-media',{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY},body:JSON.stringify({room,token,staff:!participant,lessonId:m.lessonId})});const result=await r.json();if(!r.ok)throw Error(result.error||'Media unavailable');post('district_media_result',{requestId:m.requestId,result});
 }catch{post('district_media_result',{requestId:m.requestId,result:null});}
}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==frame.contentWindow)return;const m=e.data;if(!m||m.channel!==d.channel||m.nonce!==nonce)return;
 if(m.type==='ready'&&!frameReady){frameReady=true;post('init',{snapshot:participant?progress.snapshot:{version:1},participantName:participant?identity.participant.display_name:''});if(!participant||state.open)setTimeout(()=>post('district_navigate',{page:state.page}),150)}
 else if(m.type==='district_media_request')void media(m);
 else if(m.type==='save'&&participant&&progress&&Number.isSafeInteger(m.seq)&&m.seq>lastSeq){lastSeq=m.seq;queue={snapshot:m.snapshot,revision:progress.revision};persistQueue();void flush()}
 else if(m.type==='district_position'&&fac&&m.page!==state.page&&Number.isInteger(m.page))changePage(m.page);
 else if(m.type==='district_position'&&participant){position=m.page;$('follow').hidden=!state.open||position===state.page}
 else if(m.type==='district_gate'&&participant){setStatus('Finish earlier required activities first, then open the current lesson.');$('follow').hidden=false}
 else if(m.type==='district_bonus'&&fac){const v=d.bonus.find(v=>v.id===m.id&&v.page===state.page);if(v){showResults=false;void send('classic_district_result',{visible:false});onVideo('pause');void send('classic_district_youtube',{command:'play',video:v.id,page:state.page})}}
 else if(m.type==='district_scroll'&&fac&&m.page===state.page)void send('classic_district_scroll',{page:m.page,ratio:m.ratio});
 else if(m.type==='district_video_status'&&m.page===state.page){if(fac)guideConsole.takePreview(m.page,m);else if(display){if(m.blocked)frame.style.pointerEvents='auto';void send('classic_district_video_status',{page:m.page,status:m.status,duration:m.duration,elapsed:m.elapsed,muted:m.muted,playing:m.playing})}}
 else if(m.type==='first30'&&participant&&progress?.is_complete){window.open('https://pinalworkforce1-del.github.io/Level_Up_Portal/first30/','_blank','noopener')}
 else if(m.type==='mock'&&participant&&progress?.is_complete){window.open('https://pinalworkforce1-del.github.io/Level_Up_Portal/career-tree-next/ready-2-work/live-interview-pilot.html?source=interview-arena','_blank','noopener')}
 else if(m.type==='city'&&participant){frame.hidden=true;$('waiting').hidden=false}
});
let localVideoRevision=0;
function onVideo(command){if(!fac)return;guideConsole.request(command);void send('classic_district_video',{page:state.page,command,commandRevision:localVideoRevision=Math.max(Date.now(),localVideoRevision+1)})}
function showYoutube(p){
 if(!display)return;if(p.command==='close'){$('youtube').hidden=true;$('youtubeFrame').removeAttribute('src');return}
 const v=d.bonus.find(b=>b.id===p.video&&(b.page===null||b.page===state.page));if(!v||p.page!==state.page)return;
 post('district_video',{page:state.page,command:'pause'});$('youtubeTitle').textContent=v.title;$('youtubeExternal').href='https://www.youtube.com/watch?v='+v.videoId;$('youtubeFrame').src='https://www.youtube-nocookie.com/embed/'+v.videoId+'?autoplay=1&rel=0';$('youtube').hidden=false;
}
$('prev').onclick=()=>changePage(state.page-1);$('next').onclick=()=>changePage(state.page+1);$('open').onclick=()=>setActivity(true);$('close').onclick=()=>setActivity(false);$('play').onclick=()=>onVideo('play');$('pause').onclick=()=>onVideo('pause');$('restart').onclick=()=>onVideo('restart');
$('reveal').onclick=()=>{showResults=true;renderFac()};$('hide').onclick=()=>{showResults=false;void send('classic_district_result',{visible:false});renderFac()};
$('copy').onclick=()=>navigator.clipboard.writeText(new URL('join-classic-discovery.html?room='+room,location.href).href);$('display').onclick=()=>window.open('presenter-classic.html?room='+room,'levelup-classroom-display','noopener');$('studentTest').onclick=()=>window.open('join-classic-discovery.html?room='+room,'_blank','noopener');
$('finish').onclick=()=>location.href='level-up-live.html?style=classic&room='+room+'&completed='+({['resume-district']:'resume',['confidence-checkpoint']:'confidence',['interview-arena']:'interview',['first-day-challenge']:'first-day',['money-moves']:'money-moves'}[id]);
$('closeYoutube').onclick=()=>showYoutube({command:'close'});$('retry').onclick=()=>{if(lastStatus.startsWith('Progress changed on another device')){if(confirm('Reload the latest saved progress? Your older unsynced draft is retained on this device.'))location.reload()}else if(queue&&progress)void flush();else void loadProgress()};$('verify').onclick=async()=>{try{await identity.verifyClassicAccount();setStatus('Check your email and open the secure sign-in link on this device.')}catch(e){setStatus(e.message,true,true)}};$('follow').onclick=()=>post('district_navigate',{page:state.page});
if(participant){$('phone').hidden=false;void loadProgress()}
else{staffToken=localStorage.getItem('levelup-coach-staff-token-v1')||'';if(fac){startFrame();pageLabel();renderFac()}}
ch.on('broadcast',{event:'classic_district_state'},({payload})=>applyState(payload))
.on('broadcast',{event:'classic_district_hello'},()=>{if(fac){announce();renderFac()}})
.on('broadcast',{event:'classic_discovery_page'},({payload:p})=>{if(participant&&p?.room===room)switchDistrict('discovery')})
.on('broadcast',{event:'classic_display_map'},({payload:p})=>{if(p?.room===room){if(participant){frame.hidden=true;$('waiting').hidden=false;$('phonePoll').innerHTML=''}if(display)showYoutube({command:'close'})}})
.on('broadcast',{event:'classic_district_vote'},({payload:p})=>{const poll=activePoll();if(!fac||!poll||p?.module!==id||p.room!==room||p.revision!==state.revision||p.poll!==poll.id||!audience.has(p.clientId)||!Array.isArray(p.choices)||!p.choices.length||p.choices.length>poll.correct.length||p.choices.some(i=>!Number.isInteger(i)||i<0||i>=poll.options.length))return;votes.set(p.clientId,[...new Set(p.choices)]);renderFac()})
.on('broadcast',{event:'classic_district_receipt'},({payload:p})=>{if(!fac||p?.room!==room||p.module!==id||p.revision!==state.revision||p.page!==state.page||!audience.has(p.clientId))return;completion.set(p.clientId,true);renderFac()})
.on('broadcast',{event:'classic_district_result'},({payload:p})=>{if(!display||p?.room!==room||p.module!==id)return;$('results').hidden=!p.visible;document.body.classList.toggle('resultsOpen',!!p.visible);if(p.visible&&p.result&&p.revision===state.revision&&(p.result.kind==='completion'||p.result.kind==='poll'&&Array.isArray(p.result.labels)&&Array.isArray(p.result.counts)))$('results').innerHTML=resultMarkup(p.result);else $('results').innerHTML=''})
.on('broadcast',{event:'classic_district_video'},({payload:p})=>{if(!display||p?.module!==id||p.room!==room||p.page!==state.page||p.commandRevision<=lastCommand||!['play','pause','restart','mute','unmute'].includes(p.command))return;lastCommand=p.commandRevision;post('district_video',{page:p.page,command:p.command})})
.on('broadcast',{event:'classic_district_video_status'},({payload:p})=>{if(fac&&p?.room===room&&p.module===id&&p.page===state.page)guideConsole.takeRemote(p.page,p)})
.on('broadcast',{event:'classic_district_youtube'},({payload:p})=>{if(p?.room===room&&p.module===id)showYoutube(p)})
.on('broadcast',{event:'classic_district_scroll'},({payload:p})=>{if(display&&p?.room===room&&p.module===id)post('district_scroll',p)})
.on('presence',{event:'sync'},()=>{
 const peers=Object.values(ch.presenceState()).flat();
 if(fac){guideConsole.setLinked(peers.some(p=>p.role==='display'&&p.module===id));online=new Set(peers.filter(p=>p.role==='participant'&&p.module===id).map(p=>p.clientId).filter(Boolean));for(const id of online)audience.add(id);renderFac()}
 else{const latest=peers.filter(p=>p.classicDistrict&&p.classroomState).sort((a,b)=>b.classroomState.revision-a.classroomState.revision)[0];if(latest)applyState(latest.classroomState)}
})
.subscribe(async status=>{connected=status==='SUBSCRIBED';if(!connected&&fac)guideConsole.setLinked(false);$('connection').textContent=connected?'Classroom connected':status;if(connected){if(fac)announce();else{await ch.track({role:participant?'participant':'display',module:id,clientId,online_at:new Date().toISOString()});await send('classic_district_hello');if(participant)await receipt()}}});
window.addEventListener('online',()=>{if(queue)void flush()});
window.addEventListener('beforeunload',e=>{if(participant&&(queue||saving)){e.preventDefault();e.returnValue=''}})
