import type {CourseListing} from './catalog';

function node<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 return el;
}

export function showCourses(root:HTMLElement,items:CourseListing[],contact:string){
 const lang=document.documentElement.lang;
 const t=(en:string,hi:string,ur:string)=>lang==='hi'?hi:lang==='ur'?ur:en;
 const number=contact?.replace(/\D/g,'')||'916307133237';
 const live=items.filter(course=>course.published);
 if(!live.length){root.hidden=true;root.replaceChildren();return}
 const stamp=[lang,number,...live.map(item=>item.id+'-'+item.revision)].join('/');
 if(!root.hidden&&root.dataset.version===stamp)return;
 const firstView=!root.dataset.version;
 const open=new Set([...root.querySelectorAll('details[open]')].map(d=>d.id));
 const head=node('div');head.className='section-title';
 head.append(node('h2',t('Other courses','दूसरे कोर्स','دیگر کورسز')));
 const list=node('div');list.className='listing-grid';
 for(const item of live){
  const card=node('details');card.id='course-'+item.id;card.open=open.has(card.id)||(firstView&&root.closest('main')?.dataset.page==='course'&&item===live[0]);
  const summary=node('summary');
  const image=node('img');image.loading='lazy';image.decoding='async';image.alt='';
  image.src='/api/course-images/'+item.id+'?v='+item.revision;
  image.onerror=()=>{image.hidden=true};
  const copy=node('span'),title=node('strong',item.title);
  title.dir='auto';copy.append(title);
  const meta=[item.duration,item.timing].filter(Boolean).join(' · ');
  if(meta){const line=node('small',meta);line.dir='auto';copy.append(line)}
  const more=node('span',t('See details','जानकारी देखें','تفصیل دیکھیں'));
  const less=node('span',t('Show less','कम देखें','کم دکھائیں'));
  more.className='listing-more';less.className='listing-less';
  copy.append(more,less);summary.append(image,copy);
  const body=node('div'),text=node('p',item.details);text.dir='auto';
  const link=node('a',t('Enquire on WhatsApp','WhatsApp पर पूछें','واٹس ایپ پر پوچھیں'));
  const ask=t('Assalamu Alaikum, please send me the details for','अस्सलामु अलैकुम, मुझे इस कोर्स की जानकारी चाहिए','السلام علیکم، مجھے اس کورس کی معلومات چاہییں');
  link.href='https://wa.me/'+number+'?text='+encodeURIComponent(ask+' — '+item.title);
  link.className='btn';
  const mark=document.querySelector('.request-invite svg');
  if(mark)link.prepend(mark.cloneNode(true));
  body.append(text,link);card.append(summary,body);list.append(card);
 }
 root.replaceChildren(head,list);root.dataset.version=stamp;root.hidden=false;
}
