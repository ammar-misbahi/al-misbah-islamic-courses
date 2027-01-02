import {validateCourse,offerActive,schedule,type Course} from './course';
export const PHOTO_LIMIT=120_000;
export const MAX_STORAGE=800_000_000;
export const statuses=['pending','approved','rejected'] as const;
export type Status=typeof statuses[number];
export type SiteSettings={course?:Course;revision?:string;admissionOpen:boolean;announcement:string;headline:string;description:string;teacherBio:string;startDate:string;fee:string;singleFee:string;contact:string;copy:Record<string,string>};
export const defaults:SiteSettings={admissionOpen:true,announcement:'',headline:'',description:'',teacherBio:'',startDate:'',fee:'',singleFee:'',contact:'',copy:{}};
export const idPattern=/^[a-f0-9-]{36}$/i;
export const normalizePhone=(s:string)=>s.replace(/[ ()-]/g,'');
export const validPhone=(s:string)=>/^\+[1-9]\d{7,14}$/.test(s)&&(!s.startsWith('+91')||/^\+91[6-9]\d{9}$/.test(s));
export function normalizeFeeInput(value:string):string{
 const raw=value.trim();if(!raw)return '';
 const normalized=raw.replace(/^(?:₹|INR)\s*/i,'').replace(/\s*(?:₹|INR)$/i,'').replace(/,/g,'').trim();
 if(!/^\d{1,7}$/.test(normalized))throw Error('Enter a whole rupee fee (for example 999).');
 return String(Number(normalized));
}
export function validatedSettings(input:Record<string,unknown>):SiteSettings{
 const out={...defaults};
 if(typeof input.admissionOpen!=='boolean')throw Error('Invalid admission setting');
 out.admissionOpen=input.admissionOpen;
 if(input.course!==undefined){
  const entries=Object.entries(validateCourse(input.course)).sort(([a],[b])=>a.localeCompare(b));
  if(entries.length)out.course=Object.fromEntries(entries);
 }
 for(const k of ['announcement','headline','description','teacherBio','startDate','fee','singleFee','contact'] as const){
  const v=input[k];if(typeof v!=='string'||v.length>1000)throw Error('Invalid '+k);
  out[k]=v.trim();
 }
 out.fee=normalizeFeeInput(out.fee);out.singleFee=normalizeFeeInput(out.singleFee);
 if(Math.max(Number(out.singleFee||786),Number(out.course?.regularSingle||2999))+admissionFee(out.course)>9999999)throw Error('Total fee cannot exceed ₹99,99,999.');
 if(out.contact&&!validPhone(normalizePhone(out.contact)))throw Error('Use a WhatsApp phone number with country code');
 out.contact=normalizePhone(out.contact);
 const fields=new Set(editableSections.map(e=>e[0]));const copy=input.copy;out.copy={};if(copy&&typeof copy==='object'&&!Array.isArray(copy))for(const [key,value] of Object.entries(copy)){if(!/^page\.(en|hi|ur)\.[a-z0-9-]{1,70}\.[a-z0-9]+-\d+$/.test(key)&&!fields.has(key.replace(/^(hi|ur)\./,''))&&!/^(hi|ur)\.(headline|description|announcement|teacherBio|startDate)$/.test(key)||typeof value!=='string'||value.length>4000)throw Error('Invalid website content');if(value.trim())out.copy[key]=value.trim()}
 return out;
}
// JSONB can reorder keys; compare canonical normalized values, not object insertion order.
export function settingsSignature(value:Record<string,unknown>):string{
 const v=validatedSettings(value);
 return JSON.stringify({...v,copy:Object.fromEntries(Object.entries(v.copy).filter(([,text])=>text!=='').sort(([a],[b])=>a.localeCompare(b)))});
}
export function csvCell(v:unknown){const s=String(v??'');return '"'+(/^[\s]*[=+\-@\t\r]/.test(s)?"'"+s:s).replaceAll('"','""')+'"'}

export const editableSections=[
 ['teachingLanguage','Schedule','Class language','[data-course-language]'],
 ['sessionDetails','Schedule','Session details and duration','[data-session-details]'],
 ['supportHours','Social','Support hours','[data-support-hours]'],
 ['policies','FAQ','Refund and attendance terms','[data-course-policies]'],
 ['closedReason','Admissions','Closed message (e.g. Batch full)','[data-closed-reason]'],
 ['heroTag','Home','Course label','.hero .tag'],['heroOffer','Home','Offer message','.hero .limit'],
 ['teacherName','About','Teacher name','[data-teacher-name]'],['teacherStudy','About','Qualifications','.mentor small:nth-of-type(1)'],['teacherExperience','About','Experience','.mentor small:nth-of-type(2)'],
 ['scheduleDate','Schedule','Date information','#zoom p:nth-of-type(1)'],['scheduleTime','Schedule','Class timings','#zoom p:nth-of-type(2)'],
 ['learningTitle','Curriculum','Why Al Misbah heading','.learn h2'],
 ...[1,2,3].flatMap(i=>[['reason'+i+'Title','Curriculum','Benefit '+i+' title','.reasons>div:nth-child('+i+') h3'],['reason'+i+'Text','Curriculum','Benefit '+i+' description','.reasons>div:nth-child('+i+') p']]),
 ['topicsTitle','Curriculum','Curriculum heading','#topics h2'],
 ...Array.from({length:7},(_,i)=>[['topic'+i+'Title','Curriculum','Lesson '+(i+1)+' title','#topics .grid>article:nth-of-type('+(i+1)+') h3'],['topic'+i+'Text','Curriculum','Lesson '+(i+1)+' description','#topics .grid>article:nth-of-type('+(i+1)+') >div:first-of-type>p']]).flat(),
 ['roadmapTitle','Schedule','Learning plan heading','#roadmap h2'],['roadmapDescription','Schedule','Plan introduction','#roadmap>p'],...Array.from({length:7},(_,i)=>[['roadmap'+i+'Title','Schedule','Days '+['1–5','6–10','11–15','16–19','20–23','24–27','28–30'][i]+' topic','#roadmap .roadmap-stage:nth-child('+(i+1)+') h3'],['roadmap'+i+'Text','Schedule','Days '+['1–5','6–10','11–15','16–19','20–23','24–27','28–30'][i]+' introduction','#roadmap .roadmap-stage:nth-child('+(i+1)+') p']]).flat(),['qaTitle','Schedule','Q&A heading','.daily-qa h3'],['qaText','Schedule','Q&A details','.daily-qa p'],
 ['feeHeading','Fees','Fee section heading','#fees .split>div:first-child h2'],['feeDescription','Fees','Fee introduction','#fees .split>div:first-child p'],
 ['admissionTitle','Admissions','Application heading','[data-admission-title],#admission h2'],['admissionSubtitle','Admissions','Application subtitle','#admission .center>p'],
 ['faqTitle','FAQ','FAQ heading','[data-faq-title],#faq h2'],
 ...Array.from({length:6},(_,i)=>[['faq'+i+'Title','FAQ','Question '+(i+1),'#faq details:nth-of-type('+(i+1)+') summary'],['faq'+i+'Text','FAQ','Answer '+(i+1),'#faq details:nth-of-type('+(i+1)+') p']]).flat(),
 ['socialTitle','Social','Social section heading','#social h2'],
 ...Array.from({length:6},(_,i)=>['bio'+i,'About','About journey chapter '+(i+1),'dialog.journey .chapter:nth-child('+(i+2)+')>div']),
] as string[][];
type Pricing=Pick<SiteSettings,'fee'|'singleFee'|'course'>;
export const admissionFee=(c?:Course)=>Number(c?.admissionFee||99);
export function paymentRequest(id:string,batch:string){
 return 'Assalamu Alaikum, I have submitted my Al Misbah admission application. Application ID: '+id+(batch?' | Batch: '+batch:'')+'. Please confirm the amount and send me the payment QR code. JazakAllah.';
}
const coursePrice=(c?:Course)=>Number(c?.regularSingle||2999);
export const regularPrice=(batch:string,c?:Course)=>batch==='Both'?Number(c?.regularBoth||2999):coursePrice(c)+admissionFee(c);
// Only used for registrations created before a total was stored.
// Their original pricing rules did not include the new admission fee.
export const legacyFee=(s:Pricing,date:Date,batch:string)=>{
 const c=s.course,active=offerActive(c,date),both=batch==='Both';
 const regular=Number(both?c?.regularBoth||2999:c?.regularSingle||1499);
 if(c?.offerEnd&&!active)return regular;
 const override=both?s.fee:s.singleFee;
 return override?Number(normalizeFeeInput(override)):active?Math.min(regular,both?999:699):regular;
};
export const feeAt=(s:Pricing,date=new Date(),batch='Morning')=>{
 if(batch==='Both'||batch==='Afternoon')return legacyFee(s,date,batch);
 const c=s.course;
 let tuition=coursePrice(c);
 if(!c?.offerEnd||offerActive(c,date)){
  try{tuition=Number(normalizeFeeInput(s.singleFee||'')||Math.min(786,tuition))}catch{/* Unfinished editor input. */}
 }
 return tuition+admissionFee(c);
};
export const savingsFor=(batch:string,fee:number,c?:Course)=>Math.max(0,regularPrice(batch,c)-fee);
export const feeQuote=(s:Pricing,date:Date,batch:string)=>{
 const fee=feeAt(s,date,batch),regular=regularPrice(batch,s.course),savings=savingsFor(batch,fee,s.course);
 const admission=batch==='Both'?0:admissionFee(s.course);
 return {fee,admission,tuition:fee-admission,regular,savings,regularTuition:regular-admission,discountPercent:Math.round(100*savings/(regular-admission))};
};
export type Receipt={id:string;amount:number;date:string;reference:string;voidReason?:string;voided?:boolean};
export type Finance={admissionFee?:number;fee?:number;discount?:number;receipts?:Receipt[];paymentFinalizedAt?:string|Date|null};
export const received=(s:Finance)=>(s.receipts||[]).filter(r=>!r.voided).reduce((sum,r)=>sum+r.amount,0);
export const due=(s:Finance)=>Math.max(0,(s.fee??0)-(s.discount??0)-received(s));


// Display reference is separate from the internal UUID used by the photo and payment tables.
export function studentCode(name:string,id:string){const prefix=Array.from(name.normalize('NFC').toUpperCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'')).slice(0,4).join('')||'STU';return prefix+'-'+id.replace(/-/g,'').slice(-10).toUpperCase()}
export const paymentState=(s:Finance)=>s.paymentFinalizedAt?'Finalized':s.fee===undefined?'Pending':due(s)===0?'Paid':received(s)>0?'Partial':'Pending';
export const financeLocked=(s:Finance)=>!!s.paymentFinalizedAt;
export const canFinalize=(s:Finance)=>s.fee!==undefined&&due(s)===0&&!financeLocked(s);
export const SUCCESS_STORAGE='almisbah-application-confirmation-v1';

// Atlas M0 reference quota: usage is the app database's data + index bytes,
// not compressed disk allocation or a verified cluster-wide quota.
export const MONGO_FREE_REFERENCE_BYTES=512*1024*1024;
export type MongoStorageMetrics={dataBytes:number;indexBytes:number;allocatedBytes:number|null;collections:number|null;documents:number|null};
// Documented Neon Free branch reference. Not the actual project's billing quota.
export const NEON_FREE_REFERENCE_BYTES=1_000_000_000;
export type PostgresStorageMetrics={branchBytes:number|null;databaseBytes:number|null;photoTableBytes:number|null;photoIndexBytes:number|null;websiteTableBytes:number|null;settingsTableBytes:number|null;siteImageBytes:number|null;siteImageCount:number|null};
export type StorageMetrics={cleanupPending?:number;lastCleanupAt?:string|null;mongo:MongoStorageMetrics|null;studentRecords:number|null;photos:{bytes:number;count:number;largestBytes:number|null}|null;postgres:PostgresStorageMetrics;checkedAt:string};
export function storageUsage(used:number,limit:number){const actual=Math.max(0,used);return {used:actual,remaining:Math.max(0,limit-actual),percent:100*actual/limit,barPercent:Math.min(100,100*actual/limit)}}

export const scheduleQuote=(site:SiteSettings)=>JSON.stringify([
 site.startDate,site.copy?.scheduleTime,schedule(site.course),admissionFee(site.course),
 site.copy?.sessionDetails,site.copy?.teachingLanguage
]);
