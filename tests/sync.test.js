import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,elapsed,schedule,read,write} from '../core.js';
import {createSync,decision,equal,BACKUPS,META,SESSION,createApi} from '../sync.js';
const at=new Date(2026,11,26,8,21).getTime();
const session={user:{id:'test-user',email:'test@example.invalid'},access_token:'access',refresh_token:'refresh',expires_at:Math.floor(Date.now()/1000)+3600};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
function fixtures(){
 let remote=null,offline=false;
 const copy=x=>structuredClone(x);
 const api={login:async()=>session,get:async()=>{if(offline)throw Error('offline');return copy(remote)},create:async(s,state)=>{if(remote)throw Error('duplicate');return remote={revision:1,state:copy(state)}},update:async(s,r,state)=>remote?.revision===r?(remote={revision:r+1,state:copy(state)}):null,logout:async()=>{}};
 const device=()=>{const local=storage();local.setItem(SESSION,JSON.stringify(session));let status='',conflict=null;const engine=createSync(local,api,{onStatus:(s,c)=>{status=s;conflict=c}});return {local,engine,status:()=>status,conflict:()=>conflict}};
 return {api,device,offline:v=>{offline=v},remote:()=>remote};
}
const context=()=>change(initial(),'context',{location:'valladolid',work:false,train:false},at);
test('móvil a PC: persianas hechas, siguiente actividad, temporizador, preferencias y mañana idénticos',async()=>{
 const f=fixtures(),phone=f.device(),pc=f.device();
 let s=change(context(),'routineStep',{key:'am-blinds',operation:'done'},at);
 s=change(s,'routineStep',{key:'am-bathroom',operation:'start'},at+60000);
 s=change(s,'prepareTomorrow',{date:day(at,1),location:'mataro',work:false,train:true,wake:420},at+60000);
 write(phone.local,s);assert.equal(await phone.engine.cycle(),true);assert.equal(await pc.engine.cycle(),true);
 assert.deepEqual(read(pc.local),s);assert.equal(elapsed(read(pc.local),at+120000),60);
 assert.ok(read(pc.local).history.some(h=>h.routineKey==='am-blinds'&&h.status==='done'));
 const done=change(read(pc.local),'finish',{},at+180000);write(pc.local,done);
 await pc.engine.cycle();await phone.engine.cycle();
 assert.deepEqual(read(phone.local),done);assert.ok(!read(phone.local).active);
 assert.equal(read(phone.local).history.filter(h=>h.routineKey==='am-blinds').length,1);
});
test('primer enlace divergente exige decisión, conserva las dos copias, no mezcla IDs',async()=>{
 const f=fixtures(),phone=f.device(),pc=f.device();
 const p=change(context(),'routineStep',{key:'am-blinds',operation:'done'},at),c=context();
 write(phone.local,p);write(pc.local,c);await phone.engine.cycle();assert.equal(await pc.engine.cycle(),false);
 assert.deepEqual(read(pc.local),c);assert.ok(pc.conflict());
 await pc.engine.cycle('cloud');assert.deepEqual(read(pc.local),p);
 assert.ok(JSON.parse(pc.local.getItem(BACKUPS)).some(x=>equal(x.local,c)&&equal(x.remote,p)));
 assert.deepEqual(f.remote().state,p);
});
test('offline conserva cambios, los envía al recuperar conexión',async()=>{
 const f=fixtures(),a=f.device(),b=f.device();write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 f.offline(true);const changed=change(read(b.local),'routineStep',{key:'am-blinds',operation:'done'},at);write(b.local,changed);
 assert.equal(await b.engine.cycle(),false);assert.deepEqual(read(b.local),changed);
 f.offline(false);await b.engine.cycle();await a.engine.cycle();assert.deepEqual(read(a.local),changed);
});
test('ediciones concurrentes: no sobrescritura, elección obsoleta no se aplica',async()=>{
 const f=fixtures(),a=f.device(),b=f.device();write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 const x=change(read(a.local),'routineStep',{key:'am-blinds',operation:'done'},at);
 const y=change(read(b.local),'routineStep',{key:'am-bathroom',operation:'done'},at);
 write(a.local,x);write(b.local,y);await a.engine.cycle();await b.engine.cycle();assert.ok(b.conflict());
 const z=change(x,'preferences',{energy:'low'},at);write(a.local,z);await a.engine.cycle();
 await b.engine.cycle('local');assert.deepEqual(f.remote().state,z);assert.deepEqual(read(b.local),y);
 await b.engine.cycle('local');assert.deepEqual(f.remote().state,y);
 assert.ok(JSON.parse(b.local.getItem(BACKUPS)).some(k=>equal(k.local,y)&&equal(k.remote,z)));
});
test('cambio durante subida no se pierde y se publica después',async()=>{
 const f=fixtures(),a=f.device();write(a.local,context());await a.engine.cycle();
 const x=change(read(a.local),'routineStep',{key:'am-blinds',operation:'done'},at);write(a.local,x);
 const y=change(x,'preferences',{energy:'low'},at);
 const prev=f.api.update;f.api.update=async(...args)=>{write(a.local,y);return prev(...args)};
 await a.engine.cycle();assert.deepEqual(read(a.local),y);assert.deepEqual(f.remote().state,x);
 f.api.update=prev;await a.engine.cycle();assert.deepEqual(f.remote().state,y);
});
test('protección ante otra cuenta y remoto desaparecido o inválido',async()=>{
 const f=fixtures(),a=f.device();write(a.local,context());await a.engine.cycle();
 a.local.setItem(SESSION,JSON.stringify({...session,user:{id:'other'}}));
 assert.equal(await a.engine.cycle(),false);assert.match(a.status(),/otra cuenta/);
 assert.equal(decision(initial(),{revision:2,base:initial()},null),'conflict');
 assert.throws(()=>decision(initial(),null,{revision:1,state:{}}),/no reconocidos/);
});
test('orden de claves JSONB no produce conflicto; revisión CAS usa usuario y revisión',async()=>{
 assert.ok(equal({b:1,a:2},{a:2,b:1}));
 let called;const api=createApi('https://example.invalid','public',async(url,opts)=>{called={url,opts};return {ok:true,text:async()=> '[]'}});
 assert.equal(await api.update(session,4,initial()),null);
 assert.match(called.url,/user_id=eq.test-user&revision=eq.4/);
 assert.equal(called.opts.headers.Authorization,'Bearer access');
 assert.equal(JSON.parse(called.opts.body).revision,5);
});
