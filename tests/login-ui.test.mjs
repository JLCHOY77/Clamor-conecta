import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import Login from '../app/login/page.tsx';
import {signIn,signOut} from '../lib/auth-client.ts';

function elementsOfType(element,type){
 if(!React.isValidElement(element))return [];
 if(element.type===type)return [element];
 return React.Children.toArray(element.props.children).flatMap(child=>elementsOfType(child,type));
}

test('login permite usuario o correo y mantiene recuperación visible',()=>{
 const html=renderToStaticMarkup(React.createElement(Login));
 assert.match(html,/Usuario o correo electrónico/);const identifier=html.match(/<input[^>]*name="identifier"[^>]*>/)?.[0];assert.ok(identifier);assert.match(identifier,/type="text"/);
 assert.match(html,/autoComplete="username"/);assert.match(html,/name="password"/);assert.match(html,/Establecer o recuperar mi contraseña/);
});
test('el formulario manda las credenciales a login y logout espera revocación',async()=>{
 const originalFetch=globalThis.fetch,originalWindow=globalThis.window,FormData=globalThis.FormData;let sent,redirect,form;
 // Capture the rendered form props with React's real hook dispatcher.
 function FormHarness(){
  const page=Login();
  [form]=elementsOfType(page,'form');
  return page;
 }
 renderToStaticMarkup(React.createElement(FormHarness));
 const valuesByType={text:'Operador_1',password:'test-password-only'};
 const currentTarget=elementsOfType(form,'input').map(({props})=>[props.name,valuesByType[props.type]]);
 // Node's FormData has no HTMLFormElement constructor overload.
 globalThis.FormData=function(fields){
  const data=new FormData();
  for(const [name,value] of fields)data.set(name,value);
  return data;
 };
 globalThis.fetch=async(url,init)=>{sent={url,init};return Response.json({ok:true});};
 globalThis.window={location:{assign:path=>{redirect=path;}}};
 try{
  let prevented=false;
  await form.props.onSubmit({currentTarget,preventDefault:()=>{prevented=true;}});
  assert.equal(prevented,true);assert.equal(redirect,'/');
  assert.equal(sent.url,'/api/login');assert.equal(sent.init.method,'POST');assert.deepEqual(JSON.parse(sent.init.body),{identifier:'Operador_1',password:'test-password-only'});
  globalThis.fetch=async()=>Response.json({ok:true,passwordChangeRequired:true});
  await form.props.onSubmit({currentTarget,preventDefault(){}});
  assert.equal(redirect,'/cambiar-contrasena');
  globalThis.fetch=async(url,init)=>{sent={url,init};return Response.json({ok:true});};
  await signOut();assert.equal(sent.url,'/api/logout');assert.equal(redirect,'/login');
  redirect=undefined;globalThis.fetch=async()=>Response.json({error:'No se pudo iniciar sesión.'},{status:401});
  await assert.rejects(signIn('wrong','wrong'),/No se pudo iniciar/);await assert.rejects(signOut(),/cerrar/);assert.equal(redirect,undefined);
 }finally{globalThis.FormData=FormData;globalThis.fetch=originalFetch;if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;}
});
