import {$,tg} from './ui.js';

const panel=$('#support-panel'),form=$('#support-form'),history=$('#support-history'),input=$('#support-question');
const fallback='No entendi bien tu pregunta o consulta, porfavor comunicate con uno de los administradores';
let user,request,version=0;
function append(label,text,ours=false,contact=false){
 const entry=document.createElement('div'),speaker=document.createElement('small');
 entry.className='chat-entry'+(ours?' mine':'');speaker.textContent=label;entry.append(speaker,document.createTextNode(text));
 if(contact){entry.append(document.createElement('br'));entry.insertAdjacentHTML('beforeend',tg())}
 history.append(entry);history.scrollTop=history.scrollHeight;
 return entry;
}
export function syncSupport(id){
 if(user===id)return;
 user=id;version++;request?.abort();request=null;panel.close();form.reset();
 form.querySelector('button').disabled=false;
 $('#support-options').hidden=false;history.replaceChildren();
 append('ELEVA','¿En qué te ayudo? Puedes consultar sobre planes, perfiles y funciones de la web.');
}
$('#support-trigger').addEventListener('click',()=>{panel.showModal();input.focus()});
panel.querySelector('.widget-close').onclick=()=>panel.close();
$('#support-options').onclick=e=>{const b=e.target.closest('button');if(b){input.value=b.textContent;form.requestSubmit()}};
form.onsubmit=async e=>{
 e.preventDefault();
 const question=input.value.trim();
 if(request||!question||question.length>500)return;
 const current=version;request=new AbortController();
 const timer=setTimeout(()=>{if(current===version)request?.abort()},11500);
 form.querySelector('button').disabled=true;$('#support-options').hidden=true;
 append('Tú',question,true);input.value='';
 const waiting=append('ELEVA','Consultando…');
 let answer;
 try{
  const res=await fetch('/api/support',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question}),signal:request.signal});
  if(res.ok)answer=await res.json();
 }catch{}finally{clearTimeout(timer)}
 if(current!==version)return;
 request=null;waiting.remove();
 const uncertain=answer?.handoff!==false||typeof answer.message!=='string';
 append('ELEVA',uncertain?fallback:answer.message,false,uncertain);
 form.querySelector('button').disabled=false;
 if(panel.open&&document.activeElement===form.querySelector('button'))input.focus();
};
