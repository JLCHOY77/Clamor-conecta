import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGeneral,validateConfidential} from '../lib/intake-validation.ts';
test('general preserves allowed PDF fields and repeatable family contacts',async()=>{
 const input={email:' ana@example.test ',nationality:'Panameña',family_contacts:[{relationship:'Madre',name:'María',phone:'123',age:'65',email:'',occupation:'Docente'}]};
 const result=await validateGeneral(input);assert.equal(result.email,'ana@example.test');assert.equal(result.family_contacts[0].name,'María');
});
test('rejects unknown/confidential injected into general, bad dates and signatures',async()=>{
 for(const value of [{hiv_other:'private'},{role:'admin'},{admission_date:'2026-02-31'},{family_contacts:Array.from({length:11},()=>({}))},{participant_signature:'data:image/svg+xml,<svg/>'},{email:'invalid'},{family_contacts:[{age:'-1'}]}])await assert.rejects(validateGeneral(value),e=>e.status===400);
});
test('confidential keys and limits are explicit; no type coercion',()=>{
 assert.equal(validateConfidential({medical_allergies:' Penicilina '}).medical_allergies,'Penicilina');
 for(const value of [{admin:true},{tbc:[]},{hiv_other:'a'.repeat(4001)},null,[]])assert.throws(()=>validateConfidential(value),e=>e.status===400);
});
