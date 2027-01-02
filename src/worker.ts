import {queueAdmission,notificationKey,subscribeDevice,notifyAdmission,forgetSession} from './push';
import {isValidPhoneNumber} from 'libphonenumber-js/mobile';
import {account,studentSession,digest,guestAccount,hasStudentCookie} from './account';
import {upgrade,disconnect} from './chat-server';
export {CourseChat} from './chat-server';
import {available,slots,preferences,schedule,sessionTime,type Course} from './course';
import type {ClientSession} from 'mongodb';
import {createOwnerAuth,ensureAuthIndexes,hasOwnerCookie} from './auth';
import {MongoClient, MongoServerError, type Db, type Collection} from 'mongodb';
import {neon} from '@neondatabase/serverless';
import {readPublicSettings,readSiteSettings,writeSiteSettings} from './site-settings';
import {listingLimits} from './catalog';
import {courseImage,deleteListing,listCourses,saveListing} from './catalog-store';
import {PHOTO_LIMIT,MAX_STORAGE,statuses,defaults,validatedSettings,normalizePhone,validPhone,idPattern,type Status,type SiteSettings,type Finance,admissionFee,legacyFee,feeAt,scheduleQuote,due,received,regularPrice,studentCode,financeLocked,canFinalize,type MongoStorageMetrics,type PostgresStorageMetrics,type StorageMetrics} from './shared';
interface Env {CHAT:DurableObjectNamespace;GOOGLE_CLIENT_ID?:string;ASSETS:Fetcher;MONGODB_URI?:string;DATABASE_URL?:string;ADMIN_EMAIL?:string;ADMIN_PASSWORD?:string;SESSION_SECRET?:string}
type Student=Finance&{alertTag?:string;quotedFee?:number|null;archivedAt?:Date|null;purgeAt?:Date;account?:string;guardianConfirmed?:boolean;correctionReason?:string;changes?:{at:Date;note:string}[];linkSentAt?:Date|null;requestFingerprint?:string;quotedRegularFee?:number;_id:string;studentCode?:string;student:string;age:string;guardian:string;mobile:string;city:string;education:string;language:string;batch:string;email:string;consent:boolean;guardianConsent:boolean;privacyVersion?:string;status:Status;createdAt:Date;updatedAt:Date};
type SettingDoc={_id:string;value:SiteSettings};
type Issue={name:string;message:string};
const cleanUri=(v:string|undefined)=>{let s=(v||'').trim().replace(/^(?:psql\s+|(?:MONGODB_URI|DATABASE_URL)\s*=\s*)/i,'').trim();if((s.startsWith("'")&&s.endsWith("'"))||(s.startsWith('"')&&s.endsWith('"')))s=s.slice(1,-1);return s.trim()};
function configIssues(e:Env):Issue[]{
 const issues:Issue[]=[];
 const check=(name:keyof Env,ok:boolean,message:string)=>{if(!ok)issues.push({name,message})};
 check('MONGODB_URI',/^mongodb(?:\+srv)?:\/\//i.test(cleanUri(e.MONGODB_URI))&&!/<(?:password|username)>|\[YOUR-PASSWORD\]|USERNAME:PASSWORD/i.test(cleanUri(e.MONGODB_URI)),'MongoDB connection URL is missing or still contains a placeholder.');
 check('DATABASE_URL',/^postgres(?:ql)?:\/\//i.test(cleanUri(e.DATABASE_URL))&&!/<(?:password|username)>|\[YOUR-PASSWORD\]|USERNAME:PASSWORD/i.test(cleanUri(e.DATABASE_URL)),'Neon PostgreSQL connection URL is missing or still contains a placeholder.');
 check('ADMIN_EMAIL',/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((e.ADMIN_EMAIL||'').trim()),'Enter a valid admin email address.');
 check('ADMIN_PASSWORD',!!e.ADMIN_PASSWORD&&e.ADMIN_PASSWORD.length>=8&&!e.ADMIN_PASSWORD.startsWith('replace-with-'),'Choose a unique admin password of at least 8 characters; 16 or more recommended.');
 check('SESSION_SECRET',!!e.SESSION_SECRET&&e.SESSION_SECRET.trim().length>=32&&!e.SESSION_SECRET.startsWith('replace-with-'),'Enter a random session secret of at least 32 characters.');
 return issues;
}
const configured=(e:Env)=>configIssues(e).length===0;
function normalizeEnv(e:Env):Env{return {...e,MONGODB_URI:cleanUri(e.MONGODB_URI),DATABASE_URL:cleanUri(e.DATABASE_URL),ADMIN_EMAIL:(e.ADMIN_EMAIL||'').trim().toLowerCase()}}
async function resilientSession(env:Env){
 // Owner credential changes invalidate previous Better Auth cookies.
 const data=new TextEncoder().encode(JSON.stringify(['almisbah-auth-v3',env.SESSION_SECRET,env.ADMIN_EMAIL,env.ADMIN_PASSWORD]));
 return b64(new Uint8Array(await crypto.subtle.digest('SHA-256',data)));
}

const json=(data:unknown,status=200,headers:HeadersInit={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
class ApiError extends Error{constructor(public status:number,message:string){super(message)}}
async function connect(env:Env):Promise<MongoClient>{
 const client=new MongoClient(env.MONGODB_URI!,{maxPoolSize:2,minPoolSize:0,serverSelectionTimeoutMS:8000,connectTimeoutMS:8000});
 try{await client.connect();return client}catch(e){await client.close();throw e}
}
const students=(db:Db):Collection<Student>=>db.collection<Student>('students');
const settings=(db:Db)=>db.collection<SettingDoc>('settings');
const pg=(env:Env)=>neon(env.DATABASE_URL!);
async function ensurePhotos(env:Env){const sql=pg(env);await sql`CREATE TABLE IF NOT EXISTS student_photos (student_id uuid PRIMARY KEY, mime text NOT NULL CHECK (mime='image/jpeg'), bytes bytea NOT NULL, size_bytes integer NOT NULL CHECK(size_bytes<=120000), created_at timestamptz NOT NULL DEFAULT now())`;await sql`CREATE TABLE IF NOT EXISTS public_site_image (id text PRIMARY KEY, bytes bytea NOT NULL, size_bytes integer NOT NULL CHECK(size_bytes<=120000))`;return sql}
async function setup(db:Db,env:Env){await ensureUploadColumns(await ensurePhotos(env));await getSettings(db,env);await students(db).createIndex({createdAt:-1});await students(db).createIndex({mobile:1,archivedAt:1,createdAt:-1,_id:1});await students(db).createIndex({purgeAt:1,_id:1},{partialFilterExpression:{purgeAt:{$exists:true}}});await students(db).createIndex({status:1,createdAt:-1});await db.collection('limits').createIndex({expiresAt:1},{expireAfterSeconds:0});}
const bytes=(s:string)=>new TextEncoder().encode(s);
const b64=(a:Uint8Array)=>btoa(String.fromCharCode(...a)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
async function sign(value:string,secret:string){const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes(value))))}
async function equal(a:string,b:string){const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',bytes(a)),crypto.subtle.digest('SHA-256',bytes(b))]);const u=new Uint8Array(x),v=new Uint8Array(y);let diff=0;for(let i=0;i<u.length;i++)diff|=u[i]^v[i];return diff===0}
async function throttle(db:Db,req:Request,env:Env,kind:string,limit:number,windowMs:number){const now=Date.now(),ip=req.headers.get('CF-Connecting-IP')||'unknown';const key=await sign(kind+':'+Math.floor(now/windowMs)+':'+ip,env.SESSION_SECRET!);const r=await db.collection<{_id:string;n:number;expiresAt:Date}>('limits').findOneAndUpdate({_id:key},{$inc:{n:1},$setOnInsert:{expiresAt:new Date(now+2*windowMs)}},{upsert:true,returnDocument:'after'});if((r?.n||0)>limit)throw new ApiError(429,'Too many requests. Try again later.')}
const textField=(f:FormData,k:string,max=80,required=true)=>{const raw=f.get(k);const s=typeof raw==='string'?raw.trim():'';if(s.length>max||(required&&!s))throw new ApiError(400,'Please check '+k);return s};
const photoBytes=(arr:Uint8Array)=>Array.from(arr,b=>b.toString(16).padStart(2,'0')).join('');
// The legacy MongoDB settings document remains read-only during migration.
const getSettings=(db:Db,env:Env)=>readSiteSettings(pg(env),async()=>(await settings(db).findOne({_id:'public'}))?.value);
const operationPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
async function attemptKey(operation:string){
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes('admission-v1/'+operation)));
 const h=photoBytes(digest);
 return [h.slice(0,8),h.slice(8,12),'4'+h.slice(13,16),'8'+h.slice(17,20),h.slice(20,32)].join('-');
}
function checkVersion(source:unknown,current:Date){
 if(source!==undefined&&source!==current.toISOString())throw new ApiError(409,'Record changed. Reload this student first.');
}

// The browser re-encodes photos. Reject missing frame/scan data and oversized
// dimensions before storing either student photos or the public cover image.
function validJpeg(bytes:Uint8Array){
 const end=bytes.length-2;
 if(bytes[0]!==255||bytes[1]!==216||bytes[end]!==255||bytes[end+1]!==217)return false;
 const word=(i:number)=>(bytes[i]<<8)|bytes[i+1];
 let frame=false,offset=2;
 while(offset+4<=end){
  if(bytes[offset++]!==255)return false;
  while(bytes[offset]===255)offset++;
  const marker=bytes[offset++],length=word(offset);
  if(length<2||offset+length>end)return false;
  if(marker===0xc0||marker===0xc1||marker===0xc2){
   const height=word(offset+3),width=word(offset+5),channels=bytes[offset+7];
   if(!width||!height||width>4096||height>4096||!channels||length!==8+3*channels)return false;
   frame=true;
  }
  if(marker===0xda)return frame&&length>=8&&offset+length<end;
  offset+=length;
 }
 return false;
}

async function availability(site:SiteSettings,db?:Db,session?:ClientSession,excludeId?:string){
 const course={...site.course};
 for(const slot of slots){
  const limit=Number(slot==='Night'?course.nightLimit:course.morningLimit);
  if(limit&&db&&await students(db).countDocuments({archivedAt:null,...(excludeId?{_id:{$ne:excludeId}}:{}),status:'approved',batch:{$in:[slot,'Both','Either']}},{session})>=limit)course[slot]='full';
 }
 return {...site,course,admissionOpen:site.admissionOpen&&available(course,'Either')};
}

// Serialize only writes that depend on a check across multiple students.
// A concurrent transaction retries against the latest committed data.
async function withCourseGate<T>(client:MongoClient,db:Db,key:'seats'|'receipts',write:(session:ClientSession)=>Promise<T>){
 const gate=db.collection<{_id:string;version:number}>('course_gate');
 await gate.updateOne({_id:key},{$setOnInsert:{version:0}},{upsert:true});
 return client.withSession(session=>session.withTransaction(async()=>{
  await gate.updateOne({_id:key},{$inc:{version:1}},{session});
  return write(session);
 }));
}
async function assignSeat<T>(client:MongoClient,db:Db,env:Env,batch:string,student:Student,write:(session:ClientSession)=>Promise<T>){
 return withCourseGate(client,db,'seats',async session=>{
  const site=await availability(await getSettings(db,env),db,session,student._id);
  if(batch==='Either'||!available(site.course,batch))throw new ApiError(409,'Choose an available session before confirming the seat.');
  // Siblings can share a guardian's number. Check name plus contact under the seat lock.
  const name=student.student.trim().split(/\s+/).map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+');
  const match=await students(db).findOne({_id:{$ne:student._id},archivedAt:null,status:'approved',student:new RegExp('^'+name+'$','i'),
   $or:[{mobile:student.mobile},...(student.account?[{account:student.account}]:[])]},{session,projection:{_id:1}});
  if(match)throw new ApiError(409,'This student already has a confirmed seat. Change their existing batch instead.');
  return write(session);
 });
}
// An approved seat stays reserved during re-verification, but an invitation must wait.
const pendingLinks={archivedAt:null,status:'approved' as const,linkSentAt:null,$or:[{age:{$ne:'Under 18'}},{guardianConfirmed:true}]};
const unpaid={archivedAt:null,status:'approved' as const, $expr:{$gt:[{$subtract:[{$ifNull:['$fee',0]},{$ifNull:['$discount',0]}]},{$sum:{$map:{input:{$ifNull:['$receipts',[]]},as:'r',in:{$cond:['$$r.voided',0,'$$r.amount']}}}}]}};
// Only the original random attempt token can recover a lost response. Never
// look up a public application by phone, student code, name or database ID.
function receiptStatus(row:Finance){
 if(row.paymentFinalizedAt||(row.fee!=null&&due(row)===0))return received(row)>0?'paid':'waived';
 return received(row)>0?'partial':'pending';
}
async function registrationStatus(req:Request,db:Db,env:Env){
 await throttle(db,req,env,'registration-status',30,600000);
 const operation=req.headers.get('X-Application-Attempt')||'';
 if(!operationPattern.test(operation))throw new ApiError(400,'Invalid application attempt');
 const row=await students(db).findOne({_id:await attemptKey(operation)},{projection:{
  account:1,archivedAt:1,batch:1,studentCode:1,fee:1,quotedFee:1,admissionFee:1,quotedRegularFee:1,discount:1,receipts:1,paymentFinalizedAt:1
 }});
 if(!row)return json({found:false});
 if(row.archivedAt)return json({inactive:true},410);
 if(row.account!==(await studentSession(req,db))?.account)return json({accountChanged:true},409);
 const fee=row.quotedFee??row.fee!;
 return json({found:true,paymentStatus:receiptStatus(row),id:row._id,studentCode:row.studentCode,batch:row.batch,fee,
  admissionFee:row.admissionFee,savings:Math.max(0,(row.quotedRegularFee??fee)-fee)});
}
async function trackPayment(req:Request,db:Db,env:Env){
 await throttle(db,req,env,'track',10,600000);
 if(Number(req.headers.get('Content-Length'))>512)throw new ApiError(400,'Check mobile number');
 const data=await req.json().catch(()=>null) as {mobile?:unknown}|null;
 let mobile=typeof data?.mobile==='string'?normalizePhone(data.mobile.trim()):'';
 if(/^(?:91|0)?[6-9]\d{9}$/.test(mobile))mobile='+91'+mobile.slice(-10);
 if(!validPhone(mobile)||!isValidPhoneNumber(mobile))throw new ApiError(400,'Check mobile number');
 const rows=await students(db).find({mobile,archivedAt:null},{
  projection:{studentCode:1,student:1,quotedFee:1,fee:1,discount:1,'receipts.amount':1,'receipts.voided':1,paymentFinalizedAt:1}
 }).sort({createdAt:-1,_id:1}).toArray();
 // Keep the response allowlist separate from the fields used for the calculation.
 return json({items:rows.map(row=>({
  id:row.studentCode||studentCode(row.student,row._id),
  fee:row.quotedFee===undefined?row.fee??null:row.quotedFee,status:receiptStatus(row)
 }))});
}
async function register(req:Request,db:Db,env:Env,onSaved?:(event:import("./push").AlertEvent)=>void|Promise<void>){
 await throttle(db,req,env,'registration',12,3600000);
 const site=await getSettings(db,env);
 if(Number(req.headers.get('Content-Length')||0)>300000)throw new ApiError(413,'Photo is too large');
 const f=await req.formData(),photo=f.get('photo');
 if(!(photo instanceof File)||photo.type!=='image/jpeg'||photo.size>PHOTO_LIMIT||photo.size<4)throw new ApiError(400,'Upload a JPEG profile photo, up to 120 KB');
 const a=new Uint8Array(await photo.arrayBuffer());
 if(!validJpeg(a))throw new ApiError(400,'Invalid JPEG photo');
 const age=textField(f,'age'),guardianConsent=f.get('permission')==='true',consent=f.get('agree')==='true';
 if(!['Under 18','18 or older'].includes(age)||!consent||(age==='Under 18'&&!guardianConsent))throw new ApiError(400,'Consent and age are required');
 const mobile=normalizePhone(textField(f,'mobile'));if(!validPhone(mobile)||!isValidPhoneNumber(mobile))throw new ApiError(400,'Enter a valid WhatsApp mobile number with country code.');
 const email=textField(f,'email',150,false);if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new ApiError(400,'Invalid email address');
 const language=textField(f,'language'),batch=textField(f,'batch');
 if(!['Urdu','Hindi','English'].includes(language)||!preferences.some(plan=>plan===batch))throw new ApiError(400,'Choose Morning, Night or Either.');
 const identity=await studentSession(req,db);
 if((f.get('account')||'')!==(identity?.account||''))throw new ApiError(409,'Your signed-in account changed. Check the account before submitting again.');
 const operation=String(f.get('operationId')||'');
 if(operation&&!operationPattern.test(operation))throw new ApiError(400,'Invalid application attempt');
 const id=operation?await attemptKey(operation):crypto.randomUUID();
 const requestFingerprint=await sign(JSON.stringify([textField(f,'student'),age,guardianConsent,consent,mobile,email,language,batch,textField(f,'city'),textField(f,'education'),f.get('guardian'),f.get('quotedFee'),b64(new Uint8Array(await crypto.subtle.digest('SHA-256',a)))]),env.SESSION_SECRET!);
 async function replay(){
  const existing=await students(db).findOne({_id:id});
  if(!existing)return null;
  if(existing.archivedAt)throw new ApiError(409,'This application is no longer active. Contact the teacher.');
  if(!operation||existing.account!==identity?.account||existing.requestFingerprint!==requestFingerprint)throw new ApiError(409,'Application already recorded. Contact the teacher before trying again.');
  const fee=Number(f.get('quotedFee'));
  // Earlier applications do not have a price snapshot. Never infer a discount from today's prices.
  const regularFee=existing.quotedRegularFee??fee;
  return json({id,studentCode:existing.studentCode,status:existing.status,batch,fee,admissionFee:existing.admissionFee,regularFee,savings:Math.max(0,regularFee-fee)},201);
 }
 if(operation){const previous=await replay();if(previous)return previous}
 if(!site.admissionOpen||!available((await availability(site,db)).course,batch))throw new ApiError(409,'This session is unavailable. Please check another session or contact the teacher.');
 const quotedSchedule=f.get('quotedSchedule');
 if(quotedSchedule!==null&&quotedSchedule!==scheduleQuote(site))throw new ApiError(409,'The schedule has changed. Check the revised details before applying.');
 const now=new Date(),currentFee=feeAt(site,now,batch);const quotedFee=f.get('quotedFee');if((typeof quotedFee!=='string'||!/^\d{1,7}$/.test(quotedFee)||Number(quotedFee)!==currentFee))throw new ApiError(409,'The total fee has changed. Review the updated fee and submit again.');const doc:Student={_id:id,...(identity?{account:identity.account}:{}),requestFingerprint,student:textField(f,'student'),age,guardian:age==='Under 18'?textField(f,'guardian'):'',mobile,city:textField(f,'city'),education:textField(f,'education'),language,batch,email,consent,guardianConsent,privacyVersion:'2027-01-02-v3',quotedFee:currentFee,fee:currentFee,admissionFee:admissionFee(site.course),discount:0,receipts:[],status:'pending',createdAt:now,updatedAt:now};
 doc.studentCode=studentCode(doc.student,id);
 doc.quotedRegularFee=regularPrice(batch,site.course);
 const confirmation={id,studentCode:doc.studentCode,status:'pending',batch,fee:doc.fee!,admissionFee:doc.admissionFee,regularFee:doc.quotedRegularFee,savings:Math.max(0,doc.quotedRegularFee-currentFee)};
 let sql:ReturnType<typeof pg>;try{sql=await ensurePhotos(env)}catch(e){console.error('Neon photo storage initialization failed',{kind:e instanceof Error?e.name:'unknown'});throw new ApiError(503,'Photo storage is temporarily unavailable. Please retry.')}
 // Serialize only this attempt. A failed Mongo write can leave a pending
 // photo in Neon. Reuse the same ID and replace it only before commit.
 await ensureUploadColumns(sql);
 const uploadKey=await sign(JSON.stringify([id,identity?.account||'',requestFingerprint]),env.SESSION_SECRET!);
 const gate=db.collection<{_id:string;version:number;expiresAt:Date}>('limits');
 const lock={_id:'upload:'+id};
 await gate.updateOne(lock,{$set:{expiresAt:new Date(Date.now()+2*86400000)}},{upsert:true});
 const tag='admission-'+crypto.randomUUID().replaceAll('-','').slice(0,20);
 try{
  const inserted=await db.client.withSession(session=>session.withTransaction(async()=>{
   await gate.updateOne(lock,{$inc:{version:1}},{session});
   if(await students(db).findOne({_id:id},{session,projection:{_id:1}}))return false;
   // Check the SQL row revision too, in case a cleanup or a request with
   // an expired Mongo transaction was still in flight.
   const [prior]=await sql`SELECT xmin::text AS revision FROM student_photos WHERE student_id=${id}::uuid`;
   const result=await sql`INSERT INTO student_photos(student_id,mime,bytes,size_bytes,upload_key,pending_since)
    SELECT ${id}::uuid,'image/jpeg',decode(${photoBytes(a)},'hex'),${a.length},${uploadKey},now()
    WHERE (SELECT COALESCE(sum(size_bytes),0) FROM student_photos WHERE student_id<>${id}::uuid)+${a.length} <= ${MAX_STORAGE}
    ON CONFLICT(student_id) DO UPDATE SET pending_since=now(),upload_key=EXCLUDED.upload_key,
      bytes=EXCLUDED.bytes,size_bytes=EXCLUDED.size_bytes,mime=EXCLUDED.mime
    WHERE student_photos.xmin::text=${prior?.revision??''}
     AND (student_photos.pending_since IS NOT NULL
       OR (student_photos.upload_key IS NULL AND student_photos.bytes=EXCLUDED.bytes))
    RETURNING student_id`;
   if(result.length!==1){
    const [current]=await sql`SELECT xmin::text AS revision FROM student_photos WHERE student_id=${id}::uuid`;
    if(current?.revision!==prior?.revision)throw new ApiError(409,'Upload changed. Check the application and retry.');
    throw new ApiError(507,'Photo storage unavailable. Contact Al Misbah.');
   }
   doc.alertTag=tag;
   doc.createdAt=doc.updatedAt=new Date();
   await students(db).insertOne(doc,{session});
   return true;
  }));
  if(!inserted){
   const previous=await replay();if(previous)return previous;
   throw new ApiError(409,'Check your previous application before trying again.');
  }
 }catch(error){
  // This can be an acknowledged duplicate, a lost response or an outage.
  // Never delete a concurrent submission's photo on an ambiguous write.
  const previous=await replay();if(previous)return previous;
  throw error;
 }
 await onSaved?.({tag,at:doc.createdAt.getTime()});console.info('Admission saved successfully');return json(confirmation,201);
}

async function ensureUploadColumns(sql:ReturnType<typeof pg>){
 await sql`ALTER TABLE student_photos ADD COLUMN IF NOT EXISTS upload_key text,
  ADD COLUMN IF NOT EXISTS pending_since timestamptz`;
}

// Also run when the owner visits Storage. Keep the recovery window much
// longer than one request. Never expire completed applications by age.
async function reconcileUploads(db:Db,env:Env){
 const sql=await ensurePhotos(env);
 await ensureUploadColumns(sql);
 const stale=await sql`SELECT student_id::text AS id,xmin::text AS revision
  FROM student_photos WHERE pending_since < now()-interval '24 hours'
  ORDER BY pending_since LIMIT 50`;
 if(!stale.length)return;
 const found=await students(db).find({_id:{$in:stale.map(row=>String(row.id))}},{projection:{_id:1}}).toArray();
 const active=new Set(found.map(row=>row._id));
 const decisions=JSON.stringify(stale.map(row=>({id:row.id,revision:row.revision,keep:active.has(String(row.id))})));
 await sql`WITH jobs AS (SELECT * FROM jsonb_to_recordset(${decisions}::jsonb) AS j(id uuid,revision text,keep boolean)),
  completed AS (UPDATE student_photos p SET pending_since=NULL FROM jobs
   WHERE jobs.keep AND p.student_id=jobs.id AND p.xmin::text=jobs.revision)
  DELETE FROM student_photos p USING jobs
  WHERE NOT jobs.keep AND p.student_id=jobs.id AND p.xmin::text=jobs.revision`;
}

// Persist only the photo key and version. A delayed retry must never remove
// a replacement photo or a photo belonging to an application still on file.
type PhotoCleanup={_id:string;revision:string;queuedAt:Date};
async function finishCleanup(db:Db,env:Env,job:PhotoCleanup){
 const sql=pg(env);
 await sql`DELETE FROM student_photos WHERE student_id=${job._id}::uuid AND xmin::text=${job.revision}`;
 await db.collection<{_id:string;at:Date}>('cleanup_events').updateOne({_id:'last'},{$set:{at:new Date()}},{upsert:true});
 await db.collection<PhotoCleanup>('photo_cleanup').deleteOne({_id:job._id,revision:job.revision});
}
async function retryCleanup(db:Db,env:Env){
 const jobs=await db.collection<PhotoCleanup>('photo_cleanup').find({queuedAt:{$lt:new Date(Date.now()-60000)}}).sort({queuedAt:1}).limit(10).toArray();
 for(const job of jobs){
  if(await students(db).findOne({_id:job._id},{projection:{_id:1}})){
   // A failed or cancelled deletion must not monopolize the first queue page.
   await db.collection<PhotoCleanup>('photo_cleanup').updateOne({_id:job._id,revision:job.revision},{$set:{queuedAt:new Date()}});
   continue;
  }
  await finishCleanup(db,env,job);
 }
}

// Deleted applications stay in one atomic, restorable state. No TTL index:
// the expiry worker must preserve the ledger and queue the separate photo first.
function backupDeadline(at:Date){
 const ist=330*60000;
 const local=new Date(at.getTime()+ist);
 const day=local.getUTCDate();
 local.setUTCMonth(local.getUTCMonth()+3,1);
 const lastDay=new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+1,0)).getUTCDate();
 local.setUTCDate(Math.min(day,lastDay));
 return new Date(local.getTime()-ist);
}
async function backupRequest(req:Request){
 const body=await req.json().catch(()=>null) as {ifMatch?:unknown;pending?:unknown}|null;
 if(!body||typeof body.ifMatch!=='string'||!Number.isFinite(Date.parse(body.ifMatch)))throw new ApiError(400,'Reload the record and try again.');
 if(body.pending!==undefined&&typeof body.pending!=='boolean')throw new ApiError(400,'Invalid restore option.');
 return {version:new Date(body.ifMatch),pending:body.pending===true};
}
async function archiveApplication(db:Db,id:string,req:Request){
 const {version}=await backupRequest(req);
 const now=new Date(),purgeAt=backupDeadline(now);
 const result=await students(db).updateOne({_id:id,archivedAt:null,updatedAt:version},
  {$set:{archivedAt:now,purgeAt,updatedAt:now}});
 if(!result.matchedCount)throw new ApiError(409,'This application changed or was already moved. Refresh the list.');
 return json({ok:true,purgeAt});
}
async function listBackups(db:Db,url:URL){
 const q=(url.searchParams.get('q')||'').trim().slice(0,80);
 const page=Math.max(1,Math.min(10000,Math.floor(Number(url.searchParams.get('page'))||1)));
 const filter:Record<string,unknown>={archivedAt:{$ne:null},purgeAt:{$gt:new Date()}};
 if(q){
  const search=q.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&');
  filter.$or=['student','mobile','studentCode','_id'].map(k=>({[k]:{$regex:search,$options:'i'}}));
  const suffix=q.match(/-([a-f0-9]{10})$/i);
  if(suffix)(filter.$or as unknown[]).push({_id:{$regex:suffix[1]+'$',$options:'i'}});
 }
 const s=students(db);
 const [total,items]=await Promise.all([s.countDocuments(filter),s.find(filter,{
  projection:{student:1,studentCode:1,batch:1,status:1,archivedAt:1,purgeAt:1,updatedAt:1}
 }).sort({purgeAt:1,_id:1}).skip((page-1)*25).limit(25).toArray()]);
 return json({page,total,serverTime:Date.now(),items:items.map(x=>({...x,studentCode:x.studentCode||studentCode(x.student,x._id)}))});
}
async function restoreApplication(client:MongoClient,db:Db,env:Env,id:string,req:Request){
 const {version,pending}=await backupRequest(req);
 const s=students(db);
 const match={_id:id,archivedAt:{$ne:null},updatedAt:version};
 const archived=await s.findOne({...match,purgeAt:{$gt:new Date()}});
 if(!archived)throw new ApiError(409,'This backup expired or changed. Refresh Backup.');
 const approved=archived.status==='approved';
 const status=approved&&pending?'pending':archived.status;
 const write=async(session?:ClientSession)=>{
  const now=new Date();
  const updated=await s.updateOne({...match,purgeAt:{$gt:now}},{
   $unset:{archivedAt:'',purgeAt:''},
   $set:{updatedAt:now,status,linkSentAt:null},
   $push:{changes:{at:now,note:'Restored from Backup · '+status}}
  },{session});
  if(!updated.matchedCount)throw new ApiError(409,'This backup expired or changed. Refresh Backup.');
 };
 if(approved&&!pending){
  const review=(error:string)=>json({error,reviewRequired:true},409);
  if(!slots.some(slot=>slot===archived.batch)||archived.age==='Under 18'&&!archived.guardianConfirmed)
   return review('Review the session and guardian confirmation before approving this student again.');
  try{await assignSeat(client,db,env,archived.batch,archived,write)}
  catch(error){
   if(error instanceof ApiError&&error.status===409&&await s.findOne({...match,purgeAt:{$gt:new Date()}},{projection:{_id:1}}))
    return review(error.message);
   throw error;
  }
 }else await write();
 return json({ok:true,status});
}

// Keep only the student's name and financial figures. In particular, a
// reference or a void reason can contain contact details, so omit free text.
function retainedPayment(row:Student){
 if(!row.receipts?.length&&!row.paymentFinalizedAt)return null;
 return {
  retained:true,student:row.student,fee:row.fee??0,admissionFee:row.admissionFee??0,
  discount:row.discount??0,paymentFinalizedAt:row.paymentFinalizedAt??null,
  receipts:(row.receipts||[]).map(r=>({date:r.date,amount:r.amount,voided:r.voided===true}))
 };
}
// A payment reference can contain private text. Retain only a keyed
// equality check, separate from names, receipts and student identifiers.
const paymentKeys=(db:Db)=>db.collection<{_id:string}>('used_payment_keys');
const paymentKey=(reference:string,env:Env)=>sign('receipt-v1/'+reference.trim().normalize('NFC').toLowerCase(),env.SESSION_SECRET!);
async function purgeExpiredBackups(client:MongoClient,db:Db,env:Env){
 const cutoff=new Date(),s=students(db);
 const expired={archivedAt:{$ne:null},purgeAt:{$lte:cutoff}};
 const batch=await s.find(expired,{projection:{_id:1}}).sort({purgeAt:1,_id:1}).limit(50).toArray();
 if(!batch.length)return;
 const ids=batch.map(x=>x._id);
 const sql=pg(env);
 const photos=await sql`SELECT student_id::text AS id,xmin::text AS revision FROM student_photos
  WHERE student_id IN (SELECT value::uuid FROM jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))`;
 const versions=new Map(photos.map(row=>[String(row.id),String(row.revision)]));
 const queue=db.collection<PhotoCleanup>('photo_cleanup');
 const jobs=await client.withSession(session=>session.withTransaction(async()=>{
  // Re-read inside the transaction. A concurrent restore or another cron
  // invocation must never duplicate a payment or remove a restored profile.
  const rows=await s.find({...expired,_id:{$in:ids}},{session,projection:{
   student:1,receipts:1,fee:1,discount:1,admissionFee:1,paymentFinalizedAt:1
  }}).toArray();
  if(!rows.length)return [];
  const history=rows.map(retainedPayment).filter(row=>row!==null);
  const refs=new Set(rows.flatMap(row=>(row.receipts||[]).filter(r=>!r.voided&&r.reference?.trim()).map(r=>r.reference)));
  if(refs.size){
   const keys=await Promise.all([...refs].map(ref=>paymentKey(ref,env)));
   await paymentKeys(db).bulkWrite(keys.map(_id=>({replaceOne:{filter:{_id},replacement:{_id},upsert:true}})),{session});
  }
  if(history.length)await db.collection('payment_history').insertMany(history,{session});
  const tasks=rows.flatMap(row=>{
   const revision=versions.get(row._id);
   return revision?[{_id:row._id,revision,queuedAt:cutoff}]:[];
  });
  if(tasks.length)await queue.bulkWrite(tasks.map(job=>({replaceOne:{filter:{_id:job._id},replacement:job,upsert:true}})),{session});
  const result=await s.deleteMany({...expired,_id:{$in:rows.map(row=>row._id)}},{session});
  if(result.deletedCount!==rows.length)throw Error('Backup batch changed');
  return tasks;
 }));
 if(!jobs.length)return;
 // A failed PostgreSQL call leaves a durable, version-checked retry job.
 const pending=JSON.stringify(jobs.map(job=>({id:job._id,revision:job.revision})));
 await sql`DELETE FROM student_photos p USING jsonb_to_recordset(${pending}::jsonb) AS j(id uuid,revision text)
  WHERE p.student_id=j.id AND p.xmin::text=j.revision`;
 await queue.deleteMany({$or:jobs.map(({_id,revision})=>({_id,revision}))});
}

async function listingImage(env:Env,id:string,owner=false){
 if(!idPattern.test(id))throw new ApiError(404,'Course photo not found');
 const hex=await courseImage(pg(env),id,owner);
 if(!hex)throw new ApiError(404,'Course photo not found');
 const bytes=Uint8Array.from(hex.match(/../g)||[],v=>parseInt(v,16));
 return new Response(bytes,{headers:{'Content-Type':'image/jpeg','Content-Length':String(bytes.length),
  'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
}

async function manageCourses(req:Request,env:Env,url:URL){
 const sql=pg(env);
 if(req.method==='GET'){
  const photo=url.searchParams.get('image');
  return photo===null?json({items:await listCourses(sql)}):listingImage(env,photo,true);
 }
 if(!['POST','PUT','DELETE'].includes(req.method))throw new ApiError(405,'Method not allowed');
 if(Number(req.headers.get('Content-Length'))>160000)throw new ApiError(413,'Course upload is too large.');
 const form=await req.formData().catch(()=>null);
 if(!form)throw new ApiError(400,'Invalid course form.');
 const field=(key:string,max:number,required=false)=>{
  const value=form.get(key)??'';
  if(typeof value!=='string'||value.length>max||value.includes('\0')||(required&&!value.trim()))throw new ApiError(400,'Check the course '+key+'.');
  return value.trim();
 };
 const id=field('id',36,true),revision=field('revision',20);
 if(!idPattern.test(id)||(req.method==='POST'?revision!=='':!/^\d+$/.test(revision)))throw new ApiError(400,'Invalid course reference.');
 const stale=new ApiError(409,'This course has changed. Reload Courses to see the latest version.');
 if(req.method==='DELETE'){
  if(!await deleteListing(sql,id,revision))throw stale;
  return json({ok:true});
 }
 const state=field('published',5,true);
 if(state!=='true'&&state!=='false')throw new ApiError(400,'Choose draft or published.');
 const data={title:field('title',listingLimits.title,true),details:field('details',listingLimits.details,true),
  duration:field('duration',listingLimits.duration),timing:field('timing',listingLimits.timing),published:state==='true'};
 const photo=form.get('photo');
 let hex:string|undefined;
 if(photo!==null||req.method==='POST'){
  if(!(photo instanceof File)||photo.type!=='image/jpeg'||photo.size>PHOTO_LIMIT)throw new ApiError(400,'Please choose a course photo.');
  const bytes=new Uint8Array(await photo.arrayBuffer());
  if(!validJpeg(bytes))throw new ApiError(400,'Invalid course photo.');
  hex=photoBytes(bytes);
 }
 const saved=await saveListing(sql,id,data,revision,hex);
 if(!saved)throw stale;
 return json(saved,req.method==='POST'?201:200);
}

async function api(req:Request,env:Env,ctx?:ExecutionContext){
 const url=new URL(req.url),path=url.pathname,method=req.method;
 if(method!=='GET'&&req.headers.get('Origin')!==url.origin)throw new ApiError(403,'Invalid request origin');
 env=normalizeEnv(env);
 const issues=configIssues(env),ready=issues.length===0;
 const googleId=ready?env.GOOGLE_CLIENT_ID?.trim():undefined;
 // The guest experience must work without opening a student database session.
 if(method==='GET'&&(!ready||!hasStudentCookie(req))){
  if(path==='/api/account/status')return json({loginAvailable:!!googleId});
  if(path==='/api/account')return guestAccount(googleId);
 }
 if(path==='/api/account'&&method==='POST'&&!googleId)throw new ApiError(503,'Login unavailable');
 const socket=path==='/api/chat/socket/'||path==='/api/chat/socket';
 if(socket){
  if(req.headers.get('Origin')!==url.origin)throw new ApiError(403,'Invalid chat origin');
  if(method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket'||url.searchParams.get('EIO')!=='4'||url.searchParams.get('transport')!=='websocket')throw new ApiError(400,'WebSocket transport required.');
  if(!req.headers.has('Cookie'))throw new ApiError(401,'Sign in to chat.');
 }
 if(path==='/api/health'&&method==='GET')return json({ready,issues,googleLoginConfigured:!!googleId,auth:'better-auth',authIndexRevision:2,dashboardVersion:24,pricingRevision:2,successRevision:2,feeCardRevision:3,roadmapRevision:1,paymentRevision:2,responsiveRevision:1,dialogRevision:1,storageRevision:2,settingsStorageRevision:1,chartRevision:2,settingsSyncRevision:1,passwordRevision:1,adminRoutesRevision:1,seoRevision:1});
 if(path.startsWith('/api/auth/'))throw new ApiError(404,'Not found');
 const ownerRequest=(path.startsWith('/api/admin/')&&path!=='/api/admin/login')||(socket&&url.searchParams.get('role')==='admin');
 if(ownerRequest&&!hasOwnerCookie(req))throw new ApiError(401,'Please sign in');
 if(!ready){if(path==='/api/settings'&&method==='GET')return json({ready:false,...defaults});console.warn('Setup incomplete',issues.map(i=>i.name));throw new ApiError(503,'Registration or login setup is incomplete. Check Cloudflare Secrets.')}
 if(path.startsWith('/api/course-images/')&&method==='GET')return listingImage(env,path.slice('/api/course-images/'.length));
 if(path==='/api/settings'&&method==='GET'){
  const slug=req.headers.get('X-Course-Page');
  const site=await readPublicSettings(pg(env),async()=>{
   const legacy=await connect(env);
   try{return (await settings(legacy.db('al_misbah')).findOne({_id:'public'}))?.value}
   finally{await legacy.close()}
  },slug==='home'||slug==='islamic-foundation-course');
  const roster=site.course?.morningLimit||site.course?.nightLimit?await connect(env):undefined;
  const live=await availability(site,roster?.db('al_misbah')).finally(()=>roster?.close());
  if(slug){
   site.copy=Object.fromEntries(Object.entries(site.copy||{}).filter(([key])=>!key.startsWith('page.')||key.split('.')[2]===slug));
  }
  const response=json({...site,activeCourse:live.course,accepting:live.admissionOpen,ready:true,country:typeof req.cf?.country==='string'?req.cf.country:'IN'});
  if(hasOwnerCookie(req))response.headers.set('X-Editor-Session','1');
  return response;
 }
 env={...env,SESSION_SECRET:await resilientSession(env)};
 let client:MongoClient;
 try{client=await connect(env)}catch(e){console.error('MongoDB connection failed',{kind:e instanceof Error?e.name:'unknown'});throw new ApiError(503,'Cannot connect to MongoDB. Check Atlas database credentials and Network Access.')}
 const db=client.db('al_misbah');
 let closeInBackground=false;
 try{
  if(path==='/api/hero-image'&&method==='GET'){
   const sql=await ensurePhotos(env);const [pic]=await sql`SELECT encode(bytes,'hex') AS hex FROM public_site_image WHERE id='hero'`;
   if(!pic)throw new ApiError(404,'No custom image');
   return new Response(Uint8Array.from((String(pic.hex).match(/.{2}/g)||[]).map(n=>parseInt(n,16))),{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(path==='/api/account/status'&&method==='GET'){
   const identity=await studentSession(req,db);
   return json(identity?{account:identity.account,email:identity.email}:{loginAvailable:!!googleId});
  }
  if(path==='/api/account'){
   if(method==='POST')await throttle(db,req,env,'google',25,600000);
   return await account(req,db,googleId,id=>disconnect(env.CHAT,id));
  }
  if(socket&&url.searchParams.get('role')!=='admin'){
   const login=await studentSession(req,db);
   if(!login)throw new ApiError(401,'Sign in with Google.');
   return await upgrade(env.CHAT,{admin:false,session:login._id,id:login.account,email:login.email,name:login.name,expires:login.expiresAt.getTime()});
  }
  if(path==='/api/register/status'&&method==='POST')return await registrationStatus(req,db,env);
  if(path==='/api/track'&&method==='POST')return await trackPayment(req,db,env);
  if(path==='/api/register'&&method==='POST')return await register(req,db,env,async event=>{
   // Persist delivery before returning success. Push failure cannot undo an admission.
   try{await queueAdmission(db,event)}catch{console.warn('Could not queue admission alert')}
   const send=notifyAdmission(db,env.ADMIN_EMAIL!,undefined,event)
    .catch(()=>console.warn('Unable to check admission alerts'));
   if(!ctx){await send;return}
   ctx.waitUntil(send.finally(()=>client.close()));
   closeInBackground=true;
  });
  if(!socket&&!path.startsWith('/api/admin/'))throw new ApiError(404,'Not found');
  if(path==='/api/admin/login'&&method==='POST'){
   await throttle(db,req,env,'login-v2',6,15*60000);
   const v=await req.json() as {email?:string;password?:string};
   const [emailOK,passwordOK]=await Promise.all([equal(typeof v.email==='string'?v.email.trim().toLowerCase():'',env.ADMIN_EMAIL!),equal(typeof v.password==='string'&&v.password.length<=512?v.password:'',env.ADMIN_PASSWORD!)]);
   if(!emailOK||!passwordOK){console.warn('Admin sign-in rejected');throw new ApiError(401,'Invalid sign-in details')}
   try{await ensureAuthIndexes(db)}catch(e){console.error('Auth index setup failed',{kind:e instanceof Error?e.name:'unknown',code:e instanceof MongoServerError?e.code:undefined});throw new ApiError(503,'Admin session indexes could not be prepared. Check database index permissions.')}
   const ownerAuth=createOwnerAuth(db,client,env.ADMIN_EMAIL!,env.SESSION_SECRET!,url.origin);
   const response=await ownerAuth.api.ownerSignIn({headers:req.headers,asResponse:true});
   if(!response.ok)throw new ApiError(503,'Could not create an admin session. Check database permissions.');
   console.info('Admin sign-in accepted');
   response.headers.set('Cache-Control','no-store');return response;
  }
  const ownerAuth=createOwnerAuth(db,client,env.ADMIN_EMAIL!,env.SESSION_SECRET!,url.origin);
  const session=await ownerAuth.api.getSession({headers:req.headers});
  if(!session||session.user.email!==env.ADMIN_EMAIL)throw new ApiError(401,'Please sign in');
  if(path==='/api/admin/notifications/latest'&&method==='GET'){
   const now=Date.now();
   const recent=await students(db).find({archivedAt:null,createdAt:{$gt:new Date(now-86400000)},alertTag:{$exists:true}},
    {projection:{_id:0,createdAt:1,alertTag:1}}).sort({createdAt:1}).toArray();
   const events=recent.map(row=>({at:row.createdAt.getTime(),tag:row.alertTag}));
   return json({events,latest:events.at(-1)?.at||0,now});
  }
  if(path==='/api/admin/notifications/test'&&method==='POST'){
   await throttle(db,req,env,'alert-test',6,600000);
   const value=await req.json() as {endpoint?:unknown};
   if(typeof value?.endpoint!=='string'||value.endpoint.length>4096)throw new ApiError(400,'Invalid device');
   const status=await notifyAdmission(db,env.ADMIN_EMAIL!,value.endpoint);
   return json({status});
  }
  if(path==='/api/admin/notifications'){
   if(method==='GET')return json({publicKey:await notificationKey(db)});
   if(method==='POST'||method==='DELETE'){
    const value=await req.json() as {endpoint?:unknown;keys?:unknown};
    if(!await subscribeDevice(db,value?.endpoint,await digest(session.session.id),method==='DELETE',value.keys))
     throw new ApiError(400,'Unsupported browser notification service.');
    return json({ok:true});
   }
  }
  if(path==='/api/admin/courses')return await manageCourses(req,env,url);
  if((path==='/api/admin/chat'||path==='/api/admin/editor-access')&&method==='GET'){
   return json({ok:true,expiresAt:new Date(session.session.expiresAt).getTime(),serverTime:Date.now()});
  }
  if(socket)return await upgrade(env.CHAT,{admin:true,session:await digest(session.session.id),id:'owner',email:'',name:'Teacher',expires:new Date(session.session.expiresAt).getTime()});
  if(path==='/api/admin/logout'&&method==='POST'){
   const response=await ownerAuth.api.signOut({headers:req.headers,asResponse:true});
   await forgetSession(db,await digest(session.session.id)).catch(()=>console.warn('Alert cleanup pending'));
   if(env.CHAT)await disconnect(env.CHAT,await digest(session.session.id));
   response.headers.set('Cache-Control','no-store');return response}
  if(path==='/api/admin/setup'&&method==='POST'){
   try{await setup(db,env);console.info('Admin database setup completed');return json({ok:true})}catch(e){console.error('Database initialization failed',{kind:e instanceof Error?e.name:'unknown'});throw new ApiError(503,'Database initialization failed. Verify Neon DATABASE_URL and MongoDB read/write permissions.')}
  }
  if(path==='/api/admin/storage'&&method==='GET'){
   try{await retryCleanup(db,env);await reconcileUploads(db,env)}catch{console.warn('Photo cleanup pending. Retry on storage refresh.')}
   const numeric=(value:unknown)=>{if(value===null||value===undefined)return null;const n=Number(value);return Number.isFinite(n)&&n>=0?n:null};
   const mongoStats=async():Promise<MongoStorageMetrics>=>{const stats=await db.command({dbStats:1,scale:1});const dataBytes=numeric(stats.dataSize),indexBytes=numeric(stats.indexSize);if(dataBytes===null||indexBytes===null)throw Error('Storage metrics unavailable');return {dataBytes,indexBytes,allocatedBytes:numeric(stats.storageSize),collections:numeric(stats.collections),documents:numeric(stats.objects)}};
   const sql=pg(env);
   const photoStats=async()=>{const [row]=await sql`SELECT COALESCE(sum(size_bytes),0)::bigint AS photo_bytes,count(*)::int AS photos,COALESCE(max(size_bytes),0)::int AS largest_bytes FROM student_photos`;const bytes=numeric(row?.photo_bytes),count=numeric(row?.photos);if(bytes===null||count===null)throw Error('Photo storage metrics unavailable');return {bytes,count,largestBytes:numeric(row.largest_bytes)}};
   const branchStats=async()=>{const [row]=await sql`SELECT sum(pg_database_size(datname))::bigint AS branch_bytes FROM pg_database`;return numeric(row?.branch_bytes)};
   const relationStats=async()=>{const [row]=await sql`SELECT pg_database_size(current_database()) AS database_bytes,pg_total_relation_size(to_regclass('student_photos')) AS photo_table_bytes,pg_indexes_size(to_regclass('student_photos')) AS photo_index_bytes,pg_total_relation_size(to_regclass('public_site_image')) AS website_table_bytes,pg_total_relation_size(to_regclass('site_settings')) AS settings_table_bytes`;return {databaseBytes:numeric(row?.database_bytes),photoTableBytes:numeric(row?.photo_table_bytes),photoIndexBytes:numeric(row?.photo_index_bytes),websiteTableBytes:numeric(row?.website_table_bytes),settingsTableBytes:numeric(row?.settings_table_bytes)}};
   const websiteStats=async()=>{const [row]=await sql`SELECT COALESCE(sum(size_bytes),0)::bigint AS image_bytes,count(*)::int AS image_count FROM public_site_image`;return {siteImageBytes:numeric(row?.image_bytes),siteImageCount:numeric(row?.image_count)}};
   const [mongo,studentsResult,photos,branch,relations,website]=await Promise.allSettled([mongoStats(),students(db).countDocuments(),photoStats(),branchStats(),relationStats(),websiteStats()]);
   if(mongo.status==='rejected')console.warn('MongoDB storage metrics unavailable');
   if(photos.status==='rejected')console.warn('Photo storage metrics unavailable');
   if(branch.status==='rejected'||relations.status==='rejected'||website.status==='rejected')console.warn('Some PostgreSQL size metrics are unavailable');
   const postgres:PostgresStorageMetrics={branchBytes:branch.status==='fulfilled'?branch.value:null,databaseBytes:null,photoTableBytes:null,photoIndexBytes:null,websiteTableBytes:null,settingsTableBytes:null,siteImageBytes:null,siteImageCount:null,...(relations.status==='fulfilled'?relations.value:{}),...(website.status==='fulfilled'?website.value:{})};
   const cleanupPending=await db.collection('photo_cleanup').countDocuments();
   const last=await db.collection('cleanup_events').findOne({},{sort:{at:-1}});
   const result:StorageMetrics={cleanupPending,lastCleanupAt:last?.at?.toISOString()||null,mongo:mongo.status==='fulfilled'?mongo.value:null,studentRecords:studentsResult.status==='fulfilled'?studentsResult.value:null,photos:photos.status==='fulfilled'?photos.value:null,postgres,checkedAt:new Date().toISOString()};
   return json(result);
  }
  if(path==='/api/admin/summary'&&method==='GET'){
   const s=students(db);const counts=await Promise.all([s.countDocuments({archivedAt:null}),...statuses.map(status=>s.countDocuments({archivedAt:null,status})),s.countDocuments({archivedAt:null,createdAt:{$gte:new Date(Math.floor((Date.now()+19800000)/86400000)*86400000-19800000)}})]);
   const sql=await ensurePhotos(env);const [storage]=await sql`SELECT COALESCE(sum(size_bytes),0)::bigint AS photo_bytes,count(*)::int AS photos FROM student_photos`;
   const batches=s.aggregate<{_id:string;total:number}>([
    {$match:{archivedAt:null,status:'approved'}},{$group:{_id:'$batch',total:{$sum:1}}}
   ]).toArray();
   const [groups,linkPending,dueCount,cleanupPending,site]=await Promise.all([batches,s.countDocuments(pendingLinks),s.countDocuments(unpaid),db.collection('photo_cleanup').countDocuments(),getSettings(db,env)]);
   const count=(label:string)=>groups.find(g=>g._id===label)?.total||0;
   const classes=slots.map(slot=>({time:sessionTime(site.course,slot),total:count(slot)+count('Both')}));
   const admissionOpen=site.admissionOpen&&slots.some((slot,i)=>{
    const limit=Number(slot==='Morning'?site.course?.morningLimit:site.course?.nightLimit);
    return available(site.course,slot)&&(!limit||classes[i].total+count('Either')<limit);
   });
   return json({classes,admissionOpen,linkPending,dueCount,cleanupPending,scheduleTime:schedule(site.course)||site.copy.scheduleTime||'',total:counts[0],pending:counts[1],approved:counts[2],rejected:counts[3],today:counts[4],photoBytes:Number(storage.photo_bytes),photos:Number(storage.photos)});
  }
  if(path==='/api/admin/students'&&method==='GET'){
   const page=Math.max(1,Math.min(10000,Math.floor(Number(url.searchParams.get('page'))||1))),q=(url.searchParams.get('q')||'').trim().slice(0,80),status=url.searchParams.get('status');
   const filter:Record<string,unknown>={archivedAt:null};if(statuses.includes(status as Status))filter.status=status;
   const batch=url.searchParams.get('batch');
   if(batch&&[...preferences,'Afternoon','Both'].includes(batch))filter.batch=batch;
   if(status==='correction')filter.correctionReason={$type:'string',$ne:''};
   if(status==='due')Object.assign(filter,unpaid);
   if(status==='link-pending')filter.$and=[pendingLinks];
   if(q){const escaped=q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');filter.$or=['student','mobile','city','email','_id','studentCode'].map(k=>({[k]:{$regex:escaped,$options:'i'}}));const codeSuffix=q.match(/-([a-f0-9]{10})$/i);if(codeSuffix)(filter.$or as unknown[]).push({_id:{$regex:codeSuffix[1]+'$',$options:'i'}})}
   const s=students(db);const [total,items]=await Promise.all([s.countDocuments(filter),s.find(filter,{projection:{requestFingerprint:0,account:0}}).sort({createdAt:-1,_id:1}).skip((page-1)*50).limit(50).toArray()]);return json({items:items.map(x=>({...x,studentCode:x.studentCode||studentCode(x.student,x._id)})),total,page});
  }
  if(path==='/api/admin/backups'&&method==='GET')return await listBackups(db,url);
  const restore=path.match(/^\/api\/admin\/backups\/([^/]+)\/restore$/);
  if(restore&&idPattern.test(restore[1])&&method==='POST')return await restoreApplication(client,db,env,restore[1],req);
  if(path==='/api/admin/export-log'&&method==='POST'){
   const {purpose,count,detailed,format}=await req.json() as Record<string,unknown>;
   if(typeof purpose!=='string'||!purpose.trim()||purpose.length>240||typeof count!=='number'||!Number.isSafeInteger(count)||count<1||
      typeof detailed!=='boolean'||typeof format!=='string'||!['csv','excel','word','pdf','print'].includes(format))throw new ApiError(400,'Check export scope and purpose.');
   await db.collection('export_log').insertOne({at:new Date(),purpose:purpose.trim(),count,detailed,format});
   return json({ok:true});
  }
  if(path==='/api/admin/payments'&&method==='GET'){
   const s=students(db);
   // Received money remains in the report. Archived applications have no active balance.
   const history={$unionWith:'payment_history'};
   const [stats]=await s.aggregate([history,{$project:{archivedAt:1,fee:{$ifNull:['$fee',0]},discount:{$ifNull:['$discount',0]},status:1,paid:{$sum:{$map:{input:{$filter:{input:{$ifNull:['$receipts',[]]},as:'r',cond:{$ne:['$$r.voided',true]}}},as:'r',in:'$$r.amount'}}}}},{$group:{_id:null,received:{$sum:'$paid'},discount:{$sum:'$discount'},outstanding:{$sum:{$cond:[{$and:[{$eq:['$status','approved']},{$eq:[{$ifNull:['$archivedAt',null]},null]}]},{$max:[0,{$subtract:[{$subtract:['$fee','$discount']},'$paid']}]},0]}}}}]).toArray();
   const months=await s.aggregate([history,{$unwind:'$receipts'},{$match:{'receipts.voided':{$ne:true}}},{$group:{_id:{$substrBytes:['$receipts.date',0,7]},amount:{$sum:'$receipts.amount'}}},{$sort:{_id:1}}]).toArray();
   const date=url.searchParams.get('date'),batch=url.searchParams.get('batch');
   if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date)||batch&&![...preferences,'Afternoon','Both'].includes(batch))throw new ApiError(400,'Invalid payment filter');
   const recent=await s.aggregate([history,...(batch?[{$match:{batch}}]:[]),{$unwind:'$receipts'},...(date?[{$match:{'receipts.date':date}}]:[]),{$sort:{'receipts.date':-1}},{$limit:100},{$project:{_id:0,student:1,batch:1,retained:1,archivedAt:1,receipt:{$cond:[{$ifNull:['$archivedAt',false]},{date:'$receipts.date',amount:'$receipts.amount',voided:'$receipts.voided'},'$receipts']}}}]).toArray();
   const states=await s.aggregate([{$match:{archivedAt:null}},{$project:{fee:1,discount:{$ifNull:['$discount',0]},paymentFinalizedAt:1,paid:{$sum:{$map:{input:{$filter:{input:{$ifNull:['$receipts',[]]},as:'r',cond:{$ne:['$$r.voided',true]}}},as:'r',in:'$$r.amount'}}}}},{$project:{state:{$switch:{branches:[{case:{$ne:[{$ifNull:['$paymentFinalizedAt',null]},null]},then:'Finalized'},{case:{$eq:[{$ifNull:['$fee',null]},null]},then:'Pending'},{case:{$lte:[{$subtract:[{$subtract:['$fee','$discount']},'$paid']},0]},then:'Paid'},{case:{$gt:['$paid',0]},then:'Partial'}],default:'Pending'}}}},{$group:{_id:'$state',count:{$sum:1}}}]).toArray();
   return json({received:stats?.received||0,discount:stats?.discount||0,outstanding:stats?.outstanding||0,months,recent,states});
  }
  const fm=path.match(/^\/api\/admin\/students\/([^/]+)\/finance$/);
  if(fm&&idPattern.test(fm[1])&&method==='PATCH'){
   const s=students(db),student=await s.findOne({_id:fm[1],archivedAt:null});if(!student)throw new ApiError(404,'Student not found');if(financeLocked(student))throw new ApiError(409,'Payment has been finalized and cannot be changed.');
   const v=await req.json() as Record<string,unknown>,amount=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=9999999;
   const attempt=String(v.operationId||'');
   if(v.action==='receipt'&&attempt){
    if(!idPattern.test(attempt))throw new ApiError(400,'Invalid transaction attempt');
    const old=student.receipts?.find(r=>r.id===attempt);
    if(old){
     if(old.amount!==v.amount||old.date!==v.date||old.reference!==String(v.reference??'').trim()||old.voided)throw new ApiError(409,'Check the existing receipt.');
     return json({ok:true});
    }
   }
   checkVersion(v.ifMatch,student.updatedAt);
   let fee=student.fee??legacyFee(await getSettings(db,env),new Date(student.createdAt),student.batch),discount=student.discount??0,receipts=student.receipts||[],batch=student.batch,paymentFinalizedAt=student.paymentFinalizedAt;
   if(v.action==='price'){if(!amount(v.fee)||!amount(v.discount))throw new ApiError(400,'Enter valid whole rupee amounts');fee=v.fee as number;discount=v.discount as number;if(v.batch!==undefined){if(typeof v.batch!=='string'||(v.batch!==student.batch&&!slots.some(slot=>slot===v.batch)))throw new ApiError(400,'Invalid batch');batch=v.batch;}if(discount>fee||fee-discount<received(student))throw new ApiError(400,'Net fee cannot be less than received payments');}
   else if(v.action==='receipt'){
    const date=String(v.date??''),reference=String(v.reference??'').trim();
    const today=new Date(Date.now()+19800000).toISOString().slice(0,10);
    if(!amount(v.amount)||Number(v.amount)<1||!/^\d{4}-\d{2}-\d{2}$/.test(date)||
       isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||
       date>today||reference.length>100||receipts.length>=200){
     throw new ApiError(400,'Enter a valid amount, payment date and reference');
    }
    if(Number(v.amount)>fee-discount-received(student))throw new ApiError(400,'Payment exceeds remaining fee');
    receipts=[...receipts,{id:attempt||crypto.randomUUID(),amount:Number(v.amount),date,reference}];
   }
   else if(v.action==='void'){const voidReason=typeof v.reason==='string'?v.reason.trim():'';
    if(!voidReason||voidReason.length>220)throw new ApiError(400,'Enter a void reason (up to 220 characters).');
    if(typeof v.id!=='string'||!receipts.some(r=>r.id===v.id&&!r.voided))throw new ApiError(400,'Receipt not found');receipts=receipts.map(r=>r.id===v.id?{...r,voided:true,voidReason}:r);}
   else if(v.action==='finalize'){if(!canFinalize({...student,fee,discount,receipts}))throw new ApiError(400,'Clear the balance before finalizing.');paymentFinalizedAt=new Date();}
   else throw new ApiError(400,'Unknown finance action');
   const write=(session?:ClientSession)=>s.updateOne({_id:student._id,archivedAt:null,updatedAt:student.updatedAt,paymentFinalizedAt:{$eq:null}},{$set:{quotedFee:student.quotedFee===undefined?student.fee??null:student.quotedFee,fee,discount,receipts,batch,...(batch!==student.batch?{linkSentAt:null}:{}),...(paymentFinalizedAt?{paymentFinalizedAt}:{}),updatedAt:new Date()}},{session});
   let r;
   if(v.action==='receipt'){
    const {reference,amount,date}=receipts[receipts.length-1];
    const key=reference?await paymentKey(reference,env):undefined;
    r=await withCourseGate(client,db,'receipts',async session=>{
     if(key){
      const duplicate=await s.findOne({receipts:{$elemMatch:{reference,voided:{$ne:true}}}},
       {session,projection:{_id:1},collation:{locale:'en',strength:2}});
      if(duplicate||await paymentKeys(db).findOne({_id:key},{session}))
       throw new ApiError(409,'This reference is already recorded. Check the payment history.');
     }
     // Older purges and cash payments have no reference to compare. A
     // matching amount and date warrant a review, not a hard rejection.
     if(v.reviewedHistory!==true&&await db.collection('payment_history').findOne(
      {receipts:{$elemMatch:{date,amount,voided:{$ne:true}}}},{session,projection:{_id:1}}))return null;
     return write(session);
    });
    if(!r)return json({reviewRequired:true,error:'Payment history already includes the same amount on this date for a deleted student.'},409);
   }else if(student.status==='approved'&&batch!==student.batch){
    r=await assignSeat(client,db,env,batch,student,write);
   }else r=await write();
   if(!r.matchedCount)throw new ApiError(409,'Record changed. Refresh and retry.');return json({ok:true});
  }
  const m=path.match(/^\/api\/admin\/students\/([^/]+)(\/photo)?$/);
  if(m&&idPattern.test(m[1])){
   const id=m[1];if(m[2]&&method==='GET'){
    if(!await students(db).findOne({_id:id,archivedAt:null},{projection:{_id:1}}))throw new ApiError(404,'Student not found');
    const sql=pg(env);const [photo]=await sql`SELECT encode(bytes,'hex') AS hex FROM student_photos WHERE student_id=${id}::uuid`;if(!photo)throw new ApiError(404,'Photo unavailable');
    const body=Uint8Array.from((String(photo.hex).match(/.{2}/g)||[]).map(n=>parseInt(n,16)));
    return new Response(body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':(url.searchParams.has('download')?'attachment':'inline')+'; filename="student-'+id+'.jpg"'}});
   }
   if(!m[2]&&method==='DELETE')return await archiveApplication(db,id,req);
   if(!m[2]&&method==='PATCH'){const v=await req.json() as {status:Status;assignedBatch?:string;ifMatch?:string;linkSent?:boolean;reason?:string;field?:string;value?:string;settled?:boolean;guardianConfirmed?:boolean;correctionReason?:string};
    const current=await students(db).findOne({_id:id,archivedAt:null});
    if(!current)throw new ApiError(404,'Student not found');
    checkVersion(v.ifMatch,current.updatedAt);
    if(v.linkSent!==undefined){
     if(v.linkSent&&current.age==='Under 18'&&!current.guardianConfirmed)throw new ApiError(409,'Confirm guardian details before sending the class link.');
     if(typeof v.linkSent!=='boolean'||current.status!=='approved')throw new ApiError(400,'Approve the application first.');
     const result=await students(db).updateOne({_id:id,archivedAt:null,updatedAt:current.updatedAt},{$set:{linkSentAt:v.linkSent?new Date():null,updatedAt:new Date()}});
     if(!result.matchedCount)throw new ApiError(409,'Reload the student first.');
     return json({ok:true});
    }
    const reason=typeof v.reason==='string'?v.reason.trim():'';
    if(reason.length>220)throw new ApiError(400,'Keep the note under 220 characters.');
    const at=new Date();
    let changes:Partial<Student>,note:string;
    if(v.guardianConfirmed!==undefined){
     if(current.age!=='Under 18'||typeof v.guardianConfirmed!=='boolean')throw new ApiError(400,'Check guardian details.');
     changes={guardianConfirmed:v.guardianConfirmed,...(!v.guardianConfirmed?{linkSentAt:null}:{})};
     note=v.guardianConfirmed?'Guardian confirmed privately':'Guardian confirmation cleared';
    }else if(v.correctionReason!==undefined){
     if(typeof v.correctionReason!=='string'||v.correctionReason.length>220)throw new ApiError(400,'Check correction reason.');
     changes={correctionReason:v.correctionReason.trim()};
     note=changes.correctionReason?'Correction requested · '+changes.correctionReason:'Correction resolved';
    }else if(v.field!==undefined){
     const field=v.field;
     if(!['student','guardian','mobile','city','education','email'].includes(field)||!reason||typeof v.value!=='string')throw new ApiError(400,'Choose a field and give a reason.');
     const key=field as 'student'|'guardian'|'mobile'|'city'|'education'|'email';
     const value=key==='mobile'?normalizePhone(v.value):v.value.trim();
     if(!value||value.length>100||value===current[key]||(key==='mobile'&&(!validPhone(value)||!isValidPhoneNumber(value)))||
       (key==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))||(key==='guardian'&&current.age!=='Under 18'))
      throw new ApiError(400,'Check the corrected value.');
     changes={[key]:value,correctionReason:'',...(['mobile','guardian'].includes(key)?{guardianConfirmed:false,linkSentAt:null}:{})};
     note='Corrected '+key+' · '+reason;
    }else{
     if(!statuses.includes(v.status))throw new ApiError(400,'Invalid status');
     changes={status:v.status,...(v.status==='approved'?{}:{linkSentAt:null})};
     if(v.status==='approved'&&current.status!=='approved'){
      const fee=current.fee??legacyFee(await getSettings(db,env),current.createdAt,current.batch);
      if(current.age==='Under 18'&&!current.guardianConfirmed)throw new ApiError(409,'Confirm guardian details first.');
      if(current.correctionReason)throw new ApiError(409,'Resolve the requested correction first.');
      if(due({...current,fee})>0&&!reason)throw new ApiError(409,'Record payment or include a reason for the payment exception.');
      const slot=v.assignedBatch??current.batch;
      if(!slots.some(option=>option===slot))throw new ApiError(409,'Choose one morning or night session first.');
      // Keep a legacy student's original price when moving their seat.
      if(slot!==current.batch)changes={...changes,batch:slot,linkSentAt:null,...(current.fee==null?{fee,quotedFee:current.quotedFee??null}:{})};
     }
     if(v.status==='rejected'&&(!reason||(received(current)>0&&v.settled!==true)))
      throw new ApiError(409,'Add the reason and confirm any payment settlement first.');
     note=current.status+' → '+v.status+(changes.batch?' · '+changes.batch:'')+(reason?' · '+reason:'')+(v.status==='rejected'&&received(current)>0?' · Settlement confirmed':'');
    }
    const write=(session?:ClientSession)=>students(db).updateOne({_id:id,archivedAt:null,updatedAt:current.updatedAt},{$set:{...changes,updatedAt:at},$push:{changes:{at,note}}},{session});
    const r=changes.status==='approved'&&current.status!=='approved'?await assignSeat(client,db,env,changes.batch||current.batch,current,write):await write();
    if(!r.matchedCount)throw new ApiError(409,'Record changed. Reload the student first.');
    return json({ok:true});
   }
  }
  if(path==='/api/admin/hero-image'&&method==='PUT'){
   const f=await req.formData(),photo=f.get('photo');if(!(photo instanceof File)||photo.type!=='image/jpeg'||photo.size>PHOTO_LIMIT||photo.size<4)throw new ApiError(400,'Upload a JPEG image up to 120 KB');
   const a=new Uint8Array(await photo.arrayBuffer());if(!validJpeg(a))throw new ApiError(400,'Invalid JPEG image');
   const sql=await ensurePhotos(env);await sql`INSERT INTO public_site_image(id,bytes,size_bytes) VALUES('hero',decode(${photoBytes(a)},'hex'),${a.length}) ON CONFLICT(id) DO UPDATE SET bytes=EXCLUDED.bytes,size_bytes=EXCLUDED.size_bytes`;
   return json({ok:true});
  }
  if(path==='/api/admin/hero-image'&&method==='DELETE'){const sql=await ensurePhotos(env);await sql`DELETE FROM public_site_image WHERE id='hero'`;return json({ok:true})}
  if(path==='/api/admin/settings'&&method==='GET')return json(await getSettings(db,env));
  if(path==='/api/admin/settings'&&method==='PUT'){const input=await req.json() as Record<string,unknown>;
   let v:SiteSettings;try{v=validatedSettings(input)}catch(e){throw new ApiError(400,(e as Error).message)}if(typeof input.expectedRevision!=='string')throw new ApiError(409,'Reload the editor to get the latest revision.');
   const saved=await writeSiteSettings(pg(env),v,input.expectedRevision);
   if(!saved)throw new ApiError(409,'Changes published in another tab. Copy your draft and reload before editing.');console.info('Website settings published');return json(saved)}
  throw new ApiError(404,'Not found');
 }finally{if(!closeInBackground)await client.close()}
}
// Only the public cover uses this short cache. Never cache student photos.
async function publicCover(req:Request,env:Env){
 const fallback=async()=>{
   const url=new URL(req.url);
   const useAvif=url.pathname==='/ashrafia.webp'&&req.headers.get('Accept')?.includes('image/avif');
   let asset:Response;
   if(useAvif){
    url.pathname='/cover.avif';
    asset=await env.ASSETS.fetch(new Request(url,req));
    if(!asset.ok&&asset.status!==304)asset=await env.ASSETS.fetch(req);
   }else asset=await env.ASSETS.fetch(req);
   const response=new Response(asset.body,asset);
   response.headers.append('Vary','Accept');
   response.headers.set('Cache-Control','public, max-age=60');
   return response;
 };
 if(!env.DATABASE_URL)return fallback();
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),1500);
 try{
   const sql=neon(cleanUri(env.DATABASE_URL),{fetchOptions:{signal:controller.signal}});
   const [pic]=await sql`SELECT encode(bytes,'hex') AS hex FROM public_site_image WHERE id='hero'`;
   if(!pic)return fallback();
   const bytes=Uint8Array.from(String(pic.hex).match(/../g)||[],pair=>parseInt(pair,16));
   return new Response(bytes,{headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}});
 }catch{
   // The assets remain available before database setup and during outages.
   return fallback();
 }finally{clearTimeout(timeout)}
}

export default {
 async scheduled(_event:ScheduledController,bindings:Env){
  const env=normalizeEnv(bindings);
  const client=await connect(env);
  try{
   const db=client.db('al_misbah');
   if(_event.cron==='*/5 * * * *'){
    await notifyAdmission(db,env.ADMIN_EMAIL!,undefined,'retry');
    return;
   }
   await purgeExpiredBackups(client,db,env);
   await reconcileUploads(db,env);
   await retryCleanup(db,env);
  }finally{await client.close()}
 },
 async fetch(req:Request,env:Env,ctx:ExecutionContext):Promise<Response>{
 try{
  const url=new URL(req.url),path=url.pathname;
  const cover=['/phone-420.webp','/phone-780.webp','/phone-1120.webp','/classroom-512.webp', '/classroom-864.webp', '/classroom-1280.webp', '/classroom-1706.webp','/cover-320.webp','/cover-480.webp','/cover-640.webp'].includes(path)||(path==='/ashrafia.webp'&&url.searchParams.has('cover'));
  if(req.method==='GET'&&cover)return await publicCover(req,env);
  if(path.startsWith('/api/'))return await api(req,env,ctx);
  return await env.ASSETS.fetch(req);
 }
 catch(e){if(e instanceof ApiError)return json({error:e.message},e.status);console.error('Request failed',{kind:e instanceof Error?e.name:'unknown',code:e instanceof MongoServerError?e.code:undefined});return json({error:'Service temporarily unavailable. Please try again.'},503)}
}};

