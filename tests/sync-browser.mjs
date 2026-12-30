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
 const plus=async(p,id)=>{await p.locator('#nav-today').click();await p.locator('#add-menu-toggle').click();await p.locator('#'+id).click()};
 const settings=async p=>{await p.locator('#nav-space').click();await p.locator('#settings').click()};
 const history=async p=>{await p.locator('#nav-space').click();await p.locator('#show-history').click()};
 const auth=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:session:v1')).access_token);
 assert.notEqual(await auth(a),await auth(b));
 if(!await a.locator('#dialog').isVisible())await a.locator('#context-edit').click();
 const context=a.locator('#fields select');
 await context.nth(0).selectOption('valladolid');await context.nth(1).selectOption('no');await context.nth(2).selectOption('no');
 await a.getByRole('button',{name:'Guardar día'}).click();await signed(a);
 await a.getByRole('button',{name:'Hecho',exact:true}).click();await signed(a);
 await awaitState(b,()=>JSON.parse(localStorage.getItem('reboot:state:v1'))?.history.some(h=>h.routineKey==='am-blinds'&&h.status==='done'));
 await b.waitForFunction(()=>/ventilar/i.test(document.querySelector('#activity-title').textContent));
 await a.getByRole('button',{name:'Hecho',exact:true}).click();await signed(a);
 await a.getByRole('button',{name:'Empezar',exact:true}).click();await signed(a);await refresh(b);
 await awaitState(b,()=>JSON.parse(localStorage.getItem('reboot:state:v1'))?.active?.routineStep==='am-bathroom');
 assert.equal((await state(a)).active.executionId,(await state(b)).active.executionId);
 assert(await b.locator('#timer').isVisible());await b.getByRole('button',{name:'Terminar',exact:true}).click();await signed(b);await refresh(a);
 await awaitState(a,()=>JSON.parse(localStorage.getItem('reboot:state:v1'))?.active===null);
 assert.equal((await state(a)).history.filter(h=>h.routineKey==='am-bathroom'&&h.status==='done').length,1);
 // A real accidental shower record travels to the second device. Correct
 // it there while a different timer is running; both states must converge.
 await plus(a,'record');await a.locator('#fields').getByLabel('Actividad').selectOption('shower');
 await a.getByRole('button',{name:'Registrar como hecha',exact:true}).click();await a.locator('#dialog').waitFor({state:'hidden'});await signed(a);await refresh(b);
 await awaitState(b,()=>JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.catalogKey==='shower'&&h.status==='done'));
 await a.getByRole('button',{name:'Empezar',exact:true}).click();await signed(a);await refresh(b);
 await awaitState(b,()=>!!JSON.parse(localStorage.getItem('reboot:state:v1')).active);
 const running=(await state(a)).active;
 await history(b);
 await b.locator('#history .row').filter({hasText:'Ducharse'}).getByRole('button',{name:'Deshacer registro',exact:true}).click();
 await signed(b);await refresh(a);
 for(const p of [a,b]){await awaitState(p,()=>{const s=JSON.parse(localStorage.getItem('reboot:state:v1'));return !s.history.some(h=>h.catalogKey==='shower'&&h.status==='done')&&s.tasks.some(t=>t.catalogKey==='shower')});assert.deepEqual((await state(p)).active,running);}
 await a.getByRole('button',{name:'Terminar',exact:true}).click();await signed(a);await refresh(b);
 await awaitState(b,()=>JSON.parse(localStorage.getItem('reboot:state:v1')).active===null);
 // Reproduce the 0.4.1 false conflict: offline correction vs independent realization.
 const register=async(p,key)=>{await plus(p,'record');await p.locator('#fields').getByLabel('Actividad').selectOption(key);await p.getByRole('button',{name:'Registrar como hecha',exact:true}).click();await p.locator('#dialog').waitFor({state:'hidden'});};
 await register(a,'shower');await signed(a);await refresh(b);
 await awaitState(b,()=>JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.catalogKey==='shower'));
 await mobile.setOffline(true);
 await history(a);
 await a.locator('#history .row').filter({hasText:'Ducharse'}).getByRole('button',{name:'Deshacer registro',exact:true}).click();
 await awaitState(a,()=>!JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.catalogKey==='shower'));
 await register(b,'reading');await signed(b);
 await mobile.setOffline(false);await refresh(a);await signed(a);await refresh(b);await signed(b);
 for(const p of [a,b])await awaitState(p,()=>{const s=JSON.parse(localStorage.getItem('reboot:state:v1'));return !s.history.some(h=>h.catalogKey==='shower')&&s.history.some(h=>h.catalogKey==='reading')&&s.tasks.some(t=>t.catalogKey==='shower')});
  // Independent offline preference edits. The other browser stays connected.
 await mobile.setOffline(true);
 await settings(a);await a.locator('#fields').getByLabel('Trabajo previsto hoy (minutos, opcional)').fill('300');
 await a.locator('#dialog-actions').getByRole('button',{name:'Guardar',exact:true}).click();await a.locator('#dialog').waitFor({state:'hidden'});await awaitState(a,()=>JSON.parse(localStorage.getItem('reboot:state:v1'))?.preferences?.workMinutes?.['2026-12-26']===300);
 await settings(b);await b.locator('#fields').getByLabel('Hora habitual de levantarme (opcional)').fill('07:00');
 await b.locator('#dialog-actions').getByRole('button',{name:'Guardar',exact:true}).click();await b.locator('#dialog').waitFor({state:'hidden'});await awaitState(b,()=>JSON.parse(localStorage.getItem('reboot:state:v1'))?.preferences?.wake?.default===420);await signed(b);
 await mobile.setOffline(false);await refresh(a);await signed(a);await refresh(b);await signed(b);
 for(const p of [a,b])await awaitState(p,()=>{const s=JSON.parse(localStorage.getItem('reboot:state:v1'));return s?.preferences?.workMinutes?.['2026-12-26']===300&&s?.preferences?.wake?.default===420});
 for(const p of [a,b])assert.equal((await state(p)).preferences.wake.default,420);
 // A genuine incompatible preference edit is NOT silently overwritten.
 await mobile.setOffline(true);
 const workMinutes=async(p,value)=>{await settings(p);await p.locator('#fields').getByLabel('Trabajo previsto hoy (minutos, opcional)').fill(value);await p.locator('#dialog-actions').getByRole('button',{name:'Guardar',exact:true}).click();await p.locator('#dialog').waitFor({state:'hidden'});};
 await workMinutes(a,'310');await workMinutes(b,'320');await signed(b);
 await mobile.setOffline(false);await refresh(a);
 await a.waitForFunction(()=>document.querySelector('#cloud-top').textContent==='Revisar sincronización');
 await a.locator('#cloud-alert').click();assert.match(await a.locator('#cloud-conflict-text').innerText(),/preferencias modificadas/);
 assert.equal((await state(a)).preferences.workMinutes['2026-12-26'],310);assert.equal((await state(b)).preferences.workMinutes['2026-12-26'],320);
 assert(await a.evaluate(async()=>{const {createArchive,BACKUPS}=await import('/sync-storage.js?v=0.13.2');return JSON.parse(await createArchive(localStorage).getItem(BACKUPS)).some(x=>x.reason==='conflicto detectado'&&x.local.preferences.workMinutes['2026-12-26']===310&&x.remote.preferences.workMinutes['2026-12-26']===320)}));
 await a.locator('#cloud-use-remote').click();await signed(a);
 assert.equal((await state(a)).preferences.workMinutes['2026-12-26'],320);
 await a.reload();await signed(a);assert.equal((await state(a)).history.filter(h=>h.routineKey==='am-blinds').length,1);

 // Same confirmed ancestor is recovered after metadata disappears on one browser.
 await mobile.setOffline(true);
 await a.evaluate(async()=>{const {createArchive,META}=await import('/sync-storage.js?v=0.13.2');await createArchive(localStorage).removeItem(META)});
 await history(a);
 await a.locator('#history .row').filter({hasText:'Leer'}).getByRole('button',{name:'Deshacer registro',exact:true}).click();
 await awaitState(a,()=>!JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.catalogKey==='reading'));
 await mobile.setOffline(false);await refresh(a);await signed(a);await refresh(b);await signed(b);
 for(const p of [a,b])await awaitState(p,()=>!JSON.parse(localStorage.getItem('reboot:state:v1')).history.some(h=>h.catalogKey==='reading'));
 assert.equal(await a.locator('#cloud-alert').isVisible(),false);
 // New incident: a stale/background mobile page displaying an overdue rest,
 // while the PC starts a shower. Seed only this disposable account.
 const at=Date.parse('2026-12-26T08:21:00+01:00'),later=at+161*60000+34000;
 const synthetic=change(initial(),'context',{location:'valladolid',work:false,train:false},at);
 synthetic.tasks=synthetic.tasks.filter(t=>t.catalogKey==='shower');
 synthetic.excluded=CATALOG.filter(t=>!['shower','rest'].includes(t.key)).map(t=>'catalog:'+t.key);
 const fixture=await api.login(f.email,f.password),old=await api.get(fixture);
 if(old.state.goalData)synthetic.goalData=old.state.goalData;
 assert(await api.update(fixture,old.revision,synthetic,old.receipts));
 for(const p of [a,b]){await refresh(p);await signed(p);await p.waitForFunction(()=>document.querySelector('#activity-title').textContent==='Ducharse')}
 await a.locator('#more').click();await a.getByRole('button',{name:'Descansar',exact:true}).click();
 await signed(a);await refresh(b);await signed(b);
 await b.waitForFunction(()=>document.querySelector('#activity-title').textContent==='Descansar');
 await a.evaluate(()=>{window.__testHidden=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__testHidden});document.dispatchEvent(new Event('visibilitychange'))});
 assert.notEqual(await a.locator('#cloud-top').innerText(),'Sincronizado');
 for(const p of [a,b])await p.clock.setSystemTime(new Date(later));
 await b.getByRole('button',{name:'Terminar',exact:true}).click();await signed(b);
 await b.waitForFunction(()=>document.querySelector('#activity-title').textContent==='Ducharse');
 await b.getByRole('button',{name:'Empezar',exact:true}).click();await signed(b);
 const showerState=await state(b);
 assert.equal(showerState.tasks.find(t=>t.id===showerState.active.id).catalogKey,'shower');
 assert.equal(await a.locator('#activity-title').innerText(),'Descansar');
 // Simulate persistence caught up but the suspended renderer missed storage.
 assert.equal(await a.evaluate(s=>{localStorage.setItem('reboot:state:v1',JSON.stringify(s));return document.querySelector('#activity-title').textContent},showerState),'Descansar');
 await a.evaluate(()=>{window.__testHidden=false;window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'))});
 await a.waitForFunction(()=>document.querySelector('#activity-title').textContent==='Ducharse'&&!document.querySelector('#timer').hidden);
 await signed(a);
 assert.deepEqual((await state(a)).active,showerState.active);
 assert.equal(await a.locator('#timer-label').innerText(),'Tiempo restante');
 assert(equal((await api.get(fixture)).state,await state(a)));
 await a.getByRole('button',{name:'Terminar',exact:true}).click();await signed(a);
 // Reverse direction without manual retry or reload.
 await b.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).active===null&&document.querySelector('#timer').hidden);
 await signed(b);
 assert.equal((await state(b)).history.filter(h=>h.catalogKey==='shower'&&h.status==='done').length,1);
 assert(equal(await state(a),await state(b)));assert(equal((await api.get(fixture)).state,await state(b)));
 // Genuine no-ancestor scenario: never infer a deletion from a shorter history.
 const beforeConflict=await api.get(fixture);
 await desktop.setOffline(true);
 await b.evaluate(async()=>{const {createArchive,META,CONFIRMED}=await import('/sync-storage.js?v=0.13.2');const archive=createArchive(localStorage);await archive.removeItem(META);await archive.removeItem(CONFIRMED);const s=JSON.parse(localStorage.getItem('reboot:state:v1'));s.history=s.history.filter(h=>h.catalogKey!=='shower');localStorage.setItem('reboot:state:v1',JSON.stringify(s));});
 await desktop.setOffline(false);await refresh(b);
 await b.waitForFunction(()=>document.querySelector('#cloud-top').textContent==='Revisar sincronización');
 assert(await b.locator('#cloud-alert').isVisible());
 await b.locator('#cloud-alert').click();
 assert.match(await b.locator('#cloud-conflict-text').innerText(),/versión común/);
 await b.locator('#cloud-differences summary').click();assert.match(await b.locator('#cloud-difference-list').innerText(),/Ducharse/);
 assert(equal((await api.get(fixture)).state,beforeConflict.state));assert(!(await state(b)).history.some(h=>h.catalogKey==='shower'));
 await b.locator('#cloud-use-remote').click();await signed(b);assert(equal(await state(b),beforeConflict.state));
 assert.equal(await b.locator('#cloud-alert').isVisible(),false);
 console.log('ACEPTACIÓN: recuperación de base confirmada y conflicto sin ancestro visible, sin sobrescritura; ambas copias preservadas.');
 // Private synthetic import: one batch, no duplicate, manual quantity both directions.
 const goalId='ci-books';
 for(const p of [a,b])await p.waitForFunction(id=>!!JSON.parse(localStorage.getItem('reboot:state:v1')).goalData?.goals?.[id],goalId,{timeout:30000});
 const openGoal=async p=>{await p.locator('#nav-space').click();await p.locator('#show-goals').click();await p.getByRole('button',{name:'Objetivo sintético de prueba',exact:true}).click();};
 await openGoal(a);await a.getByRole('button',{name:'Registrar progreso',exact:true}).click();
 await a.locator('#dialog').getByLabel('Cantidad',{exact:true}).fill('2');await a.getByRole('button',{name:'Guardar progreso',exact:true}).click();await signed(a);
 await b.waitForFunction(id=>Object.values(JSON.parse(localStorage.getItem('reboot:state:v1')).goalData.goals[id].records).some(r=>r.quantity===2),goalId);await signed(b);
 await openGoal(b);await b.getByText('Registros de progreso',{exact:true}).click();await b.getByRole('button',{name:'Corregir',exact:true}).click();
 await b.locator('#dialog').getByLabel('Cantidad',{exact:true}).fill('3');await b.getByRole('button',{name:'Guardar progreso',exact:true}).click();await signed(b);
 await a.waitForFunction(id=>Object.values(JSON.parse(localStorage.getItem('reboot:state:v1')).goalData.goals[id].records).some(r=>r.quantity===3),goalId);await signed(a);
 assert.equal(Object.keys((await state(a)).goalData.goals[goalId].records).length,1);assert.equal(Object.keys((await state(a)).goalData.imports).length,1);
 assert(equal(await state(a),await state(b)));assert(equal((await api.get(fixture)).state,await state(b)));
 assert.match(await a.locator('#goal-detail').innerText(),/3 \/ 5/);
 const inbox=await api.getGoalBatches(fixture);assert.equal(inbox.length,1);
 const denied=await fetch(URL+'/rest/v1/reboot_goal_inbox?select=batch_id',{headers:{apikey:PUBLIC_KEY}});assert(!denied.ok,'Acceso anónimo al buzón');
 const other=await fetch(URL+'/rest/v1/reboot_goal_inbox?user_id=eq.00000000-0000-0000-0000-000000000000&select=batch_id',{headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+fixture.access_token}});assert.deepEqual(await other.json(),[]);
 const forbidden=await fetch(URL+'/rest/v1/reboot_goal_inbox',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+fixture.access_token,'Content-Type':'application/json'},body:JSON.stringify({user_id:fixture.user.id,batch_id:crypto.randomUUID(),payload:[{id:'unauthorized'}]})});assert(!forbidden.ok,'Escritura no autorizada del buzón');
 console.log('ACEPTACIÓN: objetivos privados importados una vez, registro manual móvil, corrección PC, progreso visual y persistente bidireccional, RLS sin lectura anónima ni escritura autenticada.');
 // Separate synthetic work block, both parallel timers synchronized across sessions.
 const workAt=new Date('2026-12-26T14:00:00+01:00').getTime(),workSeed=change(initial(),'context',{location:'valladolid',work:true,train:false},workAt);
 const currentRemote=await api.get(fixture);workSeed.goalData=currentRemote.state.goalData;
 workSeed.tasks=workSeed.tasks.filter(t=>t.catalogKey==='work');workSeed.excluded=CATALOG.filter(t=>t.key!=='work').map(t=>'catalog:'+t.key);
 assert(await api.update(fixture,currentRemote.revision,workSeed,currentRemote.receipts));
 for(const p of [a,b]){await p.clock.setSystemTime(new Date(workAt));await refresh(p);await signed(p);await p.waitForFunction(()=>document.querySelector('#activity-title').textContent==='Trabajar');}
 await a.getByRole('button',{name:'Empezar',exact:true}).click();await signed(a);await b.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).active);
 await a.getByRole('button',{name:'Empezar caminadora',exact:true}).click();await signed(a);await b.getByRole('button',{name:/Parar caminadora/}).waitFor();
 for(const p of [a,b])await p.clock.setSystemTime(new Date(workAt+600000));
 await b.getByRole('button',{name:'Empezar formación de IA',exact:true}).click();await signed(b);await a.getByRole('button',{name:/Parar formación de IA/}).waitFor();
 for(const p of [a,b])await p.clock.setSystemTime(new Date(workAt+1200000));
 await a.getByRole('button',{name:'Terminar',exact:true}).click();await signed(a);
 await b.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).history.filter(h=>h.concurrent).length===2);await signed(b);
 const finished=await state(b);assert.equal(finished.active,null);assert.equal(finished.history.filter(h=>h.catalogKey==='work').length,1);assert(finished.history.find(h=>h.catalogKey==='work-walk').seconds>=1180&&finished.history.find(h=>h.catalogKey==="work-walk").seconds<1220);assert(finished.history.find(h=>h.catalogKey==='work-ai').seconds>=580&&finished.history.find(h=>h.catalogKey==="work-ai").seconds<620);
 assert(equal(await state(a),await state(b)));assert(equal((await api.get(fixture)).state,finished));console.log('ACEPTACIÓN: cronómetros simultáneos de trabajo, otro dispositivo inicia formación, cierre común y tiempos independientes sin duplicar jornada.');

 await api.logout(fixture.access_token);
 console.log('ACEPTACIÓN: descanso vencido en móvil suspendido, ducha iniciada en PC, recuperación pageshow/focus/visibility, convergencia visual y persistente, fin remoto sin recarga.');
 assert.deepEqual(errors,[]);
 console.log('ACEPTACIÓN: dos contextos Chromium reales, Auth/REST real, persianas, baño, cronómetro, fin remoto, corrección de ducha durante otro cronómetro, offline, preferencias concurrentes y recarga.');
 for(const p of [a,b]){await p.locator('#nav-space').click();await p.locator('#show-account').click();await p.locator('#cloud-logout').click();await p.waitForFunction(()=>!localStorage.getItem('reboot:session:v1'));}
 await Promise.all([mobile.close(),desktop.close()]);
} finally {await browser.close();}
