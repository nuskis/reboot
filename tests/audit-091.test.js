import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,notices,day} from '../core.js';
import {acceptGoalBatches,goalBoost,progress} from '../goals.js';
const at=(h,d=28)=>new Date(2026,11,d,h).getTime(), min=60000;
const ctx=(n,location='other',work=false,train=false)=>change(initial(),'context',{location,work,train},n);
test('avisos: comida vencida no produce aviso obsoleto; compromiso que impide una comida vigente sí',()=>{
 const n=at(8),s=ctx(n);
 assert.ok(s.tasks.some(t=>t.catalogKey==='lunch'));
 assert.ok(!notices(s,at(18)).some(m=>m.includes('la comida')));
 assert.ok(!notices(s,at(23)).some(m=>m.includes('la cena')));
 let blocked=ctx(at(13));
 blocked=change(blocked,'plan',{name:'Cita sintética',start:at(13),end:at(17)},at(13));
 assert.ok(notices(blocked,at(13)).some(m=>m.includes('la comida')));
});
test('prioridad de objetivos no reutiliza progreso obsoleto al mismo instante',()=>{
 const n=at(15),g={id:'synthetic',name:'Sintético',metric:'duration',period:'week',start:'2026-12-01',target:15,actions:['english'],sources:['english']};
 const s=acceptGoalBatches(initial(),[{batch_id:'batch-audit',payload:[g]}]);
 assert.ok(goalBoost(s,{catalogKey:'english'},n)>0);
 s.history.push({catalogKey:'english',status:'done',seconds:900,at:n,id:1});
 assert.equal(goalBoost(s,{catalogKey:'english'},n),0);
});
test('objetivo recurrente especial conseguido de forma expresa vuelve a estar activo al periodo siguiente',()=>{
 const g={id:'synthetic',name:'Sintético',metric:'maintenance',period:'week',start:'2026-12-01',target:100,actions:[]};
 let s=acceptGoalBatches(initial(),[{batch_id:'batch-audit',payload:[g]}]);
 s=change(s,'goalEdit',{id:g.id,event:'marked',status:'achieved'},at(15,27));
 assert.equal(progress(s,s.goalData.goals[g.id],at(15,27)).status,'achieved');
 assert.equal(progress(s,s.goalData.goals[g.id],at(15,28)).status,'active');
});
test('auditoría: jornadas completas sin solapamiento, previsión pura, vivienda y compromiso protegidos',()=>{
 for(const [location,work,train,hour] of [['valladolid',true,true,7],['valladolid',false,false,10],['mataro',true,false,9],['other',false,false,11],['valladolid',false,true,11]]){
  const n=at(hour);let s=ctx(n,location,work,train);
  s=change(s,'plan',{name:'Cita sintética',start:at(16),end:at(16)+30*min},n);
  const before=structuredClone(s),rows=schedule(s,n);
  assert.deepEqual(s,before);
  assert.ok(rows.every((r,i)=>r.start>=n&&r.end>=r.start&&(!i||r.start>=rows[i-1].end)));
  assert.ok(rows.every(r=>!r.task.location||r.task.location===location));
  assert.ok(rows.some(r=>r.task.name==='Cita sintética'&&r.start===at(16)&&r.end===at(16)+30*min));
 }
});
