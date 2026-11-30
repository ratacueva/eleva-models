import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
const status=JSON.parse(execFileSync('supabase',['status','-o','json'],{encoding:'utf8'}));
const url=status.API_URL;
if(!url||!['localhost','127.0.0.1'].includes(new URL(url).hostname))throw Error('Se requiere Supabase local.');
const key=status.PUBLISHABLE_KEY||status.ANON_KEY, secret=status.SECRET_KEY||status.SERVICE_ROLE_KEY;
if(!key||!secret)throw Error('No se encontraron las claves locales en supabase status.');
let old='';try{old=await readFile('.env','utf8')}catch(e){if(e.code!=='ENOENT')throw e}
const keep=old.split(/\r?\n/).filter(l=>!/^SUPABASE_(URL|PUBLISHABLE_KEY|SECRET_KEY)=/.test(l)).join('\n').trim();
await writeFile('.env',[keep,'SUPABASE_URL='+url,'SUPABASE_PUBLISHABLE_KEY='+key,'SUPABASE_SECRET_KEY='+secret].filter(Boolean).join('\n')+'\n',{mode:0o600});
console.log('Conexión local configurada. Ejecuta npm run seed.');
