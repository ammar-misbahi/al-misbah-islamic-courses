import {applyPublicContent,paintHeroFees} from './public-content';
import {startLiveSettings,type PublicConfig} from './live-settings';

if(document.querySelector('#apply,#selectFeePlan')){
 // Keep form validation, image handling and receipt UI off the home page.
 void import('./application').catch(()=>{
  const status=document.querySelector('#applicationStatus');
  if(status)status.textContent='Unable to load the form. Please reload this page.';
 });
}else{
 let site:PublicConfig|undefined;
 let loaded=false;
 const paint=()=>{
  if(site)applyPublicContent(site);
  if(loaded)paintHeroFees(site?.ready?site:undefined);
 };
 startLiveSettings(next=>{loaded=true;site=next;paint()});
 const root=document.querySelector('#app');
 if(root)new MutationObserver(paint).observe(root,{childList:true});
 document.addEventListener('course-dialog-ready',paint);
}
