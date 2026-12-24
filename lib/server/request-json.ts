import {fail} from './core';
const MAX_JSON_BYTES=1024*1024;
export async function readJson(request:Request):Promise<any>{
 if(Number(request.headers.get('content-length'))>MAX_JSON_BYTES)fail(413,'La solicitud supera 1 MB.');
 const reader=request.body?.getReader();if(!reader)fail(400,'Solicitud vacía.');
 const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {value,done}=await reader!.read();if(done)break;size+=value.byteLength;
  if(size>MAX_JSON_BYTES){await reader!.cancel();fail(413,'La solicitud supera 1 MB.');}chunks.push(value);
 }}finally{reader!.releaseLock();}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'La solicitud no contiene JSON válido.');}
}
