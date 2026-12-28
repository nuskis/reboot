import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,mealConflict,day,refresh,compatible} from '../core.js';
import {mealDeadline,stamp,sleepEnd} from '../planner.js';
const at=(h,m=0,d=25)=>new Date(2026,11,d,h,m).getTime();
const setup=(now,location='valladolid')=>change(initial(),'context',{location,work:false,train:false},now);
const isMeal=t=>/^(breakfast|midmorning|lunch|snack|dinner|prep-lunch:|prep-dinner:)/.test(t.catalogKey??'');
const food=(s,now)=>schedule(s,now).filter(r=>isMeal(r.task));

test('apertura a las 21:03: solo preparar la cena o cenar, también con datos previos',()=>{
 const now=at(21,3);
 for(const s of [setup(now),setup(at(9))]){
  const rows=schedule(s,now), meals=food(s,now);
  assert.equal(rows[0].task.catalogKey,'prep-dinner:valladolid');
  assert.equal(rows[0].start,now);
  assert.deepEqual(meals.map(r=>r.task.catalogKey),['prep-dinner:valladolid','dinner']);
  assert.equal(mealConflict(s,now),null);
  assert.ok(s.tasks.filter(t=>isMeal(t)&&!t.catalogKey.includes('dinner')).every(t=>!compatible(s,t,now)));
 }
 const away=setup(now,'other');
 assert.equal(schedule(away,now)[0].task.catalogKey,'dinner');
});
test('aperturas variadas: recuperación de comidas principales dentro del día sin arrastrarlas tras la siguiente principal',()=>{
 for(const [h,m] of [[7,0],[10,30],[12,45],[14,15],[17,0],[19,45],[21,3],[22,30],[23,20]]){
  const now=at(h,m), s=setup(now), rows=food(s,now);
  assert.ok(rows.every(r=>r.start>=now&&r.end<=sleepEnd(s,now)&&(r.end<=mealDeadline(s,r.task,now)||r.task.catalogKey==='breakfast'&&r.end<=stamp(now,780)||['lunch','prep-lunch:valladolid'].includes(r.task.catalogKey)&&r.end<=stamp(now,1170)||r.task.catalogKey.includes('dinner'))),h+':'+m);
  if(h>=14)assert.ok(rows.every(r=>!['breakfast','midmorning'].includes(r.task.catalogKey)));
  if(h>=17)assert.ok(rows.filter(r=>['lunch','prep-lunch:valladolid'].includes(r.task.catalogKey)).every(r=>r.end<=stamp(now,1170)));
  if(h>=19)assert.ok(rows.every(r=>r.task.catalogKey.includes('dinner')));
  if(h===23)assert.equal(rows.length,0);
 }
});
test('una reunión que ocupa la franja no arrastra el desayuno hasta la tarde',()=>{
 const now=at(9);let s=setup(now);
 s=change(s,'plan',{name:'Compromiso',start:at(9),end:at(14)},now);
 const rows=food(s,now);
 assert.ok(!rows.some(r=>['breakfast','midmorning'].includes(r.task.catalogKey)));
 assert.ok(rows.some(r=>r.task.catalogKey==='lunch'));
});
test('una comida con franja pasada no desaparece de los datos ni se registra como hecha',()=>{
 let s=setup(at(9));const breakfast=s.tasks.find(t=>t.catalogKey==='breakfast');
 s=change(s,'defer',{id:breakfast.id,minutes:120},at(9));
 assert.ok(s.tasks.some(t=>t.id===breakfast.id));
 assert.ok(food(s,at(11)).some(x=>x.task.id===breakfast.id));
 assert.ok(!food(s,at(14)).some(x=>x.task.id===breakfast.id));
 assert.ok(!s.history.some(h=>h.id===breakfast.id));
 assert.ok(!mealConflict(s,at(21,3)));
 s=change(s,'record',{key:'breakfast'},at(21,3));
 assert.ok(s.history.some(h=>h.id===breakfast.id&&h.status==='done'));
});
test('comida iniciada antes del límite conserva temporizador y se puede terminar',()=>{
 let s=setup(at(10,30));const breakfast=s.tasks.find(t=>t.catalogKey==='breakfast');
 s=change(s,'start',{id:breakfast.id},at(10,30));
 const rows=schedule(s,at(11,10));
 assert.equal(rows[0].task.id,breakfast.id);
 s=change(s,'finish',{},at(11,10));assert.equal(s.history.at(-1).status,'done');
});
test('al día siguiente no hay deuda ni duplicación por comidas caducadas',()=>{
 const old=setup(at(9)), next=at(9,0,26);
 let s=refresh(old,next);
 s=change(s,'context',{location:'valladolid',work:false,train:false},next);
 assert.ok(s.tasks.filter(isMeal).every(t=>t.date===day(next)));
 assert.equal(s.tasks.filter(t=>t.catalogKey==='breakfast').length,1);
 assert.ok(s.history.filter(isMeal).every(h=>h.status==='dayEnded'));
});
