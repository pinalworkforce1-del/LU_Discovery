/* Virtual Career Center: staff assignment controls, using the same authenticated roster scope as Coach View. */
(()=>{
 const catalog={resume:{title:"Resume 101",total:7},interviews:{title:"Interview 101",total:8},"soft-skills":{title:"Soft Skills 101",total:7}};
 let config,rows=[],loaded=false,busy=false,epoch=0,dialog=null,activePerson=null,error="",lastFocus=null,syncedAt=0;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
 const count=a=>Number(a.section_mask||0).toString(2).replace(/0/g,"").length;
 const date=v=>v?new Date(v.length===10?v+"T12:00:00":v).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}):"—";
 const status=a=>a.completed_at?"Completed":a.started_at?"In progress":"Assigned";
 const eligible=p=>p&&p.role==="participant"&&p.auth_user_id&&p.person_key==="auth:"+p.auth_user_id&&!String(p.email||"").endsWith("@levelup.local");
 function close(){if(dialog){dialog.remove();dialog=null;activePerson=null;lastFocus?.focus();lastFocus=null}}
 function reset(){epoch++;rows=[];loaded=false;busy=false;error="";syncedAt=0;close()}
 async function api(body){
  const headers=await config.getHeaders();if(!headers)throw Error("Staff session expired. Sign in again.");
  const res=await fetch(config.endpoint,{method:"POST",headers,body:JSON.stringify(body)});
  const data=await res.json();if(!res.ok)throw Error(data.error||"Workshop assignments unavailable.");return data.assignments||[];
 }
 function personRows(p){return rows.filter(a=>a.participant_id===p.auth_user_id)}
 function replacePerson(p,items){rows=rows.filter(a=>a.participant_id!==p.auth_user_id).concat(items)}
 function details(a){
  return status(a)+" · "+count(a)+"/"+catalog[a.workshop].total+" sections"+(a.due_date?" · Due "+date(a.due_date):"")+(a.completed_at?" · Completed "+date(a.completed_at):"");
 }
 function render(){
  if(!config)return;
  const people=config.getRecords();
  for(const card of document.querySelectorAll(".person")){
   const key=card.querySelector("[data-download]")?.dataset.download;
   const p=people.find(x=>x.person_key===key);
   if(!p)continue;
   const facilitated=(p.progress||[]).find(r=>r.module_id==='workshop-soft-skills-101'&&r.delivery_mode==='facilitated');
   let live=card.querySelector('.lu-facilitated-workshops');
   if(facilitated){if(!live){live=el('section','','lu-workshops-inline lu-facilitated-workshops');card.append(live)}live.replaceChildren(el('strong','Facilitated Workshops'),el('div','Soft Skills 101 · '+(facilitated.is_complete?'Completed '+date(facilitated.completed_at):'In progress'),'lu-workshop-muted'))}
   else live?.remove();
   if(!eligible(p))continue;
   let btn=card.querySelector("[data-lu-workshops]");
   if(!btn){
    btn=el("button","Assign Workshops","btn alt lu-workshops-button");btn.type="button";btn.dataset.luWorkshops="1";
    card.querySelector(".right")?.append(btn);
   }
   btn.onclick=()=>open(p,btn);
   let area=card.querySelector(".lu-workshops-inline");
   if(!area){area=el("section","","lu-workshops-inline");card.append(area)}
   area.replaceChildren();
   const list=personRows(p);
   const heading=el("strong","Assigned Workshops"+(loaded?" · "+list.filter(a=>a.completed_at).length+"/"+list.length+" complete":""));
   area.append(heading);
   if(error){area.append(el("span",error,"lu-workshop-muted"));continue}
   if(!list.length){area.append(el("span",loaded?"No workshops assigned.":"Loading workshop assignments…","lu-workshop-muted"));continue}
   for(const a of list){
    if(!catalog[a.workshop])continue;
    const row=el("div","","lu-workshop-summary");row.append(el("b",catalog[a.workshop].title),el("span",details(a)+(a.workshop==='soft-skills'&&facilitated?.is_complete?' · Facilitated participation recorded':'')));
    const bar=el("progress");bar.max=catalog[a.workshop].total;bar.value=count(a);bar.setAttribute("aria-label",catalog[a.workshop].title+" sections explored");row.append(bar);area.append(row);
   }
  }
 }
 async function refresh(){
  if(!config||busy||document.getElementById("app")?.classList.contains("hidden")||!config.getRecords().length)return;
  busy=true;const version=epoch;
  try{const data=await api({action:"staff_board"});if(version!==epoch)return;rows=data;loaded=true;error="";syncedAt=Date.now();render()}
  catch(e){if(version===epoch){error=e.message;rows=[];loaded=false;render()}}
  finally{if(version===epoch)busy=false}
 }
 function open(p,trigger){
  close();activePerson=p;lastFocus=trigger;
  dialog=el("dialog","","lu-workshop-dialog");dialog.setAttribute("aria-label","Assign workshops");document.body.append(dialog);
  dialog.addEventListener("cancel",e=>{e.preventDefault();close()});
  dialog.showModal();draw(p,true);
  const current=dialog,version=epoch;
  api({action:"staff_list",participant_id:p.auth_user_id}).then(items=>{
   if(current!==dialog||version!==epoch)return;
   replacePerson(p,items);render();draw(p,false)
  }).catch(e=>{if(current===dialog)draw(p,false,e.message,true)});
 }
 function draw(p,loading,message="",failed=false){
  if(!dialog||activePerson!==p)return;
  dialog.replaceChildren();
  const head=el("div","","lu-workshop-dialog-head"),title=el("h2","Assign Workshops");head.append(title);
  const x=el("button","Close","btn alt");x.type="button";x.onclick=close;head.append(x);dialog.append(head,el("p",p.display_name||p.email||"Participant","lu-workshop-muted"));
  const note=el("p",message,"lu-workshop-status");note.setAttribute("role","status");dialog.append(note);
  if(loading){note.textContent="Loading assignments…";return}
  if(failed){const retry=el("button","Retry","btn alt");retry.onclick=()=>open(p,lastFocus);dialog.append(retry);return}
  const current=personRows(p);
  const form=el("form");form.append(el("h3","Select workshops"));
  const inputs=[];
  for(const [key,w] of Object.entries(catalog)){
   const label=el("label","","lu-workshop-choice");const checkbox=el("input");checkbox.type="checkbox";checkbox.value=key;inputs.push(checkbox);
   const existing=current.find(a=>a.workshop===key);
   label.append(checkbox,el("strong",w.title),el("span",existing?status(existing):"Not assigned"));form.append(label);
  }
  const label=el("label","Target completion date (optional)","lu-workshop-due");const due=el("input");due.type="date";label.append(due);form.append(label);
  form.append(el("p","Select an assigned workshop again to change its due date. Existing progress is retained.","lu-workshop-muted"));
  const save=el("button","Save assignment","btn");save.type="submit";form.append(save);
  const mutate=async(body,msg)=>{
   const d=dialog,version=epoch;[...d.querySelectorAll("button,input")].forEach(n=>n.disabled=true);note.textContent="Saving…";
   try{
    const items=await api(body);if(version!==epoch||d!==dialog)return;replacePerson(p,items);render();draw(p,false,msg);void refresh();
   }catch(e){if(d===dialog){note.textContent=e.message;[...d.querySelectorAll("button,input")].forEach(n=>n.disabled=false)}}
  };
  form.onsubmit=e=>{
   e.preventDefault();const selected=inputs.filter(n=>n.checked).map(n=>n.value);
   if(!selected.length){note.textContent="Select at least one workshop.";return}
   void mutate({action:"staff_assign",participant_id:p.auth_user_id,workshops:selected,due_date:due.value||null},"Assignments saved.");
  };dialog.append(form);
  const list=el("section","","lu-workshop-current");list.append(el("h3","Current assignments"));
  if(!current.length)list.append(el("p","No workshops assigned.","lu-workshop-muted"));
  for(const a of current){
   if(!catalog[a.workshop])continue;
   const item=el("div","","lu-workshop-current-row");const copy=el("div");copy.append(el("strong",catalog[a.workshop].title),el("p",details(a)),el("p","Assigned "+date(a.assigned_at)+(a.last_activity_at?" · Last activity "+date(a.last_activity_at):""),"lu-workshop-muted"));
   const bar=el("progress");bar.max=catalog[a.workshop].total;bar.value=count(a);bar.setAttribute("aria-label",catalog[a.workshop].title+" sections explored");copy.append(bar);
   const edit=el("button","Edit due date","btn alt");edit.type="button";edit.onclick=()=>{inputs.forEach(n=>n.checked=n.value===a.workshop);due.value=a.due_date||"";due.focus()};
   const remove=el("button","Remove","btn alt");remove.type="button";remove.onclick=()=>{if(confirm("Remove "+catalog[a.workshop].title+" from this participant? Saved progress will be retained if assigned again."))void mutate({action:"staff_remove",participant_id:p.auth_user_id,workshop:a.workshop},"Assignment removed.")};
   const actions=el("div","","lu-workshop-actions");actions.append(edit,remove);item.append(copy,actions);list.append(item);
  }
  dialog.append(list);
 }
 window.LevelUpWorkshopCoach={
  mount(options){config=options;setInterval(()=>{if(!document.hidden)void refresh()},30000);window.addEventListener("focus",()=>void refresh())},
  reset,
  render(){render();if(!busy&&(!loaded||Date.now()-syncedAt>30000))void refresh()},
  refresh
 };
})();
