import {listingStatus,$,state,plans,extras,esc,btn,tg,select,input,form,modal,toast,when,rpc,checked} from './ui.js';
import {withUrls} from './account.js';
let ch=null,queued=false,filters={role:'Todos',plan:'Todos',status:'Todos'},accounts=[],reports=[],logs=[];
const labels={name:'Nombre',city:'Ciudad',specialty:'Especialidad',bio:'Biografía',contact:'Telegram'};
async function allRows(table){let rows=[];for(let start=0;;start+=500){const batch=await checked(state.db.from(table).select('*').order('created_at',{ascending:false}).order('id').range(start,start+499));rows.push(...batch);if(batch.length<500)return rows}}
function filterField(t,k,opts){return select(t,k,['Todos',...opts],filters[k])}
let appeals=[],section='inicio',expiry=false,pending=false;
const byId=id=>accounts.find(p=>p.id===id);
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const expiring=p=>Date.parse(p.expires_at)>Date.now()&&Date.parse(p.expires_at)<=Date.now()+7*86400000;
function table(){
 const needle=norm(filters.search);
 const rows=accounts.filter(p=>(!needle||[p.name,p.email,p.id].some(v=>norm(v).includes(needle)))&&(!expiry||expiring(p))&&(!pending||p.requested_plan)&&(filters.role==='Todos'||filters.role===p.role)&&(filters.plan==='Todos'||filters.plan===(p.plan||'Sin plan'))&&(filters.status==='Todos'||filters.status===p.status));
 return `<small>${rows.length} cuentas</small>${rows.map(p=>`<article class="ops-row"><div><strong>${esc(p.name)}</strong><p>${esc(p.email)}</p><small>${esc(p.role)} · ${esc(p.status)} · ${esc(p.plan||'Sin plan')}${p.requested_plan?' · Solicita '+esc(p.requested_plan):''}</small></div>${btn('Abrir ficha','adminAccount',p.id)}</article>`).join('')||'<p>Sin coincidencias.</p>'}`;
}
function auditValue(value){
 if(!value||typeof value!=='object')return esc(value||'—');
 return Object.entries(value).filter(([,v])=>v!==null&&v!==undefined&&(!Array.isArray(v)||v.length)).map(([k,v])=>`<span><b>${esc(k)}</b> ${esc(k==='vence'?when(v):Array.isArray(v)?v.join(', '):v)}</span>`).join(' · ');
}
function history(entries){return entries.map(l=>`<details><summary>${esc(l.action)} · ${esc(byId(l.target)?.name)} · ${when(l.created_at)}</summary><p>${esc(l.reason)}</p><small>${esc(byId(l.admin_id)?.email)}</small>${l.details?.antes!==undefined?`<p>Antes · ${auditValue(l.details.antes)}</p><p>Después · ${auditValue(l.details.después)}</p>`:''}</details>`).join('')||'<p>Sin antecedentes registrados.</p>';}
function inbox(openOnly){
 const groups=new Map();for(const r of reports){if(openOnly&&r.status==='resuelto')continue;if(!groups.has(r.target))groups.set(r.target,[]);groups.get(r.target).push(r);}
 return [...groups].map(([id,items])=>`<section class="box"><h3>${esc(byId(id)?.name)} · ${items.length} denuncia(s)</h3>${items.map(r=>`<article class="ops-row"><div><strong>${esc(r.reason)}</strong><p>${esc(r.description)}</p><small>Envió ${esc(byId(r.reporter)?.name)} · ${when(r.created_at)} · ${esc(r.status)} · ${esc(byId(r.assigned_to)?.name||'Sin asignar')} ${esc(r.outcome)}</small></div>${r.status==='resuelto'?'':r.assigned_to===state.user.id?btn('Resolver','adminReport',r.id):!r.assigned_to?btn('Me encargo','adminClaim',r.id):''}</article>`).join('')}</section>`).join('')||'<p>La bandeja está al día.</p>';
}
const sections={inicio:'Resumen',cuentas:'Cuentas',reportes:'Denuncias',apelaciones:'Apelaciones',registro:'Historial'};
const groupLinks=[
 ['Gestión',[['inicio','Resumen'],['cuentas','Cuentas y planes']]],
 ['Moderación',[['reportes','Denuncias'],['apelaciones','Apelaciones'],['registro','Historial de acciones']]]
];
const adminLink=(key,label)=>`<a href="#panel/${key}" ${section===key?'aria-current="page"':''}>${label}</a>`;
const filterLinks=(key,scope,openLabel)=>`<div class="ops-tabs"><a href="#panel/${key}" ${scope!=='todos'?'aria-current="page"':''}>${openLabel}</a><a href="#panel/${key}/todos" ${scope==='todos'?'aria-current="page"':''}>Todos los casos</a></div>`;
let accountRoute='';
async function adminPanel(){
 const [,key,scope]=location.hash.slice(1).split('/');
 section=Object.hasOwn(sections,key)?key:'inicio';
 if(section==='cuentas'&&accountRoute!==location.hash){
  expiry=scope==='vencen';pending=scope==='pendientes';filters={role:'Todos',plan:'Todos',status:'Todos'};
 }
 accountRoute=location.hash;
 if(state.me?.status!=='activa')return '<p>Acceso administrativo inactivo.</p>';
 if(state.adminSchemaReady===false)return '<section class="section"><h1>Centro de control</h1><p role="status">Supabase aún no tiene disponible la actualización de administración. Ejecuta Actualizar-Supabase.cmd en la carpeta de ELEVA y vuelve a entrar.</p></section>';
 [accounts,reports,logs,appeals]=await Promise.all(['accounts','reports','moderation_log','appeals'].map(allRows));
 let content='';
 if(section==='inicio'){
  const open=reports.filter(r=>r.status!=='resuelto');
  const tasks=[['cuentas/pendientes','Planes por activar',accounts.filter(p=>p.requested_plan).length],['reportes','Denuncias abiertas',open.length],['apelaciones','Apelaciones pendientes',appeals.filter(a=>!a.decision).length],['cuentas/vencen','Vencen en siete días',accounts.filter(expiring).length]];
  content=`<div class="ops-cards">${tasks.map(([path,label,count])=>`<a class="ops-count" href="#panel/${path}"><span>${label}</span><strong>${count}</strong><span class="ops-arrow" aria-hidden="true">↗</span></a>`).join('')}</div>
  <section class="ops-surface"><div class="heading"><h3>Denuncias recientes</h3><a class="model-web" href="#panel/reportes">Ver bandeja</a></div>${open.slice(0,4).map(r=>`<div class="ops-row"><div><strong>${esc(r.reason)}</strong><p>${esc(byId(r.target)?.name||'Perfil')} · ${esc(byId(r.assigned_to)?.name||'Sin asignar')}</p></div><small>${when(r.created_at)}</small></div>`).join('')||'<p class="sub">La bandeja está al día.</p>'}</section>`;
 }
 if(section==='cuentas')content=`<div id="adminfilters" class="filters">${input('Buscar nombre, correo o ID','search',filters.search||'','type="search"').replace('type="text"','')}${filterField('Rol','role',['cliente','creadora','admin'])}${filterField('Plan','plan',['Sin plan',...Object.keys(plans)])}${filterField('Estado','status',['activa','suspendida','bloqueada'])}<label class="check"><input type="checkbox" name="expiry" ${expiry?'checked':''}> Vence en siete días</label><label class="check"><input type="checkbox" name="pending" ${pending?'checked':''}> Solicitud de plan</label></div><div id="accounts">${table()}</div>`;
 if(section==='reportes')content=filterLinks('reportes',scope,'Abiertas')+inbox(scope!=='todos');
 if(section==='registro')content=history(logs);
 if(section==='apelaciones')content=filterLinks('apelaciones',scope,'Pendientes')+(appeals.filter(v=>scope==='todos'||!v.decision).map(v=>`<section class="box"><h3>${esc(byId(v.target)?.name)}</h3><p>${esc(v.message)}</p><small>${when(v.created_at)} · ${esc(v.decision||'Pendiente')}</small>${v.decision?`<p>${esc(v.response)}</p>`:btn('Revisar solicitud','adminAppeal',v.id)}</section>`).join('')||'<p>Sin solicitudes de revisión.</p>');
 return `<section class="section ops-page"><div class="heading"><div><div class="kicker">Administración</div><h1>Centro de control</h1></div>${btn('Mi acceso','adminCredentials')}</div><div class="private-layout"><nav class="panel-nav ops-nav" aria-label="Administración">${groupLinks.map(([label,links])=>`<div class="ops-nav-group"><small>${label}</small>${links.map(([k,v])=>adminLink(k,v)).join('')}</div>`).join('')}</nav><section class="stack ops-work"><h2>${sections[section]}</h2>${content}<small id="rtstatus" role="status"></small></section></div></section>`;
}
document.addEventListener('input',e=>{if(!e.target.closest('#adminfilters'))return;const f=e.target;if(f.name==='expiry')expiry=f.checked;else if(f.name==='pending')pending=f.checked;else filters[f.name]=f.value;$('#accounts').innerHTML=table()});
async function refreshAdmin(){if(location.hash.split('/')[0]!=='#panel'||state.me?.role!=='admin'||state.me.status!=='activa')return;const route=location.hash;try{const content=await adminPanel();if(location.hash===route&&state.me?.role==='admin'&&!$('#dialog').open&&!document.activeElement?.closest('#adminfilters')){$('#main').innerHTML=content;const el=$('#rtstatus');if(el)el.textContent='Cuentas sincronizadas'}}catch(e){toast(e.message)}}
function stopAdmin(){if(ch){state.db.removeChannel(ch);ch=null}}
function watchAdmin(){if(ch||!state.db||state.me?.status!=='activa')return;ch=state.db.channel('administracion');for(const table of ['accounts','reports','moderation_log','appeals'])ch.on('postgres_changes',{event:'*',schema:'public',table},()=>{if(!queued){queued=true;setTimeout(()=>{queued=false;refreshAdmin()},100)}});ch.subscribe(s=>{const el=$('#rtstatus');if(s==='SUBSCRIBED')refreshAdmin();if(el)el.textContent=s==='SUBSCRIBED'?'Actualizaciones en tiempo real activas':s==='CHANNEL_ERROR'?'Conexión en tiempo real interrumpida':s})}
const reason='<label>Motivo de la acción<textarea name="reason" minlength="3" maxlength="1000" required></textarea></label>';
async function adminAction(a,id){if(state.me?.role!=='admin'||state.me.status!=='activa')throw Error('Se requiere administración activa.');
 if(a==='adminClaim'){await rpc('handle_report',{ticket:id,action:'tomar'});await refreshAdmin();return}
 if(a==='adminAppeal'){const item=appeals.find(x=>x.id===id);modal('<h2>Revisar apelación</h2><p>'+esc(item.message)+'</p>'+form(a,select('Decisión','decision',['Mantener sanción','Levantar sanción'])+reason,'Registrar decisión',id));return}
 if(a==='adminCredentials'){modal('<h2>Cambiar mis credenciales</h2>'+form('adminCredentials',input('Correo de acceso','email',state.me.email,'required','email')+input('Nueva contraseña (opcional)','password','','minlength="10" maxlength="128" autocomplete="new-password"','password'),'Actualizar mi acceso'));return}
 if(a==='adminReport'){
  const r=reports.find(x=>x.id===id),media=await checked(state.db.from('media').select('id,kind,path').eq('owner_id',r.target)),signed=await withUrls(media);
  const choices=signed.map((m,i)=>`<label class="check"><input type="radio" name="media" value="${m.id}">${i+1} · ${esc(m.kind)} ${m.kind==='foto'?`<img class="case-thumb" src="${esc(m.url)}" alt="Foto para revisión">`:`<video controls src="${esc(m.url)}"></video>`}</label>`).join('');
  modal(`<h2>Resolver denuncia</h2><p>Perfil: ${esc(byId(r.target)?.name)} · Envió: ${esc(byId(r.reporter)?.name)}</p><p>${esc(r.reason)} · ${esc(r.description)}</p>${form(a,select('Resultado','outcome',['descartar','advertir','retirar','suspender','bloquear'])+'<div data-case-media hidden>'+choices+'</div><label data-days hidden>Días de suspensión<input name="days" type="number" min="1" max="365" value="7"></label>'+reason,'Confirmar resolución',id)}`);
  const choice=$('#body select');choice.onchange=()=>{$('[data-case-media]').hidden=choice.value!=='retirar';$('[data-days]').hidden=choice.value!=='suspender'};return}
 const p=accounts.find(x=>x.id===id);if(!p)throw Error('Cuenta no encontrada.');
 if(a==='adminAccount'){const media=p.role==='creadora'?await withUrls(await checked(state.db.from('media').select('*').eq('owner_id',id).order('created_at'))):[];
 modal(`<div class="kicker">${esc(p.role)} · ${esc(p.status)}</div><h2>${esc(p.name)}</h2><p>${esc(p.email)} · ID ${esc(p.id)}</p>${media.some(m=>m.kind==='foto')?`<img class="case-thumb" alt="Foto del perfil" src="${esc((media.find(m=>m.id===p.directory_cover)||media.find(m=>m.kind==='foto')).url)}">`:''}${state.profiles.some(x=>x.id===p.id)?`<a href="#perfil/${p.id}">Ver perfil público</a>`:''}${p.role==='creadora'?listingStatus(p,media).html:''}<p>Identidad: ${esc(p.verification)} · ${esc(p.plan||'Sin plan')}<br>Inicio ${when(p.starts_at)} · vence ${when(p.expires_at)}</p><div class="row">${p.role==='creadora'?btn('Plan y extras','adminPlan',id)+btn('Verificación','adminVerify',id):''}${p.role!=='admin'?btn('Estado de cuenta','adminStatus',id):''}${btn('Moderar texto','adminText',id)}</div><details><summary>Antecedentes de la cuenta</summary>${history(logs.filter(x=>x.target===id))}</details><h3>Contenido</h3>${Object.entries(labels).map(([k,l])=>`<p><b>${l}:</b> ${esc(p[k])}</p>`).join('')}${media.map(m=>`<div class="box">${m.kind==='foto'?`<img src="${esc(m.url)}" alt="Foto para revisión">`:`<video controls src="${esc(m.url)}"></video>`}${form('adminMedia',`<input type="hidden" name="media" value="${m.id}"><input type="hidden" name="path" value="${esc(m.path)}">`+reason,'Retirar '+m.kind,id)}</div>`).join('')}`);return}
 let fields='',title='';
 if(a==='adminPlan'){title='Administrar plan';fields=select('Acción','task',['asignar','renovar','quitar'])+select('Plan semanal','plan',Object.keys(plans),p.requested_plan||p.plan)+input('Referencia única del pago','payment','','maxlength="120"')+'<output data-expiry></output>'+Object.keys(extras).map(x=>`<label class="check"><input type="checkbox" name="extras" value="${esc(x)}" ${p.extras.includes(x)?'checked':''}>${x} · S/ ${extras[x]}</label>`).join('')}
 if(a==='adminVerify'){title='Verificación por Telegram';fields=select('Resultado','task',['verificada','rechazada'])}
 if(a==='adminStatus'){title='Estado de cuenta';fields=select('Nuevo estado','task',['activa','suspendida','bloqueada'],p.status)+'<label data-days>Días de suspensión<input type="number" name="days" min="1" max="365" value="7"></label><output data-expiry></output>'}
 if(a==='adminText'){title='Moderar texto';fields=`<label>Campo<select name="field">${Object.entries(labels).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><label>Texto nuevo (vacío para retirar)<textarea name="value" maxlength="900">${esc(p.name)}</textarea></label>`}
 modal(`<h2>${title}</h2><p>${esc(p.name)}</p>${form(a,fields+reason,'Guardar acción',id)}`);if(a==='adminPlan'||a==='adminStatus'){
 const f=$('#body form');const preview=()=>{const task=f.elements.task.value,paid=a==='adminPlan'&&task!=='quitar';if(f.elements.payment){f.elements.payment.required=paid;f.elements.payment.disabled=!paid}
 if(f.elements.days)f.querySelector('[data-days]').hidden=task!=='suspendida';
 const base=paid?Math.max(Date.now(),Date.parse(p.expires_at)||0):Date.now(),days=paid?7:Number(f.elements.days?.value||0);
 f.querySelector('[data-expiry]').textContent=paid?'S/ '+plans[f.elements.plan.value][0]+' · Nuevo vencimiento aproximado: '+when(base+days*86400000):task==='suspendida'?'Se reactivará el '+when(base+days*86400000):task==='bloqueada'?'Bloqueo indefinido':'';
 };f.oninput=preview;preview();}
 if(a==='adminText')$('#body select').onchange=e=>$('#body textarea[name=value]').value=p[e.target.value]||''
}
async function adminSubmit(f){const data=new FormData(f),b=Object.fromEntries(data),a=f.dataset.form;let target=f.dataset.id,task=b.task,payload={};if(a==='adminCredentials'){const updates={};if(b.email!==state.me.email)updates.email=b.email;if(b.password)updates.password=b.password;if(!Object.keys(updates).length)throw Error('Introduce una nueva contraseña o correo.');await checked(state.db.auth.updateUser(updates));toast('Cambio solicitado. Si cambiaste el correo, revisa los mensajes de confirmación en tu correo.');return}
 if(a==='adminReport'){if(b.outcome==='retirar'&&!b.media)throw Error('Selecciona el contenido a retirar');await rpc('handle_report',{ticket:target,action:b.outcome,note:b.reason,media_id:b.media||null,days:Number(b.days||7)});return}
 if(a==='adminAppeal'){await rpc('review_appeal',{ticket:target,accept:b.decision==='Levantar sanción',note:b.reason});return}
 if(a==='adminStatus')payload={days:Number(b.days||7)};
 if(a==='adminMedia'){task='retirar medio';payload={id:b.media}}
 if(a==='adminPlan')payload={plan:b.plan,extras:data.getAll('extras'),...(task==='quitar'?{}:{payment:b.payment})};
 if(a==='adminText'){task='editar texto';payload={field:b.field,value:b.value}}
 await rpc('admin_change',{target,task,reason:b.reason,payload});if(a==='adminMedia')await checked(state.db.storage.from('portafolios').remove([b.path]));toast('Acción guardada en el registro.')
}
export {adminPanel,adminAction,adminSubmit,watchAdmin,stopAdmin};
