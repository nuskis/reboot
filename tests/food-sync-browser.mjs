// Acceptance gate: a REAL browser, two isolated contexts, real Reboot Auth/REST.
// No account or password committed. Use only a newly provisioned disposable
// @example.invalid account; run with a local static server on REBOOT_TEST_URL.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createApi,equal} from '../sync.js';
import {initial,change} from '../core.js';
import {CATALOG} from '../catalog.js';
import {URL,PUBLIC_KEY} from '../sync-config.js';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.REBOOT_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.REBOOT_CHROMIUM?{executablePath:process.env.REBOOT_CHROMIUM}:{}),args:['--no-sandbox']});
try {
 const file=process.env.REBOOT_TEST_ACCOUNT_FILE;
 if(!file)throw Error('Falta cuenta sintética exclusiva y autorizada.');
 const f=JSON.parse(fs.readFileSync(file,'utf8'));
 assert(f.email.endsWith('@example.invalid'));
 const api=createApi(URL,PUBLIC_KEY),probe=await api.login(f.email,f.password);
 assert.equal(probe.user.id,f.uid);assert.equal(await api.get(probe),null,'La cuenta de pruebas no está vacía');await api.logout(probe.access_token);
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Madrid'});
 const desktop=await browser.newContext({viewport:{width:1440,height:900},timezoneId:'Europe/Madrid'});
 const [a,b]=await Promise.all([mobile.newPage(),desktop.newPage()]);
 const errors=[];for(const p of [a,b])p.on('pageerror',e=>errors.push(e.message));
 const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
 const awaitState=(p,fn)=>p.waitForFunction(fn,{},{timeout:20000});
 const signed=async p=>{try{await p.waitForFunction(()=>document.querySelector('#cloud-top').textContent==='Sincronizado',{}, {timeout:30000})}catch(e){console.log('Estado de sincronización:',await p.locator('#cloud-status').innerText(),await p.locator('#dialog-error').innerText());throw e}};
 const openCloud=async p=>{
  const dlg=p.locator('#dialog');
  if(await dlg.isVisible())await dlg.getByRole('button',{name:'Conectar dispositivos',exact:true}).click();
  else {await p.locator('#nav-space').click();await p.locator('#show-account').click();}
 };
 const login=async p=>{
  await openCloud(p);
  await p.locator('#cloud-email').fill(f.email);
  await p.locator('#cloud-password').fill(f.password);
  await p.getByRole('button',{name:'Entrar',exact:true}).click();
  await signed(p);await p.locator('#nav-today').click();
 };
 const refresh=async p=>{
  await p.locator('#nav-space').click();await p.locator('#show-account').click();
  await p.locator('#cloud-retry').click();await p.locator('#nav-today').click();
 };
 for(const p of [a,b]){
  await p.clock.install({time:new Date('2026-12-26T08:21:00+01:00')});
  await p.goto(process.env.REBOOT_TEST_URL||'http://127.0.0.1:8765/');
  await login(p);
  if(p===b&&await p.locator('#dialog').isVisible())await p.locator('#close').click();
 }

 const auth=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:session:v1')).access_token);
 assert.notEqual(await auth(a),await auth(b));
 const dlg=a.locator('#dialog');
 if(!await dlg.isVisible())await a.locator('#context-edit').click();
 const context=a.locator('#fields select');
 await context.nth(0).selectOption('valladolid');await context.nth(1).selectOption('no');await context.nth(2).selectOption('no');
 await a.getByRole('button',{name:'Guardar día'}).click();await dlg.waitFor({state:'hidden'});await signed(a);
 await a.locator('#home-rating').click();await dlg.locator('fieldset').filter({hasText:'Cocina'}).getByRole('button',{name:'Bien',exact:true}).click();await dlg.getByRole('button',{name:'Guardar valoración'}).click();await dlg.waitFor({state:'hidden'});await signed(a);await refresh(b);
 await awaitState(b,()=>JSON.parse(localStorage.getItem('reboot:state:v1'))?.homeRatings?.valladolid?.kitchen?.value==='green');
 const db=b.locator('#dialog');await b.locator('#home-rating').click();await db.locator('fieldset').filter({hasText:'Baño'}).getByRole('button',{name:'Mal',exact:true}).click();await db.getByRole('button',{name:'Guardar valoración'}).click();await db.waitFor({state:'hidden'});await signed(b);await refresh(a);
 await awaitState(a,()=>JSON.parse(localStorage.getItem('reboot:state:v1'))?.homeRatings?.valladolid?.bathroom?.value==='red');
 const food=async p=>{await p.locator('#nav-space').click();await p.locator('#show-food').click()};
 const shop=async p=>{await food(p);await p.getByRole('button',{name:'Compra',exact:true}).click()};
 const pack={version:1,title:'Prueba sintética privada',products:[{id:'sample',name:'Producto sintético',unit:'g',category:'Prueba',storage:'despensa',reviewDays:5}],recipes:[{id:'sample-meal',name:'Plato sintético',slot:'lunch',types:['train','rest'],ingredients:[{options:['sample'],unit:'g',min:100,max:100}]}]};
 await food(a);await a.getByLabel('Recetario JSON').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack))});
 await a.getByRole('button',{name:'Importar recetario'}).click();await a.getByRole('button',{name:'Preparar nuevo menú',exact:true}).waitFor();await signed(a);await refresh(b);
 await awaitState(b,()=>JSON.parse(localStorage.getItem('reboot:state:v1'))?.foodData?.[0]?.recipes?.some(r=>r.id==='sample-meal'));
 await a.getByRole('button',{name:'Preparar nuevo menú',exact:true}).click();
 for(const date of ['2026-12-26','2026-12-27','2026-12-28'])await a.getByLabel('Entrenamiento '+date).selectOption('no');
 await a.getByRole('button',{name:'Confirmar menú y preparar compra',exact:true}).click();await a.getByRole('heading',{name:'Menú actual'}).waitFor();await signed(a);await refresh(b);
 await awaitState(b,()=>!!JSON.parse(localStorage.getItem('reboot:state:v1'))?.foodData?.[0]?.block?.menu);
 await shop(a);await a.getByRole('button',{name:'Comprado',exact:true}).click();await signed(a);await refresh(b);
 await awaitState(b,()=>JSON.parse(localStorage.getItem('reboot:state:v1')).foodData[0].block.lists.valladolid.some(e=>e.status==='bought'));
 await shop(b);await b.getByRole('button',{name:'Comprados (1)',exact:true}).click();await b.getByRole('button',{name:'Deshacer',exact:true}).click();await signed(b);await refresh(a);
 await awaitState(a,()=>JSON.parse(localStorage.getItem('reboot:state:v1')).foodData[0].block.lists.valladolid.some(e=>e.status==='pending'));
 await food(a);await a.getByRole('button',{name:'Comer fuera',exact:true}).click();await signed(a);await refresh(b);
 await awaitState(b,()=>Object.values(JSON.parse(localStorage.getItem('reboot:state:v1')).foodData[0].block.outside).some(Boolean));
 await food(b);await b.getByRole('button',{name:'Comer en casa',exact:true}).click();await signed(b);await refresh(a);
 await awaitState(a,()=>Object.values(JSON.parse(localStorage.getItem('reboot:state:v1')).foodData[0].block.outside).every(v=>!v));
 // 0.13.2: move existing recovery keys back to their pre-upgrade layout
 // on the isolated device, leave an offline UI edit, and exhaust local quota.
 if(process.env.GITHUB_REF==='refs/heads/candidate/0.13.2'){
   await mobile.setOffline(true);
   await food(a);await a.getByRole('button',{name:'Comer fuera',exact:true}).click();
   await awaitState(a,()=>Object.values(JSON.parse(localStorage.getItem('reboot:state:v1')).foodData[0].block.outside).some(Boolean));
   const pending=await state(a);
   await a.evaluate(async()=>navigator.locks.request('reboot-sync-v1',async()=>{
     const {createArchive,META,CONFIRMED,BACKUPS}=await import('/sync-storage.js?v=0.13.2');
     const archive=createArchive(localStorage);
     for(const key of [META,CONFIRMED,BACKUPS]){const raw=await archive.getItem(key);await archive.removeItem(key);if(raw!==null)localStorage.setItem(key,raw)}
     let len=0;for(let size=262144;size>=1024;size/=2){while(true){try{localStorage.setItem('synthetic-filler','x'.repeat(len+size));len+=size}catch{break}}}
     let quota=false;try{localStorage.setItem(META,localStorage.getItem(META)+'x'.repeat(65536))}catch(e){quota=e.name==='QuotaExceededError'}
     if(!quota)throw Error('No se reprodujo la cuota real');
   }));
   await mobile.setOffline(false);await a.reload();await signed(a);await refresh(b);await signed(b);
   await awaitState(b,()=>Object.values(JSON.parse(localStorage.getItem('reboot:state:v1')).foodData[0].block.outside).some(Boolean));
   for(const p of [a,b])assert.deepEqual((await state(p)).foodData,pending.foodData);
   assert(await a.evaluate(async()=>{const {createArchive,META,CONFIRMED,BACKUPS}=await import('/sync-storage.js?v=0.13.2');const ar=createArchive(localStorage);return [META,CONFIRMED,BACKUPS].every(k=>localStorage.getItem(k)===null)&&!!await ar.getItem(META)&&!!await ar.getItem(CONFIRMED)&&!!await ar.getItem(BACKUPS)}));
   await a.evaluate(()=>localStorage.removeItem('synthetic-filler'));
   console.log('Cuota real y migración de copia previa en dispositivo offline; convergencia con segundo navegador y Supabase.');
 }
 const sa=await state(a),sb=await state(b);assert.deepEqual(sa.foodData,sb.foodData);assert.deepEqual(sa.homeRatings,sb.homeRatings);
 const remote=await api.login(f.email,f.password);assert.deepEqual((await api.get(remote)).state.foodData,sa.foodData);await api.logout(remote.access_token);
 assert.deepEqual(errors,[]);console.log('Dos navegadores: importación, compra, corrección remota, registro y reversión convergen con Supabase real.');
}finally{await browser.close()}

