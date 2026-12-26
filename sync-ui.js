import {createApi,createSync,BACKUPS,SESSION,META} from './sync.js?v=0.4.1';
import {URL,PUBLIC_KEY} from './sync-config.js?v=0.4.1';
import {read} from './core.js?v=0.4.1';

export function mountCloud({storage,blocked,onState,canPull,onReady=()=>{}}){
  const $=id=>document.getElementById(id);
  const api=createApi(URL,PUBLIC_KEY);
  const lock=fn=>globalThis.navigator?.locks?navigator.locks.request('reboot-sync-v1',fn):fn();
  let timer=null,authBusy=false,initializing=false;
  const report=(message,conflict)=>{
    $('cloud-status').textContent=message;
    $('cloud-top').textContent=message==='Sincronizado'?'Sincronizado':message.startsWith('Hay dos')?'Revisar sincronización':message.startsWith('Sin sincronizar')?'Sin sincronizar':message.startsWith('Sin cuenta')?'Conectar dispositivos':'Sincronización pendiente';
    $('cloud-conflict').hidden=!conflict;
    if(conflict){
      $('cloud-panel').open=true;
      const describe=s=>s?'registros: '+s.history.length+' · '+(s.active?'actividad en curso':'sin actividad en curso'):'sin versión compartida';
      $('cloud-conflict-text').textContent='Este dispositivo: '+describe(conflict.local)+'. Compartida: '+describe(conflict.remote?.state)+'.';
      $('cloud-use-remote').hidden=!conflict.remote;
    }
    refreshAccount();
  };
  const engine=createSync(storage,api,{onState,onStatus:report,lock,canPull});
  function refreshAccount(){
    let s=null;try{s=engine.session()}catch{$('cloud-message').textContent='Sesión local no reconocida.'}
    $('cloud-login').hidden=!!s;
    $('cloud-session').hidden=!s;
    $('cloud-account').textContent=s?.user?.email??'';
  }
  async function cycle(choice){
    if(blocked()||authBusy)return false;
    if(engine.isBusy()&&choice){$('cloud-message').textContent='Espera a que termine la comprobación y confirma de nuevo.';return false}
    const result=await engine.cycle(choice);
    return result;
  }
  function queue(){if(!engine.session())return;if(!engine.conflict()){$('cloud-top').textContent='Sincronización pendiente';$('cloud-status').textContent='Cambios pendientes de sincronizar'}clearTimeout(timer);timer=setTimeout(()=>cycle(),150)}
  async function authenticate(signup){
    if(authBusy||blocked()||!$('cloud-login').reportValidity())return;
    authBusy=true;
    const pass=$('cloud-password').value;
    $('cloud-message').textContent='Conectando…';
    try{
      const ok=await engine.login($('cloud-email').value.trim(),pass,signup);
      $('cloud-message').textContent=ok?'Cuenta conectada.':'Confirma tu correo y vuelve a entrar con la misma cuenta. Si no llega el correo, utiliza el correo de tu cuenta de Supabase.';
      $('cloud-password').value='';
    }catch(e){$('cloud-message').textContent=e.message}
    finally{authBusy=false;refreshAccount();if(engine.session())await cycle()}
  }
  $('cloud-login').onsubmit=e=>{e.preventDefault();authenticate(false)};
  $('cloud-signup').onclick=()=>authenticate(true);
  function reveal(){
    $('cloud-panel').open=true;
    $('cloud-panel').scrollIntoView?.({block:'start'});
  }
  $('cloud-top').onclick=reveal;
  $('cloud-retry').onclick=()=>cycle();
  $('cloud-use-remote').onclick=()=>cycle('cloud');
  $('cloud-use-local').onclick=()=>cycle('local');
  $('cloud-logout').onclick=async()=>{if(authBusy)return;authBusy=true;try{await engine.logout();$('cloud-message').textContent='Sesión cerrada. Los datos de este navegador siguen guardados.'}catch(e){$('cloud-message').textContent=e.message}finally{authBusy=false;refreshAccount()}};
  $('cloud-backup').onclick=()=>{
    try{
      const data={current:read(storage),backups:JSON.parse(storage.getItem(BACKUPS)??'[]'),conflict:engine.conflict()};
      const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=globalThis.URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='reboot-copia-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>globalThis.URL.revokeObjectURL(url),1000);
    }catch(e){$('cloud-message').textContent='No se pudo descargar: '+e.message}
  };
  refreshAccount();
  // A connected device must read the authoritative state before generating a new day.
  async function start(){
    if(engine.session()){
      initializing=true;$('cloud-top').textContent='Conectando…';
      try{await cycle()}finally{initializing=false;onReady()}
    }else onReady();
  }
  window.addEventListener('focus',()=>{if(engine.session())cycle()});
  window.addEventListener('online',()=>{if(engine.session())cycle()});
  window.addEventListener('storage',e=>{if([SESSION,META].includes(e.key))refreshAccount();if(e.key==='reboot:state:v1')queue()});
  document.addEventListener?.('visibilitychange',()=>{if(!document.hidden&&engine.session())cycle()});
  // Integrate with the existing timer to avoid a second recurring timer.
  let last=0;
  return {queue,start,reveal,hasSession:()=>!!engine.session(),initializing:()=>initializing,poll(now){if(now-last>=5000){last=now;if(engine.session())cycle()}}};
}
