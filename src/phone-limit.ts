// Reject oversized edits as a unit. Truncating a pasted number could change the tracking ID.
export function limitPhone(field:HTMLInputElement,region=()=>'IN',tooLong?:(value:string)=>boolean){
 function exceeds(value:string){
  const compact=value.replace(/[ ()-]/g,'');
  const digits=compact.replace(/\D/g,'');
  if(compact.startsWith('+91'))return digits.length>12;
  if(compact.startsWith('+1'))return digits.length>11;
  if(!compact.startsWith('+')&&region()==='IN'){
   if(/^91\d{10}$/.test(digits))return false;
   return digits.length>(digits.startsWith('0')?11:10);
  }
  return digits.length>15||!!tooLong?.(value);
 }
 let previous=field.value;
 function reject(text:string){
  const value=field.value;
  const next=value.slice(0,field.selectionStart??value.length)+text+value.slice(field.selectionEnd??value.length);
  return next.length>field.maxLength||exceeds(next);
 }
 function warn(){
  const lang=document.documentElement.lang;
  const message=lang==='hi'?'नंबर बहुत लंबा है। 10 अंक लिखें या + से देश कोड लगाएँ।':lang==='ur'?'نمبر بہت لمبا ہے۔ ۱۰ ہندسے لکھیں یا ملکی کوڈ کے ساتھ + لگائیں۔':'Number too long. Enter 10 Indian digits or start with + and the country code.';
  field.dataset.lengthError=message;
  field.setCustomValidity(message);
  field.dispatchEvent(new Event('change',{bubbles:true}));
  field.reportValidity();
 }
 field.addEventListener('paste',event=>{
  const text=event.clipboardData?.getData('text');
  if(text&&reject(text)){event.preventDefault();warn()}
 });
 field.addEventListener('beforeinput',event=>{
  previous=field.value;
  if(event.data&&event.inputType.startsWith('insert')&&reject(event.data)){
   event.preventDefault();warn();
  }
 });
 field.addEventListener('input',event=>{
  if(!(event as InputEvent).inputType?.startsWith('delete')&&exceeds(field.value)){
   field.value=previous;warn();return;
  }
  delete field.dataset.lengthError;
  field.setCustomValidity('');
  previous=field.value;
 },true);
}
