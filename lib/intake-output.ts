import {intakeGroups,confidentialFields,familyRoles,familyFields,contactIndex,type IntakeField,type IntakeResponse,type IntakeExceptions} from './intake-fields';

export type OutputField={label:string;value:string;signature?:boolean;image?:string};
export type OutputGroup={title:string;fields:OutputField[]};
export type IntakeOutput={branch:string;groups:OutputGroup[];photo?:string;logo:string;confidential:boolean};
const date=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)?`${value.slice(8)}/${value.slice(5,7)}/${value.slice(0,4)}`:value;
const string=(value:unknown)=>value==null?'':String(value);
function valueWithReason(value:unknown,exceptions:IntakeExceptions|undefined,key:string) {
 const reason=exceptions?.[key];
 return [string(value),reason&&`${reason.kind}: ${reason.reason}`].filter(Boolean).join('\n')||'Sin registrar';
}

/** Both renderers consume this authorized document; confidential input is never inferred from general fields. */
export function intakeOutput(person:Record<string,unknown>,branch:string,record:IntakeResponse,logo:string,photo?:string):IntakeOutput {
 const general=record.general,exceptions=general.exceptions;
 const field=(item:IntakeField):OutputField=>({label:item.label,
  value:valueWithReason(item.type==='signature'?'':item.type==='date'?date(string(general[item.key])):general[item.key],exceptions,item.key),
  ...(item.type==='signature'?{signature:true,image:string(general[item.key])||undefined}:{})});
 const groups:OutputGroup[]=[{title:'Identificación',fields:[
  {label:'Nombre',value:string(person.first_name)}, {label:'Apellido',value:string(person.last_name)}, {label:'Cédula / documento',value:string(person.cedula)},
  {label:'Fecha de nacimiento',value:valueWithReason(date(string(person.birth_date)),exceptions,'birth_date')},
  {label:'Edad',value:person.age==null?'Sin registrar':`${person.age} años`},
  {label:'Ocupación',value:valueWithReason(person.occupation,exceptions,'occupation')},
  {label:'Fotografía',value:valueWithReason(photo?'Fotografía registrada':'',exceptions,'photo')},
  {label:'Observaciones generales',value:string(person.notes)||'Sin registrar'},
 ]}];
 for(const group of intakeGroups)groups.push({title:group.title,fields:group.fields.filter(item=>
  !item.whenOther||general[item.whenOther]==='Otros'||general[item.key]||exceptions?.[item.key]).map(field)});
 const contacts=general.family_contacts||[],used=new Set<number>(),family:OutputGroup={title:'Familiares y contactos',fields:[]};
 for(const role of familyRoles){
  const index=contactIndex(contacts,role),contact=contacts[index],key='family.'+role;
  if(index>=0)used.add(index);
  if(exceptions?.[key])family.fields.push({label:role,value:valueWithReason('',exceptions,key)});
  if(contact){
   for(const [name,label] of Object.entries(familyFields))family.fields.push({label:`${role} · ${label}`,value:valueWithReason(contact[name as keyof typeof contact],exceptions,key+'.'+name)});
  }else{
   const individual=Object.entries(familyFields).filter(([name])=>exceptions?.[key+'.'+name]);
   for(const [name,label]of individual)family.fields.push({label:`${role} · ${label}`,value:valueWithReason('',exceptions,key+'.'+name)});
   if(!exceptions?.[key]&&!individual.length)family.fields.push({label:role,value:'Sin registrar'});
  }
 }
 contacts.forEach((contact,index)=>{
  if(used.has(index))return;
  family.fields.push({label:'Contacto adicional · Parentesco',value:contact.relationship||'Sin registrar'});
  for(const [key,label] of Object.entries(familyFields))family.fields.push({label:'Contacto adicional · '+label,value:string(contact[key as keyof typeof contact])||'Sin registrar'});
 });
 groups.splice(3,0,family);
 const confidential=record.can_read_confidential&&record.confidential!==null;
 if(confidential){
  const data=record.confidential!;
  groups.splice(5,0,{title:'Información confidencial',fields:confidentialFields.filter(item=>!item.legacy||data[item.key]||data.exceptions?.[item.key]).map(item=>({label:item.label,value:valueWithReason(data[item.key],data.exceptions,item.key)}))});
 }
 // Branch names are compact header metadata; body paragraphs keep their own line breaks.
 return {branch:branch.replace(/[\s\u0085]+/gu,' ').trim(),groups,photo,logo,confidential};
}
