import test from 'node:test';import assert from 'node:assert/strict';
import {renderBuffered} from '../buffered.js';import {ProgressiveCache,preparationStages,Diagnostics} from '../progressive.js';import {defaults} from '../rhythm.js';
const state={...defaults(),mode:'basic'};
test('progressive prefix PCM is identical to final WAV prefix',async()=>{let partial;const final=await renderBuffered(state,3,{rate:8000,stages:[1],partial:r=>partial=r});assert.equal(partial.duration,1);assert.deepEqual(new Uint8Array(await partial.blob.arrayBuffer()).slice(44),new Uint8Array(await final.blob.arrayBuffer()).slice(44,32044));assert.deepEqual(preparationStages(300),[15,30,60]);});
test('cancel preserves usable prefix and rejects obsolete callbacks',async()=>{let emit,finish;const cache=new ProgressiveCache((s,t,o)=>{emit=o.partial;return new Promise(r=>finish=r);});const job=cache.prepare(state,5);await Promise.resolve();emit({duration:15});cache.cancel();emit({duration:30});finish({duration:300});await assert.rejects(job,/Cancelled/);assert.equal(cache.entry.result.duration,15);cache.invalidate('other');assert.equal(cache.entry,null);});
test('diagnostics bounded and clearable',()=>{const d=new Diagnostics(2);d.add('one');d.add('two');d.add('three');assert.equal(d.lines.length,2);assert.ok(!d.text().includes('one'));d.clear();assert.equal(d.text(),'');});
test('completed progressive cache reused without rendering again',async()=>{
 let renders=0;const cache=new ProgressiveCache(async()=>{renders++;return {duration:300};});
 const a=await cache.prepare(state,5);const b=await cache.prepare({...state,masterMute:true},5);assert.equal(a,b);assert.equal(renders,1);
});
