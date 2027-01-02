// Only static copy is editable. Never snapshot a student's input, financial
// figures, signed-in identity, private messages or account-specific details.
const exclude='#tracking,#admissionRecovery,.field-issue,.form-issues,.owner-edit,script,style,svg,textarea,code,noscript,pre,template,#chapter-index,.more-context,[data-pen-layer],[aria-hidden="true"],#countryCode,#batch option,.account-choice,#applicationStatus,#review,#availability,#selectedPlanPrice,#teachingMedium,#planDescription,[data-home-time],[data-join-time],#chosenSession,[data-time],#planDiscount,#planRegularPrice,#planCurrentPrice,#planSavings,[data-start],#zoom .tag+b,.hero .limit,#fees .split>div:first-child .tag,#selectFeePlan+small,.review-application,.photo-preview,#receipt .details strong,#receipt .saving strong,#admin-announcement,#translation-hint,.error,[role=status],bdi,#chat .room,#chat .google';
type Entry={key:string;original:string;value:string;node:Text};
const originals=new WeakMap<Text,{original:string;last:string}>();
let copy:Record<string,string>={},entries:Entry[]=[];
let refreshPens:((enabled:boolean,entries:Entry[])=>void)|undefined;
let values:(()=>Entry[])|undefined;
let preview=false,started=false,scheduled=false,editing=false;
function code(value:string){
 let h=2166136261;
 for(let i=0;i<value.length;i++)h=Math.imul(h^value.charCodeAt(i),16777619);
 return (h>>>0).toString(36);
}
// Published inline edits are keyed by the original template text. Keep the
// existing keys for renamed labels so they can still be reset in the editor.
const previousLabels=new Map([
 ['Understand Islam.','Learn your Deen.'],
 ['Live it daily.','Live it every day.'],
 ['30-day Foundation Course','30-Day Islamic Foundation Course'],
 ['Learn the essentials of faith, prayer and daily life, with time for your questions.','Practical Islamic lessons for school and college students, with time for your questions every day.'],
 ['Courses','Course'],
 ['Explore lessons','Read sample lesson'],
 ['Full syllabus','See more'],
 ['Choose one class time','Choose your batch'],
 ['Continue','Apply for selected batch'],
 ['Join class','Join your Zoom class'],
 ['Request Zoom link','Request Zoom link on WhatsApp'],
 ['My journey','About me']
]);
function scan(){
 scheduled=false;
 const scope=document.querySelector('#app,#chat')||document.body;
 const slug=(location.pathname.split('/').filter(Boolean)[0]||'home').replace('.html','');
 const prefix='page.'+document.documentElement.lang+'.'+slug+'.';
 const iter=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
 const next:Entry[]=[];
 const counts=new Map<string,number>();
 for(let n=iter.nextNode();n;n=iter.nextNode()){
  const node=n as Text,parent=node.parentElement;
  if(!parent||!node.data.trim()||parent.closest(exclude))continue;
  let info=originals.get(node);
  if(!info||node.data!==info.last){
   info={original:node.data,last:node.data};originals.set(node,info);
  }
  const original=info.original.trim();
  if(!/\p{L}/u.test(original)||original.length>4000||original.includes('₹'))continue;
  const dialog=parent.closest<HTMLElement>('dialog,.lesson-reader,.journey .chapters');
  const area=dialog?.matches('.chapters')?'dialogjourney':dialog?'dialog'+(dialog.dataset.lessonIndex||dialog.className):parent.closest('header,footer,section,form,article')?.id||parent.closest('header,footer,main')?.tagName||'page';
  let seed=original;
  if(document.documentElement.lang==='en'){
   if(original==='Join class'&&parent.tagName!=='H1')seed=original;
   else if(original==='Request Zoom link'&&slug!=='join-class')seed=original;
   else if(original==='Apply for admission'&&slug==='fees'&&parent.tagName==='H1')seed='Course admission';
   else if(original==='Islamic Foundation Course'&&parent.tagName==='P'&&['fees','admission'].includes(slug))seed='30 days · Live on Zoom';
   else seed=previousLabels.get(original)??original;
  }
  const token=code([area,parent.tagName,seed].join('|'));
  const num=counts.get(token)||0;counts.set(token,num+1);
  const key=prefix+token+'-'+num;
  const value=copy[key]||original;
  const result=info.original.replace(original,()=>value);
  if(node.data!==result)node.data=result;
  info.last=result;
  if(preview)next.push({key,original,value,node});
 }
 if(preview&&values)next.unshift(...values());
 entries=next;
 refreshPens?.(editing,entries);
 if(preview)window.parent.postMessage({type:'text-catalog',items:entries.map(({key,original,value})=>({key,original,value}))},location.origin);
}
function queue(){
 if(!scheduled){scheduled=true;requestAnimationFrame(scan)}
}
function choose(entry:{key:string}){
 window.parent.postMessage({type:'select-text',key:entry.key},location.origin);
}
function inspector(){
 void import('./preview-pens').then(module=>{
  values=module.valueTargets;refreshPens=module.pens(choose);queue();
 });
 const style=document.createElement('style');
 style.textContent='html.pick-copy :is(h1,h2,h3,p,summary,li,label,span,strong,small,b,i,a,button):hover{outline:2px dashed #cd8a22;outline-offset:3px;cursor:text}';
 document.head.append(style);
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==parent)return;
  if(event.data?.type==='pick-mode'){
   editing=event.data.enabled;
   refreshPens?.(editing,entries);
   document.documentElement.classList.toggle('pick-copy',editing);
  }
  if(event.data?.type==='locate-copy'){
   const item=entries.find(entry=>entry.key===event.data.key);
   if(!item)return;
   const node=item.node.parentElement!;
   node.dispatchEvent(new Event('reveal-copy',{bubbles:true}));
   const details=node.closest('details');if(details)details.open=true;
   node.scrollIntoView({block:'center'});
   node.animate([{outline:'3px solid #ecab38'},{outline:'3px solid transparent'}],1000);
  }
 });
 document.addEventListener('click',event=>{
  const target=event.target as HTMLElement;
  if(target.hasAttribute('data-pen-layer'))return;
  const link=target.closest('a');
  if(link)event.preventDefault();
  if(!editing)return;
  const found=entries.find(e=>e.node.parentElement===target)||entries.find(e=>target.contains(e.node));
  if(found){
   event.preventDefault();event.stopImmediatePropagation();choose(found);
  }
 },true);
}
export function renderText(values:Record<string,string>,isPreview:boolean){
 copy=values;preview=isPreview;
 if(!started){
  started=true;
  if(preview)inspector();
  // Apply published text immediately when the optional copy module arrives.
  scan();
  new MutationObserver(queue).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:isPreview,attributeFilter:isPreview?['open','hidden','aria-expanded']:undefined});
  return;
 }
 queue();
}
