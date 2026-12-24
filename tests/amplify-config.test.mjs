import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
test('Amplify accepts migration filenames with required UTC timestamp prefix',async()=>{
 const files=(await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql'));
 assert.ok(files.length);for(const name of files)assert.match(name,/^\d{14}_[a-z0-9_]+\.sql$/);
});
