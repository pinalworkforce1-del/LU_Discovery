/* One Interview Arena journey, two presentation modes. */
(function(root){
  'use strict';
  const order=['entry','awareness','invitation','prepare','energy','lobby','one','panel','virtual','follow','complete','reflection'];
  const nativeOrder=['entry','invitation','awareness',...order.slice(3)];
  const flips=['outfit','resume','notebook','questions','route','pma'];
  const videos=['monster','lobbyBody','lobbyPrep','virtualEmployer'];
  const requirements={entry:['entry'],awareness:['awareness'],invitation:['phone','email'],prepare:flips.map(x=>'flip:'+x),energy:['energy'],lobby:['lobby'],one:['one'],panel:['panel'],virtual:['virtual'],follow:['follow'],complete:['complete'],reflection:['reflection']};
  const correct={phone:[1],email:[2],awareness:[0,1],outfit:[0,1,2],questions:[0,2],route:[1],pma:[1],shrine:[1],energy:[1],lobby:[0,1,2],one:[1],story:[0,1,2],panel:[1],virtual:[0,1,2]};
  const activities={entry:0,phone:25,email:25,awareness:25,energy:25,lobby:25,one:25,panel:25,virtual:25,follow:25,complete:25,reflection:75,outfit:15,questions:15,route:15,pma:15,shrine:25,sar:0,story:0,...Object.fromEntries(flips.map(x=>['flip:'+x,10])),...Object.fromEntries(videos.map(x=>['video:'+x,15]))};
  const awards={...activities,'mock-interview':200};
  const text=x=>typeof x==='string'?x.slice(0,10000):'';
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
  const list=x=>Array.isArray(x)?x.filter(v=>typeof v==='string'):[];
  const union=(...a)=>[...new Set(a.flatMap(list))];
  const keys=['confidence','strength','next','coach'];
  const has=(j,id)=>list(j.done).includes(id);
  const ready=(j,id)=>requirements[id].every(k=>has(j,k))||(id==='reflection'&&j.complete===true);
  const unlocked=(j,seq=order)=>{const i=seq.findIndex(id=>!ready(j,id));return i<0?11:i};
  const clamp=(i,max)=>Number.isInteger(i)?Math.max(0,Math.min(i,max)):0;
  const validAnswer=(id,a)=>Array.isArray(a)&&a.length===correct[id]?.length&&correct[id].every(n=>a.includes(n));
  const validFields=a=>Array.isArray(a)&&a.length===3&&a.every(x=>text(x).trim());
  function snapshot(j){
    const max=unlocked(j), saved=obj(j.classicState);
    // The two early lessons deliberately use a different sequence. Never jump over an unmet requirement.
    const fromNative=order.indexOf(nativeOrder[clamp(j.scene,11)]);
    const scene=clamp(saved.scene??fromNative,max);
    const done=union(j.done,j.complete?['reflection']:[]);
    return {scene,furthest:max,xp:Number(j.xp)||0,earned:list(j.earned),done,answers:obj(j.answers),flips:union(j.flips,flips.filter(x=>has(j,'flip:'+x))),videos:union(j.videos,videos.filter(x=>list(j.earned).includes('video:'+x))),reflection:Object.fromEntries(keys.map(k=>[k,text(obj(j.reflection)[k])])),complete:j.complete===true,settings:{media:saved.media!==false},startedAt:j.startedAt,savedAt:j.savedAt};
  }
  function merge(j,raw){
    if(!raw||!Array.isArray(raw.done)||!raw.answers||!raw.reflection)return j;
    const out={...j,done:union(j.done),earned:union(j.earned),answers:{...obj(j.answers)},flips:union(j.flips),videos:union(j.videos),reflection:{...obj(j.reflection)},narrationDone:union(j.narrationDone),xp:Number(j.xp)||0};
    const req=new Set(list(raw.done));
    // Only activity evidence comes from the Classic frame; ignore its totals and completion flag.
    for(const [id,a] of Object.entries(obj(raw.answers))){
      if(Object.hasOwn(correct,id)&&Array.isArray(a)&&a.every(x=>Number.isInteger(x)&&x>=0&&x<5)&&a.length<=correct[id].length)out.answers[id]=[...new Set(a)];
      else if((id==='sar'||id==='follow')&&Array.isArray(a)&&a.length<=3&&a.every(x=>typeof x==='string'))out.answers[id]=a.map(text);
    }
    for(const k of keys)if(typeof raw.reflection[k]==='string')out.reflection[k]=text(raw.reflection[k]);
    const award=id=>{
      if(has(out,id))return;
      out.done.push(id);
      if(!out.earned.includes(id)){out.earned.push(id);out.xp+=activities[id];}
    };
    const eligible=id=>req.has(id)&&(Object.hasOwn(correct,id)?validAnswer(id,out.answers[id]):id==='follow'||id==='sar'?validFields(out.answers[id]):true);
    for(const scene of order){
      const max=unlocked(out);
      if(order.indexOf(scene)>max)break;
      if(scene==='reflection'){
        if(req.has('reflection')&&keys.every(k=>text(out.reflection[k]).trim())){award('reflection');out.complete=true;}
      }else for(const id of requirements[scene])if(eligible(id))award(id);
      if(scene==='prepare'){
        for(const id of ['outfit','questions','route','pma'])if(has(out,'flip:'+id)&&eligible(id))award(id);
        if(requirements.prepare.every(id=>has(out,id))&&eligible('shrine'))award('shrine');
      }
      if(scene==='one'){for(const id of ['sar','story'])if(eligible(id))award(id);}
      for(const id of (scene==='awareness'?['monster']:scene==='lobby'?['lobbyBody','lobbyPrep']:scene==='virtual'?['virtualEmployer']:[])){
        if(list(raw.videos).includes(id)&&!out.videos.includes(id)){out.videos.push(id);const key='video:'+id;if(!out.earned.includes(key)){out.earned.push(key);out.xp+=15;}}
      }
      if(ready(out,scene))out.narrationDone=union(out.narrationDone,[scene]);
    }
    out.flips=union(out.flips,flips.filter(x=>has(out,'flip:'+x)));
    out.narrationDone=union(out.narrationDone,Object.keys(correct).concat(['follow','sar']).filter(x=>has(out,x)).map(x=>'lesson:'+x));
    const scene=clamp(raw.scene,unlocked(out));
    out.classicState={scene,media:obj(raw.settings).media!==false};
    out.scene=clamp(nativeOrder.indexOf(order[scene]),unlocked(out,nativeOrder));
    if(out.complete&&!out.completedAt)out.completedAt=new Date().toISOString();
    return out;
  }
  function mergeCloud(local,remote){
    if(!remote)return local;if(!local)return remote;
    const latest=Date.parse(remote.savedAt||0)>=Date.parse(local.savedAt||0)?remote:local;
    const older=latest===remote?local:remote;
    const earned=union(local.earned,remote.earned), known=a=>list(a).reduce((n,x)=>n+(awards[x]||0),0);
    // Preserve historical points not represented by current award IDs, without double-crediting common IDs.
    const residual=Math.max(0,(Number(local.xp)||0)-known(local.earned),(Number(remote.xp)||0)-known(remote.earned));
    const merged={...older,...latest,earned,done:union(local.done,remote.done),flips:union(local.flips,remote.flips),videos:union(local.videos,remote.videos),narrationDone:union(local.narrationDone,remote.narrationDone),answers:{...obj(older.answers),...obj(latest.answers)},reflection:{...obj(older.reflection),...obj(latest.reflection)},complete:local.complete===true||remote.complete===true,xp:Math.max(Number(local.xp)||0,Number(remote.xp)||0,known(earned)+residual),completedAt:remote.completedAt||local.completedAt};
    if(remote.mockInterview?.completed)merged.mockInterview=remote.mockInterview;
    return merged;
  }
  const api={snapshot,merge,mergeCloud,activities,order,nativeOrder,unlocked,ready};
  if(typeof module!=='undefined')module.exports=api;else root.IAProgress=api;
})(typeof window!=='undefined'?window:globalThis);
