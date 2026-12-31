export {};
void fetch('/api/admin/editor-access',{cache:'no-store'}).then(async response=>{
   if(response.status===401)localStorage.removeItem('admin-editor');
   if(!response.ok||!(await response.json()).ok)return;
   const link=document.createElement('a');
   link.className='owner-edit';link.textContent='Edit page';
   const slug=location.pathname.split('/').filter(Boolean)[0]||'';
   const update=()=>{link.href='/admin/website-editor/?edit='+encodeURIComponent(slug)+'&lang='+document.documentElement.lang};
   update();
   document.addEventListener('change',event=>{if((event.target as Element).id==='lang')update()});
   document.body.append(link);
  }).catch(()=>{});
