import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import sharp from 'sharp';
import {uploadRestore} from '../lib/restore-upload.ts';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { generalFields, privateFields, familyRoles, familyFields, exception, completeGeneral, completeConfidential, registration } from './helpers/registration.mjs';
import { startTestPostgres } from './helpers/postgres.mjs';
import ExcelJS from 'exceljs';
import { PDFDocument } from 'pdf-lib';
import {inspectPdf} from './helpers/pdf-output.mjs';
import { verifyBackup } from '../scripts/backup-verify.mjs';

// Only verified identity and external account provisioning are injected. All
// business handlers, PostgreSQL migrations/SQL, photos, reports and audits are real.
const root = resolve(import.meta.dirname, '..');
const owner = { userId:'test-owner',email:'owner@example.test',displayName:'Administradora de pruebas',fullName:'Administradora de pruebas',emailVerified:true };
const operator = { userId:'test-operator',email:'operator@example.test',displayName:'Operadora',fullName:'Operadora',emailVerified:true };
const viewer = { userId:'test-viewer',email:'viewer@example.test',displayName:'Consulta',fullName:'Consulta',emailVerified:true };
const base = 'https://registro.test';

await test('Integración con PostgreSQL real en un entorno temporal', async t => {
  const originalDatabaseUrl = process.env.CLAMOR_DATABASE_URL;
  const originalOwner = process.env.CLAMOR_OWNER_EMAIL;
  const originalOwnerUsername=process.env.CLAMOR_OWNER_USERNAME;process.env.CLAMOR_OWNER_USERNAME="JLCHOY77";
  const postgres = await startTestPostgres();
  process.env.CLAMOR_OWNER_EMAIL = owner.email;
  let restorePostgres;
  let DB, closeDatabase;
  let handle;
  let state;
  let person;
  let second;
  let visit;
  let adminId;
  let operatorId;
  let viewerId;
  try {
    globalThis.__registroTestIdentity = owner;
    const built = await build({stdin:{contents:'export { handle } from "./lib/server/api.ts"; export {database,closeDatabase} from "./db/postgres.ts";',resolveDir:root,sourcefile:'test-entry.ts'},bundle:true,write:false,format:'esm',platform:'node',target:'node22',packages:'external',plugins:[{name:'test-external-auth',setup(b){
      b.onLoad({filter:/[\\/]lib[\\/]server[\\/]auth\.ts$/},async args=>({contents:(await readFile(args.path,'utf8')).replace('export async function getVerifiedIdentity(', 'async function actualGetVerifiedIdentity(')+'\nexport async function getVerifiedIdentity(){return globalThis.__registroTestIdentity ?? null;}',loader:'ts'}));
      b.onLoad({filter:/[\\/]lib[\\/]server[\\/]auth-admin\.ts$/},()=>({contents:'export async function ensureAuthAccount(name,email){const ids={"operator@example.test":"test-operator","viewer@example.test":"test-viewer","scoped@example.test":"test-scoped-viewer"};return ids[email] ?? "test-account-"+email;}',loader:'js'}));
    }}]});
    // Keep generated module under this project so external npm imports resolve.
    const moduleFile = join(root,'tests',`.integration-${process.pid}.mjs`);
    await writeFile(moduleFile,built.outputFiles[0].text);
    t.after(async()=>{await rm(moduleFile,{force:true});});
    const app = await import(pathToFileURL(moduleFile).href);
    ({handle,closeDatabase} = app);
    DB = app.database();
    async function request(path,options={},identity=owner){
      globalThis.__registroTestIdentity = identity;
      const response = await handle(new Request(base+path,{...options,headers:{origin:base,...options.headers}}));
      return response;
    }
    async function json(path,options={},identity=owner){const r=await request(path,options,identity);const data=await r.json();return {status:r.status,data};}
    const action = (action,payload,identity=owner)=>json('/api/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,payload})},identity);
    async function savePerson(overrides={},branch=state.branches[0].id){
      const r=await action('person.save',registration(branch,{notes:'Persona ficticia de prueba',...overrides}));
      assert.equal(r.status,200,JSON.stringify(r.data));return r.data.id;
    }
    async function register(payload,file,identity=owner){
      const body=new FormData();body.set('payload',JSON.stringify(payload));
      if(file)body.set('file',file);
      return json('/api/registration',{method:'POST',body},identity);
    }

    await t.test('AC5: sin identidad no se consultan datos ni se configura el sistema',async()=>{
      assert.equal((await json('/api/state',{},null)).status,401);
      assert.equal((await json('/api/setup',{method:'POST',headers:{'content-type':'application/json'},body:'{}'},null)).status,401);
    });
    await t.test('AC4/5: inicialización única y cuatro sucursales',async()=>{
      const initial=await json('/api/state');assert.equal(initial.status,200);assert.equal(initial.data.needs_setup,true);
      const setup=await json('/api/setup',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(setup.status,200,JSON.stringify(setup.data));
      state=(await json('/api/state')).data;adminId=state.user.id;
      assert.equal(state.user.role,'admin');assert.equal(state.user.username,'JLCHOY77');assert.equal(state.branches.length,4);
      assert.deepEqual(state.branches.map(x=>x.name).sort(),['Central','San Miguelito','Chorrera','Chiriquí'].sort());
      assert.ok((await json('/api/setup',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status>=400);
    });
    await t.test('registro exige ficha completa aun en las acciones anteriores', async()=>{
      const basics={branch_id:state.branches[0].id,first_name:'Prueba',last_name:'Incompleta',cedula:'REG-INCOMPLETO',declared_age:25,occupation:'Prueba'};
      const result=await action('person.save',basics);
      assert.equal(result.status,400);
      assert.equal((await json('/api/data?view=people&q=REG-INCOMPLETO')).data.total,0);
    });
    await t.test('personas incluye ficha y visita terminada y excluye una asociación solo anulada',async()=>{
      const stamp='2022-01-01T12:00:00Z', branch=state.branches[0].id;
      for (const id of ['reg-intake','reg-exit','reg-void']) {
        await DB.prepare('INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,declared_age,occupation,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,'Ficticia','Registro',id,id,id,25,'Prueba',stamp,stamp).run();
      }
      await DB.prepare("INSERT INTO intakes(id,person_id,branch_id,general_json,created_at,updated_at) VALUES('reg-intake','reg-intake',?,'{}',?,?)").bind(branch,stamp,stamp).run();
      await DB.prepare("INSERT INTO visits(id,person_id,branch_id,entry_at,exit_at,entry_user,created_at,updated_at) VALUES('reg-exit','reg-exit',?,?,'2022-01-01T13:00:00Z','Prueba',?,?)").bind(branch,stamp,stamp,stamp).run();
      await DB.prepare("INSERT INTO visits(id,person_id,branch_id,entry_at,entry_user,voided_at,void_reason,created_at,updated_at) VALUES('reg-void','reg-void',?,?,'Prueba',?,'Anulación ficticia',?,?)").bind(branch,stamp,stamp,stamp,stamp).run();
      try {
        const filtered=(await json('/api/data?view=people&branch='+branch)).data;
        assert.deepEqual(filtered.rows.map(row=>row.id).filter(id=>id.startsWith('reg-')).sort(),['reg-exit','reg-intake']);
        assert.deepEqual(filtered.rows.find(row=>row.id==='reg-intake').intake_branches,[{id:branch,name:state.branches[0].name}]);
        assert.deepEqual(filtered.rows.find(row=>row.id==='reg-exit').intake_branches,[]);
        assert.equal((await json('/api/data?view=people&person=reg-void')).data.total,1);
        assert.equal((await json('/api/data?view=present&branch='+branch)).data.total,0);
      } finally {
        await DB.prepare("DELETE FROM intakes WHERE id='reg-intake'").run();
        await DB.prepare("DELETE FROM visits WHERE id IN ('reg-exit','reg-void')").run();
        await DB.prepare("DELETE FROM people WHERE id IN ('reg-intake','reg-exit','reg-void')").run();
      }
    });
    const legacyId='registro-anterior-sin-movimientos';
    await DB.prepare("INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,declared_age,occupation,created_at,updated_at) VALUES(?,'Histórica','Ficticia','HISTORICA-1','HISTORICA1','historica ficticia',50,'Prueba',?,?)").bind(legacyId,'2022-01-01T12:00:00Z','2022-01-01T12:00:00Z').run();
    await t.test('navegador: contador, filtros y registro desde Dashboard',{skip:!process.env.CLAMOR_PLAYWRIGHT},async t=>{
      const {chromium}=await import(process.env.CLAMOR_PLAYWRIGHT);
      const bundle=await build({stdin:{contents:'import React from "react"; import {createRoot} from "react-dom/client"; import Dashboard from "./app/dashboard"; createRoot(document.getElementById("root")).render(React.createElement(Dashboard));',resolveDir:root},bundle:true,write:false,jsx:'automatic',platform:'browser',define:{'process.env.NODE_ENV':'"production"'}});
      const browser=await chromium.launch({headless:true,executablePath:process.env.CLAMOR_CHROMIUM});
      t.after(()=>browser.close());
      let browserIdentity=owner,lastRegistration;
      const server=createServer(async (incoming,outgoing)=>{
        if(incoming.url==='/'){outgoing.setHeader('content-type','text/html');return outgoing.end('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/styles.css"><div id="root"></div><script src="/bundle.js"></script>');}
        if(incoming.url==='/styles.css'){outgoing.setHeader('content-type','text/css');return outgoing.end(await readFile(join(root,'app/globals.css')));}
        if(incoming.url==='/clamor-en-el-barrio-panama.png'){outgoing.setHeader('content-type','image/png');return outgoing.end(await readFile(join(root,'public/clamor-en-el-barrio-panama.png')));}
        if(incoming.url==='/bundle.js'){outgoing.setHeader('content-type','text/javascript');return outgoing.end(bundle.outputFiles[0].text);}
        const request=new Request('http://'+incoming.headers.host+incoming.url,{method:incoming.method,headers:incoming.headers,...(incoming.method==='POST'?{body:Readable.toWeb(incoming),duplex:'half'}:{})});
        globalThis.__registroTestIdentity=browserIdentity;
        const submitted=request.method==='POST'&&incoming.url==='/api/registration'?request.clone():null;
        const result=await handle(request);
        if(submitted)lastRegistration=await submitted.formData();
        outgoing.writeHead(result.status,Object.fromEntries(result.headers));
        outgoing.end(Buffer.from(await result.arrayBuffer()));
      });
      await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
      t.after(()=>new Promise(resolve=>server.close(resolve)));
      const page=await browser.newPage();
      page.setDefaultTimeout(4000);
      const open=()=>page.goto('http://127.0.0.1:'+server.address().port);
      await t.test('la tarjeta se activa con teclado y abre Personas sin el filtro de Inicio',async()=>{
        await open();
        const byBranch=page.waitForResponse(response=>response.url().includes('/api/dashboard?branch='));
        await page.getByLabel('Filtrar resumen por sucursal').selectOption(state.branches[0].id);
        await byBranch;
        const card=page.getByRole('button',{name:/Personas registradas/});
        const count=await card.locator('strong').textContent();
        assert.equal(count,'1');
        await card.press('Enter');
        assert.equal(await page.getByLabel('Filtrar por sucursal',{exact:true}).inputValue(),'');
        await page.getByRole('button',{name:'Ver expediente de Histórica Ficticia',exact:true}).waitFor();
        assert.equal(await page.getByRole('row').filter({hasText:'HISTORICA-1'}).getByRole('cell').nth(5).innerText(),'—');
        await page.getByText(`1–1 de ${count} registros`,{exact:true}).waitFor();
        await page.getByRole('button',{name:'Inicio',exact:true}).click();
        await page.getByRole('button',{name:/Personas registradas/}).click();
        await page.getByRole('heading',{name:'Personas',exact:true}).waitFor();
        if(process.env.CLAMOR_REG_UI_CAPTURE)await page.screenshot({path:join(process.env.CLAMOR_REG_UI_CAPTURE,'personas.png'),animations:'disabled'});
      });
      await t.test('Sucursal muestra fichas sin ingreso y prioriza el ingreso activo',async()=>{
        const a=state.branches.find(b=>b.name==='Central'),b=state.branches.find(b=>b.name==='San Miguelito');
        const payload=registration(a.id,{first_name:'Sucursal',last_name:'Ficticia',cedula:'REG-SUCURSAL-UI'});
        const created=await action('person.save',payload);assert.equal(created.status,200);const id=created.data.id;
        try{
          await open();await page.getByRole('button',{name:'Personas',exact:true}).click();
          await page.getByLabel('Buscar registros').fill('REG-SUCURSAL-UI');
          await page.getByRole('columnheader',{name:'Sucursal',exact:true}).waitFor();
          const row=page.getByRole('row').filter({hasText:'REG-SUCURSAL-UI'}),cell=row.getByRole('cell').nth(5);
          await cell.getByText('Central',{exact:true}).waitFor();
          assert.match(await cell.innerText(),/Central\s+Ficha$/);
          assert.equal(await row.getByText('Fuera',{exact:true}).count(),1);
          if(process.env.CLAMOR_REG_UI_CAPTURE)await page.screenshot({path:join(process.env.CLAMOR_REG_UI_CAPTURE,'sucursal-ficha.png'),animations:'disabled'});
          assert.equal((await action('person.save',{...payload,id,branch_id:b.id})).status,200);
          const refreshList=async()=>{const response=page.waitForResponse(r=>r.url().includes('/api/data?view=people'));await page.getByRole('button',{name:'Actualizar lista',exact:true}).click();await response;};
          await refreshList();await cell.getByText('Central, San Miguelito',{exact:true}).waitFor();
          assert.match(await cell.innerText(),/Fichas$/);
          const entry=await action('visit.enter',{person_id:id,branch_id:b.id});assert.equal(entry.status,200);
          await refreshList();await cell.getByText('Ingreso activo',{exact:true}).waitFor();
          assert.match(await cell.innerText(),/^San Miguelito\s+Ingreso activo$/);
          assert.equal(await row.getByText('Dentro',{exact:true}).count(),1);
          assert.equal((await action('visit.exit',{id:entry.data.id})).status,200);
          await refreshList();await cell.getByText('Central, San Miguelito',{exact:true}).waitFor();
          assert.equal(await row.getByText('Fuera',{exact:true}).count(),1);
        }finally{
          await DB.prepare('DELETE FROM intake_confidential WHERE intake_id IN (SELECT id FROM intakes WHERE person_id=?)').bind(id).run();
          await DB.prepare('DELETE FROM intakes WHERE person_id=?').bind(id).run();
          await DB.prepare('DELETE FROM visits WHERE person_id=?').bind(id).run();
          await DB.prepare('DELETE FROM people WHERE id=?').bind(id).run();
        }
      });
      await t.test('ficha: descarga PDF, imprime en ventana limpia y respeta sucursal y permisos',async()=>{
        const [a,b,empty]=state.branches;
        const personal={first_name:'Lucía',last_name:'Ficha',cedula:'FICHA-PDF-UI'};
        const payload=registration(a.id,personal);payload.general.registration_number='PDF-SUCURSAL-A';
        const created=await action('person.save',payload);assert.equal(created.status,200);const id=created.data.id;
        const alternate=registration(b.id,{...personal,id});alternate.general.registration_number='PDF-SUCURSAL-B';
        assert.equal((await action('person.save',alternate)).status,200);
        const actor={userId:'test-account-print-viewer@example.test',email:'print-viewer@example.test',displayName:'Consulta impresión',emailVerified:true};
        const grant={email:actor.email,username:'Consulta_Impresion',name:actor.displayName,role:'viewer',active:1,can_export:0,branch_ids:[a.id],confidential_branch_ids:[]};
        const granted=await action('user.save',grant);assert.equal(granted.status,200);
        const dialog=page.getByRole('dialog'),pdf=dialog.getByRole('button',{name:'Descargar ficha PDF',exact:true}),print=dialog.getByRole('button',{name:'Imprimir ficha',exact:true});
        const enter=async()=>{
          await open();await page.getByRole('button',{name:'Personas',exact:true}).click();
          await page.getByLabel('Buscar registros').fill(personal.cedula);
          await page.getByRole('button',{name:'Ver expediente de Lucía Ficha',exact:true}).click();
          await dialog.getByRole('button',{name:'Ficha de ingreso',exact:true}).click();
        };
        const choose=async branch=>{
          const response=page.waitForResponse(r=>r.url().includes('/api/intake?')&&new URL(r.url()).searchParams.get('branch_id')===branch);
          await dialog.getByLabel('Sucursal de la ficha').selectOption(branch);await response;
          await dialog.locator('#general-registration_number').waitFor({state:'attached'});
        };
        try{
          for(const format of ['pdf','print']){
            const unauthenticated=await request('/api/intake/export?'+new URLSearchParams({person_id:id,branch_id:a.id,format}),{},null);
            assert.equal(unauthenticated.status,401);
            const body=await unauthenticated.text();
            assert.ok(!body.includes(personal.cedula));assert.ok(!body.includes(payload.general.registration_number));
          }
          await enter();assert.equal(await pdf.isDisabled(),true);assert.equal(await print.isDisabled(),true);
          await choose(a.id);assert.equal(await pdf.isEnabled(),true);assert.equal(await print.isEnabled(),true);
          await pdf.scrollIntoViewIfNeeded();await page.screenshot({path:'/private/tmp/clamor-ficha-buttons.png',animations:'disabled'});
          const downloadEvent=page.waitForEvent('download'),firstRequest=page.waitForRequest(r=>r.url().includes('/api/intake/export?')&&new URL(r.url()).searchParams.get('format')==='pdf');
          await pdf.click();const download=await downloadEvent,requestedFirst=await firstRequest;
          assert.equal(new URL(requestedFirst.url()).searchParams.get('branch_id'),a.id,'La primera descarga utiliza la sucursal seleccionada');
          assert.equal(download.suggestedFilename(),'ficha-de-ingreso.pdf');
          const bytes=await readFile(await download.path());assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
          assert.ok((await PDFDocument.load(bytes)).getPageCount()>1);
          const firstDocument=await inspectPdf(bytes);assert.ok(firstDocument.text.includes('PDF-SUCURSAL-A'));assert.ok(!firstDocument.text.includes('PDF-SUCURSAL-B'));
          let release,finish;const held=new Promise(resolve=>{release=resolve;}),delivered=new Promise(resolve=>{finish=resolve;});
          await page.route('**/api/intake?*',async route=>{
            if(new URL(route.request().url()).searchParams.get('branch_id')!==b.id)return route.continue();
            await held;try{await route.continue();}catch{}finally{finish();}
          },{times:1});
          const pending=page.waitForRequest(r=>r.url().includes('/api/intake?')&&new URL(r.url()).searchParams.get('branch_id')===b.id);
          await dialog.getByLabel('Sucursal de la ficha').selectOption(b.id);await pending;
          assert.equal(await pdf.isDisabled(),true);assert.equal(await print.isDisabled(),true);
          await choose(empty.id);release();await delivered;
          await dialog.getByText('Esta sucursal aún no tiene una ficha guardada.',{exact:true}).waitFor();
          assert.equal(await pdf.isDisabled(),true);assert.equal(await print.isDisabled(),true);
          await choose(b.id);
          const secondDownload=page.waitForEvent('download'),secondRequest=page.waitForRequest(r=>r.url().includes('/api/intake/export?')&&new URL(r.url()).searchParams.get('format')==='pdf');
          await pdf.click();const completedSecondDownload=await secondDownload,requestedSecond=await secondRequest;
          assert.equal(new URL(requestedSecond.url()).searchParams.get('branch_id'),b.id,'La descarga utiliza la sucursal seleccionada');
          const secondDocument=await inspectPdf(await readFile(await completedSecondDownload.path()));
          assert.ok(secondDocument.text.includes('PDF-SUCURSAL-B'));
          assert.ok(!secondDocument.text.includes('PDF-SUCURSAL-A'));
          await page.context().addInitScript(()=>{window.print=()=>{window.__intakePrintCalls=(window.__intakePrintCalls||0)+1;};});
          const popupEvent=page.context().waitForEvent('page');await print.click();const popup=await popupEvent;
          try{
            await popup.waitForFunction(()=>window.__intakePrintCalls===1);
            assert.equal(new URL(popup.url()).searchParams.get('branch_id'),b.id);
            assert.equal(await popup.evaluate(()=>window.opener),null);
            const body=await popup.locator('body').innerText();assert.ok(body.includes('PDF-SUCURSAL-B'));assert.ok(!body.includes('PDF-SUCURSAL-A'));
            await popup.screenshot({path:'/private/tmp/clamor-ficha-print.png',fullPage:true,animations:'disabled'});
            await popup.getByRole('button',{name:/Imprimir/}).click();
            await popup.waitForFunction(()=>window.__intakePrintCalls===2);
            await popup.emulateMedia({media:'print'});assert.equal(await popup.getByRole('button',{name:/Imprimir/}).isVisible(),false);
          }finally{await popup.close();}
          let releasePdf,finishPdf,staleDownload=false;
          const pdfHeld=new Promise(resolve=>{releasePdf=resolve;}),pdfDelivered=new Promise(resolve=>{finishPdf=resolve;});
          const onStaleDownload=()=>{staleDownload=true;};page.on('download',onStaleDownload);
          await page.route('**/api/intake/export?*',async route=>{
            await pdfHeld;try{await route.continue();}catch{}finally{finishPdf();}
          },{times:1});
          try{
            const pendingPdf=page.waitForRequest(r=>r.url().includes('/api/intake/export?'));
            await pdf.click();await pendingPdf;await choose(a.id);releasePdf();await pdfDelivered;
            await page.waitForLoadState('networkidle');assert.equal(staleDownload,false,'Cambiar la sucursal cancela la descarga pendiente de la anterior');
          }finally{releasePdf();page.off('download',onStaleDownload);}
          browserIdentity=actor;await enter();
          await dialog.locator('#general-registration_number').waitFor({state:'attached'});
          assert.equal(await pdf.isDisabled(),true);assert.equal(await print.isDisabled(),true);
          await dialog.getByText('Solicita al administrador permiso para descargar o imprimir esta ficha.',{exact:true}).waitFor();
          assert.equal((await action('user.save',{...grant,id:granted.data.id,can_export:1})).status,200);
          await enter();await dialog.locator('#general-registration_number').waitFor({state:'attached'});
          assert.equal(await pdf.isEnabled(),true);
          assert.equal((await action('user.save',{...grant,id:granted.data.id,can_export:0})).status,200);
          const denied=page.waitForResponse(r=>r.url().includes('/api/intake/export?'));
          await pdf.click();assert.equal((await denied).status(),403);
          await dialog.getByRole('alert').waitFor();assert.match(await dialog.getByRole('alert').innerText(),/permiso|exportar/i);
        }finally{
          browserIdentity=owner;
          await DB.prepare('DELETE FROM intake_confidential WHERE intake_id IN (SELECT id FROM intakes WHERE person_id=?)').bind(id).run();
          await DB.prepare('DELETE FROM intakes WHERE person_id=?').bind(id).run();
          await DB.prepare('DELETE FROM people WHERE id=?').bind(id).run();
        }
      });
      const ink=Buffer.alloc(24*24*4);
      for(let n=2;n<20;n++){
        ink[(n*24+3)*4+3]=255;
        ink[(19*24+n)*4+3]=255;
      }
      const signatureFile={name:'trazo-ficticio.png',mimeType:'image/png',buffer:await sharp(ink,{raw:{width:24,height:24,channels:4}}).png().toBuffer()};
      async function deferUpload(upload){
        await page.evaluate(()=>{
          const original=window.createImageBitmap;
          window.createImageBitmap=(...args)=>{
            window.createImageBitmap=original;
            return new Promise((resolve,reject)=>{
              window.finishSignatureDecode=()=>original(...args).then(resolve,reject);
            });
          };
        });
        await upload.setInputFiles(signatureFile);
        await page.waitForFunction(()=>typeof window.finishSignatureDecode==='function');
      }
      async function releaseUpload(){
        await page.evaluate(async()=>{
          await window.finishSignatureDecode();
          delete window.finishSignatureDecode;
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        });
      }
      await t.test('la firma diferida conserva ediciones recientes y se cancela al desmontar el campo',async()=>{
        await open();
        await page.getByRole('button',{name:'Personas',exact:true}).click();
        await page.getByRole('button',{name:'Registrar persona',exact:true}).click();
        const dialog=page.getByRole('dialog');
        await dialog.locator('[name=branch_id]').selectOption(state.branches[0].id);
        await dialog.locator('summary',{hasText:'Inscripción y contacto'}).click();
        await dialog.locator('summary',{hasText:'Vinculación con Clamor'}).click();
        const registrationNumber=dialog.locator('#general-registration_number');
        const upload=dialog.locator('#general-participant_signature');
        await registrationNumber.fill('Original');
        await deferUpload(upload);
        await registrationNumber.fill('Edición posterior');
        await releaseUpload();
        await dialog.getByAltText('Firma del seminarista registrada').waitFor();
        assert.equal(await registrationNumber.inputValue(),'Edición posterior');
        await deferUpload(upload);
        const availability=dialog.locator('#general-participant_signature-exception');
        await availability.selectOption('No dispone');
        const reason=dialog.locator('#general-participant_signature-reason');
        await reason.fill('Excepción ficticia posterior');
        await releaseUpload();
        assert.equal(await reason.inputValue(),'Excepción ficticia posterior');
        assert.equal(await dialog.getByAltText('Firma del seminarista registrada').count(),0);
      });
      await t.test('una firma pendiente bloquea el envío y se conserva tras un guardado fallido',async()=>{
        const branch=state.branches[0].id;
        const original=registration(branch,{first_name:'Firma',last_name:'Pendiente',cedula:'REG-FIRMA-PENDIENTE'});
        const marker=await sharp({create:{width:8,height:8,channels:4,background:'#fff'}}).extend({top:0,left:0,bottom:2,right:2,background:'#242124'}).png().toBuffer();
        original.general.participant_signature='data:image/png;base64,'+marker.toString('base64');
        delete original.general.exceptions.participant_signature;
        assert.equal((await action('person.save',original)).status,200);
        await open();
        await page.getByRole('button',{name:'Personas',exact:true}).click();
        await page.getByRole('button',{name:'Editar expediente de Firma Pendiente'}).click();
        const dialog=page.getByRole('dialog');
        await dialog.locator('[name=branch_id]').selectOption(branch);
        const summary=dialog.locator('summary',{hasText:'Vinculación con Clamor'});
        await summary.click();
        const image=dialog.getByAltText('Firma del seminarista registrada'), previous=await image.getAttribute('src');
        const upload=dialog.locator('#general-participant_signature');
        await deferUpload(upload);
        const save=dialog.getByRole('button',{name:'Guardar cambios'});
        assert.equal(await save.isDisabled(),true);
        assert.equal(await image.getAttribute('src'),previous);
        await releaseUpload();
        assert.notEqual(await image.getAttribute('src'),previous);
        const replacement=await image.getAttribute('src');
        await page.route('**/api/registration',route=>route.fulfill({status:409,json:{error:'Conflicto de guardado ficticio'}}),{times:1});
        await save.click();
        await dialog.getByRole('alert').filter({hasText:'Conflicto de guardado ficticio'}).waitFor();
        assert.equal(await image.getAttribute('src'),replacement);
        await deferUpload(upload);
        await dialog.locator('[name=branch_id]').selectOption(state.branches[1].id);
        await releaseUpload();
        await dialog.locator('#general-participant_signature').waitFor({state:'attached'});
        assert.equal(await dialog.getByAltText('Firma del seminarista registrada').count(),0);
      });
      await t.test('Registrar persona muestra la ficha PDF y abre el expediente exacto tras guardar',async t=>{
        const cedula='8-55-12';
        await DB.prepare(`INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,declared_age,occupation,created_at,updated_at)
          SELECT 'reg-similar-'||i,'Alvarez','Ficticia',?||i,'85512'||i,'alvarez ficticia',25,'Prueba','2022-01-01T12:00:00Z','2022-01-01T12:00:00Z'
          FROM generate_series(10,29) AS i`).bind(cedula).run();
        t.after(()=>DB.prepare("DELETE FROM people WHERE id LIKE 'reg-similar-%'").run());
        await open();
        await page.getByRole('button',{name:'Personas',exact:true}).click();
        await page.getByRole('button',{name:'Registrar persona',exact:true}).click();
        const dialog=page.getByRole('dialog');
        assert.equal(await dialog.locator('[name=branch_id]').count(),1);
        assert.equal(await dialog.locator('[name=branch_id]').inputValue(),'');
        for (const key of generalFields) assert.equal(await dialog.locator('#general-'+key).count(),1,key);
        for (const key of privateFields) assert.equal(await dialog.locator('#confidential-'+key).count(),1,key);
        for (const role of familyRoles) {
          assert.equal(await dialog.locator('[id="family.'+role+'-exception"]').count(),1);
          for(const key of familyFields) assert.equal(await dialog.locator('[id="family.'+role+'.'+key+'"]').count(),1,key);
        }
        const save=dialog.getByRole('button',{name:'Guardar cambios'});
        if(process.env.CLAMOR_REG_UI_CAPTURE)await page.screenshot({path:join(process.env.CLAMOR_REG_UI_CAPTURE,'registrar.png'),animations:'disabled'});
        await save.click();
        assert.equal(await page.evaluate(()=>document.activeElement.name),'branch_id');
        const [firstBranch,secondBranch]=state.branches;
        await dialog.locator('[name=branch_id]').selectOption(firstBranch.id);
        for(const [key,value] of Object.entries({first_name:'Navegador',last_name:'Ficticia',cedula,occupation:'Prueba',birth_date:'1990-02-02'})){
          await dialog.locator('[name="'+key+'"]').fill(value);
        }
        const large=await sharp(randomBytes(1120*1080*3),{raw:{width:1120,height:1080,channels:3}}).png({compressionLevel:0}).toBuffer();
        assert.ok(large.length>3*1024*1024&&large.length<5*1024*1024);
        const photoInput=dialog.locator('#photo-file');
        await photoInput.setInputFiles({name:'foto-grande.png',mimeType:'image/png',buffer:large});
        const preview=dialog.getByAltText('Vista previa de la fotografía');
        await preview.waitFor();
        const previewUrl=await preview.getAttribute('src');
        const preparedSize=await preview.evaluate(async image=>(await (await fetch(image.src)).blob()).size);
        assert.ok(preparedSize>0&&preparedSize<=3*1024*1024,'La foto preparada debe caber dentro del límite de transporte');
        await photoInput.setInputFiles({name:'no-es-foto.png',mimeType:'image/png',buffer:Buffer.alloc(large.length)});
        await dialog.getByRole('alert').filter({hasText:'No se pudo leer la fotografía'}).waitFor();
        assert.equal(await preview.getAttribute('src'),previewUrl);
        assert.equal(await dialog.locator('[name=cedula]').inputValue(),cedula);
        await save.click();
        await dialog.locator('#general-registration_number:focus').waitFor();
        await dialog.locator('#general-registration_number').fill('NAVEGADOR-1');
        await dialog.locator('#general-admission_date-exception').selectOption('No dispone');
        await save.click();
        await dialog.locator('#general-admission_date-reason:focus').waitFor();
        await dialog.locator('#general-admission_date-reason').fill('   ');
        await save.click();
        assert.equal(await dialog.locator('#general-admission_date-reason').evaluate(input=>input.validity.patternMismatch),true);
        await dialog.locator('details').evaluateAll(details=>details.forEach(node=>node.open=true));
        await dialog.locator('#general-education').selectOption('Otros');
        assert.equal(await dialog.locator('#general-education_other').evaluate(input=>input.required),true);
        await dialog.locator('#general-education_other').fill('Curso ficticio');
        await dialog.locator('#general-referral_source').selectOption('Otros');
        assert.equal(await dialog.locator('#general-referral_other').evaluate(input=>input.validity.valueMissing),true);
        await dialog.locator('#general-referral_other-exception').selectOption('No dispone');
        assert.equal(await dialog.locator('#general-referral_other-reason').evaluate(input=>input.validity.valueMissing),true);
        await dialog.locator('#general-referral_other-reason').fill('Origen no precisado');
        await dialog.locator('#general-referral_source').selectOption('TV');
        assert.equal(await dialog.locator('#general-referral_other').count(),0);
        await dialog.locator('#general-participant_signature').setInputFiles(signatureFile);
        await dialog.getByAltText('Firma del seminarista registrada').waitFor();
        for(const id of [
          ...generalFields.filter(key=>!['registration_number','education','referral_source','participant_signature'].includes(key)).map(key=>'general-'+key),
          ...privateFields.map(key=>'confidential-'+key),...familyRoles.map(role=>'family.'+role),
        ]){
          await dialog.locator('[id="'+id+'-exception"]').selectOption('No dispone');
          await dialog.locator('[id="'+id+'-reason"]').fill('Motivo ficticio de prueba');
        }
        await dialog.locator('#general-participant_name-exception').selectOption('');
        await dialog.getByRole('button',{name:'Completar con datos del expediente'}).first().click();
        assert.equal(await dialog.locator('#general-participant_name').inputValue(),'Navegador Ficticia');
        const firstSave=page.waitForResponse(response=>response.url().endsWith('/api/registration')&&response.request().method()==='POST');
        await save.click();
        const saved=await firstSave;
        assert.equal(saved.status(),200,await saved.text());
        const photo=lastRegistration.get('file');
        assert.ok(photo.size>0&&photo.size<=3*1024*1024);
        if(process.env.CLAMOR_REG_UI_CAPTURE)await writeFile(join(process.env.CLAMOR_REG_UI_CAPTURE,'foto-ficticia-preparada.jpg'),Buffer.from(await photo.arrayBuffer()));
        const {id}=await saved.json();
        const partial=(await json('/api/data?view=people&q='+cedula)).data;
        assert.equal(partial.total,21);
        assert.equal(partial.rows.some(person=>person.id===id),false);
        await dialog.getByRole('heading',{name:'Navegador Ficticia',exact:true}).waitFor();
        assert.equal(await page.getByLabel('Buscar registros').inputValue(),'');
        assert.equal((await json('/api/data?view=visits&person='+id)).data.total,0);
        const intakeQuery=branch=>'/api/intake?person_id='+id+'&branch_id='+branch;
        const snapshot=(await json(intakeQuery(firstBranch.id))).data;
        assert.equal(snapshot.general.education_other,'Curso ficticio');
        assert.equal(snapshot.general.exceptions.email.reason,'Motivo ficticio de prueba');
        assert.equal((await request('/api/photo/'+id)).status,200);
        assert.match(snapshot.general.participant_signature,/^data:image\/png;base64,/);
        const alternate=registration(secondBranch.id,{id,first_name:'Navegador',last_name:'Ficticia',cedula,occupation:'Prueba',birth_date:'1990-02-02'});
        alternate.general.registration_number='NAVEGADOR-2';
        delete alternate.general.exceptions.photo;
        assert.equal((await action('person.save',alternate)).status,200);
        await dialog.getByRole('button',{name:'Editar',exact:true}).click();
        const branchControl=dialog.locator('[name=branch_id]');
        let release,finish;
        const delayed=new Promise(resolve=>{release=resolve;});
        const responseDelivered=new Promise(resolve=>{finish=resolve;});
        await page.route('**/api/intake?*',async route=>{
          if(new URL(route.request().url()).searchParams.get('branch_id')!==firstBranch.id)return route.continue();
          await delayed;
          try {await route.continue();} catch {} finally {finish();}
        });
        const pending=page.waitForRequest(req=>req.url().includes('branch_id='+firstBranch.id)&&req.url().includes('/api/intake?'));
        await branchControl.selectOption(firstBranch.id);await pending;
        await branchControl.selectOption(secondBranch.id);
        await dialog.locator('#general-registration_number').waitFor({state:'attached'});
        release();await responseDelivered;
        await dialog.locator('summary',{hasText:'Inscripción y contacto'}).click();
        assert.equal(await dialog.locator('#general-registration_number').inputValue(),'NAVEGADOR-2');
        const confirmation=dialog.locator('[name=confirm_shared_correction]');
        await dialog.locator('#occupation-exception').selectOption('No dispone');
        assert.equal(await confirmation.isChecked(),false);
        assert.equal(await confirmation.evaluate(input=>input.validity.valueMissing),true);
        await confirmation.check();
        await dialog.locator('#birth_date-exception').selectOption('No dispone');
        assert.equal(await confirmation.isChecked(),false);
        await dialog.locator('#birth_date-exception').selectOption('');
        await dialog.locator('[name=birth_date]').fill('1990-02-02');
        const occupationReason='Ocupación anterior desconocida en esta prueba';
        await dialog.locator('#occupation-reason').fill(occupationReason);
        await confirmation.check();
        await dialog.locator('#general-registration_number').fill('NAVEGADOR-2-EDITADA');
        let unlockDetail;
        const holdDetail=new Promise(resolve=>{unlockDetail=resolve;});
        await page.route('**/api/data?view=people&person='+id,async route=>{
          await holdDetail;
          try{await route.continue();}catch{}
        },{times:1});
        try{
          const detailRequest=page.waitForRequest(req=>req.url().includes('/api/data?view=people&person='+id));
          const edit=page.waitForResponse(response=>response.url().endsWith('/api/registration'));
          await save.click();
          assert.equal((await edit).status(),200);
          const sent=JSON.parse(lastRegistration.get('payload'));
          assert.equal(sent.confirm_shared_correction,true);
          assert.deepEqual(sent.shared_correction_snapshot,{fields:['occupation'],occupation:'Prueba',birth_date:'1990-02-02',declared_age:null});
          await detailRequest;
          await page.getByRole('status').filter({hasText:'Cambios guardados correctamente.'}).waitFor();
          await dialog.waitFor({state:'hidden'});
          await page.getByRole('button',{name:'Registrar persona',exact:true}).click();
          await dialog.getByRole('heading',{name:'Registrar persona',exact:true}).waitFor();
        } finally {unlockDetail();}
        await page.waitForLoadState('networkidle');
        await dialog.getByRole('heading',{name:'Registrar persona',exact:true}).waitFor();
        await dialog.getByRole('button',{name:'Cerrar ventana'}).click();
        assert.equal(await dialog.count(),0);
        assert.equal((await json(intakeQuery(secondBranch.id))).data.general.registration_number,'NAVEGADOR-2-EDITADA');
        assert.deepEqual((await json(intakeQuery(firstBranch.id))).data.general,{
          ...snapshot.general,exceptions:{...snapshot.general.exceptions,occupation:exception(occupationReason)},
        });
        {
          await page.setViewportSize({width:390,height:844});
          await page.getByLabel('Buscar registros').fill('Navegador Ficticia');
          await page.getByRole('button',{name:'Editar expediente de Navegador Ficticia'}).click();
          await dialog.locator('[name=branch_id]').selectOption(secondBranch.id);
          await dialog.locator('#general-registration_number').waitFor({state:'attached'});
          const mobile=await dialog.evaluate(element=>{
            element.scrollTop=100;
            const button=element.querySelector('button[type=submit]').getBoundingClientRect();
            const state={opacity:getComputedStyle(element).backgroundColor,scrolls:element.scrollTop>0,footerVisible:button.bottom<=window.innerHeight};
            element.scrollTop=0;
            return state;
          });
          assert.equal(mobile.opacity,'rgb(255, 255, 255)');
          assert.equal(mobile.scrolls,true);
          assert.equal(mobile.footerVisible,true);
          if(process.env.CLAMOR_REG_UI_CAPTURE)await page.screenshot({path:join(process.env.CLAMOR_REG_UI_CAPTURE,'editar-movil.png'),animations:'disabled'});
          await dialog.getByRole('button',{name:'Cerrar ventana'}).click();
          await page.setViewportSize({width:1280,height:800});
        }
      });
      await t.test('operador autorizado edita generales sin enviar confidenciales',async()=>{
        const branch=state.branches[0].id;
        const actor={userId:'test-account-browser-op@example.test',email:'browser-op@example.test',displayName:'Operador navegador',emailVerified:true};
        const grant=await action('user.save',{email:actor.email,username:'Operador_Browser',name:actor.displayName,role:'operator',active:1,branch_ids:[branch],confidential_branch_ids:[branch]});
        assert.equal(grant.status,200);
        const personal={first_name:'Prueba',last_name:'Operador',cedula:'REG-BROWSER-OP'};
        const unknown=registration(branch,{...personal,occupation:'',confidential:completeConfidential({pending_debt:'Privado de prueba'})});
        unknown.general.exceptions.occupation=exception();
        const {data:{id}}=await action('person.save',unknown);
        assert.ok(id);
        const another=registration(state.branches[1].id,{...personal,id,occupation:'Docente',birth_date:'1990-02-02'});
        assert.equal((await action('person.save',another)).status,200);
        const query='/api/intake?person_id='+id+'&branch_id='+branch;
        const before=(await json(query,{},actor)).data.confidential;
        assert.equal(before.pending_debt,'Privado de prueba');
        browserIdentity=actor;
        try {
          await open();
          await page.getByRole('button',{name:'Personas',exact:true}).click();
          await page.getByRole('button',{name:'Editar expediente de Prueba Operador'}).click();
          const dialog=page.getByRole('dialog');
          await dialog.locator('[name=branch_id]').selectOption(branch);
          await dialog.locator('summary',{hasText:'Inscripción y contacto'}).click();
          assert.equal(await dialog.locator('#confidential-pending_debt').count(),0);
          assert.equal(await dialog.locator('[name=occupation]').inputValue(),'Docente');
          assert.equal(await dialog.locator('[name=birth_date]').inputValue(),'1990-02-02');
          await dialog.locator('#general-registration_number').fill('OP-EDITADA');
          await page.route('**/api/data?view=people&person='+id,route=>route.fulfill({status:500,json:{error:'Detalle no disponible'}}),{times:1});
          const sent=page.waitForResponse(res=>res.url().endsWith('/api/registration'));
          await dialog.getByRole('button',{name:'Guardar cambios'}).click();
          const response=await sent;
          assert.equal(response.status(),200);
          assert.equal(Object.hasOwn(JSON.parse(lastRegistration.get('payload')),'confidential'),false);
          await dialog.waitFor({state:'hidden'});
          await page.getByRole('status').filter({hasText:'Cambios guardados correctamente.'}).waitFor();
          assert.equal(await page.getByRole('button',{name:'Registrar persona',exact:true}).isEnabled(),true);
        } finally {browserIdentity=owner;}
        const after=(await json(query)).data;
        assert.equal(after.general.registration_number,'OP-EDITADA');
        assert.deepEqual(after.confidential,before);
      });
    });
    await t.test('AC5/9: invitación obligatoria y rechazo de origen ajeno',async()=>{
      assert.equal((await json('/api/state',{}, {...viewer,email:'unknown@example.test'})).status,403);
      const csrf=await request('/api/action',{method:'POST',headers:{origin:'https://otro.test','content-type':'application/json'},body:JSON.stringify({action:'branch.save',payload:{name:'No debe crearse'}})});assert.equal(csrf.status,403);
    });
    await t.test('Alias: solo administrador asigna nombres válidos y únicos',async()=>{
      const payload={email:'alias@example.test',username:'Operador_Alias',name:'Prueba alias',role:'viewer',active:1,can_export:0,branch_ids:[]};
      assert.equal((await action('user.save',{...payload,username:undefined})).status,400);
      assert.equal((await action('user.save',{...payload,username:'JLCHOY77'})).status,400);
      const saved=await action('user.save',payload);assert.equal(saved.status,200,JSON.stringify(saved));
      assert.equal((await action('user.save',{...payload,email:'different@example.test',username:'operador_alias'})).status,409);
      assert.equal((await action('user.save',{...payload,username:'has spaces'})).status,400);
      const listed=await json('/api/data?view=users');assert.equal(listed.status,200);
      const listedUser=listed.data.rows.find(u=>u.id===saved.data.id);
      assert.equal(listedUser.username,payload.username);
      assert.equal((await action('user.save',{...listedUser,active:0})).status,200);
      const updated=(await json('/api/data?view=users')).data.rows.find(u=>u.id===saved.data.id);
      assert.equal(updated.username,payload.username);assert.equal(updated.active,0);
    });
    await t.test('AC1: expediente válido y cédula normalizada única',async()=>{
      person=await savePerson();assert.ok(person);
      assert.equal((await action('person.save',registration(state.branches[0].id,{first_name:'Otra',last_name:'Persona',cedula:'8 123456',declared_age:20,occupation:'Prueba'}))).status,409);
      const listed=await json('/api/data?view=people&q=ana%20maria');assert.equal(listed.status,200);assert.ok(listed.data.rows.some(p=>p.id===person));
      const accent=await json('/api/data?view=people&q=perez');assert.ok(accent.data.rows.some(p=>p.id===person));
    });
    await t.test('AC1: edades y datos inválidos se rechazan',async()=>{
      for(const changes of [{first_name:'  '},{declared_age:-1},{declared_age:121},{declared_age:2.5},{birth_date:'2999-01-01',declared_age:null}]){
        const r=await action('person.save',registration(state.branches[0].id,{first_name:'Prueba',last_name:'Inválida',cedula:'INV-'+JSON.stringify(changes),occupation:'Prueba',declared_age:20,...changes}));assert.equal(r.status,400,JSON.stringify(r));
      }
      second=await savePerson({cedula:'0-1-2',first_name:'Bebé',declared_age:0});
      const p=(await json('/api/data?view=people&person='+second)).data.rows[0];assert.equal(p.age,0);
    });
    await t.test('AC3: ingreso, estado y bloqueo de ingreso duplicado',async()=>{
      const r=await action('visit.enter',{person_id:person,branch_id:state.branches[0].id});assert.equal(r.status,200,JSON.stringify(r));visit=r.data.id;
      const present=await json('/api/data?view=present');assert.ok(present.data.rows.some(v=>v.id===visit));
      const p=(await json('/api/data?view=people&person='+person)).data.rows[0];assert.equal(p.status,'inside');
      assert.equal((await action('visit.enter',{person_id:person,branch_id:state.branches[1].id})).status,409);
    });
    await t.test('AC3: dos ingresos simultáneos producen solo una visita abierta',async()=>{
      const results=await Promise.all([action('visit.enter',{person_id:second,branch_id:state.branches[0].id}),action('visit.enter',{person_id:second,branch_id:state.branches[1].id})]);
      assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
      const count=await DB.prepare('SELECT COUNT(*) AS n FROM visits WHERE person_id=? AND exit_at IS NULL AND voided_at IS NULL').bind(second).first();assert.equal(count.n,1);
    });
    await t.test('AC3/4: sucursal desactivada permite salida y rechaza nuevo ingreso',async()=>{
      const b=state.branches[0];assert.equal((await action('branch.save',{...b,active:0})).status,200);
      assert.equal((await action('visit.exit',{id:visit,exit_notes:'Salida de prueba'})).status,200);
      assert.equal((await action('visit.enter',{person_id:person,branch_id:b.id})).status,400);
      assert.equal((await action('visit.exit',{id:visit})).status,409);
      assert.equal((await action('visit.enter',{person_id:person,branch_id:state.branches[1].id})).status,200);
      const history=(await json('/api/data?view=visits&person='+person)).data;assert.equal(history.total,2);
      await action('branch.save',{...b,active:1});
    });
    await t.test('AC3/8: fechas futuras, salida anterior y superposición se rechazan',async()=>{
      const p=await savePerson({cedula:'H-1',first_name:'Historial'});
      const future=new Date(Date.now()+86400000).toISOString();
      assert.equal((await action('visit.enter',{person_id:p,branch_id:state.branches[0].id,entry_at:future,reason:'Prueba'})).status,400);
      const entry=new Date(Date.now()-86400000).toISOString(), exit=new Date(Date.now()-82800000).toISOString();
      const v=await action('visit.enter',{person_id:p,branch_id:state.branches[0].id,entry_at:entry,reason:'Carga histórica de prueba'});assert.equal(v.status,200,JSON.stringify(v));
      assert.equal((await action('visit.exit',{id:v.data.id,exit_at:new Date(Date.now()-90000000).toISOString(),reason:'Prueba'})).status,400);
      assert.equal((await action('visit.exit',{id:v.data.id,exit_at:exit,reason:'Carga histórica de prueba'})).status,200);
      assert.equal((await action('visit.enter',{person_id:p,branch_id:state.branches[1].id,entry_at:new Date(Date.now()-84600000).toISOString(),reason:'Prueba solapamiento'})).status,409);
      assert.equal((await action('visit.void',{id:v.data.id,reason:''})).status,400);
      assert.equal((await action('visit.void',{id:v.data.id,reason:'Anulación de prueba'})).status,200);
      const audit=(await json('/api/data?view=audit')).data.rows;assert.ok(audit.some(a=>a.reason==='Anulación de prueba'));
    });
    await t.test('AC5: roles, sucursales y permisos aplicados en servidor',async()=>{
      let r=await action('user.save',{email:operator.email,username:'Operadora_1',name:'Operadora',role:'operator',active:1,can_export:0,branch_ids:[state.branches[0].id],confidential_branch_ids:[state.branches[0].id]});assert.equal(r.status,200,JSON.stringify(r));operatorId=r.data.id;
      r=await action('user.save',{email:viewer.email,username:'Consulta_1',name:'Consulta',role:'viewer',active:1,can_export:0,branch_ids:[state.branches[0].id]});assert.equal(r.status,200);viewerId=r.data.id;
      assert.equal((await action('person.save',{first_name:'No',last_name:'Debe',cedula:'NO',declared_age:20,occupation:'Prueba'},viewer)).status,403);
      assert.equal((await action('branch.save',{name:'No permitida'},operator)).status,403);
      assert.equal((await action('visit.enter',{person_id:person,branch_id:state.branches[1].id},operator)).status,403);
      assert.equal((await json('/api/data?view=users',{},operator)).status,403);
      assert.equal((await request('/api/export?report=people&format=xlsx',{},viewer)).status,403);
      const visits=await json('/api/data?view=visits',{},operator);assert.ok(visits.data.rows.every(v=>v.branch_id===state.branches[0].id));
      assert.equal((await json('/api/data?view=visits&branch='+state.branches[1].id,{},operator)).status,403);
      assert.ok((await action('user.save',{id:adminId,email:owner.email,name:'Admin',role:'viewer',active:0,can_export:0,branch_ids:[]})).status>=400);
      assert.equal((await action('user.save',{id:viewerId,email:viewer.email,name:'Consulta',role:'viewer',active:0,can_export:0,branch_ids:[state.branches[0].id]})).status,200);
      assert.equal((await json('/api/state',{},viewer)).status,403);
    });
    await t.test('corregir datos compartidos a desconocidos requiere admin y confirmación expresa',async()=>{
      const [a,b,c]=state.branches;
      const cedula='REG-COMPARTIDO', original=registration(c.id,{cedula,occupation:''});
      original.general.exceptions.occupation=exception('Motivo histórico propio');
      const {status,data:{id}}=await action('person.save',original);
      assert.equal(status,200);
      const known=registration(a.id,{id,cedula,birth_date:'1990-02-02'});
      assert.equal((await action('person.save',known)).status,200);
      assert.equal((await action('person.save',{...known,branch_id:b.id,occupation:'Analista',birth_date:'1991-03-05'})).status,200);
      const read=async()=>Object.fromEntries((await DB.prepare('SELECT branch_id,general_json FROM intakes WHERE person_id=?').bind(id).all()).results.map(row=>[row.branch_id,JSON.parse(row.general_json)]));
      const reserved=async()=> (await DB.prepare('SELECT data_json FROM intake_confidential c JOIN intakes i ON i.id=c.intake_id WHERE i.person_id=? ORDER BY i.branch_id').bind(id).all()).results;
      const before=await read(), confidentialBefore=await reserved();
      const shared_correction_snapshot={fields:['occupation','birth_date'],occupation:'Analista',birth_date:'1991-03-05',declared_age:null};
      const correction={...known,occupation:'',birth_date:null,shared_correction_snapshot};
      correction.general.exceptions.occupation=exception('Motivo compartido de prueba');
      correction.general.exceptions.birth_date=exception('Nacimiento no verificable en la prueba');
      const {confidential:_,...operatorChange}=correction;
      const only=registration(a.id,{cedula:'REG-SOLO-COMPARTIDO',birth_date:'1990-02-02'});
      const {data:{id:onlyId}}=await action('person.save',only);
      const denied=await register({...operatorChange,confirm_shared_correction:true},null,operator);
      const deniedOnly=await register({...operatorChange,id:onlyId,cedula:only.cedula,confirm_shared_correction:true},null,operator);
      assert.equal(denied.status,403);
      assert.deepEqual(denied,deniedOnly);
      for(const confirm of [undefined,'true',false]){
        assert.equal((await register({...correction,confirm_shared_correction:confirm})).status,409);
      }
      const missing=structuredClone(correction);
      delete missing.general.exceptions.birth_date;
      assert.equal((await register({...missing,confirm_shared_correction:true})).status,400);
      assert.deepEqual(await read(),before);
      const personBefore=(await json('/api/data?view=people&person='+id)).data.rows[0];
      assert.equal(personBefore.occupation,'Analista');
      assert.equal(personBefore.birth_date,'1991-03-05');
      assert.equal((await register({...correction,confirm_shared_correction:true})).status,200);
      const after=await read();
      assert.deepEqual(await reserved(),confidentialBefore);
      for(const branch of [b,c]){
        assert.deepEqual(after[branch.id],{...before[branch.id],exceptions:{...before[branch.id].exceptions,
          occupation:before[branch.id].exceptions.occupation||correction.general.exceptions.occupation,
          birth_date:before[branch.id].exceptions.birth_date||correction.general.exceptions.birth_date,
        }});
      }
      const personAfter=(await json('/api/data?view=people&person='+id)).data.rows[0];
      assert.equal(personAfter.occupation,'');
      assert.equal(personAfter.birth_date,null);
      const audits=(await DB.prepare('SELECT after_json FROM audit WHERE entity_id=?').bind(id).all()).results;
      assert.equal(JSON.stringify(audits).includes('Motivo compartido de prueba'),false);
    });
    await t.test('la confirmación corresponde al estado y al alcance vistos por el administrador',async()=>{
      const [a,b]=state.branches;
      const opened=registration(a.id,{cedula:'REG-CONFIRMACION-OBSOLETA'});
      const creation=await action('person.save',opened);
      assert.equal(creation.status,200);
      const {id}=creation.data;
      const concurrent=registration(b.id,{id,cedula:opened.cedula,birth_date:'1990-02-02'});
      assert.equal((await action('person.save',concurrent)).status,200);
      const observed={fields:['occupation'],occupation:opened.occupation,birth_date:null,declared_age:opened.declared_age};
      const stale={...opened,id,occupation:'',confirm_shared_correction:true,shared_correction_snapshot:observed};
      stale.general.exceptions.occupation=exception('Ocupación no verificada en la ficha ficticia');
      const read=()=>DB.prepare(`SELECT (SELECT row_to_json(p) FROM people p WHERE id=?) AS person,
        (SELECT json_agg(i ORDER BY i.id) FROM intakes i WHERE person_id=?) AS sheets,
        (SELECT count(*) FROM audit) AS audit`).bind(id,id).first();
      let before=await read();
      const rejected=await register(stale);
      assert.equal(rejected.status,409);
      assert.match(rejected.data.error,/recarga.*confirma/i);
      assert.deepEqual(await read(),before);
      assert.equal(before.person.birth_date,'1990-02-02');
      const current={...observed,birth_date:'1990-02-02',declared_age:null};
      const fresh={...stale,birth_date:current.birth_date,declared_age:null,shared_correction_snapshot:current};
      delete fresh.general.exceptions.birth_date;
      for (const invalid of [undefined,null,{...current,fields:['occupation','occupation']},{...current,declared_age:'32'},{...current,birth_date:'1990-02-31'}]){
        assert.equal((await register({...fresh,shared_correction_snapshot:invalid})).status,400);
      }
      assert.equal((await register({...fresh,shared_correction_snapshot:{...current,fields:['birth_date']}})).status,409);
      assert.deepEqual(await read(),before);
      assert.equal((await action('person.save',{...concurrent,occupation:'Analista'})).status,200);
      before=await read();
      assert.equal((await register(fresh)).status,409);
      assert.deepEqual(await read(),before);
      assert.equal((await register({...fresh,shared_correction_snapshot:{...current,occupation:'Analista'}})).status,200);
      const after=await read();
      assert.equal(after.person.birth_date,'1990-02-02');
      assert.equal(after.person.occupation,'');
      assert.deepEqual(JSON.parse(after.sheets.find(sheet=>sheet.branch_id===b.id).general_json).exceptions.occupation,
        fresh.general.exceptions.occupation);
    });
    const blankSignature=async background=>'data:image/png;base64,'+
      (await sharp({create:{width:600,height:200,channels:4,background}}).png().toBuffer()).toString('base64');
    await t.test('un PNG sin trazo se rechaza en las dos rutas de escritura',async()=>{
      const crop=await sharp({create:{width:400,height:100,channels:4,background:'#f4ecd8'}})
        .extend({top:0,left:0,bottom:100,right:200,background:'#00000000'}).png().toBuffer();
      for(const png of [await blankSignature('#00000000'),await blankSignature('#ffffffff'),'data:image/png;base64,'+crop.toString('base64')]){
        const payload=registration(state.branches[0].id,{cedula:'REG-FIRMA-VACIA'});
        payload.general.participant_signature=png;
        delete payload.general.exceptions.participant_signature;
        const creation=await register(payload);
        assert.equal(creation.status,400);
        assert.match(creation.data.error,/firma.*contenido/i);
        const update=await action('intake.save',{person_id:second,branch_id:payload.branch_id,general:payload.general});
        assert.equal(update.status,400);
        assert.match(update.data.error,/firma.*contenido/i);
      }
    });
    await t.test('registro multipart rechaza sucursal, omisiones, cruces de permiso e imágenes inválidas sin escribir',async()=>{
      const branch=state.branches[0].id;
      const fresh=()=>registration(branch,{cedula:'REG-ERROR'});
      const inactive=await action('branch.save',{name:'Inactiva registro',active:0});
      assert.equal(inactive.status,200);
      const before=(await json('/api/data?view=people')).data.total;
      for(const [value,status] of [['',400],['no-existe',404],[inactive.data.id,400]]){
        assert.equal((await register({...fresh(),branch_id:value})).status,status);
      }
      const {confidential:_,...publicPayload}=fresh();
      assert.equal((await register({...publicPayload,branch_id:state.branches[1].id},null,operator)).status,403);
      assert.equal((await register(fresh(),null,operator)).status,403);
      for(const change of [
        data=>delete data.general.exceptions.email,
        data=>data.general.exceptions.email=exception('  '),
        data=>data.general.exceptions.sexual_orientation=exception(),
        data=>data.confidential.exceptions.hiv_other=exception('  '),
        data=>data.general.email='contradictorio@example.test',
        data=>data.general.participant_signature='data:image/png;base64,AAAA',
        data=>delete data.confidential,
      ]){
        const payload=fresh();change(payload);
        assert.equal((await register(payload)).status,400);
      }
      assert.equal((await register({...fresh(),notes:'a'.repeat(1024*1024)})).status,413);
      const invalid=fresh();delete invalid.general.exceptions.photo;
      assert.equal((await register(invalid,new File(['contenido inválido'],'foto.png',{type:'image/png'}))).status,400);
      assert.equal((await register(invalid,new File([Buffer.alloc(5*1024*1024+1)],'grande.png',{type:'image/png'}))).status,400);
      assert.equal((await json('/api/data?view=people')).data.total,before);
      assert.equal((await json('/api/dashboard')).data.people,before);
    });
    await t.test('ficha sin visita aparece a consulta autorizada y nunca expone antecedentes',async()=>{
      const grant={id:viewerId,email:viewer.email,name:'Consulta',username:'Consulta_1',role:'viewer',active:1,branch_ids:[state.branches[0].id]};
      assert.equal((await action('user.save',grant)).status,200);
      try{
        const {confidential:_,...payload}=registration(state.branches[0].id,{cedula:'REG-SCOPED'});
        const before=(await json('/api/dashboard',{},viewer)).data.people;
        const result=await register(payload,null,operator);
        assert.equal(result.status,200,JSON.stringify(result.data));
        const id=result.data.id,query='/api/intake?person_id='+id+'&branch_id='+payload.branch_id;
        assert.equal((await json('/api/dashboard',{},viewer)).data.people,before+1);
        assert.equal((await json('/api/data?view=people&person='+id+'&branch='+payload.branch_id,{},viewer)).data.total,1);
        assert.equal((await json('/api/data?view=people&person='+legacyId,{},viewer)).data.total,0);
        assert.equal((await json('/api/data?view=present&person='+id)).data.total,0);
        assert.equal((await json(query,{},viewer)).data.confidential,null);
        assert.deepEqual((await json(query)).data.confidential,{});
      }finally{await action('user.save',{...grant,active:0});}
    });
    await t.test('si falla la foto en PostgreSQL se revierten persona, ficha y auditoría; una cédula concurrente queda única',async()=>{
      const payload=registration(state.branches[0].id,{cedula:'REG-ATOMIC'});
      delete payload.general.exceptions.photo;
      const photo=new File([await readFile(join(root,'tests/fixtures/valid.png'))],'foto.png',{type:'image/png'});
      const counts=async()=>JSON.stringify(await DB.prepare('SELECT (SELECT count(*) FROM people) AS people,(SELECT count(*) FROM intakes) AS intakes,(SELECT count(*) FROM photos) AS photos,(SELECT count(*) FROM audit) AS audit').first());
      const before=await counts();
      await DB.prepare('ALTER TABLE photos ADD CONSTRAINT test_registration_photo CHECK (size < 0) NOT VALID').run();
      try{
        assert.equal((await register(payload,photo)).status,500);
        assert.equal(await counts(),before);
      }finally{await DB.prepare('ALTER TABLE photos DROP CONSTRAINT test_registration_photo').run();}
      const results=await Promise.all([register(payload,photo),register(payload,photo)]);
      assert.deepEqual(results.map(result=>result.status).sort(),[200,409]);
      const [{id}]=(await json('/api/data?view=people&q=REG-ATOMIC')).data.rows;
      assert.equal((await json('/api/data?view=people&q=REG-ATOMIC')).data.total,1);
      assert.equal((await request('/api/photo/'+id)).headers.get('cache-control'),'private, no-store');
      assert.equal((await json('/api/data?view=visits&person='+id)).data.total,0);
    });
    await t.test('AC9: fotos privadas, contenido real y vista posterior',async()=>{
      assert.equal((await request('/api/photo/'+person,{},null)).status,401);
      const bad=new FormData();bad.set('file',new File(['no es una imagen'],'foto.png',{type:'image/png'}));
      assert.equal((await request('/api/photo/'+person,{method:'POST',body:bad})).status,400);
      const png=await readFile(join(root,'tests/fixtures/valid.png'));
      const good=new FormData();good.set('file',new File([png],'foto.png',{type:'image/png'}));
      const uploaded=await request('/api/photo/'+person,{method:'POST',body:good});assert.equal(uploaded.status,200,await uploaded.text());
      const image=await request('/api/photo/'+person);assert.equal(image.status,200);assert.match(image.headers.get('content-type'),/image\/png/);assert.ok((await image.arrayBuffer()).byteLength>0);
    });
    await t.test('AC7: Excel y PDF reales con filtros y cédulas como texto',async()=>{
      const xlsx=await request('/api/export?report=people&format=xlsx&q=ana');assert.equal(xlsx.status,200);
      const buffer=Buffer.from(await xlsx.arrayBuffer());assert.equal(buffer.subarray(0,2).toString(),'PK');
      const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(buffer);const values=[];workbook.eachSheet(s=>s.eachRow(r=>r.eachCell(c=>values.push(c.value))));assert.ok(values.includes('8-123-456'));assert.ok(!values.includes('0-1-2'));
      const pdf=await request('/api/export?report=people&format=pdf');assert.equal(pdf.status,200);const doc=await PDFDocument.load(await pdf.arrayBuffer());assert.ok(doc.getPageCount()>=1);
      assert.equal((await request('/api/export?report=history&format=pdf')).status,400);
    });
    async function spreadsheet(query,identity=owner){
      const response=await request('/api/export?'+new URLSearchParams({format:'xlsx',...query}),{},identity);
      assert.equal(response.status,200,await response.clone().text());
      const wb=new ExcelJS.Workbook();await wb.xlsx.load(Buffer.from(await response.arrayBuffer()));
      const sh=wb.worksheets[0],headers=sh.getRow(5).values.slice(1),rows=[];
      for(let n=6;n<=sh.rowCount;n++)rows.push(sh.getRow(n).values.slice(1));
      return {headers,rows,wb};
    }
    async function closedVisit(person_id,branch_id,entry_at,exit_at){
      const entered=await action('visit.enter',{person_id,branch_id,entry_at,reason:'Visita histórica de prueba'});assert.equal(entered.status,200,JSON.stringify(entered));
      if(exit_at){const exited=await action('visit.exit',{id:entered.data.id,exit_at,reason:'Salida histórica de prueba'});assert.equal(exited.status,200,JSON.stringify(exited));}
      return entered.data.id;
    }
    await t.test('AC1/2: edición de expediente y edad por cumpleaños real',async()=>{
      const p=await savePerson({cedula:'EDIT-1',first_name:'Nombre original'});
      const updated=await action('person.save',registration(state.branches[0].id,{id:p,first_name:'Nombre editado',last_name:'Verificada',cedula:'EDIT-1',occupation:'Analista',birth_date:'2000-12-31',notes:'Cambio conservado'}));assert.equal(updated.status,200);
      const record=(await json('/api/data?view=people&person='+p)).data.rows[0];
      const localToday=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Panama',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
      const expected=Number(localToday.slice(0,4))-2000-(localToday.slice(5)<'12-31'?1:0);
      assert.equal(record.age,expected);assert.equal(record.first_name,'Nombre editado');assert.equal(record.notes,'Cambio conservado');assert.equal(record.declared_age,null);
    });
    await t.test('AC2: paginación estable sin duplicados ni omisiones con nombres iguales',async()=>{
      const ids=[];for(let i=0;i<7;i++)ids.push(await savePerson({cedula:'PAGE-'+i,first_name:'Mismo nombre',last_name:'Paginación'}));
      const query='/api/data?view=people&q=paginacion&sort=name';
      const full=(await json(query+'&pageSize=100')).data.rows.map(x=>x.id),paged=[];
      for(let page=1;page<=3;page++){const r=(await json(query+'&pageSize=3&page='+page)).data;assert.equal(r.total,7);paged.push(...r.rows.map(x=>x.id));}
      assert.deepEqual(paged,full);assert.equal(new Set(paged).size,7);assert.deepEqual([...paged].sort(),[...ids].sort());
    });
    await t.test('AC4: nueva sucursal, normalización y renombre conservan historial',async()=>{
      const b=await action('branch.save',{name:'Sucursal de pruebas',address:'Dirección ficticia',active:1});assert.equal(b.status,200);
      assert.equal((await action('branch.save',{name:'  SUCURSAL   DE PRUEBAS  ',active:1})).status,409);
      const p=await savePerson({cedula:'BRANCH-1'});const v=await closedVisit(p,b.data.id,'2020-01-01T15:00:00.000Z','2020-01-01T16:00:00.000Z');
      assert.equal((await action('branch.save',{id:b.data.id,name:'Sucursal renombrada',active:1})).status,200);
      const row=(await json('/api/data?view=visits&person='+p)).data.rows.find(x=>x.id===v);assert.equal(row.branch_name,'Sucursal renombrada');
      assert.equal((await action('person.save',registration(b.data.id,{id:p,cedula:'BRANCH-1'}))).status,200);
      assert.equal((await action('branch.save',{id:b.data.id,name:'Sucursal inactiva renombrada',active:0})).status,200);
      const listed=(await json('/api/data?view=people&person='+p)).data.rows[0];
      assert.deepEqual(listed.intake_branches.find(branch=>branch.id===b.data.id),{id:b.data.id,name:'Sucursal inactiva renombrada'});
    });
    const scopedViewer={userId:'test-scoped-viewer',email:'scoped@example.test',displayName:'Consulta limitada',fullName:'Consulta limitada',emailVerified:true};
    let scopedViewerId,confidential,restrictedPerson;
    await t.test('AC5/9 A: visita histórica autorizada no revela presencia actual de otra sucursal',async()=>{
      const r=await action('user.save',{email:scopedViewer.email,username:'Consulta_2',name:scopedViewer.displayName,role:'viewer',active:1,can_export:1,branch_ids:[state.branches[0].id]});assert.equal(r.status,200);scopedViewerId=r.data.id;
      confidential=await savePerson({cedula:'SCOPE-1',first_name:'Confidencial'},state.branches[1].id);
      await closedVisit(confidential,state.branches[0].id,'2020-02-01T15:00:00.000Z','2020-02-01T16:00:00.000Z');
      await closedVisit(confidential,state.branches[1].id,'2020-02-02T15:00:00.000Z',null);
      const visible=(await json('/api/data?view=people&person='+confidential,{},scopedViewer)).data.rows;assert.equal(visible.length,1);
      assert.equal(visible[0].status,'outside');for(const key of ['current_branch','current_branch_id','open_visit_id'])assert.equal(visible[0][key],null,key+' debe estar oculto');
      assert.deepEqual(visible[0].intake_branches,[]);
      assert.equal((await json('/api/data?view=people&status=inside&person='+confidential,{},scopedViewer)).data.total,0);
      assert.equal((await json('/api/data?view=people&status=outside&person='+confidential,{},scopedViewer)).data.total,1);
      assert.equal((await json('/api/data?view=people&branch='+state.branches[1].id,{},scopedViewer)).status,403);
      const exported=await spreadsheet({report:'people',q:'Confidencial'},scopedViewer);assert.equal(exported.rows.length,1);
      assert.equal(exported.rows[0][exported.headers.indexOf('Estado')],'Fuera');assert.ok(!exported.rows.flat().includes(state.branches[1].name));
      const localBranch=state.branches[0];
      await action('person.save',registration(localBranch.id,{id:confidential,cedula:'SCOPE-1',first_name:'Confidencial'}));
      const scoped=(await json('/api/data?view=people&person='+confidential,{},scopedViewer)).data.rows[0];
      assert.deepEqual(scoped.intake_branches,[{id:localBranch.id,name:localBranch.name}]);
      assert.equal(scoped.current_branch,null);
      const adminRow=(await json('/api/data?view=people&person='+confidential)).data.rows[0];
      assert.equal(adminRow.intake_branches.length,2);
      const operatorRow=(await json('/api/data?view=people&person='+confidential,{},operator)).data.rows[0];
      assert.deepEqual(operatorRow.intake_branches,[{id:localBranch.id,name:localBranch.name}]);
    });
    await t.test('AC5/9: consulta no accede a expediente ni foto exclusivamente ajenos',async()=>{
      restrictedPerson=await savePerson({cedula:'SECRET-1',first_name:'Solo otra sucursal'},state.branches[1].id);
      await closedVisit(restrictedPerson,state.branches[1].id,'2020-03-01T15:00:00.000Z','2020-03-01T16:00:00.000Z');
      const file=new FormData();file.set('file',new File([await readFile(join(root,'tests/fixtures/valid.png'))],'photo.png',{type:'image/png'}));assert.equal((await request('/api/photo/'+restrictedPerson,{method:'POST',body:file})).status,200);
      assert.equal((await json('/api/data?view=people&person='+restrictedPerson,{},scopedViewer)).data.total,0);
      assert.equal((await request('/api/photo/'+restrictedPerson,{},scopedViewer)).status,403);
    });
    await t.test('AC5: exportación y asignaciones revocadas surten efecto inmediatamente',async()=>{
      assert.equal((await action('user.save',{id:scopedViewerId,email:scopedViewer.email,name:scopedViewer.displayName,role:'viewer',active:1,can_export:0,branch_ids:[]})).status,200);
      assert.equal((await request('/api/export?report=people&format=xlsx',{},scopedViewer)).status,403);
      assert.equal((await json('/api/data?view=people',{},scopedViewer)).data.total,0);
      assert.equal((await json('/api/data?view=visits',{},scopedViewer)).data.total,0);
      assert.equal((await json('/api/dashboard',{},scopedViewer)).data.people,0);
    });
    await t.test('AC6: autoría no conserva acceso a foto tras revocación',async()=>{
      const grant={id:scopedViewerId,email:scopedViewer.email,name:scopedViewer.displayName,role:'operator',active:1,can_export:0,branch_ids:[state.branches[0].id]};
      assert.equal((await action('user.save',grant)).status,200);
      const {confidential:_,...payload}=registration(state.branches[0].id,{first_name:'Autoría',last_name:'Prueba',cedula:'PHOTO-REVOKE',declared_age:30,occupation:'Prueba'});
      const created=await action('person.save',payload,scopedViewer);assert.equal(created.status,200);
      // Simulate a legacy person created before the mandatory branch intake.
      await DB.prepare('DELETE FROM intakes WHERE person_id=?').bind(created.data.id).run();
      const form=new FormData();form.set('file',new File([await readFile(join(root,'tests/fixtures/valid.png'))],'photo.png',{type:'image/png'}));
      assert.equal((await request('/api/photo/'+created.data.id,{method:'POST',body:form},scopedViewer)).status,200);
      const partial={person_id:created.data.id,branch_id:state.branches[0].id,general:{}};
      assert.equal((await action('intake.save',partial,scopedViewer)).status,400);
      delete payload.general.exceptions.photo;
      assert.equal((await action('intake.save',{...partial,general:payload.general},scopedViewer)).status,200);
      assert.equal((await action('user.save',{...grant,branch_ids:[state.branches[1].id]})).status,200);
      assert.equal((await request('/api/photo/'+created.data.id,{},scopedViewer)).status,403,'Una ficha en la sucursal anterior limita el acceso aunque no haya visitas');
      assert.equal((await action('user.save',{...grant,role:'viewer',branch_ids:[]})).status,200);
      assert.equal((await request('/api/photo/'+created.data.id,{},scopedViewer)).status,403);
    });
    await t.test('AC9 B: PNG, JPEG y WebP válidos se recodifican en fotos privadas válidas y limitadas',async()=>{
      for(const [extension,type] of [['png','image/png'],['jpg','image/jpeg'],['webp','image/webp']]){
        const bytes=await readFile(join(root,'tests/fixtures/valid.'+extension)),form=new FormData();form.set('file',new File([bytes],'valid.'+extension,{type}));
        const result=await request('/api/photo/'+person,{method:'POST',body:form});assert.equal(result.status,200,await result.text());
        const downloaded=await request('/api/photo/'+person);assert.equal(downloaded.headers.get('content-type'),type);const stored=Buffer.from(await downloaded.arrayBuffer());assert.ok(stored.length>0&&stored.length<=400*1024);const metadata=await sharp(stored).metadata();assert.equal(metadata.format,extension==='jpg'?'jpeg':extension);assert.equal(metadata.exif,undefined);assert.equal(metadata.xmp,undefined);const original=await sharp(bytes).metadata();assert.ok(metadata.width>0&&metadata.width<=original.width);assert.ok(metadata.height>0&&metadata.height<=original.height);assert.equal(downloaded.headers.get('cache-control'),'private, no-store');
      }
    });
    await t.test('AC9 B: cabeceras falsas, truncamientos y exceso de tamaño no sustituyen foto válida',async()=>{
      const png=await readFile(join(root,'tests/fixtures/valid.png'));
      const valid=new FormData();valid.set('file',new File([png],'valid.png',{type:'image/png'}));assert.equal((await request('/api/photo/'+person,{method:'POST',body:valid})).status,200);
      const retained=Buffer.from(await (await request('/api/photo/'+person)).arrayBuffer());
      const invalid=[Buffer.from('89504e470d0a1a0a00000000494844520000000000000000','hex'),png.subarray(0,png.length-8),Buffer.from([255,216,255,224,0,0,255,217]),Buffer.from('RIFF0000WEBPVP8X0000000000000000')];
      for(const bytes of invalid){const form=new FormData();form.set('file',new File([bytes],'false.png',{type:'image/png'}));assert.equal((await request('/api/photo/'+person,{method:'POST',body:form})).status,400);}
      const oversized=new FormData();oversized.set('file',new File([Buffer.alloc(5*1024*1024+1)],'large.png',{type:'image/png'}));assert.equal((await request('/api/photo/'+person,{method:'POST',body:oversized})).status,400);
      assert.deepEqual(Buffer.from(await (await request('/api/photo/'+person)).arrayBuffer()),retained);
    });
    await t.test('AC8: corrección autorizada conserva segundos y auditoría exacta de antes y después',async()=>{
      const p=await savePerson({cedula:'CORRECT-1'}),b=state.branches[0].id;
      await closedVisit(p,b,'2021-01-01T15:00:30.123Z','2021-01-01T15:01:30.456Z');
      const v=await closedVisit(p,b,'2021-01-01T15:01:40.789Z','2021-01-01T15:02:00.999Z');
      const before=await DB.prepare('SELECT * FROM visits WHERE id=?').bind(v).first();
      const payload={id:v,branch_id:b,entry_at:before.entry_at,exit_at:before.exit_at,entry_notes:'Observación corregida',exit_notes:before.exit_notes,reason:'Corrección solo de observaciones'};
      assert.equal((await action('visit.correct',payload)).status,200);
      const after=await DB.prepare('SELECT * FROM visits WHERE id=?').bind(v).first();assert.equal(after.entry_at,before.entry_at);assert.equal(after.exit_at,before.exit_at);assert.equal(after.entry_notes,'Observación corregida');
      const row=await DB.prepare("SELECT * FROM audit WHERE action='visit.correct' AND entity_id=?").bind(v).first();assert.equal(row.reason,payload.reason);assert.deepEqual(JSON.parse(row.before_json),before);assert.deepEqual(JSON.parse(row.after_json),after);
      const count=await DB.prepare('SELECT COUNT(*) AS n FROM audit WHERE entity_id=?').bind(v).first();
      for(const [changes,identity,status] of [[{},operator,403],[{reason:''},owner,400],[{entry_at:'2021-01-01T15:01:00.000Z'},owner,409]]){const r=await action('visit.correct',{...payload,...changes},identity);assert.equal(r.status,status,JSON.stringify(r));}
      assert.deepEqual(await DB.prepare('SELECT * FROM visits WHERE id=?').bind(v).first(),after);assert.equal((await DB.prepare('SELECT COUNT(*) AS n FROM audit WHERE entity_id=?').bind(v).first()).n,count.n);
    });
    await t.test('AC6: panel cuenta por evento del día Panamá, sucursal y excluye anulaciones',async()=>{
      const created=await action('branch.save',{name:'Panel de pruebas',active:1});assert.equal(created.status,200);const branch=created.data.id;
      const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Panama',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
      const start=day+'T05:00:00.000Z',before=new Date(Date.parse(start)-1000).toISOString();
      const p1=await savePerson({cedula:'DASH-1'}),p2=await savePerson({cedula:'DASH-2'}),p3=await savePerson({cedula:'DASH-VOID'});
      await closedVisit(p1,branch,before,start);await closedVisit(p2,branch,start,null);const v=await closedVisit(p3,branch,start,null);assert.equal((await action('visit.void',{id:v,reason:'Excluir de métricas'})).status,200);
      const dashboard=await json('/api/dashboard?branch='+branch);assert.equal(dashboard.status,200);assert.equal(dashboard.data.present,1);assert.equal(dashboard.data.entries,1);assert.equal(dashboard.data.exits,1);
      assert.equal(dashboard.data.by_branch.length,1);assert.equal(dashboard.data.by_branch[0].id,branch);assert.ok(dashboard.data.recent.every(x=>!x.voided_at&&x.branch_id===branch));
      assert.equal((await json('/api/dashboard?branch='+branch,{},operator)).status,403);
      const scoped=await json('/api/dashboard',{},operator);assert.ok(scoped.data.by_branch.every(x=>x.id===state.branches[0].id));
    });
    let reportBranch,reportPerson,offsetVisit;
    await t.test('AC7 C: reportes por ingreso/salida respetan límites Panamá y no filtros ocultos',async()=>{
      const b=await action('branch.save',{name:'Reportes de pruebas',active:1});assert.equal(b.status,200);reportBranch=b.data.id;
      const pBefore=await savePerson({cedula:'REPORT-BEFORE'});reportPerson=await savePerson({cedula:'REPORT-START'});const pLast=await savePerson({cedula:'REPORT-LAST'}),pAfter=await savePerson({cedula:'REPORT-AFTER'}),pVoid=await savePerson({cedula:'REPORT-VOID'});
      await closedVisit(pBefore,reportBranch,'2020-06-02T04:59:59.999Z','2020-06-02T05:00:00.000Z');
      await closedVisit(reportPerson,reportBranch,'2020-06-02T05:00:00.000Z','2020-06-03T05:00:00.000Z');
      await closedVisit(pLast,reportBranch,'2020-06-03T04:59:59.999Z',null);await closedVisit(pAfter,reportBranch,'2020-06-03T05:00:00.000Z',null);
      const v=await closedVisit(pVoid,reportBranch,'2020-06-02T12:00:00.000Z','2020-06-02T13:00:00.000Z');await action('visit.void',{id:v,reason:'Anulación para métricas'});
      const query={branch:reportBranch,from:'2020-06-02',to:'2020-06-02',person:pBefore,dateField:'exit'};
      const entries=await spreadsheet({report:'entries',...query});assert.deepEqual(entries.rows.map(r=>r[2]).sort(),['REPORT-LAST','REPORT-START']);
      const exits=await spreadsheet({report:'exits',...query,dateField:'entry'});assert.deepEqual(exits.rows.map(r=>r[2]),['REPORT-BEFORE']);
      const branches=await spreadsheet({report:'branches',...query});assert.equal(branches.rows.length,1);assert.equal(branches.rows[0][0],'Reportes de pruebas');assert.equal(Number(branches.rows[0][1]),2);
      const daily=await spreadsheet({report:'daily',...query});assert.equal(daily.rows.length,1);assert.equal(daily.rows[0][0],'02/06/2020');assert.equal(Number(daily.rows[0][1]),2);assert.equal(Number(daily.rows[0][2]),1);
    });
    await t.test('AC7: todas las familias exportan Excel y PDF funcionales',async()=>{
      const present=await spreadsheet({report:'present',branch:reportBranch,person:'persona-oculta'});assert.deepEqual(present.rows.map(r=>r[2]).sort(),['REPORT-AFTER','REPORT-LAST']);
      const history=await spreadsheet({report:'history',person:reportPerson});assert.equal(history.rows.length,1);assert.equal(history.rows[0][2],'REPORT-START');
      const voids=await spreadsheet({report:'void',branch:reportBranch});assert.equal(voids.rows.length,1);assert.equal(voids.rows[0][2],'REPORT-VOID');assert.equal(voids.rows[0][6],'Anulado');
      const people=await spreadsheet({report:'people',q:'REPORT',person:'persona-oculta'});assert.equal(people.rows.length,5);
      for(const report of ['people','present','entries','exits','history','branches','daily','void']){
        const q={report,format:'pdf',...(report==='history'?{person:reportPerson}:{branch:reportBranch})};
        const response=await request('/api/export?'+new URLSearchParams(q));assert.equal(response.status,200);assert.ok((await PDFDocument.load(await response.arrayBuffer())).getPageCount()>=1);
      }
    });
    await t.test('AC7: Excel neutraliza textos con apariencia de fórmula',async()=>{
      await savePerson({cedula:'FORM-1',first_name:'=SUM(1,2)',occupation:'+Ocupación'});
      const result=await spreadsheet({report:'people',q:'FORM-1'});assert.equal(result.rows.length,1);assert.equal(result.rows[0][0],"'=SUM(1,2)");assert.equal(result.rows[0][4],"'+Ocupación");assert.equal(typeof result.wb.worksheets[0].getRow(6).getCell(1).value,'string');
    });
    await t.test('AC3 F: SQL compara instantes con offsets, rechaza inválidos y protege UPDATE',async()=>{
      const p=await savePerson({cedula:'OFFSET-1'}),b=state.branches[0].id,timestamp=new Date().toISOString();offsetVisit='offset-test-first';
      const insert=(id,entry,exit)=>DB.prepare('INSERT INTO visits(id,person_id,branch_id,entry_at,exit_at,entry_user,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)').bind(id,p,b,entry,exit,'Prueba SQL',timestamp,timestamp).run();
      await insert(offsetVisit,'2020-01-01T10:00:00-05:00','2020-01-01T11:00:00-05:00');
      await assert.rejects(()=>insert('offset-overlap','2020-01-01T15:30:00.000Z','2020-01-01T16:30:00.000Z'),/overlap/i);
      await assert.rejects(()=>insert('invalid-time','fecha-no-válida','2020-01-02T16:30:00.000Z'),/invalid|date/i);
      await assert.rejects(()=>insert('reversed-time','2020-01-02T16:00:00.000Z','2020-01-02T10:00:00-05:00'),/invalid|date/i);
      await insert('offset-adjacent','2020-01-01T16:00:00.000Z','2020-01-01T17:00:00.000Z');
      await assert.rejects(()=>DB.prepare('UPDATE visits SET entry_at=? WHERE id=?').bind('2020-01-01T15:59:00.000Z','offset-adjacent').run(),/overlap/i);
      assert.equal((await DB.prepare('SELECT entry_at FROM visits WHERE id=?').bind('offset-adjacent').first()).entry_at,'2020-01-01T16:00:00.000Z');
    });
    await t.test('AC8: auditoría no se puede editar ni borrar directamente',async()=>{
      await assert.rejects(()=>DB.prepare('UPDATE audit SET reason=?').bind('Alteración').run());
      await assert.rejects(()=>DB.prepare('DELETE FROM audit').run());
    });
    let expectedIntake;
    await t.test('AC3/4/7: ficha HTTP conserva cinco firmas y confidencial por sucursal',async()=>{
      const fields={nationality:'Panameña',family_contacts:[{relationship:'Madre',name:'Familiar ficticio',phone:'60000000',age:'60',email:'family@example.test',occupation:'Docente'}]};
      for(const key of ['participant_signature','director_signature','commitment_signature','guardian_signature','representative_signature']){const bytes=await sharp(randomBytes(200*100*3),{raw:{width:200,height:100,channels:3}}).png().toBuffer();assert.ok(bytes.length<61440);fields[key]='data:image/png;base64,'+bytes.toString('base64');}
      const general=completeGeneral(fields);
      delete general.exceptions.occupation;delete general.exceptions.photo;
      const query='/api/intake?person_id='+person+'&branch_id='+state.branches[0].id;
      const payload={person_id:person,branch_id:state.branches[0].id,general,confidential:completeConfidential({medical_allergies:'CONFIDENTIAL-ROUNDTRIP',pending_causes:'Nota voluntaria',sexual_orientation:'DECLARACIÓN DE PRUEBA'})};
      const saved=await action('intake.save',payload);assert.equal(saved.status,200,JSON.stringify(saved.data));
      expectedIntake=(await json(query)).data;assert.deepEqual(expectedIntake.general,general);assert.ok(JSON.stringify(expectedIntake.general).length>400000);
      assert.equal((await json(query,{},operator)).data.confidential.medical_allergies,'CONFIDENTIAL-ROUNDTRIP');
      assert.equal((await action('intake.save',payload,operator)).status,403);
      const opRow=await DB.prepare('SELECT * FROM users WHERE id=?').bind(operatorId).first();
      const grant={id:operatorId,email:operator.email,name:opRow.name,role:'operator',active:1,can_export:0,branch_ids:[state.branches[0].id],confidential_branch_ids:[]};
      assert.equal((await action('user.save',grant)).status,200);
      assert.equal((await json(query,{},operator)).data.confidential,null);
      assert.equal((await json('/api/intake?person_id='+person+'&branch_id='+state.branches[1].id,{},operator)).status,403);
      assert.equal((await action('user.save',{...grant,confidential_branch_ids:grant.branch_ids})).status,200);
      assert.equal((await json(query,{},operator)).data.confidential.medical_allergies,'CONFIDENTIAL-ROUNDTRIP');
    });
    await t.test('AC7: transporte HTTP devuelve errores JSON y rechaza operadores',async()=>{
      const start={method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({size:2})};
      const denied=await request('/api/restore-upload/start',start,operator);assert.equal(denied.status,403);assert.equal(typeof (await denied.json()).error,'string');
      const begun=await json('/api/restore-upload/start',start);assert.equal(begun.status,200);
      const id=begun.data.id;
      try{
        assert.equal((await request('/api/restore-upload/chunk?id='+id+'&index=0',{method:'POST',body:'{}'})).status,200);
        const rejected=await json('/api/restore-upload/finish',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,reason:'Prueba de archivo inválido'})});
        assert.equal(rejected.status,400);assert.equal(typeof rejected.data.error,'string');
      }finally{await request('/api/restore-upload/cancel',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id})});}
    });
    let downloadedBackup;
    await t.test('AC10: copia completa incluye datos y foto y no permite acceso operador',async()=>{
      assert.equal((await request('/api/backup',{},operator)).status,403);
      const beforePrepare=(await json('/api/state')).data.last_backup;
      const prepare=await action('backup.create',{});assert.equal(prepare.status,200);assert.equal(prepare.data.requires_download,true);assert.equal(prepare.data.download_url,'/api/backup');assert.equal((await json('/api/state')).data.last_backup,beforePrepare,'Preparar descarga no acredita una copia generada');
      const stamp='2022-01-01T12:00:00Z';
      await DB.prepare("INSERT INTO intakes(id,person_id,branch_id,general_json,created_at,updated_at) VALUES('legacy-sheet',?,?,?,?,?)").bind(legacyId,state.branches[0].id,JSON.stringify({nationality:'Dato anterior',participant_signature:await blankSignature('#00000000')}),stamp,stamp).run();
      await DB.prepare("INSERT INTO intake_confidential(intake_id,data_json,updated_at) VALUES('legacy-sheet',?,?)").bind(JSON.stringify({conduct_notes:'Texto histórico',pending_causes:'Nota anterior'}),stamp).run();
      const response=await request('/api/backup');assert.equal(response.status,200);const backup=await response.json();downloadedBackup=backup;verifyBackup(backup);
      const text=JSON.stringify(backup);assert.ok(text.includes('8-123-456'));assert.ok(text.includes('image/png')||text.includes('photos')||text.includes('files'));
      const updated=(await json('/api/state')).data;assert.ok(updated.last_backup);
    });
    await t.test('AC10: restauración íntegra en base nueva y rechazo previo de copia alterada',async()=>{
      await closeDatabase();
      restorePostgres=await startTestPostgres();
      const restoreDB=app.database();
      assert.equal((await json('/api/setup',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,200);
      const altered=structuredClone(downloadedBackup);altered.data.people[0].first_name='Contenido alterado';
      const bad=new FormData();bad.set('reason','Prueba de integridad');bad.set('file',new File([JSON.stringify(altered)],'alterado.json',{type:'application/json'}));
      const rejected=await request('/api/restore',{method:'POST',body:bad});assert.equal(rejected.status,400,await rejected.text());
      assert.equal((await json('/api/data?view=people')).data.total,0,'El rechazo no debe insertar expedientes');
      const fakePhoto=structuredClone(downloadedBackup),fakeBytes=Buffer.from('89504e470d0a1a0a00000000494844520000000000000000','hex');
      fakePhoto.photos[0]={...fakePhoto.photos[0],base64:fakeBytes.toString('base64'),size:fakeBytes.length,sha256:createHash('sha256').update(fakeBytes).digest('hex')};
      const fakeForm=new FormData();fakeForm.set('reason','Fotografía estructuralmente inválida');fakeForm.set('file',new File([JSON.stringify(fakePhoto)],'fake-photo.json',{type:'application/json'}));
      const invalidPhoto=await request('/api/restore',{method:'POST',body:fakeForm});assert.equal(invalidPhoto.status,400,await invalidPhoto.text());
      assert.equal((await json('/api/data?view=people')).data.total,0);
      const overlapping=structuredClone(downloadedBackup),originalOffset=overlapping.data.visits.find(v=>v.id===offsetVisit);
      overlapping.data.visits.push({...originalOffset,id:'restore-overlap',entry_at:'2020-01-01T15:30:00.000Z',exit_at:'2020-01-01T16:30:00.000Z'});
      overlapping.data_sha256=createHash('sha256').update(JSON.stringify(overlapping.data)).digest('hex');
      const overlapForm=new FormData();overlapForm.set('reason','Superposición con zonas diferentes');overlapForm.set('file',new File([JSON.stringify(overlapping)],'overlap.json',{type:'application/json'}));
      const invalidOverlap=await request('/api/restore',{method:'POST',body:overlapForm});assert.equal(invalidOverlap.status,409,await invalidOverlap.text());
      assert.equal((await json('/api/data?view=people')).data.total,0,'La restauración rechazada debe revertir sus filas');
      await uploadRestore(new File([new Uint8Array([239,187,191]),JSON.stringify(downloadedBackup)],'respaldo.json',{type:'application/json'}),'Restauración comprobada en entorno temporal',(url,options)=>request(url,options));
      assert.equal((await json('/api/data?view=people')).data.total,downloadedBackup.data.people.length);
      const legacy=(await json('/api/intake?person_id='+legacyId+'&branch_id='+state.branches[0].id)).data;
      assert.equal(legacy.general.nationality,'Dato anterior');
      assert.match(legacy.general.participant_signature,/^data:image\/png;base64,/);
      assert.equal(legacy.confidential.conduct_notes,'Texto histórico');
      const restoredIntake=(await json('/api/intake?person_id='+person+'&branch_id='+state.branches[0].id)).data;assert.deepEqual(restoredIntake.general,expectedIntake.general);assert.deepEqual(restoredIntake.confidential,expectedIntake.confidential);
      const restoredPhoto=downloadedBackup.photos.find(photo=>photo.person_id===person);assert.ok(restoredPhoto);assert.deepEqual(Buffer.from(await (await request('/api/photo/'+person)).arrayBuffer()),Buffer.from(restoredPhoto.base64,'base64'));
      for(const original of downloadedBackup.data.visits){const row=await restoreDB.prepare('SELECT * FROM visits WHERE id=?').bind(original.id).first();assert.equal(row.entry_at,new Date(original.entry_at).toISOString());assert.equal(row.exit_at,original.exit_at?new Date(original.exit_at).toISOString():null);assert.equal(row.entry_notes,original.entry_notes);for(const responsible of ['entry_user','exit_user','void_user'])assert.equal(row[responsible],original[responsible]);}
      // Restoration preserves records and assignments; it never reactivates accounts or old confidential grants.
      assert.equal((await json('/api/state',{},operator)).status,403);
      const restoredAccount=await restoreDB.prepare('SELECT * FROM users WHERE email=?').bind(operator.email).first();assert.equal(restoredAccount.active,0);assert.equal(restoredAccount.identity_id,null);
      const restoredAssignments=(await restoreDB.prepare('SELECT branch_id,can_view_confidential FROM user_branches WHERE user_id=?').bind(restoredAccount.id).all()).results;
      assert.deepEqual(restoredAssignments,[{branch_id:state.branches[0].id,can_view_confidential:0}]);
      assert.ok(downloadedBackup.data.user_branches.some(grant=>grant.user_id===operatorId&&grant.can_view_confidential===1),'La copia contiene el permiso que no debe reactivarse');
      const reactivated=await action('user.save',{id:restoredAccount.id,email:operator.email,name:restoredAccount.name,role:'operator',active:1,can_export:0,branch_ids:restoredAssignments.map(grant=>grant.branch_id),confidential_branch_ids:[]});assert.equal(reactivated.status,200,JSON.stringify(reactivated.data));
      const restoredOperator=await json('/api/state',{},operator);assert.equal(restoredOperator.status,200);assert.deepEqual(restoredOperator.data.user.branch_ids,[state.branches[0].id]);assert.deepEqual(restoredOperator.data.user.confidential_branch_ids,[]);
      const audits=(await json('/api/data?view=audit')).data;assert.ok(audits.total>=downloadedBackup.data.audit.length);assert.ok(audits.rows.some(a=>a.action==='backup.restore'));
      await closeDatabase();
      process.env.CLAMOR_DATABASE_URL=postgres.url;
    });
  } finally {
    await closeDatabase?.();
    await restorePostgres?.stop();
    await postgres.stop();
    if(originalDatabaseUrl===undefined)delete process.env.CLAMOR_DATABASE_URL;else process.env.CLAMOR_DATABASE_URL=originalDatabaseUrl;
    if(originalOwner===undefined)delete process.env.CLAMOR_OWNER_EMAIL;else process.env.CLAMOR_OWNER_EMAIL=originalOwner;
    if(originalOwnerUsername===undefined)delete process.env.CLAMOR_OWNER_USERNAME;else process.env.CLAMOR_OWNER_USERNAME=originalOwnerUsername;
    delete globalThis.__registroTestIdentity;
  }
});
