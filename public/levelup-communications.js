(()=>{
"use strict";
const endpoint="https://dnijrzotfyvmmnmueknk.supabase.co/functions/v1/levelup-communications";
const node=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;};
let dialog,launch,opts,config,preview,requestId,busy=false,epoch=0,fields={},status,frame,send,previewBtn,historyBox,confirmBox,ack,alertPref,alertPrefWrap;
const error=(e)=>e instanceof Error?e.message:String(e);
function say(t){if(status)status.textContent=t;}
async function post(body){
 const headers=await opts.getHeaders();
 if(!headers?.["X-Levelup-Staff-Token"])throw Error("Sign in using your existing staff access code to use Communications.");
 const res=await fetch(endpoint,{method:"POST",headers,body:JSON.stringify(body),cache:"no-store"});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(data.error||"Communications request failed ("+res.status+")");
 return data;
}
function clearPreview(){epoch++;preview=null;requestId=null;send.disabled=true;ack.checked=false;confirmBox.hidden=true;frame.hidden=true;frame.shadowRoot?.replaceChildren();frame.scrollTop=0;}
function selectOption(el,value,label){const o=node("option",label);o.value=value;el.append(o);}
function field(label,tag,attrs={}){
 const wrap=node("label"),el=node(tag);wrap.append(node("span",label),el);
 for(const [k,v] of Object.entries(attrs))el[k]=v;
 el.addEventListener("input",clearPreview);el.addEventListener("change",clearPreview);
 fields[attrs.id]=el;return wrap;
}
function button(label,fn){const b=node("button",label);b.type="button";b.className="lu-comms-button";b.onclick=fn;return b;}
function region(){return config?.regions.find(r=>r.key===fields.region.value);}
function refreshPeople(selected=""){
 const p=fields.person;p.replaceChildren();selectOption(p,"","New / prospective participant");
 const scope=region()?.scope;
 const list=(opts.getRecords()||[]).filter(x=>x.county===scope&&!["admin","coach"].includes(x.role)&&x.person_key&&x.email);
 list.sort((a,b)=>String(a.display_name||"").localeCompare(String(b.display_name||"")));
 for(const x of list)selectOption(p,x.person_key,(x.display_name||"Participant")+" — "+x.email);
 if([...p.options].some(o=>o.value===selected))p.value=selected;
 syncPerson();
}
function syncPerson(){
 const existing=!!fields.person.value;
 fields.name.disabled=existing;fields.email.disabled=existing;
 if(existing){const p=(opts.getRecords()||[]).find(x=>x.person_key===fields.person.value);fields.name.value=p?.display_name||"";fields.email.value=p?.email||"";}
 else{fields.name.value="";fields.email.value="";}
 clearPreview();
}
function syncRegion(selected=""){
 fields.mode.replaceChildren();selectOption(fields.mode,"test","Test — send only to my staff email");
 if(region()?.participant_send_enabled){selectOption(fields.mode,"participant","Participant — send to intended recipient");fields.mode.value="participant";}
 refreshPeople(selected);clearPreview();
}
function payload(){
 if(!fields.region.value||!fields.template.value)throw Error("Choose a regional profile and template.");
 if(!fields.person.value&&!fields.email.value.trim())throw Error("Enter a recipient email.");
 return {region_key:fields.region.value,template:fields.template.value,person_key:fields.person.value,name:fields.name.value,email:fields.email.value,subject:fields.subject.value,note:fields.note.value,mode:fields.mode.value};
}
function renderPreview(html){
 if(typeof html!=="string"||!html.trim())throw Error("No email content was returned. Please try preview again.");
 const input=document.createElement("template");input.innerHTML=html;
 const allowed=new Set(["TABLE","TBODY","THEAD","TFOOT","TR","TD","TH","P","H1","H2","H3","DIV","SPAN","STRONG","B","EM","I","BR","A"]);
 const props=new Set(["margin","margin-top","margin-bottom","margin-left","margin-right","padding","padding-top","padding-bottom","padding-left","padding-right","background","background-color","color","font-family","font-size","font-weight","font-style","letter-spacing","line-height","text-align","text-decoration","display","width","max-width","min-width","border","border-left","border-radius","border-collapse","vertical-align","overflow-wrap"]);
 function copy(node){
  if(node.nodeType===Node.TEXT_NODE)return document.createTextNode(node.textContent||"");
  if(node.nodeType!==Node.ELEMENT_NODE||!allowed.has(node.tagName))return null;
  const tag=node.tagName==="A"?"span":node.tagName.toLowerCase(),out=document.createElement(tag);
  for(const name of ["align","width","height","cellpadding","cellspacing","bgcolor","role","colspan","rowspan"]){
   const value=node.getAttribute(name);if(value!==null&&/^[a-zA-Z0-9#% -]{1,40}$/.test(value))out.setAttribute(name,value);
  }
  for(const prop of props){
   const val=node.style.getPropertyValue(prop);if(!val)continue;
   // CSSOM serializes hex colors as rgb(...) and can expand background shorthands.
   // Permit only numeric color functions, then reject every remaining function,
   // escape, URL, and active CSS token before copying the allowlisted property.
   const checked=val.replace(/\b(?:rgba?|hsla?)\(\s*[-\d.,%+\s/]+\)/gi,"COLOR");
   if(props.has(prop)&&!/[()\\]/.test(checked)&&!/@|url|expression|var\s*\(/i.test(checked))out.style.setProperty(prop,val);
  }
  for(const child of node.childNodes){const safe=copy(child);if(safe)out.appendChild(safe);}
  return out;
 }
 const wrapper=document.createElement("div");
 wrapper.style.cssText="font-family:Arial,sans-serif;color:#182d45;background:#eef2f6;font-size:15px;overflow-wrap:anywhere";
 for(const node of input.content.childNodes){const safe=copy(node);if(safe)wrapper.appendChild(safe);}
 if(!wrapper.textContent.trim())throw Error("Email preview could not be rendered. Sending is disabled.");
 (frame.shadowRoot||frame.attachShadow({mode:"open"})).replaceChildren(wrapper);
}

async function doPreview(){
 if(busy)return;clearPreview();const generation=epoch;busy=true;previewBtn.disabled=true;
 try{const b=payload(),r=await post({action:"preview",...b});if(generation!==epoch||!dialog.open)return;renderPreview(r.html);preview={data:r,payload:b};requestId=crypto.randomUUID();frame.hidden=false;frame.scrollTop=0;confirmBox.hidden=false;ack.checked=false;send.disabled=true;say("Preview: "+r.subject+" | To: "+r.to+(r.mode==="test"?" (test only)":""));}
 catch(e){say(error(e));}finally{busy=false;previewBtn.disabled=false;}
}
async function doSend(){
 if(busy||!preview||!ack.checked)return;
 const current=preview,id=requestId;
 busy=true;send.disabled=true;previewBtn.disabled=true;ack.disabled=true;say("Submitting email…");
 try{await post({action:"send",...current.payload,confirmed:true,preview_id:current.data.preview_id,request_id:id});clearPreview();say(current.data.mode==="test"?"Test email sent. Check your staff inbox.":"Email sent successfully.");await history();}
 catch(e){clearPreview();say(error(e)+" Check history before retrying.");await history();}
 finally{busy=false;previewBtn.disabled=false;ack.disabled=false;}
}
async function history(){
 historyBox.replaceChildren(node("p","Loading communication history…"));
 try{const d=await post({action:"history"});historyBox.replaceChildren();
 if(!d.history?.length){historyBox.append(node("p","No communications yet."));return;}
 for(const h of d.history){const row=node("div");row.className="lu-comms-history-row";row.append(node("strong",h.subject),node("small",new Date(h.created_at).toLocaleString()+" • "+(config.regions.find(r=>r.key===h.region_key)?.label||h.region_key)+" • "+h.mode+" • "+({accepted:"Submitted",reserved:"Processing",unknown:"Needs review",failed:"Failed"}[h.status]||h.status)),node("small","To: "+h.recipient_email));historyBox.append(row);}
 }catch(e){historyBox.replaceChildren(node("p",error(e)));}
}
async function open(personKey=""){
 if(!dialog){build();}
 if(dialog.open)return;
 config=null;alertPrefWrap.hidden=true;clearPreview();fields.region.replaceChildren();fields.template.replaceChildren();fields.person.replaceChildren();fields.mode.replaceChildren();fields.name.value="";fields.email.value="";fields.note.value="";fields.subject.value="";historyBox.replaceChildren();
 dialog.showModal();previewBtn.disabled=true;say("Loading authorized regional profiles…");
 const generation=epoch;
 try{const c=await post({action:"config"});if(!dialog.open||generation!==epoch)return;config=c;
 alertPref.checked=c.alert_enabled===true;alertPref.disabled=!c.alert_eligible;alertPrefWrap.hidden=!c.alert_eligible;
 if(!config.regions?.length)throw Error("No authorized profiles.");
 for(const r of config.regions)selectOption(fields.region,r.key,r.label);
 let person=(opts.getRecords()||[]).find(p=>p.person_key===personKey);
 if(person){const match=config.regions.filter(r=>r.scope===person.county);if(match.length===1)fields.region.value=match[0].key;else if(match.length>1){selectOption(fields.region,"","Choose Coconino or Northeastern Arizona");fields.region.value="";}}
 else if(config.regions.length>1){selectOption(fields.region,"","Choose a regional profile");fields.region.value="";}
 fields.region.disabled=config.regions.length===1;
 let group=null;for(const t of config.templates){if(!group||group.label!==t.group){group=node("optgroup");group.label=t.group;fields.template.append(group);}selectOption(group,t.key,t.label);}
 fields.subject.value=config.templates[0]?.subject||"";
 syncRegion(personKey);fields.region.onchange=()=>syncRegion(personKey);
 say("Signed in as "+config.coach_email+" • Select an authorized region. Test mode sends only to your own staff inbox.");
 previewBtn.disabled=false;await history();
 }catch(e){say(error(e));}
}
function build(){
 const style=node("style");style.textContent=".lu-comms-dialog{color:#183247;background:#f5f8fa;border:1px solid #b8ccd8;border-radius:18px;width:min(920px,94vw);max-height:90vh;padding:24px;box-shadow:0 20px 75px #10263e55;overflow:auto}.lu-comms-dialog::backdrop{background:#10263e99}.lu-comms-dialog h2,.lu-comms-dialog h3{margin:0 0 10px;color:#15334b}.lu-comms-top{display:flex;justify-content:space-between;gap:12px;align-items:center}.lu-comms-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0}.lu-comms-grid label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:700}.lu-comms-grid input,.lu-comms-grid select,.lu-comms-grid textarea{box-sizing:border-box;width:100%;padding:10px;border:1px solid #aac0cd;border-radius:8px;background:white;color:#183247;font:inherit;min-width:0}.lu-comms-grid label:last-child{grid-column:1/-1}.lu-comms-button{border:0;background:#17677e;color:white;font:inherit;font-weight:700;padding:10px 15px;border-radius:8px;cursor:pointer}.lu-comms-button:disabled{opacity:.5;cursor:not-allowed}.lu-comms-actions{display:flex;gap:10px;flex-wrap:wrap}.lu-comms-frame{box-sizing:border-box;width:100%;max-height:650px;overflow:auto;border:1px solid #aac0cd;background:white;margin:12px 0;border-radius:10px}.lu-comms-confirm{background:#edf6f6;border:1px solid #b8d5d6;border-radius:10px;padding:16px;margin:12px 0 20px;display:grid;gap:12px}.lu-comms-confirm label{display:flex;align-items:flex-start;gap:10px;font-size:14px;line-height:1.5;cursor:pointer}.lu-comms-confirm input{width:18px;height:18px;flex-shrink:0;margin:2px 0 0;accent-color:#17677e}.lu-comms-confirm button{justify-self:start}.lu-comms-history-row{display:grid;gap:4px;background:white;padding:12px;border-bottom:1px solid #dce6eb}.lu-comms-dialog p{line-height:1.45}.lu-comms-dialog [hidden]{display:none!important}@media(max-width:650px){.lu-comms-grid{grid-template-columns:1fr}.lu-comms-dialog{padding:14px}}";
 document.head.append(style);
 dialog=node("dialog");dialog.className="lu-comms-dialog";dialog.setAttribute("aria-labelledby","luCommsTitle");
 const top=node("div");top.className="lu-comms-top";const title=node("h2","Level Up Communications Center");title.id="luCommsTitle";top.append(title,button("Close",()=>dialog.close()));dialog.append(top,node("p","Branded emails for Opportunity City, Career Tree and Career Quest. Use only approved participant contact details; do not include sensitive information in email."));
 alertPrefWrap=node("div");alertPrefWrap.className="lu-comms-confirm";alertPrefWrap.hidden=true;
 const prefLabel=node("label");alertPref=node("input");alertPref.type="checkbox";prefLabel.append(alertPref,node("span","Email me when my assigned participants complete Level Up activities."));
 alertPrefWrap.append(prefLabel);dialog.append(alertPrefWrap);
 alertPref.onchange=async()=>{const desired=alertPref.checked;alertPref.disabled=true;try{await post({action:"alert_preference",enabled:desired});say(desired?"Coach milestone alerts enabled.":"Coach milestone alerts disabled.");}catch(e){alertPref.checked=!desired;say(error(e));}finally{alertPref.disabled=false;}};
 const grid=node("div");grid.className="lu-comms-grid";
 grid.append(field("Regional profile","select",{id:"region"}),field("Email template","select",{id:"template"}),field("Recipient","select",{id:"person"}),field("Send mode","select",{id:"mode"}),field("Participant name","input",{id:"name",maxLength:120}),field("Participant email","input",{id:"email",type:"email",maxLength:254}),field("Subject","input",{id:"subject",maxLength:150}),field("Personal message (optional unless template requires it)","textarea",{id:"note",rows:4,maxLength:2000}));
 fields.template.onchange=()=>{fields.subject.value=config?.templates.find(t=>t.key===fields.template.value)?.subject||"";clearPreview();};
 fields.person.onchange=syncPerson;
 dialog.append(grid);const actions=node("div");actions.className="lu-comms-actions";previewBtn=button("Preview email",doPreview);send=button("Send confirmed email",doSend);send.disabled=true;actions.append(previewBtn);dialog.append(actions);
 status=node("p");status.setAttribute("role","status");status.setAttribute("aria-live","polite");dialog.append(status);
 frame=node("div");frame.className="lu-comms-frame";frame.setAttribute("role","region");frame.setAttribute("aria-label","Read-only email preview");frame.hidden=true;dialog.append(frame);
 confirmBox=node("div");confirmBox.className="lu-comms-confirm";confirmBox.hidden=true;
 const ackLabel=node("label");ack=node("input");ack.type="checkbox";ack.id="luCommsAck";ackLabel.append(ack,node("span","I have reviewed the recipient, subject and email content and confirm this message is ready to send."));
 ack.onchange=()=>{send.disabled=busy||!preview||!ack.checked;};
 confirmBox.append(ackLabel,send);dialog.append(confirmBox);
 const heading=node("div");heading.className="lu-comms-top";heading.append(node("h3","My communications history"),button("Refresh history",history));historyBox=node("div");dialog.append(heading,historyBox);
 dialog.addEventListener("close",()=>{clearPreview();config=null;for(const f of Object.values(fields)){if(f.tagName==="SELECT")f.replaceChildren();else f.value="";}historyBox.replaceChildren();say("");});
 document.body.append(dialog);
}
window.LevelUpComms={mount(options){opts=options;launch=document.getElementById("levelupCommsLaunch");if(launch)launch.onclick=()=>open();},open,close(){if(dialog?.open)dialog.close();}};
})();