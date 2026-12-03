import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
function run(command,args){const result=spawnSync(command,args,{cwd:root,stdio:'inherit',env:process.env});if(result.error)throw result.error;if(result.status!==0)process.exit(result.status??1);}
run(npm,['run','build']);
const configPath=path.join(root,'dist/server/wrangler.json');
const config=JSON.parse(readFileSync(configPath,'utf8'));
for(const binding of config.d1_databases??[])binding.migrations_dir=path.join(root,'drizzle');
writeFileSync(configPath,JSON.stringify(config,null,2));
run(process.execPath,['--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js','d1','migrations','apply','DB','--local','--config','dist/server/wrangler.json','--persist-to','.wrangler/state']);
console.log('Base local preparada. Ejecuta npm run dev y abre la dirección que aparezca.');
