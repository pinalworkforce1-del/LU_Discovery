import fs from 'node:fs';import vm from 'node:vm';import {DISTRICTS} from '../public/classroom-district-catalog.js';
for(const [id,d] of Object.entries(DISTRICTS)){
 const html=fs.readFileSync('public/classroom-courses/'+d.file,'utf8'),scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
 const listeners={},messages=[],els=new Map();
 class El{constructor(){this.dataset={};this.style={};this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.hidden=false;this.children=[];this.value='';this.open=false;this.checked=false;this.paused=true;this.duration=100;this.currentTime=0;this.isConnected=true;this.scrollHeight=800;this.clientHeight=600;this.scrollTop=0;}
 setAttribute(){}removeAttribute(){}getAttribute(){return ''}append(){}appendChild(n){return n}replaceChildren(){}querySelector(){return new El()}querySelectorAll(){return []}addEventListener(){}removeEventListener(){}scrollIntoView(){}focus(){}closest(){return null}showModal(){this.open=true}close(){this.open=false}pause(){this.paused=true}play(){return Promise.resolve()}load(){}remove(){}getBoundingClientRect(){return {top:0,bottom:100,height:100,width:100,left:0,right:100}}}
 const get=k=>{if(id==='resume-district'&&k==='activity'&&!String(els.get('main')?.innerHTML||'').includes('id="activity"'))return null;if(!els.has(k))els.set(k,new El());return els.get(k)};
 const document={body:new El(),documentElement:new El(),head:new El(),activeElement:new El(),getElementById:get,querySelector:()=>new El(),querySelectorAll:()=>[],createElement:()=>new El(),addEventListener(){},removeEventListener(){}};
 const parent={postMessage:m=>messages.push(m)};
 const ctx={document,parent,location:{origin:'https://example.invalid',hash:'#testnonce123456789',search:'?role=display',href:'https://example.invalid/course'},HTMLMediaElement:El,MutationObserver:class{observe(){}},fetch:async()=>new Response('{}',{status:403}),Response,URL,URLSearchParams,TextEncoder,crypto,console,localStorage:{getItem:()=>null,setItem(){},removeItem(){}},sessionStorage:{getItem:()=>null,setItem(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},requestAnimationFrame:fn=>fn(),scrollTo(){},scrollY:0,innerHeight:700,innerWidth:1300,matchMedia:()=>({matches:false,addEventListener(){}}),confirm:()=>true,alert(){},addEventListener:(n,fn)=>(listeners[n]??=[]).push(fn),removeEventListener(){},navigator:{},history:{},Intl,Date,AbortController,AbortSignal};
 ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
 try{
 if(id==='money-moves')new vm.Script(fs.readFileSync('supabase/functions/levelup-facilitated/districts/money-moves-income-v1.mjs','utf8')).runInContext(ctx);
 for(const s of scripts)if(s.trim())new vm.Script(s).runInContext(ctx);
 const emit=(type,extra)=>{for(const fn of listeners.message||[])fn({origin:ctx.location.origin,source:parent,data:{channel:d.channel,nonce:'testnonce123456789',type,...extra}})};
 emit('init',{snapshot:{version:1}});
 for(let i=0;i<d.pages.length;i++){emit('district_navigate',{page:i});const m=messages.findLast(m=>m.type==='district_position');if(m?.page!==i)throw Error('Navigation did not reach '+i+', got '+m?.page)}
 console.log(id,'all',d.pages.length,'pages');
 }catch(e){console.error(id,e);process.exitCode=1}
}
