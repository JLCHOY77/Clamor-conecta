import {first,stmt,db,uid,now,text,fail,branchAccess,writer,admin,personAccess,auditStmt,type AppUser,type Row} from './core';
import {withTransaction} from '../../db/postgres';
import {validateGeneral,validateConfidential} from '../intake-validation';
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
export async function saveIntake(u:AppUser,p:Row){
 writer(u);const {person_id,branch_id}=await target(u,p.person_id,p.branch_id);
 const hasConfidential=Object.hasOwn(p,'confidential');if(hasConfidential)admin(u);
 const general=await validateGeneral(p.general),confidential=hasConfidential?validateConfidential(p.confidential):undefined;
 return withTransaction(async()=>{
  const row=await first('SELECT id FROM intakes WHERE person_id=? AND branch_id=? FOR UPDATE',[person_id,branch_id]);
  const id=row?.id||uid(),timestamp=now();
  const saved=await first('INSERT INTO intakes(id,person_id,branch_id,general_json,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(person_id,branch_id) DO UPDATE SET general_json=EXCLUDED.general_json,updated_at=EXCLUDED.updated_at RETURNING id',[id,person_id,branch_id,JSON.stringify(general),timestamp,timestamp]);
  if(hasConfidential)await db().prepare('INSERT INTO intake_confidential(intake_id,data_json,updated_at) VALUES(?,?,?) ON CONFLICT(intake_id) DO UPDATE SET data_json=EXCLUDED.data_json,updated_at=EXCLUDED.updated_at').bind(saved!.id,JSON.stringify(confidential),timestamp).run();
  await db().batch([auditStmt(u,'intake.save','intakes',saved!.id,null,{person_id,branch_id,confidential_updated:hasConfidential})]);
  return {ok:true,id:saved!.id};
 });
}
