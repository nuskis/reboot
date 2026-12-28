import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,physicalPhases,startChoices,schedule} from '../core.js';
import {definition,CATALOG,exploratoryDelay,careInterval} from '../catalog.js';
import {laundryBlocksWash,laundryCycles,floorOrderReady,kitchenAfterUse,laundryTextilesDue} from '../home-planning.js';
const min=60000,at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(),t=(s,k)=>s.tasks.find(x=>x.catalogKey===k);
const ctx=(n,s=initial())=>change(s,'context',{location:'valladolid',work:false,train:false},n);
const rec=(s,key,n,data={})=>change(s,'record',{key,...data},n);
const phase=(s,key,n)=>physicalPhases(s,n).find(p=>p.key===key);
test('colada: 60 min, tendido 24 h, dos cargas independientes y recogida exacta',()=>{
 let n=at(9),s=ctx(n);s=rec(s,'laundry:valladolid',n);
 assert.equal(phase(s,'hang:valladolid',n).ready,n+60*min);
 assert.ok(laundryBlocksWash(s,'valladolid',n+59*min));
 s=rec(s,'hang:valladolid',n+60*min);assert.equal(phase(s,'collect-laundry:valladolid',n+60*min).ready,n+1500*min);
 assert.ok(laundryBlocksWash(s,'valladolid',n+1499*min));
 n=at(10,0,29);s=ctx(n,s);assert.equal(laundryBlocksWash(s,'valladolid',n),false);
 s=change(s,'laundryNew',{},n);s=rec(s,'laundry:valladolid',n);
 assert.equal(laundryCycles(s,'valladolid',n).length,2);
 const old=phase(s,'collect-laundry:valladolid',n);s=change(s,'phaseAction',{...old,operation:'resolve'},n+min);
 assert.equal(physicalPhases(s,n+min).filter(p=>p.key.includes('laundry')||p.key.startsWith('hang:')).length,1);
 assert.ok(laundryBlocksWash(s,'valladolid',n+min));
});
test('secadora voluntaria: el modo se conserva y el temporizador es distinto',()=>{
 const n=at(9);let s=rec(ctx(n),'laundry:valladolid',n);
 assert.equal(t(s,'hang:valladolid').dryMode,'line');
 s=change(s,'laundryMode',{id:t(s,'hang:valladolid').id,mode:'dryer'},n+60*min);
 assert.equal(t(s,'hang:valladolid').name,'Poner la secadora');
 s=rec(s,'hang:valladolid',n+60*min);
 assert.equal(phase(s,'collect-laundry:valladolid',n+60*min).ready,n+255*min);
 assert.equal(laundryBlocksWash(s,'valladolid',n+254*min),true);
 assert.equal(laundryBlocksWash(s,'valladolid',n+255*min),false);
});
test('fregar solo después de aspiración real posterior al último fregado',()=>{
 const n=at(11);let s=ctx(n);const d=definition('kitchen-mop:valladolid');
 assert.equal(floorOrderReady(s,d,n),false);
 s=rec(s,'kitchen-vacuum:valladolid',n);assert.equal(floorOrderReady(s,d,n),true);
 s=rec(s,d.key,n+min);assert.equal(floorOrderReady(s,d,n+min),false);
});
test('uso real de cocina y textiles: los eventos posteriores crean necesidad, limpiar la resuelve',()=>{
 const n=at(11);let s=ctx(n);s=rec(s,'hob:valladolid',n);s=rec(s,'prep-lunch:valladolid',n+min);
 assert.ok(kitchenAfterUse(s,definition('hob:valladolid'),n+min));s=rec(s,'hob:valladolid',n+2*min);
 assert.equal(kitchenAfterUse(s,definition('hob:valladolid'),n+2*min),false);
 s=rec(s,'sheets:valladolid',n+3*min);assert.ok(laundryTextilesDue(s,'valladolid',n+3*min));
 s=rec(s,'laundry:valladolid',n+4*min);assert.equal(laundryTextilesDue(s,'valladolid',n+4*min),false);
});
test('ocio de fuera solo decidido por la usuaria; investigar planes y paseo cotidiano sí',()=>{
 const n=at(11),s=ctx(n);
 for(const key of ['museum','nature','urban','gastronomy','secondhand','photo'])assert.ok(!t(s,key)&&definition(key).manualPlanOnly);
 assert.ok(t(s,'weekly-plans'));assert.equal(definition('weekly-plans').interval,7);
 assert.equal(definition('film').divisible,true);assert.equal(definition('games').divisible,true);
});
test('exploración aplazada baja frecuencia, nunca exclusión; una realización restablece',()=>{
 const n=at(11),s=ctx(n),d=definition('writing');
 s.history.push({catalogKey:d.key,status:'deferred',reason:'explore-defer',at:n-2*min},{catalogKey:d.key,status:'deferred',reason:'explore-defer',at:n-min});
 assert.equal(exploratoryDelay(s,d,n),3);s.history.push({catalogKey:d.key,status:'done',at:n});assert.equal(exploratoryDelay(s,d,n),0);
});
