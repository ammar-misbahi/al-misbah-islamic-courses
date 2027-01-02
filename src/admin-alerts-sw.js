self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('Al Misbah · New application',{
  body:'A student submitted the admission form. Tap to review.',
  icon:'/al-misbah-favicon.png'
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow('/admin/students/'));
});
