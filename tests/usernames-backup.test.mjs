import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {startTestPostgres} from './helpers/postgres.mjs';
import {downloadBackup,restoreFromBytes} from '../lib/server/files.ts';

const stamp='2026-01-01T12:00:00.000Z';
const owner={id:'owner',email:'owner@example.test',name:'Propietario',role:'admin',active:1,branch_ids:[],confidential_branch_ids:[]};
const restore=value=>{
 const data_sha256=createHash('sha256').update(JSON.stringify(value.data)).digest('hex');
 return restoreFromBytes(Buffer.from(JSON.stringify({...value,data_sha256})),'Prueba de nombres de acceso',owner);
};

test('respaldo conserva alias, acepta formato anterior y protege el alias del administrador actual',async t=>{
 const server=await startTestPostgres();t.after(()=>server.stop());
 await server.pool.query("INSERT INTO settings(id,timezone) VALUES('main','America/Panama')");
 await server.pool.query("INSERT INTO users(id,email,username,name,role,created_at,updated_at) VALUES('owner','owner@example.test','BACKUP_OWNER','Propietario','admin',$1,$1),('other','other@example.test','OPERADOR_1','Operador','viewer',$1,$1)",[stamp]);
 const backup=await (await downloadBackup(owner)).json();
 assert.equal(backup.data.users.find(u=>u.id==='other').username,'OPERADOR_1');
 await server.pool.query("DELETE FROM users WHERE id='other'; UPDATE users SET username='CURRENT_OWNER' WHERE id='owner';");
 const duplicate=structuredClone(backup);duplicate.data.users[0].username='Same_Name';duplicate.data.users[1].username='same_name';
 await assert.rejects(restore(duplicate),e=>e.status===400);
 const conflict=structuredClone(backup);conflict.data.users.find(u=>u.id==='other').username='current_owner';
 await assert.rejects(restore(conflict),e=>e.status===400);
 assert.equal((await server.pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n,1);
 const legacy=structuredClone(backup);for(const user of legacy.data.users)delete user.username;
 assert.equal((await restore(legacy)).status,200);
 let other=(await server.pool.query("SELECT * FROM users WHERE id='other'")).rows[0];assert.equal(other.username,null);assert.equal(other.active,0);
 await server.pool.query("DELETE FROM users WHERE id='other'");
 assert.equal((await restore(structuredClone(backup))).status,200);
 other=(await server.pool.query("SELECT * FROM users WHERE id='other'")).rows[0];assert.equal(other.username,'OPERADOR_1');assert.equal(other.active,0);assert.equal(other.identity_id,null);
 assert.equal((await server.pool.query("SELECT username FROM users WHERE id='owner'")).rows[0].username,'CURRENT_OWNER');

 const existing=async()=>(await server.pool.query("SELECT id,username,active,can_export,identity_id FROM users WHERE email='other@example.test'")).rows[0];
 await t.test('un mismo correo conserva identidad y recibe el alias respaldado',async()=>{
  await server.pool.query("UPDATE users SET id='local-other',username=NULL,active=1,can_export=1,identity_id='verified-other' WHERE id='other'");
  assert.equal((await restore(structuredClone(backup))).status,200);
  assert.deepEqual(await existing(),{id:'local-other',username:'OPERADOR_1',active:0,can_export:0,identity_id:'verified-other'});
  await server.pool.query("UPDATE users SET username='LOCAL_OTHER' WHERE id='local-other'");
  assert.equal((await restore(legacy)).status,200);
  assert.equal((await existing()).username,'LOCAL_OTHER');
  assert.equal((await restore(structuredClone(backup))).status,200);
  assert.equal((await existing()).username,'OPERADOR_1');
  const withoutAlias=structuredClone(backup);
  withoutAlias.data.users.find(u=>u.id==='other').username=null;
  assert.equal((await restore(withoutAlias)).status,200);
  assert.equal((await existing()).username,null);
 });
 await t.test('un alias en conflicto cancela toda la restauración para un correo existente',async()=>{
  await server.pool.query("UPDATE users SET username='LOCAL_OTHER',active=1,can_export=1 WHERE email='other@example.test'");
  const before=await existing();
  await assert.rejects(restore(conflict),e=>e.status===400);
  assert.deepEqual(await existing(),before);
  assert.equal((await server.pool.query("SELECT username FROM users WHERE id='owner'")).rows[0].username,'CURRENT_OWNER');
 });
});

test('respaldo aplica el estado final de los alias en PostgreSQL',async t=>{
 const server=await startTestPostgres();t.after(()=>server.stop());
 const {pool}=server;
 await pool.query("INSERT INTO settings(id,timezone) VALUES('main','America/Panama')");
 await pool.query(`INSERT INTO users(id,email,username,name,role,identity_id,created_at,updated_at) VALUES
  ('owner','owner@example.test','BACKUP_OWNER','Propietario','admin','verified-owner',$1,$1),
  ('a','a@example.test','ALIAS_A','Cuenta A','viewer','verified-a',$1,$1),
  ('b','b@example.test','ALIAS_B','Cuenta B','viewer','verified-b',$1,$1),
  ('c','c@example.test','ALIAS_C','Cuenta C','viewer','verified-c',$1,$1)`,[stamp]);
 const backup=await(await downloadBackup(owner)).json();
 await pool.query("UPDATE users SET username='CURRENT_OWNER' WHERE id='owner'");
 const users=async()=>(await pool.query('SELECT id,username,identity_id,active,can_export FROM users ORDER BY id')).rows;
 const setAliases=async aliases=>{
  await pool.query("UPDATE users SET username=NULL WHERE id<>'owner'");
  await pool.query("UPDATE users SET username=CASE id WHEN 'a' THEN $1 WHEN 'b' THEN $2 ELSE $3 END,active=1,can_export=1 WHERE id<>'owner'",aliases);
 };
 const backedUpAliases=new Map(backup.data.users.map(user=>[user.id,user.username]));
 for(const [scenario,aliases] of [
  ['intercambio entre dos cuentas',['alias_b','ALIAS_A','ALIAS_C']],
  ['reasignación encadenada entre tres cuentas',['LOCAL_A','alias_a','ALIAS_B']]
 ])await t.test(scenario,async()=>{
  await setAliases(aliases);
  const before=await users();
  assert.equal((await restore(backup)).status,200);
  assert.deepEqual(await users(),before.map(user=>user.id==='owner'?user:{...user,username:backedUpAliases.get(user.id),active:0,can_export:0}));
 });
 for(const [scenario,includeHolder] of [
  ['cuenta incluida sin campo de alias',true],['cuenta ausente del respaldo',false]
 ])await t.test(`revierte si el alias pertenece a una ${scenario}`,async()=>{
  await setAliases(['LOCAL_A','alias_a','LOCAL_C']);
  const before=await users(),copy=structuredClone(backup);
  if(includeHolder)delete copy.data.users.find(user=>user.id==='b').username;
  else copy.data.users=copy.data.users.filter(user=>user.id!=='b');
  await assert.rejects(restore(copy),e=>e.status===400&&/ya está asignado/.test(e.message));
  assert.deepEqual(await users(),before);
 });
});
