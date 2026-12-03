import {state,esc,btn,link,plans,form,modal,close,toast,checked,rpc,when} from './ui.js';
import {limaDay} from './discovery.js';
import {profileView} from './profile.js';
import {reload,withUrls} from './account.js';
import {render} from './app.js';

const onboardingKey=()=> 'eleva-welcome-'+state.user.id;
export function welcome(p){
 if(localStorage.getItem(onboardingKey()))return btn('Ver guía de inicio','welcomeShow');
 const steps=p.role==='creadora'?
  [btn('Completar mi perfil','edit'),btn('Añadir mi primera foto','foto'),btn('Comparar planes','planCompare')]:
  [link('Explorar portafolios','directorio'),link('Abrir mis favoritos','favoritos'),link('Ver a quién sigo','siguiendo')];
 return `<aside class="box getting-started"><h3>${p.role==='creadora'?'Tu primer portafolio':'Prepara tu primera selección'}</h3><ol>${steps.map(x=>'<li>'+x+'</li>').join('')}</ol>${btn('Terminar recorrido','welcomeDone')}</aside>`;
}
export async function blockedPanel(){
 const list=await rpc('block_list');
 return `<details class="box"><summary>Cuentas bloqueadas (${list.length})</summary>${list.map(x=>`<p>${esc(x.name)} ${btn('Desbloquear','unblockAccount',x.id)}</p>`).join('')||'<p>Ninguna cuenta bloqueada.</p>'}</details>`;
}
async function slots(){
 return checked(state.db.from('open_slots').select('day,period,urgent').eq('owner_id',state.user.id).gte('day',limaDay()).order('day'));
}
export async function draftShelf(){
 const rows=await checked(state.db.from('photo_drafts').select('id,path').eq('owner_id',state.user.id).order('created_at'));
 const drafts=await withUrls(rows);
 return `<section class="box"><h3>Borradores privados</h3>${btn('Preparar una foto','draftUpload')}<div class="gallery">${drafts.map(d=>`<div><img src="${esc(d.url)}" alt="Borrador privado">${btn('Publicar foto','draftPublish',d.id)}${btn('Descartar','draftDelete',d.id)}</div>`).join('')}</div></section>`;
}
let statPeriod='7',statSort='opens';
async function analytics(photos){
 const data=await rpc('creator_analytics',{period:statPeriod}),days=data.days||[];
 const visits=days.reduce((n,d)=>n+d.visits,0),contacts=days.reduce((n,d)=>n+d.contacts,0),delta=visits-data.previous,max=Math.max(1,...days.map(d=>d.visits));
 const points=days.map((d,i)=>[6+i*288/Math.max(1,days.length-1),84-d.visits*72/max].join(',')).join(' ');
 const ranked=[...data.photos].sort((a,b)=>b[statSort]-a[statSort]||a.id.localeCompare(b.id));
 const selector=(choices,selected,action)=>choices.map(([k,label])=>btn(label,action,k).replace('type="button"',`aria-pressed="${selected===k}" type="button"`)).join('');
 return `<section class="box analytics"><div class="heading"><h3>Actividad de tu perfil</h3><div class="row">${selector([['7','7 días'],['30','30 días'],['mes','Este mes']],statPeriod,'statsPeriod')}</div></div>
 <div class="metric-grid">${[['Visitas al perfil',visits],['Clics en Contactar',contacts],['Porcentaje de contacto',(visits?Math.round(contacts/visits*100):0)+'%']].map(([t,n])=>`<div class="metric"><small>${t}</small><strong>${n}</strong></div>`).join('')}</div>
 <p class="period-delta">${delta>=0?'+':''}${delta} visitas frente a los ${days.length} días anteriores.</p>
 <h4>Visitas por día</h4><svg class="trend" viewBox="0 0 300 96" role="img" aria-label="Tendencia diaria de visitas"><path d="M6 84H294" fill="none" stroke="currentColor" opacity=".25"/><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>
 <small>${esc(days[0]?.day)} — ${esc(days.at(-1)?.day)} · Hora de Perú</small>
 <details><summary>Ver cifras diarias</summary>${days.map(d=>`<p>${esc(d.day)} · ${d.visits} visitas · ${d.contacts} pulsaron Contactar</p>`).join('')}</details>
 ${visits?'':`<p>Verás datos cuando alguien abra tu perfil publicado. Cada visita cuenta una vez.</p>${btn('Ver mi perfil público','ownPreview')}`}</section>
 <section class="box"><h3>Ranking de publicaciones</h3><div class="row">${selector([['opens','Aperturas'],['likes','Me gusta'],['saves','Guardados']],statSort,'statsSort')}</div>${ranked.map((r,i)=>{const p=photos.find(x=>x.id===r.id);return p?`<article class="ops-row"><img class="case-thumb" src="${esc(p.url)}" alt="Foto en posición ${i+1}"><div><strong>Puesto ${i+1}</strong><p>${r.opens} aperturas · ${r.likes} me gusta · ${r.saves} guardados</p></div>${btn('Usar como portada','cover',p.id)}</article>`:''}).join('')||'<p>Añade tu primera foto para medir su rendimiento.</p>'}<small>Los «Me gusta» y los guardados cuentan las reacciones del periodo que siguen activas.</small></section>`;
}
export async function creatorTools(p,photos,tab){
 if(tab==='borradores')return draftShelf();
 if(tab==='disponibilidad'){const days=await slots();return `<section class="box"><h3>Mi disponibilidad</h3>${form('addSlot',`<label>Fecha en Perú<input name="day" type="date" min="${limaDay()}" required></label><label>Franja<select name="period">${['Día completo','Mañana','Tarde','Noche'].map(t=>'<option>'+t+'</option>').join('')}</select></label><label class="check"><input type="checkbox" name="urgent">⚡ Anunciar cupo de última hora</label>`,'Añadir disponibilidad')}
 ${days.map(d=>`<p>${d.urgent?'⚡ ':''}${esc(d.day)} · ${esc(d.period)} ${btn('Retirar','removeSlot',d.day+'|'+d.period)}</p>`).join('')}</section>`;}
 if(tab==='estadisticas')return analytics(photos);
 const limit=plans[p.plan||'Básico'][1];
 return `<section class="box"><h3>Mi portafolio</h3><p>Usaste ${photos.length} de ${limit} fotos</p><progress aria-label="Fotos utilizadas" value="${photos.length}" max="${limit}"></progress><div class="row">${btn('Vista previa pública','ownPreview')}${btn('Comparar planes','planCompare')}${p.expires_at&&Date.parse(p.expires_at)>Date.now()?btn('Recordarme el vencimiento','expiryReminder'):''}</div><small>Vencimiento en Perú · ${when(p.expires_at)}</small></section>`;
}
function reminder(){
 const end=new Date(state.me.expires_at);
 const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const file=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ELEVA//Planes//ES','BEGIN:VEVENT','UID:'+state.user.id+'-'+end.getTime()+'@eleva','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(end),'SUMMARY:Vence tu membresía ELEVA','BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:Tu plan vence mañana','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
 const url=URL.createObjectURL(new Blob([file],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='recordatorio-eleva.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Abre el archivo en tu calendario para activar el aviso.');
}
export const studioActions=['statsPeriod','statsSort','welcomeDone','welcomeShow','ownPreview','planCompare','expiryReminder','cover','pin','draftUpload','draftPublish','draftDelete','removeSlot','blockAccount','unblockAccount'];
export async function studioAction(a,id){
 const p=state.me;
 switch(a){
 case 'statsPeriod':statPeriod=id;await render();return;
 case 'statsSort':statSort=id;await render();return;
 case 'welcomeDone':localStorage.setItem(onboardingKey(),'yes');break;
 case 'welcomeShow':localStorage.removeItem(onboardingKey());break;
 case 'expiryReminder':reminder();return;
 case 'planCompare':{
  const media=await checked(state.db.from('media').select('id').eq('owner_id',p.id).eq('kind','foto'));
  modal(`<h2>Comparar planes</h2><p>Tu galería tiene ${media.length} fotos.</p>${Object.entries(plans).map(([k,[price,cap,hours,live,bumps]])=>`<article><h3>${k} · S/${price} ${k===p.plan?'· Actual':''}</h3><p>${cap} fotos · ${media.length>cap?'retira '+(media.length-cap)+' para cambiar':(cap-media.length)+' espacios libres'} · historias por ${hours} h · ${bumps} subidas/día · sala demo ${live} min</p>${btn('Consultar plan','contract',k)}</article>`).join('')}`);return;}
 case 'ownPreview':{
  const rows=await checked(state.db.from('media').select('*').eq('owner_id',p.id).order('created_at'));
  const visible=await withUrls(rows.filter(x=>x.kind==='foto'||Date.parse(x.ends_at)>Date.now()));
  const gallery=visible.filter(x=>x.kind==='foto').sort((a,b)=>Number(b.id===p.pinned_photo)-Number(a.id===p.pinned_photo));
  if(!gallery.length){toast('Añade una foto a tu galería para revisar tu perfil.');return;}
  const summary=await rpc('profile_summary',{target:p.id});
  const html=await profileView({...p,online:state.profiles.find(row=>row.id===p.id)?.online,gallery,slots:await slots(),cover:(gallery.find(x=>x.id===p.directory_cover)||gallery[0]).url,stories:visible.filter(x=>x.kind==='historia')},summary||{visits:0,followers:0,following:0,joined:p.created_at,website:p.website,banner_photo:p.banner_photo});
  modal('<div class="kicker">Vista previa para visitantes</div><div class="public-preview">'+html+'</div>');
  document.querySelectorAll('.public-preview button,.public-preview a').forEach(el=>{el.tabIndex=-1;el.style.pointerEvents='none';if(el.tagName==='BUTTON')el.disabled=true;});return;}
 case 'cover':case 'pin':await rpc('choose_photo',{target:id||null,purpose:a});break;
 case 'draftUpload':modal('<h2>Preparar borrador</h2>'+form('draftUpload','<label>Foto privada<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required></label>','Guardar borrador'));return;
 case 'draftPublish':await rpc('publish_draft',{target:id});break;
 case 'draftDelete':{
  const row=await checked(state.db.from('photo_drafts').delete().eq('id',id).select('path').single());await checked(state.db.storage.from('portafolios').remove([row.path]));break;}
 case 'removeSlot':{const [day,period]=id.split('|');await checked(state.db.from('open_slots').delete().eq('owner_id',p.id).eq('day',day).eq('period',period));break;}
 case 'blockAccount':modal('<h2>¿Bloquear esta cuenta?</h2><p>Se impedirán nuevas interacciones entre ambas cuentas. Puedes desbloquearla en tu panel.</p>'+form('blockAccount','','Bloquear',id));return;
 case 'unblockAccount':await checked(state.db.from('account_blocks').delete().eq('owner_id',p.id).eq('target',id));break;
 }
 await reload();await render();
}
