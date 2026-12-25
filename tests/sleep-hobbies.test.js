import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,day,sleepEnd,sleepRecommendation,refresh,read,write} from '../core.js';
import {definition} from '../catalog.js';
const at=(h,m=0,d=25)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const context=(now=at(9),location='valladolid',s=initial())=>change(s,'context',{location,work:false,train:false},now);
const record=(s,key,now)=>change(s,'record',{key},now);
const night=()=>record(record(context(at(20)),'dinner',at(21)),'nightcare',at(22));
const hobbies=(s,now)=>schedule(s,now,{onlyHobby:true,allowEveningLeisure:true}).filter(x=>definition(x.task.catalogKey)?.hobby);
test('22:16: acostarse es la única previsión principal, la lectura o música siguen como alternativa',()=>{
 const s=night(),now=at(22,16),rows=schedule(s,now);
 assert.deepEqual(rows.map(x=>x.task.catalogKey),['sleep']);assert.equal(rows[0].start,now);
 assert.ok(hobbies(s,now).some(x=>x.start===now));assert.ok(hobbies(s,now).every(x=>['reading','music'].includes(x.task.catalogKey)));
 assert.ok(!s.history.some(h=>h.catalogKey==='sleep'));
});
test('acostarse antes registra hora, cierra sin destruir avances ni duplicar registros y permite reabrir',()=>{
 let s=night(),now=at(22,16);const t=s.tasks.find(t=>t.catalogKey==='reading');s=change(s,'defer',{id:t.id,minutes:15},at(22));
 s=change(s,'bedtime',{},now);assert.equal(s.closed[day(now)],true);assert.ok(s.tasks.some(x=>x.id===t.id));assert.equal(s.history.find(h=>h.catalogKey==='sleep').at,now);assert.equal(schedule(s,now).length,0);
 s=change(s,'bedtime',{},now);assert.equal(s.history.filter(h=>h.catalogKey==='sleep').length,1);s=change(s,'reopen',{},now);assert.ok(!s.closed[day(now)]);assert.ok(s.tasks.some(x=>x.id===t.id));
});
test('no inventar despertador: hora y duración explícitas adelantan la recomendación, energía baja también',()=>{
 const now=at(21,30);let s=night();assert.equal(sleepRecommendation(s,now),at(22,15));
 s=change(s,'preferences',{energy:'low'},now);assert.equal(sleepRecommendation(s,now),at(21,30));
 s=change(s,'preferences',{energy:'auto',wake:360,wakeTomorrow:300,sleepMinutes:480},now);
 assert.equal(sleepRecommendation(s,now),at(21));assert.equal(s.preferences.wake.default,360);assert.equal(s.preferences.wake[day(now,1)],300);
 s=change(s,'preferences',{energy:'auto',wakeTomorrow:null},now);assert.equal(sleepRecommendation(s,now),at(22));
});
test('aprende de horas de acostarse tempranas sin tomar una sola noche como nueva rutina',()=>{
 let s=context(at(9));for(const d of [22,23,24]){s.contexts[day(at(19,45,d))]={location:'valladolid',work:false,train:false};s.history.push({catalogKey:'sleep',status:'done',at:at(19,45,d)});}
 assert.equal(sleepEnd(s,at(9)),at(19,45));
});
test('ubicación y cansancio filtran aficiones; fuera de casa no se presuponen materiales',()=>{
 const now=at(10);
 for(const loc of ['valladolid','mataro','other']){
  const s=context(now,loc),keys=hobbies(s,now).map(x=>x.task.catalogKey);
  assert.ok(keys.length);assert.ok(!keys.includes('solo')&&!keys.includes('leisure'));if(loc!=='valladolid')assert.ok(!keys.includes('miniatures')&&!keys.includes('puzzle')&&!keys.includes('decor'));if(loc==='other')assert.ok(!keys.includes('plant-hobby'));
  const low=change(s,'preferences',{energy:'low'},now);assert.ok(hobbies(low,now).every(x=>definition(x.task.catalogKey).effort<2));
 }
});
test('favoritos, variedad, omisión contextual y aplazamiento sin rechazo; exclusión persistente',()=>{
 const now=at(10);let s=context(now,'other');
 s=change(s,'hobbyPreference',{key:'music',value:'favorite'},now);assert.equal(hobbies(s,now)[0].task.catalogKey,'music');
 const t=s.tasks.find(t=>t.catalogKey==='music');s=change(s,'defer',{id:t.id,minutes:15},now);assert.ok(!s.history.some(h=>h.id===t.id));assert.equal(s.tasks.find(x=>x.id===t.id).ready,now+15*min);
 s=change(s,'omit',{id:t.id},now+15*min);assert.equal(s.history.find(h=>h.id===t.id).reason,'omit');assert.ok(!hobbies(s,now+15*min).some(x=>x.task.id===t.id));
 const next=at(10,0,26);s=context(next,'other',s);const m=s.tasks.find(t=>t.catalogKey==='music');s=change(s,'exclude',{id:m.id},next);assert.ok(!hobbies(s,next).some(x=>x.task.catalogKey==='music'));
});
test('ocio automático caduca sin deuda ni omisión; mantiene historial y decisiones antiguas',()=>{
 const now=at(9);let s=context(now);const t=s.tasks.find(t=>t.catalogKey==='reading');s=change(s,'defer',{id:t.id,minutes:15},now);
 s.tasks.push({id:900,name:'Tiempo a solas',catalogKey:'solo',seconds:1200,date:day(now),ready:now,partial:true},{id:901,name:'Dedicar tiempo a una afición',catalogKey:'leisure',seconds:1200,date:day(now),ready:now});
 const before=structuredClone(s.history);s=context(at(9,0,26),'valladolid',s);
 assert.ok(s.tasks.some(x=>x.id===900));assert.ok(!s.tasks.some(x=>x.id===901));assert.ok(s.tasks.some(x=>x.id===t.id));assert.deepEqual(s.history.slice(0,before.length),before);
 assert.ok(s.history.filter(h=>h.id===901).every(h=>h.status==='dayEnded'));
});
test('dormir nunca cierra un compromiso futuro ni una actividad iniciada',()=>{
 let s=night(),now=at(22,16);s=change(s,'plan',{name:'Cita',start:at(22,30),end:at(23,15)},now);
 assert.throws(()=>change(s,'bedtime',{},now),/compromiso/);assert.ok(schedule(s,now).some(x=>x.task.fixedStart===at(22,30)));
 s=night();const t=hobbies(s,now)[0].task;s=change(s,'start',{id:t.id},now);assert.throws(()=>change(s,'bedtime',{},now),/curso/);assert.equal(s.active.id,t.id);
});
test('solo patrones de rechazo repetidos en contexto comparable cambian la elección',()=>{
 const now=at(10);let s=context(now,'other');
 s=change(s,'hobbyPreference',{key:'music',value:'favorite'},now);
 const base=structuredClone(s);
 for(const d of [21,22,23,24]){
  s.contexts[day(at(10,0,d))]={location:'other',work:false,train:false};
  s.history.push({catalogKey:'music',status:'cancelled',reason:'omit',at:at(10,0,d)});
 }
 assert.equal(hobbies(base,now)[0].task.catalogKey,'music');
 assert.notEqual(hobbies(s,now)[0].task.catalogKey,'music');
 assert.equal(hobbies(s,at(18))[0].task.catalogKey,'music');
});
