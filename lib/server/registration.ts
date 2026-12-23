import {withTransaction} from '../../db/postgres';
import {MAX_PHOTO_INPUT} from './photo-processing';
import {boundedForm,preparePhoto,storePhoto} from './files';
import {activeIntakeBranch,prepareIntake,storeIntake,lockIntakePerson} from './intakes';
import {personIntakeFields} from '../intake-fields';
import {db,stmt,writer,admin,fail,auditStmt,text,norm,cedNorm,now,uid,validDate,dateInZone,config,age,type AppUser,type Row} from './core';

export async function registerMultipart(req:Request,u:AppUser) {
    writer(u);
    if (!/^multipart\/form-data(?:;|$)/i.test(req.headers.get('content-type')||'')) fail(400,'Se requiere un formulario de registro.');
    const maxPayload = 1024*1024;
    const form = await boundedForm(req,MAX_PHOTO_INPUT+maxPayload+8192);
    const payload = form.get('payload'), file = form.get('file');
    if (form.getAll('payload').length!==1 || form.getAll('file').length>1 ||
        [...form.keys()].some(key=>key!=='payload'&&key!=='file') ||
        typeof payload!=='string' || (file!==null && !(file instanceof File))) fail(400,'Formulario de registro inválido.');
    if (Buffer.byteLength(payload)>maxPayload) fail(413,'Los datos del registro superan 1 MB.');
    const parsed = JSON.parse(payload);
    if (!parsed||typeof parsed!=='object'||Array.isArray(parsed)) fail(400,'Datos del registro inválidos.');
    return saveRegistration(u,parsed,file);
}

function checkSharedCorrection(snapshot:unknown, current:Row|null, removed:readonly string[]) {
    if (!snapshot || typeof snapshot!=='object' || Array.isArray(snapshot)) fail(400,'Faltan los datos de la confirmación.');
    const {fields,occupation,birth_date,declared_age}=snapshot as Record<string,unknown>;
    if (Object.keys(snapshot).length!==4 || !Array.isArray(fields) || fields.length<1 || fields.length>2 ||
        fields.some(field=>field!=='occupation'&&field!=='birth_date') || new Set(fields).size!==fields.length ||
        typeof occupation!=='string' || occupation.length>200 ||
        (declared_age!==null && (typeof declared_age!=='number'||!Number.isInteger(declared_age)||declared_age<0||declared_age>120))) {
        fail(400,'Datos de la confirmación inválidos.');
    }
    if (birth_date!==null) validDate(birth_date,'Fecha de nacimiento de la confirmación');
    if (!current || current.occupation!==occupation || current.birth_date!==birth_date || current.declared_age!==declared_age ||
        fields.length!==removed.length || removed.some(field=>!fields.includes(field))) {
        fail(409,'El expediente cambió. Recarga los datos y confirma la corrección nuevamente.');
    }
}

export async function saveRegistration(u:AppUser,p:Row,file:File|null=null) {
    writer(u);
    const prepared = await prepareIntake(u,p);
    const photo = file && await preparePhoto(file);
    return withTransaction(async()=>{
        await activeIntakeBranch(prepared.branch_id);
        const id = p.id ? text(p.id,'Identificador',true,100) : uid(), t = now();
        const old = p.id ? await lockIntakePerson(u,id) : null;
        const first_name = text(p.first_name, 'Nombre', true, 100), last_name = text(p.last_name, 'Apellido', true, 100), cedula = text(p.cedula, 'Cédula', true, 100), occupation = text(p.occupation, 'Ocupación', false, 200), notes = text(p.notes, 'Observaciones', false, 4000);
        const normalized = cedNorm(cedula);
        if (!normalized)
            fail(400, 'Cédula inválida.');
        let birth_date = null, declared_age = null, age_declared_at = null;
        if (p.birth_date) {
            birth_date = validDate(p.birth_date, 'Fecha de nacimiento');
            const today = dateInZone(new Date(), (await config()).timezone);
            if (birth_date > today)
                fail(400, 'La fecha de nacimiento no puede ser futura.');
            const computed = age({ birth_date }, (await config()).timezone);
            if (computed === null || computed > 120)
                fail(400, 'La edad debe estar entre 0 y 120 años.');
        }
        else {
            if (typeof p.declared_age !== 'number' || !Number.isInteger(p.declared_age) || p.declared_age < 0 || p.declared_age > 120)
                fail(400, 'La edad debe ser un entero entre 0 y 120.');
            declared_age = p.declared_age;
            age_declared_at = old && old.declared_age === declared_age && !old.birth_date ? old.age_declared_at : t;
        }
        const proposed={occupation,birth_date};
        const removed=(['occupation','birth_date'] as const).filter(field=>old?.[field]&&!proposed[field]);
        if (removed.length || p.confirm_shared_correction===true) admin(u);
        if (removed.length && p.confirm_shared_correction!==true) fail(409,'Confirma la corrección de todas las fichas del expediente.');
        if (p.confirm_shared_correction===true) checkSharedCorrection(p.shared_correction_snapshot,old,removed);
        const corrections=removed.map(field=>{
            const exception=prepared.general.exceptions?.[field];
            if (!exception) fail(400,personIntakeFields[field]+': indica el motivo de la corrección.');
            return {field,exception};
        });
        const fields = { first_name, last_name, cedula, normalized_cedula: normalized, search_text: norm(first_name + ' ' + last_name + ' ' + cedula + ' ' + occupation), birth_date, declared_age, age_declared_at, occupation, notes, updated_at: t };
        const sql = old ? 'UPDATE people SET ' + Object.keys(fields).map(k => k + '=?').join(',') + ' WHERE id=?' : 'INSERT INTO people(' + ['id', ...Object.keys(fields), 'created_at'].join(',') + ') VALUES(' + ['id', ...Object.keys(fields), 'created_at'].map(() => '?').join(',') + ')';
        await db().batch([stmt(sql, old ? [...Object.values(fields), id] : [id, ...Object.values(fields), t]), auditStmt(u, old ? 'person.update' : 'person.create', 'people', id, old, { ...old, id, ...fields })]);
        await storeIntake(u,id,prepared,{birth_date,occupation,photo:photo||old?.photo_key});
        for (const {field,exception} of corrections) {
            await stmt(`UPDATE intakes SET general_json=jsonb_set(general_json::jsonb,'{exceptions}',
                COALESCE(general_json::jsonb->'exceptions','{}'::jsonb)||jsonb_build_object(?::text,?::jsonb))::text, updated_at=?
                WHERE person_id=? AND branch_id<>? AND NOT COALESCE((
                jsonb_extract_path_text(general_json::jsonb,'exceptions',?,'kind') IN ('No aplica','No dispone')
                AND btrim(jsonb_extract_path_text(general_json::jsonb,'exceptions',?,'reason'))<>''
            ),false)`,[field,JSON.stringify(exception),t,id,prepared.branch_id,field,field]).run();
        }
        if (removed.length) await auditStmt(u,'person.shared_correction','people',id,null,{fields:removed}).run();
        if (photo) await storePhoto(u,id,old?.photo_key||null,photo);
        return {ok:true,id};
    });
}
