const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plans={Básico:[35,8,3,15,6],Estándar:[55,12,7,20,12],Premium:[90,15,9,35,24]};
const extras={'Fotos HD':15,'Destacada':20,'Historia TOP':10};
const state={db:null,user:null,me:null,profiles:[],favs:new Set(),preview:true};
const tg=()=>'<a class="gold" href="https://t.me/sktr_wyst" target="_blank" rel="noopener">Contactar por Telegram</a>';
const link=(t,h,c='btn')=>`<a class="${c}" href="#${esc(h)}">${t}</a>`;
const btn=(t,a,v='',c='btn')=>`<button type="button" class="${c}" data-action="${a}" data-id="${esc(v)}">${t}</button>`;
const input=(t,n,v='',attrs='required',type='text')=>`<label>${t}<input type="${type}" name="${n}" value="${esc(v)}" ${attrs}></label>`;
const select=(t,n,opts,v='')=>`<label>${t}<select name="${n}">${opts.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select></label>`;
const form=(a,s,t,id='')=>`<form data-form="${a}" data-id="${esc(id)}">${s}<button class="gold">${t}</button><span class="bad" role="alert"></span></form>`;
const modal=s=>{const d=$('#dialog');$('#body').innerHTML=s;if(!d.open)d.showModal()};
const close=()=>$('#dialog').close();
export function listingStatus(p,media){
 const missing=[];
 if(p.status!=='activa')missing.push('La cuenta debe estar activa.');
 if(!p.plan||!(Date.parse(p.expires_at)>Date.now()))missing.push('Falta una membresía vigente.');
 if(p.verification!=='verificada')missing.push(p.verification==='en revisión'?'La identidad está en revisión.':'Falta la aprobación de identidad en administración.');
 if(!media.some(m=>m.kind==='foto'))missing.push('Falta una foto de galería en Mi panel → Publicaciones. Las historias y los borradores se guardan por separado.');
 const ready=missing.length===0,visible=ready&&p.published;
 const title=visible?'Visible en Inicio y Explorar':ready?'Listo para activar':'Pendiente de publicación';
 const help=missing.length?'<ul>'+missing.map(message=>'<li>'+message+'</li>').join('')+'</ul>':visible?'':'<p>La modelo puede pulsar Activar anuncio en Mi panel → Resumen con su membresía actual.</p>';
 return {ready,visible,html:'<div class="listing-status"><strong>'+title+'</strong>'+help+'</div>'};
}
let timer;const toast=t=>{clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',5000)};
const checked=async q=>{const {data,error}=await q;if(error)throw Error(error.message);return data};
const rpc=(name,args={})=>checked(state.db.rpc(name,args));
const when=v=>v?new Date(v).toLocaleString('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'}):'—';
const image=p=>`<img src="${esc(p.cover||p.gallery?.[0]?.url||'')}" alt="Retrato de ${esc(p.name)}" loading="lazy">`;
const membership=p=>{
 const tone={Básico:'blue',Estándar:'silver',Premium:'gold'}[p.plan];
 return tone?`<span class="membership" title="Membresía ${esc(p.plan)}"><b class="seal ${tone}" aria-hidden="true">✓</b> ${esc(p.plan)}${p.demo?' · demo':''}</span>`:'';
};
const card=p=>`<article class="card reveal"><a href="#perfil/${p.id}"><div class="cover">${image(p)}${p.extras?.includes('Destacada')?'<span class="badge">✦ Destacada</span>':''}</div><div class="card-info"><small class="card-category">${esc(p.specialty)}</small><h3>${esc(p.name)}</h3><div class="card-meta"><span>${esc(p.city)}</span>${membership(p)}</div></div></a>${(p.demo?'':btn(state.favs.has(p.id)?'♥':'♡','favorite',p.id,'heart').replace('type="button"',`aria-label="Favorito: ${esc(p.name)}" aria-pressed="${state.favs.has(p.id)}" type="button"`))}</article>`;
const prices=()=>`<div class="three">${Object.entries(plans).map(([k,[n,g,h,l,u]])=>`<article class="box reveal"><div class="kicker">7 días</div><h3>${k}</h3><strong>S/ ${n}</strong><ul><li>${g} fotos en galería</li><li>${u} subidas del anuncio al día</li><li>4 historias diarias, visibles ${h} h</li><li>Sala de muestra · ${l} min</li></ul>${btn('Contratar','contract',k,'gold')}</article>`).join('')}</div><p class="sub">Extras semanales: fotos HD +S/ 15 · destacada +S/ 20 · historia TOP +S/ 10.</p>${tg()}`;
export {membership,$,esc,plans,extras,state,tg,link,btn,input,select,form,modal,close,toast,checked,rpc,when,image,card,prices};
