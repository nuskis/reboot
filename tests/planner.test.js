import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,mealConflict,sleepEnd,day,refresh,read,write,estimate,notices} from '../core.js';
const at=(h,m=0,d=25)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const context=(s=initial(),now=at(9),location='other',work=false,train=false)=>change(s,'context',{location,work,train},now);
const find=(s,key)=>s.tasks.find(t=>t.catalogKey===key);
const entry=(s,key,now)=>schedule(s,now).find(x=>x.task.catalogKey===key);
const plan=(s,start,end,now=at(9),name='Reunión')=>change(s,'plan',{name,start,end},now);
test('recalcula desde hora real y reserva compromisos sin solaparse',()=>{
 let s=context(initial(),at(9),'other',true,true);s=plan(s,at(10),at(10,30));const a=schedule(s,at(9,15));
 assert.ok(a.length>3);assert.ok(a.every(x=>x.start>=at(9,15)));assert.ok(a.some(x=>x.task.fixedStart===at(10)&&x.start===at(10)&&x.end===at(10,30)));
 for(let i=1;i<a.length;i++)assert.ok(a[i].start>=a[i-1].end);
 assert.throws(()=>plan(s,at(10,15),at(11)));
 assert.throws(()=>plan(s,at(11),at(10)));
});
test('hueco corto: avance parcial permitido sin perder el resto',()=>{
 let s=context(initial(),at(9),'other',true);s.tasks=s.tasks.filter(t=>t.catalogKey==='work');s=plan(s,at(9,25),at(10));
 const original=find(s,'work').seconds;const a=schedule(s,at(9))[0];assert.equal(a.task.catalogKey,'work');assert.equal(a.seconds,25*60);assert.ok(a.partial);
 s=change(s,'start',{id:a.task.id,plannedSeconds:a.planned,segmentSeconds:a.seconds},at(9));s=change(s,'finish',{},at(9,25));
 assert.equal(find(s,'work').seconds,original-25*60);assert.equal(s.history.at(-1).status,'partial');
});
test('desayuno tarde: recalcula y pregunta antes de omitir almuerzo',()=>{
 let s=context(initial(),at(9));s=change(s,'record',{key:'breakfast'},at(10,30));
 const c=mealConflict(s,at(10,30));assert.equal(c.mid,'midmorning');assert.equal(c.earliest,at(12));
 assert.ok(find(s,'midmorning'));assert.ok(!entry(s,'midmorning',at(10,30)));
 let keep=change(s,'mealChoice',{key:c.key,choice:'delay'},at(10,30));
 assert.ok(entry(keep,'midmorning',at(10,30)).start>=at(12));
 assert.ok(entry(keep,'lunch',at(10,30)).start>=entry(keep,'midmorning',at(10,30)).end+60*min);
 let omit=change(s,'mealChoice',{key:c.key,choice:'omit'},at(10,30));
 assert.ok(!find(omit,'midmorning'));assert.ok(find(omit,'lunch'));assert.equal(omit.history.at(-1).status,'cancelled');
});
test('dependencia de preparación y comida; fuera no aparecen actividades de casa',()=>{
 let s=context(initial(),at(9),'valladolid');const a=schedule(s,at(9));
 const prep=a.find(x=>x.task.catalogKey==='prep-lunch:valladolid'),meal=a.find(x=>x.task.catalogKey==='lunch');
 assert.ok(prep&&meal&&prep.end<=meal.start);
 s=context(s,at(9),'other');assert.ok(schedule(s,at(9)).every(x=>!x.task.location));
});
test('lavado y secado dependientes, registro retrospectivo independiente por hogar',()=>{
 let s=context(initial(),at(9),'valladolid');
 assert.ok(!find(s,'hang:valladolid'));s=change(s,'record',{key:'laundry:valladolid'},at(9));assert.ok(find(s,'hang:valladolid'));
 const hanging=entry(s,'hang:valladolid',at(9));if(hanging)assert.ok(hanging.start>=at(10));
 assert.throws(()=>change(s,'record',{key:'laundry:mataro'},at(9)));
 s=context(s,at(9),'mataro');s=change(s,'record',{key:'laundry:mataro'},at(9));
 assert.ok(find(s,'hang:mataro'));assert.equal(s.history.at(-1).location,'mataro');
});
test('aplazamiento automático persistente incluso repetido',()=>{
 let s=context(initial(),at(9));let first=schedule(s,at(9))[0];const id=first.task.routineAnchorId??first.task.id;
 s=change(s,'defer',{id},at(9));assert.ok(s.tasks.find(t=>t.id===id).ready>at(9));
 const storage=new Map(),api={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};write(api,s);s=read(api);
 const ready=s.tasks.find(t=>t.id===id).ready;
 s=change(s,'defer',{id},ready);assert.ok(s.tasks.find(t=>t.id===id).ready>ready);
 assert.equal(s.tasks.filter(t=>t.id===id).length,1);assert.ok(s.tasks.find(t=>t.id===id).deferred);
});
test('cierre y cambio de fecha: sin comidas atrasadas, pendientes manuales conservados',()=>{
 let s=context(initial(),at(21));s=change(s,'add',{name:'Obligación manual',minutes:15},at(21));const id=s.tasks.at(-1).id;
 s=change(s,'closeDay',{},at(22));assert.equal(schedule(s,at(22)).length,0);assert.equal(s.tasks.find(t=>t.id===id).date,day(at(22),1));
 s=context(s,at(9,0,26));assert.ok(find(s,'breakfast'));assert.equal(find(s,'breakfast').date,day(at(9,0,26)));assert.equal(s.tasks.filter(t=>t.id===id).length,1);
});
test('hora de dormir editable y aprendizaje con al menos tres registros',()=>{
 let s=context(initial(),at(9));s=change(s,'preferences',{work:1320,free:1380,today:1260,energy:'low'},at(9));
 assert.equal(sleepEnd(s,at(9)),at(21));assert.ok(schedule(s,at(9)).every(x=>x.end<=at(21)));
 s=change(s,'preferences',{energy:'auto'},at(9));assert.equal(sleepEnd(s,at(9)),at(23));
 for(const d of [22,23,24]){s.contexts[day(at(22,15,d))]={location:'other',work:false,train:false};s.history.push({catalogKey:'sleep',status:'done',at:at(22,15,d),seconds:null});}
 assert.equal(sleepEnd(s,at(9)),at(22,15));
});
test('duraciones aprendidas por ubicación y tipo de día; edición manda',()=>{
 let s=context(initial(),at(9));const t=find(s,'reading');
 for(const d of [22,23,24]){s.contexts[day(at(20,0,d))]={location:'other',work:false,train:false};s.history.push({id:t.id,catalogKey:'reading',status:'done',at:at(20,0,d),seconds:35*60});}
 assert.equal(estimate(s,t,at(9)),35*60);assert.equal(estimate(s,{...t,customDuration:true},at(9)),25*60);
});
test('compromiso vencido visible, confirmación y edición no destructivas',()=>{
 let s=context(initial(),at(9));s=plan(s,at(10),at(10,30));const p=s.tasks.find(t=>t.fixedStart!=null);
 assert.ok(notices(s,at(11)).length);s=change(s,'editPlan',{id:p.id,name:'Cita',start:at(10),end:at(10,45)},at(11));
 s=change(s,'done',{id:p.id},at(11));assert.equal(s.history.at(-1).name,'Cita');assert.ok(!s.tasks.find(t=>t.id===p.id));
});
test('fecha de mañana no arrastra comidas ni duplica catálogo, actividad activa intacta',()=>{
 let s=context(initial(),at(9));const a=find(s,'breakfast');s=change(s,'start',{id:a.id},at(9));
 s=refresh(s,at(9,0,26));assert.equal(s.active.id,a.id);assert.ok(s.tasks.find(t=>t.id===a.id));assert.ok(!find(s,'lunch'));
});
test('reabrir recupera lo desplazado al cerrar, compromiso futuro impide cierre',()=>{
 let s=context(initial(),at(20));s=change(s,'add',{name:'Pendiente',minutes:15},at(20));const id=s.tasks.at(-1).id;
 let withPlan=plan(s,at(21),at(22),at(20));assert.throws(()=>change(withPlan,'closeDay',{},at(20,30)));
 s=change(s,'closeDay',{},at(20,30));s=change(s,'reopen',{},at(20,40));assert.equal(s.tasks.find(t=>t.id===id).date,day(at(20)));
});
test('trabajo se reparte en bloques sugeridos de hasta 50 minutos sin descanso impuesto y saldo restante',()=>{
 let s=context(initial(),at(9),'other',true);
 s=change(s,'preferences',{energy:'auto',workMinutes:110},at(9));
 s.tasks=s.tasks.filter(t=>t.catalogKey==='work');
 const rows=schedule(s,at(9));assert.equal(rows.reduce((n,x)=>n+x.seconds,0),110*60);assert.ok(rows.every(x=>x.seconds<=50*60));
 for(let i=1;i<rows.length;i++)assert.ok(rows[i].start>=rows[i-1].end);
 const first=rows[0];s=change(s,'done',{id:first.task.id,segmentSeconds:first.seconds},at(9,50));assert.equal(find(s,'work').seconds,110*60-first.seconds);
});
test('la duración corregida manualmente permanece en nuevas instancias',()=>{
 let s=context(initial(),at(9));const t=find(s,'reading');s=change(s,'edit',{id:t.id,name:t.name,minutes:40},at(9));s=change(s,'record',{key:'reading'},at(9));
 s=context(s,at(9,0,26));assert.equal(estimate(s,find(s,'reading'),at(9,0,26)),40*60);
});
