import { database, query } from '../../db/postgres';
import { getVerifiedIdentity, currentAuthRequest, type Identity } from './auth';
import { PASSWORD_CHANGE_REQUIRED } from '../password-change';
import { passwordChangeState } from './password-change-state';
export type Row = Record<string, any>;
export type AppUser = Row & {
    id: string;
    name: string;
    role: string;
    branch_ids: string[];
    confidential_branch_ids: string[];
};
export class ApiError extends Error {
    constructor(public status: number, message: string, public code?: string) { super(message); }
}
export function fail(status: number, msg: string): never { throw new ApiError(status, msg); }
export const now = () => new Date().toISOString();
export const uid = () => crypto.randomUUID();
export const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const cedNorm = (v: string) => v.toUpperCase().replace(/[\s-]+/g, '');
export const db = database;
export async function all(sql: string, args: any[] = []): Promise<Row[]> { return (await db().prepare(sql).bind(...args).all()).results as Row[]; }
export async function first(sql: string, args: any[] = []): Promise<Row | null> { return await db().prepare(sql).bind(...args).first<Row>(); }
export function stmt(sql: string, args: any[] = []) { return db().prepare(sql).bind(...args); }
export const json = (data: any, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
export function text(v: any, name: string, required = false, max = 500) { if (typeof v !== 'string') {
    if (required)
        fail(400, `${name} es obligatorio.`);
    return '';
} const s = v.trim(); if (required && !s)
    fail(400, `${name} es obligatorio.`); if (s.length > max)
    fail(400, `${name}: máximo ${max} caracteres.`); return s; }
export function flag(v: any, defaultValue = 1) { if (v === undefined)
    return defaultValue; if (v !== 0 && v !== 1 && v !== false && v !== true)
    fail(400, 'Valor de estado inválido.'); return v ? 1 : 0; }
export async function identity() {
    const request = currentAuthRequest();
    if (!request) fail(401, 'Inicia sesión para continuar.');
    // Keep the initial marks visible to an in-flight data request even if a concurrent change revokes its session and clears the mark.
    const pending = await query<{ identity_id: string }>('SELECT identity_id FROM private.password_changes');
    const i = await getVerifiedIdentity(request);
    if (!i) fail(401, 'Inicia sesión para continuar.');
    if (pending.some(row => row.identity_id === i.userId) || await passwordChangeState(i.userId)) {
        throw new ApiError(403, 'Cambia tu contraseña temporal para continuar.', PASSWORD_CHANGE_REQUIRED);
    }
    return i;
}
export async function user(authorizedIdentity?: Identity): Promise<AppUser> { const i = authorizedIdentity ?? await identity(); const u = await first('SELECT * FROM users WHERE email=?', [i.email.toLowerCase().trim()]); if (!u || !u.active)
    fail(403, 'Tu cuenta no tiene acceso. Solicita al administrador que te autorice.'); if (u!.identity_id && u!.identity_id !== i.userId)
    fail(403, 'La identidad de la cuenta no coincide.'); if (!u!.identity_id)
    await db().prepare('UPDATE users SET identity_id=? WHERE id=? AND identity_id IS NULL').bind(i.userId, u!.id).run(); const bs = await all('SELECT branch_id,can_view_confidential FROM user_branches WHERE user_id=?', [u!.id]); return { ...u, branch_ids: bs.map(x => x.branch_id), confidential_branch_ids:bs.filter(x=>x.can_view_confidential===1).map(x=>x.branch_id) } as AppUser; }
export function admin(u: AppUser) { if (u.role !== 'admin')
    fail(403, 'Esta acción requiere un administrador.'); }
export function writer(u: AppUser) { if (!['admin', 'operator'].includes(u.role))
    fail(403, 'Tu cuenta solo permite consultar.'); }
export function branchAccess(u: AppUser, id: string) { if (u.role !== 'admin' && !u.branch_ids.includes(id))
    fail(403, 'No tienes acceso a esta sucursal.'); }
export function scope(u: AppUser, col = 'v.branch_id'): {
    sql: string;
    args: any[];
} { return u.role === 'admin' ? { sql: '1=1', args: [] } : { sql: u.branch_ids.length ? `${col} IN (${u.branch_ids.map(() => '?').join(',')})` : '0=1', args: u.branch_ids }; }
export function auditStmt(u: AppUser, action: string, entity: string, id: string, before: any, after: any, reason: string | null = null, onlyChanged = false) { return stmt('INSERT INTO audit(id,user_id,user_name,action,entity,entity_id,at,before_json,after_json,reason) ' + (onlyChanged ? 'SELECT ?,?,?,?,?,?,?,?,?,? WHERE changes()=1' : 'VALUES(?,?,?,?,?,?,?,?,?,?)'), [uid(), u.id, u.name, action, entity, id, now(), before == null ? null : JSON.stringify(before), after == null ? null : JSON.stringify(after), reason]); }
export async function config() { return await first('SELECT * FROM settings WHERE id=?', ['main']) || { timezone: 'America/Panama', retention_days: null, last_backup: null }; }
export function validDate(v: any, name = 'Fecha') { if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v))
    fail(400, `${name} inválida.`); const d = new Date(v + 'T12:00:00Z'); if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== v)
    fail(400, `${name} inválida.`); return v as string; }
export function dateInZone(d: Date, tz: string) { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
export function zonedStart(day: string, tz: string) { validDate(day); let t = Date.parse(day + 'T00:00:00Z'); for (let i = 0; i < 4; i++) {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t));
    const g = (k: string) => Number(p.find(x => x.type === k)?.value);
    const local = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second'));
    const target = Date.parse(day + 'T00:00:00Z');
    if (local === target)
        break;
    t += target - local;
} return new Date(t).toISOString(); }
export function nextDay(day: string) { const d = new Date(validDate(day) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
export function iso(v: any) { if (typeof v !== 'string' || !/(?:Z|[+-]\d{2}:\d{2})$/.test(v))
    fail(400, 'Incluye la zona horaria en la fecha.'); const t = new Date(v); if (!Number.isFinite(t.getTime()))
    fail(400, 'Fecha y hora inválidas.'); if (t.getTime() > Date.now())
    fail(400, 'No se permiten fechas futuras.'); return t.toISOString(); }
export function age(p: Row, tz: string) { if (!p.birth_date)
    return p.declared_age ?? null; const today = dateInZone(new Date(), tz); let a = Number(today.slice(0, 4)) - Number(p.birth_date.slice(0, 4)); if (today.slice(5) < p.birth_date.slice(5))
    a--; return a; }
export function checkOrigin(req: Request) { const origin = req.headers.get('origin'); if (origin && origin !== new URL(req.url).origin)
    fail(403, 'Solicitud de origen no permitido.'); if (req.headers.get('sec-fetch-site') === 'cross-site')
    fail(403, 'Solicitud de origen no permitido.'); }
export function errorResponse(e: any) { if (e instanceof ApiError || e?.name==='IntakeValidationError' || e?.name==='AuthServiceError' || e?.name==='UsernameValidationError')
    return json({ error: e.message, ...(e instanceof ApiError && e.code ? { code: e.code } : {}) }, e.status); const msg = String(e?.message || e); if (/UNIQUE.*normalized_cedula|people_cedula_unique/i.test(msg))
    return json({ error: 'Esta cédula ya está registrada. Busca y abre el expediente existente.' }, 409); if (/UNIQUE.*normalized_name|branches_name_unique/i.test(msg))
    return json({ error: 'Ya existe una sucursal con ese nombre.' }, 409); if (/users_username_unique/i.test(msg)) return json({ error: 'Ese nombre de acceso ya está asignado.' }, 409); if (/UNIQUE.*email|users_email_unique/i.test(msg))
    return json({ error: 'Ese correo ya tiene una cuenta.' }, 409); if (/overlap|open_visit|visits_one_open/i.test(msg))
    return json({ error: 'La persona ya tiene un ingreso abierto o el horario se superpone con otra visita.' }, 409); if (/invalid_visit|future_visit/i.test(msg))
    return json({ error: 'Fechas de visita inválidas o futuras.' }, 400); if (/last_admin/i.test(msg))
    return json({ error: 'Debe permanecer al menos un administrador activo.' }, 409); if (/UNIQUE.*settings.id|settings_pkey/i.test(msg))
    return json({ error: 'El sistema ya fue inicializado.' }, 409); if (/FOREIGN KEY|foreign key constraint/i.test(msg))
    return json({ error: 'El registro relacionado no existe o conserva información vinculada.' }, 409); return json({ error: 'No se pudo completar la operación. Intenta nuevamente o consulta al administrador.' }, 500); }

export async function personAccess(u:AppUser,id:string){
 const p=await first('SELECT id FROM people WHERE id=?',[id]);if(!p)fail(404,'Persona no encontrada.');
 if(u.role==='admin')return;
 const s=scope(u,'v.branch_id'),b=scope(u,'i.branch_id');
 const visible=await first('SELECT 1 FROM visits v WHERE v.person_id=? AND v.voided_at IS NULL AND '+s.sql,[id,...s.args]);
 const intake=await first('SELECT 1 FROM intakes i WHERE i.person_id=? AND '+b.sql,[id,...b.args]);
 const creator=u.role==='operator'&&u.branch_ids.length>0?await first("SELECT 1 FROM audit a WHERE a.entity='people' AND a.entity_id=? AND a.action='person.create' AND a.user_id=? AND NOT EXISTS(SELECT 1 FROM visits WHERE person_id=?) AND NOT EXISTS(SELECT 1 FROM intakes WHERE person_id=?)",[id,u.id,id,id]):null;
 if(!visible&&!intake&&!creator)fail(403,'No tienes acceso a este expediente.');
}
