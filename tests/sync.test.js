import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,change,day,elapsed,schedule,read,write,refresh} from '../core.js';
import {createSync,decision,equal,BACKUPS,META,SESSION,createApi} from '../sync.js';
const at=new Date(2026,11,26,8,21).getTime();
const session={user:{id:'test-user',email:'test@example.invalid'},access_token:'access',refresh_token:'refresh',expires_at:Math.floor(Date.now()/1000)+3600};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
function fixtures(){
 let remote=null,offline=false;
 const copy=x=>structuredClone(x);
 const api={login:async()=>session,get:async()=>{if(offline)throw Error('offline');return copy(remote)},create:async(s,state)=>{if(remote)throw Error('duplicate');return remote={revision:1,state:copy(state)}},update:async(s,r,state)=>remote?.revision===r?(remote={revision:r+1,state:copy(state)}):null,logout:async()=>{}};
 const device=(opts={})=>{const local=storage();local.setItem(SESSION,JSON.stringify(session));let status='',conflict=null;const engine=createSync(local,api,{onStatus:(s,c)=>{status=s;conflict=c},...opts});return {local,engine,status:()=>status,conflict:()=>conflict}};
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
 const p=change(context(),'routineStep',{key:'am-blinds',operation:'done'},at),c=change(context(),'routineStep',{key:'am-bathroom',operation:'done'},at);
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

test('regresión real: PC ya configurado sin avances importa las persianas y conserva copia inicial',async()=>{
 const f=fixtures(),phone=f.device(),pc=f.device();
 const p=change(context(),'routineStep',{key:'am-blinds',operation:'done'},at),c=context();
 write(phone.local,p);write(pc.local,c);await phone.engine.cycle();
 assert.equal(await pc.engine.cycle(),true);assert.deepEqual(read(pc.local),p);assert.equal(pc.conflict(),undefined);
 assert.ok(JSON.parse(pc.local.getItem(BACKUPS)).some(x=>equal(x.local,c)));
});
test('primer enlace no descarta otro contexto, preferencias, historial, actividad manual ni temporizador',()=>{
 const remote={revision:1,state:change(context(),'routineStep',{key:'am-blinds',operation:'done'},at)};
 for(const local of [change(initial(),'context',{location:'mataro',work:false,train:false},at),change(context(),'preferences',{energy:'low'},at),change(context(),'routineStep',{key:'am-bathroom',operation:'done'},at),change(context(),'plan',{name:'Compromiso',start:at+600000,end:at+1200000},at),change(context(),'routineStep',{key:'am-bathroom',operation:'start'},at)])assert.equal(decision(local,null,remote),'conflict');
});
test('descarga no interrumpe el formulario; se aplica cuando se cierra',async()=>{
 let allow=true;const f=fixtures(),phone=f.device(),pc=f.device({canPull:()=>allow});
 write(phone.local,context());await phone.engine.cycle();await pc.engine.cycle();
 const p=change(context(),'routineStep',{key:'am-blinds',operation:'done'},at);write(phone.local,p);await phone.engine.cycle();
 allow=false;await pc.engine.cycle();assert.match(pc.status(),/formulario/);assert.notDeepEqual(read(pc.local),p);
 allow=true;await pc.engine.cycle();assert.deepEqual(read(pc.local),p);
});
test('un 401 exige renovar sesión y reintentar sin borrar datos',async()=>{
 const f=fixtures(),a=f.device();write(a.local,context());await a.engine.cycle();
 const get=f.api.get;let tries=0;f.api.get=async(...args)=>{if(!tries++){const e=Error('expirado');e.status=401;throw e}return get(...args)};
 f.api.refresh=async()=>({...session,access_token:'renewed',refresh_token:'new-refresh'});
 assert.equal(await a.engine.cycle(),true);assert.equal(a.engine.session().access_token,'renewed');
});

test('cambio de día simultáneo: recalcular sin acciones reales no es una divergencia',()=>{
 const base=change(context(),'prepareTomorrow',{date:day(at,1),location:'mataro',work:false,train:false},at);
 const next=new Date(2026,11,27,7).getTime(),a=refresh(base,next),b=refresh(base,next+1000);
 assert.equal(decision(a,{revision:1,base},{revision:2,state:b}),'pull');
 const real=change(a,'routineStep',{key:'am-blinds',operation:'done'},next);
 assert.equal(decision(real,{revision:1,base},{revision:2,state:b}),'push');
});
