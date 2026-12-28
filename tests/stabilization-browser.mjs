import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {initial,change} from '../core.js';
import {CATALOG} from '../catalog.js';
const browser=await chromium.launch(process.env.REBOOT_CHROMIUM?{executablePath:process.env.REBOOT_CHROMIUM,args:['--no-sandbox']}: {});
const url='http://127.0.0.1:8765/',at=(h,m=0)=>new Date('2026-12-27T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00+01:00').getTime(), min=60000;
const ctx=(n,train=false)=>change(initial(),'context',{location:'valladolid',work:false,train},n),errors=[];
async function open(s,n,width=390){
 const c=await browser.newContext({timezoneId:'Europe/Madrid',viewport:{width,height:740},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await c.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await c.addInitScript(s=>localStorage.setItem('reboot:state:v1',JSON.stringify(s)),s);
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.clock.install({time:new Date(n)});await p.goto(url);
 await p.waitForFunction(()=>document.querySelector('#context-summary').textContent.includes('Valladolid'));
 return {p,c};
}
try{
 let n=at(17,5),s=ctx(at(15));s=change(s,'record',{key:'shower'},at(15));s=change(s,'plan',{name:'Clase sintética',sport:'pole',start:at(18),end:at(19)},n);
 let {p,c}=await open(s,n);
 await p.locator('#more').click();await p.locator('#menu').getByRole('button',{name:'Descansar',exact:true}).click();
 await p.getByRole('button',{name:'Empezar descanso',exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('desplazamiento'));
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).active),null);await c.close();
 n=at(9,5);s=ctx(n);s.preferences={personalRoutines:{valladolid:{'am-serum':1,'am-sunscreen':1}}};
 s.excluded=CATALOG.filter(d=>d.key!=='care').map(d=>'catalog:'+d.key);s.tasks=s.tasks.filter(t=>t.catalogKey==='care');
 for(const key of ['am-outfit','am-deodorant','am-hair','am-dress','am-serum'])s=change(s,'routineStep',{key,operation:'done'},n);
 s=change(s,'routineStep',{key:'am-moisturizer',operation:'defer'},n);s=change(s,'plan',{name:'Cita sintética',start:n+5*min,end:n+60*min},n);
 for(const width of [320,390]){
  ({p,c}=await open(s,n,width));
  assert.equal(await p.locator('#activity-title').innerText(),'Rutina facial de mañana');
  assert.match(await p.locator('#facial-current').innerText(),/solar/i);
  await p.locator('#facial-steps summary').click();
  await p.evaluate(()=>window.scrollTo(0,0));
  const start=p.locator('#actions').getByRole('button',{name:'Empezar',exact:true});
  assert.ok((await start.boundingBox()).y+(await start.boundingBox()).height<740-74);
  await start.focus();await p.clock.fastForward(16000);assert.equal(await start.evaluate(e=>document.activeElement===e),true);
  await p.clock.fastForward(60000);assert.equal(await start.evaluate(e=>document.activeElement===e),true);
  // Start button remains usable at the actual current time.
  await start.click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).active?.routineStep==='am-sunscreen');await c.close();
 }
 // A late running timer must not relabel the fixed start of a meeting.
 n=at(8);s=change(initial(),'context',{location:'valladolid',work:true,train:false},n);
 s.excluded=CATALOG.filter(d=>d.key!=='work').map(d=>'catalog:'+d.key);s.tasks=s.tasks.filter(t=>t.catalogKey==='work');
 s=change(s,'plan',{name:'Reunión sintética',start:at(9),end:at(10),sport:'work'},n);
 s=change(s,'startNow',{id:s.tasks.find(t=>t.catalogKey==='work').id,workMinutes:40},n);
 for(const width of [320,390]){
  ({p,c}=await open(s,at(9,15),width));
  const row=p.locator('#next li').filter({hasText:'Reunión sintética'});
  await row.waitFor();assert.match(await row.innerText(),/09:00/);
  assert.match(await p.locator('#warnings').innerText(),/coincide/);
  await c.close();
 }
 assert.deepEqual(errors,[]);console.log('Estabilización Chromium móvil: OK');
}finally{await browser.close()}
