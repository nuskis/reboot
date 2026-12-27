import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,startChoices} from '../core.js';
import {CATALOG,definition} from '../catalog.js';
import {houseNeed} from '../planner.js';
import {mergeConcurrent} from '../sync-merge.js';
import {HOME_ROOMS,HOME_ELEMENTS} from '../home-catalog.js';
import {curtainsReady} from '../home-planning.js';
const at=(d=27,h=10)=>new Date(2026,11,d,h).getTime(),ctx=(s=initial(),loc='valladolid',n=at())=>change(s,'context',{location:loc,work:false,train:false},n);
const task=(s,k)=>s.tasks.find(t=>t.catalogKey===k);
test('catálogo fijo, elementos y domicilios; no duplicación genérica ni historia inventada al migrar',()=>{
 let s=initial();for(let i=1;i<27;i++)s.contexts[day(at(i))]={location:'valladolid',work:false,train:false};
 s=ctx(s);assert.equal(s.homeIntroduced.valladolid,day(at()));assert.equal(s.history.length,0);
 assert.equal(Object.keys(HOME_ROOMS.valladolid).length,8);assert.equal(Object.keys(HOME_ROOMS.mataro).length,4);assert.ok(HOME_ELEMENTS.kitchen.includes('Fuegos'));assert.ok(HOME_ELEMENTS.kitchen.includes('Alfombra'));
 assert.ok(!task(s,'floor:valladolid'));assert.ok(!task(s,'tidy:valladolid'));
 const count=CATALOG.filter(d=>d.location==='valladolid'&&d.homeKind&&d.interval>1).length;
 assert.ok(s.tasks.filter(t=>t.location==='valladolid'&&definition(t.catalogKey)?.homeKind&&definition(t.catalogKey).interval>1).length<count/2);
 assert.ok(schedule(ctx(s,'other'),at()).every(r=>!r.task.location));
});
test('verde no retira vencidos; rojo aumenta prioridad; valoración aislada por vivienda y ausencia de campos no borra',()=>{
 let s=ctx(),t=task(s,'counter-tidy:valladolid');assert.ok(t);
 const base=houseNeed(s,t,at());
 const green=change(s,'homeRatings',{location:'valladolid',ratings:{kitchen:'green'}},at());
 const red=change(s,'homeRatings',{location:'valladolid',ratings:{kitchen:'red'}},at());
 assert.ok(houseNeed(green,t,at()).due);assert.ok(houseNeed(green,t,at()).score<base.score);assert.ok(houseNeed(red,t,at()).score>base.score);
 const m=ctx(green,'mataro');assert.equal(m.homeRatings.valladolid.kitchen.value,'green');
 assert.throws(()=>change(m,'homeRatings',{location:'valladolid',ratings:{kitchen:'red'}},at()));
 assert.throws(()=>change(m,'homeRatings',{location:'mataro',ratings:{office:'red'}},at()));
});
test('parcial manual y con cronómetro nunca completa; completa solo la tarea, no el bloque',()=>{
 let s=ctx(),t=task(s,'counter-tidy:valladolid'),other=task(s,'table-tidy:valladolid');
 s=change(s,'partial',{id:t.id},at());assert.equal(s.history.at(-1).status,'partial');assert.equal(s.history.at(-1).seconds,null);assert.ok(task(s,t.catalogKey));assert.ok(task(s,other.catalogKey));
 const n=at()+16*60000;s=change(s,'start',{id:t.id},n);s=change(s,'partial',{},n+10*60000);assert.equal(s.history.at(-1).status,'partial');assert.equal(s.history.at(-1).seconds,600);
 s=change(s,'done',{id:t.id},n+26*60000);assert.equal(s.history.at(-1).status,'done');assert.ok(!task(s,t.catalogKey));assert.ok(task(s,other.catalogKey));
});
test('dependencia de encimera y suelos: inicio voluntario no se salta requisito',()=>{
 let s=ctx(),d=definition('counter:valladolid'),n=at();
 if(!task(s,d.key))s.tasks.push({id:s.nextId++,name:d.name,catalogKey:d.key,location:d.location,seconds:600,date:day(n),ready:n});
 const t=task(s,d.key);assert.throws(()=>change(s,'start',{id:t.id},n),/previa/);assert.ok(!startChoices(s,n).some(c=>c.id===t.id));
 s=change(s,'done',{id:task(s,'counter-tidy:valladolid').id},n);
 assert.equal(change(s,'start',{id:t.id},n).active.id,t.id);
});
test('valoraciones concurrentes de estancias diferentes se fusionan, misma estancia incompatible no se sobreescribe',()=>{
 const s=ctx(),a=change(s,'homeRatings',{location:'valladolid',ratings:{kitchen:'green'}},at()),b=change(s,'homeRatings',{location:'valladolid',ratings:{bathroom:'red'}},at());
 const m=mergeConcurrent(s,a,b);assert.ok(m);assert.equal(m.homeRatings.valladolid.kitchen.value,'green');assert.equal(m.homeRatings.valladolid.bathroom.value,'red');
 const c=change(s,'homeRatings',{location:'valladolid',ratings:{kitchen:'yellow'}},at());assert.equal(mergeConcurrent(s,a,c),null);
});
test('cortinas: solo tras lavado identificado y secado real; otra colada no vale',()=>{
 const d=definition('lounge-curtains-install:valladolid'),s=ctx(),n=at();
 const record=(k,at,extra={})=>s.history.push({catalogKey:k,status:'done',at,...extra});
 record(d.homeCurtains,n);record('laundry:valladolid',n+1000);record('hang:valladolid',n+2000);record('collect-laundry:valladolid',n+3000);assert.equal(curtainsReady(s,d),false);
 record('laundry:valladolid',n+4000,{task:{textileBatch:[d.homeCurtains]}});record('hang:valladolid',n+5000);assert.equal(curtainsReady(s,d),false);record('collect-laundry:valladolid',n+6000);assert.equal(curtainsReady(s,d),true);
});
test('rendimiento sintético: 365 días, previsión pura, sin deuda de visitas ni doble planificación',()=>{
 const n=at(),s=initial();for(let i=365;i>0;i--){const a=n-i*86400000;s.contexts[day(a)]={location:i%3?'valladolid':'mataro',work:false,train:false};for(let k=0;k<15;k++)s.history.push({id:i*20+k,at:a+k*60000,status:'done',catalogKey:'reading',seconds:1200});}
 const x=ctx(s),before=structuredClone(x),start=performance.now(),p=schedule(x,n);startChoices(x,n,p);assert.ok(performance.now()-start<3000);assert.deepEqual(x,before);assert.ok(p.every((r,i)=>!i||r.start>=p[i-1].end));
});
test('platos: tras una nueva comida vuelve a proponerse sin duplicar registros ni tareas',()=>{
 const n=at();let s=ctx();const d=task(s,'dishes:valladolid');s=change(s,'done',{id:d.id},n);assert.ok(!task(s,d.catalogKey));
 s=change(s,'record',{key:'lunch'},n+60000);const next=task(s,d.catalogKey);assert.ok(next&&next.homeMealRepeat);assert.notEqual(next.id,d.id);
 assert.equal(refresh(s,n+60000).tasks.filter(t=>t.catalogKey===d.catalogKey).length,1);
});
test('excluir actividad en curso conserva el avance y los cronómetros simultáneos',()=>{
 const n=at(),s=ctx(),t=task(s,'counter-tidy:valladolid');
 const started=change(s,'start',{id:t.id,executionId:'synthetic-home'},n);
 started.active.extras={music:{started:n,location:'valladolid'}};
 const after=change(started,'exclude',{id:t.id,expectedActive:started.active},n+60000);
 assert.equal(after.active,null);assert.ok(after.history.some(h=>h.catalogKey===t.catalogKey&&h.status==='partial'&&h.seconds===60));
 assert.ok(after.history.some(h=>h.catalogKey==='music'&&h.status==='done'&&h.concurrent&&h.seconds===60));assert.ok(!task(after,t.catalogKey));
});
