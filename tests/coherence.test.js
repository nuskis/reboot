import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,day,refresh,activityFits} from '../core.js';
import {CATALOG,definition} from '../catalog.js';
const at=(h,m=0,d=25)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const setup=(now=at(9),location='valladolid',work=false,train=false,s=initial())=>change(s,'context',{location,work,train},now);
const record=(s,key,now)=>change(s,'record',{key},now);
const rows=(s,now)=>schedule(s,now);
const get=(s,key)=>s.tasks.find(t=>t.catalogKey===key);
const entry=(s,key,now)=>rows(s,now).find(x=>x.task.catalogKey===key);
test('catálogo completo con clasificación explícita, esfuerzo, divisibilidad y modo noche',()=>{
 for(const d of CATALOG){assert.ok(d.priority,d.key);assert.ok(Number.isInteger(d.effort),d.key);assert.equal(typeof d.divisible,'boolean');assert.equal(typeof d.nightAllowed,'boolean');}
});
test('ducha matinal seguida de arreglarse, también en día de trabajo',()=>{
 for(const work of [false,true]){
  const s=setup(at(9),'mataro',work,false),sh=entry(s,'shower',at(9)),care=schedule(s,at(9)).find(r=>r.task.catalogKey==='care'&&r.task.routinePhase!=='outfit');
  assert.ok(sh&&care);assert.ok(sh.end<=care.start&&care.end<=at(13));
  assert.ok(care.seconds>=5*60&&care.seconds<=30*60);
 }
});
test('ducha tras entrenamiento, no por la noche por el mero hecho de declarar entreno',()=>{
 let s=setup(at(7),'valladolid',true,true);
 // A genuinely feasible work day: the tight six-hour case is covered by 0.10.0.
 s=change(s,'preferences',{workMinutes:300},at(7));
 const train=entry(s,'training',at(7)),sh=entry(s,'shower',at(7));
 assert.ok(train&&sh&&sh.start>=train.end&&sh.end<=train.end+120*min);
 assert.ok(!entry(s,'shower',at(21,18)));
 assert.equal(activityFits(s,get(s,'shower'),at(21,18),at(21,18),false),false);
 s=record(s,'shower',at(8));assert.ok(!get(s,'shower'));
 s=record(s,'training',at(11));assert.ok(get(s,'shower'));assert.ok(entry(s,'shower',at(11)));
 s=record(s,'shower',at(11,30));assert.ok(!get(s,'shower'));
});
test('modo noche tras cuidado real o previsto, con comida y compromisos respetados',()=>{
 let now=at(21,18),s=setup(now,'valladolid',false,false);
 let forecast=rows(s,now),n=forecast.findIndex(x=>x.task.catalogKey==='nightcare');
 assert.ok(n>=0);assert.ok(forecast.slice(n+1).every(x=>definition(x.task.catalogKey)?.nightAllowed));
 s=record(s,'nightcare',now);s=change(s,'plan',{name:'Compromiso',start:at(22,30),end:at(23,15)},now);
 forecast=rows(s,now);
 assert.ok(forecast.some(x=>x.task.catalogKey==='dinner'));
 assert.ok(forecast.some(x=>x.task.fixedStart===at(22,30)));
 assert.ok(forecast.every(x=>x.task.fixedStart!=null||definition(x.task.catalogKey)?.nightAllowed));
 assert.ok(!forecast.some(x=>x.task.catalogKey==='trash:valladolid'));
});
test('descanso no rellena una mañana sin esfuerzo; después de trabajo y con energía baja sí',()=>{
 let now=at(9),s=setup(now,'other',false,false);
 assert.notEqual(rows(s,now)[0].task.catalogKey,'rest');
 s=setup(now,'other',true,false);s=change(s,'record',{key:'work',minutes:50},now);
 assert.ok(entry(s,'rest',now));
 s=change(s,'preferences',{energy:'low'},now);assert.ok(entry(s,'rest',now));
});
test('domicilio, energía, tiempo personal y ausencia no generan cuotas ni deuda doméstica',()=>{
 const now=at(9);
 const maintenance=s=>rows(s,now).filter(x=>definition(x.task.catalogKey)?.priority==='maintenance').reduce((n,x)=>n+x.seconds/60,0);
 let v=setup(now),m=setup(now,'mataro'),o=setup(now,'other');
 assert.ok(maintenance(v)<=90&&maintenance(m)<=30&&maintenance(o)===0);
 assert.ok(!entry(m,'linen:mataro',now));
 assert.ok(rows(v,now).some(x=>definition(x.task.catalogKey)?.priority==='personal'));
 const beforeEnergy=maintenance(v);v=change(v,'preferences',{energy:'low'},now);assert.equal(maintenance(v),beforeEnergy);
 const old=get(v,'shopping:valladolid');v=setup(now,'other',false,false,v);assert.ok(get(v,old.catalogKey));assert.ok(rows(v,now).every(x=>!x.task.location));
});
test('colada por casa: no iniciar nueva carga pendiente ni lavar si no hay hueco de secado',()=>{
 let now=at(19),s=setup(now);
 s=change(s,'plan',{name:'Plan',start:at(19,30),end:at(22,30)},now);
 assert.ok(!entry(s,'laundry:valladolid',now));
 s=setup(at(9));s=record(s,'laundry:valladolid',at(9));assert.ok(get(s,'hang:valladolid'));assert.ok(entry(s,'hang:valladolid',at(9)).start>=at(10));
 s=record(s,'hang:valladolid',at(10));assert.ok(get(s,'collect-laundry:valladolid'));assert.ok(!entry(s,'collect-laundry:valladolid',at(10)));
 s=setup(at(9,0,26),'valladolid',false,false,s);
 assert.ok(entry(s,'collect-laundry:valladolid',at(9,0,26)).start>=at(10,0,26));
 s=setup(at(9,0,29),'valladolid',false,false,s);assert.ok(!get(s,'laundry:valladolid'));
 s=record(s,'collect-laundry:valladolid',at(10,0,29));assert.ok(get(s,'laundry:valladolid'));
});
test('previsión pura no destruye estado, avances, aplazamientos ni actividad en curso tras cuidado nocturno',()=>{
 const now=at(9);let s=setup(now);const task=get(s,'reading');
 s=change(s,'defer',{id:task.id,minutes:60},now);
 s=record(s,'nightcare',at(21));const copy=structuredClone(s);rows(s,at(21,18));assert.deepEqual(s,copy);assert.equal(get(s,'reading').id,task.id);
});
test('descanso laboral protege el siguiente tramo de actividades exigentes y no acumula trabajo antiguo',()=>{
 let now=at(9),s=setup(now,'valladolid',true,false);
 s=change(s,'preferences',{energy:'low'},now);s=change(s,'record',{key:'work',minutes:50},now);
 assert.ok(rows(s,now).filter(x=>x.start<now+10*min).every(x=>!['required','goal','maintenance'].includes(definition(x.task.catalogKey)?.priority)));
 const old=get(s,'work').id;
 s=setup(at(9,0,26),'valladolid',true,false,s);
 assert.notEqual(get(s,'work').id,old);
 assert.ok(s.history.some(h=>h.id===old&&h.status==='dayEnded'));
});
test('la recogida de ropa aplazada conserva la misma instancia y no afecta a otra vivienda',()=>{
 let s=setup(at(9));s=record(s,'laundry:valladolid',at(9));s=record(s,'hang:valladolid',at(10));
 const key='collect-laundry:valladolid';s=setup(at(11,0,26),'valladolid',false,false,s);
 const t=get(s,key);s=change(s,'defer',{id:t.id,minutes:120},at(11,0,26));
 s=setup(at(12,0,26),'mataro',false,false,s);
 assert.equal(get(s,key).id,t.id);assert.ok(!entry(s,key,at(12,0,26)));
 assert.ok(get(s,'laundry:mataro'));
});
