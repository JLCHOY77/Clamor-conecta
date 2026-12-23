import sharp from 'sharp';
import {type GeneralIntake,type FamilyContact,intakeGroups,confidentialFields} from './intake-fields';
function invalid(message:string):never{throw Object.assign(new Error(message),{status:400,name:'IntakeValidationError'});}
function object(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))invalid('Formato de ficha inválido.');
 return value as Record<string,unknown>;
}
function string(value:unknown,label:string,max=500):string{
 if(typeof value!=='string')invalid(`${label}: se requiere texto.`);
 if(value.length>max)invalid(`${label}: máximo ${max} caracteres.`);
 return value.trim();
}
function email(value:string){if(value&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))invalid('Correo electrónico inválido.');}
export async function validateGeneral(value:unknown):Promise<GeneralIntake>{
 const source=object(value),out:GeneralIntake={family_contacts:[]};
 const fields=new Map(intakeGroups.flatMap(g=>g.fields).map(f=>[f.key,f]));
 for(const [key,raw] of Object.entries(source)){
  if(key==='family_contacts'){
   if(!Array.isArray(raw)||raw.length>10)invalid('Máximo diez contactos familiares.');
   out.family_contacts=raw.map(v=>{
    const item=object(v),contact:FamilyContact={relationship:'',name:'',phone:'',age:'',email:'',occupation:''};
    for(const [k,val] of Object.entries(item)){
     if(!Object.hasOwn(contact,k))invalid('Campo familiar no permitido.');
     contact[k as keyof FamilyContact]=string(val,'Contacto familiar',254);
    }
    if(contact.age&&(!/^\d{1,3}$/.test(contact.age)||Number(contact.age)>120))invalid('Edad del familiar inválida.');
    email(contact.email);return contact;
   });continue;
  }
  const field=fields.get(key);if(!field)invalid('Campo de ficha no permitido.');
  let v=string(raw,field.label,field.type==='signature'?85000:1000);
  if(v&&field.type==='date'){
   const d=new Date(v+'T12:00:00Z');
   if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)invalid('Fecha de ficha inválida.');
  }
  if(v&&field.type==='time'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))invalid('Hora de ficha inválida.');
  if(field.type==='email')email(v);
  if(field.options&&!field.options.includes(v))invalid('Opción de ficha inválida.');
  if(v&&field.type==='signature'){
   if(!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))invalid('La firma debe ser una imagen PNG.');
   const bytes=Buffer.from(v.slice(v.indexOf(',')+1),'base64');
   if(bytes.length>61440)invalid('La firma supera 60 KB.');
   try{
    const img=sharp(bytes,{limitInputPixels:960000,animated:false});const meta=await img.metadata();
    if(meta.format!=='png'||!meta.width||!meta.height||meta.width>1600||meta.height>600||(meta.pages||1)!==1)invalid('Dimensiones de firma inválidas.');
    const clean=await img.png().toBuffer();if(clean.length>61440)invalid('La firma supera 60 KB.');
    v='data:image/png;base64,'+clean.toString('base64');
   }catch{invalid('Imagen de firma inválida.');}
  }
  out[key]=v;
 }
 return out;
}
export function validateConfidential(value:unknown):Record<string,string>{
 const source=object(value),fields=new Map(confidentialFields.map(f=>[f.key,f.label]));
 const out:Record<string,string>={};
 for(const [k,v] of Object.entries(source)){
  const label=fields.get(k);if(!label)invalid('Campo confidencial no permitido.');
  out[k]=string(v,label,4000);
 }
 return out;
}
