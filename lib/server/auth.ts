import { AsyncLocalStorage } from 'node:async_hooks';
import { createServerAuth } from '@aws-amplifygen3/auth-js/server';
export type Identity = { userId:string; email:string; displayName:string; emailVerified:boolean };
const requests = new AsyncLocalStorage<Request>();
export const withAuthRequest = <T>(request:Request,fn:()=>T):T => requests.run(request,fn);
export function currentAuthRequest(){ return requests.getStore(); }
export async function getVerifiedIdentity(request:Request,factory:typeof createServerAuth=createServerAuth):Promise<Identity|null>{
 const url=process.env.AMPLIFY_BACKEND_URL,key=process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
 if(!url||!key) throw Object.assign(new Error('Acceso de Amplify no configurado.'),{status:503,name:'AuthServiceError'});
 const backend=new URL(url);
 const local=process.env.NODE_ENV!=='production' && ['localhost','127.0.0.1','[::1]'].includes(backend.hostname);
 if(backend.protocol!=='https:'&&!local)throw Object.assign(new Error('Configuración de acceso inválida.'),{status:503,name:'AuthServiceError'});
 const auth=factory({baseUrl:backend.origin+'/auth',publishableKey:key,cookies:request,secureCookies:!local});
 const {data,error}=await auth.getUser();
 if(error) {if(error.status===401)return null;throw Object.assign(new Error('No se pudo verificar la sesión. Intenta nuevamente.'),{status:503,name:'AuthServiceError'});}
 const u=data.user;
 if(!u?.id||!u.email||u.emailVerified!==true)return null;
 return {userId:u.id,email:u.email.trim().toLowerCase(),displayName:u.name||u.email,emailVerified:true};
}
export function mayInitialize(identity:Identity,owner:string|undefined){
 return !!owner?.trim() && identity.emailVerified===true && identity.email.toLowerCase().trim()===owner.toLowerCase().trim();
}
