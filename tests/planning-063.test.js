import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,startChoices,simultaneousChoices,estimate} from '../core.js';
import {facialSteps,facialPeriod,blockSteps} from '../routines.js';
const at=(h,m=0)=>new Date(2026,11,26,h,m).getTime(), min=60000;
const context=(n,train=false,work=false)=>change(initial(),'context',{location:'valladolid',work,train},n);
const row=(s,n,k)=>schedule(s,n).find(r=>r.task.catalogKey===k&&r.task.routinePhase!=='outfit');
test('gimnasio mañana: a las 8 y 10 desayunar una vez, entrenar completo y ducha posterior única',()=>{
 for(const n of [at(8),at(10)]){
  const s=context(n,true),r=schedule(s,n),gym=row(s,n,'training'),sh=r.filter(x=>['shower','gym-late-shower'].includes(x.task.catalogKey));
  assert.ok(gym&&gym.start<at(13));assert.equal(gym.seconds,5400);
  assert.equal(sh.length,1);assert.ok(sh[0].start>=gym.end);
  assert.equal(r.filter(x=>x.task.catalogKey==='prebreakfast').length,1);
  const back=row(s,n,'gym-back');if(back.end<at(12))assert.equal(r.filter(x=>x.task.catalogKey==='breakfast').length,1);else{assert.ok(!row(s,n,'breakfast'));assert.ok(row(s,n,'lunch').start>=back.end);}
  assert.ok(r.every((x,i)=>!i||r[i-1].end<=x.start));
 }
});
test('facial: frecuencias, orden y progreso real independiente; omitir/aplazar no completa otros pasos',()=>{
 const n=at(9);let s=context(n);
 s.preferences??={};s.preferences.personalRoutines??={};s.preferences.personalRoutines.valladolid={'am-serum':1,'am-eyes':1,'am-sunscreen':1,'am-lip':0,'pm-serum':1};
 assert.deepEqual(facialSteps(s,'morning',n).map(x=>x.id),['am-serum','am-eyes','am-moisturizer','am-sunscreen']);
 assert.equal(facialPeriod('pm-face'),'night');
 s=change(s,'routineStep',{key:'am-serum',operation:'done',minutes:1},n);
 s=change(s,'routineStep',{key:'am-eyes',operation:'omit'},n);
 s=change(s,'routineStep',{key:'am-moisturizer',operation:'defer'},n);
 const steps=facialSteps(s,'morning',n);
 assert.deepEqual(steps.map(x=>x.status),['done','omitted','deferred','pending']);
 assert.equal(facialSteps(s,'morning',n+16*min)[2].status,'pending');
 assert.ok(facialSteps(s,'night',n).some(x=>x.id==='pm-serum'));
 assert.equal(s.history.filter(x=>x.routineKey&&x.status==='done').length,1);
});
test('actividad simultánea opcional durante viaje: progreso independiente, un solo bloque de tiempo, coche no compatible',()=>{
 const n=at(15);
 for(const transport of ['train','car']){
  let s=context(n);s=change(s,'plan',{name:'Viaje sintético',sport:'travel',origin:'A',destination:'B',transport,needs:[],start:n,end:n+60*min},n);
  const t=s.tasks.find(t=>t.trip);s=change(s,'start',{id:t.id,executionId:'synthetic-trip'},n);
  if(transport==='car'){assert.equal(simultaneousChoices(s,n).length,0);continue;}
  assert.ok(simultaneousChoices(s,n).some(x=>x.key==='english'));
  s=change(s,'activityExtra',{key:'english',operation:'start',expectedActive:s.active},n+min);
  assert.ok(!simultaneousChoices(s,n+min).some(x=>x.key==='music'));
  assert.ok(!schedule(s,n+min).some(x=>x.task.catalogKey==='english'));
  s=change(s,'finish',{expectedActive:s.active},n+11*min);
  const h=s.history.find(x=>x.catalogKey==='english'&&x.concurrent);
  assert.equal(h.seconds,600);assert.equal(h.parentExecution,'synthetic-trip');
  assert.equal(s.history.find(x=>x.id===t.id).seconds,660);
  assert.equal(s.history.filter(x=>!x.concurrent&&x.seconds>0).reduce((a,b)=>a+b.seconds,0),660);
 }
});
test('hueco de 5 minutos: actividad divisible sin superar cita o convertir minutos en deuda',()=>{
 const n=at(15);let s=context(n);
 s.tasks=s.tasks.filter(t=>t.catalogKey==='english');s=change(s,'plan',{name:'Cita',start:n+5*min,end:n+60*min},n);
 const t=s.tasks.find(t=>t.catalogKey==='english'),choice=startChoices(s,n).find(x=>x.id===t.id);
 assert.ok(choice);assert.equal(choice.seconds,300);assert.equal(choice.planned,300);
 s=change(s,'startNow',choice,n);s=change(s,'finish',{},n+5*min);
 assert.ok(s.history.some(h=>h.catalogKey==='english'&&h.status==='done'&&h.seconds===300));
});

test('elegir actividad respeta la salida y preparación de una clase con compromiso real',()=>{
 const n=at(17);let s=context(n);s=change(s,'plan',{name:'Clase sintética',sport:'pole',start:at(18),end:at(19)},n);
 s=change(s,'add',{name:'Pendiente larga',minutes:50},n);
 const t=s.tasks.find(t=>t.name==='Pendiente larga'),departure=schedule(s,n).find(r=>r.task.catalogKey==='pole-prepare');
 assert.ok(departure);const choice=startChoices(s,n).find(x=>x.id===t.id);
 if(choice)assert.ok(n+choice.seconds*1000<=departure.start);
});
