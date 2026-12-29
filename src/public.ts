// Direct admission only. No personal data is transmitted to WhatsApp.
import {mountPhoto,selectedPhoto,clearPhoto,processingPhoto} from './admission-photo';
import {applyPublicContent} from './public-content';
import {feeAt,feeQuote,savingsFor,SUCCESS_STORAGE} from './shared';
import type {CountryCode} from 'libphonenumber-js';

import {previewMode,startLiveSettings,type PublicConfig as Config} from './live-settings';

let country:CountryCode='IN',countryChosen=false;
const feePlans=['Afternoon','Night','Both'] as const;type FeePlan=typeof feePlans[number];let selectedPlan:FeePlan='Both';
let emailDraft='';let config:Config|undefined,submitting=false,registrationId='';let confirmation:{fee:number;batch:string;savings:number}|undefined;let celebrated=false;
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s);
const locale=(en:string,hi:string,ur:string)=>document.documentElement.lang==='hi'?hi:document.documentElement.lang==='ur'?ur:en;
const el=(tag:string,cls='',txt='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=txt;return x};

function applySettings(){
 if(!config)return;
 applyPublicContent(config);
 updateFeeCard();
 updatePlanPrice();
}
let configLoaded=false;
function updateState(){
 const form=$<HTMLFormElement>('#apply'),submit=$<HTMLButtonElement>('#submitAdmission'),result=$('#applicationStatus');
 if(!form||!submit||!result)return;
 if(registrationId){
  form.hidden=true;const review=$('#review')!;review.hidden=false;const currency=(n:number)=>'₹'+n.toLocaleString('en-IN');
  $('#draftText')!.textContent=locale('Application ID: ','आवेदन ID: ','درخواست آئی ڈی: ')+registrationId;
  const fee=confirmation?.fee,savings=confirmation?.savings??0;$('#successFee')!.textContent=typeof fee==='number'?currency(fee):locale('Confirm with organiser','आयोजक से पुष्टि करें','منتظم سے تصدیق کریں');
  $('#savingCard')!.hidden=savings<=0;$('#savedAmount')!.textContent=currency(savings);
  const pay=$<HTMLAnchorElement>('#paymentWhatsApp')!;const text='Assalamu Alaikum, I have submitted my Al Misbah admission application. Application ID: '+registrationId+(confirmation?' | Batch: '+confirmation.batch+' | Course fee: '+currency(confirmation.fee):'')+'. Please share verified payment details and confirm my admission.';
  pay.href='https://wa.me/'+(config?.contact?.replace('+','')||'916307133237')+'?text='+encodeURIComponent(text);
  const copy=$<HTMLButtonElement>('#copyId')!;copy.onclick=async()=>{try{await navigator.clipboard.writeText(registrationId);copy.textContent=locale('Copied!','कॉपी हो गया!','کاپی ہو گئی!')}catch{copy.textContent=locale('Select the ID above to copy','ऊपर से ID कॉपी करें','اوپر سے آئی ڈی کاپی کریں')}};
  if(!celebrated){celebrated=true;const layer=review.querySelector('.confetti-layer')!;const colors=['#d7ac5b','#2c9666','#f4db80','#72c5a2','#ffffff'];for(let i=0;i<32;i++){const piece=el('i','confetti-piece');piece.style.setProperty('--x',String(3+(i*37)%95)+'%');piece.style.setProperty('--delay',String((i%8)*65)+'ms');piece.style.setProperty('--spin',String((i%2?1:-1)*(180+i*17))+'deg');piece.style.setProperty('--color',colors[i%colors.length]);layer.append(piece)}setTimeout(()=>layer.replaceChildren(),2500)}return
 }

 submit.disabled=processingPhoto()||previewMode||!config?.ready||!config.admissionOpen||submitting;submit.classList.toggle('is-loading',submitting);submit.setAttribute('aria-busy',String(submitting));result.classList.toggle('is-loading',!configLoaded&&!submitting);form.setAttribute('aria-busy',String(submitting||!configLoaded));
 if(submitting)result.textContent=locale('Saving your application…','आवेदन सेव हो रहा है…','درخواست محفوظ ہو رہی ہے…');
 else if(!configLoaded)result.textContent=locale('Checking admission service…','आवेदन सेवा की जाँच हो रही है…','داخلہ سروس چیک ہو رہی ہے…');
 else if(!config?.ready)result.textContent=locale('Online admission is unavailable. Please retry later.','ऑनलाइन आवेदन अभी उपलब्ध नहीं है। फिर कोशिश करें।','آن لائن داخلہ دستیاب نہیں۔ بعد میں کوشش کریں۔');
 else if(!config.admissionOpen)result.textContent=locale('Admissions are currently closed.','अभी प्रवेश बंद हैं।','داخلے فی الحال بند ہیں۔');
 else result.textContent='';
 const retry=$<HTMLButtonElement>('#retryAdmission');if(retry)retry.hidden=!!config?.ready||!configLoaded;
}
function updateFeeCard(){
 const quote=feeQuote(config||{fee:'',singleFee:''},new Date(),selectedPlan),currency=(n:number)=>'₹'+n.toLocaleString('en-IN');
 const update=(id:string,value:string,hidden=false)=>{const node=$(id);if(node){node.textContent=value;node.hidden=hidden}};
 document.querySelectorAll<HTMLButtonElement>('[data-fee-plan]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.feePlan===selectedPlan)));
 update('#planDescription',selectedPlan==='Both'?locale('Afternoon + night','दोपहर और रात','دوپہر اور رات'):selectedPlan==='Afternoon'?locale('Afternoon session','दोपहर का सेशन','دوپہر کی کلاس'):locale('Night session','रात का सेशन','رات کی کلاس'));
 update('#planRegularPrice',currency(quote.regular),quote.savings===0);
 update('#planCurrentPrice',currency(quote.fee));
 update('#planDiscount',quote.discountPercent+'% '+locale('OFF','छूट','رعایت'),quote.savings===0);
 update('#planSavings',locale('You save ','आपकी बचत ','آپ کی بچت ')+currency(quote.savings),quote.savings===0);
}
function updatePlanPrice(){const batch=$<HTMLSelectElement>('#batch'),box=$('#selectedPlanPrice');if(box&&batch){const s=config||{fee:'',singleFee:''};box.textContent=batch.value===''?locale('Choose a batch to see the fee.','फीस देखने के लिए बैच चुनें।','فیس دیکھنے کے لیے کلاس منتخب کریں۔'):locale('Your total fee: ','आपकी कुल फीस: ','آپ کی کل فیس: ')+'₹'+feeAt(s,new Date(),feePlans[Number(batch.value)]).toLocaleString('en-IN')}}
let phoneObserver:IntersectionObserver|undefined;
function enhance(){
 applySettings();const form=$<HTMLFormElement>('#apply');if(!form)return;
 if(form.dataset.enhanced){return}
 phoneObserver?.disconnect();
 form.dataset.enhanced='1';
 const batch=$<HTMLSelectElement>('#batch');if(batch){
  const feeBox=el('p','selected-fee');feeBox.id='selectedPlanPrice';batch.parentElement?.after(feeBox);
  const choose=(plan:FeePlan)=>{selectedPlan=plan;batch.value=String(feePlans.indexOf(plan));batch.dispatchEvent(new Event('input'));batch.dispatchEvent(new Event('change'));};
  if(batch.value!==''&&feePlans[Number(batch.value)])selectedPlan=feePlans[Number(batch.value)];
  batch.addEventListener('change',()=>{if(batch.value!==''&&feePlans[Number(batch.value)])selectedPlan=feePlans[Number(batch.value)];updateFeeCard();updatePlanPrice()});
  document.querySelectorAll<HTMLButtonElement>('[data-fee-plan]').forEach(b=>b.onclick=()=>{const plan=b.dataset.feePlan as FeePlan;if(feePlans.includes(plan))choose(plan)});
  const apply=$<HTMLAnchorElement>('#selectFeePlan');if(apply)apply.onclick=()=>choose(selectedPlan);
 }
 const mobile=$<HTMLInputElement>('#mobile')!;const phoneBox=el('div','country-phone');const select=document.createElement('select');select.id='countryCode';select.setAttribute('aria-label',locale('Country calling code','देश का कोड','ملکی کوڈ'));select.append(new Option(country,country));
 select.value=country;mobile.before(phoneBox);phoneBox.append(select,mobile);mobile.dir='ltr';mobile.maxLength=25;mobile.autocomplete='tel-national';
 let phone:typeof import('libphonenumber-js')|undefined;
 let loading:Promise<boolean>|undefined;
 const parse=()=>phone?.parsePhoneNumberFromString(mobile.value,select.value as CountryCode);
 const validate=()=>{if(!phone)return;const p=parse();mobile.setCustomValidity(p?.isValid()?'':locale('Enter a valid mobile number.','सही मोबाइल नंबर लिखें।','درست موبائل نمبر لکھیں۔'));};

 const onPhoneInput=()=>{
   if(mobile.value.startsWith('+')){
     const p=parse();
     if(p?.country){country=p.country;countryChosen=true;select.value=country}
   }
   validate();
 };
 function loadPhone(){
   if(!loading)loading=import('libphonenumber-js').then(lib=>{
     const {getCountries,getCountryCallingCode}=lib;
     select.replaceChildren();
     const names=new Intl.DisplayNames([document.documentElement.lang||'en'],{type:'region'});for(const code of getCountries().sort((a,b)=>(names.of(a)||a).localeCompare(names.of(b)||b))){const option=document.createElement('option');option.value=code;option.textContent=(names.of(code)||code)+' +'+getCountryCallingCode(code);select.append(option)}
     select.value=country;
     if(!select.value)select.value=country='IN';
     phone=lib;
     onPhoneInput();
     return true;
   }).catch(()=>{
     loading=undefined;
     mobile.setCustomValidity(locale('Retry phone verification','फिर कोशिश करें','دوبارہ کوشش کریں'));
     return false;
   });
   return loading;
 }
 if('IntersectionObserver' in window){
   const observer=new IntersectionObserver(entries=>{
     if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void loadPhone()}
   },{rootMargin:'350px'});
   phoneObserver=observer;
   observer.observe(form);
 }else void loadPhone();
 form.addEventListener('focusin',()=>void loadPhone());
 mobile.addEventListener('input',()=>{void loadPhone();onPhoneInput()});
 mobile.addEventListener('change',onPhoneInput);
 select.onchange=()=>{country=select.value as CountryCode;countryChosen=true;validate()};
 const inputs=form.querySelector('.inputs')!;
 const email=document.createElement('input');email.type='email';email.maxLength=150;email.id='email';email.autocomplete='email';email.value=emailDraft;email.oninput=()=>{emailDraft=email.value};const emailLabel=el('label','',locale('Email (optional)','ईमेल (वैकल्पिक)','ای میل (اختیاری)'));emailLabel.append(email);inputs.append(emailLabel);
 const requirePhoto=mountPhoto(inputs,locale,updateState);
 const retry=el('button','under',locale('Retry connection','दोबारा कोशिश करें','دوبارہ کوشش کریں')) as HTMLButtonElement;retry.type='button';retry.id='retryAdmission';retry.onclick=()=>void refresh();form.append(retry);
 form.onsubmit=async e=>{e.preventDefault();if(!await loadPhone()){mobile.reportValidity();return}validate();if(previewMode||submitting||registrationId||!config?.ready||!config.admissionOpen||!form.reportValidity())return;
 if(processingPhoto()||!form.isConnected)return;
 const photo=selectedPhoto();
 if(!photo){requirePhoto();return}
 submitting=true;updateState();
 try{
  const f=new FormData();for(const id of ['student','age','guardian','mobile','city','education','language','batch','email','permission','agree']){const n=$<HTMLInputElement|HTMLSelectElement>('#'+id);if(!n||n.disabled)continue;let value=n.value;if(id==='mobile')value=parse()?.number||'';if(id==='age')value=['Under 18','18 or older'][Number(value)];if(id==='language')value=['Urdu','Hindi','English'][Number(value)];if(id==='batch')value=['Afternoon','Night','Both'][Number(value)];if(n instanceof HTMLInputElement&&n.type==='checkbox')value=String(n.checked);f.set(id,value)}
  f.set('quotedFee',String(feeAt(config!,new Date(),String(f.get('batch')))));f.set('photo',photo,'profile.jpg');const r=await fetch('/api/register',{method:'POST',body:f});const result=await r.json().catch(()=>({error:locale('Could not confirm the application. Check with the organiser before retrying.','आवेदन की पुष्टि नहीं हुई। दोबारा भेजने से पहले आयोजक से संपर्क करें।','درخواست کی تصدیق نہیں ہوئی۔ دوبارہ بھیجنے سے پہلے منتظم سے رابطہ کریں۔')}));if(r.status===409)await refresh();if(r.status!==201||typeof result.id!=='string')throw Error(result.error||'Submission failed. Please retry.');registrationId=typeof result.studentCode==='string'?result.studentCode:result.id;const confirmedBatch=typeof result.batch==='string'?result.batch:String(f.get('batch'));const confirmedFee=typeof result.fee==='number'?result.fee:feeAt(config!,new Date(),confirmedBatch);confirmation={fee:confirmedFee,batch:confirmedBatch,savings:typeof result.savings==='number'?result.savings:savingsFor(confirmedBatch,confirmedFee)};clearPhoto();updateState();$('#review')?.focus();
  try{sessionStorage.setItem(SUCCESS_STORAGE,JSON.stringify({id:registrationId,...confirmation,contact:config?.contact||'916307133237',lang:document.documentElement.lang,dark:document.documentElement.classList.contains('dark')}));location.replace('/application-success/')}catch{/* Retain inline confirmation if session storage is unavailable. */}
 }catch(e){submitting=false;updateState();const target=$('#applicationStatus');if(target)target.textContent=(e as Error).message}finally{submitting=false;const button=$<HTMLButtonElement>('#submitAdmission');if(button)button.disabled=processingPhoto()||previewMode||!config?.ready||!config.admissionOpen}
 };
 updateState();updatePlanPrice();updateFeeCard();
}
function receiveSettings(next?:Config){
 config=next??(config&&{...config,ready:false});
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
const root=$('#app');
if(root)new MutationObserver(()=>enhance()).observe(root,{childList:true});
document.addEventListener('course-dialog-ready',applySettings);
