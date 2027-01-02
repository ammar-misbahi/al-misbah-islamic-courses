import type {SiteSettings} from './shared';
import {defaultTimes,slots,type Course} from './course';

export function courseControls(container:HTMLElement,group:string,site:SiteSettings,change:()=>void){
 if(!['Admissions','Fees'].includes(group))return;
 const box=document.createElement('fieldset');
 box.style.cssText='border:1px solid #899e944d;border-radius:12px;padding:14px;min-width:0;margin:16px 0';
 const legend=document.createElement('legend');
 legend.textContent=group==='Fees'?'Standard prices and offer dates':'Sessions and availability';
 box.append(legend);
 function add(key:keyof Course,label:string,type:string,options:string[]=[]){
  const row=document.createElement('label');row.textContent=label;
  const input=options.length?document.createElement('select'):document.createElement('input');
  if(input instanceof HTMLSelectElement)for(const value of options)input.add(new Option(value,value));
  else {input.type=type;if(type==='number'){input.inputMode='numeric';input.min=key==='admissionFee'?'0':'1';input.max='9999999'}}
  if(input instanceof HTMLInputElement&&key==='admissionFee')input.placeholder='99';
  if(input instanceof HTMLInputElement&&key==='regularSingle')input.placeholder='2999';
  input.value=site.course?.[key]||options[0]||((key==='morningTime'||key==='nightTime')?defaultTimes[key]:'');input.id='course-'+key;
  input.oninput=()=>{site.course={...site.course,[key]:input.value};change()};
  row.append(input);box.append(row);
 }
 const help=document.createElement('p');
 if(group==='Admissions'){
  add('mode','Course availability','',['open','enquiry','full','closed']);
  for(const slot of slots){
   add(slot,slot+' availability','',['open','full','closed']);
   add(slot==='Night'?'nightTime':'morningTime',slot+' start (IST)','time');
   add(slot==='Night'?'nightLimit':'morningLimit',slot+' seat limit (optional)','number');
  }
  help.textContent='Defaults are 10:30 AM and 10:00 PM IST. For Either, assign one session before approval. Only approved students occupy seats. Blank limits mean unlimited seats.';
 }else{
  add('admissionFee','One-time admission fee (₹, default 99)','number');
  add('regularSingle','Regular course price (₹, default 2,999)','number');
  add('offerStart','Offer from (IST)','date');add('offerEnd','Offer through (IST)','date');
  help.textContent='The admission fee is added once. With an offer end date, the course fee applies during the offer and the regular fee applies outside it. Leave dates blank to keep the offer active. Set both prices equal to remove the discount.';
 }
 box.append(help);
 if(group==='Fees')container.querySelector('.edit-field')?.after(box);else container.querySelector('.check')?.after(box);
}
