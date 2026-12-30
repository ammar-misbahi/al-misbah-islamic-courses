export type Course={
 mode?:'open'|'enquiry'|'full'|'closed';
 Morning?:'open'|'full'|'closed';
 // Old afternoon settings remain readable for historical records.
 Afternoon?:'open'|'full'|'closed';Night?:'open'|'full'|'closed';
 morningTime?:string;morningLimit?:string;admissionFee?:string;
 afternoonTime?:string;nightTime?:string;afternoonLimit?:string;nightLimit?:string;
 regularSingle?:string;regularBoth?:string;offerStart?:string;offerEnd?:string;
};
export function validateCourse(input:unknown):Course{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Check the course settings.');
 const out:Record<string,string>={};
 for(const [key,value] of Object.entries(input)){
  if(value==='')continue;
  if(typeof value!=='string')throw Error('Check '+key);
  if(key==='mode'||key==='Morning'||key==='Afternoon'||key==='Night'){
   if(!['open','closed','full',...(key==='mode'?['enquiry']:[])].includes(value))throw Error('Check availability.');
  }else if(key==='admissionFee'){
   if(!/^\d{1,7}$/.test(value))throw Error('Enter a whole rupee admission fee.');
  }else if(['morningLimit','afternoonLimit','nightLimit','regularSingle','regularBoth'].includes(key)){
   if(!/^[1-9]\d{0,6}$/.test(value))throw Error('Use a positive whole number for '+key);
  }else if(key==='offerStart'||key==='offerEnd'){
   if(!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw Error('Check offer dates.');
  }else if(key==='morningTime'||key==='afternoonTime'||key==='nightTime'){
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))throw Error('Check class time.');
  }else throw Error('Unknown course setting');
  out[key]=value;
 }
 if(out.offerStart&&(!out.offerEnd||out.offerEnd<out.offerStart))throw Error('Choose an offer end date on or after its start.');
 return out;
}
export const slots=['Morning','Night'] as const;
export const preferences=[...slots,'Either'] as const;
export const defaultTimes={morningTime:'10:30',nightTime:'22:00'};
export function sessionTime(c:Course|undefined,slot:typeof slots[number]){
 const key=slot==='Morning'?'morningTime':'nightTime';
 const [hour,minutes]=(c?.[key]||defaultTimes[key]).split(':');
 return (Number(hour)%12||12)+':'+minutes+(Number(hour)<12?' AM':' PM');
}
export function schedule(c?:Course){
 return slots.map(slot=>sessionTime(c,slot)).join(' / ')+' IST';
}
export function available(c:Course|undefined,batch:string){
 if(c?.mode&&c.mode!=='open')return false;
 return slots.some(slot=>(batch===slot||batch==='Either')&&(!c?.[slot]||c[slot]==='open'));
}
export const defaultOfferEnd='2027-01-31';
export function offerActive(c:Course|undefined,now:Date){
 const day=new Date(now.getTime()+19800000).toISOString().slice(0,10);
 return (!c?.offerStart||day>=c.offerStart)&&day<=(c?.offerEnd||defaultOfferEnd);
}
