import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyEconomy,economyAction} from '../economy.js';
import {planning,budgetFor,monthlyPlan,paymentStatus,recurringSuggestions,debtStatus,debtProjection,debtTotal,actualMonth} from '../economy-planning.js';
const date='2027-01-01',jan='2027-01-31',feb='2027-02-28',mar='2027-03-31';
const act=(e,a,d,t=jan)=>economyAction(e,a,d,t);
const base=()=>act(emptyEconomy({salt:'test',hash:'test'}),'account',{id:'a',name:'Banco',type:'current',opening:200000,date});
const budget=(e,t=jan)=>act(e,'budget',{month:t.slice(0,7),income:180000,categories:{Alimentación:30000,Deudas:40000,Ocio:10000}},t);
const payment=(e,extra={},t=jan)=>act(e,'payment',{id:'p',name:'Cuota',type:'expense',account:'a',category:'Deudas',amount:40000,day:31,start:t.slice(0,7),frequency:'monthly',...extra},t);
const movement=(e,id,amount,d=date,extra={},t=jan)=>act(e,'movement',{id,type:'expense',account:'a',category:'Deudas',amount,date:d,...extra},t);
test('plans never generate ledger movements; linked payment consumes obligation once; correction and deletion restore forecasts',()=>{
 let e=payment(budget(base()));assert.equal(e.movements.length,0);assert.equal(monthlyPlan(e,'2027-01',jan).forecastExpense,80000);
 e=movement(e,'m',40000,jan,{plannedId:'p'});
 let x=monthlyPlan(e,'2027-01',jan);assert.equal(x.spent,40000);assert.equal(x.forecastExpense,40000);assert.equal(x.available,200000);assert.equal(x.remaining,40000);
 assert.throws(()=>movement(e,'dupe',40000,jan,{plannedId:'p'}),/vinculado/);
 assert.throws(()=>movement(e,'wrong',40000,jan,{plannedId:'p',category:'Ocio'}));
 e=act(e,'editMovement',{...e.movements[0],amount:38000});assert.equal(paymentStatus(e,planning(e).payments[0],'2027-01').actual,38000);
 e=act(e,'deleteMovement',{id:'m'});assert.equal(monthlyPlan(e,'2027-01',jan).forecastExpense,80000);
 assert.equal(paymentStatus(e,planning(e).payments[0],'2027-02').date,'2027-02-28');
});
test('extraordinary planned expenses and incomes are additive, not duplicated on payment',()=>{
 let e=payment(budget(base()),{id:'one',name:'Extra',category:'Ocio',amount:20000,frequency:'once'});
 e=payment(e,{id:'inc',name:'Paga extra',type:'income',category:'Nómina',amount:50000,frequency:'once'});
 let x=monthlyPlan(e,'2027-01',jan);assert.equal(x.forecastExpense,100000);assert.equal(x.forecastIncome,230000);
 e=movement(e,'extra',20000,jan,{plannedId:'one',category:'Ocio'});
 e=movement(e,'income',50000,jan,{plannedId:'inc',type:'income',category:'Nómina'});
 x=monthlyPlan(e,'2027-01',jan);assert.equal(x.forecastExpense,80000);assert.equal(x.forecastIncome,180000);
 assert.equal(monthlyPlan(e,'2027-02',feb).payments.length,0);
});
test('closed budget frozen before historical correction; transfers excluded; no limits raised from overspending',()=>{
 let e=budget(base());e=movement(e,'jan',90000,jan,{category:'Alimentación'});
 e=movement(e,'feb',100000,feb,{category:'Alimentación'},feb);
 const old=budgetFor(e,'2027-01');assert.equal(old.categories.Alimentación,30000);
 const current=budgetFor(e,'2027-03');assert.equal(current.categories.Alimentación,30000);
 e=act(e,'editMovement',{...e.movements[0],amount:100},mar);
 assert.deepEqual(budgetFor(e,'2027-01'),old);assert.equal(budgetFor(e,'2027-02').categories.Alimentación,30000);
 assert.equal(actualMonth(e,'2027-01').spent,100);
 assert.throws(()=>act(e,'budget',{month:'2027-01',income:1,categories:{}},mar));
});
test('monthly recurring suggestions require two matching prior months; never create movements automatically',()=>{
 let e=movement(base(),'jan',1299,jan,{category:'Ocio',concept:'Servicio'});
 e=movement(e,'feb',1299,feb,{category:'Ocio',concept:'Servicio'},feb);
 const list=recurringSuggestions(e,'2027-03');assert.equal(list.length,1);assert.equal(list[0].name,'Servicio');
 e=payment(e,{...list[0],id:'subscription'},mar);assert.equal(recurringSuggestions(e,'2027-03').length,0);assert.equal(e.movements.length,2);
 assert.throws(()=>payment(e,{...list[0],id:'duplicate'},mar),/equivalente/);
 e=act(e,'endPayment',{id:'subscription'},mar);assert.equal(planning(e).payments.length,0);assert.equal(e.movements.length,2);
});
test('manual mortgage balance, history and optional known terms; no automatic amortization or ledger',()=>{
 let e=payment(base());e=act(e,'debt',{id:'d',name:'Hipoteca sintética',type:'mortgage',opening:1000000,date,payment:40000,rate:300,paymentId:'p'});
 assert.equal(debtTotal(e),1000000);assert.equal(e.movements.length,0);assert(debtProjection(planning(e).debts[0]).months>25);
 e=act(e,'debtBalance',{id:'d',date:jan,amount:970000});e=act(e,'debtBalance',{id:'d',date:feb,amount:940000},feb);
 assert.equal(debtStatus(planning(e).debts[0]).balance,940000);assert.equal(planning(e).debts[0].observations.length,2);assert.equal(e.movements.length,0);
 assert.equal(debtProjection({...planning(e).debts[0],rate:null}),null);
 assert.throws(()=>act(e,'debt',{id:'e',name:'Préstamo',type:'loan',opening:100,date,paymentId:'p'}));
});

test('cash reserve crosses year boundary, uses 30-day fallback, excludes savings, and does not invent a budget',async()=>{
 const {availableUntilPayday}=await import('../economy-planning.js');
 const t='2026-12-30';
 let e=act(emptyEconomy({salt:'synthetic',hash:'synthetic'}),'account',{id:'a',name:'Banco',type:'current',opening:90000,date:t},t);
 e=act(e,'account',{id:'s',name:'Ahorro',type:'saving',opening:500000,date:t},t);
 const add=(e,id,day,start,end)=>act(e,'payment',{id,name:id,account:'a',category:'Deudas',type:'expense',amount:25000,day,start,frequency:'monthly',end},t);
 e=add(e,'future',4,'2027-01');e=add(e,'last',29,'2027-01','2027-01');e=add(e,'outside',30,'2027-01');
 const snapshot=structuredClone(e);
 assert.deepEqual(availableUntilPayday(e,t),{confirmedCurrent:90000,pending:50000,available:40000,until:'2027-01-29',payday:null});
 assert.equal(monthlyPlan(e,'2026-12',t).budget,null);
 assert.deepEqual(e,snapshot);
});
test('cash reserve uses next unpaid salary, includes same-day bills and overdue items, and excludes linked occurrences',async()=>{
 const {availableUntilPayday}=await import('../economy-planning.js');
 const t='2027-01-23';
 let e=base();
 const add=(id,type,category,day,amount)=>{e=act(e,'payment',{id,name:id,account:'a',category,type,amount,day,start:'2027-01',frequency:'monthly'},t)};
 add('salary','income','Nómina',25,150000);
 add('other-income','income','Otros ingresos',24,10000);
 add('overdue','expense','Deudas',1,20000);
 add('paid','expense','Deudas',2,30000);
 add('same-day','expense','Deudas',25,40000);
 add('after','expense','Deudas',26,50000);
 e=act(e,'movement',{id:'paid-real',type:'expense',account:'a',category:'Deudas',date:'2027-01-02',amount:30000,plannedId:'paid'},t);
 assert.deepEqual(availableUntilPayday(e,t),{confirmedCurrent:200000,pending:60000,available:140000,until:'2027-01-25',payday:'2027-01-25'});
 e=act(e,'movement',{id:'salary-real',type:'income',account:'a',category:'Nómina',date:'2027-01-25',amount:150000,plannedId:'salary'},'2027-01-25');
 const next=availableUntilPayday(e,'2027-01-25');assert.equal(next.payday,'2027-02-25');assert.equal(next.pending,200000);assert.equal(next.available,0);
});
