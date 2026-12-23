import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import pg from 'pg';
import sharp from 'sharp';
import {startTestPostgres} from './helpers/postgres.mjs';
import {verifyBackup} from '../scripts/backup-verify.mjs';
const base='https://clamor.test';
const owner={id:'owner',email:'owner@example.test',name:'Propietario',role:'admin',active:1,branch_ids:[],confidential_branch_ids:[]};
const operator={id:'operator',email:'operator@example.test',name:'Operador',role:'operator',active:1,branch_ids:['central'],confidential_branch_ids:[]};
const other={...operator,id:'other',branch_ids:['other']};
const timestamp='2025-01-01T12:00:00.000Z';
function upload(bytes,name='photo.png'){const form=new FormData();form.set('file',new File([bytes],name));return new Request(base+'/api/photo/p1',{method:'POST',body:form});}
function restoreRequest(backup){const form=new FormData();form.set('reason','Recuperación de prueba');form.set('file',new File([JSON.stringify(backup)],'backup.json',{type:'application/json'}));return new Request(base+'/api/restore',{method:'POST',body:form});}
function rehash(backup){backup.data_sha256=createHash('sha256').update(JSON.stringify(backup.data)).digest('hex');return backup;}
async function seed(pool){
 await pool.query('INSERT INTO users(id,email,name,role,active,can_export,identity_id,created_at,updated_at) VALUES($1,$2,$3,$4,1,1,$5,$6,$6)',[owner.id,owner.email,owner.name,owner.role,'current-owner-identity',timestamp]);
 await pool.query("INSERT INTO settings(id,timezone) VALUES('main','America/Panama')");
 await pool.query('INSERT INTO branches(id,name,normalized_name,created_at,updated_at) VALUES($1,$2,$3,$4,$4)',['central','Central','central',timestamp]);
}
test('PostgreSQL: fotos atómicas y restauración íntegra sin recuperar permisos antiguos',async t=>{
 const server=await startTestPostgres();
 let targetPool;
 const root=fileURLToPath(new URL('../',import.meta.url));
 const target=new URL(`.files-pg-${process.pid}.mjs`,import.meta.url);
 const built=await build({stdin:{contents:'export * from "./lib/server/files.ts"; export {closeDatabase} from "./db/postgres.ts";',resolveDir:root,sourcefile:'files-test.ts'},bundle:true,write:false,format:'esm',platform:'node',packages:'external'});
 await writeFile(target,built.outputFiles[0].text);
 const files=await import(target.href);
 t.after(async()=>{await files.closeDatabase();if(targetPool)await targetPool.end();await server.stop();await rm(target,{force:true});});
 await seed(server.pool);
 await server.pool.query('INSERT INTO users(id,email,name,role,active,can_export,identity_id,created_at,updated_at) VALUES($1,$2,$3,$4,1,1,$5,$6,$6)',[operator.id,operator.email,operator.name,operator.role,'old-operator-identity',timestamp]);
 await server.pool.query("INSERT INTO user_branches(id,user_id,branch_id,can_view_confidential) VALUES('grant','operator','central',1)");
 await server.pool.query("INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,declared_age,occupation,created_at,updated_at) VALUES('p1','Ana','Prueba','8-1-2','812','ana prueba 812',30,'Docente',$1,$1)",[timestamp]);
 await server.pool.query("INSERT INTO visits(id,person_id,branch_id,entry_at,exit_at,entry_user,created_at,updated_at) VALUES('v1','p1','central',$1,$2,'Operador',$1,$1)",[timestamp,'2025-01-02T12:00:00.000Z']);
 await server.pool.query("INSERT INTO intakes(id,person_id,branch_id,general_json,created_at,updated_at) VALUES('i1','p1','central',$1,$2,$2)",[JSON.stringify({family_contacts:[]}),timestamp]);
 await server.pool.query("INSERT INTO intake_confidential(intake_id,data_json,updated_at) VALUES('i1',$1,$2)",[JSON.stringify({personal_background:'Dato confidencial de prueba'}),timestamp]);
 const png=await readFile(new URL('fixtures/valid.png',import.meta.url));
 let savedBytes;
 await t.test('foto privada con datos comprimidos y auditoría sin bytes',async()=>{
  assert.equal((await files.photo(upload(png),operator,'p1')).status,200);
  const response=await files.photo(new Request(base+'/api/photo/p1'),operator,'p1');
  assert.equal(response.headers.get('cache-control'),'private, no-store');
  savedBytes=Buffer.from(await response.arrayBuffer());
  const row=(await server.pool.query('SELECT p.photo_key,f.id,f.size,f.content FROM people p JOIN photos f ON f.person_id=p.id WHERE p.id=$1',['p1'])).rows[0];
  assert.equal(row.photo_key,row.id);assert.equal(row.size,savedBytes.length);assert.deepEqual(row.content,savedBytes);
  assert.ok((await sharp(savedBytes).metadata()).width);
  const audit=(await server.pool.query("SELECT after_json FROM audit WHERE action='person.photo'")).rows[0];
  assert.equal(Object.hasOwn(JSON.parse(audit.after_json),'content'),false);
  await assert.rejects(files.photo(new Request(base+'/api/photo/p1'),other,'p1'),e=>e.status===403);
  await assert.rejects(files.photo(upload(png),{...operator,role:'viewer'},'p1'),e=>e.status===403);
 });
 await t.test('carga inválida y fallo de auditoría conservan foto previa',async()=>{
  await assert.rejects(files.photo(upload(Buffer.from('fake')),operator,'p1'),e=>e.status===400);
  assert.deepEqual((await server.pool.query("SELECT content FROM photos WHERE person_id='p1'")).rows[0].content,savedBytes);
  await server.pool.query("CREATE FUNCTION private.reject_photo_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='person.photo' THEN RAISE EXCEPTION 'test failure'; END IF; RETURN NEW; END $$; CREATE TRIGGER reject_photo_audit BEFORE INSERT ON audit FOR EACH ROW EXECUTE FUNCTION private.reject_photo_audit();");
  await assert.rejects(files.photo(upload(png),operator,'p1'),/test failure/);
  assert.deepEqual((await server.pool.query("SELECT content FROM photos WHERE person_id='p1'")).rows[0].content,savedBytes);
  await server.pool.query('DROP TRIGGER reject_photo_audit ON audit;DROP FUNCTION private.reject_photo_audit();');
 });
 await t.test('dos sustituciones simultáneas dejan una sola imagen coherente',async()=>{
  await Promise.all([files.photo(upload(png),operator,'p1'),files.photo(upload(png),operator,'p1')]);
  const rows=(await server.pool.query("SELECT p.photo_key,f.id FROM photos f JOIN people p ON p.id=f.person_id WHERE p.id='p1'")).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].photo_key,rows[0].id);
 });
 let backup;
 await t.test('descarga consistente incluye fotos y fichas; no incluye credenciales',async()=>{
  await assert.rejects(files.downloadBackup(operator),e=>e.status===403);
  const response=await files.downloadBackup(owner);backup=await response.json();
  assert.equal(verifyBackup(backup).people,1);
  assert.equal(backup.data.intakes.length,1);assert.equal(backup.data.intake_confidential.length,1);
  assert.equal(backup.data.intake_confidential[0].data_json,JSON.stringify({personal_background:'Dato confidencial de prueba'}));
  assert.ok(backup.data.users.every(u=>!Object.hasOwn(u,'identity_id')));
  assert.ok((await server.pool.query("SELECT last_backup FROM settings WHERE id='main'")).rows[0].last_backup);
  await assert.rejects(files.restore(restoreRequest(backup),owner),e=>e.status===409);
 });
 await files.closeDatabase();
 await server.pool.query('CREATE DATABASE restore_target');
 const targetUrl=new URL(server.url);targetUrl.pathname='/restore_target';
 targetPool=new pg.Pool({connectionString:targetUrl.href});
 await targetPool.query('CREATE SCHEMA extensions');
 for(const name of (await readdir(root+'migrations')).filter(n=>n.endsWith('.sql')).sort())await targetPool.query(await readFile(root+'migrations/'+name,'utf8'));
 await seed(targetPool);process.env.CLAMOR_DATABASE_URL=targetUrl.href;
 await t.test('corrupción, ausencia de foto y validación de ficha no cambian el destino',async()=>{
  const corrupt=structuredClone(backup);corrupt.data.people[0].first_name='tampered';
  await assert.rejects(files.restore(restoreRequest(corrupt),owner),e=>e.status===400);
  const missing=structuredClone(backup);missing.photos=[];
  await assert.rejects(files.restore(restoreRequest(missing),owner),e=>e.status===400);
  const injected=structuredClone(backup);injected.data.intakes[0].general_json=JSON.stringify({unknown:'field'});rehash(injected);
  await assert.rejects(files.restore(restoreRequest(injected),owner),e=>e.status===400);
  const sharedPhoto=structuredClone(backup);
  sharedPhoto.data.people.push({...sharedPhoto.data.people[0],id:'p2',cedula:'8-1-3'});
  delete sharedPhoto.photos[0].person_id;rehash(sharedPhoto);
  await assert.rejects(files.restore(restoreRequest(sharedPhoto),owner),e=>e.status===400);
  assert.equal((await targetPool.query('SELECT COUNT(*)::int AS n FROM people')).rows[0].n,0);
 });
 await t.test('fallo de restricción revierte toda la restauración',async()=>{
  const overlap=structuredClone(backup);overlap.data.visits.push({...overlap.data.visits[0],id:'v2'});rehash(overlap);
  await assert.rejects(files.restore(restoreRequest(overlap),owner),/overlap_visit/);
  assert.equal((await targetPool.query('SELECT COUNT(*)::int AS n FROM people')).rows[0].n,0);
  assert.equal((await targetPool.query('SELECT COUNT(*)::int AS n FROM photos')).rows[0].n,0);
  assert.equal((await targetPool.query('SELECT COUNT(*)::int AS n FROM users')).rows[0].n,1);
  assert.equal((await targetPool.query('SELECT COUNT(*)::int AS n FROM branches')).rows[0].n,1);
 });
 await t.test('restaura datos/fotos/fichas y requiere revisar accesos ajenos',async()=>{
  const response=await files.restore(restoreRequest(backup),owner);assert.equal(response.status,200);
  const content=(await targetPool.query("SELECT content FROM photos WHERE person_id='p1'")).rows[0].content;
  assert.deepEqual(content,Buffer.from(backup.photos[0].base64,'base64'));
  assert.equal((await targetPool.query('SELECT COUNT(*)::int AS n FROM intake_confidential')).rows[0].n,1);
  const current=(await targetPool.query("SELECT * FROM users WHERE id='owner'")).rows[0];
  assert.equal(current.identity_id,'current-owner-identity');assert.equal(current.active,1);assert.equal(current.role,'admin');
  const restored=(await targetPool.query("SELECT * FROM users WHERE email='operator@example.test'")).rows[0];
  assert.equal(restored.active,0);assert.equal(restored.identity_id,null);assert.equal(restored.can_export,0);
  assert.equal((await targetPool.query("SELECT can_view_confidential FROM user_branches WHERE user_id=$1",[restored.id])).rows[0].can_view_confidential,0);
 });
});
