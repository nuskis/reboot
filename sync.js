import {acceptGoalBatches} from './goals.js?v=0.14.4';
import {KEY,initial,read,refresh} from './core.js?v=0.14.4';
import {mergeConcurrent} from './sync-merge.js?v=0.14.4';
import {definition} from './catalog.js?v=0.14.4';

import {META,BACKUPS,CONFIRMED} from './sync-storage.js?v=0.14.4';
export {META,BACKUPS,CONFIRMED};
export const SESSION='reboot:session:v1';
const parse=(storage,key)=>JSON.parse(storage.getItem(key)??'null');
const parseArchive=async(storage,key)=>JSON.parse(await storage.getItem(key)??'null');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export const valid=s=>s&&s.schema===1&&Number.isInteger(s.nextId)&&Array.isArray(s.tasks)&&Array.isArray(s.history)&&Array.isArray(s.excluded);
// A fresh plan is not independent progress. Only discard untouched generated
// rows when every explicit local context already exists identically in the cloud.
// Any unknown field, manual task, history, exclusion, preference or active timer
// is substantive and requires an explicit choice.
export function generatedOnly(local,remote){
  if(!valid(local)||local.active||local.history.length||local.excluded.length)return false;
  const allowed=new Set(['schema','nextId','tasks','active','excluded','history','contexts','homeIntroduced']);
  if(Object.keys(local).some(key=>!allowed.has(key)))return false;
  if(Object.entries(local.homeIntroduced??{}).some(([loc,date])=>remote.homeIntroduced?.[loc]!==date))return false;
  if(Object.entries(local.contexts??{}).some(([date,c])=>!equal(c,remote.contexts?.[date])))return false;
  const taskFields=new Set(['name','seconds','workDay','id','date','ready','catalogKey','location','requires','homePrerequisite','homeMealRepeat']);
  return local.tasks.every(t=>definition(t.catalogKey)&&t.name===definition(t.catalogKey).name&&Object.keys(t).every(k=>taskFields.has(k)));
}
// Recognize a pure recalculation, not an actual action. Replaying only
// timestamps present in newly generated rows or boundary records avoids
// treating distinct manual edits as equivalent.
export function refreshOnly(candidate,base){
  if(!valid(candidate)||!valid(base)||equal(candidate,base))return false;
  const ids=new Set(base.tasks.map(t=>t.id)),times=new Set([Date.now()]);
  for(const t of candidate.tasks)if(!ids.has(t.id)&&Number.isFinite(t.ready))times.add(t.ready);
  for(const h of candidate.history.slice(base.history.length))if(h.status==='dayEnded'&&Number.isFinite(h.at))times.add(h.at);
  if(times.size>8)return false;
  return [...times].some(now=>equal(candidate,refresh(base,now)));
}
export function decision(local,meta,remote){
  if(remote&&!valid(remote.state))throw Error('Datos remotos no reconocidos; no se modificarán.');
  if(!remote)return meta?.revision?'conflict':'create';
  if(equal(local,remote.state))return 'ack';
  if(!meta?.revision||!valid(meta.base))return equal(local,initial())||generatedOnly(local,remote.state)?'pull':'conflict';
  if(equal(local,meta.base))return 'pull';
  if(remote.revision===meta.revision&&equal(remote.state,meta.base))return 'push';
  if(refreshOnly(local,meta.base))return 'pull';
  if(refreshOnly(remote.state,meta.base))return 'push';
  return 'conflict';
}
export async function backup(storage,reason,local,remote=null){
  const append=raw=>{
    const entries=JSON.parse(raw??'[]');
    // Keep all recovery points; identical pairs are stored only once.
    if(entries.some(x=>equal(x.local,local)&&equal(x.remote,remote)))return raw;
    entries.push({at:Date.now(),reason,local,remote});
    return JSON.stringify(entries);
  };
  if(storage.updateItem)return storage.updateItem(BACKUPS,append);
  const raw=await storage.getItem(BACKUPS),next=append(raw);
  if(next!==raw)await storage.setItem(BACKUPS,next);
}
export function createApi(url,key,fetcher=fetch){
  const request=async(path,{token,method='GET',body,prefer}={})=>{
    const response=await fetcher(url+path,{method,cache:'no-store',headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...(prefer?{Prefer:prefer}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined});
    const raw=await response.text();let data;try{data=raw?JSON.parse(raw):null}catch{throw Error('Respuesta no reconocida del servidor.')}
    if(!response.ok){const e=Error(data?.msg||data?.message||data?.error_description||'No se pudo conectar.');e.status=response.status;throw e}
    return data;
  };
  // Receipts travel atomically with the state under the existing revision CAS.
  // Keep the application state schema unchanged; old clients preserve this
  // reserved field, and a rollback can still read the snapshot.
  const unpack=row=>{if(!row)return null;const {_rebootSync,...state}=row.state;return {...row,state,receipts:_rebootSync?.receipts??{}}};
  const pack=(state,receipts)=>receipts?{...state,_rebootSync:{receipts}}:state;
  const path='/rest/v1/reboot_state';
  const filter=id=>'?user_id=eq.'+encodeURIComponent(id);
  return {
    login:(email,password)=>request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}}),
    signup:(email,password)=>request('/auth/v1/signup',{method:'POST',body:{email,password}}),
    refresh:refresh_token=>request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token}}),
    logout:token=>request('/auth/v1/logout?scope=local',{method:'POST',token}),
    getGoalBatches:s=>request("/rest/v1/reboot_goal_inbox"+filter(s.user.id)+"&select=batch_id,payload&order=created_at.asc,batch_id.asc",{token:s.access_token}),
    getRevision:async s=>(await request(path+filter(s.user.id)+'&select=revision',{token:s.access_token}))[0]?.revision??null,
    get:async s=>unpack((await request(path+filter(s.user.id)+'&select=revision,state',{token:s.access_token}))[0]),
    create:async(s,state,receipts)=>unpack((await request(path,{method:'POST',token:s.access_token,prefer:'return=representation',body:{user_id:s.user.id,state:pack(state,receipts),revision:1}}))[0]),
    update:async(s,revision,state,receipts)=>unpack((await request(path+filter(s.user.id)+'&revision=eq.'+revision,{method:'PATCH',token:s.access_token,prefer:'return=representation',body:{state:pack(state,receipts),revision:revision+1,updated_at:new Date().toISOString()}}))[0])
  };
}
export function createSync(storage,api,{onState=()=>{},onVerified=()=>{},generation=()=>0,canCheck=()=>true,onStatus=()=>{},lock=fn=>fn(),canPull=()=>true,archive=storage}={}){
  let busy=false, conflict=null, pending=false, pendingChoice=null, lastInbox=null;
  const session=()=>parse(storage,SESSION),meta=()=>parseArchive(archive,META);
  function setSession(s){
    if(!s?.user?.id||!s.access_token||!s.refresh_token)throw Error('Sesión no válida.');
    const next={user:{id:s.user.id,email:s.user.email},access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at??Math.floor(Date.now()/1000)+(s.expires_in??3600)};
    storage.setItem(SESSION,JSON.stringify(next));return next;
  }
  async function currentSession(force=false){
    const s=session();if(!s)return null;
    if(!force&&s.expires_at>Date.now()/1000+60)return s;
    try{const result=await api.refresh(s.refresh_token);if(session()?.refresh_token!==s.refresh_token)return session();return setSession(result)}
    catch(e){if((e.status===400||e.status===401)&&session()?.refresh_token===s.refresh_token){storage.removeItem(SESSION);throw Error('Sesión caducada. Identifícate de nuevo; tus datos siguen guardados.')}throw e}
  }
  // Separate, owner-bound confirmed snapshot: recover a missing/partial
  // metadata entry without guessing an ancestor from two unrelated histories.
  async function remember(m){
    if(!m?.owner||!m.device||!Number.isSafeInteger(m.revision)||!valid(m.base))return;
    const saved={owner:m.owner,device:m.device,revision:m.revision,base:m.base};
    try{const prior=await parseArchive(archive,CONFIRMED);if(!equal(prior,saved))await archive.setItem(CONFIRMED,JSON.stringify(saved))}catch{/* optional redundancy; primary META remains authoritative */}
  }
  async function recover(s,m){
    let saved;try{saved=await parseArchive(archive,CONFIRMED)}catch{return m}
    if(!saved||!valid(saved.base)||!Number.isSafeInteger(saved.revision)||!saved.device)return m;
    checkOwner(s,saved);
    if(m?.flight||m?.revision&&valid(m.base))return m;
    if(m?.device&&m.device!==saved.device)return m;
    await archive.setItem(META,JSON.stringify(saved));return saved;
  }
  async function ack(owner,remote){
    if(!remote||!valid(remote.state)||!Number.isSafeInteger(remote.revision))throw Error('Respuesta de sincronización inválida.');
    const confirmed={owner,revision:remote.revision,base:remote.state,device:(await meta())?.device??crypto.randomUUID()};
    await archive.setItem(META,JSON.stringify(confirmed));await remember(confirmed);
  }
  async function pull(owner,local,remote){
    // Backup before overwriting, including a divergent first device snapshot.
    if(!(await meta())?.revision||!equal(local,(await meta())?.base))await backup(archive,'antes de descargar',local,remote.state);
    if(!equal(read(storage),local)||!canPull())throw Error('Los datos locales han cambiado; se volverá a comprobar.');
    storage.setItem(KEY,JSON.stringify(remote.state));await ack(owner,remote);onState();
  }
  function checkOwner(s,m){
    if(m?.owner&&m.owner!==s.user.id)throw Error('Este navegador está vinculado a otra cuenta de Reboot. Usa esa cuenta para proteger sus datos.');
  }
  async function verified(epoch,s){
    if(epoch!==generation()){onStatus('Comprobación pendiente al recuperar la página');return false}
    const base=(await meta())?.base,current=read(storage);
    if(epoch!==generation()){onStatus('Comprobación pendiente al recuperar la página');return false}
    if(!equal(current,base)){onStatus('Cambios pendientes de sincronizar');return true}
    // Import only after a confirmed common base; never bypass a conflicting
    // snapshot or replace existing goals. A second CAS cycle persists the batch.
    if(api.getGoalBatches&&canPull()&&(!lastInbox||lastInbox.owner!==s.user.id||Date.now()<lastInbox.at||Date.now()-lastInbox.at>=60000)){
      const batches=await api.getGoalBatches(s);
      if(!equal((await meta())?.base,base)||epoch!==generation()||session()?.user?.id!==s.user.id||session()?.access_token!==s.access_token||!equal(read(storage),base)){pending=true;return false;}
      if(!canPull())return false;
      const next=acceptGoalBatches(current,batches);
      lastInbox={owner:s.user.id,at:Date.now()};
      if(next!==current){await backup(archive,'antes de incorporar objetivos',current);if(!equal(read(storage),current)||!canPull()){pending=true;return false}storage.setItem(KEY,JSON.stringify(next));onState();pending=true;onStatus('Objetivos recibidos · guardando cambios');return false;}
    }
    // Acknowledgement is not enough: a suspended page can have stale memory
    // even when its persisted snapshot matches the server exactly.
    if(epoch!==generation()||onVerified(current)===false||!equal(read(storage),base)){
      onStatus('Actualización pendiente de mostrar');return false;
    }
    onStatus('Sincronizado');return true;
  }
  async function cycle(choice=null,expected=choice?conflict:null){
    // A user click during a poll must not disappear. Capture the precise
    // displayed versions now; a later revision still requires fresh consent.
    if(busy){if(choice&&expected)pendingChoice={choice,expected};else pending=true;return false}busy=true;
    try{return await lock(async()=>{
      if(!canCheck())return false;
      const epoch=generation();
      await archive.prepare?.();
      let s=await currentSession();if(!s){onStatus('Sin cuenta · datos locales');return false}
      let m=await meta();checkOwner(s,m);m=await recover(s,m);await remember(m);
      let remote;
      const assertCurrent=async()=>{
        if(session()?.user?.id!==s.user.id||session()?.access_token!==s.access_token)throw Error('La sesión ha cambiado; se volverá a comprobar.');
        if(!equal(await meta(),m)||epoch!==generation()||session()?.user?.id!==s.user.id||session()?.access_token!==s.access_token){pending=true;throw Error('Comprobación obsoleta; se volverá a comprobar.')}
      };
      const download=async()=>{
        // Only a clean, known base can use the inexpensive revision probe.
        if(!choice&&!conflict&&m?.revision&&!m.flight&&api.getRevision&&equal(read(storage),m.base)){
          const revision=await api.getRevision(s);await assertCurrent();
          if(revision===m.revision&&equal(read(storage),m.base))return {unchanged:true};
        }
        remote=await api.get(s);await assertCurrent();
        if(remote&&m?.revision&&remote.revision<m.revision)throw Error('Respuesta remota anterior a la revisión confirmada.');
        return {unchanged:false};
      };
      let result;
      try{result=await download()}catch(e){if(e.status!==401)throw e;s=await currentSession(true);if(!s)throw Error('Sesión caducada.');checkOwner(s,m);result=await download()}
      if(result.unchanged)return await verified(epoch,s);
      let local=read(storage);
      if(!m){await backup(archive,'primera conexión',local);m={owner:s.user.id,device:crypto.randomUUID()};await archive.setItem(META,JSON.stringify(m))}
      // A response may be lost after the database committed it. Recover the
      // acknowledged base from the durable in-flight snapshot before merging.
      if(m.flight&&remote&&(remote.receipts?.[m.device]===m.flight.id||equal(remote.state,m.flight.state))){
        await ack(s.user.id,{revision:m.flight.revision,state:m.flight.state});m=await meta();
      }
      let d=decision(local,m,remote);
      // A browser reset can remove the app key independently of its metadata.
      // An absent snapshot is not an explicit request to erase cloud progress.
      if(remote&&valid(m.base)&&!equal(m.base,initial())&&equal(local,initial())){
        await backup(archive,'recuperación de almacenamiento vacío',m.base,remote.state);d='pull';
      }
      let reason=!remote?'No se encuentra la versión compartida.':(!m.revision||!valid(m.base))?'No hay una versión común conocida de ambos dispositivos.':'Hay cambios incompatibles que no se pueden combinar sin riesgo.';
      if(!choice&&d==='conflict'&&remote&&m.revision&&valid(m.base)){
        const merged=mergeConcurrent(m.base,local,remote.state,message=>{reason=message});
        if(merged){
          if(!canPull()){onStatus('Actualización disponible · cierra el formulario para recibirla');return false}
          await backup(archive,'antes de combinar cambios',local,remote.state);
          // Persist the merged state before the request. If interrupted, the
          // old or new common base can be recovered without losing local data.
          if(!equal(read(storage),local)||!canPull()){pending=true;return false}
          storage.setItem(KEY,JSON.stringify(merged));
          await ack(s.user.id,remote);m=await meta();local=merged;
          onState();local=read(storage);
          d=equal(local,remote.state)?'ack':'push';
        }
      }
      if(choice){
        // A choice applies only to the exact versions shown; a newer edit requires new review.
        if(!expected||!equal(expected.local,local)||!equal(expected.remote,remote)){choice=null}
        else {await backup(archive,'resolución de conflicto',local,remote?.state??null);d=choice==='cloud'&&remote?'pull':choice==='local'?(remote?'push':'create'):d}
      }
      if(d==='conflict'){await backup(archive,'conflicto detectado',local,remote?.state??null);conflict={local,remote,reason,base:m.base??null};onStatus('Hay dos versiones distintas. Revisa los cambios antes de elegir.',conflict);return false}
      if(d==='pull'&&!canPull()){onStatus('Actualización disponible · cierra el formulario para recibirla',conflict);return false}
      conflict=null;
      if(d==='pull')await pull(s.user.id,local,remote);
      else if(d==='ack')await ack(s.user.id,remote);
      else {
        if(d==='push'&&remote.revision!==m.revision)await backup(archive,'recalculo remoto previo',local,remote.state);
        if(!equal(read(storage),local)){pending=true;return false}
        const device=m.device??crypto.randomUUID(),id=crypto.randomUUID();
        const receipts={...(remote?.receipts??{}),[device]:id};
        await archive.setItem(META,JSON.stringify({...m,device,flight:{id,state:local,revision:(remote?.revision??0)+1}}));
        if(session()?.user?.id!==s.user.id||epoch!==generation()){pending=true;return false}
        const saved=d==='create'?await api.create(s,local,receipts):await api.update(s,remote.revision,local,receipts);
        if(!saved){onStatus('Otro dispositivo ha actualizado los datos. Se comprobará de nuevo.');return false}
        if(session()?.user?.id!==s.user.id||(await meta())?.flight?.id!==id)throw Error('La sesión o el envío ha cambiado; se volverá a comprobar.');
        await ack(s.user.id,saved);
        // Changes made during the request remain local and will be sent in the next cycle.
      }
      return await verified(epoch,s);
    })}catch(e){onStatus('Sin sincronizar · '+e.message);return false}finally{busy=false;const queued=pendingChoice;pendingChoice=null;if(queued){pending=false;queueMicrotask(()=>cycle(queued.choice,queued.expected))}else if(pending){pending=false;queueMicrotask(()=>cycle())}}
  }
  return {cycle,session,conflict:()=>conflict,isBusy:()=>busy,
    async login(email,password,signup=false){
      if(busy)throw Error('Espera a que termine la sincronización.');
      busy=true;
      try{return await lock(async()=>{await archive.prepare?.();const result=await (signup?api.signup(email,password):api.login(email,password));
        if(!result.access_token)return false;
        checkOwner(result,await meta());let saved;try{saved=await parseArchive(archive,CONFIRMED)}catch{}checkOwner(result,saved);setSession(result);return true;
      })}finally{busy=false}
    },
    async logout(){
      // A click must not be discarded just because a periodic GET is running.
      pending=false;pendingChoice=null;
      while(busy)await new Promise(resolve=>setTimeout(resolve,25));
      busy=true;
      try{await lock(async()=>{const s=await currentSession();if(s)await api.logout(s.access_token);
        storage.removeItem(SESSION);conflict=null;pending=false;pendingChoice=null;onStatus('Sin cuenta · datos locales conservados');
      })}finally{busy=false}
    }
  };
}

