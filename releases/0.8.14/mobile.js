// Screen wake lock is best effort and never starts audio.
export class ScreenAwake {
  constructor({request,visible,report=()=>{}}){this.request=request;this.visible=visible;this.report=report;this.wanted=false;this.lock=null;this.pending=false;this.epoch=0;}
  setWanted(wanted){wanted=Boolean(wanted);if(wanted!==this.wanted){this.wanted=wanted;this.epoch++;}return this.sync();}
  async sync(){
    if(!this.wanted||!this.visible()){
      this.epoch++;const old=this.lock;this.lock=null;if(old)try{await old.release();}catch{};this.report('off');return;
    }
    if(!this.request){this.report('unsupported');return;}
    if(this.lock&&!this.lock.released||this.pending)return;
    this.pending=true;const epoch=this.epoch;
    try{
      const lock=await this.request();
      if(epoch!==this.epoch||!this.wanted||!this.visible()){await lock.release();return;}
      this.lock=lock;this.report('on');
      lock.addEventListener('release',()=>{if(this.lock===lock){this.lock=null;this.report('off');}});
    }catch{if(epoch===this.epoch)this.report('unavailable');}
    finally{this.pending=false;if(epoch!==this.epoch&&this.wanted&&this.visible())void this.sync();}
  }
}

// Prefer Hybrid on mobile devices, but never override a saved choice.
export function defaultPlaybackMode(device={}){
  const ua=device.userAgent||'';
  const mobile=device.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod|Windows Phone/i.test(ua)||((device.platform==='MacIntel'||/Macintosh/i.test(ua))&&device.maxTouchPoints>1);
  return mobile?'hybrid':'live';
}
export function restorePlaybackMode(saved,device){
  if(saved==='live')return 'live';
  if(saved==='hybrid'||saved==='buffered')return 'hybrid';
  return defaultPlaybackMode(device);
}
// Return to Live must remain available even when manual handoff is hidden.
export function showBackgroundAction(available,label,preference){
  return Boolean(available&&(label==='Return to Live'||preference===true));
}
