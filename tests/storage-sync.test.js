import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,write,read} from '../core.js';
import {createSync,backup,META,CONFIRMED,BACKUPS,SESSION} from '../sync.js';
const map=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('archive failure prevents remote write, durable flight survives failed ack and retry is idempotent',async()=>{
 const local=map(),archive=map(),session={user:{id:'fixture'},access_token:'access',refresh_token:'refresh',expires_at:Math.floor(Date.now()/1000)+3600};
 const base=initial(),next=structuredClone(base);next.history.push({id:1,name:'synthetic',at:1,seconds:10,status:'done'});next.nextId=2;
 write(local,next);local.setItem(SESSION,JSON.stringify(session));
 const m={owner:'fixture',device:'device',revision:1,base};archive.setItem(META,JSON.stringify(m));archive.setItem(CONFIRMED,JSON.stringify(m));
 let remote={revision:1,state:base},updates=0,mode='before';const set=archive.setItem;
 archive.setItem=async(k,v)=>{if(k===META&&(mode==='before'||mode==='after'&&!JSON.parse(v).flight))throw Error('No se puede guardar');set(k,v)};
 const api={get:async()=>structuredClone(remote),update:async(s,revision,state,receipts)=>{assert.equal(revision,remote.revision);updates++;remote={revision:revision+1,state,receipts};return remote}};
 const engine=createSync(local,api,{archive});
 assert.equal(await engine.cycle(),false);assert.equal(updates,0);assert.deepEqual(read(local),next);
 mode='after';assert.equal(await engine.cycle(),false);assert.equal(updates,1);assert.ok(JSON.parse(archive.getItem(META)).flight);
 mode='ok';assert.equal(await engine.cycle(),true);assert.equal(updates,1);assert.deepEqual(read(local),next);assert.deepEqual(remote.state,next);assert.equal(JSON.parse(archive.getItem(META)).revision,2);
});
test('failed archive backup does not overwrite local conflict or apply choice',async()=>{
 const local=map(),archive=map(),base=initial();
 const next=structuredClone(base);next.history.push({id:1,name:'local',at:1,status:'done'});next.nextId=2;
 const remote=structuredClone(base);remote.history.push({id:1,name:'remote',at:1,status:'done'});remote.nextId=2;
 write(local,next);local.setItem(SESSION,JSON.stringify({user:{id:'fixture'},access_token:'a',refresh_token:'r',expires_at:Date.now()/1000+3600}));
 archive.setItem=async()=>{throw Error('archive quota')};
 const engine=createSync(local,{get:async()=>({revision:1,state:remote})},{archive});
 assert.equal(await engine.cycle(),false);assert.deepEqual(read(local),next);assert.equal(archive.getItem(BACKUPS),null);
});
