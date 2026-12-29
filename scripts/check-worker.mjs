import assert from 'node:assert/strict';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {build} from 'esbuild';
import {readFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';

const out='build/worker-check';
await mkdir(out,{recursive:true});
const config=JSON.parse((await readFile('wrangler.jsonc','utf8')).replace(/^\s*\/\/.*$/gm,''));
const options={compatibilityDate:config.compatibility_date,compatibilityFlags:config.compatibility_flags};
// Omit Wrangler's promotional banner for this check only. Keep all diagnostics.
const result=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','deploy','--dry-run','--outdir',out],{
 stdio:'inherit',
 env:{...process.env,WRANGLER_HIDE_BANNER:'true',WRANGLER_LOG_PATH:resolve('build/wrangler-check.log')}
});
if(result.status!==0)process.exit(result.status??1);

const bundle=await readFile(out+'/worker.js','utf8');
const runtime=new Miniflare(convertV4MiniflareOptions({
 workers:[{name:'audit',modules:true,script:bundle,
 ...options,
 serviceBindings:{ASSETS:()=>new Response('static')},
 outboundService:()=>new Response('Offline',{status:503})}]
}));
try{
 const get=path=>runtime.dispatchFetch('https://example.test'+path);
 const health=await get('/api/health');
 assert.equal(health.status,200);
 assert.equal((await health.json()).ready,false);
 assert.equal((await get('/api/admin/students')).status,401);
 assert.equal(await (await get('/cover-480.webp')).text(),'static');
 assert.equal((await (await get('/api/settings')).json()).ready,false);
 console.log('PASS packaged Worker startup, public fallback, setup status and unauthenticated admin boundary');
}finally{await runtime.dispose()}

// No credentials or network connections. Exercise both URL forms with
// MongoDB's installed parser and the project's actual Worker alias.
const test=await build({
 stdin:{contents:`
  import {ConnectionString} from 'mongodb-connection-string-url';
  export default {fetch(){
   const multi=new ConnectionString('mongodb://first.test:27017,second.test:27017/demo?retryWrites=true');
   const srv=new ConnectionString('mongodb+srv://cluster.test/catalog');
   return Response.json([multi.hosts,multi.pathname,multi.searchParams.get('retryWrites'),srv.isSRV,srv.hosts]);
  }};`,resolveDir:process.cwd()},
 bundle:true,platform:'node',format:'esm',alias:config.alias,write:false
});
const parser=new Miniflare(convertV4MiniflareOptions({
 workers:[{name:'parser',modules:true,script:test.outputFiles[0].text,...options}]
}));
try{
 const response=await parser.dispatchFetch('https://example.test/');
 assert.deepEqual(await response.json(),[['first.test:27017','second.test:27017'],'/demo','true',true,['cluster.test']]);
 console.log('PASS Worker MongoDB URL adapter, multi-host and SRV');
}finally{await parser.dispose()}
