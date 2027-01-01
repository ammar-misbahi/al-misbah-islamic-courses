let revision=0;
const link=document.createElement('a');
link.className='owner-edit';
link.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l4 4M4 16 17 3a2.83 2.83 0 0 1 4 4L8 20l-5 1z"/></svg><span>Edit page</span>';
link.setAttribute('aria-label','Edit page');
link.title='Edit page';
function update(){
 const slug=document.querySelector('main[data-page=missing]')?'404.html':location.pathname.split('/').filter(Boolean)[0]||'';
 link.href='/admin/website-editor/?edit='+encodeURIComponent(slug)+'&lang='+document.documentElement.lang;
}
new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

function attach(){
 update();
 const menu=document.querySelector('header #menu');
 if(menu)menu.before(link);
 else (document.querySelector('#chat>header')||document.body).append(link);
}
const headerChanges=new MutationObserver(attach);
function hide(){
 headerChanges.disconnect();
 revision++;
 link.remove();
}
window.addEventListener('storage',event=>{
 if(event.key==='admin-editor'&&!event.newValue)hide();
});
window.addEventListener('pagehide',hide);
window.addEventListener('pageshow',event=>{if(event.persisted)void refreshOwner()});

export async function refreshOwner(){
 const current=++revision;
 try{
  const response=await fetch('/api/admin/editor-access',{cache:'no-store'});
  const allowed=response.ok&&(await response.json()).ok===true;
  if(current!==revision)return;
  if(!allowed){
   hide();
   if(response.status===401)localStorage.removeItem('admin-editor');
   return;
  }
  if(link.isConnected)return;
  attach();
  const app=document.querySelector('#app');
  if(app)headerChanges.observe(app,{childList:true});
 }catch{if(current===revision)hide()}
}
