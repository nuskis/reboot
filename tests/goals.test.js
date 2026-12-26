import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,previewTomorrow} from '../core.js';
import {acceptGoalBatches,progress,periods,goalBoost,reminderCandidates} from '../goals.js';
import {mergeConcurrent} from '../sync-merge.js';
const at=(d,h=15)=>new Date(2026,11,d,h).getTime();
const book={id:'synthetic-books',name:'Libros sintéticos',metric:'sum',period:'year',start:'2026-12-01',target:2,unit:'libros',actions:['reading'],reminderDays:3};
const time={id:'synthetic-time',name:'Tiempo sintético',metric:'duration',period:'week',start:'2026-12-01',target:30,actions:['english'],sources:['english']};
const batch={batch_id:'batch-test',payload:[book,time]};
const seed=()=>acceptGoalBatches(initial(),[batch]);
const g=(s,id=book.id)=>s.goalData.goals[id];
const action=(s,a,d,now=at(26))=>change(s,a,{id:book.id,event:'e-'+a+'-'+Object.keys(g(s).changes).length,...d},now);
test('importación privada aditiva, validación, clasificación y lote idempotente',()=>{
 const s=seed();assert.equal(g(s).area,'leisure');assert.equal(g(s,time.id).area,'learning');
 assert.equal(acceptGoalBatches(s,[batch]),s);
 const r=action(s,'goalRecord',{quantity:1});const merged=acceptGoalBatches(r,[{batch_id:'other',payload:[{...book,name:'No sobrescribir',target:9}]}]);
 assert.equal(g(merged).name,book.name);assert.equal(progress(merged,g(merged),at(26)).value,1);assert.deepEqual(merged.history,[]);
 assert.throws(()=>acceptGoalBatches(s,[{batch_id:'bad',payload:[{...book,id:'bad',parentId:'bad'}]}]));
 assert.throws(()=>acceptGoalBatches(s,[{batch_id:'bad',payload:[{...book,sources:['reading']}]}]));
});
test('leer no equivale a terminar libros; corrección, edición y superar meta',()=>{
 let s=seed();s.history.push({catalogKey:'reading',status:'done',seconds:1200,at:at(26),id:1});
 assert.equal(progress(s,g(s),at(26)).value,0);assert(goalBoost(s,{catalogKey:'reading'},at(26))>0);
 s=action(s,'goalRecord',{quantity:3});assert.equal(progress(s,g(s),at(26)).percent,150);assert.equal(goalBoost(s,{catalogKey:'reading'},at(26)),0);
 const id=Object.keys(g(s).records)[0];s=action(s,'goalCorrect',{record:id,quantity:1});assert.equal(progress(s,g(s),at(26)).value,1);
 s=action(s,'goalEdit',{name:'Cambio sintético',target:4,status:'paused'});assert.equal(progress(s,g(s),at(26)).value,1);assert.equal(goalBoost(s,{catalogKey:'reading'},at(26)),0);
 assert.equal(Object.keys(g(s).changes).length,3);assert.equal(s.history.length,1);
});
test('tiempo real, avances parciales, corrección independiente, semana sin deuda',()=>{
 let s=seed();s.history.push({catalogKey:'english',status:'partial',seconds:600,at:at(26),id:1},{catalogKey:'english',status:'done',seconds:1200,at:at(26,16),id:2},{catalogKey:'english',status:'done',seconds:null,at:at(26,17),id:3});
 let p=progress(s,g(s,time.id),at(26,18));assert.equal(p.value,30);assert.equal(p.status,'achieved');
 assert.equal(progress(s,g(s,time.id),at(28)).value,0);assert.equal(progress(s,g(s,time.id),at(28)).status,'active');
 s=action(s,'goalCorrect',{id:time.id,record:p.records[0].id,quantity:5});assert.equal(progress(s,g(s,time.id),at(26,18)).value,25);
 assert.equal(s.history[0].seconds,600);assert(periods(s,g(s,time.id),at(28)).some(p=>p.value===25));
 s.history.shift();assert.equal(progress(s,g(s,time.id),at(26,18)).value,20);
});
test('recordatorio es una propuesta efímera, aplazamiento y omisión sin deuda',()=>{
 let s=seed();assert.equal(reminderCandidates(s,at(26)).length,1);
 s=action(s,'goalReminder',{defer:true});assert.equal(reminderCandidates(s,at(26)).length,0);assert.equal(reminderCandidates(s,at(26,16)).length,1);
 s=action(s,'goalReminder',{},at(26,16));assert.equal(reminderCandidates(s,at(27)).length,0);
 s=change(s,'context',{location:'other',work:false,train:false},at(29));const snapshot=structuredClone(s);
 const rows=schedule(s,at(29));assert(rows.some(r=>r.task.goalId===book.id));assert.deepEqual(s,snapshot);assert(!s.tasks.some(t=>t.goalId));
 previewTomorrow(s,at(29));assert.deepEqual(s,snapshot);
});
test('progreso concurrente de objetivos diferentes o registros independientes se combina',()=>{
 const s=seed(),a=change(s,'goalRecord',{id:book.id,event:'left',quantity:1},at(26)),b=change(s,'goalRecord',{id:book.id,event:'right',quantity:2},at(26));
 const m=mergeConcurrent(s,a,b);assert(m);assert.equal(progress(m,g(m),at(26)).value,3);
 const a2=change(a,'goalCorrect',{id:book.id,event:'correction-a',record:'left',quantity:2},at(26));
 const b2=change(a,'goalCorrect',{id:book.id,event:'correction-b',record:'left',quantity:3},at(26));assert.equal(mergeConcurrent(a,a2,b2),null);
});
test('hito, valor manual descendente y objetivo superior no fuerzan porcentajes',()=>{
 const s=acceptGoalBatches(initial(),[{batch_id:'types',payload:[{...book,id:'parent',metric:'milestone',period:'once',actions:[],target:1},{...book,id:'child',metric:'value',direction:'down',parentId:'parent',target:5}]}]);
 let r=change(s,'goalRecord',{id:'child',event:'value1',quantity:7},at(26));assert.equal(progress(r,g(r,'child'),at(26)).reached,false);assert.equal(progress(r,g(r,'child'),at(26)).percent,null);
 r=change(r,'goalRecord',{id:'child',event:'value2',quantity:4},at(26,16));assert.equal(progress(r,g(r,'child'),at(26,16)).reached,true);assert.equal(progress(r,g(r,'parent'),at(26)).reached,false);
 r=change(r,'goalEdit',{id:'child',event:'zero',target:0},at(26,17));assert.equal(g(r,'child').target,0);
});
