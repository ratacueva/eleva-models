import {state,esc,btn,card,link,originBadge,connectionBadge,modelLocation} from './ui.js';

export const limaDay=(offset=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+offset*86400000));
const fold=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const key=name=>'eleva-'+name+'-'+(state.user?.id||'guest');
export const readList=name=>JSON.parse(localStorage.getItem(key(name))||'[]');
export function remember(name,value){const values=new Set(readList(name));values.add(value);localStorage.setItem(key(name),JSON.stringify([...values]));}
let filters={name:'',city:'',specialty:'',day:'',mode:'all'},draw=[],view='fotos';
let gender='';
const genderChoices=[['','Todos'],['mujer','Mujeres'],['hombre','Hombres'],['otros','Otros géneros']];
const byGender=p=>!gender||p.profile_gender===gender;
export function genderControl(){
 return '<div class="gender-choices" role="group" aria-label="Filtrar perfiles por género">'+genderChoices.map(([value,label])=>`<button type="button" data-model-gender="${value}" aria-pressed="${value===gender}">${label}</button>`).join('')+'</div>';
}
export function homeCount(){
 const total=state.profiles.filter(byGender).length;
 return total+' '+(total===1?'perfil':'perfiles')+(state.preview?' de muestra':total===1?' publicado':' publicados');
}
const options=(field)=>[...new Set(state.profiles.map(p=>p[field]).filter(Boolean))].sort().map(v=>`<option value="${esc(v)}" ${v===filters[field]?'selected':''}>${esc(v)}</option>`).join('');
function matches(p){
 return byGender(p)&&fold(p.name).includes(fold(filters.name))&&(!filters.city||p.city===filters.city)&&(!filters.specialty||p.specialty===filters.specialty)&&(!filters.day||p.slots?.some(s=>s.day===filters.day));
}
function results(){
 const muted=readList('less-style');
 let rows=state.profiles.filter(matches).sort((a,b)=>Number(muted.includes(a.specialty))-Number(muted.includes(b.specialty)));
 if(filters.mode==='new')rows=rows.filter(p=>Date.parse(p.first_publication)>=Date.now()-30*86400000).sort((a,b)=>Date.parse(b.first_publication)-Date.parse(a.first_publication));
 if(filters.mode==='random')rows=draw.map(id=>rows.find(p=>p.id===id)).filter(Boolean);
 if(view==='fotos')return rows.flatMap(p=>p.gallery.map(m=>`<article class="explore-shot">${link(`<img src="${esc(m.url)}" loading="lazy" alt="Ver perfil de ${esc(p.name)}">`,'perfil/'+p.id,'model-tile')}<div>${link(esc(p.name),'perfil/'+p.id,'shot-author')}<small>${esc([p.specialty,modelLocation(p)].filter(Boolean).join(' · '))}</small><div class="card-details">${originBadge(p)}${connectionBadge(p)}</div></div></article>`)).join('')||'<p>No hay publicaciones para estos filtros.</p>';
 return rows.map(p=>`<div>${card(p)}${p.slots?.some(s=>s.urgent&&s.day>=limaDay())?`<small class="slot-tag">⚡ Cupo · ${esc(p.slots.find(s=>s.urgent&&s.day>=limaDay()).day)}</small>`:''}${btn(muted.includes(p.specialty)?'Restaurar este estilo':'Ver menos de este estilo','stylePreference',p.specialty,'model-text')}</div>`).join('')||'<p>No hay coincidencias. Prueba otra fecha o cambia los filtros.</p>';
}
export function directory(){
 return `${genderControl()}<div class="row explore-switch">${[['fotos','Publicaciones'],['modelos','Modelos']].map(([k,v])=>btn(v,'discoveryView',k).replace('type="button"',`aria-pressed="${view===k}" type="button"`)).join('')}</div><div class="filters"><label>Nombre artístico<input data-filter="name" type="search" value="${esc(filters.name)}"></label><label>Ciudad<select data-filter="city"><option value="">Todas</option>${options('city')}</select></label><label>Especialidad<select data-filter="specialty"><option value="">Todas</option>${options('specialty')}</select></label><label>Disponible el<input type="date" min="${limaDay()}" data-filter="day" value="${esc(filters.day)}"></label></div>
 <div class="row discovery-tabs">${[['all','Todos'],['new','Nuevas · 30 días'],['random','🎲 Descubrir cinco']].map(([id,text])=>btn(text,'discoveryMode',id).replace('type="button"',`aria-pressed="${filters.mode===id}" type="button"`)).join('')}</div>
 <div class="grid" id="discovery-results">${results()}</div>`;
}
function redraw(){const el=document.querySelector('#discovery-results');if(el)el.innerHTML=results();}
document.addEventListener('input',e=>{const field=e.target.dataset.filter;if(!field)return;filters[field]=e.target.value;redraw();});
export function discoveryAction(a,id){
 if(a==='discoveryView'){view=id;document.querySelectorAll('[data-action="discoveryView"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===id)));}
 else if(a==='stylePreference'){
  const styles=readList('less-style');localStorage.setItem(key('less-style'),JSON.stringify(styles.includes(id)?styles.filter(x=>x!==id):[...styles,id]));
 }else{
  filters.mode=id;
  if(id==='random'){
   const visited=readList('visited');
   const pool=state.profiles.filter(p=>matches(p)&&!visited.includes(p.id));
   for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
   draw=pool.slice(0,5).map(p=>p.id);
  }
  document.querySelectorAll('[data-action="discoveryMode"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===id)));
 }
 redraw();
}
let homeOrder='featured',homeView='modelos';

function sortedProfiles(){
 const rows=state.profiles.filter(byGender);
 if(homeOrder==='name')return rows.sort((a,b)=>a.name.localeCompare(b.name,'es'));
 if(homeOrder==='new')return rows.sort((a,b)=>(Date.parse(b.first_publication)||0)-(Date.parse(a.first_publication)||0));
 return rows.sort((a,b)=>Number(Boolean(b.extras?.includes('Destacada')))-Number(Boolean(a.extras?.includes('Destacada'))));
}
function postActions(p,m){
 if(p.demo)return btn('Ver fotografía','photo',m.id,'model-text');
 return '<div class="post-actions">'+btn('♡ Me gusta','feedLike',m.id,'feed-action')+btn('Comentar','feedComments',m.id,'feed-action')+btn('↻ Repost','feedRepost',m.id,'feed-action')+'</div>';
}
function stream(profiles,empty){
 const posts=profiles.flatMap(p=>p.gallery.map(m=>({p,m}))).sort((a,b)=>(Date.parse(b.m.created_at||b.p.first_publication)||0)-(Date.parse(a.m.created_at||a.p.first_publication)||0));
 return '<div class="feed-stream">'+(posts.map(({p,m})=>`<article class="stream-post"><a class="post-byline" href="#perfil/${esc(p.id)}"><img src="${esc(p.cover)}" alt=""><span><strong>${esc(p.name)}</strong><small>${esc([p.specialty,modelLocation(p)].filter(Boolean).join(' · '))}</small>${connectionBadge(p)}</span></a>${btn(`<img alt="Fotografía de ${esc(p.name)}" src="${esc(m.url)}" loading="lazy">`,'photo',m.id,'post-image')}<div class="post-foot">${postActions(p,m)}${m.created_at?`<time datetime="${esc(m.created_at)}">${esc(new Date(m.created_at).toLocaleDateString('es-PE',{day:'numeric',month:'short'}))}</time>`:''}</div></article>`).join('')||empty)+'</div>';
}
export function homeOrderControl(){
 return `<div class="home-controls"><div class="view-switch" aria-label="Vista del inicio">${[['modelos','Modelos'],['publicaciones','Publicaciones']].map(([v,t])=>`<button type="button" data-home-view="${v}" aria-pressed="${v===homeView}">${t}</button>`).join('')}</div><label class="order-control" ${homeView==='publicaciones'?'hidden':''}><span>Ordenar</span><select id="home-order">${[['featured','Destacadas primero'],['new','Más recientes'],['name','Nombre · A–Z']].map(([v,t])=>`<option value="${v}" ${v===homeOrder?'selected':''}>${t}</option>`).join('')}</select></label></div>`;
}
export function homeCards(){
 if(homeView==='publicaciones')return stream(state.profiles.filter(byGender),'<p>No hay publicaciones para esta selección.</p>');
 return '<div class="grid home-grid">'+(sortedProfiles().map(card).join('')||'<p>No hay perfiles para esta selección.</p>')+'</div>';
}
document.addEventListener('change',e=>{
 if(e.target.id!=='home-order')return;
 homeOrder=e.target.value;
 document.querySelector('#home-grid').innerHTML=homeCards();
});
document.addEventListener('click',e=>{
 const filter=e.target.closest('[data-model-gender]');
 if(filter){
  gender=filter.dataset.modelGender;
  document.querySelectorAll('[data-model-gender]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.modelGender===gender)));
  if(filters.mode==='random')discoveryAction('discoveryMode','random');else redraw();
  const grid=document.querySelector('#home-grid'),count=document.querySelector('#home-count');
  if(grid)grid.innerHTML=homeCards();
  if(count)count.textContent=homeCount();
  return;
 }
 const choice=e.target.closest('[data-home-view]');
 if(!choice)return;
 homeView=choice.dataset.homeView;
 choice.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===choice)));
 document.querySelector('.order-control').hidden=homeView==='publicaciones';
 document.querySelector('#home-grid').innerHTML=homeCards();
});
export function followingFeed(){
 const demos=JSON.parse(localStorage.getItem('eleva-preview-follows')||'[]');
 const profiles=state.profiles.filter(p=>p.following||(p.demo&&demos.includes(p.id)));
 return `<section class="section following-page"><div class="heading"><h1>Siguiendo</h1>${link('Explorar modelos','directorio')}</div>${stream(profiles,'<div class="empty-state"><h3>Tu selección empieza aquí</h3><p>Sigue a una modelo desde su portafolio para ver sus nuevas fotos.</p>'+link('Descubrir perfiles','directorio','gold')+'</div>')}</section>`;
}
