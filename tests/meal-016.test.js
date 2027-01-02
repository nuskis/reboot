import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,estimate,unplacedToday,workGoal} from '../core.js';
import {MEALS} from '../catalog.js';
const at=(h,m=0)=>new Date(2027,0,2,h,m).getTime(),n=at(9,4),min=60000;
const ctx=(train=true,priority=false)=>change(initial(),'context',{location:'valladolid',work:false,train,trainPriority:priority},n);
const task=(s,k)=>s.tasks.find(t=>t.catalogKey===k),row=(rs,k)=>rs.find(r=>r.task.catalogKey===k);
const meals=rs=>rs.filter(r=>MEALS.some(m=>m.key===r.task.catalogKey));
test('09:04: cinco comidas completas y almuerzo tras regreso, sin solapar ni duplicar preparación',()=>{
 for(const priority of [false,true]){
  const s=ctx(true,priority),before=structuredClone(s),rs=schedule(s,n);
  assert.deepEqual(meals(rs).map(r=>[r.task.catalogKey,r.seconds/60]),[['breakfast',30],['midmorning',20],['lunch',60],['snack',20],['dinner',50]]);
  assert.ok(row(rs,'midmorning').start>=row(rs,'gym-back').end);
  assert.ok(row(rs,'lunch').start>=row(rs,'midmorning').end+60*min);
  assert.ok(rs.every((r,i)=>!i||r.start>=rs[i-1].end));
  assert.ok(!rs.some(r=>r.task.catalogKey?.startsWith('prep-')));
  assert.deepEqual(s,before);
 }
});
test('día saturado: comida pendiente, aviso, hora manual sin mover compromiso y sin duplicados',()=>{
 let s=ctx(false);s=change(s,'plan',{name:'Cita sintética',start:n,end:at(15)},n);
 const b=task(s,'breakfast'),before=structuredClone(s.history);
 assert.ok(unplacedToday(s,n).some(t=>t.id===b.id));
 s=change(s,'mealTime',{id:b.id,at:at(15)},n);
 const rs=schedule(s,n),r=row(rs,'breakfast');
 assert.equal(r.start,at(15));assert.equal(r.seconds,1800);
 assert.equal(rs.find(x=>x.task.fixedStart!=null).end,at(15));
 assert.deepEqual(s.history,before);assert.equal(s.tasks.filter(t=>t.catalogKey==='breakfast').length,1);
});
test('aplazar hoy conserva identidad y vuelve a calcular; cambiar entreno no reabre comida realizada',()=>{
 let s=ctx(),b=task(s,'breakfast'),w=workGoal(s,n);
 s=change(s,'defer',{id:b.id,minutes:20},n);
 assert.equal(task(s,'breakfast').ready,n+20*min);
 assert.ok(!schedule(s,n).some(r=>r.task.id===b.id&&r.start<n+20*min));
 s=change(s,'record',{key:'breakfast'},at(10));
 const history=structuredClone(s.history);
 s=change(s,'context',{location:'valladolid',work:false,train:false},at(10));
 assert.deepEqual(s.history,history);assert.ok(!task(s,'breakfast'));assert.equal(workGoal(s,n),w);
});
test('cronómetro de comida combinado no añade preparación tras recarga o modificación del contexto',()=>{
 let s=ctx(false),b=task(s,'breakfast');
 s=change(s,'startNow',{id:b.id},n);
 const active=structuredClone(s.active),seconds=task(s,'breakfast').seconds;
 s=refresh(s,n+min);
 assert.deepEqual(s.active,active);assert.equal(seconds,1800);assert.equal(schedule(s,n+min)[0].seconds,1800);
 s=change(s,'finish',{},n+12*min);
 assert.equal(s.history.find(h=>h.id===b.id).seconds,720);assert.ok(!task(s,'breakfast'));
});
test('recetario: tiempo definido y variantes de entrenamiento sin sumar dos preparaciones',()=>{
 let s=ctx(false);
 const recipe=(id,type,minutes)=>({id,name:id,slot:'breakfast',types:[type],minutes,ingredients:[{options:['bread'],unit:'g',min:50,max:50}]});
 s=change(s,'foodBlockImport',{pack:{version:1,products:[],recipes:[recipe('rest','rest',8),recipe('train','train',13)]}},n);
 const days=Object.fromEntries([0,1,2].map(i=>[day(n,i),false]));
 s=change(s,'foodBlockGenerate',{start:day(n),length:3,location:'valladolid',servings:1,days,choices:{rest:{breakfast:'rest'},train:{breakfast:'train'}}},n);
 assert.equal(estimate(s,task(s,'breakfast'),n),28*60);
 s=change(s,'context',{location:'valladolid',work:false,train:true},n);
 assert.equal(estimate(s,task(s,'breakfast'),n),33*60);
});

test('editar duración total de la comida no duplica preparación en días siguientes',()=>{
 let s=ctx(false),b=task(s,'breakfast');
 s=change(s,'edit',{id:b.id,name:b.name,minutes:25},n);
 assert.equal(estimate(s,task(s,'breakfast'),n),1500);
 s=change(s,'record',{key:'breakfast'},n);
 const tomorrow=new Date(2027,0,3,9,4).getTime();
 s=change(s,'context',{location:'valladolid',work:false,train:false},tomorrow);
 assert.equal(estimate(s,task(s,'breakfast'),tomorrow),1500);
});
