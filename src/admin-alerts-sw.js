self.addEventListener('push',event=>{
 event.waitUntil(Promise.resolve(self.registration.showNotification('Al Misbah · New application',{
  body:'A student submitted the admission form. Tap to review.',
  tag:'al-misbah-admission',icon:'/al-misbah-favicon.png'
 })).then(async()=>{
  const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const page of pages)if(new URL(page.url).pathname.startsWith('/admin/'))page.postMessage({type:'admission-alert-shown'});
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow('/admin/students/'));
});
