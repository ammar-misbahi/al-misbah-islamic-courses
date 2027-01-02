type RequestApi=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
const path='admin/notifications';
const flag='al-misbah-admission-alerts';
const supported=()=>window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
function enabled(){try{return localStorage.getItem(flag)==='on'}catch{return false}}
function remember(on:boolean){try{if(on)localStorage.setItem(flag,'on');else localStorage.setItem(flag,'off')}catch{}}
let timer:number|undefined,watchId=0;
const seenKey=flag+'-seen';
let shownAt=0;
const tag='al-misbah-admission';
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener?.('message',event=>{
 if(event.data?.type==='admission-alert-shown')shownAt=Date.now();
});
export function stopAlerts(){
 watchId++;clearTimeout(timer);
}
// A logged-in dashboard can still alert if a push never reached this browser.
// Poll only a timestamp, never the student list. Do not replay old applications.
function watch(api:RequestApi){
 stopAlerts();
 const id=watchId;
 let baseline:number|undefined;
 const check=async()=>{
  if(id!==watchId||!enabled()||Notification.permission!=='granted')return;
  try{
   const {latest,now}=await api<{latest:number;now:number}>(path+'/latest');
   if(id!==watchId||!Number.isFinite(latest)||!Number.isFinite(now))return;
   baseline??=latest;
   if(latest<=baseline||now-latest<10000)return;
   const display=async()=>{
    if(id!==watchId||!enabled()||Number(localStorage.getItem(seenKey))>=latest)return;
    const sw=await navigator.serviceWorker.getRegistration('/admin/');
    if(id!==watchId||!sw)return;
    if(!shownAt||shownAt<Date.now()-(now-latest)){
     await sw.showNotification('Al Misbah · New application',{tag,body:'A student submitted the admission form. Tap to review.',icon:'/al-misbah-favicon.png'});
    }
    localStorage.setItem(seenKey,String(latest));baseline=latest;
   };
   if(navigator.locks)await navigator.locks.request(tag,display);else await display();
  }catch{/* Recheck after transient failures. */}
  finally{if(id===watchId)timer=window.setTimeout(check,45000)}
 };
 void check();
}
async function register(api:RequestApi){
 await navigator.serviceWorker.register('/admin-alerts-sw.js',{scope:'/admin/',updateViaCache:'none'});
 const {publicKey}=await api<{publicKey:string}>(path);
 const sw=await navigator.serviceWorker.ready;
 let sub=await sw.pushManager.getSubscription();
 const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const prior=sub?.options.applicationServerKey;
 if(prior&&String(new Uint8Array(prior))!==String(key)){await sub!.unsubscribe();sub=null}
 sub??=await sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
 await api(path,'POST',{endpoint:sub.endpoint});
 restoreFailed=false;remember(true);watch(api);
}
let restoring:Promise<void>|undefined,restoreFailed=false;
export function restoreAlerts(api:RequestApi){
 if(!supported()||Notification.permission!=='granted')return;
 try{if(localStorage.getItem(flag)==='off')return}catch{return}
 if(Notification.permission==='granted'){
  restoring=register(api).catch(()=>{restoreFailed=true;if(enabled())watch(api)});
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
  test.disabled=true;
  try{
   const sw=await navigator.serviceWorker.getRegistration('/admin/');
   if(!sw)throw Error();
   await sw.showNotification('Al Misbah · Test notification',{body:'Browser alerts are enabled on this device.',tag:'al-misbah-test',icon:'/al-misbah-favicon.png'});
   hint.textContent='Test requested. If nothing appeared, check system notifications for this browser and Do Not Disturb.';
  }catch{hint.textContent='Browser test failed. Check notification permissions and reload.'}
  finally{test.disabled=false}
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
    stopAlerts();remember(false);restoreFailed=false;
   }else{
    if(await Notification.requestPermission()!=='granted'){draw();return}
    remember(true);
    try{await register(api)}catch{restoreFailed=true;watch(api);draw();return}
   }
   draw();
  }catch{draw();hint.textContent='Could not change alerts. Check browser permissions and try again.'}
 };
}
