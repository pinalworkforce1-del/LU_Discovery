import {useEffect,useRef,useState} from "react";
import {classicSnapshot,mergeClassic,type SharedDiscovery} from "./discovery-classic-progress";
type Props<T extends SharedDiscovery>={journey:T;apply:(merge:(previous:T)=>T)=>void;sync:string;onCity:()=>void};
export default function ClassicCourse<T extends SharedDiscovery>({journey,apply,sync,onCity}:Props<T>){
  const frame=useRef<HTMLIFrameElement>(null);
  const nonce=useRef(crypto.randomUUID());
  const latest=useRef(journey);latest.current=journey;
  const callbacks=useRef({apply,onCity});callbacks.current={apply,onCity};
  const [ready,setReady]=useState(false),[failed,setFailed]=useState(false);
  useEffect(()=>{
    let initialized=false,seq=0;
    const receive=(event:MessageEvent)=>{
      if(event.origin!==location.origin||event.source!==frame.current?.contentWindow)return;
      const m=event.data;
      if(!m||m.channel!=="levelup-dc-classic-v1"||m.nonce!==nonce.current)return;
      if(m.type==="ready"){
        if(initialized)return;
        initialized=true;setReady(true);
        frame.current?.contentWindow?.postMessage({channel:m.channel,nonce:nonce.current,type:"init",snapshot:classicSnapshot(latest.current)},location.origin);
      }else if(initialized&&m.type==="save"&&Number.isSafeInteger(m.seq)&&m.seq>seq){
        seq=m.seq;callbacks.current.apply(prev=>mergeClassic(prev,m.snapshot));
      }else if(initialized&&m.type==="city")callbacks.current.onCity();
    };
    window.addEventListener("message",receive);
    const timer=window.setTimeout(()=>{if(!initialized)setFailed(true)},12000);
    return()=>{window.removeEventListener("message",receive);clearTimeout(timer)};
  },[]);
  useEffect(()=>{if(ready)frame.current?.contentWindow?.postMessage({channel:"levelup-dc-classic-v1",nonce:nonce.current,type:"status",sync},location.origin)},[sync,ready]);
  return <>{!ready&&<div role="status" style={{padding:"1rem",color:"#a8bacf",background:"#070c20"}}>{failed?"Classic could not load. Switch to Immersive, then back to Classic to retry.":"Loading your saved Classic learning journey…"}</div>}
    <iframe ref={frame} title="Discovery Classic learning journey" src={import.meta.env.BASE_URL+"classic-course.html#"+nonce.current} allow="autoplay; fullscreen" style={{display:"block",width:"100%",height:"calc(100dvh - 58px)",border:0,visibility:ready?"visible":"hidden",background:"#070c20"}}/></>;
}
