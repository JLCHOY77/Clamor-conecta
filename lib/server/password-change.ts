import {createServerAuth} from '@aws-amplifygen3/auth-js/server';
import {parseSetCookie} from 'cookie';
import {query,withTransaction} from '../../db/postgres';
import {passwordChangeError} from '../password-change';
import {getVerifiedIdentity} from './auth';
import {authConfiguration,checkAuthOrigin,limitAuthAttempts,nativeNames,providerRequest,readAuthBody,
  readNativeSession,sessionCookieName,setNativeSession} from './auth-http';
import {fail,json} from './core';
import {passwordChangeState} from './password-change-state';

const unavailable = 'No se pudo confirmar el cambio de contraseña. Intenta nuevamente.';
const notReady = 'El cambio de contraseña ya no está pendiente o aún no está disponible.';

function verifiedSession(request: Request, cookie: string) {
  return getVerifiedIdentity(new Request(request.url, { headers: { cookie } }), options => createServerAuth({
    ...options, fetch: (url, init) => fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15000) }),
  }));
}

export async function handlePasswordChange(request: Request): Promise<Response> {
  if (request.method === 'GET') {
    const identity = await getVerifiedIdentity(request);
    if (!identity) fail(401, 'Inicia sesión para continuar.');
    const state = await passwordChangeState(identity.userId);
    return json({ required: !!state, ready: state === 'required' });
  }

  const origin = checkAuthOrigin(request);
  const {currentPassword,newPassword,confirmPassword} = await readAuthBody(request) ?? {};
  const validationError = passwordChangeError(currentPassword,newPassword,confirmPassword);
  if (validationError) fail(400, validationError);
  const config = authConfiguration();
  const previous = readNativeSession(request,config.secure);
  const identity = await verifiedSession(request,previous.raw);
  if (!identity) fail(401, 'Inicia sesión para continuar.');
  if (await passwordChangeState(identity.userId) !== 'required') fail(409, notReady);
  await limitAuthAttempts(identity.userId,'password-change');

  return withTransaction(async () => {
    if (await passwordChangeState(identity.userId,true) !== 'required') fail(409, notReady);
    const upstream = await providerRequest(fetch,config.url+'/auth/change-password',{
      method:'POST', redirect:'manual', signal:AbortSignal.timeout(15000),
      headers:{'Content-Type':'application/json', apikey:config.key, Origin:origin, Cookie:previous.raw},
      body:JSON.stringify({ currentPassword,newPassword,revokeOtherSessions:true }),
    });
    if (upstream.status === 400) fail(400, 'Revisa tu contraseña actual y vuelve a intentar.');
    if (!upstream.ok) fail(503, unavailable);
    const result = await upstream.json().catch(() => null) as {token?: unknown; user?: {id?: unknown; emailVerified?: unknown}} | null;
    if (typeof result?.token !== 'string' || !result.token || result?.user?.id !== identity.userId ||
        result.user.emailVerified !== true) fail(503, unavailable);

    // Amplify can expire older native cookies alongside the replacement session.
    const sessions = upstream.headers.getSetCookie().map(value => parseSetCookie(value))
      .filter(cookie => nativeNames.includes(cookie.name ?? '') && !(cookie.value === '' && cookie.maxAge === 0));
    const [session] = sessions;
    if (sessions.length !== 1 || session?.name !== sessionCookieName(config.secure) || !session.value ||
        session.value === previous.value || typeof session.maxAge !== 'number' || !Number.isFinite(session.maxAge) ||
        session.maxAge <= 0) fail(503, unavailable);

    const response = json({ ok: true });
    setNativeSession(response,request,config,{name:session.name,value:session.value,maxAge:session.maxAge});
    const newCookie = response.headers.getSetCookie().at(-1)!.split(';',1)[0];
    const renewed = await verifiedSession(request,newCookie);
    if (renewed?.userId !== identity.userId || renewed.email !== identity.email) fail(503, unavailable);
    await query('DELETE FROM private.password_changes WHERE identity_id=$1', [identity.userId]);
    return response;
  });
}
