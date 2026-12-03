import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { resolve } from 'node:path';
const result=await build({entryPoints:[resolve(import.meta.dirname,'../app/components/ui-utils.ts')],bundle:true,write:false,format:'esm',platform:'node',target:'node22'});
const ui=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));

test('Interfaz: fechas operativas muestran día/mes/año y hora de Panamá',()=>{
  assert.equal(ui.operationalDate('2026-12-03T15:07:21.123Z','America/Panama'),'03/12/2026 10:07');
  assert.equal(ui.operationalDate('2026-12-03T04:30:00.000Z','America/Panama'),'02/12/2026 23:30');
  assert.equal(ui.operationalDate('2026-12-03'),'03/12/2026');
  assert.equal(ui.operationalDate(null),'Pendiente');
});
test('Interfaz E: cambiar solo observaciones conserva el instante original exacto',()=>{
  const original='2026-12-03T15:01:40.789Z';
  assert.equal(ui.localDateTime(original,'America/Panama'),'2026-12-03T10:01:40');
  assert.equal(ui.correctedInstant('2026-12-03T10:01:40',original,'America/Panama'),original);
  assert.equal(ui.correctedInstant('2026-12-03T10:01:41',original,'America/Panama'),'2026-12-03T15:01:41.000Z');
  assert.equal(ui.localToInstant('2026-12-03T10:01:40','America/Panama'),'2026-12-03T15:01:40.000Z');
});
test('Interfaz C/D: reportes no heredan persona oculta ni fecha de salida',()=>{
  for(const report of ['people','present','entries','exits','branches','daily','void']){
    const q=new URLSearchParams(ui.reportQuery({format:'xlsx',report,person:'historial-anterior',search:' prueba ',branch:'central',from:'2026-12-01',to:'2026-12-03'}));
    assert.equal(q.has('person'),false,report);assert.equal(q.get('q'),'prueba');assert.equal(q.get('branch'),'central');
    if(['people','present'].includes(report)){assert.equal(q.has('from'),false);assert.equal(q.has('to'),false);assert.equal(q.has('dateField'),false);}
    else{assert.equal(q.get('dateField'),report==='exits'?'exit':'entry');assert.equal(q.get('from'),'2026-12-01');}
  }
  const history=new URLSearchParams(ui.reportQuery({format:'pdf',report:'history',person:'persona-elegida'}));assert.equal(history.get('person'),'persona-elegida');assert.equal(history.get('dateField'),'entry');
});
test('Interfaz: error de red ofrece una explicación en español',()=>{
  assert.match(ui.spanishError(new TypeError('Failed to fetch')),/conectar.*conexión/);
  assert.equal(ui.spanishError(new Error('La cédula ya existe.')),'La cédula ya existe.');
});
