import {username,assertUsernameOwner} from '../username';
import sharp from 'sharp';
import { db, all, first, stmt, auditStmt, fail, admin, writer, text, uid, now, cedNorm, norm, validDate, iso, personAccess, type AppUser, type Row } from './core';
import { withTransaction, query } from '../../db/postgres';
import { validatedImageType } from './images';
import { processPhoto, MAX_PHOTO_INPUT, MAX_PHOTO_STORED } from './photo-processing';
import { validateGeneral, validateConfidential } from '../intake-validation';

export const imageType = validatedImageType;
const MAX_BACKUP = 128 * 1024 * 1024;
const tables = ['users', 'branches', 'user_branches', 'people', 'visits', 'audit', 'settings', 'intakes', 'intake_confidential'] as const;
type TableName = typeof tables[number];
type BackupData = Record<TableName, Row[]>;

export async function boundedForm(req: Request, limit: number): Promise<FormData> {
  const declared = Number(req.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > limit) fail(413, 'El archivo supera el tamaño permitido.');
  if (!req.body) fail(400, 'Falta el archivo.');
  const reader = req.body!.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > limit) {
        await reader.cancel();
        fail(413, 'El archivo supera el tamaño permitido.');
      }
      chunks.push(chunk.value);
    }
  } finally { reader.releaseLock(); }
  try {
    const body = Buffer.concat(chunks, size);
    return await new Response(body, { headers: { 'content-type': req.headers.get('content-type') ?? '' } }).formData();
  } catch { fail(400, 'El formulario de archivo no es válido.'); }
}

export async function photo(req: Request, u: AppUser, id: string) {
  await personAccess(u, id);
  if (req.method === 'GET') {
    const stored = await first('SELECT content,content_type FROM photos WHERE person_id=?', [id]);
    if (!stored) fail(404, 'Sin fotografía.');
    return new Response(new Uint8Array(stored.content), { headers: {
      'Content-Type': stored.content_type, 'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox",
    } });
  }
  writer(u);
  const form = await boundedForm(req, MAX_PHOTO_INPUT + 1024 * 1024);
  const file = form.get('file');
  if (!(file instanceof File)) fail(400, 'Selecciona una fotografía.');
  const processed = await preparePhoto(file);
  await withTransaction(async () => {
    const person = await first('SELECT id,photo_key FROM people WHERE id=? FOR UPDATE', [id]);
    if (!person) fail(404, 'Persona no encontrada.');
    await storePhoto(u, id, person.photo_key, processed);
  });
  return Response.json({ ok: true });
}

export async function preparePhoto(file:File) {
  if (file.size > MAX_PHOTO_INPUT || file.size === 0) fail(400, 'La fotografía debe pesar entre 1 byte y 5 MB.');
  let processed: Awaited<ReturnType<typeof processPhoto>>;
  try { processed = await processPhoto(new Uint8Array(await file.arrayBuffer())); }
  catch (error) { fail(400, error instanceof Error ? error.message : 'Fotografía inválida.'); }
  return processed;
}

export async function storePhoto(u:AppUser,id:string,oldPhoto:string|null,processed:Awaited<ReturnType<typeof preparePhoto>>) {
  const key = uid(), timestamp = now();
  await db().batch([
    stmt('INSERT INTO photos(id,person_id,content,content_type,size,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(person_id) DO UPDATE SET id=EXCLUDED.id,content=EXCLUDED.content,content_type=EXCLUDED.content_type,size=EXCLUDED.size,updated_at=EXCLUDED.updated_at', [key, id, processed.bytes, processed.contentType, processed.bytes.length, timestamp]),
    stmt('UPDATE people SET photo_key=?,updated_at=? WHERE id=?', [key, timestamp, id]),
    auditStmt(u, 'person.photo', 'people', id, { photo_key: oldPhoto }, { photo_key: key, size: processed.bytes.length, content_type: processed.contentType }),
  ]);
}

async function digest(bytes: Uint8Array): Promise<string> {
  return Buffer.from(await crypto.subtle.digest('SHA-256', bytes as BufferSource)).toString('hex');
}

// Preparing a download is not a durable backup. The browser must save the returned file elsewhere.
export async function createBackup(u: AppUser, automatic = false) {
  admin(u);
  if (automatic) fail(409, 'Las copias automáticas requieren configurar un destino externo.');
  return { ok: true, requires_download: true, download_url: '/api/backup' };
}
export async function autoBackup(_u: AppUser): Promise<void> {
  // No external destination has been selected. Never claim protection by copying into this database.
}

export async function downloadBackup(u: AppUser) {
  admin(u);
  const snapshot = await withTransaction(async () => {
    await query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    const data = {} as BackupData;
    for (const table of tables) {
      const projection = table === 'users' ? 'id,email,username,name,role,active,can_export,created_at,updated_at' : '*';
      data[table] = await all(`SELECT ${projection} FROM ${table}`);
    }
    const stored = await all('SELECT id,person_id,content,content_type,size FROM photos');
    const photos: Row[] = [];
    for (const row of stored) {
      const bytes = Buffer.from(row.content);
      if (bytes.length !== row.size || bytes.length > MAX_PHOTO_STORED) fail(500, 'Una fotografía no supera la verificación del respaldo.');
      photos.push({ key: row.id, person_id: row.person_id, content_type: row.content_type, size: bytes.length, sha256: await digest(bytes), base64: bytes.toString('base64') });
    }
    const byKey = new Map(photos.map(p => [p.key, p]));
    for (const person of data.people) {
      if (person.photo_key && byKey.get(person.photo_key)?.person_id !== person.id) fail(500, 'Falta una fotografía vinculada. No se generó el respaldo.');
    }
    return { version: 1, id: uid(), created_at: now(), data, data_sha256: await digest(Buffer.from(JSON.stringify(data))), photos };
  });
  const serialized = JSON.stringify(snapshot);
  if (Buffer.byteLength(serialized) > MAX_BACKUP) fail(413, 'El respaldo supera 128 MB y requiere una exportación administrativa específica.');
  await db().batch([
    stmt("UPDATE settings SET last_backup=? WHERE id='main'", [snapshot.created_at]),
    auditStmt(u, 'backup.download', 'backups', snapshot.id, null, { people: snapshot.data.people.length, photos: snapshot.photos.length, generated_at: snapshot.created_at }),
  ]);
  return new Response(serialized, { headers: {
    'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="respaldo-${snapshot.created_at.slice(0, 10)}.json"`,
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  } });
}

function string(value: unknown, label: string, max = 1000, required = false): string {
  if (value === null || value === undefined) {
    if (required) fail(400, `${label} es obligatorio en el respaldo.`);
    return '';
  }
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail(400, `${label} inválido en el respaldo.`);
  return (value as string).trim();
}
function record(value: unknown): value is Row { return !!value && typeof value === 'object' && !Array.isArray(value); }
function date(value: unknown, label: string): string { return iso(string(value, label, 64, true)); }
function flag(value: unknown): number {
  if (value !== 0 && value !== 1) fail(400, 'Estado inválido en el respaldo.');
  return value as number;
}
function jsonField(value: unknown, label: string, max: number): unknown {
  const raw = string(value, label, max, true);
  try { const parsed = JSON.parse(raw); if (!record(parsed)) throw new Error(); return parsed; }
  catch { fail(400, `${label} no contiene un objeto válido.`); }
}

async function validateBackup(value: unknown) {
  if (!record(value) || value.version !== 1 || !record(value.data) || !Array.isArray(value.photos)) fail(400, 'Formato de respaldo inválido.');
  const b = value as Row;
  if (typeof b.data_sha256 !== 'string' || await digest(Buffer.from(JSON.stringify(b.data))) !== b.data_sha256) fail(400, 'La verificación de integridad de los datos falló.');
  const data = {} as BackupData;
  const ids = {} as Record<TableName, Set<string>>;
  for (const table of tables) {
    const rows = b.data[table] ?? (table === 'intakes' || table === 'intake_confidential' ? [] : undefined);
    if (!Array.isArray(rows) || rows.length > 50000 || rows.some(row => !record(row))) fail(400, 'Tablas del respaldo inválidas.');
    data[table] = rows;
    ids[table] = new Set();
    for (const row of rows) {
      const id = string(row[table === 'intake_confidential' ? 'intake_id' : 'id'], 'Identificador', 100, true);
      if (ids[table].has(id)) fail(400, `Identificador duplicado en ${table}.`);
      ids[table].add(id);
    }
  }
  if (data.people.length > 500 || data.visits.length > 2000 || data.intakes.length > 5000 || b.photos.length > 500) fail(400, 'El respaldo supera los límites de restauración de la interfaz.');
  const emails = new Set<string>(),usernames=new Set<string>();
  for (const row of data.users) {
    const email = string(row.email, 'Correo', 254, true).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || emails.has(email)) fail(400, 'Correo inválido o duplicado en el respaldo.');
    emails.add(email); string(row.name, 'Nombre completo', 100, true);
    const accessName=username(row.username,false);assertUsernameOwner(accessName,email);
    if(accessName){if(usernames.has(accessName.toLowerCase()))fail(400,'Nombre de acceso duplicado en el respaldo.');usernames.add(accessName.toLowerCase());}
    if (!['admin','operator','viewer'].includes(row.role)) fail(400, 'Rol inválido en el respaldo.');
    flag(row.active); flag(row.can_export); date(row.created_at, 'Creación'); date(row.updated_at, 'Actualización');
  }
  const names = new Set<string>();
  for (const row of data.branches) {
    const name = string(row.name, 'Sucursal', 100, true), normalized = norm(name);
    if (names.has(normalized)) fail(400, 'Sucursal duplicada en el respaldo.');
    names.add(normalized); flag(row.active); string(row.address, 'Dirección', 300); string(row.description, 'Descripción', 1000);
    date(row.created_at, 'Creación'); date(row.updated_at, 'Actualización');
  }
  const assignments = new Set<string>();
  for (const row of data.user_branches) {
    if (!ids.users.has(row.user_id) || !ids.branches.has(row.branch_id)) fail(400, 'Asignación con referencias inválidas.');
    const pair = JSON.stringify([row.user_id,row.branch_id]);
    if (assignments.has(pair)) fail(400, 'Asignación duplicada en el respaldo.');
    assignments.add(pair); flag(row.can_view_confidential ?? 0);
  }
  const cedulas = new Set<string>();
  for (const row of data.people) {
    string(row.first_name, 'Nombre', 100, true); string(row.last_name, 'Apellido', 100, true);
    const cedula = cedNorm(string(row.cedula, 'Cédula', 100, true));
    if (!cedula || cedulas.has(cedula)) fail(400, 'Cédula vacía o duplicada en el respaldo.');
    cedulas.add(cedula); if(typeof row.occupation!=='string')fail(400,'Ocupación inválida en el respaldo.'); string(row.occupation, 'Ocupación', 200); string(row.notes, 'Observaciones', 4000);
    if (row.birth_date) {
      const born = validDate(row.birth_date);
      if (born > new Date().toISOString().slice(0,10) || Number(born.slice(0,4)) < new Date().getUTCFullYear()-121) fail(400, 'Nacimiento inválido en el respaldo.');
    } else if (!Number.isInteger(row.declared_age) || row.declared_age < 0 || row.declared_age > 120) fail(400, 'Edad inválida en el respaldo.');
    if (row.age_declared_at) date(row.age_declared_at,'Fecha de edad');
    if (row.photo_key) string(row.photo_key,'Foto',100,true);
    date(row.created_at,'Creación'); date(row.updated_at,'Actualización');
  }
  for (const row of data.visits) {
    if (!ids.people.has(row.person_id) || !ids.branches.has(row.branch_id)) fail(400, 'Visita con referencias inválidas.');
    row.entry_at = date(row.entry_at,'Ingreso');
    row.exit_at = row.exit_at ? date(row.exit_at,'Salida') : null;
    if (row.exit_at && row.exit_at < row.entry_at) fail(400, 'Salida anterior al ingreso en respaldo.');
    if (row.voided_at) date(row.voided_at,'Anulación');
    for(const key of ['entry_notes','exit_notes']) string(row[key],key,4000);
    for(const key of ['entry_user','exit_user','void_user']) string(row[key],key,100);
    string(row.void_reason,'Motivo',1000); date(row.created_at,'Creación'); date(row.updated_at,'Actualización');
  }
  const intakePairs = new Set<string>();
  for (const row of data.intakes) {
    if (!ids.people.has(row.person_id) || !ids.branches.has(row.branch_id)) fail(400, 'Ficha con referencias inválidas.');
    const pair=JSON.stringify([row.person_id,row.branch_id]);
    if (intakePairs.has(pair)) fail(400,'Ficha duplicada en el respaldo.');
    intakePairs.add(pair);
    row.general_json = JSON.stringify(await validateGeneral(jsonField(row.general_json,'Ficha',1048576)));
    date(row.created_at,'Creación'); date(row.updated_at,'Actualización');
  }
  for (const row of data.intake_confidential) {
    if (!ids.intakes.has(row.intake_id)) fail(400,'Antecedentes con referencia inválida.');
    row.data_json = JSON.stringify(validateConfidential(jsonField(row.data_json,'Antecedentes',1048576)));
    date(row.updated_at,'Actualización');
  }
  for (const row of data.audit) {
    for (const key of ['user_id','user_name','action','entity','entity_id']) string(row[key],key,200,true);
    date(row.at,'Fecha de auditoría'); string(row.reason,'Motivo auditoría',1000);
    for(const key of ['before_json','after_json']) {
      if(row[key]!==null && row[key]!==undefined) {
        const raw=string(row[key],key,500000,true);
        try { JSON.parse(raw); } catch { fail(400,'Auditoría con JSON inválido.'); }
      }
    }
  }
  if (data.settings.length !== 1 || data.settings[0].id !== 'main') fail(400,'Configuración inválida en respaldo.');
  const settings=data.settings[0];
  try { new Intl.DateTimeFormat('es',{timeZone:string(settings.timezone,'Zona horaria',100,true)}).format(); }
  catch { fail(400,'Zona horaria inválida en respaldo.'); }
  if(settings.retention_days!==null && (!Number.isInteger(settings.retention_days)||settings.retention_days<1||settings.retention_days>36500)) fail(400,'Conservación inválida en respaldo.');
  const photos = new Map<string, {personId:string;bytes:Buffer;contentType:string}>();
  const peopleByPhoto = new Map<string,string>();
  for(const person of data.people){
    if(!person.photo_key)continue;
    if(peopleByPhoto.has(person.photo_key))fail(400,'Fotografía asignada a más de una persona.');
    peopleByPhoto.set(person.photo_key,person.id);
  }
  for (const p of b.photos) {
    if (!record(p) || typeof p.base64 !== 'string' || p.base64.length > Math.ceil(MAX_PHOTO_STORED/3)*4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(p.base64)) fail(400,'Fotografía del respaldo inválida.');
    const key=string(p.key,'Foto',100,true), bytes=Buffer.from(p.base64,'base64');
    const personId=peopleByPhoto.get(key);
    if(!personId||photos.has(key)||bytes.length<1||bytes.length>MAX_PHOTO_STORED||bytes.length!==p.size||bytes.toString('base64')!==p.base64) fail(400,'Fotografía duplicada, huérfana o inválida en respaldo.');
    if(p.person_id!==undefined && p.person_id!==personId) fail(400,'Fotografía vinculada a otra persona.');
    const type=await imageType(bytes);
    if(!type || type!==p.content_type || await digest(bytes)!==p.sha256) fail(400,'La verificación de integridad de la fotografía falló.');
    try {
      const image=sharp(bytes,{failOn:'warning',limitInputPixels:16_777_216});
      const metadata=await image.metadata();
      if(metadata.exif||metadata.xmp||metadata.icc) throw new Error('Metadata');
      await image.stats();
    } catch { fail(400,'La fotografía del respaldo no es válida o contiene metadatos privados.'); }
    photos.set(key,{personId,bytes,contentType:type});
  }
  if(photos.size!==peopleByPhoto.size) fail(400,'Falta una fotografía del respaldo.');
  return { backup:b, data, photos };
}

export async function restore(req: Request, u: AppUser) {
  admin(u);
  const form=await boundedForm(req,MAX_BACKUP+1024*1024);
  const reason=text(form.get('reason'),'Motivo de restauración',true,1000), file=form.get('file');
  if(!(file instanceof File)||file.size>MAX_BACKUP||file.size===0) fail(400,'Selecciona un respaldo JSON de máximo 128 MB.');
  return restoreFromBytes(new Uint8Array(await file.arrayBuffer()),reason,u);
}

export async function restoreFromBytes(bytes:Uint8Array, reason:string, u:AppUser) {
  admin(u);
  reason=text(reason,'Motivo de restauración',true,1000);
  if(bytes.length<1||bytes.length>MAX_BACKUP)fail(400,'Selecciona un respaldo JSON de máximo 128 MB.');
  let parsed:unknown;
  try { parsed=JSON.parse(Buffer.from(bytes).toString('utf8').replace(/^\uFEFF/,'')); } catch { fail(400,'El respaldo no contiene JSON válido.'); }
  const {backup,data,photos}=await validateBackup(parsed);
  await withTransaction(async()=>{
    // This lock closes the check/insert race with concurrent writers while keeping the operation atomic.
    await query('LOCK TABLE people,visits,photos,intakes,intake_confidential,branches,user_branches,users IN SHARE ROW EXCLUSIVE MODE');
    if(Number((await first('SELECT COUNT(*) AS n FROM people'))?.n)>0) fail(409,'La restauración requiere un sistema sin personas. Conserva el respaldo actual.');
    const current=await first('SELECT * FROM users WHERE id=? FOR UPDATE',[u.id]);
    if(!current||!current.active||current.role!=='admin') fail(403,'El administrador ya no tiene acceso.');
    await db().batch([stmt('DELETE FROM user_branches'),stmt('DELETE FROM branches')]);
    for(const r of data.branches) await stmt('INSERT INTO branches(id,name,normalized_name,address,description,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',[r.id,r.name,norm(r.name),r.address||'',r.description||'',r.active,r.created_at,r.updated_at]).run();
    // A backup is data, not authorization to recover credentials or reactivate old operators.
    // Release only aliases this transaction will replace so valid swaps pass uniqueness checks.
    const replacedEmails=data.users.filter(r=>Object.hasOwn(r,'username')).map(r=>r.email.trim().toLowerCase());
    await stmt(`UPDATE users SET active=0,can_export=0,
      username=CASE WHEN lower(email)=ANY(?::text[]) THEN NULL ELSE username END WHERE id<>?`,[replacedEmails,u.id]).run();
    const userMap=new Map<string,string>();
    const userWrites: ReturnType<typeof stmt>[]=[];
    for(const r of data.users){
      const email=r.email.toLowerCase().trim();
      const existing=await first('SELECT id FROM users WHERE lower(email)=?',[email]);
      if(existing?.id===u.id){userMap.set(r.id,u.id);continue;}
      const accessName=username(r.username,false);
      if(accessName&&await first('SELECT id FROM users WHERE lower(username)=?',[accessName.toLowerCase()]))fail(400,'Un nombre de acceso del respaldo ya está asignado en este sistema.');
      if(existing){
        if(Object.hasOwn(r,'username'))userWrites.push(stmt('UPDATE users SET username=? WHERE id=?',[accessName,existing.id]));
        userMap.set(r.id,existing.id);
        continue;
      }
      let id=r.id;
      if(await first('SELECT id FROM users WHERE id=?',[id]))id=uid();
      userWrites.push(stmt('INSERT INTO users(id,email,username,name,role,active,can_export,identity_id,created_at,updated_at) VALUES(?,?,?,?,?,0,0,NULL,?,?)',[id,email,accessName,r.name,r.role,r.created_at,r.updated_at]));
      userMap.set(r.id,id);
    }
    await db().batch(userWrites);
    // Preserve assignments for reference, but confidential grants must be explicitly reassigned.
    for(const r of data.user_branches) await stmt('INSERT INTO user_branches(id,user_id,branch_id,can_view_confidential) VALUES(?,?,?,0) ON CONFLICT(user_id,branch_id) DO NOTHING',[uid(),userMap.get(r.user_id),r.branch_id]).run();
    for(const r of data.people) await stmt('INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,birth_date,declared_age,age_declared_at,occupation,notes,photo_key,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[r.id,r.first_name,r.last_name,r.cedula,cedNorm(r.cedula),norm(r.first_name+' '+r.last_name+' '+r.cedula+' '+r.occupation),r.birth_date||null,r.declared_age??null,r.age_declared_at||null,r.occupation,r.notes||'',r.photo_key||null,r.created_at,r.updated_at]).run();
    for(const [key,p]of photos) await stmt('INSERT INTO photos(id,person_id,content,content_type,size,updated_at) VALUES(?,?,?,?,?,?)',[key,p.personId,p.bytes,p.contentType,p.bytes.length,now()]).run();
    const visitCols=['id','person_id','branch_id','entry_at','exit_at','entry_notes','exit_notes','entry_user','exit_user','voided_at','void_reason','void_user','created_at','updated_at'];
    for(const r of data.visits) await stmt(`INSERT INTO visits(${visitCols.join(',')}) VALUES(${visitCols.map(()=>'?').join(',')})`,visitCols.map(k=>r[k]??null)).run();
    for(const r of data.intakes) await stmt('INSERT INTO intakes(id,person_id,branch_id,general_json,created_at,updated_at) VALUES(?,?,?,?,?,?)',[r.id,r.person_id,r.branch_id,r.general_json,r.created_at,r.updated_at]).run();
    for(const r of data.intake_confidential) await stmt('INSERT INTO intake_confidential(intake_id,data_json,updated_at) VALUES(?,?,?)',[r.intake_id,r.data_json,r.updated_at]).run();
    const auditCols=['id','user_id','user_name','action','entity','entity_id','at','before_json','after_json','reason'];
    for(const r of data.audit) await stmt(`INSERT INTO audit(${auditCols.join(',')}) VALUES(${auditCols.map(()=>'?').join(',')}) ON CONFLICT(id) DO NOTHING`,auditCols.map(k=>r[k]??null)).run();
    await stmt("UPDATE settings SET timezone=?,retention_days=?,last_backup=NULL WHERE id='main'",[data.settings[0].timezone,data.settings[0].retention_days]).run();
    await auditStmt(u,'backup.restore','backups',String(backup.id||'import'),null,{people:data.people.length,visits:data.visits.length,photos:photos.size,intakes:data.intakes.length,other_accounts_inactive:true},reason).run();
  });
  return Response.json({ok:true,notice:'Datos restaurados. Revisa y activa las otras cuentas y sus permisos confidenciales expresamente.'});
}
