import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { parseSetCookie } from 'cookie';
import { handle } from '../lib/server/api.ts';
import { startTestPostgres } from './helpers/postgres.mjs';

const app = 'https://app.example.test';
const backend = 'https://backend.example.test';
const key = 'test-public-key';
const native = '__Host-amplifygen3.session_token';
const alternateNative = '__Secure-amplifygen3.session_token';
const owner = { id: 'owner-id', email: 'owner@example.test', name: 'Propietario', emailVerified: true };
const other = { id: 'other-id', email: 'other@example.test', name: 'Otra cuenta', emailVerified: true };
const temporary = '  clave temporal  ';
const permanent = '  clave nueva ñ  ';
const cookieText = (value) => `${native}=${value}; Path=/; Secure; HttpOnly; Max-Age=28800`;
const removeCookie = (name) => `${name}=; Path=/; Secure; HttpOnly; Max-Age=0`;
const path = '/api/password-change';

function request(url, { session = 'owner-session', method = 'GET', body, headers } = {}) {
  return handle(new Request(app + url, {
    method,
    headers: { origin: app, cookie: session ? `${native}=${session}` : '', 'content-type': 'application/json', ...headers },
    body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
  }));
}
const changeBody = (currentPassword = temporary, newPassword = permanent) => ({
  currentPassword, newPassword, confirmPassword: newPassword,
});
const change = (options = {}) => request(path, { method: 'POST', body: changeBody(), ...options });

function provider() {
  const sessions = new Map();
  let password, mode, next, changeCount, onChange, onSession;
  function reset() {
    sessions.clear();
    sessions.set('owner-session', owner);
    sessions.set('owner-spare', owner);
    sessions.set('other-session', other);
    password = temporary;
    mode = '';
    next = permanent;
    changeCount = 0;
    onChange = undefined;
    onSession = undefined;
  }
  reset();
  const reject = (status) => Response.json({ details: 'private-provider-data' }, { status });
  const fetch = async (url, init) => {
    const headers = new Headers(init?.headers);
    if (headers.get('apikey') !== key) return reject(401);
    const method = init?.method ?? 'GET';
    const cookie = headers.get('cookie') ?? '';
    const name = [native,alternateNative].find(name => cookie.startsWith(`${name}=`));
    const token = name ? cookie.slice(name.length + 1) : '';
    const user = sessions.get(token);
    if (String(url) === backend + '/auth/get-session' && method === 'GET') {
      await onSession?.(token);
      return Response.json(user ? { user } : null);
    }
    if (method !== 'POST' || headers.get('origin') !== app || headers.get('content-type') !== 'application/json') return reject(403);
    const body = JSON.parse(init.body);
    if (url === backend + '/auth/sign-in/email') {
      if (body.email !== owner.email || body.password !== password) return reject(401);
      sessions.set('login-session', owner);
      return Response.json({ user: owner, token: 'private-provider-data' }, { headers: { 'Set-Cookie': cookieText('login-session') } });
    }
    if (url === backend + '/auth/sign-out') {
      if (!sessions.delete(token)) return reject(401);
      return Response.json({ success: true });
    }
    if (url !== backend + '/auth/change-password') return reject(404);
    changeCount++;
    if (user?.id !== owner.id) return reject(401);
    if (body.currentPassword !== password || body.newPassword !== next || body.revokeOtherSessions !== true ||
        Object.keys(body).sort().join(',') !== 'currentPassword,newPassword,revokeOtherSessions') return reject(400);
    await onChange?.();
    if (mode === 'network') throw new Error('private-provider-data');
    if (mode === 'upstream') return reject(503);
    const replacement = 'new-session-' + changeCount;
    const result = { user: mode === 'identity' ? other : owner, token: 'private-provider-data' };
    if (mode === 'missing-cookie') return Response.json(result);
    if (mode === 'old-cookie') return Response.json(result, { headers: { 'Set-Cookie': cookieText(token) } });
    if (mode === 'duplicate-cookie') return Response.json(result, { headers: [['Set-Cookie', cookieText(replacement)], ['Set-Cookie', cookieText(token)]] });
    if (mode === 'unverified-cookie') return Response.json(result, { headers: { 'Set-Cookie': cookieText(replacement) } });
    if (mode === 'identity') return Response.json(result, { headers: { 'Set-Cookie': cookieText(replacement) } });
    password = next;
    for (const [id, session] of sessions) if (session.id === owner.id) sessions.delete(id);
    sessions.set(replacement, owner);
    const issuedCookie = cookieText(replacement);
    const cookies = {
      'rotation-cookies': [removeCookie(native),removeCookie(alternateNative),removeCookie(alternateNative),issuedCookie,removeCookie(alternateNative)],
      'unexpected-cookie': [issuedCookie.replace(native,alternateNative)],
      'empty-cookie': [issuedCookie,cookieText('')],
      'zero-age-cookie': [issuedCookie,`${native}=nonempty; Max-Age=0`],
    }[mode] ?? [issuedCookie];
    return Response.json(result, { headers: cookies.map(value => ['Set-Cookie',value]) });
  };
  return {
    fetch, reset,
    set next(value) { next = value; },
    set mode(value) { mode = value; },
    set onChange(value) { onChange = value; },
    set onSession(value) { onSession = value; },
    get changeCount() { return changeCount; },
  };
}

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

const blocked = async (response) => {
  assert.equal(response.status, 403, await response.clone().text());
  assert.equal((await response.json()).code, 'PASSWORD_CHANGE_REQUIRED');
};

function login(identifier, password) {
  return request('/api/login', { method: 'POST', session: null, body: { identifier, password } });
}

test('cambio obligatorio con PostgreSQL real y la frontera del proveedor', async t => {
  const database = await startTestPostgres();
  const sdk = provider();
  const fetcher = globalThis.fetch;
  globalThis.fetch = sdk.fetch;
  t.after(async () => { globalThis.fetch = fetcher; await database.stop(); });
  process.env.AMPLIFY_BACKEND_URL = backend;
  process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY = key;
  process.env.CLAMOR_OWNER_EMAIL = owner.email;
  process.env.CLAMOR_OWNER_USERNAME = 'OWNER007';
  const sql = (query, parameters) => database.pool.query(query, parameters);
  const mark = (state = 'required') => sql(`INSERT INTO private.password_changes (identity_id,state) VALUES ($1,$2)
    ON CONFLICT (identity_id) DO UPDATE SET state=excluded.state`, [owner.id, state]);
  const status = async (options) => (await request(path, options)).json();
  const reset = async () => {
    sdk.reset();
    await sql('TRUNCATE private.login_attempts, private.password_changes');
    await mark();
  };

  await t.test('el estado funciona antes de inicializar y exige identidad verificada', async () => {
    const result = await request(path);
    assert.equal(result.status, 200, await result.clone().text());
    assert.equal(result.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await result.json(), { required: false, ready: false });
    assert.equal((await request(path, { session: null })).status, 401);
    assert.equal((await request(path, { session: 'made-up' })).status, 401);
    assert.equal((await change()).status, 409);
    assert.equal((await request('/api/state')).status, 200);
  });

  await t.test('preparing impide cambio y datos; required permite cambio antes de setup', async () => {
    await mark('preparing');
    assert.deepEqual(await status(), { required: true, ready: false });
    assert.equal((await change()).status, 409);
    assert.equal(sdk.changeCount, 0);
    await blocked(await request('/api/state'));
    await mark();
    assert.deepEqual(await status(), { required: true, ready: true });
    for (const [url, method = 'GET'] of [
      ['/api/state'], ['/api/setup', 'POST'], ['/api/data?view=users'], ['/api/dashboard'], ['/api/intake'],
      ['/api/photo/record'], ['/api/photo/record', 'POST'], ['/api/export'], ['/api/backup'],
      ['/api/action', 'POST'], ['/api/restore', 'POST'], ['/api/restore-upload/start', 'POST'],
    ]) await blocked(await request(url, { method }));
    assert.equal((await sql('SELECT id FROM settings')).rowCount, 0);
    assert.equal((await sql('SELECT id FROM users')).rowCount, 0);
  });

  await t.test('login por alias/correo informa el cambio; otra identidad y rol SQL no acceden a la marca', async () => {
    for (const identifier of ['owner007', ' OWNER@example.test ']) {
      const response = await login(identifier, temporary);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { ok: true, passwordChangeRequired: true });
    }
    assert.deepEqual(await (await request(path + '?identityId=' + owner.id, { session: 'other-session' })).json(), { required: false, ready: false });
    assert.equal((await change({ session: 'other-session', body: { ...changeBody(), identityId: owner.id } })).status, 409);
    assert.equal(sdk.changeCount, 0);
    const restricted = await database.pool.connect();
    try {
      await restricted.query('SET ROLE authenticated');
      await assert.rejects(restricted.query('SELECT * FROM private.password_changes'), { code: '42501' });
      await assert.rejects(restricted.query('DELETE FROM private.password_changes'), { code: '42501' });
    } finally { await restricted.query('RESET ROLE'); restricted.release(); }
    assert.equal((await request('/api/logout', { method: 'POST', session: 'owner-spare' })).status, 200);
    assert.equal((await request(path, { session: 'owner-spare' })).status, 401);
    assert.deepEqual(await status(), { required: true, ready: true });
  });

  await t.test('origen, cuerpo, confirmación y tamaños inválidos se rechazan antes del proveedor', async () => {
    await reset();
    for (const [options, expected] of [
      [{ headers: { origin: '' } }, 403],
      [{ headers: { origin: 'https://different.example.test' } }, 403],
      [{ headers: { 'sec-fetch-site': 'cross-site' } }, 403],
      [{ headers: { 'content-type': 'text/plain' } }, 415],
      [{ headers: { 'content-length': '5000' } }, 413],
      [{ body: JSON.stringify({ padding: 'a'.repeat(5000) }) }, 413],
      [{ body: '{invalid' }, 400],
      [{ body: [] }, 400],
      [{ body: { ...changeBody(), confirmPassword: permanent.trim() } }, 400],
      [{ body: changeBody(temporary, 'short') }, 400],
      [{ body: changeBody(temporary, 'a'.repeat(129)) }, 400],
      [{ body: changeBody(temporary, temporary) }, 400],
      [{ body: changeBody('', permanent) }, 400],
      [{ session: null }, 401],
      [{ headers: { cookie: `${native}=owner-session; ${native}=other-session` } }, 400],
    ]) assert.equal((await change(options)).status, expected, JSON.stringify(Object.keys(options)));
    assert.equal(sdk.changeCount, 0);
    assert.deepEqual(await status(), { required: true, ready: true });
  });

  for (const length of [12,128]) await t.test(`POST acepta una contraseña ASCII de ${length} caracteres`, async () => {
    await reset();
    const newPassword = 'A'.repeat(length - 2) + '9!';
    sdk.next = newPassword;
    const result = await change({body:changeBody(temporary,newPassword)});
    assert.equal(result.status, 200, await result.clone().text());
    assert.deepEqual(await result.json(), { ok: true });
    assert.equal(sdk.changeCount, 1);
    assert.deepEqual(await status({session:'new-session-1'}), { required: false, ready: false });
  });

  await t.test('fallos de proveedor y cookies inválidas mantienen la obligación sin filtrar detalles', async () => {
    await reset();
    const wrong = await change({ body: changeBody(temporary.trim()) });
    assert.equal(wrong.status, 400);
    assert.match((await wrong.json()).error, /contraseña actual/);
    for (const mode of ['network', 'upstream', 'identity', 'missing-cookie', 'old-cookie', 'duplicate-cookie', 'unverified-cookie']) {
      sdk.mode = mode;
      const result = await change();
      assert.equal(result.status, 503, mode);
      assert.equal(result.headers.get('set-cookie'), null);
      assert.doesNotMatch(await result.text(), /private-provider-data|owner@example|clave temporal|clave nueva/);
      await blocked(await request('/api/state'));
    }
    assert.equal(sdk.changeCount, 8);
  });

  await t.test('acepta la nueva sesión cuando Amplify envía borrados antes y después de su cookie', async () => {
    await reset();
    sdk.mode = 'rotation-cookies';
    const result = await change();
    assert.equal(result.status, 200, await result.clone().text());
    assert.deepEqual(await result.json(), { ok: true });
    assert.equal(sdk.changeCount, 1);
    const liveCookies = result.headers.getSetCookie().map(value => parseSetCookie(value)).filter(cookie => cookie.value);
    assert.deepEqual(liveCookies.map(({name,value}) => [name,value]), [[native,'new-session-1']]);
    assert.equal((await request('/api/state')).status, 401);
    assert.deepEqual(await status({session:'new-session-1'}), { required: false, ready: false });
  });

  await t.test('rechaza variantes inesperadas y solo considera borrado una cookie vacía con Max-Age 0', async () => {
    for (const mode of ['unexpected-cookie','empty-cookie','zero-age-cookie']) {
      await reset();
      sdk.mode = mode;
      const response = await change();
      assert.equal(response.status, 503, mode);
      assert.equal(response.headers.get('set-cookie'), null);
      assert.equal(sdk.changeCount, 1);
      await blocked(await request('/api/state', {session:'new-session-1'}));
    }
  });

  await t.test('límite persistente por identidad, compartido entre las sesiones válidas', async () => {
    await reset();
    const attempt = (session) => change({ session, body: changeBody('incorrecta') });
    const attempts = await Promise.all(Array.from({ length: 12 }, (_, i) => attempt(i % 2 ? 'owner-session' : 'owner-spare')));
    assert.deepEqual(attempts.map(r => r.status).sort(), [...Array(10).fill(400), 429, 429]);
    assert.equal(sdk.changeCount, 10);
    await sql("UPDATE private.login_attempts SET expires_at=now()-interval '1 second'");
    assert.equal((await attempt('owner-session')).status, 400);
  });

  await t.test('fallo de persistencia revierte el borrado y permite completar el cambio tras reingresar', async () => {
    await reset();
    await sql(`CREATE FUNCTION private.fail_password_delete() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'private-database-data'; END $$;
      CREATE CONSTRAINT TRIGGER fail_password_delete AFTER DELETE ON private.password_changes
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.fail_password_delete();`);
    try {
      const response = await change();
      assert.equal(response.status, 500);
      assert.equal(response.headers.get('set-cookie'), null);
      assert.doesNotMatch(await response.text(), /private-database-data/);
    } finally {
      await sql('DROP TRIGGER fail_password_delete ON private.password_changes; DROP FUNCTION private.fail_password_delete()');
    }
    assert.equal((await request(path)).status, 401);
    assert.deepEqual(await (await login('owner007', permanent)).json(), { ok: true, passwordChangeRequired: true });
    await blocked(await request('/api/state', { session: 'login-session' }));
    sdk.next = 'otra clave definitiva';
    assert.equal((await change({ session: 'login-session', body: changeBody(permanent, 'otra clave definitiva') })).status, 200);
    assert.deepEqual(await status({ session: 'new-session-2' }), { required: false, ready: false });
  });

  await t.test('cambios concurrentes solo consumen una vez la marca y la sesión antigua sigue bloqueada', {timeout:6000}, async t => {
    await reset();
    const providerEntered = deferred(), providerContinue = deferred();
    const staleReadEntered = deferred(), staleReadContinue = deferred();
    t.after(() => { providerContinue.resolve(); staleReadContinue.resolve(); });
    sdk.onChange = async () => { providerEntered.resolve(); await providerContinue.promise; };
    sdk.onSession = async (token) => { if (token === 'owner-spare') { staleReadEntered.resolve(); await staleReadContinue.promise; } };
    const first = change();
    await providerEntered.promise;
    const second = change();
    const staleRead = request('/api/state', { session: 'owner-spare' });
    await staleReadEntered.promise;
    let waitingForLock = false;
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline && sdk.changeCount === 1) {
      const [row] = (await sql("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE wait_event_type='Lock' AND query LIKE 'SELECT state FROM private.password_changes%') AS waiting")).rows;
      if (row.waiting) { waitingForLock = true; break; }
      await delay(10);
    }
    providerContinue.resolve();
    const success = await first;
    staleReadContinue.resolve();
    const duplicate = await second;
    assert.equal(waitingForLock, true);
    assert.equal(success.status, 200, await success.clone().text());
    assert.ok([401, 409].includes(duplicate.status));
    assert.equal(sdk.changeCount, 1);
    assert.deepEqual(await success.json(), { ok: true });
    const cookies = success.headers.getSetCookie().map(value => parseSetCookie(value));
    const newCookies = cookies.filter(c => c.value);
    assert.equal(newCookies.length, 1);
    const [session] = newCookies;
    assert.equal(session.name, native);
    assert.equal(session.value, 'new-session-1');
    assert.equal(session.httpOnly, true);
    assert.equal(session.secure, true);
    assert.equal(session.sameSite, 'lax');
    assert.equal(session.path, '/');
    assert.equal(session.domain, undefined);
    assert.ok(cookies.some(c => c.name === native && c.maxAge === 0));
    await blocked(await staleRead);
    assert.equal((await request('/api/state')).status, 401);
    assert.equal((await request('/api/state', { session: 'owner-spare' })).status, 401);
    assert.equal((await request('/api/state', { session: session.value })).status, 200);
    assert.equal((await login('owner007', temporary)).status, 401);
    for (const identifier of ['owner007', owner.email]) assert.deepEqual(await (await login(identifier, permanent)).json(), { ok: true });
    assert.deepEqual(await status({ session: 'other-session' }), { required: false, ready: false });
  });
});
