import {initial,change,day,schedule,startChoices} from '../core.js';
import {CATALOG} from '../catalog.js';
const n=new Date(2026,11,27,15).getTime(), min=60000, keys=CATALOG.filter(d=>!d.onDemand&&!d.dependent).slice(0,20);
function measure(s,action,data,now){
 const t=performance.now(),next=change(s,action,data,now),u=performance.now();
 const f=schedule(next,now);if(!next.active)startChoices(next,now,f);
 return {next,change:u-t,planning:performance.now()-u,total:performance.now()-t};
}
const median=a=>Math.round(a.sort((a,b)=>a-b)[Math.floor(a.length/2)]);
for(const days of [0,30,365]){
 let s=change(initial(),'context',{location:'valladolid',work:false,train:false},n);
 for(let i=days;i>=1;i--){const past=n-i*86400000;s.contexts[day(past)]={location:'valladolid',work:false,train:false};for(const [j,d] of keys.entries())s.history.push({id:10000+i*30+j,name:d.name,catalogKey:d.key,status:'done',at:past+j*min,seconds:d.minutes*60,location:d.location});}
 for(const name of ['Prueba inicio','Prueba aplazar','Prueba omitir'])s=change(s,'add',{name,minutes:20},n);
 const id=name=>s.tasks.find(t=>t.name===name).id,results={};
 for(let i=0;i<5;i++){
  const start=measure(s,'start',{id:id('Prueba inicio'),plannedSeconds:1200},n);
  const finish=measure(start.next,'finish',{expectedActive:start.next.active},n+min);
  const defer=measure(finish.next,'defer',{id:id('Prueba aplazar')},n+min);
  const omit=measure(defer.next,'omit',{id:id('Prueba omitir')},n+min);
  for(const [key,r] of Object.entries({start,finish,defer,omit}))(results[key]??=[]).push(r);
 }
 console.log(JSON.stringify({history:s.history.length,...Object.fromEntries(Object.entries(results).map(([k,rs])=>[k,Object.fromEntries(['change','planning','total'].map(m=>[m,median(rs.map(r=>r[m]))]))]))}));
}
