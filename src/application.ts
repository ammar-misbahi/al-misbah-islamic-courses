import {available,schedule,preferences as feePlans,sessionTime} from './course';
// Direct admission only. No personal data is transmitted to WhatsApp.
import {mountPhoto,selectedPhoto,clearPhoto,processingPhoto} from './admission-photo';
import {applyPublicContent} from './public-content';
import {defaults,feeAt,feeQuote,scheduleQuote,savingsFor,SUCCESS_STORAGE} from './shared';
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
let attemptId='',lastPayload='',lastPhoto:Blob|undefined;
let reviewActive=false;
async function confirmApplication(form:HTMLFormElement,total:number){
 if(reviewActive)return false;
 reviewActive=true;
 const d=document.createElement('dialog');
 d.className='review-application';
 const text=(tag:string,content:string)=>{const node=document.createElement(tag);node.textContent=content;d.append(node);return node};
 text('small',locale('Step 3 of 3','चरण 3 / 3','مرحلہ ۳ از ۳'));
 text('h2',locale('Review your application','आवेदन जाँचें','درخواست دیکھیں'));
 for(const id of ['student','guardian','countryCode','mobile','batch','language']){
  const field=form.querySelector<HTMLInputElement|HTMLSelectElement>('#'+id);
  if(!field||field.disabled)continue;
  const value=field instanceof HTMLSelectElement?field.selectedOptions[0]?.text:field.value;
  if(value)text('p',value);
 }
 if(config){
  const q=feeQuote(config,new Date(),selectedPlan);
  text('p',locale('Course fee','कोर्स फ़ीस','کورس فیس')+' ₹'+q.tuition.toLocaleString('en-IN')+' + '+locale('Admission fee','दाख़िला फ़ीस','داخلہ فیس')+' ₹'+q.admission.toLocaleString('en-IN'));
 }
 text('strong',locale('Total fee','कुल फ़ीस','کل فیس')+'  ₹'+total.toLocaleString('en-IN'));
 for(const consent of form.querySelectorAll<HTMLInputElement>('#permission:checked,#agree:checked')){
  if(!consent.disabled)text('small','✓ '+consent.parentElement?.textContent?.trim());
 }
 const policy=document.createElement('a');policy.href='/policies/';policy.target='_blank';policy.rel='noopener';
 policy.textContent=locale('Read course policies','कोर्स के नियम','کورس کے اصول');d.append(policy);
 const edit=text('button',locale('Edit','बदलें','ترمیم'));edit.className='under';
 const send=text('button',locale('Confirm and submit','आवेदन भेजें','درخواست بھیجیں'));send.className='btn';
 document.body.append(d);
 return new Promise<boolean>(resolve=>{
  edit.onclick=()=>d.close();send.onclick=()=>d.close('yes');
  d.onclose=()=>{reviewActive=false;d.remove();resolve(d.returnValue==='yes')};
  d.showModal();
 });
}
function planAllowed(){
 return !!config?.admissionOpen&&available(config.course,selectedPlan)&&$<HTMLSelectElement>('#batch')?.value!=='';
}
function updateState(){
 const form=$<HTMLFormElement>('#apply'),submit=$<HTMLButtonElement>('#submitAdmission'),result=$('#applicationStatus');
 if(!form||!submit||!result)return;
 if(registrationId){
  form.hidden=true;const review=$('#review')!;review.hidden=false;const currency=(n:number)=>'₹'+n.toLocaleString('en-IN');
  $('#draftText')!.textContent=locale('Application ID: ','आवेदन ID: ','درخواست آئی ڈی: ')+registrationId;
  const fee=confirmation?.fee,savings=confirmation?.savings??0;$('#successFee')!.textContent=typeof fee==='number'?currency(fee):locale('Confirm with organiser','आयोजक से पुष्टि करें','منتظم سے تصدیق کریں');
  $('#savingCard')!.hidden=savings<=0;$('#savedAmount')!.textContent=currency(savings);
  const pay=$<HTMLAnchorElement>('#paymentWhatsApp')!;const text='Assalamu Alaikum, I have submitted my Al Misbah admission application. Application ID: '+registrationId+(confirmation?' | Batch: '+confirmation.batch:'')+'. Please share verified payment details and confirm my admission.';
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
 form.hidden=closed;
 submit.disabled=processingPhoto()||previewMode||!config?.ready||!planAllowed()||submitting;submit.classList.toggle('is-loading',submitting);submit.setAttribute('aria-busy',String(submitting));result.classList.toggle('is-loading',!configLoaded&&!submitting);form.setAttribute('aria-busy',String(submitting||!configLoaded));
 if(submitting)result.textContent=locale('Saving your application…','आवेदन सेव हो रहा है…','درخواست محفوظ ہو رہی ہے…');
 else if(!configLoaded)result.textContent=locale('Checking admission service…','आवेदन सेवा की जाँच हो रही है…','داخلہ سروس چیک ہو رہی ہے…');
 else if(!config?.ready)result.textContent=locale('Online admission is unavailable. Please retry later.','ऑनलाइन आवेदन अभी उपलब्ध नहीं है। फिर कोशिश करें।','آن لائن داخلہ دستیاب نہیں۔ بعد میں کوشش کریں۔');
 else if(!config.admissionOpen)result.textContent=config.copy?.[document.documentElement.lang+'.closedReason']||config.copy?.closedReason||locale('Admissions are currently closed.','अभी प्रवेश बंद हैं।','داخلے فی الحال بند ہیں۔');
 else if(!planAllowed())result.textContent=locale('Choose an available session.','उपलब्ध सेशन चुनें।','دستیاب کلاس منتخب کریں۔');
 else result.textContent='';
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
  const open=!configLoaded||!!config?.ready&&planAllowed();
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
 update('#planRegularPrice',currency(quote.regular),quote.savings===0);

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
 box.append(locale('Course ','कोर्स ','کورس ')+money(q.tuition)+' + '+locale('Admission ','दाख़िला ','داخلہ ')+money(q.admission),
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
   },{rootMargin:'80px'});
   phoneObserver=observer;
   observer.observe(mobile);
 }else void loadPhone();
 form.addEventListener('focusin',()=>void loadPhone());
 mobile.addEventListener('input',()=>{void loadPhone();onPhoneInput()});
 mobile.addEventListener('change',onPhoneInput);
 select.onchange=()=>{country=select.value as CountryCode;countryChosen=true;validate()};
 const inputs=form.querySelector('.inputs')!;
 const email=document.createElement('input');email.type='email';email.maxLength=150;email.id='email';email.autocomplete='email';email.value=emailDraft;email.oninput=()=>{emailDraft=email.value};const emailLabel=el('label','',locale('Email (optional)','ईमेल (वैकल्पिक)','ای میل (اختیاری)'));emailLabel.append(email);inputs.append(emailLabel);
 const requirePhoto=mountPhoto(inputs,locale,updateState);
 const retry=el('button','under',locale('Retry connection','दोबारा कोशिश करें','دوبارہ کوشش کریں')) as HTMLButtonElement;retry.type='button';retry.id='retryAdmission';retry.onclick=()=>void refresh();form.append(retry);
 form.onsubmit=async e=>{e.preventDefault();if(!await loadPhone()){mobile.reportValidity();return}validate();if(previewMode||submitting||registrationId||!config?.ready||!planAllowed()||!form.reportValidity())return;
 if(processingPhoto()||!form.isConnected)return;
 const photo=selectedPhoto();
 if(!photo){requirePhoto();return}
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
 if(!await confirmApplication(form,fee)||!form.isConnected)return;
 if(reviewAccount!==identity){$('#applicationStatus')!.textContent=locale('Account changed. Review again.','खाता बदला है। फिर जाँचें।','اکاؤنٹ بدل گیا، دوبارہ دیکھیں۔');return}
 if(!config?.ready||!planAllowed()||fee!==feeAt(config,new Date(),plan())||version!==scheduleQuote(config)){
  compare();return;
 }
 submitting=true;updateState();
 try{
  const f=new FormData();for(const id of ['student','age','guardian','mobile','city','education','language','batch','email','permission','agree']){const n=$<HTMLInputElement|HTMLSelectElement>('#'+id);if(!n||n.disabled)continue;let value=n.value;if(id==='mobile')value=parse()?.number||'';if(id==='age')value=['Under 18','18 or older'][Number(value)];if(id==='language')value=['Urdu','Hindi','English'][Number(value)];if(id==='batch')value=feePlans[Number(value)];if(n instanceof HTMLInputElement&&n.type==='checkbox')value=String(n.checked);f.set(id,value)}
  if(reviewAccount)f.set('account',reviewAccount);
  f.set('quotedSchedule',version);f.set('quotedFee',String(feeAt(config!,new Date(),String(f.get('batch')))));const payload=JSON.stringify([...f.entries()]);
  if(payload!==lastPayload||lastPhoto!==photo){attemptId=crypto.randomUUID();lastPayload=payload;lastPhoto=photo}
  f.set('operationId',attemptId);f.set('photo',photo,'profile.jpg');const r=await fetch('/api/register',{method:'POST',body:f});const result=await r.json().catch(()=>({error:locale('Could not confirm the application. Check with the organiser before retrying.','आवेदन की पुष्टि नहीं हुई। दोबारा भेजने से पहले आयोजक से संपर्क करें।','درخواست کی تصدیق نہیں ہوئی۔ دوبارہ بھیجنے سے پہلے منتظم سے رابطہ کریں۔')}));if(r.status===409){
   form.dispatchEvent(new Event('account-check'));await refresh();submitting=false;updateState();
   if(config&&(version!==scheduleQuote(config)||fee!==feeAt(config,new Date(),plan()))){compare();return}
  }if(r.status!==201||typeof result.id!=='string')throw Error(result.error||'Submission failed. Please retry.');registrationId=typeof result.studentCode==='string'?result.studentCode:result.id;const confirmedBatch=typeof result.batch==='string'?result.batch:String(f.get('batch'));const confirmedFee=typeof result.fee==='number'?result.fee:feeAt(config!,new Date(),confirmedBatch);confirmation={fee:confirmedFee,admissionFee:result.admissionFee,batch:confirmedBatch,savings:typeof result.savings==='number'?result.savings:savingsFor(confirmedBatch,confirmedFee,config?.course)};lastPayload='';lastPhoto=undefined;clearPhoto();updateState();$('#review')?.focus();
  try{sessionStorage.setItem(SUCCESS_STORAGE,JSON.stringify({id:registrationId,...confirmation,lang:document.documentElement.lang,dark:document.documentElement.classList.contains('dark')}));location.replace('/application-success/')}catch{/* Retain inline confirmation if session storage is unavailable. */}
 }catch(e){submitting=false;updateState();const target=$('#applicationStatus');if(target)target.textContent=(e as Error).message}finally{submitting=false;const button=$<HTMLButtonElement>('#submitAdmission');if(button)button.disabled=processingPhoto()||previewMode||!config?.ready||!planAllowed()}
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
window.addEventListener('offline',()=>{if(registrationId)updateState()});
window.addEventListener('online',()=>{if(registrationId)void refresh()});
window.addEventListener('pageshow',()=>{if(config){enhance();updateState()}});
const root=$('#app');
if(root)new MutationObserver(()=>enhance()).observe(root,{childList:true});
document.addEventListener('course-dialog-ready',applySettings);
