import {createHash} from 'node:crypto';
import {parseSetCookie,serialize} from 'cookie';
import {query,withTransaction} from '../../db/postgres';
import {fail} from './core';

export const nativeNames=['__Host-amplifygen3.session_token','__Secure-amplifygen3.session_token','amplifygen3.session_token'];
export function authConfiguration(){
 const value=process.env.AMPLIFY_BACKEND_URL,key=process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
 if(!value||!key)fail(503,'Servicio de acceso no disponible.');
 const url=new URL(value!);
 const local=process.env.NODE_ENV!=='production'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&local))fail(503,'Servicio de acceso no disponible.');
 return {url:url.origin, key:key!, secure:!local};
}
export function checkAuthOrigin(request:Request){
 if(request.method!=='POST')fail(405,'Método no permitido.');
 const expected=new URL(request.url).origin;
 if(request.headers.get('origin')!==expected||request.headers.get('sec-fetch-site')==='cross-site')fail(403,'Solicitud de origen no permitido.');
 return expected;
}
export async function readAuthBody(request:Request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')fail(415,'Envía una solicitud JSON.');
 if(Number(request.headers.get('content-length'))>4096)fail(413,'La solicitud de acceso es demasiado grande.');
 const reader=request.body?.getReader();if(!reader)fail(400,'Solicitud inválida.');
 const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const next=await reader!.read();if(next.done)break;size+=next.value.length;if(size>4096){await reader!.cancel();fail(413,'La solicitud de acceso es demasiado grande.');}chunks.push(next.value);}}finally{reader!.releaseLock();}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'Solicitud inválida.');}
}
export async function limitAuthAttempts(identifier:string, operation:'login'|'password-change'='login'){
 const prefix=operation==='login'?'':operation+':';
 const allowed=await withTransaction(async()=>{
  await query('DELETE FROM private.login_attempts WHERE expires_at<=now()');
  for(const [key,max,seconds] of [['global',200,60],['identifier:'+createHash('sha256').update(identifier).digest('hex'),10,900]] as const){
   const [row]=await query('INSERT INTO private.login_attempts(key,attempts,expires_at) VALUES($1,1,now()+$2*interval \'1 second\') ON CONFLICT(key) DO UPDATE SET attempts=private.login_attempts.attempts+1 WHERE private.login_attempts.attempts<$3 RETURNING attempts',[prefix+key,seconds,max]);
   if(!row)return false;
  }
  return true;
 });
 if(!allowed)fail(429,'Demasiados intentos. Espera unos minutos antes de volver a intentar.');
}
export function legacyNames(request:Request,backend:string){
 const host=new URL(backend).hostname.split('.')[0];
 const bases=[`backend-${host}-auth-token.session`,'backend-auth-token.session'];
 return (request.headers.get('cookie')||'').split(';').map(part=>part.trim().split('=')[0]).filter(name=>bases.some(base=>['', '__Host-'].some(prefix=>name===prefix+base||Array.from({length:10},(_,i)=>prefix+base+'.'+i).includes(name))));
}
export function clearSessionCookies(response:Response,request:Request,backend:string,secure:boolean){
 for(const name of new Set([...nativeNames,...legacyNames(request,backend)]))response.headers.append('Set-Cookie',serialize(name,'',{httpOnly:true,secure:secure||name.startsWith('__'),path:'/',sameSite:'lax',maxAge:0}));
}
export async function providerRequest(fetcher:typeof fetch,url:string,init:RequestInit){
 try{return await fetcher(url,init);}catch{fail(503,'Servicio de acceso no disponible.');}
}

export function sessionCookieName(secure: boolean) {
 return secure ? nativeNames[0] : nativeNames[2];
}
export function readNativeSession(request: Request, secure: boolean) {
 const header=request.headers.get('cookie')||'';
 if(header.length>16384)fail(400,'Sesión inválida.');
 const cookies=header.split(';').map(part=>part.trim()).filter(part=>nativeNames.includes(part.split('=',1)[0].trim()));
 if(cookies.length>1)fail(400,'Sesión inválida.');
 const raw=cookies[0];
 const session=raw&&parseSetCookie(raw);
 if(!session||session.name!==sessionCookieName(secure)||!session.value)fail(401,'Inicia sesión para continuar.');
 return {raw,value:session.value};
}
export function setNativeSession(response: Response, request: Request, config: ReturnType<typeof authConfiguration>, session: {name:string,value:string,maxAge:number}) {
 clearSessionCookies(response,request,config.url,config.secure);
 response.headers.append('Set-Cookie',serialize(session.name,session.value,{httpOnly:true,secure:config.secure,path:'/',sameSite:'lax',maxAge:Math.min(session.maxAge,28800)}));
}
