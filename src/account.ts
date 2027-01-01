import {createRemoteJWKSet,jwtVerify} from 'jose';
import type {Db} from 'mongodb';
import {received,type Finance} from './shared';

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
type Login={_id:string;account:string;name:string;email:string;expiresAt:Date};
const logins=(db:Db)=>db.collection<Login>('student_sessions');
const token=()=>crypto.randomUUID()+crypto.randomUUID();
const nonceCookie='__Host-course_nonce',loginCookie='__Host-course_session';
const cookie=(key:string,value:string,age:number)=>key+'='+value+'; Max-Age='+age+'; Path=/; Secure; HttpOnly; SameSite=Lax';
const read=(req:Request,key:string)=>(req.headers.get('cookie')||'').split(';').map(p=>p.trim()).find(p=>p.startsWith(key+'='))?.slice(key.length+1);
export async function digest(value:string){
 const result=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(result),x=>x.toString(16).padStart(2,'0')).join('');
}
export const hasStudentCookie=(req:Request)=>!!read(req,loginCookie);
export function guestAccount(clientId?:string){
 const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Cookie'});
 if(!clientId)return Response.json({loginAvailable:false},{headers});
 const nonce=token();
 headers.append('Set-Cookie',cookie(nonceCookie,nonce,600));
 return Response.json({clientId,nonce,loginAvailable:true},{headers});
}
export async function studentSession(req:Request,db:Db){
 const id=read(req,loginCookie);
 return id?logins(db).findOne({_id:await digest(id),expiresAt:{$gt:new Date()}}):null;
}
export async function account(req:Request,db:Db,clientId:string|undefined,disconnect:(id:string)=>Promise<void>){
 const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Cookie'});
 const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
 const login=await studentSession(req,db);
 if(req.method==='GET'){
  if(!login)return guestAccount(clientId);
  // Bind only by the verified account at submission. Email and phone matches
  // must never grant access to an anonymous or another family's application.
  const rows=await db.collection<Finance&{account:string;archivedAt?:Date|null}>('students').find({account:login.account,archivedAt:null},{
   projection:{_id:0,student:1,studentCode:1,batch:1,status:1,fee:1,admissionFee:1,discount:1,city:1,education:1,language:1,mobile:1,guardian:1,age:1,email:1,createdAt:1,'receipts.amount':1,'receipts.voided':1}
  }).sort({createdAt:-1}).toArray();
  const applications=rows.map(row=>{const {receipts,...safe}=row;return {...safe,paid:received(row)}});
  return reply({user:{name:login.name,email:login.email},applications});
 }
 if(req.method==='DELETE'){
  headers.append('Set-Cookie',cookie(loginCookie,'',0));
  if(login){await logins(db).deleteOne({_id:login._id});await disconnect(login._id)}
  return reply({ok:true});
 }
 if(req.method!=='POST')return reply({error:'Method unavailable'},405);
 const nonce=read(req,nonceCookie);
 if(!clientId||!nonce)return reply({error:'Reload the sign-in page.'},401);
 const {credential}=await req.json() as {credential?:unknown};
 if(typeof credential!=='string'||credential.length>8192)return reply({error:'Invalid Google sign-in'},400);
 try{
  const {payload}=await jwtVerify(credential,keys,{algorithms:['RS256'],audience:clientId,
   issuer:['https://accounts.google.com','accounts.google.com'],requiredClaims:['sub','exp','iat'],maxTokenAge:'10m'});
  if(payload.nonce!==nonce||payload.email_verified!==true||typeof payload.email!=='string'||!payload.sub)throw Error();
  const sessions=logins(db);
  await sessions.createIndex({expiresAt:1},{expireAfterSeconds:0});
  const challenges=db.collection<{_id:string;expiresAt:Date}>('used_student_nonces');
  await challenges.createIndex({expiresAt:1},{expireAfterSeconds:0});
  await challenges.insertOne({_id:await digest(nonce),expiresAt:new Date(Date.now()+15*60000)});
  const secret=token(),seconds=7*86400;
  const id=await digest('google:'+payload.sub);
  await sessions.insertOne({_id:await digest(secret),account:id,email:payload.email,name:String(payload.name||payload.email).slice(0,100),expiresAt:new Date(Date.now()+seconds*1000)});
  if(login){await sessions.deleteOne({_id:login._id});await disconnect(login._id)}
  headers.append('Set-Cookie',cookie(nonceCookie,'',0));
  headers.append('Set-Cookie',cookie(loginCookie,secret,seconds));
  return reply({ok:true});
 }catch{return reply({error:'Could not verify Google sign-in. Reload and try again.'},401)}
}
