import {playStory} from './stories.js';
import {state,esc,btn,modal,rpc} from './ui.js';
import {previews} from './preview.js';
import {accountAction} from './account.js';

export function storyProfiles(){
 const real=state.profiles.filter(p=>!p.demo && p.stories.length);
 return [...real.sort((a,b)=>Number(b.extras.includes('Historia TOP'))-Number(a.extras.includes('Historia TOP'))),...previews.filter(p=>p.stories.length)];
}

function story(id,index=0){playStory(storyProfiles().find(p=>p.id===id),index);}

function live(){
 modal(`<div class="kicker">Vista previa · chat de prueba</div><h2>Desde el estudio</h2>
 <div class="demo-stage"><img src="/assets/model-1.jpg" alt="Retrato editorial de muestra"><span>● Simulación</span></div>
 <div id="live-chat" role="log" aria-label="Chat de prueba"><p><b>Estudio</b> ¡Bienvenidos al ensayo! ✨</p></div>
 <form data-form="liveChat"><label>Tu mensaje<input name="message" required maxlength="200" autocomplete="off"></label>
 <div class="row">${['❤️','✨','👏'].map(v=>btn(v,'liveEmoji',v)).join('')}<button class="gold">Enviar</button></div></form>`);
}
function liveLine(value){
 const log=document.querySelector('#live-chat');
 const line=document.createElement('p');
 line.textContent='Tú · '+value;
 log.append(line);
 log.scrollTop=log.scrollHeight;
}

let request=0;
function findPhoto(id){
 for(const p of state.profiles){const m=p.gallery.find(x=>x.id===id);if(m)return {p,m};}
}
async function photo(id,focusComments=false){
 const found=findPhoto(id);if(!found)return;
 const {p,m}=found,seq=++request;
 modal(`<div data-open-photo="${esc(id)}" aria-live="polite">Cargando foto…</div>`);
 const d=p.demo?{likes:0,reposts:0,comments:[]}:await rpc('photo_social',{target:id});
 if(seq!==request||!document.querySelector('#dialog[open] [data-open-photo]'))return;
 if(!d){modal('<p>Foto no disponible.</p>');return;}
 if(!p.demo)syncFeed(id,d);
 const reaction=(kind,label,on,count)=>p.demo?'':btn(label+' '+count,kind,id).replace('type="button"',`aria-pressed="${!!on}" type="button"`);
 modal(`<div class="kicker">${p.demo?'Publicación de muestra':'Publicación'}</div><h2>${esc(p.name)}</h2>
 <img class="portrait touch-photo" data-double-like="${esc(id)}" src="${esc(m.url)}" alt="Fotografía de ${esc(p.name)}">
 <div class="row">${reaction('photoLike',d.liked?'♥ Te gusta':'♡ Me gusta',d.liked,d.likes)}${reaction("photoStyle","✨ Qué estilo",d.mine?.includes("style"),d.counts?.style||0)}${reaction("photoShot","📸 Gran toma",d.mine?.includes("shot"),d.counts?.shot||0)}${reaction("photoSave","Guardar",d.mine?.includes("save"),d.counts?.save||0)}${reaction('photoRepost',d.reposted?'↻ Reposteada':'↻ Repost',d.reposted,d.reposts)}</div>
 <h3 id="photo-comments" tabindex="-1">Comentarios</h3>${d.comments.map(c=>`<p class="comment"><b>${esc(c.name)}</b> ${esc(c.body)} ${c.appreciated?"♥ Reconocido por la autora":""} ${state.user?.id===p.id?btn(c.appreciated?"Quitar corazón":"Dar corazón","commentHeart",id+"|"+c.actor+"|"+Number(!c.appreciated)):""} ${state.user&&state.user.id!==c.actor?btn("Bloquear cuenta","blockAccount",c.actor,"model-text"):""}</p>`).join('')||'<p class="sub">Aún no hay comentarios.</p>'}
 ${p.demo?'<p class="sub">Puedes reaccionar y comentar en las fotos de perfiles publicados.</p>':!state.user?btn('Iniciar sesión para comentar','login'):d.commented?'<p>Ya comentaste esta publicación.</p>':`<form data-form="photoComment" data-id="${esc(id)}"><label>Tu comentario<textarea required name="message" rows="2" aria-describedby="comment-help"></textarea></label><small id="comment-help">Uno por foto · máximo 200 caracteres. Evita números y datos personales. Una IA revisará el texto.</small><button class="gold">Publicar</button><span class="bad" role="alert"></span></form>`}`);
 if(focusComments)document.querySelector('#photo-comments')?.focus();
}

export async function repostSection(){
 if(!state.db)return '';
 const items=await rpc('recent_reposts');
 const tiles=items.map(({photo:id})=>{
  const found=findPhoto(id);if(!found)return '';
  return btn(`<img src="${esc(found.m.url)}" alt="Foto reposteada de ${esc(found.p.name)}"><small>${esc(found.p.name)}</small>`,'photo',id,'model-tile');
 }).join('');
 return tiles?`<section class="section"><h2>↻ Fotos reposteadas</h2><div class="model-photos">${tiles}</div></section>`:'';
}

let feedObserver,feedRevision=0;
export function watchFeed(){
 const rev=++feedRevision;
 feedObserver?.disconnect();
 if(!state.user||!state.db)return;
 const posts=document.querySelectorAll('.post-actions');
 if(!posts.length)return;
 feedObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   const bar=entry.target,id=bar.querySelector('[data-action="feedLike"]').dataset.id;
   feedObserver.unobserve(bar);
   const previous=bar.dataset.interaction;
   rpc('photo_social',{target:id}).then(summary=>{
    if(summary&&bar.isConnected&&rev===feedRevision&&previous===bar.dataset.interaction)syncFeed(id,summary);
   }).catch(()=>{});
  }
 },{rootMargin:'160px'});
 posts.forEach(post=>feedObserver.observe(post));
}
function syncFeed(id,summary){
 for(const [action,on,label] of [['feedLike',summary.liked,summary.liked?'♥ Te gusta':'♡ Me gusta'],['feedRepost',summary.reposted,summary.reposted?'↻ Reposteada':'↻ Repost']]){
  for(const button of document.querySelectorAll('[data-action="'+action+'"]')){
   if(button.dataset.id!==id)continue;
   button.setAttribute('aria-pressed',String(Boolean(on)));button.textContent=label;
  }
 }
}
export async function socialAction(a,id,b){
 switch(a){
 case 'story': story(id);return;
 case 'storyNext': {const [p,i]=id.split(':');story(p,Number(i));return;}
 case 'storyLike': {
  const key='eleva-story-'+id,on=localStorage.getItem(key)!=='yes';
  localStorage.setItem(key,on?'yes':'no');b.setAttribute('aria-pressed',String(on));b.textContent=on?'♥ Te gusta':'♡ Me gusta';return;
 }
 case 'live':live();return;
 case 'liveEmoji':liveLine(id);return;
 case 'feedComments':
  await rpc('open_photo',{target:id});await photo(id,true);return;
 case 'feedLike':case 'feedRepost':{
  if(!state.user){await accountAction('login');return;}
  b.disabled=true;
  try{
   const summary=await rpc('photo_social',{target:id});
   if(!summary)throw Error('La publicación ya no está disponible.');
   const like=a==='feedLike',field=like?'liked':'reposted',enabled=!summary[field];
   b.closest('.post-actions').dataset.interaction=String(performance.now());
   await rpc('react_photo',{target:id,reaction:like?'like':'repost',enabled});
   syncFeed(id,{...summary,[field]:enabled});
  }finally{b.disabled=false;}
  return;
 }
 case 'photo':if(!findPhoto(id)?.p.demo)await rpc('open_photo',{target:id});await photo(id);return;
 case 'commentHeart':{const [target,author_id,on]=id.split('|');await rpc('heart_comment',{target,author_id,enabled:on==='1'});await photo(target);return;}
 case 'photoLike':case 'photoStyle':case 'photoShot':case 'photoSave':case 'photoRepost':
  if(!state.user){await accountAction('login');return;}
  b.disabled=true;
  try{await rpc('react_photo',{target:id,reaction:({photoLike:'like',photoRepost:'repost',photoStyle:'style',photoShot:'shot',photoSave:'save'})[a],enabled:b.getAttribute('aria-pressed')!=='true'});
   if(b.isConnected && document.querySelector('#dialog').open)await photo(id);
  }finally{b.disabled=false;}
 }
}
export async function socialSubmit(f){
 const msg=f.elements.message.value.trim();
 if(f.dataset.form==='liveChat'){if(msg)liveLine(msg);f.reset();return;}
 if(!msg || [...msg].length>200)throw Error('Escribe entre uno y doscientos caracteres.');
 if(/\p{N}/u.test(msg.normalize('NFKC')))throw Error('Quita los números del comentario.');
 const {data}=await state.db.auth.getSession();
 if(!data.session)throw Error('Inicia sesión para comentar.');
 const response=await fetch('/api/comments',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({photo:f.dataset.id,body:msg})});
 if(!response.ok)throw Error((await response.json()).message);
 if(f.isConnected && document.querySelector('#dialog').open)await photo(f.dataset.id);
}

let lastTap={};
document.addEventListener('pointerup',event=>{
 const img=event.target.closest('[data-double-like]');if(!img)return;
 const id=img.dataset.doubleLike,t=performance.now();
 if(lastTap.id===id&&t-lastTap.time<360){
  const button=document.querySelector('#dialog [data-action="photoLike"]');
  if(button&&!button.disabled){
   img.animate([{opacity:.55},{opacity:1}],{duration:220});
   if(button.getAttribute('aria-pressed')!=='true')button.click();
  }
  lastTap={};
 }else lastTap={id,time:t};
});
