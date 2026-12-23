import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile,rm} from 'node:fs/promises';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {startTestPostgres} from './helpers/postgres.mjs';
const MB=1048576, stamp='2025-01-01T00:00:00.000Z';
const owner={id:'owner',name:'Admin',role:'admin',branch_ids:[],confidential_branch_ids:[]};
function request(op,body,query=''){return new Request('https://test/api/restore-upload/'+op+query,{method:'POST',body:Buffer.isBuffer(body)?body:JSON.stringify(body)});}
test('subida privada fragmentada y restauración PostgreSQL real',async t=>{
 const server=await startTestPostgres();
 const target=new URL(`.restore-upload-${process.pid}.mjs`,import.meta.url);
 let api;
 t.after(async()=>{if(api)await api.closeDatabase();await server.stop();await rm(target,{force:true});});
 const built=await build({stdin:{contents:'export * from "./lib/server/restore-upload.ts";export {closeDatabase} from "./db/postgres.ts";',resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',packages:'external'});
 await writeFile(target,built.outputFiles[0].text);api=await import(target.href);
 for(const id of ['owner','other'])await server.pool.query('INSERT INTO users(id,email,name,role,active,created_at,updated_at) VALUES($1,$2,$1,\'admin\',1,$3,$3)',[id,id+'@example.test',stamp]);
 await server.pool.query("INSERT INTO settings(id,timezone) VALUES('main','America/Panama')");
 const call=(op,body,u=owner,q='')=>api.handleRestoreUpload(request(op,body,q),u,op);
 const start=async size=>(await (await call('start',{size})).json()).id;
 const chunk=(id,index,bytes,u=owner)=>call('chunk',bytes,u,`?id=${id}&index=${index}`);
 await t.test('admin, tamaño, dueño, límites, reintentos y cancelación',async()=>{
  await assert.rejects(call('start',{size:1},{...owner,role:'operator'}),e=>e.status===403);
  for(const size of [0,-1,128*MB+1,1.5])await assert.rejects(call('start',{size}),e=>e.status===400);
  const id=await start(MB+1);
  await assert.rejects(start(1),e=>e.status===409);
  await assert.rejects(chunk(id,0,Buffer.alloc(MB),{...owner,id:'other'}),e=>e.status===404);
  await assert.rejects(chunk(id,0,Buffer.alloc(MB+1)),e=>e.status===413);
  await assert.rejects(chunk(id,0,Buffer.alloc(1)),e=>e.status===400);
  await assert.rejects(chunk(id,2,Buffer.alloc(1)),e=>e.status===400);
  await chunk(id,0,Buffer.alloc(MB));await chunk(id,0,Buffer.alloc(MB));
  await assert.rejects(chunk(id,0,Buffer.alloc(MB,1)),e=>e.status===409);
  await assert.rejects(call('finish',{id,reason:'Prueba'}),e=>e.status===409);
  await call('cancel',{id});assert.equal((await server.pool.query('SELECT COUNT(*)::int n FROM private.restore_chunks')).rows[0].n,0);
 });
 await t.test('caducidad y revocación se comprueban en cada operación',async()=>{
  const id=await start(1);
  await server.pool.query("UPDATE private.restore_uploads SET expires_at=now()-interval '1 second'");
  await assert.rejects(chunk(id,0,Buffer.alloc(1)),e=>e.status===404);
  assert.equal((await server.pool.query('SELECT COUNT(*)::int n FROM private.restore_uploads')).rows[0].n,0);
  const fresh=await start(1);await server.pool.query("UPDATE users SET active=0 WHERE id='owner'");
  await assert.rejects(chunk(fresh,0,Buffer.alloc(1)),e=>e.status===403);
  await server.pool.query("UPDATE users SET active=1 WHERE id='owner'");await call('cancel',{id:fresh});
 });
 await t.test('archivo de más de 6 MiB llega por fragmentos y se restaura solo al terminar',async()=>{
  const data={users:[],branches:[],user_branches:[],people:[],visits:[],audit:[],settings:[{id:'main',timezone:'America/Panama',retention_days:null}],intakes:[],intake_confidential:[]};
  for(let i=0;i<20;i++)data.audit.push({id:'historical'+i,user_id:'legacy',user_name:'Legacy',action:'test',entity:'test',entity_id:'1',at:stamp,before_json:null,after_json:JSON.stringify({notes:'x'.repeat(400000)}),reason:null});
  const bytes=Buffer.from(JSON.stringify({version:1,id:'large',data,data_sha256:createHash('sha256').update(JSON.stringify(data)).digest('hex'),photos:[]}));
  assert.ok(bytes.length>6*MB);const id=await start(bytes.length);
  for(let offset=0,index=0;offset<bytes.length;offset+=MB,index++)await chunk(id,index,bytes.subarray(offset,offset+MB));
  assert.equal((await server.pool.query('SELECT COUNT(*)::int n FROM audit')).rows[0].n,0);
  assert.equal((await call('finish',{id,reason:'Restauración completa'})).status,200);
  assert.equal((await server.pool.query('SELECT COUNT(*)::int n FROM audit')).rows[0].n,21);
  assert.equal((await server.pool.query('SELECT COUNT(*)::int n FROM private.restore_uploads')).rows[0].n,0);
  assert.equal((await server.pool.query("SELECT active FROM users WHERE id='other'")).rows[0].active,0);
 });
 await t.test('archivo inválido conserva la sesión y no modifica expedientes',async()=>{
  const id=await start(2);await chunk(id,0,Buffer.from('{}'));
  await assert.rejects(call('finish',{id,reason:'Inválido'}),e=>e.status===400);
  assert.equal((await server.pool.query('SELECT COUNT(*)::int n FROM private.restore_uploads')).rows[0].n,1);
  assert.equal((await server.pool.query('SELECT COUNT(*)::int n FROM people')).rows[0].n,0);
  await call('cancel',{id});
 });
 await t.test('fallo al finalizar revierte datos y conserva todos los fragmentos',async()=>{
  const data={users:[],branches:[{id:'restored',name:'Restored',active:1,created_at:stamp,updated_at:stamp}],user_branches:[],people:[],visits:[],audit:[],settings:[{id:'main',timezone:'America/Panama',retention_days:null}],intakes:[],intake_confidential:[]};
  const bytes=Buffer.from(JSON.stringify({version:1,data,data_sha256:createHash('sha256').update(JSON.stringify(data)).digest('hex'),photos:[]}));
  const id=await start(bytes.length);await chunk(id,0,bytes);
  await server.pool.query("CREATE FUNCTION private.reject_restore_test() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='backup.restore' THEN RAISE EXCEPTION 'forced failure'; END IF; RETURN NEW; END $$; CREATE TRIGGER reject_restore_test BEFORE INSERT ON audit FOR EACH ROW EXECUTE FUNCTION private.reject_restore_test();");
  await assert.rejects(call('finish',{id,reason:'Rollback'}),/forced failure/);
  assert.equal((await server.pool.query("SELECT COUNT(*)::int n FROM branches WHERE id='restored'")).rows[0].n,0);
  assert.equal((await server.pool.query('SELECT COUNT(*)::int n FROM private.restore_chunks')).rows[0].n,1);
  await server.pool.query('DROP TRIGGER reject_restore_test ON audit;DROP FUNCTION private.reject_restore_test();');
  await call('cancel',{id});
  const grants=(await server.pool.query("SELECT has_table_privilege('anon','private.restore_uploads','SELECT') AS anon,has_table_privilege('authenticated','private.restore_chunks','SELECT') AS authenticated")).rows[0];
  assert.deepEqual(grants,{anon:false,authenticated:false});
 });
});
