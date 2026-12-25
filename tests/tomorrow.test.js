import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,previewTomorrow,tomorrowContext,context,sleepRecommendation,write,read} from '../core.js';
const at=(h,m=0,d=25)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const today=(now=at(19),location='valladolid')=>change(initial(),'context',{location,work:false,train:false},now);
const prepare=(s,now=at(19),options={})=>change(s,'prepareTomorrow',{date:day(now,1),location:'valladolid',work:false,train:true,wake:420,...options},now);
const addPlan=(s,now=at(19),d=26,start=10,end=11)=>change(s,'plan',{name:'Cita',start:at(start,0,d),end:at(end,0,d)},now);
const plan=(s)=>s.tasks.find(t=>t.fixedStart!=null);
test('contexto anticipado obligatorio, mañana únicamente, sin generar instancias de mañana ni modificar hoy',()=>{
 const now=at(19),original=today(now);
 assert.throws(()=>prepare(original,now,{date:day(now,2)}));
 assert.throws(()=>prepare(original,now,{work:undefined}));
 const s=prepare(original,now,{wake:null,location:'mataro'});assert.deepEqual(context(s,now),context(original,now));
 assert.deepEqual(tomorrowContext(s,now),{location:'mataro',work:false,train:true});assert.equal(previewTomorrow(s,now).wake,null);assert.equal(previewTomorrow(s,now).start,null);
 assert.deepEqual(s.tasks,original.tasks);assert.equal(s.nextId,original.nextId);assert.ok(!s.preferences.wake[day(now,1)]);
});
test('previsión reutiliza motor sobre copia, conserva IDs, historial, actividad iniciada y no inventa despertar',()=>{
 const now=at(19);let s=prepare(today(now),now,{wake:null,train:false});s=addPlan(s,now);
 const active=s.tasks.find(t=>t.catalogKey==='dinner');s=change(s,'start',{id:active.id},at(19,30));
 const before=structuredClone(s),p=previewTomorrow(s,at(19,35));
 assert.ok(p.rows.length);assert.equal(p.wake,null);assert.ok(p.rows.some(x=>x.task.id===plan(s).id));assert.deepEqual(s,before);
 p.plans[0].name='no modificar';assert.deepEqual(s,before);
});
test('mañana: compromisos válidos, sin solapes, editables o cancelables, pero no más allá',()=>{
 const now=at(19);let s=addPlan(prepare(today(now),now),now);
 assert.throws(()=>addPlan(s,now,27));assert.throws(()=>addPlan(s,now,26,10,12));assert.throws(()=>change(s,'plan',{name:'Cruza fecha',start:at(23,0,26),end:at(1,0,27)},now));
 const old=plan(s);s=change(s,'editPlan',{id:old.id,name:'Cita editada',start:at(12,0,26),end:at(13,0,26)},now);
 assert.equal(plan(s).id,old.id);assert.equal(plan(s).fixedStart,at(12,0,26));assert.ok(!schedule(s,now).some(x=>x.task.id===old.id));
 s=change(s,'removePlan',{id:old.id},now);assert.ok(!plan(s));assert.ok(s.history.some(h=>h.id===old.id&&h.status==='cancelled'));
});
test('hora habitual explícita se utiliza; compromiso anterior al despertar queda visible sin inventar tiempo',()=>{
 let now=at(19),s=today(now);s=change(s,'preferences',{energy:'auto',wake:540},now);s=prepare(s,now,{wake:null});s=addPlan(s,now,26,8,9);
 let p=previewTomorrow(s,now);assert.equal(p.wake,540);assert.equal(p.start,at(9,0,26));assert.ok(p.plans.some(t=>t.fixedStart<p.start));
});
test('actividades adicionales explícitas mañana se conservan con sus IDs, editables y no aparecen hoy',()=>{
 const now=at(19),date=day(now,1);let s=prepare(today(now),now);
 s=change(s,'addTomorrowExtra',{date,name:'Recoger paquete',minutes:15},now);const t=s.tasks.find(t=>t.tomorrowExtra);
 assert.ok(t);assert.ok(!schedule(s,now).some(x=>x.task.id===t.id));assert.ok(previewTomorrow(s,now).extras.some(x=>x.id===t.id));
 s=change(s,'editTomorrowExtra',{date,id:t.id,name:'Recoger pedido',minutes:20},now);assert.equal(s.tasks.find(x=>x.id===t.id).seconds,1200);
 s=change(s,'bedtime',{},now);s=refresh(s,at(9,0,26));assert.ok(s.tasks.some(x=>x.id===t.id&&x.name==='Recoger pedido'));
});
test('preparativo de entrenamiento opcional solo misma vivienda, no duplicado, y se retira si cambia contexto',()=>{
 const now=at(19);let s=prepare(today(now),now);let p=previewTomorrow(s,now);assert.equal(p.preparations.length,1);assert.equal(p.preparations[0].prepKind,'optional');
 const id=p.preparations[0].id;s=prepare(s,now);assert.equal(previewTomorrow(s,now).preparations[0].id,id);
 s=prepare(s,now,{train:false});assert.equal(previewTomorrow(s,now).preparations.length,0);
 s=prepare(s,now,{location:'mataro'});assert.equal(previewTomorrow(s,now).preparations.length,0);
});
test('preparativos explícitos distinguen necesario/opcional y no retrasan descanso ni inventan obligaciones',()=>{
 const now=at(21,30),date=day(now,1);let s=prepare(today(now),now,{train:false});
 s=change(s,'record',{key:'dinner'},now);s=change(s,'record',{key:'nightcare'},now);
 s=change(s,'addPreparation',{date,name:'Dejar documentación preparada',minutes:10,kind:'essential'},now);
 s=change(s,'addPreparation',{date,name:'Preparar algo opcional',minutes:90,kind:'optional'},now);
 let p=previewTomorrow(s,now);assert.equal(p.preparations.length,2);assert.ok(p.preparations.find(t=>t.prepKind==='essential').fits);assert.ok(!p.preparations.find(t=>t.prepKind==='optional').fits);
 assert.ok(schedule(s,now).filter(r=>r.task.prepareFor).every(r=>r.end<=sleepRecommendation(s,now)));
 const necessary=p.preparations.find(t=>t.prepKind==='essential');s=change(s,'done',{id:necessary.id},now);
 s=change(s,'bedtime',{},now);assert.ok(!s.tasks.some(t=>t.prepareFor));assert.ok(s.history.some(h=>h.id===necessary.id&&h.status==='done'));assert.ok(s.history.some(h=>h.prepareFor===date&&h.status==='dayEnded'));
 s=refresh(s,at(9,0,26));assert.ok(!s.tasks.some(t=>t.prepareFor));
});
test('al despertar tarde se recalcula desde hora real, sin nuevo contexto ni deuda, conservando compromiso',()=>{
 const now=at(19);let s=prepare(today(now),now,{wake:420,work:true});s=addPlan(s,now);
 const planId=plan(s).id;s=change(s,'bedtime',{},now);const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};write(storage,s);s=refresh(read(storage),at(9,30,26));assert.deepEqual(context(s,at(9,30,26)),{location:'valladolid',work:true,train:true});
 const rows=schedule(s,at(9,30,26));assert.ok(rows.every(r=>r.start>=at(9,30,26)));assert.ok(rows.some(r=>r.task.id===planId&&r.start===at(10,0,26)));assert.ok(!s.tasks.some(t=>t.prepareFor));assert.ok(!s.tasks.some(t=>t.catalogKey==='breakfast'&&t.date===day(now)));
 // Manual context change on the actual date retains appointments.
 s=change(s,'context',{location:'other',work:false,train:false},at(9,30,26));assert.ok(schedule(s,at(9,30,26)).some(r=>r.task.id===planId));assert.ok(schedule(s,at(9,30,26)).every(r=>!r.task.location));
});
test('cerrar hoy no bloquea compromisos futuros, sí compromisos de hoy; preparar mañana después del cierre no altera el sueño',()=>{
 const now=at(19);let s=addPlan(today(now),now);const id=plan(s).id;s=change(s,'bedtime',{},now);assert.ok(s.closed[day(now)]);assert.ok(s.tasks.some(t=>t.id===id));
 s=prepare(s,now);assert.equal(previewTomorrow(s,now).preparations.length,0);assert.ok(s.closed[day(now)]);
 let other=change(today(now),'plan',{name:'Hoy',start:at(20),end:at(21)},now);assert.throws(()=>change(other,'bedtime',{},now),/compromiso/);
});
test('reabrir el mismo día recupera preparativos explícitos; el cambio real de fecha no los arrastra',()=>{
 const now=at(19),date=day(now,1);let s=prepare(today(now),now,{train:false});
 s=change(s,'addPreparation',{date,name:'Dejar documentación',minutes:10,kind:'essential'},now);
 const t=s.tasks.find(t=>t.prepareFor);s=change(s,'bedtime',{},now);assert.ok(!s.tasks.some(x=>x.id===t.id));
 s=change(s,'reopen',{},now);assert.deepEqual(s.tasks.find(x=>x.id===t.id),t);
 s=change(s,'done',{id:t.id},now);s=change(s,'closeDay',{},now);s=change(s,'reopen',{},now);assert.ok(!s.tasks.some(x=>x.id===t.id));
});
