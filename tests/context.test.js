import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,available,context,day,refresh,read,write,KEY} from '../core.js';
const now=new Date(2026,11,25,10).getTime(), tomorrow=new Date(2026,11,26,10).getTime();
const setup=(s=initial(),location='valladolid',work=false,train=false,at=now)=>change(s,'context',{location,work,train},at);
test('tres respuestas requeridas, editables y almacenadas por día',()=>{
 let s=setup(); assert.deepEqual(context(s,now),{location:'valladolid',work:false,train:false});
 assert.equal(context(s,tomorrow),null);
 assert.throws(()=>change(s,'context',{location:'other',work:false},now));
 s=setup(s,'mataro',true,true);assert.equal(context(s,now).location,'mataro');
 s=setup(s,'other',false,true,tomorrow);assert.equal(context(s,now).location,'mataro');assert.equal(context(s,tomorrow).location,'other');
});
test('catálogo compatible sin duplicados al editar o recargar',()=>{
 let s=setup(initial(),'valladolid',true,true);const count=s.tasks.length;
 assert.ok(available(s,now).some(t=>t.requires==='work'));
 assert.ok(available(s,now).some(t=>t.requires==='train'));
 s=setup(s,'valladolid',false,false);assert.equal(s.tasks.length,count);
 assert.ok(available(s,now).every(t=>!t.requires));
 s=setup(s,'valladolid',true,true);assert.equal(s.tasks.length,count);assert.equal(refresh(s,now),s);
});
test('ubicaciones independientes y ninguna propuesta doméstica fuera de casa',()=>{
 let s=setup();const v=available(s,now).find(t=>t.location==='valladolid');
 s=setup(s,'mataro');const m=available(s,now).find(t=>t.name===v.name);
 assert.equal(m.location,'mataro');assert.notEqual(m.id,v.id);
 s=setup(s,'other');assert.ok(available(s,now).every(t=>!t.location));
 assert.ok(s.tasks.some(t=>t.id===v.id));assert.ok(s.tasks.some(t=>t.id===m.id));
 assert.ok(available(setup(s),now).some(t=>t.id===v.id));
});
test('historial y recurrencia por vivienda, exclusión independiente',()=>{
 let s=setup();
 while(available(s,now)[0]?.location!=='valladolid')s=change(s,'done',{},now);
 const v=available(s,now)[0];s=change(s,'done',{},now);
 assert.equal(s.history.at(-1).location,'valladolid');
 assert.ok(!s.tasks.some(t=>t.catalogKey===v.catalogKey));
 s=setup(s,'mataro');assert.ok(available(s,now).some(t=>t.name===v.name&&t.location==='mataro'));
 const first=available(s,now).find(t=>t.location==='mataro');assert.equal(first.location,'mataro');
 s=change(s,'exclude',{id:first.id},now);
 s=setup(s,'valladolid',false,false,tomorrow);
 assert.ok(available(s,tomorrow).some(t=>t.catalogKey===v.catalogKey));
 s=setup(s,'mataro',false,false,tomorrow);
 assert.ok(!available(s,tomorrow).some(t=>t.catalogKey===first.catalogKey));
});
test('conserva actividad activa e historial de origen al cambiar de casa',()=>{
 let s=setup();while(available(s,now)[0]?.location!=='valladolid')s=change(s,'done',{},now);
 const id=available(s,now)[0].id;s=change(s,'start',{},now);
 s=setup(s,'other');assert.equal(s.active.id,id);
 s=change(s,'finish',{},now+60000);assert.equal(s.history.at(-1).location,'valladolid');
});
test('migración no destructiva de 0.1.0, incluso con temporizador activo',()=>{
 const old={schema:1,nextId:2,tasks:[{name:'Manual',id:1,seconds:600,date:day(now),ready:now}],active:{id:1,started:now},excluded:['otra'],history:[{name:'Anterior',id:0,status:'done',seconds:50,at:now}]};
 const map=new Map([[KEY,JSON.stringify(old)]]), storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 let s=read(storage);assert.deepEqual(s,old);s=setup(s);write(storage,s);s=read(storage);
 assert.deepEqual(s.tasks[0],old.tasks[0]);assert.deepEqual(s.active,old.active);assert.deepEqual(s.history,old.history);assert.deepEqual(s.excluded,old.excluded);
});
test('mañana no anticipa una actividad automática y nueva fecha pide contexto',()=>{
 let s=setup(initial(),'other',true,false);const t=available(s,now).find(x=>x.catalogKey==='reading');s=change(s,'tomorrow',{id:t.id},now);
 assert.ok(!available(s,now).some(x=>x.catalogKey===t.catalogKey));
 assert.ok(!available(s,tomorrow).some(x=>x.catalogKey===t.catalogKey));
 s=setup(s,'other',true,false,tomorrow);assert.equal(available(s,tomorrow).filter(x=>x.catalogKey===t.catalogKey).length,1);
});
test('actividad manual doméstica tiene ubicación e historial propios',()=>{
 let s=change(initial(),'add',{name:'Limpiar estantería',minutes:10,location:'mataro'},now);
 assert.equal(available(s,now).length,0);s=setup(s,'mataro');
 assert.equal(available(s,now)[0].name,'Limpiar estantería');
 s=change(s,'done',{},now);assert.equal(s.history.at(-1).location,'mataro');
});
