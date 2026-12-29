type Translate=(en:string,hi:string,ur:string)=>string;

// Keep the editable photo in memory across language changes. Never persist
// personal images in storage, and ignore old decodes after replacement.
let file:Blob|undefined, url='', pending=false, revision=0, failed=false;
let paint=()=>{};
export function clearPhoto(){
 revision++;
 if(url)URL.revokeObjectURL(url);
 file=undefined;
 url='';
 pending=false;
 failed=false;
 paint();
}
export function selectedPhoto(){return file}
export function processingPhoto(){return pending}

export function mountPhoto(inputs:Element,t:Translate,update:()=>void){
 const box=document.createElement('div');
 box.className='photo-picker';
 const label=document.createElement('label');
 label.htmlFor='profilePhoto';
 label.textContent=t('Profile photo (required)','प्रोफाइल फोटो (ज़रूरी)','پروفائل تصویر (ضروری)');
 const input=document.createElement('input');
 input.type='file';
 input.id='profilePhoto';
 input.accept='image/jpeg,image/png,image/webp';
 input.setAttribute('aria-describedby','photoStatus');
 input.setAttribute('aria-required','true');
 const preview=document.createElement('img');
 preview.className='photo-preview';
 preview.alt=t('Profile photo preview','फोटो का प्रीव्यू','تصویر کا پیش منظر');
 const status=document.createElement('small');
 status.id='photoStatus';
 status.className='photo-status';
 status.setAttribute('role','status');
 const remove=document.createElement('button');
 remove.type='button';
 remove.className='under remove-photo';
 remove.textContent=t('Remove photo','फोटो हटाएँ','تصویر ہٹائیں');
 label.append(input);
 box.append(label,preview,status,remove);
 inputs.append(box);

 paint=()=>{
  preview.hidden=!file;
  if(url)preview.src=url;
  else preview.removeAttribute('src');
  remove.hidden=!file&&!pending;
  box.setAttribute('aria-busy',String(pending));
  input.setAttribute('aria-invalid',String(failed));
  if(!file&&!pending)input.value='';
  status.textContent=pending?t('Preparing photo…','फोटो तैयार हो रही है…','تصویر تیار ہو رہی ہے…')
   :file?t('Photo ready','फोटो तैयार','تصویر تیار')+' · '+Math.ceil(file.size/1024)+' KB'
   :failed?t('Could not read this photo. Choose a valid JPG, PNG or WebP up to 10 MB.','फोटो नहीं खुली। 10 MB तक की JPG, PNG या WebP चुनें।','تصویر نہیں کھلی۔ 10 MB تک کی JPG، PNG یا WebP منتخب کریں۔')
   :t('JPG, PNG or WebP up to 10 MB. Automatically compressed.','10 MB तक की JPG, PNG या WebP। फोटो अपने आप छोटी होगी।','10 MB تک JPG، PNG یا WebP۔ تصویر خود چھوٹی ہوگی۔');
 };
 paint();
 remove.onclick=()=>{clearPhoto();update();input.focus()};
 input.onchange=async()=>{
  const source=input.files?.[0];
  if(!source)return;
  const wave=++revision;
  if(url)URL.revokeObjectURL(url);
  file=undefined;url='';failed=false;pending=true;
  paint();update();
  try{
   const result=await (await import('./photo')).compress(source);
   if(wave!==revision)return;
   file=result;
   url=URL.createObjectURL(result);
  }catch{if(wave===revision)failed=true}
  finally{
   if(wave===revision){pending=false;paint();update()}
  }
 };
 return ()=>{
  status.textContent=t('Please choose a profile photo first.','पहले प्रोफाइल फोटो चुनें।','پہلے پروفائل تصویر منتخب کریں۔');
  input.setAttribute('aria-invalid','true');
  input.focus();
 };
}
