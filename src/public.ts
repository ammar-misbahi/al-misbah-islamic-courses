import {defaults} from './shared';
import {applyPublicContent,paintHeroFees} from './public-content';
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
 let loaded=false;
 const paint=()=>{
  if(site)applyPublicContent(site);
  if(loaded)paintHeroFees(site?.ready?site:undefined);
 };
 startLiveSettings(next=>{loaded=true;site=next??{...(site||defaults),ready:false};paint()});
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
