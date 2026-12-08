const RELEASE='0.8.17';
const PREFIX='pulse-release:'+self.registration.scope+':';
const CACHE=PREFIX+RELEASE;
const ASSETS=['style.css','app.js','mobile.js','engine.js','buffered.js','hybrid.js','progressive.js','buffer-worker.js','buffer-renderer.js','rhythm.js','pattern.js','poly.js','practice.js','presets.js','i18n.js','factory.js','quick-guide.js'];
const root=self.registration.scope;
const url=path=>new URL(path,root).href;
const shell=url('index.html');
const files=[...ASSETS.map(name=>url(`releases/${RELEASE}/${name}`)),...['manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple.png'].map(url)];
const allowed=new Set(files);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{
  const response=await fetch(shell,{cache:'reload'});
  if(!response.ok||!(await response.clone().text()).includes(`name="pulse-release" content="${RELEASE}"`))throw Error('Release shell mismatch');
  await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})));
  await cache.put(shell,response);
 }catch(error){await caches.delete(CACHE);throw error;}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 // Retain the immediately previous scoped release for clients still finishing a reload.
 const keys=(await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE);
 await Promise.all(keys.slice(0,-1).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const r=event.request;if(r.method!=='GET'||!r.url.startsWith(root))return;
 const path=new URL(r.url).pathname;
 if(r.mode==='navigate'){event.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(shell)||fetch(r);})());return;}
 if(allowed.has(r.url)){event.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(r)||fetch(r);})());return;}
 if(path.startsWith(new URL('releases/',root).pathname)){event.respondWith((async()=>{
  for(const key of await caches.keys()){if(!key.startsWith(PREFIX))continue;const hit=await (await caches.open(key)).match(r);if(hit)return hit;}
  return fetch(r);
 })());}
});
self.addEventListener('message',event=>{if(event.data?.type!=='ACTIVATE_IF_ALONE')return;event.waitUntil((async()=>{const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});const scoped=clients.filter(c=>c.url.startsWith(root));if(scoped.length===1&&scoped[0].id===event.source?.id)await self.skipWaiting();else event.source?.postMessage({type:'UPDATE_OTHER_TABS'});})());});
