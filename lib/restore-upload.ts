export async function uploadRestore(file:File,reason:string,request:typeof fetch=fetch):Promise<void>{
 if(!(file instanceof File)||!file.size||file.size>128*1024*1024)throw new Error('Selecciona un respaldo JSON de máximo 128 MB.');
 async function call(path:string,body:BodyInit,contentType='application/json'){
  const response=await request('/api/restore-upload/'+path,{method:'POST',headers:{'Content-Type':contentType},body});
  const parsed:unknown=await response.json();if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Respuesta de carga inválida.');
  const data=parsed as Record<string,unknown>;if(!response.ok)throw new Error(typeof data.error==='string'?data.error:'No se pudo completar la restauración.');return data;
 }
 const session=await call('start',JSON.stringify({size:file.size}));
 if(typeof session.id!=='string'||session.chunk_size!==1024*1024)throw new Error('Respuesta de carga inválida.');
 try{
  for(let offset=0,index=0;offset<file.size;offset+=session.chunk_size,index++){
   await call(`chunk?id=${encodeURIComponent(session.id)}&index=${index}`,file.slice(offset,offset+session.chunk_size),'application/octet-stream');
  }
  await call('finish',JSON.stringify({id:session.id,reason}));
 }catch(error){await call('cancel',JSON.stringify({id:session.id})).catch(()=>{});throw error;}
}
