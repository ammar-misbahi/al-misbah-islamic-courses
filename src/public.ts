import {defaults} from './shared';
import {applyPublicContent} from './public-content';
import {startLiveSettings,type PublicConfig} from './live-settings';

if(document.querySelector('#apply,#selectFeePlan')){
 // Keep form validation, image handling and receipt UI off the home page.
 let pendingPlan:HTMLButtonElement|undefined;
 const queue=(event:MouseEvent)=>{
  const button=(event.target as Element)?.closest<HTMLButtonElement>('button[data-fee-plan]');
  if(button&&!button.onclick)pendingPlan=button;
 };
 document.addEventListener('click',queue);
 void import('./application').then(()=>pendingPlan?.click()).catch(()=>{
  const status=document.querySelector('#applicationStatus');
  if(status)status.textContent='Unable to load the form. Please reload this page.';
 }).finally(()=>document.removeEventListener('click',queue));
}else{
 let site:PublicConfig|undefined;
 const paint=()=>{
  if(!site)return;
  applyPublicContent(site);
  const catalog=document.getElementById('other-courses');
  if(!catalog)return;
  if(!site.listings?.length){catalog.hidden=true;catalog.replaceChildren();return}
  const current=site;
  void import('./public-courses').then(({showCourses})=>{
   if(site===current&&catalog.isConnected)showCourses(catalog,current.listings!,current.contact);
  }).catch(()=>{ /* A later settings refresh can retry without blocking the main course. */ });
 };
 startLiveSettings(next=>{site=next??{...(site||defaults),ready:false};paint()});
 const root=document.querySelector('#app');
 if(root)new MutationObserver(paint).observe(root,{childList:true});
 document.addEventListener('course-dialog-ready',paint);
}

// A local hint avoids an extra request for students. Only an active owner session
// can enable the shortcut. The admin route checks the session again.
try{
 if(window===window.parent&&localStorage.getItem('admin-editor')==='1'){
  void import('./owner-edit').catch(()=>{});
 }
}catch{}
