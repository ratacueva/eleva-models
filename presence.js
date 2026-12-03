import {state,connectionLabel} from './ui.js';

let owner=null,heartbeatTimer,pendingBeat,reading=false;

function request(name,args){
 return state.db.rpc(name,args).abortSignal(AbortSignal.timeout(6000));
}

async function refreshBadges(){
 if(reading||document.hidden||!state.db)return;
 const badges=Array.from(document.querySelectorAll('[data-presence-id]'));
 const models=new Map(state.profiles.filter(p=>!p.demo&&Object.hasOwn(p,'online')).map(p=>[p.id,p]));
 const ids=[...new Set(badges.map(b=>b.dataset.presenceId).filter(id=>models.has(id)))];
 if(!ids.length)return;
 const user=state.user?.id;
 reading=true;
 try{
  for(let start=0;start<ids.length;start+=100){
   const targets=ids.slice(start,start+100);
   let rows=[];
   try{
    const {data,error}=await request('visible_model_presence',{targets});
    if(!error)rows=data||[];
   }catch{/* A failed check is displayed as unavailable. */}
   if(state.user?.id!==user)return;
   const statuses=new Map(rows.map(r=>[r.model_id,r.online]));
   for(const id of targets)models.get(id).online=statuses.get(id)??null;
  }
  for(const badge of badges){
   const model=models.get(badge.dataset.presenceId);
   if(!model||!badge.isConnected)continue;
   const value=model.online===true?'on':model.online===false?'off':'unknown';
   badge.dataset.state=value;
   badge.textContent=connectionLabel(value);
  }
 }finally{reading=false}
}

function heartbeat(){
 if(!owner||pendingBeat||!state.db)return;
 const active=Promise.resolve(request('set_model_presence',{connected:true})).catch(()=>{});
 pendingBeat=active;
 active.finally(()=>{if(pendingBeat===active)pendingBeat=null});
}

export function syncModelPresence(me){
 const next=me?.role==='creadora'&&me.status==='activa'&&me.id===state.user?.id&&Object.hasOwn(me,'profile_services')?me.id:null;
 if(next===owner)return;
 clearInterval(heartbeatTimer);
 owner=next;
 if(next){
  heartbeat();
  heartbeatTimer=setInterval(heartbeat,25000);
 }
}

export async function endModelPresence(){
 const previous=owner;
 syncModelPresence(null);
 if(!previous)return;
 if(pendingBeat)await pendingBeat;
 if(state.user?.id===previous){
  try{await request('set_model_presence',{connected:false})}catch{/* An interrupted session expires automatically. */}
 }
}

setInterval(refreshBadges,15000);
function onResume(){if(!document.hidden){heartbeat();refreshBadges()}}
document.addEventListener('visibilitychange',onResume);
window.addEventListener('online',onResume);
