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
const {default:IntakeForm,IntakeDocument}=await import(pathToFileURL(path));
await rm(path,{force:true});
const general={email:'ana@example.test',family_contacts:[]};
const confidential={personal_background:'Antecedente reservado de prueba'};
const baseProps={general,confidential,canEditGeneral:false,canReadConfidential:false,canEditConfidential:false,busy:false,onGeneralChange:()=>{},onConfidentialChange:()=>{}};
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

test('cada concepto del PDF se muestra solo con permiso y la orientación tiene su propia sección',()=>{
 const visible=renderToStaticMarkup(React.createElement(IntakeDocument,{...baseProps,canReadConfidential:true}));
 assert.ok(visible.includes('AJUSTE DE CUENTA'));assert.ok(visible.includes('SECTORIO'));assert.ok(visible.includes('sin interpretación'));
 assert.match(visible,/<legend>Información personal declarada<\/legend>.*?Orientación sexual declarada/);
 const hidden=renderToStaticMarkup(React.createElement(IntakeDocument,baseProps));assert.ok(!hidden.includes('SECTORIO'));
});

const intakeProps={person:{id:'persona-ficticia',first_name:'Ana',last_name:'Prueba',cedula:'FICTICIA-1'},branches:[{id:'central',name:'Central'}],onBack:()=>{}};
test('acciones PDF e impresión esperan una ficha cargada aunque exista permiso',()=>{
 const html=renderToStaticMarkup(React.createElement(IntakeForm,{...intakeProps,canExport:true}));
 for(const label of ['Descargar ficha PDF','Imprimir ficha']){
  const button=html.match(/<button\b[^>]*>.*?<\/button>/g)?.find(markup=>markup.includes(label));
  assert.ok(button,label);assert.match(button,/<button[^>]*disabled=""/);
 }
});
test('ficha explica la falta de permiso de exportación',()=>{
 const html=renderToStaticMarkup(React.createElement(IntakeForm,{...intakeProps,canExport:false}));
 assert.ok(html.includes('Solicita al administrador permiso para descargar o imprimir esta ficha.'));
});
