import {editableSections,feeAt,type SiteSettings} from './shared';

const $=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector);
// Preserve each translated template so resetting a field restores its original markup.
const originals=new WeakMap<Element,{html:string;value:string}>();
const originalLinks=new WeakMap<HTMLAnchorElement,string>(),originalNumbers=new WeakMap<HTMLElement,string>();

export function applyPublicContent(c:SiteSettings){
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
 set('dialog.journey #heading',c.copy?.teacherName);
 for(const button of document.querySelectorAll<HTMLElement>('.roadmap-open[data-topic]')){
  const index=button.dataset.topic;
  const title=$('#topics [data-topic="'+index+'"]')?.closest('article')?.querySelector('h3')?.textContent;
  const action=button.getAttribute('aria-label')?.split(' — ')[0];
  if(action&&title)button.setAttribute('aria-label',action+' — '+title);
 }

 if(!c.teacherBio)$('#admin-teacher-bio')?.remove();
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
 const amount=(n:number)=>'₹'+n.toLocaleString('en-IN');
 set('.hero-price strong',amount(feeAt(c,new Date(),'Afternoon')));
 set('.both-hero',amount(feeAt(c)));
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
