import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, rm } from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

test('copias: autorización y ausencia de copias automáticas ficticias', async t => {
  const root=fileURLToPath(new URL('../',import.meta.url));
  const target=new URL(`.files-policy-${process.pid}.mjs`,import.meta.url);
  const built=await build({entryPoints:[root+'lib/server/files.ts'],bundle:true,write:false,format:'esm',platform:'node',packages:'external',plugins:[{name:'external-identity-only',setup(b){
    b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'files-boundary'}));
    b.onLoad({filter:/.*/,namespace:'files-boundary'},()=>({contents:'export const env = {};'}));
    b.onLoad({filter:/[\\/]app[\\/]chatgpt-auth\.ts$/},()=>({contents:'export async function getChatGPTUser(){return null;}'}));
  }}]});
  await writeFile(target,built.outputFiles[0].text);
  t.after(()=>rm(target,{force:true}));
  const {createBackup,autoBackup}=await import(target.href);
  const operator={id:'operator',role:'operator',branch_ids:[],name:'Operador'};
  await t.test('crear copia exige administrador antes de leer datos',async()=>{
    await assert.rejects(createBackup(operator), e=>e.status===403);
  });
  await t.test('crear prepara descarga sin fingir un archivo guardado',async()=>{
    const prepared=await createBackup({...operator,role:'admin'});
    assert.equal(prepared.requires_download,true);
    assert.equal(prepared.download_url,'/api/backup');
    assert.equal(prepared.manifest,undefined);
  });
  await t.test('autoBackup no accede a base ni afirma una copia durable',async()=>{
    assert.equal(await autoBackup(operator),undefined);
  });
});
