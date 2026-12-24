import test from 'node:test';
import assert from 'node:assert/strict';
import {uploadRestore} from '../lib/restore-upload.ts';
test('restore larger than Amplify request limit uses bounded chunks and finalizes only once complete',async()=>{
 const bytes=new Uint8Array(8*1024*1024+3);for(let i=0;i<9;i++)bytes.fill(i+1,i*1024*1024,Math.min(bytes.length,(i+1)*1024*1024));
 const file=new File([bytes],'backup.json');let size=0,index=0,finished=false;
 await uploadRestore(file,'Recuperación autorizada',async(url,init)=>{
  if(url.endsWith('/start'))return Response.json({id:'upload-id',chunk_size:1024*1024});
  if(url.includes('/chunk?')){assert.equal(new URL('https://app.test'+url).searchParams.get('index'),String(index++));assert.ok(init.body.size<=1024*1024);assert.deepEqual(Buffer.from(await init.body.arrayBuffer()),Buffer.from(bytes.subarray(size,size+init.body.size)));size+=init.body.size;return Response.json({ok:true});}
  assert.ok(url.endsWith('/finish'));assert.equal(size,file.size);assert.equal(JSON.parse(init.body).reason,'Recuperación autorizada');finished=true;return Response.json({ok:true});
 });assert.equal(index,9);assert.equal(finished,true);
});
test('failed chunk aborts upload and never invokes restore',async()=>{
 const paths=[];await assert.rejects(()=>uploadRestore(new File(['data'],'backup.json'),'Motivo',async(url)=>{
  paths.push(url);if(url.endsWith('/start'))return Response.json({id:'id',chunk_size:1024*1024});
  if(url.includes('/chunk?'))return Response.json({error:'Carga rechazada'},{status:403});return Response.json({ok:true});
 }),/Carga rechazada/);assert.ok(paths.some(p=>p.endsWith('/cancel')));assert.ok(!paths.some(p=>p.endsWith('/finish')));
});
