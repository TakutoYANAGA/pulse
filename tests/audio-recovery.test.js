import test from 'node:test';import assert from 'node:assert/strict';import {Engine} from '../engine.js';import {defaults} from '../rhythm.js';
class Context {
 constructor(){this.state='running';this.currentTime=0;this.sampleRate=8000;}
 createGain(){return {connect(){},gain:{setTargetAtTime(){}}};}
 createBuffer(){return {getChannelData:()=>new Float32Array(1000)};}
 resume(){return Promise.resolve();}
 close(){this.closed=true;this.state='closed';return Promise.resolve();}
}
function engine(){const e=new Engine(()=>defaults(),()=>{},()=>{});e.launch=()=>{e.running=true;};e.resumeTimeout=10;return e;}
test('explicit Play replaces an interrupted audio context and invalidates its buffers',async()=>{
 const previous=globalThis.AudioContext;globalThis.AudioContext=Context;
 try{const e=engine();await e.ready();const old=e.ctx, buffers=e.buffers;old.state='interrupted';await e.start();assert.ok(e.running);assert.notEqual(e.ctx,old);assert.notEqual(e.buffers,buffers);assert.ok(old.closed);assert.equal(old.onstatechange,null);}finally{globalThis.AudioContext=previous;}
});
test('stalled resume releases pending and next Play rebuilds audio',async()=>{
 const previous=globalThis.AudioContext;globalThis.AudioContext=Context;
 try{const e=engine();await e.ready();const old=e.ctx;old.resume=()=>new Promise(()=>{});await e.start();assert.equal(e.pending,false);assert.equal(e.running,false);assert.equal(e.recoveryNeeded,true);await e.start();assert.ok(e.running);assert.notEqual(e.ctx,old);}finally{globalThis.AudioContext=previous;}
});
test('idle background transition marks existing context for recovery on next gesture',async()=>{
 const previous=globalThis.AudioContext;globalThis.AudioContext=Context;
 try{const e=engine();await e.ready();const old=e.ctx;e.setHidden(true);e.setHidden(false);await e.start();assert.ok(e.running);assert.notEqual(e.ctx,old);}finally{globalThis.AudioContext=previous;}
});
