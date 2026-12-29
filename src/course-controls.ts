import type {SiteSettings} from './shared';
import type {Course} from './course';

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
  else {input.type=type;if(type==='number'){input.min='1';input.max='9999999'}}
  input.value=site.course?.[key]||options[0]||'';input.id='course-'+key;
  input.oninput=()=>{site.course={...site.course,[key]:input.value};change()};
  row.append(input);box.append(row);
 }
 const help=document.createElement('p');
 if(group==='Admissions'){
  add('mode','Course availability','',['open','enquiry','full','closed']);
  for(const slot of ['Afternoon','Night'] as const){
   add(slot,slot+' availability','',['open','full','closed']);
   add(slot==='Night'?'nightTime':'afternoonTime',slot+' start (IST)','time');
   add(slot==='Night'?'nightLimit':'afternoonLimit',slot+' seat limit (optional)','number');
  }
  help.textContent='Set a start time to accept applications for each session. Both requires two available sessions. Only approved students occupy seats. Blank limits mean unlimited seats.';
 }else{
  add('regularSingle','Regular single fee (₹, default 1,499)','number');
  add('regularBoth','Regular both fee (₹, default 2,999)','number');
  add('offerStart','Offer from (IST)','date');add('offerEnd','Offer through (IST)','date');
  help.textContent='With an end date, the plan fees above apply only during the offer. After expiry the regular prices apply. Leave dates blank to keep existing pricing rules.';
 }
 box.append(help);
 if(group==='Fees')container.append(box);else container.querySelector('h2')?.after(box);
}
