import test from 'node:test';
import assert from 'node:assert/strict';
import {login,logout} from '../lib/server/login.ts';
import {getVerifiedIdentity} from '../lib/server/auth.ts';
import {handle} from '../lib/server/api.ts';
import {parseSetCookie} from 'cookie';
import {startTestPostgres} from './helpers/postgres.mjs';
test('acceso por alias y correo contra PostgreSQL real y frontera de autenticación',async t=>{
 const server=await startTestPostgres();t.after(()=>server.stop());
 process.env.CLAMOR_OWNER_EMAIL='owner@example.test';process.env.CLAMOR_OWNER_USERNAME='JLCHOY77';
 process.env.AMPLIFY_BACKEND_URL='https://backend.example.test';process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY='public-test-key';
 let calls=[];
 const base='https://app.example.test';
 const request=(identifier='JLCHOY77',extra={})=>new Request(base+'/api/login',{method:'POST',body:JSON.stringify({identifier,password:'a private password'}),...extra,headers:{origin:base,'content-type':'application/json',...extra.headers}});
 const provider=(user={id:'owner',email:'owner@example.test',emailVerified:true},status=200,cookie='__Host-amplifygen3.session_token=example%2Bsession; Path=/; HttpOnly; Secure; Max-Age=28800')=>async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify({user,token:'provider-secret-never-returned'}),{status,headers:{'Content-Type':'application/json','Set-Cookie':cookie}});};
 const resetLimits=()=>server.pool.query('TRUNCATE private.login_attempts');
 await t.test('propietario sin setup: alias/correo equivalentes y cookie del proveedor limitada al host',async()=>{
  for(const identifier of [' jlchoy77 ','OWNER@example.test']){
   const response=await login(request(identifier),provider());assert.equal(response.status,200);
   assert.deepEqual(await response.json(),{ok:true});
   assert.equal(JSON.parse(calls.at(-1).init.body).email,'owner@example.test');
   assert.equal(calls.at(-1).init.headers.Origin,base);
   const cookies=response.headers.getSetCookie().map(c=>parseSetCookie(c)),session=cookies.find(c=>c.value);
   assert.equal(session.value,'example+session');assert.equal(session.name,'__Host-amplifygen3.session_token');
   assert.equal(session.httpOnly,true);assert.equal(session.secure,true);assert.equal(session.sameSite,'lax');assert.equal(session.path,'/');assert.equal(session.domain,undefined);
  }
 });
 await t.test('rutas HTTP login/logout son accesibles antes de identidad y rechazan GET',async()=>{
  const original=globalThis.fetch;globalThis.fetch=provider();
  try{
   assert.equal((await handle(request())).status,200);
   assert.equal((await handle(new Request(base+'/api/login'))).status,405);
   assert.equal((await handle(new Request(base+'/api/logout',{method:'POST',headers:{origin:base}}))).status,200);
   assert.equal((await handle(new Request(base+'/api/logout'))).status,405);
  }finally{globalThis.fetch=original;}
 });
 await t.test('origen, tamaño, forma JSON y método se rechazan antes de verificar contraseñas',async()=>{
  const before=calls.length;
  for(const [req,status] of [
   [request('JLCHOY77',{headers:{origin:'https://other.example.test'}}),403],
   [request('JLCHOY77',{headers:{origin:''}}),403],
   [request('JLCHOY77',{headers:{'content-type':'text/plain'}}),415],
   [request('JLCHOY77',{body:JSON.stringify({identifier:'JLCHOY77',password:'x'.repeat(5000)})}),413],
   [request('JLCHOY77',{body:'[]'}),400],
   [request('JLCHOY77',{body:'{broken'}),400],
   [new Request(base+'/api/login'),405]
  ])assert.equal((await login(req,provider())).status,status);
  assert.equal(calls.length,before);
 });
 await t.test('no revela correos ante usuario desconocido, contraseña incorrecta o correo sin verificar',async()=>{
  const responses=[];
  responses.push(await login(request('unknown'),provider()));
  responses.push(await login(request(),provider(null,401)));
  responses.push(await login(request(),provider({id:'owner',email:'owner@example.test',emailVerified:false})));
  for(const response of responses){assert.equal(response.status,401);assert.equal(response.headers.get('set-cookie'),null);}
  assert.deepEqual(await responses[0].json(),await responses[1].json());
  assert.doesNotMatch(JSON.stringify(await responses[2].json()),/owner@example|provider-secret/);
 });
 await t.test('fallo del proveedor no se anuncia como sesión abierta',async()=>{
  assert.equal((await login(request(),provider(null,503))).status,503);
  assert.equal((await login(request(),async()=>{throw new Error('secret network detail');})).status,503);
  const wrongCookie=await login(request(),provider(undefined,200,'other=secret; Max-Age=3600'));
  assert.equal(wrongCookie.status,503);assert.equal(wrongCookie.headers.get('set-cookie'),null);
 });
 await server.pool.query("INSERT INTO users(id,email,username,name,role,active,identity_id,created_at,updated_at) VALUES('user','user@example.test','Operador_1','Operador','viewer',1,'verified-user','2026-01-01','2026-01-01')");
 const identity={id:'verified-user',email:'user@example.test',emailVerified:true};
 await t.test('cuenta existente: alias y correo usan una identidad; desactivar bloquea ambos',async()=>{
  for(const identifier of ['OPERADOR_1',' user@example.test '])assert.equal((await login(request(identifier),provider(identity))).status,200);
  assert.equal((await login(request('Operador_1'),provider({...identity,id:'another-provider-id'}))).status,401);
  await server.pool.query("UPDATE users SET active=0 WHERE id='user'");
  for(const identifier of ['OPERADOR_1','user@example.test'])assert.equal((await login(request(identifier),provider(identity))).status,401);
  await server.pool.query("UPDATE users SET active=1 WHERE id='user'");
 });
 await t.test('índice PostgreSQL impide alias duplicados incluso con escrituras concurrentes',async()=>{
  const insert=(id,name)=>server.pool.query("INSERT INTO users(id,email,username,name,role,created_at,updated_at) VALUES($1,$2,$3,'Prueba','viewer','2026-01-01','2026-01-01')",[id,id+'@example.test',name]);
  const results=await Promise.allSettled([insert('alias-a','Nombre_Prueba'),insert('alias-b','nombre_prueba')]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.find(r=>r.status==='rejected').reason.constraint,'users_username_unique');
  await assert.rejects(insert('alias-invalid','bad name'),e=>e.constraint==='users_username_format');
 });
 await t.test('límite persistente comparte cuenta entre alias/correo y resiste concurrencia',async()=>{
  await resetLimits();const before=calls.length;
  const results=await Promise.all(Array.from({length:24},(_,i)=>login(request(i%2?'user@example.test':'OPERADOR_1'),provider(null,401))));
  assert.equal(results.filter(r=>r.status===401).length,20);assert.equal(results.filter(r=>r.status===429).length,4);assert.equal(calls.length-before,20);
  const rows=(await server.pool.query("SELECT attempts FROM private.login_attempts WHERE key LIKE 'account:%'")).rows;
  assert.deepEqual(rows.map(r=>r.attempts),[20]);
  await server.pool.query("UPDATE private.login_attempts SET expires_at=now()-interval '1 second'");
  assert.equal((await login(request('OPERADOR_1'),provider(identity))).status,200);
  await resetLimits();await server.pool.query("INSERT INTO private.login_attempts VALUES('global',200,now()+interval '1 minute')");
  assert.equal((await login(request('unseen'),provider())).status,429);
  assert.equal((await server.pool.query('SELECT count(*)::int AS n FROM private.login_attempts')).rows[0].n,1);
  await resetLimits();
 });
 const legacyName='__Host-backend-backend-auth-token.session';
 const legacy=Buffer.from(JSON.stringify({'__Host-amplifygen3.session_token':{value:'old-session',expires:Date.now()+60000}})).toString('base64url');
 await t.test('iniciar otra cuenta elimina la cookie SDK anterior, incluidas partes',async()=>{
  const response=await login(request('Operador_1',{headers:{cookie:legacyName+'.0='+legacy.slice(0,30)+'; '+legacyName+'.1='+legacy.slice(30)}}),provider(identity));
  assert.equal(response.status,200);
  const cleared=response.headers.getSetCookie().map(c=>parseSetCookie(c));
  for(const name of [legacyName+'.0',legacyName+'.1'])assert.ok(cleared.some(c=>c.name===name&&c.maxAge===0));
 });
 await t.test('logout revoca nativa y legacy, limpia cookies y no simula éxito ante error',async()=>{
  const outgoing=[];
  const revoke=async(url,init)=>{outgoing.push({url,init});return Response.json({success:true});};
  const req=cookie=>new Request(base+'/api/logout',{method:'POST',headers:{origin:base,cookie}});
  const result=await logout(req('__Host-amplifygen3.session_token=new-session; '+legacyName+'='+legacy),revoke);
  assert.equal(result.status,200);assert.equal(outgoing.length,2);
  assert.deepEqual(outgoing.map(c=>c.init.headers.Cookie).sort(),['__Host-amplifygen3.session_token=new-session','__Host-amplifygen3.session_token=old-session']);
  assert.ok(result.headers.getSetCookie().map(c=>parseSetCookie(c)).every(c=>!c.value&&c.maxAge===0));
  const failure=await logout(req('__Host-amplifygen3.session_token=keep-session'),async()=>Response.json({}, {status:503}));
  assert.equal(failure.status,503);assert.equal(failure.headers.get('set-cookie'),null);
  assert.equal((await logout(req('__Host-amplifygen3.session_token=a; __Host-amplifygen3.session_token=b'),revoke)).status,400);
 });
 await t.test('identidad de la cookie continúa verificada por SDK en servidor',async()=>{
  let options;
  const identity=await getVerifiedIdentity(new Request(base,{headers:{cookie:'__Host-amplifygen3.session_token=server-session'}}),o=>{options=o;return {getUser:async()=>({data:{user:{id:'owner',email:'owner@example.test',name:'Owner',emailVerified:true}},error:null})};});
  assert.equal(identity.email,'owner@example.test');assert.equal(options.cookies.headers.get('cookie'),'__Host-amplifygen3.session_token=server-session');
 });
});
