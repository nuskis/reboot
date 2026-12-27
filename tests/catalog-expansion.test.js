import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,previewTomorrow,workGoal} from '../core.js';
import {CATALOG,definition,kind,realPending} from '../catalog.js';
const at=(h,m=0,d=26)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const ctx=(loc='valladolid',work=false,train=false,now=at(6),s=initial())=>change(s,'context',{location:loc,work,train},now);
const find=(s,key)=>s.tasks.find(t=>t.catalogKey===key);
const rows=(s,now=at(6))=>schedule(s,now);
const row=(s,key,now=at(6))=>rows(s,now).find(x=>x.task.catalogKey===key);
test('catálogo: claves únicas, franjas, duración, categorías, aprendizaje libre y referencias válidas',()=>{
 assert.equal(new Set(CATALOG.map(d=>d.key)).size,CATALOG.length);
 assert.ok(CATALOG.length>130);
 for(const d of CATALOG){
  assert.ok(d.minutes>0&&d.interval>0&&d.priority,d.key);
  assert.ok(d.hours||d.window||d.prepFor||d.beforeBed,d.key);
  for(const key of [d.supersedes,d.requiresRecent,d.after].filter(Boolean))assert.ok(definition(key),key);
 }
 for(const k of ['english','catalan','ai','coding','history'])assert.equal(definition(k).category,'learning');
 assert.equal(definition('professional-learning').category,'professional');
});
test('viviendas: detalle por zonas sin duplicar generales; Mataró colaboración ligera, fuera ninguna',()=>{
 const s=ctx(),r=rows(s);
 for(const k of ['tidy','kitchen','bath','floor','dust'])assert.ok(!r.some(x=>x.task.catalogKey===k+':valladolid'));
 assert.equal(new Set(CATALOG.filter(d=>d.room).map(d=>d.room)).size,9);
 assert.ok(r.some(x=>definition(x.task.catalogKey)?.room));
 for(const loc of ['mataro','other']){
  const x=ctx(loc),rs=rows(x);
  assert.ok(!rs.some(r=>definition(r.task.catalogKey)?.collaborationOnly));
  if(loc==='mataro')assert.ok(rs.some(r=>definition(r.task.catalogKey)?.homeKind));
  if(loc==='other')assert.ok(!rs.some(r=>r.task.location));
 }
});
test('compatibilidad: historial de tarea general evita su desglose inmediato; aplazamiento antiguo y exclusión preservados',()=>{
 let s=ctx();const legacy={id:s.nextId++,catalogKey:'floor:valladolid',name:'Limpiar los suelos',seconds:1500,location:'valladolid',date:day(at(6)),ready:at(6)};s.tasks.push(legacy);s=change(s,'defer',{id:legacy.id,minutes:1},at(6));
 assert.equal(find(s,'floor:valladolid').id,legacy.id);
 assert.ok(!rows(s,at(7)).some(r=>definition(r.task.catalogKey)?.supersedes===legacy.catalogKey));
 s=change(s,'record',{key:'floor:valladolid'},at(8));
 s=refresh(s,at(9));assert.ok(s.history.some(h=>h.id===legacy.id&&h.status==='done'));
 s=ctx('valladolid',false,false,at(6,0,27),s);
 assert.ok(!find(s,'mop:valladolid'));assert.ok(!find(s,'vacuum:valladolid'));
});
test('fregar solo tras aspirar; colada conserva las fases reales y Mataró no arranca automáticamente',()=>{
 let s=ctx();for(const r of rows(s).filter(r=>definition(r.task.catalogKey)?.homeGroup==='mop'))for(const k of definition(r.task.catalogKey).homeBefore)assert.ok(row(s,k).end<=r.start);
 assert.ok(!find(s,'hang:valladolid'));s=change(s,'record',{key:'laundry:valladolid'},at(9));assert.ok(find(s,'hang:valladolid'));
 assert.ok(row(s,'hang:valladolid',at(9)).start>=at(10));
 assert.ok(!row(ctx('mataro'),'laundry:mataro'));
});
test('animales: responsabilidad explícita por vivienda, horarios concretos y sin deuda de comida',()=>{
 let s=ctx();assert.ok(!find(s,'pet-dry:valladolid'));
 s=change(s,'catalogPreferences',{location:'valladolid',pets:true},at(6));
 for(const [k,h] of [['pet-dry',9],['pet-wet-mid',14],['pet-wet-night',21]]){
  const r=row(s,k+':valladolid');assert.ok(r,k);assert.ok(Math.abs(r.start-at(h))<=60*min,k);
 }
 assert.ok(!rows(s,at(21,3)).some(x=>['pet-dry:valladolid','pet-wet-mid:valladolid'].includes(x.task.catalogKey)));
 s=ctx('mataro',false,false,at(9),s);assert.ok(!rows(s,at(9)).some(x=>definition(x.task.catalogKey)?.category==='pets'));
 s=ctx('valladolid',false,false,at(9,0,27),s);assert.ok(!s.tasks.some(t=>t.catalogKey?.startsWith('pet-')&&t.date<day(at(9,0,27))));
});
test('ocio con recursos y duraciones completas, no deuda ni materiales inventados fuera',()=>{
 let s=ctx('other');assert.ok(!find(s,'games'));assert.ok(!find(s,'film'));assert.ok(!find(s,'craft'));
 s=change(s,'catalogPreferences',{location:'other',screen:true},at(6));
 assert.ok(find(s,'games'));assert.ok(find(s,'film'));
 assert.equal(definition('film').divisible,false);assert.equal(definition('film').minutes,110);
 assert.equal(definition('puzzle').divisible,false);
 for(const r of rows(s))if(definition(r.task.catalogKey)?.hobby&&!definition(r.task.catalogKey).divisible)assert.equal(r.partial,false);
 assert.equal(realPending(find(s,'film')),false);
});
test('formación profesional no se cuenta como trabajo y requiere autorización y jornada',()=>{
 let s=ctx();s=change(s,'catalogPreferences',{location:'valladolid',professional:true},at(6));assert.ok(!find(s,'professional-learning'));
 s=ctx('valladolid',true,false,at(6),s);assert.ok(find(s,'professional-learning'));assert.equal(kind(find(s,'professional-learning')),'goal');
 const before=workGoal(s,at(6)),worked=s.history.filter(h=>h.catalogKey==='work').length;
 s=change(s,'record',{key:'professional-learning'},at(9));assert.equal(workGoal(s,at(6)),before);assert.equal(s.history.filter(h=>h.catalogKey==='work').length,worked);
});
test('viaje: solo necesidades elegidas, previa sin mutación, edición sin duplicar, traslado después de llegada',()=>{
 let s=ctx();s=change(s,'prepareTomorrow',{date:day(at(6,0,27)),location:'other',work:false,train:false},at(17));
 const data={name:'Viaje',sport:'travel',origin:'Origen',destination:'Destino',transport:'train',start:at(9,0,27),end:at(12,0,27),needs:['trip-bag','trip-unpack']};
 s=change(s,'plan',data,at(17));const trip=s.tasks.find(t=>t.trip),bag=s.tasks.find(t=>t.tripId===trip.id&&t.catalogKey==='trip-bag');
 assert.ok(bag);assert.equal(s.tasks.filter(t=>t.tripId===trip.id).length,2);
 const before=structuredClone(s),p=previewTomorrow(s,at(17));assert.deepEqual(s,before);
 const unpack=p.rows.find(x=>x.task.catalogKey==='trip-unpack');assert.ok(unpack&&unpack.start>=data.end);
 s=change(s,'editPlan',{...data,id:trip.id},at(17));assert.equal(s.tasks.find(t=>t.catalogKey==='trip-bag').id,bag.id);
 s=change(s,'removePlan',{id:trip.id},at(17));assert.ok(!s.tasks.some(t=>t.tripId===trip.id));
});
test('noche: no mantenimiento periódico ni compras, ni objetivos o aficiones que desplacen el descanso',()=>{
 const s=ctx('valladolid',false,false,at(21,18));const r=rows(s,at(21,18));
 assert.ok(!r.some(x=>definition(x.task.catalogKey)?.careType||definition(x.task.catalogKey)?.priority==='maintenance'));
 assert.ok(r.some(x=>x.task.catalogKey==='nightcare'));
});
