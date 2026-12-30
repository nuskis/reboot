import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,refresh,schedule,notices,day,workGoal,worked,overdueCommitments,startChoices} from '../core.js';
import {CATALOG} from '../catalog.js';
import {mergeConcurrent} from '../sync-merge.js';
const at=(h,m=0,d=30)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const ctx=(s,n)=>change(s,'context',{location:'valladolid',work:true,train:false},n);
const work=s=>s.tasks.find(t=>t.catalogKey==='work');
function commitments(){
 let s=ctx(initial(),at(8,0,29));
 for(const [name,start,end,sport] of [['Cita A',13,14,'work'],['Cita B',15,16,'work'],['Cita C',16,20,'normal']]) s=change(s,'plan',{name,start:at(start,0,29),end:at(end,0,29),sport},at(8,0,29));
 return s;
}
test('30/12 11:31: tres compromisos anteriores no reservan ni descuentan trabajo de hoy',()=>{
 const n=at(11,31),s=ctx(commitments(),n),rows=schedule(s,n);
 assert.equal(overdueCommitments(s,n).length,3);assert.equal(work(s).seconds,workGoal(s,n));
 assert.ok(rows.some(r=>r.task.catalogKey==='work'));assert.ok(!rows.some(r=>r.task.fixedStart!=null));
 let next=s;for(const t of overdueCommitments(s,n))next=change(next,'removePlan',{id:t.id},n);
 assert.equal(work(next).seconds,work(s).seconds);assert.deepEqual(schedule(next,n).filter(r=>r.task.catalogKey==='work').map(r=>[r.start,r.seconds]),rows.filter(r=>r.task.catalogKey==='work').map(r=>[r.start,r.seconds]));
});
test('confirmar tarde con minutos reales, incluso durante otro cronómetro, no altera hoy ni duplica',()=>{
 const n=at(11,31);let s=ctx(commitments(),n),[a,b,c]=overdueCommitments(s,n);
 s=change(s,'startNow',{id:work(s).id,workMinutes:20},n);
 const active=structuredClone(s.active),before=structuredClone(s);
 assert.throws(()=>change(s,'confirmPlan',{id:a.id,completed:true},n),/minutos reales/);
 s=change(s,'confirmPlan',{id:a.id,completed:true,minutes:45},n);
 assert.deepEqual(s.active,active);assert.equal(worked(s,n),0);assert.equal(worked(s,at(22,0,29)),45*60);
 const h=s.history.find(h=>h.id===a.id&&h.status==='done');assert.equal(day(h.at),day(a.fixedStart));assert.deepEqual(h.task,a);
 assert.throws(()=>change(s,'confirmPlan',{id:a.id,completed:true,minutes:45},n));
 const concurrent=change(before,'confirmPlan',{id:a.id,completed:true,minutes:45},n);
 const merged=mergeConcurrent(before,s,concurrent);assert.ok(merged);assert.equal(merged.history.filter(h=>h.id===a.id&&h.status==='done').length,1);
 s=change(s,'confirmPlan',{id:b.id,completed:false},n);s=change(s,'confirmPlan',{id:c.id,completed:true},n);
 assert.equal(overdueCommitments(s,n).length,0);assert.equal(worked(s,at(22,0,29)),45*60);assert.equal(s.history.find(h=>h.id===b.id).reason,'plan-not-realized');
});
test('cerrar el día no convierte un compromiso vencido en una realización ni lo oculta',()=>{
 let s=commitments();s=change(s,'closeDay',{},at(23,0,29));
 assert.equal(overdueCommitments(s,at(11,31)).length,3);assert.ok(!s.history.some(h=>h.sport==='work'));
});
test('trabajo omitido sigue explícitamente recuperable; cancelar para replanificar no lo oculta',()=>{
 const n=at(11,31);let s=ctx(initial(),n);
 s=change(s,'omit',{id:work(s).id},n);
 assert.ok(!work(s));assert.ok(notices(s,n).some(x=>x.includes('trabajo sin plan')));
 s=change(s,'resumeWork',{},n);assert.equal(work(s).seconds,workGoal(s,n));assert.ok(schedule(s,n).some(r=>r.task.catalogKey==='work'));
 const id=work(s).id;s=change(s,'resumeWork',{},n);assert.equal(work(s).id,id);
});
test('saldo laboral de tarea antigua se reconcilia con los registros, sin modificar objetivo',()=>{
 const n=at(11,31);let s=ctx(initial(),n);work(s).seconds=60;
 s=refresh(s,n);assert.equal(work(s).seconds,workGoal(s,n));
});
test('serie/película no rellenan automáticamente 5/15 minutos, pero pueden elegirse voluntariamente',()=>{
 for(const [key,gap] of [['series',5],['film',15]]){
  const n=at(15),s=ctx(initial(),n);s.contexts[day(n)].work=false;
  s.tasks=s.tasks.filter(t=>t.catalogKey===key);s.excluded=CATALOG.filter(d=>d.key!==key).map(d=>'catalog:'+d.key);
  const withPlan=change(s,'plan',{name:'Cita',start:n+gap*min,end:at(18)},n);
  assert.ok(!schedule(withPlan,n).some(r=>r.task.catalogKey===key&&r.start<n+gap*min));
  assert.ok(startChoices(withPlan,n).some(x=>x.id===withPlan.tasks.find(t=>t.catalogKey===key).id));
 }
});
