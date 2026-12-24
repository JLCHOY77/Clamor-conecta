import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {validateGeneral,validateConfidential,requireGeneral,requireConfidential} from '../lib/intake-validation.ts';
import {generalFields,privateFields,familyRoles,exception,completeGeneral,completeConfidential} from './helpers/registration.mjs';
test('general preserves allowed PDF fields and repeatable family contacts',async()=>{
 const input={email:' ana@example.test ',nationality:'Panameña',family_contacts:[{relationship:'Madre',name:'María',phone:'123',age:'65',email:'',occupation:'Docente'}]};
 const result=await validateGeneral(input);assert.equal(result.email,'ana@example.test');assert.equal(result.family_contacts[0].name,'María');
});
test('rejects unknown/confidential injected into general, bad dates and signatures',async()=>{
 for(const value of [{hiv_other:'private'},{role:'admin'},{admission_date:'2026-02-31'},{family_contacts:Array.from({length:16},()=>({}))},{participant_signature:'data:image/svg+xml,<svg/>'},{email:'invalid'},{family_contacts:[{age:'-1'}]}])await assert.rejects(validateGeneral(value),e=>e.status===400);
});
test('variaciones de opacidad del blanco no cuentan como trazo',async()=>{
 const pixels=Buffer.from([255,255,255,255,255,255,255,128]);
 const png=await sharp(pixels,{raw:{width:2,height:1,channels:4}}).png().toBuffer();
 const input={participant_signature:'data:image/png;base64,'+png.toString('base64')};
 assert.ok((await validateGeneral(input)).participant_signature);
 await assert.rejects(validateGeneral(input,{requireSignatureContent:true}),/firma.*contenido/i);
});
test('confidential keys and limits are explicit; no type coercion',()=>{
 assert.equal(validateConfidential({medical_allergies:' Penicilina '}).medical_allergies,'Penicilina');
 for(const value of [{admin:true},{tbc:[]},{hiv_other:'a'.repeat(4001)},null,[]])assert.throws(()=>validateConfidential(value),e=>e.status===400);
});

test('every PDF concept requires an answer or a justified exception in its own scope',async()=>{
 const basics={occupation:'Oficio ficticio',birth_date:'2000-07-15',photo:true};
 const general=completeGeneral();
 for(const key of Object.keys(basics))delete general.exceptions[key];
 requireGeneral(await validateGeneral(general),basics);
 for(const key of [...generalFields,...familyRoles.map(role=>'family.'+role)]){
  const incomplete=structuredClone(general);delete incomplete.exceptions[key];
  const shaped=await validateGeneral(incomplete);
  assert.throws(()=>requireGeneral(shaped,basics),/completa este dato/i,key);
 }
 const confidential=completeConfidential();
 requireConfidential(validateConfidential(confidential));
 for(const key of privateFields){
  const incomplete=structuredClone(confidential);delete incomplete.exceptions[key];
  assert.throws(()=>requireConfidential(validateConfidential(incomplete)),/completa este dato/i,key);
 }
 delete general.exceptions.education;
 const studies={...general,education:'Otros'};
 assert.throws(()=>requireGeneral(studies,basics),/Detalle de estudios/);
 requireGeneral(await validateGeneral({...studies,exceptions:{...studies.exceptions,education_other:exception()}}),basics);
 delete general.exceptions.referral_source;
 const referral={...general,education:'Primaria',referral_source:'Otros'};
 assert.throws(()=>requireGeneral(referral,basics),/Detalle de referencia/);
 requireGeneral(await validateGeneral({...referral,exceptions:{...referral.exceptions,referral_other:exception()}}),basics);
});

test('familiar histórico con parentesco equivalente admite excepciones individuales y conserva extras',async()=>{
 const family_contacts=familyRoles.map(role=>({relationship:role,name:'Prueba',phone:'65000000',age:'30',email:'family@example.test',occupation:'Prueba'}));
 family_contacts[2].relationship='Esposa';
 const general=completeGeneral({family_contacts:[...family_contacts,...Array(10).fill({relationship:'Tía',name:'Adicional'})]});
 delete general.exceptions['family.Cónyuge'];
 const shaped=await validateGeneral(general);
 assert.equal(shaped.family_contacts.length,15);
 requireGeneral(shaped,{occupation:null,birth_date:null,photo:null});
 shaped.family_contacts[2].email='';
 assert.throws(()=>requireGeneral(shaped,{occupation:null,birth_date:null,photo:null}),/Cónyuge · Correo/);
});
