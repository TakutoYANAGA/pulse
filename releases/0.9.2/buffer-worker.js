import {renderBuffered} from './buffered.js';
self.onmessage=async ({data})=>{
 try{
  const result=await renderBuffered(data.state,data.seconds,{stages:data.stages,partial:result=>self.postMessage({type:'partial',result}),progress:value=>self.postMessage({type:'progress',value})});
  self.postMessage({type:'result',result});
 }catch(e){self.postMessage({type:'error',message:e?.message??String(e)});}
};
