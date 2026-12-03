import {draftShelf} from './studio.js';
import {modelGenders,modelLocation,originBadge,connectionBadge,servicesList,membership,state,esc,rpc,btn,link,modal,close,checked} from './ui.js';
import {accountAction} from './account.js';
import {render} from './app.js';
const reasons=['Contenido Sexual Infantil','Contenido dañino','Autolesión o daño físico inminente','Infracción de derechos de autor o marcas comerciales','Publicación de información privada','Contenido sospechoso, estafa o spam','Información engañosa','Contenido ilegal según la legislación local'];
const demoFollows=()=>new Set(JSON.parse(localStorage.getItem('eleva-preview-follows')||'[]'));
const returnDate=value=>value?new Intl.DateTimeFormat('es-PE',{month:'long',year:'numeric',timeZone:'America/Lima'}).format(new Date(value)):'Sin fecha';
function safeSite(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u:null}catch{return null}}
async function profileView(p,previewDetails,requested="publicaciones"){
 const details=previewDetails??(p.demo?{visits:Number(sessionStorage.getItem('visits-'+p.id)||0),followers:Number(demoFollows().has(p.id)),following:0,is_following:demoFollows().has(p.id),joined:'2026-11-01T12:00:00Z'}:await rpc('profile_summary',{target:p.id}));
 if(!details)return '<p>Este perfil ya no está disponible.</p>';
 const hero=p.gallery.find(m=>m.id&&m.id===details.banner_photo)?.url||p.gallery[0]?.url||p.cover;
 const web=safeSite(details.website),first=p.name.split(' ')[0],own=!previewDetails&&state.user?.id===p.id;
 const tabs={publicaciones:'Publicaciones',historias:'Historias',disponibilidad:'Disponibilidad'};
 if(own)tabs.borradores='Borradores';
 const tab=Object.hasOwn(tabs,requested)?requested:'publicaciones';
 let content;
 if(tab==='historias')content=p.stories.length?btn(`<span class="ring"><img src="${esc(p.cover)}" alt=""></span>Ver historias (${p.stories.length})`,'story',p.id,'story'):'<p>Todavía no hay historias disponibles.</p>';
 else if(tab==='disponibilidad')content=p.slots?.length?p.slots.map(s=>`<p class="box">${s.urgent?'⚡ ':''}${esc(s.day)} · ${esc(s.period)}</p>`).join(''):'<p>Sin fechas anunciadas por ahora.</p>';
 else if(tab==='borradores')content=await draftShelf();
 else content=`<div class="model-photos">${p.gallery.map((m,i)=>btn(`<img src="${esc(m.url)}" alt="Fotografía ${i+1} de ${esc(p.name)}" loading="lazy">`,'photo',m.id,'model-tile')).join('')}</div>`;
 const navigation=Object.entries(tabs).map(([key,title])=>`<a href="#perfil/${esc(p.id)}/${key}" ${tab===key?'aria-current="page"':''}>${title}</a>`).join('');
 return `<article class="model-page"><div class="model-banner"><img alt="" src="${esc(hero)}"></div><div class="model-layout"><aside class="model-info">
 <img class="model-avatar" src="${esc(p.cover)}" alt="Retrato de ${esc(p.name)}">${membership(p)}<h1>${esc(p.name)}</h1><p class="model-location">${esc([p.specialty,modelLocation(p)].filter(Boolean).join(' · '))}</p><div class="profile-details">${originBadge(p)}${connectionBadge(p)}${modelGenders[p.profile_gender]?`<span>${esc(modelGenders[p.profile_gender])}</span>`:''}</div><p>${esc(p.bio)}</p>${servicesList(p)}
 ${web?`<a class="model-web" href="${esc(web.href)}" target="_blank" rel="noopener noreferrer">${esc(web.host+web.pathname.replace(/\/$/,''))} ↗</a>`:''}
 <div class="model-actions">${p.stories.length?btn("✨ Ver historia","story",p.id):""}${own?'':btn(details.is_following?'Siguiendo · dejar de seguir':'Seguir','follow',p.id,'gold')}${p.demo?'':btn(state.favs.has(p.id)?'Guardado en favoritos':'Guardar favorito','favorite',p.id)}${p.contact?btn('Contactar a '+esc(first),'modelContact',p.id):''}</div>
 <dl class="model-metrics"><div><dt>Visitas al perfil</dt><dd>${details.visits}</dd></div><div><dt>Seguidores</dt><dd>${details.followers}</dd></div><div><dt>${btn('Siguiendo','followingList',p.id,'model-text')}</dt><dd>${details.following}</dd></div></dl>
 <small>Se unió en ${esc(returnDate(details.joined))}</small>${p.demo?'<small>Perfil de muestra</small>':''}
 ${!previewDetails&&!own&&state.user&&!p.demo?btn("Bloquear cuenta","blockAccount",p.id,"model-text"):""} ${btn('Denunciar perfil','report',p.id,'model-text')}</aside><section class="model-work"><nav class="profile-tabs" aria-label="Secciones del perfil">${navigation}</nav>${tab==='publicaciones'?'<div class="kicker">Portafolio</div><h2>Galería <em>fotográfica</em></h2>':`<h2>${tabs[tab]}</h2>`}${content}${link('Volver al directorio','directorio')}</section></div></article>`
}
function reportDialog(p){modal(`<div class="model-report"><h2>Denunciar perfil</h2><p>Si necesitas recuperar el acceso a tu perfil, consulta las ${link('preguntas frecuentes','faq','model-web')}. Revisa las <a class="model-web" href="/terminos-y-condiciones.html#moderacion" target="_blank" rel="noopener">normas de moderación</a> para conocer los criterios de ELEVA.models.</p>
 <form data-form="report" data-id="${esc(p.id)}"><fieldset><legend>Motivo de la denuncia</legend>${reasons.map(r=>`<label class="check"><input type="radio" required name="reason" value="${esc(r)}">${esc(r)}</label>`).join('')}</fieldset><label>Descríbelo<textarea name="description" maxlength="200" rows="3" placeholder="¿Qué debería revisar el equipo de moderación?"></textarea></label><small data-count-detail>0/200</small>
 ${p.demo?'<small>Perfil de muestra. El envío se simula en este navegador.</small>':!state.user?'<small>Inicia sesión para enviar tu denuncia.</small>':''}<div class="row">${p.demo||state.user?'<button class="gold">'+(p.demo?'Probar envío':'Enviar denuncia')+'</button>':btn('Iniciar sesión','login','','gold')}${btn('Cancelar','closeReport')}</div><span class="bad" role="alert"></span></form></div>`)}
async function profileAction(a,id){
 const p=state.profiles.find(x=>x.id===id);
 if(a==='closeReport'){close();return}
 if(a==='report'){reportDialog(p);return}
 if(a==='modelContact'){if(p.contact){window.open('https://t.me/'+encodeURIComponent(p.contact),'_blank','noopener');await Promise.all([rpc('track_profile',{target:id,kind:'contact'}),rpc('visit_session',{target:id,visit_id:state.visit?.target===id?state.visit.token:crypto.randomUUID(),contact:true})])}else modal(`<h2>Contactar a ${esc(p.name)}</h2><p>Este perfil aún no tiene un Telegram de contacto.</p>`);return}
 if(a==='followingList'){const entries=p.demo?[]:await rpc('profile_following',{target:id});modal(`<h2>A quién sigue ${esc(p.name)}</h2>${entries.length?entries.map(x=>link(esc(x.name),'perfil/'+x.id)).join(' '):'<p>Todavía no sigue perfiles públicos.</p>'}`);return}
 if(p.demo){const f=demoFollows();if(f.has(id))f.delete(id);else f.add(id);localStorage.setItem('eleva-preview-follows',JSON.stringify([...f]))}
 else {if(!state.user){await accountAction('login');return}if(state.me.status!=='activa')throw Error('Se requiere una cuenta activa.');const d=await rpc('profile_summary',{target:id});const q=state.db.from('follows');await checked(d.is_following?q.delete().eq('follower',state.user.id).eq('model',id):q.insert({model:id}))}
 await render()
}
document.addEventListener('input',e=>{if(e.target.name==='description'&&e.target.form?.dataset.form==='report')e.target.form.querySelector('[data-count-detail]').textContent=e.target.value.length+'/200'});
export {profileView,profileAction};
