import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,previewTomorrow,refresh,schedule,write,read,trainingWithoutSlot,startChoices} from '../core.js';
import {workRowSeconds,breakMinutes} from '../planner.js';
const at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const n=at(21,30,27), date=day(n,1);
const today=()=>change(initial(),'context',{location:'valladolid',work:false,train:false},n);
const prepare=(s,extra={})=>change(s,'prepareTomorrow',{date,location:'valladolid',work:true,train:true,wake:300,...extra},n);
function scenario(priority){
 let s=prepare(today(),{trainPriority:priority});
 for(const [name,start,end,sport] of [['Reunión sintética',at(10),at(11),'work'],['Clase de inglés sintética',at(13),at(14),'english'],['Cita sintética',at(15,30),at(17,30),'normal']]) s=change(s,'plan',{name,start,end,sport},n);
 return s;
}
const row=(p,k)=>p.rows.find(x=>x.task.catalogKey===k);
test('prioridad expresa: sesión completa a las 06:30, reuniones y comidas intactas; déficit laboral explícito',()=>{
 const flexible=previewTomorrow(scenario(false),n);assert.ok(flexible.trainingMissing);
 const s=scenario(true),before=structuredClone(s),p=previewTomorrow(s,n);
 assert.deepEqual(s,before);assert.equal(p.start,at(5));assert.equal(p.workExpected,510*60);
 assert.ok(p.workPlanned<flexible.workPlanned);assert.equal(p.workPlanned,workRowSeconds(p.rows));assert.equal(p.meetingPlanned,3600);
 assert.ok(!p.trainingMissing);assert.equal(row(p,'training').start,at(6,30));assert.equal(row(p,'training').seconds,5400);
 for(const key of ['gym-prepare','gym-out','gym-back','shower','care','breakfast','midmorning','lunch','snack','dinner'])assert.ok(row(p,key),key);
 assert.ok(!row(p,'rest'));
 for(const t of p.plans)assert.ok(p.rows.some(x=>x.task.id===t.id&&x.start===t.fixedStart&&x.end===t.fixedEnd));
 assert.ok(p.rows.every((r,i)=>!i||r.start>=p.rows[i-1].end));
 const actual=refresh(s,at(5));assert.equal(actual.contexts[date].trainPriority,true);assert.equal(schedule(actual,at(5)).find(x=>x.task.catalogKey==='training').start,at(6,30));
});
test('prioridad no fuerza sesión imposible ni crea traslado o déficit persistente',()=>{
 let s=prepare(today(),{trainPriority:true});s=change(s,'plan',{name:'Bloque sintético',start:at(6),end:at(20)},n);
 const before=structuredClone(s),p=previewTomorrow(s,n);assert.ok(p.trainingMissing);assert.ok(!row(p,'training'));assert.ok(!row(p,'gym-out'));assert.equal(p.workExpected,510*60);assert.deepEqual(s,before);
});
test('decisiones de entrenamiento compatibles con contexto legado y persistencia',()=>{
 let s=prepare(today(),{trainPriority:true});const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};write(storage,s);s=read(storage);
 assert.equal(s.contexts[date].trainPriority,true);assert.deepEqual(s.contexts[day(n)],{location:'valladolid',work:false,train:false});
 s=prepare(s,{trainPriority:false});assert.deepEqual(s.contexts[date],{location:'valladolid',work:true,train:true});
 s=prepare(s,{train:false});assert.deepEqual(s.contexts[date],{location:'valladolid',work:true,train:false});
 assert.throws(()=>prepare(s,{train:false,trainPriority:true}));
});
test('el objetivo laboral de mañana solo cambia por edición explícita',()=>{
 let s=prepare(today(),{trainPriority:true,workMinutes:240});assert.equal(previewTomorrow(s,n).workExpected,14400);
 s=prepare(s,{trainPriority:false});assert.equal(previewTomorrow(s,n).workExpected,14400);
 assert.throws(()=>prepare(s,{workMinutes:721}));s=prepare(s,{workMinutes:null});assert.equal(previewTomorrow(s,n).workExpected,30600);
});
test('prioridad tras trabajo registrado y traslado expreso',()=>{
 const time=at(10);let s=change(initial(),'context',{location:'valladolid',work:true,train:true,trainPriority:true},time);
 s=change(s,'record',{key:'work',minutes:50},time);
 const r=schedule(s,time),gym=r.find(x=>x.task.catalogKey==='training'),prep=r.find(x=>x.task.catalogKey==='gym-prepare');assert.ok(gym&&prep);assert.ok(prep.start>=time);assert.equal(gym.seconds,5400);
 s=change(s,'plan',{name:'Bloque sintético',start:time,end:at(20)},time);
 const pending=trainingWithoutSlot(s,time,schedule(s,time));assert.ok(pending);
 s=change(s,'tomorrow',{id:pending.id},time);assert.equal(s.contexts[day(time)].train,false);assert.equal(s.contexts[day(time)].trainPriority,undefined);
});
test('desayuno ligero adelantado y en curso no cambia el desayuno completo ni retrasa fuerza',()=>{
 let s=refresh(scenario(true),at(5)),now=at(5);
 // Complete only the morning steps that really precede the light breakfast.
 for(let i=0;i<30;i++){
  const r=schedule(s,now)[0];assert.ok(r);
  if(r.task.catalogKey==='prebreakfast')break;
  now=Math.max(now,r.start);
  const seconds=r.task.routinePhase?r.routineSteps[0].seconds:r.seconds;
  s=change(s,'start',{id:r.task.id,plannedSeconds:seconds},now);
  now+=seconds*1000;s=change(s,'finish',{},now);
 }
 const before=schedule(s,now),light=before.find(r=>r.task.catalogKey==='prebreakfast');
 assert.ok(light&&light.start>now);
 const choice=startChoices(s,now,before).find(x=>x.id===light.task.id);assert.ok(choice);
 const history=structuredClone(s.history);
 s=change(s,'startNow',choice,now);
 assert.deepEqual(s.history,history);
 const inside=schedule(s,now);
 const gym=inside.find(r=>r.task.catalogKey==='training'),breakfast=inside.find(r=>r.task.catalogKey==='breakfast');
 assert.equal(gym.start,at(6,30));assert.equal(gym.seconds,5400);assert.ok(breakfast.start>=gym.end);
 assert.equal(inside.filter(r=>r.task.catalogKey==='prebreakfast').length,1);
 assert.ok(inside.filter(r=>r.task.fixedStart!=null).every(r=>r.start===r.task.fixedStart&&r.end===r.task.fixedEnd));
 now+=2*min;s=change(s,'finish',{},now);
 assert.equal(s.history.find(h=>h.catalogKey==='prebreakfast'&&h.status==='done').seconds,120);
 const after=schedule(s,now);
 assert.ok(!after.some(r=>r.task.catalogKey==='prebreakfast'));
 assert.equal(after.find(r=>r.task.catalogKey==='training').start,at(6,30));
 assert.ok(after.find(r=>r.task.catalogKey==='breakfast').start>=after.find(r=>r.task.catalogKey==='gym-back').end);
});
test('la preparación del desayuno normal queda después del gimnasio y no se confunde con desayuno ligero',()=>{
 let s=refresh(scenario(true),at(5));
 s=change(s,'routinePreferences',{location:'valladolid',breakfast:'yes'},at(5));
 const rows=schedule(s,at(5)),light=rows.find(r=>r.task.catalogKey==='prebreakfast'),gym=rows.find(r=>r.task.catalogKey==='training'),prep=rows.find(r=>r.task.catalogKey==='prep-breakfast'),breakfast=rows.find(r=>r.task.catalogKey==='breakfast');
 assert.ok(light&&gym&&!prep&&breakfast);
 assert.ok(light.end<=gym.start&&gym.end<=breakfast.start&&breakfast.seconds===1800);
 const recorded=change(s,'record',{key:'prebreakfast'},at(5,30));
 const after=schedule(recorded,at(5,30));
 assert.ok(after.find(r=>r.task.catalogKey==='breakfast').start>=after.find(r=>r.task.catalogKey==='training').end);
});
test('desayuno ligero aprende duración de cronómetros comparables y puede adelantarse aunque no exista secuencia matinal',()=>{
 const now=at(5),s=refresh(scenario(true),now);
 for(let d=25;d<=27;d++){
  const previous=at(6,0,d);s.contexts[day(previous)]={location:'valladolid',work:true,train:true};
  s.history.push({catalogKey:'prebreakfast',status:'done',seconds:120,at:previous,id:1000+d});
 }
 const rows=schedule(s,now);assert.equal(rows.find(r=>r.task.catalogKey==='prebreakfast').seconds,120);
 let blocked=s;for(const plan of s.tasks.filter(t=>t.fixedStart!=null))blocked=change(blocked,'removePlan',{id:plan.id},now);
 blocked=change(blocked,'plan',{name:'Bloque sintético',start:at(6),end:at(20)},now);
 assert.ok(schedule(blocked,now).some(r=>r.task.catalogKey==='prebreakfast'&&r.end<=at(6)));assert.ok(!schedule(blocked,now).some(r=>r.task.catalogKey==='training'));
 const pending=blocked.tasks.find(t=>t.catalogKey==='prebreakfast');
 assert.ok(startChoices(blocked,now).some(x=>x.id===pending?.id));
});
