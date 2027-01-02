import fs from 'node:fs';
import {installClassroomVideoTelemetry} from './classroom-video-telemetry.mjs';
import {buildClassroomCatalog} from './build-classic-classroom-catalog.mjs';
const root=new URL('../',import.meta.url);
const source=fs.readFileSync(new URL('public/discovery-classic-media-test.html',root),'utf8');
const data=JSON.parse(source.match(/^const DATA=(.*);$/m)[1]);
let html=source;
const replace=(a,b)=>{if(!(a instanceof RegExp?a.test(html):html.includes(a)))throw Error('Missing source marker: '+a.slice(0,120));html=html.replace(a,b)};
replace('<button id="reset">Reset test</button>','');
replace(/<div class="previewbar"><button id="verify-media"[^\n]+<\/div>/,'<div class="previewbar" id="syncStatus" role="status">Connecting to your Level Up account…</div>');
replace(/const storageKey="level-up-discovery-classic-media-test-v1:[^\n]+\n/,'');
replace(/let state=fresh\(\),localOK=true;\ntry\{[^\n]+\n/,'let state=fresh(),localOK=true,syncLabel="Connecting…",initialized=false,seq=0;\nconst channel="levelup-dc-classic-v1",nonce=location.hash.slice(1);\nfunction send(type,extra={}){if(initialized||type==="ready")parent.postMessage({channel,nonce,type,...extra},location.origin)}\n');
// Mirror facilitator presentation interactions without exposing private participant responses.
replace("const a=el.dataset.action;handle(a);","const a=el.dataset.action;if(state.classroomMode&&!state.classroomDisplay&&/^(lens:|valueLens:|whyLens:|matchGo:|conflictGo:|life:)/.test(a))send('mirror_action',{action:a});handle(a);if(state.classroomMode&&!state.classroomDisplay&&/^(lens:|valueLens:|whyLens:)/.test(a))reportClassroomFocus();");
replace('window.addEventListener("pagehide",()=>{saveDraftInput();save()});',
`let mirrorScrollPending=false,lastMirrorScrollAt=0;
function reportClassroomFocus(){
 if(!initialized||!state.classroomMode||state.classroomDisplay)return;
 let pollId;
 if(state.page===3)pollId=$('dialog').open&&activeLens?'strength:'+activeLens:null;
 else if(state.page===8)pollId='match:'+state.practice.matchIndex;
 else if(state.page===9)pollId=$('dialog').open&&activeValue?'value:'+activeValue:'values-themes';
 else if(state.page===10)pollId='balance:'+state.practice.conflictIndex;
 else if(state.page===15)pollId=$('dialog').open&&activeWhy?'why:'+activeWhy:'purpose-themes';
 else return;
 send('classroom_focus',{page:state.page,pollId});
}
function mirrorAnchor(){
 const root=$('content');
 if(!root)return null;
 const x=Math.max(8,Math.min(innerWidth-8,innerWidth*.67));
 const y=Math.max(8,Math.min(innerHeight-8,innerHeight*.48));
 let el=document.elementFromPoint(x,y);
 if(!el||!root.contains(el))return null;
 const target=el,indices=[];
 while(el&&el!==root){
  const parent=el.parentElement;
  if(!parent)return null;
  indices.unshift(Array.prototype.indexOf.call(parent.children,el));
  el=parent;
  if(indices.length>18)return null;
 }
 if(el!==root)return null;
 const rect=target.getBoundingClientRect();
 return {path:indices,within:Math.max(0,Math.min(1,(y-rect.top)/Math.max(1,rect.height))),at:.48};
}
function reportMirrorScroll(force=false){
 if(!initialized||!state.classroomMode||state.classroomDisplay||mirrorScrollPending||(!force&&Date.now()-lastMirrorScrollAt<90))return;
 lastMirrorScrollAt=Date.now();mirrorScrollPending=true;
 requestAnimationFrame(()=>{
  mirrorScrollPending=false;
  const max=Math.max(1,document.documentElement.scrollHeight-innerHeight);
  const dialog=$('dialog'),inside=$('dialogBody');
  send('mirror_scroll',{page:state.page,scrollRatio:Math.max(0,Math.min(1,scrollY/max)),anchor:mirrorAnchor(),dialogOpen:dialog.open,dialogRatio:inside?.scrollHeight>inside?.clientHeight?inside.scrollTop/(inside.scrollHeight-inside.clientHeight):0});
 });
}
window.addEventListener('scroll',()=>reportMirrorScroll(),{passive:true});
$('dialog').addEventListener('scroll',()=>reportMirrorScroll(),{passive:true});
$('dialogBody').addEventListener('scroll',()=>reportMirrorScroll(),{passive:true});
$('dialog').addEventListener('close',()=>{if(state.classroomMode&&!state.classroomDisplay)send('mirror_action',{action:'close'})});

window.addEventListener("pagehide",()=>{saveDraftInput();save()});`);
// In classroom mode the facilitator may lead lessons in order without awarding
// unearned participant reflections or altering individual completion gates.
replace('function accessiblePage(i){if(i===INTRO_PAGE)return true;', 'function accessiblePage(i){if(state.classroomMode && Number.isInteger(i) && i>=INTRO_PAGE && i<lessons.length)return true;if(i===INTRO_PAGE)return true;');
// Classroom-only bridge: obtain signed lesson media through the authorized
// facilitated session parent. Never expose the participant's token inside iframe.
replace('async function mediaRequest(code,force=false){',`async function mediaRequest(code,force=false){
  if(state.classroomMode){
    const id='DC_'+code,catalog=MEDIA_CATALOG[id];
    if(!catalog)throw mediaError('invalid_media');
    const cached=MEDIA_CACHE.get(id);
    if(!force&&cached?.expiresAt>Date.now()+60000)return cached;
    const requestId=crypto.randomUUID();
    return await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{cleanup();reject(mediaError('media_unavailable'))},20000);
      function cleanup(){clearTimeout(timer);window.removeEventListener('message',onMedia)}
      function onMedia(event){
        if(event.origin!==location.origin||event.source!==parent||event.data?.channel!==channel||event.data?.nonce!==nonce||event.data?.type!=='media_result'||event.data?.requestId!==requestId)return;
        cleanup();
        const data=event.data.result;
        if(!data||data.lessonId!==id){reject(mediaError('media_unavailable'));return}
        try{
          const expiresAt=Date.parse(data.expiresAt);
          if(data.expiresIn!==900||!Number.isFinite(expiresAt)||expiresAt<=Date.now())throw mediaError('invalid_media');
          const context=Object.fromEntries(Object.entries(catalog.contextImages).map(([key,path])=>[key,safeMediaURL(data.contextImages?.[key],path)]));
          const item={code,expiresAt,videoUrl:safeMediaURL(data.videoUrl,catalog.video),captionsUrl:safeMediaURL(data.captionsUrl,catalog.captions),context};
          MEDIA_CACHE.set(id,item);resolve(item);
        }catch(error){reject(error)}
      }
      window.addEventListener('message',onMedia);
      send('media_request',{requestId,lessonId:id});
    });
  }`);
// Classroom teaching never requires the facilitator to submit personal responses or solve the example before advancing.
replace("ans?.correct?'':'disabled'","(state.classroomMode||ans?.correct)?'':'disabled'");
replace("Number.isInteger(a)?'':'disabled'","(state.classroomMode||Number.isInteger(a))?'':'disabled'");
replace("let disabled=reflectionPages.includes(i)&&!done(ch)||id==='I02'&&!done(4);","let disabled=!state.classroomMode&&(reflectionPages.includes(i)&&!done(ch)||id==='I02'&&!done(4));");
replace("if(reflectionHere){$('ans')?.addEventListener", "if(state.classroomMode&&!state.classroomDisplay)reportClassroomFocus();if(reflectionHere){$('ans')?.addEventListener");
replace("function reflection(ch){const act=activityFor(ch),id=act.id;", "function reflection(ch){const act=activityFor(ch),id=act.id;if(state.classroomMode)return call('Complete this reflection on your device','Your facilitator can see how many participants finish, not your personal responses.')+'<div class=\"section summary\">'+act.questions.map(q=>'<div><strong>'+E(q.prompt)+'</strong></div>').join('')+'</div>';");
replace("function interestBody(){", "function interestBody(){if(state.classroomMode)return call('Complete the interest profiler on your device','Rate all 30 activities according to how much you would enjoy doing them. Your answers and personal interest profile stay on your device. You may defer and return later.');");
replace("function pageBody(i){const id=lessons[i][0],ch=chapterOf(i);switch(id){", `function pageBody(i){const id=lessons[i][0],ch=chapterOf(i);
 if(state.classroomMode){
  const recaps={S06:['Your strengths snapshot','Review the strength patterns you selected on your device. Consider one skill to develop.'],V07:['Your values snapshot','Review your five values and highest priority on your device. Use them to compare opportunities.'],P05:['Your purpose snapshot','Review the possible motivation you selected. Your purpose can evolve.'],U02:['What you already bring','Think about your strengths, values and purpose, and the people or resources that could help you move forward.'],U05:['Your support snapshot','Review your private support reflection. Consider one conversation with a career coach.'],I03:['Your career interest snapshot','Review your own interest profile on your device. These areas describe activities you may enjoy, not ability or career destiny.'],N02:['What you have learned about yourself','Review your private Discovery reflections: strengths, values, purpose, support and interests.'],N05:['Discovery wrap-up','Review your reflections and next step on your device. Optional feedback is available on your phone. Classroom activity progress does not change your individual account completion.']};
  if(recaps[id])return call(recaps[id][0],recaps[id][1])+(id==='I03'?'<div class="section grid three">'+Object.values(interestAreas).map(x=>call(x[0],x[1])).join('')+'</div>':'');
 }
 switch(id){`);
// Keep facilitator-led page selection in sync with the shared room when the facilitator
// clicks an in-course lesson button rather than the external classroom remote.
replace("state.page=i;state.visited=uniq([...state.visited,i]);save();render();",
"state.page=i;state.visited=uniq([...state.visited,i]);save();if(state.classroomMode)send('page_changed',{page:i});render();");
replace('const xp=()=>100*(validCompleted().length+validLenses().length);','const xp=()=>Math.max(Number(state.pointsFloor)||0,100*(validCompleted().length+validLenses().length));');
replace('function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));localOK=true}catch{localOK=false}updateHUD()}','function save(){if(!initialized)return;send("save",{seq:++seq,snapshot:state});updateHUD()}');
replace("(localOK?'Device saved':'Device save unavailable')","syncLabel");
replace("html+'<button data-action=\"reset\" class=\"small\" style=\"width:100%;margin-top:16px\">Reset test progress</button>'","html");
replace("if(q.id==='purpose_statement'&&legacy&&!opts.includes(legacy)&&legacy!=='Other')opts=[...opts,legacy];","if(q.id!=='brightest_star')opts=uniq([...opts,...(Array.isArray(legacy)?legacy:legacy?[legacy]:[]).filter(x=>x!=='Other')]);");
replace("E(DATA.careerPrompts[DATA.values.indexOf(v)])","E(DATA.careerPrompts[DATA.values.indexOf(v)]||'How does this value show up in the work and life you want?')");
replace('Feedback saved in this test','Feedback saved');
replace('Your answers are saved on this device.','Your answers are saved with your Discovery progress.');
replace('In live Level Up, your personal reflections are intended to support conversations with authorized coaches. You can keep descriptions brief and avoid sharing unnecessary sensitive details. This test stays on your device.','Your personal reflections are intended to support conversations with authorized coaches. Keep descriptions brief and avoid sharing unnecessary sensitive details.');
replace('This standalone preview uses the existing Career Tree O*NET assessment locally. No live participant record is accessed.','This is the O*NET interest assessment. Your results are saved with your Discovery reflections and can help you discuss career possibilities with your coach.');
replace('Resume District would unlock in live Level Up.','Your Discovery completion is shared with Level Up.');
replace('<p class="section small muted">This standalone preview does not issue a live Level Up certificate or unlock a live module.</p>',`<div class="section">'+B('Return to Opportunity City','city','primary')+'</div>`);
replace('Protected media test</p>','Classic learning environment</p>');
replace('This replaces only the local assessment responses.','Your previous interest profile remains saved until you finish the new assessment.');
replace("case 'reset':reset();break;","case 'city':saveDraftInput();save();send('city');break;");
replace(/function reset\(\)\{[^\n]+\n/,'');
replace("$('reset').onclick=reset;","");
replace('render();setupQA();',`if(window.parent!==window && /^[a-zA-Z0-9-]{16,80}$/.test(nonce)){
 window.addEventListener("message",event=>{
   if(event.origin!==location.origin||event.source!==parent||event.data?.channel!==channel||event.data?.nonce!==nonce)return;
   const m=event.data;
   if(m.type==="init"&&!initialized){
     if(m.snapshot?.classroomDisplay)document.body.classList.add("classroomDisplay");
     state={...fresh(),...m.snapshot,interest:{...freshInterest(),...m.snapshot.interest},practice:{...fresh().practice,...m.snapshot.practice}};
     initialized=true;render();
     if(state.legacyComplete&&!allComplete())$('syncStatus').textContent="Discovery was previously completed. You can review this course without losing that completion.";
   }else if(m.type==="status"){
     syncLabel=m.sync==="saved"?"Account saved":m.sync==="saving"?"Saving…":m.sync==="error"?"Device saved · cloud sync needs attention":"Device saved";
     $('syncStatus').textContent=syncLabel+(state.legacyComplete&&!allComplete()?" · Prior Discovery completion preserved":"");renderNav();
   }else if(m.type==="navigate"&&initialized&&state.classroomMode&&Number.isInteger(m.page)&&m.page>=INTRO_PAGE&&m.page<lessons.length){saveDraftInput();go(m.page);}else if(m.type==="mirror_action"&&initialized&&state.classroomDisplay&&typeof m.action==="string"&&/^(lens:|valueLens:|whyLens:|matchGo:|conflictGo:|life:|close$)/.test(m.action)){if(m.action==='close'){if($('dialog').open)$('dialog').close()}else handle(m.action);}else if(m.type==="mirror_scroll"&&initialized&&state.classroomDisplay&&m.page===state.page){const ratio=Math.max(0,Math.min(1,Number(m.scrollRatio)||0));let aligned=false;const anchor=m.anchor;if(anchor&&Array.isArray(anchor.path)&&anchor.path.length<=18){let target=$('content');for(const index of anchor.path){if(!Number.isInteger(index)||index<0||index>=target.children.length){target=null;break}target=target.children[index]}if(target){const rect=target.getBoundingClientRect();const within=Math.max(0,Math.min(1,Number(anchor.within)||0));const y=Math.max(0,Math.min(1,Number(anchor.at)||.48));window.scrollTo({top:scrollY+rect.top+rect.height*within-innerHeight*y,behavior:'instant'});aligned=true}}if(!aligned)window.scrollTo({top:ratio*Math.max(0,document.documentElement.scrollHeight-innerHeight),behavior:'instant'});const body=$('dialogBody');if($('dialog').open&&body)body.scrollTop=Math.max(0,Math.min(1,Number(m.dialogRatio)||0))*Math.max(0,body.scrollHeight-body.clientHeight);}else if(m.type==="request_mirror_scroll"&&initialized&&state.classroomMode&&!state.classroomDisplay){reportMirrorScroll(true);}else if(m.type==="request_classroom_focus"&&initialized&&state.classroomMode&&!state.classroomDisplay){reportClassroomFocus();}else if(m.type==="flush"){saveDraftInput();save();send("flushed",{requestId:m.requestId});}
 });
 send("ready");const readyRetry=setInterval(()=>{if(initialized)clearInterval(readyRetry);else send("ready")},500);
}else{$('syncStatus').textContent="Open Discovery from Opportunity City to access your account.";$('content').innerHTML='<article class="panel"><h1>Discovery Classic</h1><p>Open Discovery from Opportunity City to continue your saved learning journey.</p><a href="'+MEDIA_LOGIN+'">Go to Opportunity City</a></article>';}
`);
replace(/<title>[^<]+<\/title>/,'<title>Discovery Classic · Level Up</title>');
replace('</style></head>\n<body>',`</style>${"<style id=\"classicClassroomDisplayStyles\">\nbody.classroomDisplay .header,body.classroomDisplay .previewbar,body.classroomDisplay .sidebar,body.classroomDisplay .mobileNav,body.classroomDisplay .footerNav,body.classroomDisplay .printOnly{display:none!important}\nbody.classroomDisplay{background:#070c20}\nbody.classroomDisplay main.layout{display:block!important;max-width:none!important;width:100%!important;padding:0!important;margin:0!important}\nbody.classroomDisplay .main{width:100%!important;max-width:none!important;margin:0!important;padding:clamp(16px,3vw,46px)!important}\nbody.classroomDisplay .lessonBanner{max-width:none!important}\n</style>"}</head>\n<body>`);
replace(/function setupQA\(\)\{[\s\S]*?\n\}\n\n/,'');
replace('if(oldUser!==newUser){location.reload();return}','if(oldUser!==newUser){MEDIA_CACHE.clear();MEDIA_PENDING.clear();mediaIdentity=null;document.body.textContent="Account changed. Return to Discovery to continue.";return}');
// Keep the displayed counters in sync with shared historical records. Filter out obsolete visual example ids.
replace("(state.exploredVisuals[13]||[]).length","DATA.explorers[13].visualItems.filter(x=>(state.exploredVisuals[13]||[]).includes(x.id)).length");
// Classroom video is controlled by the facilitator; independent learners keep autoplay.
replace("function mountNova(item,shouldPlay=true,position=0)", `const classroomVideoTelemetry=(${installClassroomVideoTelemetry.toString()})({active:()=>!!state.classroomMode,page:()=>state.page,video:()=>$('novaPlayer'),report:meta=>send('classroom_media_status',meta)});
function mountNova(item,shouldPlay=!state.classroomMode,position=0)`);
replace("Autoplays when permitted · captions included", "Captions included · playback is facilitator-controlled in classrooms");
replace('}else if(m.type==="status"){', `}else if(m.type==="classroom_media"&&initialized&&state.classroomMode&&m.page===state.page){
     const video=$('novaPlayer');
     if(m.command==='mute'||m.command==='unmute'){classroomVideoTelemetry.setMuted(m.command==='mute');return}
     if(m.command==='pause'){video?.pause();classroomVideoTelemetry.emit();return}
     if(!video){classroomVideoTelemetry.emit('Video not ready. Wait for media to load and press Play again.');return}
     if(m.command==='restart')video.currentTime=0;
     if(m.command==='play'||m.command==='restart'){
       video.scrollIntoView({block:'center',behavior:'instant'});
       video.play().then(()=>classroomVideoTelemetry.emit()).catch(()=>classroomVideoTelemetry.emit('Tap Play on the shared display to enable audio.',true));
     }
   }else if(m.type==="status"){`);
fs.writeFileSync(new URL('public/classic-course.html',root),html);
buildClassroomCatalog(data,root);
const compact=data.activities.map(a=>({id:a.id,questions:a.questions.map(({id,prompt,type,options,required,min,max,allowOther,exclusive})=>({id,prompt,type,options,required,min,max,allowOther,exclusive}))}));
fs.writeFileSync(new URL('src/discovery-classic-questions.ts',root),'// Generated from the approved Discovery Classic course. Keep question IDs stable.\nexport type ClassicQuestion = { id:string; prompt:string; type:"single"|"multi"|"text"; options?:string[]; required?:boolean; min?:number; max?:number; allowOther?:boolean; exclusive?:string[] };\nexport const CLASSIC_QUESTIONS: {id:string; questions:ClassicQuestion[]}[] = '+JSON.stringify(compact,null,2)+';\n');
