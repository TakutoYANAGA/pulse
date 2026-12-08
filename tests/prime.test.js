import test from 'node:test';import assert from 'node:assert/strict';
import {HybridPlayback} from '../hybrid.js';import {defaults} from '../rhythm.js';
class FakeAudio {
 constructor(){this.readyState=0;this.paused=true;this.calls=0;}
 load(){this.readyState=this.src?4:0;}
 removeAttribute(){this.src='';}
 pause(){this.paused=true;}
 play(){this.calls++;this.paused=false;return Promise.resolve();}
}
const flush=()=>new Promise(r=>setImmediate(r));
test('gesture prime uses same element for cached WAV and longer stages',async()=>{
 const old=globalThis.Audio;globalThis.Audio=FakeAudio;
 try{
 const h=new HybridPlayback(()=>({...defaults(),mode:'basic'}),()=>{},()=>{},()=>({mode:'hybrid',minutes:5}));
 const entry=duration=>({key:h.currentKey(),snapshot:{...defaults(),mode:'basic'},result:{duration,blob:new Blob(['wav'])},complete:duration===300});
 h.stage(entry(15));const a=h.standby.audio;
 h.cache.entry=entry(15);h.primeMedia();assert.equal(a.calls,1);assert.equal(a.muted,false);
 await flush();assert.equal(h.authorized,true);assert.equal(h.standby.audio,a);assert.equal(a.paused,true);
 h.stage(entry(300));assert.equal(h.standby.audio,a);assert.equal(h.standby.entry.result.duration,300);
 h.primeMedia();assert.equal(a.calls,1);h.disposeStandby();
 }finally{globalThis.Audio=old;}
});
test('cancelled prime cannot restore a stale standby',async()=>{
 const old=globalThis.Audio;globalThis.Audio=FakeAudio;
 try{const h=new HybridPlayback(()=>({...defaults(),mode:'basic'}),()=>{},()=>{},()=>({mode:'hybrid',minutes:5}));h.primeMedia();h.cancelPrime();await flush();assert.equal(h.priming,null);assert.equal(h.standby,null);assert.notEqual(h.authorized,true);}
 finally{globalThis.Audio=old;}
});

test('manual background button waits for completed target media, not partial stages',()=>{
 const old=globalThis.Audio;globalThis.Audio=FakeAudio;
 try{
  const h=new HybridPlayback(()=>({...defaults(),mode:'basic'}),()=>{},()=>{},()=>({mode:'hybrid',minutes:5}));
  const updates=[];h.onUpdate=(message,show,label)=>updates.push({message,show,label});
  h.live.running=true;
  const entry=duration=>({key:h.currentKey(),snapshot:{...defaults(),mode:'basic'},result:{duration,blob:new Blob(['wav'])},complete:duration===300});
  for(const duration of [15,30,60]){h.stage(entry(duration));assert.equal(h.standby.entry.result.duration,duration);assert.equal(updates.at(-1).show,false);}
  h.stage(entry(300));assert.equal(updates.at(-1).show,true);assert.equal(updates.at(-1).label,'Use background audio now');
  h.hidden=true;h.notifyHybrid();assert.equal(updates.at(-1).show,false);
  h.hidden=false;h.live.running=false;h.notifyHybrid();assert.equal(updates.at(-1).show,false);
  h.disposeStandby();
 }finally{globalThis.Audio=old;}
});
test('partial stages emit one stable preparation status',()=>{
 const old=globalThis.Audio;globalThis.Audio=FakeAudio;
 try{
  const h=new HybridPlayback(()=>({...defaults(),mode:'basic'}),()=>{},()=>{},()=>({mode:'hybrid',minutes:5}));
  const updates=[];h.onUpdate=(...args)=>updates.push(args);h.live.running=true;
  h.notifyHybrid();
  for(const duration of [15,30,60,300])h.stage({key:h.currentKey(),snapshot:defaults(),result:{duration,blob:new Blob(['wav'])},complete:duration===300});
  assert.deepEqual(updates.map(x=>x.slice(0,2)),[['Preparing background audio…',false],['Background audio ready',true]]);
  h.notifyHybrid();assert.equal(updates.length,2);h.disposeStandby();
 }finally{globalThis.Audio=old;}
});
test('Live mode delegates without generating a background buffer',async()=>{
 const h=new HybridPlayback(()=>defaults(),()=>{},()=>{},()=>({mode:'live',minutes:5}));let calls=[];
 h.live.start=()=>calls.push('start');h.live.stop=()=>calls.push('stop');h.live.setHidden=x=>calls.push(x);
 h.cache.render=()=>{throw Error('Unexpected render');};await h.prewarm();await h.start();h.setHidden(true);h.stop();assert.deepEqual(calls,['start',true,'stop']);
});
