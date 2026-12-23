import test from 'node:test';
import assert from 'node:assert/strict';
import {exportIntake} from '../lib/server/intake-export.ts';
import {startTestPostgres} from './helpers/postgres.mjs';
import {completeGeneral,completeConfidential} from './helpers/registration.mjs';
import {PDFDocument,PDFName,PDFDict,PDFRawStream} from 'pdf-lib';
import {intakeOutput} from '../lib/intake-output.ts';
import {readFile,writeFile} from 'node:fs/promises';
import sharp from 'sharp';

const request=(format='pdf',branch='central',person='person')=>new Request('http://localhost/api/intake/export?'+new URLSearchParams({person_id:person,branch_id:branch,format}));
const admin={id:'admin',name:'Administración de prueba',role:'admin',branch_ids:[],confidential_branch_ids:[]};
const viewer={id:'viewer',name:'Consulta de prueba',role:'viewer',can_export:0,branch_ids:['central'],confidential_branch_ids:[]};

test('la ficha no se puede exportar sin permiso de exportación',async()=>{
 await assert.rejects(exportIntake(request(),viewer),error=>error.status===403);
});

test('exportación de ficha guardada por sucursal, PDF e impresión',async t=>{
 const local=await startTestPostgres();t.after(()=>local.stop());const {pool}=local;
 const now=new Date().toISOString();
 await pool.query("INSERT INTO users(id,email,name,role,active,created_at,updated_at) VALUES('admin','admin@example.test','Admin','admin',1,$1,$1),('viewer','viewer@example.test','Viewer','viewer',1,$1,$1)",[now]);
 await pool.query("INSERT INTO branches(id,name,normalized_name,created_at,updated_at) VALUES('central','Central','central',$1,$1),('chiriqui','Chiriquí','chiriqui',$1,$1)",[now]);
 await pool.query("INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,birth_date,occupation,notes,created_at,updated_at) VALUES('person','Ana María','Pérez','DEMO-001','DEMO001','ana perez','1991-03-24','Docente','Expediente ficticio para pruebas',$1,$1),('other','Persona','Ajena','DEMO-002','DEMO002','persona ajena','1990-01-01','Mecánica','',$1,$1)",[now]);
 const signature='data:image/png;base64,'+(await sharp(Buffer.from('<svg width="300" height="90"><path d="M10 65 L45 20 L70 60 L110 30 L140 55 L210 35" stroke="black" stroke-width="3" fill="none"/></svg>')).png().toBuffer()).toString('base64');
 const general=completeGeneral({registration_number:'DEMO-FICHA',address:'A&B <Edificio> "Ejemplo"',nationality:'Panameña',education:'Superior',education_other:'Detalle histórico conservado',participant_signature:signature,
  family_contacts:[{relationship:'Padre',name:'Carlos de prueba',phone:'000-0000',age:'65',email:'padre@example.test',occupation:'Jubilado'},{relationship:'Tía',name:'Contacto histórico adicional',phone:'',age:'',email:'',occupation:''}]});
 delete general.exceptions.occupation;delete general.exceptions.birth_date;delete general.exceptions.photo;
 general.exceptions['family.Madre']={kind:'No dispone',reason:'Motivo familiar ficticio completo'};
 const confidential=completeConfidential({medical_allergies:'PRIVADO-SOLO-AUTORIZADOS',pending_causes:'NOTA-HISTORICA-PENDIENTE',conduct_notes:'NOTA-HISTORICA-CONDUCTA'});
 confidential.exceptions.hiv_other={kind:'No dispone',reason:'MOTIVO-CONFIDENCIAL-RESERVADO'};
 await pool.query('INSERT INTO intakes(id,person_id,branch_id,general_json,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$5)',['intake','person','central',JSON.stringify(general),now]);
 await pool.query('INSERT INTO intake_confidential(intake_id,data_json,updated_at) VALUES($1,$2,$3)',['intake',JSON.stringify(confidential),now]);
 const photo=await readFile(new URL('./fixtures/valid.png',import.meta.url));
 await pool.query('INSERT INTO photos(id,person_id,content,content_type,size,updated_at) VALUES($1,$2,$3,$4,$5,$6)',['photo','person',photo,'image/png',photo.length,now]);
 const permitted={...viewer,can_export:1};

 await t.test('HTML íntegro con cinco líneas manuales, foto, firma, familia y notas históricas',async()=>{
  const response=await exportIntake(request('print'),admin);assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/text\/html/);
  assert.match(response.headers.get('cache-control'),/private, no-store/);assert.match(response.headers.get('content-security-policy'),/script-src 'nonce-/);
  const html=await response.text();
  for(const value of ['Ana María','Pérez','Central','24/03/1991','DEMO-FICHA','Panameña','Detalle histórico conservado','Carlos de prueba','Contacto histórico adicional','Motivo familiar ficticio completo','PRIVADO-SOLO-AUTORIZADOS','MOTIVO-CONFIDENCIAL-RESERVADO','NOTA-HISTORICA-PENDIENTE','NOTA-HISTORICA-CONDUCTA'])assert.ok(html.includes(value),value);
  assert.equal((html.match(/class="signature-line"/g)||[]).length,5);assert.equal((html.match(/alt="Firma registrada"/g)||[]).length,1);assert.ok(html.includes('alt="Fotografía de la persona"'));
  assert.ok(html.includes('A&amp;B &lt;Edificio&gt; &quot;Ejemplo&quot;'),'los símbolos del domicilio se imprimen como texto');
  assert.match(html,/window\.print\(\)/);assert.match(html,/@media print/);
  if(process.env.CLAMOR_INTAKE_ARTIFACTS)await writeFile('/private/tmp/clamor-ficha-example.html',html);
 });
 await t.test('PDF auténtico A4 descargable, con varias páginas e imágenes',async()=>{
  const response=await exportIntake(request(),admin);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'application/pdf');assert.match(response.headers.get('content-disposition'),/^attachment;/);
  const bytes=new Uint8Array(await response.arrayBuffer()),pdf=await PDFDocument.load(bytes);assert.ok(pdf.getPageCount()>1);assert.ok(Math.abs(pdf.getPage(0).getWidth()-595.28)<1);assert.ok(Math.abs(pdf.getPage(0).getHeight()-841.89)<1);
  const images=new Set();for(const page of pdf.getPages()){
   const objects=page.node.Resources().lookupMaybe(PDFName.of('XObject'),PDFDict);
   for(const ref of objects?.values()||[]){const object=pdf.context.lookup(ref,PDFRawStream);if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Image'))images.add(ref.toString());}
  }
  assert.ok(images.size>=3,'logo, fotografía y firma son imágenes incluidas en el PDF');
  if(process.env.CLAMOR_INTAKE_ARTIFACTS)await writeFile('/private/tmp/clamor-ficha-example.pdf',bytes);
 });
 await t.test('permisos acumulativos, revocación y ausencia no inventan ficha',async()=>{
  let html=await(await exportIntake(request('print'),permitted)).text();assert.equal(html.includes('PRIVADO-SOLO-AUTORIZADOS'),false);assert.equal(html.includes('MOTIVO-CONFIDENCIAL-RESERVADO'),false);assert.equal(html.includes('NOTA-HISTORICA'),false);
  const model=intakeOutput({},'Central',{id:'intake',general,confidential,can_read_confidential:false,can_edit_confidential:false},'');
  assert.equal(model.confidential,false);assert.equal(JSON.stringify(model).includes('PRIVADO-SOLO-AUTORIZADOS'),false);assert.equal(JSON.stringify(model).includes('MOTIVO-CONFIDENCIAL-RESERVADO'),false);
  const publicPdf=await exportIntake(request(),permitted),publicBytes=new Uint8Array(await publicPdf.arrayBuffer());assert.equal(publicPdf.status,200);assert.ok((await PDFDocument.load(publicBytes)).getPageCount()>1);
  if(process.env.CLAMOR_INTAKE_ARTIFACTS)await writeFile('/private/tmp/clamor-ficha-public-fields.pdf',publicBytes);
  const authorized={...permitted,confidential_branch_ids:['central']};assert.ok((await(await exportIntake(request('print'),authorized)).text()).includes('PRIVADO-SOLO-AUTORIZADOS'));
  const denied=await exportIntake(request('print'),{...authorized,can_export:0});assert.equal(denied.status,403);html=await denied.text();assert.match(html,/permiso para exportar/);assert.equal(html.includes('window.print'),false);
  await assert.rejects(exportIntake(request('pdf','chiriqui'),permitted),error=>error.status===403);
  await assert.rejects(exportIntake(request('pdf','central','other'),permitted),error=>error.status===403);
  await assert.rejects(exportIntake(request('pdf','chiriqui'),admin),error=>error.status===404);
  await assert.rejects(exportIntake(request('zip'),admin),error=>error.status===400);
  await assert.rejects(exportIntake(request('pdf','','person'),admin),error=>error.status===400);
  const audit=JSON.stringify((await pool.query("SELECT before_json,after_json,reason FROM audit WHERE action='intake.export'")).rows);assert.ok(audit.includes('confidential_included'));assert.equal(audit.includes('PRIVADO'),false);assert.equal(audit.includes('Ana María'),false);
 });
 await t.test('texto largo y caracteres no soportados no se omiten silenciosamente',async()=>{
  const long={...general,address:'INICIO-DIRECCION '+('Texto extenso con acentos y palabras para conservar. '.repeat(18))+' FIN-DIRECCION'};
  await pool.query('UPDATE intakes SET general_json=$1 WHERE id=$2',[JSON.stringify(long),'intake']);
  const response=await exportIntake(request(),admin),bytes=new Uint8Array(await response.arrayBuffer());assert.equal(response.status,200);assert.ok((await PDFDocument.load(bytes)).getPageCount()>1);
  if(process.env.CLAMOR_INTAKE_ARTIFACTS)await writeFile('/private/tmp/clamor-ficha-example-long.pdf',bytes);
  await pool.query('UPDATE intakes SET general_json=$1 WHERE id=$2',[JSON.stringify({...long,address:'Domicilio 東京'}),'intake']);
  await assert.rejects(exportIntake(request(),admin),error=>error.status===422&&/Imprimir ficha/.test(error.message));
  assert.ok((await(await exportIntake(request('print'),admin)).text()).includes('東京'));
 });
});
