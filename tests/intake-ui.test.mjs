import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { writeFile, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root=fileURLToPath(new URL('../',import.meta.url));
const path=fileURLToPath(new URL(`.intake-ui-${process.pid}.mjs`,import.meta.url));
const bundle=await build({entryPoints:[root+'app/components/intake-form.tsx'],bundle:true,format:'esm',platform:'node',target:'node22',packages:'external',jsx:'automatic',write:false});
await writeFile(path,bundle.outputFiles[0].text);
const {buildIntakeSavePayload,IntakeDocument}=await import(pathToFileURL(path));
await rm(path,{force:true});
const general={email:'ana@example.test',family_contacts:[]};
const confidential={personal_background:'Antecedente reservado de prueba'};
const input={personId:'p1',branchId:'central',general,confidential,canEditGeneral:true,canEditConfidential:false,confidentialChanged:true};
const baseProps={general,confidential,canEditGeneral:false,canReadConfidential:false,canEditConfidential:false,busy:false,onGeneralChange:()=>{},onConfidentialChange:()=>{}};

test('responsable de consulta no envía antecedentes al guardar datos generales',()=>{
 const payload=buildIntakeSavePayload(input);
 assert.equal(payload.person_id,'p1');assert.equal(payload.branch_id,'central');assert.deepEqual(payload.general,general);
 assert.equal(Object.hasOwn(payload,'confidential'),false);
});
test('administrador solo envía antecedentes si fueron modificados',()=>{
 assert.equal(Object.hasOwn(buildIntakeSavePayload({...input,canEditConfidential:true,confidentialChanged:false}),'confidential'),false);
 assert.deepEqual(buildIntakeSavePayload({...input,canEditConfidential:true}).confidential,confidential);
});
test('consulta no puede construir una solicitud de escritura',()=>{
 assert.throws(()=>buildIntakeSavePayload({...input,canEditGeneral:false}),/consulta/i);
});
test('apartado confidencial no aparece sin permiso incluso si hay datos en memoria',()=>{
 const html=renderToStaticMarkup(React.createElement(IntakeDocument,baseProps));
 assert.ok(html.includes('Inscripción y contacto'));
 assert.ok(!html.includes(confidential.personal_background));
 assert.ok(!html.includes('Antecedentes personales'));
});
test('responsable autorizado ve antecedentes con controles deshabilitados',()=>{
 const html=renderToStaticMarkup(React.createElement(IntakeDocument,{...baseProps,canReadConfidential:true}));
 assert.ok(html.includes(confidential.personal_background));
 assert.match(html,/<textarea[^>]*id="confidential-personal_background"[^>]*disabled=""/);
 assert.match(html,/<input[^>]*id="general-email"[^>]*disabled=""/);
 assert.ok(!html.includes('Agregar familiar'));
});
test('administrador tiene controles habilitados para editar y agregar familiares',()=>{
 const html=renderToStaticMarkup(React.createElement(IntakeDocument,{...baseProps,canEditGeneral:true,canReadConfidential:true,canEditConfidential:true}));
 assert.ok(html.includes('Agregar familiar'));
 const field=html.match(/<textarea[^>]*id="confidential-personal_background"[^>]*>/)?.[0];
 assert.ok(field);assert.ok(!field.includes('disabled'));
});

test('referencia del PDF conserva rótulos sin clasificarlos y solo se muestra con permiso',()=>{
 const visible=renderToStaticMarkup(React.createElement(IntakeDocument,{...baseProps,canReadConfidential:true}));
 assert.ok(visible.includes('AJUSTE DE CUENTA'));assert.ok(visible.includes('SECTORIO'));assert.ok(visible.includes('sin interpretación'));
 const hidden=renderToStaticMarkup(React.createElement(IntakeDocument,baseProps));assert.ok(!hidden.includes('SECTORIO'));
});
