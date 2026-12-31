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
 // The user explicitly chooses preparation in the appointment form; no inference.
 for(const width of [320,390]){
  n=at(8);s=ctx(n);({p,c}=await open(s,n,width));
  await p.locator('#add-menu-toggle').click();await p.locator('#add').click();
  const dialog=p.locator('#dialog');
  await dialog.getByLabel('Nombre',{exact:true}).fill('Cena sintética');
  await dialog.getByLabel('Inicio',{exact:true}).fill('20:00');await dialog.getByLabel('Fin',{exact:true}).fill('21:00');
  const mode=dialog.getByLabel('Preparación',{exact:true});assert.equal(await mode.inputValue(),'none');await mode.selectOption('strong');
  await dialog.getByLabel('Desplazamiento de ida (min)',{exact:true}).fill('20');
  await dialog.getByLabel('Desplazamiento de vuelta (min)',{exact:true}).fill('15');
  await dialog.getByLabel('¿Lavar el pelo?',{exact:true}).selectOption('yes');
  await dialog.getByRole('button',{name:'Guardar plan',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).tasks.find(t=>t.name==='Cena sintética').preparationMode),'strong');
  assert.ok(await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('reboot:state:v1'));return s.tasks.some(t=>t.eventStep==='out'&&t.seconds===1200)&&s.tasks.some(t=>t.eventStep==='back'&&t.seconds===900)&&s.tasks.some(t=>t.eventStep==='dry');}));
  await p.locator('#nav-space').click();await p.locator('#settings').click();await dialog.getByRole('button',{name:'Cuidado del pelo',exact:true}).click();
  await dialog.getByLabel('Lavar pelo cada X días (0 = manual)',{exact:true}).fill('3');
  await dialog.getByLabel('Mascarilla cada X días (0 = manual)',{exact:true}).fill('0');
  await dialog.getByLabel('Tiempo de actuación de mascarilla (min)',{exact:true}).fill('25');
  await dialog.getByRole('button',{name:'Guardar',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).preferences.hairCare.valladolid.washEvery),3);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await c.close();
 }
 // The linked wash survives a partial timer and explicit resume on mobile.
 n=at(8);s=ctx(n);s=change(s,'hairPreferences',{location:'valladolid',washEvery:3,maskEvery:0,waitMinutes:25},n);
 s.excluded=CATALOG.filter(d=>!['shower','hair-wash'].includes(d.key)).map(d=>'catalog:'+d.key);s.tasks=s.tasks.filter(t=>['shower','hair-wash'].includes(t.catalogKey));
 ({p,c}=await open(s,n,320));await p.getByRole('heading',{name:'Ducharse y lavar el pelo',exact:true}).waitFor();
 await p.locator('#actions').getByRole('button',{name:'Empezar',exact:true}).click();
 await p.locator('#timer').waitFor({state:'visible'});await p.clock.fastForward(16*min);
 await p.locator('#actions').getByRole('button',{name:'Guardar avance parcial',exact:true}).click();
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).active===null);
 await p.clock.fastForward(16*min);
 await p.getByRole('heading',{name:'Ducharse y lavar el pelo',exact:true}).waitFor();
 await p.locator('#actions').getByRole('button',{name:'Empezar',exact:true}).click();
 await p.waitForFunction(()=>!!JSON.parse(localStorage.getItem('reboot:state:v1')).active?.hairWashId);
 await p.clock.fastForward(9*min);await p.locator('#actions').getByRole('button',{name:'Terminar',exact:true}).click();
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.catalogKey==='hair-wash'&&h.status==='done'));
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).history.filter(h=>h.catalogKey==='hair-wash'&&h.status==='done').length),1);
 await p.locator('#nav-space').click();await p.locator('#show-history').click();
 await p.locator('#history .row').filter({hasText:'Ducharse'}).getByRole('button',{name:'Deshacer registro',exact:true}).click();
 await p.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('reboot:state:v1'));return !s.history.some(h=>h.catalogKey==='hair-wash'&&h.status==='done')&&s.tasks.some(t=>t.catalogKey==='hair-wash')&&s.history.some(h=>h.catalogKey==='shower'&&h.status==='partial');});
 await c.close();
 // Omitting a physical closing step hides its proposal but not the real phase.
 n=at(8);s=ctx(n);s=change(s,'plantSoak',{},n);s=change(s,'record',{key:'plant-soak:valladolid'},n);
 ({p,c}=await open(s,at(8,11),320));await p.locator('#physical-phases').click();
 await p.getByRole('heading',{name:'Fases iniciadas',exact:true}).waitFor();
 await p.getByRole('button',{name:'Omitir hoy',exact:true}).click();
 await p.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('reboot:state:v1'));return !s.tasks.some(t=>t.catalogKey==='plant-drain:valladolid')&&s.history.some(h=>h.catalogKey==='plant-drain:valladolid'&&h.status==='cancelled');});
 await p.locator('#physical-phases').click();await p.getByRole('button',{name:'Ya está resuelta',exact:true}).click();
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.catalogKey==='plant-drain:valladolid'&&h.status==='done'&&h.seconds===null));
 await p.locator('#physical-phases').waitFor({state:'hidden'});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await c.close();
 assert.deepEqual(errors,[]);console.log('Estabilización Chromium móvil: OK');
}finally{await browser.close()}
