import test from 'node:test';
import assert from 'node:assert/strict';
import {exportIntake} from '../lib/server/intake-export.ts';
import {startTestPostgres} from './helpers/postgres.mjs';
import {completeGeneral,completeConfidential,registration,exception} from './helpers/registration.mjs';
import {inspectPdf} from './helpers/pdf-output.mjs';
import {validateGeneral} from '../lib/intake-validation.ts';
import {saveRegistration} from '../lib/server/registration.ts';
import {setTimeout as delay} from 'node:timers/promises';
import {PDFDocument,PDFName,PDFDict,PDFRawStream} from 'pdf-lib';
import {intakeOutput} from '../lib/intake-output.ts';
import {readFile,writeFile} from 'node:fs/promises';
import sharp from 'sharp';

const request=(format='pdf',branch='central',person='person')=>new Request('http://localhost/api/intake/export?'+new URLSearchParams({person_id:person,branch_id:branch,format}));
const admin={id:'admin',name:'Administración de prueba',role:'admin',branch_ids:[],confidential_branch_ids:[]};
const viewer={id:'viewer',name:'Consulta de prueba',role:'viewer',can_export:0,branch_ids:['central'],confidential_branch_ids:[]};
function withinPaper(document){
 for(const page of document.pages)for(const item of page.texts){
  assert.ok(item.x>=0&&item.y>=0&&item.x+item.width<=page.width+.01&&item.y+item.size<=page.height,`texto dentro del papel: ${item.text}`);
 }
}
function bodyText(document){
 return document.pages.flatMap(page=>page.texts.filter(item=>item.y>40&&item.y<page.height-120).map(item=>item.text)).join(' ').replace(/\s+/g,' ');
}
function signatureLines(document){
 const labels=['Firma del seminarista','Firma del director','Firma del participante','Firma del tutor','Firma del apoderado'];
 const matched=[];
 for(const label of labels){
  const matches=document.pages.flatMap((page,index)=>page.lines.filter(line=>
   line.thickness>0&&line.color.some(component=>component<.8)&&line.x2-line.x1>=150&&Math.abs(line.y1-line.y2)<.01&&
   line.x1>=0&&line.x2<=page.width&&line.y1>=0&&line.y1<=page.height&&
   page.texts.some(text=>text.text===label&&text.y<line.y1&&line.y1-text.y<25&&Math.abs(text.x-line.x1)<1&&
    page.texts.some(caption=>caption.text==='Espacio para firma manuscrita'&&caption.y<text.y&&text.y-caption.y<18))
  ).map(line=>({page:index,...line})));
  assert.equal(matches.length,1,`una línea visible dentro del papel para ${label}`);matched.push(JSON.stringify(matches[0]));
  const line=matches[0],page=document.pages[line.page];
  assert.ok(line.y1+36<=page.height,'el espacio manuscrito cabe en la página');
  assert.equal(page.texts.some(text=>text.text.trim()&&text.x<line.x2&&text.x+text.width>line.x1&&text.y+text.size>line.y1-.01&&text.y<line.y1+36),false,`espacio libre de texto sobre la línea de ${label}`);
 }
 assert.equal(new Set(matched).size,5,'las cinco firmas tienen trazos distintos');
}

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
  const document=await inspectPdf(bytes);withinPaper(document);signatureLines(document);
  for(const marker of ['PRIVADO-SOLO-AUTORIZADOS','MOTIVO-CONFIDENCIAL-RESERVADO','NOTA-HISTORICA-PENDIENTE','NOTA-HISTORICA-CONDUCTA'])assert.ok(document.text.includes(marker),marker);
  if(process.env.CLAMOR_INTAKE_ARTIFACTS)await writeFile('/private/tmp/clamor-ficha-example.pdf',bytes);
 });
 await t.test('permisos acumulativos, revocación y ausencia no inventan ficha',async()=>{
  let html=await(await exportIntake(request('print'),permitted)).text();assert.equal(html.includes('PRIVADO-SOLO-AUTORIZADOS'),false);assert.equal(html.includes('MOTIVO-CONFIDENCIAL-RESERVADO'),false);assert.equal(html.includes('NOTA-HISTORICA'),false);
  const model=intakeOutput({},'Central',{id:'intake',general,confidential,can_read_confidential:false,can_edit_confidential:false},'');
  assert.equal(model.confidential,false);assert.equal(JSON.stringify(model).includes('PRIVADO-SOLO-AUTORIZADOS'),false);assert.equal(JSON.stringify(model).includes('MOTIVO-CONFIDENCIAL-RESERVADO'),false);
  const publicPdf=await exportIntake(request(),permitted),publicBytes=new Uint8Array(await publicPdf.arrayBuffer());assert.equal(publicPdf.status,200);assert.ok((await PDFDocument.load(publicBytes)).getPageCount()>1);
  const publicDocument=await inspectPdf(publicBytes);assert.ok(publicDocument.text.includes('DEMO-FICHA'));withinPaper(publicDocument);signatureLines(publicDocument);
  for(const marker of ['PRIVADO-SOLO-AUTORIZADOS','MOTIVO-CONFIDENCIAL-RESERVADO','NOTA-HISTORICA-PENDIENTE','NOTA-HISTORICA-CONDUCTA'])assert.equal(publicDocument.text.includes(marker),false,marker);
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
  const document=await inspectPdf(bytes);withinPaper(document);signatureLines(document);
  const text=bodyText(document);
  assert.ok(text.includes(long.address.replace(/\s+/g,' ')));assert.equal((text.match(/Texto extenso con acentos y palabras para conservar\./g)||[]).length,18);
  if(process.env.CLAMOR_INTAKE_ARTIFACTS)await writeFile('/private/tmp/clamor-ficha-example-long.pdf',bytes);
  await pool.query('UPDATE intakes SET general_json=$1 WHERE id=$2',[JSON.stringify({...long,address:'Domicilio 東京'}),'intake']);
  await assert.rejects(exportIntake(request(),admin),error=>error.status===422&&/Imprimir ficha/.test(error.message));
  assert.ok((await(await exportIntake(request('print'),admin)).text()).includes('東京'));
 });
 await t.test('las excepciones individuales de familiares históricos sin contacto se conservan',async()=>{
  const historic=await validateGeneral({family_contacts:[],exceptions:{'family.Madre.phone':exception('TELEFONO-HISTORICO-SIN-CONTACTO'),'family.Padre':exception('FAMILIAR-HISTORICO'),'family.Padre.age':exception('EDAD-HISTORICA-SIN-CONTACTO')}});
  await pool.query('UPDATE intakes SET general_json=$1 WHERE id=$2',[JSON.stringify(historic),'intake']);
  const html=await(await exportIntake(request('print'),admin)).text();
  const document=await inspectPdf(new Uint8Array(await(await exportIntake(request(),admin)).arrayBuffer()));
  for(const marker of ['TELEFONO-HISTORICO-SIN-CONTACTO','FAMILIAR-HISTORICO','EDAD-HISTORICA-SIN-CONTACTO']){assert.ok(html.includes(marker),marker+' HTML');assert.ok(document.text.includes(marker),marker+' PDF');}
  for(const [label,marker]of [['Madre · Teléfono / celular','TELEFONO-HISTORICO-SIN-CONTACTO'],['Padre','FAMILIAR-HISTORICO'],['Padre · Edad','EDAD-HISTORICA-SIN-CONTACTO']]){
   assert.ok(html.includes(`<p class="label">${label}</p><p>No dispone: ${marker}</p>`),'motivo HTML junto a '+label);
   assert.ok(document.text.includes(label+'\nNo dispone: '+marker),'motivo PDF junto a '+label);
  }
 });
 await t.test('70 separadores Unicode se paginan antes de dibujar',async()=>{
  const address='Referencia'+('\u2028'.repeat(70))+'Final';
  await pool.query('UPDATE intakes SET general_json=$1 WHERE id=$2',[JSON.stringify({...general,address}),'intake']);
  const bytes=new Uint8Array(await(await exportIntake(request(),admin)).arrayBuffer()),document=await inspectPdf(bytes);withinPaper(document);signatureLines(document);
  const first=document.pages.findIndex(page=>page.texts.some(item=>item.text==='Referencia'));
  const last=document.pages.findIndex(page=>page.texts.some(item=>item.text==='Final'));
  assert.ok(first>=0&&last>first,'los saltos separan las palabras y continúan en otra página');
  if(process.env.CLAMOR_INTAKE_ARTIFACTS)await writeFile('/private/tmp/clamor-ficha-separators.pdf',bytes);
 });
 await t.test('los demás separadores de línea y tabuladores conservan sus textos',async()=>{
  const address='PARRAFO\u2029SIGUIENTE\u0085LINEA\vVERTICAL\fFORMULARIO\r\nCRLF\rCR\tTAB FIN-SEPARADORES';
  await pool.query('UPDATE intakes SET general_json=$1 WHERE id=$2',[JSON.stringify({...general,address}),'intake']);
  const document=await inspectPdf(new Uint8Array(await(await exportIntake(request(),admin)).arrayBuffer()));withinPaper(document);
  assert.ok(bodyText(document).includes('PARRAFO SIGUIENTE LINEA VERTICAL FORMULARIO CRLF CR TAB FIN-SEPARADORES'));
 });
 await t.test('el encabezado conserva todas las palabras de sucursal sin desplazar el contenido',async()=>{
  try{
   for(const separator of ['\u2028','\u0085','\v']){
    const name='Central'+separator.repeat(34)+'Norte\nÁrea'+separator.repeat(32)+'Final';
    await pool.query('UPDATE branches SET name=$1 WHERE id=$2',[name,'central']);
    await pool.query('UPDATE intakes SET general_json=$1 WHERE id=$2',[JSON.stringify(general),'intake']);
    const html=await(await exportIntake(request('print'),admin)).text();
    const bytes=new Uint8Array(await(await exportIntake(request(),admin)).arrayBuffer()),document=await inspectPdf(bytes);
    withinPaper(document);signatureLines(document);
    for(const text of ['Sucursal: Central Norte Área Final','Ana María','DEMO-FICHA'])assert.ok(document.text.includes(text),text);
    assert.ok(html.includes('Sucursal: Central Norte Área Final'));
    assert.equal((await pool.query('SELECT name FROM branches WHERE id=$1',['central'])).rows[0].name,name,'exportar no cambia el nombre guardado');
    if(process.env.CLAMOR_INTAKE_ARTIFACTS&&separator==='\u2028')await writeFile('/private/tmp/clamor-ficha-header.pdf',bytes);
   }
  }finally{
   await pool.query('UPDATE branches SET name=$1 WHERE id=$2',['Central','central']);
  }
 });
 await t.test('una exportación concurrente con un guardado conserva una sola versión',async()=>{
  const initial=registration('central',{cedula:'DEMO-SNAPSHOT',occupation:''});initial.general.exceptions.occupation=exception('Ocupación sin declarar');
  const {id}=await saveRegistration(admin,initial);
  const extract=async response=>{assert.equal(response.status,200);return(await response.text()).match(/<p class="label">Ocupación<\/p><p>([^<]*)<\/p>/)?.[1];};
  assert.equal(await extract(await exportIntake(request('print','central',id),admin)),'No dispone: Ocupación sin declarar');
  await pool.query(`CREATE FUNCTION intake_export_wait() RETURNS trigger LANGUAGE plpgsql AS $test$
    BEGIN IF NEW.action='intake.confidential.read' THEN PERFORM pg_advisory_xact_lock(39343); END IF; RETURN NEW; END
    $test$; CREATE TRIGGER intake_export_wait BEFORE INSERT ON audit FOR EACH ROW EXECUTE FUNCTION intake_export_wait();`);
  const gate=await pool.connect();let locked=false,pending;
  try{
   await gate.query('SELECT pg_advisory_lock(39343)');locked=true;pending=exportIntake(request('print','central',id),admin);
   let blocked=false;for(let attempt=0;attempt<100;attempt++){
    if((await pool.query("SELECT 1 FROM pg_locks WHERE locktype='advisory' AND objid=39343 AND NOT granted")).rowCount){blocked=true;break;}
    await delay(25);
   }
   assert.ok(blocked,'la lectura alcanza la pausa antes de leer la persona');
   const corrected=registration('central',{id,cedula:initial.cedula,occupation:'Docente'});assert.equal((await saveRegistration(admin,corrected)).ok,true);
   const {rows:[committed]}=await pool.query("SELECT p.occupation,i.general_json::jsonb->'exceptions'->>'occupation' AS reason FROM people p JOIN intakes i ON i.person_id=p.id WHERE p.id=$1",[id]);
   assert.deepEqual(committed,{occupation:'Docente',reason:null});
   await gate.query('SELECT pg_advisory_unlock(39343)');locked=false;
   assert.equal(await extract(await pending),'No dispone: Ocupación sin declarar','la exportación iniciada antes del guardado no mezcla la ocupación nueva con el motivo anterior');
   assert.equal(await extract(await exportIntake(request('print','central',id),admin)),'Docente');
  }finally{
   if(locked)await gate.query('SELECT pg_advisory_unlock(39343)');gate.release();if(pending)await pending.catch(()=>{});
   await pool.query('DROP TRIGGER intake_export_wait ON audit; DROP FUNCTION intake_export_wait()');
  }
 });
});
