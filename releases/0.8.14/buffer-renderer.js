import {renderBuffered} from './buffered.js';

// One short-lived worker per actual render. Cancellation terminates it immediately.
// The synchronous browser fallback preserves functionality on older browsers.
export function renderInWorker(state,seconds,options={}){
 const {signal,aborted=()=>false,progress=()=>{},partial=()=>{},stages=[]}=options;
 if(signal?.aborted||aborted())return Promise.reject(Error('Cancelled'));
 if(typeof Worker!=='function')return renderBuffered(state,seconds,options);
 let worker;
 try{worker=new Worker(new URL('./buffer-worker.js',import.meta.url),{type:'module'});}
 catch{return renderBuffered(state,seconds,options);}
 return new Promise((resolve,reject)=>{
  let settled=false;
  const finish=(fn,value)=>{if(settled)return;settled=true;signal?.removeEventListener('abort',cancel);worker.terminate();fn(value);};
  const cancel=()=>finish(reject,Error('Cancelled'));
  const fallback=()=>{if(signal?.aborted||aborted())cancel();else finish(resolve,renderBuffered(state,seconds,options));};
  signal?.addEventListener('abort',cancel,{once:true});
  worker.onmessage=({data})=>{
   if(signal?.aborted||aborted()){cancel();return;}
   if(data.type==='progress')progress(data.value);
   else if(data.type==='partial')partial(data.result);
   else if(data.type==='result')finish(resolve,data.result);
   else if(data.type==='error')finish(reject,Error(data.message));
  };
  worker.onerror=event=>{event.preventDefault?.();fallback();};
  worker.onmessageerror=()=>finish(reject,Error('Audio worker message failed'));
  try{worker.postMessage({state,seconds,stages});}catch{fallback();}
 });
}
