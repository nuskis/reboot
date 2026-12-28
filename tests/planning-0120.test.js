import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,startChoices,advanceImpact,workGoal} from '../core.js';
import {CATALOG} from '../catalog.js';
const at=(h,m=0)=>new Date(2026,11,28,h,m).getTime(), min=60000;
const task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
const context=(n,work=true)=>change(initial(),'context',{location:'valladolid',work,train:false},n);
test('07:31: adelantar trabajo con desayuno aplazado, sin gimnasio y citas intactas',()=>{
 const n=at(7,31);let s=context(at(5));
 s=change(s,'routinePreferences',{location:'valladolid',breakfast:'yes'},at(5));
 for(const [name,start,end,sport] of [['Reunión',at(10),at(11),'work'],['Clase',at(13),at(14),'english'],['Cita',at(15,30),at(17,30),'normal']]) s=change(s,'plan',{name,start,end,sport},at(5));
 s=change(s,'defer',{id:task(s,'prep-breakfast').id,minutes:20},n);
 const before=structuredClone(s),work=task(s,'work'),next=change(s,'startNow',{id:work.id,workMinutes:25},n);
 assert.equal(next.active.id,work.id);assert.equal(next.active.segmentSeconds,1500);assert.equal(workGoal(next,n),workGoal(s,n));
 assert.deepEqual(next.history,s.history);assert.deepEqual(next.tasks.filter(t=>t.fixedStart!=null),before.tasks.filter(t=>t.fixedStart!=null));assert.equal(task(next,'prep-breakfast').ready,at(7,51));assert.ok(!task(next,'training'));assert.deepEqual(s,before);
});
test('almuerzo desplazado es aviso, nunca veto ni eliminación',()=>{
 const n=at(12,20);let s=context(n);
 s.tasks=s.tasks.filter(t=>['work','midmorning'].includes(t.catalogKey));s.excluded=CATALOG.filter(d=>!['work','midmorning'].includes(d.key)).map(d=>'catalog:'+d.key);
 task(s,'work').ready=at(12,35);
 s=change(s,'plan',{name:'Cita',start:at(13,15),end:at(14)},n);
 assert.ok(schedule(s,n).some(r=>r.task.catalogKey==='midmorning'));
 const before=structuredClone(s),next=change(s,'startNow',{id:task(s,'work').id,workMinutes:50},n),impact=advanceImpact(s,next,n);
 assert.ok(impact.meals.includes('Almorzar'),JSON.stringify(impact));assert.ok(task(next,'midmorning'));assert.deepEqual(next.history,s.history);assert.deepEqual(s,before);
});
test('trabajo divisible antes de cita: bloque corto válido, exceso rechazado',()=>{
 const n=at(9,57);let s=context(n);
 s=change(s,'plan',{name:'Fijo',start:at(10),end:at(11)},n);
 const id=task(s,'work').id;
 assert.ok(startChoices(s,n).some(c=>c.id===id));assert.equal(change(s,'startNow',{id,workMinutes:2},n).active.segmentSeconds,120);
 assert.throws(()=>change(s,'startNow',{id,workMinutes:4},n),/compromiso/);
});
test('escoger descanso después de la hora recomendada sin cerrar el día',()=>{
 const n=at(23);let s=context(n,false);
 s=change(s,'chooseRest',{minutes:7},n);assert.equal(s.tasks.find(t=>t.id===s.active.id).seconds,420);assert.ok(!s.closed?.['2026-12-28']);
 s=change(s,'finish',{},n+4*min);assert.equal(s.history.at(-1).seconds,240);
 const reading=task(s,'reading');assert.ok(startChoices(s,n+4*min).some(c=>c.id===reading.id));
});
