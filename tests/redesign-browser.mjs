import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {initial,change,schedule,day} from '../core.js';
import {CATALOG} from '../catalog.js';
const browser=await chromium.launch(process.env.REBOOT_CHROMIUM?{executablePath:process.env.REBOOT_CHROMIUM,args:['--no-sandbox']}:{});
const url='http://127.0.0.1:8765/',now=new Date('2026-12-27T09:05:00+01:00').getTime(),errors=[];
const ctx=()=>change(initial(),'context',{location:'valladolid',work:false,train:false},now);
const luminance=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
async function open(s,width){
 const c=await browser.newContext({viewport:{width,height:740},isMobile:true,hasTouch:true,timezoneId:'Europe/Madrid',serviceWorkers:'block'});
 await c.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await c.addInitScript(s=>localStorage.setItem('reboot:state:v1',JSON.stringify(s)),s);
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.clock.install({time:new Date(now)});await p.goto(url);
 await p.waitForFunction(()=>document.querySelector('#context-summary').textContent.includes('Valladolid'));return {p,c};
}
try{
 let s=ctx();s=change(s,'plan',{name:'Compromiso sintético',start:now+2*3600000,end:now+3*3600000},now);
 s=change(s,'record',{key:'shower'},now);
 // Unscheduled pending obligation tomorrow; not a forecast activity.
 s.tasks.push({id:s.nextId++,name:'Pendiente sin hueco',seconds:1200,date:day(now,1),ready:now,explicitTomorrow:true});
 for(const width of [320,390,768]){
  const {p,c}=await open(s,width),state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
  const before=await state();
  assert.equal(await p.locator('#context-edit').getAttribute('aria-label'),'Editar día');
  assert.match(await p.locator('#context-train').getAttribute('aria-label'),/no/);
  const primary=p.locator('#actions').getByRole('button',{name:'Empezar',exact:true});assert(await primary.isVisible());
  const colors=await primary.evaluate(e=>{const s=getComputedStyle(e),rgb=v=>v.match(/\d+/g).slice(0,3).map(Number);return [rgb(s.color),rgb(s.backgroundColor)]});
  assert(ratio(...colors)>=4.5,'Contraste de botón primario');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Desbordamiento Hoy '+width);
  assert((await p.locator('#context-edit').boundingBox()).width>=44);
  await p.locator('#show-plan').click();assert(await p.locator('#tab-plan').isVisible());
  assert.match(await p.locator('#full-plan').innerText(),/Compromiso sintético/);
  assert.match(await p.locator('#full-plan .fixed-row').first().innerText(),/Fijo/);
  await p.locator('#tab-plan').focus();await p.keyboard.press('ArrowRight');
  assert.equal(await p.locator('#tab-pending').getAttribute('aria-selected'),'true');
  assert.match(await p.locator('#pending').innerText(),/Pendiente sin hueco/);
  assert.doesNotMatch(await p.locator('#pending').innerText(),/Compromiso sintético/);
  await p.keyboard.press('ArrowRight');assert.match(await p.locator('#done-today').innerText(),/Ducharse/);
  assert.doesNotMatch(await p.locator('#done-today').innerText(),/Compromiso sintético/);
  await p.locator('#nav-space').click();assert(await p.locator('#show-routines').isVisible());
  assert.match(await p.locator('#stat-history').innerText(),/registros hoy/);
  await p.locator('#show-routines').click();await p.getByRole('button',{name:'Rutina de mañana',exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('#dialog-title').textContent==='Rutina de mañana');await p.locator('#close').click();
  await p.locator('#nav-today').click();assert.deepEqual(await state(),before);
  await primary.click();await p.locator('#timer-ring').waitFor({state:'visible'});
  const initialRing=await p.locator('#timer-ring').evaluate(e=>e.style.getPropertyValue('--remaining'));
  await p.clock.fastForward(5000);
  assert(Number(await p.locator('#timer-ring').evaluate(e=>e.style.getPropertyValue('--remaining')))<Number(initialRing));
  await p.clock.fastForward(3600000);
  assert(await p.locator('#clock').evaluate(e=>e.classList.contains('overtime')));
  assert((await state()).active,'El cronómetro no termina solo');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Desbordamiento cronómetro '+width);
  await c.close();
 }
 // The subsequent segment of the same work task is a distinct forecast row.
 let work=change(initial(),'context',{location:'valladolid',work:true,train:false},now);
 work.tasks=work.tasks.filter(t=>['work','rest'].includes(t.catalogKey));
 work.excluded=CATALOG.filter(d=>!['work','rest'].includes(d.key)).map(d=>'catalog:'+d.key);
 work=change(work,'preferences',{workMinutes:110},now);
 const {p:wp,c:wc}=await open(work,390);
 await wp.locator('#actions').getByRole('button',{name:'Empezar',exact:true}).click();
 await wp.locator('#timer-ring').waitFor({state:'visible'});
 assert.match(await wp.locator('#next').innerText(),/Trabajar/);
 assert.equal(await wp.locator('#next li').count(),2);
 await wc.close();
 // A blocked training decision offers real actions without auto-changing it.
 let gym=change(initial(),'context',{location:'valladolid',work:false,train:true},now);
 gym=change(gym,'plan',{name:'Cita larga sintética',start:now,end:now+12*3600000},now);
 const {p:gp,c:gc}=await open(gym,320);
 const saved=()=>gp.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
 const beforeGym=await saved(),training=beforeGym.tasks.find(t=>t.catalogKey==='training');
 await gp.getByRole('button',{name:'Revisar el día',exact:true}).click();
 await gp.waitForFunction(()=>document.querySelector('#dialog-title').textContent==='Tu día');
 await gp.locator('#close').click();assert.deepEqual(await saved(),beforeGym);
 await gp.getByRole('button',{name:'Pasar entreno a mañana',exact:true}).click();
 await gp.waitForFunction(date=>JSON.parse(localStorage.getItem('reboot:state:v1')).contexts[date].train===false,day(now));
 const afterGym=await saved();assert.equal(afterGym.tasks.find(t=>t.id===training.id).seconds,training.seconds);
 assert.equal(afterGym.tasks.find(t=>t.id===training.id).date,day(now,1));assert.deepEqual(afterGym.history,beforeGym.history);
 assert(await gp.locator('#gym-alternatives').isHidden());assert(await gp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await gc.close();
 // New appointment type uses real fixed-time controls and requires measured minutes.
 const {p:ep,c:ec}=await open(ctx(),390);
 const persisted=()=>ep.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
 await ep.locator('#add-menu-toggle').click();await ep.locator('#add').click();
 await ep.getByLabel('Tipo',{exact:true}).selectOption('english');
 assert.equal(await ep.getByLabel('Nombre',{exact:true}).inputValue(),'Clase de Preply');
 await ep.getByLabel('Inicio',{exact:true}).fill('09:00');await ep.getByLabel('Fin',{exact:true}).fill('10:00');
 await ep.getByRole('button',{name:'Guardar plan',exact:true}).click();
 await ep.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).tasks.some(t=>t.sport==='english'));
 const preply=(await persisted()).tasks.find(t=>t.sport==='english');
 await ep.locator('#show-plan').click();await ep.locator('#commitments-section summary').click();
 const row=ep.locator('#commitments .plan-row').filter({hasText:'Clase de Preply'});
 await row.getByRole('button',{name:'Editar',exact:true}).click();
 assert.equal(await ep.getByLabel('Tipo',{exact:true}).inputValue(),'english');await ep.locator('#close').click();
 await row.getByRole('button',{name:'Hecho',exact:true}).click();
 await ep.getByLabel('Minutos reales',{exact:true}).fill('40');await ep.getByRole('button',{name:'Registrar como hecha',exact:true}).click();
 await ep.waitForFunction(id=>JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.id===id&&h.status==='done'),preply.id);
 assert.equal((await persisted()).history.find(h=>h.id===preply.id&&h.status==='done').seconds,2400);
 assert.ok((await persisted()).tasks.some(t=>t.catalogKey==='english-preply-review'));
 await ec.close();
 assert.deepEqual(errors,[]);console.log('Rediseño: móvil 320/390 y escritorio 768, contraste, teclado, pestañas, registros reales, navegación sin mutación y cronómetro circular/en exceso.');
}finally{await browser.close()}
