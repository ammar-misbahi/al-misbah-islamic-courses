import type {SiteSettings} from './shared';

const pages=[
 ['','Home'],['islamic-foundation-course','Course'],['about-mufti-muhammad-ammar-misbahi','Teacher'],
 ['fees','Fees'],['schedule','Schedule'],['syllabus','Syllabus'],['admission','Admission'],
 ['join-class','Join class'],['faq','FAQ'],['contact','Contact'],['policies','Policies'],
 ['privacy','Privacy'],['application-success','Application acknowledgement'],['chat','Chat sign-in'],['404.html','Not found']
];
type Item={key:string;original:string;value:string};
export function textStudio(frame:HTMLIFrameElement,getSite:()=>SiteSettings,changed:()=>void,load:(path:string)=>void){
 const box=document.createElement('div');
 box.className='text-studio';
 box.innerHTML=`<div class="pick-tools"><label>Preview page<select id="previewPage"><option value="all">All sections</option></select></label>
 <button class="btn secondary" type="button" aria-pressed="false" id="pickText">Edit page text</button></div>
 <section hidden><p>Click text in the preview or select it below. Open a lesson or FAQ in browse mode to edit its contents. Prices and times use the Fees and Admissions settings.</p>
 <label>Page text<select id="textList"></select></label>
 <label>Replacement<textarea id="replacement" maxlength="4000" rows="2" dir="auto"></textarea></label>
 <div class="pick-tools"><button class="under" id="resetText" type="button">Restore original</button><span id="textState" role="status"></span></div></section>`;
 frame.before(box);
 const page=box.querySelector<HTMLSelectElement>('#previewPage')!;
 const toggle=box.querySelector<HTMLButtonElement>('#pickText')!;
 const tools=box.querySelector('section')!;
 const list=box.querySelector<HTMLSelectElement>('#textList')!;
 const field=box.querySelector<HTMLTextAreaElement>('#replacement')!;
 const reset=box.querySelector<HTMLButtonElement>('#resetText')!;
 const state=box.querySelector<HTMLElement>('#textState')!;
 for(const [slug,name] of pages)page.add(new Option(name,slug));
 let current='',catalog:Item[]=[],enabled=false;
 const send=(data:object)=>frame.contentWindow?.postMessage(data,location.origin);
 const mode=()=>send({type:'pick-mode',enabled});
 function select(key:string,scroll=false){
  current=key;list.value=key;
  const item=catalog.find(i=>i.key===key);
  field.value=item?getSite().copy[key]||item.original:'';
  field.disabled=reset.disabled=!item;
  state.textContent=item?'':'Choose text in the preview';
  if(scroll&&item)send({type:'locate-copy',key});
 }
 function refresh(){
  current='';catalog=[];list.replaceChildren();select('');
  load(page.value);
 }
 function setMode(on:boolean){
  enabled=on;toggle.setAttribute('aria-pressed',String(enabled));
  toggle.textContent=enabled?'Browse preview':'Edit page text';
  tools.hidden=!enabled;mode();
 }
 page.onchange=()=>{setMode(page.value!=='all');refresh()};
 toggle.onclick=()=>{
  if(!enabled&&page.value==='all'){page.value='';refresh()}
  setMode(!enabled);
 };
 list.onchange=()=>select(list.value,true);
 field.oninput=()=>{
  const item=catalog.find(i=>i.key===current);if(!item)return;
  const text=field.value.trim();
  if(text&&text!==item.original)getSite().copy[current]=text;
  else delete getSite().copy[current];
  state.textContent=getSite().copy[current]?'Draft · publish to make live':'Using original';
  changed();
 };
 reset.onclick=()=>{const item=catalog.find(i=>i.key===current);if(item){field.value=item.original;field.dispatchEvent(new Event('input'))}};
 const receive=(e:MessageEvent)=>{
  if(!frame.isConnected){window.removeEventListener('message',receive);return}
  if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
  if(e.data?.type==='text-catalog'){
   catalog=e.data.items;mode();
   list.replaceChildren(new Option('Select a line…',''),...catalog.map((entry,i)=>new Option((i+1)+' · '+entry.value.slice(0,120),entry.key)));
   if(current&&catalog.some(i=>i.key===current))list.value=current;else select('');
  }
  if(e.data?.type==='select-text'&&enabled){
   select(e.data.key);field.focus();field.select();
  }
 };
 window.addEventListener('message',receive);
 return {refresh,all:()=>{if(page.value!=='all'){page.value='all';setMode(false);refresh()}}};
}
