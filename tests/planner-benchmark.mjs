import {initial,change,day,schedule,startChoices} from '../core.js';
import {CATALOG} from '../catalog.js';
const n=new Date(2026,11,27,9).getTime(), min=60000, keys=CATALOG.filter(d=>!d.onDemand&&!d.dependent).slice(0,20);
for(const days of [0,30,90,365]){
 const s=change(initial(),'context',{location:'valladolid',work:true,train:true},n);
 for(let i=days;i>=1;i--){const past=n-i*86400000;s.contexts[day(past)]={location:'valladolid',work:i%2===0,train:false};for(const [j,d] of keys.entries())s.history.push({id:10000+i*30+j,name:d.name,catalogKey:d.key,status:'done',at:past+j*min,seconds:d.minutes*60,location:d.location});}
 const t=performance.now(),f=schedule(s,n),u=performance.now();startChoices(s,n,f);console.log(days,s.history.length,Math.round(u-t),Math.round(performance.now()-u));
}
