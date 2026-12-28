import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,day,previewTomorrow} from '../core.js';
import {routineGroups,stepDefinition,routineStepState,ROUTINE_STEPS} from '../routines.js';
const at=(h,m=0,d=26)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const ctx=(now=at(6),location='valladolid',work=false,train=false,s=initial())=>change(s,'context',{location,work,train},now);
const part=(rows,key)=>rows.find(r=>r.task.routinePhase===key||r.task.catalogKey===key&&r.task.routinePhase!=='outfit');
test('despertar: persianas, abrir ventana, baño; ventilación transcurre mientras se hacen otros pasos',()=>{
 const s=ctx(),r=schedule(s,at(6));
 assert.equal(r[0].routineSteps[0].id,'am-blinds');assert.equal(r[1].task.catalogKey,'air:valladolid');assert.equal(r[2].routineSteps[0].id,'am-bathroom');
 assert.equal(r[1].seconds,60);assert.ok(part(r,'close-window:valladolid').start>=r[1].end+5*min);
 assert.ok(part(r,'coffee-prepare').end<=part(r,'close-window:valladolid').start);assert.ok(part(r,'bed:valladolid').end<=part(r,'coffee-enjoy').start);
 assert.ok(part(r,'breakfast').end<=part(r,'teeth').start);assert.ok(part(r,'teeth').end<=part(r,'shower').start);assert.ok(part(r,'shower').end<=part(r,'care').start);
 assert.deepEqual(s.history,[]);assert.ok(!s.tasks.some(t=>t.routinePhase||t.catalogKey==='close-window:valladolid'));
});
test('despertar real: persianas no completan ni invalidan la ventilación y los demás pasos',()=>{
 let n=at(6),s=ctx(n);s=change(s,'routineStep',{key:'am-blinds',operation:'start'},n);s=change(s,'finish',{},n+=min);
 assert.equal(schedule(s,n)[0].task.catalogKey,'air:valladolid');assert.ok(s.tasks.some(t=>t.catalogKey==='air:valladolid'));
 const air=schedule(s,n)[0];s=change(s,'start',{id:air.task.id,plannedSeconds:air.seconds},n);s=change(s,'finish',{},n+=min);
 assert.ok(s.tasks.some(t=>t.catalogKey==='close-window:valladolid'));assert.equal(schedule(s,n)[0].routineSteps[0].id,'am-bathroom');
 assert.throws(()=>change(s,'start',{id:s.tasks.find(t=>t.catalogKey==='close-window:valladolid').id},n),/fase anterior/);
 assert.equal(s.history.filter(h=>h.routineKey).length,1);assert.ok(!s.history.some(h=>h.catalogKey==='close-window:valladolid'));
});
test('trabajo, baja energía, viaje y Mataró: prioridad matinal sin asumir responsabilidades ajenas',()=>{
 for(const [loc,work] of [['valladolid',true],['mataro',true],['other',false]]){
   let s=ctx(at(7),loc,work);s=change(s,'preferences',{energy:'low'},at(7));let r=schedule(s,at(7));
   assert.equal(r[0].routineSteps[0].id,loc==='other'?'am-bathroom':'am-blinds');
   if(loc==='other')assert.ok(!r.some(x=>x.task.location));else assert.ok(part(r,'air:'+loc));
   if(loc==='mataro')assert.ok(!part(r,'bed:mataro'));
   if(work)assert.ok(part(r,'work'));
 }
});
test('compromiso próximo no provoca abrir una ventana que no se puede cerrar a tiempo',()=>{
 let n=at(6),s=ctx(n);s=change(s,'plan',{name:'Salida',start:at(6,4),end:at(8)},n);
 const r=schedule(s,n);assert.ok(!r.some(x=>x.task.catalogKey==='air:valladolid'&&x.start<at(6,4)));assert.ok(r.some(x=>x.task.fixedStart===at(6,4)));
});
test('aprendizaje por ubicación y fase solo con tres realizaciones; baño primero y café antes de mensajes',()=>{
 let s=ctx();for(let d=20;d<=22;d++){for(const [i,id] of ['am-bathroom','am-brush','am-face','am-water','am-coffee-enjoy','am-messages','am-agenda'].entries())s.history.push({routineKey:id,routineDate:day(at(6,0,d)),location:'valladolid',status:'done',at:at(6,i,d),seconds:60});}
 const r=schedule(s,at(6)),wash=part(r,'wash').routineSteps.map(x=>x.id),coffee=part(r,'coffee-enjoy').routineSteps.map(x=>x.id);
 assert.deepEqual(wash,['am-brush','am-face','am-water']);assert.deepEqual(coffee,['am-coffee-enjoy','am-messages','am-agenda']);
 s=ctx(at(6),'mataro',false,false,s);assert.deepEqual(part(schedule(s,at(6)),'wash').routineSteps.map(x=>x.id),['am-water','am-face','am-brush']);assert.equal(ROUTINE_STEPS.length,55);
});
test('mañana es previsión pura, no cambia preferencias ni registra fases; conserva un paso ya activo',()=>{
 const n=at(6),s=ctx(n);let a=change(s,'routineStep',{key:'am-blinds',operation:'start'},n);a=change(a,'prepareTomorrow',{date:day(n,1),location:'mataro',work:false,train:true,wake:360},n);
 const before=structuredClone(a),p=previewTomorrow(a,n);assert.deepEqual(a,before);assert.equal(p.rows[0].routineSteps[0].id,'am-blinds');assert.equal(a.active.routineStep,'am-blinds');
 const rows=schedule(a,n);assert.equal(rows[0].task.id,a.active.id);assert.ok(rows.some(x=>x.routineSteps?.some(d=>d.id==='am-bathroom')));
});
test('regresión 08:21: cuatro minutos antes de un compromiso, baño cabe y café no se adelanta',()=>{
 const n=at(8,21);let s=ctx(n);
 s=change(s,'routineStep',{key:'am-blinds',operation:'done'},n);
 s=change(s,'record',{key:'air:valladolid'},n);
 s=change(s,'plan',{name:'Cita',start:at(8,25),end:at(9)},n);
 const before=structuredClone(s),r=schedule(s,n);
 assert.equal(r[0].routineSteps[0].id,'am-bathroom');
 assert.ok(part(r,'bathroom').end<=part(r,'coffee-prepare').start);
 assert.deepEqual(s,before);
 s=change(s,'routineStep',{key:'am-bathroom',operation:'start'},n);
 s=change(s,'finish',{},n+2*min);
 assert.ok(s.history.some(h=>h.routineKey==='am-bathroom'&&h.status==='done'));
 assert.ok(!s.history.some(h=>h.routineKey==='am-coffee-prepare'));
 assert.ok(part(schedule(s,n+2*min),'coffee-prepare'));
});
test('baño aplazado conserva orden recomendado, pero se puede preparar café voluntariamente',()=>{
 const n=at(8,21);let s=ctx(n,'valladolid',false,true);
 s=change(s,'routineStep',{key:'am-bathroom',operation:'defer'},n);
 let r=schedule(s,n),bath=part(r,'bathroom'),coffee=part(r,'coffee-prepare');
 assert.ok(bath&&coffee&&bath.start>=n+15*min&&bath.end<=coffee.start);
 assert.equal(change(s,'routineStep',{key:'am-coffee-prepare',operation:'start'},n).active.routineStep,'am-coffee-prepare');
 s=change(s,'routineStep',{key:'am-bathroom',operation:'omit'},n);
 r=schedule(s,n);assert.ok(!part(r,'bathroom'));assert.ok(part(r,'coffee-prepare'));
 let a=ctx(n,'other');for(let d=20;d<=22;d++)a.history.push({routineKey:'am-bathroom',routineDate:day(at(8,0,d)),location:'other',status:'done',at:at(8,0,d),seconds:10*60});
 a=change(a,'plan',{name:'Cita',start:at(8,25),end:at(9)},n);r=schedule(a,n);
 assert.ok(part(r,'bathroom').end<=part(r,'coffee-prepare').start);
 assert.ok(!r.some(x=>x.task.catalogKey==='coffee'&&x.start<at(8,25)));
});
test('se puede adelantar el baño voluntariamente, sin dar por hechas persianas ni ventanas',()=>{
 const n=at(8,21);let s=ctx(n,'valladolid',true,false);
 assert.equal(schedule(s,n)[0].routineSteps[0].id,'am-blinds');
 s=change(s,'routineStep',{key:'am-bathroom',operation:'start'},n);
 assert.equal(s.active.routineStep,'am-bathroom');s=change(s,'finish',{},n+2*min);
 const r=schedule(s,n+2*min);
 assert.equal(r[0].routineSteps[0].id,'am-blinds');assert.ok(part(r,'air:valladolid'));assert.ok(!part(r,'bathroom'));
 assert.ok(!s.history.some(h=>h.routineKey==='am-blinds'||h.catalogKey==='air:valladolid'));
 let f=ctx(n);f=change(f,'plan',{name:'Cita',start:n+min,end:n+20*min},n);
 assert.throws(()=>change(f,'routineStep',{key:'am-bathroom',operation:'start'},n),/compromiso/);
});
test('previsión de mañana con entrenamiento mantiene baño antes de café y no muta estado',()=>{
 let n=at(21),s=ctx(n);s=change(s,'prepareTomorrow',{date:day(n,1),location:'mataro',work:false,train:true,wake:501},n);
 const before=structuredClone(s),r=previewTomorrow(s,n).rows;
 assert.ok(part(r,'bathroom').end<=part(r,'coffee-prepare').start);assert.deepEqual(s,before);
});

test('ventilación: 179 segundos libres permiten beber agua y lavar la cara sin esperar al bloque completo',()=>{
 let n=at(8,21)+500,s=ctx(n);
 s=change(s,'routineStep',{key:'am-blinds',operation:'done'},n+=500);
 s=change(s,'done',{id:schedule(s,n)[0].task.id},n+=500);
 s=change(s,'routineStep',{key:'am-bathroom',operation:'start'},n+=500);
 s=change(s,'finish',{},n+=120500);
 const r=schedule(s,n);
 assert.equal(r[0].start,n);
 assert.equal(r[0].routineSteps[0].id,'am-water');
 assert.equal(r.flatMap(x=>x.routineSteps||[]).filter(x=>x.id==='am-water').length,1);
 assert.ok(r.some(x=>x.routineSteps?.some(d=>d.id==='am-brush')));
});

test('elegir ropa y llevarla al baño precede la ducha, también después del gimnasio',()=>{
 for(const train of [false,true]){
  const n=at(6),s=ctx(n,'valladolid',false,train),r=schedule(s,n);
  const clothes=r.find(x=>x.routineSteps?.some(d=>d.id==='am-outfit')),shower=r.find(x=>x.task.catalogKey==='shower');
  assert.ok(clothes&&shower);assert.ok(clothes.end<=shower.start);
  if(train)assert.ok(part(r,'gym-back').end<=clothes.start);
  assert.equal(ROUTINE_STEPS.length,55);
 }
});
test('deshacer una ducha marcada sin cronómetro conserva otros registros y la vuelve a proponer',()=>{
 const n=at(9);let s=ctx(n);
 s=change(s,'routineStep',{key:'am-blinds',operation:'done'},n);
 s=change(s,'record',{key:'shower'},n);
 const row=s.history.find(h=>h.catalogKey==='shower'&&h.status==='done');
 s=change(s,'undoShower',{id:row.id,at:row.at},n+1000);
 assert.ok(s.history.some(h=>h.routineKey==='am-blinds'));assert.ok(!s.history.some(h=>h.catalogKey==='shower'&&h.status==='done'));
 assert.ok(s.tasks.some(t=>t.catalogKey==='shower'));assert.throws(()=>change(s,'undoShower',{id:row.id,at:row.at},n+1000));
});
