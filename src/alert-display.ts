// Both the dashboard and service worker use the same per-event receipt.
// Notification dismissal must not allow a delayed push to show a second time.
export async function displayOnce(tag:string,show:()=>Promise<boolean>){
 const deliver=async()=>{
  const cache=typeof caches==='undefined'?null:await caches.open('admin-alerts-v2').catch(()=>null);
  const key='/admin/seen/'+encodeURIComponent(tag);
  if(await cache?.match(key).catch(()=>null))return false;
  if(!await show())return false;
  if(cache)await cache.put(key,new Response(String(Date.now()))).catch(()=>{});
  return true;
 };
 return typeof navigator!=='undefined'&&navigator.locks?navigator.locks.request('notify-'+tag,deliver):deliver();
}
export async function trimAlerts(){
 const cache=await caches.open('admin-alerts-v2');
 for(const key of await cache.keys()){
  const at=Number(await (await cache.match(key))?.text());
  if(at<Date.now()-2*86400000)await cache.delete(key);
 }
}
