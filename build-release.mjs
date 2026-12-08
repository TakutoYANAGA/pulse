import {readFile, mkdir, copyFile} from 'node:fs/promises';
const {version}=JSON.parse(await readFile(new URL('./package.json',import.meta.url),'utf8'));
const files=['style.css','app.js','mobile.js','engine.js','buffered.js','hybrid.js','progressive.js','buffer-worker.js','buffer-renderer.js','rhythm.js','pattern.js','poly.js','practice.js','presets.js','i18n.js','factory.js','quick-guide.js'];
const folder=new URL(`./releases/${version}/`,import.meta.url);
await mkdir(folder,{recursive:true});
for(const name of files)await copyFile(new URL(name,import.meta.url),new URL(name,folder));
const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
const sw=await readFile(new URL('./sw.js',import.meta.url),'utf8');
if(!html.includes(`name="pulse-release" content="${version}"`)||!html.includes(`./releases/${version}/app.js`)||!html.includes(`./releases/${version}/style.css`)||!sw.includes(`const RELEASE='${version}'`))throw Error('Release version mismatch');
