import type {SiteSettings} from './shared';

export type PublicConfig=SiteSettings & {ready:boolean;country?:string;coverRevision?:string};
export const previewMode=window.parent!==window&&new URLSearchParams(location.search).has('editorPreview');

function refreshCover(){
 const hero=document.querySelector<HTMLImageElement>('.campus>img');
 if(!hero)return;
 const version=Date.now();
 hero.srcset=`/cover-320.webp?update=${version} 320w, /cover-480.webp?update=${version} 480w, /cover-640.webp?update=${version} 640w, /ashrafia.webp?cover=1&update=${version} 864w`;
}

function movePreview(anchor:string){
 if(anchor==='about'){
  document.querySelector<HTMLElement>('#about')?.click();
  return;
 }
 document.dispatchEvent(new Event('cancel-course-dialog'));
 document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
 if(anchor.startsWith('#'))document.getElementById(anchor.slice(1))?.scrollIntoView({block:'start'});
}

export function startLiveSettings(apply:(settings?:PublicConfig)=>void){
 let textLoaded=false,version=0;
 const paint=(site?:PublicConfig)=>{
  apply(site);
  if(!site)return;
  if(textLoaded||previewMode||Object.keys(site.copy||{}).some(key=>key.startsWith('page.'))){
   textLoaded=true;
   const rev=++version;
   void import('./page-text').then(({renderText})=>{
    if(rev===version)renderText(site.copy||{},previewMode);
   });
  }
 };
 let active:AbortController|undefined;
 let lastFetch=0,revision:string|undefined;
 let timer=0,retries=0;
 function schedule(delay:number){
  window.clearTimeout(timer);
  if(!previewMode&&document.visibilityState==='visible')timer=window.setTimeout(refresh,delay);
 }
 async function refresh(){
  window.clearTimeout(timer);
  active?.abort();
  const request=new AbortController();
  active=request;
  const timeout=window.setTimeout(()=>request.abort(),12000);
  lastFetch=Date.now();
  let data:PublicConfig|undefined;
  try{
   const slug=(location.pathname.split('/').filter(Boolean)[0]||'home').replace('.html','');
   const response=await fetch('/api/settings',{cache:'no-store',signal:request.signal,headers:{'X-Course-Page':encodeURIComponent(slug)}});
   if(!response.ok)throw Error('Settings unavailable');
   const result=await response.json();
   if(typeof result?.ready!=='boolean')throw Error('Invalid settings');
   if(result.activeCourse)result.course=result.activeCourse;
   if(typeof result.accepting==='boolean')result.admissionOpen=result.accepting;
   data=result;
  }catch{
   // Keep entered fields, but do not submit against unconfirmed pricing.
  }finally{window.clearTimeout(timeout)}
  if(request!==active)return;
  active=undefined;
  if(data?.coverRevision){
   if(revision!==undefined&&revision!==data.coverRevision)refreshCover();
   revision=data.coverRevision;
  }
  retries=data?.ready?0:Math.min(retries+1,4);
  schedule(retries?Math.min(60000,5000*2**(retries-1)):60000);
  paint(data);
 }
 if(previewMode){
  if(new URLSearchParams(location.search).has('v'))refreshCover();
  window.addEventListener('message',event=>{
   if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='almisbah-editor')return;
   paint({...event.data.settings,ready:true,country:'IN'});
   if(typeof event.data.anchor==='string')movePreview(event.data.anchor);
  });
  window.parent.postMessage({type:'almisbah-ready'},location.origin);
  return refresh;
 }

 // Storage and BroadcastChannel deliver the same notification. Collapse
 // duplicate deliveries without dropping rapid edits or distinct photo saves.
 const last=new Map<string,number>();
 function receive(message:{type?:string;at?:number}){
  const {type,at}=message||{};
  if(type!=='settings'&&type!=='image')return;
  if(at!==undefined&&last.get(type)===at)return;
  if(at!==undefined)last.set(type,at);
  if(type==='image'){refreshCover();revision=undefined}
  void refresh();
 }
 const key='almisbah-public-update';
 try{
  const channel=new BroadcastChannel(key);
  channel.onmessage=event=>receive(event.data);
 }catch{/* Storage events still work without BroadcastChannel. */}
 window.addEventListener('storage',event=>{
  if(event.key===key&&event.newValue){
   try{receive(JSON.parse(event.newValue))}catch{/* Ignore invalid messages. */}
  }
 });
 function resume(){
  if(document.visibilityState!=='visible'){window.clearTimeout(timer);return}
  if(active)return;
  const age=Date.now()-lastFetch;
  if(age>15000||retries)void refresh();
  else schedule(60000-age);
 }
 window.addEventListener('focus',resume);
 window.addEventListener('online',resume);
 window.addEventListener('pageshow',event=>{if(event.persisted)resume()});
 document.addEventListener('visibilitychange',resume);
 void refresh();
 return refresh;
}
