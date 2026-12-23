import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import pg from 'pg';

const root=resolve(import.meta.dirname,'..');
class LocalSetupError extends Error {}
export async function migrateLocal({url=process.env.CLAMOR_DATABASE_URL,folder=join(root,'migrations'),cloudBranch=process.env.AMPLIFY_BACKEND_BRANCH_ARN}={}){
 if(cloudBranch)throw new LocalSetupError('setup:local no se ejecuta en un entorno Amplify.');
 let target;try{target=new URL(url);}catch{throw new LocalSetupError('Configura CLAMOR_DATABASE_URL con una base PostgreSQL local.');}
 if(!['postgres:','postgresql:'].includes(target.protocol)||!['127.0.0.1','[::1]'].includes(target.hostname)||target.pathname.length<2||target.search||target.hash)throw new LocalSetupError('Solo se admite PostgreSQL en loopback (127.0.0.1 o ::1), con base explícita y sin parámetros adicionales.');
 const names=(await readdir(folder)).filter(name=>name.endsWith('.sql')).sort();
 if(names.some(name=>!/^\d{14}_[A-Za-z0-9_-]+\.sql$/.test(name)))throw new LocalSetupError('Nombre de migración inválido: usa 14 dígitos UTC, guion bajo y descripción.');
 if(!names.length)throw new LocalSetupError('No hay migraciones SQL locales.');
 const migrations=await Promise.all(names.map(async name=>{const sql=await readFile(join(folder,name),'utf8');return{name,sql,checksum:createHash('sha256').update(sql).digest('hex')};}));
 const client=new pg.Client({connectionString:target.href,connectionTimeoutMillis:5000});
 let connected=false;
 try{
  await client.connect();connected=true;
  await client.query('BEGIN');
  // Serializes setup processes before the schema or ledger is created.
  await client.query('SELECT pg_advisory_xact_lock(173537028,1)');
  await client.query('CREATE SCHEMA IF NOT EXISTS private; CREATE SCHEMA IF NOT EXISTS extensions;');
  await client.query("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; END $$;");
  await client.query('CREATE TABLE IF NOT EXISTS private.local_schema_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())');
  const recorded=(await client.query('SELECT name,checksum FROM private.local_schema_migrations ORDER BY name')).rows;
  const sources=new Map(migrations.map(m=>[m.name,m]));
  for(const previous of recorded)if(sources.get(previous.name)?.checksum!==previous.checksum)throw new LocalSetupError('Una migración aplicada fue modificada o eliminada. Restaura el archivo original y agrega una migración nueva.');
  const done=new Set(recorded.map(m=>m.name)),applied=[];
  for(const migration of migrations){
   if(done.has(migration.name))continue;
   if(recorded.length&&migration.name<recorded.at(-1).name)throw new LocalSetupError('Una migración nueva debe ir después de las ya aplicadas.');
   await client.query(migration.sql);
   await client.query('INSERT INTO private.local_schema_migrations(name,checksum) VALUES($1,$2)',[migration.name,migration.checksum]);
   applied.push(migration.name);
  }
  await client.query('COMMIT');return applied;
 }catch(error){if(connected)await client.query('ROLLBACK').catch(()=>{});throw error;}
 finally{await client.end();}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const applied=await migrateLocal();console.log(`PostgreSQL local preparado: ${applied.length} migraciones aplicadas. La autenticación requiere configurar Amplify por separado.`);}
 catch(error){console.error(error instanceof LocalSetupError?error.message:`No se pudo preparar PostgreSQL local (${error.code||'error'}). Revisa el servicio, los permisos y las migraciones; no se aplicaron cambios parciales.`);process.exitCode=1;}
}
