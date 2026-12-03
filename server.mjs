import { supportRequest } from './support.mjs';
import { comments } from './comments.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root=path.dirname(fileURLToPath(import.meta.url));
const types={html:'text/html',js:'text/javascript',css:'text/css',jpg:'image/jpeg',woff2:'font/woff2'};
const files=new Set(['index.html','terminos-y-condiciones.html','terminos.css','style.css','theme.js','app.js','account.js','presence.js','admin.js','ui.js','preview.js','profile.js','social.js','discovery.js','studio.js','stories.js','community.js','notices.js','support-client.js','asistencia.css']);
const server=http.createServer(async(req,res)=>{
 try {
  let name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(name==='api/support'){await supportRequest(req,res);return}
  if(name==='api/comments'){await comments(req,res);return}
  if(name==='config.json'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({url:process.env.SUPABASE_URL||'http://127.0.0.1:54321',key:process.env.SUPABASE_PUBLISHABLE_KEY||''}));return}
  if(name==='vendor/supabase.js')name='node_modules/@supabase/supabase-js/dist/umd/supabase.js';
  else if(!files.has(name)&&!/^assets\/model-[0-5]\.jpg$/.test(name)&&!/^fonts\/(inter-latin-400-normal|playfair-display-latin-500-normal)\.woff2$/.test(name)){res.writeHead(404);res.end();return}
  if(name.startsWith('fonts/'))name='node_modules/@fontsource/'+(name.includes('inter')?'inter':'playfair-display')+'/files/'+name.slice(6);
  const bytes=await readFile(path.join(root,name));res.writeHead(200,{'Content-Type':types[name.split('.').pop()]||'application/octet-stream','Cache-Control':'no-cache'});res.end(bytes)
 }catch{res.writeHead(404);res.end()}
});
const open=process.argv.includes('--abrir');
const host = '127.0.0.1';
const preferredPort = Number(process.env.PORT || 4174);
let usingFallback = false;
server.on('error', error => {
 if (error.code === 'EADDRINUSE' && !usingFallback) {
  usingFallback = true;
  console.log('El puerto ' + preferredPort + ' está ocupado. Buscando uno libre…');
  server.listen(0, host);
  return;
 }
 console.error('No se pudo iniciar ELEVA.models:', error.message);
 process.exitCode = 1;
});
server.once('listening', () => {
 const url = 'http://' + host + ':' + server.address().port;
 console.log('ELEVA.models · ' + url);
 if (open && process.platform === 'win32') spawn('explorer.exe', [url], {windowsHide:true}).unref();
});
server.listen(preferredPort, host);
