import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import Login from '../app/login/page.tsx';
import {signIn,signOut} from '../lib/auth-client.ts';

test('login permite usuario o correo y mantiene recuperación visible',()=>{
 const html=renderToStaticMarkup(React.createElement(Login));
 assert.match(html,/Usuario o correo electrónico/);const identifier=html.match(/<input[^>]*name="identifier"[^>]*>/)?.[0];assert.ok(identifier);assert.match(identifier,/type="text"/);
 assert.match(html,/autoComplete="username"/);assert.match(html,/name="password"/);assert.match(html,/Establecer o recuperar mi contraseña/);
});
test('cliente manda credenciales solo a login y logout espera revocación',async()=>{
 const originalFetch=globalThis.fetch,originalWindow=globalThis.window;let sent,redirect;
 globalThis.fetch=async(url,init)=>{sent={url,init};return Response.json({ok:true});};
 globalThis.window={location:{assign:path=>{redirect=path;}}};
 try{
  await signIn('JLCHOY77','test-password-only');assert.equal(sent.url,'/api/login');assert.equal(sent.init.method,'POST');assert.deepEqual(JSON.parse(sent.init.body),{identifier:'JLCHOY77',password:'test-password-only'});
  await signOut();assert.equal(sent.url,'/api/logout');assert.equal(redirect,'/login');
  redirect=undefined;globalThis.fetch=async()=>Response.json({error:'No se pudo iniciar sesión.'},{status:401});
  await assert.rejects(signIn('wrong','wrong'),/No se pudo iniciar/);await assert.rejects(signOut(),/cerrar/);assert.equal(redirect,undefined);
 }finally{globalThis.fetch=originalFetch;if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;}
});
