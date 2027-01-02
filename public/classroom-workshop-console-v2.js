const clock=n=>Number.isFinite(n)&&n>=0?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'—';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createWorkshopConsole({module,titles,offset=0,nav,element,onPage,sendCommand,guidesOverride=null,playControls=['play','pause','restart']}){
 const guides=guidesOverride,durations=new Map(),visited=new Set();let current=offset,remote=null,linked=false,expectedMuted=false,requested='',cachedNav='';
 if(!Array.isArray(guides)||guides.length!==titles.length)throw Error("Workshop cue configuration is incomplete.");
 const get=element,at=(i)=>guides[i-offset];
 function navRender(){
  let previous='',markup='';
  for(const [index,title] of titles.entries()){
   const page=index+offset,g=guides[index];if(g.group!==previous){if(previous)markup+='</div>';markup+='<h4 class="guideGroup">'+escape(g.group)+'</h4><div class="guideLessons">';previous=g.group}
   const checked=visited.has(page)&&page!==current;
   markup+='<button type="button" data-page="'+page+'" aria-current="'+(page===current?'step':'false')+'" class="'+(checked?'guideVisited':'')+'"><span>'+(checked?'✓ ':'')+(index+1)+'. '+escape(title)+'</span><small title="Nova video duration">'+clock(durations.get(page))+'</small></button>';
  }
  markup+='</div>';
  if(markup!==cachedNav){const top=nav.scrollTop;nav.innerHTML=markup;nav.scrollTop=top||0;cachedNav=markup}
 }
 nav.onclick=e=>{const b=e.target.closest?.('button[data-page]');if(b)onPage(Number(b.dataset.page))};
 function draw(){
  const duration=remote?.duration??durations.get(current),elapsed=remote?.elapsed??(duration?0:null);
  get('videoClock').textContent=clock(elapsed)+' / '+clock(duration);
  const bar=get('videoProgress');bar.max=duration||1;bar.value=Math.min(duration||1,elapsed||0);
  get('displayStatus').textContent=linked?'Display connected':'Display not connected';
  get('displayStatus').classList.toggle('connected',linked);
  get('audioToggle').textContent='Display audio '+(expectedMuted?'off':'on');
  get('audioToggle').setAttribute('aria-pressed',String(!expectedMuted));
  get('audioToggle').disabled=!linked;for(const id of playControls)get(id).disabled=!linked;
  get('videoStatus').textContent=!linked?'Open the shared display to control playback.':requested||remote?.status||(duration?'Video ready; waiting for facilitator.':'Waiting for shared-screen video metadata…');
 }
 function remember(page,meta){if(Number.isFinite(meta?.duration)&&meta.duration>0&&meta.duration<86400&&durations.get(page)!==meta.duration){durations.set(page,meta.duration);navRender()}}
 function setPage(page){const g=at(page);if(!g)return;if(page!==current){remote=null;requested='';current=page;}visited.add(page);get('guideGroup').textContent=g.group;get('guideWhy').textContent=g.why;get('guideAsk').textContent=g.ask;get('guideDebrief').textContent=g.debrief;get('guidePace').textContent='Suggested discussion + activity: ~'+g.minutes+' min · plus media';navRender();draw()}
 function takePreview(page,m){if(!at(page))return;remember(page,m);if(page===current)draw()}
 function takeRemote(page,m){if(page!==current||!m)return;remember(page,m);linked=true;remote={status:String(m.status||'').slice(0,160),duration:Number.isFinite(m.duration)&&m.duration>0?m.duration:null,elapsed:Number.isFinite(m.elapsed)&&m.elapsed>=0?m.elapsed:0};if(typeof m.muted==='boolean')expectedMuted=m.muted;requested='';draw()}
 function setLinked(value){if(linked!==!!value){linked=!!value;if(!linked){remote=null;requested=''}draw()}}
 function request(command){if(command==='mute'||command==='unmute')expectedMuted=command==='mute';requested=command==='pause'?'Pause requested':command==='mute'||command==='unmute'?'Updating display audio…':'Play requested on shared display';draw()}
 get('audioToggle').onclick=()=>sendCommand(expectedMuted?'unmute':'mute');
 get('cueToggle').onclick=()=>{const body=get('guideDetail');body.hidden=!body.hidden;get('cueToggle').textContent=body.hidden?'Show cues':'Hide cues';get('cueToggle').setAttribute('aria-expanded',String(!body.hidden))};
 return {setPage,takePreview,takeRemote,setLinked,request};
}
