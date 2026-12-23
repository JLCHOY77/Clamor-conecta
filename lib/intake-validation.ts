import sharp from 'sharp';
import {type GeneralIntake,type FamilyContact,type ConfidentialIntake,type IntakeExceptions,type IntakeException,type IntakeField,
 generalFields,confidentialFields,personIntakeFields,MAX_FAMILY_CONTACTS,familyRoles,familyFields,exceptionKinds,contactIndex} from './intake-fields';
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
export async function validateGeneral(value:unknown,{requireSignatureContent=false}:{requireSignatureContent?:boolean}={}):Promise<GeneralIntake>{
 const source=object(value),out:GeneralIntake={family_contacts:[]};
 const fields=new Map(generalFields.map(f=>[f.key,f]));
 for(const [key,raw] of Object.entries(source)){
  if(key==='exceptions'){out.exceptions=validateExceptions(raw,generalExceptionKeys);continue;}
  if(key==='family_contacts'){
   if(!Array.isArray(raw)||raw.length>MAX_FAMILY_CONTACTS)invalid('Máximo '+MAX_FAMILY_CONTACTS+' contactos familiares.');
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
   let hasContent=true;
   try{
    const img=sharp(bytes,{limitInputPixels:960000,animated:false});const meta=await img.metadata();
    if(meta.format!=='png'||!meta.width||!meta.height||meta.width>1600||meta.height>600||(meta.pages||1)!==1)invalid('Dimensiones de firma inválidas.');
    if(requireSignatureContent)hasContent=await signatureHasContent(img.clone());
    const clean=await img.png().toBuffer();if(clean.length>61440)invalid('La firma supera 60 KB.');
    v='data:image/png;base64,'+clean.toString('base64');
   }catch{invalid('Imagen de firma inválida.');}
   if(!hasContent)invalid(field.label+': la imagen de firma debe tener contenido.');
  }
  out[key]=v;
 }
 return out;
}
async function signatureHasContent(image:ReturnType<typeof sharp>):Promise<boolean>{
 const {data,info:{width,height}}=await image.toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const overWhite=(channel:number,alpha:number)=>255-Math.round((255-channel)*alpha/255);
 let color:number|undefined,visible=0,left=width,right=0,top=height,bottom=0;
 for(let offset=0;offset<data.length;offset+=4){
  const alpha=data[offset+3];
  if(!alpha)continue;
  const current=(overWhite(data[offset],alpha)<<16)|(overWhite(data[offset+1],alpha)<<8)|overWhite(data[offset+2],alpha);
  if(color!==undefined&&current!==color)return true;
  color=current;
  const pixel=offset/4,x=pixel%width,y=Math.floor(pixel/width);
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  visible++;
 }
 // A uniformly colored rectangle remains blank even with transparent padding.
 return visible>0&&color!==0xffffff&&visible<(right-left+1)*(bottom-top+1);
}

export function validateConfidential(value:unknown):ConfidentialIntake{
 const source=object(value),fields=new Map(confidentialFields.map(f=>[f.key,f.label]));
 const out:ConfidentialIntake={};
 for(const [k,v] of Object.entries(source)){
  if(k==='exceptions'){out.exceptions=validateExceptions(v,confidentialExceptionKeys);continue;}
  const label=fields.get(k);if(!label)invalid('Campo confidencial no permitido.');
  out[k]=string(v,label,4000);
 }
 return out;
}

const generalExceptionKeys=new Set([
 ...generalFields.map(field=>field.key), ...Object.keys(personIntakeFields),
 ...familyRoles.flatMap(role=>['family.'+role,...Object.keys(familyFields).map(key=>'family.'+role+'.'+key)]),
]);
const confidentialExceptionKeys=new Set(confidentialFields.filter(field=>!field.legacy).map(field=>field.key));

function validateExceptions(value:unknown,keys:Set<string>):IntakeExceptions {
 const out:IntakeExceptions={};
 for (const [key,raw] of Object.entries(object(value))) {
  if (!keys.has(key)) invalid('Campo de excepción no permitido.');
  const item=object(raw),{kind}=item;
  if (Object.keys(item).length!==2||!exceptionKinds.includes(kind as IntakeException['kind'])) invalid('Selecciona No aplica o No dispone.');
  const reason=string(item.reason,'Motivo de la excepción',500);
  if (!reason) invalid('Escribe el motivo de la excepción.');
  out[key]={kind:kind as IntakeException['kind'],reason};
 }
 return out;
}

function requireAnswer(value:unknown,exception:IntakeException|undefined,label:string) {
 if (value && exception) invalid(label+': registra un dato o una excepción.');
 if (!value && !exception) invalid(label+': completa este dato o justifica su ausencia.');
}

function requireFields(fields:IntakeField[],data:GeneralIntake|ConfidentialIntake) {
 for (const field of fields) {
  if (field.legacy) continue;
  if (field.whenOther && data[field.whenOther]!=='Otros') {
   if (data.exceptions?.[field.key]) invalid(field.label+': la excepción requiere seleccionar Otros.');
   continue;
  }
  requireAnswer(data[field.key],data.exceptions?.[field.key],field.label);
 }
}

export function requireGeneral(general:GeneralIntake,person:Record<keyof typeof personIntakeFields,unknown>) {
 for (const [key,label] of Object.entries(personIntakeFields)) {
  requireAnswer(person[key as keyof typeof personIntakeFields],general.exceptions?.[key],label);
 }
 requireFields(generalFields,general);
 for (const role of familyRoles) {
  const key='family.'+role, absent=general.exceptions?.[key];
  const contact=general.family_contacts[contactIndex(general.family_contacts,role)];
  const fields=Object.entries(familyFields) as [keyof typeof familyFields,string][];
  if (contact && fields.some(([field])=>contact[field])) requireAnswer(true,absent,role);
  if (!absent && !contact) requireAnswer(false,undefined,role);
  for (const [field,label] of fields) {
   const reason=general.exceptions?.[key+'.'+field];
   if (absent && reason) invalid(role+': la excepción del contacto ya incluye sus datos.');
   if (!absent) requireAnswer(contact[field],reason,role+' · '+label);
  }
 }
}

export function requireConfidential(data:ConfidentialIntake) {
 requireFields(confidentialFields,data);
}
