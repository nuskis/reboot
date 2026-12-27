import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,previewTomorrow,schedule,refresh,notices,activityFits,activityWindow} from '../core.js';
import {workRowSeconds} from '../planner.js';
import {CATALOG} from '../catalog.js';
const at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const ctx=n=>change(initial(),'context',{location:'valladolid',work:true,train:false},n);
const meeting=(s,n,start,end,sport='work')=>change(s,'plan',{name:'Compromiso sintético',sport,start,end},n);
const work=s=>s.tasks.find(t=>t.catalogKey==='work');
test('reuniones fijas descuentan tiempo solo en previsión; editar el tipo o quitar devuelve hueco de trabajo',()=>{
 const n=at(8);let s=change(ctx(n),'preferences',{workMinutes:180},n);
 s=meeting(s,n,at(10),at(11),'normal');let t=s.tasks.find(t=>t.fixedStart!=null);
 assert.equal(workRowSeconds(schedule(s,n)),180*60);
 s=change(s,'editPlan',{id:t.id,name:t.name,sport:'work',start:t.fixedStart,end:t.fixedEnd},n);
 let before=structuredClone(s),r=schedule(s,n);assert.deepEqual(s,before);
 assert.equal(workRowSeconds(r),180*60);assert.equal(r.filter(x=>x.task.catalogKey==='work').reduce((n,x)=>n+x.seconds,0),120*60);
 assert.equal(work(s).seconds,180*60);assert.ok(!notices(s,n,r).some(x=>x.includes('No encaja todo el trabajo')));
 s=change(s,'removePlan',{id:t.id},n);assert.equal(workRowSeconds(schedule(s,n)),180*60);assert.equal(work(s).seconds,180*60);
});
test('reunión realizada requiere minutos reales, resta del pendiente y deshacer devuelve el compromiso original',()=>{
 const n=at(8);let s=change(ctx(n),'preferences',{workMinutes:180},n);s=meeting(s,n,at(10),at(11));const t=s.tasks.find(t=>t.sport==='work');
 assert.throws(()=>change(s,'done',{id:t.id},at(11)),/minutos reales/);
 s=change(s,'done',{id:t.id,minutes:45},at(11));
 assert.equal(work(s).seconds,135*60);const h=s.history.find(h=>h.id===t.id&&h.status==='done');assert.equal(h.seconds,45*60);
 s=change(s,'undoCompletion',{id:h.id,at:h.at},at(11,1));assert.equal(work(s).seconds,180*60);assert.ok(s.tasks.some(x=>x.id===t.id&&x.sport==='work'));
 assert.equal(workRowSeconds(schedule(s,at(11,1))),180*60); // vencida sin confirmar: no inventa tiempo
});
test('trabajo con previsión de reunión no persiste el descuento; cronómetro de trabajo y clase tienen tiempo real',()=>{
 const n=at(8);let s=change(ctx(n),'preferences',{workMinutes:100},n);s.excluded=CATALOG.filter(d=>d.key!=='work'&&d.key!=='rest').map(d=>'catalog:'+d.key);s=meeting(s,n,at(10),at(11));const t=s.tasks.find(t=>t.sport==='work');
 const r=schedule(s,n).find(x=>x.task.catalogKey==='work');assert.ok(r);assert.equal(r.seconds,40*60);
 s=change(s,'start',{id:work(s).id,plannedSeconds:r.planned},r.start);
 assert.equal(work(s).seconds,100*60);s=change(s,'finish',{},r.start+40*min);assert.equal(work(s).seconds,60*60);
 s=change(s,'start',{id:t.id},at(10));assert.equal(workRowSeconds(schedule(s,at(10,30))),60*60);
 s=change(s,'finish',{},at(10,50));assert.equal(work(s).seconds,10*60);
});
test('despertar explícito a las cinco adelanta rutina silenciosa, conserva las citas y aprovecha hueco completo viable',()=>{
 const n=at(21,30,27),date=day(n,1);let s=change(initial(),'context',{location:'valladolid',work:false,train:false},n);
 s=change(s,'prepareTomorrow',{date,location:'valladolid',work:true,train:true,wake:300},n);
 s.preferences.workMinutes={[date]:240};
 for(const [a,b] of [[at(10),at(11)],[at(11,30),at(12,30)],[at(15),at(17)]])s=meeting(s,n,a,b);
 const before=structuredClone(s),p=previewTomorrow(s,n);assert.deepEqual(s,before);
 assert.equal(p.start,at(5));assert.equal(p.rows[0].start,at(5));assert.equal(p.workPlanned,240*60);assert.equal(p.meetingPlanned,240*60);
 const gym=p.rows.find(x=>x.task.catalogKey==='training');assert.equal(gym.seconds,90*60);assert.equal(gym.start,at(6,30));assert.ok(!p.trainingMissing);
 assert.ok(p.rows.every((r,i)=>!i||r.start>=p.rows[i-1].end));assert.ok(p.rows.filter(r=>r.task.catalogKey?.startsWith('laundry:')).every(r=>r.start>=at(9)));
 // Same plan at real wake: never schedule before actual time.
 const actual=refresh(s,at(5,15));assert.ok(schedule(actual,at(5,15)).every(r=>r.start>=at(5,15)));
});

test('la apertura de fuerza se aplica por ubicación también al inicio directo',()=>{
 const n=at(5);for(const [location,opening] of [['valladolid',at(6,30)],['mataro',at(7)]]){
  let s=change(initial(),'context',{location,work:false,train:true},n);s.preferences={...s.preferences,wake:{default:300}};
  const t=s.tasks.find(t=>t.catalogKey==='training');assert.equal(activityWindow(s,t,n).start,opening);
  assert.ok(!activityFits(s,t,n,opening-min,false));assert.ok(activityFits(s,t,n,opening,false));
  const rows=schedule(s,n),gym=rows.find(x=>x.task.catalogKey==='training');assert.ok(gym&&gym.start>=opening);
  assert.equal(gym.seconds,(location==='valladolid'?90:120)*60);assert.ok(rows.every((r,i)=>!i||r.start>=rows[i-1].end));
 }
});
