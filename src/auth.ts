import {betterAuth, type BetterAuthOptions, type BetterAuthPlugin} from 'better-auth';
import {createAuthEndpoint, APIError} from 'better-auth/api';
import {getSessionCookie,setSessionCookie} from 'better-auth/cookies';
import {mongodbAdapter} from '@better-auth/mongo-adapter';
import {MongoServerError,type Db,type MongoClient} from 'mongodb';

const cookiePrefix='almisbah';
// A hint for the public UI only. Authorization always uses getSession below the API gate.
export const hasOwnerCookie=(request:Request)=>!!getSessionCookie(request,{cookiePrefix});

// Only the server can call this endpoint. The public Worker exposes no /api/auth routes.
// The existing owner password is verified against a Cloudflare Secret before invocation.
// Better Auth owns session creation, signing, expiry, lookup and revocation.
export function ownerAuthPlugin(owner:string){
 return {
  id:'almisbah-owner',
  endpoints:{
   ownerSignIn:createAuthEndpoint.serverOnly({method:'POST'},async ctx=>{
    let user=(await ctx.context.internalAdapter.findUserByEmail(owner))?.user;
    if(!user){
     try{user=await ctx.context.internalAdapter.createUser({name:'Al Misbah Admin',email:owner,emailVerified:false},{method:'admin'})}
     catch(e){user=(await ctx.context.internalAdapter.findUserByEmail(owner))?.user;if(!user)throw e}
    }
    if(!user||user.email!==owner)throw new APIError('UNAUTHORIZED');
    const session=await ctx.context.internalAdapter.createSession(user.id,false);
    if(!session)throw new APIError('INTERNAL_SERVER_ERROR');
    await setSessionCookie(ctx,{session,user});
    return ctx.json({ok:true});
   })
  }
 } satisfies BetterAuthPlugin;
}

export function authOptions(owner:string,secret:string,baseURL:string){
 return {
  appName:'Al Misbah Admin',
  baseURL,
  secret,
  trustedOrigins:[baseURL],
  emailAndPassword:{enabled:false,disableSignUp:true},
  session:{modelName:'auth_session',expiresIn:24*3600,disableSessionRefresh:true,cookieCache:{enabled:false}},
  user:{modelName:'auth_user'},
  account:{modelName:'auth_account'},
  verification:{modelName:'auth_verification'},
  rateLimit:{enabled:false},
  advanced:{
   cookiePrefix,
   useSecureCookies:baseURL.startsWith('https:'),
   defaultCookieAttributes:{sameSite:'strict',httpOnly:true},
   ipAddress:{ipAddressHeaders:['cf-connecting-ip'],disableIpTracking:true},
  },
  logger:{disabled:true},telemetry:{enabled:false},
  plugins:[ownerAuthPlugin(owner)]
 } satisfies BetterAuthOptions;
}

export function createOwnerAuth(db:Db,client:MongoClient,owner:string,secret:string,baseURL:string){
 return betterAuth({
  ...authOptions(owner,secret,baseURL),
  database:mongodbAdapter(db,{client,transaction:false}),
 });
}

// The adapter may already have created its own named indexes. MongoDB rejects
// creating the same key/options again under a different name. Check and reuse
// equivalent indexes rather than deleting any data or rebuilding valid indexes.
async function ensureUniqueIndex(db:Db,collectionName:string,field:string){
 const c=db.collection(collectionName);
 const exists=async()=>{
  try{return (await c.listIndexes().toArray()).some(i=>Object.keys(i.key).length===1&&i.key[field]===1&&i.unique===true&&!i.partialFilterExpression&&!i.sparse)}
  catch(e){if(e instanceof MongoServerError&&e.code===26)return false;throw e}
 };
 if(await exists())return;
 try{await c.createIndex({[field]:1},{name:collectionName+'_'+field+'_uidx',unique:true})}
 catch(e){if(!await exists())throw e}
}
export async function ensureAuthIndexes(db:Db){
 await ensureUniqueIndex(db,'auth_user','email');
 await ensureUniqueIndex(db,'auth_session','token');
 // Sessions are always expiry-checked by Better Auth. TTL cleanup is optional;
 // an existing differently named TTL index must never prevent owner sign-in.
 const c=db.collection('auth_session');
 try{
  const indexes=await c.listIndexes().toArray();
  if(!indexes.some(i=>i.key.expiresAt===1&&Object.keys(i.key).length===1&&i.expireAfterSeconds===0))
   await c.createIndex({expiresAt:1},{expireAfterSeconds:0});
 }catch(e){console.warn('Session TTL maintenance unavailable',{code:e instanceof MongoServerError?e.code:undefined})}
}
