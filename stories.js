import {state,esc,modal,btn,close} from './ui.js';
import {readList,remember} from './discovery.js';

export const storySeen=p=>p.stories.length>0&&p.stories.every(s=>readList('stories-seen').includes(s.id));
let finish;
export function playStory(p,index=0){
 finish?.();const item=p?.stories[index];if(!item)return;
 const liked=localStorage.getItem('eleva-story-'+item.id)==='yes';
 modal(`<div class="kicker">${p.demo?'Historia de muestra':'Historia'} · ${index+1}/${p.stories.length}</div><h2>${esc(p.name)}</h2>
 <div class="story-stage" tabindex="0" aria-label="Izquierda para volver, derecha para avanzar. Mantén pulsado para pausar.">${p.demo?`<img src="${esc(item.url)}" alt="Historia de ${esc(p.name)}">`:`<video src="${esc(item.url)}" playsinline autoplay muted></video>`}</div>
 <div class="row">${btn('← Anterior','storyPrev')}${btn('Pausar','storyPause')}${btn('Siguiente →','storyForward')}${btn(liked?'♥ Te gusta':'♡ Me gusta','storyLike',item.id).replace('type="button"',`aria-pressed="${liked}" type="button"`)}</div>`);
 const dialog=document.querySelector('#dialog'),stage=dialog.querySelector('.story-stage'),video=stage.querySelector('video');
 let remaining=5500,start=performance.now(),timer,held,pressed=false,long=false,paused=false;
 const controller=new AbortController(),opts={signal:controller.signal};
 function stop(){clearTimeout(timer);clearTimeout(held);controller.abort();}
 finish=stop;
 function seen(){remember('stories-seen',item.id);const ring=[...document.querySelectorAll('[data-action="story"]')].find(b=>b.dataset.id===p.id)?.querySelector('.ring');ring?.classList.toggle('seen',storySeen(p));}
 function move(direction){if(!stage.isConnected)return;if(direction>0)seen();stop();const n=index+direction;if(n>=p.stories.length){close();return;}playStory(p,Math.max(0,n));}
 function pause(){if(paused)return;paused=true;remaining-=performance.now()-start;clearTimeout(timer);video?.pause();dialog.querySelector('[data-action="storyPause"]').textContent='Continuar';}
 function resume(){paused=false;start=performance.now();if(video)video.play().catch(()=>{});else timer=setTimeout(()=>move(1),Math.max(1,remaining));dialog.querySelector('[data-action="storyPause"]').textContent='Pausar';}
 stage.addEventListener('pointerdown',e=>{pressed=true;long=false;stage.setPointerCapture(e.pointerId);held=setTimeout(()=>{long=true;pause();},220);},opts);
 stage.addEventListener('pointerup',e=>{if(!pressed)return;pressed=false;clearTimeout(held);if(long){resume();return;}const bounds=stage.getBoundingClientRect();move(e.clientX-bounds.left<bounds.width/2?-1:1);},opts);
 stage.addEventListener('pointercancel',()=>{pressed=false;clearTimeout(held);if(long)resume();},opts);
 dialog.querySelector('[data-action="storyPrev"]').disabled=index===0;
 dialog.querySelector('[data-action="storyPrev"]').addEventListener('click',()=>move(-1),opts);
 dialog.querySelector('[data-action="storyForward"]').addEventListener('click',()=>move(1),opts);
 dialog.querySelector('[data-action="storyPause"]').addEventListener('click',()=>paused?resume():pause(),opts);
 dialog.addEventListener('close',stop,{once:true,signal:controller.signal});
 video?.addEventListener('ended',()=>move(1),opts);resume();
}
