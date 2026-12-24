import test from 'node:test';
import assert from 'node:assert/strict';
import {username} from '../lib/username.ts';
test('nombres de acceso: espacios exteriores, formato ASCII y límites',()=>{
 assert.equal(username(' JLCHOY77 '),'JLCHOY77');
 assert.equal(username(null,false),null);
 for(const value of [null,'ab','a'.repeat(33),'José','foo bar','a@b.com','.abc','😀abc'])assert.throws(()=>username(value),e=>e.status===400);
 for(const value of ['abc','a'.repeat(32),'A-B_C.12'])assert.equal(username(value),value);
});
