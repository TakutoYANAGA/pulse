export const PPQ=960;
export const notes=[2,4,8,16,32];
export const modifiers=['straight','dotted','triplet'];
export const colors=['#6bd6ba','#85adff','#e6b46e','#dc91ca'];
const num=(v,lo,hi,def)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):def;
export function newTrack(count=4,sound='short'){return {denominator:4,modifier:'straight',sound,volume:80,pan:0,phase:0,mute:false,solo:false,cells:Array.from({length:count},(_,i)=>({level:i?2:3,volume:100}))};}
export function restorePoly(p){const tracks=Array.isArray(p?.tracks)&&p.tracks.length?p.tracks.slice(0,4).map(t=>{t=t??{};const n=Array.isArray(t.cells)?Math.max(1,Math.min(32,t.cells.length)):4;const r=newTrack(n);return {...r,denominator:notes.includes(t.denominator)?t.denominator:4,modifier:modifiers.includes(t.modifier)?t.modifier:'straight',sound:['short','wood','beep','rim','digital','cowbell'].includes(t.sound)?t.sound:r.sound,volume:num(t.volume,0,100,80),pan:num(t.pan,-100,100,0),phase:num(t.phase,0,359,0),mute:t.mute===true,solo:t.solo===true&&t.mute!==true,cells:r.cells.map((c,i)=>({level:Math.round(num(t.cells?.[i]?.level,0,3,c.level)),volume:num(t.cells?.[i]?.volume,0,100,100)}))};}):[newTrack(),newTrack(3,'rim')];return {timing:p?.timing==='polymeter'?'polymeter':'polyrhythm',base:Math.round(num(p?.base,0,tracks.length-1,0)),tracks};}
export function toggleTrackMix(t,key){if(key!=='mute'&&key!=='solo')throw new RangeError('Invalid track mix control');t[key]=!t[key];if(t[key])t[key==='mute'?'solo':'mute']=false;}
export function pulseTicks(t){return PPQ*4/t.denominator*(t.modifier==='dotted'?1.5:t.modifier==='triplet'?2/3:1);}
export function trackTicks(p,i){return p.timing==='polymeter'?p.tracks[i].cells.length*pulseTicks(p.tracks[i]):p.tracks[p.base].cells.length*PPQ;}
const gcd=(a,b)=>b?gcd(b,a%b):a;
export function commonTicks(p){return p.tracks.reduce((a,t,i)=>{const b=trackTicks(p,i);return a/gcd(a,b)*b;},1);}
export function slots(p){return p.tracks.flatMap((t,track)=>{const period=trackTicks(p,track);return t.cells.map((_,cell)=>({track,cell,period,offset:((cell/t.cells.length+t.phase/360)%1)*period}));});}
export function polyEvent(p,slot){const t=p.tracks[slot.track],c=t.cells[slot.cell];return {sound:t.sound,pitch:[1,.75,1,1.5][c.level],pan:t.pan/100,gain:t.mute||(p.tracks.some(t=>t.solo)&&!t.solo)||!c.level?0:t.volume*c.volume/10000};}
// Independent next-event cursors; no expansion of the common cycle.
export class PolyCursor {
 constructor(p){this.slots=slots(p).map(s=>({...s,next:s.offset,index:0}));this.next=this.minimum();}
 minimum(){let n=Infinity;for(const s of this.slots)if(s.next<n)n=s.next;return n;}
 seekAfter(tick){for(const s of this.slots){s.index=Math.max(0,Math.floor((tick-s.offset+1e-7)/s.period)+1);s.next=s.offset+s.index*s.period;}this.next=this.minimum();}
 peek(){return this.next;}
 pop(){const tick=this.next,events=[];let next=Infinity;for(const s of this.slots){if(Math.abs(s.next-tick)<1e-7){events.push(s);s.index++;s.next=s.offset+s.index*s.period;}if(s.next<next)next=s.next;}this.next=next;return {tick,events};}
}

// Display-only alignment guides for the shared Polyrhythm cycle.
export const normalizeAlignmentGuides=value=>['off','full','all'].includes(value)?value:'full';
export function alignmentGuides(p,mode='full'){
 mode=normalizeAlignmentGuides(mode);
 if(mode==='off'||p.timing!=='polyrhythm'||p.tracks.length<2)return [];
 const period=trackTicks(p,p.base),groups=[];
 const audible=slots(p).filter(s=>polyEvent(p,s).gain>0).sort((a,b)=>a.offset-b.offset);
 for(const slot of audible){
  const last=groups.at(-1);
  if(last&&Math.abs(last.offset-slot.offset)<1e-7)last.tracks.push(slot.track);
  else groups.push({offset:slot.offset,tracks:[slot.track]});
 }
 return groups.filter(g=>g.tracks.length>=2&&(mode==='all'||g.tracks.length===p.tracks.length))
  .map(g=>({fraction:g.offset/period,tracks:g.tracks.sort((a,b)=>a-b),full:g.tracks.length===p.tracks.length}));
}
