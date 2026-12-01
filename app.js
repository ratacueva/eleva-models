import {studioActions,studioAction} from './studio.js';
import {directory,discoveryAction,followingFeed,remember} from './discovery.js';
import {storySeen} from './stories.js';
import {storyProfiles,socialAction,socialSubmit,repostSection} from './social.js';
import {profileView,profileAction} from './profile.js';
import {form,$,esc,plans,state,tg,link,btn,select,modal,close,toast,rpc,image,card,prices} from './ui.js';
import {previews} from './preview.js';
import {connect,reload,accountPanel,accountAction,accountSubmit} from './account.js';
import {adminPanel,adminAction,adminSubmit,watchAdmin,stopAdmin} from './admin.js';
const main=$('#main');const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let sectionObserver,revision=0;
const section=(id,k,t,body)=>`<section class="section" id="${id}"><div class="kicker">${k}</div><h2>${t}</h2>${body}</section>`;
function homepage(){const ps=state.profiles,stories=storyProfiles();return `<section class="hero"><div class="copy"><div class="kicker">Directorio profesional · Lima, Perú</div><h1>Talento <em>en foco.</em></h1><p>Encuentra la mirada, la presencia y el estilo que tu próxima producción necesita.</p><div class="row">${link('Explorar modelos','directorio','gold')}${btn('Publicar anuncio','contract')}</div></div><div class="campaign"><img src="/assets/model-0.jpg" alt="Retrato editorial en tonos rojos"><span class="caption">Selección editorial · ELEVA.models</span></div></section><div class="numbers"><span><b data-count="${ps.length}">0</b> perfiles ${state.preview?'de muestra':'activos'}</span><span><b data-count="${new Set(ps.map(p=>p.city)).size}">0</b> ciudades</span></div>
${section('historias','Desde el estudio','Historias y <em>lives</em>',`<div class="stories">${stories.map(p=>btn(`<span class="ring ${storySeen(p)?'seen':''}">${image(p)}</span><small>${esc(p.name.split(' ')[0])}</small>`,'story',p.id,'story')).join('')}<button class="story" data-action="live"><span class="ring"><img src="/assets/model-1.jpg" alt="Sala de muestra"></span><b class="live">LIVE · DEMO</b><small>Probar en vivo 🎥</small></button></div>`)}

${section('como','Primeros pasos','Cómo funciona','<div class="three"><article class="box reveal"><h3>🔎 Descubre</h3><p>Explora portafolios por estilo y ciudad.</p></article><article class="box reveal"><h3>♡ Guarda</h3><p>Reúne tus perfiles favoritos para el próximo casting.</p></article><article class="box reveal"><h3>💬 Contacta</h3><p>Comparte tu propuesta directamente con la creadora.</p></article></div>')}
${section('planes','Para creadoras','Planes <em>semanales</em>',prices())}
${section('verificacion','Identidad','Verificación por Telegram',`<p>Registra tu cuenta de creadora y solicita la revisión desde tu panel. Coordina con @sktr_wyst por Telegram. El administrador revisa tu identidad y comunica el resultado en el panel.</p>${tg()}`)}
${section('faq','Ayuda','Preguntas frecuentes','<details><summary>¿Cuándo aparece mi anuncio?</summary><p>Cuando tu perfil está verificado, tienes un plan vigente, una foto y activas el anuncio en tu panel.</p></details><details><summary>¿Qué ocurre cuando vence mi plan?</summary><p>El anuncio se pausa. Tus fotos y favoritos siguen guardados. Una renovación anticipada suma siete días al vencimiento vigente.</p></details><details><summary>¿Cómo coordino el pago?</summary><p>Elige tu plan y escribe al administrador por Telegram. El administrador registra la activación una vez coordinado el pago.</p></details>')}
${section('contacto','Atención directa','Contacto',`<p>Para revisar tu perfil, contratar un plan o resolver dudas, escribe a @sktr_wyst.</p>${tg()}`)}
${section('normas','Comunidad','Términos y normas','<p>Directorio profesional exclusivo para mayores de 18 años. Publica material propio o autorizado, respeta la privacidad y solicita consentimiento antes de compartir información de terceros. Se prohíben la suplantación, el acoso y la explotación.</p><p>Puedes reportar un perfil desde su portafolio. Administración revisa el contenido y puede retirarlo, suspender la cuenta o bloquearla según el caso.</p>')}`}
function nav(){
 const me=state.me,route=location.hash.slice(1).split('/')[0]||'inicio';
 const item=(text,path)=>`<a class="nav-item" href="#${path}" ${route===path?'aria-current="page"':''}>${text}</a>`;
 const menu=(label,body,cls='')=>`<details class="quick-menu"><summary class="${cls}">${label}</summary><div class="quick-list">${body}</div></details>`;
 const mine=me&&state.profiles.find(p=>p.id===me.id);
 const account=me?menu(`<span class="avatar-dot">${mine?`<img src="${esc(mine.cover)}" alt="">`:esc(me.name.slice(0,1))}</span><span class="sr-label">Cuenta de ${esc(me.name)}</span>`,
 `<strong>${esc(me.name)}</strong>`+(mine?link('Ver mi perfil','perfil/'+mine.id):me.role==='creadora'?btn('Ver mi perfil','ownPreview'):'')+link('Mi panel','panel')+link('Favoritos','favoritos')+btn('Cerrar sesión','logout')):menu('Mi cuenta',btn('Iniciar sesión','login')+btn('Registrarme','register'));
 const publish=me?.role==='creadora'&&me.status==='activa'?menu('+ Publicar',btn('Subir foto','foto')+btn('Crear historia','historia')+btn('Preparar borrador','draftUpload'),'gold'):btn('Publicar anuncio','contract');
 $('#nav').innerHTML=item('Explorar','directorio')+item('Siguiendo','siguiendo')+(me?item('Mi panel','panel'):'')+publish+account;
 $('#theme').textContent=document.documentElement.dataset.theme==='dark'?'☀':'☾';
}
document.addEventListener('click',e=>{
 const within=e.target.closest('.quick-menu');
 document.querySelectorAll('.quick-menu[open]').forEach(m=>{if(m!==within||e.target.closest('a,button'))m.open=false;});
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.quick-menu[open]').forEach(m=>{m.open=false;m.querySelector('summary').focus();});});
function animate(){sectionObserver?.disconnect();const items=[...main.querySelectorAll('.reveal')];if(!reduced.matches&&window.IntersectionObserver){sectionObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.remove('pending');sectionObserver.unobserve(e.target)}});items.forEach((el,i)=>{el.style.setProperty('--delay',(i%3)*55+'ms');el.classList.add('pending');sectionObserver.observe(el)})}
 main.querySelectorAll('[data-count]').forEach(el=>{const n=+el.dataset.count,start=performance.now();function tick(t){const f=reduced.matches?1:Math.min(1,(t-start)/650);el.textContent=Math.round(n*f);if(f<1)requestAnimationFrame(tick)}requestAnimationFrame(tick)})}
async function render(){if($('#site').hidden)return;let seq=++revision;nav();let hash=location.hash.slice(1),html='';stopAdmin();try{
 if(hash.split('/')[0]==='panel')html=state.me?.role==='admin'?await adminPanel():await accountPanel(hash.split('/')[1]);
 else if(hash==='directorio')html=section('explorar','Casting & portafolios','Explorar <em>modelos</em>',directory())+await repostSection();
 else if(hash==='siguiendo')html=followingFeed();
 else if(hash==='favoritos')html=section('guardados','Tu selección','Mis favoritos',state.user?`<div class="grid">${state.profiles.filter(p=>state.favs.has(p.id)).map(card).join('')||'<p>Aún no tienes favoritos visibles.</p>'}</div>`:btn('Iniciar sesión','login'));
 else if(hash.startsWith('perfil/')){const p=state.profiles.find(x=>x.id===hash.split('/')[1]);html=p?await profileView(p,undefined,hash.split('/')[2]):'<p>Este perfil está pausado o ya no está disponible.</p>'}
 else html=homepage();if(seq!==revision)return;main.innerHTML=html;main.classList.remove('enter');void main.offsetWidth;main.classList.add('enter');animate();if(hash&&document.getElementById(hash))document.getElementById(hash).scrollIntoView();else scrollTo(0,0);if(hash.split('/')[0]==='panel'&&state.me?.role==='admin')watchAdmin()
 }catch(e){if(seq===revision)main.textContent=e.message}}
function contract(plan='Básico'){if(!plans[plan])plan='Básico';modal(`<div class="kicker">Contratación manual</div><h2>Publicar anuncio</h2><ol><li>Elige tu plan: ${state.me?.role==='creadora'?esc(plan):select('Plan semanal','plan',Object.keys(plans),plan)}</li><li>Contacta al administrador por Telegram.</li><li>Coordina el pago y los extras con @sktr_wyst.</li><li>El administrador activa tu anuncio cuando tu perfil está listo.</li></ol>${state.me?.role==='creadora'?form('requestPlan',select('Solicitar plan','plan',Object.keys(plans),plan),'Enviar solicitud a administración'):''}${tg()}`)} 
document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action,id=b.dataset.id;try{if(['storyPrev','storyForward','storyPause'].includes(a))return;if(studioActions.includes(a))await studioAction(a,id);else if(['discoveryMode','stylePreference','discoveryView'].includes(a))discoveryAction(a,id);else if(['follow','followingList','modelContact','report','closeReport'].includes(a))await profileAction(a,id);else if(a==='contract')contract(id);else if(a==='zoom')modal(`<img class="portrait" src="${esc(id)}" alt="Fotografía ampliada">`);else if(['photo','photoLike','photoStyle','photoShot','photoSave','commentHeart','photoRepost','story','storyNext','storyLike','live','liveEmoji'].includes(a))await socialAction(a,id,b);else if(a==='contact'){const p=state.profiles.find(p=>p.id===id);if(p.contact){window.open('https://t.me/'+encodeURIComponent(p.contact),'_blank','noopener');await rpc('track_profile',{target:id,kind:'contact'})}}else if(a==='adminEmailProof')await accountAction(a,id);else if(a.startsWith('admin'))await adminAction(a,id);else await accountAction(a,id)}catch(err){toast(err.message)}});
document.addEventListener('submit',async e=>{const f=e.target;if(!f.dataset.form)return;e.preventDefault();const b=e.submitter;b.disabled=true;try{if(['liveChat','photoComment'].includes(f.dataset.form)){await socialSubmit(f);return}if(f.dataset.form.startsWith('admin'))await adminSubmit(f);else await accountSubmit(f);close();await reload();await render()}catch(err){f.querySelector('.bad').textContent=err.message}finally{b.disabled=false}});
$('#theme').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;localStorage.setItem('eleva-theme',t);nav()};
$('#close').onclick=close;
addEventListener('scroll',()=>{$('header').classList.toggle('scrolled',scrollY>8);if(!reduced.matches&&scrollY<800)$('.hero')?.style.setProperty('--offset',Math.min(18,scrollY*.07)+'px')},{passive:true});
async function recordVisit(){if(!location.hash.startsWith('#perfil/'))return;const id=location.hash.split('/')[1];remember('visited',id);if(previews.some(p=>p.id===id)){sessionStorage.setItem('visits-'+id,String(Number(sessionStorage.getItem('visits-'+id)||0)+1))}else if(state.profiles.some(p=>p.id===id)){state.visit={target:id,token:crypto.randomUUID()};await Promise.all([rpc('track_profile',{target:id,kind:'visit'}),rpc('visit_session',{target:id,visit_id:state.visit.token})])}}
addEventListener('hashchange',async(event)=>{close();try{if(state.db)await reload();const oldParts=new URL(event.oldURL).hash.split('/'),nextParts=location.hash.split('/');if(oldParts[0]!==nextParts[0]||oldParts[1]!==nextParts[1])await recordVisit()}catch(e){toast(e.message)}await render()});
// Refresh expiring signed links and listings while the directory stays open.
setInterval(async()=>{if(document.hidden||$('#dialog').open||!state.db||$('#site').hidden||location.hash.split('/')[0]==='#panel')return;
 const y=scrollY;try{await reload();await render();scrollTo(0,y)}catch(e){toast(e.message)}},60000);
async function openSite(){sessionStorage.setItem('eleva-adult','yes');$('#gate').hidden=true;$('#site').hidden=false;state.profiles=previews;await render();try{await connect();await reload();await recordVisit();await render()}catch(e){toast(e.message)}}
$('#adult').onclick=openSite;if(sessionStorage.getItem('eleva-adult')==='yes')openSite();else $('#gate').hidden=false;
export {render};


