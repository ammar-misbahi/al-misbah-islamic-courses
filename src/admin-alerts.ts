type RequestApi=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
const path='admin/notifications';
const flag='al-misbah-admission-alerts';
const supported=()=>window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
function enabled(){try{return localStorage.getItem(flag)==='on'}catch{return false}}
function remember(on:boolean){try{if(on)localStorage.setItem(flag,'on');else localStorage.removeItem(flag)}catch{}}
async function register(api:RequestApi){
 const {publicKey}=await api<{publicKey:string}>(path);
 await navigator.serviceWorker.register('/admin-alerts-sw.js',{scope:'/admin/'});
 const sw=await navigator.serviceWorker.ready;
 let sub=await sw.pushManager.getSubscription();
 const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const prior=sub?.options.applicationServerKey;
 if(prior&&String(new Uint8Array(prior))!==String(key)){await sub!.unsubscribe();sub=null}
 sub??=await sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
 await api(path,'POST',{endpoint:sub.endpoint});
 restoreFailed=false;remember(true);
}
let restoring:Promise<void>|undefined,restoreFailed=false;
export function restoreAlerts(api:RequestApi){
 if(supported()&&enabled()&&Notification.permission==='granted'){
  restoring=register(api).catch(()=>{restoreFailed=true});
 }
}
export function alertControl(container:HTMLElement,api:RequestApi){
 const box=document.createElement('div');box.className='panel admission-alerts';
 const copy=document.createElement('div'),title=document.createElement('strong'),hint=document.createElement('div');
 title.textContent='New application alerts';hint.setAttribute('role','status');
 const button=document.createElement('button');button.type='button';button.className='btn';button.id='admissionAlerts';
 copy.append(title,hint);box.append(copy,button);container.prepend(box);
 function draw(){
  const capable=supported(),denied=capable&&Notification.permission==='denied';
  const on=capable&&Notification.permission==='granted'&&enabled();
  button.disabled=!capable||denied;
  button.textContent=on?'Turn off':'Enable notifications';
  hint.textContent=!capable?'Use a browser with notifications. On iPhone, open this dashboard from the Home Screen.':
   denied?'Allow notifications in browser settings, then reload.':
   on&&restoreFailed?'Could not verify alerts. Reload to retry.':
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
    remember(false);
   }else{
    if(await Notification.requestPermission()!=='granted'){draw();return}
    await register(api);
   }
   draw();
  }catch{draw();hint.textContent='Could not change alerts. Check browser permissions and try again.'}
 };
}
