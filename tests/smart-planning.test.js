import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,previewTomorrow,sleepRecommendation,notices} from '../core.js';
import {definition,kind,realPending} from '../catalog.js';
const at=(h,m=0,d=26)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const ctx=(loc='valladolid',work=false,train=false,now=at(6),s=initial())=>change(s,'context',{location:loc,work,train},now);
const find=(s,key)=>s.tasks.find(t=>t.catalogKey===key);
const row=(rs,k)=>rs.find(r=>r.task.catalogKey===k);
const hobby=r=>definition(r.task.catalogKey)?.hobby;
const covers=(rs,a,b)=>rs.reduce((n,r)=>n+Math.max(0,Math.min(b,r.end)-Math.max(a,r.start))/min,0);
const valid=(rs)=>{for(let i=1;i<rs.length;i++)assert.ok(rs[i].start>=rs[i-1].end,rs[i].task.catalogKey);};
test('sábado de la captura: entrenamiento y obligaciones antes de ocio, tarde con propuestas concretas y sin descanso impuesto',()=>{
 let s=ctx('valladolid',false,true);const r=schedule(s,at(6));valid(r);
 assert.ok(row(r,'training').end<=row(r,'breakfast').start);
 assert.ok(r.filter(hobby).length>2);
 assert.ok(covers(r,at(15),at(21))>=300,'al menos cinco horas de propuestas compatibles en seis horas');
 assert.ok(r.some(x=>x.start>=at(16)&&x.start<at(20)&&hobby(x)));
 assert.ok(r.some(x=>x.start>=at(21)&&hobby(x)));
 assert.ok(!row(r,'rest'));
});
test('baja energía: alternativas concretas, no cuotas de aprendizaje ni descansos voluntarios impuestos',()=>{
 let s=ctx();const standard=schedule(s,at(6));s=change(s,'preferences',{energy:'low'},at(6));
 const r=schedule(s,at(6));valid(r);assert.ok(r.filter(hobby).length>2);assert.ok(r.filter(hobby).every(x=>definition(x.task.catalogKey).effort<2));
 assert.ok(!row(r,'rest'));assert.ok(covers(r,at(15),at(20))>=240);
 assert.ok(r.filter(x=>kind(x.task)==='goal'&&definition(x.task.catalogKey).effort>=2).length<=standard.filter(x=>kind(x.task)==='goal'&&definition(x.task.catalogKey).effort>=2).length);
 s=change(s,'chooseRest',{minutes:15},at(15));assert.equal(s.active.id,find(s,'rest').id);assert.equal(find(s,'rest').seconds,900);
});
test('laborable: bloques y pausas, sin solapes con compromisos y con aviso si no cabe la jornada',()=>{
 let s=ctx('valladolid',true,false);s=change(s,'plan',{name:'Reunión',start:at(11),end:at(12)},at(6));
 s=change(s,'preferences',{energy:'auto',workMinutes:300},at(6));const r=schedule(s,at(6)),w=r.filter(x=>x.task.catalogKey==='work');valid(r);
 assert.equal(w.reduce((n,x)=>n+x.seconds,0),300*60);assert.ok(w.every(x=>x.seconds<=50*60&&x.end<=at(19)));
 for(let i=1;i<w.length;i++)assert.ok(w[i].start>=w[i-1].end+5*min);
 assert.ok(r.some(x=>x.task.name==='Reunión'&&x.start===at(11)&&x.end===at(12)));
 s=change(s,'preferences',{energy:'auto',workMinutes:720},at(6));assert.ok(notices(s,at(6)).some(x=>x.includes('No encaja todo el trabajo')));
});
test('colada provisional: se reserva tender tras lavado, no se escribe un hecho ni tarea y se recalcula al aplazar o cancelar',()=>{
 let s=ctx();s.contexts['2026-12-25']={location:'valladolid',work:false,train:false};
 const laundry=find(s,'laundry:valladolid');const before=structuredClone(s),r=schedule(s,at(6));valid(r);
 const wash=row(r,laundry.catalogKey),hang=row(r,'hang:valladolid');assert.ok(wash&&hang);assert.ok(hang.task.provisional);assert.ok(hang.start>=wash.end+60*min);
 assert.deepEqual(s,before);assert.ok(!find(s,'hang:valladolid'));
 assert.throws(()=>change(s,'start',{id:hang.task.id},hang.start));
 let later=change(s,'defer',{id:laundry.id,minutes:480},at(6));let lr=schedule(later,at(6));
 if(row(lr,laundry.catalogKey)){assert.ok(row(lr,'hang:valladolid'));assert.ok(row(lr,'hang:valladolid').start>=row(lr,laundry.catalogKey).end+60*min);}
 const cancelled=change(s,'omit',{id:laundry.id},at(6));assert.ok(!row(schedule(cancelled,at(6)),'hang:valladolid'));
 s=change(s,'record',{key:laundry.catalogKey},at(14));const real=find(s,'hang:valladolid');assert.ok(real&&!real.provisional);
 assert.ok(row(schedule(s,at(14)),'hang:valladolid').start>=at(15));
 assert.throws(()=>change(s,'start',{id:real.id},at(14,30)),/fase anterior/);
 const ready=change(s,'start',{id:real.id},at(15));assert.equal(ready.active.id,real.id);
});
test('colada: compromiso bloquea la fase, se reserva otro hueco; sin otra vivienda ni carga ficticia',()=>{
 let s=ctx();s.contexts['2026-12-25']={location:'valladolid',work:false,train:false};
 s=change(s,'plan',{name:'Fuera',start:at(12),end:at(15)},at(6));
 let r=schedule(s,at(6));valid(r);
 const w=row(r,'laundry:valladolid'),h=row(r,'hang:valladolid');
 if(w){assert.ok(h);assert.ok(h.start>=w.end+60*min);assert.ok(h.end<=at(12)||h.start>=at(15));}
 s=ctx('other',false,false,at(9),s);assert.ok(!schedule(s,at(9)).some(x=>x.task.location));
});
test('noche: segunda sesión tranquila posible y opcional; al llegar la recomendación ofrece acostarse',()=>{
 let s=ctx();s=change(s,'record',{key:'reading'},at(15));s=change(s,'record',{key:'music'},at(17));s=change(s,'record',{key:'dinner'},at(20));s=change(s,'record',{key:'nightcare'},at(21));
 let r=schedule(s,at(21));assert.ok(r.some(hobby));assert.ok(r.filter(x=>x.task.catalogKey!=='sleep').every(x=>definition(x.task.catalogKey).nightAllowed));
 assert.ok(r.filter(hobby).every(x=>x.end<=sleepRecommendation(s,at(21),x.start,r)));
 r=schedule(s,at(22,16));assert.equal(r[0].task.catalogKey,'sleep');
});
test('aprender y repetir sin inventar historial ni cuota: omitir, excluir y aplazar conservan su semántica',()=>{
 let s=ctx();const reading=find(s,'reading');s=change(s,'record',{key:'reading'},at(14));
 const repeat=find(s,'reading');assert.ok(repeat.repeat&&repeat.ready>=at(15,30)&&repeat.id!==reading.id);
 s=change(s,'omit',{id:repeat.id},at(16));assert.ok(!row(schedule(s,at(16)),'reading'));assert.equal(s.history.filter(x=>x.catalogKey==='reading'&&x.status==='done').length,1);
 let t=find(s,'music');s=change(s,'defer',{id:t.id,minutes:30},at(16));assert.ok(!s.history.some(h=>h.id===t.id));assert.equal(find(s,'music').ready,at(16,30));
 s=change(s,'exclude',{id:t.id},at(17));assert.ok(!row(schedule(s,at(17)),'music'));
});
test('película y otras aficiones largas no se trocean en huecos pequeños; viajar protege horario y recursos',()=>{
 let s=ctx('other');s=change(s,'catalogPreferences',{location:'other',screen:true},at(6));
 s=change(s,'plan',{sport:'travel',name:'Viaje',origin:'Origen',destination:'Destino',transport:'train',start:at(14),end:at(17),needs:['trip-bag','trip-unpack']},at(6));
 const r=schedule(s,at(6));valid(r);assert.ok(r.some(x=>x.task.name==='Viaje'&&x.start===at(14)&&x.end===at(17)));
 for(const x of r.filter(hobby))if(!definition(x.task.catalogKey).divisible)assert.equal(x.partial,false);
 assert.ok(!r.some(x=>x.task.location));
 assert.ok(!r.some(x=>x.task.catalogKey==='trip-unpack'&&x.start<at(17)));
});
test('previsión mañana conserva el estado y las propuestas automáticas no se convierten en deuda',()=>{
 const now=at(20,0,25);let s=ctx('valladolid',false,false,now);s=change(s,'prepareTomorrow',{date:day(now,1),location:'valladolid',work:false,train:false,wake:360},now);
 const snapshot=structuredClone(s),p=previewTomorrow(s,now);assert.deepEqual(s,snapshot);assert.ok(p.rows.filter(hobby).length>2);
 assert.ok(!p.carried.some(x=>x.provisional));assert.ok(!s.tasks.some(x=>x.provisional));assert.ok(!s.history.some(x=>x.provisional));
});
