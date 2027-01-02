import {SignJWT,base64url,importJWK,type JWK} from 'jose';
import type {Db} from 'mongodb';
import {digest} from './account';

type Keys={_id:string;publicKey:string;privateKey:JWK};
type Device={_id:string;endpoint:string;session:string;expiresAt?:Date};
const devices=(db:Db)=>db.collection<Device>('admin_alert_devices');
const keys=(db:Db)=>db.collection<Keys>('admin_alert_config');
export async function notificationKey(db:Db){
 let stored=await keys(db).findOne({_id:'vapid'});
 if(!stored){
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']) as CryptoKeyPair;
  const publicKey=base64url.encode(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)));
  const privateKey=await crypto.subtle.exportKey('jwk',pair.privateKey);
  stored=await keys(db).findOneAndUpdate({_id:'vapid'},{$setOnInsert:{publicKey,privateKey}},{upsert:true,returnDocument:'after'});
 }
 if(!stored)throw Error('No notification key');
 return stored.publicKey;
}
function provider(endpoint:string){
 try{
  const url=new URL(endpoint);
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.hash||url.pathname.length<2)return;
  if(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','push.services.mozilla.com'].includes(url.hostname)||url.hostname.endsWith('.notify.windows.com'))return url.origin;
 }catch{}
}
export async function subscribeDevice(db:Db,input:unknown,session:string,remove:boolean){
 if(typeof input!=='string'||input.length>4096||!provider(input))return false;
 const _id=await digest(input);
 if(remove)await devices(db).deleteOne({_id});
 else{
  // The session is only a revocation handle for explicit sign-out.
  // Unset the old TTL field when a previously enrolled browser reconnects.
  await devices(db).updateOne({_id},{$set:{endpoint:input,session},$unset:{expiresAt:''}},{upsert:true});
 }
 return true;
}
export const forgetSession=(db:Db,session:string)=>devices(db).deleteMany({session});

// No student or application data leaves the Worker. The service worker
// displays a generic alert on receipt of a payload-free Web Push.
export async function notifyAdmission(db:Db,email:string){
 const list=await devices(db).find({}).toArray();
 if(!list.length)return;
 const pair=await keys(db).findOne({_id:'vapid'});
 if(!pair)return;
 const key=await importJWK(pair.privateKey,'ES256');
 await Promise.all(list.map(async d=>{
  const audience=provider(d.endpoint);if(!audience)return;
  try{
   const token=await new SignJWT({sub:'mailto:'+email}).setProtectedHeader({typ:'JWT',alg:'ES256'}).setAudience(audience).setExpirationTime('1h').sign(key);
   // Reuse the topic on retry, but keep different applications separate.
   const topic=crypto.randomUUID().replaceAll('-','');
   for(let attempt=0;attempt<3;attempt++){
    if(attempt&&!await devices(db).findOne({_id:d._id,session:d.session}))return;
    let delay=1000*(attempt+1);
    try{
     const res=await fetch(d.endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
      headers:{Authorization:'vapid t='+token+', k='+pair.publicKey,TTL:'86400',Urgency:'high',Topic:topic},body:new Uint8Array(0)});
     if(res.ok)return;
     if(res.status===410||res.status===404){
      await devices(db).deleteOne({_id:d._id,session:d.session});return;
     }
     if(res.status!==429&&res.status<500){console.warn('Alert provider declined',res.status);return}
     const retry=res.headers.get('Retry-After');
     if(retry){
      const wait=/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now();
      if(!Number.isFinite(wait)||wait>4000)break;
      delay=Math.max(delay,wait);
     }
    }catch{/* A brief network failure can clear before the Worker exits. */}
    if(attempt<2)await new Promise(resolve=>setTimeout(resolve,delay));
   }
   console.warn('Admission alert retries exhausted');
  }catch{console.warn('Admission alert not delivered')}
 }));
}
