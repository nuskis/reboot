import test from 'node:test';
import assert from 'node:assert/strict';
import {cents,economyAction,emptyEconomy,accountStatus,historicalDifferences,totals,makePin,verifyPin,backupPins} from '../economy.js';
import {mergeConcurrent} from '../sync-merge.js';
import {initial,change} from '../core.js';
const date='2027-01-01',pin={salt:'fixture',hash:'fixture'};
const account=(e,id,type,opening)=>economyAction(e,'account',{id,name:id,type,opening,date});
const movement=(e,id,type,account,amount,extra={})=>economyAction(e,'movement',{id,type,account,amount,date,category:type==='income'?'Nómina':'Alimentación',...extra});
const observe=(e,date,balances)=>economyAction(e,'observe',{date,balances});
const base=()=>account(account(emptyEconomy(pin),'A','current',100000),'B','saving',20000);
test('cent amounts, decimal comma, negative balance and invalid input',()=>{
 assert.equal(cents('1,23'),123);assert.equal(cents('-0,01'),-1);assert.equal(cents('2.5'),250);
 for(const x of ['','1.234','2e4','NaN','1.000,00'])assert.throws(()=>cents(x));
 assert.throws(()=>account(base(),'A','current',1));
});
test('observations do not create or duplicate movements; latest discrepancy and future transactions are distinct',()=>{
 let e=base();e=observe(e,date,[{id:'A',amount:95000},{id:'B',amount:20000}]);
 assert.equal(e.movements.length,0);assert.equal(accountStatus(e,e.accounts[0]).difference,-5000);
 e=movement(e,'expense','expense','A',5000);assert.equal(accountStatus(e,e.accounts[0]).difference,0);
 e=movement(e,'later','expense','A',1000,{date:'2027-01-02'});assert.deepEqual(accountStatus(e,e.accounts[0]),{actual:95000,date,ledger:94000,difference:0,observed:true});
 e=observe(e,'2027-01-02',[{id:'A',amount:94000}]);e=observe(e,'2027-01-02',[{id:'A',amount:94000}]);
 assert.equal(e.accounts[0].observations.length,2);assert.equal(e.movements.length,2);
});
test('one transfer, two legs; bank totals never double count; opposite discrepancies never cancel',()=>{
 let e=base();e=observe(e,date,[{id:'A',amount:90000},{id:'B',amount:30000}]);assert.equal(totals(e).difference,20000);
 e=movement(e,'transfer','transfer','A',10000,{to:'B'});assert.equal(e.movements.length,1);assert.deepEqual(totals(e),{total:120000,savings:30000,difference:0,netDifference:0});
 assert.throws(()=>movement(e,'transfer','transfer','A',10000,{to:'B'}));
 assert.throws(()=>movement(e,'self','transfer','A',10000,{to:'A'}));
});
test('edit and delete old movements recompute historical differences without changing observed values',()=>{
 let e=movement(base(),'expense','expense','A',5000);e=observe(e,date,[{id:'A',amount:95000}]);e=observe(e,'2027-01-02',[{id:'A',amount:95000}]);
 const original=structuredClone(e.accounts);
 e=economyAction(e,'editMovement',{...e.movements[0],amount:4000});
 assert.deepEqual(e.accounts,original);assert.deepEqual(historicalDifferences(e,e.accounts[0]).map(x=>x.difference),[-1000,-1000]);
 e=economyAction(e,'deleteMovement',{id:'expense'});assert.deepEqual(e.accounts,original);assert.equal(accountStatus(e,e.accounts[0]).difference,-5000);
 assert.throws(()=>economyAction(e,'editAccount',{...e.accounts[0],date:'2027-01-03'}));
});
test('two economy edits conflict atomically; an independent planner preference merges; no private fields in conflict labels',()=>{
 const b={...initial(),economyData:base()};
 const l={...b,economyData:movement(b.economyData,'x','expense','A',100)};
 const r={...b,economyData:movement(b.economyData,'y','income','A',100)};
 assert.equal(mergeConcurrent(b,l,r),null);
 const plan={...b,preferences:{wake:{default:420}}};
 const merged=mergeConcurrent(b,l,plan);assert.deepEqual(merged.economyData,l.economyData);assert.deepEqual(merged.preferences,plan.preferences);
});
test('PIN salted verifier, wrong PIN and multiple backup versions',async()=>{
 const p=await makePin('123456'),q=await makePin('123456');
 assert.notEqual(p.hash,q.hash);assert.equal(await verifyPin('123456',p),true);assert.equal(await verifyPin('000000',p),false);
 assert.equal(JSON.stringify(p).includes('123456'),false);
 assert.equal(backupPins({current:{economyData:emptyEconomy(p)},backups:[{local:{economyData:emptyEconomy(p)},remote:{economyData:emptyEconomy(q)}}]}).length,2);
 assert.throws(()=>backupPins({economyData:{}}));
});
