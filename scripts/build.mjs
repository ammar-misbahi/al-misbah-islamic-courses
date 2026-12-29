import {build,transform} from 'esbuild';
import {runInNewContext} from 'node:vm';
import {appendFile,mkdir,readFile,writeFile,cp,readdir,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist/admin',{recursive:true});
const files=await readdir('.', {withFileTypes:true});
for(const f of files)if(f.isFile()&&f.name!=='admission.css'&&/\.(webp|avif|jpg|jpeg|png|svg|ico|css|txt|xml)$/.test(f.name)&&!f.name.startsWith('.'))await cp(f.name,'dist/'+f.name);
// Keep form styles separate in source without another blocking browser request.
await appendFile('dist/design.css','\n'+await readFile('admission.css','utf8'));
await cp('journey','dist/journey',{recursive:true});
for(const page of ['about-mufti-muhammad-ammar-misbahi','islamic-foundation-course'])await cp(page,'dist/'+page,{recursive:true});
await cp('admin/index.html','dist/admin/index.html');
for(const route of ['overview','students','payments','website-editor','storage','login']){await mkdir('dist/admin/'+route,{recursive:true});await cp('admin/index.html','dist/admin/'+route+'/index.html');}
await cp('admin/admin.css','dist/admin/admin.css');
await cp('application-success','dist/application-success',{recursive:true});
const source=await Promise.all(['src/legacy/content.ts','src/legacy/admission.ts','src/legacy/app.ts'].map(f=>readFile(f,'utf8')));
await build({stdin:{contents:source.join('\n;\n'),loader:'ts'},outfile:'dist/site.js',target:'es2022',charset:'utf8',minify:true,legalComments:'none'});
await build({entryPoints:['src/public.ts','src/admin.ts','src/success.ts','src/legacy/stories.ts'],bundle:true,splitting:true,format:'esm',outdir:'dist',outbase:'src',entryNames:'[name]',target:'es2022',charset:'utf8',minify:true});
await cp('dist/admin.js','dist/admin/admin.js');
let html=await readFile('index.html','utf8');
// Render the exact public client template at build time for crawlers and first paint.
const stop=Symbol('public markup captured');
let markup='';
const app={dataset:{offer:''},set innerHTML(value){markup=value;throw stop;}};
const document={documentElement:{},querySelectorAll:()=>[],querySelector(selector){if(selector==='#app')return app;throw new Error('Unexpected pre-render selector: '+selector);}};
const compiled=await transform(source.join('\n;\n'),{loader:'ts',target:'es2022'});
try{runInNewContext(compiled.code,{document,localStorage:{lang:'en',theme:'light'}},{timeout:3000});}catch(error){if(error!==stop)throw error;}
if(!markup.includes('<main')||!markup.includes('/islamic-foundation-course/'))throw new Error('Public SEO pre-render failed');
if(!html.includes('<div id="app"></div>'))throw new Error('Public app placeholder missing');
html=html.replace('<div id="app"></div>',()=>'<div id="app" data-offer="'+app.dataset.offer+'">'+markup+'</div>');
await writeFile('dist/index.html',html);
await writeFile('dist/_headers','/admin/*\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Content-Security-Policy: default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' blob:; frame-ancestors \'none\'\n');

