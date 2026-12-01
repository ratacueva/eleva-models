import {state,esc,btn,modal,rpc} from './ui.js';
import {previews} from './preview.js';
import {accountAction} from './account.js';

export function storyProfiles(){
 const real=state.profiles.filter(p=>!p.demo && p.stories.length);
 return [...real.sort((a,b)=>Number(b.extras.includes('Historia TOP'))-Number(a.extras.includes('Historia TOP'))),...previews.filter(p=>p.stories.length)];
}

function story(id,index=0){
 const p=storyProfiles().find(p=>p.id===id);
 const item=p?.stories[index];
 if(!item)return;
 const key='eleva-story-'+item.id,liked=localStorage.getItem(key)==='yes';
 modal(`<div class="kicker">${p.demo?'Historia de muestra':'Historia'} · ${index+1}/${p.stories.length}</div>
 <h2>${esc(p.name)}</h2>${p.demo?`<img class="portrait" alt="Historia de ${esc(p.name)}" src="${esc(item.url)}">`:`<video src="${esc(item.url)}" playsinline controls autoplay></video>`}
 <div class="row">${btn(liked?'♥ Te gusta':'♡ Me gusta','storyLike',item.id).replace('type="button"',`aria-pressed="${liked}" type="button"`)}
 ${p.stories.length>1?btn('Siguiente →','storyNext',id+':'+((index+1)%p.stories.length)):''}</div>`);
}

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
async function photo(id){
 const found=findPhoto(id);if(!found)return;
 const {p,m}=found,seq=++request;
 modal(`<div data-open-photo="${esc(id)}" aria-live="polite">Cargando foto…</div>`);
 const d=p.demo?{likes:0,reposts:0,comments:[]}:await rpc('photo_detail',{target:id});
 if(seq!==request||!document.querySelector('#dialog[open] [data-open-photo]'))return;
 if(!d){modal('<p>Foto no disponible.</p>');return;}
 const reaction=(kind,label,on,count)=>p.demo&&state.db?'':btn(label+' '+count,kind,id).replace('type="button"',`aria-pressed="${!!on}" type="button"`);
 modal(`<div class="kicker">${p.demo?'Publicación de muestra':'Publicación'}</div><h2>${esc(p.name)}</h2>
 <img class="portrait" src="${esc(m.url)}" alt="Fotografía de ${esc(p.name)}">
 <div class="row">${reaction('photoLike',d.liked?'♥ Te gusta':'♡ Me gusta',d.liked,d.likes)}${reaction('photoRepost',d.reposted?'↻ Reposteada':'↻ Repost',d.reposted,d.reposts)}</div>
 <h3>💬 Comentarios</h3>${d.comments.map(c=>`<p class="comment"><b>${esc(c.name)}</b> ${esc(c.body)}</p>`).join('')||'<p class="sub">Aún no hay comentarios.</p>'}
 ${p.demo&&state.db?'<p class="sub">Puedes reaccionar y comentar en las fotos de perfiles publicados.</p>':!state.user?btn('Iniciar sesión para comentar','login'):d.commented?'<p>Ya comentaste esta publicación.</p>':`<form data-form="photoComment" data-id="${esc(id)}"><label>Tu comentario<textarea required name="message" rows="2" aria-describedby="comment-help"></textarea></label><small id="comment-help">Uno por foto · máximo 200 caracteres. Evita números y datos personales. Una IA revisará el texto.</small><button class="gold">Publicar</button><span class="bad" role="alert"></span></form>`}`);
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
 case 'photo':await photo(id);return;
 case 'photoLike':case 'photoRepost':
  if(!state.user){await accountAction('login');return;}
  b.disabled=true;
  try{await rpc('react_photo',{target:id,reaction:a==='photoLike'?'like':'repost',enabled:b.getAttribute('aria-pressed')!=='true'});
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
