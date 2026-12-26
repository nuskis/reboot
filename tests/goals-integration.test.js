import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,day} from '../core.js';
import {acceptGoalBatches,progress,goalMonths,workGoalExtra} from '../goals.js';
import {mergeConcurrent} from '../sync-merge.js';
const at=(d,h=10,m=0)=>new Date(2027,0,d,h,m).getTime();
const base={start:'2027-01-01',deadline:'2027-12-31',period:'year',area:'other'};
const make=(id,metric,target,extra={})=>({...base,id,name:'Sintético '+id,metric,target,...extra});
const batch={batch_id:'types-test',payload:[make('daily','duration',20,{period:'day',sources:['walk','work-walk']}),make('inside','duration',40,{period:'week',sources:['work-ai'],workOnly:true}),make('group','group',null),make('child','sum',2,{parentId:'group'}),make('pending','pending',null),make('criteria','criterion',null,{workWindows:{'1':[[540,720],[840,1020]]}}),make('maintenance','maintenance',75,{period:'week'}),make('months','months',12)]};
const seed=()=>acceptGoalBatches(initial(),[batch]),g=(s,id)=>s.goalData.goals[id];
test('periodo diario, hito agrupado, pendientes sin cifra, meses sin duplicar',()=>{
 let s=seed();assert.equal(progress(s,g(s,'pending'),at(4)).value,null);assert.equal(progress(s,g(s,'group'),at(4)).denominator,1);
 s=change(s,'goalRecord',{id:'child',event:'hito',quantity:2},at(4));assert.equal(progress(s,g(s,'group'),at(4)).status,'achieved');
 s.history.push({id:1,catalogKey:'walk',status:'done',seconds:1200,at:at(4)});assert.equal(progress(s,g(s,'daily'),at(4)).value,20);assert.equal(progress(s,g(s,'daily'),at(5)).value,0);
 assert.equal(goalMonths(g(s,'months'),at(4)).length,0);assert.throws(()=>change(s,'goalRecord',{id:'months',event:'early',month:'2027-01',quantity:1},at(4)));
 const feb=new Date(2027,1,1,10).getTime();s=change(s,'goalRecord',{id:'months',event:'first',month:'2027-01',quantity:1},feb);s=change(s,'goalRecord',{id:'months',event:'again',month:'2027-01',quantity:1},feb+1000);assert.equal(progress(s,g(s,'months'),feb+1000).value,1);
 s=change(s,'goalRecord',{id:'months',event:'negative',month:'2027-01',quantity:0},feb+2000);assert.equal(progress(s,g(s,'months'),feb+2000).value,0);
});
test('mantenimiento solo por vivienda y estancias, no duplica una necesidad pendiente',()=>{
 let s=seed();s.contexts={'2027-01-04':{location:'other'},'2027-01-05':{location:'other'}};assert.equal(progress(s,g(s,'maintenance'),at(5)).denominator,0);
 s.contexts['2027-01-04']={location:'valladolid'};s.contexts['2027-01-05']={location:'valladolid'};const p=progress(s,g(s,'maintenance'),at(5));assert(p.denominator>0);assert.equal(p.completed,0);
 s.history.push({id:1,catalogKey:'bed:valladolid',location:'valladolid',status:'done',at:at(5)});assert.equal(progress(s,g(s,'maintenance'),at(5)).completed,1);
 s.history.push({id:2,catalogKey:'bed:mataro',location:'mataro',status:'done',at:at(5)});assert.equal(progress(s,g(s,'maintenance'),at(5)).completed,1);
});
test('dos cronómetros simultáneos, cierre de trabajo, identidad y no duplicar jornada',()=>{
 let s=seed();s=change(s,'context',{location:'valladolid',work:true,train:false},at(4));const work=s.tasks.find(t=>t.catalogKey==='work');
 s=change(s,'start',{id:work.id,executionId:'synthetic-work',plannedSeconds:work.seconds,segmentSeconds:3000},at(4));
 const expected=s.active;s=change(s,'workExtra',{key:'work-walk',operation:'start',expectedActive:expected},at(4,10,1));const left=s;
 s=change(s,'workExtra',{key:'work-ai',operation:'start',expectedActive:expected},at(4,10,2));assert.equal(s.active.id,work.id);
 assert.throws(()=>change(s,'workExtra',{key:'work-walk',operation:'stop',expectedStarted:0,expectedActive:expected},at(4,10,10)));
 let stop=change(s,'workExtra',{key:'work-walk',operation:'stop',expectedStarted:at(4,10,1),expectedActive:s.active},at(4,10,21));assert.equal(progress(stop,g(stop,'daily'),at(4,10,21)).value,20);
 const done=change(stop,'finish',{expectedActive:stop.active},at(4,10,31));assert.equal(done.active,null);assert.equal(progress(done,g(done,'inside'),at(4,10,31)).value,29);assert.equal(done.history.filter(h=>h.catalogKey==='work').reduce((n,h)=>n+h.seconds,0),31*60);assert.equal(done.history.filter(h=>h.concurrent).length,2);
 const a=change(left,'workExtra',{key:'work-walk',operation:'stop',expectedStarted:at(4,10,1),expectedActive:left.active},at(4,10,5)),b=change(left,'workExtra',{key:'work-walk',operation:'stop',expectedStarted:at(4,10,1),expectedActive:left.active},at(4,10,6));assert.equal(mergeConcurrent(left,a,b),null);
});
test('horario laboral privado, pausa central y sin formación de IA adicional',()=>{
 let s=seed();s=change(s,'context',{location:'other',work:true,train:false},at(4,8));const rows=schedule(s,at(4,8));
 assert(rows.some(x=>x.task.catalogKey==='work'));for(const r of rows.filter(x=>x.task.catalogKey==='work')){assert(r.start>=at(4,9));assert(r.end<=at(4,12)||r.start>=at(4,14));assert(r.end<=at(4,17));}
 assert(!rows.some(x=>x.task.catalogKey==='work-ai'||x.task.catalogKey==='work-walk'||x.task.catalogKey==='ai'));
 assert(workGoalExtra(s,'work-ai',at(4)));
});
