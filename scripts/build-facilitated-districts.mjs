/* Build the classroom-only copies from the approved Classic source. No changes to the self-paced applications. */
import fs from 'node:fs';
import {installClassroomVideoTelemetry} from './classroom-video-telemetry.mjs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8'),write=(p,s)=>fs.writeFileSync(p,s);
const extract=(s,name,terminator=';')=>{
 const start=s.indexOf('const '+name+'=')+('const '+name+'=').length;
 if(start<name.length+7)throw Error('Missing '+name);
 let i=start,stack=[],quote='',esc=false;
 for(;i<s.length;i++){const c=s[i];if(quote){if(esc)esc=false;else if(c==='\\')esc=true;else if(c===quote)quote='';continue}
 if(c==='"'||c==="'"||c==='\x60'){quote=c;continue}
 if('[{('.includes(c))stack.push(c);else if(']})'.includes(c))stack.pop();else if(c===terminator&&!stack.length)break}
 return vm.runInNewContext('('+s.slice(start,i)+')');
};
const configs=[
 {id:'resume-district',key:'resume',title:'Resume District',repo:'Resume_District',channel:'levelup-rd-classic-v1',cursor:'st.page',state:'st',render:'render()',go:'go(i)',gate:'canNavigate(i)',complete:'lessonGate().complete',data:'lessons',getPages:(s)=>{let a=extract(s,'lessons'),slides=extract(s,'slides');return a.map((l,i)=>({title:l.n,media:'RD_'+String(i+1).padStart(2,'0'),cue:slides[l.s-1].sub,activity:!!l.a,optional:!!l.bonus}))}},
 {id:'confidence-checkpoint',key:'confidence',title:'Confidence Checkpoint',repo:'Confidence_Checkpoint',channel:'levelup-confidence-classic-v1',cursor:'S.section',state:'S',render:'render(true)',go:'go(i)',gate:'canVisit(i)',complete:'done(COURSE.sections[S.section].id)',data:'COURSE',getPages:s=>extract(s,'COURSE').sections.map((l,i)=>({title:l.title,media:'CC_'+String(i+1).padStart(2,'0'),cue:l.lead,activity:i>0}))},
 {id:'interview-arena',key:'interview',title:'Interview Arena',repo:'Interview_Arena',channel:'levelup-ia-classic-v1',cursor:'state.scene',state:'state',render:'render(true)',go:'step(i)',gate:'i<=state.furthest',complete:'ready()',data:'scenes',getPages:s=>extract(s,'scenes').map((l,i)=>({title:l.title,media:'IA_'+String(i+1).padStart(2,'0'),cue:l.intro,activity:true}))},
 {id:'first-day-challenge',key:'first-day',title:'First Day Challenge',repo:'Level_Up_Portal/first-day-challenge',channel:'levelup-fdc-classic-v1',cursor:'state.index',state:'state',render:'render(true)',go:'go(i)',gate:'i<=unlocked()',complete:'ready()',data:'sections',getPages:s=>extract(s,'sections').map((l,i)=>({title:l.title,media:'FDC_'+String(i+1).padStart(2,'0'),cue:l.summary,activity:true}))},
 {id:'money-moves',key:'money-moves',title:'Money Moves',repo:'Level_Up_Portal/money-moves',channel:'levelup-money-moves-classic-v1',cursor:'st.scene',state:'st',render:'initDraft();render(true)',go:'go(i)',gate:'i<=st.furthest',complete:'ready()',data:'LESSONS',getPages:s=>extract(s,'LESSONS').map((l,i)=>({title:l.title,media:'MM_'+String(i+1).padStart(2,'0'),cue:l.intro,activity:true}))}
];
const catalog={};
function exact(s,a,b){if(!s.includes(a))throw Error('Missing source signature '+a.slice(0,90));return s.replace(a,b)}
for(const c of configs){
 let s=read('inventory/'+c.key+'/course.html'),pages=c.getPages(s);
 const media=extract(s,'MEDIA_CATALOG');
 // Some resume lessons are composites; their real initial Nova item follows the native first slide.
 for(const p of pages)if(!media[p.media])throw Error(c.key+' missing '+p.media);
 // Preserve the existing curriculum and native rendering; only adapt the wrapper behavior.
 const bonus=[];
 const youtube=/https?:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/(?:shorts\/|watch\?v=|embed\/))([\w-]{11})(?:\?[^'"\s<]*)?/g;
 if(c.key==='interview'){
  const videos=extract(s,'bonusVideos'); // actual source identifier verified below
  for(const [id,v] of Object.entries(videos)){const m=[...v.url.matchAll(youtube)][0];if(m)bonus.push({id,title:v.title,videoId:m[1],page:{monster:1,lobbyBody:5,lobbyPrep:5,virtualEmployer:8}[id]})}
 }else for(const m of s.matchAll(youtube))if(!bonus.some(b=>b.videoId===m[1]))bonus.push({id:m[1],title:'Supplemental video',videoId:m[1],page:null});
 const polls=[];
 function add(page,id,title,prompt,options,correct,why){if(!Array.isArray(options)||options.length<2||!Number.isInteger(page)||page<0||page>=pages.length)return;polls.push({page,id,title,prompt,options,correct:Array.isArray(correct)?correct:[correct],why});}
 if(c.key==='resume'){
  for(const [id,title,prompt,options,correct,why] of extract(s,'skillScenarios'))add(4,id,title,prompt,options,correct,why);
  for(const [id,title,prompt,options,correct,why] of extract(s,'qs'))add(9,id,title,prompt,options,correct,why);
  for(const [id,v] of Object.entries(extract(s,'challenges'))){const i={keywords:11,brand:12,integrity:13}[id];if(i!==undefined)add(i,id,pages[i].title,v[0],v[1],v[2],v[3])}
 }else if(c.key==='confidence'){
  for(const v of extract(s,'COURSE').scenarios)add(5,v.key,'Everyday situations',v.prompt,v.options,v.correct,v.why)
 }else if(c.key==='interview'){
  const mapping={awareness:1,phone:2,email:2,energy:4,lobby:5,one:6,panel:7,virtual:8};
  for(const [id,v] of Object.entries(extract(s,'lessons')))if(Object.hasOwn(mapping,id))add(mapping[id],id,v.title,v.prompt,v.choices,v.correct,v.why)
 }else if(c.key==='first-day'){
  const source=extract(s,'SOURCE'),mapping={missedShiftRecovery:1,loadoutPlan:2,route:3,lateRecovery:4,punctuality:4,orientation:5,team:5,connections:6,rush:7,help:8,teamwork:9,customer:10,initiative:11,gossip:12,feedback:13,growth:14};
  for(const [id,v] of Object.entries(source.lessons))if(Object.hasOwn(mapping,id))add(mapping[id],id,v[0],v[1],v[2],v[3],v[4])
 }else if(c.key==='money-moves'){
  extract(s,'CREDITS').forEach(([prompt,correct,why],i)=>add(6,'credit-'+i,'Credit: tool or trap?',prompt,['Tool','Trap'],correct==='Tool'?0:1,why))
 }
 catalog[c.id]={id:c.id,title:c.title,channel:c.channel,file:c.key+'.html',pages,mediaIds:Object.keys(media),bonus,polls};
 // Inject a private parent transport for approved signed media; no staff credentials enter the course.
 const init=`<base href="https://pinalworkforce1-del.github.io/${c.repo}/"><script>
 const classroomOrigin=location.origin, classroomNonce=location.hash.slice(1), classroomRole=new URLSearchParams(location.search).get('role')||'participant';
 const classroomStaff=classroomRole!=='participant';
 function classroomSend(type,data={}){if(parent!==window)parent.postMessage({channel:${JSON.stringify(c.channel)},nonce:classroomNonce,type,...data},classroomOrigin)}
 const originalFetch=window.fetch.bind(window),nativePlay=HTMLMediaElement.prototype.play;
 // These copies intentionally never autoplay. The explicit video command uses native play.
 HTMLMediaElement.prototype.play=function(){return Promise.resolve()};
 const observer=new MutationObserver(()=>{document.querySelectorAll('video[autoplay],audio[autoplay]').forEach(v=>{v.autoplay=false;v.removeAttribute('autoplay');v.pause()})});
 observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['autoplay']});
 window.fetch=async function(input,options){
 const url=typeof input==='string'?input:input?.url||String(input);
 if(/^https:\\/\\/dnijrzotfyvmmnmueknk\\.supabase\\.co\\/functions\\/v1\\/levelup-(?:media-links|confidence-checkpoint-media-preview|fdc-media-preview|money-moves-media-preview)$/.test(url)){
   let data;try{data=JSON.parse(options.body)}catch{return new Response('{}',{status:400})}
   const requestId=crypto.randomUUID();
   return new Promise(resolve=>{const timeout=setTimeout(()=>{window.removeEventListener('message',listen);resolve(new Response('{}',{status:503}))},20000);
    function listen(e){const m=e.data;if(e.origin!==classroomOrigin||e.source!==parent||m?.channel!==${JSON.stringify(c.channel)}||m.nonce!==classroomNonce||m.type!=='district_media_result'||m.requestId!==requestId)return;clearTimeout(timeout);window.removeEventListener('message',listen);resolve(new Response(JSON.stringify(m.result||{}),{status:m.result?200:403,headers:{'Content-Type':'application/json'}}))}
    window.addEventListener('message',listen);classroomSend('district_media_request',{requestId,lessonId:data.lessonId});
   });
 }
 return originalFetch(input,options);
 };
 </script><style>
 body.classroomStaff .sidebar,body.classroomStaff #side,body.classroomStaff .side,body.classroomStaff .lesson-nav,body.classroomStaff .nav-panel,body.classroomStaff .footerNav{display:none!important}
 body.classroomStaff .layout{display:block!important;max-width:none!important;padding:16px!important}
 body.classroomStaff #main,body.classroomStaff #content{width:100%;min-width:0}
 body.classroomStaff input,body.classroomStaff textarea,body.classroomStaff select{pointer-events:none}
 body.classroomStaff .private-classroom-note{display:block}
 body.classroomParticipant video{max-height:240px}
 </style>`;
 s=exact(s,'</head>',init+'</head>');
 // Provide a synthetic media-session marker only inside these classroom copies. Authorization is performed in the parent.
 const fn=c.key==='resume'?'cachedMediaSession':'readMediaSession';
 s=exact(s,'function '+fn+'(){','function '+fn+"(){if(classroomNonce)return {access_token:'classroom-media-broker',user:{id:'classroom'}};");
 // Interview's approved source is produced by the repository's production patch. Remove preview storage and use its existing bridge shape.
 if(c.key==='resume'){
  s=exact(s,"if(!st.legacy.includes('reflection')&&gate>=0&&st.page>gate)st.page=gate;if(st.page===10&&!bonus())st.page=11;","if(!classroomStaff&&!st.legacy.includes('reflection')&&gate>=0&&st.page>gate)st.page=gate;if(!classroomStaff&&st.page===10&&!bonus())st.page=11;");
  s=exact(s,'function canNavigate(i){','function canNavigate(i){if(classroomStaff)return Number.isInteger(i)&&i>=0&&i<lessons.length;');
 }
 if(c.key==='confidence')s=exact(s,'const canVisit=i=>Number.isInteger(i)', 'const canVisit=i=>classroomStaff&&Number.isInteger(i)&&i>=0&&i<COURSE.sections.length||Number.isInteger(i)');
 if(c.key==='interview'){
  s=s.replace(/<section class="media-qa no-print"[\s\S]*?<\/section>/,'').replace(/<dialog id="confirmReset">[\s\S]*?<\/dialog>/,'');
  s=s.replace(/try\{let saved=JSON\.parse\(localStorage\.getItem\(STORAGE_KEY\)[\s\S]*?catch\(e\)\{storageWarning=true\}/,'');
    s=s.replace(/(<video[^>]*?)\sautoplay(?=[\s>])/g,'$1');
  s=s.replace('Private media test · progress saved only in this preview on your device. Live Level Up progress is not affected.','Your progress is shared with Level Up.');
  s=s.replace('<p class="small">The live experience will be enabled during integration.</p>','<p class="small">A verified completed interview can earn the practice credit once.</p>');
  s=s.replace('<button class="secondary" onclick="showCapstoneDetails()">See how the mock interview works</button>','<button class="primary" onclick="launchMock()">Start mock interview</button> <button class="secondary" onclick="showCapstoneDetails()">See how the mock interview works</button>');
  s=exact(s,"function openBonus(id){const v=bonusVideos[id];if(!v)return;","function openBonus(id){const v=bonusVideos[id];if(!v)return;if(classroomStaff){classroomSend('district_bonus',{id});return}");
  s=exact(s,"function showCapstoneDetails(){","function launchMock(){if(!state.complete||classroomStaff)return;save();classroomSend('mock')}\nfunction showCapstoneDetails(){");
s=exact(s,"const save=()=>{state.savedAt=new Date().toISOString();try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state))}catch(e){storageWarning=true}};","let classroomSeq=0;const save=()=>{state.savedAt=new Date().toISOString();classroomSend('save',{seq:++classroomSeq,snapshot:state})};");
  s=s.replace(/<div class="sidefooter"><button onclick="document\.getElementById\([\s\S]*?<\/button><p class="small" style="margin:8px 0 0">Standalone playtest · no live account data<\/p><\/div>/,'');
  s=exact(s,"render();\n</script>",`window.addEventListener('message',e=>{const m=e.data;if(e.origin!==classroomOrigin||e.source!==parent||m?.channel!==${JSON.stringify(c.channel)}||m.nonce!==classroomNonce)return;if(m.type==='init'){state={...blank(),...m.snapshot,settings:{...blank().settings,...m.snapshot.settings}};render(true)}});classroomSend('ready');\n</script>`);
 }
 // In teacher/display copies no participant snapshot is ever loaded. Force only the presentation cursor (not completion).
 const append=`<script>
 document.body.classList.add(classroomStaff?'classroomStaff':'classroomParticipant');
 let classroomCurrentRevision=0;
 const classroomVideoTelemetry=(${installClassroomVideoTelemetry.toString()})({active:()=>classroomStaff,page:()=>${c.cursor},video:()=>document.querySelector('video'),report:meta=>classroomSend('district_video_status',meta)});
 window.addEventListener('message',e=>{
  const m=e.data;if(e.origin!==classroomOrigin||e.source!==parent||m?.channel!==${JSON.stringify(c.channel)}||m.nonce!==classroomNonce)return;
  if(m.type==='district_navigate'){
   const i=m.page;if(!Number.isInteger(i)||i<0||i>=${pages.length})return;
   if(classroomStaff){document.querySelectorAll('dialog[open]').forEach(d=>d.close());${c.cursor}=i;${c.render};window.scrollTo(0,0)}
   else if(i!==${c.cursor}){if(${c.gate}){${c.go}}else classroomSend('district_gate',{page:i,current:${c.cursor}})}
   classroomSend('district_position',{page:${c.cursor},complete:Boolean(${c.complete})});
  }else if(m.type==='district_video'&&classroomStaff&&m.page===${c.cursor}){
   const v=document.querySelector('video');if(m.command==='mute'||m.command==='unmute'){classroomVideoTelemetry.setMuted(m.command==='mute');return}
   if(!v){classroomVideoTelemetry.emit('Video is still loading. Press Play again.');return}
   if(m.command==='pause'){v.pause();classroomVideoTelemetry.emit();return}
   if(m.command==='restart')v.currentTime=0;
   v.scrollIntoView({block:'center'});nativePlay.call(v).then(()=>classroomVideoTelemetry.emit()).catch(()=>classroomVideoTelemetry.emit('Tap Play on the shared display to enable audio.',true));
  }else if(m.type==='district_scroll'&&classroomRole==='display'&&m.page===${c.cursor}){
   const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);window.scrollTo(0,max*Math.min(1,Math.max(0,Number(m.ratio)||0)));
  }
 });
 let scrollPending=false;
 if(classroomRole==='facilitator')window.addEventListener('scroll',()=>{if(scrollPending)return;scrollPending=true;requestAnimationFrame(()=>{scrollPending=false;classroomSend('district_scroll',{page:${c.cursor},ratio:scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)})})},{passive:true});
 // The native frame saves through its existing bridge; this carries only current lesson status.
 document.addEventListener('click',()=>{setTimeout(()=>classroomSend('district_position',{page:${c.cursor},complete:Boolean(${c.complete})}),0)});
 </script>`;
 s=exact(s,'</body>',append+'</body>');
 s=s.replaceAll('Autoplays when permitted · captions included','Facilitator-controlled playback · captions included').replaceAll('Autoplay when permitted','Facilitator-controlled playback');
 write('public/classroom-courses/'+c.key+'.html',s);
}
write('public/classroom-district-catalog.js','export const DISTRICTS='+JSON.stringify(catalog,null,2)+';\n');
console.log(Object.values(catalog).map(x=>x.title+': '+x.pages.length+' lessons, '+x.bonus.length+' supplemental videos').join('\n'));
