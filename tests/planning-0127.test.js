import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,refresh,schedule,previewTomorrow,day,notices,unfinishedPhases,physicalPhases,startChoices} from '../core.js';
const at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(), min=60000, task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
const ctx=(n,location='valladolid',s=initial())=>change(s,'context',{location,work:false,train:false},n);
const phase=(s,n,k,operation)=>change(s,'phaseAction',{...physicalPhases(s,n).find(p=>p.key===k),operation},n);
for(const close of [false,true])test('ocio aplazado e idioma parcialmente hecho no generan deuda, cierre='+close,()=>{
 const n=at(10),tom=at(8,0,29);let s=ctx(n,'other');const reading=task(s,'reading'),english=task(s,'english');
 s=change(s,'defer',{id:reading.id},n);s=change(s,'startNow',{id:english.id},n);s=change(s,'partial',{},n+5*min);
 s=change(s,'add',{name:'Obligación sintética',minutes:10},n+6*min);const obligation=s.tasks.find(t=>t.name==='Obligación sintética');
 s=change(s,'prepareTomorrow',{date:day(tom),location:'other',work:false,train:false},at(20));const snap=structuredClone(s);
 assert.ok(!previewTomorrow(s,at(20)).carried.some(t=>[reading.id,english.id].includes(t.id)));assert.deepEqual(s,snap);
 if(close)s=change(s,'closeDay',{},at(23));s=refresh(s,tom);
 assert.ok(!s.tasks.some(t=>[reading.id,english.id].includes(t.id)));assert.ok(s.tasks.some(t=>t.id===obligation.id));assert.ok(s.history.some(h=>h.id===english.id&&h.status==='partial'&&h.seconds===300));
});
test('una elección explícita para mañana se respeta una vez, sin convertirla en deuda automática posterior',()=>{
 const n=at(10),tom=at(8,0,29);let s=ctx(n,'other');const id=task(s,'reading').id;s=change(s,'tomorrow',{id},n);
 s=ctx(tom,'other',s);assert.equal(task(s,'reading').id,id);s=change(s,'closeDay',{},at(23,0,29));s=ctx(at(8,0,30),'other',s);assert.notEqual(task(s,'reading').id,id);
});
test('ventilación omitida sigue abierta, no se propone de nuevo ese día y se resuelve explícitamente',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'record',{key:'air:valladolid'},n);
 const close=task(s,'close-window:valladolid');s=change(s,'omit',{id:close.id},n+6*min);
 assert.ok(!task(s,'close-window:valladolid'));assert.ok(!schedule(s,n+7*min).some(r=>r.task.catalogKey==='close-window:valladolid'));
 assert.ok(unfinishedPhases(s,n+7*min).includes('Cerrar ventanas'));assert.ok(notices(s,at(23)).some(x=>x.includes('Cerrar ventanas')));
 s=phase(s,n+8*min,'close-window:valladolid','resolve');assert.ok(!unfinishedPhases(s,n+8*min).includes('Cerrar ventanas'));assert.ok(s.history.some(h=>h.catalogKey==='close-window:valladolid'&&h.status==='done'&&h.seconds===null));
});
test('omitir retirada no permite otro remojo; se puede aplazar, omitir otra vez y confirmar resolución',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'plantSoak',{},n);s=change(s,'record',{key:'plant-soak:valladolid'},n);
 s=phase(s,n+11*min,'plant-drain:valladolid','omit');assert.ok(!task(s,'plant-drain:valladolid'));assert.ok(unfinishedPhases(s,n+12*min).includes('Retirar plantas del remojo'));
 assert.throws(()=>change(s,'plantSoak',{},n+12*min),/pendiente/);
 s=phase(s,n+12*min,'plant-drain:valladolid','defer');assert.equal(task(s,'plant-drain:valladolid').ready,n+27*min);
 s=phase(s,n+13*min,'plant-drain:valladolid','omit');s=phase(s,n+14*min,'plant-drain:valladolid','resolve');
 assert.ok(!unfinishedPhases(s,n+14*min).includes('Retirar plantas del remojo'));assert.ok(change(s,'plantSoak',{},n+15*min));
});
test('colada entre días y viviendas: omitir tender no cierra el ciclo; confirmar tender abre recogida',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'record',{key:'laundry:valladolid'},n);s=phase(s,n+61*min,'hang:valladolid','omit');
 assert.ok(physicalPhases(s,n+62*min).some(p=>p.key==='hang:valladolid'));
 s=change(s,'closeDay',{},at(23));assert.ok(unfinishedPhases(s,at(23)).includes('Tender o secar la ropa'));
 const tom=at(8,0,29);s=ctx(tom,'mataro',s);assert.ok(!physicalPhases(s,tom).some(p=>p.key==='hang:valladolid'));
 s=ctx(tom,'valladolid',s);s=phase(s,tom,'hang:valladolid','resolve');
 assert.ok(physicalPhases(s,tom).some(p=>p.key==='collect-laundry:valladolid'));assert.ok(!physicalPhases(s,tom).some(p=>p.key==='hang:valladolid'));
 s=phase(s,tom+min,'collect-laundry:valladolid','resolve');assert.ok(!physicalPhases(s,tom+min).some(p=>p.key.includes('laundry')));
});
test('aclarar mascarilla por confirmación no inventa lavado de pelo',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'record',{key:'hair-mask'},n);s=phase(s,n+25*min,'hair-mask-rinse','resolve');
 assert.ok(!unfinishedPhases(s,n+25*min).includes('Aclarar la mascarilla capilar'));assert.ok(!s.history.some(h=>h.catalogKey==='hair-wash'&&h.status==='done'));
});
