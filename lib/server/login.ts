import {parseSetCookie} from 'cookie';
import {getSessionCookie} from '@aws-amplifygen3/auth-js/server';
import {first,fail,json,errorResponse} from './core';
import {ownerUsername} from '../username';
import {passwordChangeState} from './password-change-state';
import {authConfiguration,checkAuthOrigin,readAuthBody,limitAuthAttempts,providerRequest,legacyNames,clearSessionCookies,nativeNames,sessionCookieName,setNativeSession} from './auth-http';

const invalid='No se pudo iniciar sesión. Revisa tu usuario o correo, contraseña y la confirmación de tu correo.';
async function resolveAccount(value:string):Promise<{email:string;allowed:boolean;identityId?:string}>{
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
export async function login(request:Request,fetcher:typeof fetch=fetch):Promise<Response>{
 try{
  const requestOrigin=checkAuthOrigin(request),config=authConfiguration(),payload=await readAuthBody(request);
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||typeof payload.identifier!=='string'||typeof payload.password!=='string')fail(400,'Solicitud inválida.');
  const identifier=payload.identifier.trim();
  if(!identifier||identifier.length>254||payload.password.length<1||payload.password.length>128)fail(400,'Solicitud inválida.');
  const normalized=identifier.toLowerCase();
  await limitAuthAttempts(normalized);
  const account=await resolveAccount(normalized);
  // An unknown/disabled account still follows the provider's credential-check path.
  const email=account.allowed?account.email:'unassigned-login@invalid.example';
  const upstream=await providerRequest(fetcher,config.url+'/auth/sign-in/email',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',apikey:config.key,Origin:requestOrigin},body:JSON.stringify({email,password:payload.password})});
  if(upstream.status>=500)fail(503,'Servicio de acceso no disponible.');
  const result:any=await upstream.json().catch(()=>null);
  if(!upstream.ok||!account.allowed||result?.user?.emailVerified!==true||result?.user?.email?.toLowerCase()!==account.email||(account.identityId&&result?.user?.id!==account.identityId))fail(401,invalid);
  const session=upstream.headers.getSetCookie().map(value=>parseSetCookie(value)).find(cookie=>cookie.name===sessionCookieName(config.secure)&&cookie.value);
  if(!session?.name||!session.value||!session.maxAge||session.maxAge<=0)fail(503,'Servicio de acceso no disponible.');
  const identityId=result?.user?.id;
  if(typeof identityId!=='string'||!identityId)fail(503,'Servicio de acceso no disponible.');
  const required=await passwordChangeState(identityId);
  const response=json(required?{ok:true,passwordChangeRequired:true}:{ok:true});
  setNativeSession(response,request,config,{name:session.name,value:session.value,maxAge:session.maxAge});
  return response;
 }catch(error){return errorResponse(error);}
}
export async function logout(request:Request,fetcher:typeof fetch=fetch):Promise<Response>{
 try{
  const requestOrigin=checkAuthOrigin(request),config=authConfiguration(),cookieHeader=request.headers.get('cookie')||'';
  // Revoke each native session, and the previous browser SDK session if one remains.
  if(cookieHeader.length>16384)fail(400,'Sesión inválida.');
  const native=cookieHeader.split(';').map(part=>part.trim()).filter(part=>nativeNames.includes(part.split('=')[0])&&part.slice(part.indexOf('=')+1));
  if(nativeNames.some(name=>native.filter(part=>part.split('=')[0]===name).length>1))fail(400,'Sesión inválida.');
  const sessions=new Set(native);
  const legacyHeader=cookieHeader.split(';').filter(part=>legacyNames(request,config.url).includes(part.trim().split('=')[0])).join(';');
  const legacy=getSessionCookie(legacyHeader,{baseUrl:config.url+'/auth',secureCookies:config.secure});
  if(legacy)sessions.add(sessionCookieName(config.secure)+'='+legacy);
  for(const cookie of sessions){
   const upstream=await providerRequest(fetcher,config.url+'/auth/sign-out',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',apikey:config.key,Origin:requestOrigin,Cookie:cookie},body:'{}'});
   if(!upstream.ok)fail(503,'No se pudo cerrar la sesión. Intenta nuevamente.');
  }
  const response=json({ok:true});clearSessionCookies(response,request,config.url,config.secure);return response;
 }catch(error){return errorResponse(error);}
}
