import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,refresh,day,activityWindow,compatible} from '../core.js';
import {stamp,sleepEnd} from '../planner.js';
import {CATALOG} from '../catalog.js';
const at=(h,m=0,d=25)=>new Date(2026,11,d,h,m).getTime();
const setup=(now,location='valladolid',work=true,train=true)=>change(initial(),'context',{location,work,train},now);
const find=(s,key)=>s.tasks.find(t=>t.catalogKey===key);
test('todas las entradas del catálogo tienen franja o regla temporal',()=>{
 assert.ok(CATALOG.length>=60);
 for(const d of CATALOG)assert.ok(d.hours||d.window||d.prepFor||d.beforeBed,d.key);
});
test('21:18: nada de arreglarse, compras, trabajo, entrenamiento ni tareas ruidosas',()=>{
 const now=at(21,18);
 for(const s of [setup(now),setup(at(9))]){
  const rows=schedule(s,now);
  assert.equal(rows[0].task.catalogKey,'prep-dinner:valladolid');
  assert.ok(rows.some(x=>x.task.catalogKey==='nightcare'));
  for(const key of ['care','work','training','pole','shopping:valladolid','laundry:valladolid','floor:valladolid','bath:valladolid','dust:valladolid','bed:valladolid','air:valladolid'])assert.ok(!rows.some(x=>x.task.catalogKey===key),key);
  assert.ok(find(s,'shopping:valladolid'));assert.equal(compatible(s,find(s,'shopping:valladolid'),now),true);
 }
 const done=change(setup(at(9)),'record',{key:'dinner'},now);
 assert.equal(schedule(done,now)[0].task.catalogKey,'nightcare');
});
test('a distintas horas, cada propuesta conserva su franja preferida salvo recuperación de comidas principales',()=>{
 for(const location of ['valladolid','mataro','other']){
  const s=setup(at(7),location);
  for(const [h,m] of [[6,30],[9,0],[12,45],[14,15],[17,0],[19,45],[21,18],[22,15],[23,30]]){
   const now=at(h,m),rows=schedule(s,now);
   for(const r of rows){
    const w=activityWindow(s,r.task,now);
    const k=r.task.catalogKey??'',recovery=k==='breakfast'||k==='prep-breakfast'?stamp(now,780):k==='lunch'||k.startsWith('prep-lunch:')?stamp(now,1170):k==='dinner'||k.startsWith('prep-dinner:')?sleepEnd(s,now):w.end;
    assert.ok(r.start>=w.start&&r.end<=Math.max(w.end,recovery),k+' '+h+':'+m);
   }
  }
 }
});
test('compras aplazadas fuera de franja persisten y vuelven al día siguiente',()=>{
 let s=setup(at(9));const t=find(s,'shopping:valladolid');
 s=change(s,'defer',{id:t.id,minutes:12*60},at(9));
 assert.ok(!schedule(s,at(21,18)).some(x=>x.task.id===t.id));assert.ok(find(s,t.catalogKey));
 s=change(s,'context',{location:'valladolid',work:false,train:false},at(9,0,26));
 assert.equal(find(s,t.catalogKey).id,t.id);
 assert.ok(schedule(s,at(9,0,26)).some(x=>x.task.id===t.id));
});
test('autocuidado no genera deuda, conserva exclusiones y registro manual',()=>{
 let s=setup(at(9));const care=find(s,'care'),night=find(s,'nightcare');
 s=refresh(s,at(9,0,26));assert.ok(!find(s,'care')&&!find(s,'nightcare'));
 s=change(s,'context',{location:'valladolid',work:false,train:false},at(9,0,26));
 assert.notEqual(find(s,'care').id,care.id);assert.notEqual(find(s,'nightcare').id,night.id);
 assert.ok(s.history.some(h=>h.id===care.id&&h.status==='dayEnded'));
 s=change(s,'record',{key:'care'},at(21,18,26));assert.ok(s.history.some(h=>h.catalogKey==='care'&&h.status==='done'));
});
test('la franja nocturna se adapta a la hora de acostarse y no altera compromisos',()=>{
 let s=setup(at(18),'other',false,false);
 s=change(s,'preferences',{today:1200,energy:'auto'},at(18));
 const n=activityWindow(s,find(s,'nightcare'),at(18));assert.equal(n.start,at(18));assert.equal(n.end,at(20));
 s=change(s,'plan',{name:'Cita',start:at(19),end:at(20,30)},at(18));
 const rows=schedule(s,at(18)),p=rows.find(x=>x.task.name==='Cita');
 assert.equal(p.start,at(19));assert.equal(p.end,at(20,30));
 assert.ok(rows.filter(x=>x.task.catalogKey).every(x=>x.end<=at(20)));
});
test('una actividad ya iniciada conserva su temporizador tras pasar el límite',()=>{
 let s=setup(at(19,30));const t=find(s,'laundry:valladolid');
 s=change(s,'start',{id:t.id},at(19,30));
 assert.equal(schedule(s,at(21,18))[0].task.id,t.id);assert.equal(s.active.id,t.id);
 s=change(s,'finish',{},at(21,18));assert.ok(s.history.some(h=>h.id===t.id&&h.status==='done'));
});
