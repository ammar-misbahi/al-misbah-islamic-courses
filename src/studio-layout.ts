// Admin-only controls. Both layouts edit the same draft and preview document.
const paths={
 menu:'M3 6h18M3 12h18M3 18h18',back:'m14 5-7 7 7 7',next:'m9 5 7 7-7 7',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',clear:'m6 6 12 12M18 6 6 18',
 Home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
 Photo:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 17l5-5 4 4 5-6 4 4M10 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
 About:'m2 7 10-4 10 4-10 4ZM6 9v5q6 5 12 0V9m4-2v6M5 21q7-5 14 0',
 Social:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
 Admissions:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M19 5v6m-3-3h6',
 Fees:'M6 4h12M6 8h12M6 4h4a4 4 0 1 1 0 8H6l8 8',
 Success:'M7 3H5v18h14V3h-2M9 2h6v4H9ZM8 13l3 3 5-6',
 Policies:'M5 3h10l4 4v14H5ZM14 3v5h5M9 12h6m-6 4h4',
 Course:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6Zm0 0v14',
 Curriculum:'M10 5h11M10 12h11M10 19h11M3 5l1 1 2-2m-3 8 1 1 2-2m-3 8 1 1 2-2',
 Schedule:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2',
 Join:'M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm12 4 6-3v10l-6-3',
 FAQ:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.1',
 Chat:'M20 4H4a2 2 0 0 0-2 2v14l5-3h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2ZM7 9h10M7 13h6',
 Privacy:'M12 2q4 3 8 3v6q0 7-8 11-8-4-8-11V5q4 0 8-3ZM9 12l2 2 4-5',
 Missing:'M5 3h10l4 4v14H5ZM14 3v5h5m-9 4 4 4m0-4-4 4',
};
const icon=(key:keyof typeof paths)=>'<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
// A shortcut to / must resolve to the homepage before its photo controls.
type Section=[key:keyof typeof paths,label:string,slug:string,keywords?:string];
const categories:{name:string;tone:string;items:Section[]}[]=[
 {name:'Main pages',tone:'green',items:[
  ['Home','Homepage','','hero announcement banner'],
  ['Photo','Homepage photo','','image cover picture'],
  ['About','Teacher profile','about-mufti-muhammad-ammar-misbahi','about biography mufti'],
  ['Social','Contact & social links','contact','whatsapp phone'],
 ]},
 {name:'Admissions & fees',tone:'gold',items:[
  ['Admissions','Admissions & class times','admission','registration batches'],
  ['Fees','Course fees','fees','price tuition discount admission fee'],
  ['Success','Application confirmation','application-success','receipt'],
  ['Policies','Course policies','policies','rules'],
 ]},
 {name:'Course & classes',tone:'blue',items:[
  ['Course','Course overview','islamic-foundation-course','classes'],
  ['Curriculum','Syllabus & lessons','syllabus','curriculum'],
  ['Schedule','Schedule & study plan','schedule','timetable roadmap'],
  ['Join','Join class','join-class','zoom'],
 ]},
 {name:'Help & access',tone:'violet',items:[
  ['FAQ','FAQs','faq','questions answers help'],
  ['Chat','Chat sign-in','chat','login google access'],
  ['Privacy','Privacy','privacy','policy'],
  ['Missing','Page not found','404.html','error'],
 ]},
];
const sections=categories.flatMap(group=>group.items);
export const pageFor:Record<string,string>=Object.fromEntries(sections.map(([key,,slug])=>[key,slug]));
export const labels:Record<string,string>=Object.fromEntries(sections.map(([key,name])=>[key,name]));
const order=Object.keys(pageFor);
function rows(){
 return `<div class="section-finder">
  <h2>Edit a section</h2>
  <div class="section-search">
   ${icon('search')}
   <input type="search" id="findSection" placeholder="Find a section" aria-label="Find a section" autocomplete="off" enterkeyhint="search">
   <button type="button" aria-label="Clear search" hidden>${icon('clear')}</button>
  </div>
 </div>
 <div class="section-list">${categories.map(({name,tone,items})=>`
  <section class="section-group" data-tone="${tone}" aria-labelledby="group-${tone}">
   <h3 id="group-${tone}">${name}</h3>
   <div class="section-rows">${items.map(([key,label])=>`
    <button type="button" data-section="${key}" aria-label="Edit ${label}">
     <span class="section-icon">${icon(key)}</span>
     <span>${label}</span>${icon('next')}
    </button>`).join('')}
   </div>
  </section>`).join('')}</div>
 <p class="section-result" role="status"></p>`;
}

function bindSectionSearch(index:HTMLElement){
 const search=index.querySelector<HTMLInputElement>('#findSection')!;
 const clear=index.querySelector<HTMLButtonElement>('.section-search button')!;
 const result=index.querySelector<HTMLElement>('.section-result')!;
 const buttons=sections.map(([key,label,slug,keywords=''])=>({
  button:index.querySelector<HTMLButtonElement>(`[data-section="${key}"]`)!,
  terms:[label,key,slug,keywords].join(' ').toLowerCase(),
 }));
 function filter(){
  const words=search.value.trim().toLowerCase().split(/\s+/);
  let count=0;
  for(const {button,terms} of buttons){
   button.hidden=!words.every(word=>terms.includes(word));
   if(!button.hidden)count++;
  }
  for(const group of index.querySelectorAll<HTMLElement>('.section-group')){
   group.hidden=!group.querySelector('button:not([hidden])');
  }
  clear.hidden=!search.value;
  result.textContent=!count?'No matching sections. Try a different word.':
   search.value.trim()?count+(count===1?' section found':' sections found'):'';
  index.scrollTop=0;
 }
 search.oninput=filter;
 clear.onclick=()=>{search.value='';filter();search.focus({preventScroll:true})};
 search.onkeydown=event=>{
  if(event.isComposing)return;
  if(event.key==='Escape'&&search.value){
   event.preventDefault();clear.click();
  }else if(event.key==='Enter'){
   event.preventDefault();
   const matches=buttons.filter(({button})=>!button.hidden);
   if(matches.length===1)matches[0].button.click();
   else matches[0]?.button.focus();
  }
 };
}
export function studioLayout(){
 return `<section class="studio" data-mode="settings">
 <header class="studio-head">
  <button id="adminMenu" aria-label="Admin menu" aria-haspopup="dialog">${icon('menu')}</button>
  <h1>Website editor</h1><label id="languageSlot"><select id="editLang" aria-label="Content language"><option value="en">English</option><option value="hi">हिन्दी</option><option value="ur">اردو</option></select></label>
 </header>
 <div class="page-tools">
  <button class="section-back" aria-label="All sections">${icon('back')}<span>Sections</span></button>
  <h2 id="sectionTitle"></h2>
  <button class="btn" type="button" id="editToggle" aria-pressed="false">Edit on</button>
 </div>
 <div class="studio-top">
  <button class="btn" id="publish">Publish</button>
  <a class="btn secondary" href="/" target="_blank" rel="noopener">Open live site ↗</a>
  <span class="editor-state" id="editState" role="status">No changes</span>
 </div>
 <div class="editor-layout">
  <div class="section-index">${rows()}</div>
  <div class="panel edit-panel">
   <div id="fields"></div>
   <div class="hero-editor">
    <h3>Homepage photo</h3><p>Photo changes publish separately.</p>
    <img id="heroThumb" alt="Homepage photo" loading="lazy" src="/classroom-512.webp">
    <label>Choose new photo<input type="file" id="heroPhoto" accept="image/jpeg,image/png,image/webp"></label>
    <div class="toolbar"><button class="btn" id="saveHero" disabled>Publish photo</button><button class="btn secondary" id="resetHero">Restore original</button></div>
    <button class="under" type="button" id="cancelPhoto" hidden>Cancel selected photo</button>
    <p id="photoState" role="status"></p>
   </div>
  </div>
  <div class="preview-panel">
   <div class="preview-toolbar">
    <button id="pageSettings" class="under">Page settings</button>
    <span id="previewState">Preview</span>
    <button class="under" id="mobilePreview">Mobile</button>
   </div>
   <iframe id="sitePreview" title="Website preview"></iframe>
  </div>
 </div>
 <dialog class="studio-sheet" id="adminLinks" aria-labelledby="menuLabel">
  <div class="sheet-head"><h2 id="menuLabel">Al Misbah</h2><button type="button" class="under">Close</button></div>
  <div class="menu-links"></div>
 </dialog>
 </section>`;
}

export function bindStudio(root:HTMLElement,open:(group:string)=>void,studio:{show:(slug:string,pick:boolean)=>void;release:()=>void},groups:string[]){
 const get=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
 const menu=get<HTMLDialogElement>('#adminLinks');
 const panel=get('.edit-panel'),index=get('.section-index'),toggle=get<HTMLButtonElement>('#editToggle');
 bindSectionSearch(index);
 const controller=new AbortController();
 const {signal}=controller;
 let section='',indexTop=0;
 const viewport=window.visualViewport;
 function fit(){
  if(!root.isConnected){controller.abort();return}
  root.style.setProperty('--studio-height',Math.round(viewport?.height||innerHeight)+'px');
  root.style.setProperty('--studio-offset',Math.round(viewport?.offsetTop||0)+'px');
  root.style.setProperty('--studio-bottom',Math.max(0,innerHeight-(viewport?.height||innerHeight)-(viewport?.offsetTop||0))+'px');
 }
 viewport?.addEventListener('resize',fit,{signal});
 viewport?.addEventListener('scroll',fit,{signal});
 fit();
 get('#adminMenu').onclick=()=>menu.showModal();
 get('#adminLinks .sheet-head button').onclick=()=>menu.close();
 for(const item of document.querySelectorAll<HTMLElement>('.sidebar .nav button,.sidebar a,.sidebar #logout')){
  const link=document.createElement('button');
  link.textContent=item.classList.contains('active')?'Back to editor':item.textContent;
  link.onclick=()=>{menu.close();if(!item.classList.contains('active'))item.click()};
  get('.menu-links').append(link);
 }
 function mode(next:'preview'|'pick'|'fields'){
  root.dataset.mode=next;
  toggle.setAttribute('aria-pressed',String(next==='pick'));
  toggle.textContent=next==='pick'?'Editing ✓':next==='fields'?'Preview':'Edit on';
  toggle.setAttribute('aria-label',next==='pick'?'Turn editing off':toggle.textContent);
  if(next==='fields'){
   if(section!=='Photo'){studio.show(pageFor[section],false);open(section)}
   panel.scrollTop=0;
  }else studio.show(pageFor[section],next==='pick');
 }
 function enter(key:string,initial:'preview'|'fields'|'pick'='preview'){
  if(!order.includes(key))return;
  if(!section)indexTop=index.scrollTop;
  section=key;root.dataset.section=key;
  get('#sectionTitle').textContent=labels[key];
  get('#pageSettings').hidden=!groups.includes(key)&&key!=='Photo';
  get('#pageSettings').textContent=key==='Photo'?'Photo controls':'Page settings';
  mode(key==='Photo'?'fields':initial);
  get('.section-back').focus({preventScroll:true});
 }
 function back(){
  const last=section;
  section='';root.dataset.mode='settings';delete root.dataset.section;
  studio.release();get('#fields').replaceChildren();
  index.scrollTop=indexTop;
  const button=get('[data-section="'+last+'"]');
  button.focus({preventScroll:true});
  const row=button.getBoundingClientRect(),view=index.getBoundingClientRect();
  if(row.bottom>view.bottom||row.top<view.top)button.scrollIntoView({block:'nearest'});
 }
 for(const button of root.querySelectorAll<HTMLButtonElement>('[data-section]'))button.onclick=()=>enter(button.dataset.section!);
 get('.section-back').onclick=back;
 get('#pageSettings').onclick=()=>mode('fields');
 toggle.onclick=()=>mode(root.dataset.mode==='preview'?'pick':'preview');
 root.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&section&&!event.defaultPrevented&&!root.querySelector('dialog[open]'))back();
 });
 return {enter,dispose:()=>controller.abort()};
}

// Keep related questions, titles and descriptions together without changing field keys.
export function organiseFields(container:HTMLElement,group:string){
 const groups=new Map<string,HTMLDetailsElement>();
 for(const row of container.querySelectorAll<HTMLElement>('.edit-field')){
  const field=row.querySelector<HTMLTextAreaElement>('[data-key]')!;
  const caption=row.querySelector('label')!.textContent!;
  row.querySelector('button')?.setAttribute('aria-label','Reset '+caption);
  const key=field.dataset.key!.replace(/^(hi|ur)\./,'');
  const series=key.match(/^(topic|reason|faq|roadmap|bio)(\d+)/);
  if(!series)continue;
  const [name,kind,id]=series;
  let block=groups.get(name);
  if(!block){
   block=document.createElement('details');
   const title=document.createElement('summary');
   const names:Record<string,string>={topic:'Lesson',reason:'Benefit',faq:'Question',bio:'Biography chapter'};
   title.textContent=kind==='roadmap'?caption.replace(/^.*· | topic$/g,''):names[kind]+' '+id;
   block.append(title);row.before(block);groups.set(name,block);
  }
  block.append(row);
 }
 if(group==='Fees'){
  const box=container.querySelector('fieldset');
  if(box){
   const advanced=document.createElement('details');
   advanced.open=Array.from(box.querySelectorAll('input')).some(i=>i.type==='date'&&!!i.value);
   advanced.innerHTML='<summary>Offer dates</summary>';
   const admission=box.querySelector('label')!;
   box.before(box.querySelector('#course-regularSingle')!.closest('label')!,admission,advanced);
   advanced.append(box);
  }
 }
}
