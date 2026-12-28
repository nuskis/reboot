import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,startChoices,startBlockReason,workGoal} from '../core.js';
const at=(h,m=0)=>new Date(2026,11,28,h,m).getTime(), min=60000;
const row=(s,n,k)=>schedule(s,n).find(r=>r.task.catalogKey===k);
const task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
function seed({fixed=true,light=true,priority=true}={}){
 let s=change(initial(),'context',{location:'valladolid',work:fixed,train:true,trainPriority:priority},at(5));
 s=change(s,'preferences',{wake:300},at(5));
 if(fixed)for(const [name,start,end,sport] of [['Reunión',at(10),at(11),'work'],['Clase',at(13),at(14),'english'],['Cita',at(15,30),at(17,30),'normal']])s=change(s,'plan',{name,start,end,sport},at(5));
 s=change(s,'routinePreferences',{location:'valladolid',breakfast:'yes'},at(5));
 for(const k of ['morning-wash','coffee','bed:valladolid','air:valladolid','close-window:valladolid'])s=change(s,'record',{key:k},at(6,45));
 if(light)s=change(s,'record',{key:'prebreakfast'},at(6,56));
 return s;
}
test('06:58: preparación normal de cinco minutos no elimina el gimnasio viable',()=>{
 const now=at(6,58),s=seed(),snapshot=structuredClone(s),rows=schedule(s,now);
 assert.equal(rows[0].task.catalogKey,'gym-prepare');assert.equal(rows[0].start,now);
 assert.equal(row(s,now,'training').seconds,5400);assert.equal(row(s,now,'training').start,at(7,23));
 assert.equal(row(s,now,'breakfast').end,at(9,51));
 assert.ok(rows.some(r=>r.task.catalogKey==='care'&&r.start>=at(11)));
 assert.ok(rows.filter(r=>r.task.fixedStart!=null).every(r=>r.start===r.task.fixedStart&&r.end===r.task.fixedEnd));
 const ids=startChoices(s,now,rows).map(x=>x.id);
 assert.ok(ids.includes(task(s,'gym-prepare').id));
 for(const k of ['gym-out','training','prep-breakfast'])assert.ok(!ids.includes(task(s,k).id));
 assert.match(startBlockReason(s,task(s,'gym-out'),now,rows),/Prepararme/);
 assert.match(startBlockReason(s,task(s,'prep-breakfast'),now,rows),/después del entrenamiento/);
 assert.deepEqual(s,snapshot);assert.equal(workGoal(s,now),510*60);
});
test('la cadena se recalcula durante cada cronómetro hasta el desayuno sin duplicar registros',()=>{
 let s=seed(),now=at(6,58);
 for(const k of ['gym-prepare','gym-out','training','gym-back','care','shower','prep-breakfast','breakfast']){
  const r=schedule(s,now)[0];assert.equal(r.task.catalogKey,k);
  const seconds=r.routineSteps?.[0]?.seconds??r.seconds;
  const before=structuredClone(s.history);
  s=change(s,'start',{id:r.task.id,plannedSeconds:seconds},now);
  assert.deepEqual(s.history,before);
  assert.equal(schedule(s,now)[0].task.catalogKey,k);
  assert.ok(schedule(s,now).filter(r=>r.task.fixedStart!=null).every(r=>r.start===r.task.fixedStart&&r.end===r.task.fixedEnd));
  now+=seconds*1000;s=change(s,'finish',{},now);
 }
 assert.equal(now,at(9,51));assert.equal(s.history.filter(h=>h.catalogKey==='training'&&h.status==='done').length,1);
 assert.equal(s.history.filter(h=>h.catalogKey==='shower'&&h.status==='done').length,1);
 assert.equal(s.history.filter(h=>h.catalogKey==='breakfast'&&h.status==='done').length,1);
 assert.equal(schedule(s,now).find(r=>r.task.fixedStart!=null).start,at(10));
});
test('retraso real: no inventa una sesión ni salta un compromiso',()=>{
 const s=seed(),now=at(7,20),before=structuredClone(s);
 assert.ok(!row(s,now,'training'));
 assert.match(startBlockReason(s,task(s,'gym-prepare'),now),/hueco completo/);
 assert.throws(()=>change(s,'startNow',{id:task(s,'gym-prepare').id},now),/hueco completo/);
 assert.deepEqual(s,before);
});
test('avance parcial de una actividad manual respeta la pausa y conserva el resto',()=>{
 let s=initial(),now=at(8);s=change(s,'add',{name:'Actividad sintética',minutes:30},now);
 const id=s.tasks[0].id;s=change(s,'startNow',{id},now);now+=10*min;s=change(s,'partial',{},now);
 assert.equal(s.tasks[0].seconds,20*60);assert.ok(!startChoices(s,now).some(x=>x.id===id));
 assert.match(startBlockReason(s,s.tasks[0],now),/Aplazada/);
 now+=15*min;s=change(s,'startNow',{id},now);assert.equal(s.active.id,id);
 assert.equal(s.history.filter(h=>h.id===id&&h.status==='partial').length,1);
});
test('adelanto general: una actividad con franja posterior no queda bloqueada por su orden estimado',()=>{
 const now=at(9);let s=change(initial(),'context',{location:'valladolid',work:false,train:false},now);
 s.tasks=s.tasks.filter(t=>['shopping:valladolid','work'].includes(t.catalogKey));
 const t=task(s,'shopping:valladolid');assert.ok(t);t.ready=now+120*min;t.deferred=true;t.customDuration=true;t.seconds=20*60;
 assert.ok(startChoices(s,now).some(x=>x.id===t.id));
 s=change(s,'startNow',{id:t.id},now);assert.equal(s.active.id,t.id);
});
