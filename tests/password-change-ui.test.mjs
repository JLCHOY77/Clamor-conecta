import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {PasswordChangeForm} from '../app/cambiar-contrasena/form.tsx';

function find(element, type) {
  if (!React.isValidElement(element)) return [];
  return [...(element.type === type ? [element] : []),
    ...React.Children.toArray(element.props.children).flatMap(child => find(child, type))];
}

test('el formulario muestra los tres campos de contraseña y envía solo coincidencias exactas', async t => {
  let form;
  function Harness() {
    const page = PasswordChangeForm({access:'ready'});
    [form] = find(page, 'form');
    return page;
  }
  const html = renderToStaticMarkup(React.createElement(Harness));
  assert.match(html, /Cambiar contraseña temporal/);
  assert.deepEqual(find(form, 'input').map(({props}) => [props.name,props.type,props.autoComplete]), [
    ['currentPassword','password','current-password'],
    ['newPassword','password','new-password'],
    ['confirmPassword','password','new-password'],
  ]);
  const originalFetch = globalThis.fetch, originalWindow = globalThis.window, FormData = globalThis.FormData;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    globalThis.FormData = FormData;
  });
  const calls = [], redirects = [];
  let reply = () => Response.json({ok:true});
  globalThis.fetch = async (...args) => { calls.push(args); return reply(); };
  globalThis.window = {location:{assign:path=>redirects.push(path),replace:path=>redirects.push(path)}};
  globalThis.FormData = function (formElement) {
    const data = new FormData();
    for (const [name, value] of Object.entries(formElement.values)) data.set(name, value);
    return data;
  };
  const inputs = {currentPassword:'  clave temporal  ',newPassword:'  clave nueva ñ  ',confirmPassword:'  clave nueva ñ  '};
  let prevented = 0, cleared = 0;
  const submit = values => form.props.onSubmit({currentTarget:{values,reset(){cleared++;}},preventDefault(){prevented++;}});
  await submit({...inputs,confirmPassword:inputs.newPassword.trim()});
  await submit({...inputs,currentPassword:inputs.newPassword});
  assert.deepEqual(calls, []);
  assert.deepEqual(redirects, []);
  assert.equal(cleared, 0);
  reply = () => Response.json({error:'Revisa tu contraseña actual.'}, {status:400});
  await submit(inputs);
  assert.deepEqual(redirects, []);
  assert.equal(cleared, 0);
  reply = () => Response.json({ok:true});
  await submit(inputs);
  assert.equal(prevented, 4);
  assert.equal(cleared, 1);
  assert.deepEqual(redirects, ['/']);
  for (const [url, init] of calls) {
    assert.equal(url, '/api/password-change');
    assert.equal(init.method, 'POST');
    assert.deepEqual(JSON.parse(init.body), inputs);
  }
});
