import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,startChoices,unfinishedPhases,refresh,day} from '../core.js';
import {stepDefinition,routineStepState} from '../routines.js';
const at=(h,m=0)=>new Date(2026,11,28,h,m).getTime(),task=(s,k)=>s.tasks.find(t=>t.catalogKey===k),ctx=(n=at(6),train=false)=>change(initial(),'context',{location:'valladolid',work:true,train},n);
function morning(){let s=ctx();for(const key of ['morning-wash','coffee','breakfast'])s=change(s,'record',{key},at(8));return s;}
test('ropa aplazada sigue antes de ducha y la elección manual de ducha sigue disponible',()=>{
 const n=at(8,30);let s=morning();s=change(s,'routineStep',{key:'am-outfit',operation:'defer'},n);
 const rows=schedule(s,n),outfit=rows.find(r=>r.routineSteps?.some(d=>d.id==='am-outfit')),shower=rows.find(r=>r.task.catalogKey==='shower');
 assert.ok(outfit&&shower);assert.ok(outfit.start>=n+15*60000&&outfit.end<=shower.start);assert.ok(startChoices(s,n).some(c=>c.id===task(s,'shower').id));
});
test('preparación elegida en compromiso sin duplicar pasos ni cambiar cita; edición y eliminación',()=>{
 const n=at(8,30);let s=morning();s=change(s,'plan',{name:'Cena sintética',start:at(20),end:at(21),preparationMode:'complete'},n);
 const p=s.tasks.find(t=>t.planPrepFor),event=s.tasks.find(t=>t.id===p.planPrepFor),rows=schedule(s,n);
 assert.ok(p&&p.planPrepSteps.includes('am-makeup'));assert.ok(rows.some(r=>r.task.id===p.id&&r.end<=event.fixedStart));
 assert.ok(!rows.some(r=>r.routineSteps?.some(d=>p.planPrepSteps.includes(d.id))));
 s=change(s,'routineStep',{key:'am-hair',operation:'done'},n);assert.ok(!s.tasks.find(t=>t.planPrepFor)?.planPrepSteps.includes('am-hair'));
 const p2=s.tasks.find(t=>t.planPrepFor);s=change(s,'startNow',{id:p2.id},n);s=change(s,'finish',{},n+p2.seconds*1000);
 assert.ok(!s.tasks.some(t=>t.planPrepFor));assert.equal(s.tasks.find(t=>t.id===event.id).fixedStart,at(20));assert.ok(s.history.some(h=>h.routineKey==='am-makeup'&&h.status==='done'));
 s=change(s,'removePlan',{id:event.id},at(10));assert.ok(!s.tasks.some(t=>t.planPrepFor));assert.ok(s.history.some(h=>h.routineKey==='am-makeup'));
});
test('sin preparación por defecto para reunión y edición de básica a ninguna',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'plan',{name:'Reunión',sport:'work',start:at(12),end:at(13)},n);assert.ok(!s.tasks.some(t=>t.planPrepFor));
 s=change(s,'plan',{name:'Recado',preparationMode:'basic',start:at(14),end:at(15)},n);const p=s.tasks.find(t=>t.planPrepFor);assert.ok(p);
 s=change(s,'editPlan',{id:p.planPrepFor,name:'Recado',preparationMode:'none',start:at(14),end:at(15)},n);assert.ok(!s.tasks.some(t=>t.planPrepFor));
});
test('mascarilla: tiempo ajustable y ducha con lavado, sin doble contabilización; secado posterior',()=>{
 const n=at(8);let s=morning();s=change(s,'hairPreferences',{location:'valladolid',washEvery:3,maskEvery:7,waitMinutes:25},n);s=change(s,'record',{key:'hair-mask'},n);
 const rows=schedule(s,n),r=rows.find(r=>r.task.catalogKey==='shower'),dry=rows.find(r=>r.routineSteps?.some(d=>d.id==='am-hair-dry'));assert.ok(r&&r.start>=at(8,25)&&r.seconds===1500);assert.ok(dry&&dry.start>=r.end);assert.ok(!rows.some(r=>r.task.catalogKey==='hair-wash'));
 const shower=task(s,'shower'),choice=startChoices(s,n).find(x=>x.id===shower.id);assert.equal(choice.seconds,1500);assert.ok(unfinishedPhases(s,n).includes('Aclarar la mascarilla capilar'));
 s=change(s,'startNow',{id:shower.id},at(8,25));s=change(s,'finish',{},at(8,50));assert.ok(!unfinishedPhases(s,at(8,50)).includes('Aclarar la mascarilla capilar'));assert.equal(s.history.find(h=>h.catalogKey==='hair-wash').seconds,null);assert.ok(!task(s,'hair-wash'));
});
test('pole: no crema manos/pies/cuerpo antes de la clase; reaparecen después y al cancelar',()=>{
 const n=at(8);let s=ctx(n);for(const key of ['am-body','pm-hands','pm-feet'])s=change(s,'personalRoutinePreference',{location:'valladolid',key,frequency:1},n);
 s=change(s,'plan',{name:'Clase',sport:'pole',start:at(18),end:at(19)},n);for(const key of ['am-body','pm-hands','pm-feet'])assert.equal(routineStepState(s,stepDefinition(key),n).applicable,false);
 for(const key of ['pm-hands','pm-feet'])assert.ok(routineStepState(s,stepDefinition(key),at(19,1)).applicable);
 s=change(s,'removePlan',{id:s.tasks.find(t=>t.sport==='pole').id},n);assert.ok(routineStepState(s,stepDefinition('am-body'),n).applicable);
});
test('aviso de fases pendientes al cerrar no crea registros falsos',()=>{
 let s=ctx();s=change(s,'record',{key:'air:valladolid'},at(8));assert.ok(unfinishedPhases(s,at(8)).includes('Cerrar ventanas'));s=change(s,'closeDay',{},at(8,10));assert.ok(unfinishedPhases(s,at(8,10)).includes('Cerrar ventanas'));assert.ok(!s.history.some(h=>h.catalogKey==='close-window:valladolid'&&h.status==='done'));
});
test('riego por inmersión opcional: espera real de diez minutos, otras actividades posibles y aviso de cierre',()=>{
 const n=at(8);let s=ctx(n);assert.ok(!task(s,'plant-soak:valladolid'));s=change(s,'plantSoak',{},n);const soak=task(s,'plant-soak:valladolid');assert.ok(soak);
 s=change(s,'record',{key:'plant-soak:valladolid'},n);const drain=task(s,'plant-drain:valladolid');assert.ok(drain);assert.ok(!startChoices(s,at(8,5)).some(x=>x.id===drain.id));assert.ok(startChoices(s,at(8,10)).some(x=>x.id===drain.id));assert.ok(unfinishedPhases(s,n).includes('Retirar plantas del remojo'));assert.throws(()=>change(s,'plantSoak',{},n));
});
test('mascarilla pendiente elegible no bloquea la previsión de ducha y deja intervalo real utilizable',()=>{
 const n=at(8);let s=ctx(n);s=change(s,'hairPreferences',{location:'valladolid',washEvery:3,maskEvery:7,waitMinutes:25},n);
 const rows=schedule(s,n),mask=rows.find(r=>r.task.catalogKey==='hair-mask'),shower=rows.find(r=>r.task.catalogKey==='shower');
 assert.ok(mask&&shower&&shower.start>=mask.end+25*60000);assert.ok(rows.some(r=>r.start>=mask.end&&r.end<=shower.start));
});
test('tarea doméstica adelantable; omitir preparación recomendada no la resucita',()=>{
 const n=at(9);let s=ctx(n);const make=(catalogKey,name)=>({id:s.nextId++,name,catalogKey,seconds:300,date:day(n),ready:n,location:'valladolid',customDuration:true});
 const tidy=make('counter-tidy:valladolid','Recoger encimera'),clean=make('counter:valladolid','Limpiar encimera');s.tasks=s.tasks.filter(t=>![tidy.catalogKey,clean.catalogKey].includes(t.catalogKey));s.tasks.push(tidy,clean);
 assert.ok(startChoices(s,n).some(c=>c.id===clean.id));s=change(s,'omit',{id:tidy.id},n);assert.ok(!s.tasks.some(t=>t.catalogKey===tidy.catalogKey));assert.ok(startChoices(s,n).some(c=>c.id===clean.id));
});
test('fusión de compromisos independientes conserva referencias al preparativo correcto',async()=>{
 const {mergeConcurrent}=await import('../sync-merge.js');const n=at(8),base=ctx(n);
 const l=change(base,'plan',{name:'Plan A',preparationMode:'basic',start:at(12),end:at(13)},n);
 const r=change(base,'plan',{name:'Plan B',preparationMode:'complete',start:at(16),end:at(17)},n);
 const m=mergeConcurrent(base,l,r);assert.ok(m);for(const p of m.tasks.filter(t=>t.planPrepFor)){const event=m.tasks.find(t=>t.id===p.planPrepFor);assert.ok(event&&p.name.includes(event.name));}
});
test('hidratación registrada después de pole no vuelve a proponerse en la rutina matinal o nocturna',()=>{
 const n=at(8);let s=ctx(n);for(const key of ['am-body','pm-body'])s=change(s,'personalRoutinePreference',{location:'valladolid',key,frequency:1},n);
 s=change(s,'record',{key:'pole-after-care'},at(19));for(const key of ['am-body','pm-body'])assert.equal(routineStepState(s,stepDefinition(key),at(19,1)).automatic,false);
});
