import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,refresh,schedule,startChoices,unplacedToday} from '../core.js';
import {CATALOG,definition,realPending} from '../catalog.js';
import {domesticNeed,homeAssessment,floorOrderReady} from '../home-planning.js';
const min=60000,at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(),t=(s,k)=>s.tasks.find(x=>x.catalogKey===k);
const ctx=(n,s=initial(),location='valladolid')=>change(s,'context',{location,work:false,train:false},n);
function isolated(keys,n,loc='valladolid'){
 let s=ctx(n,initial(),loc);
 s.excluded=CATALOG.filter(d=>!keys.includes(d.key)&&!keys.some(k=>definition(k)?.supersedes===d.key)).map(d=>'catalog:'+d.key);
 s.tasks=s.tasks.filter(t=>keys.includes(t.catalogKey));
 for(const k of keys)if(!t(s,k)){const d=definition(k);s.tasks.push({catalogKey:k,id:s.nextId++,name:d.name,location:d.location,seconds:d.minutes*60,date:day(n),ready:n});}
 return s;
}
test('No hace falta: revisión distinta, sin deuda, disponible voluntariamente y sin completar',()=>{
 const n=at(12),key='table-tidy:valladolid';let s=isolated([key],n);
 const id=t(s,key).id;s=change(s,'homeReview',{id},n);
 assert.equal(t(s,key).reviewedOnly,true);assert.equal(realPending(t(s,key)),false);
 assert.equal(homeAssessment(s,definition(key),n).status,'reviewed');
 assert.equal(s.history.some(h=>h.status==='done'),false);
 assert.ok(!schedule(s,n).some(r=>r.task.id===id));assert.ok(!unplacedToday(s,n).some(r=>r.id===id));assert.ok(startChoices(s,n).some(x=>x.id===id));
 s=change(s,'startNow',{id},n);assert.equal(s.active.id,id);assert.ok(!t(s,key).reviewedOnly);
 s=change(s,'finish',{},n+min);assert.equal(homeAssessment(s,definition(key),n+min).status,'done');
});
test('dos revisiones en días distintos amplían frecuencia; se mantiene domicilio y no se acumula',()=>{
 const n=at(12),key='table-tidy:valladolid';let s=isolated([key],n);
 s=change(s,'homeReview',{id:t(s,key).id},n);s=change(s,'closeDay',{},at(23));
 const next=at(12,0,29);s=ctx(next,s);assert.equal(t(s,key).reviewedOnly,undefined);
 s=change(s,'homeReview',{id:t(s,key).id},next);const tomorrow=at(12,0,30);s=ctx(tomorrow,s);
 assert.equal(t(s,key).reviewedOnly,true);assert.ok(!domesticNeed(s,definition(key),tomorrow).due);
 s=ctx(at(12,0,31),s);assert.equal(t(s,key).reviewedOnly,undefined);assert.equal(s.tasks.filter(x=>x.catalogKey===key).length,1);
});
test('revisión de platos no impide nueva necesidad real tras comer, ni equivale a aspirar',()=>{
 const n=at(12),key='dishes:valladolid';let s=isolated([key,'kitchen-vacuum:valladolid','kitchen-mop:valladolid'],n);
 s=change(s,'homeReview',{id:t(s,key).id},n);
 s=change(s,'record',{key:'lunch'},n+min);assert.equal(t(s,key).reviewedOnly,undefined);
 s=change(s,'homeReview',{id:t(s,'kitchen-vacuum:valladolid').id},n+2*min);
 assert.ok(!floorOrderReady(s,definition('kitchen-mop:valladolid'),n+2*min));
 assert.ok(!startChoices(s,n+2*min).some(x=>x.id===t(s,'kitchen-mop:valladolid').id));
});
test('película parcial conserva minutos e identidad entre fechas; ocio intacto e idioma no crean deuda',()=>{
 const n=at(12),key='film';let s=isolated([key,'english'],n);
 s=change(s,'plan',{name:'Cita',start:n+5*min,end:n+30*min},n);
 const id=t(s,key).id,choice=startChoices(s,n).find(x=>x.id===id);
 assert.equal(choice.seconds,300);assert.equal(choice.planned,t(s,key).seconds);
 s=change(s,'startNow',{id},n);s=change(s,'partial',{},n+4*min);
 const rest=t(s,key).seconds;assert.equal(rest,106*60);
 s=ctx(at(12,0,29),s);assert.equal(t(s,key).id,id);assert.equal(t(s,key).seconds,rest);assert.equal(realPending(t(s,key)),false);
});
test('recados compatibles se pueden agrupar sin fusionar registros ni mover cita',()=>{
 const n=at(17),s=isolated(['shopping:valladolid','trash:valladolid','reading'],n);
 for(const x of s.tasks)if(x.location)x.deferred=true;
 const copy=change(s,'plan',{name:'Cita',start:at(19),end:at(20)},n),rows=schedule(copy,n);
 const errands=rows.filter(r=>/^(shopping|trash):/.test(r.task.catalogKey??''));
 assert.equal(errands.length,2);assert.equal(errands[0].end,errands[1].start);assert.ok(rows.some(r=>r.task.name==='Cita'&&r.start===at(19)));
 assert.ok(!copy.history.length);assert.notEqual(errands[0].task.id,errands[1].task.id);
});
