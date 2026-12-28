import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,refresh,schedule,startChoices,day,estimate,workGoal} from '../core.js';
import {CATALOG,definition,frequencyLead} from '../catalog.js';
import {domesticNeed} from '../home-planning.js';
import {rotationReady,workRowSeconds} from '../planner.js';
import {acceptGoalBatches,progress} from '../goals.js';
const min=60000,at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(),task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
function isolated(keys,n=at(15),location='other',work=false,s=initial()){
 s=change(s,'context',{location,work,train:false},n);
 s.excluded=CATALOG.filter(d=>!keys.includes(d.key)&&!keys.some(k=>definition(k)?.supersedes===d.key)).map(d=>'catalog:'+d.key);
 s.tasks=s.tasks.filter(t=>keys.includes(t.catalogKey));return s;
}
const row=(s,n,k)=>schedule(s,n).find(r=>r.task.catalogKey===k);
test('aplazar ocio requiere dos actividades distintas reales; ni esperar, ni descansar, ni duplicar cuentan; sigue elegible',()=>{
 const n=at(15);let s=isolated(['reading','rest','music','english'],n);
 const id=task(s,'reading').id;s=change(s,'defer',{id},n);
 assert.equal(task(s,'reading').rotationAfter,n);
 assert.ok(!rotationReady(s,task(s,'reading'),n+120*min));
 assert.ok(startChoices(s,n).some(c=>c.id===id));
 s=change(s,'record',{key:'rest'},n+5*min);
 s=change(s,'record',{key:'music'},n+10*min);
 s=change(s,'record',{key:'music'},n+20*min);
 assert.ok(!rotationReady(s,task(s,'reading'),n+21*min));
 assert.ok(!row(s,n+21*min,'reading')||row(s,n+21*min,'reading').start>n+21*min);
 s=change(s,'record',{key:'english'},n+30*min);
 assert.ok(rotationReady(s,task(s,'reading'),n+31*min));
 assert.ok(row(s,n+31*min,'reading'));
 s=change(s,'defer',{id},n+31*min);
 assert.ok(!rotationReady(s,task(s,'reading'),n+32*min));
 const next=at(15,0,29);s=change(s,'context',{location:'other',work:false,train:false},next);
 assert.notEqual(task(s,'reading').id,id);assert.ok(rotationReady(s,task(s,'reading'),next));
});
test('repetición manual sin objetivo, automática únicamente mientras el objetivo aplicable queda pendiente',()=>{
 const n=at(15);let s=isolated(['reading'],n);
 s=change(s,'record',{key:'reading'},n);
 assert.ok(!row(s,n+120*min,'reading'));assert.ok(startChoices(s,n+min).some(c=>c.id===task(s,'reading').id));
 const g={id:'synthetic-reading',name:'Lectura sintética',metric:'duration',period:'week',start:day(n),target:30,actions:['reading'],sources:['reading']};
 s=acceptGoalBatches(s,[{batch_id:'synthetic-repeat',payload:[g]}]);
 assert.ok(row(s,n+120*min,'reading'));s=change(s,'startNow',{id:task(s,'reading').id},n+120*min);
 s=change(s,'finish',{},n+150*min);
 assert.equal(progress(s,s.goalData.goals[g.id],n+150*min).value,30);
 assert.ok(!row(s,n+210*min,'reading'));
 assert.ok(startChoices(s,n+155*min).some(c=>c.id===task(s,'reading').id));
});
test('franja flexible de mantenimiento de bajo impacto, nunca adelanta necesidades diarias ni dependencias',()=>{
 const n=at(10),d=definition('bath-mirror:valladolid');let s=initial();
 for(let i=22;i<=28;i++)s.contexts[day(at(10,0,i))]={location:'valladolid',work:false,train:false};
 s.homeIntroduced={valladolid:day(at(10,0,22))};s.history.push({catalogKey:d.key,status:'done',at:at(10,0,22)});
 assert.equal(frequencyLead(d),1);const need=domesticNeed(s,d,n,frequencyLead(d));
 assert.equal(need.due,false);assert.equal(need.early,true);
 s=change(s,'context',{location:'valladolid',work:false,train:false},n);assert.ok(task(s,d.key));
 assert.equal(frequencyLead(definition('pet-water:valladolid')),0);
 assert.equal(frequencyLead(definition('hang:valladolid')),0);
 assert.equal(frequencyLead(definition('plants:valladolid')),0);
 const later=at(10,0,30);s.contexts[day(at(10,0,29))]={location:'valladolid'};s.contexts[day(later)]={location:'valladolid'};
 assert.ok(domesticNeed(s,d,later,frequencyLead(d)).score>need.score);
});
test('tras trabajar se propone una tarea doméstica viable antes de ocio, sin mover cita',()=>{
 const n=at(15);let s=isolated(['work','reading','counter-tidy:valladolid'],n,'valladolid',true);
 s=change(s,'record',{key:'work',minutes:40},n);
 s=change(s,'plan',{name:'Cita sintética',start:n+20*min,end:n+40*min},n);
 const r=schedule(s,n);assert.equal(r[0].task.catalogKey,'counter-tidy:valladolid');
 assert.ok(r.some(x=>x.task.fixedStart===n+20*min&&x.end===n+40*min));
});
test('hueco corto: mejora doméstica divisible conserva avance real y saldo, cita fija intacta',()=>{
 const n=at(15),k='office-sort:valladolid',d=definition(k);let s=isolated([k],n,'valladolid');
 if(!task(s,k))s.tasks.push({catalogKey:k,id:s.nextId++,name:d.name,seconds:d.minutes*60,location:d.location,date:day(n),ready:n,deferred:true});
 s=change(s,'plan',{name:'Compromiso sintético',start:n+10*min,end:n+60*min},n);
 const c=startChoices(s,n).find(x=>x.id===task(s,k).id);assert.equal(c.seconds,600);assert.ok(c.planned>c.seconds);
 s=change(s,'startNow',{id:c.id},n);s=change(s,'finish',{},n+10*min);
 assert.ok(s.history.some(h=>h.id===c.id&&h.status==='partial'&&h.seconds===600));assert.ok(task(s,k).seconds>0);
 assert.ok(s.tasks.some(t=>t.fixedStart===n+10*min&&t.fixedEnd===n+60*min));
});
test('duración aprendida suma tramos reales de una misma tarea y no inventa avance desconocido',()=>{
 const n=at(15);let s=isolated(['reading'],n);const t=task(s,'reading');
 for(const [id,d] of [[901,25],[902,26],[903,27]]){
  s.contexts[day(at(15,0,d))]={location:'other',work:false,train:false};
  s.history.push({id,catalogKey:'reading',status:'partial',seconds:1200,at:at(15,0,d)},{id,catalogKey:'reading',status:'done',seconds:600,at:at(15,15,d),task:{partial:true}});
 }
 assert.equal(estimate(s,t,n),1800);
});
test('trabajo con exceso de tiempo recalcula previsión sin cambiar cronómetro, objetivo o compromiso fijo',()=>{
 const n=at(9);let s=isolated(['work'],n,'other',true);s=change(s,'preferences',{workMinutes:120},n);
 s=change(s,'startNow',{id:task(s,'work').id,workMinutes:40},n);
 const snapshot=structuredClone(s),later=n+50*min,r=schedule(s,later);
 assert.equal(r[0].seconds,3000);assert.equal(r[0].end,later);assert.equal(workRowSeconds(r),7200);
 assert.deepEqual(s,snapshot);assert.equal(s.active.segmentSeconds,2400);assert.equal(workGoal(s,later),7200);
 s=change(s,'finish',{},later);assert.equal(task(s,'work').seconds,4200);
});
