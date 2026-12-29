import {build,transform} from 'esbuild';
import {runInNewContext} from 'node:vm';
import {appendFile,mkdir,readFile,writeFile,cp,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist/admin',{recursive:true});
// Public assets only. Never publish an entire source directory or every
// matching file extension. Git ignores do not restrict local deployments.
const publicFiles=[
 'ads.txt','robots.txt','sitemap.xml','design.css','seo-pages.css',
 'al-misbah-admission-banner.jpg','al-misbah-ammar.jpg','al-misbah-quran.jpg',
 'al-misbah-favicon-dark.png','al-misbah-favicon-dark.svg','al-misbah-favicon.png',
 'al-misbah-logo.svg','pattern.svg','ashrafia.webp','cover-480.webp','cover.avif',
 'dome-preview.webp','madinah.jpg','menstrual-products.webp','teacher.webp',
 '0.webp','1.webp','2.webp','3.webp','4.webp','5.webp',
 'journey/campus.webp','journey/faith.webp','journey/milestone.webp',
 'journey/scholarship.webp','journey/teaching.webp','journey/vision.webp',
 'about-mufti-muhammad-ammar-misbahi/index.html','islamic-foundation-course/index.html',
 'application-success/index.html','application-success/success.css',
 'admin/index.html','admin/admin.css'
];
for(const file of publicFiles)await cp(file,'dist/'+file);
// Keep form styles separate in source without another blocking browser request.
await appendFile('dist/design.css','\n'+await readFile('admission.css','utf8'));
for(const route of ['overview','students','payments','website-editor','storage','login']){await mkdir('dist/admin/'+route,{recursive:true});await cp('admin/index.html','dist/admin/'+route+'/index.html');}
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

