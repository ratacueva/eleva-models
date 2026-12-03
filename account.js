import {syncModelPresence,endModelPresence} from './presence.js';
import {syncNotices} from './notices.js';
import {syncSupport} from './support-client.js';
import {welcome,blockedPanel,creatorTools} from './studio.js';
import {previews} from './preview.js';
import {modelInfoFields,listingStatus,$,esc,state,plans,btn,tg,link,select,input,form,modal,toast,checked,rpc,when} from './ui.js';
import {render} from './app.js';
let channel=null, refreshTimer;
function need(){if(!state.db)throw Error('Las cuentas están disponibles en la versión conectada de ELEVA.');if(!state.user){auth(false);return false}if(state.me?.status!=='activa')throw Error('Tu cuenta está '+(state.me?.status||'pendiente')+'.');return true}
async function connect(){const config=await (await fetch('/config.json')).json();if(!config.key)return;
 await new Promise((yes,no)=>{const s=document.createElement('script');s.src='/vendor/supabase.js';s.onload=yes;s.onerror=()=>no(Error('Ejecuta npm install para cargar el cliente local.'));document.head.append(s)});
 state.db=window.supabase.createClient(config.url,config.key);
 state.db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){syncModelPresence(null);syncNotices(null);syncSupport(null)}if(['SIGNED_OUT','SIGNED_IN','USER_UPDATED'].includes(event)){clearTimeout(refreshTimer);refreshTimer=setTimeout(async()=>{try{await reload();if(!$('#dialog').open)await render()}catch(e){toast(e.message)}},150)}});
}
async function withUrls(items){if(!items.length)return [];const data=await checked(state.db.storage.from('portafolios').createSignedUrls(items.map(x=>x.path),600));return items.map((x,i)=>({...x,url:data[i]?.signedUrl||''}))}
async function reload(){if(!state.db)return;const {data,error}=await state.db.auth.getSession();if(error)throw error;state.user=data.session?.user||null;state.adminSchemaReady=true;
 if(state.user){
  const claim=await state.db.rpc('claim_admin_seat');
  if(claim.error?.code==='PGRST202')state.adminSchemaReady=false;
  else if(claim.error)throw Error(claim.error.message);
 }
 state.me=state.user?await checked(state.db.from('accounts').select('*').eq('id',state.user.id).single()):null;
 syncModelPresence(state.me);
 const rows=await rpc('directory_discovery');const media=await withUrls(rows.flatMap(x=>[...x.gallery,...x.stories]));const map=new Map(media.map(m=>[m.path,m]));state.profiles=rows.length?rows.map(p=>({...p,gallery:p.gallery.map(x=>map.get(x.path)),stories:p.stories.map(x=>map.get(x.path)),cover:map.get((p.gallery.find(m=>m.id===p.directory_cover)||p.gallery[0]).path).url})):previews;state.preview=rows.length===0;
 state.favs=new Set(state.user?(await checked(state.db.from('favorites').select('target'))).map(x=>x.target):[]);
 if(channel?.user!==state.user?.id){if(channel)await state.db.removeChannel(channel.ch);channel=null;if(state.user){const ch=state.db.channel('mi-cuenta-'+state.user.id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'accounts',filter:'id=eq.'+state.user.id},async()=>{try{await reload();if(!$('#dialog').open)await render()}catch(e){toast(e.message)}}).subscribe();channel={user:state.user.id,ch}}}
}
function auth(register){modal(`<h2>${register?'Crea tu cuenta':'Iniciar sesión'}</h2>${!state.db?'<p class="sub">Estás en la vista de muestra. Las cuentas se habilitan al conectar ELEVA con Supabase.</p>':''}${form(register?'register':'login',input('Correo electrónico','email','','required autocomplete="email"','email')+input('Contraseña','password','',register?'required minlength="10" maxlength="128" autocomplete="new-password"':'required autocomplete="current-password"','password')+(register?input('Nombre o nombre artístico','name','','required maxlength="100"')+'<label>Tipo de cuenta<select name="role"><option value="cliente">Cliente</option><option value="creadora">Modelo</option></select></label>'+'<label class="check"><input type="checkbox" name="adult" required>Declaro que tengo 18 años o más.</label><a class="model-web" href="/terminos-y-condiciones.html" target="_blank" rel="noopener">Leer términos y condiciones (abre otra pestaña)</a>':''),register?'Registrarme':'Entrar')}${btn(register?'Ya tengo cuenta':'Crear una cuenta',register?'login':'register')}`)}
async function accountAction(a,id){
 if(a==='register'||a==='login'){auth(a==='register');return}
 if(a==='adminEmailProof'){if(state.adminSchemaReady===false)throw Error('Supabase aún no tiene disponible la actualización de administración. Ejecuta Actualizar-Supabase.cmd en la carpeta de ELEVA y vuelve a entrar.');if(!state.user)throw Error('Inicia sesión primero');await checked(state.db.auth.signInWithOtp({email:state.user.email,options:{shouldCreateUser:false,emailRedirectTo:location.origin+'/'}}));toast('Abre el enlace enviado a tu correo en este navegador.');return}
 if(a==='logout'){await endModelPresence();try{await checked(state.db.auth.signOut())}catch(error){syncModelPresence(state.me);throw error}location.hash='inicio';await reload();await render();return}
 if(!need())return;
 if(a==='favorite'){if(state.profiles.some(p=>p.id===id&&p.demo)){toast('Los favoritos están disponibles en perfiles publicados.');return}if(id===state.user.id)throw Error('Elige el perfil de otra creadora.');const q=state.db.from('favorites');await checked(state.favs.has(id)?q.delete().eq('user_id',state.user.id).eq('target',id):q.insert({target:id}));await reload();const y=scrollY;await render();scrollTo(0,y);return}
 const p=state.me;
 if(a==='edit'){modal(`<h2>Editar perfil</h2>${form('edit',input('Nombre artístico','name',p.name,'required maxlength="100"')+input('Ciudad actual','city',p.city,'required maxlength="90" placeholder="Ej. Lima"')+(Object.hasOwn(p,'profile_services')?modelInfoFields(p):'<p role="status">Ejecuta Actualizar-Supabase.cmd para habilitar los nuevos datos del perfil.</p>')+input('Especialidad','specialty',p.specialty,'maxlength="90"')+`<label>Biografía<textarea name="bio" maxlength="900">${esc(p.bio)}</textarea></label>`+input('Enlace web','website',p.website||'','maxlength="2048" placeholder="https://…"','url')+input('Telegram de contacto (sin @)','contact',p.contact,'pattern="[A-Za-z0-9_]{5,32}"'),'Guardar perfil')}`);return}
 if(['foto','historia','replace'].includes(a)){modal(`<h2>${a==='historia'?'Publicar historia':a==='replace'?'Cambiar foto':'Añadir foto'}</h2>${form(a,`<label>Archivo ${a==='historia'?'MP4 o WebM de 15–30 segundos':'JPG, PNG o WebP'}<input name="file" type="file" required accept="${a==='historia'?'video/mp4,video/webm':'image/jpeg,image/png,image/webp'}"></label>`,'Guardar',id)}`);return}
 if(a==='banner'){await rpc('set_profile_banner',{photo:id});await reload();await render();toast('Banner actualizado.');return}
 if(a==='remove'){modal(`<h2>¿Retirar este archivo?</h2>${form('remove','','Retirar del perfil',id)}`);return}
 if(['verificar','activar','pausar','subir'].includes(a)){await rpc('creator_update',{task:a});await reload();await render();toast(a==='verificar'?'Solicitud registrada. Coordina la revisión por Telegram.':'Anuncio actualizado.')}
}
async function accountPanel(requested='resumen'){
 const p=state.me;if(!p)return '<h2>Mi panel</h2>'+btn('Iniciar sesión','login');
 if(state.adminSchemaReady===false&&p.status!=='activa')return `<h2>Cuenta ${esc(p.status)}</h2><p>${esc(p.last_reason)}</p>`;
 if(p.status!=='activa'){
 const list=await checked(state.db.from('appeals').select('sanction,message,decision,response').eq('target',p.id).order('created_at',{ascending:false}));
 const current=list.find(x=>x.sanction===p.sanction_id);
 return `<section class="section"><h1>Cuenta ${esc(p.status)}</h1><p>${esc(p.sanction_reason||p.last_reason)}</p><p>${p.suspended_until?'Reactivación: '+when(p.suspended_until):'Duración indefinida'}</p>${current?`<div class="box"><h3>Tu solicitud de revisión</h3><p>${esc(current.decision||'Pendiente')} · ${esc(current.response)}</p></div>`:form('appeal','<label>¿Qué debería revisar el equipo?<textarea name="message" minlength="3" maxlength="1000" required></textarea></label>','Solicitar revisión')}${tg()}</section>`;
 }
 const creator=p.role==='creadora';
 const sections=creator?{resumen:'Resumen',publicaciones:'Publicaciones',historias:'Historias',borradores:'Borradores',disponibilidad:'Disponibilidad',membresia:'Membresía',estadisticas:'Estadísticas',privacidad:'Privacidad'}:{resumen:'Resumen',privacidad:'Privacidad'};
 const tab=Object.hasOwn(sections,requested)?requested:'resumen';
 let body='';
 if(tab==='privacidad')body=(await blockedPanel())+(state.adminSchemaReady===false?'<p role="status">Supabase aún no tiene disponible la actualización de administración. Ejecuta Actualizar-Supabase.cmd en la carpeta de ELEVA y vuelve a entrar.</p>':btn('Verificar acceso administrativo por correo','adminEmailProof'));
 else if(tab==='estadisticas'&&state.adminSchemaReady===false)body='<p>Las estadísticas por periodo estarán disponibles después de actualizar Supabase.</p>';
 else if(!creator)body=welcome(p)+link('Abrir mis favoritos','favoritos');
 else if(tab==='borradores'||tab==='disponibilidad')body=await creatorTools(p,[],tab);
 else{
  const rows=await checked(state.db.from('media').select('*').eq('owner_id',p.id).order('created_at'));
  const {ready,visible,html:listing}=listingStatus(p,rows);

  if(tab==='resumen')body=welcome(p)+`<div class="box"><h3>Mi anuncio</h3>${listing}<p>Plan: ${esc(p.plan||'Sin plan')} · inicio ${when(p.starts_at)} · vence ${when(p.expires_at)}</p>${p.last_reason?`<p>Última revisión: ${esc(p.last_reason)}</p>`:''}<div class="row">${btn('Editar perfil','edit')}${visible?btn('Pausar','pausar'):ready?btn('Activar anuncio','activar', '', 'gold'):''}${rows.some(m=>m.kind==='foto')?'':btn('Añadir foto','foto')}${visible?btn('Subir al inicio','subir'):''}${!['verificada','en revisión'].includes(p.verification)?btn('Solicitar verificación','verificar'):''}</div>${visible?link('Ver mi perfil publicado','perfil/'+p.id):tg()}</div>`;
  else{
   const items=rows.filter(x=>tab==='historias'?x.kind==='historia'&&new Date(x.ends_at)>Date.now():x.kind==='foto');
   const media=tab==='membresia'?items:await withUrls(items),photos=media.filter(x=>x.kind==='foto');
   if(tab==='publicaciones')body=`<div class="box"><h3>Galería · ${photos.length}/${plans[p.plan||'Básico'][1]}</h3><div class="gallery">${photos.map(x=>`<div><img src="${esc(x.url)}" alt="Foto de galería">${btn(p.banner_photo===x.id?'Banner actual':'Usar como banner','banner',x.id)}${btn(p.directory_cover===x.id?'Quitar portada':'Usar como portada','cover',p.directory_cover===x.id?'':x.id)}${btn(p.pinned_photo===x.id?'Desfijar':'Fijar al inicio','pin',p.pinned_photo===x.id?'':x.id)}${btn('Cambiar','replace',x.id)}${btn('Retirar','remove',x.id)}</div>`).join('')}</div>${btn('Añadir foto','foto')}</div>`;
   else if(tab==='historias')body=`<div class="box"><h3>Historias</h3><p>Hasta 4 al día. Visibles ${plans[p.plan||'Básico'][2]} horas con tu plan.</p>${media.filter(x=>x.kind==='historia').map(x=>`<div><video controls src="${esc(x.url)}"></video>${btn('Retirar','remove',x.id)}</div>`).join('')}${btn('Publicar historia','historia')}</div>`;
   else body=await creatorTools(p,photos,tab);
   if(tab==='estadisticas'){const stats=await rpc('my_stats');body+=`<p>${stats.visits} visitas · ${stats.contacts} contactos históricos</p>`;}
  }
 }
 return `<section class="section"><div class="kicker">Mi panel · ${creator?'Modelo':'Cliente'}</div><h1>${esc(p.name)}</h1>${p.last_reason?`<details><summary>Último aviso de administración</summary><p>${esc(p.last_reason)}</p></details>`:""}<div class="private-layout"><nav aria-label="Secciones del panel" class="panel-nav">${Object.entries(sections).map(([k,v])=>`<a href="#panel/${k}" ${k===tab?'aria-current="page"':''}>${v}</a>`).join('')}</nav><section class="stack"><h2>${sections[tab]}</h2>${body}</section></div></section>`;
}
async function picture(file){const bmp=await createImageBitmap(file);const max=state.me.extras.includes('Fotos HD')&&new Date(state.me.expires_at)>Date.now()?3000:1600;const ratio=Math.min(1,max/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bmp.width*ratio));c.height=Math.max(1,Math.round(bmp.height*ratio));c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close();return new Promise((yes,no)=>c.toBlob(x=>x?yes(x):no(Error('No se pudo leer la imagen.')),'image/jpeg',.92))}
async function videoSeconds(file){const u=URL.createObjectURL(file);try{return await new Promise((yes,no)=>{const v=document.createElement('video');v.onloadedmetadata=()=>yes(v.duration);v.onerror=()=>no(Error('Video incompatible.'));v.src=u})}finally{URL.revokeObjectURL(u)}}
async function accountSubmit(f){const b=Object.fromEntries(new FormData(f)),a=f.dataset.form,id=f.dataset.id;if(a==='report'&&state.preview&&state.profiles.some(p=>p.id===id&&p.demo)){toast('Denuncia de muestra completada.');return}if(!state.db)throw Error('Esta vista de muestra requiere una conexión con Supabase para guardar cambios.');
 if(a==='register'){const data=await checked(state.db.auth.signUp({email:b.email,password:b.password,options:{data:{name:b.name,role:b.role,adult:b.adult==='on'}}}));if(!data.session){toast('Revisa tu correo para confirmar el registro.');return}location.hash='panel';return}
 if(a==='login'){await checked(state.db.auth.signInWithPassword({email:b.email,password:b.password}));location.hash='panel';return}
 if(a==='appeal'){await rpc('open_appeal',{message:b.message});return}
 if(!need())return;
 if(a==='requestPlan'){await rpc('request_membership',{chosen:b.plan});toast('Solicitud enviada a administración.');return}
 if(a==='report'){await checked(state.db.from('reports').insert({target:id,reason:b.reason,description:b.description.trim()}));toast('Reporte enviado.');return}
 if(a==='edit'){if(f.elements.namedItem('profile_gender'))b.profile_services=new FormData(f).getAll('profile_services');await rpc('edit_profile_details',{payload:b});return}
 if(a==='addSlot'){await checked(state.db.from('open_slots').insert({day:b.day,period:b.period,urgent:b.urgent==='on'}));return}
 if(a==='blockAccount'){await checked(state.db.from('account_blocks').insert({target:id}));toast('Cuenta bloqueada.');return}
 const bucket=state.db.storage.from('portafolios');let old;if(a==='remove'||a==='replace'){old=(await checked(state.db.from('media').select('path').eq('id',id).single())).path}
 if(a==='remove'){await rpc('creator_update',{task:'retirar',payload:{id}});await checked(bucket.remove([old]));return}
 if(['foto','draftUpload','replace','historia'].includes(a)){let file=b.file,seconds=0;if(a==='historia'){seconds=await videoSeconds(file);if(!Number.isFinite(seconds)||seconds<15||seconds>30||file.size>24*1024*1024)throw Error('Elige un video de 15–30 segundos y hasta 24 MB.')}else file=await picture(file);
 const ext=file.type==='video/webm'?'webm':file.type==='video/mp4'?'mp4':'jpg',path=state.user.id+'/'+crypto.randomUUID()+'.'+ext;await checked(bucket.upload(path,file,{contentType:file.type}));try{if(a==='draftUpload')await rpc('save_draft',{object_path:path});else await rpc('creator_update',{task:'media',payload:{path,kind:a==='historia'?'historia':'foto',seconds,replace:a==='replace'?id:null}})}catch(e){await bucket.remove([path]);throw e}if(old)await checked(bucket.remove([old]));toast('Archivo guardado.')}
}
export {connect,reload,accountPanel,accountAction,accountSubmit,withUrls};
