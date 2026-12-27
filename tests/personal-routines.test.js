import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,previewTomorrow} from '../core.js';
import {ROUTINE_STEPS,routineGroups,blockSteps,blockSeconds,stepDefinition,routineStepState} from '../routines.js';
const at=(h,m=0,d=26)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const ctx=(now=at(6),location='valladolid',work=false,train=false,s=initial())=>change(s,'context',{location,work,train},now);
const record=(s,key,now)=>change(s,'record',{key},now);
const row=(s,k,now)=>schedule(s,now).find(r=>r.task.catalogKey===k);
test('55 pasos seleccionados, 4 grupos y exclusiones estrictas',()=>{
 assert.equal(ROUTINE_STEPS.length,55);assert.equal(new Set(ROUTINE_STEPS.map(d=>d.id)).size,55);
 assert.deepEqual(['wake','dress','close','night'].map(g=>ROUTINE_STEPS.filter(d=>d.group===g).length),[13,16,11,15]);
 for(const d of ROUTINE_STEPS)assert.doesNotMatch(d.name,/hilo dental|interdental|cutícula|Registrar gastos|Recoger objetos|productos capilares nocturnos/i);
 assert.ok(stepDefinition('am-close-window').derived);
});
test('día libre, laboral, baja energía y ubicación externa: bloques útiles y café independiente',()=>{
 for(const work of [false,true]){const n=at(6),s=ctx(n,'valladolid',work),r=schedule(s,n);assert.equal(r[0].task.catalogKey,'morning-wash');assert.ok(row(s,'coffee',n));assert.ok(row(s,'care',n));}
 let s=ctx();const full=blockSeconds(s,'morning-wash',at(6))+blockSeconds(s,'coffee',at(6));s=change(s,'preferences',{energy:'low'},at(6));assert.ok(blockSeconds(s,'morning-wash',at(6))+blockSeconds(s,'coffee',at(6))===full);
 s=ctx(at(6),'other');assert.ok(!routineGroups(s,at(6)).flatMap(g=>g.steps).some(d=>d.home&&d.applicable));assert.ok(row(s,'coffee',at(6)));
});
test('gimnasio: café y desayuno ligero antes, ducha y desayuno completo antes de cuidado',()=>{
 const n=at(6),s=ctx(n,'valladolid',false,true),r=schedule(s,n).filter(x=>x.task.routinePhase!=='outfit').map(x=>x.task.catalogKey);
 const chain=['morning-wash','coffee','prebreakfast','gym-out','training','gym-back','shower','breakfast','care'];let i=-1;for(const k of chain){assert.ok(r.indexOf(k)>i,k);i=r.indexOf(k)}
});
test('pole: crema corporal no sugerida antes de clase y cuidado posterior protegido',()=>{
 let s=ctx();s=change(s,'personalRoutinePreference',{location:'valladolid',key:'am-body',frequency:1},at(6));s=change(s,'plan',{name:'Pole',sport:'pole',start:at(18),end:at(19)},at(6));assert.equal(routineStepState(s,stepDefinition('am-body'),at(6)).applicable,false);assert.ok(row(s,'pole-after-care',at(6)));
});
test('ventilación en paralelo y cierre provisional, persistente solo tras realización real',()=>{
 const n=at(6);let s=ctx(n),r=schedule(s,n),air=r.find(x=>x.task.catalogKey==='air:valladolid'),close=r.find(x=>x.task.catalogKey==='close-window:valladolid');
 assert.ok(air&&close);assert.ok(close.start>=air.end+5*min);assert.ok(r.some(x=>x.start>=air.end&&x.end<=close.start));assert.equal(close.task.provisional,true);assert.ok(!s.tasks.some(t=>t.catalogKey===close.task.catalogKey));assert.ok(!s.history.length);
 s=record(s,'air:valladolid',at(6,30));assert.ok(s.tasks.some(t=>t.catalogKey===close.task.catalogKey));assert.ok(row(s,close.task.catalogKey,at(6,30)).start>=at(6,35));
});
test('pasos individuales: cronómetro, omisión, aplazamiento, aprendizaje y siguiente día sin deuda',()=>{
 const n=at(6);let s=ctx(n,'other');s=change(s,'routineStep',{key:'am-bathroom',operation:'start'},n);assert.equal(s.active.routineStep,'am-bathroom');s=change(s,'partial',{},n+min);assert.ok(s.history.some(h=>h.routineKey==='am-bathroom'&&h.status==='partial'&&h.seconds===60));
 s=change(s,'routineStep',{key:'am-water',operation:'done',minutes:1},n+min);s=change(s,'routineStep',{key:'am-face',operation:'omit'},n+min);s=change(s,'routineStep',{key:'am-teeth',operation:'defer'},n+min);
 assert.equal(routineStepState(s,stepDefinition('am-teeth'),n+2*min).status,'deferred');assert.equal(routineStepState(s,stepDefinition('am-teeth'),n+17*min).status,'pending');
 assert.equal(routineStepState(s,stepDefinition('am-face'),n+2*min).status,'omitted');assert.equal(routineStepState(s,stepDefinition('am-water'),n+2*min).status,'done');
 for(let d=20;d<23;d++)s.history.push({routineKey:'am-water',routineDate:day(at(6,0,d)),status:'done',location:'valladolid',seconds:120,at:at(6,0,d)});
 s=ctx(at(6,0,27),'valladolid',false,false,s);assert.equal(routineStepState(s,stepDefinition('am-water'),at(6,0,27)).seconds,120);assert.equal(routineStepState(s,stepDefinition('am-face'),at(6,0,27)).status,'pending');assert.ok(!s.tasks.some(t=>t.date<day(at(6,0,27))&&t.catalogKey==='morning-wash'));
});
test('frecuencia individual por lugar y condiciones de maquillaje sin inferir tratamientos',()=>{
 let s=ctx();s=change(s,'personalRoutinePreference',{location:'valladolid',key:'am-serum',frequency:3},at(6));assert.ok(routineStepState(s,stepDefinition('am-serum'),at(6)).automatic);
 s=change(s,'routineStep',{key:'am-serum',operation:'done'},at(6));s=change(s,'routineStep',{key:'am-makeup',operation:'done'},at(6));assert.ok(routineStepState(s,stepDefinition('pm-makeup'),at(20)).automatic);
 s=ctx(at(6,0,27),'valladolid',false,false,s);assert.equal(routineStepState(s,stepDefinition('am-serum'),at(6,0,27)).automatic,false);
});
test('noche tardía: rutina reducida, sueño protegido, sin preparativos inventados, previsión pura',()=>{
 let n=at(22,16),s=ctx(n);s=record(s,'dinner',n);assert.ok(blockSeconds(s,'nightcare',n)<blockSeconds(ctx(at(18)),'nightcare',at(18)));assert.ok(row(s,'nightcare',n));assert.ok(!schedule(s,n).some(r=>r.task.prepareFor));
 s=change(s,'prepareTomorrow',{date:day(n,1),location:'other',work:false,train:false,wake:360},n);const before=structuredClone(s),p=previewTomorrow(s,n);assert.ok(p.rows.some(r=>r.routineSteps?.length));assert.deepEqual(s,before);
});
