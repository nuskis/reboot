import {createApi,createSync,BACKUPS,SESSION,META} from './sync.js?v=0.3.14';
import {URL,PUBLIC_KEY} from './sync-config.js?v=0.3.14';
import {read} from './core.js?v=0.3.14';

export function mountCloud({storage,blocked,onState}){
  const $=id=>document.getElementById(id);
  const api=createApi(URL,PUBLIC_KEY);
  const lock=fn=>globalThis.navigator?.locks?navigator.locks.request('reboot-sync-v1',fn):fn();
  let timer=null,authBusy=false;
  const report=(message,conflict)=>{
    $('cloud-status').textContent=message;
    $('cloud-conflict').hidden=!conflict;
    if(conflict){
      $('cloud-panel').open=true;
      const describe=s=>s?'registros: '+s.history.length+' · '+(s.active?'actividad en curso':'sin actividad en curso'):'sin versión compartida';
      $('cloud-conflict-text').textContent='Este dispositivo: '+describe(conflict.local)+'. Compartida: '+describe(conflict.remote?.state)+'.';
      $('cloud-use-remote').hidden=!conflict.remote;
    }
    refreshAccount();
  };
  const engine=createSync(storage,api,{onState,onStatus:report,lock});
  function refreshAccount(){
    let s=null;try{s=engine.session()}catch{$('cloud-message').textContent='Sesión local no reconocida.'}
    $('cloud-login').hidden=!!s;
    $('cloud-session').hidden=!s;
    $('cloud-account').textContent=s?.user?.email??'';
  }
  function cycle(choice){if(!blocked()&&!authBusy)return engine.cycle(choice)}
  function queue(){if(!engine.session())return;clearTimeout(timer);timer=setTimeout(()=>cycle(),350)}
  async function authenticate(signup){
    if(authBusy||blocked()||!$('cloud-login').reportValidity())return;
    authBusy=true;
    const pass=$('cloud-password').value;
    $('cloud-message').textContent='Conectando…';
    try{
      const ok=await engine.login($('cloud-email').value.trim(),pass,signup);
      $('cloud-message').textContent=ok?'Cuenta conectada.':'Confirma tu correo y vuelve a entrar con la misma cuenta. Si no llega el correo, utiliza el correo de tu cuenta de Supabase.';
      if(ok)$('cloud-password').value='';
    }catch(e){$('cloud-message').textContent=e.message}
    finally{authBusy=false;refreshAccount();if(engine.session())cycle()}
  }
  $('cloud-login').onsubmit=e=>{e.preventDefault();authenticate(false)};
  $('cloud-signup').onclick=()=>authenticate(true);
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
  // No network requests are made for unconnected local users.
  if(engine.session())cycle();
  window.addEventListener('focus',()=>{if(engine.session())cycle()});
  window.addEventListener('online',()=>{if(engine.session())cycle()});
  window.addEventListener('storage',e=>{if([SESSION,META].includes(e.key))refreshAccount()});
  // Integrate with the existing timer to avoid a second recurring timer.
  let last=0;
  return {queue,poll(now){if(now-last>=15000){last=now;if(engine.session())cycle()}}};
}
