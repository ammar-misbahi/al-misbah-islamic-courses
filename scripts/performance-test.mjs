import assert from 'node:assert/strict';
import {readFile,mkdir,unlink} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';

// Run after npm run build. Count static imports, excluding on-demand chunks.
const seen=new Set();
let gzip=0;
async function measure(file){
 if(seen.has(file))return;
 seen.add(file);
 const source=await readFile('dist/'+file,'utf8');
 gzip+=gzipSync(source).length;
 for(const match of source.matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g))await measure(match[1]);
}
await measure('site.js');
await measure('public.js');
assert(gzip<35000,'Initial compressed scripts exceeded 35 KB: '+gzip);
assert(![...seen].some(f=>/stories|libphonenumber|photo-/.test(f)));
const html=await readFile('dist/index.html','utf8');
assert.match(html,/data-offer="(on|off)"/);
assert.equal(html.match(/loading="lazy" decoding="async" src="[0-5]\.webp"/g)?.length,6);
assert.equal(html.match(/imagesrcset="([^"]+)"/)?.[1],html.match(/\ssrcset="([^"]+)"/)?.[1]);
console.log('PASS: initial scripts',gzip,'bytes gzip, lazy course images and responsive preload');

await mkdir('build',{recursive:true});
const out='build/cover-test-'+process.pid+'.mjs';
await build({entryPoints:['src/worker.ts'],outfile:out,bundle:true,platform:'node',format:'esm',packages:'external',
 plugins:[{name:'fake-database',setup(b){
  b.onResolve({filter:/^@neondatabase\/serverless$/},()=>({path:'mock',namespace:'test'}));
  b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:
   "export const neon=mode=>async()=>{if(mode==='offline')throw Error();return mode==='custom'?[{hex:'ffd8ffd9'}]:[]}"
  }));
 }}]});
try{
 const {default:worker}=await import('../'+out);
 const ASSETS={fetch:()=>new Response('fallback')};
 const get=(path,mode)=>worker.fetch(new Request('https://example.test/'+path),{DATABASE_URL:mode,ASSETS});
 for(const path of ['cover-480.webp','ashrafia.webp?cover=1']){
  for(const mode of [undefined,'offline','empty'])assert.equal(await (await get(path,mode)).text(),'fallback');
  const custom=await get(path,'custom');
  assert.equal(custom.headers.get('Content-Type'),'image/jpeg');
  assert.equal(custom.headers.get('Cache-Control'),'public, max-age=60');
  assert.equal(Buffer.from(await custom.arrayBuffer()).toString('hex'),'ffd8ffd9');
 }
 assert.equal(await (await get('ashrafia.webp','custom')).text(),'fallback');
 const variants={fetch:async request=>{
  const file=new URL(request.url).pathname;
  return new Response(await readFile('dist'+file),{headers:{'Content-Type':file.endsWith('.avif')?'image/avif':'image/webp'}});
 }};
 const negotiate=(accept,mode)=>worker.fetch(new Request('https://example.test/ashrafia.webp?cover=1',{headers:{Accept:accept}}),{DATABASE_URL:mode,ASSETS:variants});
 const avif=await negotiate('image/avif,image/webp','empty');
 const webp=await negotiate('image/webp','empty');
 assert.equal(avif.headers.get('Content-Type'),'image/avif');
 assert.match(avif.headers.get('Vary'),/Accept/);
 assert.equal(webp.headers.get('Content-Type'),'image/webp');
 assert((await avif.arrayBuffer()).byteLength<(await webp.arrayBuffer()).byteLength);
 assert.equal((await negotiate('image/avif','custom')).headers.get('Content-Type'),'image/jpeg');
 console.log('PASS: AVIF negotiation and custom photo priority');
 console.log('PASS: both sizes, custom photo, static fallback, database failure and original admin image');
}finally{await unlink(out)}
