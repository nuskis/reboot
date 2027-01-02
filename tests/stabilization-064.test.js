import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,schedule,startChoices,notices} from '../core.js';
import {CATALOG} from '../catalog.js';
const at=(h,m=0)=>new Date(2026,11,27,h,m).getTime(), min=60000;
const ctx=(n,train=false)=>change(initial(),'context',{location:'valladolid',work:false,train},n);
test('el gimnasio tardío deja hueco a preparación y comida principal',()=>{
 const n=at(15),s=ctx(n,true),r=schedule(s,n);
 const meal=r.find(x=>x.task.catalogKey==='lunch'),gym=r.find(x=>x.task.catalogKey==='training');
 assert.ok(meal&&gym&&meal.end<=gym.start);assert.equal(meal.seconds,3600);assert.ok(!r.some(x=>x.task.catalogKey.startsWith('prep-lunch:')));
});
test('descanso y botones de inicio respetan la preparación y salida real',()=>{
 const n=at(17,5);let s=ctx(at(15));s=change(s,'record',{key:'shower'},at(15));
 s=change(s,'plan',{name:'Clase sintética',sport:'pole',start:at(18),end:at(19)},n);
 s=change(s,'add',{name:'Pendiente larga',minutes:30},n);
 const t=s.tasks.find(t=>t.name==='Pendiente larga');
 assert.throws(()=>change(s,'chooseRest',{},n),/desplazamiento/);
 assert.throws(()=>change(s,'start',{id:t.id},n),/desplazamiento/);
 assert.ok(change(s,'chooseRest',{minutes:5},n).active);
});
test('aplazar hidratante no retiene protección solar en un hueco previo a cita',()=>{
 const n=at(9,5);let s=ctx(n);s.preferences={personalRoutines:{valladolid:{'am-serum':1,'am-sunscreen':1}}};
 s.excluded=CATALOG.filter(d=>d.key!=='care').map(d=>'catalog:'+d.key);s.tasks=s.tasks.filter(t=>t.catalogKey==='care');
 for(const key of ['am-outfit','am-deodorant','am-hair','am-dress','am-serum'])s=change(s,'routineStep',{key,operation:'done'},n);
 s=change(s,'routineStep',{key:'am-moisturizer',operation:'defer'},n);
 s=change(s,'plan',{name:'Cita sintética',start:n+3*min,end:n+60*min},n);
 const r=schedule(s,n);assert.equal(r[0].routineSteps[0].id,'am-sunscreen');assert.equal(r[0].start,n);
 assert.ok(r.find(x=>x.routineSteps?.some(d=>d.id==='am-moisturizer')).start>=n+60*min);
 s=change(s,'routineStep',{key:'am-sunscreen',operation:'start'},n);assert.equal(s.active.routineStep,'am-sunscreen');
});
test('elección voluntaria que supera sueño recomendado avisa sin prohibir',()=>{
 const n=at(20,30);let s=ctx(n);s=change(s,'preferences',{wake:300,sleepMinutes:480},n);
 // Isolate sleep advice from the independently protected dinner/preparation.
 s=change(s,'record',{key:'dinner'},n);
 s=change(s,'add',{name:'Pendiente larga',minutes:100},n);
 const x=startChoices(s,n).find(x=>x.name==='Pendiente larga');assert.ok(x.sleepWarning);
 s=change(s,'startNow',x,n);assert.ok(notices(s,n).some(a=>a.includes('hora recomendada de dormir')));
});
test('cronómetros simultáneos fuera del tiempo previsto avisan, mantienen tiempo real',()=>{
 const n=at(15);let s=ctx(n);s=change(s,'plan',{name:'Tren prueba',sport:'travel',origin:'A',destination:'B',transport:'train',needs:[],start:n,end:n+20*min},n);
 const t=s.tasks.find(t=>t.trip);s=change(s,'start',{id:t.id,executionId:'synthetic'},n);
 s=change(s,'activityExtra',{key:'english',operation:'start',expectedActive:s.active},n+10*min);
 assert.ok(notices(s,n+21*min).some(x=>x.includes('cronómetros simultáneos')));
 s=change(s,'finish',{expectedActive:s.active},n+60*min);
 assert.equal(s.history.find(h=>h.id===t.id).seconds,3600);assert.equal(s.history.find(h=>h.concurrent).seconds,3000);
});
test('índice de historial no modifica datos ni queda obsoleto entre cálculos',()=>{
 const n=at(9),s=ctx(n);const before=structuredClone(s);
 assert.deepEqual(schedule(s,n),schedule(s,n));assert.deepEqual(s,before);
 const t=s.tasks.find(t=>t.catalogKey==='coffee');assert.ok(t);
 s.history.push({id:9000,catalogKey:'coffee',status:'done',at:n,seconds:60});
 const changed=structuredClone(s);assert.deepEqual(schedule(s,n),schedule(changed,n));assert.deepEqual(s,changed);
});
test('compromiso iniciado tarde conserva horario fijo y se completa con tiempo real',()=>{
 const n=at(15);let s=ctx(n);s=change(s,'plan',{name:'Cita sintética',start:n,end:n+20*min},n);
 const t=s.tasks.find(t=>t.fixedStart===n);s=change(s,'start',{id:t.id},n+5*min);
 assert.equal(s.active.segmentSeconds,900);assert.equal(s.tasks.find(x=>x.id===t.id).fixedEnd,n+20*min);
 s=change(s,'finish',{},n+20*min);assert.equal(s.history.find(h=>h.id===t.id).status,'done');assert.ok(!s.tasks.some(x=>x.id===t.id));
});
