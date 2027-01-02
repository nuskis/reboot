import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,write,read} from '../core.js';
import {foodData,blockRows,blockList,blockReady,foodTask,foodTaskAllowed,foodEvents} from '../food.js';
import {mergeConcurrent} from '../sync-merge.js';
const n=new Date(2026,11,29,8).getTime(),today=day(n),loc='valladolid',dates=[today,day(n,1),day(n,2),day(n,3)];
const run=(s,a,d={},now=n)=>change(s,a,d,now);
const pack={version:1,products:[{id:'sample',name:'Pollo sintético',unit:'g',category:'Prueba',storage:'nevera'},{id:'rest-sample',name:'Otro sintético',unit:'g',category:'Prueba',storage:'nevera'},{id:'oil',name:'Aceite sintético',unit:'ml',category:'Prueba',storage:'despensa'}],recipes:[{id:'train',name:'Plato entreno',slot:'lunch',types:['train'],ingredients:[{options:['sample'],unit:'g',min:100,max:100},{options:['oil'],unit:'ml',min:null,max:null}],batch:'lunch'},{id:'rest',name:'Plato descanso',slot:'lunch',types:['rest'],ingredients:[{options:['rest-sample'],unit:'g',min:200,max:200}]}]};
const initialFood=()=>run(run(initial(),'context',{location:loc,train:true,work:false}),'foodBlockImport',{pack});
const generate=s=>run(s,'foodBlockGenerate',{start:today,length:4,location:loc,servings:1,days:Object.fromEntries(dates.map((d,i)=>[d,i<2])),choices:{train:{lunch:'train'},rest:{lunch:'rest'}}});
test('migration adds a block, preserves the old ledger, does not create menu automatically',()=>{
 let s=run(run(initial(),'context',{location:loc,train:true,work:false}),'foodImport',{pack});s=run(s,'foodStock',{location:loc,product:'sample',quantity:123});const old=structuredClone(foodData(s));s=run(s,'foodBlockInit');const f=foodData(s);for(const k of Object.keys(old))assert.deepEqual(f[k],old[k]);assert.equal(f.block.menu,null);assert.deepEqual(blockList(f,loc),[]);assert.deepEqual(refresh(s,n),s);
});
test('3–4 days repeat by training type, ingredients sum once and real context changes meals, not shopping',()=>{
 let s=generate(initialFood());const f=foodData(s);assert.deepEqual(blockRows(s,n).map(x=>x.recipeId),['train','train','rest','rest']);assert.equal(blockList(f,loc).find(x=>x.product==='sample').needed,200);assert.equal(blockList(f,loc).find(x=>x.product==='rest-sample').needed,400);assert.equal(blockList(f,loc).find(x=>x.product==='oil').needed,null);const list=structuredClone(f.block.lists);
 s=run(s,'context',{location:loc,train:false,work:false});assert.equal(blockRows(s,n)[0].recipeId,'rest');assert.deepEqual(foodData(s).block.lists,list);assert.throws(()=>generate(s),/menú vigente/);
});
test('quantity optional, partial calculation, undo, separate homes and manual needs',()=>{
 let s=generate(initialFood());const mark=(status,quantity)=>run(s,'foodBlockMark',{location:loc,product:'sample',status,quantity});
 s=mark('partial',50);assert.equal(blockList(foodData(s),loc).find(x=>x.product==='sample').remaining,150);
 s=mark('bought');assert.equal(blockList(foodData(s),loc).find(x=>x.product==='sample').bought,null);s=mark('pending');assert.equal(blockList(foodData(s),loc).find(x=>x.product==='sample').status,'pending');
 s=run(s,'foodBlockMark',{location:loc,product:'oil',status:'have'});assert.equal(blockList(foodData(s),loc).find(x=>x.product==='oil').status,'have');assert.deepEqual(blockList(foodData(s),'mataro'),[]);
 s=run(s,'foodBlockAdd',{location:'mataro',product:'soap'});assert.equal(blockList(foodData(s),'mataro')[0].needed,null);assert.equal(blockList(foodData(s),loc).some(x=>x.product==='soap'),false);
});
test('planner completion counts only completed preparation and consumes once; outside meal preserves portions',()=>{
 let s=generate(initialFood());const row=blockRows(s,n)[0];assert(!s.tasks.some(t=>t.catalogKey==='prep-lunch:'+loc));const prep={catalogKey:'prep-lunch:'+loc,date:today};assert.equal(foodTask(s,prep,n).quantity,2);assert(foodTaskAllowed(s,prep,n));
 s=run(s,'foodBlockPortions',{id:row.id,quantity:2});s=run(s,'foodBlockCook',{id:row.id,quantity:2});assert.equal(blockReady(foodData(s),loc,'train'),2);assert(!foodTaskAllowed(s,prep,n));
 s=run(s,'foodBlockOutside',{id:row.id,outside:true});let lunch=s.tasks.find(t=>t.catalogKey==='lunch');const mealTime=new Date(2026,11,29,13).getTime();s=run(s,'done',{id:lunch.id},mealTime);assert.equal(blockReady(foodData(s),loc,'train'),2);assert(foodEvents(foodData(s)).some(e=>e.kind==='meal'&&e.outside));
 const h=s.history.find(h=>h.id===lunch.id&&h.status==='done');s=run(s,'undoCompletion',{id:h.id,at:h.at,record:h},mealTime);assert.equal(blockRows(s,n)[0].record,undefined);s=run(s,'foodBlockOutside',{id:row.id,outside:false},mealTime);
 lunch=s.tasks.find(t=>t.catalogKey==='lunch');s=run(s,'done',{id:lunch.id},mealTime);assert.equal(blockReady(foodData(s),loc,'train'),1);
});
test('offline storage roundtrip, concurrent list conflict safe, independent changes merge',()=>{
 const s=generate(initialFood()),locStore=new Map(),storage={getItem:k=>locStore.get(k),setItem:(k,v)=>locStore.set(k,v)};write(storage,s);assert.deepEqual(read(storage),s);
 const a=run(s,'foodBlockMark',{location:loc,product:'sample',status:'have'}),b=run(s,'foodBlockMark',{location:loc,product:'sample',status:'bought'});assert.equal(mergeConcurrent(s,a,b),null);
 const independent=run(s,'add',{name:'Actividad sintética',minutes:10});const merged=mergeConcurrent(s,a,independent);assert(merged);assert.equal(blockList(foodData(merged),loc).find(x=>x.product==='sample').status,'have');assert(merged.tasks.some(t=>t.name==='Actividad sintética'));
});
