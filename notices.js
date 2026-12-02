import {$,esc,state,when,toast} from './ui.js';

const button=$('#notice-trigger'),panel=$('#notice-panel'),list=$('#notice-list'),badge=$('#notice-badge'),sound=$('#notice-sound');
let owner=null,channel,rows=[],generation=0,revision=0,sounded=new Set(),audio,soundOn=false,problem='',loading=false;
const belongs=id=>owner===id&&state.user?.id===id&&state.me?.status==='activa';
const preference=()=> 'eleva-notice-sound-'+owner;
function prepareAudio(){
 if(!soundOn||!owner)return;
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audio??=new Audio();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
}
function chime(){
 if(!soundOn||audio?.state!=='running')return;
 const time=audio.currentTime;
 for(const [offset,hz] of [[0,660],[.12,880]]){
  const tone=audio.createOscillator(),gain=audio.createGain(),start=time+offset;
  tone.frequency.value=hz;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.042,start+.018);
  gain.gain.exponentialRampToValueAtTime(.0001,start+.22);
  tone.connect(gain);gain.connect(audio.destination);tone.start(start);tone.stop(start+.23);
  tone.onended=()=>{tone.disconnect();gain.disconnect()};
 }
}
document.addEventListener('pointerdown',prepareAudio,{passive:true});
document.addEventListener('keydown',prepareAudio);
function paint(){
 const visible=rows.filter(n=>n.kind==='foto'||Date.parse(n.ends_at)>Date.now());
 const unread=visible.filter(n=>!n.read_at).length;
 button.hidden=!owner;badge.hidden=!unread;badge.textContent=String(unread);
 button.setAttribute('aria-label',unread?'Avisos recientes sin leer: '+unread:'Avisos');
 sound.textContent=soundOn?'Sonido activado':'Sonido desactivado';sound.setAttribute('aria-pressed',String(soundOn));
 $('#notice-read').hidden=!unread||loading||!!problem;
 $('#notice-status').textContent=problem||(loading?'Cargando avisos…':visible.length?'Últimos avisos de las modelos que sigues.':'Cuando una modelo que sigues publique una foto o historia, aparecerá aquí.');
 list.innerHTML=(loading||problem)?'':visible.map(n=>`<button type="button" class="notice-row ${n.read_at?'':'unread'}" data-notice="${esc(n.id)}">${n.read_at?'':'<small>Sin leer</small>'}<strong>${esc(n.model_name)}</strong> ${n.kind==='foto'?'publicó una foto':'compartió una historia'}<small>${esc(when(n.created_at))}</small></button>`).join('');
}
async function refresh(initial=false){
 const id=owner,seq=++revision;
 if(!id||!belongs(id))return;
 if(initial){loading=true;paint()}
 try{
  const {data,error}=await state.db.from('follow_notices').select('id,model_id,model_name,media_id,kind,ends_at,created_at,read_at').eq('recipient',id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(30);
  if(error)throw error;
  if(seq!==revision||!belongs(id))return;
  rows=data||[];problem='';
 }catch(error){
  if(seq!==revision||!belongs(id))return;
  rows=[];problem=['PGRST205','42P01'].includes(error?.code)?'Los avisos estarán disponibles cuando administración actualice Supabase.':'No se pudieron cargar los avisos. Vuelve a abrir la bandeja.';
 }finally{if(seq===revision&&belongs(id)){loading=false;paint()}}
}
export function syncNotices(id){
 if(id===owner)return;
 const active=++generation;
 if(channel){state.db?.removeChannel(channel);channel=null}
 owner=id;revision++;rows=[];sounded.clear();problem='';loading=false;panel.close();
 try{soundOn=!!id&&localStorage.getItem(preference())==='on'}catch{soundOn=false}
 paint();
 if(!id)return;
 channel=state.db.channel('avisos-'+id);
 const events={schema:'public',table:'follow_notices',filter:'recipient=eq.'+id};
 channel.on('postgres_changes',{...events,event:'INSERT'},event=>{
  const n=event.new;
  if(active!==generation||!belongs(id)||n.recipient!==id||sounded.has(n.id))return;
  sounded.add(n.id);if(sounded.size>160)sounded.delete(sounded.values().next().value);
  chime();if(!document.hidden)toast(n.model_name+(n.kind==='foto'?' publicó una foto.':' compartió una historia.'));
  refresh();
 }).on('postgres_changes',{...events,event:'UPDATE'},()=>{if(active===generation)refresh()});
 channel.subscribe(status=>{if(active===generation&&status==='SUBSCRIBED')refresh()});
 refresh();
}
button.onclick=()=>{if(owner){panel.showModal();refresh(true)}};
panel.querySelector('.widget-close').onclick=()=>panel.close();
sound.onclick=async()=>{
 soundOn=!soundOn;try{localStorage.setItem(preference(),soundOn?'on':'off')}catch{}
 paint();
 if(soundOn){prepareAudio();try{await audio?.resume();chime()}catch{}}
};
async function mark(ids){
 const id=owner;
 if(!ids.length||!belongs(id))return;
 const {error}=await state.db.rpc('read_follow_notices',{notice_ids:ids});
 if(!belongs(id))return;
 if(error)throw Error('No se pudo marcar como leído.');
 await refresh();
}
$('#notice-read').onclick=()=>mark(rows.filter(n=>!n.read_at).map(n=>n.id)).catch(e=>toast(e.message));
list.onclick=async e=>{
 const item=rows.find(n=>n.id===e.target.closest('button')?.dataset.notice),id=owner;
 if(!item||!belongs(id))return;
 try{
  if(!item.read_at)await mark([item.id]);
  if(!belongs(id)||!panel.open)return;
  const {reload}=await import('./account.js');await reload();
  if(!belongs(id)||!panel.open)return;
  const p=state.profiles.find(p=>p.id===item.model_id);
  const gallery=item.kind==='foto'?p?.gallery:p?.stories;
  const index=gallery?.findIndex(m=>m.id===item.media_id)??-1;
  if(index<0){await refresh();toast('La publicación ya no está disponible.');return}
  panel.close();
  if(item.kind==='foto'){const {socialAction}=await import('./social.js');await socialAction('photo',item.media_id)}
  else{const {playStory}=await import('./stories.js');playStory(p,index)}
 }catch{toast('No se pudo abrir la publicación. Vuelve a intentarlo.')}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&owner)refresh()});
setInterval(()=>{if(!document.hidden&&owner)refresh()},60000);
