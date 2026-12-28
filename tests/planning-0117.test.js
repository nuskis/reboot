import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,startChoices,startBlockReason,workGoal} from '../core.js';
import {acceptGoalBatches} from '../goals.js';
const at=(h,m=0)=>new Date(2026,11,28,h,m).getTime(), min=60000, now=at(7,17);
const task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
function seed(){
 let s=change(initial(),'context',{location:'valladolid',work:true,train:false},at(5));
 s=change(s,'preferences',{wake:300},at(5));
 s=change(s,'routinePreferences',{location:'valladolid',breakfast:'yes'},at(5));
 for(const [name,start,end,sport] of [['Reunión',at(10),at(11),'work'],['Clase',at(13),at(14),'english'],['Cita',at(15,30),at(17,30),'normal']]) s=change(s,'plan',{name,start,end,sport},at(5));
 for(const k of ['morning-wash','coffee','bed:valladolid','air:valladolid','close-window:valladolid'])s=change(s,'record',{key:k},at(6,45));
 return s;
}
test('07:17 sin gimnasio: trabajar o preparar el desayuno ahora aunque su previsión sea posterior',()=>{
 const s=seed(),snapshot=structuredClone(s),rows=schedule(s,now);
 assert.ok(!rows.some(r=>r.task.catalogKey==='training'));
 assert.ok(rows.find(r=>r.task.catalogKey==='work').start>now);
 assert.ok(rows.find(r=>r.task.catalogKey==='prep-breakfast').start>now);
 for(const key of ['work','prep-breakfast']){
  const t=task(s,key);assert.ok(startChoices(s,now,rows).some(x=>x.id===t.id),key);
  const next=change(s,'startNow',{id:t.id},now);
  assert.equal(next.active.id,t.id);assert.equal(next.active.started,now);
  assert.equal(workGoal(next,now),workGoal(s,now));assert.deepEqual(next.history,s.history);
  assert.ok(schedule(next,now).filter(r=>r.task.fixedStart!=null).every(r=>r.start===r.task.fixedStart&&r.end===r.task.fixedEnd));
 }
 assert.deepEqual(s,snapshot);
 assert.match(startBlockReason(s,task(s,'breakfast'),now,rows),/Preparar el desayuno/);
 assert.throws(()=>change(s,'startNow',{id:task(s,'breakfast').id},now),/Preparar el desayuno/);
});
test('un horario laboral explícito sigue siendo un límite y no admite adelanto fuera de él',()=>{
 let s=seed();
 s=acceptGoalBatches(s,[{batch_id:'synthetic-work-window',payload:[{id:'work-window',name:'Horario sintético',metric:'criterion',period:'week',start:'2026-12-01',target:null,actions:['work'],sources:[],workWindows:{1:[[480,840],[900,1110]]}}]}]);
 assert.ok(!startChoices(s,now).some(c=>c.id===task(s,'work').id));
 assert.throws(()=>change(s,'startNow',{id:task(s,'work').id},now));
});
test('07:17: déficit laboral voluntario exige elección expresa, no altera el objetivo ni la cita',()=>{
 const s=seed(),t=task(s,'shower'),snapshot=structuredClone(s);
 assert.throws(()=>change(s,'startNow',{id:t.id},now),/reduciría el trabajo/);
 const n=change(s,'startNow',{id:t.id,allowWorkDeficit:true},now);
 assert.equal(n.active.id,t.id);assert.equal(workGoal(n,now),workGoal(s,now));assert.deepEqual(n.history,s.history);
 assert.ok(schedule(n,now).filter(r=>r.task.fixedStart!=null).every(r=>r.start===r.task.fixedStart&&r.end===r.task.fixedEnd));
 assert.deepEqual(s,snapshot);
});
test('confirmar déficit nunca permite saltar una dependencia o compromiso',()=>{
 const s=seed();
 assert.throws(()=>change(s,'startNow',{id:task(s,'breakfast').id,allowWorkDeficit:true},now),/Preparar el desayuno/);
 const blocked=change(s,'plan',{name:'Bloque sintético',start:now,end:now+60*min},now);
 assert.throws(()=>change(blocked,'startNow',{id:task(blocked,'shower').id,allowWorkDeficit:true},now),/Compromiso/);
});
test('una comida aplazada fuera de su franja se puede recuperar antes del límite',()=>{
 let s=seed();const t=task(s,'prep-breakfast');
 s=change(s,'defer',{id:t.id,minutes:300},now);
 assert.ok(startChoices(s,now).some(c=>c.id===t.id));
 const started=change(s,'startNow',{id:t.id},now);assert.equal(started.active.id,t.id);
});
