import {test} from 'node:test';import assert from 'node:assert/strict';import {ScreenAwake} from '../mobile.js';
function sentinel(){return {released:false,addEventListener(k,fn){this.fn=fn;},async release(){this.released=true;this.fn?.();}};}
test('wake lock only while wanted and visible',async()=>{let visible=true,n=0;const s=sentinel(),a=new ScreenAwake({request:async()=>{n++;return s;},visible:()=>visible});await a.setWanted(false);assert.equal(n,0);await a.setWanted(true);await a.setWanted(true);assert.equal(n,1);visible=false;await a.sync();assert.equal(s.released,true);});
test('late wake lock released after stop',async()=>{let resolve;const s=sentinel(),a=new ScreenAwake({request:()=>new Promise(r=>resolve=r),visible:()=>true});const start=a.setWanted(true);await a.setWanted(false);resolve(s);await start;assert.equal(s.released,true);assert.equal(a.lock,null);});
test('unsupported and rejected wake lock are safe',async()=>{let status;const a=new ScreenAwake({visible:()=>true,report:v=>status=v});await a.setWanted(true);assert.equal(status,'unsupported');const b=new ScreenAwake({visible:()=>true,request:async()=>{throw Error('denied');},report:v=>status=v});await b.setWanted(true);assert.equal(status,'unavailable');});

import {defaultPlaybackMode,restorePlaybackMode,showBackgroundAction} from '../mobile.js';
test('device defaults distinguish mobile and desktop',()=>{
 for(const device of [{userAgent:'iPhone'},{userAgent:'Android'},{userAgentData:{mobile:true}},{platform:'MacIntel',maxTouchPoints:5},{userAgent:'iPad'}])assert.equal(defaultPlaybackMode(device),'hybrid');
 for(const device of [{userAgent:'Windows NT',maxTouchPoints:10},{platform:'MacIntel',maxTouchPoints:0},{}])assert.equal(defaultPlaybackMode(device),'live');
});
test('saved engine choice overrides device default',()=>{
 assert.equal(restorePlaybackMode('live',{userAgent:'iPhone'}),'live');assert.equal(restorePlaybackMode('hybrid',{}),'hybrid');assert.equal(restorePlaybackMode('buffered',{}),'hybrid');assert.equal(restorePlaybackMode(undefined,{}),'live');
});
test('optional manual button never hides Return to Live',()=>{
 assert.equal(showBackgroundAction(true,'Use background audio now',false),false);assert.equal(showBackgroundAction(true,'Use background audio now',true),true);assert.equal(showBackgroundAction(false,'Use background audio now',true),false);assert.equal(showBackgroundAction(true,'Return to Live',false),true);assert.equal(showBackgroundAction(false,'Return to Live',false),false);
});
