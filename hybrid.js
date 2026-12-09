import {bufferKey,positionAt} from './buffered.js';
import {Engine} from './engine.js';
import {ProgressiveCache,Diagnostics} from './progressive.js';
import {beatDuration} from './rhythm.js';
import {commonTicks,trackTicks,PPQ} from './poly.js';
import {restorePractice,playbackSession} from './practice.js';

// Map between an absolute musical transport and a prepared media timeline.
// Rebase repeating rhythms so the full session is available even after long Live use.
export function bufferPoint(state,result,point){
 if(!point||!result?.markers?.length)return null;
 const p=restorePractice(state.practice),repeat=!p.speed&&!p.gap;
 let unit=point.unit,tick=point.tick,unitOffset=0,tickOffset=0;
 if(repeat){
  if(state.mode==='poly'){
   const cycle=commonTicks(state.poly),length=trackTicks(state.poly,state.poly.base);
   const wrapped=((tick%cycle)+cycle)%cycle;
   tickOffset=tick-wrapped;tick=wrapped;unit=Math.floor(tick/length+1e-9);
  }else unit=state.mode==='pattern'?point.bar:0;
  unitOffset=point.unit-unit;
 }
 const m=result.markers[unit];if(!m)return null;
 let time;
 if(state.mode==='poly')time=m.time+(tick-m.tick)*60/(m.info.bpm*PPQ);
 else{
  if(state.mode==='pattern'&&m.bar!==point.bar)return null;
  const denominator=state.mode==='pattern'?state.bars[m.bar].denominator:state.denominator;
  time=m.time+point.beatFloat*beatDuration({...state,bpm:m.info.bpm,denominator});
 }
 if(!Number.isFinite(time)||time<0||time>=result.duration-.02)return null;
 return {time,unitOffset,tickOffset};
}
export function livePoint(state,result,time,offset={unitOffset:0,tickOffset:0}){
 const markers=result?.markers??[];if(!markers.length||!Number.isFinite(time)||time<0||time>=result.duration)return null;
 let lo=0,hi=markers.length;while(lo+1<hi){const mid=(lo+hi)>>1;if(markers[mid].time<=time)lo=mid;else hi=mid;}
 const m=markers[lo],elapsed=Math.max(0,time-m.time),unit=lo+(offset.unitOffset??0);
 if(state.mode==='poly')return {unit,tick:m.tick+elapsed*m.info.bpm*PPQ/60+(offset.tickOffset??0)};
 const b=state.mode==='pattern'?state.bars[m.bar]:null;
 return {unit,bar:m.bar??0,beatFloat:elapsed/beatDuration({...state,bpm:m.info.bpm,denominator:b?.denominator??state.denominator})};
}

// A single audible engine at a time. A short silent PCM clip is used only during
// a user gesture to attempt media authorization. Policy may still reject handoff.
export class HybridPlayback {
 constructor(getState,position,status,settings){
  this.getState=getState;this.position=position;this.status=status;this.settings=settings;this.live=new Engine(getState,position,status);this.phase='idle';this.cache=new ProgressiveCache();this.diagnostics=new Diagnostics();this.loading=null;this.recycled=null;this.queuedEntry=null;this.transition=null;this.standby=null;this.handoffOffset=null;this.preferredMedia=null;this.priming=null;
  this.live.status=message=>{if(/interrupt|error|blocked/i.test(message))this.log('Live status',message);if(!this.isHybrid){this.status(message);return;}if(!this.transition&&this.phase==='idle'){this.status(this.live.running?`Live · ${message}`:message);this.notifyHybrid();}};
  this.live.onDiagnostic=(event,detail)=>this.log(event,detail);
  this.live.onTempo=bpm=>{if(!this.isHybrid||(!this.transition&&this.phase==='idle'))this.onTempo?.(bpm);};
  this.live.position=(...p)=>{if(!this.isHybrid||(!this.transition&&this.phase==='idle'))this.position(...p);};
 }
 get isHybrid(){return this.settings().mode==='hybrid';}
 get buffered(){return this.phase!=='idle';}
 get running(){return this.live.running||this.phase==='playing';}
 get pending(){return this.live.pending||!!this.transition;}
 get locked(){return this.buffered||!!this.transition;}
 restartMeasure(){if(!this.buffered)this.live.restartMeasure();}
 preview(sound){if(!this.buffered)return this.live.preview(sound);}
 disposeAudio(a,url){if(a){a.onended=a.onerror=a.onpause=a.onplay=null;a.pause();a.removeAttribute('src');a.load();}if(url)URL.revokeObjectURL(url);}
 currentKey(){return bufferKey(this.getState(),this.settings().minutes);}
 emitUpdate(message,show,label='Use background audio now'){
  const signature=JSON.stringify([message,show,label]);if(signature===this.updateSignature)return;this.updateSignature=signature;this.onUpdate?.(message,show,label);
 }
 notifyHybrid(message=null){
  if(!this.isHybrid)return;
  if(this.transition){this.emitUpdate(message??'Switching playback engine…',false);return;}
  if(this.phase==='playing'||this.phase==='paused'){
   this.emitUpdate(message??'Background audio · Return to Live to edit',!this.hidden,'Return to Live');return;
  }
  const ready=this.standby?.entry.key===this.currentKey()&&this.standby.audio.readyState>=3;
  this.emitUpdate(message??(ready&&this.standby.entry.complete?'Background audio ready':'Preparing background audio…'),!!(ready&&this.standby.entry.complete&&this.live.running&&!this.hidden),'Use background audio now');
 }
 log(event,detail=''){this.diagnostics.add(event,detail);this.onDiagnostics?.(this.diagnostics.text());}
 release(s){if(!s)return;const a=s.audio;a.oncanplay=a.onloadedmetadata=a.onwaiting=a.onstalled=a.onplaying=null;this.disposeAudio(a,s.url);if(!this.recycled||a===this.preferredMedia)this.recycled=a;}
 disposeStandby(){this.cancelPrime();this.queuedEntry=null;const s=this.standby,l=this.loading;this.standby=null;this.loading=null;this.release(s);this.release(l);}
 settingsChanged(){
  if(!this.isHybrid){this.disposeStandby();this.cache.invalidate(null);this.updateSignature=null;return;}
  if(this.locked)return;
  const key=this.currentKey();this.cache.invalidate(key);
  if((this.standby&&this.standby.entry.key!==key)||(this.loading&&this.loading.entry.key!==key))this.disposeStandby();this.notifyHybrid();
 }
 stage(entry){
  if(!this.isHybrid||this.hidden||this.locked||entry.key!==this.currentKey())return;
  if([this.standby,this.loading].some(s=>s?.entry.key===entry.key&&s.entry.result.duration>=entry.result.duration))return;
  if(this.priming||this.loading){this.queuedEntry=entry;return;}
  // After a gesture, retain the authorized element identity even across longer WAV stages.
  if(this.standby?.audio===this.preferredMedia){const old=this.standby;this.standby=null;this.release(old);}
  const audio=this.preferredMedia??this.recycled??new Audio();this.recycled=null;const url=URL.createObjectURL(entry.result.blob),s={entry,audio,url};this.loading=s;
  this.log('Media loading',`${entry.result.duration}s; preferred=${audio===this.preferredMedia}`);
  const ready=()=>{if(this.loading!==s||audio.readyState<3)return;this.loading=null;const old=this.standby;this.standby=s;this.release(old);this.log('Media canplay',`${entry.result.duration}s / readyState=${audio.readyState}`);this.notifyHybrid();const next=this.queuedEntry;this.queuedEntry=null;if(next)this.stage(next);};
  audio.oncanplay=ready;audio.onloadedmetadata=()=>this.log('Media metadata',`${audio.duration}s`);audio.onerror=()=>{if(this.loading===s){this.loading=null;this.log('Media preload error',String(audio.error?.code??''));this.release(s);this.notifyHybrid();}};
  audio.preload='auto';audio.src=url;audio.load();ready();this.notifyHybrid();
 }
 async prewarm(){
  if(!this.isHybrid)return;
  if(this.hidden||this.locked)return;
  try{await this.cache.prepare(this.getState(),this.settings().minutes,(e,source)=>{if(source==='render')this.log('WAV generated',`${e.result.duration}s`);else if(this.standby?.entry!==e&&this.loading?.entry!==e)this.log('WAV cache hit',`${e.result.duration}s`);this.stage(e);});}
  catch(e){if(e.message!=='Cancelled'&&this.isHybrid&&!this.hidden){this.log('Render error',e.message);this.notifyHybrid(this.standby?'Background audio ready · extension failed':'Background audio unavailable');}}
 }
 // Called synchronously from the Play gesture, before any await. Silent PCM has
 // an audio track but no audible signal; muted autoplay alone does not test permission.
 primeMedia(){
  if(this.priming||this.hidden||this.locked)return;
  if(this.preferredMedia&&this.authorized){this.log('Media gesture','Reusing previously primed element');return;}
  const entry=this.standby?.entry??this.loading?.entry??this.cache.entry;
  const audio=this.standby?.audio??this.loading?.audio??this.preferredMedia??this.recycled??new Audio();
  const old=this.standby,l=this.loading;this.standby=null;this.loading=null;this.release(old);this.release(l);
  this.preferredMedia=audio;this.recycled=null;
  const bytes=new Uint8Array(44+800*2),v=new DataView(bytes.buffer);
  for(const [i,x] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])for(let j=0;j<x.length;j++)bytes[i+j]=x.charCodeAt(j);
  v.setUint32(4,bytes.length-8,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);v.setUint32(40,1600,true);
  const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'})),p={audio,url,entry};this.priming=p;
  const finish=(ok,detail)=>{if(this.priming!==p)return;clearTimeout(p.timeout);this.priming=null;this.authorized=ok;this.log(ok?'Media prime resolved':'Media prime failed',detail);this.release({audio,url});const next=this.queuedEntry??this.cache.entry??entry;this.queuedEntry=null;if(next&&!this.hidden)this.stage(next);this.notifyHybrid();};
  this.log('Media prime requested',`activation=${globalThis.navigator?.userActivation?.isActive??'unknown'}`);
  try{playbackSession();audio.muted=false;audio.src=url;audio.preload='auto';audio.load();const play=audio.play();p.timeout=setTimeout(()=>finish(false,'Timeout'),1500);Promise.resolve(play).then(()=>finish(true,'Silent PCM started'),e=>finish(false,`${e.name}: ${e.message}`));}catch(e){finish(false,`${e.name}: ${e.message}`);}
 }
 cancelPrime(){const p=this.priming;if(!p)return;this.priming=null;clearTimeout(p.timeout);this.release(p);this.log('Media prime cancelled');}
 async start(){
  if(!this.isHybrid)return this.live.start();
  if(this.pending||this.running)return;
  if(this.phase==='paused')return this.resumeLive(true);
  if(this.phase!=='idle')return;
  this.primeMedia();const started=this.live.start();void this.prewarm();await started;
 }
 silenceLive(){const g=this.live.master?.gain,c=this.live.ctx;if(g&&c){g.cancelScheduledValues(c.currentTime);g.setValueAtTime(0,c.currentTime);}}
 updateMaster(){
  if(!this.isHybrid)return this.live.updateMaster();
  if(this.transition?.direction==='buffer'&&!this.audio?.paused)this.silenceLive();else this.live.updateMaster();
  if(this.audio)this.audio.muted=this.getState().masterMute;
  if(this.standby)this.standby.audio.muted=this.getState().masterMute;
 }
 async applyCandidate(){if(!this.isHybrid)return;if(this.phase==='playing'||this.phase==='paused')return this.resumeLive(true);return this.switchToBuffer(true);}
 async switchToBuffer(manual=false){
  if(!this.isHybrid||!this.live.running||this.transition||this.phase!=='idle')return;
  const standby=this.standby,point=this.live.transportPoint();
  const mapped=standby?.entry.key===this.currentKey()&&standby.audio.readyState>=3?bufferPoint(standby.entry.snapshot,standby.entry.result,point):null;
  if(!mapped){this.log('Handoff unavailable',`readyState=${standby?.audio.readyState??0}; position=${JSON.stringify(point)}`);this.notifyHybrid('Background audio not ready for this position · Live continues if supported');return;}
  const {entry,audio,url}=standby,t={direction:'buffer',manual,point};this.transition=t;this.standby=null;
  this.audio=audio;this.url=url;this.result=entry.result;this.snapshot=entry.snapshot;this.handoffOffset=mapped;this.phase='starting';this.log('Handoff requested',`manual=${manual}; seek=${mapped.time.toFixed(3)}; readyState=${audio.readyState}; primed=${!!this.authorized}; activation=${globalThis.navigator?.userActivation?.isActive??"unknown"}`);audio.oncanplay=audio.onloadedmetadata=null;audio.onwaiting=()=>this.log('Media waiting');audio.onstalled=()=>this.log('Media stalled');audio.onplaying=()=>{if(this.transition===t){this.silenceLive();this.log('Media playing');}};
  // Do not wait for a promise before requesting audible media: JS can be suspended
  // immediately after visibilitychange. Silence Live only once media starts.
  this.status('Switching to background audio…');this.notifyHybrid();
  try{
   playbackSession();audio.currentTime=mapped.time;audio.muted=this.getState().masterMute;
   const started=audio.play();
   await Promise.race([started,new Promise((_,reject)=>{t.timeout=setTimeout(()=>reject(Error('Playback timeout')),4000);})]);
   if(this.transition!==t)return;
   if(audio.paused)throw Error('Media interrupted');
   clearTimeout(t.timeout);
   this.log('Media play resolved',`paused=${audio.paused}; time=${audio.currentTime}`);this.live.stop();this.phase='playing';this.transition=null;this.bindHybridAudio(audio);
   this.status('Buffered · background playback');this.notifyHybrid();if(!this.hidden)this.draw();
   // If the page returned before the automatic handoff completed, restore Live.
   if(!manual&&!this.hidden)void this.resumeLive();
  }catch(e){
   if(this.transition!==t)return;clearTimeout(t.timeout);this.log('Handoff failed',`${e.name}: ${e.message}; live=${this.live.running}; media=${audio.readyState}`);
   if(e.name==='NotAllowedError')this.authorized=false;this.release({audio,url});this.audio=null;this.url=null;this.result=null;this.snapshot=null;this.handoffOffset=null;this.phase='idle';this.transition=null;
   this.live.updateMaster();
   if(this.live.running)this.status('Live · background switch blocked');
   else this.status('Background switch blocked · press Play');
   this.notifyHybrid('Automatic media start blocked · tap background audio before leaving');
   if(!this.hidden)void this.prewarm();
  }
 }
 bindHybridAudio(a){
  a.onended=()=>{if(this.audio===a){this.log('Media ended');this.stop('Background session complete');}};
  a.onerror=()=>{if(this.audio===a){this.log('Media error',String(a.error?.code??''));this.stop('Media playback failed');}};
  a.onpause=()=>{if(this.audio!==a||this.transition||this.phase!=='playing'||a.ended)return;this.log('Media paused',`time=${a.currentTime}`);this.phase='paused';cancelAnimationFrame(this.frame);this.status('Paused · press Play to resume Live');this.notifyHybrid();};
  a.onplay=()=>{if(this.audio!==a||this.transition)return;this.phase='playing';this.status('Buffered · background playback');this.notifyHybrid();if(!this.hidden)this.draw();};
 }
 async resumeLive(manual=false){
  if(!this.isHybrid||this.transition||this.hidden||!(this.phase==='playing'||(manual&&this.phase==='paused')))return;
  const a=this.audio,t={direction:'live'},oldPhase=this.phase;this.transition=t;this.status('Returning to Live…');this.notifyHybrid();
  try{
   // Leave the current media playing while the AudioContext is being resumed.
   await Promise.race([this.live.ready(manual),new Promise((_,reject)=>{t.timeout=setTimeout(()=>reject(Error('Audio resume timeout')),4000);})]);
   if(this.transition!==t)return;clearTimeout(t.timeout);
   if(this.hidden)throw Error('Page hidden');
   const point=livePoint(this.snapshot,this.result,a.currentTime,this.handoffOffset);
   if(!point){this.stop('Background session complete');return;}
   cancelAnimationFrame(this.frame);this.release({audio:a,url:this.url});this.audio=null;this.url=null;this.result=null;this.snapshot=null;this.handoffOffset=null;this.lastMessage=null;this.phase='idle';this.transition=null;
   this.live.hidden=false;this.live.launch(point);this.notifyHybrid();void this.prewarm();
  }catch(e){
   if(this.transition!==t)return;clearTimeout(t.timeout);this.transition=null;
   this.log('Live resume failed',`${e.name}: ${e.message}`);this.phase=a.paused?'paused':oldPhase;
   this.status(a.paused?'Audio interrupted · tap Return to Live':'Buffered · Live resume blocked');
   this.notifyHybrid('Tap Return to Live to restore editing');if(!a.paused&&!this.hidden)this.draw();
  }
 }
 setHidden(hidden){
  if(!this.isHybrid)return this.live.setHidden(hidden);
  const was=this.hidden;this.log('Visibility',hidden?'hidden':'visible');this.hidden=hidden;this.live.hidden=hidden;
  if(hidden){
   if(!this.live.running)this.live.recoveryNeeded=true;
   this.cancelPrime();this.queuedEntry=null;
   if(this.loading){const old=this.loading;this.loading=null;this.release(old);}
   cancelAnimationFrame(this.frame);this.cache.cancel();
   if(this.transition?.direction==='live'){const t=this.transition;clearTimeout(t.timeout);this.transition=null;this.phase=this.audio?.paused?'paused':'playing';this.status(this.phase==='playing'?'Buffered · background playback':'Paused · press Play to resume Live');this.notifyHybrid();return;}
   if(this.phase==='idle'&&this.live.running)void this.switchToBuffer(false);
   else if(this.phase==='idle'&&this.live.pending)this.live.stop('Start interrupted · press Play');
  }else{
   if(this.phase==='playing'&&was&&!this.transition)void this.resumeLive();
   else if(this.phase==='idle'&&!this.transition){this.live.setHidden(false);void this.prewarm();}
   else if(this.phase==='playing')this.draw();
   this.notifyHybrid();
  }
 }
 draw(){if(!this.isHybrid||this.hidden||this.transition||this.phase!=='playing')return;cancelAnimationFrame(this.frame);const t=this.audio.currentTime,p=positionAt(this.snapshot,this.result.markers,t);this.position(p.beat,p.step,p.bar,p.tick);if(this.snapshot.practice.speed&&p.info)this.onTempo?.(p.info.bpm);const format=x=>`${Math.floor(x/60)}:${String(Math.floor(x%60)).padStart(2,'0')}`;const msg=`Buffered · ${format(t)} / ${format(this.result.duration)}${p.info?` · ${p.info.bpm} BPM${p.info.gap?' · Gap':''}`:''}`;if(msg!==this.lastMessage){this.lastMessage=msg;this.status(msg);}this.frame=requestAnimationFrame(()=>this.draw());}
 stop(message='Ready'){
  if(!this.isHybrid)return this.live.stop(message);
  this.cancelPrime();const t=this.transition;this.transition=null;if(t)clearTimeout(t.timeout);this.cache.cancel();
  const a=this.audio,url=this.url;this.audio=null;this.url=null;this.result=null;this.snapshot=null;this.handoffOffset=null;this.lastMessage=null;this.phase='idle';
  cancelAnimationFrame(this.frame);if(a)this.release({audio:a,url});this.live.stop(message);this.notifyHybrid();if(!this.hidden)void this.prewarm();
 }
}
