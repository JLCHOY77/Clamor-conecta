import test from 'node:test';
import assert from 'node:assert/strict';
import {readJson} from '../lib/server/request-json.ts';
test('JSON body accepts ordinary forms and rejects oversize streams without content-length',async()=>{
 assert.deepEqual(await readJson(new Request('https://app.test',{method:'POST',body:'{"ok":true}'})),{ok:true});
 await assert.rejects(()=>readJson(new Request('https://app.test',{method:'POST',body:' '.repeat(1024*1024+1)})),e=>e.status===413);
 await assert.rejects(()=>readJson(new Request('https://app.test',{method:'POST',body:'{'})),e=>e.status===400);
});
