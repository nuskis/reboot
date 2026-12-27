import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,activityFits,estimate,simultaneousChoices,previewTomorrow} from '../core.js';
import {acceptGoalBatches,progress,goalBoost,workGoalExtra} from '../goals.js';
import {CATALOG,definition,area} from '../catalog.js';
const at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const ctx=(n,work=false)=>change(initial(),'context',{location:'valladolid',work,train:false},n);
const goal=(id,key,extra={})=>({id,name:'Propósito sintético '+id,metric:'duration',period:'week',start:'2026-12-01',target:240,actions:[key],sources:[key],...extra});
const add=(s,payload)=>acceptGoalBatches(s,[{batch_id:'synthetic-011',payload}]);
const has=(s,k)=>s.tasks.some(t=>t.catalogKey===k);
const value=(s,id,n)=>progress(s,s.goalData.goals[id],n).value;
test('variantes de inglés conservan historial y cuentan solo para inglés, sin duplicar propuesta genérica',()=>{
 const n=at(10);let s=ctx(n);
 s=change(s,'record',{key:'english'},n);
 s=refresh(add(s,[goal('english','english'),goal('reading','reading'),goal('video','series')]),n+min);
 assert.ok(has(s,'english-read')&&has(s,'english-video'));assert.ok(!has(s,'english'));
 assert.equal(s.history.filter(h=>h.catalogKey==='english').length,1);
 s=change(s,'record',{key:'english-read',minutes:22},n+2*min);
 s=change(s,'record',{key:'english-video',minutes:34},n+3*min);
 assert.equal(value(s,'english',n+4*min),56);assert.equal(value(s,'reading',n+4*min),0);assert.equal(value(s,'video',n+4*min),0);
 assert.equal(goalBoost(s,{catalogKey:'english-read'},n+4*min),goalBoost(s,{catalogKey:'english'},n+4*min));
 assert.equal(area({catalogKey:'english-read'}),'learning');assert.equal(definition('english-video').divisible,false);
});
test('Preply: horario fijo, preparación anterior, repaso tras realización real, no supone minutos',()=>{
 const n=at(9);let s=refresh(add(ctx(n),[goal('english','english')]),n);
 s=change(s,'plan',{name:'Clase sintética',sport:'english',start:at(12),end:at(13)},n);
 const fixed=s.tasks.find(t=>t.sport==='english');assert.ok(has(s,'english-preply-prepare'));assert.ok(!has(s,'english-preply-review'));
 const before=structuredClone(s),r=schedule(s,n);
 assert.ok(r.some(x=>x.task.id===fixed.id&&x.start===at(12)&&x.end===at(13)));
 assert.ok(r.filter(x=>x.task.catalogKey==='english-preply-prepare').every(x=>x.end<=at(12)));
 assert.deepEqual(s,before);assert.equal(value(s,'english',n),0);
 assert.throws(()=>change(s,'done',{id:fixed.id},at(13)),/minutos reales/);
 s=change(s,'done',{id:fixed.id,minutes:45},at(13));assert.equal(value(s,'english',at(13)),45);
 assert.ok(!has(s,'english-preply-prepare'));assert.ok(has(s,'english-preply-review'));
 const h=s.history.find(h=>h.id===fixed.id&&h.status==='done');
 s=change(s,'undoCompletion',{id:h.id,at:h.at},at(13,1));assert.equal(value(s,'english',at(13,1)),0);
 assert.ok(!has(s,'english-preply-review'));assert.ok(s.tasks.some(t=>t.id===fixed.id&&t.sport==='english'));
});
test('cancelación y cambio de horario Preply no generan repaso ni restos automáticos',()=>{
 const n=at(9);let s=ctx(n);
 s=change(s,'plan',{name:'Clase inicial',sport:'english',start:at(12),end:at(13)},n);
 const t=s.tasks.find(x=>x.sport==='english');
 s=change(s,'editPlan',{id:t.id,name:'Compromiso distinto',sport:'normal',start:at(12),end:at(13)},n);
 assert.ok(!has(s,'english-preply-prepare')&&!has(s,'english-preply-review'));assert.ok(has(s,'english'));
 s=change(s,'plan',{name:'Clase futura',sport:'english',start:at(12,0,29),end:at(13,0,29)},n);
 const before=structuredClone(s);previewTomorrow(s,n);assert.deepEqual(s,before);
 assert.ok(!has(s,'english-preply-prepare'));
});
test('minutos de caminadora opcionales con propósito manual: no inventar pasos ni forzar entrenamiento',()=>{
 const n=at(10);let s=add(ctx(n,true),[goal('steps','work-walk',{metric:'sum',period:'day',target:100,sources:[]})]);
 assert.ok(workGoalExtra(s,'work-walk',n));const work=s.tasks.find(t=>t.catalogKey==='work');
 s=change(s,'start',{id:work.id,segmentSeconds:3000},n);
 assert.ok(simultaneousChoices(s,n+min).some(x=>x.key==='work-walk'));
 s=change(s,'workExtra',{key:'work-walk',operation:'start',expectedActive:s.active},n+min);
 s=change(s,'workExtra',{key:'work-walk',operation:'stop',expectedActive:s.active,expectedStarted:n+min},n+11*min);
 assert.equal(value(s,'steps',n+11*min),0);assert.equal(s.history.find(h=>h.catalogKey==='work-walk').seconds,600);
 assert.ok(!has(s,'training'));assert.ok(!has(s,'pole'));
});
test('documental y ocio existente sin duplicar actividades ni fragmentar formatos; duración adaptativa',()=>{
 const n=at(10);let s=ctx(n);
 for(const key of ['series','film','games','music','urban','craft','documentary'])assert.equal(CATALOG.filter(d=>d.key===key).length,1);
 assert.equal(definition('documentary').divisible,false);assert.equal(area({catalogKey:'documentary'}),'learning');
 const t=s.tasks.find(t=>t.catalogKey==='documentary');assert.ok(t);
 for(let i=1;i<=3;i++){const prior=at(10,0,28-i);s.contexts[day(prior)]={work:false,train:false,location:'valladolid'};s.history.push({catalogKey:'documentary',status:'done',at:prior,seconds:1800});}
 assert.equal(estimate(s,t,n),1800);assert.ok(schedule(s,n).filter(x=>x.task.catalogKey==='documentary').every(x=>!x.partial));
});
test('formación profesional respeta ventanas discontinuas y no suma trabajo',()=>{
 const n=at(10);let s=add(ctx(n,true),[goal('worktime','work',{metric:'criterion',target:null,sources:[],workWindows:{'1':[[540,660],[840,960]]}})]);
 s=change(s,'catalogPreferences',{location:'valladolid',professional:true},n);
 s=change(s,'preferences',{workMinutes:0},n);
 const t=s.tasks.find(t=>t.catalogKey==='professional-learning');assert.ok(t);
 assert.ok(!activityFits(s,t,n,at(12),false));assert.ok(activityFits(s,t,n,at(14),false));
 const r=schedule(s,n);assert.ok(r.filter(x=>x.task.catalogKey==='professional-learning').every(x=>x.start>=at(9)&&x.end<=at(11)||x.start>=at(14)&&x.end<=at(16)));
});
