import {limitPhone} from './phone-limit';
import {available,schedule,preferences as feePlans,sessionTime} from './course';
// Direct admission only. No personal data is transmitted to WhatsApp.
import {mountPhoto,selectedPhoto,clearPhoto,processingPhoto} from './admission-photo';
import {applyPublicContent} from './public-content';
import {paymentRequest,validPhone,defaults,feeAt,feeQuote,scheduleQuote,savingsFor,SUCCESS_STORAGE} from './shared';
import type {CountryCode} from 'libphonenumber-js';

import {previewMode,startLiveSettings,paymentLink,type PublicConfig as Config} from './live-settings';

let country:CountryCode='IN',countryChosen=false;
type FeePlan=typeof feePlans[number];const incoming=new URLSearchParams(location.search).get('batch') as FeePlan;
let explicitPlan=feePlans.includes(incoming);
let selectedPlan:FeePlan=explicitPlan?incoming:'Morning';
let emailDraft='';let config:Config|undefined,submitting=false,registrationId='';let confirmation:{fee:number;admissionFee?:number;batch:string;savings:number}|undefined;let celebrated=false;
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s);
const locale=(en:string,hi:string,ur:string)=>document.documentElement.lang==='hi'?hi:document.documentElement.lang==='ur'?ur:en;
const el=(tag:string,cls='',txt='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=txt;return x};

function applySettings(){
 if(config)applyPublicContent(config);
 updateFeeCard();
 updatePlanPrice();
}
let configLoaded=false;
let identity='';
async function showAccount(form:HTMLFormElement){
 if(previewMode)return;
 const box=el('div','account-choice');
 form.before(box);
 const link=document.createElement('a');
 link.className='under';
 const setLoginPath=()=>{
  const choice=form.querySelector<HTMLSelectElement>('#batch')?.value;
  const slot=choice?feePlans[Number(choice)]:undefined;
  link.href=identity?'/chat/':'/chat/?next=admission'+(slot?'&batch='+slot:'');
  link.removeAttribute('target');
 };
 form.querySelector('#batch')?.addEventListener('change',setLoginPath);
 const unavailable=()=>{box.textContent=locale('Login unavailable','लॉगिन उपलब्ध नहीं है','لاگ ان دستیاب نہیں ہے')};
 box.setAttribute('aria-busy','true');
 let request=0;
 async function refreshIdentity(){
  if(!form.isConnected)return;
  const version=++request;
  try{
   const response=await fetch('/api/account/status',{cache:'no-store'});
   if(!response.ok)throw Error();
   const info=await response.json();
   if(!form.isConnected||request!==version)return;
   box.hidden=false;
   identity=info.account||'';
   if(identity){
    setLoginPath();
    link.textContent=locale('My applications','मेरे आवेदन','میری درخواستیں');
    box.replaceChildren(locale('Saving to ','खाते में सेव होगा · ','اکاؤنٹ میں محفوظ ہوگا · ')+info.email+' · ',link);
   }else if(info.loginAvailable){
    setLoginPath();
    link.textContent=locale('Optional Google sign-in to save this application','आवेदन सेव करने के लिए वैकल्पिक Google लॉगिन','درخواست محفوظ کرنے کے لیے اختیاری گوگل لاگ ان');
    box.replaceChildren(link);
   }else unavailable();
  }catch{
   if(request!==version||!form.isConnected)return;
   box.hidden=false;unavailable();
  }finally{if(request===version)box.removeAttribute('aria-busy')}
 }
 link.addEventListener('click',()=>{
  // Keep a filled application in its tab while sign-in happens separately.
  setLoginPath();
  const started=Array.from(form.querySelectorAll<HTMLInputElement|HTMLSelectElement>('.inputs input,.inputs select:not(#batch,#countryCode),input[type=checkbox]'))
   .some(field=>field instanceof HTMLInputElement&&field.type==='checkbox'?field.checked:!!field.value);
  if(started||selectedPhoto()||processingPhoto()){
   link.target='_blank';link.rel='noopener';link.href='/chat/';
  }
 });
 form.addEventListener('account-check',refreshIdentity);
 await refreshIdentity();
}
window.addEventListener('focus',()=>$('#apply')?.dispatchEvent(new Event('account-check')));
// Keep only the opaque attempt token across reloads. Until we have a
// definitive answer, even a new price or a reselected photo uses this ID.
const attemptStorage='almisbah-admission-attempt-v1';
function readAttempt():string{
 if(previewMode)return '';
 try{return sessionStorage.getItem(attemptStorage)||history.state?.admissionAttempt||''}catch{return history.state?.admissionAttempt||''}
}
let attemptId=readAttempt();
let recovery:'idle'|'checking'|'unknown'|'account'|'unsaved'=attemptId?'unknown':'idle';
function rememberAttempt(token:string){
 attemptId=token;
 try{
  if(token)sessionStorage.setItem(attemptStorage,token);
  else {sessionStorage.removeItem(attemptStorage);if(history.state?.admissionAttempt)history.replaceState({...history.state,admissionAttempt:''},'')}
 }catch{
  try{history.replaceState({...history.state,admissionAttempt:token},'')}catch{/* Keep in memory. */}
 }
}
type SavedApplication={id:string;studentCode?:string;batch:string;fee:number;admissionFee?:number;savings:number};
function completeApplication(result:SavedApplication){
 registrationId=result.studentCode||result.id;
 confirmation={fee:result.fee,admissionFee:result.admissionFee,batch:result.batch,savings:result.savings};
 const attempt=attemptId;
 recovery='idle';rememberAttempt('');clearPhoto();updateState();$('#review')?.focus();
 try{
  sessionStorage.setItem(SUCCESS_STORAGE,JSON.stringify({id:registrationId,attempt,...confirmation,lang:document.documentElement.lang,dark:document.documentElement.classList.contains('dark')}));
  location.replace('/application-success/');
 }catch{/* Retain inline confirmation if session storage is unavailable. */}
}
async function checkAttempt(){
 if(!attemptId||recovery==='checking'||registrationId||submitting||!$('#apply'))return;
 recovery='checking';updateState();
 try{
  const response=await fetch('/api/register/status',{method:'POST',cache:'no-store',headers:{'X-Application-Attempt':attemptId},signal:AbortSignal.timeout(15000)});
  const data=await response.json();
  if(response.ok&&data.found===true&&typeof data.id==='string'&&typeof data.fee==='number'){
   completeApplication(data);return;
  }
  if(response.status===410&&data.inactive){rememberAttempt('');recovery='idle'}
  else if(response.status===409&&data.accountChanged)recovery='account';
  else recovery=response.ok&&data.found===false?'unsaved':'unknown';
 }catch{recovery='unknown'}
 updateState();
}
function recoveryNotice(form:HTMLFormElement){
 let box=$('#admissionRecovery');
 if(recovery==='idle'){box?.remove();return}
 if(!box){
  box=el('div','selected-fee');box.id='admissionRecovery';box.setAttribute('role','status');form.before(box);
 }
 const text=recovery==='checking'?locale('Checking your application…','आवेदन की जाँच हो रही है…','درخواست کی جانچ ہو رہی ہے…'):
  recovery==='account'?locale('Use the same account as your last application, then check again.','पिछले आवेदन वाला खाता चुनें, फिर जाँचें।','پچھلی درخواست والا اکاؤنٹ منتخب کر کے دوبارہ جانچیں۔'):
  recovery==='unsaved'?locale('No confirmation yet. Review the form and retry.','अभी पुष्टि नहीं हुई। फ़ॉर्म जाँचकर दोबारा भेजें।','ابھی تصدیق نہیں ہوئی۔ فارم دیکھ کر دوبارہ بھیجیں۔'):
  locale('We couldn’t confirm your application. Check whether it was received.','आवेदन की पुष्टि नहीं हुई। जाँचें कि वह मिला या नहीं।','درخواست کی تصدیق نہیں ہوئی۔ دیکھیں کہ موصول ہوئی یا نہیں۔');
 box.replaceChildren(text);
 if(recovery==='unknown'||recovery==='account'){
  const retry=document.createElement('button');retry.type='button';retry.className='btn';retry.id='checkApplication';
  retry.textContent=locale('Check application','आवेदन जाँचें','درخواست چیک کریں');
  retry.onclick=()=>void checkAttempt();box.append(' ',retry);
  if(recovery==='account'){
   const account=document.createElement('a');account.href='/chat/?next=admission';account.className='under';
   account.textContent=locale('My account','मेरा खाता','میرا اکاؤنٹ');box.append(' ',account);
  }
 }
}
let reviewActive=false;
let busyDialog:HTMLDialogElement|undefined,slowTimer:number|undefined;
function hideSubmission(){
 window.clearTimeout(slowTimer);busyDialog?.close();busyDialog?.remove();busyDialog=undefined;
}
function showSubmission(){
 if(busyDialog)return;
 const dialog=document.createElement('dialog');
 dialog.id='submissionProgress';dialog.setAttribute('aria-labelledby','submitProgressTitle');
 const panel=el('div','submission-panel');
 const title=el('h2','',locale('Submitting your application…','आवेदन भेज रहे हैं…','درخواست بھیجی جا رہی ہے…'));
 title.id='submitProgressTitle';
 const detail=el('p','',locale('Please keep this page open.','कृपया यह पेज खुला रखें।','براہ کرم یہ صفحہ کھلا رکھیں۔'));
 detail.setAttribute('role','status');
 panel.append(el('span','submission-spinner'),title,detail);dialog.append(panel);
 dialog.oncancel=event=>event.preventDefault();
 document.body.append(dialog);busyDialog=dialog;dialog.showModal();
 slowTimer=window.setTimeout(()=>{detail.textContent=locale('Still waiting for confirmation. Please don’t submit again.','पुष्टि का इंतज़ार है। दोबारा न भेजें।','تصدیق کا انتظار ہے۔ دوبارہ نہ بھیجیں۔')},6500);
}
window.addEventListener('pagehide',hideSubmission);
async function confirmApplication(form:HTMLFormElement,mobileNumber:string){
 if(reviewActive)return false;
 reviewActive=true;
 const d=document.createElement('dialog');
 d.className='review-application';
 const text=(tag:string,content:string)=>{const node=document.createElement(tag);node.textContent=content;d.append(node);return node};
 text('small',locale('Step 2 of 2','चरण 2 / 2','مرحلہ ۲ از ۲'));
 text('h2',locale('Review your application','आवेदन जाँचें','درخواست دیکھیں'));
 for(const id of ['student','guardian','countryCode','mobile','batch','language']){
  const field=form.querySelector<HTMLInputElement|HTMLSelectElement>('#'+id);
  if(!field||field.disabled)continue;
  if(id==='mobile'){text('p',mobileNumber).dir='ltr';continue}
  const value=field instanceof HTMLSelectElement?field.selectedOptions[0]?.text:field.value;
  if(value)text('p',id==='countryCode'?value.replace(/ \+\d+$/,''):value);
 }
 text('p',locale('No payment is needed now. Send your application, then ask for the payment QR on WhatsApp.','अभी कोई पेमेंट नहीं करना है। आवेदन भेजने के बाद WhatsApp पर पेमेंट के लिए QR कोड माँगें।','ابھی کوئی ادائیگی نہیں کرنی۔ درخواست بھیجنے کے بعد واٹس ایپ پر ادائیگی کا کیو آر کوڈ مانگیں۔')).className='review-next-step';
 for(const consent of form.querySelectorAll<HTMLInputElement>('#permission:checked,#agree:checked')){
  if(!consent.disabled)text('small','✓ '+consent.parentElement?.textContent?.trim());
 }
 const policy=document.createElement('a');policy.href='/policies/';policy.target='_blank';policy.rel='noopener';
 policy.textContent=locale('Read course policies','कोर्स के नियम','کورس کے اصول');d.append(policy);
 const edit=text('button',locale('Edit','बदलें','ترمیم'));edit.className='under';
 const send=text('button',locale('Confirm and submit','आवेदन भेजें','درخواست بھیجیں'));send.className='btn';
 document.body.append(d);
 return new Promise<boolean>(resolve=>{
  edit.onclick=()=>d.close();send.onclick=()=>{send.setAttribute('disabled','');d.close('yes');showSubmission()};
  d.onclose=()=>{reviewActive=false;d.remove();resolve(d.returnValue==='yes')};
  d.showModal();
 });
}
function planAllowed(){
 return !!config?.admissionOpen&&available(config.course,selectedPlan)&&$<HTMLSelectElement>('#batch')?.value!=='';
}
type PhoneTools=typeof import('libphonenumber-js/mobile');
let phone:PhoneTools|undefined,manualCountry=false;
function phoneIssue(raw:string,region:CountryCode,tools?:PhoneTools,failed=false){
 const value=raw.trim();
 if(!value)return locale('Enter your WhatsApp mobile number.','अपना WhatsApp मोबाइल नंबर लिखें।','اپنا واٹس ایپ موبائل نمبر لکھیں۔');
 if(!/^\+?[\d ()-]+$/.test(value))return locale('Use digits only, with an optional + at the start.','सिर्फ़ अंक लिखें। + केवल शुरुआत में लगाएँ।','صرف ہندسے لکھیں۔ + صرف شروع میں لگائیں۔');
 const compact=value.replace(/[ ()-]/g,'');
 const parsed=tools?.parsePhoneNumberFromString(value,{defaultCountry:region,extract:false});
 if(tools&&parsed&&parsed.countryCallingCode!==tools.getCountryCallingCode(region)){
  const prefix='+'+parsed.countryCallingCode,selected='+'+tools.getCountryCallingCode(region);
  return locale(`Select the country for ${prefix} or enter a number for ${selected}.`,`${prefix} वाला देश चुनें या ${selected} का नंबर लिखें।`,`\u2066${prefix}\u2069 والا ملک منتخب کریں یا \u2066${selected}\u2069 کا نمبر لکھیں۔`);
 }
 if((region==='IN'&&!compact.startsWith('+'))||compact.startsWith('+91')){
  const digits=compact.replace(/^\+91|^91(?=\d{10}$)|^0(?=\d{10}$)/,'');
  if(digits.length!==10)return locale('Enter 10 digits for an Indian mobile number.','भारत के मोबाइल नंबर में 10 अंक होने चाहिए।','بھارتی موبائل نمبر کے 10 ہندسے لکھیں۔');
  if(!/^[6-9]/.test(digits))return locale('Indian mobile numbers start with 6, 7, 8 or 9.','भारतीय मोबाइल नंबर 6, 7, 8 या 9 से शुरू होता है।','بھارتی موبائل نمبر 6، 7، 8 یا 9 سے شروع ہوتا ہے۔');
 }
 if(!tools)return failed?locale('Could not check this number. Check your connection and retry.','नंबर जाँच नहीं पाए। इंटरनेट जाँचकर फिर कोशिश करें।','نمبر کی جانچ نہیں ہوئی۔ انٹرنیٹ چیک کر کے دوبارہ کوشش کریں۔'):null;
 const length=tools.validatePhoneNumberLength(value,region);
 if(length==='TOO_SHORT')return locale('This number is too short for the selected country.','चुने हुए देश के लिए इस नंबर में अंक कम हैं।','منتخب ملک کے لیے نمبر کے ہندسے کم ہیں۔');
 if(length==='TOO_LONG')return locale('This number is too long for the selected country.','चुने हुए देश के लिए इस नंबर में अंक ज़्यादा हैं।','منتخب ملک کے لیے نمبر کے ہندسے زیادہ ہیں۔');
 if(!parsed?.isValid()||!validPhone(parsed.number))return locale('Enter a valid mobile number and check the country code.','सही मोबाइल नंबर लिखें और देश का कोड जाँचें।','درست موبائل نمبر درج کریں اور ملک کا کوڈ چیک کریں۔');
 return '';
}
// Keep Submit tappable while details are missing. Show the issues next to
// the controls that can fix them, including the visible session chooser.
let paintValidation=()=>{};
function bindChecks(form:HTMLFormElement,checkPhone:()=>string|null){
 const submit=form.querySelector<HTMLButtonElement>('#submitAdmission')!;
 const summary=el('p','form-issues');summary.id='formIssues';summary.setAttribute('role','alert');summary.hidden=true;
 const checking=el('small','field-issue checking-number',locale('Checking mobile number…','मोबाइल नंबर जाँच रहे हैं…','موبائل نمبر چیک ہو رہا ہے…'));
 checking.setAttribute('role','status');checking.hidden=true;
 submit.before(summary,checking);
 form.noValidate=true;
 let attempted=false,phoneEdited=!!form.querySelector<HTMLInputElement>('#mobile')?.value.trim();
 const fields=new Map<string,{input:HTMLInputElement|HTMLSelectElement;note:HTMLElement;target:HTMLElement;problem:()=>string|null}>();
 const add=(id:string,problem:()=>string|null)=>{
  const input=form.querySelector<HTMLInputElement|HTMLSelectElement>('#'+id)!;
  const target=id==='batch'?form.querySelector<HTMLElement>('#applicationSlots')!:input.closest<HTMLElement>('label')!;
  const note=el('small','field-issue');note.id=id+'Issue';note.hidden=true;
  if(id==='batch'||id==='permission'||id==='agree')target.after(note);
  else target.append(note);
  if(id==='mobile')note.setAttribute('aria-live','polite');
  const controls=id==='batch'?target.querySelectorAll('button'):[input];
  for(const control of controls){
   const old=control.getAttribute('aria-describedby');
   control.setAttribute('aria-describedby',old?old+' '+note.id:note.id);
  }
  fields.set(id,{input,note,target,problem});
 };
 const required=(id:string,message:string)=>add(id,()=>{
  const control=fields.get(id)!.input;
  return (control instanceof HTMLInputElement&&control.type==='checkbox'?control.checked:control.value.trim())?'':message;
 });
 add('batch',()=>planAllowed()?'':locale('Choose one available class time.','क्लास का एक उपलब्ध समय चुनें।','کلاس کا ایک دستیاب وقت منتخب کریں۔'));
 required('student',locale('Enter the student’s full name.','विद्यार्थी का पूरा नाम लिखें।','طالب علم کا پورا نام لکھیں۔'));
 required('age',locale('Select the student’s age group.','विद्यार्थी की उम्र चुनें।','طالب علم کی عمر منتخب کریں۔'));
 required('guardian',locale('Enter a parent or guardian’s name.','माता-पिता या अभिभावक का नाम लिखें।','والدین یا سرپرست کا نام لکھیں۔'));
 add('mobile',checkPhone);
 required('city',locale('Enter your city.','अपने शहर का नाम लिखें।','اپنے شہر کا نام لکھیں۔'));
 required('education',locale('Enter the class or year you are studying in.','अपनी क्लास या पढ़ाई का साल लिखें।','اپنی جماعت یا تعلیمی سال لکھیں۔'));
 required('language',locale('Choose your preferred language.','अपनी पसंद की भाषा चुनें।','اپنی پسند کی زبان منتخب کریں۔'));
 add('email',()=>{
  const email=fields.get('email')!.input;
  return !email.value||email.validity.valid&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)?'':
   locale('Enter a complete email address or leave this blank.','पूरा ईमेल पता लिखें या इसे खाली छोड़ें।','مکمل ای میل پتہ لکھیں یا یہ خانہ خالی چھوڑیں۔');
 });
 add('profilePhoto',()=>selectedPhoto()?'':processingPhoto()?locale('Wait for your photo to finish processing.','फ़ोटो तैयार होने तक रुकें।','تصویر تیار ہونے کا انتظار کریں۔'):
  locale('Choose a profile photo.','प्रोफ़ाइल फ़ोटो चुनें।','پروفائل تصویر منتخب کریں۔'));
 required('permission',locale('A parent or guardian must confirm this application.','माता-पिता या अभिभावक की अनुमति ज़रूरी है।','والدین یا سرپرست کی اجازت ضروری ہے۔'));
 required('agree',locale('Confirm that you agree to storing your admission details and photo.','आवेदन और फ़ोटो सेव करने की सहमति दें।','درخواست اور تصویر محفوظ کرنے کی اجازت دیں۔'));
 function paint(focus=false){
  if(!form.isConnected||registrationId)return false;
  let first:HTMLElement|undefined,count=0,reason='',checkingPhone=false;
  for(const [id,{input,note,target,problem}] of fields){
   const issue=input.disabled?'':problem();
   const visible=attempted||id==='mobile'&&phoneEdited;
   const pending=issue===null;
   if(pending)checkingPhone=true;
   const positive=id==='mobile'&&!!input.value&&issue==='';
   if(issue){
    count++;
    if(!first){
     first=id==='batch'?target.querySelector<HTMLButtonElement>('button:not(:disabled)')??target:input;
     reason=issue;
    }
   }
   const message=pending?checking.textContent:positive?locale('✓ Valid mobile format','✓ मोबाइल नंबर का फ़ॉर्मैट सही है','✓ موبائل نمبر کا فارمیٹ درست ہے'):visible?issue:'';
   if(note.textContent!==message)note.textContent=message;
   note.hidden=!message;
   note.classList.toggle('format-ok',positive);
   note.classList.toggle('checking-number',pending);
   target.classList.toggle('needs-attention',visible&&!!issue);
   if(id!=='profilePhoto'||attempted)input.setAttribute('aria-invalid',String(visible&&!!issue));
  }
  submit.classList.toggle('incomplete',count>0);
  checking.hidden=!checkingPhone||count>0;
  submit.classList.toggle('checking-number',!checking.hidden);
  const text=attempted&&count?locale('Check '+count+(count===1?' field. ':' fields. '),'कृपया '+count+' जानकारी जाँचें। ',count+' خانے چیک کریں۔ ')+reason:'';
  if(summary.textContent!==text)summary.textContent=text;
  summary.hidden=!text;
  if(focus&&first){
   first.focus({preventScroll:true});
   (first.closest('label')||first).scrollIntoView({block:'center',behavior:'instant'});
  }
  return !count&&!checkingPhone;
 }
 paintValidation=()=>{paint()};
 const update=(e:Event)=>{
  if((e.target as HTMLElement).id==='mobile')phoneEdited=true;
  paint();
 };
 form.addEventListener('input',update);
 form.addEventListener('change',update);
 fields.get('mobile')!.input.addEventListener('blur',()=>{phoneEdited=true;paint()});
 paint();
 return ()=>{attempted=true;return paint(true)};
}
function updateState(){
 const form=$<HTMLFormElement>('#apply'),submit=$<HTMLButtonElement>('#submitAdmission'),result=$('#applicationStatus');
 if(!form||!submit||!result)return;
 recoveryNotice(form);
 if(registrationId){
  form.hidden=true;const review=$('#review')!;review.hidden=false;const currency=(n:number)=>'₹'+n.toLocaleString('en-IN');
  $('#draftText')!.textContent=locale('Application ID: ','आवेदन ID: ','درخواست آئی ڈی: ')+registrationId;
  const fee=confirmation?.fee,savings=confirmation?.savings??0;$('#successFee')!.textContent=typeof fee==='number'?currency(fee):locale('Confirm with organiser','आयोजक से पुष्टि करें','منتظم سے تصدیق کریں');
  $('#savingCard')!.hidden=savings<=0;$('#savedAmount')!.textContent=currency(savings);
  const pay=$<HTMLAnchorElement>('#paymentWhatsApp')!;const text=paymentRequest(registrationId,confirmation?.batch||'');
  if(!$('#paymentReminder')){
   const reminder=el('p','payment-warning',locale('Open WhatsApp and tap Send to request the QR. Without this message, your application may remain pending.','QR माँगने के लिए WhatsApp खोलकर Send दबाएँ। मैसेज नहीं भेजने पर आवेदन पेंडिंग रह सकता है।','کیو آر کے لیے واٹس ایپ کھولیں اور Send دبائیں۔ پیغام نہ بھیجنے پر درخواست زیر التوا رہ سکتی ہے۔'));
   reminder.id='paymentReminder';pay.before(reminder);
  }
  paymentLink(pay,config,text,refresh);
  const copy=$<HTMLButtonElement>('#copyId')!;copy.onclick=async()=>{try{await navigator.clipboard.writeText(registrationId);copy.textContent=locale('Copied!','कॉपी हो गया!','کاپی ہو گئی!')}catch{copy.textContent=locale('Select the ID above to copy','ऊपर से ID कॉपी करें','اوپر سے آئی ڈی کاپی کریں')}};
  if(!celebrated){celebrated=true;const layer=review.querySelector('.confetti-layer')!;const colors=['#d7ac5b','#2c9666','#f4db80','#72c5a2','#ffffff'];for(let i=0;i<32;i++){const piece=el('i','confetti-piece');piece.style.setProperty('--x',String(3+(i*37)%95)+'%');piece.style.setProperty('--delay',String((i%8)*65)+'ms');piece.style.setProperty('--spin',String((i%2?1:-1)*(180+i*17))+'deg');piece.style.setProperty('--color',colors[i%colors.length]);layer.append(piece)}setTimeout(()=>layer.replaceChildren(),2500)}return
 }

 const closed=!!config?.ready&&!config.admissionOpen;
 let notice=$('#availability');
 if(!notice){
  notice=el('div','selected-fee');notice.id='availability';form.before(notice);
 }
 notice.hidden=!closed;
 if(closed){
  const help=document.createElement('a');help.href='/contact/';help.className='under';
  help.textContent=locale('Enquire with the teacher','उस्ताद से पूछें','استاد سے رابطہ کریں');
  notice.replaceChildren(config?.copy?.[document.documentElement.lang+'.closedReason']||config?.copy.closedReason||locale('Applications unavailable.','अभी आवेदन उपलब्ध नहीं है।','درخواست دستیاب نہیں۔'),' ',help);
 }
 form.hidden=closed||recovery==='checking'||recovery==='unknown'||recovery==='account';
 const unavailable=!!form.querySelector<HTMLSelectElement>('#batch')?.value&&!planAllowed();
 submit.disabled=processingPhoto()||previewMode||!config?.ready||closed||unavailable||submitting;submit.classList.toggle('is-loading',submitting);submit.setAttribute('aria-busy',String(submitting));result.classList.toggle('is-loading',!configLoaded&&!submitting);form.setAttribute('aria-busy',String(submitting||!configLoaded));
 if(submitting)result.textContent=locale('Saving your application…','आवेदन सेव हो रहा है…','درخواست محفوظ ہو رہی ہے…');
 else if(!configLoaded)result.textContent=locale('Checking admission service…','आवेदन सेवा की जाँच हो रही है…','داخلہ سروس چیک ہو رہی ہے…');
 else if(!config?.ready)result.textContent=locale('Online admission is unavailable. Please retry later.','ऑनलाइन आवेदन अभी उपलब्ध नहीं है। फिर कोशिश करें।','آن لائن داخلہ دستیاب نہیں۔ بعد میں کوشش کریں۔');
 else if(!config.admissionOpen)result.textContent=config.copy?.[document.documentElement.lang+'.closedReason']||config.copy?.closedReason||locale('Admissions are currently closed.','अभी प्रवेश बंद हैं।','داخلے فی الحال بند ہیں۔');
 else if(unavailable)result.textContent=locale('Choose an available session.','उपलब्ध सेशन चुनें।','دستیاب کلاس منتخب کریں۔');
 else result.textContent='';
 paintValidation();
 const retry=$<HTMLButtonElement>('#retryAdmission');if(retry)retry.hidden=!!config?.ready||!configLoaded;
}
function rememberPlan(plan:FeePlan){
 explicitPlan=true;
 selectedPlan=plan;
 const url=new URL(location.href);
 url.searchParams.set('batch',plan);
 history.replaceState(history.state,'',url);
}
function updateFeeCard(){
 const link=$<HTMLAnchorElement>('#selectFeePlan');
 const picker=$<HTMLSelectElement>('#batch');
 if(link&&!picker){
  link.dataset.target='/admission/?batch='+selectedPlan;
  const open=!config?.ready||planAllowed();
  link.href=open?link.dataset.target:'/contact/';
  link.dataset.label??=link.textContent||'';
  link.textContent=open?link.dataset.label:locale('Enquire','संपर्क करें','رابطہ کریں');
  for(const action of document.querySelectorAll<HTMLAnchorElement>('header [data-apply],footer [data-apply]')){
   if(!configLoaded||config?.ready&&config.admissionOpen)action.href=open?link.dataset.target:'/admission/';
  }
 }
 const unavailable=locale('Unavailable','उपलब्ध नहीं','دستیاب نہیں');
 for(const btn of document.querySelectorAll<HTMLButtonElement>('[data-fee-plan]')){
  const plan=btn.dataset.feePlan as FeePlan;
  const closed=!!config?.ready&&(!config.admissionOpen||!available(config.course,plan));
  // Visitors can still inspect the prices when applications are paused.
  btn.disabled=!!picker&&closed;
  btn.setAttribute('aria-pressed',String((!picker||picker.value!=='')&&plan===selectedPlan));
  const time=btn.querySelector<HTMLElement>('[data-time]')!;
  time.textContent=closed?unavailable:plan==='Either'?locale('One slot','एक समय','ایک وقت'):sessionTime(config?.course,plan);
 }
 if(picker)for(const option of picker.options){
  if(!option.value)continue;
  const plan=feePlans[Number(option.value)];
  option.disabled=!!config?.ready&&!available(config.course,plan);
  option.dataset.label??=option.text;
  option.text=option.dataset.label+(plan==='Either'?'':' · '+sessionTime(config?.course,plan)+' IST')+(option.disabled?' ×':'');
 }
 const summary=$('.chosen-session'),choices=$('#applicationSlots');
 if(picker&&summary&&choices){
  const collapsed=!!picker.value&&!!config?.ready&&planAllowed()&&choices.dataset.editing!=='1';
  summary.hidden=!collapsed;
  choices.hidden=collapsed;
  const label=$('#chosenSession');
  if(label&&collapsed)label.textContent=picker.selectedOptions[0].text;
 }
 const medium=config?.copy?.[document.documentElement.lang+'.teachingLanguage']||config?.copy?.teachingLanguage;
 if(picker&&medium){
  const info=$('#teachingMedium')||el('p','selected-fee');info.id='teachingMedium';info.textContent=medium;
  if(!info.isConnected)picker.closest('label')?.before(info);
 }
 const update=(id:string,value:string,hidden=false)=>{const node=$(id);if(node){node.textContent=value;node.hidden=hidden}};
 const either=locale('Your teacher will assign one session.','उस्ताद एक समय तय करेंगे।','استاد ایک وقت طے کریں گے۔');
 const name=selectedPlan==='Morning'?locale('Morning','सुबह','صبح'):locale('Night','रात','رات');
 update('#planDescription',config?.ready&&!planAllowed()?unavailable:selectedPlan==='Either'?either:name+' · '+sessionTime(config?.course,selectedPlan)+' IST');
 const current=config?.ready?config:undefined;
 const now=new Date(),currency=(n:number)=>'₹'+n.toLocaleString('en-IN');
 const quote=current&&feeQuote(current,now,selectedPlan);
 const price=$('#planCurrentPrice');
 if(price){
  price.classList.toggle('fee-pending',!configLoaded);
  price.setAttribute('aria-busy',String(!configLoaded));
  price.textContent=quote?currency(quote.fee):configLoaded?'—':'';
 }
 const breakdown=$('.fee-breakdown');
 if(breakdown)breakdown.hidden=!quote;
 if(!quote){
  for(const id of ['#planRegularPrice','#planDiscount'])update(id,'',true);
  update('#planSavings',feeUnavailable(),!configLoaded);
  return;
 }
 update('#planTuition',currency(quote.tuition));
 update('#planAdmission',currency(quote.admission));
 update('#planRegularPrice',currency(quote.regularTuition),quote.savings===0);

 update('#planDiscount',quote.discountPercent+'% '+locale('OFF','छूट','رعایت'),quote.savings===0);
 update('#planSavings',locale('You save ','आपकी बचत ','آپ کی بچت ')+currency(quote.savings),quote.savings===0);
}
function feeUnavailable(){return locale('Fee unavailable','फ़ीस उपलब्ध नहीं है','فیس دستیاب نہیں')}
function updatePlanPrice(){
 const batch=$<HTMLSelectElement>('#batch'),box=$('#selectedPlanPrice');
 if(!box||!batch)return;
 const pending=!configLoaded&&batch.value!=='';
 box.classList.toggle('fee-pending',pending);
 box.setAttribute('aria-busy',String(pending));
 if(batch.value===''){box.textContent=locale('Choose one session to see the fee.','फ़ीस देखने के लिए एक समय चुनें।','فیس دیکھنے کے لیے ایک وقت منتخب کریں۔');return}
 if(!config?.ready){box.textContent=pending?'':feeUnavailable();return}
 const q=feeQuote(config,new Date(),feePlans[Number(batch.value)]);
 const money=(n:number)=>'₹'+n.toLocaleString('en-IN');
 const note=batch.value==='2'?locale('Your teacher will assign one session.','उस्ताद एक समय तय करेंगे।','استاد ایک وقت طے کریں گے۔')+' ':'';
 box.replaceChildren();
 if(note)box.append(el('span','application-choice',note));
 box.append(locale('Course ','कोर्स ','کورس '));
 if(q.savings)box.append(el('s','',money(q.regularTuition)),' ');
 box.append(el('bdi','',money(q.tuition)),' + '+locale('Admission ','दाख़िला ','داخلہ ')+money(q.admission),
  el('strong','application-total',locale('Total ','कुल ','کل ')+money(q.fee)));
}
let phoneObserver:IntersectionObserver|undefined;
function enhance(){
 applySettings();
 const feeLink=$<HTMLAnchorElement>('#selectFeePlan');
 if(feeLink&&!$('#apply')){
  document.querySelectorAll<HTMLButtonElement>('[data-fee-plan]').forEach(b=>b.onclick=()=>{
   rememberPlan(b.dataset.feePlan as FeePlan);
   updateFeeCard();
  });
 }
 const form=$<HTMLFormElement>('#apply');if(!form)return;
 if(form.dataset.enhanced){return}
 phoneObserver?.disconnect();
 form.dataset.enhanced='1';void showAccount(form);
 const batch=$<HTMLSelectElement>('#batch');if(batch){
  const change=$<HTMLButtonElement>('#changeSession');
  const choices=$('#applicationSlots');
  if(change&&choices)change.onclick=()=>{
   choices.dataset.editing='1';
   updateFeeCard();
   choices.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus();
  };
  const row=batch.closest('label');
  if(row)row.hidden=true;
  batch.required=false; // The visible single-choice buttons drive planAllowed and this field.
  const choose=(plan:FeePlan)=>{
   selectedPlan=plan;
   batch.value=String(feePlans.indexOf(plan));
   if(choices)delete choices.dataset.editing;
   batch.dispatchEvent(new Event('input'));
   batch.dispatchEvent(new Event('change'));
   if(choices?.hidden)change?.focus({preventScroll:true});
  };
  if(!batch.value&&feePlans.includes(incoming)&&!form.dataset.plan){
   form.dataset.plan='set';batch.value=String(feePlans.indexOf(selectedPlan));batch.dispatchEvent(new Event('input'));
  }
  if(batch.value!==''&&feePlans[Number(batch.value)])selectedPlan=feePlans[Number(batch.value)];
  batch.addEventListener('change',()=>{if(batch.value!==''&&feePlans[Number(batch.value)])rememberPlan(feePlans[Number(batch.value)]);updateFeeCard();updatePlanPrice();updateState()});
  document.querySelectorAll<HTMLButtonElement>('[data-fee-plan]').forEach(b=>b.onclick=()=>{const plan=b.dataset.feePlan as FeePlan;if(feePlans.includes(plan))choose(plan)});
  const apply=$<HTMLAnchorElement>('#selectFeePlan');if(apply)apply.onclick=()=>choose(selectedPlan);
 }
 const mobile=$<HTMLInputElement>('#mobile')!;const phoneBox=el('div','country-phone');const select=document.createElement('select');select.id='countryCode';select.setAttribute('aria-label',locale('Country calling code','देश का कोड','ملکی کوڈ'));select.append(new Option(country,country));
 select.value=country;mobile.before(phoneBox);phoneBox.append(select,mobile);mobile.dir='ltr';mobile.maxLength=25;mobile.autocomplete='tel-national';
 mobile.closest('label')!.htmlFor='mobile';
 mobile.inputMode='tel';
 limitPhone(mobile,()=>select.value,value=>phone?.validatePhoneNumberLength(value,select.value as CountryCode)==='TOO_LONG');
 select.setAttribute('aria-describedby','mobileIssue');
 let phoneFailed=false,loading:Promise<void>|undefined;
 const parse=()=>phone?.parsePhoneNumberFromString(mobile.value.trim(),{defaultCountry:select.value as CountryCode,extract:false});
 const onPhoneInput=()=>{
  if(!manualCountry&&mobile.value.trim().startsWith('+')){
   const parsed=parse();
   if(parsed?.country){country=parsed.country;countryChosen=true;select.value=country}
  }
 };
 const setupPhone=(lib:PhoneTools)=>{
  const names=new Intl.DisplayNames([document.documentElement.lang||'en'],{type:'region'});
  const countries=lib.getCountries().map(code=>({code,name:names.of(code)||code})).sort((a,b)=>a.name.localeCompare(b.name));
  select.replaceChildren(...countries.map(({code,name})=>new Option(name+' +'+lib.getCountryCallingCode(code),code)));
  select.value=country;
  if(!select.value)select.value=country='IN';
  phone=lib;
  onPhoneInput();
 };
 const loadPhone=()=>{
  if(phone||loading)return loading;
  if(phoneFailed){phoneFailed=false;paintValidation()}
  loading=import('libphonenumber-js/mobile').then(lib=>{
   if(!form.isConnected)return;
   setupPhone(lib);
   paintValidation();
  }).catch(()=>{
   loading=undefined;
   phoneFailed=true;if(form.isConnected)paintValidation();
  });
  return loading;
 };
 // A language change rebuilds the form. Validate its restored draft even
 // when the student scrolls past the phone field without focusing it.
 if(phone)setupPhone(phone);
 else if(mobile.value.trim())void loadPhone();
 else if('IntersectionObserver' in window){
   const observer=new IntersectionObserver(entries=>{
     if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void loadPhone()}
   },{rootMargin:'80px'});
   phoneObserver=observer;
   observer.observe(mobile);
 }else void loadPhone();
 // After a failure, changing the hint during button focus can move the
 // button between pointerdown and click. Submit retries in its handler.
 form.addEventListener('focusin',e=>{
  if(!phoneFailed||e.target===mobile||e.target===select)void loadPhone();
 });
 mobile.addEventListener('input',()=>{void loadPhone();onPhoneInput()});
 mobile.addEventListener('change',onPhoneInput);
 select.onchange=()=>{country=select.value as CountryCode;countryChosen=true;manualCountry=true};
 const inputs=form.querySelector('.inputs')!;
 const email=document.createElement('input');email.type='email';email.maxLength=150;email.id='email';email.autocomplete='email';email.value=emailDraft;email.oninput=()=>{emailDraft=email.value};const emailLabel=el('label','',locale('Email (optional)','ईमेल (वैकल्पिक)','ای میل (اختیاری)'));emailLabel.append(email);inputs.append(emailLabel);
 mountPhoto(inputs,locale,updateState);
 const check=bindChecks(form,()=>mobile.dataset.lengthError||phoneIssue(mobile.value,select.value as CountryCode,phone,phoneFailed));
 const retry=el('button','under',locale('Retry connection','दोबारा कोशिश करें','دوبارہ کوشش کریں')) as HTMLButtonElement;retry.type='button';retry.id='retryAdmission';retry.onclick=()=>void refresh();form.append(retry);
 form.onsubmit=async e=>{
  e.preventDefault();
  if(previewMode||submitting||registrationId||reviewActive||form.hidden)return;
  if(mobile.value.trim()&&!phone)await loadPhone();
  if(!form.isConnected||!check()||submitting||registrationId||!config?.ready||!planAllowed())return;
  const photo=selectedPhoto();
  if(processingPhoto()||!photo)return;
 const plan=()=>feePlans[Number($('#batch') instanceof HTMLSelectElement?$<HTMLSelectElement>('#batch')!.value:'0')];
 const fee=feeAt(config,new Date(),plan()),version=scheduleQuote(config);
 const details=(site:Config,amount:number)=>[site.startDate,schedule(site.course),site.copy?.scheduleTime,site.copy?.sessionDetails,'₹'+amount].filter(Boolean).join(' · ');
 const previous=details(config,fee),reviewAccount=identity;
 const compare=()=>{
  if(!config)return;
  const target=$('#applicationStatus')!;
  const table=el('div','quote-change');
  table.append(el('span','',locale('Previous','पहले','پہلے')+' · '+previous),el('strong','',locale('Now','अब','اب')+' · '+details(config,feeAt(config,new Date(),plan()))));
  target.replaceChildren(locale('Review updated details before confirming.','नई जानकारी जाँचें।','نئی تفصیل دیکھیں۔'),table);
 };
 const reviewedMobile=parse()?.number;
 if(!reviewedMobile||!await confirmApplication(form,reviewedMobile))return;
 try{
 if(!form.isConnected)return;
 if(reviewAccount!==identity){$('#applicationStatus')!.textContent=locale('Account changed. Review again.','खाता बदला है। फिर जाँचें।','اکاؤنٹ بدل گیا، دوبارہ دیکھیں۔');return}
 if(!config?.ready||!planAllowed()||fee!==feeAt(config,new Date(),plan())||version!==scheduleQuote(config)){
  compare();return;
 }
 if(!check()||photo!==selectedPhoto()||reviewedMobile!==parse()?.number)return;
 submitting=true;recovery='idle';updateState();
 try{
  const f=new FormData();for(const id of ['student','age','guardian','mobile','city','education','language','batch','email','permission','agree']){const n=$<HTMLInputElement|HTMLSelectElement>('#'+id);if(!n||n.disabled)continue;let value=n.value;if(id==='mobile')value=reviewedMobile;if(id==='age')value=['Under 18','18 or older'][Number(value)];if(id==='language')value=['Urdu','Hindi','English'][Number(value)];if(id==='batch')value=feePlans[Number(value)];if(n instanceof HTMLInputElement&&n.type==='checkbox')value=String(n.checked);f.set(id,value)}
  if(reviewAccount)f.set('account',reviewAccount);
  f.set('quotedSchedule',version);f.set('quotedFee',String(fee));
  if(!attemptId)rememberAttempt(crypto.randomUUID());
  f.set('operationId',attemptId);f.set('photo',photo,'profile.jpg');
  const r=await fetch('/api/register',{method:'POST',body:f,signal:AbortSignal.timeout(45000)});
  const result=await r.json();
  if(r.status===201&&typeof result.id==='string'){
   const confirmedBatch=typeof result.batch==='string'?result.batch:plan();
   const confirmedFee=typeof result.fee==='number'?result.fee:fee;
   completeApplication({...result,batch:confirmedBatch,fee:confirmedFee,
    savings:typeof result.savings==='number'?result.savings:savingsFor(confirmedBatch,confirmedFee,config?.course)});
   return;
  }
  if(r.status<400||r.status>=500||r.status===408)throw Error();
  submitting=false;
  if(r.status===409){
   form.dispatchEvent(new Event('account-check'));await refresh();
  }
  updateState();
  if(r.status===409&&config&&(version!==scheduleQuote(config)||fee!==feeAt(config,new Date(),plan()))){compare();return}
  const target=$('#applicationStatus');
  if(target)target.textContent=result.error||locale('Check the form and retry.','फ़ॉर्म जाँचकर दोबारा भेजें।','فارم دیکھ کر دوبارہ بھیجیں۔');
 }catch{
  submitting=false;
  recovery=attemptId?'unknown':'idle';updateState();
  $('#admissionRecovery')?.scrollIntoView({block:'center'});
 }finally{submitting=false}
 }finally{hideSubmission()}
 };
 updateState();updatePlanPrice();updateFeeCard();
}
function receiveSettings(next?:Config){
 if(next){
  next={...next,admissionOpen:next.admissionOpen&&available(next.course,'Either')};
  if(!explicitPlan&&next.admissionOpen&&!available(next.course,selectedPlan)&&!$<HTMLSelectElement>('#batch')?.value){
   selectedPlan=feePlans.find(plan=>available(next!.course,plan))||'Morning';
  }
 }
 config=next??{...(config||defaults),ready:false};
 configLoaded=true;
 if(!countryChosen&&config?.country&&/^[A-Z]{2}$/.test(config.country)&&config.country!=='XX'){
  country=config.country as CountryCode;
  const selector=$<HTMLSelectElement>('#countryCode');
  if(selector){
   if(selector.options.length===1)selector.replaceChildren(new Option(country,country));
   selector.value=country;
   if(!selector.value)selector.value=country='IN';
   $<HTMLInputElement>('#mobile')?.dispatchEvent(new Event('change'));
  }
 }
 enhance();
 updateState();
}

enhance();
const refresh=startLiveSettings(receiveSettings);
if(attemptId)void checkAttempt();
window.addEventListener('offline',()=>{if(registrationId)updateState()});
window.addEventListener('online',()=>{if(registrationId)void refresh()});
window.addEventListener('pageshow',()=>{if(config){enhance();updateState()}});
const root=$('#app');
if(root)new MutationObserver(()=>enhance()).observe(root,{childList:true});
document.addEventListener('course-dialog-ready',applySettings);
