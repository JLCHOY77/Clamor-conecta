import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import PasswordChangePage from '../app/cambiar-contrasena/page.tsx';
import {PasswordChangeForm} from '../app/cambiar-contrasena/form.tsx';
import Dashboard from '../app/dashboard.tsx';

function find(element, type) {
  if (!React.isValidElement(element)) return [];
  return [...(element.type === type ? [element] : []),
    ...React.Children.toArray(element.props.children).flatMap(child => find(child, type))];
}

// Static React rendering skips effects. Capture the mounted component's real effects
// and retain its state updates so a second render shows the result of its request.
function mountWithEffects(Component) {
  const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const effects = [], state = [];
  function render(captureEffects = false) {
    function Harness() {
      const dispatcher = internals.H;
      let slot = 0;
      internals.H = {
        ...dispatcher,
        useEffect(effect) { if (captureEffects) effects.push(effect); },
        useState(initial) {
          const index = slot++;
          const [value] = dispatcher.useState(initial);
          if (!(index in state)) state[index] = value;
          return [state[index], update => {
            state[index] = typeof update === 'function' ? update(state[index]) : update;
          }];
        },
      };
      try { return Component(); }
      finally { internals.H = dispatcher; }
    }
    return renderToStaticMarkup(React.createElement(Harness));
  }
  const initial = render(true);
  const cleanups = effects.map(effect => effect());
  return {initial, render, close() { for (const cleanup of cleanups) cleanup?.(); }};
}

function browserReply(t, expectedPath, reply) {
  const originalFetch = globalThis.fetch, originalWindow = globalThis.window;
  const requests = [], redirects = [];
  globalThis.window = {location:{assign:path=>redirects.push(path),replace:path=>redirects.push(path)}};
  globalThis.fetch = async (url, init) => {
    requests.push({url, method:init?.method ?? 'GET'});
    if (url !== expectedPath || (init?.method ?? 'GET') !== 'GET') return Response.json({}, {status:404});
    return reply();
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });
  return {requests, redirects};
}

test('la página de cambio consulta el estado al abrirse y aplica required y ready', async t => {
  const scenarios = [
    {name:'obligación lista', status:{required:true,ready:true}, form:true},
    {name:'obligación en preparación', status:{required:true,ready:false}, form:false},
    {name:'sin obligación', status:{required:false,ready:false}, redirect:'/'},
    {name:'sin sesión', http:401, redirect:'/login'},
  ];
  for (const {name,status,http,redirect,form} of scenarios) await t.test(name, async t => {
    const url = '/api/password-change';
    const browser = browserReply(t,url,() => Response.json(status ?? {}, {status:http ?? 200}));
    const page = mountWithEffects(PasswordChangePage);
    t.after(() => page.close());
    assert.match(page.initial,/Comprobando tu sesión/);
    await setImmediate();
    assert.deepEqual(browser.requests,[{url,method:'GET'}]);
    assert.deepEqual(browser.redirects,redirect ? [redirect] : []);
    if (form === true) assert.match(page.render(),/name="confirmPassword"/);
    if (form === false) {
      const html = page.render();
      assert.match(html,/Tu acceso temporal está en preparación/);
      assert.doesNotMatch(html,/<form/);
    }
  });
});

test('el Dashboard redirige al abrirse solo si el servidor exige cambiar la contraseña', async t => {
  for (const [name,code,destination] of [
    ['403 con cambio obligatorio','PASSWORD_CHANGE_REQUIRED',['/cambiar-contrasena']],
    ['403 por otro motivo',undefined,[]],
  ]) await t.test(name, async t => {
    const url = '/api/state';
    const browser = browserReply(t,url,() => Response.json({error:'Acceso restringido.',code}, {status:403}));
    const dashboard = mountWithEffects(Dashboard);
    t.after(() => dashboard.close());
    assert.match(dashboard.initial,/Preparando tu sistema/);
    await setImmediate();
    assert.deepEqual(browser.requests,[{url,method:'GET'}]);
    assert.deepEqual(browser.redirects,destination);
  });
});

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
  for (const length of [12,128]) await t.test(`acepta ${length} caracteres ASCII`, async () => {
    const newPassword = 'A'.repeat(length - 2) + '9!';
    const boundary = {...inputs,newPassword,confirmPassword:newPassword};
    const before = calls.length;
    const redirectCount = redirects.length;
    await submit(boundary);
    assert.equal(calls.length, before + 1);
    const [url,init] = calls.at(-1);
    assert.equal(url,'/api/password-change');
    assert.equal(init.method,'POST');
    assert.deepEqual(JSON.parse(init.body),boundary);
    assert.equal(redirects.length,redirectCount + 1);
    assert.equal(redirects.at(-1),'/');
  });
});
