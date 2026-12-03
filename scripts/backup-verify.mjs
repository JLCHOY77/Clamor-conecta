#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export function verifyBackup(backup) {
  const issue = message => { throw new Error(message); };
  if (!backup || backup.version !== 1 || !backup.data || !Array.isArray(backup.photos)) issue('Formato de copia no reconocido.');
  const names = ['users','branches','user_branches','people','visits','audit','settings'];
  for (const name of names) if (!Array.isArray(backup.data[name])) issue(`Falta la tabla ${name}.`);
  const d=backup.data;
  if(typeof backup.data_sha256!=='string'||createHash('sha256').update(JSON.stringify(d)).digest('hex')!==backup.data_sha256)issue('Los datos de la copia no superan la comprobación de integridad.');
  const ids = new Map();
  for(const name of names){
    const set=new Set();for(const row of d[name]){if(typeof row.id!=='string'||!row.id||set.has(row.id))issue(`Identificador inválido o duplicado en ${name}.`);set.add(row.id);}ids.set(name,set);
  }
  const emails=new Set();for(const row of d.users){if(typeof row.email!=='string'||emails.has(row.email.toLowerCase()))issue('Correo de usuario inválido o duplicado.');emails.add(row.email.toLowerCase());}
  if(!d.users.some(x=>x.active&&x.role==='admin'))issue('La copia no conserva un administrador activo.');
  const cedulas=new Set();for(const row of d.people){const key=String(row.cedula??'').toUpperCase().replace(/[\s-]+/g,'');if(!key||cedulas.has(key))issue('Cédula vacía o duplicada en la copia.');cedulas.add(key);}
  for(const row of d.user_branches){if(!ids.get('users').has(row.user_id)||!ids.get('branches').has(row.branch_id))issue('Una asignación de sucursal tiene referencias inválidas.');}
  const intervals=new Map();
  for(const row of d.visits){
    if(!ids.get('people').has(row.person_id)||!ids.get('branches').has(row.branch_id))issue('Una visita tiene referencias inválidas.');
    const start=Date.parse(row.entry_at),end=row.exit_at?Date.parse(row.exit_at):Infinity;
    if(!Number.isFinite(start)||Number.isNaN(end)||end<start)issue('La copia contiene fechas de visita inválidas.');
    if(row.voided_at)continue;
    const list=intervals.get(row.person_id)??[];list.push([start,end]);intervals.set(row.person_id,list);
  }
  for(const visits of intervals.values()){
    visits.sort((a,b)=>a[0]-b[0]);for(let i=1;i<visits.length;i++)if(visits[i][0]<visits[i-1][1])issue('La copia contiene visitas superpuestas.');
    if(visits.filter(x=>x[1]===Infinity).length>1)issue('La copia contiene más de un ingreso abierto por persona.');
  }
  const photos=new Map();let photoBytes=0;for(const photo of backup.photos){
    if(typeof photo.key!=='string'||photos.has(photo.key)||typeof photo.base64!=='string'||typeof photo.sha256!=='string')issue('Una fotografía carece de contenido o datos de integridad.');
    if(!/^[A-Za-z0-9+/]*={0,2}$/.test(photo.base64))issue('Una fotografía tiene codificación inválida.');
    const bytes=Buffer.from(photo.base64,'base64');const sha=createHash('sha256').update(bytes).digest('hex');
    if(sha!==photo.sha256||bytes.length!==photo.size)issue('Una fotografía no supera la comprobación de integridad.');
    photos.set(photo.key,photo);photoBytes+=bytes.length;
  }
  for(const person of d.people)if(person.photo_key&&!photos.has(person.photo_key))issue('Falta una fotografía vinculada a un expediente.');
  return {version:backup.version,created_at:backup.created_at,people:d.people.length,visits:d.visits.length,branches:d.branches.length,photos:photos.size,photo_bytes:photoBytes};
}

if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
  try{
    if(process.argv.length!==3)throw new Error('Uso: node scripts/backup-verify.mjs /ruta/respaldo.json');
    const result=verifyBackup(JSON.parse(await readFile(process.argv[2],'utf8')));
    process.stdout.write('Copia verificada. No se modificó la aplicación.\n'+JSON.stringify(result,null,2)+'\n');
  }catch(error){process.stderr.write('No se pudo verificar la copia: '+error.message+'\n');process.exitCode=1;}
}
