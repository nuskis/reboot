import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,refresh,schedule,startChoices,startBlockReason,unplacedToday,workGoal,day,notices} from '../core.js';
import {CATALOG} from '../catalog.js';
const at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(),task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
const context=(n,location='valladolid',train=false)=>change(initial(),'context',{location,work:true,train},n);
function workOnly(n){let s=context(n,'other');s.tasks=s.tasks.filter(t=>t.catalogKey==='work');s.excluded=CATALOG.filter(d=>d.key!=='work').map(d=>'catalog:'+d.key);return s;}
function breakfast(n){return change(context(n),'routinePreferences',{location:'valladolid',breakfast:'yes'},n);}
test('omitir desayuno elimina solo su preparación redundante, sin inventar historial',()=>{
 const n=at(7);let s=breakfast(n);const b=task(s,'breakfast'),p=b;
 s=change(s,'defer',{id:p.id,minutes:120},n);s=change(s,'omit',{id:b.id},n);
 assert.ok(!task(s,'prep-breakfast'));assert.ok(!startChoices(s,n).some(x=>x.id===p.id));assert.ok(!unplacedToday(s,n).some(t=>t.id===p.id));assert.ok(!s.history.some(h=>h.id===p.id&&h.status==='done'));
});
test('preparación aplazada caduca al día siguiente, sin perder desayuno nuevo',()=>{
 const n=at(7);let s=breakfast(n);const p=task(s,'breakfast');s=change(s,'defer',{id:p.id,minutes:120},n);
 const tomorrow=at(6,0,29);s=change(s,'context',{location:'valladolid',work:true,train:false},tomorrow);
 assert.ok(!s.tasks.some(t=>t.id===p.id));assert.ok(s.history.some(h=>h.id===p.id&&h.status==='dayEnded'));assert.equal(task(s,'breakfast').date,day(tomorrow));
 s=change(s,'routinePreferences',{location:'valladolid',breakfast:'yes'},tomorrow);assert.ok(!task(s,'prep-breakfast'));assert.equal(task(s,'breakfast').date,day(tomorrow));
});
test('vuelta sin entrenar bloquea otra sesión hasta registrar una nueva ida; nuevo retorno disponible',()=>{
 let s=context(at(6,30),'valladolid',true);
 for(const [key,n] of [['gym-prepare',at(6,30)],['gym-out',at(7)],['gym-back',at(7,30)]])s=change(s,'record',{key},n);
 const n=at(7,31),t=task(s,'training');assert.ok(t);assert.ok(!startChoices(s,n).some(x=>x.id===t.id));assert.match(startBlockReason(s,t,n),/nueva ida/);assert.ok(!schedule(s,n).some(r=>r.task.id===t.id));assert.ok(unplacedToday(s,n).some(x=>x.id===t.id));
 s=change(s,'record',{key:'gym-out'},at(8));assert.ok(startChoices(s,at(8,1)).some(x=>x.id===t.id));assert.ok(task(s,'gym-back'));
});
test('7 minutos ante cita fija se aprovechan sin acortarla ni alterar objetivo',()=>{
 const n=at(8,53);let s=workOnly(n);s=change(s,'plan',{name:'Cita',start:at(9),end:at(10)},n);
 const r=schedule(s,n);assert.equal(r[0].task.catalogKey,'work');assert.equal(r[0].seconds,420);assert.equal(r[1].start,at(9));assert.equal(r[1].end,at(10));assert.equal(workGoal(s,n),510*60);
});
for(const operation of ['finish','partial'])test('trabajo cruzando medianoche: '+operation+' atribuye cada minuto a su fecha',()=>{
 let s=workOnly(at(23,40));s=change(s,'startNow',{id:task(s,'work').id,workMinutes:10},at(23,40));s=change(s,operation,{},at(0,5,29));s=change(s,'context',{location:'other',work:true,train:false},at(6,0,29));
 const logs=s.history.filter(h=>h.catalogKey==='work'&&['done','partial'].includes(h.status));assert.deepEqual(logs.map(h=>[day(h.at),h.seconds]),[[day(at(23,40)),1200],[day(at(0,5,29)),300]]);assert.equal(task(s,'work').seconds,workGoal(s,at(6,0,29))-300);assert.equal(task(s,'work').workDay,day(at(6,0,29)));
});
test('cronómetro prolongado: cita conserva horario original y aviso de coincidencia',()=>{
 const n=at(8);let s=workOnly(n);s=change(s,'plan',{name:'Reunión',start:at(9),end:at(10),sport:'work'},n);s=change(s,'startNow',{id:task(s,'work').id,workMinutes:40},n);
 const later=at(9,15),r=schedule(s,later),c=r.find(x=>x.task.sport==='work');assert.equal(c.task.fixedStart,at(9));assert.equal(c.task.fixedEnd,at(10));assert.equal(c.seconds,2700);assert.ok(notices(s,later,r).some(x=>x.includes('coincide')));
});
