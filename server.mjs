import http from 'node:http';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
await mkdir(path.join(root, 'data'), {recursive:true});
const db = new DatabaseSync(path.join(root, 'data', 'eleva.sqlite'));
db.exec('CREATE TABLE IF NOT EXISTS profiles (handle TEXT PRIMARY KEY, secret TEXT, data TEXT); CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, handle TEXT)');
const plans = {Básico:[35,8,3,15,6],Estándar:[55,12,7,20,12],Premium:[90,15,9,35,24]};
const addons = {'Fotos HD':15,'Destacada':20,'Historia TOP':10};
const day = 86400000;
const today = () => new Date().toLocaleDateString('en-CA',{timeZone:'America/Lima'});
const select = db.prepare('SELECT * FROM profiles WHERE handle=?');
const save = p => db.prepare('UPDATE profiles SET data=? WHERE handle=?').run(JSON.stringify(p),p.handle);
function check(ok,message){if(!ok)throw Error(message)}
function clean(value,max=150){return String(value??'').trim().slice(0,max)}
function active(p){return p.until>Date.now() && p.verified && p.published}
function visible(p){return {name:p.name,handle:p.handle,city:p.city,country:p.country,tag:p.tag,bio:p.bio,gallery:p.gallery,verified:p.verified,plan:p.plan,featured:p.extras.includes('Destacada'),top:p.extras.includes('Historia TOP'),date:p.date,stories:p.stories.filter(s=>s.until>Date.now()),demo:p.demo,views:p.views,contacts:p.contacts,wa:p.wa,tg:p.tg,reviews:p.reviews,jobs:p.jobs}}
const examples=[['Valentina Ríos','valerios','Lima','Perú','Editorial'],['Amara Cruz','amaracruz','Bogotá','Colombia','Belleza'],['Nico Vidal','nicovidal','Madrid','España','Pasarela'],['Lucía Vega','luciavega','Lima','Perú','Street style'],['Alma Duarte','almaduarte','Montevideo','Uruguay','Editorial'],['Mateo León','mateoleon','Quito','Ecuador','Comercial']];
examples.forEach(([name,handle,city,country,tag],i)=>{
 if(select.get(handle))return;
 const photo='/assets/model-'+i+'.jpg';
 const p={name,handle,city,country,tag,bio:['Modelo de editorial y retrato. Me interesan los proyectos con una dirección de arte marcada y el trabajo en estudio.','Trabajo entre campañas de belleza y retrato de autor.','Pasarela, campañas de moda y nuevos formatos editoriales.','Moda urbana y fotografía en exteriores.','Editoriales de moda y campañas de diseño independiente.','Modelo comercial disponible para campañas y catálogos.'][i],gallery:[photo],verified:true,published:true,until:8640000000000000,plan:i%2?'Estándar':'Premium',extras:i<2?['Destacada']:[],date:Date.now()-i*day,stories:[],demo:true,views:0,contacts:0,jobs:[18,24,12,16,20,11][i],reviews:[],wa:'',tg:''};
 db.prepare('INSERT INTO profiles VALUES (?,?,?)').run(handle,'',JSON.stringify(p));
});
function session(req){const token=(req.headers.cookie||'').match(/(?:^|; )eleva=([a-f0-9]+)/)?.[1];return token&&db.prepare('SELECT handle FROM sessions WHERE token=?').get(token)?.handle}
function signIn(res,handle){const token=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES (?,?)').run(token,handle);res.setHeader('Set-Cookie','eleva='+token+'; HttpOnly; SameSite=Strict; Path=/')}
function media(v,type){check(typeof v==='string' && (type==='photo'?/^data:image\/(jpeg|png|webp);base64,/:/^data:video\/(mp4|webm);base64,/).test(v),'Formato de archivo no compatible.');check(v.length<24e6,'Archivo demasiado grande.');return v}
async function body(req){let chunks=[],len=0;for await(const c of req){len+=c.length;check(len<26e6,'El archivo supera el límite local.');chunks.push(c)}return JSON.parse(Buffer.concat(chunks).toString()||'{}')}
const server=http.createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
 try{
 const route=new URL(req.url,'http://localhost').pathname;
 if(!route.startsWith('/api/')){
   check(req.method==='GET','Método inválido.');
   const file=route==='/'?'index.html':route.slice(1);
   if(!/^(index\.html|app\.js|style\.css|assets\/model-[0-5]\.jpg)$/.test(file)){res.writeHead(404);return res.end()}
   const bytes=await readFile(path.join(root,file));res.writeHead(200,{'Content-Type':({'html':'text/html; charset=utf-8','css':'text/css','js':'text/javascript','jpg':'image/jpeg'})[file.split('.').pop()]});return res.end(bytes)
 }
 const me=session(req);
 if(route==='/api/state' && req.method==='GET'){
  const all=db.prepare('SELECT data FROM profiles').all().map(r=>JSON.parse(r.data));
  return send(200,{profiles:all.filter(active).sort((a,b)=>Number(b.extras.includes('Destacada'))-Number(a.extras.includes('Destacada'))||b.date-a.date).map(visible),me:all.find(p=>p.handle===me)??null,plans,addons})
 }
 check(req.method==='POST' && req.headers['content-type']?.startsWith('application/json'),'Solicitud inválida.');
 if(req.headers.origin)check(req.headers.origin==='http://'+req.headers.host,'Origen inválido.');
 const b=await body(req),action=route.slice(5);
 if(action==='register'||action==='login'){
  const h=clean(b.handle).toLowerCase();check(/^[a-z0-9_]{3,24}$/.test(h),'Usa de 3 a 24 letras, números o guiones bajos.');
  const pw=String(b.password??'');check(pw.length>=8 && pw.length<=128,'La contraseña debe tener entre 8 y 128 caracteres.');
  const row=select.get(h);
  if(action==='register'){
   check(!row,'Ese usuario ya existe.');check(clean(b.name)&&clean(b.city)&&clean(b.country),'Completa tus datos.');
   const salt=randomBytes(16).toString('hex');
   const p={handle:h,name:clean(b.name),city:clean(b.city),country:clean(b.country),tag:clean(b.tag)||'Editorial',bio:clean(b.bio,600),gallery:[],stories:[],usage:[],payments:[],verified:false,verification:'Pendiente de solicitud',published:false,until:0,plan:'Básico',extras:[],date:0,views:0,contacts:0,jobs:0,reviews:[],wa:'',tg:''};
   db.prepare('INSERT INTO profiles VALUES (?,?,?)').run(h,salt+':'+scryptSync(pw,salt,32).toString('hex'),JSON.stringify(p))
  }else{check(row?.secret,'Usuario o contraseña incorrectos.');const [s,k]=row.secret.split(':');check(timingSafeEqual(Buffer.from(k,'hex'),scryptSync(pw,s,32)),'Usuario o contraseña incorrectos.')}
  signIn(res,h);return send(200,{ok:true})
 }
 if(action==='logout'){const token=(req.headers.cookie||'').match(/eleva=([a-f0-9]+)/)?.[1];if(token)db.prepare('DELETE FROM sessions WHERE token=?').run(token);res.setHeader('Set-Cookie','eleva=; Max-Age=0; Path=/');return send(200,{ok:true})}
 if(['view','contact','review'].includes(action)){
  const row=select.get(clean(b.handle));check(row,'Perfil no disponible.');const p=JSON.parse(row.data);check(active(p),'Perfil pausado.');
  if(action==='review'){check(clean(b.text,300)&&[1,2,3,4,5].includes(+b.stars),'Completa tu reseña.');p.reviews.unshift({name:clean(b.name)||'Visitante',text:clean(b.text,300),stars:+b.stars})}
  else if(action==='view')p.views++;else p.contacts++;save(p);return send(200,{ok:true})
 }
 check(me,'Inicia sesión.');const p=JSON.parse(select.get(me).data);
 switch(action){
 case 'edit':check(clean(b.name)&&clean(b.city),'Completa nombre y ciudad.');check(!b.wa||/^\d{7,15}$/.test(b.wa),'WhatsApp debe incluir el código de país y solo dígitos.');check(!b.tg||/^\w{5,32}$/.test(b.tg),'Revisa tu usuario de Telegram.');Object.assign(p,{name:clean(b.name),city:clean(b.city),country:clean(b.country),bio:clean(b.bio,600),tag:clean(b.tag),wa:clean(b.wa),tg:clean(b.tg)});break;
 case 'verify':check(['DNI o pasaporte','Selfie con usuario','Videollamada'].includes(b.method),'Selecciona un método.');p.verification='Solicitud de prueba · '+b.method;break;
 case 'approve':check(p.verification.startsWith('Solicitud'),'Envía una solicitud primero.');p.verified=true;p.verification='Aprobada en prueba local';break;
 case 'pay':{check(Object.hasOwn(plans,b.plan)&&['Yape','Plin','Banco','PayPal'].includes(b.method),'Plan o método inválido.');const extras=[...new Set(b.extras??[])];check(extras.every(x=>Object.hasOwn(addons,x)),'Extra inválido.');check(p.gallery.length<=plans[b.plan][1],'Reduce la galería antes de cambiar a este plan.');p.plan=b.plan;p.extras=extras;p.until=Date.now()+7*day;p.payments.unshift({date:Date.now(),method:b.method,plan:b.plan,amount:plans[b.plan][0]+extras.reduce((s,x)=>s+addons[x],0)});break}
 case 'photo':{const limit=plans[p.plan][1];const replacement=Number.isInteger(b.index)&&b.index>=0&&b.index<p.gallery.length;check(replacement||p.gallery.length<limit,'Galería completa.');const photo=media(b.file,'photo');if(replacement)p.gallery[b.index]=photo;else p.gallery.push(photo);break}
 case 'remove':check(Number.isInteger(b.index)&&b.index>=0&&b.index<p.gallery.length,'Foto inválida.');p.gallery.splice(b.index,1);if(!p.gallery.length)p.published=false;break;
 case 'publish':if(!p.published||b.bump){check(p.verified&&p.until>Date.now()&&p.gallery.length,'Necesitas verificación, plan activo y una foto.');p.usage=p.usage.filter(x=>x.date===today());check(p.usage.length<plans[p.plan][4],'Alcanzaste tus subidas de hoy.');p.usage.push({date:today()});p.date=Date.now();p.published=true}else p.published=false;break;
 case 'story':check(p.verified&&p.until>Date.now(),'Activa tu plan y verifica tu perfil.');check(b.seconds>=15&&b.seconds<=30,'El video debe durar de 15 a 30 segundos.');p.stories=p.stories.filter(s=>s.until>Date.now()||s.day===today());check(p.stories.filter(s=>s.day===today()).length<4,'Alcanzaste las cuatro historias de hoy.');p.stories.push({file:media(b.file,'video'),day:today(),until:Date.now()+plans[p.plan][2]*3600000});break;
 default:throw Error('Acción desconocida.');
 }
 save(p);send(200,{ok:true})
 }catch(e){send(400,{error:e.message})}
});
const launchBrowser = process.argv.includes('--abrir');
server.listen(Number(process.env.PORT || (launchBrowser ? 0 : 4173)), '127.0.0.1', () => {
 const url = 'http://127.0.0.1:' + server.address().port;
 console.log('ELEVA.models  ' + url);
 if (launchBrowser && process.platform === 'win32') spawn('explorer.exe', [url], {windowsHide:true}).unref();
});
