import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule} from '../core.js';
import {foodData,foodPlan,shoppingList,inventory,reviewStock,foodTaskAllowed,preparedFor} from '../food.js';
import {mergeConcurrent} from '../sync-merge.js';
const n=new Date(2026,11,28,8).getTime(),today=day(n),tomorrow=day(n,1),loc='valladolid',id=today+'|lunch',at=n+5*3600000;
const pack={version:1,products:[{id:'xx',name:'P sintético',unit:'g',category:'Prueba',storage:'nevera',reviewDays:5},{id:'yy',name:'Q sintético',unit:'g',category:'Prueba',storage:'nevera',reviewDays:5}],recipes:[{id:'l',name:'Comida sintética',types:['train','rest'],slot:'lunch',ingredients:[{options:['xx'],unit:'g',min:100,max:100}],batch:'l'},{id:'d',name:'Cena sintética',types:['train','rest'],slot:'dinner',ingredients:[{options:['xx'],unit:'g',min:100,max:100}]}]};
const run=(s,a,d={},now=n)=>change(s,a,d,now),seed=(train=false)=>run(run(initial(),'context',{location:loc,train,work:false}),'foodImport',{pack}),stock=(s,quantity,now=n,location=loc,storage='nevera')=>run(s,'foodStock',{location,product:'xx',quantity,storage},now),qty=(s,l=loc)=>inventory(foodData(s),l).get('xx').quantity;
const future=s=>run(s,'foodWeek',{weekday:new Date(tomorrow+'T12:00:00').getDay(),location:loc,train:false});
const done=s=>run(s,'done',{id:s.tasks.find(t=>t.catalogKey==='lunch').id},at);
const meal=s=>foodData(s).events.find(e=>e.kind==='meal'&&!e.void);
const move=(s,quantity,from,storage)=>run(s,'foodMove',{location:loc,product:'xx',quantity,from,storage});
const travel=s=>run(s,'plan',{name:'Viaje sintético',sport:'travel',origin:'A',destination:'B',transport:'train',needs:[],start:n+86400000,end:n+90000000});
test('01: active batch of two meals stays in source home when context changes',()=>{
 let s=future(stock(seed(),500));s=stock(s,600,n,'mataro');const b=s.tasks.find(t=>t.foodAction?.kind==='batch');assert.ok(b);
 s.active={id:b.id,started:n,foodBinding:structuredClone(b.foodAction)};
 s=run(s,'context',{location:'mataro',train:false,work:false});assert.ok(s.active.foodBinding.ids.every(k=>k.split('|').length>2));
 s=run(s,'finish',{},n+40*60000);assert.equal(qty(s),300);assert.equal(qty(s,'mataro'),600);assert.ok(!foodPlan(s,n).some(p=>p.prepared));
 const f=foodData(s),e=f.events.find(e=>e.kind==='cook');assert.equal(e.meals.length,2);assert.ok(e.meals.every(k=>f.plan[k].location===loc));
});
test('02: correcting a linked meal from either view restores planning and stock',()=>{
 const s=done(stock(seed(),500)),e=meal(s),h=s.history.find(h=>h.catalogKey==='lunch');
 for(const a of [run(s,'foodUndoMeal',{id:e.id},at),run(s,'undoCompletion',{id:h.id,at:h.at,record:h},at)]){assert.equal(qty(a),500);assert.ok(!meal(a));assert.ok(!a.history.some(h=>h.catalogKey==='lunch'));assert.ok(a.tasks.some(t=>t.catalogKey==='lunch'));assert.ok(schedule(a,at).some(r=>r.task.catalogKey==='lunch'));}
});
test('03: concurrent ID allocation remaps food links and undo restores inventory',()=>{
 let s=stock(seed(),500);s.tasks=s.tasks.filter(t=>t.catalogKey!=='lunch');const b=structuredClone(s),l=run(b,'record',{key:'lunch'},at),r=run(b,'add',{name:'Otro pendiente sintético',minutes:10},at),m=mergeConcurrent(b,l,r);assert.ok(m);
 const h=m.history.find(h=>h.catalogKey==='lunch');assert.equal(meal(m).plannerRecord.id,h.id);assert.notEqual(h.id,l.history.at(-1).id);assert.equal(qty(run(m,'undoCompletion',{id:h.id,at:h.at,record:h},at)),500);
 // Also correct a previously saved mislinked record if unique.
 const legacy=structuredClone(m);meal(legacy).plannerRecord.id=l.history.at(-1).id;assert.equal(qty(run(legacy,'foodUndoMeal',{id:meal(legacy).id},at)),500);
});
test('04: a retrospective meal preserves the later confirmed stock count',()=>{
 let s=stock(seed(),500);s=run(s,'foodExtraMeal',{location:loc,date:day(n,-1),slot:'lunch',items:[{product:'xx',unit:'g',quantity:100}]});assert.equal(qty(s),500);assert.equal(inventory(foodData(s),loc).shortages.length,0);
 s=run(s,'foodExtraMeal',{location:loc,date:today,slot:'lunch',items:[{product:'xx',unit:'g',quantity:100}]});assert.equal(qty(s),400);
});
test('05: purchase corrections out of order and subsequent manual edits',()=>{
 let s=run(initial(),'foodInit');const pending=()=>shoppingList(s,loc,n).find(p=>p.id==='soap')?.quantity;
 s=run(s,'foodManual',{location:loc,product:'soap',quantity:3});s=run(s,'foodBuy',{location:loc,product:'soap',quantity:1});s=run(s,'foodBuy',{location:loc,product:'soap',quantity:1});const buys=foodData(s).events.filter(x=>x.kind==='buy');
 s=run(s,'foodUndoBuy',{id:buys[0].id});assert.equal(pending(),2);s=run(s,'foodPurchaseEdit',{id:buys[1].id,quantity:2});assert.equal(pending(),1);s=run(s,'foodUndoBuy',{id:buys[1].id});assert.equal(pending(),3);
 // Previously saved purchase chain is reconstructed without overwriting a new request.
 let legacy=run(initial(),'foodInit');const f=foodData(legacy);f.manual[loc].soap={quantity:1};f.events=[{id:'f1',at:n,kind:'buy',location:loc,product:'soap',quantity:1,storage:'despensa',manual:{quantity:3},manualAfter:{quantity:2}},{id:'f2',at:n,kind:'buy',location:loc,product:'soap',quantity:1,storage:'despensa',manual:{quantity:2},manualAfter:{quantity:1}}];f.next=3;
 legacy=run(legacy,'foodUndoBuy',{id:'f1'});assert.equal(shoppingList(legacy,loc,n).find(p=>p.id==='soap').quantity,2);
 legacy=run(legacy,'foodManual',{location:loc,product:'soap',quantity:5});legacy=run(legacy,'foodUndoBuy',{id:'f2'});assert.equal(shoppingList(legacy,loc,n).find(p=>p.id==='soap').quantity,5);
});
test('06: undo preparation safely; do not refund ingredients consumed by a meal',()=>{
 let s=run(stock(seed(),500),'foodCook',{ids:[id]});let e=foodData(s).events.find(e=>e.kind==='cook');assert.equal(qty(s),400);assert.equal(preparedFor(foodData(s),id).id,e.id);
 const corrected=run(s,'foodUndoCook',{id:e.id});assert.equal(qty(corrected),500);assert.equal(foodPlan(corrected,n).find(p=>p.id===id).prepared,false);
 s=run(s,'foodMeal',{id});assert.throws(()=>run(s,'foodUndoCook',{id:e.id}),/Corrige primero/);assert.equal(qty(s),400);
});
test('07: moving lots preserves dates and opening status, and review warnings',()=>{
 let s=stock(seed(),500,n-6*864e5);s=run(s,'foodOpen',{location:loc,product:'xx',storage:'nevera'});s=move(s,500,'nevera','despensa');const lot=inventory(foodData(s),loc).get('xx').lots[0];assert.equal(lot.at,n-6*864e5);assert.equal(lot.opened,true);assert.ok(reviewStock(foodData(s),loc,n).includes('P sintético'));
});
test('08: thaw quantities are summed across meals and lots',()=>{
 let s=future(stock(seed(),500,n,loc,'congelador'));let t=s.tasks.find(t=>t.foodAction?.kind==='thaw');assert.equal(t.foodAction.items[0].quantity,200);
 s.active={id:t.id,started:n,foodBinding:structuredClone(t.foodAction)};s=run(s,'finish',{},n+5*60000);assert.equal(inventory(foodData(s),loc).get('xx').lots.filter(l=>l.storage==='nevera').reduce((n,l)=>n+l.quantity,0),200);
});
test('09: stock can be moved across multiple lots without changing ages',()=>{
 let s=run(seed(),'foodBuy',{location:loc,product:'xx',quantity:60,storage:'nevera'},n-864e5);s=run(s,'foodBuy',{location:loc,product:'xx',quantity:60,storage:'nevera'});s=move(s,100,'nevera','congelador');const lots=inventory(foodData(s),loc).get('xx').lots;assert.equal(lots.filter(x=>x.storage==='congelador').reduce((n,l)=>n+l.quantity,0),100);assert.equal(lots.length,3);assert.equal(qty(s),120);
});
test('10: travel cuts batch and thaw even for a retained locked future meal',()=>{
 let s=future(stock(seed(),500));const b=s.tasks.find(t=>t.foodAction?.kind==='batch');assert.ok(b);s=run(s,'foodMealChoice',{id:tomorrow+'|lunch',keep:true});s=travel(s);assert.ok(!foodPlan(s,n).some(p=>p.date===tomorrow));assert.equal(foodData(s).plan[tomorrow+'|lunch'].keep,true);assert.ok(!s.tasks.some(t=>t.foodAction?.kind==='batch'));assert.equal(foodTaskAllowed(s,b,n),false);
});
test('11: changing weekly free dinner never overwrites a manual choice',()=>{
 let s=run(seed(),'foodMealChoice',{id:today+'|dinner',outside:true});s=run(s,'foodFreeDay',{weekday:6});assert.equal(foodPlan(s,n).find(p=>p.slot==='dinner').outside,true);
 s=run(s,'foodMealChoice',{id:today+'|dinner',outside:false});s=run(s,'foodFreeDay',{weekday:5});assert.equal(foodPlan(s,n).find(p=>p.slot==='dinner').outside,false);
});
test('12: reactivating gym today restores the previous tomorrow decision, unless explicitly edited',()=>{
 const base=run(seed(true),'prepareTomorrow',{date:tomorrow,location:loc,work:false,train:false});
 const moved=run(base,'tomorrow',{id:base.tasks.find(t=>t.catalogKey==='training').id});
 assert.equal(moved.contexts[tomorrow].train,true);
 assert.equal(run(moved,'context',{location:loc,work:false,train:true}).contexts[tomorrow].train,false);
 const explicit=run(moved,'prepareTomorrow',{date:tomorrow,location:loc,work:false,train:true});
 assert.equal(run(explicit,'context',{location:loc,work:false,train:true}).contexts[tomorrow].train,true);
});
test('13: locked meal remains saved but disappears when away and returns in original home',()=>{
 let s=run(seed(),'foodMealChoice',{id,keep:true});s=run(s,'context',{location:'other',train:false,work:false});assert.equal(foodPlan(s,n).length,0);assert.equal(foodData(s).plan[id].keep,true);
 s=run(s,'context',{location:'mataro',train:false,work:false});assert.equal(foodPlan(s,n).find(p=>p.id===id).location,'mataro');
 s=run(s,'context',{location:loc,train:false,work:false});assert.equal(foodPlan(s,n).find(p=>p.id===id).keep,true);assert.equal(foodPlan(s,n).find(p=>p.id===id).location,loc);
});
test('14: confirmed inventory clears obsolete shortage warnings, keeps ledger history',()=>{
 let s=stock(seed(),50);s=run(s,'foodMeal',{id});assert.ok(inventory(foodData(s),loc).shortages.length);s=stock(s,20);assert.equal(inventory(foodData(s),loc).shortages.length,0);assert.ok(meal(s));assert.equal(qty(s),20);
});
