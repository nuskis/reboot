import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {initial,change,day} from '../core.js';
import {CATALOG} from '../catalog.js';
const browser=await chromium.launch(process.env.REBOOT_CHROMIUM?{executablePath:process.env.REBOOT_CHROMIUM,args:['--no-sandbox']}:{});
const url='http://127.0.0.1:8765/',now=new Date('2026-12-27T15:00:00+01:00').getTime();
try{
 for(const days of [0,30,365]){
  const seed=change(initial(),'context',{location:'valladolid',work:false,train:false},now);
  const defs=CATALOG.filter(d=>!d.onDemand&&!d.dependent).slice(0,20);
  for(let i=days;i>=1;i--){const past=now-i*86400000;seed.contexts[day(past)]={location:'valladolid',work:false,train:false};for(const [j,d] of defs.entries())seed.history.push({id:10000+i*30+j,name:d.name,catalogKey:d.key,status:'done',at:past+j*60000,seconds:d.minutes*60,location:d.location});}
  // Isolate the same three controls at every history size. Full-catalogue timing is in action-benchmark.mjs.
  seed.excluded=CATALOG.map(d=>'catalog:'+d.key);
  let s=seed;
  for(const name of ['Prueba inicio','Prueba aplazar','Prueba omitir'])s=change(s,'add',{name,minutes:20},now);
  const c=await browser.newContext({timezoneId:'Europe/Madrid',viewport:{width:390,height:844},serviceWorkers:'block'});
  await c.route('**/*',async r=>{
    if(!r.request().url().startsWith(url))return r.abort();
    if(new URL(r.request().url()).pathname==='/planner.js'){
      const res=await r.fetch(),body=await res.text();
      return r.fulfill({response:res,body:body.replace('export function planDay(s,now,candidates,options={}){','export function planDay(s,now,candidates,options={}){globalThis.__plans=(globalThis.__plans||0)+1;')});
    }return r.continue();
  });
  await c.addInitScript(s=>localStorage.setItem('reboot:state:v1',JSON.stringify(s)),s);
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.clock.install({time:new Date(now)});
  await p.goto(url);await p.waitForFunction(()=>document.querySelector('#context-summary').textContent.includes('Valladolid'));
  const actions=p.locator('#actions'),menu=p.locator('#menu');
  const results={};
  async function measure(name,button,condition){
    await p.evaluate(()=>globalThis.__plans=0);
    const start=performance.now();await button.click();await p.waitForFunction(condition);
    results[name]={ms:Math.round(performance.now()-start),plans:await p.evaluate(()=>globalThis.__plans)};
  }
  assert.equal(await p.locator('#activity-title').innerText(),'Prueba inicio');
  await measure('start',actions.getByRole('button',{name:'Empezar',exact:true}),()=>!document.querySelector('#timer').hidden);
  assert.ok(results.start.plans<=4,'Previsión compartida, impacto, revalidación transaccional y render; no recalcular de nuevo: '+JSON.stringify(results.start));
  await p.evaluate(()=>globalThis.__plans=0);await p.clock.fastForward(4000);
  assert.equal(await p.evaluate(()=>globalThis.__plans),0,'El tick no debe planificar cada segundo');
  await measure('finish',actions.getByRole('button',{name:'Terminar',exact:true}),()=>document.querySelector('#timer').hidden);
  assert.equal(await p.locator('#activity-title').innerText(),'Prueba aplazar');
  await measure('defer',actions.getByRole('button',{name:'Aplazar',exact:true}),()=>document.querySelector('#activity-title').textContent==='Prueba omitir');
  await p.evaluate(()=>globalThis.__plans=0);await p.locator('#more').click();
  assert.equal(await p.evaluate(()=>globalThis.__plans),0,'Abrir el menú no recalcula el día');
  await measure('omit',menu.getByRole('button',{name:'Otra propuesta · omitir hoy',exact:true}),()=>document.querySelector('#activity-title').textContent!=='Prueba omitir');
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('reboot:state:v1')));
  assert.equal(saved.history.filter(h=>h.name==='Prueba inicio'&&h.status==='done').length,1);
  assert(saved.tasks.some(t=>t.name==='Prueba aplazar'&&t.deferred));
  assert.equal(saved.history.filter(h=>h.name==='Prueba omitir'&&h.status==='cancelled').length,1);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({history:seed.history.length,...results}));
  await c.close();
 }
}finally{await browser.close();}
