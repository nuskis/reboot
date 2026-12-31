import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,refresh,day,startChoices,notices} from '../core.js';
const at=(h,m=0,d=29)=>+new Date(2026,11,d,h,m),min=60000;
const ctx=(n=at(8))=>change(initial(),'context',{location:'valladolid',work:false,train:false},n);
const add=(s,mode,n=at(8),data={})=>change(s,'plan',{name:'Evento sintético',start:at(20),end:at(21),preparationMode:mode,...data},n);
const tasks=(s)=>s.tasks.filter(t=>t.eventStep),event=s=>s.tasks.find(t=>t.fixedStart!=null);
test('normal suma 15 min, fuerte 60, cero trayectos no crea actividades',()=>{
 const n=at(8),a=add(ctx(n),'normal',n),b=add(ctx(n),'strong',n,{eventShower:'no'});
 for(const [s,minutes] of [[a,15],[b,60]])assert.equal(tasks(s).filter(t=>!t.eventOptional).reduce((x,t)=>x+t.seconds,0),minutes*60);
 assert.ok(!tasks(a).some(t=>['out','back'].includes(t.eventStep)));
});
test('ida y vuelta independientes, margen de cinco minutos, ducha habitual reutilizada',()=>{
 const n=at(8),s=add(ctx(n),'strong',n,{travelOut:20,travelBack:15}),rows=schedule(s,n);
 const find=k=>rows.find(r=>r.task.eventStep===k);
 assert.equal(find('out').start,at(19,40));assert.equal(find('out').end,at(20));assert.equal(find('back').start,at(21));assert.equal(find('back').end,at(21,15));
 assert.ok(rows.filter(r=>r.task.eventStep&&!['out','back'].includes(r.task.eventStep)).every(r=>r.end<=at(19,35)));
 assert.ok(rows.some(r=>r.task.catalogKey==='shower'));assert.ok(!find('shower'));
 const ordered=rows.slice().sort((x,y)=>x.start-y.start);assert.ok(ordered.every((r,i)=>i===0||r.start>=ordered[i-1].end));
});
test('lavado explícito y secado, opción de adelantar mañana y conservar historia al cancelar',()=>{
 const n=at(8);let s=add(ctx(n),'strong',n,{start:at(20,0,30),end:at(21,0,30),eventWash:true});
 const outfit=tasks(s).find(t=>t.eventStep==='outfit');assert.equal(outfit.date,day(n));assert.ok(tasks(s).some(t=>t.eventStep==='wash-before'));
 s=change(s,'done',{id:outfit.id},n);assert.ok(s.history.some(h=>h.eventStep==='outfit'&&h.status==='done'));
 s=change(s,'removePlan',{id:event(s).id},n);assert.equal(tasks(s).length,0);assert.ok(s.history.some(h=>h.eventStep==='outfit'));
});
test('omisiones individuales, edición de fuerte a normal, y retorno después de confirmación',()=>{
 const n=at(8);let s=add(ctx(n),'strong',n,{travelBack:15,eventShower:'no'}),id=event(s).id;
 const extra=tasks(s).find(t=>t.eventOptional);s=change(s,'omit',{id:extra.id},n);assert.ok(!tasks(s).some(t=>t.eventStep===extra.eventStep));
 s=change(s,'editPlan',{id,name:'Cambio',start:at(20),end:at(21),preparationMode:'normal'},n);
 assert.equal(tasks(s).filter(t=>!t.eventReturn).reduce((a,t)=>a+t.seconds,0),900);
 s=change(s,'confirmPlan',{id,completed:true},at(21));assert.ok(tasks(s).some(t=>t.eventStep==='back'));assert.ok(startChoices(s,at(21)).some(c=>c.id===tasks(s).find(t=>t.eventStep==='back').id));
});
test('previsión no veta otra actividad elegida por conflicto con preparación',()=>{
 const n=at(18);let s=add(ctx(n),'strong',n,{start:at(19,45),end:at(20),eventShower:'no'});
 s=change(s,'add',{name:'Elección voluntaria',minutes:100},n);
 const other=s.tasks.find(t=>t.name==='Elección voluntaria');assert.ok(startChoices(s,n).some(c=>c.id===other.id));
 s=change(s,'startNow',{id:other.id},n);assert.ok(s.active);assert.ok(notices(s,n).some(x=>/preparación|salida/.test(x)));
});
test('dos eventos fuertes retocan el segundo y repetir completo es explícito',()=>{
 const n=at(8);let s=add(ctx(n),'strong',n,{start:at(13),end:at(14),eventShower:'no'});
 s=add(s,'strong',n,{name:'Segundo',eventShower:'no'});
 const second=s.tasks.find(t=>t.name==='Segundo'),hair=()=>tasks(s).find(t=>t.planPrepFor===second.id&&t.eventStep==='hair');
 assert.equal(hair().seconds,240);assert.ok(!tasks(s).some(t=>t.planPrepFor===second.id&&t.eventOptional&&t.eventCareKey==='manicure'));
 s=change(s,'editPlan',{id:second.id,name:'Segundo',start:at(20),end:at(21),eventRepeat:true,preparationMode:'strong'},n);
 assert.equal(hair().seconds,1200);
});
test('aprendizaje por nivel y paso, historial parcial y deshacer independientes',()=>{
 const n=at(8);let s=ctx(n);
 for(let i=0;i<3;i++)s.history.push({id:s.nextId++,name:'Muestra',eventMode:'strong',eventStep:'hair',eventLocation:'valladolid',status:'done',seconds:1500,at:n-(i+1)*86400000});
 s.history.push({id:s.nextId++,name:'Normal',eventMode:'normal',eventStep:'hair',eventLocation:'valladolid',status:'done',seconds:300,at:n-86400000});
 s=add(s,'strong',n,{eventShower:'no'});const p=tasks(s).find(t=>t.eventStep==='hair');assert.equal(p.seconds,1500);
 s=change(s,'startNow',{id:p.id},n);s=change(s,'finish',{},n+5*min);
 const h=s.history.find(x=>x.id===p.id&&x.eventStep==='hair');assert.ok(s.history.some(x=>x.parentCompletionId===p.id&&x.routineKey==='am-hair'));
 s=change(s,'undoCompletion',{id:h.id,at:h.at},n+6*min);
 assert.ok(!s.history.some(x=>x.parentCompletionId===p.id));assert.ok(tasks(s).some(x=>x.id===p.id));assert.equal(s.history.filter(x=>x.name==='Muestra').length,3);
});
test('aumentar de normal a fuerte conserva lo hecho y añade solo la diferencia',()=>{
 const n=at(8);let s=add(ctx(n),'normal',n),id=event(s).id;
 const hair=tasks(s).find(t=>t.eventStep==='hair');
 s=change(s,'done',{id:hair.id},n);
 s=change(s,'editPlan',{id,name:'Evento sintético',start:at(20),end:at(21),preparationMode:'strong',eventShower:'no'},n);
 assert.equal(tasks(s).find(t=>t.eventStep==='hair').seconds,16*60);
 assert.ok(s.history.some(h=>h.id===hair.id&&h.status==='done'));
});
test('recorte solo de peinado y maquillaje cuando no cabe todo, sin quitar la cita',()=>{
 const n=at(19,15);let s=add(ctx(n),'strong',n,{eventShower:'no'});const rows=schedule(s,n);
 const steps=rows.filter(r=>r.task.eventStep&&!r.task.eventOptional);
 assert.ok(steps.some(r=>r.task.eventStep==='hair'&&r.seconds<1200));
 assert.ok(steps.some(r=>r.task.eventStep==='makeup'&&r.seconds<1200));
 assert.equal(rows.find(r=>r.task.fixedStart!=null).start,at(20));
 assert.ok(!rows.some(r=>r.task.eventOptional));
});
test('vuelta que cruza medianoche no se pierde al confirmar el evento',()=>{
 const n=at(8);let s=add(ctx(n),'normal',n,{start:at(23),end:at(23,55),travelBack:20});
 const id=event(s).id;s=change(s,'confirmPlan',{id,completed:true},at(23,55));
 const next=at(0,5,30);s=change(s,'context',{location:'valladolid',work:false,train:false},next);
 assert.ok(tasks(s).some(t=>t.eventStep==='back'));assert.ok(startChoices(s,next).some(c=>c.id===tasks(s).find(t=>t.eventStep==='back').id));
});
