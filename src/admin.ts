import {alertControl,restoreAlerts,stopAlerts} from './admin-alerts';
import {bindStudio,studioLayout,labels,organiseFields,pageFor} from './studio-layout';
import {textStudio} from './text-studio';
import {courseControls} from './course-controls';
import {available,slots} from './course';
import {editableSections,feeQuote,legacyFee,validatedSettings,settingsSignature,normalizeFeeInput,received,due,studentCode,paymentState,financeLocked,canFinalize,MONGO_FREE_REFERENCE_BYTES,NEON_FREE_REFERENCE_BYTES,MAX_STORAGE,storageUsage,type StorageMetrics,type Finance,type SiteSettings} from './shared';
import {compress} from './photo';
type Student=Finance&{guardianConfirmed?:boolean;correctionReason?:string;changes?:{at:string;note:string}[];linkSentAt?:string;updatedAt?:string;_id:string;studentCode?:string;student:string;age:string;guardian:string;mobile:string;email:string;city:string;education:string;language:string;batch:string;status:string;createdAt:string;guardianConsent:boolean;consent:boolean;privacyVersion?:string};
import {confirmSignOut,brand,editorHint,pageRoutes,routeForPage,sidebar,sessionClock,dashboard,phoneMenu,type Summary} from './admin-home';
const root=document.querySelector<HTMLElement>('#admin')!;
let directPage=new URLSearchParams(location.search).get('edit');
const directLanguage=new URLSearchParams(location.search).get('lang');
const escape=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
let batchFilter='';
let gridMode=false;let selected='Overview',page=1,q='',status='',students:Student[]=[],total=0;
function pageFromLocation(){
 const path=location.pathname.replace(/\/+$/,'');
 const slug=path==='/admin/login'?new URLSearchParams(location.search).get('next'):path.startsWith('/admin/')?path.slice('/admin/'.length):location.hash.slice(1);
 return Object.keys(pageRoutes).find(key=>pageRoutes[key]===slug)||'Overview';
}
let loadRevision=0;
let editorDirty=()=>false;
let disposeStudio=()=>{};
let historyIndex=0,restoring=false,signingOut=false;
const dirtyDialog=()=>document.querySelector('dialog[open][data-unsaved]');
function recordInput(event:Event){
 const dialog=(event.target as Element).closest('dialog');
 if(dialog?.querySelector('#changeStatus,#receiptAmount,#doneLine'))dialog.dataset.unsaved='true';
}
document.addEventListener('input',recordInput);
document.addEventListener('change',recordInput);
document.addEventListener('close',event=>{
 if(event.target instanceof HTMLDialogElement)delete event.target.dataset.unsaved;
},true);
// The browser's Escape action and the profile's close button bypass route navigation.
function confirmDialogExit(event:Event){
 if(event.type==='click'&&!(event.target instanceof Element&&event.target.closest('dialog .close')))return;
 const dialog=dirtyDialog();
 if(!dialog?.querySelector('#changeStatus,#receiptAmount'))return;
 if(!(event.target instanceof Element)||event.target.closest('dialog')!==dialog)return;
 if(!window.confirm('Close this student record and discard your changes?')){
  event.preventDefault();event.stopPropagation();
 }
}
document.addEventListener('cancel',confirmDialogExit,true);
document.addEventListener('click',confirmDialogExit,true);
function canLeaveEditor(){
 if(signingOut)return false;
 if(dirtyDialog())return window.confirm('Discard unsaved changes and leave this page?');
 return !editorDirty()||window.confirm(selected==='Courses'?'Leave Courses and discard unsaved changes?':'Leave the editor? Unsaved edits will be lost and any pending public check will stop.');
}
window.addEventListener('beforeunload',event=>{
 if(!signingOut&&(editorDirty()||dirtyDialog())){event.preventDefault();event.returnValue=true}
});
function closeDialogs(){
 for(const dialog of [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].reverse())dialog.close('cancel');
}
async function navigate(next:string){
 if(!Object.hasOwn(pageRoutes,next)||!root.querySelector('#view')||!canLeaveEditor())return;
 selected=next;
 const route=routeForPage(next);
 if(location.pathname!==route||location.hash||location.search)history.pushState({index:++historyIndex},'',route);
 frame();window.scrollTo({top:0,behavior:'instant'});await load();
}
window.addEventListener('popstate',event=>{
 if(!root.querySelector('#view')){location.reload();return}
 if(restoring){restoring=false;return}
 const nextIndex=event.state?.index??0;
 if(!canLeaveEditor()){
  if(historyIndex!==nextIndex){restoring=true;history.go(historyIndex-nextIndex)}
  else history.replaceState({index:historyIndex},'',routeForPage(selected));
  return;
 }
 historyIndex=nextIndex;closeDialogs();
 selected=pageFromLocation();frame();window.scrollTo({top:0,behavior:'instant'});void load();
});
const ownerClock=sessionClock(()=>endSession());
function endSession(expired=true){
 stopAlerts();
 window.clearTimeout(backupTick);
 ownerClock.clear();
 if(!root.querySelector('#view'))return;
 ++loadRevision;
 disposeStudio();closeDialogs();
 document.querySelectorAll('body>dialog,.admin-toast,#print-export').forEach(el=>el.remove());
 students=[];page=backupPage=1;q=status=batchFilter=backupQuery='';total=0;
 editorHint(false);root.inert=false;signingOut=false;
 if(!expired)history.replaceState(null,'','/admin/login/');
 login(expired?'Session ended. Sign in again.':'');
}
window.addEventListener('storage',event=>{
 if(event.key==='admin-editor'&&event.newValue===null)endSession();
});
window.addEventListener('pagehide',event=>{
 if(event.persisted)document.documentElement.hidden=true;
});
window.addEventListener('pageshow',event=>{
 if(event.persisted){disposeStudio();closeDialogs();location.reload()}
});
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&root.querySelector('#view')&&!signingOut)void api('admin/editor-access').catch(()=>{});
});
type ConfirmOptions={title:string;message:string;action:string;danger?:boolean};
function confirmAction(options:ConfirmOptions):Promise<boolean>{
 return new Promise(resolve=>{
  const opener=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const dialog=document.createElement('dialog');dialog.className='confirm-dialog'+(options.danger?' dangerous':'');dialog.setAttribute('aria-labelledby','confirm-title');dialog.setAttribute('aria-describedby','confirm-description');
  const symbol=document.createElement('div');symbol.className='confirm-symbol';symbol.setAttribute('aria-hidden','true');symbol.textContent=options.danger?'!':'✓';
  const title=document.createElement('h2');title.id='confirm-title';title.textContent=options.title;
  const description=document.createElement('p');description.id='confirm-description';description.textContent=options.message;
  const actions=document.createElement('div');actions.className='confirm-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.className='btn secondary';cancel.textContent='Cancel';cancel.autofocus=true;
  const accept=document.createElement('button');accept.type='button';accept.className='btn confirm-primary';accept.textContent=options.action;
  cancel.onclick=()=>dialog.close('cancel');accept.onclick=()=>dialog.close('confirm');actions.append(cancel,accept);dialog.append(symbol,title,description,actions);
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close('cancel')});
  dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close('cancel')});
  dialog.addEventListener('close',()=>{const accepted=dialog.returnValue==='confirm';dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});resolve(accepted)},{once:true});
  document.body.append(dialog);dialog.showModal();cancel.focus();
 });
}
let toastTimer:number|undefined;
function notify(message:string,warning=false){document.querySelector('.admin-toast')?.remove();if(toastTimer!==undefined)window.clearTimeout(toastTimer);const toast=document.createElement('div');toast.className='admin-toast'+(warning?' warning':'');toast.setAttribute('role','status');const mark=document.createElement('span');mark.className='toast-mark';mark.setAttribute('aria-hidden','true');mark.textContent=warning?'!':'✓';const text=document.createElement('span');text.textContent=message;const dismiss=document.createElement('button');dismiss.type='button';dismiss.setAttribute('aria-label','Dismiss notification');dismiss.textContent='×';dismiss.onclick=()=>toast.remove();toast.append(mark,text,dismiss);document.body.append(toast);toastTimer=window.setTimeout(()=>toast.remove(),5500)}

class SessionEnded extends Error{
 constructor(){super('Session ended. Sign in again.')}
}
async function api<T=any>(route:string,method='GET',data?:unknown):Promise<T>{
 const r=await fetch('/api/'+route,{
  method,credentials:'same-origin',cache:'no-store',signal:(route==='admin/logout'||route.startsWith('admin/notifications'))?AbortSignal.timeout(15000):undefined,
  headers:data&&!(data instanceof FormData)?{'Content-Type':'application/json'}:{},
  body:data instanceof FormData?data:data?JSON.stringify(data):undefined
 });
 if(r.status===401&&route.startsWith('admin/')&&route!=='admin/login'){
  if(route==='admin/logout')return undefined as T;
  endSession();
  throw new SessionEnded();
 }
 const a=await r.json().catch(()=>null);
 if(r.status===409&&a?.reviewRequired===true)throw new NeedsReview(a.error);
 if(a===null||!r.ok)throw Error(a?.error||'Service unavailable');
 if(route==='admin/editor-access'&&a.ok===true)ownerClock.sync(a);
 if(route==='admin/editor-access'&&a.ok!==true){
  endSession();throw new SessionEnded();
 }
 return a;
}
function viewHeading(){
 const headings:Record<string,[string,string,string]>={
  'Overview':['Overview','Assalamu Alaikum','Manage Al Misbah admissions in one place.'],
  'Backup':['Admissions','Student backup','Find a deleted application and restore it to the student list.'],
  'Students':['Admissions','Students','Review applications, inspect profiles and update admission status.'],
  'Payments':['Finance','Payments & earnings','Record fees received on WhatsApp and check remaining balances.'],
  'Courses':['Course catalogue','Courses','Manage additional courses on Home and Course. Students enquire on WhatsApp.'],
  'Website editor':['Content studio','Website editor','Edit sections and preview changes before publishing.'],
  'Storage':['Database','Storage overview','Live capacity, database allocation and file usage.']
 };
 return heading(...(headings[selected]||headings.Storage));
}
const placeholder=(size='')=>'<span class="placeholder '+size+'"></span>';
const pendingLayout=(label:string,content:string)=>'<div role="status" aria-label="'+escape(label)+'" aria-busy="true"><div aria-hidden="true" class="pending-layout">'+content+'</div></div>';
function pendingRows(payments=false){
 const labels=payments?['Student','Batch','Date','Amount','Reference','Status']:['Student','WhatsApp','Batch','Admission','Payment','Applied',''];
 const cells=labels.map((label,i)=>{
  if(!payments&&!i)return '<td class="student-name"><div class="student-identity">'+placeholder('avatar')+'<div>'+placeholder('name')+placeholder('short')+placeholder('short')+'</div></div></td>';
  return '<td class="'+(!label?'student-action':'')+'" data-label="'+label+'">'+placeholder(label?'cell':'action')+'</td>';
 }).join('');
 return '<div class="table-scroll '+(payments?'':'student-table')+'"><table><thead><tr>'+labels.map(l=>'<th>'+l+'</th>').join('')+'</tr></thead><tbody>'+('<tr>'+cells+'</tr>').repeat(5)+'</tbody></table></div>';
}
function loader(label:string){
 const tools='<div class="student-tools">'+placeholder('tool').repeat(3)+'</div>';
 const stats=(finance=false)=>'<div class="stats '+(finance?'finance-stats':'')+'">'+
  ('<div class="card"><div class="stat-label">'+placeholder('name')+'</div><div class="stat-value">'+placeholder('number')+'</div></div>').repeat(finance?3:4)+'</div>';
 let body='';
 if(selected==='Students'){
  const card='<article class="student-card"><div class="student-cover">'+placeholder('avatar')+'</div><div class="student-body">'+placeholder('name')+placeholder('short')+placeholder('cell')+placeholder('field').repeat(3)+'</div></article>';
  body='<div class="panel"><div class="toolbar">'+placeholder('search')+placeholder('tool').repeat(4)+'</div>'+(gridMode?'<div class="student-grid">'+card.repeat(8)+'</div>':pendingRows())+'</div>';
 }else if(selected==='Backup'){
  body='<div class="panel">'+placeholder('search')+placeholder('field').repeat(4)+'</div>';
 }else if(selected==='Payments'){
  body=stats(true)+'<section class="panel rev-panel">'+placeholder('title')+tools+placeholder('field')+'<div class="rev-scroll"><div class="rev-canvas">'+placeholder('chart')+'</div></div></section>';
 }else if(selected==='Courses'){
  body='<div class="panel">'+placeholder('tool')+placeholder('field').repeat(3)+'</div>';
 }else if(selected==='Website editor'){
  return pendingLayout(label,'<div class="panel studio-loading">'+placeholder('title')+placeholder('field').repeat(8)+'</div>');
 }else if(selected==='Storage'){
  body='<div class="storage-toolbar">'+placeholder('name')+placeholder('tool')+'</div><div class="daily-plan">'+placeholder('title')+'</div><div class="storage-grid">'+('<div class="panel storage-card">'+placeholder('title')+placeholder('field').repeat(4)+'</div>').repeat(2)+'</div>';
 }else body=stats()+tools+'<div class="panel"><h2>Recent applications</h2>'+pendingRows()+'</div>';
 return viewHeading()+pendingLayout(label,body);
}
function login(message='',ready=true){if(location.pathname.replace(/\/+$/,'')!=='/admin/login'){const next=pageRoutes[pageFromLocation()];history.replaceState(null,'','/admin/login/?next='+encodeURIComponent(next))}root.innerHTML='<div class="login card">'+brand+'<div class="eyebrow" style="margin-top:25px">Secure access</div><h1>Admin sign in</h1><p>Manage admissions, student photos and website content.</p><p class="message" id="message">'+escape(message)+'</p><form id="login"><label>Email<input required type="email" name="email" autocomplete="username" '+(ready?'':'disabled')+'></label><div class="password-group"><label for="adminPassword">Password</label><div class="password-field"><input id="adminPassword" required type="password" name="password" autocomplete="current-password" '+(ready?'':'disabled')+'><button type="button" id="passwordVisibility" aria-label="Show password" aria-pressed="false" aria-controls="adminPassword" '+(ready?'':'disabled')+'></button></div></div><button class="btn" id="signIn" type="submit" '+(ready?'':'disabled')+'>Sign in</button></form><p><a href="/">← Back to website</a></p></div>';
 const password=$<HTMLInputElement>('#adminPassword'),eye=$<HTMLButtonElement>('#passwordVisibility');
 const eyeIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
 const eyeOffIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18M10.6 5.7A10.9 10.9 0 0 1 12 5.5c6.5 0 10 6.5 10 6.5a17 17 0 0 1-3.1 3.8M6 6.5C3.4 8.4 2 12 2 12s3.5 6.5 10 6.5c1.6 0 3-.4 4.2-1M10 10a3 3 0 0 0 4 4"/></svg>';
 const setVisible=(show:boolean)=>{password.type=show?'text':'password';eye.innerHTML=show?eyeOffIcon:eyeIcon;eye.setAttribute('aria-label',show?'Hide password':'Show password');eye.setAttribute('aria-pressed',String(show));eye.title=show?'Hide password':'Show password'};
 setVisible(false);eye.onclick=()=>setVisible(password.type==='password');
 $('#login').addEventListener('submit',async e=>{e.preventDefault();setVisible(false);const f=new FormData(e.target as HTMLFormElement),b=$<HTMLButtonElement>('#signIn');if(b.disabled)return;b.disabled=true;b.classList.add('is-loading');b.setAttribute('aria-busy','true');b.textContent='Signing in…';try{await api('admin/login','POST',Object.fromEntries(f));await api('admin/editor-access');await shell();}catch(e){$('#message').textContent=(e as Error).message;b.disabled=false;b.classList.remove('is-loading');b.removeAttribute('aria-busy');b.textContent='Sign in'}})}
function frame(){
 document.querySelector('.admin-toast')?.remove();
 disposeStudio();
 root.innerHTML='<div class="shell">'+sidebar(selected)+'<main class="main"><div id="view"></div><p class="message" id="message" role="status"></p></main>'+phoneMenu(selected)+'</div>';
 const more=$<HTMLDialogElement>('.admin-more');
 more.onclick=e=>{if(e.target===more)more.close()};
 for(const tab of root.querySelectorAll<HTMLButtonElement>('[data-tab]')){
  tab.onclick=()=>{
   const target=tab.dataset.tab!;
   if(target==='More'){more.showModal();return}
   if(more.open)more.close();
   if(target==='logout'){$('#logout').click();return}
   void navigate(target);
  };
 }
 document.querySelectorAll<HTMLButtonElement>('[data-page]').forEach(b=>b.onclick=()=>void navigate(b.dataset.page!));
 $('#logout').onclick=()=>confirmSignOut(async()=>{
  signingOut=true;root.inert=true;
  try{await api('admin/logout','POST');endSession(false)}
  finally{signingOut=false;root.inert=false}
 },editorDirty()||!!dirtyDialog());
}
const heading=(eyebrow:string,title:string,desc:string)=>'<div class="top"><div><div class="eyebrow">'+eyebrow+'</div><h1>'+title+'</h1><p>'+desc+'</p></div></div>';
const money=(n:number)=>'₹'+n.toLocaleString('en-IN');
const pill=(s:string)=>'<span class="pill '+escape(s)+'">'+escape(s)+'</span>';
const ref=(s:Student)=>s.studentCode||studentCode(s.student,s._id);
const paymentPill=(s:Finance)=>'<span class="payment-state '+paymentState(s).toLowerCase()+'">'+paymentState(s)+'</span>';
const avatar=(s:Student)=>'<span class="avatar"><span aria-hidden="true">'+escape(Array.from(s.student.trim())[0]?.toUpperCase()||'S')+'</span><img loading="lazy" alt="" src="/api/admin/students/'+escape(s._id)+'/photo"></span>';
function table(items:Student[]){return items.length?'<div class="table-scroll student-table"><table><thead><tr><th>Student</th><th>WhatsApp</th><th>Batch</th><th>Admission</th><th>Payment</th><th>Applied</th><th></th></tr></thead><tbody>'+items.map(s=>'<tr><td class="student-name"><div class="student-identity">'+avatar(s)+'<div><strong>'+escape(s.student)+'</strong><small class="student-ref">'+escape(ref(s))+'</small><span class="muted">'+escape(s.city)+'</span></div></div></td><td data-label="WhatsApp">'+escape(s.mobile)+'</td><td data-label="Batch">'+escape(s.batch)+'</td><td data-label="Admission">'+pill(s.status)+'</td><td data-label="Payment">'+paymentPill(s)+'</td><td data-label="Applied">'+escape(new Date(s.createdAt).toLocaleDateString('en-IN'))+'</td><td class="student-action"><button class="btn secondary" data-student="'+escape(s._id)+'">View profile</button><button class="btn secondary" data-finance="'+escape(s._id)+'">Payment</button></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No applications match this view.</div>'}
function cards(items:Student[]){return items.length?'<div class="student-grid">'+items.map(s=>'<article class="student-card"><div class="student-cover">'+avatar(s)+pill(s.status)+'</div><div class="student-body"><h3>'+escape(s.student)+'</h3><small class="student-ref">'+escape(ref(s))+'</small><p>'+escape(s.city)+' · '+escape(s.batch)+'</p>'+paymentPill(s)+'<div class="student-meta"><span>Received<strong>'+money(received(s))+'</strong></span><span>Discount<strong>'+money(s.discount||0)+'</strong></span></div><button class="btn secondary" data-student="'+escape(s._id)+'">Open profile ↗</button><button class="btn secondary" data-finance="'+escape(s._id)+'">Payment</button></div></article>').join('')+'</div>':'<div class="empty">No applications found.</div>'}
function bindRows(items:Student[]){document.querySelectorAll<HTMLButtonElement>('[data-student]').forEach(b=>b.onclick=()=>profile(items.find(s=>s._id===b.dataset.student)!));document.querySelectorAll<HTMLButtonElement>('[data-finance]').forEach(b=>b.onclick=()=>void financeProfile(items.find(s=>s._id===b.dataset.finance)!));document.querySelectorAll<HTMLImageElement>('.avatar img').forEach(img=>{const fail=()=>{img.hidden=true};img.addEventListener('error',fail);if(img.complete&&!img.naturalWidth)fail()})}
function attachShortcuts(d:HTMLDialogElement,s:Student){
 const tools=document.createElement('div');tools.className='student-tools';
 const phone=s.mobile.replace(/\D/g,'');
 const draft=(label:string,text:string)=>{
  if(!phone)return;
  const a=document.createElement('a');
  a.className='btn secondary';a.textContent=label+' ↗';
  a.href='https://wa.me/'+phone+'?text='+encodeURIComponent('Assalamu Alaikum. Al Misbah · '+ref(s)+' · '+s.batch+'\n'+text);
  a.target='_blank';a.rel='noopener noreferrer';tools.append(a);
 };
 if(s.age==='Under 18'&&!s.guardianConfirmed){
  draft('Ask guardian','Please confirm privately that you are the parent or guardian and approve this application.');
  const note=document.createElement('p');
  note.textContent='Confirm this guardian before sending a payment reminder or class invitation.';
  tools.append(note);d.querySelector('h2')?.after(tools);return;
 }
 const balance=s.fee===undefined?'':(' Balance '+money(due(s))+'.');
 draft('WhatsApp',s.fee===undefined?'Please contact me about this application.':'Received '+money(received(s))+'.'+balance);
 if(s.correctionReason)draft('Request correction','Please check the following detail and reply privately: '+s.correctionReason);
 if(s.fee!==undefined&&due(s)>0&&s.status!=='rejected')draft('Fee reminder','The remaining balance is '+money(due(s))+'. Please message me before paying if you have already sent it.');
 if(s.status==='approved')draft('Class invitation','Your admission is confirmed. I will share your class details here. Please keep the invitation private.');
 if(s.status==='approved'){
  const sent=document.createElement('button');sent.className='btn secondary';
  sent.textContent=s.linkSentAt?'Link sent · undo':'Mark class link sent';
  sent.onclick=async()=>{
   sent.disabled=true;
   try{
    await api('admin/students/'+s._id,'PATCH',{ifMatch:s.updatedAt,linkSent:!s.linkSentAt});
    d.close();await load();notify('Class link status saved.');
   }catch(e){sent.disabled=false;notify((e as Error).message,true)}
  };
  tools.append(sent);
 }
 d.querySelector('h2')?.after(tools);
}
function studentReview(d:HTMLDialogElement,s:Student){
 const panel=document.createElement('section');
 const fields=['student','mobile','email','city','education',...(s.age==='Under 18'?['guardian']:[])];
 panel.innerHTML='<label>Reason or private note<input id="reason" maxlength="220" placeholder="Required for corrections and rejection"></label>'+
  '<label class="check" hidden><input id="settled" type="checkbox"> Payment settled with family</label>'+
  '<details><summary>Correct application details</summary><label>Field<select id="correctField">'+fields.map(k=>'<option>'+k+'</option>').join('')+'</select></label>'+
  '<label>Corrected value<input id="correctValue" maxlength="100"></label><button class="btn secondary" id="correct">Save correction</button></details>'+
  (s.changes?.length?'<details><summary>Change history</summary>'+s.changes.slice().reverse().map(c=>'<p>'+new Date(c.at).toLocaleString('en-IN')+' · '+escape(c.note)+'</p>').join('')+'</details>':'');
 const status=d.querySelector<HTMLSelectElement>('#changeStatus')!;
 status.parentElement!.after(panel);
 const settled=panel.querySelector<HTMLInputElement>('#settled')!;
 const reason=panel.querySelector<HTMLInputElement>('#reason')!;
 const saveStatus=d.querySelector<HTMLButtonElement>('#saveStatus')!;
 const review=document.createElement('div');
 review.className='review-tasks';
 const isMinor=s.age==='Under 18';
 review.innerHTML=(isMinor?'<div class="guardian-step"><p>'+(
  s.guardianConfirmed?'Guardian confirmed privately.':'Contact the guardian privately before approving this application.')+
  '</p><button class="btn secondary" id="guardianConfirmed">'+(s.guardianConfirmed?'Undo guardian confirmation':'Mark guardian confirmed')+'</button></div>':'')+
  '<details '+(s.correctionReason?'open':'')+'><summary>Request a correction</summary>'+
  '<label>What should the family check?<input id="correctionReason" maxlength="220" placeholder="For example, confirm the class year"></label>'+
  '<small>Write only details that are safe to share. Save first, then use the WhatsApp draft.</small>'+
  '<div class="student-tools"><button class="btn secondary" id="requestCorrection">Save request</button>'+
  (s.correctionReason?'<button class="btn secondary" id="resolveCorrection">Mark resolved</button>':'')+'</div></details>'+
  '<p id="decisionHelp" role="status"></p>';
 panel.before(review);
 const request=review.querySelector<HTMLInputElement>('#correctionReason')!;
 request.value=s.correctionReason||'';
 const change=async(payload:{guardianConfirmed:boolean}|{correctionReason:string},text:string)=>{
  const buttons=Array.from(d.querySelectorAll<HTMLButtonElement>('button:not(.close):enabled'));
  buttons.forEach(b=>b.disabled=true);
  try{
   await api('admin/students/'+s._id,'PATCH',{ifMatch:s.updatedAt,...payload});
   d.close();await load();notify(text);
  }catch(e){
   const m=d.querySelector('.message')!;m.textContent=(e as Error).message;m.scrollIntoView({block:'nearest'});
   buttons.forEach(b=>b.disabled=false);
  }
 };
 const guardian=review.querySelector<HTMLButtonElement>('#guardianConfirmed');
 if(guardian)guardian.onclick=async()=>{
  if(await confirmAction({title:s.guardianConfirmed?'Undo guardian confirmation?':'Confirm guardian contact?',message:s.guardianConfirmed?'Remove the recorded guardian confirmation.':'Confirm only if you personally checked that the guardian approves this student’s application.',action:s.guardianConfirmed?'Undo':'Confirm guardian'}))
   await change({guardianConfirmed:!s.guardianConfirmed},'Guardian status updated.');
 };
 request.oninput=()=>request.setCustomValidity('');
 review.querySelector<HTMLButtonElement>('#requestCorrection')!.onclick=()=>{
  if(!request.value.trim()){request.setCustomValidity('Enter the detail to check.');request.reportValidity();return}
  void change({correctionReason:request.value.trim()},'Request saved. Open the profile to send the private WhatsApp draft.');
 };
 const resolve=review.querySelector<HTMLButtonElement>('#resolveCorrection');
 if(resolve)resolve.onclick=()=>void change({correctionReason:''},'Correction resolved.');
 const currentSlot=slots.find(slot=>slot===s.batch);
 const assignment=document.createElement('label');
 assignment.textContent='Confirm one session';
 const assigned=document.createElement('select');assigned.id='assignedBatch';
 if(!currentSlot)assigned.add(new Option('Choose a session',''));
 for(const slot of slots)assigned.add(new Option(slot,slot,false,slot===currentSlot));
 assignment.append(assigned);status.closest('label')!.after(assignment);
 const syncDecision=()=>{
  const approving=status.value==='approved'&&s.status!=='approved';
  const guardianMissing=approving&&isMinor&&!s.guardianConfirmed;
  const correctionPending=approving&&!!s.correctionReason;
  assignment.hidden=!approving;
  const needsSlot=approving&&(!assigned.value||assigned.selectedOptions[0]?.disabled);
  const blocked=guardianMissing||correctionPending||needsSlot;
  const exception=approving&&(s.fee===undefined||due(s)>0);
  const rejecting=status.value==='rejected';
  settled.parentElement!.hidden=!rejecting||received(s)===0;
  saveStatus.disabled=blocked;
  reason.required=rejecting||exception;
  reason.setCustomValidity('');
  reason.placeholder=exception?'Explain the fee exception':'Required for corrections and rejection';
  review.querySelector('#decisionHelp')!.textContent=guardianMissing?'Guardian confirmation is required before approval.':correctionPending?'Resolve the requested correction before approving.':needsSlot?'Choose an available session to approve this student.':exception?'Record payment first or document why you are approving with an outstanding fee. No payment will be recorded.':rejecting?'Explain the rejection and verify any settlement with the family.':'';
 };
 // This preview is optional. The approval request checks capacity again under the seat lock.
 let availabilityCheck=0;
 status.onchange=async()=>{
  const check=++availabilityCheck;
  assigned.value=currentSlot||'';
  for(const option of assigned.options)if(option.value){option.disabled=false;option.text=option.value}
  syncDecision();
  if(assignment.hidden)return;
  const live=await api<{ready:boolean;activeCourse?:SiteSettings['course']}>('settings').catch(()=>null);
  if(!live?.ready||!live.activeCourse||check!==availabilityCheck||!d.open||d.inert)return;
  for(const option of assigned.options){
   if(!option.value||available(live.activeCourse,option.value))continue;
   option.disabled=true;option.text=option.value+' (unavailable)';
  }
  syncDecision();
 };
 assigned.onchange=syncDecision;reason.oninput=()=>reason.setCustomValidity('');syncDecision();
 const field=panel.querySelector<HTMLSelectElement>('#correctField')!;
 const value=panel.querySelector<HTMLInputElement>('#correctValue')!;
 const fill=()=>{value.value=String(s[field.value as keyof Student]||'')};
 field.onchange=fill;fill();
 const button=panel.querySelector<HTMLButtonElement>('#correct')!;
 button.onclick=async()=>{
  button.disabled=true;
  try{
   await api('admin/students/'+s._id,'PATCH',{ifMatch:s.updatedAt,field:field.value,value:value.value,reason:panel.querySelector<HTMLInputElement>('#reason')!.value});
   d.close();await load();notify('Correction saved.');
  }catch(e){d.querySelector('.message')!.textContent=(e as Error).message;button.disabled=false}
 };
}
type BackupItem=Pick<Student,'_id'|'student'|'studentCode'|'status'|'batch'|'updatedAt'>&{archivedAt:string;purgeAt:string};
class NeedsReview extends Error {}
let backupQuery='',backupPage=1;
const backupIcon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/></svg>';
const backupDate=(value:string)=>new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})+' IST';
async function moveToBackup(d:HTMLDialogElement,s:Student){
 const button=d.querySelector<HTMLButtonElement>('#deleteStudent')!;
 if(button.disabled||!await confirmAction({
  title:'Move to Backup?',
  message:s.student+' will leave the student list and release any reserved seat. You can restore the application and photo for 3 calendar months. After that, personal details are deleted. Only the name and payment figures are kept for payment records.',
  action:'Move to Backup',danger:true
 })||!d.isConnected||!d.open)return;
 button.disabled=true;
 try{
  const result=await api<{purgeAt:string}>('admin/students/'+s._id,'DELETE',{ifMatch:s.updatedAt});
  if(!d.isConnected)return;
  d.close();backupQuery='';backupPage=1;
  page=1;q=status=batchFilter='';
  await navigate('Students');
  if(selected==='Students'&&root.querySelector('#view'))notify('Moved to Backup. Restore before '+backupDate(result.purgeAt)+'.');
 }catch(e){
  d.querySelector('.message')!.textContent=(e as Error).message;
  button.disabled=false;
 }
}
let backupTick:number|undefined;
function backupTimeLeft(ms:number){
 if(ms<=0)return 'Restore period ended';
 const days=Math.floor(ms/86400000),hours=Math.floor(ms/3600000)%24,minutes=Math.floor(ms/60000)%60;
 const units=(value:number,label:string)=>value+' '+label+(value===1?'':'s');
 const left=days?units(days,'day')+(hours?' '+hours+'h':'')
  :hours?units(hours,'hour')+(minutes?' '+minutes+'m':'')
  :minutes?units(minutes,'minute'):'under a minute';
 return 'Deletes in '+left;
}
function startBackupClock(serverTime:number,rev:number){
 const offset=serverTime-Date.now();
 const tick=()=>{
  if(loadRevision!==rev)return;
  let delay=60000,active=false;
  for(const time of document.querySelectorAll<HTMLTimeElement>('time[data-deadline]')){
   const ms=Date.parse(time.dateTime)-Date.now()-offset;
   time.textContent=backupTimeLeft(ms);
   time.classList.toggle('soon',ms<7*86400000);
   if(ms<=0){
    const menu=time.closest('.backup-row')!.querySelector<HTMLDetailsElement>('.backup-actions')!;
    menu.open=false;menu.hidden=true;
   }else{
    active=true;
    delay=Math.min(delay,ms,ms%60000+100);
   }
  }
  if(active)backupTick=window.setTimeout(tick,Math.max(200,delay));
 };
 tick();
}
function closeBackupMenu(event:Event){
 const open=document.querySelector<HTMLDetailsElement>('.backup-actions[open]');
 if(open&&!open.contains(event.target as Node))open.open=false;
}
document.addEventListener('click',closeBackupMenu);
document.addEventListener('focusin',closeBackupMenu);
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 const menu=document.querySelector<HTMLDetailsElement>('.backup-actions[open]');
 if(menu){menu.open=false;menu.querySelector('summary')?.focus()}
});
async function backupList(rev:number){
 const data=await api<{items:BackupItem[];total:number;serverTime:number}>('admin/backups?'+new URLSearchParams({page:String(backupPage),q:backupQuery}));
 if(rev!==loadRevision)return;
 if(!data.items.length&&backupPage>1){backupPage=Math.max(1,Math.min(backupPage-1,Math.ceil(data.total/25)));void load();return}
 const rows=data.items.map(item=>{
  return '<li class="backup-row"><div class="backup-person"><strong>'+escape(item.student)+'</strong><span>'+escape(item.studentCode)+' · '+escape(item.batch)+' · '+escape(item.status)+'</span></div>'+
   '<div class="backup-dates"><time data-deadline datetime="'+escape(item.purgeAt)+'"></time><span>'+backupDate(item.purgeAt)+'</span></div>'+
   '<details class="backup-actions" name="backup-actions"><summary aria-label="Actions for '+escape(item.student)+'"><svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="10" cy="4" r="1.7"/><circle cx="10" cy="10" r="1.7"/><circle cx="10" cy="16" r="1.7"/></svg></summary>'+
   '<button type="button" data-restore="'+escape(item._id)+'" aria-label="Restore '+escape(item.student)+'"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2"/></svg>Restore</button></details></li>';
 }).join('');
 const empty=backupQuery?'No matching applications. Try another name, number or ID.':'Backup is empty. Deleted applications will appear here for 3 calendar months.';
 $('#view').innerHTML=viewHeading()+'<section class="panel backup-panel">'+
  '<div class="backup-summary">'+backupIcon+'<div><strong>3 calendar months to restore</strong><p>Then we delete the application and photo. Only the name and payment figures stay in the report.</p></div></div>'+
  '<form class="backup-search"><input type="search" id="backupSearch" aria-label="Search backups by name, ID or number" placeholder="Name, ID or number" maxlength="80" value="'+escape(backupQuery)+'"><button class="btn secondary">Search</button>'+(backupQuery?'<button type="button" id="backupClear" class="btn secondary">Clear</button>':'')+'</form>'+
  (rows?'<div class="backup-count">'+data.total+' application'+(data.total===1?'':'s')+' · Earliest deadline first</div><ul class="backup-list">'+rows+'</ul>':'<p class="empty">'+empty+'</p>')+
  (data.total>25?'<div class="toolbar"><button class="btn secondary" id="backupPrev" '+(backupPage<=1?'disabled':'')+'>Previous</button>Page '+backupPage+'<button class="btn secondary" id="backupNext" '+(backupPage*25>=data.total?'disabled':'')+'>Next</button></div>':'')+
  '<button type="button" class="btn secondary" id="backToStudents">View students</button></section>';
 $('.backup-search').onsubmit=event=>{
  event.preventDefault();backupPage=1;backupQuery=$<HTMLInputElement>('#backupSearch').value.trim();void load();
 };
 if(backupQuery)$('#backupClear').onclick=()=>{backupQuery='';backupPage=1;void load()};
 if(data.total>25){
  $('#backupPrev').onclick=()=>{backupPage--;void load()};
  $('#backupNext').onclick=()=>{backupPage++;void load()};
 }
 $('#backToStudents').onclick=()=>void navigate('Students');
 startBackupClock(data.serverTime??Date.now(),rev);
 for(const button of document.querySelectorAll<HTMLButtonElement>('[data-restore]')){
  const item=data.items.find(row=>row._id===button.dataset.restore)!;
  const menu=button.closest('details')!;
  menu.ontoggle=()=>{if(menu.open)button.scrollIntoView({block:'nearest'})};
  button.onclick=async()=>{
   menu.open=false;
   menu.querySelector('summary')?.focus({preventScroll:true});
   if(!await confirmAction({title:'Restore application?',message:'Return '+item.student+' to Students with their original ID, photo and payment history? Approved seats are checked again.',action:'Restore'})||rev!==loadRevision)return;
   button.disabled=true;
   const restore=(pending=false)=>api<{status:string}>('admin/backups/'+item._id+'/restore','POST',{ifMatch:item.updatedAt,pending});
   try{
    const result=await restore().catch(async error=>{
     if(!(error instanceof NeedsReview)||rev!==loadRevision)throw error;
     const yes=await confirmAction({title:'Restore for review?',message:error.message+' Restore as pending without reserving a seat? You can choose an available session in Students when approving.',action:'Restore as pending'});
     if(yes&&rev===loadRevision)return restore(true);
    });
    if(!result||rev!==loadRevision)return;
    page=1;q=status=batchFilter='';
    await load();
    if(selected==='Backup'&&root.querySelector('#view'))notify('Application restored to Students · '+result.status+'.');
   }catch(e){
    if(rev===loadRevision)notify((e as Error).message,true);
   }finally{button.disabled=false}
  };
 }
}

function profile(s:Student){const d=document.createElement('dialog');d.innerHTML='<button class="close" aria-label="Close">×</button><h2>'+escape(s.student)+'</h2><div class="profile"><div><img class="student-photo" alt="Student profile" src="/api/admin/students/'+s._id+'/photo"><p><a class="btn secondary" href="/api/admin/students/'+s._id+'/photo?download=1">Download photo</a></p></div><dl>'+Object.entries({ID:ref(s),Age:s.age,Guardian:s.guardian,WhatsApp:s.mobile,Email:s.email,City:s.city,Education:s.education,Language:s.language,Batch:s.batch,Consent:s.consent?'Yes':'No','Guardian consent':s.guardianConsent?'Yes':'No',Applied:new Date(s.createdAt).toLocaleString('en-IN')}).map(([k,v])=>'<dt>'+escape(k)+'</dt><dd>'+escape(v||'—')+'</dd>').join('')+'</dl></div><hr><label>Application status<select id="changeStatus">'+['pending','approved','rejected'].map(st=>'<option '+(st===s.status?'selected':'')+'>'+st+'</option>').join('')+'</select></label><p class="message" role="status"></p><button class="btn" id="saveStatus">Save status</button> <button class="btn secondary" id="financeStudent">Fee, discount & payments</button> <button class="btn secondary" id="deleteStudent">Delete application</button>';document.body.append(d);attachShortcuts(d,s);studentReview(d,s);d.querySelector<HTMLButtonElement>('.close')!.onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();d.querySelector<HTMLButtonElement>('#financeStudent')!.onclick=()=>{d.close();void financeProfile(s)};d.querySelector<HTMLButtonElement>('#deleteStudent')!.onclick=()=>void moveToBackup(d,s);d.querySelector<HTMLButtonElement>('#saveStatus')!.onclick=async()=>{const b=d.querySelector<HTMLButtonElement>('#saveStatus')!;
 const reason=d.querySelector<HTMLInputElement>('#reason')!;
 if(reason.required&&!reason.value.trim()){reason.setCustomValidity('Enter the reason for this decision.');reason.reportValidity();return}
 const next=d.querySelector<HTMLSelectElement>('#changeStatus')!.value;
 const selectedSlot=d.querySelector<HTMLSelectElement>('#assignedBatch')!.value;
 const assignedBatch=next==='approved'&&s.status!=='approved'&&selectedSlot&&selectedSlot!==s.batch?selectedSlot:undefined;
 if(assignedBatch&&slots.some(slot=>slot===s.batch)){
  const yes=await confirmAction({title:'Change session and approve?',message:'Confirm that '+(s.age==='Under 18'?'the guardian':'the student')+' agreed to move from '+s.batch+' to '+assignedBatch+'. Fees and receipts will stay unchanged.',action:'Approve '+assignedBatch});
  if(!yes||!d.open||b.disabled)return;
 }
 b.disabled=true;d.inert=true;
 try{
  await api('admin/students/'+s._id,'PATCH',{ifMatch:s.updatedAt,reason:reason.value,settled:d.querySelector<HTMLInputElement>('#settled')!.checked,assignedBatch,status:next});
 }catch(e){
  d.inert=false;b.disabled=false;
  const message=d.querySelector('.message')!;message.textContent=(e as Error).message;message.scrollIntoView({block:'nearest'});
  return;
 }
 d.close();page=1;q='';status='';batchFilter='';await navigate('Students');notify('Admission status saved.')
}}
async function financeProfile(s:Student,successMessage=""){
 const initialRevision=loadRevision;
 let site:SiteSettings;
 try{site=await api<SiteSettings>('admin/settings')}catch(e){if(initialRevision===loadRevision)$('#message').textContent=(e as Error).message;return}
 if(initialRevision!==loadRevision)return;
 const fee=s.fee??legacyFee(site,new Date(s.createdAt),s.batch),locked=financeLocked(s),current={...s,fee};
 const d=document.createElement('dialog');d.innerHTML='<button class="close" aria-label="Close">×</button><h2>'+escape(s.student)+'</h2><div class="finance-head"><small>'+escape(ref(s))+'</small>'+paymentPill(current)+'</div><section class="finance-box"><div class="payment-totals"><div><span>Net fee</span><strong>'+money(fee-(s.discount||0))+'</strong></div><div><span>Received</span><strong>'+money(received(s))+'</strong></div><div><span>Balance</span><strong>'+money(due(current))+'</strong></div></div>'+(locked?'<div class="locked-note">🔒 Payment finalized. Fee, batch, discount and receipts are now read-only.</div>':'')+'<label>Selected batch<select id="studentBatch" '+(locked?'disabled':'')+'>'+[...slots,...(slots.some(slot=>slot===s.batch)?[]:[s.batch])].map(b=>'<option '+(b===s.batch?'selected':'')+'>'+b+'</option>').join('')+'</select></label><div class="field-grid"><label>Total fee (₹)<input type="number" min="0" step="1" id="studentFee" value="'+fee+'" '+(locked?'disabled':'')+'></label><label>Discount (₹)<input type="number" min="0" step="1" id="studentDiscount" value="'+(s.discount||0)+'" '+(locked?'disabled':'')+'></label></div><div class="fee-preview" id="feePreview"></div>'+(!locked?'<button class="btn" id="savePrice">Save batch & fee</button><hr><h3>Record received payment</h3><p>Enter only money you have actually received.</p><div class="field-grid"><label>Amount (₹)<input id="receiptAmount" type="number" min="1" step="1" value="'+(due(current)||'')+'"></label><label>Payment date<input id="receiptDate" type="date"></label></div><label>UPI reference (optional)<input id="receiptRef" maxlength="100" placeholder="Leave blank for cash"></label><button class="btn" id="saveReceipt">Record payment</button>':'')+'<h3>Payment history</h3>'+((s.receipts||[]).map(r=>'<div class="receipt-row"><div>'+money(r.amount)+' · '+escape(r.date)+'<small>'+escape(r.reference)+'</small></div>'+(r.voided?'<span class="muted">Voided'+(r.voidReason?' · '+escape(r.voidReason):'')+'</span>':locked?'':'<button class="under" data-void="'+escape(r.id)+'">Void</button>')+'</div>').join('')||'<p>No receipts recorded yet.</p>')+(!locked?'<div class="finalize-box"><strong>Finalize payment</strong><p>Only after the balance is cleared. Finalizing permanently locks this payment record.</p><button class="btn" id="finalizePayment" '+(canFinalize(current)?'':'disabled')+'>Finalize & lock</button></div>':'')+'<p class="message" role="status"></p></section>';
 if(typeof s.admissionFee==='number'&&s.admissionFee<=fee){
  const split=document.createElement('p');
  split.textContent='Course '+money(fee-s.admissionFee)+' + admission '+money(s.admissionFee)+' included in total';
  d.querySelector('.payment-totals')?.after(split);
 }
 document.body.append(d);attachShortcuts(d,s);d.querySelector<HTMLButtonElement>('.close')!.onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();
 if(successMessage){const notice=document.createElement('div');notice.className='finance-success';notice.setAttribute('role','status');notice.textContent='✓ '+successMessage;d.querySelector('.finance-head')?.after(notice)}
 const field=(id:string)=>d.querySelector<HTMLInputElement>('#'+id)!;
 const priceInfo=d.querySelector<HTMLElement>('#feePreview')!;
 const paid=received(s),remaining=due(current);
 const summary=(net:number)=>'Net '+money(net)+' · received '+money(paid)+' · due '+money(net-paid);
 priceInfo.textContent=summary(fee-(s.discount||0));
 if(locked)return;
 let receiptAttempt='',previousEntry='';
 const totalInput=field('studentFee'),discountInput=field('studentDiscount');
 const select=d.querySelector<HTMLSelectElement>('#studentBatch')!;
 const paymentInput=field('receiptAmount'),paymentDate=field('receiptDate');
 const savePrice=d.querySelector<HTMLButtonElement>('#savePrice')!;
 const saveReceipt=d.querySelector<HTMLButtonElement>('#saveReceipt')!;
 const finalize=d.querySelector<HTMLButtonElement>('#finalizePayment')!;
 const voidButtons=d.querySelectorAll<HTMLButtonElement>('[data-void]');
 for(const input of [totalInput,discountInput]){
  input.required=true;input.max='9999999';input.setAttribute('aria-describedby','feePreview');
 }
 priceInfo.setAttribute('role','status');
 paymentInput.required=true;paymentInput.max=String(remaining);
 paymentDate.required=true;
 paymentDate.value=paymentDate.max=new Date(Date.now()+19800000).toISOString().slice(0,10);
 const hint=document.createElement('p');hint.className='fee-preview';hint.id='paymentHint';hint.setAttribute('aria-live','polite');
 field('receiptRef').parentElement?.after(hint);
 for(const input of [paymentInput,paymentDate])input.setAttribute('aria-describedby',hint.id);
 // The payment API operates on saved amounts only. Never mix a pending
 // price or session change with a receipt, void, or finalization.
 function updateFinance(){
  const amount=paymentInput.valueAsNumber,total=totalInput.valueAsNumber,discount=discountInput.valueAsNumber;
  const net=total-discount;
  const dirty=total!==fee||discount!==(s.discount||0)||select.value!==s.batch;
  const invalid=!totalInput.validity.valid||!discountInput.validity.valid?'Enter the fee and discount as whole rupees. Enter 0 explicitly for no charge.':
   discount>total?'Discount exceeds the fee.':net<paid?'Net fee cannot be less than payments already received.':'';
  const blocked=dirty||!!invalid;
  priceInfo.textContent=invalid||summary(net)+(dirty?' · Save the changes before recording a payment.':'');
  savePrice.disabled=!!invalid;
  finalize.disabled=blocked||!canFinalize(current);
  voidButtons.forEach(btn=>btn.disabled=blocked);
  const error=blocked?'Save or undo the batch and fee changes first.':remaining===0?'Balance cleared.':
   !Number.isInteger(amount)||amount<1?'Enter a positive whole rupee amount.':amount>remaining?'Amount exceeds balance.':
   !paymentDate.validity.valid?'Choose a payment date up to today (IST).':'';
  saveReceipt.disabled=!!error;
  hint.textContent=error||'Balance after entry  '+money(remaining-amount);
 }
 for(const input of [totalInput,discountInput,paymentInput,paymentDate])input.addEventListener('input',updateFinance);
 select.onchange=updateFinance;
 updateFinance();
 if(typeof Worker!=='undefined'){
  const ledger=new Worker('/ledger-worker.js?v=1');
  let request=0;
  const preview=()=>ledger.postMessage({request:++request,fee,discount:s.discount||0,receipts:(s.receipts||[]).map(r=>({amount:r.amount,voided:!!r.voided})),amount:Number(paymentInput.value)});
  ledger.onmessage=({data})=>{
   if(data.request!==request||data.balance===null||saveReceipt.disabled)return;
   hint.textContent=data.balance===-2?'Amount exceeds balance.':data.balance<0?'Check fee and payment amounts.':'Balance after entry  '+money(data.balance);
  };
  paymentInput.addEventListener('input',preview);preview();
  d.addEventListener('close',()=>ledger.terminate(),{once:true});
 }
 const save=async(v:{action:string;[key:string]:unknown})=>{
  updateFinance();
  if((v.action==='price'?savePrice:v.action==='receipt'?saveReceipt:v.action==='finalize'?finalize:voidButtons[0])?.disabled)return;
  const controls=Array.from(d.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLButtonElement>('button:not(.close),input,select')),old=controls.map(b=>b.disabled);
  controls.forEach(b=>b.disabled=true);
  const send=(reviewedHistory=false)=>api('admin/students/'+s._id+'/finance','PATCH',{...v,ifMatch:s.updatedAt,...(reviewedHistory?{reviewedHistory:true}:{})});
  const unlock=()=>controls.forEach((b,i)=>b.disabled=old[i]);
  try{
   try{await send()}catch(e){
    if(!(e instanceof NeedsReview)||v.action!=='receipt'||!d.open||initialRevision!==loadRevision)throw e;
    const confirmed=await confirmAction({title:'Is this a separate payment?',
     message:e.message+' Check the original transaction before adding '+money(Number(v.amount))+' for '+s.student+' on '+v.date+'.',
     action:'Record separate payment',danger:true});
    if(!d.open||initialRevision!==loadRevision)return;
    if(!confirmed){unlock();return}
    await send(true);
   }
  }catch(e){
   if(d.isConnected){
    const message=d.querySelector('.message')!;
    message.classList.remove('success-message');message.textContent=(e as Error).message;
    message.scrollIntoView({block:'nearest'});unlock();
   }else notify((e as Error).message,true);
   return;
  }
  if(!d.isConnected||!d.open||initialRevision!==loadRevision)return;
  d.close();
  if(v.action==='finalize'){await navigate('Payments');notify('Payment finalized and locked.');return}
  const message=v.action==='receipt'?'Payment recorded successfully.':v.action==='price'?'Batch and fee saved.':'Receipt voided.';
  // Reload the current data after the write. Do not report a successful write as a failure if a refresh fails.
  const refreshed=initialRevision+1;
  await load();
  if(loadRevision!==refreshed)return;
  try{const list=await api<{items:Student[]}>('admin/students?'+new URLSearchParams({q:s._id}));if(loadRevision!==refreshed)return;const fresh=list.items.find(x=>x._id===s._id);if(fresh){await financeProfile(fresh,message);return}}catch{}
  if(loadRevision===refreshed)notify(message+' Refresh the student to view the latest details.');
 };
 savePrice.onclick=()=>void save({action:'price',fee:totalInput.valueAsNumber,discount:discountInput.valueAsNumber,batch:select.value});
 saveReceipt.onclick=async()=>{
 updateFinance();
 if(saveReceipt.disabled)return;
 const amount=paymentInput.valueAsNumber,date=paymentDate.value,reference=field('receiptRef').value;
 const entry=JSON.stringify([amount,date,reference.trim()]);
 if(previousEntry!==entry){previousEntry=entry;receiptAttempt=crypto.randomUUID()}
 if(await confirmAction({title:'Record received payment?',message:'Record '+money(amount)+' from '+s.student+' ('+ref(s)+') on '+date+'. New balance '+money(due(current)-amount)+'. Only confirm if the money has actually been received.',action:'Record payment'}))void save({action:'receipt',amount,date,reference,operationId:receiptAttempt})};
 finalize.onclick=async()=>{if(await confirmAction({title:'Finalize and lock payment?',message:'Finalize '+s.student+'’s payment record. After confirmation, its fee, batch, discount and receipts cannot be changed.',action:'Finalize & lock',danger:true}))void save({action:'finalize'})};
 d.querySelectorAll<HTMLButtonElement>('[data-void]').forEach(b=>b.onclick=()=>{
  const row=b.closest('.receipt-row')!;
  const form=document.createElement('form');
  form.className='void-form';
  form.innerHTML='<label>Why is this receipt incorrect?<input name="reason" required maxlength="200" placeholder="For example, duplicate entry"></label><button class="btn">Review void</button> <button type="button" class="btn secondary">Cancel</button>';
  b.hidden=true;row.after(form);
  const field=form.querySelector('input')!;field.focus();
  field.oninput=()=>field.setCustomValidity('');
  form.querySelector<HTMLButtonElement>('button[type=button]')!.onclick=()=>{form.remove();b.hidden=false;b.focus()};
  form.onsubmit=async event=>{
   event.preventDefault();
   const reason=field.value.trim();
   if(!reason){field.setCustomValidity('Enter the reason for voiding this receipt.');field.reportValidity();return}
   if(await confirmAction({title:'Void this receipt?',message:'Reason: '+reason+'. This removes the receipt from totals. No refund will be sent.',action:'Void receipt',danger:true}))void save({action:'void',id:b.dataset.void,reason});
  };
 });

}
async function overview(rev:number){
 const [s,list]=await Promise.all([api<Summary>('admin/summary'),api<{items:Student[]}>('admin/students?page=1')]);
 if(rev!==loadRevision)return;
 $('#view').innerHTML=dashboard(s,escape)+'<div class="panel"><h2>Recent applications</h2>'+table(list.items.slice(0,8))+'</div>';
 alertControl($('#view'),api);
 bindRows(list.items);
 const show=(filter:string)=>{q='';batchFilter='';page=1;status=filter;void navigate('Students')};
 $('#newApps').onclick=()=>show('pending');
 $('#pendingLinks').onclick=()=>show('link-pending');
 $('#pendingDues').onclick=()=>show('due');
 $('#pendingChanges').onclick=()=>show('correction');
 $('#overviewPayment').onclick=openPaymentSearch;
 $('#quickCourse').onclick=async()=>{
  await navigate('Courses');
  if(selected==='Courses')$('#addCourse')?.click();
 };
 $('#quickEditor').onclick=()=>void navigate('Website editor');
 if(s.cleanupPending)$('#cleanPhotos').onclick=()=>void navigate('Storage');
}
async function list(rev:number){const r=await api<{items:Student[];total:number;page:number}>('admin/students?'+new URLSearchParams({q,status,batch:batchFilter,page:String(page)}));if(rev!==loadRevision)return;students=r.items;total=r.total;$('#view').innerHTML='<div class="student-heading">'+viewHeading()+'<button class="btn secondary" id="openBackup">'+backupIcon+'Backup</button></div>'+'<div class="panel"><div class="toolbar"><input id="search" aria-label="Search students by name, ID or number" placeholder="Search name, ID or number" value="'+escape(q)+'"><select id="filter" aria-label="Filter by admission status" style="width:auto">'+['','pending','approved','rejected','link-pending','due','correction'].map(s=>'<option value="'+s+'" '+(s===status?'selected':'')+'>'+(s==='link-pending'?'Link pending':s==='due'?'Balance due':s==='correction'?'Correction needed':s?s[0].toUpperCase()+s.slice(1):'All statuses')+'</option>').join('')+'</select><select id="batchFilter" aria-label="Filter by session">'+['',...slots,'Either','Afternoon','Both'].map(b=>'<option value="'+b+'" '+(b===batchFilter?'selected':'')+'>'+(b||'All sessions')+'</option>').join('')+'</select><button class="btn secondary" id="applyFilter">Search</button><div class="segmented"><button id="tableMode" class="'+(!gridMode?'on':'')+'">☷ List</button><button id="gridMode" class="'+(gridMode?'on':'')+'">▦ Grid</button></div><select id="exportFormat" aria-label="Export format"><option value="csv">Google Sheets / CSV</option><option value="excel">Excel (.xlsx)</option><option value="word">Word (.docx)</option><option value="pdf">PDF (Save as PDF)</option><option value="print">Print</option></select><button class="btn" id="export">Export ↓</button></div>'+(gridMode?cards(students):table(students))+'<div class="toolbar"><button class="btn secondary" id="prev" '+(page<=1?'disabled':'')+'>Previous</button><span class="muted">Page '+page+' · '+total+' records</span><button class="btn secondary" id="next" '+(page*50>=total?'disabled':'')+'>Next</button></div></div>';bindRows(students);$('#openBackup').onclick=()=>{backupPage=1;backupQuery='';void navigate('Backup')};$('#tableMode').onclick=()=>{gridMode=false;void load()};$('#gridMode').onclick=()=>{gridMode=true;void load()};$('#applyFilter').onclick=()=>{q=$<HTMLInputElement>('#search').value;status=$<HTMLSelectElement>('#filter').value;batchFilter=$<HTMLSelectElement>('#batchFilter').value;page=1;void load()};$('#search').onkeydown=e=>{if(e.key==='Enter')$('#applyFilter').click()};$('#batchFilter').onchange=$('#filter').onchange=()=>$('#applyFilter').click();$('#prev').onclick=()=>{page--;void load()};$('#next').onclick=()=>{page++;void load()};$('#export').onclick=()=>reviewExport(rev);
}

function exportRow(s:Student,detailed:boolean){
 if(!detailed)return {Student:s.student,ID:ref(s),Batch:s.batch,Status:s.status};
 return {
  Student:s.student,ID:ref(s),Age:s.age,Guardian:s.guardian,Mobile:s.mobile,Email:s.email,
  City:s.city,Education:s.education,Language:s.language,Batch:s.batch,Status:s.status,
  PaymentStatus:paymentState(s),Applied:s.createdAt,Fee:s.fee,Discount:s.discount||0,
  Received:received(s),Balance:s.fee===undefined?'Not set':due(s),Consent:s.consent,
  GuardianConsent:s.guardianConsent,PrivacyVersion:s.privacyVersion||'Previous version'
 };
}

function reviewExport(rev:number){
 if(!total||!students.length){notify('No students to export.',true);return}
 const filters={q,status,batch:batchFilter};
 const count=total;
 const format=$<HTMLSelectElement>('#exportFormat');
 const formatCode=format.value;
 const scope=[batchFilter||'All sessions',status||'All statuses',q?'Search “'+q+'”':''].filter(Boolean).join(' · ');
 const d=document.createElement('dialog');
 d.className='export-review';d.setAttribute('aria-labelledby','exportTitle');
 d.innerHTML='<form><div class="eyebrow">Review export</div><h2 id="exportTitle">'+count+' student'+(count===1?'':'s')+' · '+escape(format.selectedOptions[0].textContent)+'</h2>'+
  '<p>'+escape(scope)+' · All matching pages</p>'+
  '<label>Fields to include<select id="exportScope"><option value="roster">Class roster</option><option value="detailed">Detailed student records</option></select></label>'+
  '<p class="field-summary" id="includedFields" aria-live="polite"></p>'+
  '<label>Purpose of export<input required id="exportPurpose" maxlength="160" autocomplete="off" placeholder="For example, attendance for the night class"></label>'+
  '<small>Use a general purpose without student names or contact details. The export request will be logged. Keep the file private.</small>'+
  '<p class="message" role="alert"></p><div class="confirm-actions"><button type="button" class="btn secondary">Cancel</button><button class="btn" type="submit">Confirm export</button></div></form>';
 document.body.append(d);
 const form=d.querySelector('form')!;
 const selection=d.querySelector<HTMLSelectElement>('#exportScope')!;
 const purpose=d.querySelector<HTMLInputElement>('#exportPurpose')!;
 const submit=d.querySelector<HTMLButtonElement>('button[type=submit]')!;
 const message=d.querySelector<HTMLElement>('.message')!;
 const update=()=>{
  const fields=Object.keys(exportRow(students[0],selection.value==='detailed'));
  d.querySelector('#includedFields')!.textContent=fields.map(k=>k.replace(/([a-z])([A-Z])/g,'$1 $2')).join(', ');
 };
 selection.onchange=update;update();
 d.querySelector('button')!.onclick=()=>d.close();
 d.onclose=()=>d.remove();
 purpose.oninput=()=>purpose.setCustomValidity('');
 d.showModal();
 form.onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled)return;
  const reason=purpose.value.trim();
  if(!reason){purpose.setCustomValidity('Enter the purpose of this export.');purpose.reportValidity();return}
  const detailed=selection.value==='detailed';
  submit.disabled=selection.disabled=purpose.disabled=true;
  submit.textContent='Preparing…';message.textContent='';
  const active=()=>d.open&&loadRevision===rev;
  try{
   const all:Student[]=[];
   for(let i=1;all.length<count;i++){
    const r=await api<{items:Student[];total:number}>('admin/students?'+new URLSearchParams({...filters,page:String(i)}));
    if(!active())return;
    if(r.total!==count||!r.items.length)throw Error('The list changed. Refresh and review the records again.');
    all.push(...r.items);
   }
   if(all.length!==count||new Set(all.map(s=>s._id)).size!==count)throw Error('The list changed. Refresh and review the records again.');
   const {exportRows}=await import('./exports');
   if(!active())return;
   await api('admin/export-log','POST',{purpose:reason,count,detailed,format:formatCode});
   if(!active())return;
   const rows=all.map(student=>exportRow(student,detailed));
   const printing=formatCode==='pdf'||formatCode==='print';
   if(printing)d.close();
   const canExport=()=>loadRevision===rev&&(printing||d.open);
   await exportRows(printing?'pdf':formatCode,rows,canExport);
   if(!canExport())return;
   if(d.open)d.close();
   notify('Export prepared.');
  }catch(error){
   if(active())message.textContent=(error as Error).message;
   else if(loadRevision===rev)notify((error as Error).message,true);
  }finally{
   submit.disabled=selection.disabled=purpose.disabled=false;
   submit.textContent='Confirm export';
  }
 };
}
function renderRevenueChart(records:{_id:string;amount:number}[],range=6){
 const now=new Date(Date.now()+19800000),months=Array.from({length:range},(_,i)=>{const d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-range+1+i,1));return {label:d.toLocaleDateString('en-IN',{month:'short',timeZone:'UTC'}),full:d.toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}),amount:Math.max(0,records.find(m=>m._id===d.toISOString().slice(0,7))?.amount||0)}});
 const max=Math.max(0,...months.map(m=>m.amount)),rawStep=Math.max(1,max/4),power=10**Math.floor(Math.log10(rawStep)),step=( [1,2,2.5,5,10].find(n=>n*power>=rawStep)??10 )*power,top=step*4;
 const axisMoney=(v:number)=>'₹'+new Intl.NumberFormat('en-IN',{notation:'compact',maximumFractionDigits:1}).format(v);
 const points=months.map((m,i)=>({x:(i+.5)/range*1000,y:200*(1-m.amount/top)}));
 const line=points.map((p,i)=>(i?'L':'M')+p.x.toFixed(3)+' '+p.y.toFixed(3)).join(' ');
 const area=line+' L'+points[points.length-1].x.toFixed(3)+' 200 L'+points[0].x.toFixed(3)+' 200 Z';
 const total=months.reduce((a,m)=>a+m.amount,0),last=months.length-1;
 $('#revenuePanel').innerHTML='<div class="rev-head"><div><h2>Revenue over time</h2><p class="rev-sub">Recorded receipts · excludes voided payments</p></div><div class="rev-switch segmented" role="group" aria-label="Revenue chart period">'+[6,12].map(n=>'<button type="button" data-period="'+n+'" class="'+(n===range?'on':'')+'" aria-pressed="'+(n===range)+'">'+n+' months</button>').join('')+'</div></div><div class="rev-summary"><div><span>Received in this period</span><strong>'+money(total)+'</strong></div><div class="rev-selection" aria-live="polite"><span id="revSelectedMonth">'+months[last].full+'</span><strong id="revSelectedAmount">'+money(months[last].amount)+'</strong></div></div><div class="rev-scroll"><div class="rev-canvas '+(range===12?'wide':'')+'"><div class="rev-axis" aria-hidden="true">'+[4,3,2,1,0].map(n=>'<span>'+axisMoney(n*step)+'</span>').join('')+'</div><div class="rev-plot"><div class="rev-grid" aria-hidden="true">'+[0,25,50,75,100].map(n=>'<i style="top:'+n+'%"></i>').join('')+'</div><svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="revenueFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#448f71" stop-opacity=".35"/><stop offset="100%" stop-color="#448f71" stop-opacity=".025"/></linearGradient></defs><path d="'+area+'" fill="url(#revenueFill)"/><path d="'+line+'" fill="none" stroke="#21836a" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>'+points.map((p,i)=>'<button type="button" class="rev-point '+(i===last?'active':'')+'" style="--x:'+p.x/10+'%;--y:'+p.y/2+'%" data-month="'+i+'" aria-label="'+escape(months[i].full+': '+money(months[i].amount))+'" title="'+escape(months[i].full+': '+money(months[i].amount))+'"><i></i></button>').join('')+'</div><div class="rev-labels" style="--months:'+range+'">'+months.map(m=>'<span title="'+escape(m.full)+'">'+m.label+'</span>').join('')+'</div></div></div><div class="rev-footer"><span><i></i> Actual collections (INR)</span><small>Tap or select a month to see the exact amount.</small></div>';
 const select=(i:number)=>{const m=months[i];if(!m)return;$('#revSelectedMonth').textContent=m.full;$('#revSelectedAmount').textContent=money(m.amount);document.querySelectorAll<HTMLButtonElement>('.rev-point').forEach((b,j)=>b.classList.toggle('active',j===i))};
 document.querySelectorAll<HTMLButtonElement>('.rev-point').forEach(b=>{const f=()=>select(Number(b.dataset.month));b.onclick=f;b.onfocus=f;b.onmouseenter=f;});
 document.querySelectorAll<HTMLButtonElement>('[data-period]').forEach(b=>b.onclick=()=>{const n=Number(b.dataset.period);if(n===6||n===12)renderRevenueChart(records,n)});
}
function openPaymentSearch(){
 const dialog=document.createElement('dialog');
 dialog.className='payment-search';
 dialog.innerHTML='<button class="close" aria-label="Close">×</button><div class="eyebrow">Payments</div><h2>Add payment</h2><label>Find a student<input type="search" placeholder="Name, application ID or phone" autocomplete="off"></label><div class="matches" aria-live="polite"></div>';
 const input=dialog.querySelector('input')!,matches=dialog.querySelector<HTMLElement>('.matches')!;
 let revision=0,timer=0;
 async function search(){
  const id=++revision;
  matches.textContent='Finding students…';
  try{
   const result=await api<{items:Student[]}>('admin/students?'+new URLSearchParams({q:input.value.trim(),page:'1'}));
   if(id!==revision||!dialog.isConnected)return;
   matches.replaceChildren();
   if(!result.items.length)matches.textContent='No students found. Check the name or application ID.';
   for(const student of result.items){
    const button=document.createElement('button');
    button.innerHTML='<b>'+escape(student.student)+'</b><span>'+escape(ref(student))+' · '+escape(student.batch)+' · •••• '+escape(student.mobile.slice(-4))+'</span><strong>'+(student.fee===undefined?'Fee pending':money(due(student))+' due')+'</strong>';
    button.onclick=()=>{dialog.close();void financeProfile(student)};
    matches.append(button);
   }
  }catch(e){if(id===revision)matches.textContent=(e as Error).message}
 }
 input.oninput=()=>{revision++;clearTimeout(timer);timer=window.setTimeout(search,230)};
 dialog.querySelector('button')!.onclick=()=>dialog.close();
 dialog.onclose=()=>{clearTimeout(timer);dialog.remove()};
 document.body.append(dialog);dialog.showModal();input.focus();void search();
}
type HistoryItem={retained?:boolean;archivedAt?:string;student:string;batch?:string;receipt:{amount:number;date:string;reference?:string;voided?:boolean;voidReason?:string}};
let historyDate='',historyBatch='';
function historyEndpoint(date:string,batch:string){
 const filter=new URLSearchParams();
 if(date)filter.set('date',date);
 if(batch)filter.set('batch',batch);
 return 'admin/payments'+(filter.toString()?'?'+filter:'');
}
function historyRows(items:HistoryItem[]){
 if(!items.length)return '<p class="empty">'+(historyDate||historyBatch?'No payments match these filters.':'No receipts recorded yet. Open a student profile to record payment.')+'</p>';
 return '<div class="table-scroll"><table><thead><tr><th>Student</th><th>Batch</th><th>Date</th><th>Amount</th><th>Reference</th><th>Status</th></tr></thead><tbody>'+
  items.map(r=>'<tr><td>'+escape(r.student)+(r.retained?'<small class="receipt-kind">Payment only</small>':r.archivedAt?'<small class="receipt-kind">In Backup</small>':'')+'</td><td>'+escape(r.batch||'—')+'</td><td>'+escape(r.receipt.date)+'</td><td>'+money(r.receipt.amount)+'</td><td>'+escape(r.receipt.reference||'—')+'</td><td>'+(r.receipt.voided?'Voided'+(r.receipt.voidReason?' · '+escape(r.receipt.voidReason):''):'Received')+'</td></tr>').join('')+'</tbody></table></div>';
}
function paymentHistory(rev:number,items:HistoryItem[]){
 const wrapper=$('#history');
 wrapper.innerHTML='<form class="history-filter"><label>Payment date<input type="date" id="historyDate" value="'+escape(historyDate)+'"></label>'+
 '<label>Batch<select id="historyBatch">'+['',...slots,'Either','Afternoon','Both'].map(b=>'<option value="'+b+'" '+(historyBatch===b?'selected':'')+'>'+(b||'All sessions')+'</option>').join('')+'</select></label>'+
 '<button class="btn secondary" type="submit">Filter history</button><button class="under" type="button">Clear</button></form>'+
 '<p class="muted">Latest 100 matching entries. Dashboard totals and charts include all dates and sessions.</p><div id="historyRows" aria-live="polite">'+historyRows(items)+'</div>';
 const form=wrapper.querySelector('form')!;
 const date=$<HTMLInputElement>('#historyDate'),batch=$<HTMLSelectElement>('#historyBatch');
 const rows=$('#historyRows');
 let revision=0;
 async function apply(){
  const token=++revision,day=date.value,session=batch.value;
  rows.innerHTML=pendingLayout('Loading payments',pendingRows(true));
  try{
   const r=await api<{recent:HistoryItem[]}>(historyEndpoint(day,session));
   if(rev!==loadRevision||token!==revision)return;
   historyDate=day;historyBatch=session;
   rows.innerHTML=historyRows(r.recent);
  }catch(error){if(token===revision)rows.textContent=(error as Error).message}
 }
 form.onsubmit=e=>{e.preventDefault();void apply()};
 form.querySelector<HTMLButtonElement>('button[type=button]')!.onclick=()=>{date.value='';batch.value='';void apply()};
}
async function payments(rev:number){
 const s=await api<{received:number;discount:number;outstanding:number;months:{_id:string;amount:number}[];states?:{_id:string;count:number}[];recent:HistoryItem[]}>(historyEndpoint(historyDate,historyBatch));if(rev!==loadRevision)return;
 const states=['Pending','Partial','Paid','Finalized'].map(label=>({label,count:s.states?.find(x=>x._id===label)?.count||0})),totalStates=states.reduce((sum,x)=>sum+x.count,0);const stateChart='<div class="panel"><h2>Payment status</h2><p>'+totalStates+' active applications</p><div class="payment-chart">'+states.map(x=>'<div class="payment-chart-row"><span>'+x.label+'</span><div class="payment-chart-track"><div class="'+x.label.toLowerCase()+'" style="width:'+(totalStates?100*x.count/totalStates:0)+'%"></div></div><strong>'+x.count+'</strong></div>').join('')+'</div></div>';
 $('#view').innerHTML=viewHeading()+'<div class="stats finance-stats">'+[['Total received',s.received],['Approved balance due',s.outstanding],['Discounts granted',s.discount]].map(([label,value])=>'<div class="card"><div class="stat-label">'+label+'</div><div class="stat-value">'+money(Number(value))+'</div></div>').join('')+'</div><section class="panel rev-panel" id="revenuePanel"></section>'+stateChart+'<div class="panel"><div class="top"><h2>Payment history</h2><div class="payment-actions"><button class="btn secondary" id="goStudents">Students</button><button class="btn" id="quickPayment">+ Add payment</button></div></div><div id="history"></div></div>';paymentHistory(rev,s.recent);renderRevenueChart(s.months);$('#goStudents').onclick=()=>void navigate('Students');$('#quickPayment').onclick=openPaymentSearch;
}
async function editor(rev:number){
 let site=await api<SiteSettings>('admin/settings');if(rev!==loadRevision)return;site.copy=site.copy||{};
 const general=[['headline','Home','Homepage headline'],['description','Home','Introduction'],['announcement','Home','Announcement'],['teacherBio','About','Short teacher bio'],['startDate','Schedule','Start date label'],['singleFee','Fees','Offer course fee (₹, default 786)'],['contact','Social','WhatsApp contact']];
 const groups=['Home','About','Schedule','Curriculum','Fees','Admissions','FAQ','Social'];
 let group='Home',editLang='en';let initial:Record<string,string>={};const baseFields=[...general,...editableSections];
 const translated=baseFields.filter(([k])=>!['singleFee','fee','contact'].includes(k));
 const all=[...baseFields,...['hi','ur'].flatMap(lang=>translated.map(([key,group,label])=>[lang+'.'+key,group,(lang==='hi'?'Hindi':'Urdu')+' · '+label]))];let publishing=false;
 // Each successful write becomes the baseline for future edits, even when the public check fails.
 let savedSignature=settingsSignature(site),pendingVerification:SiteSettings|undefined;
 $('#view').innerHTML=studioLayout();
 const root=$('.studio');
 const pub=$<HTMLButtonElement>('#publish');
 const photo=$<HTMLInputElement>('#heroPhoto');
 const iframe=$<HTMLIFrameElement>('#sitePreview');
 let previewReady=false;
 const language=$<HTMLSelectElement>('#editLang');
 const connected=new WeakSet<Document>();
 function connectLanguage(){
  const doc=iframe.contentDocument;
  if(!doc||doc.URL==='about:blank'||connected.has(doc))return;
  connected.add(doc);
  const sync=(lang:string)=>{
   if(lang===editLang||!['en','hi','ur'].includes(lang))return;
   language.value=lang;language.dispatchEvent(new Event('change'));
  };
  doc.addEventListener('change',event=>{
   const field=event.target as HTMLSelectElement|null;
   if(field?.id!=='lang')return;
   event.stopImmediatePropagation();sync(field.value);
  },{capture:true});
  // The public selector can be used before the last image in the frame loads.
  const lang=doc.querySelector<HTMLSelectElement>('#lang')?.value;
  if(lang)sync(lang);
 }

 const ready=(event:MessageEvent)=>{
  if(!iframe.isConnected||rev!==loadRevision){window.removeEventListener('message',ready);return}
  if(event.source===iframe.contentWindow&&event.origin===location.origin&&event.data?.type==='almisbah-ready'){
   previewReady=true;connectLanguage();push();
  }
 };
 window.addEventListener('message',ready);
 const status=(text:string,kind='')=>{
  root.classList.toggle('has-update',!!kind);
  const n=$('#editState');
  n.textContent=text;n.className='editor-state '+kind;
  $('#previewState').textContent=kind==='dirty'?'Unsaved preview':kind==='error'?'Check changes':kind==='success'?'Published':'Live content';
  pub.disabled=publishing||!kind;
  pub.textContent=retrying()?(publishing?'Verifying…':'Retry verification'):(publishing?'Publishing…':'Publish');
 };
 const signal=(type:'settings'|'image')=>{const data={type,at:Date.now()};try{const channel=new BroadcastChannel('almisbah-public-update');channel.postMessage(data);channel.close()}catch{}try{localStorage.setItem('almisbah-public-update',JSON.stringify(data))}catch{}};
 const hasEdits=()=>{try{return settingsSignature(site)!==savedSignature}catch{return true}};
 const retrying=()=>!!pendingVerification&&!hasEdits();
 editorDirty=()=>rev===loadRevision&&(!!photo.files?.length||!!pendingVerification||hasEdits());
 const pendingMessage='Saved to database · public check pending. Retry.';
 const changed=()=>{
  if(hasEdits())status('Unpublished changes','dirty');
  else if(pendingVerification)status(pendingMessage,'error');
  else status('No changes');
 };
 const busy=(value:boolean)=>{
  publishing=value;root.inert=value;
  pub.disabled=value||!$('#editState').matches('.dirty,.error');
  pub.textContent=retrying()?(value?'Verifying…':'Retry verification'):(value?'Publishing…':'Publish');
  pub.classList.toggle('is-loading',value);pub.setAttribute('aria-busy',String(value));
 };
 const feeSummary=()=>{
  const q=feeQuote(site,new Date(),'Morning');
  return money(q.tuition)+' + '+money(q.admission)+' = '+money(q.fee);
 };
 const previewFee=()=>{const fee=$('#previewFee');if(!fee)return;try{normalizeFeeInput(site.singleFee);if(site.course?.admissionFee)normalizeFeeInput(site.course.admissionFee);fee.textContent=feeSummary();}catch{fee.textContent='Enter a valid fee'}};

 const push=()=>{if(previewReady)iframe.contentWindow?.postMessage({type:'almisbah-editor',settings:site},location.origin)};
 const draw=()=>{
 $('#fields').innerHTML='<h2>'+labels[group]+'</h2>'+(group==='Fees'?'<div class="fee-preview"><span>Total per student</span><strong id="previewFee">'+feeSummary()+'</strong><small>Publish to update course and admission fees for future applications. Existing student balances stay the same.</small></div>':'')+(group==='Admissions'?'<label class="check"><input id="admissionOpen" type="checkbox" '+(site.admissionOpen?'checked':'')+'> Accept new applications</label>':'')+all.filter(([key,section])=>section===group&&(['fee','singleFee','contact'].includes(key)||(editLang==='en'?!key.includes('.'):key.startsWith(editLang+'.')))).map(([key,,label])=>{const isGeneral=general.some(g=>g[0]===key),value=isGeneral?String(site[key as keyof SiteSettings]||''):site.copy[key]||'';const feeField=key==='fee'||key==='singleFee',description=feeField?'786':initial[key]||'Leave blank for original content';const control=key==='contact'?'<input type="tel" autocomplete="off" dir="ltr" id="edit-contact" data-key="contact" maxlength="22" placeholder="+91 followed by 10 digits" value="'+escape(value)+'">':feeField?'<input type="text" inputmode="numeric" id="edit-'+key+'" data-key="'+key+'" maxlength="20" placeholder="'+escape(description)+'" value="'+escape(value)+'"><small class="field-help">Enter the full amount in rupees. No need to type ₹. Reset uses automatic pricing.</small>':'<textarea dir="auto" id="edit-'+key+'" data-key="'+key+'" maxlength="'+(isGeneral?1000:4000)+'" placeholder="'+escape(description)+'">'+escape(value)+'</textarea>';return '<div class="edit-field"><div class="field-label"><label for="edit-'+key+'">'+escape(label)+'</label><button type="button" class="under" data-reset="'+key+'">Reset</button></div>'+control+'</div>'}).join('');
 if(group==='Home'){
  const fees=document.createElement('button');
  fees.className='under';fees.type='button';fees.textContent='Edit course & admission fees →';
  fees.onclick=()=>ui.enter('Fees','fields');
  $('#fields h2').after(fees);
 }
 const toggle=$<HTMLInputElement>('#admissionOpen');if(toggle)toggle.onchange=()=>{site.admissionOpen=toggle.checked;changed();push()};
 document.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>('[data-key]').forEach(n=>n.oninput=()=>{const key=n.dataset.key!;if(general.some(g=>g[0]===key))(site as unknown as Record<string,unknown>)[key]=n.value;else site.copy[key]=n.value;changed();previewFee();push()});
 document.querySelectorAll<HTMLButtonElement>('[data-reset]').forEach(b=>b.onclick=()=>{const n=document.getElementById('edit-'+b.dataset.reset) as HTMLInputElement|HTMLTextAreaElement;n.value='';n.dispatchEvent(new Event('input'))});
 courseControls($('#fields'),group,site,()=>{changed();previewFee();push()});
 organiseFields($('#fields'),group);
 previewFee();
 };
 const openGroup=(key:string)=>{group=key;draw()};
 const studio=textStudio(iframe,()=>site,()=>{changed();push()},slug=>{
  previewReady=false;
  const path=!slug?'/':slug==='404.html'?'/404.html':'/'+slug+'/';
  const src=slug==='all'?'about:blank':path+'?editorPreview=1&lang='+editLang;
  // A page/language change should not add a browser Back entry.
  if(iframe.contentWindow)iframe.contentWindow.location.replace(src);
  else iframe.src=src;
 },()=>editLang);
 const ui=bindStudio(root,openGroup,studio,groups);
 disposeStudio=()=>{
  ui.dispose();studio.dispose();window.removeEventListener('message',ready);
  editorDirty=()=>false;disposeStudio=()=>{};
 };
 language.onchange=()=>{
  editLang=language.value;initial={};studio.refresh();
  if(root.dataset.mode==='fields')draw();
 };
 iframe.onload=()=>{
  if(!iframe.isConnected||rev!==loadRevision)return;
  previewReady=true;
  // Never recreate an input while someone is typing and the frame finishes loading.
  const d=iframe.contentDocument;
  connectLanguage();
  if(d&&d.URL!=='about:blank'){
   const selectors:Record<string,string>={headline:'.hero h1',description:'.hero .lead',startDate:'#zoom b'};
   for(const [key,,,selector] of editableSections)selectors[key]=selector;
   for(const [key,selector] of Object.entries(selectors)){
    const original=d.querySelector(selector)?.textContent?.trim();
    if(original)initial[editLang==='en'?key:editLang+'.'+key]=original;
   }
   for(const field of root.querySelectorAll<HTMLTextAreaElement>('textarea[data-key]')){
    if(initial[field.dataset.key!])field.placeholder=initial[field.dataset.key!];
   }
  }
  push();
 };
 if(directPage!==null){
  const section=Object.keys(pageFor).find(key=>pageFor[key]===directPage);
  if(directLanguage==='hi'||directLanguage==='ur')language.value=editLang=directLanguage;
  if(section)ui.enter(section,'pick');
  directPage=null;
 }
 changed();
 $('#mobilePreview').onclick=()=>{iframe.classList.toggle('mobile');$('#mobilePreview').textContent=iframe.classList.contains('mobile')?'Desktop':'Mobile'};
 const publish=async()=>{
  if(publishing)return;
  let snapshot:SiteSettings;
  try{snapshot=validatedSettings(site)}catch(e){
   const message=(e as Error).message;
   const section=/WhatsApp/.test(message)?'Social':/fee|offer|regularSingle/i.test(message)?'Fees':/Limit|class time|availability/.test(message)?'Admissions':'';
   if(section){
    ui.enter(section,'fields');
    const id=section==='Social'?'edit-contact':/offer/.test(message)?'course-offerEnd':/admission fee/.test(message)?'course-admissionFee':/regularSingle/.test(message)?'course-regularSingle':/Limit/.test(message)?'course-'+message.split(' ').pop():'edit-singleFee';
    const bad=document.getElementById(id);const details=bad?.closest('details');if(details)details.open=true;bad?.focus();
   }
   status(message,'error');return;
  }
  const expected=settingsSignature(snapshot);
  const savedDraft=expected===savedSignature?pendingVerification:undefined;
  const before=JSON.parse(savedSignature),after=JSON.parse(expected);
  const fields=(v:SiteSettings)=>({...v,...v.copy,...v.course,copy:undefined,course:undefined}) as Record<string,unknown>;
  const previous=fields(before),draft=fields(after);
  const changes=[...new Set([...Object.keys(previous),...Object.keys(draft)])].filter(k=>previous[k]!==draft[k]);
  if(!changes.length&&!savedDraft){changed();return}
  const names:Record<string,string>={morningTime:'Morning class',nightTime:'Night class',admissionFee:'Admission fee',regularSingle:'Regular fee',mode:'Availability',admissionOpen:'Admissions',morningLimit:'Morning seats',nightLimit:'Night seats',offerStart:'Offer start',offerEnd:'Offer end'};
  const summary=changes.map(key=>{
   const [,lang,slug]=key.split('.');
   const section=Object.keys(pageFor).find(k=>(pageFor[k]||'home').replace('.html','')===slug);
   const label=key.startsWith('page.')?(labels[section||'']||'Page')+' ('+lang.toUpperCase()+')':names[key]||all.find(f=>f[0]===key)?.[2]||key;
   const v=draft[key];
   const value=v===true?'Open':v===false?'Closed':v?String(v).slice(0,70):'Restore original';
   return label+' — '+value;
  });
  if(!savedDraft&&!await confirmAction({title:'Publish '+changes.length+(changes.length===1?' change?':' changes?'),message:summary.join('\n'),action:'Publish now'}))return;
  if(publishing||rev!==loadRevision||settingsSignature(site)!==expected)return;
  busy(true);status(savedDraft?'Verifying public website…':'Saving to database…','dirty');let databaseSaved=false;
  try{
   const saved=savedDraft??await api<SiteSettings>('admin/settings','PUT',{...snapshot,expectedRevision:site.revision});
   if(settingsSignature(saved)!==expected)throw Error('Saved settings do not match your changes. Retry publishing.');
   databaseSaved=true;site.revision=saved.revision;savedSignature=expected;pendingVerification=saved;
   const live=await api<SiteSettings&{ready:boolean}>('settings?v='+Date.now());if(!live.ready||settingsSignature(live)!==expected)throw Error('Saved, but the public site has not confirmed the update yet. Retry verification.');
   signal('settings');if(rev!==loadRevision)return;pendingVerification=undefined;site=saved;if(root.dataset.mode==='fields')draw();status('Published · verified on public website','success');notify('Website changes published and verified.');push();
  }catch(e){if(rev!==loadRevision)return;status(databaseSaved?pendingMessage:(e as Error).message,'error')}
  finally{if(rev===loadRevision)busy(false)}
 };
 $('#publish').onclick=()=>void publish();
 const heroThumb=$<HTMLImageElement>('#heroThumb');
 const savePhoto=$<HTMLButtonElement>('#saveHero'),restore=$<HTMLButtonElement>('#resetHero');
 const photoStatus=$('#photoState'),cancelPhoto=$<HTMLButtonElement>('#cancelPhoto');
 let livePhoto=heroThumb.src,objectURL='';
 const clearPhoto=()=>{
  if(objectURL)URL.revokeObjectURL(objectURL);
  objectURL='';photo.value='';heroThumb.src=livePhoto;savePhoto.disabled=true;cancelPhoto.hidden=true;
 };
 const cleanup=disposeStudio;
 disposeStudio=()=>{if(objectURL)URL.revokeObjectURL(objectURL);cleanup()};
 cancelPhoto.onclick=()=>{clearPhoto();photoStatus.textContent=''};
 photo.onchange=()=>{
  const file=photo.files?.[0];
  if(!file){clearPhoto();photoStatus.textContent='';return}
  if(objectURL)URL.revokeObjectURL(objectURL);
  objectURL=URL.createObjectURL(file);heroThumb.src=objectURL;savePhoto.disabled=false;cancelPhoto.hidden=false;
  photoStatus.textContent='Preview only. Publish photo when ready.';
 };
 async function changePhoto(reset:boolean){
  const file=photo.files?.[0];
  if(!reset&&!file)return;
  if(!await confirmAction(reset?{title:'Restore homepage photo?',message:'The original Al Misbah photo will go live immediately.',action:'Restore photo'}:
   {title:'Publish homepage photo?',message:'Only this photo will go live. Text and settings stay in your draft.',action:'Publish photo'}))return;
  savePhoto.disabled=restore.disabled=cancelPhoto.disabled=photo.disabled=true;
  photoStatus.textContent=reset?'Restoring photo…':'Publishing photo…';
  try{
   if(reset)await api('admin/hero-image','DELETE');
   else{
    const f=new FormData();f.set('photo',await compress(file!),'hero.jpg');
    await api('admin/hero-image','PUT',f);
   }
   signal('image');
   if(rev!==loadRevision)return;
   livePhoto='/classroom-512.webp?update='+Date.now();clearPhoto();
   studio.refresh();
   photoStatus.textContent=reset?'Original photo restored.':'Photo published.';
  }catch(e){photoStatus.textContent=(e as Error).message}
  finally{restore.disabled=cancelPhoto.disabled=photo.disabled=false;savePhoto.disabled=!photo.files?.length}
 }
 savePhoto.onclick=()=>void changePhoto(false);
 restore.onclick=()=>void changePhoto(true);
}
const formatBytes=(bytes:number)=>{if(bytes===0)return '0 B';const units=['B','KiB','MiB','GiB','TiB'];const i=Math.min(units.length-1,Math.max(0,Math.floor(Math.log(bytes)/Math.log(1024))));return (bytes/1024**i).toLocaleString('en-IN',{maximumFractionDigits:i===0?0:2})+' '+units[i]};
const formatPercent=(p:number)=>p>0&&p<.01?'&lt;0.01%':p.toLocaleString('en-IN',{maximumFractionDigits:2})+'%';
async function storage(rev:number){
 const s=await api<StorageMetrics>('admin/storage');if(rev!==loadRevision)return;
 const m=s.mongo,p=s.photos,pg=s.postgres;
 const usage=m?storageUsage(m.dataBytes+m.indexBytes,MONGO_FREE_REFERENCE_BYTES):null;
 const branchUsage=pg?.branchBytes!=null?storageUsage(pg.branchBytes,NEON_FREE_REFERENCE_BYTES):null;
 const photoUsage=p?storageUsage(p.bytes,MAX_STORAGE):null;
 const bytes=(n:number|null|undefined)=>n==null?'Unavailable':formatBytes(n);
 const count=(n:number|null|undefined)=>n==null?'Unavailable':n.toLocaleString('en-IN');
 const metric=(label:string,value:string,detail='')=>'<div class="storage-metric"><span>'+label+'</span><strong>'+value+'</strong>'+(detail?'<small>'+detail+'</small>':'')+'</div>';
 const pillStatus=(percent:number|null)=>'<span class="storage-state '+(percent===null?'warning':percent>=90?'critical':percent>=80?'warning':'')+'">'+(percent===null?'Metrics unavailable':percent>=90?'High usage':percent>=80?'Approaching limit':'Within reference')+'</span>';
 const ring=(name:string,u:ReturnType<typeof storageUsage>|null,limit:string,kind:string,index=0)=>{
  const percent=u?.barPercent??0,indexPercent=u&&u.used>0?Math.min(percent,percent*index/u.used):0,primary=Math.max(0,percent-indexPercent),level=u&&u.percent>=90?'critical':u&&u.percent>=80?'warning':'';
  const style='--used:'+percent+'%;--primary:'+primary+'%';
  return '<div class="storage-gauge '+kind+' '+level+'" style="'+style+'" '+(u?'role="progressbar" aria-label="'+name+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent.toFixed(2)+'" aria-valuetext="'+escape(u.percent.toFixed(2)+' percent used')+'"':'role="img" aria-label="'+name+' unavailable"')+'><div class="storage-gauge-inner"><strong>'+(u?formatPercent(u.percent):'—')+'</strong><span>'+(u?'Used':'Unavailable')+'</span></div></div><div class="gauge-details"><div class="storage-total"><strong>'+(u?formatBytes(u.used):'—')+'</strong><span>of '+limit+'</span></div><div class="gauge-free"><i></i><span>'+(u?formatBytes(u.remaining)+' remaining (reference)':'Size statistics unavailable')+'</span></div></div>';
 };
 const mongoCard='<section class="panel storage-card mongo-storage"><div class="storage-head"><div class="storage-brand"><span class="db-icon mongo-icon" aria-hidden="true">M</span><div><h2>MongoDB Atlas</h2><p>Student records · authentication · payments</p></div></div>'+pillStatus(usage?.percent??null)+'</div><div class="storage-gauge-wrap">'+ring('MongoDB usage',usage,'512 MiB reference','mongo',m?.indexBytes??0)+'</div>'+(m&&usage?'<div class="storage-legend"><span><i></i>Data: '+formatBytes(m.dataBytes)+'</span><span><i class="index"></i>Indexes: '+formatBytes(m.indexBytes)+'</span></div><div class="storage-metrics">'+metric('Student records',count(s.studentRecords))+metric('Collections',count(m.collections))+metric('All documents',count(m.documents))+metric('Allocated storage',bytes(m.allocatedBytes))+'</div>':'<div class="storage-unavailable">MongoDB size statistics could not be read. Check database role permissions and retry.'+(s.studentRecords===null?'':'<p>Student records: '+count(s.studentRecords)+'</p>')+'</div>')+'<p class="storage-note">App database data + indexes compared with Atlas M0’s 512 MiB reference. Actual cluster quota may differ. Existing settings snapshot is retained for rollback.</p><a class="storage-console" href="https://cloud.mongodb.com/" target="_blank" rel="noopener noreferrer">Open Atlas console ↗</a></section>';
 const photoCard='<section class="panel storage-card pg-storage"><div class="storage-head"><div class="storage-brand"><span class="db-icon pg-icon" aria-hidden="true">Pg</span><div><h2>Neon PostgreSQL</h2><p>Photos · website images · settings</p></div></div>'+pillStatus(branchUsage?.percent??null)+'</div><div class="storage-gauge-wrap">'+ring('PostgreSQL branch usage',branchUsage,'1 GB Free branch reference','postgres')+'</div><div class="storage-legend"><span><i class="pg"></i>All databases on current branch</span></div><h3 class="storage-subhead">Database breakdown</h3><div class="storage-metrics">'+metric('Current database',bytes(pg?.databaseBytes),'Connected database only')+metric('Student photo table',bytes(pg?.photoTableBytes),'Table + indexes + TOAST')+metric('Photo indexes',bytes(pg?.photoIndexBytes),'Included in photo table')+metric('Website media table',bytes(pg?.websiteTableBytes))+metric('Site settings table',bytes(pg?.settingsTableBytes))+metric('Website image payload',bytes(pg?.siteImageBytes),pg?.siteImageCount==null?'Image count unavailable':count(pg.siteImageCount)+' image(s)')+'</div><p class="storage-note">Branch size includes all its databases, not project-wide billing or historical branch data. The 1 GB reference is the published Free-plan branch limit; confirm your actual plan in Neon.</p><a class="storage-console" href="https://console.neon.tech/" target="_blank" rel="noopener noreferrer">Open Neon console ↗</a></section>';
 const filesCard='<section class="panel storage-card postgres-files"><div class="storage-head"><div><h2>Student photo storage</h2><p>JPEG profile photos stored privately in PostgreSQL</p></div>'+pillStatus(photoUsage?.percent??null)+'</div>'+(p&&photoUsage?'<div class="photo-allowance"><div><strong>'+formatBytes(p.bytes)+'</strong><span> / 800 MB app allowance</span></div><strong>'+formatPercent(photoUsage.percent)+'</strong></div><div class="photo-progress" role="progressbar" aria-label="Photo allowance used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+photoUsage.barPercent.toFixed(2)+'"><i style="width:'+photoUsage.barPercent+'%"></i></div><div class="storage-metrics file-metrics">'+metric('Stored photos',count(p.count))+metric('Average file',p.count?bytes(p.bytes/p.count):'0 B')+metric('Largest file',bytes(p.largestBytes))+metric('Remaining allowance',bytes(photoUsage.remaining))+'</div><p class="storage-note">Each upload is compressed to a maximum of 120 KB. This application allowance is separate from available Neon storage; database overhead and other data also consume Neon capacity.</p>':'<div class="storage-unavailable">Photo storage statistics could not be read. Retry or check the PostgreSQL connection.</div>')+'</section>';
 $('#view').innerHTML=viewHeading()+'<div class="storage-toolbar"><span class="muted">Last checked: '+escape(new Date(s.checkedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}))+' IST</span><button class="btn secondary" id="refreshStorage">Refresh usage ↻</button></div><div class="storage-grid">'+mongoCard+photoCard+'</div>'+filesCard;
 const cleanup=document.createElement('section');
 cleanup.className='daily-plan cleanup-plan';
 const cleanupStatus=s.cleanupPending==null?'Cleanup count unavailable':s.cleanupPending+' pending';
 const last=s.lastCleanupAt?new Date(s.lastCleanupAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST':'No cleanup recorded';
 cleanup.innerHTML='<div><span>Student photo cleanup</span><strong>'+escape(cleanupStatus)+'</strong><small>Last cleanup · '+escape(last)+'</small></div>';
 if(s.cleanupPending){
  const retry=document.createElement('button');retry.className='btn';retry.textContent='Retry photo cleanup';retry.onclick=()=>void load();cleanup.append(retry);
 }
 $('.storage-toolbar').after(cleanup);
 $('#refreshStorage').onclick=()=>void load();
}
async function courseManager(rev:number){
 const [{mountCourses},records]=await Promise.all([import('./admin-courses'),api('admin/courses')]);
 if(rev!==loadRevision)return;
 const view=$('#view');
 view.innerHTML=viewHeading()+'<div class="course-manager"></div>';
 const manager=mountCourses($('.course-manager'),records.items,{
  save:(method,data)=>api('admin/courses',method,data),notify,confirm:confirmAction
 });
 editorDirty=manager.dirty;
 disposeStudio=()=>{
  manager.dispose();editorDirty=()=>false;disposeStudio=()=>{};
 };
}
async function load(){window.clearTimeout(backupTick);const rev=++loadRevision;try{$('#view').innerHTML=loader('Loading '+selected.toLowerCase()+'…');$('#message').textContent='';if(selected==='Overview')await overview(rev);else if(selected==='Students')await list(rev);else if(selected==='Backup')await backupList(rev);else if(selected==='Payments')await payments(rev);else if(selected==='Courses')await courseManager(rev);else if(selected==='Website editor')await editor(rev);else await storage(rev)}catch(e){if(rev!==loadRevision)return;$('#view').innerHTML='<div class="panel"><h2>Unable to load data</h2><p>'+escape((e as Error).message)+'</p><button class="btn" id="retry">Retry</button></div>';$('#retry').onclick=()=>void load()}}
async function shell(){
 editorHint(true);
 if(location.pathname.replace(/\/+$/,'')==='/admin/login'&&new URLSearchParams(location.search).get('next')==='chat'){
  location.replace('/admin/chat/');
  return;
 }
 selected=pageFromLocation();history.replaceState({index:historyIndex},'',routeForPage(selected));frame();restoreAlerts(api);
 const rev=++loadRevision;
 $('#view').innerHTML=loader('Connecting to your databases…');
 try{await api('admin/setup','POST')}catch(e){
  if(rev!==loadRevision)return;
  $('#view').innerHTML='<div class="panel"><h2>Database setup needs attention</h2><p>'+escape((e as Error).message)+'</p><button class="btn" id="retrySetup">Retry database setup</button></div>';
  $('#retrySetup').onclick=()=>void shell();return;
 }
 if(rev===loadRevision)await load()
}
async function startAdmin(){
 try{
  const h=await api<{ready:boolean;issues?:{name:string;message:string}[]}>('health');
  if(!h.ready){
   login('Setup needs attention. '+(h.issues||[]).map(i=>i.name+': '+i.message).join(' • '),false);
   return;
  }
  await api('admin/editor-access');
  await shell();
 }catch(e){
  if(e instanceof SessionEnded){editorHint(false);login();return}
  login('Admin service is unavailable. Please try again.',false);
  const retry=document.createElement('button');
  retry.className='btn secondary';retry.textContent='Try again';
  retry.onclick=()=>{retry.disabled=true;void startAdmin()};
  $('#message').after(retry);
 }
}
void startAdmin();
