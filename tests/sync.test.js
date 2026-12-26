import {mergeConcurrent} from "../sync-merge.js";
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
 const api={login:async()=>session,get:async()=>{if(offline)throw Error('offline');return copy(remote)},create:async(s,state,receipts)=>{if(remote)throw Error('duplicate');return remote={revision:1,state:copy(state),receipts:copy(receipts)}},update:async(s,r,state,receipts)=>remote?.revision===r?(remote={revision:r+1,state:copy(state),receipts:copy(receipts)}):null,logout:async()=>{}};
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
 const y=change(read(b.local),'routineStep',{key:'am-blinds',operation:'omit'},at);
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

test('ediciones compatibles offline de dos pasos se fusionan sin duplicados',async()=>{
 const f=fixtures(),a=f.device(),b=f.device();write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 write(a.local,change(read(a.local),'routineStep',{key:'am-blinds',operation:'done'},at));
 write(b.local,change(read(b.local),'routineStep',{key:'am-bathroom',operation:'done'},at+1000));
 await a.engine.cycle();assert.equal(await b.engine.cycle(),true);await a.engine.cycle();
 assert.deepEqual(read(a.local),read(b.local));const h=read(a.local).history;
 assert.equal(h.filter(x=>x.routineKey==='am-blinds').length,1);assert.equal(h.filter(x=>x.routineKey==='am-bathroom').length,1);
 assert.equal(new Set(h.map(x=>x.id)).size,h.length);
});
test('respuesta perdida después del commit y cambio posterior desde otro dispositivo',async()=>{
 const f=fixtures(),a=f.device(),b=f.device();write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 const x=change(read(a.local),'routineStep',{key:'am-blinds',operation:'done'},at);
 write(a.local,x);const update=f.api.update;f.api.update=async(...args)=>{await update(...args);throw Error('respuesta perdida')};
 assert.equal(await a.engine.cycle(),false);f.api.update=update;
 await b.engine.cycle();write(b.local,change(read(b.local),'preferences',{energy:'low'},at));await b.engine.cycle();
 write(a.local,change(read(a.local),'routineStep',{key:'am-bathroom',operation:'done'},at+1000));
 assert.equal(await a.engine.cycle(),true);await b.engine.cycle();
 const s=read(b.local);assert.equal(s.preferences.energy[day(at)],'low');assert.equal(s.history.filter(h=>h.routineKey==='am-blinds').length,1);assert.equal(s.history.filter(h=>h.routineKey==='am-bathroom').length,1);
});
test('planes independientes con IDs coincidentes se conservan; planes solapados requieren decisión',async()=>{
 for(const overlap of [false,true]){
 const f=fixtures(),a=f.device(),b=f.device();write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 write(a.local,change(read(a.local),'plan',{name:'A',start:at+3600000,end:at+7200000},at));
 write(b.local,change(read(b.local),'plan',{name:'B',start:at+(overlap?4000000:7200000),end:at+10800000},at));
 await a.engine.cycle();assert.equal(await b.engine.cycle(),!overlap);
 if(!overlap){const p=f.remote().state.tasks.filter(t=>t.fixedStart!=null);assert.equal(p.length,2);assert.notEqual(p[0].id,p[1].id)}else assert.ok(b.conflict());
 }
});
test('dos cronómetros distintos no se combinan silenciosamente',async()=>{
 const f=fixtures(),a=f.device(),b=f.device();write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 write(a.local,change(read(a.local),'routineStep',{key:'am-blinds',operation:'start',executionId:'a'},at));
 write(b.local,change(read(b.local),'routineStep',{key:'am-bathroom',operation:'start',executionId:'b'},at));
 await a.engine.cycle();assert.equal(await b.engine.cycle(),false);assert.ok(b.conflict());assert.equal(read(b.local).active.executionId,'b');
});
test('acción de cronómetro obsoleta no termina una ejecución posterior',()=>{
 let s=context();s=change(s,'routineStep',{key:'am-blinds',operation:'start',executionId:'a'},at);const old=s.active;
 s=change(s,'finish',{expectedActive:old},at+1000);s=change(s,'routineStep',{key:'am-bathroom',operation:'start',executionId:'b'},at+2000);
 assert.throws(()=>change(s,'finish',{expectedActive:old},at+3000),/cronómetro ha cambiado/);assert.equal(s.active.executionId,'b');
});
test('registro de trabajo exige minutos reales y no usa tiempo estimado',()=>{
 const s=change(initial(),'context',{location:'other',work:true,train:false},at);
 assert.throws(()=>change(s,'record',{key:'work'},at),/minutos reales/);
 const n=change(s,'record',{key:'work',minutes:17},at);
 assert.equal(n.history.findLast(h=>h.catalogKey==='work').seconds,1020);
});

test('editar hora de despertar con energía automática intacta no colisiona con energía offline',()=>{
 const base=context(),defaults={work:null,free:null,today:null,workMinutes:null,wakeTomorrow:null,sleepMinutes:null};
 const local=change(base,'preferences',{...defaults,energy:'low',wake:null},at);
 const remote=change(base,'preferences',{...defaults,energy:'auto',wake:420},at);
 const merged=mergeConcurrent(base,local,remote);
 assert.ok(merged);assert.equal(merged.preferences.energy[day(at)],'low');assert.equal(merged.preferences.wake.default,420);
});

test('una elección pulsada durante una comprobación se aplica una sola vez si la versión sigue siendo la misma',async()=>{
 const f=fixtures(),a=f.device(),b=f.device();write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 const x=change(read(a.local),'routineStep',{key:'am-blinds',operation:'done'},at),y=change(read(b.local),'routineStep',{key:'am-blinds',operation:'omit'},at);
 write(a.local,x);write(b.local,y);await a.engine.cycle();await b.engine.cycle();assert.ok(b.conflict());
 const get=f.api.get;let release;f.api.get=async(...args)=>{await new Promise(r=>release=r);f.api.get=get;return get(...args)};
 const check=b.engine.cycle();while(!release)await new Promise(r=>setTimeout(r,1));
 await b.engine.cycle('cloud');release();await check;
 for(let i=0;i<50&&!equal(read(b.local),x);i++)await new Promise(r=>setTimeout(r,5));
 assert.deepEqual(read(b.local),x);assert.deepEqual(f.remote().state,x);
});
test('una elección en cola no autoriza una versión compartida que cambió durante la comprobación',async()=>{
 const f=fixtures(),a=f.device(),b=f.device();write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 const x=change(read(a.local),'routineStep',{key:'am-blinds',operation:'done'},at),y=change(read(b.local),'routineStep',{key:'am-blinds',operation:'omit'},at);
 write(a.local,x);write(b.local,y);await a.engine.cycle();await b.engine.cycle();assert.ok(b.conflict());
 const get=f.api.get;let release;f.api.get=async(...args)=>{f.api.get=get;await new Promise(r=>release=r);return get(...args)};
 const check=b.engine.cycle();while(!release)await new Promise(r=>setTimeout(r,1));await b.engine.cycle('cloud');
 const z=change(x,'preferences',{energy:'low'},at);write(a.local,z);await a.engine.cycle();release();await check;
 await new Promise(r=>setTimeout(r,30));assert.deepEqual(read(b.local),y);assert.deepEqual(f.remote().state,z);assert.ok(b.conflict());
});

test('revisión remota ligera confirma también la pantalla; cambios descargan el estado completo',async()=>{
 const f=fixtures(),a=f.device(),rendered=[];let full=0,probes=0;
 const get=f.api.get;f.api.get=async(...args)=>{full++;return get(...args)};
 f.api.getRevision=async()=>{probes++;return f.remote()?.revision??null};
 const b=f.device({onVerified:s=>rendered.push(structuredClone(s))});
 write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 const rest=change(read(a.local),'chooseRest',{executionId:'rest'},at);
 write(a.local,rest);await a.engine.cycle();await b.engine.cycle();
 const shower=change(change(rest,'finish',{},at+60000),'start',{id:rest.tasks.find(t=>t.catalogKey==='shower').id,executionId:'shower'},at+60000);
 write(a.local,shower);await a.engine.cycle();await b.engine.cycle();
 const count=full;await b.engine.cycle();assert.equal(full,count);assert.ok(probes>0);
 assert.deepEqual(rendered.at(-1),shower);assert.equal(b.status(),'Sincronizado');
});
test('respuesta iniciada antes de suspensión no se adopta ni confirma; se reconsulta',async()=>{
 const f=fixtures(),a=f.device();let epoch=0,release,started;
 const b=f.device({generation:()=>epoch});
 write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 const next=change(context(),'routineStep',{key:'am-blinds',operation:'done'},at);write(a.local,next);await a.engine.cycle();
 const get=f.api.get;let once=true;
 f.api.get=async(...args)=>{const response=await get(...args);if(once){once=false;await new Promise(r=>{release=r;started=true})}return response};
 const pending=b.engine.cycle();while(!started)await new Promise(r=>setTimeout(r,1));epoch++;release();
 assert.equal(await pending,false);
 for(let i=0;i<30&&b.status()!=='Sincronizado';i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(b.status(),'Sincronizado');assert.deepEqual(read(b.local),next);
});
test('GET de revisión no usa caché y consulta exclusivamente la cuenta activa',async()=>{
 let called;const api=createApi('https://example.invalid','public',async(url,opts)=>{called={url,opts};return {ok:true,text:async()=> '[{"revision":7}]'}});
 assert.equal(await api.getRevision(session),7);assert.match(called.url,/user_id=eq.test-user&select=revision$/);assert.equal(called.opts.cache,'no-store');
});

test('cerrar sesión durante una consulta espera y conserva los datos locales',async()=>{
 const f=fixtures(),a=f.device();write(a.local,context());await a.engine.cycle();
 let release;const get=f.api.get;
 f.api.get=async(...args)=>{await new Promise(r=>{release=r});return get(...args)};
 const poll=a.engine.cycle();while(!release)await new Promise(r=>setTimeout(r,1));
 const logout=a.engine.logout();release();await poll;await logout;
 assert.equal(a.local.getItem(SESSION),null);assert.deepEqual(read(a.local),context());
 assert.match(a.status(),/Sin cuenta/);
});

test('0.5: recuperar base confirmada del mismo dispositivo si se pierde META, sin perder corrección ni avance remoto',async()=>{
 const f=fixtures(),a=f.device(),b=f.device();write(a.local,context());await a.engine.cycle();await b.engine.cycle();
 const base=change(read(a.local),'record',{key:'shower'},at);write(a.local,base);await a.engine.cycle();await b.engine.cycle();
 const record=read(b.local).history.find(h=>h.catalogKey==='shower'&&h.status==='done');
 b.local.removeItem(META);write(b.local,change(read(b.local),'undoCompletion',{id:record.id,at:record.at,record},at+60000));
 write(a.local,change(read(a.local),'record',{key:'reading'},at+60000));await a.engine.cycle();
 await b.engine.cycle();await a.engine.cycle();
 assert.equal(b.status(),'Sincronizado');assert.deepEqual(read(a.local),read(b.local));
 assert(!read(b.local).history.some(h=>h.catalogKey==='shower'&&h.status==='done'));assert(read(b.local).history.some(h=>h.catalogKey==='reading'));
});
test('0.5: 62 vs 64 sin ancestro no se infiere que falten dos registros ni se escribe remoto',async()=>{
 const f=fixtures(),a=f.device(),b=f.device(),base=context();
 const rows=Array.from({length:64},(_,i)=>({id:1000+i,name:'Sintético '+i,status:'done',at:at+i,seconds:null}));
 const remote={...base,nextId:2000,history:rows},local={...base,nextId:2000,history:rows.slice(0,62)};
 write(a.local,remote);await a.engine.cycle();write(b.local,local);
 await b.engine.cycle();assert.match(b.conflict().reason,/versión común/);assert.deepEqual(f.remote().state,remote);assert.deepEqual(read(b.local),local);
 assert(JSON.parse(b.local.getItem(BACKUPS)).some(x=>equal(x.local,local)&&equal(x.remote,remote)));
});
test('0.5: un estado local vacío con base confirmada no borra el avance compartido',async()=>{
 const f=fixtures(),a=f.device();write(a.local,context());await a.engine.cycle();
 const progress=change(read(a.local),'routineStep',{key:'am-blinds',operation:'done'},at);write(a.local,progress);await a.engine.cycle();
 a.local.removeItem('reboot:state:v1');await a.engine.cycle();
 assert.deepEqual(read(a.local),progress);assert.deepEqual(f.remote().state,progress);
});
