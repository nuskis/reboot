import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,previewTomorrow,notices,mealConflict} from '../core.js';
import {travelMinutes} from '../planner.js';
import {MEALS} from '../catalog.js';
const at=(h,m=0,d=26)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const ctx=(loc='valladolid',work=false,train=true,now=at(6),s=initial())=>change(s,'context',{location:loc,work,train},now);
const keys=rows=>rows.filter(r=>r.task.routinePhase!=='outfit').map(r=>r.task.catalogKey);
const row=(rows,k)=>rows.find(r=>r.task.catalogKey===k&&r.task.routinePhase!=='outfit');
const sequence=(rows,expected)=>{let i=-1;for(const k of expected){const n=keys(rows).indexOf(k);assert.ok(n>i,k+' is missing or out of order');i=n;}};
const chain=['morning-wash','coffee','prebreakfast','gym-prepare','gym-out','training','gym-back','shower','breakfast','care'];
test('sábado 26 a las 06:00: aseo, cama, desayuno ligero, entrenamiento completo y desayuno posterior; sin pole automático',()=>{
 const s=ctx(),r=schedule(s,at(6));assert.equal(keys(r)[0],'morning-wash');sequence(r,chain);assert.ok(!keys(r).includes('pole'));
 assert.ok(row(r,'bed:valladolid').end<=row(r,'gym-out').start);assert.ok(row(r,'air:valladolid').end<=at(12));assert.ok(row(r,'close-window:valladolid').start>=row(r,'air:valladolid').end+5*min);
 assert.ok(row(r,'reading').start>=row(r,'breakfast').end);assert.equal(row(r,'training').seconds,90*60);
 assert.deepEqual(MEALS.map(m=>m.key),['breakfast','midmorning','lunch','snack','dinner']);for(const m of MEALS)assert.equal(keys(r).filter(k=>k===m.key).length,1);
});
test('el encadenamiento de fuerza se mantiene en cada finalización real, no solo en previsión',()=>{
 let s=ctx(),now=at(6),actual=[];
 for(let i=0;i<35;i++){let r=schedule(s,now)[0];assert.ok(r);if(r.start>now){now=r.start;continue;}actual.push(r);const seconds=r.task.routinePhase?r.routineSteps[0].seconds:r.seconds;s=change(s,'start',{id:r.task.id,plannedSeconds:seconds},now);now+=seconds*1000;s=change(s,'finish',{},now);if(r.task.catalogKey==='care'&&r.task.routinePhase!=='outfit')break;}
 sequence(actual,chain);assert.ok(!s.active);assert.equal(s.history.filter(h=>h.catalogKey==='breakfast'&&h.status==='done').length,1);
});
test('Mataró: desplazamientos independientes, configuración particular y duración de fuerza de referencia',()=>{
 let s=ctx('mataro');let r=schedule(s,at(6));assert.equal(row(r,'gym-out').seconds,20*60);assert.equal(row(r,'gym-back').seconds,20*60);assert.equal(row(r,'training').seconds,120*60);
 s=change(s,'routinePreferences',{location:'mataro','gym-out':12,'gym-back':18},at(6));r=schedule(s,at(6));assert.equal(row(r,'gym-out').seconds,12*60);assert.equal(row(r,'gym-back').seconds,18*60);s=ctx('valladolid',false,true,at(6),s);assert.equal(travelMinutes(s,'gym-out',at(6)),15);
});
test('aprendizaje de trayectos por ubicación y dirección; la preferencia explícita manda',()=>{
 let s=ctx();for(let d=20;d<=22;d++){s.contexts[day(at(7,0,d))]={location:'valladolid',work:false,train:true};s.history.push({catalogKey:'gym-out',status:'done',at:at(7,0,d),seconds:18*60})}
 assert.equal(travelMinutes(s,'gym-out',at(6)),18);assert.equal(travelMinutes(s,'gym-back',at(6)),15);
 s=change(s,'routinePreferences',{location:'valladolid','gym-out':11},at(6));assert.equal(travelMinutes(s,'gym-out',at(6)),11);
});
test('compromiso incompatible: no pelar duración de entrenamiento, ni desayunar dos veces; alternativa real funciona',()=>{
 let s=ctx('valladolid',false,true,at(10));const r=schedule(s,at(10));assert.ok(row(r,'prebreakfast').end<row(r,'training').start);assert.ok(!row(r,'breakfast'));assert.ok(row(r,'lunch').start>=row(r,'gym-back').end);assert.equal(row(r,'training').seconds,90*60);
 // Simula la higiene y la comida habituales y después ejecuta los pasos de la sesión alternativa.
 for(const k of ['morning-wash','breakfast','shower','care','lunch'])s=change(s,'record',{key:k},at(10,30));
 let now=at(15,30);for(const k of ['gym-prepare','gym-out','training','gym-back','gym-late-shower','gym-late-care']){
  if(k==='gym-late-shower'){const outfit=schedule(s,now).find(r=>r.task.routinePhase==='outfit'&&r.start===now);if(outfit){s=change(s,'start',{id:outfit.task.id,plannedSeconds:outfit.seconds},now);now=outfit.end;s=change(s,'finish',{},now);}}
  const x=row(schedule(s,now),k);assert.ok(x,k);assert.equal(x.start,now,k);s=change(s,'start',{id:x.task.id,plannedSeconds:x.seconds},now);now=x.end;s=change(s,'finish',{},now);
 }
 assert.equal(s.history.filter(h=>h.catalogKey==='breakfast'&&h.status==='done').length,1);
});
test('sin hueco suficiente, desayuno ligero independiente; no se inventa trayecto fuera de casa',()=>{
 let s=ctx();s=change(s,'plan',{name:'Compromiso',start:at(7),end:at(21)},at(6));let r=schedule(s,at(6));assert.ok(!row(r,'training'));assert.ok(row(r,'prebreakfast').end<=at(7));assert.ok(notices(s,at(6)).some(n=>n.includes('hueco completo')));
 s=ctx('other');r=schedule(s,at(6));assert.ok(!row(r,'training'));assert.ok(row(r,'prebreakfast'));assert.ok(row(r,'shower'));
});
test('pole solo por compromiso de tipo explícito, con preparación, ida, vuelta y ducha',()=>{
 let s=ctx('valladolid',false,false);s=change(s,'plan',{name:'Clase',sport:'pole',start:at(18),end:at(19)},at(6));const r=schedule(s,at(6)),p=r.find(x=>x.task.sport==='pole');assert.ok(p);assert.equal(p.start,at(18));assert.equal(row(r,'pole-out').end,p.start-5*min);assert.equal(row(r,'pole-back').start,p.end);assert.ok(row(r,'pole-after-care').start>=row(r,'pole-back').end);assert.ok(row(r,'shower').end<=row(r,'pole-out').start);assert.ok(!row(r,'pole-shower'));assert.match(row(r,'pole-prepare').task.name,/sin cremas/);
 s=change(s,'removePlan',{id:p.task.id},at(6));assert.ok(!schedule(s,at(6)).some(x=>x.task.catalogKey?.startsWith('pole')));
});
test('comidas preparadas o fuera: no generar cocina; preparar desayuno solo si se indica',()=>{
 let s=ctx('valladolid',false,false);s=change(s,'routinePreferences',{location:'valladolid',breakfast:'yes',lunch:'no',dinner:'no'},at(6));const r=schedule(s,at(6));assert.ok(!row(r,'prep-breakfast'));assert.equal(row(r,'breakfast').seconds,1800);assert.ok(!row(r,'prep-lunch:valladolid'));assert.ok(!row(r,'prep-dinner:valladolid'));assert.ok(row(r,'lunch'));assert.ok(row(r,'dinner'));
});
test('previsión mañana conserva el estado y la migración de pole automático no borra el historial ni elecciones',()=>{
 let s=ctx('valladolid',false,false,at(21,0,25));s=change(s,'prepareTomorrow',{date:day(at(6)),location:'valladolid',work:false,train:true,wake:360},at(21,0,25));const before=structuredClone(s),p=previewTomorrow(s,at(21,0,25));sequence(p.rows,chain);assert.deepEqual(s,before);
 let a=ctx();a.tasks.push({catalogKey:'pole',id:a.nextId++,name:'Pole antiguo',seconds:3600,date:day(at(6)),ready:at(6),requires:'train'});let id=a.tasks.at(-1).id;a=refresh(a,at(6));assert.ok(!a.tasks.some(t=>t.id===id));assert.ok(a.history.some(h=>h.id===id&&h.reason==='reassess'));
});
