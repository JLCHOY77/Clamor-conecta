import test from 'node:test';
import assert from 'node:assert/strict';
import {startTestPostgres} from './helpers/postgres.mjs';
import {getIntake,saveIntake} from '../lib/server/intakes.ts';
import {completeGeneral,completeConfidential} from './helpers/registration.mjs';
test('fichas por sucursal: consulta confidencial explícita, escritura admin y revocación',async t=>{
 const local=await startTestPostgres();t.after(()=>local.stop());const {pool}=local;
 const now=new Date().toISOString();
 await pool.query("INSERT INTO users(id,email,name,role,active,created_at,updated_at) VALUES('admin','a@example.test','Admin','admin',1,$1,$1),('op','o@example.test','Op','operator',1,$1,$1),('viewer','v@example.test','Viewer','viewer',1,$1,$1)",[now]);
 await pool.query("INSERT INTO branches(id,name,normalized_name,created_at,updated_at) VALUES('central','Central','central',$1,$1),('chiriqui','Chiriquí','chiriqui',$1,$1)",[now]);
 await pool.query("INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,declared_age,occupation,created_at,updated_at) VALUES('person','Ana','Test','1-2','12','ana test',30,'Docente',$1,$1)",[now]);
 const adm={id:'admin',name:'Admin',role:'admin',active:1,branch_ids:[],confidential_branch_ids:[]};
 const op={id:'op',name:'Op',role:'operator',active:1,branch_ids:['central'],confidential_branch_ids:['central']};
 const viewer={id:'viewer',name:'Viewer',role:'viewer',active:1,branch_ids:['central'],confidential_branch_ids:[]};
 const makeGeneral=nationality=>{const result=completeGeneral({nationality});delete result.exceptions.occupation;return result;};
 const query=(branch='central')=>new URLSearchParams({person_id:'person',branch_id:branch});
 await t.test('admin guarda ficha y antecedentes separados',async()=>{
  await saveIntake(adm,{person_id:'person',branch_id:'central',general:makeGeneral('Panameña'),confidential:completeConfidential({medical_allergies:'TEST-PRIVATE'})});
  const r=await getIntake(adm,query());assert.equal(r.general.nationality,'Panameña');assert.equal(r.confidential.medical_allergies,'TEST-PRIVATE');
 });
 await t.test('responsable autorizado consulta pero no modifica confidenciales',async()=>{
  const r=await getIntake(op,query());assert.equal(r.confidential.medical_allergies,'TEST-PRIVATE');assert.equal(r.can_edit_confidential,false);
  await assert.rejects(saveIntake(op,{person_id:'person',branch_id:'central',general:{},confidential:{medical_allergies:'tampered'}}),e=>e.status===403);
 });
 await t.test('otra sucursal y usuario sin autorización no reciben antecedentes',async()=>{
  await assert.rejects(getIntake(op,query('chiriqui')),e=>e.status===403);
  const r=await getIntake(viewer,query());assert.equal(r.confidential,null);assert.equal(r.can_read_confidential,false);
  await assert.rejects(saveIntake(viewer,{person_id:'person',branch_id:'central',general:{}}),e=>e.status===403);
 });
 await t.test('guardar general no borra confidencial; auditoría no duplica secreto',async()=>{
  await saveIntake(op,{person_id:'person',branch_id:'central',general:makeGeneral('Panamá')});
  assert.equal((await getIntake(adm,query())).confidential.medical_allergies,'TEST-PRIVATE');
  assert.equal(JSON.stringify((await pool.query('SELECT * FROM audit')).rows).includes('TEST-PRIVATE'),false);
 });
 await t.test('revocación y payloads cruzados',async()=>{
  assert.equal((await getIntake({...op,confidential_branch_ids:[]},query())).confidential,null);
  await assert.rejects(saveIntake(adm,{person_id:'person',branch_id:'central',general:{hiv_other:'injected'}}),e=>e.status===400);
 });
});
