import {backupPins,verifyPin} from './economy.js?v=0.14.3';
import {createApi,createSync,BACKUPS,SESSION,META,CONFIRMED,equal} from './sync.js?v=0.14.3';
import {URL,PUBLIC_KEY} from './sync-config.js?v=0.14.3';
import {compareVersions} from './sync-compare.js?v=0.14.3';
import {read} from './core.js?v=0.14.3';

export function mountCloud({storage,archive=storage,blocked,onState,onVerified,canPull,onReady=()=>{},onReveal=()=>{}}){
  const $=id=>document.getElementById(id);
  const api=createApi(URL,PUBLIC_KEY);
  const lock=fn=>globalThis.navigator?.locks?navigator.locks.request('reboot-sync-v1',fn):fn();
  let timer=null,authBusy=false,initializing=false,epoch=0,last=0,lastVerified=0,suspended=false,failures=0;
  const visible=()=>!document.hidden&&!suspended;
  const connected=()=>globalThis.navigator?.onLine!==false;
  function invalidate(message='Comprobando los datos compartidos…'){
    lastVerified=0;
    if(engine.session()&&!engine.conflict()){$('cloud-top').textContent='Sincronización pendiente';$('cloud-status').textContent=message}
  }
  const report=(message,conflict)=>{
    if(!conflict&&message!=='Sincronizado'&&!message.startsWith('Sin cuenta'))conflict=engine.conflict();
    const alert=$('cloud-alert');
    if(message==='Sincronizado'||message.startsWith('Sin cuenta'))failures=0;
    else if(message.startsWith('Sin sincronizar')&&!/obsoleta|sesión ha cambiado/.test(message))failures++;
    alert.hidden=!conflict&&!(message.startsWith('Sin sincronizar')&&(failures>=3||/caducada|otra cuenta|no reconocid|inválida|guardar|copias de recuperación|quota/i.test(message)));
    alert.textContent=conflict?'Revisar sincronización · dos versiones':message;

    if(message==='Sincronizado'){
      if(!visible()||!connected())message='Comprobación pendiente al recuperar la página';
      else lastVerified=Date.now();
    }else lastVerified=0;
    $('cloud-status').textContent=message;
    if($('cloud-message').textContent==='Comprobando la versión seleccionada…'&&message==='Sincronizado')$('cloud-message').textContent='';
    $('cloud-top').textContent=message==='Sincronizado'?'Sincronizado':conflict?'Revisar sincronización':message.startsWith('Sin sincronizar')?'Sin sincronizar':message.startsWith('Sin cuenta')?'Conectar dispositivos':'Sincronización pendiente';
    $('cloud-conflict').hidden=!conflict;
    if(conflict){
      $('cloud-panel').open=true;
      $('cloud-difference-list').textContent=compareVersions(conflict.local,conflict.remote?.state).join('\n');
      const describe=s=>{
        if(!s)return 'sin versión compartida';
        if(!conflict.base)return s.history.length+' registros · '+(s.active?'actividad en curso':'sin actividad en curso');
        const base=conflict.base;
        const names=(records,other)=>{
          const key=h=>[h.id,h.at,h.status,h.routineKey].join('|'),index=new Map();
          for(const h of other){const k=key(h);if(!index.has(k))index.set(k,[]);index.get(k).push(h)}
          return records.filter(h=>h.reason!=='routine-resolved'&&h.reason!=='reassess'&&!index.get(key(h))?.some(x=>equal(x,h)));
        };
        const added=names(s.history,base.history),removed=names(base.history,s.history);
        const short=rows=>rows.slice(-3).map(h=>h.name).join(', ')+(rows.length>3?' y '+(rows.length-3)+' más':'');
        const changes=[added.length?'registros nuevos: '+short(added):'',removed.length?'registros corregidos: '+short(removed):'',!equal(s.active,base.active)?'cronómetro modificado':'',!equal(s.preferences,base.preferences)?'preferencias modificadas':'',!equal(s.contexts,base.contexts)?'contexto modificado':'',!equal(s.tasks,base.tasks)?'plan modificado':'',!equal(s.closed,base.closed)?'cierre de día modificado':'',!equal(s.excluded,base.excluded)?'exclusiones modificadas':'',!equal(s.goalData,base.goalData)?'objetivos modificados':''].filter(Boolean);
        return changes.join(' · ')||'sin cambios relevantes';
      };
      $('cloud-conflict-text').textContent=(conflict.reason||'Existen cambios incompatibles.')+' Este dispositivo: '+describe(conflict.local)+'. Compartida: '+describe(conflict.remote?.state)+'.';
      $('cloud-use-remote').hidden=!conflict.remote;
    }
    refreshAccount();
  };
  const engine=createSync(storage,api,{archive,onState,onVerified,generation:()=>epoch,canCheck:()=>!authBusy&&visible()&&connected(),onStatus:report,lock,canPull});
  function refreshAccount(){
    let s=null;try{s=engine.session()}catch{$('cloud-message').textContent='Sesión local no reconocida.'}
    $('cloud-login').hidden=!!s;
    $('cloud-session').hidden=!s;
    $('cloud-account').textContent=s?.user?.email??'';
    $('goal-account-id').textContent=s?.user?.id??'';
  }
  async function cycle(choice){
    if(blocked()||authBusy||!visible()||!connected())return false;
    if(choice&&engine.isBusy())$('cloud-message').textContent='Comprobando la versión seleccionada…';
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
    onReveal();
    $('cloud-panel').open=true;
    $('cloud-panel').scrollIntoView?.({block:'start'});
  }
  $('cloud-top').onclick=reveal;
  $('cloud-alert').onclick=reveal;
  $('cloud-retry').onclick=()=>cycle();
  $('cloud-use-remote').onclick=()=>cycle('cloud');
  $('cloud-use-local').onclick=()=>cycle('local');
  $('cloud-logout').onclick=async()=>{if(authBusy)return;authBusy=true;epoch++;invalidate('Cerrando sesión…');try{await engine.logout();$('cloud-message').textContent='Sesión cerrada. Los datos de este navegador siguen guardados.'}catch(e){$('cloud-message').textContent=e.message}finally{authBusy=false;refreshAccount()}};
  $('cloud-backup').onclick=async()=>{
    try{
      const data=await lock(async()=>{
        const result={current:read(storage),conflict:engine.conflict()};
        // Even when migration cannot complete, export both versions and the
        // original in-flight request. Never include the session or tokens.
        const parse=raw=>{try{return JSON.parse(raw??'null')}catch{return raw}};
        for(const [key,name] of [[META,'metadata'],[CONFIRMED,'confirmed'],[BACKUPS,'backups']]){
          try{result[name]=parse(await (archive.readRaw?archive.readRaw(key):archive.getItem(key)))}catch(e){result.archiveError=e.message}
          if(archive!==storage&&storage.getItem(key)!==null){result.legacy??={};result.legacy[name]=parse(storage.getItem(key))}
        }
        result.backups??=[];return result;
      });
      for(const pin of backupPins(data)){
        const entered=await new Promise(resolve=>{
          const dialog=$('economy-export-dialog'),input=$('economy-export-pin'),form=$('economy-export-form');let value=null;
          input.value='';form.onsubmit=e=>{e.preventDefault();value=input.value;dialog.close()};$('economy-export-cancel').onclick=()=>dialog.close();
          dialog.onclose=()=>{input.value='';resolve(value)};dialog.showModal();
        });
        if(entered===null||!await verifyPin(entered,pin))throw Error('Exportación económica no autorizada.');
      }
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
  function pause(){epoch++;invalidate('Comprobación pendiente al recuperar la página')}
  function resume(){
    if(!visible()||!engine.session())return;
    epoch++;invalidate();
    last=Date.now();cycle();
  }
  window.addEventListener('focus',resume);
  window.addEventListener('online',resume);
  window.addEventListener('offline',()=>{epoch++;invalidate('Sin conexión · cambios locales conservados')});
  window.addEventListener('pagehide',()=>{suspended=true;pause()});
  window.addEventListener('pageshow',()=>{suspended=false;resume()});
  window.addEventListener('storage',e=>{if(e.key===SESSION){refreshAccount();if(!engine.session())report('Sin cuenta · datos locales');else resume()}if(e.key===META)invalidate();if(e.key==='reboot:state:v1')queue()});
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden)pause();else resume()});
  // Integrate with the existing timer: check revisions, not whole histories.
  return {queue,start,reveal,hasSession:()=>!!engine.session(),initializing:()=>initializing,poll(now){
    if(!engine.session()||!visible()||!connected())return;
    if(lastVerified&&(now<lastVerified||now-lastVerified>15000))invalidate();
    if(now<last||now-last>=5000){last=now;cycle()}
  }};
}

