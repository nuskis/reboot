import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,read,write} from '../core.js';
import {foodData,foodPlan,shoppingList,inventory,basket,validatePack} from '../food.js';
import {mergeConcurrent} from '../sync-merge.js';
const n=new Date(2026,11,28,8).getTime(),loc='valladolid',date=day(n),tomorrow=day(n,1);
const pack={version:1,title:'Recetario sintético',products:[{id:'sample',name:'Ingrediente de prueba',unit:'g',category:'Prueba',storage:'despensa',reviewDays:5},{id:'other-sample',name:'Otro ingrediente',unit:'g',category:'Prueba',storage:'nevera',reviewDays:3}],recipes:[
 {id:'train',name:'Receta T',slot:'lunch',types:['train'],ingredients:[{options:['sample'],unit:'g',min:100,max:100}],batch:'example'},
 {id:'rest',name:'Receta R',slot:'lunch',types:['rest'],ingredients:[{options:['other-sample'],unit:'g',min:50,max:80}]}
]};
const run=(s,a,d={},at=n)=>change(s,a,d,at);
const seed=()=>run(run(initial(),'context',{location:loc,train:true,work:false}),'foodImport',{pack});
const stock=(s,id,q,location=loc)=>run(s,'foodStock',{location,product:id,quantity:q});
const qty=(s,id='sample',location=loc)=>inventory(foodData(s),location).get(id).quantity;
test('private import validation, weekly training context, trip boundary and repeat',()=>{
 let s=seed();assert.equal(foodPlan(s,n)[0].recipe.id,'train');
 for(const weekday of [0,1,2,3,4,5,6])s=run(s,'foodWeek',{weekday,location:loc,train:true});
 assert.equal(foodPlan(s,n).length,7);assert.ok(foodPlan(s,n).every(x=>x.recipeId==='train'));
 s=run(s,'foodMealChoice',{id:tomorrow+'|lunch',keep:true});
 s=run(s,'plan',{name:'Viaje de prueba',sport:'travel',origin:'A',destination:'B',transport:'train',needs:[],start:n+86400000,end:n+90000000});
 assert.equal(foodPlan(s,n).length,1);assert.equal(foodData(s).plan[tomorrow+'|lunch'].keep,true);assert.equal(shoppingList(s,loc,n).find(x=>x.id==='sample').needed,100);s=run(s,'context',{location:loc,train:false,work:false});assert.equal(foodPlan(s,n)[0].recipeId,'rest');
 assert.throws(()=>validatePack({...pack,recipes:[{...pack.recipes[0],ingredients:[{options:['missing'],unit:'g',min:1,max:1}]}]}));
});
test('unknown inventory, independent homes, basket purchase edits and exact reversal',()=>{
 let s=seed();assert.ok(shoppingList(s,loc,n)[0].review);s=stock(s,'sample',0);s=stock(s,'sample',500,'mataro');assert.equal(shoppingList(s,loc,n)[0].quantity,100);assert.equal(shoppingList(s,loc,n)[0].review,false);
 s=run(s,'foodBuy',{location:loc,product:'sample',quantity:100});let e=basket(foodData(s),loc,n)[0];assert.equal(qty(s),100);assert.equal(qty(s,'sample','mataro'),500);
 s=run(s,'foodPurchaseEdit',{id:e.id,quantity:125});assert.equal(qty(s),125);
 s=run(s,'foodUndoBuy',{id:e.id});assert.equal(qty(s),0);assert.equal(basket(foodData(s),loc,n).length,0);
 assert.equal(foodPlan(s,n)[0].recipeId,'train');
});
test('cook then eat consumes once; actual edits add only extra; replan preserves prepared',()=>{
 let s=stock(seed(),'sample',500);const id=date+'|lunch';s=run(s,'foodCook',{ids:[id]});assert.equal(qty(s),400);
 s=run(s,'context',{location:loc,train:false,work:false});assert.equal(foodPlan(s,n)[0].recipeId,'train');
 s=run(s,'foodMeal',{id});assert.equal(qty(s),400);
 const record=foodPlan(s,n)[0].record;
 s=run(s,'foodEditMeal',{id:record.id,items:[{product:'sample',unit:'g',quantity:120}]});assert.equal(qty(s),380);
 s=run(s,'foodUndoMeal',{id:record.id});assert.equal(qty(s),400);assert.equal(foodPlan(s,n)[0].prepared,true);
});
test('planner completion registers actual food and hides duplicate preparation',()=>{
 let s=stock(seed(),'sample',500);const meal=s.tasks.find(t=>t.catalogKey==='lunch');
 const at=new Date(2026,11,28,13).getTime();s=run(s,'done',{id:meal.id},at);
 assert.equal(qty(s),400);assert.ok(foodPlan(s,at).find(x=>x.id===date+'|lunch').record);
 assert.ok(!schedule(s,at).some(r=>r.task.catalogKey==='lunch'));
 const h=s.history.find(h=>h.id===meal.id&&h.status==='done');s=run(s,'undoCompletion',{id:h.id,at:h.at,record:h},at);assert.equal(qty(s),500);
});
test('storage persistence, independent concurrent changes conflict rather than double inventory',()=>{
 let s=seed(),memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};write(storage,s);assert.deepEqual(read(storage),s);
 const a=stock(s,'sample',100),b=stock(s,'sample',200);assert.equal(mergeConcurrent(s,a,b),null);
 assert.deepEqual(refresh(a,n),a);
});
test('manual buy, partial quantity and reversal; no price fields',()=>{
 let s=run(initial(),'foodInit');s=run(s,'foodManual',{location:loc,product:'soap',quantity:3});
 s=run(s,'foodBuy',{location:loc,product:'soap',quantity:1});assert.equal(shoppingList(s,loc,n).find(x=>x.id==='soap').quantity,2);
 const e=basket(foodData(s),loc,n)[0];s=run(s,'foodUndoBuy',{id:e.id});assert.equal(shoppingList(s,loc,n).find(x=>x.id==='soap').quantity,3);
});
test('moving strength to tomorrow changes today meal and shopping; old 0.7.0 state also recovers',()=>{
 let s=seed();const id=s.tasks.find(t=>t.catalogKey==='training').id;
 s=run(s,'foodWeek',{weekday:new Date(tomorrow+'T12:00:00').getDay(),location:loc,train:false});
 const legacy=structuredClone(s);Object.assign(legacy.tasks.find(t=>t.id===id),{date:tomorrow,dueSince:date,explicitTomorrow:true});
 for(const a of [run(s,'tomorrow',{id}),refresh(legacy,n)]){
  assert.equal(a.contexts[date].train,false);assert.equal(foodPlan(a,n).find(p=>p.date===date).recipeId,'rest');assert.equal(foodPlan(a,n).find(p=>p.date===tomorrow).recipeId,'train');
  assert.ok(!schedule(a,n).some(r=>['training','gym-prepare','gym-out','gym-back','gym-late-shower','gym-late-care'].includes(r.task.catalogKey)));
  assert.equal(shoppingList(a,loc,n).find(x=>x.id==='other-sample').needed,80);
  const restored=run(a,'context',{location:loc,work:false,train:true});assert.equal(restored.contexts[date].train,true);assert.equal(restored.tasks.find(t=>t.catalogKey==='training').date,date);
 }
});
test('omitting strength switches meals without losing completed food; editing the day can reinstate it',()=>{
 let s=seed();const id=s.tasks.find(t=>t.catalogKey==='training').id;
 s=run(s,'omit',{id});assert.equal(s.contexts[date].train,false);assert.equal(foodPlan(s,n)[0].recipeId,'rest');
 s=run(s,'context',{location:loc,work:false,train:true});assert.equal(s.contexts[date].train,true);assert.equal(foodPlan(s,n)[0].recipeId,'train');assert.ok(s.tasks.some(t=>t.catalogKey==='training'&&t.date===date));
 s=run(s,'record',{key:'training'});s=run(s,'context',{location:loc,work:false,train:false});assert.equal(foodPlan(s,n)[0].recipeId,'train');
});
