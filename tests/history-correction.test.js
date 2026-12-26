import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,workGoal} from '../core.js';
import {routineStepState,stepDefinition} from '../routines.js';
import {mergeConcurrent} from '../sync-merge.js';
const at=(hour=9,minute=0,date=26)=>new Date(2026,11,date,hour,minute).getTime();
const ctx=(n=at(),work=false)=>change(initial(),'context',{location:'valladolid',work,train:false},n);
const undo=(s,h,n=at())=>change(s,'undoCompletion',{id:h.id,at:h.at,record:h},n);
test('ducha histórica cronometrada de 0.4.0: corregir durante otro cronómetro sin cambiar su identidad',()=>{
 const n=at(),base=ctx(n),shower=base.tasks.find(t=>t.catalogKey==='shower');
 let s=change(base,'record',{key:'shower'},n);const h=s.history.at(-1);delete h.task;h.seconds=240;
 s=change(s,'routineStep',{key:'am-bathroom',operation:'start',executionId:'bath'},n+1000);
 const a=structuredClone(s.active),before=s.tasks.find(t=>t.id===a.id);
 s=undo(s,h,n+2000);assert.deepEqual(s.active,a);assert.deepEqual(s.tasks.find(t=>t.id===a.id),before);
 assert(s.tasks.some(t=>t.catalogKey==='shower'));assert(!s.history.includes(h));assert.equal(s.history.filter(x=>x.catalogKey==='shower'&&x.status==='done').length,0);
 assert.throws(()=>undo(s,h,n+3000));assert(shower);
});
test('rutina resuelta: corregir un paso vuelve a abrir el ancla sin borrar otros pasos ni duraciones',()=>{
 const n=at();let s=ctx(n);
 for(const key of ['am-blinds','am-bathroom','am-water','am-face','am-brush','am-teeth'])s=change(s,'routineStep',{key,operation:'done'},n);
 const row=s.history.find(h=>h.routineKey==='am-bathroom');
 assert(s.history.some(h=>h.reason==='routine-resolved'&&h.catalogKey==='morning-wash'));
 s=undo(s,row,n+1000);assert.equal(routineStepState(s,stepDefinition('am-bathroom'),n).status,'pending');
 assert(s.tasks.some(t=>t.catalogKey==='morning-wash'));assert(s.history.some(h=>h.routineKey==='am-blinds'));assert(!s.history.some(h=>h.reason==='routine-resolved'&&h.catalogKey==='morning-wash'));
 assert(schedule(s,n+1000).some(r=>r.routineSteps?.some(x=>x.id==='am-bathroom')));
});
test('trabajo: quitar solo minutos falsos, preservar segmento activo y otros avances',()=>{
 const n=at();let s=ctx(n,true);s=change(s,'record',{key:'work',minutes:30},n);const h=s.history.find(x=>x.catalogKey==='work');
 s=change(s,'record',{key:'work',minutes:15},n+1000);const t=s.tasks.find(t=>t.catalogKey==='work');t.ready=n;
 s=change(s,'start',{id:t.id,segmentSeconds:1200,executionId:'work'},n+2000);const a=structuredClone(s.active);
 s=undo(s,h,n+3000);assert.deepEqual(s.active,a);assert.equal(s.tasks.find(t=>t.catalogKey==='work').seconds,workGoal(s,n)-900);
 assert.equal(s.history.filter(h=>h.catalogKey==='work').reduce((n,h)=>n+h.seconds,0),900);
 s=change(s,'finish',{expectedActive:a},n+62000);assert.equal(s.history.filter(h=>h.catalogKey==='work').reduce((n,h)=>n+h.seconds,0),960);
});
test('compromiso conserva horario exacto, incluso terminado con cronómetro; conflicto no sobrescribe otro plan',()=>{
 const n=at();let s=ctx(n);s=change(s,'plan',{name:'Cita',start:n,end:n+1800000},n);
 const t=structuredClone(s.tasks.find(x=>x.fixedStart));s=change(s,'start',{id:t.id,executionId:'plan'},n);s=change(s,'finish',{},n+60000);
 const h=s.history.find(h=>h.id===t.id);assert.deepEqual(h.task,t);let restored=undo(s,h,n+120000);assert.deepEqual(restored.tasks.find(x=>x.id===t.id),t);
 s=change(s,'plan',{name:'Otra',start:n,end:n+600000},n);restored=undo(s,h,n+120000);assert(!restored.tasks.some(x=>x.id===t.id));assert(restored.tasks.some(t=>t.name==='Otra'));
});
test('registro antiguo sin atributos: no inventar duración ni horas, no reabrir el día ni crear deuda pasada',()=>{
 const n=at();let s=ctx(n);const old={id:s.nextId++,name:'Cita vieja',status:'done',seconds:120,at:at(9,0,25)};s.history.push(old);
 s=undo(s,old,n);assert(!s.tasks.some(t=>t.name===old.name));
 s=change(s,'record',{key:'shower'},n);const h=s.history.find(x=>x.catalogKey==='shower');s=change(s,'closeDay',{},n);
 s=undo(s,h,n);assert(s.closed[day(n)]);assert(!s.tasks.some(t=>t.catalogKey==='shower'&&t.date===day(n)));
});
test('corrección de ventilación quita solo dependencia generada; no toca registros reales',()=>{
 const n=at();let s=ctx(n);s=change(s,'record',{key:'air:valladolid'},n);const h=s.history.find(x=>x.catalogKey==='air:valladolid');
 assert(s.tasks.some(t=>t.catalogKey==='close-window:valladolid'));s=undo(s,h,n+1000);assert(!s.tasks.some(t=>t.catalogKey==='close-window:valladolid'));assert(s.tasks.some(t=>t.catalogKey==='air:valladolid'));
});
test('corrección concurrente con preferencia compatible conserva ambas; realización independiente se combina y la dependiente requiere conflicto',()=>{
 const n=at();let base=change(ctx(n),'record',{key:'shower'},n);const h=base.history.find(h=>h.catalogKey==='shower');
 const l=undo(base,h,n+1000),r=change(base,'preferences',{energy:'low'},n+1000);
 const merged=mergeConcurrent(base,l,r);assert(merged);assert.equal(merged.preferences.energy[day(n)],'low');assert(!merged.history.some(h=>h.catalogKey==='shower'));assert(merged.tasks.some(t=>t.catalogKey==='shower'));
 const concurrent=change(base,'routineStep',{key:'am-blinds',operation:'done'},n+1000);
 const both=mergeConcurrent(base,l,concurrent);assert(both);assert(both.history.some(h=>h.routineKey==='am-blinds'));assert(!both.history.some(h=>h.catalogKey==='shower'));
 const dependent=change(base,'routineStep',{key:'am-outfit',operation:'done'},n+1000);let why='';assert.equal(mergeConcurrent(base,l,dependent,r=>why=r),null);assert.match(why,/corrección/);
 assert(mergeConcurrent(base,l,l)); 
});
test('registro manual exacto recupera avance previo y duración planificada, no la duración medida',()=>{
 const n=at();let s=change(initial(),'add',{name:'Manual',minutes:30},n);let t=s.tasks[0];s=change(s,'start',{id:t.id},n);s=change(s,'partial',{},n+60000);
 t=structuredClone(s.tasks[0]);s=change(s,'done',{id:t.id},t.ready);const h=s.history.at(-1);
 s=undo(s,h,t.ready+1000);assert.deepEqual(s.tasks[0],t);assert(s.history.some(h=>h.status==='partial'&&h.seconds===60));
});

test('corrección y lectura independientes convergen en ambos órdenes; dependencia ventilación-cierre no',()=>{
 const n=at(),base=change(ctx(n),'record',{key:'shower'},n),h=base.history.find(h=>h.catalogKey==='shower');
 const l=undo(base,h,n+1000),r=change(base,'record',{key:'reading'},n+2000);
 for(const [a,b] of [[l,r],[r,l]]){const m=mergeConcurrent(base,a,b);assert(m);assert(!m.history.some(h=>h.catalogKey==='shower'));assert(m.history.some(h=>h.catalogKey==='reading'));assert(m.tasks.some(t=>t.catalogKey==='shower'));}
 const air=change(ctx(n),'record',{key:'air:valladolid'},n),row=air.history.find(h=>h.catalogKey==='air:valladolid');
 const a=undo(air,row,n+1000),b=change(air,'record',{key:'close-window:valladolid'},n+360000);
 assert.equal(mergeConcurrent(air,a,b),null);
});
