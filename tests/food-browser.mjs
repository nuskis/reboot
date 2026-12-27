import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch(process.env.REBOOT_CHROMIUM?{executablePath:process.env.REBOOT_CHROMIUM,args:['--no-sandbox']}:{});
const url='http://127.0.0.1:8765/';
const c=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true,timezoneId:'Europe/Madrid'});
const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
const pack={version:1,title:'Prueba sintética privada',products:[{id:'sample',name:'Producto sintético',unit:'g',category:'Prueba',storage:'despensa',reviewDays:5}],recipes:[{id:'sample-meal',name:'Plato sintético',slot:'lunch',types:['train','rest'],ingredients:[{options:['sample'],unit:'g',min:100,max:100}]}]};
try{
 await p.goto(url);const dlg=p.locator('#dialog');await dlg.waitFor({state:'visible'});
 await dlg.getByLabel('¿Dónde estás hoy?',{exact:false}).count().then(async n=>{if(n)await dlg.getByLabel('¿Dónde estás hoy?',{exact:false}).selectOption('valladolid');else await dlg.locator('select').nth(0).selectOption('valladolid')});
 await dlg.locator('select').nth(1).selectOption('no');await dlg.locator('select').nth(2).selectOption('no');
 await dlg.getByRole('button',{name:'Guardar día',exact:true}).click();await dlg.waitFor({state:'hidden'});
 await p.locator('#nav-space').click();await p.locator('#show-food').click();
 await p.getByLabel('Recetario JSON').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack))});
 await p.getByRole('button',{name:'Importar recetario'}).click();await p.getByText('Plato sintético',{exact:true}).waitFor();
 // Reproduce a 0.7.1 postponement already stored on a phone, then reload.
 await p.locator('#nav-today').click();await p.locator('#context-edit').click();await dlg.locator('select').nth(2).selectOption('yes');await dlg.getByRole('button',{name:'Guardar día',exact:true}).click();await dlg.waitFor({state:'hidden'});
 await p.locator('#nav-space').click();await p.locator('#show-food').click();await p.getByText('Comida · Gimnasio',{exact:true}).waitFor();
 await p.evaluate(()=>{const k='reboot:state:v1',s=JSON.parse(localStorage.getItem(k)),t=s.tasks.find(t=>t.catalogKey==='training'),d=new Date(t.date+'T12:00:00');d.setDate(d.getDate()+1);t.dueSince=t.date;t.date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');t.explicitTomorrow=true;localStorage.setItem(k,JSON.stringify(s));});
 await p.reload();await p.waitForFunction(()=>document.querySelector('#context-summary').textContent.includes('Sin entreno'));
 await p.locator('#nav-space').click();await p.locator('#show-food').click();await p.getByText('Comida · Descanso',{exact:true}).waitFor();
 await p.locator('#food-back').click();await p.locator('#show-shopping').click();
 await p.getByRole('button',{name:'Catálogo',exact:true}).click();await p.getByLabel('Buscar producto').fill('Producto sintético');
 await p.getByLabel('Cantidad de Producto sintético').fill('150');await p.getByRole('button',{name:'Añadir',exact:true}).click();
 await p.getByRole('button',{name:'Lista',exact:true}).click();
 await p.getByRole('button',{name:'Añadir a la cesta Producto sintético'}).click();await p.getByText('En la cesta',{exact:true}).waitFor();
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
 assert.equal((await state()).foodData[0].events.filter(e=>e.kind==='buy'&&!e.void).length,1);
 await p.getByRole('button',{name:'Deshacer',exact:true}).click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).foodData[0].events.filter(e=>e.kind==='buy'&&!e.void).length===0);assert.equal((await state()).foodData[0].events.filter(e=>e.kind==='buy'&&!e.void).length,0);
 await p.getByRole('button',{name:'Añadir a la cesta Producto sintético'}).click();await p.getByText('En la cesta',{exact:true}).waitFor();
 await p.getByLabel('Domicilio',{exact:true}).selectOption('mataro');assert.equal(await p.getByText('En la cesta',{exact:true}).count(),0);
 await p.getByLabel('Domicilio',{exact:true}).selectOption('valladolid');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await c.setOffline(true);await p.reload();await p.getByText('Reboot 0.7.1',{exact:true}).waitFor();await p.locator('#nav-space').click();await p.locator('#show-shopping').click();await p.getByText('En la cesta',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Deshacer',exact:true}).click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).foodData[0].events.filter(e=>e.kind==='buy'&&!e.void).length===0);assert.equal((await state()).foodData[0].events.filter(e=>e.kind==='buy'&&!e.void).length,0);
 assert.deepEqual(errors,[]);console.log('Compra móvil y recarga sin conexión: OK');
}finally{await browser.close()}
