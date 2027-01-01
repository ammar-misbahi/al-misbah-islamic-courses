import {normalizeFeeInput,type SiteSettings} from './shared';
import {defaultTimes,offerActive} from './course';

type Item={key:string;original:string;value:string};
const valueLabels:Record<string,string>={
 singleFee:'Course fee (₹)',regularSingle:'Regular course fee (₹)',admissionFee:'Admission fee (₹)',morningTime:'Morning start (IST)',nightTime:'Night start (IST)',
 startDate:'Start date label',contact:'WhatsApp number',admissionOpen:'Accept applications'
};
export function textStudio(frame:HTMLIFrameElement,getSite:()=>SiteSettings,changed:()=>void,load:(path:string)=>void,language:()=>string){
 const box=document.createElement('div');
 box.className='text-studio';
 box.innerHTML=`<select id="textList" aria-label="Choose a line to edit"></select>
 <dialog id="lineSheet" class="studio-sheet" aria-labelledby="itemTitle"><div class="sheet-head">
 <button class="under" id="cancelLine" type="button">Cancel</button>
 <button class="btn" id="doneLine" type="button">Done</button></div>
 <div class="line-edit">
 <label id="itemTitle" for="replacement">Edit text</label>
 <textarea id="replacement" maxlength="4000" rows="3" dir="auto"></textarea>
 <input id="valueField" hidden>
 <select id="openField" hidden><option value="yes">Yes</option><option value="no">No</option></select>
 <div class="pick-tools"><button class="under" id="resetText" type="button">Restore original</button><span id="textState" role="status"></span></div></div></dialog>`;
 frame.parentElement!.querySelector('.preview-toolbar')!.append(box);
 const quickFees=document.createElement('div');
 quickFees.className='price-tools';
 quickFees.innerHTML='<button type="button" data-price="singleFee">Edit course fee <b></b></button><button type="button" data-price="admissionFee">Edit admission fee <b></b></button>';
 box.after(quickFees);
 const studio=frame.closest('.studio')!;
 const find=<T extends HTMLElement>(id:string)=>studio.querySelector<T>(id)!;
 const list=find<HTMLSelectElement>('#textList');
 const text=find<HTMLTextAreaElement>('#replacement');
 const value=find<HTMLInputElement>('#valueField');
 const available=find<HTMLSelectElement>('#openField');
 const reset=find<HTMLButtonElement>('#resetText');
 const state=find<HTMLElement>('#textState');
 const sheet=find<HTMLDialogElement>('#lineSheet');
 studio.append(sheet);
 const title=find<HTMLLabelElement>('#itemTitle');
 let catalog:Item[]=[],enabled=false,slug='all';
 let current:Item|undefined,kind='',field:HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement=text;
 const send=(data:object)=>frame.contentWindow?.postMessage(data,location.origin);
 const mode=()=>send({type:'pick-mode',enabled});
 function originalValue(key:string){
  const site=getSite();
  switch(key){
   case 'morningTime':case 'nightTime':return site.course?.[key]||defaultTimes[key];
   case 'singleFee':{
    const fallback=site.course?.regularSingle||'786';
    try{return normalizeFeeInput(site.singleFee||'')||fallback}catch{return fallback}
   }
   case 'regularSingle':return site.course?.regularSingle||'786';
   case 'admissionFee':return site.course?.admissionFee||'99';
   case 'admissionOpen':return site.admissionOpen?'yes':'no';
   case 'contact':return site.contact;
   case 'startDate':return language()==='en'?site.startDate:site.copy[language()+'.startDate'];
   default:return '';
  }
 }
 const feeButtons=quickFees.querySelectorAll<HTMLButtonElement>('button');
 function prices(){
  for(const button of feeButtons){
   const course=getSite().course;
   const k=button.dataset.price==='singleFee'&&course?.offerEnd&&!offerActive(course,new Date())?'regularSingle':button.dataset.price!;
   button.querySelector('b')!.textContent='₹'+originalValue(k);
  }
 }
 for(const button of feeButtons)button.onclick=()=>select('value.'+button.dataset.price);
 function select(key:string,scroll=false){
  const price=key==='value.singleFee'||key==='value.admissionFee';
  if((!enabled&&!price)||sheet.open)return;
  current=catalog.find(item=>item.key===key)||(price?{key,original:'',value:''}:undefined);
  if(!current)return;
  kind=key.startsWith('value.')?key.slice(6):'';
  if(kind&&!Object.hasOwn(valueLabels,kind))return;
  const course=getSite().course;
  if(kind==='singleFee'&&course?.offerEnd&&!offerActive(course,new Date()))kind='regularSingle';
  field=kind==='admissionOpen'?available:!kind||kind==='startDate'?text:value;
  for(const node of [text,value,available])node.hidden=node!==field;
  value.type=kind.endsWith('Time')?'time':kind==='contact'?'tel':'text';
  value.inputMode=kind==='contact'?'tel':kind.endsWith('Time')?'text':'numeric';
  value.maxLength=kind==='contact'?22:12;
  title.htmlFor=field.id;title.textContent=kind?valueLabels[kind]:'Edit text';
  field.value=kind?originalValue(kind)||current.value:getSite().copy[key]||current.original;
  text.maxLength=kind==='startDate'?1000:4000;
  state.textContent='Done keeps this in your draft.';
  reset.hidden=!!kind;
  if(scroll)send({type:'locate-copy',key});
  sheet.showModal();field.focus({preventScroll:true});
  if(field===text)text.setSelectionRange(text.value.length,text.value.length);
 }
 function finish(save:boolean){
  if(!sheet.open||!current)return;
  if(save){
   const site=getSite(),next=field.value.trim(),key=current.key;
   if(kind==='regularSingle'&&!/^[1-9]\d{0,6}$/.test(next)){state.textContent='Enter a positive whole amount.';field.focus();return}
   if(kind.endsWith('Fee')&&!/^\d{1,7}$/.test(next)){state.textContent='Enter a whole rupee amount.';field.focus();return}
   if(kind.endsWith('Time')&&!next){state.textContent='Select a start time.';return}
   if(kind==='regularSingle'||kind==='admissionFee'||kind==='morningTime'||kind==='nightTime')site.course={...site.course,[kind]:next};
   else if(kind==='singleFee'||kind==='contact')site[kind]=next;
   else if(kind==='admissionOpen')site.admissionOpen=next==='yes';
   else if(kind==='startDate'){
    if(language()==='en')site.startDate=next;
    else site.copy[language()+'.startDate']=next;
   }else if(next&&next!==current.original)site.copy[key]=next;
   else delete site.copy[key];
   changed();prices();
  }
  sheet.close();current=undefined;list.value='';
 }
 sheet.oncancel=e=>{e.preventDefault();finish(false)};
 find('#cancelLine').onclick=()=>finish(false);
 find('#doneLine').onclick=()=>finish(true);
 reset.onclick=()=>{if(current){text.value=current.original;state.textContent='Tap Done to restore the original.'}};
 list.onchange=()=>select(list.value,true);
 function refresh(){
  finish(false);catalog=[];list.replaceChildren(new Option('Loading text…',''));
  if(slug!=='all')load(slug);
 }
 function show(next:string,pick:boolean){
  enabled=pick;prices();
  if(slug!==next){slug=next;refresh()}
  mode();
 }
 const receive=(e:MessageEvent)=>{
  if(!frame.isConnected||e.origin!==location.origin||e.source!==frame.contentWindow||slug==='all')return;
  if(e.data?.type==='text-catalog'){
   catalog=e.data.items;prices();
   list.replaceChildren(new Option('Choose text…',''),...catalog.map(item=>new Option(valueLabels[item.key.slice(6)]||item.value.slice(0,100),item.key)));
   mode();
  }
  if(e.data?.type==='select-text')select(e.data.key);
 };
 window.addEventListener('message',receive);
 return {refresh,show,release:()=>{enabled=false;slug='all';catalog=[];load(slug)},dispose:()=>window.removeEventListener('message',receive)};
}
