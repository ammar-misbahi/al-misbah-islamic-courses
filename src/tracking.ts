import {limitPhone} from './phone-limit';
const label=(en:string,hi:string,ur:string)=>document.documentElement.lang==='hi'?hi:document.documentElement.lang==='ur'?ur:en;
function renderTracking(){
 const box=document.getElementById('tracking');
 if(!box||box.firstChild)return;
 const form=document.createElement('form');
 const title=document.createElement('label');title.htmlFor='trackingNumber';
 title.textContent=label('WhatsApp number used on the application','आवेदन में दिया गया WhatsApp नंबर','درخواست میں دیا گیا واٹس ایپ نمبر');
 const field=document.createElement('input');field.id='trackingNumber';field.dir='ltr';field.type='tel';field.autocomplete='tel';field.maxLength=24;field.required=true;
 limitPhone(field);
 field.placeholder=label('10 digits or +country code','10 अंक या +देश कोड','۱۰ ہندسے یا +ملکی کوڈ');
 const check=document.createElement('button');check.className='btn';check.type='submit';
 check.textContent=label('Check payment status','भुगतान की स्थिति देखें','ادائیگی کی صورت حال دیکھیں');
 const hint=document.createElement('small');
 hint.textContent=label('All active applications on this number · No OTP needed','इस नंबर के सभी सक्रिय आवेदन · OTP की ज़रूरत नहीं','اس نمبر کی تمام فعال درخواستیں · او ٹی پی ضروری نہیں');
 const out=document.createElement('output');out.setAttribute('aria-live','polite');
 const contact=document.createElement('a');contact.href='/contact/';contact.className='under';
 contact.textContent=label('Need help? Contact the teacher','मदद के लिए उस्ताद से संपर्क करें','مدد کے لیے استاد سے رابطہ کریں');
 form.append(title,field,hint,check,out,contact);box.append(form);
 field.oninput=()=>out.textContent='';
 field.onchange=()=>{if(field.dataset.lengthError)out.textContent=field.dataset.lengthError};
 form.onsubmit=async e=>{
  e.preventDefault();if(check.disabled)return;
  const mobile=field.value.trim();check.disabled=true;field.readOnly=true;
  out.textContent=label('Checking…','जाँच रहे हैं…','جانچ جاری ہے…');
  try{
   const res=await fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mobile}),cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(res.status===429){out.textContent=label('Too many checks. Try again in 10 minutes.','10 मिनट बाद फिर कोशिश करें।','دس منٹ بعد دوبارہ کوشش کریں۔');return}
   if(res.status===400){out.textContent=label('Enter a valid mobile number with country code.','देश कोड के साथ सही मोबाइल नंबर डालें।','ملکی کوڈ کے ساتھ درست موبائل نمبر درج کریں۔');return}
   if(!res.ok)throw Error();
   const {items}=await res.json();
   if(!Array.isArray(items))throw Error();
   const states=new Map([
    ['paid',label('Paid','भुगतान हो गया','ادا شدہ')],
    ['partial',label('Partially paid','आंशिक भुगतान','جزوی ادائیگی')],
    ['waived',label('Fee waived','फ़ीस माफ़','فیس معاف')],
    ['pending',label('Pending','बाकी है','زیر التوا')]
   ]);
   const results=document.createDocumentFragment();
   for(const item of items){
    const state=states.get(item.status);
    if(!state||typeof item.id!=='string')throw Error();
    const card=document.createElement('span');card.className='track-item';
    const id=document.createElement('bdi');id.dir='ltr';id.textContent=item.id;
    const badge=document.createElement('strong');badge.className='track-status '+item.status;badge.textContent=state;
    const fee=document.createElement('small');
    fee.textContent=Number.isSafeInteger(item.fee)?label('Total fee','कुल फ़ीस','کل فیس')+' · ₹'+item.fee.toLocaleString('en-IN'):
     label('Fee unavailable','फ़ीस उपलब्ध नहीं','فیس دستیاب نہیں');
    card.append(id,badge,fee);results.append(card);
   }
   out.replaceChildren(items.length?results:label('No active application found. Check your number.','कोई सक्रिय आवेदन नहीं मिला। नंबर जाँचें।','کوئی فعال درخواست نہیں ملی۔ نمبر چیک کریں۔'));
  }catch{out.textContent=label('Could not check payment. Please retry.','जाँच नहीं हो पाई। दोबारा कोशिश करें।','جانچ نہیں ہو سکی۔ دوبارہ کوشش کریں۔')}
  finally{field.readOnly=false;check.disabled=false}
 };
}
renderTracking();
const app=document.getElementById('app');
if(app)new MutationObserver(renderTracking).observe(app,{childList:true});
export {};
