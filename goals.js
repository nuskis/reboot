// Goals are optional private data, not catalog entries. All calculations are pure.
import {maintenanceProgress} from './goal-maintenance.js?v=0.12.12';
import {definition} from './catalog.js?v=0.12.12';
import {memo} from './planning-cache.js?v=0.12.12';
export const AREAS={health:'Salud y deporte',wellbeing:'Bienestar emocional',care:'Imagen y autocuidado',finance:'Economía',home:'Hogar',learning:'Aprendizaje',career:'Desarrollo profesional',relationships:'Relaciones',leisure:'Ocio',experiences:'Experiencias y viajes',other:'Otros'};
export const STATUSES={pending:'Pendiente',active:'Activo',paused:'Pausado',achieved:'Conseguido',abandoned:'Abandonado',failed:'No conseguido'};
export const PERIODS={once:'Único',day:'Diario',week:'Semanal',month:'Mensual',year:'Anual'};
export const METRICS={sum:'Cantidad acumulada',value:'Valor registrado',milestone:'Hito',count:'Actividades realizadas',duration:'Minutos registrados',maintenance:'Mantenimiento debido',group:'Hitos agrupados',pending:'Pendiente de definir',criterion:'Criterio sin cuota',months:'Meses confirmados'};
const iso=at=>{const d=new Date(at);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const dateOK=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const idOK=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(x)&&!['constructor','prototype'].includes(x);
const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9;
const manual=g=>['sum','value','milestone','months'].includes(g.metric);
export {manual as manualGoal};
export const goals=s=>Object.values(s.goalData?.goals??{});
// A variant has one primary family; never infer another purpose from its name.
const goalKeyMatches=(keys,key)=>keys.includes(key)||!!definition(key)?.goalFamily&&keys.includes(definition(key).goalFamily);
export const englishPurpose=(s,now)=>goals(s).some(g=>['active','achieved'].includes(g.status)&&g.start<=iso(now)&&(!g.deadline||g.deadline>=iso(now))&&[...g.actions,...g.sources].some(k=>k==='english'||definition(k)?.goalFamily==='english'));
export function classify(actions=[]){
 const k=actions[0]??'';
 return /training|walk|pole/.test(k)?'health':/english|catalan|ai|coding|history|learning/.test(k)?'learning':/finance/.test(k)?'finance':/reading|music|film|series|game/.test(k)?'leisure':/friends/.test(k)?'relationships':/care|shower/.test(k)?'care':/travel|culture/.test(k)?'experiences':k.includes(':')?'home':'other';
}
function normalize(g){
 if(!idOK(g.id)||typeof g.name!=='string'||!g.name.trim()||g.name.length>150||!Object.hasOwn(METRICS,g.metric)||!Object.hasOwn(PERIODS,g.period)||!dateOK(g.start)||g.deadline!=null&&(!dateOK(g.deadline)||g.deadline<g.start))throw Error('Definición de objetivo no válida.');
 const actions=g.actions??[],sources=g.sources??[];
 if(!Array.isArray(actions)||!Array.isArray(sources)||[...actions,...sources].some(k=>!definition(k)||k==='goal-reminder')||(['count','duration'].includes(g.metric)&&!sources.length)||manual(g)&&sources.length)throw Error('Acciones o fuentes de progreso no válidas.');
 const special=['group','pending','criterion'].includes(g.metric);
 const target=special?null:g.metric==='milestone'?1:g.target;
 if(!special&&(!num(target)||target===0&&!(g.metric==='value'&&g.direction==='down')||['count','months'].includes(g.metric)&&!Number.isInteger(target)||g.metric==='maintenance'&&target>100))throw Error('Meta no válida.');
 const priority=g.priority??2,reminderDays=g.reminderDays??0,status=g.metric==='pending'?'pending':g.status??'active',direction=g.direction??'up';
 if(![1,2,3].includes(priority)||!Number.isInteger(reminderDays)||reminderDays<0||reminderDays>365||!Object.hasOwn(STATUSES,status)||!['up','down'].includes(direction)||direction==='down'&&g.metric!=='value'||g.parentId!=null&&!idOK(g.parentId))throw Error('Preferencias de objetivo no válidas.');
 const windows=g.workWindows??null;
 if(windows!==null&&(g.metric!=='criterion'||typeof windows!=='object'||Array.isArray(windows)||Object.entries(windows).some(([k,slots])=>!['0','1','2','3','4','5','6'].includes(k)||!Array.isArray(slots)||slots.some((r,i)=>!Array.isArray(r)||r.length!==2||!r.every(Number.isInteger)||r[0]<0||r[1]>1440||r[1]<=r[0]||i&&slots[i-1][1]>r[0]))))throw Error('Horario laboral no válido.');
 return {id:g.id,name:g.name.trim(),area:Object.hasOwn(AREAS,g.area)?g.area:classify(actions),metric:g.metric,period:g.period,start:g.start,deadline:g.deadline??null,target,unit:String(g.unit??(g.metric==='duration'?'min':g.metric==='count'?'actividades':'')).slice(0,40),direction,priority,reminderDays:manual(g)?reminderDays:0,status,actions:[...new Set(actions)],sources:[...new Set(sources)],parentId:g.parentId??null,...(g.workOnly===true?{workOnly:true}:{}),...(windows?{workWindows:structuredClone(windows)}:{})};
}
export function acceptGoalBatches(state,batches){
 let next=state;
 for(const batch of batches){
  if(!idOK(batch.batch_id)||!Array.isArray(batch.payload)||batch.payload.length<1||batch.payload.length>100)throw Error('Lote de objetivos no válido.');
  if(next.goalData?.imports?.[batch.batch_id])continue;
  const incoming=batch.payload.map(normalize);
  if(new Set(incoming.map(g=>g.id)).size!==incoming.length)throw Error('Objetivos duplicados en el lote.');
  const ids=new Map([...incoming,...goals(next)].map(g=>[g.id,g]));
  for(const g of incoming){const seen=new Set([g.id]);let p=g.parentId;while(p){if(seen.has(p)||!ids.has(p))throw Error('Jerarquía de objetivos no válida.');seen.add(p);p=ids.get(p).parentId;}}
  if(next===state)next=structuredClone(state);
  next.goalData??={goals:{},imports:{}};next.goalData.imports??={};
  for(const g of incoming)if(!Object.hasOwn(next.goalData.goals,g.id))next.goalData.goals[g.id]={...g,records:{},corrections:{},changes:{},reminders:{}};
  next.goalData.imports[batch.batch_id]=true;
 }
 return next;
}
export function periodRange(g,now=Date.now()){
 const today=iso(now),d=new Date(g.deadline&&today>g.deadline?g.deadline+'T12:00:00':now);d.setHours(0,0,0,0);
 if(g.period==='week')d.setDate(d.getDate()-(d.getDay()+6)%7);
 if(g.period==='month')d.setDate(1);
 if(g.period==='year')d.setMonth(0,1);
 let start=g.period==='once'?g.start:iso(d),end=null;
 if(g.period==='week')d.setDate(d.getDate()+6);
 if(g.period==='month'){d.setMonth(d.getMonth()+1);d.setDate(0);}
 if(g.period==='year')d.setMonth(11,31);
 if(g.period!=='once')end=iso(d);
 if(g.deadline&&(!end||g.deadline<end))end=g.deadline;
 return {key:start,start:start<g.start?g.start:start,end,today};
}
const recordKey=h=>JSON.stringify([h.at,h.catalogKey,h.routineKey??'',h.location??'',h.status,h.seconds??null,h.sport??'']);
export function progress(s,g,now=Date.now()){
 const range=periodRange(g,now),baseStatus=g.status==='achieved'&&g.period!=='once'&&g.statusPeriod&&g.statusPeriod!==range.key?'active':g.status,inRange=x=>x>=range.start&&(!range.end||x<=range.end)&&x<=range.today;
 if(['group','pending','criterion','maintenance'].includes(g.metric)){
   let value=null,reached=false,percent=null,denominator=null,completed=null;
   if(g.metric==='group'){const children=goals(s).filter(x=>x.parentId===g.id);denominator=children.length;completed=children.filter(x=>progress(s,x,now).status==='achieved').length;value=completed;reached=denominator>0&&completed===denominator;percent=denominator?Math.round(completed/denominator*100):null;}
   if(g.metric==='maintenance'){const m=maintenanceProgress(s,range);denominator=m.due;completed=m.done;value=denominator?100*completed/denominator:null;reached=value!==null&&value>=g.target;percent=value===null?null:Math.round(value);}
   const status=g.metric==='pending'?'pending':baseStatus==='active'&&range.today<g.start?'pending':baseStatus==='active'&&reached?'achieved':baseStatus==='active'&&g.deadline&&range.today>g.deadline&&g.metric!=='criterion'?'failed':baseStatus;
   return {range,records:[],value,reached,percent,status,denominator,completed};
 }
 const records=manual(g)?Object.entries(g.records??{}).map(([id,r])=>({id,...r})).filter(r=>!r.removed&&(g.metric==='months'?r.month&&r.month>=range.start.slice(0,7)&&(!range.end||r.month<=range.end.slice(0,7))&&r.month<=range.today.slice(0,7):inRange(iso(r.at)))):
 s.history.filter(h=>inRange(iso(h.at))&&goalKeyMatches(g.sources,h.catalogKey??h.sport)&& (g.metric==='count'?h.status==='done'&&h.reason!=='routine-resolved':['done','partial'].includes(h.status)&&Number.isFinite(h.seconds)&&h.seconds>=0)).map(h=>({id:recordKey(h),at:h.at,quantity:g.corrections?.[recordKey(h)]?.quantity??(g.metric==='count'?1:h.seconds/60),automatic:true}));
 records.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
 const value=g.metric==='months'?[...new Map(records.map(r=>[r.month,r.quantity])).values()].filter(n=>n===1).length:g.metric==='value'||g.metric==='milestone'?(records.at(-1)?.quantity??null):records.reduce((n,r)=>n+r.quantity,0);
 const reached=value!==null&&(g.direction==='down'?value<=g.target:value>=g.target);
 const percent=value===null||g.metric==='milestone'||g.direction==='down'?null:Math.round(value/g.target*100);
 return {range,records,value,reached,percent,status:baseStatus==='active'&&reached?'achieved':baseStatus==='active'&&range.today<g.start?'pending':baseStatus==='active'&&g.deadline&&range.today>g.deadline?'failed':baseStatus};
}
export function periods(s,g,now=Date.now()){
 const dates=[now,...Object.values(g.records??{}).map(r=>r.at),...s.history.filter(h=>goalKeyMatches(g.sources,h.catalogKey??h.sport)).map(h=>h.at)];
 if(g.period!=='once'&&g.metric!=='group'&&g.metric!=='criterion'&&g.metric!=='pending'){let cursor=new Date(g.deadline&&iso(now)>g.deadline?g.deadline+'T12:00:00':now);for(let i=0;i<(g.period==='day'?366:120);i++){const r=periodRange(g,cursor.getTime());if(r.key<g.start&&iso(cursor)<g.start)break;dates.push(cursor.getTime());cursor=new Date(r.key+'T12:00:00');cursor.setDate(cursor.getDate()-1);}}
 const found=new Map();for(const at of dates){if(at!==now&&(iso(at)<g.start||at>now))continue;const p=progress(s,g,at);if(!found.has(p.range.key)){const end=p.range.end?new Date(p.range.end+'T23:59:59').getTime():now;found.set(p.range.key,progress(s,g,Math.min(now,end)));}}
 return [...found.values()].sort((a,b)=>b.range.key.localeCompare(a.range.key));
}
export function goalAction(s,action,data,now){
 const g=s.goalData?.goals?.[data.id];if(!g||!Object.hasOwn(s.goalData.goals,data.id))throw Error('Objetivo no disponible.');
 const event=data.event;if(!idOK(event))throw Error('Operación no válida.');
 g.changes??={};if(g.changes[event])return s;
 if(action==='goalEdit'){
  const updated=normalize({...g,...Object.fromEntries(['name','area','target','deadline','priority','status','reminderDays'].filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]]))});
  const fields={};for(const k of ['name','area','target','deadline','priority','status','reminderDays'])if(g[k]!==updated[k]){fields[k]={before:g[k],after:updated[k]};g[k]=updated[k];}
  if(fields.status)g.statusPeriod=periodRange(g,now).key;
  if(Object.keys(fields).length)g.changes[event]={at:now,action,fields};
 }else if(action==='goalRecord'){
  if(!manual(g)||!num(data.quantity)||['milestone','months'].includes(g.metric)&&![0,1].includes(data.quantity))throw Error('Cantidad no válida.');
  if(g.metric==='months'&&!validGoalMonth(g,data.month,now))throw Error('Selecciona un mes finalizado o su último día.');
  g.records[event]={at:now,quantity:data.quantity,...(g.metric==='months'?{month:data.month}:{})};g.changes[event]={at:now,action,quantity:data.quantity};
 }else if(action==='goalCorrect'){
  if(!num(data.quantity)&&!data.remove||['milestone','months'].includes(g.metric)&&!data.remove&&![0,1].includes(data.quantity))throw Error('Cantidad no válida.');
  if(manual(g)){
   const r=g.records[data.record];if(!r||r.removed||!Object.hasOwn(g.records,data.record))throw Error('Registro no disponible.');
   g.changes[event]={at:now,action,record:data.record,before:r.quantity,after:data.remove?null:data.quantity};g.records[data.record]={...r,...(data.remove?{removed:true}:{quantity:data.quantity})};
  }else{
   const h=s.history.find(h=>recordKey(h)===data.record&&goalKeyMatches(g.sources,h.catalogKey??h.sport));if(!h)throw Error('Registro no disponible.');
   const before=g.corrections[data.record]?.quantity??(g.metric==='count'?1:h.seconds/60);
   if(data.remove)delete g.corrections[data.record];else g.corrections[data.record]={quantity:data.quantity};
   g.changes[event]={at:now,action,record:data.record,before,after:data.remove?null:data.quantity};
  }
 }else if(action==='goalReminder'){
  g.reminders[iso(now)]=data.defer?now+30*60000:null;
  g.changes[event]={at:now,action};
 }else throw Error('Acción no válida.');
 return s;
}
export function validGoalMonth(g,month,now){
 if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<g.start.slice(0,7)||g.deadline&&month>g.deadline.slice(0,7))return false;
 const d=new Date(now),current=iso(now).slice(0,7);
 return month<current||month===current&&d.getDate()===new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
}
export function goalMonths(g,now){const end=periodRange(g,now).today.slice(0,7),out=[];let d=new Date(g.start+'T12:00:00');d.setDate(1);for(let i=0;i<1200;i++,d.setMonth(d.getMonth()+1)){const month=iso(d.getTime()).slice(0,7);if(month>end)break;if(validGoalMonth(g,month,now))out.push(month);}return out.reverse();}
export const workWindows=(s,now)=>goals(s).find(g=>g.workWindows&&g.status==='active'&&g.start<=iso(now)&&(!g.deadline||g.deadline>=iso(now)))?.workWindows?.[new Date(now).getDay()]??null;
export const durationGoal=(s,key,now)=>goals(s).some(g=>g.metric==='duration'&&goalKeyMatches(g.sources,key)&&g.start<=iso(now)&&(!g.deadline||g.deadline>=iso(now))&&!['abandoned','paused','failed'].includes(g.status));
export const workGoalExtra=(s,key,now)=>goals(s).some(g=>(g.sources.includes(key)||key==='work-walk'&&(g.actions.includes(key)||manual(g)&&g.actions.includes('walk')))&&progress(s,g,now).status==='active');
// A linked, unfinished goal permits another automatic leisure session; a
// qualitative criterion or undefined target is not an outstanding quota.
export function leisureGoalPending(s,key,now){
 return memo(s,'leisure-goal:'+key+':'+now,()=>goals(s).some(g=>{
  if(g.workOnly||!goalKeyMatches([...g.actions,...g.sources],key)||!Number.isFinite(g.target))return false;
  const p=progress(s,g,now);return p.status==='active'&&!p.reached;
 }));
}
export function goalBoost(s,t,now,projected=[]){
 if(!t.catalogKey)return 0;
 const rows=memo(s,'goalBoost:'+now,()=>goals(s).map(g=>({g,p:progress(s,g,now)})).filter(x=>x.p.status==='active'));
 let score=0;for(const {g,p} of rows){
  if(!goalKeyMatches(g.actions,t.catalogKey)||g.workOnly)continue;
  const context=s.contexts?.[iso(now)];
  if(t.catalogKey==='walk'&&manual(g)&&context?.work&&['valladolid','mataro'].includes(context.location)&&workGoalExtra(s,'work-walk',now))continue;
  const related=projected.filter(r=>goalKeyMatches(g.actions,r.task.catalogKey??r.task.sport)).length;
  const urgency=g.deadline?Math.max(0,8-Math.floor((Date.parse(g.deadline+'T23:59:59')-now)/86400000)):0;
  // Weekly goals use their real current-period progress, not last week's
  // shortfall. A projected opportunity only dampens priority within this plan.
  const remaining=p.percent==null?0.5:Math.max(0,1-Math.min(100,p.percent)/100);
  const opportunity=g.period==='week'?10*remaining:Math.max(0,5-(p.percent??0)/20);
  score=Math.max(score,Math.max(0,4*g.priority+urgency+opportunity-related*8));
 }return Math.min(24,score);
}
export function reminderCandidates(s,now){
 const today=iso(now);
 return goals(s).filter(g=>{
  if(!manual(g)||!g.reminderDays||progress(s,g,now).status!=='active'||g.metric==='months'&&!goalMonths(g,now).some(m=>!Object.values(g.records??{}).some(r=>!r.removed&&r.month===m)))return false;
  const mark=g.reminders?.[today];if(Object.hasOwn(g.reminders??{},today)&&(mark===null||mark>now))return false;
  const latest=Math.max(new Date(g.start+'T00:00:00').getTime(),...Object.values(g.records??{}).filter(r=>!r.removed).map(r=>r.at),...Object.entries(g.reminders??{}).filter(([d,v])=>d<today&&v===null).map(([d])=>new Date(d+'T00:00:00').getTime()));
  return (Date.parse(today)-Date.parse(iso(latest)))/86400000>=g.reminderDays;
 }).map(g=>({id:'goal-reminder:'+g.id,goalId:g.id,catalogKey:'goal-reminder',name:'Actualizar progreso: '+g.name,date:today,ready:now,seconds:120}));
}

