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
 'al-misbah-logo.svg','pattern.svg','ashrafia.webp','cover-320.webp','cover-480.webp','cover-640.webp','cover.avif',
 'phone-420.webp','phone-780.webp','phone-1120.webp',
 'classroom-512.webp','classroom-864.webp','classroom-1280.webp','classroom-1706.webp',
 'dome-preview.webp','madinah.jpg','menstrual-products.webp','teacher.webp','zoom-workplace.png',
 '0.webp','1.webp','2.webp','3.webp','4.webp','5.webp',
 'ashrafia-gold.webp','journey/portrait.webp','journey/campus.webp','journey/faith.webp','journey/milestone.webp',
 'journey/scholarship.webp','journey/teaching.webp','journey/vision.webp',
 'application-success/index.html','application-success/success.css',
 'admin/index.html','admin/admin.css'
];
for(const file of publicFiles)await cp(file,'dist/'+file);
for(const file of ['admin/studio.css','admin/mobile.css'])await appendFile('dist/admin/admin.css','\n'+await readFile(file,'utf8'));
// The standalone inbox and receipt only need a small part of the page styles.
async function sharedStyles(file,section){
 const source=await readFile(file,'utf8');
 const marker='/* shared-'+section+' */';
 const start=source.indexOf(marker),end=source.indexOf('/* end-shared */',start);
 if(start<0||end<start)throw Error('Missing shared styles in '+file+' for '+section);
 return source.slice(start+marker.length,end);
}
await writeFile('dist/admin/sidebar.css',await sharedStyles('admin/mobile.css','sidebar'));
// Serve the same PNG for clients that request the conventional /favicon.ico.
const icon=await readFile('dist/al-misbah-favicon-dark.png');
const size=icon.readUInt32BE(16);
if(size!==180||size!==icon.readUInt32BE(20))throw Error('Expected a square 180px site icon');
const ico=Buffer.alloc(22); // ICONDIR and one PNG directory entry
ico.writeUInt16LE(1,2);
ico.writeUInt16LE(1,4);
ico[6]=ico[7]=size;
ico.writeUInt16LE(1,10);
ico.writeUInt16LE(32,12);
ico.writeUInt32LE(icon.length,14);
ico.writeUInt32LE(ico.length,18);
await writeFile('dist/favicon.ico',Buffer.concat([ico,icon]));
// Keep form styles separate in source without another blocking browser request.
await appendFile('dist/application-success/success.css','\n'+await sharedStyles('classroom.css','owner-edit'));
for(const stylesheet of ['admission.css','public-layout.css','course-design.css','classroom.css'])await appendFile('dist/design.css','\n'+await readFile(stylesheet,'utf8'));
for(const route of ['overview','students','backup','payments','courses','website-editor','storage','login']){await mkdir('dist/admin/'+route,{recursive:true});await cp('admin/index.html','dist/admin/'+route+'/index.html');}
const source=await Promise.all(['src/legacy/content.ts','src/legacy/admission.ts','src/legacy/privacy.ts','src/legacy/pages.ts','src/legacy/app.ts'].map(f=>readFile(f,'utf8')));
// Only the policy page needs its translated text.
const policy=runInNewContext(source[2]+';policyText');
const policyJSON=JSON.stringify(policy).replace(/</g,'\\u003c');
const browser=[...source];
browser[2]="const policyText=JSON.parse(document.getElementById('privacy-copy')?.textContent||'null')";
// Only the admission route needs registration fields and form event handlers.
for(const admission of [false,true]){
 await build({stdin:{contents:browser.join('\n;\n'),loader:'ts'},outfile:admission?'dist/site-admission.js':'dist/site.js',
  target:'es2022',charset:'utf8',minify:true,legalComments:'none',treeShaking:true,define:{HAS_ADMISSION:String(admission)}});
}
// A single shared chunk also ships admin validation and finance helpers to
// visitors. Tree-shake each group independently and keep chunk names distinct.
const browserGroups={
 site:['src/public.ts','src/legacy/stories.ts','src/legacy/reader.ts'],
 account:['src/chat-ui.ts','src/success.ts'],
 admin:['src/admin.ts']
};
for(const [group,entryPoints] of Object.entries(browserGroups)){
 await build({entryPoints,bundle:true,splitting:true,format:'esm',outdir:'dist',outbase:'src',
  entryNames:'[name]',chunkNames:'[name]-'+group+'-[hash]',target:'es2022',charset:'utf8',minify:true});
}
await cp('dist/admin.js','dist/admin/admin.js');
for(const file of ['ledger.wasm','ledger-worker.js'])await cp('src/'+file,'dist/'+file);
await build({entryPoints:['src/tracking.ts','src/admin-alerts-sw.js'],outdir:'dist',bundle:true,minify:true,target:'es2022',charset:'utf8'});
const base=await readFile('index.html','utf8');
const compiled=await transform(source.join('\n;\n'),{loader:'ts',target:'es2022'});
const pages={
 '':'Al Misbah Islamic Courses',
 'islamic-foundation-course':'Islamic Foundation Course',
 'about-mufti-muhammad-ammar-misbahi':'Mufti Muhammad Ammar Misbahi',
 schedule:'Live class schedule',syllabus:'30 day course syllabus',fees:'Course fees',
 track:'Track application',admission:'Apply for admission','join-class':'Join your Zoom class',contact:'Contact the teacher',
 faq:'Questions from students and parents',privacy:'Privacy policy',policies:'Course policies',
 '404':'Page not found'
};
// Use the homepage graph for both the rendered teacher profile and the course.
// The standalone legacy HTML pages are not part of the deployed site.
const schemaTag=/<script type="application\/ld\+json">([\s\S]*?)<\/script>/;
const graph=JSON.parse(base.match(schemaTag)[1])['@graph'];
const entity=type=>graph.find(node=>node['@type']===type);
const website=entity('WebSite'),organization=entity('Organization'),teacher=entity('Person'),course=entity('Course');
const origin=new URL(website.url).origin;
const ref=node=>({'@id':node['@id']});
function pageSchema(subject,title){
 const page={
  '@type':subject===teacher?'ProfilePage':'WebPage','@id':subject.url+'#page',
  url:subject.url,name:title,isPartOf:ref(website),mainEntity:ref(subject)
 };
 const nodes=subject===teacher?[page,teacher]:[page,course,teacher,organization];
 const json=JSON.stringify({'@context':'https://schema.org','@graph':nodes}).replace(/</g,'\\u003c');
 return '<script type="application/ld+json">'+json+'</script>';
}
// Pre-render the biography so it remains readable before client scripts load.
const storySource=await readFile('src/legacy/stories.ts','utf8');
const {code:storyModule}=await transform(storySource,{loader:'ts',format:'cjs'});
const storyExports={};
runInNewContext(storyModule,{module:storyExports});
const englishProfile=storyExports.exports.profile[0];
const urls=[];
for(const [slug,title] of Object.entries(pages)){
 const pathname=slug?'/'+slug+'/':'/';
 const stop=Symbol('markup');
 let markup='';
 const app={dataset:{},set innerHTML(value){markup=value;throw stop}};
 const document={documentElement:{},querySelectorAll:()=>[],querySelector(selector){if(selector==='#app')return app;throw Error(selector)}};
 try{runInNewContext(compiled.code,{HAS_ADMISSION:true,englishProfile,document,URLSearchParams,location:{pathname,search:''},localStorage:{lang:'en',theme:'light'}},{timeout:3000})}
 catch(error){if(error!==stop)throw error}
 if(!markup.includes('<main')||!markup.includes('<h1'))throw Error('Incomplete route '+pathname);
 let html=base.replace('<div id="app"></div>',()=>'<div id="app" data-prerendered="1">'+markup+'</div>');
 if(slug){
  const url=origin+pathname;
  const subject=[teacher,course].find(node=>node.url===url);
  const pageTitle=subject===teacher?teacher.name+' – From Mubarakpur, Azamgarh':title+' | '+website.alternateName;
  const desc=subject?.description||title+' for Al Misbah’s 30-day Islamic Foundation Course with '+teacher.name+'.';
  html=html.replace(schemaTag,()=>subject?pageSchema(subject,pageTitle):'')
   .replace(/<link rel="preload"[^\r\n]*>/g,'')
   .replace(/<title>.*?<\/title>/,'<title>'+pageTitle+'</title>')
   .replace(/(<link rel="canonical" href="|<meta property="og:url" content=")[^"]*/g,'$1'+url)
   .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g,'$1'+pageTitle)
   .replace(/(<meta (?:name=description|property="og:description"|name="twitter:description") content=")[^"]*/g,'$1'+desc);
  if(subject===teacher){
   const alt=teacher.name+', teacher of the Islamic Foundation Course at '+website.alternateName;
   html=html.replace('<meta property="og:type" content="website">','<meta property="og:type" content="profile">')
    .replaceAll(origin+'/al-misbah-admission-banner.jpg',origin+'/al-misbah-ammar.jpg')
    .replace(/(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*/g,'$1'+alt);
  }
 }
 if(markup.includes('id="apply"'))html=html.replace('/site.js?', '/site-admission.js?');
 if(slug==='track')html=html.replace('</head>','<script type="module" src="/tracking.js"></script></head>');
 if(slug==='privacy')html=html.replace('</head>',()=>'<script type="application/json" id="privacy-copy">'+policyJSON+'</script></head>');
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
<title>Private chat | Al Misbah</title><link rel="icon" href="/al-misbah-favicon-dark.png">
<link rel="stylesheet" href="/chat.css?v=2">${route==='admin/chat'?'<link rel="stylesheet" href="/admin/sidebar.css?v=1">':''}<script type="module" src="/chat-ui.js?v=4"></script></head>
<body${route==='admin/chat'?' class="admin-chat"':''}><main id="chat"><p role="status">Opening Al Misbah…</p></main></body></html>`);
}
await appendFile('dist/_headers',`/chat/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
  Cross-Origin-Opener-Policy: same-origin-allow-popups
  X-Content-Type-Options: nosniff
  Content-Security-Policy: default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; connect-src 'self' https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data:; frame-ancestors 'self'; base-uri 'none'
`);
