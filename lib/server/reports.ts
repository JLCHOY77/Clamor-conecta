import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import ExcelJS from 'exceljs';
import { all, first, stmt, db, config, scope, fail, admin, auditStmt, dateInZone, zonedStart, nextDay, type AppUser, type Row } from './core';
import { data, filter, visitSelect } from './queries';
const safe = (v: any) => { const s = String(v ?? ''); return /^[\s]*[=+@-]/.test(s) ? "'" + s : s; };
export async function report(req: Request, u: AppUser) {
    if (u.role !== 'admin' && !u.can_export)
        fail(403, 'Tu cuenta no tiene permiso para exportar.');
    const q = new URLSearchParams(new URL(req.url).searchParams), kind = q.get('report') || 'people', format = q.get('format') || 'xlsx';
    if (!['xlsx', 'pdf'].includes(format))
        fail(400, 'Formato inválido.');
    q.set('dateField',kind==='exits'?'exit':'entry');if(kind!=='history')q.delete('person');
    const c = await config();
    const fmt=(v:any)=>{if(!v)return '';const parts=new Intl.DateTimeFormat('es',{timeZone:c.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(v));const part=(key:string)=>parts.find(p=>p.type===key)?.value||'';return `${part('day')}/${part('month')}/${part('year')} ${part('hour')}:${part('minute')}`;};
    const titles: Record<string, string> = { people: 'Personas registradas', present: 'Personas presentes', entries: 'Ingresos del período', exits: 'Salidas del período', history: 'Historial individual', branches: 'Ingresos por sucursal', daily: 'Resumen diario', void: 'Movimientos anulados' };
    if (!titles[kind])
        fail(400, 'Reporte inválido.');
    let columns: string[] = [], rows: any[][] = [];
    if (kind === 'people') {
        const qq = new URLSearchParams(q);
        qq.set('view', 'people');
        const records = (await data(u, qq, true)).rows;
        columns = ['Nombre', 'Apellido', 'Cédula', 'Edad', 'Ocupación', 'Estado', 'Sucursal actual'];
        rows = records.map(r => [r.first_name, r.last_name, r.cedula, r.age ?? '', r.occupation, r.status === 'inside' ? 'Dentro' : 'Fuera', r.current_branch || '']);
    }
    else if (['present', 'entries', 'exits', 'history', 'void'].includes(kind)) {
        if (kind === 'void')
            admin(u);
        if (kind === 'history' && !q.get('person'))
            fail(400, 'Selecciona una persona para el historial.');
        const qq = new URLSearchParams(q);
        qq.set('view', kind === 'present' ? 'present' : 'visits');
        if (kind === 'exits') {
            qq.set('dateField', 'exit');
            qq.set('status', 'closed');
        }
        if (kind === 'void')
            qq.set('status', 'void');
        if (kind === 'entries')
            qq.delete('status');
        const records = (await data(u, qq, true)).rows;
        columns = ['Nombre', 'Apellido', 'Cédula', 'Sucursal', 'Ingreso', 'Salida', 'Estado', 'Observaciones ingreso', 'Observaciones salida'];
        rows = records.map(r => [r.first_name, r.last_name, r.cedula, r.branch_name, fmt(r.entry_at), fmt(r.exit_at), r.voided_at ? 'Anulado' : r.exit_at ? 'Cerrado' : 'Abierto', r.entry_notes, r.exit_notes]);
    }
    else {
        const qq = new URLSearchParams(q);
        qq.delete('status');
        const f = await filter(u, qq);
        const records = await all(visitSelect + ' WHERE ' + f.where + ' ORDER BY v.entry_at', f.args);
        if (kind === 'branches') {
            const by = new Map<string, number>();
            const bs = scope(u, 'id');
            const branches = await all('SELECT id,name FROM branches WHERE ' + bs.sql, bs.args);
            for (const b of branches)
                if (!q.get('branch') || q.get('branch') === b.id)
                    by.set(b.name, 0);
            for (const r of records)
                by.set(r.branch_name, (by.get(r.branch_name) || 0) + 1);
            columns = ['Sucursal', 'Cantidad de ingresos'];
            rows = [...by.entries()];
        }
        else {
            const totals = new Map<string, {
                entries: number;
                exits: number;
            }>();
            for (const field of ['entry', 'exit']) {
                const eventQ = new URLSearchParams(q);
                eventQ.set('dateField', field);
                eventQ.delete('status');
                const ef = await filter(u, eventQ);
                const col = field === 'entry' ? 'v.entry_at' : 'v.exit_at';
                const events = await all('SELECT ' + col + ' AS at FROM visits v JOIN people p ON p.id=v.person_id JOIN branches b ON b.id=v.branch_id WHERE ' + ef.where + ' AND ' + col + ' IS NOT NULL', ef.args);
                for (const r of events) {
                    const day = dateInZone(new Date(r.at), c.timezone);
                    const item = totals.get(day) || { entries: 0, exits: 0 };
                    if (field === 'entry')
                        item.entries++;
                    else
                        item.exits++;
                    totals.set(day, item);
                }
            }
            columns = ['Fecha', 'Ingresos', 'Salidas'];
            rows = [...totals.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, r]) => [day.slice(8,10)+'/'+day.slice(5,7)+'/'+day.slice(0,4), r.entries, r.exits]);
        }
    }
    if (rows.length > 10000)
        fail(413, 'El reporte supera 10000 filas. Reduce el período o aplica filtros.');
    await db().batch([auditStmt(u, 'report.export', 'reports', kind, null, { format, filters: Object.fromEntries(q), rows: rows.length })]);
    const title = titles[kind], generated = fmt(new Date().toISOString());
    const filters = 'Filtros: ' + (['q', 'branch', 'from', 'to', 'person', 'status'].filter(k => q.get(k)).map(k => `${k}: ${q.get(k)}`).join(' · ') || 'Todos los registros autorizados');
    const metadata = `Generado: ${generated} · Usuario: ${u.name} · Zona: ${c.timezone}`;
    if (format === 'xlsx') {
        const wb = new ExcelJS.Workbook();
        wb.creator = u.name;
        wb.created = new Date();
        const sh = wb.addWorksheet('Reporte');
        sh.addRow([title]);
        sh.addRow([metadata]);
        sh.addRow([filters]);
        sh.addRow([]);
        const header = sh.addRow(columns);
        header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF173F45' } };
        sh.columns = columns.map((label, i) => ({ width: i === 2 && columns.includes('Cédula') ? 20 : label.includes('Observaciones') ? 40 : 25 }));
        for (const row of rows)
            sh.addRow(row.map(safe));
        sh.views = [{ state: 'frozen', ySplit: 5 }];
        sh.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: columns.length } };
        const ced = columns.indexOf('Cédula');
        if (ced >= 0)
            sh.getColumn(ced + 1).numFmt = '@';
        const bytes = await wb.xlsx.writeBuffer();
        return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="reporte-${kind}.xlsx"`, 'Cache-Control': 'no-store' } });
    }
    const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const clean = (v: any) => String(v ?? '').replace(/[^\u0020-\u007e\u00a0-\u00ff]/g, ' ');
    const width = 842, height = 595, margin = 30;
    const colWidth = (width - margin * 2) / columns.length;
    let page: any, y = 0, pageNo = 0;
    const fit = (s: string, w: number) => { let t = clean(s); while (t.length && font.widthOfTextAtSize(t, 8) > w)
        t = t.slice(0, -1); return t; };
    const newPage = () => { page = pdf.addPage([width, height]); pageNo++; page.drawText(clean(title), { x: margin, y: height - 35, size: 16, font: bold, color: rgb(.08, .24, .27) }); page.drawText(fit(metadata, width - 2 * margin), { x: margin, y: height - 53, size: 9, font }); page.drawText(fit(filters, width - 2 * margin), { x: margin, y: height - 68, size: 8, font }); y = height - 95; page.drawRectangle({ x: margin, y: y - 6, width: width - 2 * margin, height: 20, color: rgb(.91, .95, .95) }); columns.forEach((s, i) => page.drawText(fit(s, colWidth - 7), { x: margin + i * colWidth + 3, y, size: 8, font: bold })); y -= 24; };
    newPage();
    const wrap=(value:any)=>{const valueText=clean(value);const lines:string[]=[];let line='';for(const char of valueText){if(line&&font.widthOfTextAtSize(line+char,8)>colWidth-7){lines.push(line);line='';}line+=char;}lines.push(line);return lines;};
    for(const row of rows){const cells=row.map(wrap);const count=Math.max(1,...cells.map(c=>c.length));for(let line=0;line<count;line++){if(y<45)newPage();cells.forEach((lines,i)=>{if(lines[line])page.drawText(lines[line],{x:margin+i*colWidth+3,y,size:8,font});});y-=11;}page.drawLine({start:{x:margin,y:y+3},end:{x:width-margin,y:y+3},thickness:.3,color:rgb(.8,.85,.85)});y-=10;}
    for (const [i, p] of pdf.getPages().entries())
        p.drawText(`Página ${i + 1} de ${pageNo} · ${rows.length} registros`, { x: margin, y: 20, size: 8, font });
    const bytes = await pdf.save();
    return new Response(bytes as BodyInit, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="reporte-${kind}.pdf"`, 'Cache-Control': 'no-store' } });
}
