import test from 'node:test';import assert from 'node:assert/strict';import {timeline,renderBuffered,positionAt,wavHeader} from '../buffered.js';import {defaults} from '../rhythm.js';import {restorePoly,newTrack} from '../poly.js';import {restorePractice} from '../practice.js';import {resizeBar,newBar} from '../pattern.js';
const basic={...defaults(),mode:'basic',practice:restorePractice({})};
test('buffered basic subdivisions and sound selection',()=>{const items=[...timeline({...basic,subdivision:'two'},1)];assert.deepEqual(items.filter(x=>x.event).map(x=>[x.time,x.event.sound]),[[0,'short'],[.25,'wood'],[.5,'short'],[.75,'wood']]);});
test('buffered polymeter dotted eighth, tempo change keeps tick phase',()=>{const s={...basic,mode:'poly',poly:restorePoly({timing:'polymeter',tracks:[newTrack(4),{...newTrack(1,'digital'),denominator:8,modifier:'dotted'}]}),practice:restorePractice({speed:true,start:120,target:60,increment:60,interval:1})};const items=[...timeline(s,4)];const times=items.filter(x=>x.event?.sound==='digital').map(x=>x.time);assert.deepEqual(times.slice(0,7),[0,.375,.75,1.125,1.5,1.875,2.5]);const m=items.filter(x=>x.marker).map(x=>({time:x.time,...x.marker}));assert.equal(positionAt(s,m,2.5).tick,4320);});
test('pattern markers, gap and stop',async()=>{const s={...basic,mode:'pattern',bars:[newBar(),resizeBar(newBar(),7,8,'one')],practice:restorePractice({speed:true,start:120,target:120,interval:2,finish:'Stop',gap:true,on:1,off:1})};const r=await renderBuffered(s,10,{rate:8000});assert.equal(r.duration,3.75);assert.equal(positionAt(s,r.markers,2.5).bar,1);const a=new DataView(await r.blob.arrayBuffer());assert.equal(a.getUint32(40,true),3.75*8000*4);for(let i=44+Math.round(2.1*8000)*4;i<a.byteLength;i+=2)assert.equal(a.getInt16(i,true),0);});
test('WAV stereo, sample length, muted and panned',async()=>{const s={...basic,mode:'poly',poly:restorePoly({tracks:[{...newTrack(1),pan:-100}]})};const r=await renderBuffered(s,1,{rate:8000});const d=new DataView(await r.blob.arrayBuffer());assert.equal(d.getUint16(22,true),2);assert.equal(d.getUint32(24,true),8000);assert.equal(d.byteLength,32044);let peak=0;for(let i=44;i<d.byteLength;i+=4){peak=Math.max(peak,Math.abs(d.getInt16(i,true)));assert.equal(d.getInt16(i+2,true),0);}assert.ok(peak>0);});
test('cancel generation',async()=>{await assert.rejects(renderBuffered(basic,5,{aborted:()=>true}),/Cancelled/);});

import {bufferKey} from '../buffered.js';
test('buffer key excludes UI and master mute, includes all active audio settings',()=>{
 const k=bufferKey(basic,5);
 assert.equal(k,bufferKey({...basic,masterMute:true,focus:true,bars:[newBar()]},5));
 for(const changes of [{bpm:121},{master:81},{subSound:'digital'},{accents:[0,2,2,2]},{volumes:[90,100,100,100]},{practice:restorePractice({random:true})}])assert.notEqual(k,bufferKey({...basic,...changes},5));
 assert.notEqual(k,bufferKey(basic,10));
});
