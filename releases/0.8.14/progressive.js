import {bufferKey} from './buffered.js';
import {renderInWorker} from './buffer-renderer.js';
export function preparationStages(seconds){return [15,30,60,300].filter(x=>x<seconds);}
// Keep the best usable prefix even when the remaining worker is cancelled.
export class ProgressiveCache {
 constructor(render=renderInWorker){this.render=render;this.entry=null;this.job=null;}
 invalidate(key){if(this.entry?.key!==key)this.entry=null;if(this.job?.key!==key)this.cancel();}
 cancel(){const j=this.job;this.job=null;j?.controller.abort();}
 prepare(state,minutes,onEntry=()=>{}){
  const key=bufferKey(state,minutes);this.invalidate(key);
  if(this.entry?.key===key){onEntry(this.entry,'cache');if(this.entry.complete)return Promise.resolve(this.entry);}
  if(this.job){this.job.onEntry=onEntry;return this.job.promise;}
  const snapshot=JSON.parse(JSON.stringify(state)),j={key,controller:new AbortController(),onEntry};this.job=j;
  const publish=(result,complete)=>{if(this.job!==j)return;if(!complete&&this.entry?.key===key&&this.entry.result.duration>=result.duration)return;this.entry={key,snapshot,result,complete};j.onEntry(this.entry,'render');};
  j.promise=Promise.resolve().then(()=>this.render(snapshot,minutes*60,{signal:j.controller.signal,aborted:()=>this.job!==j,stages:preparationStages(minutes*60),partial:r=>publish(r,false)})).then(result=>{if(this.job!==j)throw Error('Cancelled');publish(result,true);this.job=null;return this.entry;},e=>{if(this.job===j)this.job=null;throw e;});return j.promise;
 }
}
export class Diagnostics {
 constructor(limit=100){this.limit=limit;this.lines=[];}
 add(event,detail=''){this.lines.push(`${new Date().toISOString().slice(11,23)} ${event}${detail?' · '+detail:''}`);if(this.lines.length>this.limit)this.lines.shift();}
 text(){return this.lines.join('\n');}
 clear(){this.lines=[];}
}
