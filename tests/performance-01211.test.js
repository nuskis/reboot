import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,schedule,startChoices,notices,advanceImpact,previewAdvance} from '../core.js';
import {planningScope} from '../planning-cache.js?v=0.12.11';
import {CATALOG} from '../catalog.js';
const n=new Date(2026,11,27,15).getTime(),min=60000;
test('la previsión y las elecciones comparten un ámbito de lectura sin alterar su resultado',()=>{
 let s=change(initial(),'context',{location:'valladolid',work:true,train:true},n);
 for(let i=1;i<=30;i++)for(const [j,d] of CATALOG.slice(0,20).entries()){
   const at=n-i*86400000+j*min;s.history.push({id:10000+i*30+j,name:d.name,catalogKey:d.key,status:'done',at,seconds:d.minutes*60,location:d.location});
 }
 const before=structuredClone(s),f=schedule(s,n),choices=startChoices(s,n,f),warnings=notices(s,n,f);
 planningScope(s,()=>{const rows=schedule(s,n);assert.deepEqual(rows,f);assert.deepEqual(startChoices(s,n,rows),choices);assert.deepEqual(notices(s,n,rows),warnings);});
 assert.deepEqual(s,before);
});
test('inicio, finalización, aplazamiento y omisión preservan el historial anterior y no duplican registros',()=>{
 let s=change(initial(),'context',{location:'other',work:false,train:false},n);
 s.excluded=CATALOG.map(d=>'catalog:'+d.key);
 for(const name of ['Inicio','Aplazar','Omitir'])s=change(s,'add',{name,minutes:20},n);
 const old={id:999,name:'Registro antiguo',at:n-86400000,seconds:300,status:'done'};s.history.push(old);
 const ids=Object.fromEntries(s.tasks.map(t=>[t.name,t.id]));
 s=change(s,'start',{id:ids.Inicio,executionId:'synthetic'},n);
 assert.throws(()=>change(s,'start',{id:ids.Inicio},n),/curso/);
 s=change(s,'finish',{expectedActive:s.active},n+min);
 s=change(s,'defer',{id:ids.Aplazar},n+min);
 s=change(s,'omit',{id:ids.Omitir},n+min);
 assert.deepEqual(s.history[0],old);
 assert.equal(s.history.filter(h=>h.id===ids.Inicio&&h.status==='done').length,1);
 assert.equal(s.history.filter(h=>h.id===ids.Omitir&&h.status==='cancelled').length,1);
 assert(s.tasks.find(t=>t.id===ids.Aplazar)?.deferred);
});

test('la vista previa de inicio reutiliza la previsión sin alterar el estado ni el impacto',()=>{
 let s=change(initial(),'context',{location:'valladolid',work:true,train:false},n);
 s=change(s,'add',{name:'Elección sintética',minutes:20},n);
 const f=schedule(s,n),choice=startChoices(s,n,f).find(x=>x.name==='Elección sintética');
 assert.ok(choice);const saved=structuredClone(s),next=change(s,'startNow',choice,n);
 assert.deepEqual(previewAdvance(s,choice,n,f),advanceImpact(s,next,n,f));
 assert.deepEqual(s,saved);
});
