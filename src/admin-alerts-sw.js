import {displayOnce} from './alert-display';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
 let data;
 try{data=event.data?.json()}catch{/* legacy notification */}
 const test=data?.type==='test';
 event.waitUntil((async()=>{
  const tag=test?'al-misbah-test':data?.tag||'al-misbah-admission';
  const show=async()=>{
   if(!test&&(await self.registration.getNotifications?.({tag}).catch(()=>[]))?.length)return true;
   await self.registration.showNotification(test?'Al Misbah · Test notification':'Al Misbah · New application',{
    body:test?'Server push reached this browser.':'A student submitted the admission form. Tap to review.',
    tag,icon:'/al-misbah-favicon.png',data:{test}
   });
   return true;
  };
  if(test||!data?.tag)await show();
  else if(!await displayOnce(tag,show))return;
  const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const page of pages)if(new URL(page.url).pathname.startsWith('/admin/'))page.postMessage({type:test?'test-alert-shown':'admission-alert-shown',tag});
 })());
});
self.addEventListener('notificationclick',event=>{
 const test=event.notification.data?.test;
 event.notification.close();
 event.waitUntil(self.clients.openWindow(test?'/admin/overview/':'/admin/students/'));
});
