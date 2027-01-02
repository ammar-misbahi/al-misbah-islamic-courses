import {paymentRequest} from './shared';
import {startLiveSettings,previewMode,paymentLink,type PublicConfig} from './live-settings';
import {SUCCESS_STORAGE} from './shared';
type Confirmation={id:string;attempt?:string;fee:number;admissionFee?:number;savings:number;batch:string;lang:string;dark:boolean};
let data:Confirmation|undefined;
let syncPayment:(site?:PublicConfig)=>void=()=>{};
if(previewMode)data={id:'—',fee:0,savings:0,batch:'Morning',dark:false,lang:new URLSearchParams(location.search).get('lang')||'en'};
else try{const value=JSON.parse(sessionStorage.getItem(SUCCESS_STORAGE)||'null');if(value&&typeof value.id==='string'&&typeof value.fee==='number'&&Number.isFinite(value.fee)&&value.fee>=0&&Number.isFinite(value.savings)&&value.savings>=0&&typeof value.batch==='string')data=value}catch{}
const receipt=document.querySelector<HTMLElement>('#receipt')!,missing=document.querySelector<HTMLElement>('#missing')!;
if(!data){
 missing.hidden=false;
 const help=document.createElement('a');help.href='/contact/';help.className='primary';
 help.textContent='Already applied? Ask the teacher for help';missing.prepend(help);
}else{
 const {id,fee,savings,batch,lang,dark}=data;
 document.documentElement.lang=['en','hi','ur'].includes(lang)?lang:'en';document.documentElement.dir=lang==='ur'?'rtl':'ltr';document.documentElement.classList.toggle('dark',!!dark);
 const t=(en:string,hi:string,ur:string)=>lang==='hi'?hi:lang==='ur'?ur:en;
 const currency=(n:number)=>'₹'+n.toLocaleString('en-IN');
 const batchLabel=batch==='Morning'?t('Morning','सुबह','صبح'):batch==='Either'?t('Either · one session to be assigned','कोई एक · एक समय तय होगा','کوئی ایک · ایک وقت طے ہوگا'):batch==='Both'?t('Both sessions','दोनों सेशन','دونوں کلاسیں'):batch==='Night'?t('Night','रात','رات'):t('Afternoon','दोपहर','دوپہر');
 const el=(tag:string,cls:string,txt='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e};
 const confetti=el('div','confetti');confetti.setAttribute('aria-hidden','true');for(let i=0;i<30;i++){const p=el('i','');p.style.setProperty('--x',((i*37)%100)+'%');p.style.setProperty('--c',['#d7ac5b','#2c9666','#f4db80','#72c5a2'][i%4]);p.style.setProperty('--d',(i%7)*70+'ms');confetti.append(p)}
 receipt.append(confetti,el('div','check','✓'),el('h1','',t('Congratulations! 🎉','मुबारक हो! 🎉','مبارک ہو! 🎉')),el('p','',t('Your application has been received successfully.','आपका आवेदन सफलतापूर्वक प्राप्त हो गया है।','آپ کی درخواست کامیابی سے موصول ہو گئی ہے۔')));
 let saving:HTMLElement|undefined;
 if(savings>0){const box=el('div','saving');box.append(el('span','',t('You saved','आपने बचाए','آپ کی بچت')),el('strong','',currency(savings)));saving=box}
 const details=el('div','details');const row=(label:string,value:string,cls='')=>{const r=el('div','');r.append(el('span','',label),el('strong',cls,value));return r};
 const idRow=row(t('Application ID','आवेदन ID','درخواست آئی ڈی'),id,'reference');const copy=el('button','copy',t('Copy','कॉपी','کاپی')) as HTMLButtonElement;copy.type='button';copy.onclick=async()=>{try{await navigator.clipboard.writeText(id);copy.textContent=t('Copied!','कॉपी हुआ!','کاپی ہو گئی!')}catch{copy.textContent=t('Select ID','ID चुनें','آئی ڈی منتخب کریں')}};idRow.className='id-row';idRow.append(copy);
 details.append(idRow,row(t('Batch','बैच','کلاس'),batchLabel));
 const admission=data.admissionFee;
 const parts:string[]=[];
 if(typeof admission==='number'&&Number.isInteger(admission)&&admission>=0&&admission<=fee){
  const tuitionLabel=t('Course fee','कोर्स फ़ीस','کورس فیس'),admissionLabel=t('Admission fee','दाख़िला फ़ीस','داخلہ فیس');
  details.append(row(tuitionLabel,currency(fee-admission)),row(admissionLabel,currency(admission)));
  parts.push(tuitionLabel+' '+currency(fee-admission),admissionLabel+' '+currency(admission));
 }
 const statusRow=row(t('Payment','पेमेंट','ادائیگی'),'…','pending');
 const status=statusRow.querySelector('strong')!;
 status.setAttribute('role','status');
 details.append(row(t('Total fee','कुल फीस','کل فیس'),currency(fee)),statusRow);
 const requestBox=el('div','payment-action');
 requestBox.hidden=true;
 requestBox.append(el('p','',t('Open WhatsApp and tap Send to request the payment QR. Your application ID is already in the message.','पेमेंट के लिए WhatsApp खोलकर Send दबाएँ। मैसेज में आपकी आवेदन ID और QR कोड की माँग पहले से लिखी है।','ادائیگی کے لیے واٹس ایپ کھولیں اور Send دبائیں۔ پیغام میں آپ کی درخواست کی آئی ڈی اور کیو آر کوڈ کی درخواست پہلے سے لکھی ہے۔')));
 requestBox.append(el('p','payment-warning',t('Without this message, your application may remain pending.','मैसेज नहीं भेजने पर आपका आवेदन पेंडिंग रह सकता है।','یہ پیغام نہ بھیجنے پر آپ کی درخواست زیر التوا رہ سکتی ہے۔')));
 const pay=el('a','primary',t('Request the payment QR on WhatsApp','WhatsApp पर QR माँगें','واٹس ایپ پر کیو آر مانگیں')) as HTMLAnchorElement;
 syncPayment=site=>paymentLink(pay,site,paymentRequest(id,batch),refresh);
 pay.rel='noopener noreferrer';
 const back=el('a','back',t('Return to website','वेबसाइट पर लौटें','ویب سائٹ پر واپس جائیں')) as HTMLAnchorElement;back.href='/';const save=el('button','copy',t('Save acknowledgement','आवेदन की प्रति सेव करें','درخواست کی نقل محفوظ کریں'));
 save.onclick=()=>{
  const text=[t('Application received','आवेदन मिला','درخواست موصول ہوئی'),id,batchLabel,...parts,t('Total fee','कुल फीस','کل فیس')+' '+currency(fee)].join('\n');
  const file=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=file;a.download='Al-Misbah-application.txt';a.click();
  window.setTimeout(()=>URL.revokeObjectURL(file),1000);
 };
 const another=el('a','back',t('New application','नया आवेदन','نئی درخواست')) as HTMLAnchorElement;
 const track=el('a','back',t('Track application','आवेदन ट्रैक करें','درخواست دیکھیں')) as HTMLAnchorElement;
 track.href='/track/';
 const hint=el('p','',t('Use your application mobile number to check payment status.','भुगतान की स्थिति जानने के लिए आवेदन वाला मोबाइल नंबर डालें।','ادائیگی کی صورت حال جاننے کے لیے درخواست والا موبائل نمبر درج کریں۔'));
 another.href='/admission/';requestBox.append(pay);receipt.append(requestBox,details);if(saving)receipt.append(saving);receipt.append(save,hint,track,another,back);receipt.hidden=false;setTimeout(()=>confetti.remove(),2600)
 const attempt=data.attempt;
 let revision=0;
 async function checkPayment(){
  const current=++revision;
  requestBox.hidden=true;
  status.textContent='…';
  try{
   if(!attempt||previewMode)throw Error();
   const res=await fetch('/api/register/status',{method:'POST',cache:'no-store',headers:{'X-Application-Attempt':attempt},signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw Error();
   const result=await res.json();
   if(current!==revision)return;
   if(!result.found||(result.studentCode||result.id)!==id)throw Error();
   const labels=new Map([['paid',t('Paid','भुगतान हो गया','ادا شدہ')],['waived',t('Fee waived','फ़ीस माफ़','فیس معاف')],['pending',t('Pending','बाकी है','باقی ہے')],['partial',t('Partially paid','आंशिक भुगतान','جزوی ادائیگی')]]);
   const value=labels.get(result.paymentStatus);
   if(!value)throw Error();
   status.textContent=value;
   status.className=['pending','partial'].includes(result.paymentStatus)?'pending':'';
   requestBox.hidden=!status.className;
  }catch{
   if(current===revision)status.textContent=t('Use Track application','आवेदन ट्रैक करें','درخواست دیکھیں');
  }
 }
 void checkPayment();
 window.addEventListener('pageshow',event=>{if(event.persisted)void checkPayment()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkPayment()});
 window.addEventListener('online',()=>void checkPayment());

}

const refresh=startLiveSettings(syncPayment);
syncPayment();
window.addEventListener('offline',()=>syncPayment());
window.addEventListener('online',()=>void refresh());
