// Dedicated same-origin worker. No student details or transaction IDs leave the page.
const ledger=WebAssembly.instantiateStreaming(fetch('/ledger.wasm?v=1')).then(result=>result.instance.exports);
self.onmessage=async ({data})=>{
 try{
  const {receipt_total,balance_after}=await ledger;
  const {fee,discount,receipts,amount,request}=data;
  if(![fee,discount,amount,...receipts.map(r=>r.amount)].every(n=>Number.isInteger(n)&&n>=0&&n<=9999999)){
   self.postMessage({request,balance:-1});return;
  }
  const total=receipts.reduce((sum,r)=>receipt_total(sum,r.amount,r.voided),0);
  self.postMessage({request,balance:balance_after(fee,discount,total,amount)});
 }catch{self.postMessage({request:data.request,balance:null})}
};
