import {listingLimits,type CourseListing} from './catalog';
import {compress} from './photo';

type Actions={
 save:(method:'POST'|'PUT'|'DELETE',data:FormData)=>Promise<CourseListing>;
 confirm:(options:{title:string;message:string;action:string;danger?:boolean})=>Promise<boolean>;
 notify:(message:string)=>void;
};
const fields=['title','details','duration','timing'] as const;
const imageURL=(item:CourseListing)=>'/api/admin/courses?image='+item.id+'&v='+item.revision;

export function mountCourses(root:HTMLElement,items:CourseListing[],actions:Actions){
 let dirty=false,saving=false,objectURL='';
 const get=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
 function release(){
  if(objectURL)URL.revokeObjectURL(objectURL);
  objectURL='';
 }
 function list(focusId?:string){
  release();dirty=false;
  root.innerHTML=`<div class="catalog-actions"><button type="button" class="btn" id="addCourse">+ Add course</button></div>
   <div class="catalog-items"></div>`;
  get('#addCourse').onclick=()=>edit();
  const grid=get('.catalog-items');
  if(!items.length)grid.innerHTML='<div class="panel catalog-empty"><h2>No additional courses yet</h2><p>Add a photo and course details. Your Foundation Course admission form stays separate.</p></div>';
  for(const item of items){
   const row=document.createElement('div');
   row.className='panel catalog-row';
   row.innerHTML=`<img loading="lazy" alt=""><div><small></small><h2 dir="auto"></h2><p dir="auto"></p></div><button type="button" class="btn secondary">Edit</button>`;
   row.querySelector('img')!.src=imageURL(item);
   row.querySelector('h2')!.textContent=item.title;
   row.querySelector('p')!.textContent=[item.duration,item.timing].filter(Boolean).join(' · ')||item.details;
   const status=row.querySelector('small')!;
   status.textContent=item.published?'Published':'Draft';status.classList.toggle('published',item.published);
   const btn=row.querySelector('button')!;
   btn.setAttribute('aria-label','Edit '+item.title);
   btn.id='edit-'+item.id;
   btn.onclick=()=>edit(item);
   grid.append(row);
  }
  if(focusId)get('#'+focusId)?.focus();
 }
 function edit(item?:CourseListing){
  const id=item?.id||crypto.randomUUID();
  let photo:Blob|undefined,attempt=0;
  root.innerHTML=`<form class="panel course-form">
   <div class="catalog-actions"><h2 tabindex="-1">${item?'Edit course':'New course'}</h2><button type="button" class="under" id="cancelCourse">Cancel</button></div>
   <div class="course-photo">
    <img alt="Course photo preview" hidden>
    <div class="course-photo-tools">
     <label for="coursePhoto">Course photo</label>
     <input type="file" id="coursePhoto" accept="image/jpeg,image/png,image/webp" hidden>
     <button type="button" class="btn secondary" id="chooseCoursePhoto" aria-describedby="coursePhotoHint">Choose photo</button>
     <small id="coursePhotoHint">JPG, PNG or WebP up to 10 MB. A landscape photo works well.</small>
    </div>
   </div>
   <label>Course name<input name="title" required dir="auto" placeholder="e.g. Quran recitation"></label>
   <label>Course details<textarea name="details" rows="3" required dir="auto" placeholder="Who can join, what they will learn and how classes work"></textarea></label>
   <div class="course-meta">
    <label>Duration (optional)<input name="duration" dir="auto" placeholder="e.g. 6 weeks"></label>
    <label>Class times (optional)<input name="timing" dir="auto" placeholder="e.g. Sundays, 10 AM IST"></label>
   </div>
   <p class="course-note">Students will enquire on WhatsApp.</p>
   <p id="courseStatus" role="status"></p>
   <div class="catalog-actions course-save">
    <button type="submit" class="btn secondary" value="draft">${item?.published?'Unpublish':'Save draft'}</button>
    <button type="submit" class="btn" value="publish">${item?.published?'Save changes':'Publish course'}</button>
   </div>
   ${item?'<button type="button" class="under" id="deleteCourse">Delete course</button>':''}
  </form>`;
  const form=get<HTMLFormElement>('form'),file=get<HTMLInputElement>('#coursePhoto');
  const image=get<HTMLImageElement>('.course-photo img'),status=get('#courseStatus');
  const buttons=form.querySelectorAll<HTMLButtonElement>('button[type=submit]');
  const enable=(value:boolean)=>buttons.forEach(button=>button.disabled=!value);
  const field=(key:string)=>form.elements.namedItem(key) as HTMLInputElement|HTMLTextAreaElement;
  for(const key of fields){
   field(key).maxLength=listingLimits[key];
   field(key).value=item?.[key]||'';
  }
  const choose=get<HTMLButtonElement>('#chooseCoursePhoto');
  choose.onclick=()=>file.click();
  if(item){image.src=imageURL(item);image.hidden=false;choose.textContent='Change photo'}
  form.oninput=()=>{dirty=true};
  get('#cancelCourse').onclick=async()=>{
   if(dirty&&!await actions.confirm({title:'Discard changes?',message:'Unsaved course details and photo will be lost.',action:'Discard',danger:true}))return;
   if(form.isConnected)list(item?'edit-'+id:'addCourse');
  };
  file.onchange=async()=>{
   const input=file.files?.[0];if(!input)return;
   const token=++attempt;
   enable(false);choose.disabled=true;choose.textContent='Preparing photo…';status.textContent='';
   try{
    const next=await compress(input);
    if(token!==attempt||!form.isConnected)return;
    release();photo=next;objectURL=URL.createObjectURL(next);
    image.src=objectURL;image.hidden=false;status.textContent='';
   }catch(error){
    if(token!==attempt||!form.isConnected)return;
    status.textContent=(error as Error).message+' The previous photo is unchanged.';
   }finally{
    if(token===attempt){
     enable(true);file.value='';choose.disabled=false;
     choose.textContent=image.hidden?'Choose photo':'Change photo';
    }
   }
  };
  async function save(method:'POST'|'PUT'|'DELETE',published:boolean){
   if(saving||!form.isConnected)return;
   const data=new FormData();
   data.set('id',id);
   if(item)data.set('revision',item.revision);
   if(method!=='DELETE'){
    for(const key of fields)data.set(key,field(key).value.trim());
    data.set('published',String(published));
    if(photo)data.set('photo',photo,'course.jpg');
   }
   form.inert=saving=true;
   status.textContent='Saving…';
   try{
    const saved=await actions.save(method,data);
    const channel='almisbah-public-update',event={type:'settings',at:Date.now()};
    try{localStorage.setItem(channel,JSON.stringify(event))}catch{}
    try{const updates=new BroadcastChannel(channel);updates.postMessage(event);updates.close()}catch{}
    if(!form.isConnected)return;
    items=items.filter(row=>row.id!==id);
    if(method!=='DELETE')items.unshift(saved);
    list(method==='DELETE'?'addCourse':'edit-'+id);
    actions.notify(method==='DELETE'?'Course deleted':published?'Course published':'Draft saved');
   }catch(error){
    status.textContent=(error as Error).message;
   }finally{
    form.inert=saving=false;
   }
  }
  form.onsubmit=async event=>{
   event.preventDefault();
   if(saving||buttons[0].disabled)return;
   if(!item&&!photo){status.textContent='Choose a photo for this course.';choose.focus();return}
   for(const key of ['title','details']){
    if(!field(key).value.trim()){status.textContent='Enter a course name and details.';field(key).focus();return}
   }
   const published=(event.submitter as HTMLButtonElement|null)?.value==='publish';
   if(published!==!!item?.published&&!await actions.confirm(published?
    {title:'Publish course?',message:'Students will see this course on Home and Courses and can enquire on WhatsApp.',action:'Publish'}:
    {title:'Unpublish course?',message:'The course will be hidden from students and saved as a draft.',action:'Unpublish'}))return;
   await save(item?'PUT':'POST',published);
  };
  if(item)get('#deleteCourse').onclick=async()=>{
   if(await actions.confirm({title:'Delete course?',message:'Permanently delete “'+item.title+'” and its photo?',action:'Delete',danger:true}))await save('DELETE',false);
  };
  get('h2').focus({preventScroll:true});
  form.scrollIntoView({block:'nearest'});
 }
 list();
 return {dirty:()=>dirty||saving,dispose:release};
}
