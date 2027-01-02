const label=(en:string,hi:string,ur:string)=>document.documentElement.lang==='hi'?hi:document.documentElement.lang==='ur'?ur:en;
function renderTracking(){
 const box=document.getElementById('tracking');
 if(!box||box.firstChild)return;
 const form=document.createElement('form');
 const title=document.createElement('label');title.htmlFor='trackingNumber';
 title.textContent=label('WhatsApp number used on the application','आवेदन में दिया गया WhatsApp नंबर','درخواست میں دیا گیا واٹس ایپ نمبر');
 const field=document.createElement('input');field.id='trackingNumber';field.dir='ltr';field.type='tel';field.autocomplete='tel';field.maxLength=24;field.required=true;
 field.placeholder=label('10 digits or +country code','10 अंक या +देश कोड','۱۰ ہندسے یا +ملکی کوڈ');
 const check=document.createElement('button');check.className='btn';check.type='submit';
 check.textContent=label('Check payment status','भुगतान की स्थिति देखें','ادائیگی کی صورت حال دیکھیں');
 const hint=document.createElement('small');
 hint.textContent=label('No OTP needed. If you used one number for multiple applications, only the latest active one is shown.','OTP की ज़रूरत नहीं। एक नंबर पर सिर्फ़ सबसे नए सक्रिय आवेदन की स्थिति दिखेगी।','او ٹی پی کی ضرورت نہیں۔ ایک نمبر پر صرف تازہ ترین فعال درخواست دکھائی جائے گی۔');
 const out=document.createElement('output');out.setAttribute('aria-live','polite');
 const contact=document.createElement('a');contact.href='/contact/';contact.className='under';
 contact.textContent=label('Need help? Contact the teacher','मदद के लिए उस्ताद से संपर्क करें','مدد کے لیے استاد سے رابطہ کریں');
 form.append(title,field,hint,check,out,contact);box.append(form);
 field.oninput=()=>out.textContent='';
 form.onsubmit=async e=>{
  e.preventDefault();if(check.disabled)return;
  const mobile=field.value.trim();check.disabled=true;field.readOnly=true;
  out.textContent=label('Checking…','जाँच रहे हैं…','جانچ جاری ہے…');
  try{
   const res=await fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mobile}),cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(res.status===429){out.textContent=label('Too many checks. Try again in 10 minutes.','10 मिनट बाद फिर कोशिश करें।','دس منٹ بعد دوبارہ کوشش کریں۔');return}
   if(res.status===400){out.textContent=label('Enter a valid mobile number with country code.','देश कोड के साथ सही मोबाइल नंबर डालें।','ملکی کوڈ کے ساتھ درست موبائل نمبر درج کریں۔');return}
   if(!res.ok)throw Error();
   const {status}=await res.json();
   out.textContent=status==='paid'?label('Payment received in full','पूरा भुगतान मिल गया','مکمل ادائیگی موصول ہوئی'):
    status==='partial'?label('Part payment received','कुछ भुगतान मिल गया','جزوی ادائیگی موصول ہوئی'):
    status==='waived'?label('No payment due','भुगतान बाकी नहीं है','کوئی رقم واجب نہیں'):
    label('No payment confirmed. Check the number or contact the teacher.','भुगतान की पुष्टि नहीं हुई। नंबर जाँचें या उस्ताद से संपर्क करें।','ادائیگی کی تصدیق نہیں ہوئی۔ نمبر دیکھیں یا استاد سے رابطہ کریں۔');
  }catch{out.textContent=label('Could not check payment. Please retry.','जाँच नहीं हो पाई। दोबारा कोशिश करें।','جانچ نہیں ہو سکی۔ دوبارہ کوشش کریں۔')}
  finally{field.readOnly=false;check.disabled=false}
 };
}
renderTracking();
const app=document.getElementById('app');
if(app)new MutationObserver(renderTracking).observe(app,{childList:true});
export {};
