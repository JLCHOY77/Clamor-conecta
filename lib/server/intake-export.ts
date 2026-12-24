import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import sharp from 'sharp';
import fontkit from '@pdf-lib/fontkit';
import {PDFDocument,rgb,type PDFFont,type PDFPage} from 'pdf-lib';
import {fail,first,config,age,auditStmt,errorResponse,type AppUser} from './core';
import {getIntake} from './intakes';
import {intakeOutput,type IntakeOutput} from '../intake-output';
import {query,withTransaction} from '../../db/postgres';

const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const noncePolicy=(nonce:string)=>`default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
const styles=`@page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:11pt/1.45 Arial,sans-serif;color:#282527;margin:0;background:#f3f3f3}main{max-width:210mm;margin:20px auto;padding:16mm;background:white}header{display:flex;gap:18px;align-items:center;border-bottom:2px solid #bd202b;padding-bottom:16px;margin-bottom:20px}header img{width:75px;height:75px;object-fit:contain}h1{font-size:20pt;margin:0;color:#bd202b}h2{font-size:13pt;border-bottom:1px solid #d7d2d3;padding-bottom:6px;margin:22px 0 12px;break-after:avoid}p{margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}.field{margin:0 0 11px;orphans:2;widows:2}.label{font-weight:bold;break-after:avoid}section{margin-bottom:18px}.photo{width:90px;height:115px;object-fit:contain;float:right;margin:0 0 10px 20px}.identity{display:flow-root}.signature{margin:16px 0 22px;break-inside:avoid}.registered-signature{display:block;max-width:240px;height:60px;object-fit:contain;object-position:left}.signature-line{height:22mm;width:85mm;max-width:100%;border-bottom:1px solid #333;margin-bottom:5px}.muted{color:#5e5458;font-size:9pt}.toolbar{text-align:center;padding:16px}.toolbar button{background:#bd202b;color:white;border:0;padding:12px 18px;font:inherit;cursor:pointer;border-radius:5px}footer{border-top:1px solid #ddd;margin-top:24px;padding-top:8px;font-size:9pt;color:#5e5458}@media print{body{background:white}main{margin:0;padding:0;max-width:none}.toolbar{display:none}h2{break-after:avoid}a{color:inherit}footer{break-inside:avoid}}`;
function printDocument(model:IntakeOutput,nonce:string){
 const groups=model.groups.map((group,index)=>`<section${index===0?' class="identity"':''}><h2>${escape(group.title)}</h2>${index===0&&model.photo?`<img class="photo" src="${escape(model.photo)}" alt="Fotografía de la persona">`:''}${group.fields.map(field=>field.signature?
  `<div class="signature">${field.image?`<img class="registered-signature" src="${escape(field.image)}" alt="Firma registrada"><p class="muted">Firma registrada en la ficha</p>`:''}${field.value!=='Sin registrar'?`<p class="muted">${escape(field.value)}</p>`:''}<div class="signature-line"></div><p class="label">${escape(field.label)}</p><p class="muted">Espacio para firma manuscrita</p></div>`:
  `<div class="field"><p class="label">${escape(field.label)}</p><p>${escape(field.value)}</p></div>`).join('')}</section>`).join('');
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ficha de ingreso · Clamor Conecta</title><style nonce="${nonce}">${styles}</style></head><body><div class="toolbar"><button id="print" type="button">Imprimir ficha</button></div><main><header><img src="${escape(model.logo)}" alt="Clamor en el Barrio Panamá"><div><h1>Ficha de ingreso</h1><p>Clamor Conecta · Clamor en el Barrio Panamá</p><p>Sucursal: ${escape(model.branch)}</p></div></header>${groups}<footer>Documento privado. Datos guardados de la sucursal seleccionada.${model.confidential?' Incluye información confidencial autorizada.':''}</footer></main><script nonce="${nonce}">document.getElementById('print').addEventListener('click',()=>window.print());window.addEventListener('load',()=>window.print());</script></body></html>`;
}

async function pdfDocument(model:IntakeOutput){
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const [regularBytes,boldBytes]=await Promise.all(['Regular','Bold'].map(weight=>readFile(join(process.cwd(),'public','fonts',`NotoSans-${weight}.ttf`))));
 const font=await pdf.embedFont(regularBytes,{subset:true}),bold=await pdf.embedFont(boldBytes,{subset:true});
 const characters=new Set(font.getCharacterSet()),boldCharacters=new Set(bold.getCharacterSet());
 // Normalize before both measurement and drawing; pdf-lib otherwise changes these after wrapping.
 const normal=(text:string)=>text.replace(/\r\n|[\r\v\f\u0085\u2028\u2029]/g,'\n').replace(/\t/g,'    ');
 const allText=[model.branch,...model.groups.flatMap(group=>[group.title,...group.fields.flatMap(field=>[field.label,field.value])])];
 for(const value of allText)for(const char of normal(value))if(char!=='\n'&&(!characters.has(char.codePointAt(0)!)||!boldCharacters.has(char.codePointAt(0)!)))fail(422,'La ficha contiene caracteres que esta fuente PDF no puede representar. Usa Imprimir ficha para conservar todo el texto.');
 const width=595.28,height=841.89,margin=44,bottom=49,lineHeight=14;
 const charcoal=rgb(.16,.15,.16),red=rgb(.74,.12,.17),muted=rgb(.36,.33,.35);
 const logo=await pdf.embedPng(model.logo);let page!:PDFPage,y=0;
 function wrap(text:string,face:PDFFont=font,size=10,maxWidth=width-2*margin){
  const lines:string[]=[];
  for(const paragraph of normal(text).split('\n')){
   let line='';
   for(const token of paragraph.match(/\S+\s*|\s+/g)||['']){
    if(line&&face.widthOfTextAtSize(line+token,size)>maxWidth){lines.push(line.trimEnd());line='';}
    for(const char of token){
     if(line&&face.widthOfTextAtSize(line+char,size)>maxWidth){lines.push(line);line='';}
     line+=char;
    }
   }
   lines.push(line.trimEnd());
  }
  return lines;
 }
 function newPage(){
  page=pdf.addPage([width,height]);page.drawImage(logo,{x:margin,y:height-89,width:48,height:48});
  page.drawText('Clamor Conecta',{x:margin+62,y:height-53,size:17,font:bold,color:red});
  page.drawText('Ficha de ingreso',{x:margin+62,y:height-73,size:12,font:bold,color:charcoal});
  y=height-109;
  for(const line of wrap('Sucursal: '+model.branch,font,9)) {page.drawText(line,{x:margin,y,size:9,font,color:muted});y-=12;}
  page.drawLine({start:{x:margin,y:y+3},end:{x:width-margin,y:y+3},thickness:1,color:red});y-=18;
 }
 function ensure(space:number){if(y-space<bottom)newPage();}
 function lines(text:string,face:PDFFont=font,size=10,color=charcoal,maxWidth=width-2*margin){
  for(const line of wrap(text,face,size,maxWidth)){ensure(lineHeight);if(line)page.drawText(line,{x:margin,y,size,font:face,color});y-=lineHeight;}
 }
 async function image(data:string,maxWidth:number,maxHeight:number){
  const embedded=await pdf.embedPng(data),scale=Math.min(maxWidth/embedded.width,maxHeight/embedded.height);
  const w=embedded.width*scale,h=embedded.height*scale;ensure(h+8);page.drawImage(embedded,{x:margin,y:y-h,width:w,height:h});y-=h+8;
 }
 newPage();
 for(const [index,group]of model.groups.entries()){
  ensure(54);lines(group.title,bold,12,red);y-=6;
  if(index===0&&model.photo)await image(model.photo,100,115);
  for(const field of group.fields){
   if(field.signature){
    // Long exception reasons may span pages; the final manual space always stays with its label.
    const manualHeight=field.image?184:107;
    const noteHeight=field.value==='Sin registrar'?0:(wrap(field.label,bold).length+wrap(field.value,font,9).length)*lineHeight;
    ensure(manualHeight+noteHeight<height-200?manualHeight+noteHeight:40);
    if(field.value!=='Sin registrar'){lines(field.label,bold);lines(field.value,font,9,muted);}
    ensure(manualHeight);
    if(field.image){await image(field.image,230,55);lines('Firma registrada en la ficha',font,8,muted);}
    y-=49;page.drawLine({start:{x:margin,y},end:{x:margin+240,y},thickness:.8,color:charcoal});y-=16;
    lines(field.label,bold,10);lines('Espacio para firma manuscrita',font,8,muted);y-=8;
   }else{
    const labelLines=wrap(field.label,bold);ensure(labelLines.length*lineHeight+lineHeight);lines(field.label,bold);lines(field.value);y-=7;
   }
  }
  y-=8;
 }
 const pages=pdf.getPages();
 pages.forEach((item,index)=>{item.drawLine({start:{x:margin,y:33},end:{x:width-margin,y:33},thickness:.4,color:muted});item.drawText(`Documento privado · Página ${index+1} de ${pages.length}`,{x:margin,y:20,size:8,font,color:muted});});
 return pdf.save();
}

async function pngData(bytes:Buffer){
 try{return 'data:image/png;base64,'+(await sharp(bytes,{limitInputPixels:16000000,animated:false}).png().toBuffer()).toString('base64');}
 catch{fail(422,'No se pudo preparar una imagen de la ficha. Revisa la fotografía o firma guardada.');}
}
async function generate(req:Request,u:AppUser,nonce:string){
 if(u.role!=='admin'&&!u.can_export)fail(403,'Tu cuenta no tiene permiso para exportar.');
 const q=new URL(req.url).searchParams,format=q.get('format');if(format!=='pdf'&&format!=='print')fail(400,'Formato inválido.');
 const {record,intakeId,personId,branchId,person,branch,photo,settings}=await withTransaction(async()=>{
  await query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
  const record=await getIntake(u,q);if(!record.id)fail(404,'No existe una ficha guardada en esta sucursal.');
  const personId=q.get('person_id')!.trim(),branchId=q.get('branch_id')!.trim();
  const person=await first('SELECT first_name,last_name,cedula,birth_date,declared_age,occupation,notes FROM people WHERE id=?',[personId]);
  const branch=await first('SELECT name FROM branches WHERE id=?',[branchId]);
  const photo=await first('SELECT content FROM photos WHERE person_id=?',[personId]);
  const settings=await config();
  if(!person||!branch)fail(404,'Expediente o sucursal no encontrados.');
  return {record,intakeId:record.id,personId,branchId,person,branch,photo,settings};
 });
 // Release the database snapshot before image conversion, font embedding and rendering.
 const logo='data:image/png;base64,'+(await readFile(join(process.cwd(),'public','clamor-en-el-barrio-panama.png'))).toString('base64');
 const model=intakeOutput({...person,age:age(person,settings.timezone)},branch.name,record,logo,photo?await pngData(Buffer.from(photo.content)):undefined);
 for(const group of model.groups)for(const field of group.fields)if(field.image){
  if(!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(field.image))fail(422,'La ficha contiene una firma que no se puede preparar. Revisa la firma guardada.');
  field.image=await pngData(Buffer.from(field.image.slice(field.image.indexOf(',')+1),'base64'));
 }
 const body=format==='pdf'?await pdfDocument(model):printDocument(model,nonce);
 await auditStmt(u,'intake.export','intakes',intakeId,null,{person_id:personId,branch_id:branchId,format,confidential_included:model.confidential}).run();
 return new Response(body as BodyInit,{headers:{...headers,'Content-Type':format==='pdf'?'application/pdf':'text/html; charset=utf-8','Content-Disposition':`${format==='pdf'?'attachment':'inline'}; filename="ficha-de-ingreso.${format==='pdf'?'pdf':'html'}"`,'Content-Security-Policy':noncePolicy(nonce)}});
}
export async function exportIntake(req:Request,u:AppUser):Promise<Response>{
 const nonce=randomBytes(18).toString('base64');
 try{return await generate(req,u,nonce);}catch(error){
  if(new URL(req.url).searchParams.get('format')!=='print')throw error;
  const response=errorResponse(error),{error:message}=await response.json() as {error:string};
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>No se pudo imprimir la ficha</title><style nonce="${nonce}">${styles}</style></head><body><main><h1>No se pudo imprimir la ficha</h1><p>${escape(message)}</p><p>Vuelve al expediente y actualiza la ficha para intentarlo nuevamente.</p></main></body></html>`,{status:response.status,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':noncePolicy(nonce)}});
 }
}
