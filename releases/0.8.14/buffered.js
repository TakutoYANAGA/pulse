import {clickPCM,soundSpec,nextStep} from './engine.js';
import {eventFor,positionsFor,beatDuration,swingRatio} from './rhythm.js';
import {patternEvent,patternNext} from './pattern.js';
import {PolyCursor,polyEvent,trackTicks,PPQ} from './poly.js';
import {restorePractice,practiceInfo,drop} from './practice.js';

// Same rhythm primitives as Live. Markers describe the timeline without storing every click.
export function* timeline(state,seconds,random=Math.random){
 const s={...state,master:100,masterMute:false},p=restorePractice(s.practice);
 let unit=0,info=practiceInfo(p,unit,s.bpm),time=0;
 if(s.mode==='poly'){
  const cursor=new PolyCursor(s.poly),length=trackTicks(s.poly,s.poly.base);let tick=0;
  while(time<seconds){
   yield {time,marker:{tick,info}};
   const boundary=(unit+1)*length,rate=60/(info.bpm*PPQ);
   while(cursor.peek()<boundary-1e-7){const {tick:t,events}=cursor.pop(),at=time+(t-tick)*rate;if(at>=seconds)return seconds;for(const slot of events){const muted=drop(p,random);if(!info.gap&&!muted)yield {time:at,event:polyEvent(s.poly,slot)};}}
   time+=(boundary-tick)*rate;tick=boundary;info=practiceInfo(p,++unit,s.bpm);if(info.stop)return Math.min(time,seconds);
  }
 }else{
  let bar=0,beat=0,step=0,beatDrop=false;
  while(time<seconds){
   if(beat===0&&step===0)yield {time,marker:{bar,info}};
   const live={...s,bpm:info.bpm};if(step===0)beatDrop=s.mode==='basic'&&drop(p,random);
   const muted=s.mode==='pattern'?drop(p,random):beatDrop;
   if(!muted&&!info.gap)yield {time,event:s.mode==='pattern'?patternEvent(live,bar,beat,step):eventFor(live,beat,step)};
   const next=s.mode==='pattern'?patternNext(live,bar,beat,step):nextStep(live,beat,step);time+=next.duration;bar=next.bar??0;beat=next.beat;step=next.step;
   if(!beat&&!step){info=practiceInfo(p,++unit,s.bpm);if(info.stop)return Math.min(time,seconds);}
  }
 }
 return seconds;
}
export function wavHeader(frames,rate){const a=new ArrayBuffer(44),d=new DataView(a);const str=(o,s)=>{for(let i=0;i<s.length;i++)d.setUint8(o+i,s.charCodeAt(i));};str(0,'RIFF');d.setUint32(4,36+frames*4,true);str(8,'WAVE');str(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,rate,true);d.setUint32(28,rate*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,frames*4,true);return a;}
export async function renderBuffered(state,seconds,{rate=24000,aborted=()=>false,progress=()=>{},partial=()=>{},stages=[],random=Math.random,yieldTask=()=>new Promise(r=>setTimeout(r,0))}={}){
 if(!(seconds>0&&seconds<=1800))throw Error('Session must be 1–1800 seconds');
 const maxFrames=Math.ceil(seconds*rate),parts=[],markers=[],cache=new Map(),iter=timeline(state,seconds,random);let item=iter.next(),frames=0,carry=new Float32Array(0),carryUsed=0,end=maxFrames;
 while(frames<end){
  if(aborted())throw Error('Cancelled');
  const n=Math.min(rate,end-frames),mix=new Float32Array((n+Math.ceil(rate*.1))*2);mix.set(carry);let touched=carryUsed;
  while(!item.done&&Math.round(item.value.time*rate)<frames+n){
   const {time,event,marker}=item.value;if(marker)markers.push({time,...marker});
   if(event?.gain>0){const key=`${event.sound}:${event.pitch}`;if(!cache.has(key)){const [f,d,w]=soundSpec[event.sound]??soundSpec.short;cache.set(key,clickPCM(rate,f*event.pitch,d,w));}const wave=cache.get(key),start=Math.round(time*rate)-frames,pan=event.pan??0,g=event.gain*state.master/100;const l=event.pan==null?1:Math.cos((pan+1)*Math.PI/4),r=event.pan==null?1:Math.sin((pan+1)*Math.PI/4);touched=Math.max(touched,Math.min(mix.length,(start+wave.length)*2));for(let i=0;i<wave.length;i++){const j=(start+i)*2;if(j>=0&&j+1<mix.length){mix[j]+=wave[i]*g*l;mix[j+1]+=wave[i]*g*r;}}}
   item=iter.next();
  }
  if(item.done)end=Math.min(end,Math.max(1,Math.round(item.value*rate)));
  const used=Math.min(n,end-frames),pcm=new DataView(new ArrayBuffer(used*4));for(let i=0,limit=Math.min(used*2,touched);i<limit;i++){const v=Math.max(-1,Math.min(1,mix[i]));pcm.setInt16(i*2,Math.round(v*(v<0?32768:32767)),true);}parts.push(pcm.buffer);carryUsed=Math.max(0,touched-n*2);carry=mix.slice(n*2,n*2+carryUsed);frames+=used;
  if(frames<end&&stages.some(v=>Math.ceil(v*rate)===frames)){
   partial({blob:new Blob([wavHeader(frames,rate),...parts],{type:'audio/wav'}),duration:frames/rate,markers:markers.slice()});
   await yieldTask();
  }
  if(parts.length%4===0){progress(frames/maxFrames);await yieldTask();}
 }
 if(aborted())throw Error('Cancelled');progress(1);return {blob:new Blob([wavHeader(frames,rate),...parts],{type:'audio/wav'}),duration:frames/rate,markers};
}
export function positionAt(state,markers,time){let lo=0,hi=markers.length;while(lo+1<hi){const mid=(lo+hi)>>1;if(markers[mid].time<=time)lo=mid;else hi=mid;}const m=markers[lo];if(!m)return {beat:-1,step:-1,bar:0,tick:0};const elapsed=Math.max(0,time-m.time);if(state.mode==='poly')return {beat:-1,step:-1,bar:0,tick:m.tick+elapsed*m.info.bpm*PPQ/60,info:m.info};const b=state.mode==='pattern'?state.bars[m.bar]:null,duration=beatDuration({...state,bpm:m.info.bpm,denominator:b?.denominator??state.denominator}),beats=b?.steps.length??state.numerator,beat=Math.min(beats-1,Math.floor(elapsed/duration+1e-8)),phase=elapsed/duration-beat;const positions=positionsFor(b?.subdivision??state.subdivision,state.swing);let step=0;for(let i=1;i<positions.length;i++)if(positions[i]<=phase+1e-8)step=i;return {beat,step,bar:m.bar??0,tick:0,info:m.info};}

// Cache only audio-affecting settings; UI state and master mute are not baked in.
export function bufferKey(s,minutes){
 const common=[minutes,s.mode,s.bpm,s.master,restorePractice(s.practice)];
 const usesSwing=s.mode==='pattern'?s.bars.some(b=>b.subdivision==='shuffle'):s.mode==='basic'&&s.subdivision==='shuffle';
 const mixer=[usesSwing?swingRatio(s.swing):null,s.beatSound,s.subSound,s.beatVolume,s.subVolume,s.beatVolumeMute,s.subVolumeMute,s.reference];
 return JSON.stringify([...common,...(s.mode==='poly'?[s.poly]:s.mode==='pattern'?[...mixer,s.bars]:[...mixer,s.numerator,s.denominator,s.subdivision,s.accents,s.volumes])]);
}
