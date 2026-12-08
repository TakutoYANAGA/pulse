import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../engine.js';
import {defaults} from '../rhythm.js';
import {restorePoly,newTrack} from '../poly.js';
import {restorePractice} from '../practice.js';
import {timeline,positionAt} from '../buffered.js';
test('polymeter reports audible trainer tempo at reference cycle boundary, without changing saved BPM',()=>{
 const s={...defaults(),mode:'poly',bpm:120,poly:restorePoly({timing:'polymeter',tracks:[newTrack(5),newTrack(7)]}),practice:restorePractice({speed:true,start:100,target:110,increment:10,interval:1})};
 const e=new Engine(()=>s,()=>{},()=>{});e.ctx={currentTime:0};e.running=true;e.reset();e.voice=()=>{};const changes=[];e.onTempo=bpm=>changes.push([e.ctx.currentTime,bpm]);
 for(let i=0;i<=170;i++){e.ctx.currentTime=i/50;e.tick();e.paintLatest();}
 assert.deepEqual(changes.map(x=>x[1]),[100,110]);assert.ok(changes[1][0]>=3.04&&changes[1][0]<=3.06);assert.equal(s.bpm,120);e.stop();
});
import {HybridPlayback} from '../hybrid.js';
test('hybrid forwards live and buffered trainer BPM from active timeline',()=>{
 const s={...defaults(),mode:'poly',bpm:120,poly:restorePoly({timing:'polymeter',tracks:[newTrack(5),newTrack(7)]}),practice:restorePractice({speed:true,start:100,target:110,increment:10,interval:1})};
 const h=new HybridPlayback(()=>s,()=>{},()=>{},()=>({mode:'hybrid',minutes:5}));const changes=[];h.onTempo=bpm=>changes.push(bpm);h.live.onTempo(100);
 h.phase='playing';h.snapshot=s;h.result={duration:10,markers:[...timeline(s,10)].filter(x=>x.marker).map(x=>({time:x.time,...x.marker}))};h.audio={currentTime:3.01};
 const raf=globalThis.requestAnimationFrame,caf=globalThis.cancelAnimationFrame;globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
 try{h.draw();h.live.onTempo(100);assert.deepEqual(changes,[100,110]);assert.equal(s.bpm,120);}finally{globalThis.requestAnimationFrame=raf;globalThis.cancelAnimationFrame=caf;}
});
