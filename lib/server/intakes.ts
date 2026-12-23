import {first,db,uid,now,text,fail,branchAccess,writer,admin,personAccess,auditStmt,type AppUser,type Row} from './core';
import {confidentialFields,type GeneralIntake,type ConfidentialIntake} from '../intake-fields';
import {withTransaction} from '../../db/postgres';
import {validateGeneral,validateConfidential,requireGeneral,requireConfidential} from '../intake-validation';
function allowed(u:AppUser,branch:string){return u.role==='admin'||(u.branch_ids.includes(branch)&&u.confidential_branch_ids?.includes(branch));}
async function target(u:AppUser,person:unknown,branch:unknown){
 const person_id=text(person,'Persona',true,100),branch_id=text(branch,'Sucursal',true,100);
 branchAccess(u,branch_id);await personAccess(u,person_id);
 if(!await first('SELECT id FROM branches WHERE id=?',[branch_id]))fail(404,'Sucursal no encontrada.');
 return {person_id,branch_id};
}
export async function getIntake(u:AppUser,q:URLSearchParams){
 const {person_id,branch_id}=await target(u,q.get('person_id'),q.get('branch_id'));
 const row=await first('SELECT id,general_json FROM intakes WHERE person_id=? AND branch_id=?',[person_id,branch_id]);
 const can_read_confidential=!!allowed(u,branch_id),can_edit_confidential=u.role==='admin';
 let confidential=null;
 if(can_read_confidential&&row){
  const detail=await first('SELECT data_json FROM intake_confidential WHERE intake_id=?',[row.id]);
  confidential=detail?JSON.parse(detail.data_json):{};
  await db().batch([auditStmt(u,'intake.confidential.read','intakes',row.id,null,{branch_id})]);
 }
 return {id:row?.id||null,general:row?JSON.parse(row.general_json):{family_contacts:[]},confidential:can_read_confidential?(confidential||{}):null,can_read_confidential,can_edit_confidential};
}
export async function prepareIntake(u:AppUser,p:Row) {
 writer(u);
 const branch_id=text(p.branch_id,'Sucursal',true,100);
 branchAccess(u,branch_id);
 const hasConfidential=Object.hasOwn(p,'confidential');
 if(hasConfidential)admin(u);
 const general=await validateGeneral(p.general,{requireSignatureContent:true});
 return {branch_id,general,confidential:hasConfidential?validateConfidential(p.confidential):undefined};
}

export async function activeIntakeBranch(branchId:string) {
 const branch=await first('SELECT active FROM branches WHERE id=? FOR SHARE',[branchId]);
 if (!branch) fail(404,'Sucursal no encontrada.');
 if (!branch.active) fail(400,'La sucursal está desactivada.');
}

export async function lockIntakePerson(u:AppUser,id:string) {
 const person=await first('SELECT * FROM people WHERE id=? FOR UPDATE',[id]);
 if (!person) fail(404,'Persona no encontrada.');
 await personAccess(u,id);
 return person;
}

type IntakeWrite = {branch_id:string;general:GeneralIntake;confidential:ConfidentialIntake|undefined};
export async function storeIntake(u:AppUser,person_id:string,{branch_id,general,confidential}:IntakeWrite,
 person:{birth_date:unknown;occupation:unknown;photo:unknown}) {
 requireGeneral(general,person);
 const row=await first('SELECT id FROM intakes WHERE person_id=? AND branch_id=? FOR UPDATE',[person_id,branch_id]);
 const id=row?.id||uid(),timestamp=now();
 if (u.role==='admin') {
  const detail=row&&await first('SELECT data_json FROM intake_confidential WHERE intake_id=?',[id]);
  const previous:ConfidentialIntake=detail?JSON.parse(detail.data_json):{};
  if (confidential) {
   for (const field of confidentialFields) {
    if (field.legacy && Object.hasOwn(previous,field.key) && !Object.hasOwn(confidential,field.key)) confidential[field.key]=previous[field.key];
   }
  }
  requireConfidential(confidential??previous);
 }
 await db().prepare('INSERT INTO intakes(id,person_id,branch_id,general_json,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(person_id,branch_id) DO UPDATE SET general_json=EXCLUDED.general_json,updated_at=EXCLUDED.updated_at').bind(id,person_id,branch_id,JSON.stringify(general),timestamp,timestamp).run();
 if(confidential)await db().prepare('INSERT INTO intake_confidential(intake_id,data_json,updated_at) VALUES(?,?,?) ON CONFLICT(intake_id) DO UPDATE SET data_json=EXCLUDED.data_json,updated_at=EXCLUDED.updated_at').bind(id,JSON.stringify(confidential),timestamp).run();
 await db().batch([auditStmt(u,'intake.save','intakes',id,null,{person_id,branch_id,confidential_updated:!!confidential})]);
 return {ok:true,id};
}

export async function saveIntake(u:AppUser,p:Row) {
 const prepared=await prepareIntake(u,p);
 const person_id=text(p.person_id,'Persona',true,100);
 return withTransaction(async()=>{
  await activeIntakeBranch(prepared.branch_id);
  const person=await lockIntakePerson(u,person_id);
  return storeIntake(u,person_id,prepared,{birth_date:person.birth_date,occupation:person.occupation,photo:person.photo_key});
 });
}
