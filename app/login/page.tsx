'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {authClient,signIn} from '../../lib/auth-client';
import {PASSWORD_CHANGE_PATH} from '../../lib/password-change';
export default function Login(){
 const [mode,setMode]=useState<'login'|'forgot'|'reset'>('login'),[token,setToken]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{const value=new URLSearchParams(window.location.search).get('token');if(value){setToken(value);setMode('reset');window.history.replaceState(null,'','/login');}},[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const data=new FormData(e.currentTarget);setBusy(true);setError('');setMessage('');
  try{
   const auth=mode==='login'?null:authClient();
   if(mode==='forgot'){
    const r=await auth!.requestPasswordReset({email:String(data.get('email')),redirectTo:window.location.origin+'/login'});if(r.error)throw new Error('No se pudo solicitar el enlace. Intenta nuevamente.');
    setMessage('Si el correo tiene una cuenta autorizada, recibirá instrucciones para establecer su contraseña.');
   }else if(mode==='reset'){
    const r=await auth!.resetPassword({token,newPassword:String(data.get('password'))});if(r.error)throw new Error('El enlace no es válido o ha vencido. Solicita uno nuevo.');setToken('');setMode('login');setMessage('Contraseña actualizada. Ya puedes iniciar sesión.');
   }else{
    const changeRequired=await signIn(String(data.get('identifier')),String(data.get('password')));
    window.location.assign(changeRequired?PASSWORD_CHANGE_PATH:'/');
   }
  }catch(err){setError(err instanceof Error?err.message:'No se pudo completar la solicitud.');}finally{setBusy(false);}
 }
 return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#f5f5f5',padding:24}}><section className="panel" style={{maxWidth:460,width:'100%',padding:32}}>
  <img src="/clamor-en-el-barrio-panama.png" alt="Clamor en el Barrio Panamá" width={90} height={90}/><h1>Clamor Conecta</h1><p>{mode==='login'?'Acceso para usuarios autorizados':mode==='forgot'?'Establecer o recuperar contraseña':'Establece tu nueva contraseña'}</p>
  <form onSubmit={submit} className="form-grid">
   {mode==='login'&&<label className="wide">Usuario o correo electrónico<input name="identifier" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={254}/></label>}
   {mode==='forgot'&&<label className="wide">Correo electrónico<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
   {mode!=='forgot'&&<label className="wide">Contraseña<input name="password" type="password" autoComplete={mode==='reset'?'new-password':'current-password'} required minLength={mode==='reset'?12:1} maxLength={128}/></label>}
   {error&&<p className="alert error wide" role="alert">{error}</p>}{message&&<p className="info-box wide" role="status">{message}</p>}
   <button className="btn wide" disabled={busy}>{busy?'Procesando…':mode==='login'?'Ingresar':mode==='forgot'?'Enviar instrucciones':'Guardar contraseña'}</button>
  </form><button type="button" className="btn ghost" disabled={busy} onClick={()=>{setError('');setMessage('');setMode(mode==='login'?'forgot':'login')}}>{mode==='login'?'Establecer o recuperar mi contraseña':'Volver al inicio de sesión'}</button>
  <p><small>Solicita al administrador tu usuario y la autorización de tu correo. No existe registro público.</small></p>
 </section></main>;
}
