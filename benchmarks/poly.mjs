import {performance} from 'node:perf_hooks';import {slots,PolyCursor,newTrack} from '../poly.js';
class Baseline{constructor(p){this.slots=slots(p).map(s=>({...s,next:s.offset,index:0}));}peek(){return Math.min(...this.slots.map(s=>s.next));}pop(){const tick=this.peek(),events=this.slots.filter(s=>Math.abs(s.next-tick)<1e-7);for(const s of events){s.index++;s.next=s.offset+s.index*s.period;}return {tick,events};}}
const p={timing:'polymeter',base:0,tracks:[29,31,23,32].map((n,i)=>({...newTrack(n),phase:i*37,denominator:[4,8,16,32][i]}))};
function run(C,n){const c=new C(p);let sum=0;const t=performance.now();for(let i=0;i<n;i++){sum+=c.peek();sum+=c.peek();sum+=c.pop().tick;}return {ms:performance.now()-t,sum};}
for(const C of [Baseline,PolyCursor])run(C,10000);for(const C of [Baseline,PolyCursor]){const r=Array.from({length:5},()=>run(C,100000));console.log(C.name,r.map(x=>x.ms.toFixed(1)).join(', '),'median',r.map(x=>x.ms).sort((a,b)=>a-b)[2].toFixed(1),'checksum',r[0].sum);}
