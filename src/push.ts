import {SignJWT,base64url,importJWK,type JWK} from 'jose';
import type {Db} from 'mongodb';
import {digest} from './account';

type Keys={_id:string;publicKey:string;privateKey:JWK};
type BrowserKeys={p256dh:string;auth:string};
export type AlertEvent={tag:string;at:number};
type Device={pending?:AlertEvent[];keys?:BrowserKeys;_id:string;endpoint:string;session:string;pendingAt?:number;expiresAt?:Date};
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
export async function subscribeDevice(db:Db,input:unknown,session:string,remove:boolean,subscriptionKeys?:unknown){
 if(typeof input!=='string'||input.length>4096||!provider(input))return false;
 const _id=await digest(input);
 if(remove)await devices(db).deleteOne({_id});
 else{
  // The session is only a revocation handle for explicit sign-out.
  // Unset the old TTL field when a previously enrolled browser reconnects.
  const keys=subscriptionKeys as BrowserKeys|undefined;
  if(keys&&(!/^[A-Za-z0-9_-]{87}$/.test(keys.p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(keys.auth)))return false;
  await devices(db).updateOne({_id},{$set:{endpoint:input,session,...(keys?{keys}:{})},$unset:{expiresAt:''}},{upsert:true});
 }
 return true;
}
export const forgetSession=(db:Db,session:string)=>devices(db).deleteMany({session});

// RFC 8291, one final aes128gcm record. Only an event type and a non-personal
// delivery tag are sent. The notification contains no applicant details.
async function pushBody(keys:BrowserKeys,test:boolean,tag:string){
 const subtle=crypto.subtle;
 const text=(value:string)=>new TextEncoder().encode(value);
 const peer=new Uint8Array(base64url.decode(keys.p256dh));
 const params={name:'ECDH',namedCurve:'P-256'};
 const pair=await subtle.generateKey(params,true,['deriveBits']) as CryptoKeyPair;
 const sender=new Uint8Array(await subtle.exportKey('raw',pair.publicKey));
 const recipient=await subtle.importKey('raw',peer,params,false,[]);
 const shared=await subtle.deriveBits({name:'ECDH',public:recipient},pair.privateKey,256);
 async function derive(input:ArrayBuffer,salt:Uint8Array,info:Uint8Array,length:number){
  const secret=await subtle.importKey('raw',input,'HKDF',false,['deriveBits']);
  return subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(salt),info:new Uint8Array(info)},secret,length);
 }
 const ikm=await derive(shared,base64url.decode(keys.auth),new Uint8Array([...text('WebPush: info\0'),...peer,...sender]),256);
 const salt=crypto.getRandomValues(new Uint8Array(16));
 const cek=await derive(ikm,salt,text('Content-Encoding: aes128gcm\0'),128);
 const iv=await derive(ikm,salt,text('Content-Encoding: nonce\0'),96);
 const key=await subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
 const data=text(JSON.stringify({type:test?'test':'admission',tag}));
 const encrypted=await subtle.encrypt({name:'AES-GCM',iv},key,new Uint8Array([...data,2]));
 return new Uint8Array([...salt,0,0,16,0,sender.length,...sender,...new Uint8Array(encrypted)]);
}
// Each browser owns its pending events. Explicit logout removes its queue too.
export async function queueAdmission(db:Db,event:AlertEvent){
 await devices(db).updateMany({},{$addToSet:{pending:event}});
}
export async function notifyAdmission(db:Db,email:string,testEndpoint?:string,delivery?:AlertEvent|'retry'){
 const test=testEndpoint!==undefined;
 const now=Date.now();
 if(delivery==='retry'){
  await devices(db).updateMany({'pending.at':{$lte:now-86400000}},{$pull:{pending:{at:{$lte:now-86400000}}}});
 }
 const devicesToSend=await devices(db).find(test?{_id:await digest(testEndpoint)}:delivery==='retry'?
  {$or:[{'pending.at':{$lt:now-60000}},{pendingAt:{$gt:now-86400000}}]}:{}).toArray();
 const list=devicesToSend.flatMap(d=>{
  if(delivery!=='retry')return [{d,event:delivery}];
  const events=(d.pending||[]).filter(e=>e.at>now-86400000&&e.at<now-60000);
  if(d.pendingAt&&d.pendingAt>now-86400000)events.push({tag:'admission-'+d.pendingAt,at:d.pendingAt});
  return events.map(event=>({d,event}));
 });
 if(!list.length)return 410;
 const pair=await keys(db).findOne({_id:'vapid'});
 if(!pair)return 503;
 const key=await importJWK(pair.privateKey,'ES256');
 const results=await Promise.all(list.map(async ({d,event})=>{
  const audience=provider(d.endpoint);if(!audience)return 400;
  if(test&&!d.keys)return 410;
  try{
   const token=await new SignJWT({sub:'mailto:'+email}).setProtectedHeader({typ:'JWT',alg:'ES256'}).setAudience(audience).setExpirationTime('1h').sign(key);
   const topic=event?.tag||crypto.randomUUID().replaceAll('-','');
   // Previously registered devices upgrade when the admin dashboard reopens.
   const body=d.keys?await pushBody(d.keys,test,topic):new Uint8Array(0);
   for(let attempt=0;attempt<3;attempt++){
    if(attempt&&!await devices(db).findOne({_id:d._id,session:d.session}))return 410;
    let delay=1000*(attempt+1);
    try{
     const headers=new Headers({Authorization:'vapid t='+token+', k='+pair.publicKey,TTL:test?'60':'86400',Urgency:'high',Topic:topic});
     if(body.length){headers.set('Content-Encoding','aes128gcm');headers.set('Content-Type','application/octet-stream')}
     const res=await fetch(d.endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),headers,body});
     if(res.ok){
      if(event){
       const update=d.pendingAt===event.at&&topic==='admission-'+event.at
        ?devices(db).updateOne({_id:d._id,pendingAt:event.at},{$unset:{pendingAt:''}})
        :devices(db).updateOne({_id:d._id},{$pull:{pending:{tag:topic}}});
       await update.catch(()=>console.warn('Could not clear accepted alert'));
      }
      return res.status;
     }
     if(res.status===410||res.status===404){
      await devices(db).deleteOne({_id:d._id,session:d.session});return 410;
     }
     if(res.status!==429&&res.status<500){console.warn('Alert provider declined',res.status);return res.status}
     const retry=res.headers.get('Retry-After');
     if(retry){
      const wait=/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now();
      if(!Number.isFinite(wait)||wait>4000)return res.status;
      delay=Math.max(delay,wait);
     }
    }catch{/* A brief network failure can clear before the Worker exits. */}
    if(attempt<2)await new Promise(resolve=>setTimeout(resolve,delay));
   }
   console.warn('Admission alert retries exhausted');return 503;
  }catch{console.warn('Admission alert not delivered');return 500}
 }));
 return results[0];
}
