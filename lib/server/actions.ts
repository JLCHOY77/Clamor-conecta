import {username,ownerUsername,assertUsernameOwner} from '../username';
import { ensureAuthAccount } from './auth-admin';
import { saveIntake } from './intakes';
import { saveRegistration } from './registration';
import { all, first, stmt, db, fail, admin, writer, branchAccess, auditStmt, text, flag, norm, cedNorm, now, uid, iso, validDate, dateInZone, config, age, type AppUser, type Row } from './core';
async function record(table: string, id: any) { const r = await first(`SELECT * FROM ${table} WHERE id=?`, [text(id, 'Identificador', true, 100)]); if (!r)
    fail(404, 'Registro no encontrado.'); return r!; }
export async function setup(i: {
    userId: string;
    email: string;
    displayName: string;
}, p: Row) { const t = now(), id = uid(); const accessName=ownerUsername(); const u = { id, name: text(p.name || i.displayName, 'Nombre', true, 100), role: 'admin', branch_ids: [], confidential_branch_ids: [] } as AppUser; const statements = [stmt("INSERT INTO settings(id,timezone) VALUES('main','America/Panama')"), stmt('INSERT INTO users(id,email,username,name,role,active,can_export,identity_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)', [id, i.email.toLowerCase().trim(), accessName, u.name, 'admin', 1, 1, i.userId, t, t])]; for (const name of ['Central', 'San Miguelito', 'Chorrera', 'Chiriquí'])
    statements.push(stmt('INSERT INTO branches(id,name,normalized_name,created_at,updated_at) VALUES(?,?,?,?,?)', [uid(), name, norm(name), t, t])); statements.push(auditStmt(u, 'setup', 'system', 'main', null, { initialized: true })); await db().batch(statements); return { ok: true, id }; }
export async function action(u: AppUser, action: string, p: Row) {
    if(action==='person.save')return saveRegistration(u,p);
    if(action==='intake.save')return saveIntake(u,p);
    const t = now();
    if (action === 'visit.enter') {
        writer(u);
        const person = await record('people', p.person_id);
        const b = await record('branches', p.branch_id);
        branchAccess(u, b.id);
        if (!b.active)
            fail(400, 'La sucursal está desactivada.');
        const open = await first('SELECT v.id,b.name FROM visits v JOIN branches b ON b.id=v.branch_id WHERE v.person_id=? AND v.exit_at IS NULL AND v.voided_at IS NULL', [person.id]);
        if (open)
            fail(409, `Esta persona ya tiene un ingreso abierto en ${open.name}. Registra su salida primero.`);
        let entry = t;
        let reason: null | string = null;
        if (p.entry_at) {
            admin(u);
            reason = text(p.reason, 'Motivo del registro histórico', true, 1000);
            entry = iso(p.entry_at);
        }
        const id = uid(), row = { id, person_id: person.id, branch_id: b.id, entry_at: entry, entry_notes: text(p.entry_notes, 'Observaciones', false, 4000), entry_user: u.name, created_at: t, updated_at: t };
        await db().batch([stmt('INSERT INTO visits(' + Object.keys(row).join(',') + ') VALUES(' + Object.keys(row).map(() => '?').join(',') + ')', Object.values(row)), auditStmt(u, 'visit.enter', 'visits', id, null, row, reason)]);
        return { ok: true, id };
    }
    if (action === 'visit.exit') {
        writer(u);
        const old = await record('visits', p.id);
        branchAccess(u, old.branch_id);
        if (old.voided_at || old.exit_at)
            fail(409, 'Este movimiento ya está cerrado o anulado.');
        let exit = t, reason: null | string = null;
        if (p.exit_at) {
            admin(u);
            reason = text(p.reason, 'Motivo de la fecha histórica', true, 1000);
            exit = iso(p.exit_at);
        }
        if (exit < old.entry_at)
            fail(400, 'La salida no puede ser anterior al ingreso.');
        const next = { ...old, exit_at: exit, exit_notes: text(p.exit_notes, 'Observaciones', false, 4000), exit_user: u.name, updated_at: t };
        const results = await db().batch([stmt('UPDATE visits SET exit_at=?,exit_notes=?,exit_user=?,updated_at=? WHERE id=? AND exit_at IS NULL AND voided_at IS NULL', [exit, next.exit_notes, u.name, t, old.id]), auditStmt(u, 'visit.exit', 'visits', old.id, old, next, reason, true)]);
        if (!results[0].meta.changes)
            fail(409, 'Otro usuario ya cerró o anuló este movimiento. Actualiza la pantalla.');
        return { ok: true, id: old.id };
    }
    if (action === 'visit.correct') {
        admin(u);
        const old = await record('visits', p.id);
        if (old.voided_at)
            fail(409, 'No se puede corregir un movimiento anulado.');
        const reason = text(p.reason, 'Motivo de la corrección', true, 1000), b = await record('branches', p.branch_id), entry = iso(p.entry_at), exit = p.exit_at ? iso(p.exit_at) : null;
        if (exit && exit < entry)
            fail(400, 'La salida no puede ser anterior al ingreso.');
        if (!b.active && b.id !== old.branch_id)
            fail(400, 'La sucursal está desactivada.');
        const fields = { branch_id: b.id, entry_at: entry, exit_at: exit, entry_notes: text(p.entry_notes, 'Observaciones ingreso', false, 4000), exit_notes: text(p.exit_notes, 'Observaciones salida', false, 4000), exit_user: exit ? (old.exit_user || u.name) : null, updated_at: t };
        await db().batch([stmt('UPDATE visits SET ' + Object.keys(fields).map(k => k + '=?').join(',') + ' WHERE id=?', [...Object.values(fields), old.id]), auditStmt(u, 'visit.correct', 'visits', old.id, old, { ...old, ...fields }, reason)]);
        return { ok: true, id: old.id };
    }
    if (action === 'visit.void') {
        admin(u);
        const old = await record('visits', p.id);
        if (old.voided_at)
            fail(409, 'El movimiento ya está anulado.');
        const reason = text(p.reason, 'Motivo de anulación', true, 1000);
        await db().batch([stmt('UPDATE visits SET voided_at=?,void_reason=?,void_user=?,updated_at=? WHERE id=?', [t, reason, u.name, t, old.id]), auditStmt(u, 'visit.void', 'visits', old.id, old, { ...old, voided_at: t, void_reason: reason, void_user: u.name }, reason)]);
        return { ok: true, id: old.id };
    }
    if (action === 'branch.save') {
        admin(u);
        const old = p.id ? await record('branches', p.id) : null, id = old?.id || uid();
        const fields = { name: text(p.name, 'Nombre', true, 100), address: text(p.address, 'Dirección', false, 300), description: text(p.description, 'Descripción', false, 1000), active: flag(p.active), updated_at: t };
        const normalized = norm(fields.name);
        await db().batch([stmt(old ? 'UPDATE branches SET name=?,normalized_name=?,address=?,description=?,active=?,updated_at=? WHERE id=?' : 'INSERT INTO branches(name,normalized_name,address,description,active,updated_at,id,created_at) VALUES(?,?,?,?,?,?,?,?)', [fields.name, normalized, fields.address, fields.description, fields.active, t, id, ...(old ? [] : [t])]), auditStmt(u, old ? 'branch.update' : 'branch.create', 'branches', id, old, { ...fields, id })]);
        return { ok: true, id };
    }
    if (action === 'user.save') {
        admin(u);
        const old = p.id ? await record('users', p.id) : null, id = old?.id || uid();
        const email = text(p.email, 'Correo', true, 254).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
            fail(400, 'Correo electrónico inválido.');
        const accessName=old&&p.username===undefined?old.username:username(p.username);
        assertUsernameOwner(accessName,email);
        const taken=accessName?await first('SELECT id FROM users WHERE lower(username)=? AND id<>?',[accessName.toLowerCase(),id]):null;
        if(taken)fail(409,'Ese nombre de acceso ya está asignado.');
        const name = text(p.name, 'Nombre', true, 100), role = text(p.role, 'Rol', true, 20);
        if (!['admin', 'operator', 'viewer'].includes(role))
            fail(400, 'Rol inválido.');
        const active = flag(p.active), can_export = flag(p.can_export, 0);
        if (!Array.isArray(p.branch_ids) || p.branch_ids.some((x: any) => typeof x !== 'string'))
            fail(400, 'Selecciona sucursales válidas.');
        const branch_ids = [...new Set<string>(p.branch_ids)];
        for (const b of branch_ids)
            await record('branches', b);
        const confidential_branch_ids=p.confidential_branch_ids??[];
        if(!Array.isArray(confidential_branch_ids)||confidential_branch_ids.some((b:unknown)=>typeof b!=='string'||!branch_ids.includes(b)))fail(400,'El permiso confidencial requiere una sucursal asignada.');
        const identity_id=old&&old.email===email&&old.identity_id?old.identity_id:await ensureAuthAccount(name,email);
        const statements = [stmt(old ? 'UPDATE users SET email=?,username=?,name=?,role=?,active=?,can_export=?,identity_id=?,updated_at=? WHERE id=?' : 'INSERT INTO users(email,username,name,role,active,can_export,identity_id,updated_at,id,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)', [email, accessName, name, role, active, can_export, identity_id, t, id, ...(old ? [] : [t])]), stmt('DELETE FROM user_branches WHERE user_id=?', [id])];
        for (const b of branch_ids)
            statements.push(stmt('INSERT INTO user_branches(id,user_id,branch_id,can_view_confidential) VALUES(?,?,?,?)', [uid(), id, b, confidential_branch_ids.includes(b)?1:0]));
        statements.push(auditStmt(u, old ? 'user.update' : 'user.create', 'users', id, old, { id, email, username:accessName, name, role, active, can_export, branch_ids, confidential_branch_ids }));
        await db().batch(statements);
        return { ok: true, id };
    }
    if (action === 'settings.save') {
        admin(u);
        const timezone = text(p.timezone, 'Zona horaria', true, 100);
        try {
            new Intl.DateTimeFormat('es', { timeZone: timezone }).format();
        }
        catch {
            fail(400, 'Zona horaria inválida.');
        }
        const retention = p.retention_days;
        if (retention !== null && (!Number.isInteger(retention) || retention < 1 || retention > 36500))
            fail(400, 'La conservación debe estar entre 1 y 36500 días, o quedar vacía.');
        const old = await config();
        await db().batch([stmt("UPDATE settings SET timezone=?,retention_days=? WHERE id='main'", [timezone, retention]), auditStmt(u, 'settings.update', 'settings', 'main', old, { timezone, retention_days: retention })]);
        return { ok: true };
    }
    fail(400, 'Acción no reconocida.');
}
