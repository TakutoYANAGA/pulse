import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import vm from 'node:vm';
const dir=new URL('../',import.meta.url),version=JSON.parse(await readFile(new URL('package.json',dir),'utf8')).version;
const scope='https://example.test/Pulse/',prefix='pulse-release:'+scope+':';
const code=await readFile(new URL('sw.js',dir),'utf8'),html=await readFile(new URL('index.html',dir),'utf8');
function mock({shell=html,missing=false,clients=[]}={}){
 const stores=new Map(),listeners={},network=[];let skipped=0,claimed=0;
 const fetch=async r=>{const url=typeof r==='string'?r:r.url;network.push(url);if(url.endsWith('index.html'))return new Response(shell);if(missing&&url.endsWith('/engine.js'))return new Response('missing',{status:404});return new Response(url);};
 const caches={keys:async()=>[...stores.keys()],delete:async k=>stores.delete(k),open:async k=>{if(!stores.has(k))stores.set(k,new Map());const m=stores.get(k),key=r=>typeof r==='string'?r:r.url;return {match:async r=>m.get(key(r))?.clone(),put:async(r,v)=>m.set(key(r),v.clone()),addAll:async rs=>{const results=await Promise.all(rs.map(async r=>[key(r),await fetch(r)]));if(results.some(([,v])=>!v.ok))throw Error('missing');for(const [k,v] of results)m.set(k,v);}};}};
 const self={registration:{scope},addEventListener:(k,f)=>listeners[k]=f,clients:{claim:async()=>claimed++,matchAll:async()=>clients},skipWaiting:async()=>skipped++};
 vm.runInNewContext(code,{self,caches,fetch,URL,Request,Response,Set,Promise,Error});
 const dispatch=(name,data={})=>{let result;listeners[name]({...data,waitUntil:p=>result=p,respondWith:p=>result=p});return result;};
 return {caches,stores,network,dispatch,get skipped(){return skipped;},get claimed(){return claimed;}};
}
test('release graph is complete and isolated, including worker and CSS',async()=>{
 const folder=new URL(`releases/${version}/`,dir),files=await readdir(folder);
 assert.ok(html.includes(`./releases/${version}/app.js`));assert.ok(html.includes(`./releases/${version}/style.css`));
 for(const f of files){const source=await readFile(new URL(f,folder),'utf8');assert.equal(source,await readFile(new URL(f,dir),'utf8'));for(const m of source.matchAll(/(?:from\s*|new URL\()(['"])\.\/([^'"]+)\1/g))assert.ok(files.includes(m[2]),`${f}: ${m[2]}`);}
 assert.ok(files.includes('buffer-worker.js'));
});
test('install rejects mismatched shell without deleting old release',async()=>{
 const m=mock({shell:html.replace(`content="${version}"`,'content="old"')});await m.caches.open(prefix+'old');await assert.rejects(m.dispatch('install'),/mismatch/);assert.deepEqual([...m.stores.keys()],[prefix+'old']);
});
test('missing asset rejects install and preserves old cache',async()=>{
 const m=mock({missing:true});await m.caches.open(prefix+'old');await assert.rejects(m.dispatch('install'),/missing/);assert.deepEqual([...m.stores.keys()],[prefix+'old']);
});
test('navigation and assets come from same release cache; no network needed',async()=>{
 const m=mock();await m.dispatch('install');const count=m.network.length;const r=await m.dispatch('fetch',{request:{method:'GET',url:scope,mode:'navigate'}});assert.equal(await r.text(),html);
 const asset=scope+`releases/${version}/engine.js`;assert.equal(await (await m.dispatch('fetch',{request:{method:'GET',url:asset}})).text(),asset);assert.equal(m.network.length,count);
});
test('activation keeps previous scoped release and unrelated caches',async()=>{
 const m=mock();for(const k of [prefix+'older',prefix+'previous','other-site'])await m.caches.open(k);await m.dispatch('install');await m.dispatch('activate');assert.equal(m.claimed,1);assert.ok(!m.stores.has(prefix+'older'));assert.ok(m.stores.has(prefix+'previous'));assert.ok(m.stores.has('other-site'));
});
test('manual activation only when requesting window is alone',async()=>{
 const client={id:'a',url:scope,postMessage(){}};const m=mock({clients:[client]});await m.dispatch('message',{data:{type:'ACTIVATE_IF_ALONE'},source:client});assert.equal(m.skipped,1);
 let message;const a={...client,postMessage:v=>message=v.type};const n=mock({clients:[a,{id:'b',url:scope}]});await n.dispatch('message',{data:{type:'ACTIVATE_IF_ALONE'},source:a});assert.equal(n.skipped,0);assert.equal(message,'UPDATE_OTHER_TABS');
});
