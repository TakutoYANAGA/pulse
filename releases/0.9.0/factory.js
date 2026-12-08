import {defaults} from './rhythm.js';
import {restoreBars,resizeBar} from './pattern.js';
import {restorePoly,newTrack} from './poly.js';
import {restorePractice} from './practice.js';
import {validateState,uniqueName,uuid} from './presets.js';
const base=()=>({...defaults(),mode:'basic',bars:restoreBars(),poly:restorePoly(),practice:restorePractice()});
const bar=(levels,denominator=8)=>{const b=resizeBar({steps:[]},levels.length,denominator,'one');levels.forEach((level,i)=>b.steps[i][0].level=level);return b;};
const sync=()=>{const b=resizeBar({steps:[]},4,4,'four');const levels=[[3,0,0,2],[0,0,2,0],[0,2,0,0],[2,0,2,0]];b.steps.forEach((r,i)=>r.forEach((c,j)=>c.level=levels[i][j]));return b;};
const poly=(a,b,timing='polyrhythm',phase=0)=>({timing,base:0,tracks:[newTrack(a,'digital'),{...newTrack(b,'rim'),phase}]});
const entries=[
 ['standard','Basic','Standard 4/4','標準 4/4','Quarter notes','4分音符',{}],
 ['sixteenth','Basic','16th Note Practice','16分音符の練習','Sixteenth notes','16分音符',{bpm:90,subdivision:'four'}],
 ['shuffle','Basic','Triplet Shuffle','三連シャッフル','Swing 66.7%','Swing 66.7%',{bpm:100,subdivision:'shuffle'}],
 ['heavy-swing','Basic','Heavy Swing','強いSwing','Swing 75%','Swing 75%',{bpm:100,subdivision:'shuffle',swing:75}],
 ['odd-7','Pattern','Odd Meter 7/8','変拍子 7/8','2 + 2 + 3','2 + 2 + 3',{mode:'pattern',bpm:100,bars:[bar([3,2,3,2,3,2,2])]}],
 ['odd-5','Pattern','Odd Meter 5/4','変拍子 5/4','3 + 2','3 + 2',{mode:'pattern',bpm:100,bars:[bar([3,2,2,3,2],4)]}],
 ['alternating','Pattern','Alternating Meters','交互変拍子','4/4 → 7/8','4/4 → 7/8',{mode:'pattern',bpm:100,bars:[bar([3,2,2,2],4),bar([3,2,3,2,3,2,2])]}],
 ['syncopation','Pattern','Syncopation','シンコペーション','Sixteenth-note accents and rests','16分音符のアクセントと休符',{mode:'pattern',bpm:90,bars:[sync()]}],
 ['3-over-4','Poly','3 against 4','3 対 4','Polyrhythm','ポリリズム',{mode:'poly',bpm:100,poly:poly(4,3)}],
 ['5-over-4','Poly','5 against 4','5 対 4','Polyrhythm','ポリリズム',{mode:'poly',bpm:100,poly:poly(4,5)}],
 ['5-over-7','Poly','5 against 7','5 対 7','Polymeter','ポリメーター',{mode:'poly',bpm:100,poly:poly(5,7,'polymeter')}],
 ['phase','Poly','Displaced Accent','ずれたアクセント','90° phase shift','90°の位相差',{mode:'poly',bpm:100,poly:poly(4,4,'polyrhythm',90)}],
 ['speed','Practice','Speed Builder','テンポアップ練習','80 → 140 BPM · +5 every 8 bars','80 → 140 BPM · 8小節ごとに+5',{bpm:80,practice:restorePractice({speed:true,start:80,target:140,increment:5,interval:8})}],
 ['gap','Practice','Internal Clock','体内リズム','2 bars on / 2 bars off','2小節発音 / 2小節無音',{bpm:100,practice:restorePractice({gap:true,on:2,off:2})}],
 ['random','Practice','Time Stability','テンポ安定練習','Random Mute · 25%','Random Mute · 25%',{bpm:100,practice:restorePractice({random:true,probability:25})}]
];
const data=entries.map(([id,group,en,ja,descEn,descJa,patch])=>({id,group,en,ja,descEn,descJa,state:validateState({...base(),...patch})}));
export const factoryGroups=['Basic','Pattern','Poly','Practice'];
// Return independent copies: callers cannot modify the embedded originals.
export function factoryPresets(locale='en'){return data.map(p=>({id:p.id,group:p.group,name:locale==='ja'?p.ja:p.en,description:locale==='ja'?p.descJa:p.descEn,state:validateState(p.state)}));}
export function copyFactory(p,library,folder){return {id:uuid(),name:uniqueName(library,p.name,folder),folder,favorite:false,lastUsed:null,state:validateState(p.state)};}
