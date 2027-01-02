import {displayOnce,trimAlerts} from './alert-display';
type RequestApi=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
const path='admin/notifications';
const flag='al-misbah-admission-alerts';
const supported=()=>window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
function enabled(){try{return localStorage.getItem(flag)==='on'}catch{return false}}
function remember(on:boolean){try{if(on)localStorage.setItem(flag,'on');else localStorage.setItem(flag,'off')}catch{}}
let timer:number|undefined,watchId=0;
const seenKey=flag+'-seen';
let unsubscribe:undefined|(()=>void);
function showNotice(){
 if(!enabled()||!unsubscribe)return;
 let notice=document.querySelector<HTMLAnchorElement>('#newAdmissionNotice');
 if(!notice){
  notice=document.createElement('a');notice.id='newAdmissionNotice';notice.href='/admin/students/';
  notice.className='btn';notice.setAttribute('role','status');
  notice.style.cssText='position:fixed;bottom:calc(18px + env(safe-area-inset-bottom));inset-inline-start:50%;transform:translateX(-50%);z-index:1000;width:max-content;max-width:92vw;box-shadow:0 4px 22px #001c1640';
  notice.textContent='New application · View students →';
  document.body.append(notice);
  const current=notice;setTimeout(()=>current.remove(),15000);
 }
}
const startKey=flag+'-start';
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener?.('message',event=>{
 if(event.data?.type==='admission-alert-shown')showNotice();
 if(event.data?.type==='test-alert-shown')window.dispatchEvent(new Event('push-test-delivered'));
});
export function stopAlerts(){
 watchId++;clearTimeout(timer);unsubscribe?.();unsubscribe=undefined;
 document.getElementById('newAdmissionNotice')?.remove();
}
// A logged-in dashboard can still alert if a push never reached this browser.
// Poll only a timestamp, never the student list. Do not replay old applications.
function watch(api:RequestApi){
 if(unsubscribe)return;
 const id=watchId;
 void trimAlerts().catch(()=>{});
 const processed=new Map<string,number>();
 let busy=false;
 const active=()=>id===watchId&&enabled()&&Notification.permission==='granted';
 const check=async()=>{
  if(busy||!active())return;
  clearTimeout(timer);busy=true;
  try{
   const {latest,events,now}=await api<{latest:number;now:number;events?:{tag:string;at:number}[]}>(path+'/latest');
   if(!active()||!Number.isFinite(latest)||!Number.isFinite(now))return;
   const previous=localStorage.getItem(seenKey);
   const start=Number(localStorage.getItem(startKey)??previous??(events?now:latest));
   if(!localStorage.getItem(startKey))localStorage.setItem(startKey,String(start));
   const cursor=Number(previous||0);
   const batch=events??(latest>cursor?[{tag:'admission-'+latest,at:latest}]:[]);
   // A delayed commit may be older than the most recently delivered event.
   for(const [key,at] of processed)if(at<now-86400000)processed.delete(key);
   for(const event of batch){
    if(event.at<=start||processed.has(event.tag))continue;
    if(!active())return;
    await displayOnce(event.tag,async()=>{
     const sw=await navigator.serviceWorker.getRegistration('/admin/').catch(()=>undefined);
     if(!active())return false;
     showNotice();
     const title='Al Misbah · New application';
     const options={tag:event.tag,body:'A student submitted the admission form. Tap to review.',icon:'/al-misbah-favicon.png'};
     try{
      if(!sw)throw Error('Worker not active');
      if(!(await sw.getNotifications?.({tag:event.tag}))?.length)await sw.showNotification(title,options);
     }catch{
      const note=new Notification(title,options);
      note.onclick=()=>{window.focus();location.assign('/admin/students/')};
     }
     return true;
    });
    if(!active())return;
    processed.set(event.tag,event.at);
   }
   if(active()&&(!previous||latest>cursor))localStorage.setItem(seenKey,String(Math.max(cursor,latest)));
  }catch{/* Recheck after transient failures. */}
  finally{busy=false;if(id===watchId)timer=window.setTimeout(check,document.hidden?45000:15000)}
 };
 const events=['focus','pageshow','online','storage'];
 for(const name of events)window.addEventListener(name,check);
 document.addEventListener('visibilitychange',check);
 unsubscribe=()=>{
  for(const name of events)window.removeEventListener(name,check);
  document.removeEventListener('visibilitychange',check);
 };
 void check();
}
async function register(api:RequestApi){
 await navigator.serviceWorker.register('/admin-alerts-sw.js',{scope:'/admin/',updateViaCache:'none'});
 const {publicKey}=await api<{publicKey:string}>(path);
 const sw=await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>
  window.setTimeout(()=>reject(Error('Notification worker did not start. Reload and retry.')),12000))]);
 let sub=await sw.pushManager.getSubscription();
 const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const prior=sub?.options.applicationServerKey;
 if(prior&&String(new Uint8Array(prior))!==String(key)){await sub!.unsubscribe();sub=null}
 sub??=await sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
 await api(path,'POST',{endpoint:sub.endpoint,keys:sub.toJSON().keys});
 restoreFailed=false;remember(true);watch(api);return sub;
}
let restoring:Promise<unknown>|undefined,restoreFailed=false;
export function restoreAlerts(api:RequestApi){
 if(!supported()||Notification.permission!=='granted')return;
 try{if(localStorage.getItem(flag)==='off')return}catch{return}
 if(Notification.permission==='granted'){
  remember(true);watch(api);restoring=register(api).catch(()=>{restoreFailed=true;watch(api)});
 }
}
export function alertControl(container:HTMLElement,api:RequestApi){
 const box=document.createElement('div');box.className='panel admission-alerts';
 const copy=document.createElement('div'),title=document.createElement('strong'),hint=document.createElement('div');
 title.textContent='New application alerts';hint.setAttribute('role','status');
 const button=document.createElement('button');button.type='button';button.className='btn';button.id='admissionAlerts';
 const test=document.createElement('button');test.type='button';test.className='btn secondary';test.textContent='Test notification';
 const actions=document.createElement('div');actions.className='notification-actions';actions.append(test,button);
 copy.append(title,hint);box.append(copy,actions);container.prepend(box);
 test.onclick=async()=>{
  test.disabled=button.disabled=true;
  hint.textContent='Checking this device with the server…';
  let delivered=false;
  const received=()=>{
   delivered=true;
   hint.textContent='Server notification reached this browser. If hidden, check system notifications and Do Not Disturb.';
  };
  window.addEventListener('push-test-delivered',received);
  try{
   let sub=await register(api);
   const send=()=>api<{status:number}>(path+'/test','POST',{endpoint:sub.endpoint});
   let result=await send();
   if(result.status===410){
    await sub.unsubscribe();sub=await register(api);result=await send();
   }
   if(result.status<200||result.status>=300){
    hint.textContent='Push service did not accept this test ('+result.status+'). Keep the dashboard open for backup alerts.';
    return;
   }
   if(!delivered){
    hint.textContent='Push accepted. Waiting for this browser…';
    await new Promise<void>(resolve=>{
     const done=()=>{clearTimeout(timeout);window.removeEventListener('push-test-delivered',done);resolve()};
     const timeout=window.setTimeout(done,15000);
     window.addEventListener('push-test-delivered',done);
    });
   }
   if(!delivered)hint.textContent='Sent, but the browser did not confirm delivery. Check browser permissions and try again.';
  }catch(e){hint.textContent='Server test failed. '+(e instanceof Error?e.message:'Please try again.')}
  finally{window.removeEventListener('push-test-delivered',received);test.disabled=button.disabled=false}
 };
 function draw(){
  const capable=supported(),denied=capable&&Notification.permission==='denied';
  const on=capable&&Notification.permission==='granted'&&enabled();
  button.disabled=!capable||denied;
  test.hidden=!on;
  button.textContent=on?'Turn off':'Enable notifications';
  hint.textContent=!capable?'Use a browser with notifications. On iPhone, open this dashboard from the Home Screen.':
   denied?'Allow notifications in browser settings, then reload.':
   restoreFailed?'Push setup failed. Keep this page open and reload to retry.':
   on?'On even after your 24-hour session expires. Sign out or turn off to stop alerts.':'Get new application alerts on this device even after your session expires.';
 }
 draw();if(restoring){button.disabled=true;void restoring.then(draw)}
 button.onclick=async()=>{
  button.disabled=true;
  try{
   if(enabled()&&Notification.permission==='granted'){
    const sw=await navigator.serviceWorker.getRegistration('/admin/');
    const sub=await sw?.pushManager.getSubscription();
    if(sub){await api(path,'DELETE',{endpoint:sub.endpoint});await sub.unsubscribe()}
    stopAlerts();remember(false);localStorage.removeItem(seenKey);localStorage.removeItem(startKey);restoreFailed=false;
   }else{
    if(await Notification.requestPermission()!=='granted'){draw();return}
    remember(true);watch(api);
    try{await register(api)}catch{restoreFailed=true;watch(api);draw();return}
   }
   draw();
  }catch{draw();hint.textContent='Could not change alerts. Check browser permissions and try again.'}
 };
}
