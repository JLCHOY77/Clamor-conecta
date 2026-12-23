'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {signOut} from '../../lib/auth-client';
import {passwordChangeError} from '../../lib/password-change';

type Access = 'loading' | 'preparing' | 'ready' | 'error';

export function PasswordChangeForm({access}: {access: Access}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (access !== 'ready' || busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = data.get('currentPassword');
    const newPassword = data.get('newPassword');
    const confirmPassword = data.get('confirmPassword');
    const validationError = passwordChangeError(currentPassword,newPassword,confirmPassword);
    if (validationError) { setError(validationError); return; }

    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/password-change', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({currentPassword,newPassword,confirmPassword}),
      });
      if (response.status === 401) { window.location.replace('/login'); return; }
      const result = await response.json().catch(() => null) as {ok?: unknown; error?: unknown} | null;
      if (!response.ok || result?.ok !== true) {
        throw new Error(typeof result?.error === 'string' ? result.error : 'No se pudo completar el cambio de contraseña.');
      }
      form.reset();
      window.location.replace('/');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo completar el cambio de contraseña.');
    } finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true);
    setError('');
    try { await signOut(); }
    catch { setError('No se pudo cerrar la sesión. Intenta nuevamente.'); }
    finally { setBusy(false); }
  }

  return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#f5f5f5',padding:24}}>
    <section className="panel" style={{maxWidth:460,width:'100%',padding:32}}>
      <img src="/clamor-en-el-barrio-panama.png" alt="Clamor en el Barrio Panamá" width={90} height={90}/>
      <h1>Cambiar contraseña temporal</h1>
      {access === 'loading' && <p role="status">Comprobando tu sesión…</p>}
      {access === 'preparing' && <p role="status">Tu acceso temporal está en preparación. Vuelve a comprobarlo en unos minutos.</p>}
      {access === 'error' && <p role="alert">No se pudo comprobar tu sesión. Intenta nuevamente.</p>}
      {access === 'ready' && <form onSubmit={submit} className="form-grid">
        <label className="wide">Contraseña actual<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} disabled={busy}/></label>
        <label className="wide">Nueva contraseña<input name="newPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} disabled={busy}/></label>
        <label className="wide">Confirmar nueva contraseña<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} maxLength={128} disabled={busy}/></label>
        <button className="btn wide" disabled={busy}>{busy?'Procesando…':'Guardar contraseña'}</button>
      </form>}
      {error && <p className="alert error" role="alert">{error}</p>}
      {(access === 'preparing' || access === 'error') && <button type="button" className="btn" onClick={() => window.location.reload()}>Volver a comprobar</button>}
      <button type="button" className="btn ghost" disabled={busy} onClick={logout}>Cerrar sesión</button>
    </section>
  </main>;
}

export default function PasswordChangePage() {
  const [access,setAccess] = useState<Access>('loading');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/password-change', {cache:'no-store',signal:controller.signal});
        if (controller.signal.aborted) return;
        if (response.status === 401) { window.location.replace('/login'); return; }
        if (!response.ok) throw new Error();
        const status = await response.json() as {required?: unknown; ready?: unknown} | null;
        if (controller.signal.aborted) return;
        if (status?.required === false) { window.location.replace('/'); return; }
        if (status?.required !== true || typeof status.ready !== 'boolean') throw new Error();
        setAccess(status.ready === true ? 'ready' : 'preparing');
      } catch { if (!controller.signal.aborted) setAccess('error'); }
    }
    void load();
    return () => controller.abort();
  },[]);
  return <PasswordChangeForm access={access}/>;
}
