import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,read,write} from '../core.js';
import {mountCloud} from '../sync-ui.js';
import {SESSION} from '../sync.js';
test('interfaz de sincronización: login, importar avance compatible, estado visible y sesión cerrada',async()=>{
 const at=new Date(2026,11,26,8,21).getTime(),local=change(initial(),'context',{location:'valladolid',work:false,train:false},at),remote=change(local,'routineStep',{key:'am-blinds',operation:'done'},at);
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 write(storage,local);
 class Element{constructor(){this.value='';this.textContent='';this.hidden=false;this.open=false}reportValidity(){return true}scrollIntoView(){}}
 const elements=new Map(),get=k=>{if(!elements.has(k))elements.set(k,new Element());return elements.get(k)};
 const old={document:globalThis.document,window:globalThis.window,fetch:globalThis.fetch};
 let adopted=0,ready=0,requests=0;
 globalThis.document={getElementById:get,addEventListener(){}};globalThis.window={addEventListener(){}};
 globalThis.fetch=async(url,opts)=>{requests++;const data=url.includes('/token?')?{user:{id:'fixture',email:'fixture@example.invalid'},access_token:'token',refresh_token:'refresh',expires_in:3600}:url.includes('/logout')?null:[{revision:1,state:remote}];return {ok:true,text:async()=>JSON.stringify(data)}};
 try{
  const c=mountCloud({storage,blocked:()=>false,onState:()=>adopted++,canPull:()=>true,onReady:()=>ready++});await c.start();assert.equal(ready,1);assert.equal(requests,0);
  get('cloud-top').onclick();assert.equal(get('cloud-panel').open,true);
  get('cloud-email').value='fixture@example.invalid';get('cloud-password').value='fixture-password';
  get('cloud-login').onsubmit({preventDefault(){}});
  for(let i=0;i<30&&get('cloud-status').textContent!=='Sincronizado';i++)await new Promise(r=>setTimeout(r,5));
  assert.equal(get('cloud-top').textContent,'Sincronizado');assert.equal(get('cloud-login').hidden,true);assert.equal(adopted,1);
  assert.deepEqual(read(storage),remote);assert.equal(get('cloud-password').value,'');
  await get('cloud-logout').onclick();assert.equal(storage.getItem(SESSION),null);assert.deepEqual(read(storage),remote);assert.equal(get('cloud-login').hidden,false);
 }finally{Object.assign(globalThis,old)}
});
