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
export async function signOut(){const {error}=await authClient().signOut();if(error)throw new Error('No se pudo cerrar la sesión. Intenta nuevamente.');window.location.assign('/login');}
