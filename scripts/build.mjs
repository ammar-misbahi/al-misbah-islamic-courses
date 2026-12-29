import {build,transform} from 'esbuild';
import {runInNewContext} from 'node:vm';
import {appendFile,mkdir,readFile,writeFile,cp,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist/admin',{recursive:true});
// Public assets only. Never publish an entire source directory or every
// matching file extension. Git ignores do not restrict local deployments.
const publicFiles=[
 'chat.css','ads.txt','robots.txt','sitemap.xml','design.css','seo-pages.css',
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
for(const stylesheet of ['admission.css','public-layout.css'])await appendFile('dist/design.css','\n'+await readFile(stylesheet,'utf8'));
for(const route of ['overview','students','payments','website-editor','storage','login']){await mkdir('dist/admin/'+route,{recursive:true});await cp('admin/index.html','dist/admin/'+route+'/index.html');}
const source=await Promise.all(['src/legacy/content.ts','src/legacy/admission.ts','src/legacy/privacy.ts','src/legacy/pages.ts','src/legacy/app.ts'].map(f=>readFile(f,'utf8')));
await build({stdin:{contents:source.join('\n;\n'),loader:'ts'},outfile:'dist/site.js',target:'es2022',charset:'utf8',minify:true,legalComments:'none'});
await build({entryPoints:['src/chat-ui.ts','src/public.ts','src/admin.ts','src/success.ts','src/legacy/stories.ts'],bundle:true,splitting:true,format:'esm',outdir:'dist',outbase:'src',entryNames:'[name]',target:'es2022',charset:'utf8',minify:true});
await cp('dist/admin.js','dist/admin/admin.js');
for(const file of ['ledger.wasm','ledger-worker.js'])await cp('src/'+file,'dist/'+file);
const base=await readFile('index.html','utf8');
const compiled=await transform(source.join('\n;\n'),{loader:'ts',target:'es2022'});
const pages={
 '':'Al Misbah Islamic Courses',
 'islamic-foundation-course':'Islamic Foundation Course',
 'about-mufti-muhammad-ammar-misbahi':'Mufti Muhammad Ammar Misbahi',
 schedule:'Live class schedule',syllabus:'30 day course syllabus',fees:'Course fees',
 admission:'Apply for admission','join-class':'Join your Zoom class',contact:'Contact the teacher',
 faq:'Questions from students and parents',privacy:'Privacy policy',policies:'Course policies',
 '404':'Page not found'
};
const origin='https://almisbahcourses.online';
const urls=[];
for(const [slug,title] of Object.entries(pages)){
 const pathname=slug?'/'+slug+'/':'/';
 const stop=Symbol('markup');
 let markup='';
 const app={dataset:{},set innerHTML(value){markup=value;throw stop}};
 const document={documentElement:{},querySelectorAll:()=>[],querySelector(selector){if(selector==='#app')return app;throw Error(selector)}};
 try{runInNewContext(compiled.code,{document,URLSearchParams,location:{pathname,search:''},localStorage:{lang:'en',theme:'light'}},{timeout:3000})}
 catch(error){if(error!==stop)throw error}
 if(!markup.includes('<main')||!markup.includes('<h1'))throw Error('Incomplete route '+pathname);
 let html=base.replace('<div id="app"></div>',()=>'<div id="app" data-prerendered="1">'+markup+'</div>');
 if(slug){
  const oldPage=slug.startsWith('islamic-')||slug.startsWith('about-')?await readFile(slug+'/index.html','utf8'):'';
  const schema=oldPage.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)?.join('')||'';
  const desc=title+' for Al Misbah’s 30-day Islamic Foundation Course with Mufti Muhammad Ammar Misbahi.';
  html=html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,()=>schema)
   .replace(/<link rel="preload"[^>]*>/g,'')
   .replace(/<title>.*?<\/title>/,'<title>'+title+' | Al Misbah</title>')
   .replace(/(<link rel="canonical" href="|<meta property="og:url" content=")[^"]*/g,'$1'+origin+pathname)
   .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g,'$1'+title+' | Al Misbah')
   .replace(/(<meta (?:name=description|property="og:description"|name="twitter:description") content=")[^"]*/g,'$1'+desc);
 }
 if(slug==='404')await writeFile('dist/404.html',html.replace('index,follow','noindex,follow'));
 else{
  await mkdir('dist'+pathname,{recursive:true});
  await writeFile('dist'+pathname+'index.html',html);
  urls.push('<url><loc>'+origin+pathname+'</loc></url>');
 }
}
await writeFile('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.join('\n')+'</urlset>');
await writeFile('dist/_headers','/admin/*\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Content-Security-Policy: default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' blob:; frame-ancestors \'none\'\n');


for(const route of ['chat','admin/chat']){
 await mkdir('dist/'+route,{recursive:true});
 await writeFile('dist/'+route+'/index.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="${route==='chat'?'strict-origin-when-cross-origin':'no-referrer'}">
<title>Private chat | Al Misbah</title><link rel="icon" href="/al-misbah-favicon.png">
<link rel="stylesheet" href="/chat.css"><script type="module" src="/chat-ui.js"></script></head>
<body><main id="chat"><p role="status">Opening Al Misbah…</p></main></body></html>`);
}
await appendFile('dist/_headers',`/chat/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
  Cross-Origin-Opener-Policy: same-origin-allow-popups
  X-Content-Type-Options: nosniff
  Content-Security-Policy: default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; connect-src 'self' https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data:; frame-ancestors 'self'; base-uri 'none'
`);
