import {validPhone,type SiteSettings} from './shared';
import type {CourseListing} from './catalog';

export type PublicConfig=SiteSettings & {ready:boolean;country?:string;coverRevision?:string;listings?:CourseListing[]};
export const previewMode=window.parent!==window&&new URLSearchParams(location.search).has('editorPreview');

function refreshCover(){
 const hero=document.querySelector<HTMLImageElement>('.campus>img');
 if(!hero)return;
 const version=Date.now();
 for(const source of [hero,hero.parentElement?.querySelector('source')]){
  if(!source)continue;
  source.srcset=source.srcset.replace(/\.webp(?:\?update=\d+)?/g,'.webp?update='+version);
 }
}

export function startLiveSettings(apply:(settings?:PublicConfig)=>void){
 // Only load editor code for a possible owner. The module verifies access before rendering.
 function checkEditor(hint=false){
  if(window.parent!==window||location.pathname.split('/')[1]==='application-success')return;
  try{hint ||= localStorage.getItem('admin-editor')==='1'}catch{}
  if(hint||document.querySelector('.owner-edit'))void import('./owner-edit').then(m=>m.refreshOwner()).catch(()=>{});
 }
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
  let data:PublicConfig|undefined,ownerHint=false;
  try{
   const slug=(location.pathname.split('/').filter(Boolean)[0]||'home').replace('.html','');
   const response=await fetch('/api/settings',{cache:'no-store',signal:request.signal,headers:{'X-Course-Page':encodeURIComponent(slug)}});
   ownerHint=response.headers.has('X-Editor-Session');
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
  checkEditor(ownerHint);
  if(data?.coverRevision){
   if(revision!==undefined&&revision!==data.coverRevision)refreshCover();
   revision=data.coverRevision;
  }
  retries=data?.ready?0:Math.min(retries+1,4);
  schedule(retries?Math.min(60000,5000*2**(retries-1)):60000);
  paint(data);
  return data;
 }
 if(previewMode){
  if(new URLSearchParams(location.search).has('v'))refreshCover();
  window.addEventListener('message',event=>{
   if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='almisbah-editor')return;
   paint({...event.data.settings,ready:true,country:'IN'});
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
  if(event.key==='admin-editor')checkEditor(event.newValue==='1');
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

// A receipt can outlive the teacher's WhatsApp number. Only use the public
// settings, including for the inline receipt when session storage is blocked.
export function paymentLink(link:HTMLAnchorElement,site:PublicConfig|undefined,text:string,refresh:()=>Promise<PublicConfig|undefined>){
 const destination=(settings?:PublicConfig)=>{
  if(!settings?.ready||typeof settings.contact!=='string'||!navigator.onLine)return '';
  const number=settings.contact||'+916307133237';
  return validPhone(number)?'https://wa.me/'+number.slice(1)+'?text='+encodeURIComponent(text):'';
 };
 const url=destination(site);
 link.removeAttribute('target');
 const help=link.nextElementSibling?.matches('.payment-help')?link.nextElementSibling as HTMLAnchorElement:document.createElement('a');
 if(!help.parentNode){
  help.className='payment-help back';help.href='/contact/';
  help.textContent=document.documentElement.lang==='hi'?'संपर्क की पुष्टि नहीं हुई। शिक्षक से संपर्क करें':document.documentElement.lang==='ur'?'نمبر کی تصدیق نہیں ہوئی۔ استاد سے رابطہ کریں':'Number not confirmed. Contact the teacher';
  link.after(help);
 }
 help.hidden=!!url;
 if(url){link.href=url;link.removeAttribute('aria-disabled')}
 else{link.removeAttribute('href');link.setAttribute('aria-disabled','true')}
 link.onclick=async event=>{
  event.preventDefault();
  if(!link.hasAttribute('href')||link.hasAttribute('aria-busy')||previewMode)return;
  link.setAttribute('aria-busy','true');
  try{
   // Recheck even if the teacher has just changed it on another device.
   const verified=destination(await refresh());
   if(verified&&link.isConnected&&link.href===verified)location.assign(verified);
  }finally{link.removeAttribute('aria-busy')}
 };
}
