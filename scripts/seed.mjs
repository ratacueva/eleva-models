import {createClient} from '@supabase/supabase-js';
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const url=process.env.SUPABASE_URL;
if(!url||!['localhost','127.0.0.1'].includes(new URL(url).hostname))throw Error('Este seed solo admite Supabase local.');
const admin=createClient(url,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}}).auth.admin;
await mkdir('data',{recursive:true});
for(let i=1;i<=2;i++){
 const email=process.env['ADMIN_'+i+'_EMAIL']||'admin'+i+'@eleva.example';
 let existing;for(let page=1;!existing;page++){const {data,error}=await admin.listUsers({page,perPage:100});if(error)throw error;existing=data.users.find(u=>u.email===email||u.app_metadata?.eleva_seed_slot===i);if(data.users.length<100)break}
 if(existing){if(existing.app_metadata?.eleva_role!=='admin')throw Error('Correo ocupado por otra cuenta: '+email);console.log('Administrador existente: '+email);continue}
 const file='data/admin-'+i+'.local.json';let creds;
 try{creds=JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;creds={email,password:process.env['ADMIN_'+i+'_PASSWORD']||randomBytes(24).toString('base64url')};await writeFile(file,JSON.stringify(creds,null,2),{flag:'wx',mode:0o600})}
 if(creds.email!==email)throw Error('Revisa el correo en '+file);
 const {error}=await admin.createUser({...creds,email_confirm:true,app_metadata:{eleva_role:'admin',eleva_seed_slot:i},user_metadata:{adult:true,name:'Administración '+i}});if(error)throw error;console.log('Administrador creado. Acceso local en '+file)
}

