import { all, first, config, scope, fail, norm, cedNorm, age, zonedStart, nextDay, dateInZone, type AppUser, type Row } from './core';
export const visitSelect = `SELECT v.*,p.first_name,p.last_name,p.cedula,p.photo_key,b.name AS branch_name FROM visits v JOIN people p ON p.id=v.person_id JOIN branches b ON b.id=v.branch_id`;
export const personSelect = `SELECT p.*,CASE WHEN v.id IS NULL THEN 'outside' ELSE 'inside' END AS status,b.name AS current_branch,v.branch_id AS current_branch_id,v.id AS open_visit_id FROM people p LEFT JOIN visits v ON v.person_id=p.id AND v.exit_at IS NULL AND v.voided_at IS NULL LEFT JOIN branches b ON b.id=v.branch_id`;
function personAssociation(branchCondition:(alias:string)=>{sql:string;args:any[]}) {
    const visit=branchCondition('history.branch_id'), intake=branchCondition('sheet.branch_id');
    return {sql:`(EXISTS(SELECT 1 FROM visits history WHERE history.person_id=p.id AND history.voided_at IS NULL AND ${visit.sql}) OR EXISTS(SELECT 1 FROM intakes sheet WHERE sheet.person_id=p.id AND ${intake.sql}))`,
        args:[...visit.args,...intake.args]};
}
export async function filter(u: AppUser, q: URLSearchParams, visits = true) {
    const c = await config();
    const s = visits ? scope(u) : { sql: '1=1', args: [] };
    const cond = [s.sql], args = [...s.args];
    if(!visits&&u.role==='viewer'){
        const visible=personAssociation(column=>scope(u,column));
        cond.push(visible.sql);
        args.push(...visible.args);
    }
    const branch = q.get('branch');
    if (branch) {
        if (u.role !== 'admin' && !u.branch_ids.includes(branch))
            fail(403, 'No tienes acceso a esta sucursal.');
        const selected=visits?{sql:'v.branch_id=?',args:[branch]}:personAssociation(column=>({sql:column+'=?',args:[branch]}));
        cond.push(selected.sql);
        args.push(...selected.args);
    }
    const search = q.get('q')?.trim();
    if (search) {
        cond.push('(p.search_text LIKE ? ESCAPE \'!\' OR p.normalized_cedula LIKE ? ESCAPE \'!\')');
        const escape = (x: string) => x.replace(/[!%_]/g, '!$&');
        args.push('%' + escape(norm(search)) + '%', '%' + escape(cedNorm(search)) + '%');
    }
    const person = q.get('person');
    if (person) {
        cond.push(visits ? 'v.person_id=?' : 'p.id=?');
        args.push(person);
    }
    if (visits) {
        const status = q.get('status');
        if (status === 'void')
            cond.push('v.voided_at IS NOT NULL');
        else {
            cond.push('v.voided_at IS NULL');
            if (status === 'open')
                cond.push('v.exit_at IS NULL');
            if (status === 'closed')
                cond.push('v.exit_at IS NOT NULL');
        }
        const field = q.get('dateField') === 'exit' ? 'v.exit_at' : 'v.entry_at';
        const from = q.get('from'), to = q.get('to');
        if (from) {
            cond.push(`${field}>=?`);
            args.push(zonedStart(from, c.timezone));
        }
        if (to) {
            cond.push(`${field}<?`);
            args.push(zonedStart(nextDay(to), c.timezone));
        }
        if (from && to && from > to)
            fail(400, 'La fecha inicial no puede ser posterior a la final.');
    }
    else {
        if (q.get('status') === 'inside')
            cond.push('v.id IS NOT NULL');
        if (q.get('status') === 'outside')
            cond.push('v.id IS NULL');
    }
    return { where: cond.join(' AND '), args, timezone: c.timezone };
}
export async function data(u: AppUser, q: URLSearchParams, unpaged = false) {
    const view = q.get('view') || 'people';
    const page = Math.max(1, Math.min(100000, Math.trunc(Number(q.get('page')) || 1)));
    const size = Math.max(1, Math.min(100, Math.trunc(Number(q.get('pageSize')) || 20)));
    let sql = '', args: any[] = [];
    if (view === 'people') {
        const f = await filter(u, q, false);
        const sheets=scope(u,'sheet.branch_id');
        const withSheets=personSelect.replace('SELECT p.*,',`SELECT p.*,
          (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',branch.id,'name',branch.name) ORDER BY branch.name,branch.id),'[]'::jsonb)
           FROM intakes sheet JOIN branches branch ON branch.id=sheet.branch_id
           WHERE sheet.person_id=p.id AND ${sheets.sql}) AS intake_branches,`);
        const presence=u.role==='viewer'?scope(u):null;const select=presence?withSheets.replace(' LEFT JOIN branches b',' AND '+presence.sql+' LEFT JOIN branches b'):withSheets;sql = select + ' WHERE ' + f.where + ' ORDER BY ' + (q.get('sort') === 'created' ? 'p.created_at DESC,p.id' : 'lower(p.last_name),lower(p.first_name),p.id');
        args = [...sheets.args,...(presence?.args||[]),...f.args];
    }
    else if (view === 'visits' || view === 'present') {
        const qq = new URLSearchParams(q);
        if (view === 'present')
            qq.set('status', 'open');
        const f = await filter(u, qq);
        sql = visitSelect + ' WHERE ' + f.where + ' ORDER BY v.entry_at DESC,v.id';
        args = f.args;
    }
    else if (view === 'audit') {
        if (u.role !== 'admin')
            fail(403, 'Requiere administrador.');
        const search=q.get('q')?.trim();sql = 'SELECT * FROM audit'+(search?` WHERE lower(user_name||' '||action||' '||COALESCE(reason,'')) LIKE ?`:'')+' ORDER BY at DESC,id';if(search)args=['%'+search.toLowerCase()+'%'];
    }
    else if (view === 'users') {
        if (u.role !== 'admin')
            fail(403, 'Requiere administrador.');
        const search=q.get('q')?.trim();sql = 'SELECT id,email,username,name,role,active,can_export FROM users'+(search?` WHERE lower(name||' '||email) LIKE ?`:'')+' ORDER BY name,id';if(search)args=['%'+search.toLowerCase()+'%'];
    }
    else
        fail(400, 'Vista inválida.');
    const total = (await first('SELECT COUNT(*) AS n FROM (' + sql + ') AS counted', args))!.n;
    let rows = await all(sql + (unpaged ? '' : ' LIMIT ? OFFSET ?'), unpaged ? args : [...args, size, (page - 1) * size]);
    if (view === 'people') {
        const c = await config();
        rows = rows.map(p => ({ ...p, age: age(p, c.timezone) }));
    }
    if (view === 'users') {
        const links = await all('SELECT user_id,branch_id,can_view_confidential FROM user_branches');
        rows = rows.map(p => ({ ...p, branch_ids: links.filter(b => b.user_id === p.id).map(b => b.branch_id), confidential_branch_ids:links.filter(b=>b.user_id===p.id&&b.can_view_confidential===1).map(b=>b.branch_id) }));
    }
    return { rows, total, page, pageSize: size };
}
export async function dashboard(u: AppUser, q: URLSearchParams) { const c = await config(); const day = dateInZone(new Date(), c.timezone); const start = zonedStart(day, c.timezone), end = zonedStart(nextDay(day), c.timezone); const s = scope(u, 'b.id'); const branch = q.get('branch'); let cond = s.sql, args = [...s.args]; if (branch) {
    if (u.role !== 'admin' && !u.branch_ids.includes(branch))
        fail(403, 'No tienes acceso a esta sucursal.');
    cond += ' AND b.id=?';
    args.push(branch);
} const rows = await all(`SELECT b.id,b.name,SUM(CASE WHEN v.id IS NOT NULL AND v.exit_at IS NULL THEN 1 ELSE 0 END) AS present,SUM(CASE WHEN v.entry_at>=? AND v.entry_at<? THEN 1 ELSE 0 END) AS entries,SUM(CASE WHEN v.exit_at>=? AND v.exit_at<? THEN 1 ELSE 0 END) AS exits FROM branches b LEFT JOIN visits v ON v.branch_id=b.id AND v.voided_at IS NULL WHERE ${cond} GROUP BY b.id ORDER BY b.name`, [start, end, start, end, ...args]); const recent = (await data(u, new URLSearchParams({ view: 'visits', ...(branch ? { branch } : {}), pageSize: '8' }))).rows; const peopleFilter=await filter(u,new URLSearchParams(),false);
const peopleCount=await first('SELECT COUNT(*) AS n FROM people p WHERE '+peopleFilter.where,peopleFilter.args);
return { people: peopleCount!.n, present: rows.reduce((s, r) => s + Number(r.present || 0), 0), entries: rows.reduce((s, r) => s + Number(r.entries || 0), 0), exits: rows.reduce((s, r) => s + Number(r.exits || 0), 0), by_branch: rows, recent }; }
