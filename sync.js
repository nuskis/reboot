import {KEY,initial,read} from './core.js?v=0.3.14';

export const META='reboot:sync:v1', SESSION='reboot:session:v1', BACKUPS='reboot:backups:v1';
const parse=(storage,key)=>JSON.parse(storage.getItem(key)??'null');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export const valid=s=>s&&s.schema===1&&Number.isInteger(s.nextId)&&Array.isArray(s.tasks)&&Array.isArray(s.history)&&Array.isArray(s.excluded);
export function decision(local,meta,remote){
  if(remote&&!valid(remote.state))throw Error('Datos remotos no reconocidos; no se modificarán.');
  if(!remote)return meta?.revision?'conflict':'create';
  if(equal(local,remote.state))return 'ack';
  if(!meta?.revision)return equal(local,initial())?'pull':'conflict';
  if(equal(local,meta.base))return 'pull';
  if(remote.revision===meta.revision&&equal(remote.state,meta.base))return 'push';
  return 'conflict';
}
export function backup(storage,reason,local,remote=null){
  const entries=parse(storage,BACKUPS)||[];
  // Never discard existing backups silently; if space runs out, abort the operation.
  if(!entries.some(x=>equal(x.local,local)&&equal(x.remote,remote))) {
    entries.push({at:Date.now(),reason,local,remote});
    storage.setItem(BACKUPS,JSON.stringify(entries));
  }
}
export function createApi(url,key,fetcher=fetch){
  const request=async(path,{token,method='GET',body,prefer}={})=>{
    const response=await fetcher(url+path,{method,headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...(prefer?{Prefer:prefer}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000)});
    const raw=await response.text();let data;try{data=raw?JSON.parse(raw):null}catch{throw Error('Respuesta no reconocida del servidor.')}
    if(!response.ok){const e=Error(data?.msg||data?.message||data?.error_description||'No se pudo conectar.');e.status=response.status;throw e}
    return data;
  };
  const path='/rest/v1/reboot_state';
  const filter=id=>'?user_id=eq.'+encodeURIComponent(id);
  return {
    login:(email,password)=>request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}}),
    signup:(email,password)=>request('/auth/v1/signup',{method:'POST',body:{email,password}}),
    refresh:refresh_token=>request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token}}),
    logout:token=>request('/auth/v1/logout?scope=local',{method:'POST',token}),
    get:async s=>(await request(path+filter(s.user.id)+'&select=revision,state',{token:s.access_token}))[0]??null,
    create:async(s,state)=>(await request(path,{method:'POST',token:s.access_token,prefer:'return=representation',body:{user_id:s.user.id,state,revision:1}}))[0],
    update:async(s,revision,state)=>(await request(path+filter(s.user.id)+'&revision=eq.'+revision,{method:'PATCH',token:s.access_token,prefer:'return=representation',body:{state,revision:revision+1,updated_at:new Date().toISOString()}}))[0]??null
  };
}
export function createSync(storage,api,{onState=()=>{},onStatus=()=>{},lock=fn=>fn()}={}){
  let busy=false, conflict=null;
  const session=()=>parse(storage,SESSION),meta=()=>parse(storage,META);
  function setSession(s){
    if(!s?.user?.id||!s.access_token||!s.refresh_token)throw Error('Sesión no válida.');
    const next={user:{id:s.user.id,email:s.user.email},access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at??Math.floor(Date.now()/1000)+(s.expires_in??3600)};
    storage.setItem(SESSION,JSON.stringify(next));return next;
  }
  async function currentSession(){
    const s=session();if(!s)return null;
    if(s.expires_at>Date.now()/1000+60)return s;
    try{return setSession(await api.refresh(s.refresh_token))}
    catch(e){if(e.status===400||e.status===401){storage.removeItem(SESSION);throw Error('Sesión caducada. Identifícate de nuevo; tus datos siguen guardados.')}throw e}
  }
  function ack(owner,remote){
    if(!remote||!valid(remote.state)||!Number.isSafeInteger(remote.revision))throw Error('Respuesta de sincronización inválida.');
    storage.setItem(META,JSON.stringify({owner,revision:remote.revision,base:remote.state}));
  }
  function pull(owner,local,remote){
    // Backup before overwriting, including a divergent first device snapshot.
    if(!meta()?.revision||!equal(local,meta()?.base))backup(storage,'antes de descargar',local,remote.state);
    storage.setItem(KEY,JSON.stringify(remote.state));ack(owner,remote);onState();
  }
  function checkOwner(s,m){
    if(m?.owner&&m.owner!==s.user.id)throw Error('Este navegador está vinculado a otra cuenta de Reboot. Usa esa cuenta para proteger sus datos.');
  }
  async function cycle(choice=null){
    if(busy)return false;busy=true;
    try{return await lock(async()=>{
      const s=await currentSession();if(!s){onStatus('Sin cuenta · datos locales');return false}
      let m=meta();checkOwner(s,m);
      const remote=await api.get(s);const local=read(storage);
      if(!m){backup(storage,'primera conexión',local);m={owner:s.user.id};storage.setItem(META,JSON.stringify(m))}
      let d=decision(local,m,remote);
      if(choice){
        // A choice applies only to the exact versions shown; a newer edit requires new review.
        if(!conflict||!equal(conflict.local,local)||!equal(conflict.remote,remote)){choice=null}
        else {backup(storage,'resolución de conflicto',local,remote?.state??null);d=choice==='cloud'&&remote?'pull':choice==='local'?(remote?'push':'create'):d}
      }
      if(d==='conflict'){conflict={local,remote};onStatus('Hay dos versiones distintas. Elige cuál conservar; ambas se guardarán.',conflict);return false}
      conflict=null;
      if(d==='pull')pull(s.user.id,local,remote);
      else if(d==='ack')ack(s.user.id,remote);
      else {
        const saved=d==='create'?await api.create(s,local):await api.update(s,remote.revision,local);
        if(!saved){onStatus('Otro dispositivo ha actualizado los datos. Se comprobará de nuevo.');return false}
        ack(s.user.id,saved);
        // Changes made during the request remain local and will be sent in the next cycle.
      }
      onStatus(equal(read(storage),meta()?.base)?'Sincronizado':'Cambios pendientes de sincronizar');return true;
    })}catch(e){onStatus('Sin sincronizar · '+e.message);return false}finally{busy=false}
  }
  return {cycle,session,conflict:()=>conflict,
    async login(email,password,signup=false){
      if(busy)throw Error('Espera a que termine la sincronización.');
      const result=await (signup?api.signup(email,password):api.login(email,password));
      if(!result.access_token)return false;
      checkOwner(result,meta());setSession(result);return true;
    },
    async logout(){
      if(busy)throw Error('Espera a que termine la sincronización.');
      const s=session();if(s)await api.logout(s.access_token);
      storage.removeItem(SESSION);conflict=null;onStatus('Sin cuenta · datos locales conservados');
    }
  };
}
