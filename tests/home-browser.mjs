import assert from 'node:assert/strict';
import {VERSION} from '../core.js';
import {chromium} from 'playwright';
const browser=await chromium.launch(process.env.REBOOT_CHROMIUM?{executablePath:process.env.REBOOT_CHROMIUM,args:['--no-sandbox']}: {});
try{
 const c=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,timezoneId:'Europe/Madrid'}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.clock.install({time:new Date('2026-12-27T09:05:00+01:00')});await p.goto('http://127.0.0.1:8765/');
 const dlg=p.locator('#dialog'),state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
 await dlg.getByLabel('¿Dónde estás?').selectOption('valladolid');await dlg.getByLabel('¿Trabajas hoy?').selectOption('no');await dlg.getByLabel('¿Entrenas hoy?').selectOption('no');
 await dlg.getByText('Valorar estado de casa (opcional)',{exact:true}).click();
 await dlg.locator('fieldset').filter({hasText:'Cocina'}).getByRole('button',{name:'Bien',exact:true}).click();
 await dlg.getByRole('button',{name:'Guardar día'}).click();await dlg.waitFor({state:'hidden'});
 assert.equal((await state()).homeRatings.valladolid.kitchen.value,'green');
 await p.locator('#home-rating').click();await dlg.locator('fieldset').filter({hasText:'Baño'}).getByRole('button',{name:'Mal',exact:true}).click();await dlg.getByRole('button',{name:'Guardar valoración'}).click();await dlg.waitFor({state:'hidden'});
 assert.equal((await state()).homeRatings.valladolid.bathroom.value,'red');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // Sintético: configurar el secado voluntariamente desde fases iniciadas.
 await p.evaluate(async()=>{const {change}=await import('./core.js?v=0.13.2');const n=Date.now();let s=JSON.parse(localStorage.getItem('reboot:state:v1'));s=change(s,'record',{key:'laundry:valladolid'},n-60*60000);localStorage.setItem('reboot:state:v1',JSON.stringify(s));});await p.reload();
 await p.locator('#physical-phases').click();await dlg.getByRole('button',{name:'Usar secadora',exact:true}).click();await dlg.waitFor({state:'hidden'});
 assert.equal((await state()).tasks.find(t=>t.catalogKey==='hang:valladolid').dryMode,'dryer');
 await p.locator('#physical-phases').click();await dlg.getByRole('button',{name:'Tender en lugar de secadora',exact:true}).click();await dlg.waitFor({state:'hidden'});
 assert.equal((await state()).tasks.find(t=>t.catalogKey==='hang:valladolid').dryMode,'line');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // Fixture aislada: revisión de mesa sin realización, disponible en selector.
 const original=await state();
 await p.evaluate(async()=>{const {initial,change,day}=await import('./core.js?v=0.13.2');const {CATALOG,definition}=await import('./catalog.js?v=0.13.2');const n=Date.now(),key='table-tidy:valladolid',d=definition(key);let s=change(initial(),'context',{location:'valladolid',work:false,train:false},n);s.excluded=CATALOG.filter(x=>x.key!==key&&x.key!==d.supersedes).map(x=>'catalog:'+x.key);s.tasks=[{id:s.nextId++,name:d.name,catalogKey:key,location:d.location,seconds:300,date:day(n),ready:n,deferred:true}];localStorage.setItem('reboot:state:v1',JSON.stringify(s));});await p.reload();
 await p.locator('#more').click();assert.equal(await p.getByRole('button',{name:'No hace falta',exact:true}).count(),0);await p.locator('#more').click();await p.getByRole('button',{name:'Aplazar',exact:true}).click();await dlg.getByRole('button',{name:'Aplazar hoy',exact:true}).click();await dlg.waitFor({state:'hidden'});
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).tasks.some(t=>t.catalogKey==='table-tidy:valladolid'&&t.deferred&&t.ready>Date.now()));
 assert.equal((await state()).history.filter(h=>h.status==='done').length,0);
 const chooser=p.getByRole('button',{name:/^Elegir (otra )?actividad$/});if(await chooser.count()){await chooser.click();await dlg.getByRole('button',{name:'Elegir actividad pendiente de hoy'}).click();await p.locator('#close').click();}else{assert.ok(await p.getByRole('button',{name:/^Adelantar ·/}).isVisible());}assert.ok((await state()).tasks.some(t=>t.catalogKey==='table-tidy:valladolid'));
await p.evaluate(s=>localStorage.setItem('reboot:state:v1',JSON.stringify(s)),original);await p.reload();
 await p.locator('#context-edit').click();await dlg.getByLabel('¿Dónde estás?').selectOption('mataro');await dlg.getByRole('button',{name:'Guardar día'}).click();await dlg.waitFor({state:'hidden'});await p.locator('#home-rating').click();assert.equal(await dlg.locator('fieldset').count(),4);await p.locator('#close').click();
 assert.equal((await state()).homeRatings.valladolid.kitchen.value,'green');
 await p.evaluate(()=>navigator.serviceWorker.ready);await c.setOffline(true);await p.reload();await p.getByText('Reboot '+VERSION,{exact:true}).waitFor();await p.locator('#home-rating').click();assert.equal(await dlg.locator('fieldset').count(),4);
 assert.deepEqual(errors,[]);console.log('Chromium móvil: valoración opcional, domicilios aislados, recarga offline, sin desbordamiento ni errores JS.');
}finally{await browser.close()}

