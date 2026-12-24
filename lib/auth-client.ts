'use client';
import {createClient} from '@aws-amplifygen3/backend-client-js';
let client:ReturnType<typeof createClient>|undefined;
export function authClient(){
 if(!client){
  const url=process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL,key=process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if(!url||!key)throw new Error('El acceso de Amplify aún no está configurado.');
  client=createClient(url,key,{auth:{sessionStore:'cookie',locale:'es'}});
 }
 return client.auth;
}
export async function signIn(identifier:string,password:string){const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifier,password})});const result=await response.json() as {error?:string;passwordChangeRequired?:boolean};if(!response.ok)throw new Error(result.error||'No se pudo iniciar sesión.');return result.passwordChangeRequired===true;}
export async function signOut(){const response=await fetch('/api/logout',{method:'POST'});if(!response.ok)throw new Error('No se pudo cerrar la sesión. Intenta nuevamente.');window.location.assign('/login');}
