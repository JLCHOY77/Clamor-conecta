import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startTestPostgres} from './helpers/postgres.mjs';
import {migrateLocal} from '../scripts/prepare-local.mjs';

test('setup local rechaza nubes, parámetros alternativos y contexto Amplify antes de conectar',async()=>{
 for(const url of ['', 'postgresql://example.com/app', 'postgresql://127.0.0.1/app?host=example.com', 'postgresql://127.0.0.1/app#remote'])await assert.rejects(()=>migrateLocal({url,cloudBranch:''}),/local|loopback|parámetros/i);
 await assert.rejects(()=>migrateLocal({url:'postgresql://127.0.0.1/app',cloudBranch:'arn:aws:amplify:us-east-2:example'}),/Amplify/);
});

test('setup aplica migraciones reales una vez y conserva datos',async()=>{
 const pg=await startTestPostgres({migrate:false});
 try{
  const applied=await migrateLocal({url:pg.url,cloudBranch:''});assert.ok(applied.includes('20261223000000_clamor.sql'));
  await pg.pool.query("INSERT INTO settings(id,timezone) VALUES('main','America/Panama')");
  assert.deepEqual(await migrateLocal({url:pg.url,cloudBranch:''}),[]);
  assert.equal((await pg.pool.query('SELECT COUNT(*) FROM public.people')).rows[0].count,'0');
  assert.equal((await pg.pool.query('SELECT timezone FROM settings')).rows[0].timezone,'America/Panama');
  assert.equal((await pg.pool.query('SELECT COUNT(*) FROM private.local_schema_migrations')).rows[0].count,String(applied.length));
 }finally{await pg.stop();}
});

test('setup serializa ejecutores concurrentes y rechaza cambiar migraciones aplicadas',async()=>{
 const pg=await startTestPostgres({migrate:false}),folder=await mkdtemp(join(tmpdir(),'clamor-migrations-'));
 try{
  await writeFile(join(folder,'20261223000000_test.sql'),'CREATE TABLE public.probe(id integer PRIMARY KEY);');
  const runs=await Promise.all([migrateLocal({url:pg.url,folder,cloudBranch:''}),migrateLocal({url:pg.url,folder,cloudBranch:''})]);assert.deepEqual(runs.map(x=>x.length).sort(),[0,1]);
  await writeFile(join(folder,'20261223000000_test.sql'),'DROP TABLE public.probe;');
  await assert.rejects(()=>migrateLocal({url:pg.url,folder,cloudBranch:''}),/modificada/);
  assert.equal((await pg.pool.query("SELECT to_regclass('public.probe') AS name")).rows[0].name,'probe');
 }finally{await pg.stop();await rm(folder,{recursive:true,force:true});}
});

test('setup revierte esquema y registro si una migración falla',async()=>{
 const pg=await startTestPostgres({migrate:false}),folder=await mkdtemp(join(tmpdir(),'clamor-migrations-'));
 try{
  await writeFile(join(folder,'20261223000000_test.sql'),'CREATE TABLE public.probe(id integer PRIMARY KEY);');
  await writeFile(join(folder,'20261223000001_invalid.sql'),'INSERT INTO public.table_that_does_not_exist VALUES(1);');
  await assert.rejects(()=>migrateLocal({url:pg.url,folder,cloudBranch:''}),{code:'42P01'});
  const rows=(await pg.pool.query("SELECT to_regclass('public.probe') AS probe,to_regclass('private.local_schema_migrations') AS ledger")).rows;assert.deepEqual(rows,[{probe:null,ledger:null}]);
 }finally{await pg.stop();await rm(folder,{recursive:true,force:true});}
});

test('setup rechaza nombres SQL que Amplify no admite antes de conectar',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'clamor-name-'));try{
 await writeFile(join(folder,'0001_invalid.sql'),'SELECT 1;');
 await assert.rejects(()=>migrateLocal({url:'postgresql://127.0.0.1/no_connect',folder,cloudBranch:''}),/nombre.*migraci/i);
 }finally{await rm(folder,{recursive:true,force:true});}
});
