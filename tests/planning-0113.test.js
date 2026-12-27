import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,previewTomorrow,refresh,schedule,write,read,trainingWithoutSlot} from '../core.js';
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
 for(const key of ['gym-prepare','gym-out','gym-back','shower','care','breakfast','midmorning','lunch','snack','dinner','rest'])assert.ok(row(p,key),key);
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
test('prioridad respeta la recuperación tras trabajo registrado y el traslado expreso',()=>{
 const time=at(10);let s=change(initial(),'context',{location:'valladolid',work:true,train:true,trainPriority:true},time);
 s=change(s,'record',{key:'work',minutes:50},time);
 const r=schedule(s,time),gym=r.find(x=>x.task.catalogKey==='training'),prep=r.find(x=>x.task.catalogKey==='gym-prepare');assert.ok(gym&&prep);assert.ok(prep.start>=time+breakMinutes(s,time)*min);assert.equal(gym.seconds,5400);
 s=change(s,'plan',{name:'Bloque sintético',start:time,end:at(20)},time);
 const pending=trainingWithoutSlot(s,time,schedule(s,time));assert.ok(pending);
 s=change(s,'tomorrow',{id:pending.id},time);assert.equal(s.contexts[day(time)].train,false);assert.equal(s.contexts[day(time)].trainPriority,undefined);
});
