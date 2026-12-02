import {syncNotices} from './notices.js';
import {syncSupport} from './support-client.js';
import {support} from './community.js';
import {studioActions,studioAction} from './studio.js';
import {homeCards,homeOrderControl,directory,discoveryAction,followingFeed,remember} from './discovery.js';
import {storySeen} from './stories.js';
import {watchFeed,storyProfiles,socialAction,socialSubmit,repostSection} from './social.js';
import {profileView,profileAction} from './profile.js';
import {form,$,esc,plans,state,tg,link,btn,select,modal,close,toast,rpc,image,card,prices} from './ui.js';
import {previews} from './preview.js';
import {connect,reload,accountPanel,accountAction,accountSubmit} from './account.js';
import {adminPanel,adminAction,adminSubmit,watchAdmin,stopAdmin} from './admin.js';
const main=$('#main');const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let sectionObserver,revision=0;
const section=(id,k,t,body)=>`<section class="section" id="${id}"><div class="kicker">${k}</div><h2>${t}</h2>${body}</section>`;
function homepage(){
 const profiles=state.profiles,stories=storyProfiles();
 return `<div class="home-feed"><section class="story-rail" aria-label="Historias"><div class="rail-title"><h2>Historias de hoy</h2></div><div class="stories">${stories.map(p=>btn(`<span class="ring ${storySeen(p)?'seen':''}">${image(p)}</span><strong>${esc(p.name.split(' ')[0])}</strong>${p.demo?'<small>Muestra</small>':''}`,'story',p.id,'story')).join('')}</div></section>
 <section class="live-strip"><div class="live-intro"><span class="broadcast-symbol" aria-hidden="true">◉</span><div><h2>Sala en vivo</h2><small>Vista previa interactiva</small></div></div><div class="live-host"><img src="/assets/model-1.jpg" alt=""><div><strong>El estudio</strong><small>Chat y reacciones de prueba</small></div></div>${btn('Entrar a la demo →','live','','gold')}</section>
 <section class="home-portfolios"><div class="heading"><div><h1>Portafolios <em>editoriales</em></h1><p class="sub">${profiles.length} ${state.preview?'perfiles de muestra':'perfiles publicados'}</p></div>${homeOrderControl()}</div><div id="home-grid">${homeCards()}</div><div class="home-discover">${link('Explorar con filtros →','directorio')}</div></section></div>`;
}
function nav(){
 syncSupport(state.user?.id||null);syncNotices(state.me?.status==='activa'?state.user?.id||null:null);
 const me=state.me,route=location.hash.slice(1).split('/')[0]||'inicio';
 const item=(text,path)=>`<a class="nav-item" href="#${path}" ${route===path?'aria-current="page"':''}>${text}</a>`;
 const menu=(label,body,cls='')=>`<details class="quick-menu"><summary class="${cls}">${label}</summary><div class="quick-list">${body}</div></details>`;
 const mine=me&&state.profiles.find(p=>p.id===me.id);
 const account=me?menu(`<span class="avatar-dot">${mine?`<img src="${esc(mine.cover)}" alt="">`:esc(me.name.slice(0,1))}</span><span class="sr-label">Cuenta de ${esc(me.name)}</span>`,
 `<strong>${esc(me.name)}</strong>`+(mine?link('Ver mi perfil','perfil/'+mine.id):me.role==='creadora'?btn('Ver mi perfil','ownPreview'):'')+link('Mi panel','panel')+link('Favoritos','favoritos')+btn('Cerrar sesión','logout')):menu('Mi cuenta',btn('Iniciar sesión','login')+btn('Registrarme','register'));
 const publish=me&&me.role!=='creadora'?'':me?.role==='creadora'&&me.status==='activa'?menu('+ Publicar',btn('Subir foto','foto')+btn('Crear historia','historia')+btn('Preparar borrador','draftUpload'),'gold'):btn('Publicar anuncio','contract');
 $('#nav').innerHTML=item('Inicio','inicio')+item('Explorar','directorio')+item('Siguiendo','siguiendo')+(me?item('Mi panel','panel'):'')+publish+account;
 $('#theme').textContent=document.documentElement.dataset.theme==='dark'?'☀':'☾';
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-home-view]'))watchFeed();
 const within=e.target.closest('.quick-menu');
 document.querySelectorAll('.quick-menu[open]').forEach(m=>{if(m!==within||e.target.closest('a,button'))m.open=false;});
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.quick-menu[open]').forEach(m=>{m.open=false;m.querySelector('summary').focus();});});
function animate(){sectionObserver?.disconnect();const items=[...main.querySelectorAll('.reveal')];if(!reduced.matches&&window.IntersectionObserver){sectionObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.remove('pending');sectionObserver.unobserve(e.target)}});items.forEach((el,i)=>{el.style.setProperty('--delay',(i%3)*55+'ms');el.classList.add('pending');sectionObserver.observe(el)})}
 main.querySelectorAll('[data-count]').forEach(el=>{const n=+el.dataset.count,start=performance.now();function tick(t){const f=reduced.matches?1:Math.min(1,(t-start)/650);el.textContent=Math.round(n*f);if(f<1)requestAnimationFrame(tick)}requestAnimationFrame(tick)})}
async function render(){if($('#site').hidden)return;let seq=++revision;nav();let hash=location.hash.slice(1),html='';stopAdmin();try{
 if(hash.split('/')[0]==='panel')html=state.me?.role==='admin'?await adminPanel():await accountPanel(hash.split('/')[1]);
 else if(hash==='directorio')html=section('explorar','Casting & portafolios','Explorar <em>modelos</em>',directory())+await repostSection();
 else if(['planes','como','verificacion','faq','contacto','ayuda'].includes(hash))html=support(hash);
 else if(hash==='siguiendo')html=followingFeed();
 else if(hash==='favoritos')html=section('guardados','Tu selección','Mis favoritos',state.user?`<div class="grid">${state.profiles.filter(p=>state.favs.has(p.id)).map(card).join('')||'<p>Aún no tienes favoritos visibles.</p>'}</div>`:btn('Iniciar sesión','login'));
 else if(hash.startsWith('perfil/')){const p=state.profiles.find(x=>x.id===hash.split('/')[1]);html=p?await profileView(p,undefined,hash.split('/')[2]):'<p>Este perfil está pausado o ya no está disponible.</p>'}
 else html=homepage();if(seq!==revision)return;main.innerHTML=html;watchFeed();main.classList.remove('enter');void main.offsetWidth;main.classList.add('enter');animate();if(hash&&document.getElementById(hash))document.getElementById(hash).scrollIntoView();else scrollTo(0,0);if(hash.split('/')[0]==='panel'&&state.me?.role==='admin')watchAdmin()
 }catch(e){if(seq===revision)main.textContent=e.message}}
function contract(plan='Básico'){if(!plans[plan])plan='Básico';modal(`<div class="kicker">Contratación manual</div><h2>Publicar anuncio</h2><ol><li>Elige tu plan: ${state.me?.role==='creadora'?esc(plan):select('Plan semanal','plan',Object.keys(plans),plan)}</li><li>Contacta al administrador por Telegram.</li><li>Coordina el pago y los extras con @sktr_wyst.</li><li>El administrador activa tu anuncio cuando tu perfil está listo.</li></ol>${state.me?.role==='creadora'?form('requestPlan',select('Solicitar plan','plan',Object.keys(plans),plan),'Enviar solicitud a administración'):''}${tg()}`)} 
document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action,id=b.dataset.id;try{if(['storyPrev','storyForward','storyPause'].includes(a))return;if(studioActions.includes(a))await studioAction(a,id);else if(['discoveryMode','stylePreference','discoveryView'].includes(a))discoveryAction(a,id);else if(['follow','followingList','modelContact','report','closeReport'].includes(a))await profileAction(a,id);else if(a==='contract')contract(id);else if(a==='zoom')modal(`<img class="portrait" src="${esc(id)}" alt="Fotografía ampliada">`);else if(['feedComments','feedLike','feedRepost','photo','photoLike','photoStyle','photoShot','photoSave','commentHeart','photoRepost','story','storyNext','storyLike','live','liveEmoji'].includes(a))await socialAction(a,id,b);else if(a==='contact'){const p=state.profiles.find(p=>p.id===id);if(p.contact){window.open('https://t.me/'+encodeURIComponent(p.contact),'_blank','noopener');await rpc('track_profile',{target:id,kind:'contact'})}}else if(a==='adminEmailProof')await accountAction(a,id);else if(a.startsWith('admin'))await adminAction(a,id);else await accountAction(a,id)}catch(err){toast(err.message)}});
document.addEventListener('submit',async e=>{const f=e.target;if(!f.dataset.form)return;e.preventDefault();const b=e.submitter;b.disabled=true;try{if(['liveChat','photoComment'].includes(f.dataset.form)){await socialSubmit(f);return}if(f.dataset.form.startsWith('admin'))await adminSubmit(f);else await accountSubmit(f);close();await reload();await render();if(['adminPlan','adminVerify'].includes(f.dataset.form)&&location.hash.split('/')[0]==='#panel'&&state.me?.role==='admin'){try{await adminAction('adminAccount',f.dataset.id)}catch(error){toast('Cambio guardado. '+error.message)}}}catch(err){f.querySelector('.bad').textContent=err.message}finally{b.disabled=false}});
$('#theme').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;localStorage.setItem('eleva-theme',t);nav()};
$('#close').onclick=close;
addEventListener('scroll',()=>{$('header').classList.toggle('scrolled',scrollY>8);if(!reduced.matches&&scrollY<800)$('.hero')?.style.setProperty('--offset',Math.min(18,scrollY*.07)+'px')},{passive:true});
async function recordVisit(){if(!location.hash.startsWith('#perfil/'))return;const id=location.hash.split('/')[1];remember('visited',id);if(previews.some(p=>p.id===id)){sessionStorage.setItem('visits-'+id,String(Number(sessionStorage.getItem('visits-'+id)||0)+1))}else if(state.profiles.some(p=>p.id===id)){state.visit={target:id,token:crypto.randomUUID()};await Promise.all([rpc('track_profile',{target:id,kind:'visit'}),rpc('visit_session',{target:id,visit_id:state.visit.token})])}}
function redirectLegacyTerms(){
 const [page,topic]=location.hash.slice(1).split('/');
 if(page!=='normas')return false;
 location.replace('/terminos-y-condiciones.html'+(topic?'#'+encodeURIComponent(topic):''));
 return true;
}
addEventListener('hashchange',async(event)=>{if(redirectLegacyTerms())return;close();try{if(state.db)await reload();const oldParts=new URL(event.oldURL).hash.split('/'),nextParts=location.hash.split('/');if(oldParts[0]!==nextParts[0]||oldParts[1]!==nextParts[1])await recordVisit()}catch(e){toast(e.message)}await render()});
// Re-read the shared directory when returning from another browser or tab.
let refreshingListings=false,focusRefresh;
async function refreshListings(){
 if(refreshingListings||document.hidden||$('#dialog').open||!state.db||$('#site').hidden||location.hash.split('/')[0]==='#panel')return;
 if(document.activeElement?.matches('input,select,textarea'))return;
 const route=location.hash;
 refreshingListings=true;
 try{
  await reload();
  if(location.hash!==route||document.hidden||$('#dialog').open||document.activeElement?.matches('input,select,textarea'))return;
  const y=scrollY;
  await render();
  if(location.hash===route)scrollTo(0,y);
 }catch(e){toast(e.message)}finally{refreshingListings=false}
}
function queueDirectoryRefresh(){
 if(!['','#inicio','#directorio','#siguiendo'].includes(location.hash))return;
 clearTimeout(focusRefresh);focusRefresh=setTimeout(refreshListings,180);
}
addEventListener('focus',queueDirectoryRefresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueDirectoryRefresh()});
setInterval(refreshListings,60000);
async function openSite(){sessionStorage.setItem('eleva-adult','yes');$('#gate').hidden=true;$('#site').hidden=false;state.profiles=previews;await render();try{await connect();await reload();await recordVisit();await render()}catch(e){toast(e.message)}}
$('#adult').onclick=openSite;
if(!redirectLegacyTerms()){
 if(sessionStorage.getItem('eleva-adult')==='yes')openSite();
 else $('#gate').hidden=false;
}
export {render};
