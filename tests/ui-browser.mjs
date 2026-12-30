import assert from 'node:assert/strict';
import {VERSION} from '../core.js';
import {acceptGoalBatches} from '../goals.js';
import {chromium} from 'playwright';
const browser=await chromium.launch(process.env.REBOOT_CHROMIUM?{executablePath:process.env.REBOOT_CHROMIUM,args:['--no-sandbox']}: {});
const url=process.env.REBOOT_TEST_URL||'http://127.0.0.1:8765/';
const date='2026-12-26';
const errors=[];
let p;
try {
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Madrid'});
 p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.clock.install({time:new Date(date+'T08:21:00+01:00')});
 await p.goto(url);
 const click=async (name,scope=p)=>scope.getByRole('button',{name,exact:true}).click();
 const dlg=p.locator('#dialog'),field=name=>dlg.getByLabel(name,{exact:true});
 const today=()=>p.locator('#nav-today').click();
 const plus=async id=>{await today();await p.locator('#add-menu-toggle').click();await p.locator('#'+id).click()};
 const settings=async()=>{await p.locator('#nav-space').click();await p.locator('#settings').click()};
 const dayMenu=async id=>{await today();await p.locator('#today-menu-toggle').click();await p.locator('#'+id).click()};
 const history=async page=>{await page.locator('#nav-space').click();await page.locator('#show-history').click()};
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
 const title=async expected=>p.waitForFunction(expected=>document.querySelector('#activity-title').textContent===expected,expected);
 const context=async (loc,work='no',train='no')=>{
  if(!await dlg.isVisible())await p.locator('#context-edit').click();
  await field('¿Dónde estás?').selectOption(loc);await field('¿Trabajas hoy?').selectOption(work);await field('¿Entrenas hoy?').selectOption(train);
  await click('Guardar día',dlg);await dlg.waitFor({state:'hidden'});
 };
 await context('valladolid');
 assert.equal(await p.locator('#next li').count(),2);assert.equal(await p.locator('#cloud-alert').isVisible(),false);
 const beforeNav=await state();
 await p.locator('#nav-space').click();assert.equal(await p.locator('#view-today').isVisible(),false);
 assert.equal(await p.locator('.space-tile').count(),9);assert(await p.locator('#show-food').isVisible());assert.equal(await p.locator('#show-shopping').isVisible(),false);assert(await p.locator('#show-economy').isVisible());assert.equal(await p.locator('#view-space #show-economy').count(),1);assert.match(await p.locator('#show-economy').innerText(),/Economía/);
 await today();assert.deepEqual(await state(),beforeNav);
 await plus('add-task');await field('Actividad').fill('Pendiente sintético');await field('Duración en minutos').fill('15');await click('Guardar tarea',dlg);await dlg.waitFor({state:'hidden'});
 assert((await state()).tasks.some(t=>t.name==='Pendiente sintético'));
 await plus('add-trip');assert.equal(await field('Tipo').inputValue(),'travel');await p.locator('#close').click();
 // Use a separate fixture for manual pending: remove it by existing exclusion path in state only for this synthetic test so the morning sequence stays unchanged.
 await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('reboot:state:v1'));s.tasks=s.tasks.filter(t=>t.name!=='Pendiente sintético');localStorage.setItem('reboot:state:v1',JSON.stringify(s))});await p.reload();

 await title('Abrir persianas');await click('Hecho',p.locator('#actions'));
 await title('Abrir ventanas para ventilar');await click('Hecho',p.locator('#actions'));
 await title('Ir al baño');await click('Empezar',p.locator('#actions'));
 await p.locator('#timer').waitFor({state:'visible'});await p.clock.fastForward(120000);
 await click('Terminar',p.locator('#actions'));await title('Beber un vaso de agua');
 assert.equal((await state()).history.filter(x=>x.routineKey==='am-bathroom'&&x.status==='done').length,1);
 await p.locator('#more').click();await click('Omitir paso hoy',p.locator('#menu'));await title('Lavarse la cara');
 await click('Aplazar paso',p.locator('#actions'));
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.routineKey==='am-face'&&h.status==='deferred'));
 await settings();await click('Frecuencia de rutinas',dlg);
 const selects=dlg.locator('select');await selects.nth(0).selectOption('valladolid');await selects.nth(1).selectOption('am-serum');await selects.nth(2).selectOption('3');
 await click('Guardar frecuencia',dlg);await p.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1'))?.preferences?.personalRoutines?.valladolid?.['am-serum']===3);await p.locator('#close').click();
 await plus('add');await field('Nombre').fill('Cita sintética');await field('Inicio').fill('11:00');await field('Fin').fill('11:30');await click('Guardar plan',dlg);await dlg.waitFor({state:'hidden'});
 assert((await state()).tasks.some(t=>t.name==='Cita sintética'&&t.fixedStart));
 await p.locator('#show-plan').click();assert.equal(await p.locator('#commitments-section').getAttribute('open'),null);
 await p.locator('#commitments-section summary').click();assert.match(await p.locator('#commitments').innerText(),/Cita sintética/);
 await p.locator('#tab-pending').click();assert(await p.locator('#pending').isVisible());assert.doesNotMatch(await p.locator('#pending').innerText(),/Cita sintética/);
 await p.locator('#tab-done').click();assert(await p.locator('#done-today').isVisible());assert.match(await p.locator('#done-today').innerText(),/Abrir persianas/);
 await p.locator('#tab-plan').click();assert(await p.locator('#full-plan').isVisible());
 await settings();assert.equal(await field('Energía hoy').count(),0);await field('Hora habitual de levantarme (opcional)').fill('07:00');await click('Guardar',dlg);await dlg.waitFor({state:'hidden'});
 assert.equal((await state()).preferences.wake.default,420);
 // Correct an accidental shower completion through the real history control.
 await plus('record');await field('Actividad').selectOption('shower');await click('Registrar como hecha',dlg);await dlg.waitFor({state:'hidden'});
 assert((await state()).history.some(h=>h.catalogKey==='shower'&&h.status==='done'));
 await history(p);
 await click('Deshacer registro',p.locator('#history .row').filter({hasText:'Ducharse'}));
 await p.waitForFunction(()=>!JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.catalogKey==='shower'&&h.status==='done'));
 assert((await state()).tasks.some(t=>t.catalogKey==='shower'));
 assert(await p.evaluate(async()=>{const {createArchive,BACKUPS}=await import('/sync-storage.js?v=0.13.2');return JSON.parse(await createArchive(localStorage).getItem(BACKUPS)).some(b=>b.reason==='corrección de historial')}));

 await dayMenu('prepare-tomorrow');const tomorrow=dlg.locator('select');await tomorrow.nth(0).selectOption('mataro');await tomorrow.nth(1).selectOption('no');await tomorrow.nth(2).selectOption('yes');
 await p.locator('#dialog-actions').getByRole('button').first().click();await p.waitForFunction(()=>document.querySelector('#dialog-title').textContent==='Mañana');
 assert.equal((await state()).contexts['2026-12-27'].location,'mataro');
 await click('+ Compromiso de mañana',dlg);await field('Nombre').fill('Cita mañana');await field('Inicio').fill('11:00');await field('Fin').fill('12:00');await click('Guardar plan',dlg);await p.waitForFunction(()=>document.querySelector('#dialog-title').textContent==='Mañana');
 assert((await state()).tasks.some(t=>t.name==='Cita mañana'&&t.date==='2026-12-27'));
 await p.locator('#close').click();await p.reload();assert.equal((await state()).preferences.wake.default,420);
 await p.clock.setSystemTime(new Date(date+'T22:16:00+01:00'));await p.clock.fastForward(16000);
 assert.equal(await p.locator('#night-routine').count(),0);assert(await p.locator('#activity-title').isVisible());
 await p.clock.setSystemTime(new Date('2026-12-27T09:30:00+01:00'));await p.clock.fastForward(16000);
 await p.waitForFunction(()=>/Mataró/.test(document.querySelector('#context-summary').textContent));assert(!await dlg.isVisible());
 assert((await state()).tasks.some(t=>t.name==='Cita mañana'));
 // Old and new clients read the same schema; browser must preserve persisted history after reload.
 assert((await state()).history.some(h=>h.routineKey==='am-blinds'));
 // Reversible migration: previous production client, same storage, then candidate again.
 const goalSeed=acceptGoalBatches(await state(),[{batch_id:'rollback',payload:[{id:'rollback',name:'Objetivo de reversión sintético',metric:'sum',period:'year',start:'2026-12-01',target:5}]}]);
 await p.evaluate(s=>localStorage.setItem('reboot:state:v1',JSON.stringify(s)),goalSeed);
 const before=await state();
 await p.goto(url+'legacy/');await p.getByText('Reboot 0.8.0',{exact:true}).waitFor();
 assert((await state()).history.some(h=>h.routineKey==='am-blinds'));
 await p.locator('#nav-space').click();await p.locator('#settings').click();await dlg.getByLabel('Hora habitual de levantarme (opcional)',{exact:true}).fill('07:15');await click('Guardar',dlg);await dlg.waitFor({state:'hidden'});
 await p.goto(url);await p.getByText('Reboot '+VERSION,{exact:true}).waitFor();
 const after=await state();assert.equal(after.preferences.wake.default,435);
 assert(before.history.every(h=>after.history.some(x=>x.id===h.id&&x.status===h.status)));
 assert(after.tasks.some(t=>t.name==='Cita mañana'));assert.deepEqual(after.goalData,before.goalData);
 await p.locator('#nav-space').click();await p.locator('#show-goals').click();await p.getByRole('button',{name:'Objetivo de reversión sintético',exact:true}).click();
 await p.getByRole('button',{name:'Registrar progreso',exact:true}).click();await field('Cantidad').fill('6');await click('Guardar progreso',dlg);await dlg.waitFor({state:'hidden'});assert.match(await p.locator('#goal-detail').innerText(),/6 \/ 5/);
 await p.getByRole('button',{name:'Editar objetivo',exact:true}).click();await field('Estado').selectOption('paused');await click('Guardar objetivo',dlg);await dlg.waitFor({state:'hidden'});assert.match(await p.locator('#goal-detail').innerText(),/Pausado/);
 // Regression of the screenshot: a timed legacy shower, older than the
 // visible ten rows, with an independent timer running and a closed old date.
 const old=await browser.newContext({timezoneId:'Europe/Madrid',viewport:{width:390,height:844}});
 const legacyPage=await old.newPage();legacyPage.on('pageerror',e=>errors.push(e.message));
 const oldTime=new Date(date+'T08:21:00+01:00').getTime();
 await legacyPage.clock.install({time:new Date(oldTime)});
 const legacySeed={schema:1,nextId:40,tasks:[{id:30,name:'Actividad en curso',seconds:1200,date,ready:oldTime}],active:{id:30,started:oldTime-60000,executionId:'legacy-timer'},excluded:[],contexts:{},history:[{id:1,name:'Ducharse',catalogKey:'shower',status:'done',seconds:180,at:oldTime-86400000},...Array.from({length:12},(_,i)=>({id:i+2,name:'Registro '+i,status:'done',seconds:null,at:oldTime-50000+i}))]};
 await old.addInitScript(s=>{if(!localStorage.getItem('reboot:state:v1'))localStorage.setItem('reboot:state:v1',JSON.stringify(s))},legacySeed);
 await legacyPage.goto(url);
 if(await legacyPage.locator('#dialog').isVisible())await legacyPage.locator('#close').click();
 await history(legacyPage);
 await click('Ver más historial',legacyPage.locator('#history'));
 await click('Deshacer registro',legacyPage.locator('#history .row').filter({hasText:'Ducharse'}));
 await legacyPage.waitForFunction(()=>!JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.catalogKey==='shower'));
 const corrected=await legacyPage.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
 assert.deepEqual(corrected.active,legacySeed.active);assert.equal(corrected.history.length,12);assert.equal(corrected.tasks[0].seconds,1200);
 await old.close();
 // Same-origin tabs: exercise two genuine clicks on the first step.
 const shared=await browser.newContext({timezoneId:'Europe/Madrid'});
 const [x,y]=await Promise.all([shared.newPage(),shared.newPage()]);
 for(const tab of [x,y]){tab.on('pageerror',e=>errors.push(e.message));await tab.clock.install({time:new Date(date+'T08:21:00+01:00')});}
 await x.goto(url);await x.locator('#fields select').nth(0).selectOption('valladolid');await x.locator('#fields select').nth(1).selectOption('no');await x.locator('#fields select').nth(2).selectOption('no');await x.getByRole('button',{name:'Guardar día'}).click();await x.locator('#dialog').waitFor({state:'hidden'});
 await y.goto(url);for(const tab of [x,y])await tab.waitForFunction(()=>document.querySelector('#activity-title').textContent==='Abrir persianas');
 await Promise.all([x,y].map(tab=>tab.locator('#actions').getByRole('button',{name:'Hecho',exact:true}).click()));
 await x.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.routineKey==='am-blinds'&&h.status==='done'));
 const result=await x.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));assert.equal(result.history.filter(h=>h.routineKey==='am-blinds'&&h.status==='done').length,1);
 await shared.close();
 await p.locator('#nav-space').click();await p.locator('#show-account').click();const downloadPromise=p.waitForEvent('download');await p.locator('#cloud-backup').click();const download=await downloadPromise;assert.match(download.suggestedFilename(),/^reboot-copia-/);
 assert.deepEqual(errors,[]);
 console.log('ACEPTACIÓN UI Chromium: acciones directas, cronómetro, aplazamiento, omisión, frecuencia, compromiso, preferencias, mañana, noche, cambio de fecha y recarga.');
} catch(e){if(p)console.log('UI diagnóstico:',await p.locator('#activity-title').innerText().catch(()=>''),await p.locator('#dialog-title').innerText().catch(()=>''),await p.locator('#dialog-error').innerText().catch(()=>''));throw e;} finally {await browser.close();}

