import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,previewTomorrow} from '../core.js';
import {CATALOG,kind,realPending,definition} from '../catalog.js';
import {houseNeed} from '../planner.js';
const at=(h,m=0,d=25)=>new Date(2026,11,d,h,m).getTime(), min=60000;
const ctx=(now,location='valladolid',work=false,train=false,s=initial())=>change(s,'context',{location,work,train},now);
const prepare=(s,now=at(21),options={})=>change(s,'prepareTomorrow',{date:day(now,1),location:'valladolid',work:false,train:true,wake:360,...options},now);
const goalRows=(s,now)=>schedule(s,now).filter(r=>kind(r.task)==='goal');
const houseRows=(s,now)=>schedule(s,now).filter(r=>kind(r.task)==='maintenance');
const get=(s,key)=>s.tasks.find(t=>t.catalogKey===key);
test('todas las entradas distinguen ciclo de vida de prioridad; deporte y hábitos no son objetivos de formación',()=>{
 for(const d of CATALOG)assert.ok(['obligation','commitment','dependency','workday','maintenance','habit','goal','hobby','preparation'].includes(kind(d)));
 assert.equal(kind({catalogKey:'training'}),'habit');assert.equal(kind({catalogKey:'english'}),'goal');assert.equal(kind({catalogKey:'hang:valladolid'}),'dependency');
 assert.equal(realPending({catalogKey:'work'}),false);assert.equal(realPending({catalogKey:'work',explicitTomorrow:true}),true);
});
test('viernes 25 a sábado 26 a las 6: previsión sin 6h30 de deuda automática, cierre y cambio real equivalentes',()=>{
 const now=at(21),morning=at(6,0,26);let s=prepare(ctx(at(9)),now);
 const old=s.tasks.filter(t=>!t.prepareFor).map(t=>t.id),snapshot=structuredClone(s);
 let p=previewTomorrow(s,now);assert.equal(p.carried.length,0);assert.equal(p.unplaced.length,0);assert.ok(p.rows.length);assert.deepEqual(s,snapshot);
 assert.ok(p.rows.filter(r=>kind(r.task)==='goal').every(r=>!realPending(r.task)));
 s=change(s,'bedtime',{},now);assert.ok(s.tasks.every(t=>!old.includes(t.id)));p=previewTomorrow(s,now);assert.equal(p.carried.length,0);
 s=refresh(s,morning);assert.ok(s.tasks.every(t=>!old.includes(t.id)&&t.date===day(morning)));
 assert.ok(schedule(s,morning).every(r=>r.start>=morning));assert.ok(s.history.some(h=>h.reason==='reassess'));
});
test('migración de 0.3.5: traslados automáticos intactos no son deuda, conservando explícitos y dependencias',()=>{
 const now=at(21),morning=at(6,0,26),date=day(now,1);let s=prepare(ctx(at(9)),now);
 const automatic=get(s,'english'),explicit=get(s,'catalan'),domestic={id:s.nextId++,catalogKey:'bath:valladolid',name:'Limpiar el baño',seconds:1500,location:'valladolid',date:day(now),ready:now};s.tasks.push(domestic);
 s.tasks=s.tasks.filter(t=>!t.prepareFor).map(t=>({...t,closedShift:{day:day(now),date:t.date,ready:t.ready},date,ready:morning,dueSince:day(now),...(t.id===explicit.id?{explicitTomorrow:true}:{}),...(t.id===domestic.id?{partial:true,seconds:600}:{})}));
 s.closed={[day(now)]:true};
 const p=previewTomorrow(s,now);assert.ok(!p.carried.some(t=>t.id===automatic.id));assert.ok(p.carried.some(t=>t.id===explicit.id));assert.ok(p.carried.some(t=>t.id===domestic.id));
 s=refresh(s,morning);assert.ok(!s.tasks.some(t=>t.id===automatic.id));assert.ok(s.tasks.some(t=>t.id===explicit.id));assert.equal(s.tasks.find(t=>t.id===domestic.id).seconds,600);
});
test('no arrastrar avances de aprendizaje ni ocio aplazado; conservar obligaciones, compromisos y fases de colada',()=>{
 const now=at(19),tom=at(9,0,26);let s=prepare(ctx(at(9)),now);
 const t=get(s,'english'),deferred=get(s,'reading');
 s=change(s,'start',{id:t.id},at(10));s=change(s,'partial',{},at(10,10));const rem=get(s,'english').seconds;
 s=change(s,'defer',{id:deferred.id,minutes:120},at(11));s=change(s,'record',{key:'laundry:valladolid'},at(12));const hang=get(s,'hang:valladolid');
 s=change(s,'add',{name:'Obligación manual',minutes:15},at(13));
 s=change(s,'plan',{name:'Compromiso',start:at(12,0,26),end:at(13,0,26)},now);
 const p=previewTomorrow(s,now);for(const id of [t.id,deferred.id])assert.ok(!p.carried.some(x=>x.id===id));assert.ok(p.carried.some(x=>x.id===hang.id));
 s=change(s,'bedtime',{},now);s=refresh(s,tom);assert.notEqual(get(s,'english').id,t.id);assert.ok(get(s,'english').seconds>rem);assert.ok(s.history.some(h=>h.id===t.id&&h.status==='partial'&&h.seconds===600));
 assert.notEqual(get(s,'reading').id,deferred.id);assert.equal(get(s,'hang:valladolid').id,hang.id);
 assert.ok(s.tasks.some(x=>x.name==='Obligación manual'));assert.ok(schedule(s,tom).some(x=>x.task.name==='Compromiso'&&x.start===at(12,0,26)));
});
test('no acumula trabajo diario ni comidas pasadas aunque una ingesta se trasladara explícitamente una vez',()=>{
 let s=ctx(at(9),'valladolid',true);const lunch=get(s,'lunch');s=change(s,'tomorrow',{id:lunch.id},at(9));
 s=change(s,'closeDay',{},at(21));s=ctx(at(9,0,26),'valladolid',true,false,s);assert.equal(get(s,'lunch').id,lunch.id);
 s=change(s,'closeDay',{},at(21,0,26));s=ctx(at(9,0,27),'valladolid',true,false,s);assert.notEqual(get(s,'lunch').id,lunch.id);assert.equal(get(s,'lunch').date,day(at(9,0,27)));
});
test('objetivos personales: prioridad explícita, energía y tiempo reducen carga sin deuda ni cuota mínima',()=>{
 const now=at(9,0,26);let s=ctx(now);const base=goalRows(s,now);
 assert.ok(base.reduce((n,x)=>n+x.seconds,0)>60*60);
 s=change(s,'goalPreference',{key:'history',value:'priority'},now);assert.ok(goalRows(s,now).some(r=>r.task.catalogKey==='history'));
 const prioritized=goalRows(s,now);s=change(s,'preferences',{energy:'low'},now);assert.deepEqual(goalRows(s,now),prioritized);
 s=change(s,'plan',{name:'Ocupado',start:at(9,0,26),end:at(22,0,26)},now);assert.equal(goalRows(s,now).length,0);
});
test('necesidad doméstica se mide por estancias, no por días de ausencia; retorno escalonado',()=>{
 let s=ctx(at(9,0,15));s=change(s,'record',{key:'bath:valladolid'},at(9,10,15));
 for(let d=16;d<=25;d++)s=ctx(at(9,0,d),'mataro',false,false,s);
 const now=at(9,0,26);s=ctx(now,'valladolid',false,false,s);
 const bath={catalogKey:'bath:valladolid',location:'valladolid'};
 assert.equal(houseNeed(s,bath,now).visits,1);assert.equal(houseNeed(s,bath,now).due,false);assert.ok(!houseRows(s,now).some(r=>r.task.catalogKey===bath.catalogKey));
 assert.ok(houseRows(s,now).reduce((n,r)=>n+r.seconds/60,0)<=45);
 assert.ok(houseRows(s,now).filter(r=>definition(r.task.catalogKey).interval>1).length<=1);
 assert.ok(schedule(s,now).every(r=>!r.task.location||r.task.location==='valladolid'));
});
test('una tarea doméstica aplazada expresamente supera el escalonamiento, sin cambiar datos de la otra casa',()=>{
 const now=at(9);let s=ctx(now);const t={id:s.nextId++,catalogKey:'floor:valladolid',name:'Limpiar los suelos',seconds:1500,location:'valladolid',date:day(now),ready:now};s.tasks.push(t);s=change(s,'tomorrow',{id:t.id},now);s=ctx(now,'mataro',false,false,s);
 s=ctx(at(9,0,26),'valladolid',false,false,s);const p=houseRows(s,at(9,0,26));assert.ok(p.some(r=>r.task.id===t.id));assert.ok(p.every(r=>r.task.location==='valladolid'));
});
test('las primeras necesidades no se sincronizan todas el mismo día y las pendientes no se convierten en hechos',()=>{
 const now=at(9);let s=ctx(now);const chores=s.tasks.filter(t=>kind(t)==='maintenance'&&definition(t.catalogKey).interval>1);
 assert.ok(chores.some(t=>houseNeed(s,t,now).due));assert.ok(chores.some(t=>!houseNeed(s,t,now).due));
 const dayOne=chores.map(t=>t.id);s=change(s,'closeDay',{},at(22));s=ctx(at(9,0,26),'valladolid',false,false,s);
 assert.ok(s.history.filter(h=>dayOne.includes(h.id)).every(h=>h.status==='dayEnded'));
 assert.ok(s.tasks.filter(t=>kind(t)==='maintenance').every(t=>!dayOne.includes(t.id)));
});
