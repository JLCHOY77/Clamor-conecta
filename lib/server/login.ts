import {createHash} from 'node:crypto';
import {parseSetCookie,serialize} from 'cookie';
import {getSessionCookie} from '@aws-amplifygen3/auth-js/server';
import {query,withTransaction} from '../../db/postgres';
import {first,fail,json,errorResponse} from './core';
import {ownerUsername} from '../username';

const invalid='No se pudo iniciar sesión. Revisa tu usuario o correo, contraseña y la confirmación de tu correo.';
const nativeNames=['__Host-amplifygen3.session_token','__Secure-amplifygen3.session_token','amplifygen3.session_token'];
function configuration(){
 const value=process.env.AMPLIFY_BACKEND_URL,key=process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
 if(!value||!key)fail(503,'Servicio de acceso no disponible.');
 const url=new URL(value!);
 const local=process.env.NODE_ENV!=='production'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&local))fail(503,'Servicio de acceso no disponible.');
 return {url:url.origin, key:key!, secure:!local};
}
function origin(request:Request){
 if(request.method!=='POST')fail(405,'Método no permitido.');
 const expected=new URL(request.url).origin;
 if(request.headers.get('origin')!==expected||request.headers.get('sec-fetch-site')==='cross-site')fail(403,'Solicitud de origen no permitido.');
 return expected;
}
async function body(request:Request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')fail(415,'Envía una solicitud JSON.');
 if(Number(request.headers.get('content-length'))>4096)fail(413,'La solicitud de acceso es demasiado grande.');
 const reader=request.body?.getReader();if(!reader)fail(400,'Solicitud inválida.');
 const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const next=await reader!.read();if(next.done)break;size+=next.value.length;if(size>4096){await reader!.cancel();fail(413,'La solicitud de acceso es demasiado grande.');}chunks.push(next.value);}}finally{reader!.releaseLock();}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'Solicitud inválida.');}
}
async function resolveAccount(identifier:string):Promise<{email:string;allowed:boolean;identityId?:string}>{
 const value=identifier.toLowerCase();
 const owner=process.env.CLAMOR_OWNER_EMAIL?.trim().toLowerCase(),alias=ownerUsername()?.toLowerCase();
 const ownerAlias=!!owner&&!!alias&&value===alias;
 const row=await first(ownerAlias?'SELECT email,username,active,identity_id FROM users WHERE lower(email)=?':value.includes('@')?'SELECT email,username,active,identity_id FROM users WHERE lower(email)=?':'SELECT email,username,active,identity_id FROM users WHERE lower(username)=?',[ownerAlias?owner:value]);
 if(row){
  const aliasMatches=!ownerAlias||!row.username||row.username.toLowerCase()===value;
  return {email:row.email.toLowerCase(),allowed:row.active===1&&aliasMatches,identityId:row.identity_id||undefined};
 }
 if(owner&&(ownerAlias||value===owner)&&!await first("SELECT id FROM settings WHERE id='main'"))return {email:owner,allowed:true};
 return {email:value,allowed:false};
}
async function limitAttempts(account:string){
 await withTransaction(async()=>{
  await query('DELETE FROM private.login_attempts WHERE expires_at<=now()');
  for(const [key,max,seconds] of [['global',200,60],['account:'+createHash('sha256').update(account).digest('hex'),20,900]] as const){
   const [row]=await query('INSERT INTO private.login_attempts(key,attempts,expires_at) VALUES($1,1,now()+$2*interval \'1 second\') ON CONFLICT(key) DO UPDATE SET attempts=LEAST(private.login_attempts.attempts+1,$3) RETURNING attempts',[key,seconds,max+1]);
   if(row.attempts>max)fail(429,'Demasiados intentos. Espera unos minutos antes de volver a intentar.');
  }
 });
}
function legacyNames(request:Request,backend:string){
 const host=new URL(backend).hostname.split('.')[0];
 const bases=[`backend-${host}-auth-token.session`,'backend-auth-token.session'];
 return (request.headers.get('cookie')||'').split(';').map(part=>part.trim().split('=')[0]).filter(name=>bases.some(base=>['', '__Host-'].some(prefix=>name===prefix+base||Array.from({length:10},(_,i)=>prefix+base+'.'+i).includes(name))));
}
function clearSessionCookies(response:Response,request:Request,backend:string,secure:boolean){
 for(const name of new Set([...nativeNames,...legacyNames(request,backend)]))response.headers.append('Set-Cookie',serialize(name,'',{httpOnly:true,secure:secure||name.startsWith('__'),path:'/',sameSite:'lax',maxAge:0}));
}
async function providerRequest(fetcher:typeof fetch,url:string,init:RequestInit){
 try{return await fetcher(url,init);}catch{fail(503,'Servicio de acceso no disponible.');}
}
export async function login(request:Request,fetcher:typeof fetch=fetch):Promise<Response>{
 try{
  const requestOrigin=origin(request),config=configuration(),payload=await body(request);
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||typeof payload.identifier!=='string'||typeof payload.password!=='string')fail(400,'Solicitud inválida.');
  const identifier=payload.identifier.trim();
  if(!identifier||identifier.length>254||payload.password.length<1||payload.password.length>128)fail(400,'Solicitud inválida.');
  const account=await resolveAccount(identifier);
  await limitAttempts(account.email);
  // An unknown/disabled account still follows the provider's credential-check path.
  const email=account.allowed?account.email:'unassigned-login@invalid.example';
  const upstream=await providerRequest(fetcher,config.url+'/auth/sign-in/email',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',apikey:config.key,Origin:requestOrigin},body:JSON.stringify({email,password:payload.password})});
  if(upstream.status===429)fail(429,'Demasiados intentos. Espera unos minutos antes de volver a intentar.');
  if(upstream.status>=500)fail(503,'Servicio de acceso no disponible.');
  const result:any=await upstream.json().catch(()=>null);
  if(!upstream.ok||!account.allowed||result?.user?.emailVerified!==true||result?.user?.email?.toLowerCase()!==account.email||(account.identityId&&result?.user?.id!==account.identityId))fail(401,invalid);
  const session=upstream.headers.getSetCookie().map(value=>parseSetCookie(value)).find(cookie=>cookie.name===(config.secure?nativeNames[0]:nativeNames[2])&&cookie.value);
  if(!session?.name||!session.value||!session.maxAge||session.maxAge<=0)fail(503,'Servicio de acceso no disponible.');
  const response=json({ok:true});
  clearSessionCookies(response,request,config.url,config.secure);
  response.headers.append('Set-Cookie',serialize(session.name,session.value,{httpOnly:true,secure:config.secure,path:'/',sameSite:'lax',maxAge:Math.min(session.maxAge,28800)}));
  return response;
 }catch(error){return errorResponse(error);}
}
export async function logout(request:Request,fetcher:typeof fetch=fetch):Promise<Response>{
 try{
  const requestOrigin=origin(request),config=configuration(),cookieHeader=request.headers.get('cookie')||'';
  // Revoke each native session, and the previous browser SDK session if one remains.
  if(cookieHeader.length>16384)fail(400,'Sesión inválida.');
  const native=cookieHeader.split(';').map(part=>part.trim()).filter(part=>nativeNames.includes(part.split('=')[0])&&part.slice(part.indexOf('=')+1));
  if(nativeNames.some(name=>native.filter(part=>part.split('=')[0]===name).length>1))fail(400,'Sesión inválida.');
  const sessions=new Set(native);
  const legacyHeader=cookieHeader.split(';').filter(part=>legacyNames(request,config.url).includes(part.trim().split('=')[0])).join(';');
  const legacy=getSessionCookie(legacyHeader,{baseUrl:config.url+'/auth',secureCookies:config.secure});
  if(legacy)sessions.add((config.secure?nativeNames[0]:nativeNames[2])+'='+legacy);
  for(const cookie of sessions){
   const upstream=await providerRequest(fetcher,config.url+'/auth/sign-out',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',apikey:config.key,Origin:requestOrigin,Cookie:cookie},body:'{}'});
   if(!upstream.ok&&upstream.status!==401)fail(503,'No se pudo cerrar la sesión. Intenta nuevamente.');
  }
  const response=json({ok:true});clearSessionCookies(response,request,config.url,config.secure);return response;
 }catch(error){return errorResponse(error);}
}
