import { db, bucket, all, first, stmt, auditStmt, fail, admin, writer, text, uid, now, config, dateInZone, cedNorm, norm, scope, validDate, iso, type AppUser, type Row } from './core';
import {validatedImageType} from './images';
export const imageType=validatedImageType;
export async function photo(req: Request, u: AppUser, id: string) { const p = await first('SELECT * FROM people WHERE id=?', [id]); if (!p)
    fail(404, 'Persona no encontrada.');if(u.role==='viewer'){const visible=scope(u);if(!await first('SELECT 1 FROM visits v WHERE v.person_id=? AND v.voided_at IS NULL AND '+visible.sql,[id,...visible.args]))fail(403,'No tienes acceso a este expediente.');} if (req.method === 'GET') {
    if (!p!.photo_key)
        fail(404, 'Sin fotografía.');
    const file = await bucket().get(p!.photo_key);
    if (!file)
        fail(404, 'Fotografía no encontrada.');
    return new Response(file.body, { headers: { 'Content-Type': file.httpMetadata?.contentType || 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
} writer(u); if(Number(req.headers.get('content-length')||0)>6*1024*1024)fail(413,'La fotografía supera el tamaño permitido.'); const f = await req.formData(); const file = f.get('file'); if (!(file instanceof File))
    fail(400, 'Selecciona una fotografía.'); if (file.size > 5 * 1024 * 1024 || file.size < 1)
    fail(400, 'La fotografía debe pesar entre 1 byte y 5 MB.'); const bytes = new Uint8Array(await file.arrayBuffer()); const type = await imageType(bytes); if (!type)
    fail(400, 'Fotografía inválida. Usa JPG, PNG o WebP estáticos, de máximo 4096 píxeles por lado y 16 megapíxeles. Reduce la resolución o profundidad de color si es necesario.'); const key = 'photos/' + uid(); await bucket().put(key, bytes, { httpMetadata: { contentType: type! } }); try {
    await db().batch([stmt('UPDATE people SET photo_key=?,updated_at=? WHERE id=?', [key, now(), id]), auditStmt(u, 'person.photo', 'people', id, { photo_key: p!.photo_key }, { photo_key: key })]);
}
catch (e) {
    await bucket().delete(key);
    throw e;
} return Response.json({ ok: true }); }
const tables = ['users', 'branches', 'user_branches', 'people', 'visits', 'audit', 'settings'];
async function digest(bytes: ArrayBuffer | Uint8Array) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource))).map(x => x.toString(16).padStart(2, '0')).join(''); }
export async function createBackup(u: AppUser, automatic = false) { const timestamp = now(); const batch = await db().batch(tables.map(t => stmt('SELECT * FROM ' + t))); const data: Record<string, Row[]> = {}; tables.forEach((t, i) => data[t] = batch[i].results as Row[]); const id = uid(), prefix = 'backups/' + timestamp.slice(0, 10) + '/' + id; const photos: Row[] = []; for (const p of data.people) {
    if (!p.photo_key)
        continue;
    const original = await bucket().get(p.photo_key);
    if (!original)
        fail(500, 'No se pudo respaldar una fotografía. La copia no fue marcada como completa.');
    const bytes = await original.arrayBuffer(), key = prefix + '/photos/' + p.id;
    await bucket().put(key, bytes, { httpMetadata: original.httpMetadata });
    photos.push({ key: p.photo_key, backup_key: key, sha256: await digest(bytes), content_type: original.httpMetadata?.contentType || 'application/octet-stream', size: bytes.byteLength });
} const manifest = { version: 1, id, created_at: timestamp, data, data_sha256: await digest(new TextEncoder().encode(JSON.stringify(data))), photos }; await bucket().put(prefix + '/manifest.json', JSON.stringify(manifest), { httpMetadata: { contentType: 'application/json' } }); await db().batch([stmt("UPDATE settings SET last_backup=? WHERE id='main'", [timestamp]), auditStmt(u, automatic ? 'backup.automatic' : 'backup.create', 'backups', id, null, { manifest: prefix + '/manifest.json', photos: photos.length })]); return { ok: true, id, created_at: timestamp, manifest: prefix + '/manifest.json' }; }
export async function autoBackup(u: AppUser) { const c = await config(); if (c.last_backup && dateInZone(new Date(c.last_backup), c.timezone) === dateInZone(new Date(), c.timezone))
    return; try {
    await createBackup(u, true);
}
catch { /* last_backup remains unchanged; manual backup retries and exposes error. */ } }
export async function downloadBackup(u: AppUser) {
    admin(u);
    const result=await createBackup(u);
    const object=await bucket().get(result.manifest);
    const manifest:any=await object!.json();
    const encoder=new TextEncoder();
    async function* chunks():AsyncGenerator<Uint8Array>{
        yield encoder.encode(JSON.stringify({...manifest,photos:undefined}).slice(0,-1)+',"photos":[');
        for(let i=0;i<manifest.photos.length;i++){
            const p=manifest.photos[i];
            yield encoder.encode((i?',':'')+JSON.stringify(p).slice(0,-1)+',"base64":"');
            const file=await bucket().get(p.backup_key);
            if(!file)throw new Error('Fotografía del respaldo no encontrada.');
            const reader=file.body.getReader();
            let carry=new Uint8Array(0);
            try{
                while(true){
                    const read=await reader.read();
                    if(read.done)break;
                    const bytes=new Uint8Array(carry.length+read.value.length);
                    bytes.set(carry);bytes.set(read.value,carry.length);
                    const usable=bytes.length-bytes.length%3;
                    for(let j=0;j<usable;j+=8190){
                        const part=bytes.subarray(j,Math.min(j+8190,usable));
                        yield encoder.encode(btoa(String.fromCharCode(...part)));
                    }
                    carry=bytes.slice(usable);
                }
                if(carry.length)yield encoder.encode(btoa(String.fromCharCode(...carry)));
            }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
            yield encoder.encode('"}');
        }
        yield encoder.encode(']}');
    }
    const iterator=chunks();
    const body=new ReadableStream<Uint8Array>({
        async pull(controller){try{const next=await iterator.next();if(next.done)controller.close();else controller.enqueue(next.value);}catch(error){controller.error(error);}},
        async cancel(){await iterator.return(undefined);}
    });
    return new Response(body,{headers:{'Content-Type':'application/json','Content-Disposition':`attachment; filename="respaldo-${result.created_at.slice(0,10)}.json"`,'Cache-Control':'no-store'}});
}
export async function restore(req: Request, u: AppUser) { admin(u); if(Number(req.headers.get('content-length')||0)>31*1024*1024)fail(413,'El respaldo supera el tamaño permitido.'); const form = await req.formData(); const reason = text(form.get('reason'), 'Motivo de restauración', true, 1000), file = form.get('file'); if (!(file instanceof File) || file.size > 30 * 1024 * 1024)
    fail(400, 'Selecciona un respaldo JSON de máximo 30 MB.'); let b: any; try {
    b = JSON.parse(await file.text());
}
catch {
    fail(400, 'El respaldo no contiene JSON válido.');
} if (!b || b.version !== 1 || !b.data || !Array.isArray(b.photos) || b.photos.some((p:any)=>!p||typeof p!=='object'))
    fail(400, 'Formato de respaldo inválido.'); for (const t of tables)
    if (!Array.isArray(b.data[t]) || b.data[t].length > 50000 || b.data[t].some((r:any)=>!r||typeof r!=='object'||Array.isArray(r)))
        fail(400, 'Tablas del respaldo inválidas.'); const data = b.data as Record<string, Row[]>; if (typeof b.data_sha256 !== 'string' || await digest(new TextEncoder().encode(JSON.stringify(data))) !== b.data_sha256)
    fail(400, 'La verificación de integridad de los datos falló.'); if (data.people.length > 500 || data.visits.length > 2000)
    fail(400, 'La restauración desde la interfaz admite hasta 500 personas y 2000 visitas. Una recuperación mayor requiere asistencia administrativa específica.'); if ((await first('SELECT COUNT(*) AS n FROM people'))!.n > 0)
    fail(409, 'La restauración desde la interfaz requiere un sistema sin personas. Conserva el respaldo actual. La recuperación sobre datos existentes requiere asistencia administrativa específica.'); for (const p of data.people) {
    text(p.id, 'Persona', true, 100);
    text(p.first_name, 'Nombre', true, 100);
    text(p.last_name, 'Apellido', true, 100);
    text(p.cedula, 'Cédula', true, 100);
    if (p.birth_date)
        validDate(p.birth_date);
    else if (!Number.isInteger(p.declared_age) || p.declared_age < 0 || p.declared_age > 120)
        fail(400, 'Edad inválida en respaldo.');
} for (const v of data.visits) {
    v.entry_at=iso(v.entry_at);
    if (v.exit_at)
        v.exit_at=iso(v.exit_at);
} const photos = new Map<string, string>(); for (const p of b.photos) {
    if (typeof p.base64 !== 'string')
        fail(400, 'El respaldo debe contener las fotografías.');
    let bytes: Uint8Array;
    try {
        bytes = Uint8Array.from(atob(p.base64), x => x.charCodeAt(0));
    }
    catch {
        fail(400, 'Fotografía del respaldo inválida.');
    }
    const type=await imageType(bytes!);if (bytes!.length > 5 * 1024 * 1024 || !type)
        fail(400, 'Fotografía inválida en respaldo. Debe ser JPG, PNG o WebP estático, de máximo 4096 píxeles por lado y 16 megapíxeles.');
    if (await digest(bytes!) !== p.sha256)
        fail(400, 'La verificación de integridad del respaldo falló.');
    const key = 'photos/' + uid();
    await bucket().put(key, bytes!, { httpMetadata: { contentType: type! } });
    photos.set(p.key, key);
} const commands = [stmt('DELETE FROM user_branches'), stmt('DELETE FROM branches')]; for (const r of data.branches)
    commands.push(stmt('INSERT INTO branches(id,name,normalized_name,address,description,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)', [r.id, text(r.name, 'Sucursal', true, 100), norm(r.name), r.address || '', r.description || '', r.active ? 1 : 0, r.created_at || now(), r.updated_at || now()])); const userMap = new Map<string, string>(); for (const r of data.users) {
    if (r.id === u.id) {
        userMap.set(r.id, u.id);
        continue;
    }
    const exists = await first('SELECT id FROM users WHERE email=?', [String(r.email).toLowerCase()]);
    userMap.set(r.id, exists?.id || r.id);
    if (!exists)
        commands.push(stmt('INSERT OR IGNORE INTO users(id,email,name,role,active,can_export,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)', [r.id, String(r.email).toLowerCase(), r.name, ['admin', 'operator', 'viewer'].includes(r.role) ? r.role : 'viewer', r.active ? 1 : 0, r.can_export ? 1 : 0, r.created_at || now(), r.updated_at || now()]));
} for (const r of data.user_branches) {
    const mapped = userMap.get(r.user_id);
    if (mapped && data.branches.some(b => b.id === r.branch_id))
        commands.push(stmt('INSERT OR IGNORE INTO user_branches(id,user_id,branch_id) VALUES(?,?,?)', [uid(), mapped, r.branch_id]));
} for (const r of data.people) {
    const key = r.photo_key ? photos.get(r.photo_key) : null;
    if (r.photo_key && !key)
        fail(400, 'Falta una fotografía del respaldo.');
    commands.push(stmt('INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,birth_date,declared_age,age_declared_at,occupation,notes,photo_key,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [r.id, r.first_name, r.last_name, r.cedula, cedNorm(r.cedula), norm(r.first_name + ' ' + r.last_name + ' ' + r.cedula + ' ' + r.occupation), r.birth_date || null, r.declared_age ?? null, r.age_declared_at || null, r.occupation, r.notes || '', key || null, r.created_at || now(), r.updated_at || now()]));
} for (const r of data.visits) {
    const cols = ['id', 'person_id', 'branch_id', 'entry_at', 'exit_at', 'entry_notes', 'exit_notes', 'entry_user', 'exit_user', 'voided_at', 'void_reason', 'void_user', 'created_at', 'updated_at'];
    commands.push(stmt('INSERT INTO visits(' + cols.join(',') + ') VALUES(' + cols.map(() => '?').join(',') + ')', cols.map(k => r[k] ?? null)));
} for (const r of data.audit) {
    const cols = ['id', 'user_id', 'user_name', 'action', 'entity', 'entity_id', 'at', 'before_json', 'after_json', 'reason'];
    commands.push(stmt('INSERT OR IGNORE INTO audit(' + cols.join(',') + ') VALUES(' + cols.map(() => '?').join(',') + ')', cols.map(k => r[k] ?? null)));
} const sourceSettings = data.settings.find(r => r.id === 'main'); if (sourceSettings) {
    try {
        new Intl.DateTimeFormat('es', { timeZone: sourceSettings.timezone }).format();
    }
    catch {
        fail(400, 'Zona horaria inválida en respaldo.');
    }
    const retention = sourceSettings.retention_days;
    if (retention !== null && (!Number.isInteger(retention) || retention < 1 || retention > 36500))
        fail(400, 'Conservación inválida en respaldo.');
    commands.push(stmt("UPDATE settings SET timezone=?,retention_days=?,last_backup=NULL WHERE id='main'", [sourceSettings.timezone, retention]));
} commands.push(auditStmt(u, 'backup.restore', 'backups', String(b.id || 'import'), null, { people: data.people.length, visits: data.visits.length, original_created_at: b.created_at }, reason)); await db().batch(commands); return Response.json({ ok: true }); }
