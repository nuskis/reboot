import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,refresh,schedule,workGoal,notices,day,canPostponeTomorrow} from '../core.js';
const at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(), min=60000, task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
const ctx=(n,location='valladolid')=>change(initial(),'context',{location,work:true,train:false},n);
const undo=(s,h,n)=>change(s,'undoCompletion',{id:h.id,at:h.at,record:h},n);
test('el saldo del jueves no se arrastra al viernes, incluso con un estado antiguo ya aplazado',()=>{
 const n=at(9,0,24),tomorrow=at(9,0,25);let s=ctx(n,'other');s=change(s,'record',{key:'work',minutes:100},n);
 const w=task(s,'work');assert.equal(canPostponeTomorrow(w),false);assert.throws(()=>change(s,'tomorrow',{id:w.id},n));
 Object.assign(w,{date:day(tomorrow),explicitTomorrow:true,dueSince:day(n)});
 s=change(s,'context',{location:'other',work:true,train:false},tomorrow);
 assert.equal(task(s,'work').seconds,workGoal(s,tomorrow));assert.equal(task(s,'work').workDay,day(tomorrow));assert.ok(s.history.some(h=>h.id===w.id&&h.status==='dayEnded'));
});
for(const [goal,expected,operation] of [[60,20,'finish'],[0,0,'finish'],[600,560,'partial']])test('cambiar objetivo activo a '+goal+' conserva cronómetro y recalcula saldo',()=>{
 const n=at(8);let s=ctx(n,'other');s=change(s,'startNow',{id:task(s,'work').id,workMinutes:40},n);
 const active=structuredClone(s.active);s=change(s,'preferences',{workMinutes:goal},n+10*min);assert.deepEqual(s.active,active);
 s=change(s,operation,{},n+40*min);assert.equal(task(s,'work')?.seconds??0,expected*60);assert.equal(s.history.filter(h=>h.catalogKey==='work'&&['done','partial'].includes(h.status)).reduce((a,h)=>a+h.seconds,0),40*60);
});
test('editar cita aplazada cambia modo y nombre, mantiene aplazamiento y no permite cambiar fecha separadamente',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'plan',{name:'Cita A',preparationMode:'complete',start:at(10),end:at(11)},n);
 const p=s.tasks.find(t=>t.planPrepFor);s=change(s,'defer',{id:p.id,minutes:20},n);
 assert.equal(canPostponeTomorrow(p),false);assert.throws(()=>change(s,'tomorrow',{id:p.id},n));
 s=change(s,'editPlan',{id:p.planPrepFor,name:'Cita B',preparationMode:'basic',start:at(12),end:at(13)},n);
 const next=s.tasks.find(t=>t.planPrepFor);assert.ok(next.name.includes('básica · Cita B'));assert.ok(!next.planPrepSteps.includes('am-makeup'));assert.equal(next.ready,n+20*min);assert.equal(next.planPrepDeadline,at(12));
 s=change(s,'defer',{id:next.id,minutes:240},n);assert.ok(notices(s,n).some(x=>x.includes('Preparación sin hueco')&&x.includes('Cita B')));
});
for(const legacy of [false,true])test('deshacer ducha compuesta revierte solo el lavado vinculado y recupera selección manual, legacy='+legacy,()=>{
 const n=at(8);let s=ctx(n);s=change(s,'hairToday',{key:'hair-wash'},n);
 s=change(s,'record',{key:'coffee'},n);const sh=task(s,'shower'),wash=task(s,'hair-wash');
 s=change(s,'startNow',{id:sh.id},n);s=change(s,'finish',{},n+25*min);
 if(legacy)for(const h of s.history){delete h.parentCompletionId;delete h.parentCompletionAt;}
 const parent=s.history.find(h=>h.id===sh.id&&h.status==='done'),child=s.history.find(h=>h.id===wash.id&&h.status==='done');
 assert.ok(child);s=undo(s,parent,n+26*min);
 assert.ok(!s.history.some(h=>h.id===child.id&&h.status==='done'));assert.ok(task(s,'hair-wash'));assert.ok(task(s,'shower'));assert.ok(s.history.some(h=>h.catalogKey==='coffee'&&h.status==='done'));
});
for(const legacy of [false,true])test('deshacer preparación compuesta no borra pasos realizados por separado, legacy='+legacy,()=>{
 const n=at(8);let s=ctx(n);
 s=change(s,'routineStep',{key:'am-hair',operation:'done'},n);
 s=change(s,'plan',{name:'Cita',preparationMode:'complete',start:at(10),end:at(11)},n);
 const p=s.tasks.find(t=>t.planPrepFor);s=change(s,'startNow',{id:p.id},n);s=change(s,'finish',{},n+p.seconds*1000);
 if(legacy)for(const h of s.history){delete h.parentCompletionId;delete h.parentCompletionAt;}
 const parent=s.history.find(h=>h.id===p.id&&h.status==='done');
 s=undo(s,parent,n+20*min);assert.ok(!s.history.some(h=>h.reason==='plan-preparation'));assert.ok(s.history.some(h=>h.routineKey==='am-hair'&&h.status==='done'));assert.ok(s.tasks.some(t=>t.planPrepFor===p.planPrepFor));
});
test('deshacer un agregado histórico no crea actividades del día anterior',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'hairToday',{key:'hair-wash'},n);const sh=task(s,'shower');
 s=change(s,'startNow',{id:sh.id},n);s=change(s,'finish',{},n+25*min);const h=s.history.find(h=>h.id===sh.id&&h.status==='done');
 s=change(s,'context',{location:'valladolid',work:true,train:false},at(8,0,29));s=undo(s,h,at(8,0,29));assert.ok(!s.history.some(x=>x.reason==='included-in-shower'));assert.ok(!task(s,'hair-wash'));
});
test('fusión de un registro compuesto con una adición independiente conserva la referencia al padre',async()=>{
 const {mergeConcurrent}=await import('../sync-merge.js');
 const n=at(8),base=ctx(n);let local=change(base,'hairToday',{key:'hair-wash'},n);
 const shower=task(local,'shower');local=change(local,'startNow',{id:shower.id},n);local=change(local,'finish',{},n+25*min);
 const remote=change(base,'add',{name:'Tarea sintética independiente',minutes:10},n);
 const merged=mergeConcurrent(base,local,remote);assert.ok(merged);
 const child=merged.history.find(h=>h.reason==='included-in-shower'),parent=merged.history.find(h=>h.id===child.parentCompletionId&&h.at===child.parentCompletionAt);assert.equal(parent.catalogKey,'shower');assert.ok(merged.tasks.some(t=>t.name==='Tarea sintética independiente'));
});
