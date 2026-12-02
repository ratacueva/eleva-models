import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveSupport} from '../support.mjs';

const escalation='No entendi bien tu pregunta o consulta, porfavor comunicate con uno de los administradores';

test('El soporte público reconoce variantes y deriva consultas fuera del catálogo',async t=>{
 const previous=process.env.OPENAI_API_KEY;
 delete process.env.OPENAI_API_KEY;
 t.after(()=>{if(previous===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=previous});
 for(const [question,fragment] of [
  ['Hola, quiero saber el precio del paquete básico','S/ 35'],
  ['¿Puedo apagar las notificaciones?','Sonido'],
  ['Quisiera saber cómo mostrar mi portafolio','Mi panel']
 ]){
  const result=await resolveSupport(question);
  assert.equal(result.handoff,false);
  assert.ok(result.message.includes(fragment));
 }
 for(const question of ['Necesito un reembolso','Revisa mi contrato internacional']){
  assert.deepEqual(await resolveSupport(question),{message:escalation,handoff:true});
 }
 process.env.OPENAI_API_KEY='test';
 const classifier=t.mock.method(globalThis,'fetch',async()=>({
  ok:true,json:async()=>({choices:[{message:{content:'{"id":"publicar"}'}}]})
 }));
 assert.match((await resolveSupport('Necesito orientación para mi primera aparición')).message,/Mi panel/);
 classifier.mock.mockImplementation(async()=>({ok:true,json:async()=>({choices:[{message:{content:'{"id":"inventado"}'}}]})}));
 assert.deepEqual(await resolveSupport('Pregunta desconocida'),{message:escalation,handoff:true});
 classifier.mock.mockImplementation(async()=>{throw Error('offline')});
 assert.deepEqual(await resolveSupport('Otro caso desconocido'),{message:escalation,handoff:true});
});
