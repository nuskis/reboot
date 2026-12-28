import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,startChoices,unplacedToday,workGoal,notices} from '../core.js';
import {CATALOG} from '../catalog.js';
const at=(h,m=0)=>new Date(2026,11,28,h,m).getTime(), min=60000;
const task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
function seed(){
 let s=change(initial(),'context',{location:'valladolid',work:true,train:false},at(5));
 s=change(s,'preferences',{wake:300},at(5));s=change(s,'routinePreferences',{location:'valladolid',breakfast:'yes'},at(5));
 for(const [name,start,end,sport] of [['Reunión',at(10),at(11),'work'],['Clase',at(13),at(14),'english'],['Cita',at(15,30),at(17,30),'normal']]) s=change(s,'plan',{name,start,end,sport},at(5));
 for(const key of ['morning-wash','coffee','bed:valladolid','air:valladolid','close-window:valladolid'])s=change(s,'record',{key},at(6,45));
 return s;
}
test('08:15: no se pierde desayuno ni preparación a favor de trabajo; 08:29 alterna tras 40 minutos',()=>{
 const n=at(8,15),s=seed(),snapshot=structuredClone(s),r=schedule(s,n);
 const prep=r.find(x=>x.task.catalogKey==='prep-breakfast'),breakfast=r.find(x=>x.task.catalogKey==='breakfast');
 assert.ok(prep&&breakfast&&prep.end<=breakfast.start);assert.deepEqual(s,snapshot);
 const w=task(s,'work'),active=change(s,'startNow',{id:w.id,workMinutes:40},n),next=schedule(active,n+14*min);
 assert.equal(next[0].task.id,w.id);assert.equal(next[0].seconds,2400);assert.notEqual(next[1].task.catalogKey,'work');
 assert.equal(workGoal(active,n),workGoal(s,n));assert.deepEqual(active.history,s.history);
 const done=change(active,'finish',{},n+40*min),after=schedule(done,n+40*min);
 assert.notEqual(after[0].task.catalogKey,'work');assert.ok(startChoices(done,n+40*min).some(x=>x.id===w.id));assert.ok(!after.some(x=>x.task.catalogKey==='rest'));
});
test('desayuno fuera de franja sigue pendiente y accionable, incluso cuando no cabe en la previsión',()=>{
 const n=at(8,15);let s=seed();const b=task(s,'breakfast'),p=task(s,'prep-breakfast');
 s=change(s,'defer',{id:p.id,minutes:120},n);
 const atLate=at(14,5),r=schedule(s,atLate),u=unplacedToday(s,atLate,r);
 assert.ok(u.some(t=>t.id===b.id)&&u.some(t=>t.id===p.id));assert.ok(notices(s,atLate,r).some(x=>x.includes('Desayunar')));
 assert.ok(startChoices(s,atLate).some(x=>x.id===b.id));assert.ok(!s.history.some(h=>h.id===b.id||h.id===p.id));
 const next=change(s,'omit',{id:b.id},atLate);assert.ok(!unplacedToday(next,atLate).some(t=>t.id===b.id));
});
test('apertura tardía no impide crear hábitos diarios de higiene ni cuidados animales; ubicación sigue válida',()=>{
 const n=at(16);let s=change(initial(),'context',{location:'valladolid',work:false,train:false},n);
 s=change(s,'catalogPreferences',{location:'valladolid',pets:true},n);
 for(const k of ['morning-wash','coffee','shower','care','pet-dry:valladolid','pet-wet-mid:valladolid']){
   assert.ok(task(s,k),k);const rows=schedule(s,n);
   assert.ok(rows.some(x=>(x.task.routineAnchorId??x.task.id)===task(s,k).id)||unplacedToday(s,n,rows).some(x=>x.id===task(s,k).id),k);
 }
 assert.ok(!task(s,'pet-dry:mataro'));
});
test('tras trabajar una actividad manual breve puede ocupar el hueco sin descanso obligatorio; seguir trabajando se permite',()=>{
 const n=at(9);let s=change(initial(),'context',{location:'other',work:true,train:false},n);
 s.tasks=s.tasks.filter(t=>t.catalogKey==='work');s.excluded=CATALOG.filter(d=>d.key!=='work').map(d=>'catalog:'+d.key);
 s=change(s,'add',{name:'Actividad personal sintética',minutes:10},n);
 const id=task(s,'work').id; s=change(s,'startNow',{id,workMinutes:40},n);
 const r=schedule(s,n+min);
 assert.equal(r[1].task.name,'Actividad personal sintética');s=change(s,'finish',{},n+40*min);
 assert.equal(schedule(s,n+40*min)[0].task.name,'Actividad personal sintética');
 assert.ok(startChoices(s,n+40*min).some(x=>x.id===id));
});
