import {available,defaultOfferEnd,offerActive,schedule} from './course';
import {editableSections,feeAt,type SiteSettings} from './shared';

const $=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector);
// Preserve each translated template so resetting a field restores its original markup.
const originals=new WeakMap<Element,{html:string;value:string}>();
const originalLinks=new WeakMap<HTMLAnchorElement,string>(),originalNumbers=new WeakMap<HTMLElement,string>();

export function paintHeroFees(site?:SiteSettings){
 const now=new Date();
 for(const [selector,plan] of [['.single-hero','Afternoon'],['.both-hero','Both']]){
  const node=document.querySelector(selector);
  if(!node)continue;
  node.classList.remove('fee-pending');
  node.removeAttribute('aria-busy');
  node.textContent=site?'₹'+feeAt(site,now,plan).toLocaleString('en-IN'):'—';
 }
}
export function applyPublicContent(input:SiteSettings){
 const lang=document.documentElement.lang;
 if(lang==='en')$('#translation-hint')?.remove();
 const c={...input,copy:{...input.copy}};
 if(lang==='hi'||lang==='ur'){
  const prefix=lang+'.';
  const fallbackKeys=['headline','description','announcement','teacherBio','startDate'] as const;
  const untranslated=fallbackKeys.some(key=>input[key]&&!c.copy[prefix+key])||
   Object.keys(input.copy||{}).some(key=>!key.includes('.')&&!c.copy[prefix+key]&&editableSections.some(([k,,,selector])=>key===k&&$(selector)));
  let hint=$('#translation-hint');
  if(untranslated&&!hint){
   hint=document.createElement('small');hint.id='translation-hint';hint.className='translation-hint';
   hint.textContent=lang==='hi'?'कुछ जानकारी मूल भाषा में है।':'کچھ معلومات اصل زبان میں ہیں۔';
   $('main')?.prepend(hint);
  }else if(!untranslated)hint?.remove();
  for(const [k,v] of Object.entries(c.copy)){
   if(k.startsWith(prefix))c.copy[k.slice(prefix.length)]=v;
  }
  for(const k of ['headline','description','announcement','teacherBio','startDate'] as const){
   c[k]=c.copy[prefix+k]||input[k];
  }
 }
 for(const action of document.querySelectorAll<HTMLAnchorElement>('[data-apply]')){
  action.dataset.label??=action.textContent||'';
  action.dataset.target??=action.getAttribute('href')||'/admission/';
  const choice=new URL(action.dataset.target,location.origin).searchParams.get('batch');
  const open=c.admissionOpen&&(!choice||available(c.course,choice));
  action.href=open?action.dataset.target:'/contact/';
  const closed=lang==='ur'?'رابطہ کریں':lang==='hi'?'संपर्क करें':'Enquire';
  if(!open||action.dataset.closed==='1')action.textContent=open?action.dataset.label:choice&&action.id!=='selectFeePlan'?action.dataset.label+' · '+closed:closed;
  action.dataset.closed=open?'0':'1';
 }

 function set(selector:string,value:string|undefined){
  const node=$(selector);
  if(!node)return;
  let original=originals.get(node);
  if(!original){
   original={html:node.innerHTML,value:''};
   originals.set(node,original);
  }
  const next=value||'';
  if(next===original.value)return;
  if(!next){
   node.innerHTML=original.html;
   delete node.dataset.contentEdited;
  }else{
   const link=node.matches('#faq p')?node.querySelector('a')?.cloneNode(true):null;
   node.textContent=next;
   if(link)node.append(' ',link);
   node.dataset.contentEdited='true';
  }
  original.value=next;
 }

 const topic=$<HTMLDialogElement>('dialog')?.dataset.lessonIndex;
 if(topic!==undefined){
  set('dialog #heading',c.copy?.['topic'+topic+'Title']);
  set('dialog .question',c.copy?.['topic'+topic+'Text']);
 }
 set('#fees .split>div:first-child .tag',c.copy?.heroOffer);
 for(const [key,,,selector] of editableSections)set(selector,c.copy?.[key]);
 set('.hero h1',c.headline);
 set('.hero .lead',c.description);
 set('#zoom .tag + b',c.startDate);
 set('[data-start]',c.startDate);
 const note=$('#zoom p:nth-of-type(1)');
 if(note)note.hidden=!!c.startDate&&!c.copy.scheduleDate;
 const timing=schedule(c.course);
 if(timing)set('#zoom p:nth-of-type(2)',timing+(c.copy.scheduleTime?' · '+c.copy.scheduleTime:''));
 const closed=!c.admissionOpen;
 const fallback=lang==='hi'?'दाख़िला बंद है':lang==='ur'?'داخلے بند ہیں':'Admissions closed';
 const active=offerActive(c.course,new Date());
 const dates=c.course?.offerEnd||defaultOfferEnd;
 const label=lang==='hi'?'कोर्स फ़ीस':lang==='ur'?'کورس فیس':'Course fees';
 const end=dates&&new Date(dates).toLocaleDateString(lang+'-IN',{dateStyle:'long',timeZone:'Asia/Kolkata'});
 const promo=closed?(c.copy.closedReason||fallback):!active?label:c.copy.heroOffer||
  (end?(lang==='hi'?'ऑफर समाप्ति · ':lang==='ur'?'رعایت کی آخری تاریخ · ':'Offer ends ')+end:'');
 set('.hero .limit',promo);
 set('#fees .split>div:first-child .tag',promo);

 set('dialog.journey #heading',c.copy?.teacherName);
 for(const button of document.querySelectorAll<HTMLElement>('.roadmap-open[data-topic]')){
  const index=button.dataset.topic;
  const title=$('#topics [data-topic="'+index+'"]')?.closest('article')?.querySelector('h3')?.textContent;
  const action=button.getAttribute('aria-label')?.split(' — ')[0];
  if(action&&title)button.setAttribute('aria-label',action+' — '+title);
 }

 if(!$('.mentor .bio')||!c.teacherBio)$('#admin-teacher-bio')?.remove();
 else{
  let bio=$('#admin-teacher-bio');
  if(!bio){
   bio=document.createElement('small');
   bio.id='admin-teacher-bio';
   $('.mentor .bio')?.before(bio);
  }
  bio.textContent=c.teacherBio;
 }
 if(!c.announcement)$('#admin-announcement')?.remove();
 else{
  let banner=$('#admin-announcement');
  if(!banner){
   banner=document.createElement('div');
   banner.className='site-announcement';
   banner.id='admin-announcement';
   $('main')?.prepend(banner);
  }
  banner.textContent=c.announcement;
 }
 updateContact(c.contact);
}

function updateContact(contact:string){
 const number=contact?.replace(/^\+/,'')||'916307133237';
 document.querySelectorAll<HTMLAnchorElement>('a[href*="wa.me/"]').forEach(a=>{
  let href=originalLinks.get(a);if(!href){if(!a.href.includes('wa.me/916307133237'))return;href=a.getAttribute('href')||a.href;originalLinks.set(a,href)}
  const next=href.replace('wa.me/916307133237','wa.me/'+number);if(a.getAttribute('href')!==next)a.setAttribute('href',next);
 });
 document.querySelectorAll<HTMLElement>('bdi').forEach(n=>{let original=originalNumbers.get(n);if(!original){if(!n.textContent?.includes('6307133237'))return;original=n.textContent;originalNumbers.set(n,original)}const next=contact||original;if(n.textContent!==next)n.textContent=next});
}
