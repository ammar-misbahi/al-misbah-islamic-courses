import {preferences} from './course';
import {previewMode,startLiveSettings} from './live-settings';
import type {Socket} from 'socket.io-client';

type Profile={name:string;email:string};
type Application={student:string;studentCode:string;batch:string;status:string;fee?:number;admissionFee?:number;paid?:number;discount?:number;city?:string;education?:string;language?:string;mobile?:string;guardian?:string;age?:string;email?:string;createdAt:string};
type Account={user?:Profile;clientId?:string;nonce?:string;applications?:Application[]};
type Thread=Profile&{id:string;last:string;at:string};
type Message={thread:string;id:string;body:string;at:string;admin:boolean};
type GoogleID={
 initialize:(options:{client_id:string;nonce:string;callback:(response:{credential:string})=>void})=>void;
 renderButton:(node:HTMLElement,options:Record<string,string|number>)=>void;
};
const admin=location.pathname.startsWith('/admin/');
if(!admin){
 let lang=new URLSearchParams(location.search).get('lang');
 try{lang=lang||localStorage.getItem('lang')}catch{}
 lang=lang||'en';
 document.documentElement.lang=['hi','ur'].includes(lang)?lang:'en';
}
const params=new URLSearchParams(location.search);
const goApply=params.get('next')==='admission';
const session=preferences.find(plan=>plan===params.get('batch'));
const admissionPath=goApply&&session?'/admission/?batch='+session:'/admission/';
const root=document.querySelector<HTMLElement>('#chat')!;
function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls='',value=''){
 const n=document.createElement(tag);n.className=cls;n.textContent=value;return n;
}
function link(path:string,text:string,cls=''){
 const n=el('a',cls,text);n.href=path;return n;
}
function button(label:string,cls=''){
 const b=el('button',cls,label);b.type='button';return b;
}
const bar=el('header'),wordmark=link('/','', 'brand'),logo=el('img');
logo.src='/al-misbah-logo.svg';logo.alt='';logo.width=39;logo.height=39;
const title=el('strong','','Al Misbah');title.append(el('small','','Islamic Courses'));
wordmark.append(logo,title);
bar.append(wordmark,link(admin?'/admin/overview/':'/',admin?'Dashboard':'Home'));
const panel=el('div','panel'),error=el('p','error'),status=el('span','status','Connecting…');
error.setAttribute('role','alert');status.setAttribute('role','status');
root.replaceChildren(bar,error,panel);
let socket:Socket|undefined;
type AdminSession={expiresAt?:number;serverTime?:number};
let ownerClock:{sync:(v:AdminSession)=>void;clear:()=>void}|undefined;
function leaveAdminChat(expired=true){
 ownerClock?.clear();socket?.disconnect();root.replaceChildren();
 try{localStorage.removeItem('admin-editor')}catch{}
 location.replace(expired?'/admin/login/?next=chat':'/admin/login/');
}
if(admin)window.addEventListener('storage',event=>{
 if(event.key==='admin-editor'&&event.newValue===null)leaveAdminChat();
});
async function mountAdminNav(access:AdminSession){
 const {sidebar,routeForPage,editorHint,sessionClock,confirmSignOut}=await import('./admin-home');
 ownerClock??=sessionClock(()=>leaveAdminChat());
 ownerClock.sync(access);
 editorHint(true);
 if(document.querySelector('body>.sidebar'))return;
 document.body.insertAdjacentHTML('afterbegin',sidebar('Chat'));
 for(const button of document.querySelectorAll<HTMLButtonElement>('.nav [data-page]')){
  button.onclick=()=>location.assign(routeForPage(button.dataset.page!));
 }
 const logout=document.querySelector<HTMLButtonElement>('#logout')!;
 logout.onclick=()=>confirmSignOut(async()=>{
  await api('admin/logout','POST');leaveAdminChat(false);
 });
}
async function api<T>(path:string,method='GET',data?:object):Promise<T>{
 const r=await fetch('/api/'+path,{method,cache:'no-store',signal:path==='admin/logout'?AbortSignal.timeout(15000):undefined,headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
 if(!r.ok){
  if(admin&&r.status===401)leaveAdminChat();
  const result=await r.json().catch(()=>({}));
  throw Error(result.error||'Could not connect. Please try again.');
 }
 return r.json() as Promise<T>;
}
function fail(reason:unknown){
 error.textContent=reason instanceof Error?reason.message:'Please try again.';
}
function unavailable(){
 const card=el('section','welcome');
 const lang=document.documentElement.lang;
 const text=(en:string,hi:string,ur:string)=>lang==='hi'?hi:lang==='ur'?ur:en;
 card.dir=lang==='ur'?'rtl':'ltr';
 card.append(el('h1','',text('Login unavailable','लॉगिन उपलब्ध नहीं है','لاگ ان دستیاب نہیں ہے')),
  link(admissionPath,text('Apply without signing in →','बिना लॉगिन आवेदन करें →','بغیر لاگ ان درخواست دیں ←')),
  link('/contact/',text('Contact the teacher','उस्ताद से संपर्क करें','استاد سے رابطہ کریں')));
 panel.replaceChildren(card);
}
function login(account:Account){
 if(!previewMode&&(!account.clientId||!account.nonce)){unavailable();return}
 const card=el('section','welcome');
 card.append(el('div','kicker','Al Misbah · Student account'),el('h1','',goApply?'Save your application':'Talk to your teacher'),
  el('p','','Sign in with Google for a private conversation with your teacher and access to applications you submit while signed in.'),
  el('p','secondary','Students under 18 should use a parent or guardian’s account. Your Google name and email identify you to the teacher.'));
 const choice=button('Sign in with Google','primary'),slot=el('div','google');
 if(account.clientId&&account.nonce){
  slot.append(choice);
  choice.onclick=()=>{
   choice.disabled=true;choice.textContent='Loading Google…';error.textContent='';
   const script=el('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
   const retry=()=>{slot.replaceChildren(choice);choice.disabled=false;choice.textContent='Retry Google sign-in'};
   script.onerror=()=>{fail(Error('Could not load Google sign-in. Check your connection.'));retry()};
   script.onload=()=>{
    const service=(window as Window&{google?:{accounts:{id:GoogleID}}}).google?.accounts.id;
    if(!service){retry();return}
    service.initialize({client_id:account.clientId!,nonce:account.nonce!,callback:async({credential})=>{
     slot.textContent='Signing in…';
     try{
      await api('account','POST',{credential});
      location.replace(goApply?admissionPath:'/chat/');
     }catch(e){fail(e);retry()}
    }});
    slot.replaceChildren();
    service.renderButton(slot,{theme:'outline',size:'large',text:'continue_with',width:Math.min(320,slot.clientWidth)});
   };
   document.head.append(script);
  };
 }else{choice.disabled=true;slot.append(choice)}
 card.append(slot,link(admissionPath,'Apply without signing in →'),link('/contact/','Contact the teacher'));
 panel.replaceChildren(card);
}
const money=(n:number)=>'₹'+n.toLocaleString('en-IN');
const when=(at:string)=>new Date(at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
function records(side:HTMLElement,account:Account){
 side.append(el('h2','','My applications'),el('p','secondary',account.user?.email));
 if(!account.applications?.length)side.append(el('p','','No saved applications yet. Only forms submitted while signed in appear here.'));
 for(const a of account.applications||[]){
  const item=el('details'),summary=el('summary','',a.student),list=el('dl');
  summary.append(el('span','tag',a.status));
  const row=(key:string,value?:string)=>{if(value)list.append(el('dt','',key),el('dd','',value))};
  row('Application ID',a.studentCode);row('Applied',when(a.createdAt));row('Batch',a.batch);
  row('Age',a.age);row('Guardian',a.guardian);row('WhatsApp',a.mobile);row('Email',a.email);
  row('City',a.city);row('Education',a.education);row('Language',a.language);
  const paid=a.paid??0,discount=a.discount??0;
  if(typeof a.fee==='number'){
   if(typeof a.admissionFee==='number'&&a.admissionFee<=a.fee){
    row('Course fee',money(a.fee-a.admissionFee));row('Admission fee',money(a.admissionFee));
   }
   row('Total fee',money(a.fee));row('Discount',money(discount));row('Received',money(paid));row('Balance',money(Math.max(0,a.fee-discount-paid)));
  }else row('Total fee','Pending');
  item.append(summary,list);side.append(item);
 }
 side.append(link('/admission/','New application →'));
}
async function conversation(account:Account){
 const {io}=await import('socket.io-client');
 const layout=el('section','room'),side=el('aside'),main=el('section','conversation'),head=el('div','head');
 const who=el('h1','',admin?'Teacher inbox':'Teacher chat'),identity=el('small'),heading=el('div','heading');
 const toggle=button(admin?'Inbox':'Applications','toggle'),log=el('div','log'),form=el('form'),body=el('textarea'),send=button('Send','primary');
 const hint=el('p','hint','Keep passwords, bank details and payment proofs out of chat.');
 heading.append(who,identity);head.append(toggle,heading,status);
 log.setAttribute('role','log');log.setAttribute('aria-label','Conversation');log.tabIndex=0;
 body.placeholder='Write a message…';body.required=true;body.maxLength=2000;body.rows=2;body.dir='auto';body.setAttribute('aria-label','Message');
 send.type='submit';form.append(body,send);main.append(head,log,hint,form);
 layout.append(side,main);panel.replaceChildren(layout);
 const close=button('Back to chat','toggle');side.append(close);
 const showSide=(open:boolean)=>{layout.classList.toggle('sidebar',open);toggle.setAttribute('aria-expanded',String(open))};
 toggle.onclick=()=>showSide(true);close.onclick=()=>showSide(false);
 const list=el('div','threads');
 if(admin){side.append(el('h2','','Conversations'),list);showSide(true)}
 else{
  records(side,account);log.append(chatPlaceholder(true));
  const logout=button('Sign out','logout');
  logout.onclick=async()=>{
   logout.disabled=true;
   try{await api('account','DELETE');socket?.disconnect();location.replace('/chat/')}
   catch(e){fail(e);logout.disabled=false}
  };
  bar.append(logout);
 }
 let selected='',ready=false,threads:Thread[]=[];
 const drafts=new Map<string,string>(),pending=new Map<string,{id:string;body:string}>();
 const conn=socket=io({path:'/api/chat/socket',query:{role:admin?'admin':'student'},transports:['websocket'],autoConnect:false,reconnectionDelayMax:8000});
 function controls(){
  body.disabled=!ready||!conn.connected;send.disabled=body.disabled||!body.value.trim();
  send.removeAttribute('aria-busy');send.textContent=pending.get(selected)?.body===body.value.trim()?'Retry':'Send';
 }
 function select(id:string){
  if(selected)drafts.set(selected,body.value);
  selected=id;ready=false;
  const t=threads.find(v=>v.id===id);
  who.textContent=t?.name||'Student';identity.textContent=t?.email||'';
  log.replaceChildren(chatPlaceholder(true));
  body.value=drafts.get(id)||'';controls();showSide(false);
  if(conn.connected)conn.emit('open',id);
  renderList();
 }
 function renderList(){
  list.replaceChildren();
  if(!threads.length)list.append(el('p','empty','No messages yet.'));
  for(const t of threads){
   const row=button('','thread');row.setAttribute('aria-pressed',String(t.id===selected));
   row.append(el('strong','',t.name),el('small','',t.email),el('span','',t.last),el('time','',when(t.at)));
   row.onclick=()=>select(t.id);list.append(row);
  }
 }
 const seen=new Set<string>();
 function append(m:Message){
  const key=String(m.admin)+m.id;
  if(seen.has(key))return;seen.add(key);
  log.querySelector('.empty')?.remove();
  const own=m.admin===admin,bubble=el('article',own?'own':'other'),text=el('p','',m.body);
  text.dir='auto';bubble.append(text,el('time','',when(m.at)));
  const atBottom=log.scrollHeight-log.clientHeight-log.scrollTop<90;
  log.append(bubble);
  if(own||atBottom)log.scrollTop=log.scrollHeight;
 }
 function received(m:Message){
  if(m.admin!==admin||pending.get(m.thread)?.id!==m.id)return;
  pending.delete(m.thread);
  if(drafts.get(m.thread)?.trim()===m.body)drafts.delete(m.thread);
  if(selected===m.thread&&body.value.trim()===m.body)body.value='';
  controls();
 }
 conn.on('threads',(items:Thread[])=>{threads=items;renderList()});
 conn.on('history',({id,messages}:{id:string;messages:Message[]})=>{
  if(admin&&id!==selected)return;
  selected=id;ready=true;seen.clear();log.replaceChildren();
  if(!messages.length)log.append(el('p','empty','Start a private conversation. Your teacher can reply when available.'));
  if(messages.length===150)log.append(el('small','','Showing the latest 150 messages'));
  for(const m of messages){received(m);append(m)}
  controls();log.scrollTop=log.scrollHeight;
 });
 conn.on('message',(m:Message)=>{received(m);if(m.thread===selected)append(m)});
 conn.on('notice',(message:string)=>{error.textContent=message;controls()});
 conn.on('connect',()=>{
  status.textContent='Connected';status.classList.add('online');error.textContent='';
  if(admin&&selected)conn.emit('open',selected);
 });
 function offline(){
  ready=false;controls();status.textContent='Reconnecting…';status.classList.remove('online');
 }
 async function verifySession(){
  try{
   const current=await api<Account>(admin?'admin/chat':'account');
   if(admin)ownerClock?.sync(current as AdminSession);
   if(!admin&&(!current.user||current.user.email!==account.user?.email)){
    conn.disconnect();root.replaceChildren();location.replace('/chat/');
   }
  }catch{/* A lost network connection will be retried by Socket.IO. */}
 }
 conn.on('disconnect',reason=>{
  offline();
  if(reason!=='io client disconnect')void verifySession();
 });
 conn.on('connect_error',offline);
 conn.io.on('reconnect_attempt',attempt=>{if(attempt%3===0)void verifySession()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void verifySession()});
 body.oninput=controls;
 body.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){e.preventDefault();if(!send.disabled)form.requestSubmit()}
 };
 form.onsubmit=e=>{
  e.preventDefault();
  const text=body.value.trim();
  if(!ready||!conn.connected||!text||send.disabled)return;
  const previous=pending.get(selected);
  const outgoing=previous?.body===text?previous:{body:text,id:crypto.randomUUID()};
  pending.set(selected,outgoing);error.textContent='';
  conn.emit('send',{...outgoing,thread:selected});
  send.disabled=true;send.setAttribute('aria-busy','true');send.textContent='Sending…';body.focus();
  window.setTimeout(controls,5000);
 };
 controls();conn.connect();
}
function chatPlaceholder(messages=false){
 const item=el('div',messages?'pending-messages':'welcome pending-account');
 item.setAttribute('role','status');item.setAttribute('aria-busy','true');
 item.setAttribute('aria-label',messages?'Opening chat':'Opening your account');
 item.append(el('span'),el('span'),el('span'),el('span'));
 return item;
}
async function start(){
 panel.replaceChildren(chatPlaceholder());
 try{
  const account=await api<Account>(admin?'admin/chat':'account');
  if(admin)await mountAdminNav(account as AdminSession);
  if(admin||account.user)await conversation(account);else login(account);
 }catch(e){
  if(!admin){unavailable();return}
  fail(e);const retry=button('Try again','primary');retry.onclick=()=>{error.textContent='';void start()};panel.replaceChildren(retry,link('/contact/','Contact the teacher'));
 }
}
window.addEventListener('pagehide',()=>{socket?.disconnect();root.replaceChildren()});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if(previewMode){login({});startLiveSettings(()=>{})}
else {
 if(!admin)startLiveSettings(()=>{});
 void start();
}
