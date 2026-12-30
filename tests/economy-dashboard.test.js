import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyEconomy,economyAction} from '../economy.js';
import {budgetFor,monthlyPlan,planning} from '../economy-planning.js';
import {financialAt,historySeries,annualProjection} from '../economy-dashboard.js';
import {initial,refresh,day} from '../core.js';
const date='2027-01-01',feb='2027-02-28',mar='2027-03-01';
const act=(e,action,data,today=date)=>economyAction(e,action,data,today);
const blank=()=>emptyEconomy({salt:'fixture',hash:'fixture'});
const acc={id:'a',name:'Banco sintético',type:'current',opening:200000,date};
const budget={month:'2027-01',income:100000,categories:{Deudas:30000,Alimentación:20000}};
const pay={id:'p',name:'Cuota temporal',type:'expense',account:'a',category:'Deudas',amount:30000,day:5,start:'2027-01',end:'2027-02',frequency:'monthly'};
test('one-time setup preserves PIN and creates no historical movements; atomic validation and no overwrites',()=>{
 const actions=[{action:'account',data:acc},{action:'budget',data:budget},{action:'payment',data:pay},{action:'property',data:{amount:6000000,date,purchase:4000000}}];
 const e=act(blank(),'setup',{version:1,actions});assert.equal(e.accounts.length,1);assert.equal(e.movements.length,0);assert.equal(financialAt(e,date).patrimony,6200000);
 assert.throws(()=>act(e,'setup',{version:1,actions}),/sobrescribir/);
 const initial=blank();assert.throws(()=>act(initial,'setup',{version:1,actions:[...actions,{action:'movement',data:{}}]}));assert.equal(initial.accounts.length,0);
 assert.throws(()=>act(blank(),'setup',{version:1,actions},'2026-12-31'),/apertura/);
});
test('historical net worth uses dated observations, never a later property or debt snapshot',()=>{
 let e=act(blank(),'account',acc);e=act(e,'account',{...acc,id:'s',name:'Ahorro',type:'saving',opening:50000});
 e=act(e,'debt',{id:'d',name:'Hipoteca sintética',type:'mortgage',opening:1000000,date,original:1500000,maturity:'2040-01-01',earlyFee:false});
 e=act(e,'property',{date,amount:6000000,purchase:4000000});
 e=act(e,'observe',{date:feb,balances:[{id:'a',amount:190000},{id:'s',amount:60000}]},feb);
 e=act(e,'debtBalance',{id:'d',date:feb,amount:950000},feb);e=act(e,'property',{date:feb,amount:6100000},feb);
 assert.deepEqual(financialAt(e,date),{total:250000,savings:50000,debt:1000000,financial:-750000,property:6000000,patrimony:5250000,hasAccounts:true});
 assert.equal(financialAt(e,feb).patrimony,5400000);assert.equal(historySeries(e,mar).length,3);assert.equal(historySeries(e,mar)[0].patrimony,5250000);
 assert.equal(planning(e).debts[0].original,1500000);
 assert.equal(e.movements.length,0);
});
test('budget and temporary payment boundaries correctly project after expiry; no records generated',()=>{
 let e=act(blank(),'account',acc);e=act(e,'budget',budget);e=act(e,'payment',pay);
 e=act(e,'budget',{...budget,month:'2027-03',categories:{Alimentación:20000}});
 assert.equal(monthlyPlan(e,'2027-02',date).payments.length,1);assert.equal(monthlyPlan(e,'2027-03',date).payments.length,0);
 assert.equal(budgetFor(e,'2027-03').categories.Deudas,0);
 const a=annualProjection(e,date,3);assert.deepEqual(a.points.map(x=>x.remaining),[50000,50000,80000]);assert.equal(a.closing,380000);assert.equal(e.movements.length,0);
 assert.equal(annualProjection(act(blank(),'account',acc),date).closing,null);
 assert.throws(()=>act(e,'payment',{...pay,id:'bad',name:'bad',end:'2026-12'}));
});
test('future projections do not use partial current month as historical sample',()=>{
 let e=act(blank(),'account',acc);e=act(e,'budget',budget);
 for(const d of ['2027-01-15','2027-02-15'])e=act(e,'movement',{id:d,type:'expense',account:'a',category:'Alimentación',amount:100,date:d},d);
 assert.equal(monthlyPlan(e,'2027-03','2027-02-20').budget.categories.Alimentación,20000);
});
test('planner creates four economic activities without old monthly duplicate or rewriting history',()=>{
 const now=new Date('2027-01-15T10:00:00').getTime(),s=initial();
 s.contexts[day(now)]={location:'valladolid',work:false,train:false};
 const result=refresh(s,now),keys=['finance','finance-movements','finance-debt','finance-subscriptions'];
 assert.deepEqual(result.tasks.filter(t=>keys.includes(t.catalogKey)).map(t=>[t.catalogKey,t.seconds]).sort(),[['finance',900],['finance-debt',600],['finance-movements',300],['finance-subscriptions',600]]);
 assert(!result.tasks.some(t=>t.catalogKey==='finance-month'));
 assert.deepEqual(s.history,result.history);
});

test('private historical aggregate is idempotent and only affects charts; unknown balances and debt stay unknown',()=>{
 const t='2027-01-15';
 let e=act(blank(),'account',{...acc,date:t},t);
 e=act(e,'account',{...acc,id:'s',name:'Ahorro',type:'saving',opening:50000,date:t},t);
 e=act(e,'budget',budget,t);
 e=act(e,'movement',{id:'m',type:'expense',account:'a',category:'Alimentación',date:t,amount:1000},t);
 const original=structuredClone(e);
 const oct={month:'2026-10',through:'2026-10-31',balances:[{id:'a',amount:14000}],income:70000,expense:50000,uncertain:100};
 const jan={month:'2027-01',through:'2027-01-14',balances:[{id:'a',amount:16000}],income:80000,expense:20000,uncertain:0};
 const payload={version:1,months:[oct,jan]};
 e=act(e,'importHistory',payload,t);
 assert.deepEqual({...e,historicalMonths:undefined},{...original,historicalMonths:undefined});
 assert.deepEqual(act(e,'importHistory',payload,t),e);
 const points=historySeries(e,t,6);assert.equal(points.length,2);
 assert.deepEqual([points[0].current,points[0].total,points[0].savings,points[0].debt,points[0].patrimony,points[0].income,points[0].capacity],[14000,null,null,null,null,70000,20000]);
 assert.equal(points[1].current,200000);assert.equal(points[1].expense,21000);assert.equal(points[1].income,80000);
 assert.deepEqual(monthlyPlan(e,'2027-01',t),monthlyPlan(original,'2027-01',t));
 assert.throws(()=>act(e,'importHistory',{version:1,months:[{...oct,income:1}]},t),/sobrescribe/);
 assert.throws(()=>act(original,'importHistory',{version:1,months:[oct,{...jan,through:t}]},t),/anteriores/);
 assert.throws(()=>act(original,'importHistory',{version:1,months:[{...oct,through:'2026-10-30'}]},t),/periodo/);
 assert.throws(()=>act(original,'importHistory',{version:1,months:[{...oct,balances:[{id:'s',amount:1}]}]},t),/corriente/);
 assert.throws(()=>act(e,'editAccount',{...acc,date:'2026-10-01'},t),/solaparía/);
});

test('temporal chart fills missing months as gaps, keeps negative deficits and uses a zero baseline for bars',async()=>{
 const {chartLayout}=await import('../economy-dashboard.js');
 const rows=[{month:'2026-10',saldo:100000,capacity:-30000},{month:'2026-12',saldo:101000,capacity:45000}];
 const line=chartLayout(rows,[{key:'saldo'}]);
 assert.deepEqual(line.points.map(p=>p.saldo),[100000,undefined,101000]);
 assert(line.lo<=100000&&line.hi>=101000&&line.lo>0,'line scale exposes actual change');
 const bar=chartLayout(rows,[{key:'capacity'}],'bar');
 assert(bar.lo<=-30000&&bar.hi>=45000&&bar.ticks.includes(0));
 assert.equal(chartLayout([{month:'2026-10',saldo:null}],[{key:'saldo'}]),null);
 const single=chartLayout([{month:'2026-10',saldo:0}],[{key:'saldo'}]);assert(single.hi>single.lo);
});
