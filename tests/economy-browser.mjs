import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createApi,equal} from '../sync.js';
import {URL,PUBLIC_KEY} from '../sync-config.js';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.REBOOT_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.REBOOT_CHROMIUM?{executablePath:process.env.REBOOT_CHROMIUM}:{}),args:['--no-sandbox']});
const file=process.env.REBOOT_TEST_ACCOUNT_FILE,fixture=file?JSON.parse(fs.readFileSync(file,'utf8')):null;
try{
 const url=process.env.REBOOT_TEST_URL||'http://127.0.0.1:8765/';
 const ctx=await browser.newContext({viewport:{width:320,height:740},timezoneId:'Europe/Madrid',acceptDownloads:true});
 const a=await ctx.newPage(),errors=[];a.on('pageerror',e=>errors.push(e.message));
 const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
 const signed=p=>p.waitForFunction(()=>document.querySelector('#cloud-top').textContent==='Sincronizado',{}, {timeout:30000});
 const launch=async p=>{await p.clock.install({time:new Date('2026-12-26T10:00:00+01:00')});await p.goto(url);await p.locator('#activity-title').waitFor();
   if(fixture){
     assert(fixture.email.endsWith('@example.invalid'));
     if(await p.locator('#dialog').isVisible())await p.locator('#dialog').getByRole('button',{name:'Conectar dispositivos',exact:true}).click();
     else{await p.locator('#nav-space').click();await p.locator('#show-account').click()}
     await p.locator('#cloud-email').fill(fixture.email);await p.locator('#cloud-password').fill(fixture.password);await p.getByRole('button',{name:'Entrar',exact:true}).click();await signed(p);
   }
   if(await p.locator('#dialog').isVisible())await p.locator('#close').click();
 };
 const open=async p=>{await p.locator('#nav-space').click();await p.locator('#show-economy').click()};
 const click=async(p,name)=>{const area=p.locator('#economy-content');const target=area.getByRole('button',{name,exact:true});if(!(await target.isVisible())&&await area.getByRole('button',{name:'Gestión',exact:true}).isVisible()){await area.getByRole('button',{name:'Gestión',exact:true}).click()}await target.click()};
 const form=p=>p.locator('#economy-content form');
 const fill=(p,label,value)=>form(p).getByLabel(label,{exact:true}).fill(value);
 const save=async p=>{await click(p,'Guardar');await form(p).waitFor({state:'hidden'})};
 const unlock=async p=>{await fill(p,'PIN (6–12 cifras)','123456');await click(p,'Desbloquear');await p.locator('#economy-content').getByRole('button',{name:'Gestión',exact:true}).waitFor()};
 await launch(a);await open(a);
 await fill(a,'PIN (6–12 cifras)','123456');await fill(a,'Repite el PIN','123456');await click(a,'Crear PIN');
 await a.locator('.economy-toolbar').getByRole('button',{name:'Configuración inicial',exact:true}).waitFor();assert.equal(await a.locator('.economy-toolbar button:visible').count(),2);assert.equal(await a.locator('#economy-management-menu').isVisible(),false);await a.getByText('Presupuesto inicial aún sin configurar.',{exact:true}).waitFor();
 await click(a,'Añadir primera cuenta');await fill(a,'Nombre de la cuenta','Cuenta sintética A');await fill(a,'Saldo inicial (€)','1000');await fill(a,'Fecha del saldo inicial','2026-12-25');await save(a);
 await click(a,'Añadir cuenta');await fill(a,'Nombre de la cuenta','Cuenta sintética B');await form(a).getByLabel('Tipo de cuenta',{exact:true}).selectOption('saving');await fill(a,'Saldo inicial (€)','200');await save(a);
 await click(a,'Actualizar saldos');await fill(a,'Cuenta sintética A · saldo real (€)','890');await fill(a,'Cuenta sintética B · saldo real (€)','300');await save(a);
 await a.locator('#economy-content .food-panel').filter({hasText:'Cuenta sintética A'}).getByRole('button',{name:'Ver cuenta',exact:true}).click();
 await click(a,'Registrar movimiento');await fill(a,'Importe (€)','10');await form(a).getByLabel('Categoría',{exact:true}).selectOption('Alimentación');await fill(a,'Concepto (opcional)','Compra sintética');await save(a);
 await click(a,'Registrar movimiento');await form(a).getByLabel('Tipo',{exact:true}).selectOption('transfer');const e=(await state(a)).economyData;
 await form(a).getByLabel('Cuenta de destino',{exact:true}).selectOption(e.accounts[1].id);await fill(a,'Importe (€)','100');await save(a);
 assert.equal((await state(a)).economyData.movements.length,2);
 await a.locator('#economy-content').getByText('Conciliada a esa fecha',{exact:true}).waitFor();
 await click(a,'Ocultar importes');assert(!/890,00|100,00|10,00/.test(await a.locator('#economy-content').innerText()));await click(a,'Mostrar importes');
 const row=a.locator('#economy-content .food-panel').filter({hasText:'Compra sintética'});await row.getByRole('button',{name:'Editar',exact:true}).click();await fill(a,'Importe (€)','11');await save(a);
 assert.equal((await state(a)).economyData.movements.find(m=>m.concept==='Compra sintética').amount,1100);
 await row.getByRole('button',{name:'Editar',exact:true}).click();await fill(a,'Importe (€)','10');await save(a);
 await click(a,'Bloquear');await fill(a,'PIN (6–12 cifras)','654321');await click(a,'Desbloquear');await a.getByText('PIN incorrecto.',{exact:true}).waitFor();await unlock(a);
 await a.locator('#economy-back').click();assert(!await a.locator('#economy-content').innerText());await open(a);await unlock(a);

 await click(a,'Presupuestos');await click(a,'Configurar presupuesto');await fill(a,'Ingresos mensuales estimados (€)','1800');await fill(a,'Alimentación (€)','200');await fill(a,'Deudas (€)','100');await save(a);
 await click(a,'‹ Resumen');await click(a,'Pagos y suscripciones');await click(a,'Añadir previsión');await fill(a,'Concepto','Cuota sintética');await form(a).getByLabel('Categoría',{exact:true}).selectOption('Deudas');await fill(a,'Importe previsto (€)','50');await fill(a,'Día del mes','25');await save(a);
 const planned=(await state(a)).economyData.planning.payments[0];
 await click(a,'‹ Resumen');await click(a,'Hipoteca y préstamos');await click(a,'Añadir hipoteca o préstamo');await fill(a,'Nombre','Hipoteca sintética');await fill(a,'Capital pendiente inicial (€)','10000');await fill(a,'Cuota mensual (€), opcional','50');await fill(a,'TIN anual (%), opcional','3');await form(a).getByLabel('Cuota prevista vinculada',{exact:true}).selectOption(planned.id);await save(a);
 await click(a,'Confirmar capital pendiente');await fill(a,'Capital pendiente (€)','9900');await save(a);
 await click(a,'‹ Resumen');await click(a,'Movimientos');await click(a,'Registrar movimiento');await fill(a,'Importe (€)','50');await form(a).getByLabel('Categoría',{exact:true}).selectOption('Deudas');await form(a).getByLabel('Previsión vinculada (opcional)',{exact:true}).selectOption(planned.id);await save(a);
 assert.equal((await state(a)).economyData.movements.length,3);
 await click(a,'‹ Resumen');await click(a,'Pagos y suscripciones');await a.locator('#economy-content').getByText(/Movimiento vinculado · importe real 50,00/).waitFor();await click(a,'Ocultar importes');assert(!/50,00|9900|9.900/.test(await a.locator('#economy-content').innerText()));await click(a,'Mostrar importes');await click(a,'‹ Resumen');
 assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile overflow');

 const dashboard=a.locator('#economy-content');
 const cash=dashboard.locator('.economy-row').filter({hasText:'Dinero disponible tras obligaciones'});assert.match(await cash.innerText(),/840,00/);await cash.getByText('Próximos 30 días · sin nómina fechada',{exact:true}).waitFor();
 const reserve=dashboard.locator('.economy-row').filter({hasText:'Obligaciones pendientes'});assert.match(await reserve.innerText(),/50,00/);
 assert.equal(await dashboard.locator('.food-panel button').count(),0,'no management buttons in dashboard panels');
 assert.equal(await dashboard.locator('.economy-toolbar button:visible').count(),3);assert.equal(await dashboard.locator('#economy-management-menu').isVisible(),false);
 await click(a,'Gestión');assert.equal(await dashboard.locator('#economy-management-menu').isVisible(),true);await dashboard.getByRole('button',{name:'Cuentas',exact:true}).focus();await a.keyboard.press('Escape');assert.equal(await dashboard.locator('#economy-management-menu').isVisible(),false);
 await click(a,'Patrimonio');await click(a,'Actualizar valor de vivienda');await fill(a,'Valor de mercado estimado (€)','25000');await fill(a,'Precio de compra (€), opcional','18000');await save(a);
 await click(a,'‹ Resumen');await dashboard.getByText('Evolución del patrimonio',{exact:true}).waitFor();assert(await dashboard.locator('.economy-plot').count()>0);assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'dashboard mobile overflow');
 await click(a,'Ocultar importes');assert.equal(await dashboard.locator('.economy-plot').count(),0);assert(!/25.000|25000|18.000/.test(await dashboard.innerText()));await click(a,'Mostrar importes');
 const beforeHistory=(await state(a)).economyData;
 const archive={version:1,months:[{month:'2026-11',through:'2026-11-30',balances:[{id:beforeHistory.accounts[0].id,amount:12345}],income:45678,expense:32100,uncertain:1200}]};
 await click(a,'Cargar histórico');await fill(a,'Histórico JSON',JSON.stringify(archive));await save(a);
 const afterHistory=(await state(a)).economyData;assert.deepEqual({...afterHistory,historicalMonths:undefined},{...beforeHistory,historicalMonths:undefined});
 await dashboard.getByText('Corrientes con extracto',{exact:true}).first().waitFor();
 assert(await dashboard.getByText('2026-11',{exact:true}).count()>0);await dashboard.getByText('Importes sin clasificar',{exact:true}).click();await dashboard.getByText(/2026-11 · importe sin clasificar: 12,00/).waitFor();
 const balancePlot=dashboard.locator('.food-panel').filter({has:a.getByRole('heading',{name:'Evolución de saldo y ahorro',exact:true})});
 assert.equal(await balancePlot.locator('.economy-plot-trend').count(),1,'only known current-account data are joined');
 const incomePlot=dashboard.locator('.food-panel').filter({has:a.getByRole('heading',{name:'Ingresos y gastos mensuales',exact:true})});
 assert.equal(await incomePlot.locator('.economy-plot-bar').count(),4,'two grouped columns per historical/current month');assert.equal(await incomePlot.locator('.economy-axis-zero').count(),1);
 assert.equal(await incomePlot.locator('details.economy-chart-details').first().getAttribute('open'),null);
 await incomePlot.getByText('Ver importes mensuales',{exact:true}).click();await incomePlot.getByRole('cell',{name:/456,78/}).waitFor();await incomePlot.getByText('Ver importes mensuales',{exact:true}).click();
 assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'chart viewport overflow');
 await click(a,'Cargar histórico');await fill(a,'Histórico JSON',JSON.stringify(archive));await save(a);assert.deepEqual((await state(a)).economyData,afterHistory);
 await click(a,'Ocultar importes');assert(!/123,45|456,78|321,00|12,00/.test(await dashboard.innerText()));await click(a,'Mostrar importes');
 await click(a,'Previsión anual');await dashboard.getByText('Previsión de los próximos 12 meses',{exact:true}).waitFor();assert(await dashboard.locator('.economy-chart-month').count()>=12);await click(a,'‹ Resumen');
 if(fixture){
   await signed(a);const desktop=await browser.newContext({viewport:{width:1280,height:800},timezoneId:'Europe/Madrid'});const b=await desktop.newPage();b.on('pageerror',e=>errors.push(e.message));await launch(b);await open(b);await unlock(b);
   assert.deepEqual((await state(b)).economyData,(await state(a)).economyData);
   await click(b,'Cuentas');await b.locator('#economy-content .food-panel').filter({hasText:'Cuenta sintética A'}).getByRole('button',{name:'Ver cuenta',exact:true}).click();
   await b.locator('#economy-content .food-panel').filter({hasText:'Compra sintética'}).getByRole('button',{name:'Editar',exact:true}).click();await fill(b,'Importe (€)','12');await save(b);await signed(b);
   await a.waitForFunction(()=>JSON.parse(localStorage.getItem('reboot:state:v1')).economyData.movements.some(x=>x.amount===1200),{}, {timeout:30000});await signed(a);
   assert.deepEqual((await state(b)).economyData,(await state(a)).economyData);
   const api=createApi(URL,PUBLIC_KEY),s=await api.login(fixture.email,fixture.password);assert(equal((await api.get(s)).state.economyData,(await state(a)).economyData));await api.logout(s.access_token);
 }
 await a.reload();if(fixture)await signed(a);if(await a.locator('#dialog').isVisible())await a.locator('#close').click();await open(a);await unlock(a);assert.equal((await state(a)).economyData.movements.length,3);assert.equal((await state(a)).economyData.planning.debts[0].observations[0].amount,990000);assert.equal((await state(a)).economyData.planning.property.observations[0].amount,2500000);assert.equal((await state(a)).economyData.historicalMonths[0].income,45678);
 await a.locator('#economy-back').click();await a.locator('#show-account').click();await a.locator('#cloud-backup').click();await a.locator('#economy-export-dialog').waitFor();await a.locator('#economy-export-cancel').click();await a.waitForFunction(()=>document.querySelector('#cloud-message').textContent.includes('Exportación económica no autorizada.'));
 await a.locator('#cloud-backup').click();await a.locator('#economy-export-pin').fill('123456');const download=a.waitForEvent('download');await a.locator('#economy-export-form').getByRole('button',{name:'Autorizar',exact:true}).click();assert.match((await download).suggestedFilename(),/^reboot-copia-/);
 assert.deepEqual(errors,[]);console.log('Economía: PIN, ocultación, conciliación, transferencia, corrección, recarga y exportación'+(fixture?', dos dispositivos y Supabase real':' local')+' verificados.');
}finally{await browser.close()}
