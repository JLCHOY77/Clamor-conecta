import { admin, fail, uid, text, type AppUser } from './core';
import { query, withTransaction } from '../../db/postgres';
import { restoreFromBytes } from './files';
const CHUNK = 1048576, MAX = 128 * CHUNK;
async function body(req: Request, limit: number): Promise<Buffer> {
  if (Number(req.headers.get('content-length')) > limit) fail(413,'La solicitud supera el tamaño permitido.');
  if (!req.body) fail(400,'Falta el contenido.');
  const reader=req.body!.getReader(), parts:Uint8Array[]=[];let size=0;
  try {
    for (;;) {
      const next=await reader.read();if(next.done)break;
      size+=next.value.length;
      if(size>limit){await reader.cancel();fail(413,'La solicitud supera el tamaño permitido.');}
      parts.push(next.value);
    }
  } finally {reader.releaseLock();}
  return Buffer.concat(parts,size);
}
async function json(req:Request):Promise<Record<string,unknown>> {
  const bytes=await body(req,8192);
  try {const value=JSON.parse(bytes.toString('utf8'));if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();return value;}
  catch {fail(400,'Solicitud JSON inválida.');}
}
export async function handleRestoreUpload(req:Request,u:AppUser,operation:string):Promise<Response> {
  admin(u);
  if(req.method!=='POST')fail(405,'Usa POST para cargar el respaldo.');
  if(!['start','chunk','finish','cancel'].includes(operation))fail(404,'Operación desconocida.');
  const authorized=await query('SELECT id FROM users WHERE id=? AND role=\'admin\' AND active=1',[u.id]);
  if(!authorized.length)fail(403,'El administrador ya no tiene acceso.');
  // Cleanup is committed even when the requested expired session is subsequently rejected.
  await query('DELETE FROM private.restore_uploads WHERE expires_at<=now()');
  const input=operation==='chunk'?null:await json(req);
  const bytes=operation==='chunk'?await body(req,CHUNK):null;
  const params=new URL(req.url).searchParams;
  return withTransaction(async()=>{
    // Serialize staging operations, including simultaneous starts and finalization.
    await query('SELECT pg_advisory_xact_lock(173428701)');
    if(operation==='start'){
      const size=input!.size;
      if(typeof size!=='number'||!Number.isInteger(size)||size<1||size>MAX)fail(400,'El respaldo debe pesar entre 1 byte y 128 MiB.');
      if((await query('SELECT id FROM private.restore_uploads WHERE user_id=?',[u.id])).length)fail(409,'Ya existe una carga pendiente. Cancélala antes de comenzar otra.');
      const id=uid();
      await query('INSERT INTO private.restore_uploads(id,user_id,size) VALUES(?,?,?)',[id,u.id,size]);
      return Response.json({id,chunk_size:CHUNK});
    }
    const id=operation==='chunk'?params.get('id'):input!.id;
    if(typeof id!=='string'||!id||id.length>100)fail(400,'Identificador de carga inválido.');
    const [upload]=await query('SELECT * FROM private.restore_uploads WHERE id=? AND user_id=? AND expires_at>now() FOR UPDATE',[id,u.id]);
    if(!upload)fail(404,'La carga no existe o ha caducado.');
    if(operation==='cancel'){
      await query('DELETE FROM private.restore_uploads WHERE id=?',[id]);return Response.json({ok:true});
    }
    if(operation==='chunk'){
      const raw=params.get('index');
      if(raw===null||!/^\d{1,3}$/.test(raw))fail(400,'Índice de fragmento inválido.');
      const index=Number(raw),count=Math.ceil(upload.size/CHUNK);
      if(index>=count||bytes!.length!==Math.min(CHUNK,upload.size-index*CHUNK))fail(400,'Tamaño o índice de fragmento inválido.');
      const [existing]=await query('SELECT content FROM private.restore_chunks WHERE upload_id=? AND chunk_index=?',[id,index]);
      if(existing){if(!Buffer.from(existing.content).equals(bytes!))fail(409,'El fragmento ya existe con otro contenido.');}
      else await query('INSERT INTO private.restore_chunks(upload_id,chunk_index,content) VALUES(?,?,?)',[id,index,bytes]);
      return Response.json({ok:true});
    }
    const reason=text(input!.reason,'Motivo de restauración',true,1000);
    const chunks=await query('SELECT chunk_index,content FROM private.restore_chunks WHERE upload_id=? ORDER BY chunk_index',[id]);
    if(chunks.length!==Math.ceil(upload.size/CHUNK)||chunks.some((r,i)=>r.chunk_index!==i||r.content.length!==Math.min(CHUNK,upload.size-i*CHUNK)))fail(409,'La carga está incompleta.');
    const result=await restoreFromBytes(Buffer.concat(chunks.map(r=>r.content),upload.size),reason,u);
    await query('DELETE FROM private.restore_uploads WHERE id=?',[id]);
    return result;
  });
}
