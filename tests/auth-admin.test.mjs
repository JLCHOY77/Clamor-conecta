import test from 'node:test';
import assert from 'node:assert/strict';
import {ensureAuthAccount} from '../lib/server/auth-admin.ts';
process.env.AMPLIFY_BACKEND_URL='https://backend.example.test';
test('provisioning reuses exact account only and never exposes generated password',async()=>{
 let created;
 const provider=()=>({listUsers:async()=>({data:{users:[{id:'existing',email:'owner@example.test'},{id:'wrong',email:'prefix-owner@example.test'}]}}),createUser:async(value)=>{created=value;return {data:{user:{id:'new'}}}}});
 assert.equal(await ensureAuthAccount('Owner','OWNER@example.test',provider),'existing');assert.equal(created,undefined);
 assert.equal(await ensureAuthAccount('New','new@example.test',provider),'new');assert.equal(created.email,'new@example.test');assert.ok(created.password.length>=32);
});
test('provider errors fail closed with generic messages',async()=>{
 await assert.rejects(()=>ensureAuthAccount('Name','a@example.test',()=>({listUsers:async()=>({error:{message:'secret provider detail'}})})),e=>e.status===503&&!e.message.includes('secret'));
 await assert.rejects(()=>ensureAuthAccount('Name','a@example.test',()=>({listUsers:async()=>({data:{users:[]}}),createUser:async()=>({error:{message:'secret provider detail'}})})),e=>e.status===503&&!e.message.includes('secret'));
});
