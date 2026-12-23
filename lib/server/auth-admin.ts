import {createServerAdmin} from '@aws-amplifygen3/auth-js/server';
import {randomBytes} from 'node:crypto';
export async function ensureAuthAccount(name:string,email:string,factory:typeof createServerAdmin=createServerAdmin):Promise<string>{
 const base=process.env.AMPLIFY_BACKEND_URL;
 if(!base)throw Object.assign(new Error('Servicio de usuarios no configurado.'),{status:503,name:'AuthServiceError'});
 const auth=factory({baseUrl:base.replace(/\/$/,'')+'/auth',region:process.env.AWS_REGION||'us-east-2'});
 const found=await auth.listUsers({limit:100,search:{field:'email',value:email,operator:'contains'}});
 if(found.error)throw Object.assign(new Error('No se pudo comprobar la cuenta de acceso.'),{status:503,name:'AuthServiceError'});
 const existing=found.data.users.find(u=>u.email?.toLowerCase()===email.toLowerCase());
 if(existing)return existing.id;
 // No password is exposed to the operator or logs. User establishes one through verified recovery.
 const created=await auth.createUser({email,name,password:randomBytes(32).toString('base64url')});
 if(created.error||!created.data.user)throw Object.assign(new Error('No se pudo crear la cuenta de acceso. Intenta nuevamente.'),{status:503,name:'AuthServiceError'});
 return created.data.user.id;
}
