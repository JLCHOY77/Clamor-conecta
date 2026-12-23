import {login,logout} from './login';
import {handlePasswordChange} from './password-change';
import {handleRestoreUpload} from './restore-upload';
import {readJson} from './request-json';
import {getIntake} from './intakes';
import {exportIntake} from './intake-export';
import {registerMultipart} from './registration';
import {withAuthRequest,mayInitialize} from './auth';
import { identity, user, all, first, config, scope, json, errorResponse, checkOrigin, fail, admin, type Row } from './core';
import { setup, action } from './actions';
import { data, dashboard } from './queries';
import { photo, createBackup, autoBackup, downloadBackup, restore } from './files';
import { report } from './reports';
export function handle(req:Request):Promise<Response>{return withAuthRequest(req,()=>handleRequest(req));}
async function handleRequest(req: Request): Promise<Response> {
    try {
        const url = new URL(req.url), path = url.pathname.replace(/\/$/, '');
        if(path==='/api/login')return await login(req);
        if(path==='/api/logout')return await logout(req);
        if(path==='/api/password-change')return await handlePasswordChange(req);
        if (req.method === 'POST')
            checkOrigin(req);
        if (path === '/api/state') {
            if (req.method !== 'GET')
                fail(405, 'Método no permitido.');
            const i = await identity();
            const initialized = await first("SELECT id FROM settings WHERE id='main'");
            if (!initialized) {
                if(!mayInitialize(i,process.env.CLAMOR_OWNER_EMAIL))fail(403,'La configuración inicial corresponde al propietario autorizado.');
                return json({ needs_setup: true, user: null, identity: { email: i.email, name: i.displayName }, branches: [], settings: { timezone: 'America/Panama', retention_days: null }, last_backup: null });
            }
            const u = await user(i);
            const s = scope(u, 'id');
            const branches = await all('SELECT id,name,address,description,active FROM branches WHERE ' + s.sql + ' ORDER BY name', s.args);
            await autoBackup(u);
            const c = await config();
            return json({ needs_setup: false, user: u, identity: { email: i.email, name: i.displayName }, branches, settings: { timezone: c.timezone, retention_days: c.retention_days }, last_backup: c.last_backup });
        }
        if (path === '/api/setup') {
            if (req.method !== 'POST')
                fail(405, 'Método no permitido.');
            const i = await identity();
            if(!mayInitialize(i,process.env.CLAMOR_OWNER_EMAIL))fail(403,'La configuración inicial corresponde al propietario autorizado.');
            if (await first("SELECT id FROM settings WHERE id='main'"))
                fail(409, 'El sistema ya fue inicializado.');
            const payload=await readJson(req);if(!payload||typeof payload!=='object'||Array.isArray(payload))fail(400,'Solicitud inválida.');return json(await setup(i, payload));
        }
        const u = await user();
        if(path.startsWith('/api/restore-upload/')&&req.method==='POST')return await handleRestoreUpload(req,u,path.slice('/api/restore-upload/'.length));
        if(path==='/api/registration'&&req.method==='POST')return json(await registerMultipart(req,u));
        if(path==='/api/intake'&&req.method==='GET')return json(await getIntake(u,url.searchParams));
        if(path==='/api/intake/export'&&req.method==='GET')return await exportIntake(req,u);
        if (path === '/api/data' && req.method === 'GET')
            return json(await data(u, url.searchParams));
        if (path === '/api/dashboard' && req.method === 'GET')
            return json(await dashboard(u, url.searchParams));
        if (path === '/api/action' && req.method === 'POST') {
            const body: Row = await readJson(req);
            if (!body || typeof body.action !== 'string' || typeof body.payload !== 'object' || body.payload === null || Array.isArray(body.payload))
                fail(400, 'Solicitud inválida.');
            if (body.action === 'backup.create') {
                admin(u);
                return json(await createBackup(u));
            }
            return json(await action(u, body.action, body.payload));
        }
        if (path.startsWith('/api/photo/') && ['GET', 'POST'].includes(req.method)) {
            const id = decodeURIComponent(path.slice('/api/photo/'.length));
            if (!id || id.includes('/'))
                fail(404, 'Persona no encontrada.');
            return await photo(req, u, id);
        }
        if (path === '/api/export' && req.method === 'GET')
            return await report(req, u);
        if (path === '/api/backup' && req.method === 'GET')
            return await downloadBackup(u);
        if (path === '/api/restore' && req.method === 'POST')
            return await restore(req, u);
        fail(404, 'Recurso no encontrado.');
    }
    catch (e) {
        if (e instanceof SyntaxError)
            return json({ error: 'La solicitud no contiene JSON válido.' }, 400);
        return errorResponse(e);
    }
}
