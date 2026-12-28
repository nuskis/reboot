import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,schedule,startChoices,workGoal} from '../core.js';
import {workBlockSeconds} from '../planner.js';
import {CATALOG} from '../catalog.js';
const at=(h,m=0,d=28)=>new Date(2026,11,d,h,m).getTime(), min=60000;
function workOnly(n,minutes=240){
 let s=change(initial(),'context',{location:'other',work:true,train:false},n);
 s.excluded=CATALOG.filter(d=>d.key!=='work').map(d=>'catalog:'+d.key);s.tasks=s.tasks.filter(t=>t.catalogKey==='work');
 return change(s,'preferences',{workMinutes:minutes},n);
}
test('bloques variados, ponderados hacia 30–50 minutos, deterministas y sin pausas',()=>{
 const durations=[];for(let d=1;d<=28;d++)for(let left=100;left<=480;left+=10)durations.push(workBlockSeconds(left*60,at(9,0,d)));
 assert.ok(new Set(durations).size>=7);assert.ok(durations.every(x=>x>=600&&x<=3000&&x%300===0));assert.ok(durations.filter(x=>x>=1800).length>durations.length*.6);
 const n=at(9),s=workOnly(n),snapshot=structuredClone(s),rows=schedule(s,n);
 assert.equal(rows.reduce((a,r)=>a+r.seconds,0),workGoal(s,n));assert.ok(rows.every((r,i)=>!i||r.start===rows[i-1].end));
 assert.deepEqual(schedule(s,n+min).map(r=>r.seconds),rows.map(r=>r.seconds));assert.deepEqual(s,snapshot);
 const choice=startChoices(s,n,rows)[0];assert.equal(choice.seconds,rows[0].seconds);
 const next=change(s,'startNow',{id:choice.id},n);assert.equal(next.active.segmentSeconds,choice.seconds);
 assert.equal(schedule(next,n+2*min)[0].seconds,choice.seconds);
 const done=change(next,'finish',{},n+4*min);assert.equal(done.history.at(-1).seconds,240);assert.equal(done.tasks.find(t=>t.catalogKey==='work').seconds,workGoal(s,n)-240);
});
test('hueco de 25 min, bloque breve manual, y saldo final sin perder segundos',()=>{
 const n=at(9);let s=workOnly(n);const id=s.tasks[0].id;
 s=change(s,'plan',{name:'Compromiso',start:n+25*min,end:n+60*min},n);
 assert.equal(schedule(s,n)[0].seconds,1500);assert.equal(change(s,'startNow',{id},n).active.segmentSeconds,1500);
 assert.equal(change(s,'startNow',{id},n+22*min).active.segmentSeconds,180);
 assert.equal(workBlockSeconds(420,n),420);
});
