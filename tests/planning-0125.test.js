import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,startChoices,unplacedToday} from '../core.js';
const at=(h,m=0)=>new Date(2026,11,28,h,m).getTime(), min=60000, task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
const ctx=n=>change(initial(),'context',{location:'valladolid',work:true,train:false},n);
test('ducha con lavado parcial: conserva asociación y duración restante sin contabilizar dos veces',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'hairPreferences',{location:'valladolid',washEvery:3,maskEvery:0,waitMinutes:25},n);
 const shower=task(s,'shower'),hair=task(s,'hair-wash');
 s=change(s,'startNow',{id:shower.id},n);assert.equal(s.active.hairWashId,hair.id);
 s=change(s,'partial',{},n+16*min);assert.equal(task(s,'shower').seconds,540);assert.equal(task(s,'shower').hairWashId,hair.id);
 s=change(s,'startNow',{id:shower.id},n+20*min);assert.equal(s.active.hairWashId,hair.id);assert.equal(schedule(s,n+21*min)[0].seconds,540);
 s=change(s,'finish',{},n+29*min);assert.ok(!task(s,'hair-wash'));assert.equal(s.history.filter(h=>h.catalogKey==='hair-wash'&&h.status==='done').length,1);assert.equal(s.history.find(h=>h.catalogKey==='hair-wash'&&h.status==='done').seconds,null);
});
test('preparativo parcial: cambio de hora conserva avance y cancelar cita quita el pendiente obsoleto',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'plan',{name:'Cita sintética',start:at(10),end:at(11),preparationMode:'complete'},n);
 const p=s.tasks.find(t=>t.planPrepFor);s=change(s,'startNow',{id:p.id},n);s=change(s,'partial',{},n+min);
 const pending=s.tasks.find(t=>t.id===p.id),log=s.history.find(h=>h.id===p.id&&h.status==='partial');assert.ok(log);
 s=change(s,'editPlan',{id:p.planPrepFor,name:'Cita sintética',start:at(12),end:at(13),preparationMode:'complete'},n+2*min);
 assert.equal(s.tasks.find(t=>t.id===p.id).planPrepDeadline,at(12));assert.equal(s.tasks.find(t=>t.id===p.id).seconds,pending.seconds);
 s=change(s,'removePlan',{id:p.planPrepFor},n+3*min);assert.ok(!s.tasks.some(t=>t.planPrepFor===p.planPrepFor));assert.ok(s.history.some(h=>h.id===log.id&&h.status==='partial'&&h.seconds===log.seconds));assert.ok(!unplacedToday(s,n+3*min).some(t=>t.id===p.id));
});
test('avance parcial que alcanza la duración de preparación registra los pasos una sola vez',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'plan',{name:'Cita sintética',start:at(10),end:at(11),preparationMode:'complete'},n);
 const p=s.tasks.find(t=>t.planPrepFor);s=change(s,'startNow',{id:p.id},n);s=change(s,'partial',{},n+p.seconds*1000);
 assert.ok(!s.tasks.some(t=>t.planPrepFor));for(const key of p.planPrepSteps)assert.equal(s.history.filter(h=>h.routineKey===key&&h.status==='done').length,1);
});
