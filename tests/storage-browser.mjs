import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.REBOOT_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.REBOOT_CHROMIUM?{executablePath:process.env.REBOOT_CHROMIUM}:{}),args:['--no-sandbox']});
try {
 const context=await browser.newContext(),p=await context.newPage();
 const url=process.env.REBOOT_TEST_URL||'http://127.0.0.1:8765/';
 await p.goto(url+'tests/');
 const result=await p.evaluate(async()=>{
  const {createArchive,META,CONFIRMED,BACKUPS}=await import('/sync-storage.js?v=0.13.2');
  const {createSync,backup}=await import('/sync.js?v=0.13.2');
  const {KEY,initial,read}=await import('/core.js?v=0.13.2');
  const check=(v,m)=>{if(!v)throw Error(m)};
  const state=initial(),base=structuredClone(state);
  // A large realistic shape is unnecessary for quota: preserve an opaque
  // synthetic historical field byte-for-byte, with real unique history IDs.
  base.history=Array.from({length:1200},(_,i)=>({id:i+1,name:'Registro '+i+' '+ 'x'.repeat(650),at:1700000000000+i,seconds:60,status:'done'}));
  base.nextId=1201;
  const local=structuredClone(base);local.history.push({id:1201,name:'Pendiente',at:1700000002000,seconds:60,status:'done'});local.nextId++;
  const owner='synthetic',device='one',confirmed={owner,device,revision:1,base},meta={...confirmed,flight:{id:'receipt',state:local,revision:2}};
  const session={user:{id:owner},access_token:'test',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600};
  const oldBackup=[{at:1,reason:'copia previa',local:base,remote:null}];
  const values={[META]:JSON.stringify(confirmed),[CONFIRMED]:JSON.stringify(confirmed),[BACKUPS]:JSON.stringify(oldBackup)};
  localStorage.setItem(KEY,JSON.stringify(local));localStorage.setItem('reboot:session:v1',JSON.stringify(session));
  for(const [k,v] of Object.entries(values))localStorage.setItem(k,v);
  // Fill the real browser quota without touching any unrelated real storage.
  let filler=0;
  for(let size=262144;size>=1024;size/=2){while(true){try{localStorage.setItem('synthetic-filler','f'.repeat(filler+size));filler+=size}catch{break}}}
  let quota=false;try{localStorage.setItem(META,JSON.stringify(meta))}catch(e){quota=e.name==='QuotaExceededError'}
  check(quota,'expected real quota failure on old META write');
  // Simulate an interrupted IndexedDB write. Legacy copies must remain exact.
  const archive=createArchive(localStorage),put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(){throw new DOMException('synthetic failure','QuotaExceededError')};
  let failed=false;try{await archive.prepare()}catch{failed=true}finally{IDBObjectStore.prototype.put=put}
  check(failed,'migration must fail when write fails');
  for(const [k,v] of Object.entries(values))check(localStorage.getItem(k)===v,'legacy lost on failed transaction');
  check(await archive.readRaw(META)===null,'partial migration');
  await archive.prepare();
  for(const [k,v] of Object.entries(values)){check(localStorage.getItem(k)===null,'legacy not released');check(await archive.getItem(k)===v,'migrated value changed')}
  check(JSON.stringify(read(localStorage))===JSON.stringify(local),'current state changed');
  // A previously committed in-flight request whose response was lost.
  await archive.setItem(META,JSON.stringify(meta));
  let remote={revision:2,state:structuredClone(local),receipts:{[device]:'receipt'}},writes=0,status='';
  const api={get:async()=>structuredClone(remote),update:async()=>{writes++;throw Error('duplicate push')},create:async()=>{writes++;throw Error('duplicate create')}};
  const engine=createSync(localStorage,api,{archive,onStatus:s=>status=s});
  check(await engine.cycle()&&status==='Sincronizado','lost response not recovered');
  check(writes===0,'duplicate remote update');
  check(JSON.parse(await archive.getItem(META)).revision===2,'confirmation missing');
  check(JSON.stringify(read(localStorage))===JSON.stringify(local),'local pending history lost');
  await Promise.all([backup(archive,'duplicate',base),backup(createArchive(localStorage),'duplicate',base)]);
  check(JSON.parse(await archive.getItem(BACKUPS)).length===1,'duplicate backup');
  const newState=structuredClone(local);newState.history.push({id:1202,name:'Offline',at:1700000003000,status:'done',seconds:120});newState.nextId++;
  localStorage.setItem(KEY,JSON.stringify(newState));
  let offline=true;
  const second=createSync(localStorage,{get:async()=>{if(offline)throw Error('offline');return structuredClone(remote)},update:async(s,r,next,receipts)=>{check(r===remote.revision,'CAS');writes++;remote={revision:r+1,state:structuredClone(next),receipts};return remote}},{archive});
  check(!await second.cycle(),'offline incorrectly confirmed');offline=false;
  check(await second.cycle(),'pending edit not uploaded');
  check(writes===1&&remote.state.history.length===1202,'pending edit not preserved exactly once');
  return {filler,history:remote.state.history.length};
 });
 assert.equal(result.history,1202);
 // Reload a different tab, verify durable copies and no duplicate current data.
 const q=await context.newPage();await q.goto(url+'tests/');
 assert.deepEqual(await q.evaluate(async()=>{const {createArchive,META,BACKUPS}=await import('/sync-storage.js?v=0.13.2');const a=createArchive(localStorage);return [JSON.parse(await a.getItem(META)).revision,JSON.parse(await a.getItem(BACKUPS)).length,JSON.parse(localStorage.getItem('reboot:state:v1')).history.length]}),[3,1,1202]);
 // Old tab writes divergent legacy metadata: do not discard either copy.
 await q.evaluate(async()=>{const {createArchive,META}=await import('/sync-storage.js?v=0.13.2');const a=createArchive(localStorage);localStorage.setItem(META,'{"owner":"legacy"}');let failed=false;try{await a.prepare()}catch{failed=true}if(!failed||localStorage.getItem(META)!=='{"owner":"legacy"}'||JSON.parse(await a.readRaw(META)).revision!==3)throw Error('divergent legacy copy lost')});
 console.log('Cuota real agotada, migración abortada/reintentada, copia duradera, recibo perdido, cambios offline y deduplicación verificados.');
}finally{await browser.close()}
