// Admin-only controls. Both layouts edit the same draft and preview document.
const paths={
 menu:'M3 6h18M3 12h18M3 18h18',back:'m14 5-7 7 7 7',next:'m9 5 7 7-7 7',
};
const icon=(key:keyof typeof paths)=>'<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
// Order here is the order on the section list. Only allow known public routes.
const sections=[
 ['Home','Homepage',''],['Course','Course overview','islamic-foundation-course'],
 ['About','Teacher profile','about-mufti-muhammad-ammar-misbahi'],['Curriculum','Syllabus & lessons','syllabus'],
 ['Schedule','Schedule & study plan','schedule'],['Fees','Course fees','fees'],
 ['Admissions','Admissions & class times','admission'],['Join','Join class','join-class'],
 ['FAQ','FAQs','faq'],['Social','Contact & social links','contact'],['Photo','Homepage photo',''],
 ['Policies','Course policies','policies'],['Privacy','Privacy','privacy'],
 ['Success','Application confirmation','application-success'],['Chat','Chat sign-in','chat'],['Missing','Page not found','404.html']
];
export const pageFor:Record<string,string>=Object.fromEntries(sections.map(([key,,slug])=>[key,slug]));
export const labels:Record<string,string>=Object.fromEntries(sections.map(([key,name])=>[key,name]));
const order=Object.keys(pageFor);
function rows(){
 return '<div class="section-list">'+order.map(k=>'<button type="button" data-section="'+k+'" aria-label="Edit '+labels[k]+'"><span>'+labels[k]+'</span><span class="row-edit">Edit '+icon('next')+'</span></button>').join('')+'</div>';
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
    <img id="heroThumb" alt="Homepage photo" loading="lazy" src="/cover-480.webp">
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
 function enter(key:string,fields=false){
  if(!order.includes(key))return;
  if(!section)indexTop=index.scrollTop;
  section=key;root.dataset.section=key;
  get('#sectionTitle').textContent=labels[key];
  get('#pageSettings').hidden=!groups.includes(key)&&key!=='Photo';
  get('#pageSettings').textContent=key==='Photo'?'Photo controls':'Page settings';
  mode(fields||key==='Photo'?'fields':'preview');
  get('.section-back').focus({preventScroll:true});
 }
 function back(){
  const last=section;
  section='';root.dataset.mode='settings';delete root.dataset.section;
  studio.release();get('#fields').replaceChildren();
  index.scrollTop=indexTop;
  get('[data-section="'+last+'"]').focus({preventScroll:true});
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
   advanced.open=Array.from(box.querySelectorAll('input')).some(i=>i.id!=='course-admissionFee'&&!!i.value);
   advanced.innerHTML='<summary>Offer dates &amp; regular price</summary>';
   const admission=box.querySelector('label')!;
   box.before(admission,advanced);
   advanced.append(box);
  }
 }
}
