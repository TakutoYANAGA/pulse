import test from 'node:test';
import assert from 'node:assert/strict';
import {alignmentGuides,normalizeAlignmentGuides,newTrack,restorePoly,PolyCursor,trackTicks,polyEvent} from '../poly.js';
import {translate} from '../i18n.js';
import {snapshot} from '../presets.js';
import {defaults} from '../rhythm.js';
const poly=(...counts)=>({...restorePoly(),tracks:counts.map(n=>newTrack(n))});
test('3:4 only shares the cycle head',()=>{
 assert.deepEqual(alignmentGuides(poly(3,4),'all'),[{fraction:0,tracks:[0,1],full:true}]);
});
test('4:5:20 connects only participating rings at eight angles',()=>{
 const p=poly(4,5,20),all=alignmentGuides(p,'all');
 assert.equal(all.length,8); // 4 + 5 - 1 shared positions
 assert.deepEqual(all.map(g=>Math.round(g.fraction*20)),[0,4,5,8,10,12,15,16]);
 assert.deepEqual(all[1].tracks,[1,2]);assert.deepEqual(all[2].tracks,[0,2]);
 assert.deepEqual(alignmentGuides(p),[{fraction:0,tracks:[0,1,2],full:true}]);
});
test('phase rotates alignment, including wrap to the head',()=>{
 const p=poly(3,4);p.tracks[1].phase=30;
 assert.deepEqual(alignmentGuides(p,'all').map(g=>Math.round(g.fraction*12)),[4]);
 p.tracks[1].phase=90;assert.equal(alignmentGuides(p,'all')[0].fraction,0);
 p.tracks[1].phase=1;assert.deepEqual(alignmentGuides(p,'all'),[]);
});
test('muted cells, zero gains, and mixer solo mask exclude silent pulses',()=>{
 const p=poly(4,5,20);p.tracks[0].cells[0].level=0;
 assert.deepEqual(alignmentGuides(p,'all')[0].tracks,[1,2]);
 assert.deepEqual(alignmentGuides(p),[]);
 p.tracks[0].cells[1].volume=0;
 assert.ok(!alignmentGuides(p,'all').some(g=>g.fraction===.25));
 p.tracks[1].volume=0;assert.ok(alignmentGuides(p,'all').every(g=>g.tracks.join()==='0,2'));
 p.tracks[2].solo=true;assert.deepEqual(alignmentGuides(p,'all'),[]);
 p.tracks[0].solo=true;assert.equal(alignmentGuides(p,'all').length,2);
 p.tracks[0].solo=false;p.tracks[0].mute=true;assert.deepEqual(alignmentGuides(p,'all'),[]);
});
test('alignment matches scheduled audible events in shared cycle',()=>{
 for(const counts of [[7,21],[4,5,20],[32,16,8,4],[29,31,23]]){
  const p=poly(...counts);p.tracks[1].phase=45;
  const c=new PolyCursor(p),actual=[],period=trackTicks(p,0);
  while(c.peek()<period-1e-7){const e=c.pop(),tracks=e.events.filter(s=>polyEvent(p,s).gain>0).map(s=>s.track).sort((a,b)=>a-b);if(tracks.length>=2)actual.push({fraction:e.tick/period,tracks,full:tracks.length===counts.length});}
  assert.deepEqual(alignmentGuides(p,'all'),actual);
 }
});
test('guides are disabled in Polymeter, Off, and single-track cases',()=>{
 const p=poly(4,4);assert.deepEqual(alignmentGuides(p,'off'),[]);p.timing='polymeter';assert.deepEqual(alignmentGuides(p,'all'),[]);assert.deepEqual(alignmentGuides(poly(4),'all'),[]);
});
test('display preference defaults and localization',()=>{
 assert.equal(normalizeAlignmentGuides(undefined),'full');assert.equal(normalizeAlignmentGuides('all'),'all');assert.equal(normalizeAlignmentGuides('invalid'),'full');
 for(const s of ['Alignment guides','Full only','All overlaps'])assert.equal(translate(translate(s,'ja'),'en'),s);
 assert.ok(!Object.hasOwn(snapshot({...defaults(),alignmentMode:'all'}),'alignmentMode'));
});


test('Focus does not hide the alignment guide layer',async()=>{
 const {readFile}=await import('node:fs/promises');
 const css=await readFile(new URL('../style.css',import.meta.url),'utf8');
 assert.doesNotMatch(css,/\.focused\s+\.alignment-guides\s*\{[^}]*display\s*:\s*none/);
 assert.match(css,/\.alignment-guides\s*\{[^}]*pointer-events\s*:\s*none/);
});
