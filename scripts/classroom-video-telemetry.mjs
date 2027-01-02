// Serialized into the classroom frame generators. No network, authentication or student progress access.
export function installClassroomVideoTelemetry({active,page,video,report}) {
 let muted=false,lastTick=0;
 function emit(status,blocked=false){
  if(!active())return;
  const v=video(),duration=v&&Number.isFinite(v.duration)&&v.duration>0?v.duration:null;
  const elapsed=v&&Number.isFinite(v.currentTime)?Math.max(0,v.currentTime):0;
  const playing=!!(v&&!v.paused&&!v.ended);
  report({page:page(),duration,elapsed,muted:v?!!(v.muted||v.volume===0):muted,playing,status:status||(v?(v.ended?'Video ended':playing?'Playing on shared screen':duration?(elapsed>0?'Paused':'Ready to play'):'Loading video metadata'):'Waiting for video'),blocked});
 }
 for(const event of ['loadedmetadata','durationchange','timeupdate','play','playing','pause','ended','volumechange','waiting','error']){
  document.addEventListener(event,e=>{
   if(!active()||e.target!==video())return;
   if(event==='loadedmetadata'&&e.target.muted!==muted)e.target.muted=muted;
   if(event==='volumechange')muted=!!(e.target.muted||e.target.volume===0);
   if(event==='timeupdate'&&Date.now()-lastTick<750)return;
   lastTick=Date.now();
   emit(event==='waiting'?'Buffering video…':event==='error'?'Video could not load. Try again or use the transcript.':undefined);
  },true);
 }
 return {emit,setMuted(value){muted=!!value;const v=video();if(v){v.muted=muted;if(!muted&&v.volume===0)v.volume=1}emit()}};
}
