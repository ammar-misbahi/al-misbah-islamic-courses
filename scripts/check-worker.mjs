import {mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';

const out='build/worker-check';
await mkdir(out,{recursive:true});
// Omit Wrangler's promotional banner for this check only. Keep all diagnostics.
const result=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','deploy','--dry-run','--outdir',out],{
 stdio:'inherit',
 env:{...process.env,WRANGLER_HIDE_BANNER:'true',WRANGLER_LOG_PATH:resolve('build/wrangler-logs')}
});
if(result.status!==0)process.exit(result.status??1);
