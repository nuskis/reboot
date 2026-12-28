import {domesticNeed,homePrerequisites,saveHomeRatings,curtainsReady,lastDone,pendingCurtains} from './home-planning.js?v=0.11.7';
import {catalogHistory} from './planning-cache.js?v=0.11.7';
import {foodData,foodAction,foodTask,foodTaskAllowed,completeFoodTask,refreshFoodState} from './food.js?v=0.11.7';
import {planningScope} from './planning-cache.js?v=0.11.7';
import {goalAction,reminderCandidates,durationGoal,workGoalExtra,workWindows,englishPurpose} from './goals.js?v=0.11.7';
import {ALL_ROUTINE_STEPS,stepDefinition,anchorKey,isRoutineAnchor,blockSteps,blockSeconds,routineStepState,routineConfig,linkedKeys,bathroomPending} from './routines.js?v=0.11.7';
import {CATALOG,HOMES,MEALS,definition,intentional,kind,realPending,GYM_KEYS,POLE_KEYS,resourceAvailable} from './catalog.js?v=0.11.7';
import {minimumSession,planDay,workActivity,workRowSeconds,forecastMeetingSeconds,sleepEnd,mealConflict,mealFits,activityFits,activityWindow,estimate,important,breakMinutes,recentEffort,laundryOpen,nightMode,sleepRecommendation,travelMinutes,MIN,stamp,minute} from './planner.js?v=0.11.7';
export {sleepEnd,mealConflict,estimate,minute,activityFits,activityWindow,nightMode,sleepRecommendation};
export const KEY = 'reboot:state:v1';
export const VERSION = '0.11.7';
export function day(now = Date.now(), offset = 0) {
  const d = new Date(now); d.setDate(d.getDate() + offset);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export const initial = () => ({schema:1, nextId:1, tasks:[], active:null, excluded:[], history:[], contexts:{}});
export function workGoal(s,now=Date.now()){const weekday=new Date(now).getDay();return (s.preferences?.workMinutes?.[day(now)]??(weekday===5?360:weekday>=1&&weekday<=4?510:480))*60}
function worked(s,now){return s.history.filter(h=>workActivity(h)&&day(h.at)===day(now)&&['done','partial'].includes(h.status)).reduce((n,h)=>n+(h.seconds??(h.catalogKey==='work'?50*60:0)),0)}
export const normalized = name => name.trim().normalize('NFC').toLocaleLowerCase('es');
export const context = (s, now = Date.now()) => s.contexts?.[day(now)] ?? null;
export const tomorrowContext=(s,now=Date.now())=>s.contexts?.[day(now,1)]??null;
const validContext=d=>[...HOMES,'other'].includes(d.location)&&typeof d.work==='boolean'&&typeof d.train==='boolean'&&(!Object.hasOwn(d,'trainPriority')||typeof d.trainPriority==='boolean'&&(!d.trainPriority||d.train));
// An optional additive flag retains compatibility with all saved boolean contexts.
const contextValue=d=>({location:d.location,work:d.work,train:d.train,...(d.train&&d.trainPriority===true?{trainPriority:true}:{})});
const validMinute=v=>Number.isInteger(v)&&v>=0&&v<1440;
const isPrep=t=>!!t.prepareFor;
const dateLimited=t=>!!((isRoutineAnchor(t.catalogKey)||['bed','air','shower','finance-movements'].includes(t.catalogKey?.split(':')[0]))&&!t.partial&&!t.customDuration||definition(t.catalogKey)?.category==='pets'&&definition(t.catalogKey)?.dailyOnly||definition(t.catalogKey)?.window||definition(t.catalogKey)?.prepFor||['gym-prepare','gym-out','gym-back','morning-wash','coffee',...POLE_KEYS].includes(t.catalogKey));
const expiresAtBoundary=t=>!realPending(t)||dateLimited(t);
function boundaryRetire(s,t,now){
  if(t.id===s.active?.id||t.fixedStart!=null)return false;
  if(t.tripId&&t.tripDate&&day(now)>t.tripDate&&!intentional(t))return true;
  const oldDate=t.closedShift?.date??t.date;
  const stale=t.date<day(now)||oldDate<day(now)||s.closed?.[day(now)]&&t.closedShift?.day===day(now);
  if(dateLimited(t)&&t.date<day(now))return true;
  if(dateLimited(t)&&t.explicitTomorrow&&t.date>=day(now))return false;
  return (definition(t.catalogKey)?.legacy||definition(t.catalogKey)?.superseded)&&!intentional(t)||stale&&(isPrep(t)||expiresAtBoundary(t));
}
function archiveBoundary(s,t,now){
  s.history.push({name:t.name,id:t.id,status:'dayEnded',reason:'reassess',seconds:null,remaining:t.seconds,at:now,...(t.location?{location:t.location}:{}),...(t.catalogKey?{catalogKey:t.catalogKey}:{}),...(t.prepareFor?{prepareFor:t.prepareFor,prepSource:t.prepSource,prepKind:t.prepKind}:{})});
}
// Preview uses a private copy and never advances the persisted ID counter or history.
export function previewTomorrow(state,now=Date.now()){
  const date=day(now,1),c=tomorrowContext(state,now);
  const wake=state.preferences?.wake?.[date]??state.preferences?.wake?.default??null;
  const plans=state.tasks.filter(t=>t.fixedStart!=null&&t.date===date).sort((a,b)=>a.fixedStart-b.fixedStart);
  // Without an explicit wake, compute an untimed order from the catalog's first
  // ordinary window, or an earlier actual commitment; do not present this as waking time.
  const start=wake==null?Math.min(stamp(now,1800),...plans.map(t=>t.fixedStart)):stamp(now,1440+wake);
  const extras=state.tasks.filter(t=>t.tomorrowExtra&&t.date===date);
  const carried=state.tasks.filter(t=>t.date<=date&&!t.tomorrowExtra&&t.fixedStart==null&&realPending(t)&&(!dateLimited(t)||t.date===date));
  const preparations=state.tasks.filter(t=>t.prepareFor===date);
  const todayRows=schedule(state,now),prepIds=new Set(todayRows.map(x=>x.task.id));
  const base={date,context:structuredClone(c),wake,start:wake==null?null:start,plans:structuredClone(plans),extras:structuredClone(extras),carried:structuredClone(carried),preparations:preparations.map(t=>({...t,fits:prepIds.has(t.id)})),rows:[],unplaced:[],workExpected:0,workPlanned:0,meetingPlanned:0};
  if(!c)return base;
  let copy=structuredClone(state);copy.active=null;
  // Actual unfinished activity is not assumed complete. Expired preparations are today's only.
  copy=refresh(copy,start);
  const rows=schedule(copy,start),ids=new Set(rows.map(x=>x.task.id));
  const pending=copy.tasks.filter(t=>t.date<=date&&t.fixedStart==null&&realPending(t));
  return {...base,carried:pending.filter(t=>!extras.some(e=>e.id===t.id)),rows,workExpected:c.work?workGoal(copy,start):0,workPlanned:workRowSeconds(rows),meetingPlanned:rows.filter(r=>r.task.sport==='work').reduce((n,r)=>n+r.seconds,0),unplaced:pending.filter(t=>!ids.has(t.id)),trainingMissing:!!c.train&&!!trainingWithoutSlot(copy,start,rows)};
}
function syncGymPreparation(state,now){
  const c=context(state,now),next=tomorrowContext(state,now),date=day(now,1);
  const wanted=!!(next?.train&&c&&HOMES.includes(c.location)&&c.location===next.location&&!state.closed?.[day(now)]);
  const old=state.tasks.find(t=>t.prepSource==='gym'&&t.prepareFor===date);
  const decided=state.history.some(h=>h.prepareFor===date&&h.prepSource==='gym'&&['done','cancelled','partial'].includes(h.status));
  if(old&&!wanted&&old.id!==state.active?.id&&!intentional(old)){
    const s=structuredClone(state);s.tasks=s.tasks.filter(t=>t.id!==old.id);return s;
  }
  if(!wanted||old||decided)return state;
  const task={name:'Preparar ropa y material de entrenamiento (si hace falta)',seconds:5*60,date:day(now),ready:Math.max(now,stamp(now,1020)),prepareFor:date,prepKind:'optional',prepSource:'gym',location:c.location};
  if(excluded(state,task)||task.ready+task.seconds*1000>sleepRecommendation(state,now))return state;
  const s=structuredClone(state);s.tasks.push({...task,id:s.nextId++});return s;
}
const exclusionKey = t => t.location ? normalized(t.name)+':'+t.location : normalized(t.name);
const excluded = (s,t) => (t.catalogKey?.startsWith('air:')&&(s.excluded.includes('ventilar')||s.excluded.includes('ventilar:'+t.location)))|| (t.catalogKey==='nightcare'&&s.excluded.includes('cuidado personal nocturno'))||(t.catalogKey==='morning-wash'&&s.excluded.includes('aseo matinal'))|| (t.catalogKey==='care'&&s.excluded.includes('arreglarse y cuidado personal')) || s.excluded.includes(normalized(t.name)) || (t.catalogKey==='series'&&s.excluded.includes('ver una serie o película')) || s.excluded.includes(exclusionKey(t)) || !!(t.catalogKey && s.excluded.includes('catalog:'+t.catalogKey));
const englishContext=(s,now)=>englishPurpose(s,now)||s.tasks.some(x=>x.sport==='english'&&day(x.fixedStart)===day(now)&&x.fixedStart>now)||s.history.some(h=>h.sport==='english'&&h.status==='done'&&day(h.at)===day(now));
export function compatible(s,t,now=Date.now()) {
  if(t.id!==s.active?.id&&!foodTaskAllowed(s,t,now))return false;
  const c=context(s,now);
  const d=definition(t.catalogKey);
  if(d?.goalFamily==='english'&&(!s.active||t.id!==s.active.id)&&!intentional(t)){
    const upcoming=s.tasks.some(x=>x.sport==='english'&&day(x.fixedStart)===day(now)&&x.fixedStart>now);
    const completed=s.history.some(h=>h.sport==='english'&&h.status==='done'&&day(h.at)===day(now));
    if(d.preply==='before'&&!upcoming||d.preply==='after'&&!completed||!d.preply&&!englishContext(s,now))return false;
    if(s.excluded.includes('catalog:english')||s.excluded.includes('practicar inglés'))return false;
  }
  if(t.catalogKey==='english'&&(!s.active||t.id!==s.active.id)&&!intentional(t)&&englishContext(s,now))return false;
  const linked=ALL_ROUTINE_STEPS.find(x=>x.link&&linkedKeys(x,c?.location).includes(t.catalogKey));
  const explicit=linked&&s.preferences?.personalRoutines?.[c?.location]?.[linked.id];
  if(explicit!=null&&t.id!==s.active?.id&&!intentional(t)&&!d?.dependent){
    if(explicit<=0)return false;
    const last=s.history.findLast(h=>h.catalogKey===t.catalogKey&&h.status==='done');
    if(last&&day(last.at,explicit)>day(now))return false;
  }
  return (!t.location || t.location===c?.location) && (!d?.locations||d.locations.includes(c?.location)) &&
    (!t.catalogKey || !!c) && (t.foodAction?.kind==='batch'||intentional(t)&&!['pets','professional'].includes(d?.resource)||resourceAvailable(s,d,c?.location)) && (!(d?.prepFor||t.catalogKey==='prep-breakfast')||intentional(t)||(t.catalogKey==='prep-breakfast'?(s.preferences?.mealPrep?.[day(now)]?.breakfast==='yes'||!!foodTask(s,t,now)&&s.preferences?.mealPrep?.[day(now)]?.breakfast!=='no'):s.preferences?.mealPrep?.[day(now)]?.[d.prepFor]!=='no')) && (!t.requires || c?.[t.requires]===true || t.catalogKey==='gym-back'&&s.history.some(h=>h.catalogKey==='gym-out'&&h.status==='done'&&day(h.at)===day(now))) &&
    (t.date>day(now)||mealFits(s,t,now)) &&
    (t.date>day(now)||!definition(t.catalogKey)?.dailyOnly||activityFits(s,t,now)||t.catalogKey==='shower'&&c?.train===true&&now<sleepEnd(s,now));
}
export const available = (s, now = Date.now()) => s.tasks.filter(t => t.date <= day(now) && t.ready <= now && !excluded(s,t) && compatible(s,t,now) && activityFits(s,t,now,now,false));
export function schedule(s,now=Date.now(),options){return planningScope(s,()=>scheduleUncached(s,now,options));}
function scheduleUncached(s,now,options){
  const candidates=s.tasks.filter(t=>!s.active?.extras?.[t.catalogKey]&&!(t.catalogKey==='ai'&&!intentional(t)&&workGoalExtra(s,'work-ai',now))&&t.date<=day(now)&&!excluded(s,t)&&compatible(s,t,now)&&(!options?.onlyHobby||definition(t.catalogKey)?.hobby));
  if(!options?.onlyHobby){
    if(context(s,now)&&!s.closed?.[day(now)])candidates.push(...reminderCandidates(s,now).filter(t=>!excluded(s,t)));
    // Forecast-only dependency nodes. No ID from nextId, task insertion, or
    // completion logs. A real task can only be created by refresh after a record.
    for(const d of CATALOG.filter(x=>x.dependent)){
      if(d.homeCurtains||s.tasks.some(t=>t.catalogKey===d.key)||!candidates.some(t=>t.catalogKey===d.after))continue;
      if(s.history.some(h=>h.catalogKey===d.key&&h.status==='cancelled'&&day(h.at)===day(now)))continue;
      const t={id:'forecast:'+d.key,catalogKey:d.key,name:d.name,location:d.location,seconds:d.minutes*60,date:day(now),ready:now,provisional:true};
      if(!excluded(s,t)&&compatible(s,t,now))candidates.push(t);
    }
  }
  for(const t of [...candidates]){
    const d=definition(t.catalogKey);
    if(!d?.repeatGap||t.provisional||t.deferred||t.partial||s.history.some(h=>h.catalogKey===t.catalogKey&&h.status==='cancelled'&&day(h.at)===day(now)))continue;
    candidates.push({...t,id:'forecast:repeat:'+t.id,provisional:true,repeat:true,repeatAfter:t.id,seconds:d.minutes*60});
  }
  const credit=forecastMeetingSeconds(s,now);
  return planDay(s,now,credit?candidates.map(t=>t.catalogKey==='work'?{...t,seconds:Math.max(0,t.seconds-credit)}:t).filter(t=>t.catalogKey!=='work'||t.seconds>0||t.id===s.active?.id):candidates,options);
}
// A voluntary choice is not a reservation: calculate what can actually start
// now, without writing the forecast or treating its estimated start as a lock.
function routineAdvanceBlock(s,t,d,now,limit){
  if(!t||!d||excluded(s,t)||!compatible(s,t,now)||t.date>day(now))return 'El paso no está disponible en el contexto de hoy.';
  const st=blockSteps(s,t.catalogKey,now).find(x=>x.id===d.id);
  if(!st?.applicable||!st.automatic||!['pending','deferred'].includes(st.status))return 'El paso no está pendiente o no aplica hoy.';
  if(d.anchor==='coffee'&&bathroomPending(s,now))return 'Primero resuelve el paso de ir al baño.';
  if(d.after){const pre=routineStepState(s,stepDefinition(d.after),now);if(pre.applicable&&pre.automatic&&['pending','deferred'].includes(pre.status))return 'Primero completa: '+stepDefinition(d.after).name+'.';}
  if(['am-agenda','am-messages'].includes(d.id)&&['am-coffee-prepare','am-coffee-enjoy'].some(key=>{const x=routineStepState(s,stepDefinition(key),now);return x.applicable&&x.automatic&&['pending','deferred'].includes(x.status)}))return 'Primero resuelve los pasos del café.';
  if(d.anchor==='care'&&d.id!=='am-outfit'&&s.tasks.some(x=>['shower','gym-late-shower','pole-before-shower'].includes(x.catalogKey)&&x.date<=day(now)&&compatible(s,x,now)))return 'Primero resuelve la ducha pendiente.';
  const candidate={...t,ready:now,seconds:st.seconds,customDuration:true};
  if(!activityFits(s,candidate,now,now,false))return 'El paso está fuera de su franja o no cabe en ella.';
  if(now+st.seconds*1000>limit)return 'El paso no cabe antes del siguiente compromiso o del cierre del día.';
  return null;
}
function advanceRoutine(s,t,d,now,limit){
  if(routineAdvanceBlock(s,t,d,now,limit))return null;
  const st=blockSteps(s,t.catalogKey,now).find(x=>x.id===d.id);
  return {key:d.id,name:d.name,seconds:st.seconds};
}
export function routineStartBlockReason(s,t,key,now=Date.now(),forecast=schedule(s,now)){
  if(s.active)return 'Termina primero la actividad en curso.';
  if(s.closed?.[day(now)])return 'El día está cerrado.';
  return routineAdvanceBlock(s,t,stepDefinition(key),now,startLimit(s,now,null,forecast))??'Este paso puede adelantarse.';
}
// Fixed appointments and their required preparation/departure are hard limits.
function startLimit(s,now,task,forecast=schedule(s,now)){
  const fixed=s.tasks.filter(t=>t.id!==task?.id&&t.fixedStart!=null&&t.fixedEnd>now&&day(t.fixedStart)===day(now));
  let limit=Math.min(sleepEnd(s,now),...fixed.map(t=>t.fixedStart));
  if(task?.fixedStart!=null)return Math.min(task.fixedEnd,...fixed.map(t=>t.fixedStart));
  for(const pole of fixed.filter(t=>t.sport==='pole')){
    const keys=['pole-prepare','pole-out'];
    const prep=s.tasks.filter(t=>keys.includes(t.catalogKey)&&t.date<=day(now));
    const own=prep.find(t=>t.id===task?.id);
    const rows=forecast.filter(r=>prep.some(t=>t.id===r.task.id));
    if(own){
      const later=rows.filter(r=>r.task.id!==own.id&&r.start>now);
      limit=Math.min(limit,pole.fixedStart-5*MIN,...later.map(r=>r.start));
    }else if(prep.length){
      const deadline=pole.fixedStart-5*MIN-prep.reduce((n,t)=>n+estimate(s,t,now)*1000,0);
      limit=Math.min(limit,deadline,...rows.map(r=>r.start));
    }
  }
  return limit;
}
function validateStart(s,now,task,seconds){
  if(task?.catalogKey==='professional-learning'){const slots=workWindows(s,now);if(slots&&!slots.some(([a,b])=>now>=stamp(now,a)&&now+seconds*1000<=stamp(now,b)))throw Error('La formación queda fuera del horario laboral.');}
  if(!Number.isFinite(seconds)||seconds<=0||now+seconds*1000>startLimit(s,now,task)+(task?.fixedStart!=null?999:0))throw Error('No cabe ahora sin afectar a un compromiso, desplazamiento o límite del día.');
}
const gymVisitKeys=['gym-prepare','gym-out','training','gym-back'];
function gymPrerequisite(s,t,now,forecast){
  if(!gymVisitKeys.includes(t.catalogKey))return null;
  const pending=k=>s.tasks.find(x=>x.catalogKey===k&&x.date<=day(now)&&compatible(s,x,now)&&!excluded(s,x));
  const row=forecast.find(r=>r.task.id===t.id);
  const earlier=k=>forecast.some(r=>r.task.catalogKey===k&&row&&r.end<=row.start);
  const needs=t.catalogKey==='gym-out'?['gym-prepare',...(earlier('prebreakfast')?['prebreakfast']:[])]:t.catalogKey==='training'?['gym-prepare','gym-out',...(earlier('prebreakfast')?['prebreakfast']:[])]:t.catalogKey==='gym-back'&&forecast.some(r=>r.task.catalogKey==='training')?['training']:[];
  const prior=needs.map(pending).find(Boolean);
  return prior?'Primero completa: '+prior.name+'.':null;
}
// A forecast slot is not a dependency. Only real prerequisites, physical
// sequences and hard windows constrain a voluntary change of order.
function advancePrerequisite(s,t,now,forecast){
  const d=definition(t.catalogKey),k=t.catalogKey,row=forecast.find(r=>r.task.id===t.id);
  const pending=key=>s.tasks.find(x=>x.catalogKey===key&&x.date<=day(now)&&compatible(s,x,now)&&!excluded(s,x));
  const before=key=>forecast.some(r=>r.task.catalogKey===key&&row&&r.end<=row.start);
  const require=key=>pending(key)?'Primero completa: '+pending(key).name+'.':null;
  const gym=gymPrerequisite(s,t,now,forecast);if(gym)return gym;
  if((gymVisitKeys.includes(k)||k==='prebreakfast')&&!row){if(travelMinutes(s,'gym-out',now)==null||travelMinutes(s,'gym-back',now)==null)return 'Falta configurar el trayecto de gimnasio para esta ubicación.';return context(s,now)?.work&&!context(s,now)?.trainPriority?'No hay una reserva completa compatible con el trabajo y las comidas. Revisa Entrenamiento prioritario.':'No hay hueco completo para entreno, ida, vuelta y necesidades básicas con los compromisos de hoy.';}
  if((POLE_KEYS.includes(k)||k==='pole')&&!row)return 'No hay una reserva viable de la cadena de pole con los compromisos de hoy.';
  if(['prep-breakfast','breakfast','shower','gym-late-shower','gym-late-care'].includes(k)&&before('training'))return 'Esta actividad está reservada para después del entrenamiento.';
  if(k==='breakfast'&&pending('prep-breakfast'))return require('prep-breakfast');
  if(['lunch','dinner'].includes(k)){
    const prep=s.tasks.find(x=>definition(x.catalogKey)?.prepFor===k&&x.date<=day(now)&&compatible(s,x,now)&&!excluded(s,x));
    if(prep&&forecast.some(r=>r.task.id===prep.id))return 'Primero completa: '+prep.name+'.';
    const mid=k==='lunch'?'midmorning':'snack',prev=pending(mid);
    if(prev&&before(mid))return require(mid);
    const h=s.history.findLast(h=>h.catalogKey===mid&&h.status==='done'&&day(h.at)===day(now));
    if(h&&now<h.at+60*MIN&&before(mid)===false)return 'Espera hasta las '+localTime(h.at+60*MIN)+' por la comida anterior.';
  }
  if(d?.window&&d.after){
    const h=s.history.findLast(h=>h.catalogKey===d.after&&h.status==='done'&&day(h.at)===day(now));
    if(h&&now<h.at+d.gap*MIN)return 'Espera hasta las '+localTime(h.at+d.gap*MIN)+' por la comida anterior.';
    if(!h&&pending(d.after))return require(d.after);
  }
  if(k==='pole-prepare'&&before('pole-before-shower'))return require('pole-before-shower');
  if(k==='pole-out'){const reason=require('pole-prepare')||(before('pole-before-shower')&&require('pole-before-shower'));if(reason)return reason;}
  if(['pole-back','pole-after-care','pole-shower'].includes(k)){
    const event=s.tasks.find(x=>x.sport==='pole'&&x.fixedEnd>now&&day(x.fixedStart)===day(now));
    if(event)return 'Primero termina la clase de pole a las '+localTime(event.fixedEnd)+'.';
    if(k!=='pole-back'&&pending('pole-back'))return require('pole-back');
  }
  if(t.tripId){
    const trip=s.tasks.find(x=>x.id===t.tripId&&x.trip);
    if(t.tripPhase==='after'&&trip)return 'Primero termina el viaje a las '+localTime(trip.fixedEnd)+'.';
    if(t.tripPhase==='before'&&(!trip||now+estimate(s,t,now)*1000>trip.fixedStart))return 'No cabe antes de la salida del viaje.';
  }
  if(t.prepareFor&&t.prepareFor!==day(now,1))return 'El preparativo corresponde a otra fecha.';
  if(k?.startsWith('laundry:')&&laundryOpen(s,t.location))return 'Primero recoge la colada anterior.';
  if(d?.homeCurtains&&!curtainsReady(s,d))return 'Primero termina el lavado, secado y recogida de las cortinas.';
  if(d?.requiresRecent){const h=s.history.findLast(h=>h.catalogKey===d.requiresRecent&&h.status==='done');if(!h||day(h.at,d.recentDays)<day(now))return 'Primero completa: '+(definition(d.requiresRecent)?.name??d.requiresRecent)+'.';}
  return null;
}
const localTime=at=>new Date(at).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
// Diagnostics use the same forecast and actual prerequisites as the start control.
export function startBlockReason(s,t,now=Date.now(),forecast=schedule(s,now)){
  if(s.active)return 'Termina primero la actividad en curso.';
  if(s.closed?.[day(now)])return 'El día está cerrado.';
  if(!t)return 'La actividad ya no está disponible.';
  if(t.date>day(now))return 'Está planificada para otro día.';
  if(!compatible(s,{...t,ready:Math.min(t.ready,now),voluntary:true},now)||excluded(s,t))return 'No está disponible con el contexto, los recursos o la franja actuales.';
  const row=forecast.find(r=>r.task.id===t.id),d=definition(t.catalogKey);
  const fixed=s.tasks.find(x=>x.fixedStart!=null&&x.fixedStart<=now&&x.fixedEnd>now);
  if(fixed)return 'Compromiso en curso hasta las '+localTime(fixed.fixedEnd)+'.';
  if(t.fixedStart!=null)return 'Compromiso fijo a las '+localTime(t.fixedStart)+'.';
  const prerequisite=advancePrerequisite(s,t,now,forecast);if(prerequisite)return prerequisite;
  if(gymVisitKeys.includes(t.catalogKey)||t.catalogKey==='prebreakfast'){
    if(travelMinutes(s,'gym-out',now)==null||travelMinutes(s,'gym-back',now)==null)return 'Falta configurar el trayecto de gimnasio para esta ubicación.';
    if(!row){
      if(context(s,now)?.work&&!context(s,now)?.trainPriority)return 'No hay una reserva completa compatible con el trabajo y las comidas. Revisa Entrenamiento prioritario.';
      return 'No hay hueco completo para entreno, ida, vuelta y necesidades básicas con los compromisos de hoy.';
    }
  }
  if(t.catalogKey==='prep-breakfast'&&row&&forecast.some(g=>g.task.catalogKey==='training'&&g.end<=row.start))return 'La preparación del desayuno normal queda después del entrenamiento.';
  if(d?.dependent){const h=s.history.findLast(h=>h.catalogKey===d.after&&h.status==='done');if(!h)return 'Primero completa: '+(definition(d.after)?.name??d.after)+'.';if(now<h.at+d.gap*MIN)return 'Espera hasta las '+localTime(h.at+d.gap*MIN)+' por el requisito previo.';}
  if(!homePrerequisites(s,d,now))return 'Falta completar un requisito de esta actividad.';
  if(t.ready>now&&(t.partial&&t.catalogKey!=='work'||d?.dependent||t.repeat))return 'Aplazada hasta las '+localTime(t.ready)+' por la espera mínima.';
  const window=activityWindow(s,{...t,voluntary:true},now);
  if(now<window.start)return 'Disponible a partir de las '+localTime(window.start)+'.';
  if(now+Math.min(estimate(s,t,now),definition(t.catalogKey)?.divisible?minimumSession(t):Infinity)*1000>window.end)return 'No cabe dentro de su franja, que termina a las '+localTime(window.end)+'.';
  const lastWork=s.history.findLast(h=>workActivity(h)&&['done','partial'].includes(h.status)&&day(h.at)===day(now));
  if(lastWork&&now<lastWork.at+breakMinutes(s,lastWork.at)*MIN&&(!d||!['basic','dependency'].includes(d.priority)&&!(d.priority==='personal'&&d.effort===0)))return 'Pausa laboral hasta las '+localTime(lastWork.at+breakMinutes(s,lastWork.at)*MIN)+'.';
  if(now+estimate(s,t,now)*1000>startLimit(s,now,t,forecast))return 'No cabe antes del siguiente compromiso, salida o cierre del día.';
  if(row&&row.start>now)return 'Prevista a las '+localTime(row.start)+'; espera a sus requisitos o a su franja.';
  return 'No hay un hueco compatible con su duración y los requisitos de hoy.';
}
const sleepWarning=(s,now,seconds)=>now+seconds*1000>sleepRecommendation(s,now);
export function startChoices(s,now=Date.now(),forecast){return planningScope(s,()=>startChoicesUncached(s,now,forecast??schedule(s,now)));}
function startChoicesUncached(s,now,forecast){
  if(s.active||s.closed?.[day(now)])return [];
  const fixed=s.tasks.filter(t=>t.fixedStart!=null&&t.fixedEnd>now&&day(t.fixedStart)===day(now));
  const limit=Math.min(sleepEnd(s,now),...fixed.map(t=>t.fixedStart));
  if(limit<=now)return [];
  const result=[],seen=new Set(),add=x=>{const id=x.key??x.id;if(!seen.has(id)){seen.add(id);result.push({...x,...(sleepWarning(s,now,x.seconds)?{sleepWarning:true}:{})});}};
  // Departure/preparation tied to a real fixed class is a genuine boundary.
  // Gym reservations remain preferences and are not treated as appointments.
  const protectedLimit=startLimit(s,now,null,forecast);
  const lastWork=s.history.findLast(h=>workActivity(h)&&['done','partial'].includes(h.status)&&day(h.at)===day(now));
  const recoveryUntil=lastWork?lastWork.at+breakMinutes(s,lastWork.at)*MIN:0;
  const normal=(t,r)=>{
    if(!t||t.provisional||t.goalId||t.fixedStart!=null||isRoutineAnchor(t.catalogKey)||t.date>day(now)||excluded(s,t)||!compatible(s,{...t,ready:Math.min(t.ready,now),voluntary:true},now))return;
    const d=definition(t.catalogKey),current=r&&r.start<=now&&r.end>now;
    if(now<recoveryUntil&&(!d||!['basic','dependency'].includes(d.priority)&&!(d.priority==='personal'&&d.effort===0)))return;
    if(advancePrerequisite(s,t,now,forecast))return;
    if(!homePrerequisites(s,d,now)||d?.homeCurtains&&!curtainsReady(s,d))return;
    if(d?.dependent){const h=s.history.findLast(h=>h.catalogKey===d.after&&h.status==='done');if(!h||now<h.at+d.gap*MIN)return;}
    // An ordinary postponement is reversible; a partial/repeat wait or a
    // dependency delay is not. Projected start times alone never lock a task.
    if(t.ready>now&&(t.partial&&t.catalogKey!=='work'||d?.dependent||t.repeat))return;
    const candidate={...t,voluntary:true,ready:Math.min(t.ready,now)};
    if(!activityFits(s,candidate,now,now,false))return;
    const planned=current?(r.planned||r.seconds):t.catalogKey==='work'?Math.max(0,estimate(s,t,now)-forecastMeetingSeconds(s,now)):estimate(s,t,now);
    let boundary=Math.min(startLimit(s,now,t,forecast),activityWindow(s,candidate,now).end);
    if(['work','professional-learning'].includes(t.catalogKey)){
      const slots=workWindows(s,now),slot=slots?.find(([a,b])=>now>=stamp(now,a)&&now<stamp(now,b));
      if(slots&&!slot)return;
      if(slot)boundary=Math.min(boundary,stamp(now,slot[1]));
    }
    const room=Math.floor((boundary-now)/1000);
    const wanted=current?r.seconds:t.catalogKey==='work'?Math.min(planned,3000):planned;
    const split=d?.divisible??!t.catalogKey;
    const seconds=wanted<=room?wanted:split&&room>=Math.min(wanted,minimumSession(t))?room:0;
    if(seconds>0)add({id:t.id,name:t.name,seconds,planned:!intentional(t)&&['goal','personal'].includes(d?.priority)&&t.catalogKey!=='work'?seconds:planned});
  };
  const routine=(t,key)=>{const d=stepDefinition(key);if(!d)return;const x=advanceRoutine(s,t,d,now,protectedLimit);if(x)add(x);};
  for(const r of forecast){
    const t=s.tasks.find(t=>t.id===(r.task.routineAnchorId??r.task.id));
    if(r.routineSteps?.length){for(const step of r.routineSteps)routine(t,step.id);}
    else normal(t,r);
  }
  for(const t of s.tasks){
    if(isRoutineAnchor(t.catalogKey)){for(const step of blockSteps(s,t.catalogKey,now))routine(t,step.id);}
    else if(realPending(t)||t.prepareFor||t.catalogKey==='work'||definition(t.catalogKey)?.category==='pets'&&definition(t.catalogKey)?.dailyOnly||t.requires==='train'||gymVisitKeys.includes(t.catalogKey)||t.catalogKey==='prebreakfast')normal(t,forecast.find(r=>r.task.id===t.id));
  }
  return result;
}
// Starting a different occurrence must not sacrifice a previously feasible
// protected block. Compare forecasts only at acceptance, never persist them.
function verifyAdvance(s,next,now,before,choice,allowWorkDeficit=false){
  const current=before.find(r=>r.start<=now&&r.end>now);
  if(current&&(choice.key?current.routineSteps?.[0]?.id===choice.key:current.task.id===choice.id))return next;
  const after=schedule(next,now);
  const meals=new Set(MEALS.map(m=>m.key));
  const gym=before.some(r=>r.task.catalogKey==='training');
  const protectedRow=r=>{
    const t=r.task,d=definition(t.catalogKey);
    return meals.has(t.catalogKey)||t.catalogKey==='prep-breakfast'||meals.has(d?.prepFor)||t.tripId||t.prepareFor&&t.prepKind==='essential'||POLE_KEYS.includes(t.catalogKey)||d?.dependent||gym&&GYM_KEYS.includes(t.catalogKey)||t.catalogKey==='rest'&&intentional(t);
  };
  const totals=rows=>{
    const out=new Map();
    for(const r of rows.filter(protectedRow)){
      const id=r.task.routineAnchorId??r.task.id;
      out.set(id,(out.get(id)||0)+r.seconds);
    }
    return out;
  };
  const selected=s.tasks.find(t=>t.id===choice.id);
  if(selected?.catalogKey?.startsWith('laundry:')&&!after.some(r=>r.task.catalogKey==='hang:'+selected.location))throw Error('Adelantar esta lavadora dejaría sin hueco el tendido o secado posterior. El plan se conserva.');
  const remaining=totals(after);
  const lost=[...totals(before)].filter(([id,seconds])=>(remaining.get(id)||0)<seconds);
  if(lost.length){const names=[...new Set(lost.map(([id])=>before.find(r=>(r.task.routineAnchorId??r.task.id)===id)?.task.name).filter(Boolean))];throw Error('Adelantar dejaría sin hueco actividades protegidas (comida, descanso, entreno o dependencia): '+names.join(', ')+'. El plan se conserva.');}
  if(workRowSeconds(after)<workRowSeconds(before)&&!allowWorkDeficit&&!(context(s,now)?.trainPriority&&gymVisitKeys.includes(s.tasks.find(t=>t.id===choice.id)?.catalogKey)))throw Error('Adelantar esta actividad reduciría el trabajo que cabe hoy en '+Math.ceil((workRowSeconds(before)-workRowSeconds(after))/60)+' min. El objetivo y el plan se conservan.');
  return next;
}
export function simultaneousChoices(s,now=Date.now()){
  const a=s.active,t=s.tasks.find(t=>t.id===a?.id),c=context(s,now);
  if(!a||!t)return [];
  const d=definition(t.catalogKey);
  let keys=[];
  if(t.catalogKey==='work'&&c?.work)keys=['work-walk','work-ai'].filter(k=>workGoalExtra(s,k,now)&&(k!=='work-walk'||HOMES.includes(c.location)));
  else if(t.trip&&['train','bus','plane'].includes(t.trip.transport))keys=['reading',englishContext(s,now)?'english-read':'english','catalan','music','podcast','audiobook'];
  else if(d?.priority==='maintenance'&&t.location===c?.location&&!['shopping','trash','air'].includes(t.catalogKey.split(':')[0])||d?.prepFor&&t.location===c?.location||['prep-breakfast','creative-cooking','batch-cook'].includes(t.catalogKey)&&HOMES.includes(c?.location))keys=['music','podcast','audiobook'];
  const extras=a.extras??{};
  if(t.catalogKey!=='work'&&Object.keys(extras).length)keys=[];
  const limit=Math.min(t.fixedEnd??Infinity,sleepEnd(s,now),...s.tasks.filter(x=>x.id!==t.id&&x.fixedStart!=null&&x.fixedEnd>now&&day(x.fixedStart)===day(now)).map(x=>x.fixedStart));
  if(now>=limit||a.routineStep)keys=[];
  const allowed=keys.filter(k=>!(definition(k)?.goalFamily==='english'&&(s.excluded.includes('catalog:english')||s.excluded.includes('practicar inglés')))&&!extras[k]&&!excluded(s,{name:definition(k).name,catalogKey:k})&&resourceAvailable(s,definition(k),c?.location));
  // Existing work extras can be stopped even after a context or goal is changed.
  return [...Object.keys(extras),...allowed].map(key=>({key,name:definition(key)?.name??key,started:extras[key]?.started}));
}
export function nextStep(s,now=Date.now()){return schedule(s,now).find(x=>x.start<=now&&x.end>=now)||null}
// Only a pending training decision, not a closed day or an ongoing session.
export function trainingWithoutSlot(s,now=Date.now(),forecast=()=>schedule(s,now)){
  const t=s.tasks.find(t=>t.catalogKey==='training'&&t.date<=day(now));
  if(!t||!context(s,now)?.train||s.closed?.[day(now)]||t.id===s.active?.id||now>=sleepEnd(s,now))return null;
  return (typeof forecast==='function'?forecast():forecast).some(r=>r.task.id===t.id)?null:t;
}
export function canMoveTraining(s,t,now){
  // Do not move an underway/partially recorded gym visit via this shortcut.
  return !!t&&!s.active&&!t.partial&&t.ready<=now&&!s.history.some(h=>day(h.at)===day(now)&&['done','partial'].includes(h.status)&&['gym-out','training'].includes(h.catalogKey));
}
export function notices(s,now=Date.now(),forecast=null){
  const out=[], plans=s.tasks.filter(t=>t.fixedStart!=null&&day(t.fixedStart)<=day(now));
  if(plans.some(t=>t.fixedEnd<=now&&t.id!==s.active?.id))out.push('Hay un compromiso vencido sin confirmar. Revísalo en pendientes.');
  const active=s.tasks.find(t=>t.id===s.active?.id);
  if(active&&plans.some(t=>t.id!==active.id&&t.fixedStart<Math.max(now+1,s.active.started+(s.active.segmentSeconds||active.seconds)*1000)&&t.fixedEnd>now))out.push('La actividad en curso coincide con un compromiso.');
  const rows=()=>forecast??=schedule(s,now);
  if(active){
    const plannedEnd=s.active.started+(s.active.segmentSeconds||active.seconds)*1000;
    if(Math.max(now,plannedEnd)>sleepRecommendation(s,now))out.push('La actividad en curso supera la hora recomendada de dormir. Tú decides cuándo terminar.');
    if(Object.keys(s.active.extras??{}).length&&now>=Math.min(plannedEnd,active.fixedEnd??Infinity))out.push('Hay cronómetros simultáneos activos fuera del tiempo previsto. Revisa cuándo terminarlos; se registra el tiempo real.');
  }
  const conflict=mealConflict(s,now);
  if(context(s,now)&&!s.closed?.[day(now)])for(const key of ['lunch','dinner']){
    const meal=s.tasks.find(t=>t.catalogKey===key&&t.date<=day(now));
    if(meal&&meal.id!==active?.id&&conflict?.main!==key&&mealFits(s,meal,now)&&!rows().some(r=>r.task.id===meal.id))out.push('No encaja '+(key==='lunch'?'la comida':'la cena')+' en el plan. Revisa el horario.');
  }
  const work=s.tasks.find(t=>t.catalogKey==='work'&&t.date<=day(now));
  if(work&&context(s,now)?.work&&!s.closed?.[day(now)]&&workRowSeconds(rows())<work.seconds)
    out.push(context(s,now)?.trainPriority?'Entrenamiento prioritario: quedan '+Math.ceil((work.seconds-workRowSeconds(rows()))/60)+' min de trabajo sin hueco. Objetivo laboral sin modificar; puedes ajustarlo en Preferencias.':'No encaja todo el trabajo previsto con los compromisos y las pausas de hoy. Revisa la jornada si necesitas ajustar su duración.');
  if(trainingWithoutSlot(s,now,rows))out.push('No hay hueco completo para entrenar con preparación, trayectos y cuidados. Revisa el día; si aún no has iniciado la sesión, puedes pasarla a mañana.');
  if(plans.some(t=>t.sport==='pole'&&t.fixedEnd>now)&&s.tasks.some(t=>['pole-prepare','pole-out','pole-back','pole-after-care'].includes(t.catalogKey)&&t.date<=day(now)&&!rows().some(r=>r.task.id===t.id)))out.push('Algún preparativo o trayecto de pole no encaja; revisa tiempos y compromisos.');
  if(now>=sleepEnd(s,now)&&s.tasks.some(t=>t.date<=day(now)&&important(t)&&compatible(s,t,now)))out.push('Quedan obligaciones pendientes al cerrar el día.');
  return out;
}
// One pending instance per catalog key. Completed/cancelled instances govern recurrence;
// changing today's answers only hides incompatible tasks, never deletes them.
// The day answer is a plan, but an explicit decision to skip/move strength
// training must change it too. Recover decisions saved by 0.7.1 on reload.
const gymStartKeys=['gym-prepare','gym-out','training'];
const gymTodayProgress=(s,now)=>s.history.some(h=>h.catalogKey==='training'&&['done','partial'].includes(h.status)&&day(h.at)===day(now));
function reconcileGymDecision(state,now){
  const date=day(now),c=context(state,now);
  if(!c?.train||gymTodayProgress(state,now)||state.tasks.some(t=>t.id===state.active?.id&&t.catalogKey==='training'))return state;
  const moved=state.tasks.some(t=>gymStartKeys.includes(t.catalogKey)&&t.explicitTomorrow&&t.date===day(now,1)&&t.dueSince<=date);
  const skipped=!state.tasks.some(t=>t.catalogKey==='training'&&t.date<=date)&&state.history.some(h=>h.catalogKey==='training'&&h.status==='cancelled'&&h.reason==='omit'&&day(h.at)===date);
  if(!moved&&!skipped)return state;
  const s=structuredClone(state);s.contexts[date].train=false;delete s.contexts[date].trainPriority;
  if(moved){
    const tomorrow=day(now,1);if(s.contexts[tomorrow]){s.gymPostponements??={};s.gymPostponements[date]={tomorrow,previous:!!s.contexts[tomorrow].train};s.contexts[tomorrow].train=true;}
    for(const t of s.tasks)if(gymStartKeys.includes(t.catalogKey)&&t.date<=date&&t.id!==s.active?.id){t.dueSince??=t.date;t.date=tomorrow;t.ready=now;t.explicitTomorrow=true;}
  }
  return s;
}
export function refresh(state,now=Date.now()) {let base=reconcileGymDecision(state,now);const loc=context(base,now)?.location;if(HOMES.includes(loc)&&!base.homeIntroduced?.[loc]){base=structuredClone(base);base.homeIntroduced??={};base.homeIntroduced[loc]=day(now);}return refreshFoodState(planningScope(base,()=>refreshBase(base,now)),now);}
function refreshBase(state,now=Date.now()) {
  const c=context(state,now);
  let s=state;
  // The same retirement policy is used on midnight and in the forecast copy.
  // Also recognize untouched tasks shifted by the previous version at closure.
  const litterCovered=t=>t.catalogKey?.startsWith('bed:')&&t.id!==s.active?.id&&!intentional(t)&&day(lastDone(state,'sheets:'+t.location)?.at??0)===day(now)||t.catalogKey?.startsWith('pet-litter:')&&t.id!==s.active?.id&&!intentional(t)&&day(lastDone(state,'litter-change:'+t.location)?.at??0)===day(now);
  if(s.tasks.some(litterCovered)){s=structuredClone(s);s.tasks=s.tasks.filter(t=>!litterCovered(t));}
  if(s.tasks.some(t=>boundaryRetire(s,t,now))){
    s=structuredClone(s);
    s.tasks=s.tasks.filter(t=>{if(!boundaryRetire(s,t,now))return true;archiveBoundary(s,t,now);return false;});
  }
  if(s.tasks.some(t=>t.id!==s.active?.id&&!t.customDuration&&isRoutineAnchor(t.catalogKey)&&t.catalogKey!=='gym-late-care'&&t.name!==definition(t.catalogKey)?.name)){
    if(s===state)s=structuredClone(state);
    for(const t of s.tasks)if(t.id!==s.active?.id&&!t.customDuration&&isRoutineAnchor(t.catalogKey)&&t.catalogKey!=='gym-late-care')t.name=definition(t.catalogKey).name;
  }
  if(s.tasks.some(t=>t.id!==s.active?.id&&!intentional(t)&&t.catalogKey?.startsWith('air:')&&t.name==='Ventilar')){
    if(s===state)s=structuredClone(state);for(const t of s.tasks)if(t.id!==s.active?.id&&!intentional(t)&&t.catalogKey?.startsWith('air:')&&t.name==='Ventilar'){t.name=definition(t.catalogKey).name;t.seconds=60;}
  }
  if(!c||s.closed?.[day(now)]) return s;
  if(s.tasks.some(t=>t.catalogKey==='pole'&&!intentional(t)&&t.id!==s.active?.id)){
    if(s===state)s=structuredClone(state);
    s.tasks=s.tasks.filter(t=>{if(t.catalogKey!=='pole'||intentional(t)||t.id===s.active?.id)return true;archiveBoundary(s,t,now);return false;});
  }
  // Retire only untouched replaced/contextual suggestions; never history or explicit choices.
  const staleEnglish=t=>t.id!==s.active?.id&&!intentional(t)&&(t.catalogKey==='english'&&englishContext(s,now)||definition(t.catalogKey)?.preply&&!compatible(s,t,now));
  if(s.tasks.some(staleEnglish)){if(s===state)s=structuredClone(state);s.tasks=s.tasks.filter(t=>!staleEnglish(t));}
  const poleToday=s.tasks.some(t=>t.sport==='pole'&&t.date===day(now))||s.history.some(h=>h.sport==='pole'&&h.status==='done'&&day(h.at)===day(now));
  if(!poleToday&&s.tasks.some(t=>POLE_KEYS.includes(t.catalogKey)&&!intentional(t)&&t.id!==s.active?.id)){
    if(s===state)s=structuredClone(state);s.tasks=s.tasks.filter(t=>!POLE_KEYS.includes(t.catalogKey)||intentional(t)||t.id===s.active?.id);
  }
  for(const entry of CATALOG) {
    const {key,name,minutes,interval,requires,location}=entry;
    if(foodData(s)&&key.startsWith('shopping:'))continue;
    if(isRoutineAnchor(key)&&key!=='gym-late-care'&&!blockSeconds(s,key,now)&&!blockSteps(s,key,now).some(d=>d.automatic&&d.status==='deferred'))continue;
    if(key==='ai'&&workGoalExtra(s,'work-ai',now))continue;
    if(entry.superseded)continue;
    if(entry.homeCurtains&&!curtainsReady(s,entry))continue;
    if(key.startsWith('bed:')&&day(lastDone(state,'sheets:'+location)?.at??0)===day(now))continue;
    if(key.startsWith('pet-litter:')&&day(lastDone(state,'litter-change:'+location)?.at??0)===day(now))continue;
    if(entry.onDemand&&!(key==='professional-learning'&&resourceAvailable(s,entry,c.location))&&!(POLE_KEYS.includes(key)&&poleToday&&key!=='pole-shower')&&!(key==='prep-breakfast'&&(s.preferences?.mealPrep?.[day(now)]?.breakfast==='yes'||!!foodTask(s,{catalogKey:key,date:day(now)},now)&&s.preferences?.mealPrep?.[day(now)]?.breakfast!=='no')))continue;
    if(entry.supersedes&&s.excluded.includes('catalog:'+entry.supersedes))continue;
    if(entry.prepFor&&s.preferences?.mealPrep?.[day(now)]?.[entry.prepFor]==='no')continue;
    if(key==='pole-before-shower'&&s.history.some(h=>['shower','gym-late-shower'].includes(h.catalogKey)&&h.status==='done'&&day(h.at)===day(now)))continue;
    if(key.startsWith('laundry:')&&laundryOpen(s,location))continue;
    if(key.includes('-curtains-remove:')&&pendingCurtains(state,location).includes(key))continue;
    if(entry.dependent&&!s.history.some(h=>h.catalogKey===entry.after&&h.status==='done'&&h.at>(s.history.findLast(x=>x.catalogKey===key&&x.status==='done')?.at??0)))continue;
    if(entry.prepFor&&s.history.some(h=>h.catalogKey===entry.prepFor&&['done','cancelled'].includes(h.status)&&day(h.at)===day(now)))continue;
    const candidate={name,catalogKey:key,requires,location};
    if(!compatible(s,candidate,now)||excluded(s,candidate)) continue;
    if(s.tasks.some(t=>t.catalogKey===key || (!t.catalogKey && normalized(t.name)===normalized(name) && t.location===location))) continue;
    const last=[...catalogHistory(state,key),...(entry.supersedes?catalogHistory(state,entry.supersedes).filter(h=>h.status==='done'):[])].sort((a,b)=>a.at-b.at).findLast(h=>['done','cancelled'].includes(h.status));
    if(entry.homeKind&&!entry.homeCurtains&&!key.startsWith('dishes:')){const needed=domesticNeed(state,entry,now);if(!needed.due||last?.status==='cancelled'&&day(last.at)===day(now))continue;}
    const dishRepeat=key.startsWith('dishes:')&&last?.status==='done'&&day(last.at)===day(now)&&['breakfast','lunch','dinner'].some(k=>catalogHistory(state,k).some(h=>h.status==='done'&&h.at>last.at&&day(h.at)===day(now)));
    const recentTrain=['shower','care'].includes(key)&&s.history.findLast(h=>['training','pole'].includes(h.catalogKey)&&h.status==='done');
    const dueShower=['shower','care'].includes(key)&&recentTrain&&day(recentTrain.at)===day(now)&&(!last||last.at<recentTrain.at)&&!(recentTrain.at>=stamp(now,840)&&last&&day(last.at)===day(now));
    const effort=key==='rest'?recentEffort(s,now):0;
    const dueRest=key==='rest'&&last?.status==='done'&&now-last.at>=30*MIN&&effort>=50*60;
    const repeat=entry.repeatGap&&last?.status==='done'&&day(last.at)===day(now);
    if(key==='work'){if(worked(s,now)>=workGoal(s,now)||last?.status==='cancelled'&&day(last.at)===day(now))continue;}else if(last&&!dueShower&&!dueRest&&!repeat&&!dishRepeat){
      if(last.status==='cancelled'){if(day(last.at)===day(now))continue;}
      else if(entry.homeKind){if(!entry.homeCurtains&&day(last.at)===day(now))continue;}
      else if(entry.priority==='maintenance'){
        if(day(last.at)===day(now)||Object.entries(s.contexts).filter(([date,c])=>date>day(last.at)&&date<=day(now)&&c.location===location).length<(key.startsWith('laundry:')?2:interval))continue;
      }else if(day(last.at,interval)>day(now))continue;
    }
    if(s===state) s=structuredClone(state);
    s.tasks.push({name,seconds:key==='work'?Math.max(60,workGoal(s,now)-worked(s,now)):(key==='training'&&c.location==='mataro'?120:minutes)*60,...(key==='work'?{workDay:day(now)}:{}),id:s.nextId++,date:day(now),ready:repeat?Math.max(now,last.at+entry.repeatGap*MIN):now,...(repeat?{repeat:true}:{}),...(dishRepeat?{homeMealRepeat:true}:{}),catalogKey:key,...(location?{location}:{}),...(requires?{requires}:{})});
  }
  for(const t of [...s.tasks]){
    if(t.catalogKey==='laundry:'+c.location&&t.id!==s.active?.id&&!intentional(t)){
      const batch=pendingCurtains(state,c.location).filter(k=>!catalogHistory(state,t.catalogKey).some(h=>h.status==='done'&&h.at>(lastDone(state,k)?.at??Infinity)&&h.task?.textileBatch?.includes(k)));
      if(batch.length&&JSON.stringify(t.textileBatch)!==JSON.stringify(batch)){if(s===state)s=structuredClone(state);const row=s.tasks.find(x=>x.id===t.id);row.textileBatch=batch;row.name='Poner una lavadora · cortinas';}
    }
    const d=definition(t.catalogKey);
    if(!d?.homeBefore||t.location!==c.location||t.date>day(now))continue;
    for(const key of d.homeBefore){
      if(lastDone(state,key)&&day(lastDone(state,key).at)===day(now)||s.tasks.some(x=>x.catalogKey===key))continue;
      const p=definition(key),candidate={name:p.name,catalogKey:key,location:p.location};
      if(excluded(s,candidate)||p.supersedes&&s.excluded.includes('catalog:'+p.supersedes)||!compatible(s,candidate,now))continue;
      if(s===state)s=structuredClone(state);
      s.tasks.push({...candidate,id:s.nextId++,date:day(now),ready:now,seconds:p.minutes*60,homePrerequisite:true});
    }
  }
  return syncGymPreparation(s,now);
}
export const elapsed = (s, now = Date.now()) => s.active ? Math.max(0, Math.floor((now-s.active.started)/1000)) : 0;
// A meal/preparation recorded from Hoy has one identity in both ledgers.
function linkedFoodHistory(s,e){
 const ref=e.plannerRecord;if(!ref)return null;
 const matches=s.history.filter(h=>h.status==='done'&&h.at===ref.at);
 const expected=e.kind==='meal'?h=>h.catalogKey===e.meal?.split('|')[1]:e.kind==='cook'?h=>h.catalogKey==='batch-cook'||h.catalogKey==='prep-breakfast'||h.catalogKey?.startsWith('prep-lunch:')||h.catalogKey?.startsWith('prep-dinner:'):e.kind==='move'?h=>h.catalogKey==='food-thaw':()=>false;
 const direct=matches.find(h=>h.id===ref.id&&expected(h));if(direct)return direct;
 // Prior versions could remap the planner ID without the food link. Repair
 // only uniquely identifiable same-time, same-kind realizations; never guess.
 const candidates=matches.filter(expected);return candidates.length===1?candidates[0]:null;
}
export function change(state,action,data={},now=Date.now()){
  const f=foodData(state);
  if(action.startsWith('food')){
    const event=['foodUndoMeal','foodUndoCook'].includes(action)&&f?.events.find(e=>e.id===data.id&&!e.void);
    const linked=event&&linkedFoodHistory(state,event);
    const next=foodAction(structuredClone(state),action,data,now);
    if(linked)return change(next,'undoCompletion',{id:linked.id,at:linked.at,record:linked},now);
    return refresh(next,now);
  }
  if(!f)return changeBase(state,action,data,now);
  let base=state;
  if(action==='undoCompletion'||action==='undoShower'){
    base=structuredClone(state);
    for(const e of foodData(base).events.filter(x=>!x.void)){
      const h=linkedFoodHistory(state,e);if(!h||h.id!==data.id||h.at!==data.at)continue;
      if(e.kind==='cook'&&foodData(base).events.some(x=>x.preparedFrom===e.id&&!x.void))throw Error('Corrige primero las comidas que utilizaron esta preparación.');
      e.void=true;
    }
  }
  const target=action==='record'?(state.tasks.find(t=>t.catalogKey===data.key&&t.date<=day(now))??{catalogKey:data.key,date:day(now)}):state.tasks.find(t=>t.id===(state.active?.id??data.id))??(data.id==null?available(state,now)[0]:null);
  const binding=action==='record'?foodTask(state,target,now):state.active?.foodBinding??foodTask(state,target,now);
  const next=changeBase(base,action,data,now);
  if(['start','startNow'].includes(action)&&next.active&&!state.active){const t=next.tasks.find(t=>t.id===next.active.id),b=foodTask(next,t,now);if(b)next.active.foodBinding=structuredClone(b);}
  if(['done','finish','record'].includes(action)&&binding&&next.history.slice(state.history.length).some(h=>h.status==='done'&&(target?.id==null||h.id===target.id))){
    const oldCount=foodData(next).events.length;completeFoodTask(next,binding,now,f.plan);
    const h=next.history.slice(state.history.length).find(h=>h.status==='done'&&(target?.id==null||h.id===target.id));
    for(const e of foodData(next).events.slice(oldCount)){e.plannerRecord={id:h.id,at:h.at};}
  }
  return refreshFoodState(next,now);
}
function changeBase(state, action, data = {}, now = Date.now()) {
  const s = structuredClone(state);
  s.contexts ??= {};
  if(action==='startNow'){
    const before=schedule(s,now);
    const choice=startChoices(s,now,before).find(x=>data.key!=null?x.key===data.key:data.id!=null&&x.id===data.id);
    if(!choice)throw Error(data.id!=null?startBlockReason(s,s.tasks.find(t=>t.id===data.id),now,before):'El paso ya no cabe ahora o tiene un requisito de rutina pendiente.');
    if(choice.key)return verifyAdvance(s,change(s,'routineStep',{key:choice.key,operation:'start',advance:true,executionId:data.executionId},now),now,before,choice,data.allowWorkDeficit===true);
    const t=s.tasks.find(t=>t.id===choice.id);if(t.ready>now)t.ready=now;
    return verifyAdvance(s,change(s,'start',{id:t.id,plannedSeconds:choice.planned,...(choice.seconds<choice.planned?{segmentSeconds:choice.seconds}:{}),executionId:data.executionId,voluntary:true},now),now,before,choice,data.allowWorkDeficit===true);
  }
  if(['goalEdit','goalRecord','goalCorrect','goalReminder'].includes(action))return goalAction(s,action,data,now);
  if(action==='homeRatings'){const loc=context(s,now)?.location;if(data.location!==loc)throw Error('La ubicación ha cambiado.');saveHomeRatings(s,loc,data.ratings,now);return refresh(s,now);}
  if(action==='context'){
    if(!validContext(data)) throw Error('Responde las tres preguntas del día.');
    const date=day(now),was=context(s,now);
    s.contexts[date]=contextValue(data);
    if(data.ratings&&Object.keys(data.ratings).length)saveHomeRatings(s,data.location,data.ratings,now);
    // An explicit switch back to gym today supersedes the earlier postponement.
    if(data.train&&!gymTodayProgress(s,now)){
      const postponed=s.gymPostponements?.[date];if(postponed){if(s.contexts[postponed.tomorrow]?.train===true){s.contexts[postponed.tomorrow].train=postponed.previous;if(!postponed.previous)delete s.contexts[postponed.tomorrow].trainPriority;}delete s.gymPostponements[date];}
      for(const t of s.tasks)if(gymStartKeys.includes(t.catalogKey)&&t.explicitTomorrow&&t.date===day(now,1)&&t.dueSince<=date){t.date=date;t.ready=now;delete t.explicitTomorrow;delete t.deferred;}
      if(was?.train===false&&!s.tasks.some(t=>t.catalogKey==='training'&&t.date<=date)&&s.history.some(h=>h.catalogKey==='training'&&h.status==='cancelled'&&h.reason==='omit'&&day(h.at)===date)){
        const d=definition('training');s.tasks.push({id:s.nextId++,name:d.name,catalogKey:d.key,requires:d.requires,seconds:(data.location==='mataro'?120:d.minutes)*60,date,ready:now});
      }
    }
    return refresh(s,now);
  }
  if(action==='prepareTomorrow'){
    if(data.date!==day(now,1))throw Error('La fecha ha cambiado. Abre de nuevo Preparar mañana.');
    if(!validContext(data))throw Error('Responde las tres preguntas del día.');
    if(data.wake!=null&&!validMinute(data.wake))throw Error('Hora de despertar no válida.');
    if(data.workMinutes!=null&&(!Number.isInteger(data.workMinutes)||data.workMinutes<0||data.workMinutes>720))throw Error('Indica entre 0 y 720 minutos de trabajo.');
    s.contexts[data.date]=contextValue(data);
    for(const [date,p] of Object.entries(s.gymPostponements??{}))if(p.tomorrow===data.date)delete s.gymPostponements[date];
    s.preferences??={};s.preferences.wake??={};
    if(Object.hasOwn(data,'wake')){if(data.wake==null)delete s.preferences.wake[data.date];else s.preferences.wake[data.date]=data.wake;}
    if(Object.hasOwn(data,'workMinutes')){s.preferences.workMinutes??={};if(data.workMinutes==null)delete s.preferences.workMinutes[data.date];else s.preferences.workMinutes[data.date]=data.workMinutes;}
    return syncGymPreparation(s,now);
  }
  if(action!=='start'&&typeof data.id==='string'&&data.id.startsWith('routine:')){const id=Number(data.id.split(':')[1]);if(s.tasks.some(t=>t.id===id&&isRoutineAnchor(t.catalogKey)))data={...data,id};}
  const a = s.active;
  const timerActions=['finish','partial','cancelToday','cancelReplan','cancelTomorrow'];
  if(timerActions.includes(action)&&data.expectedActive){
    const e=data.expectedActive;
    if(!a||e.id!==a.id||e.started!==a.started||e.routineStep!==a.routineStep||e.executionId!==a.executionId)throw Error('El cronómetro ha cambiado. Revisa la actividad en curso.');
  }
  const target = a ? s.tasks.find(t=>t.id===a.id) : data.id!=null?s.tasks.find(t=>t.id===data.id):available(s, now)[0];
  const remove = id => {s.tasks = s.tasks.filter(t=>t.id!==id)};
  const reconcileWork=()=>{const t=s.tasks.find(t=>t.catalogKey==='work'&&t.date<=day(now));if(!t||t.id===s.active?.id)return;const left=workGoal(s,now)-worked(s,now);if(left>0)t.seconds=left;else remove(t.id);};
  const move = (t, date = day(now), ready = now) => { remove(t.id); s.tasks.push({...t,dueSince:t.dueSince||t.date,date,ready}); };
  const log = (t, status, seconds,reason) => s.history.push({name:t.name,id:t.id,status,seconds,at:now,...(reason?{reason}:{}),...(t.prepareFor?{prepareFor:t.prepareFor,prepKind:t.prepKind,prepSource:t.prepSource}:{}),...(t.location?{location:t.location}:{}),...(t.catalogKey?{catalogKey:t.catalogKey}:{}),...(t.sport?{sport:t.sport}:{}),...(t.tripId?{tripId:t.tripId}:{}),...(t.trip?{trip:t.trip,fixedStart:t.fixedStart,fixedEnd:t.fixedEnd}:{}),...(status==='done'&&reason!=='routine-resolved'&&s.tasks.some(x=>x.id===t.id)?{task:structuredClone(t)}:{})});
  function finishExtra(key,extra){
    let start=extra.started;while(start<now){const next=new Date(start);next.setHours(24,0,0,0);const end=Math.min(now,next.getTime()),seconds=Math.floor((end-start)/1000);if(seconds>0)s.history.push({id:'extra:'+key+':'+extra.started+':'+start,name:definition(key).name,catalogKey:key,status:'done',seconds,at:end===next.getTime()?end-1:end,location:extra.location,concurrent:true,...(target?.catalogKey==='work'?{workExecution:a.executionId??String(a.started)}:{parentExecution:a.executionId??String(a.started)})});start=end;}
    // A real optional companion replaces an untouched automatic occurrence
    // for today, never an explicit pending task or its history.
    if(now>extra.started&&!['work-walk','work-ai'].includes(key))s.tasks=s.tasks.filter(t=>t.id===a.id||t.catalogKey!==key||t.date>day(now)||intentional(t));
  }
  const validate = () => {
    const name=String(data.name??'').trim();
    const minutes=Number(data.minutes);
    if (!name || name.length>120 || !Number.isInteger(minutes)||minutes<1||minutes>1440) throw Error('Indica un nombre y una duración de 1 a 1440 minutos.');
    if (excluded(s,{name,location:data.location??target?.location})) throw Error('Esta actividad está excluida. Elige otro nombre.');
    return {name,seconds:minutes*60};
  };
  if(['addTomorrowExtra','editTomorrowExtra','addPreparation','editPreparation','removeTomorrowItem'].includes(action)){
    if(data.date!==day(now,1))throw Error('La fecha ha cambiado. Abre de nuevo Preparar mañana.');
    const old=s.tasks.find(t=>t.id===data.id&&(t.tomorrowExtra&&t.date===data.date||t.prepareFor===data.date));
    if((action.startsWith('edit')||action==='removeTomorrowItem')&&(!old||old.id===a?.id))throw Error('No puedes modificar esta actividad.');
    if(action==='removeTomorrowItem'){log(old,'cancelled',null,'omit');remove(old.id);return s;}
    const prep=action.endsWith('Preparation');
    if(prep&&s.closed?.[day(now)])throw Error('Hoy ya está cerrado. Reabre el día para añadir un preparativo.');
    const name=String(data.name??'').trim(),minutes=Number(data.minutes);
    if(!name||name.length>120||!Number.isInteger(minutes)||minutes<1||minutes>1440)throw Error('Indica nombre y duración válidos.');
    if(prep&&!['essential','optional'].includes(data.kind))throw Error('Indica si el preparativo es necesario u opcional.');
    const t={...old,name,seconds:minutes*60,id:old?.id??s.nextId++,date:prep?day(now):data.date,ready:old?.ready??(prep?Math.max(now,stamp(now,1020)):stamp(now,1440)),customDuration:true,...(prep?{prepareFor:data.date,prepKind:data.kind,prepSource:old?.prepSource??'manual'}:{tomorrowExtra:true,explicitTomorrow:true})};
    if(excluded(s,t))throw Error('Esta actividad está excluida.');
    if(old)remove(old.id);s.tasks.push(t);return s;
  }
  if(action==='plan'||action==='editPlan'){
    const name=String(data.name??'').trim(), start=Number(data.start), end=Number(data.end);
    if(!name||name.length>120||!Number.isFinite(start)||!Number.isFinite(end)||start>=end||![day(now),day(now,1)].includes(day(start))||day(end)!==day(start)||data.date!=null&&data.date!==day(start))throw Error('Indica un compromiso de hoy o mañana con horas válidas.');
    if(s.tasks.some(t=>t.fixedStart!=null&&t.id!==data.id&&t.fixedStart<end&&t.fixedEnd>start))throw Error('El compromiso coincide con otro plan.');
    const old=action==='editPlan'?s.tasks.find(t=>t.id===data.id&&t.fixedStart!=null):null;
    if(action==='editPlan'&&(!old||old.id===a?.id||![day(now),day(now,1)].includes(old.date)))throw Error('No puedes editar este compromiso.');
    if(data.sport==='pole'&&s.tasks.some(t=>t.sport==='pole'&&t.id!==data.id&&t.date===day(start)))throw Error('Solo se admite una clase de pole por día.');
    const trip=data.sport==='travel'?{origin:String(data.origin??'').trim(),destination:String(data.destination??'').trim(),transport:String(data.transport??'').trim(),needs:[...new Set(data.needs??[])].filter(k=>['trip-bag','trip-docs','trip-food','trip-home','trip-pets','trip-unpack'].includes(k))}:null;
    if(trip&&(!trip.origin||!trip.destination||!['train','car','plane','bus','other'].includes(trip.transport)||trip.origin.length>100||trip.destination.length>100))throw Error('Indica origen, destino y transporte del viaje.');
    const t={name,id:old?.id??s.nextId++,seconds:Math.ceil((end-start)/1000),date:day(start),ready:start,fixedStart:start,fixedEnd:end,...(['pole','english','work'].includes(data.sport??old?.sport)?{sport:data.sport??old.sport}:{}),...(trip?{trip}:{})};
    if(old)remove(old.id);s.tasks.push(t);
    if(trip||old?.trip){
      // Linked choices are not duplicated by edit, and active/partial work stays intact.
      const linked=s.tasks.filter(x=>x.tripId===t.id);
      s.tasks=s.tasks.filter(x=>x.tripId!==t.id||x.id===a?.id||intentional(x)||trip?.needs.includes(x.catalogKey));
      for(const x of linked)if(s.tasks.includes(x)&&x.id!==a?.id&&!x.partial){x.tripDate=t.date;x.date=x.catalogKey==='trip-unpack'?t.date:day(now);x.ready=x.catalogKey==='trip-unpack'?end:Math.max(now,t.date>day(now)?stamp(now,1020):now);}
      for(const key of trip?.needs??[]){
        if(s.tasks.some(x=>x.tripId===t.id&&x.catalogKey===key)||s.history.some(h=>h.tripId===t.id&&h.catalogKey===key&&h.status==='done'))continue;
        const d=definition(key);
        s.tasks.push({id:s.nextId++,name:d.name,catalogKey:key,seconds:d.minutes*60,date:key==='trip-unpack'?t.date:day(now),ready:key==='trip-unpack'?end:Math.max(now,t.date>day(now)?stamp(now,1020):now),tripDate:t.date,tripId:t.id,tripPhase:key==='trip-unpack'?'after':'before'});
      }
    }
    return [t.sport,old?.sport].some(k=>['pole','english'].includes(k))?refresh(s,now):s;
  }
  if(action==='removePlan'){
    const t=s.tasks.find(t=>t.id===data.id&&t.fixedStart!=null);
    if(!t||t.id===a?.id)throw Error('No puedes quitar este compromiso.');
    log(t,'cancelled',null);remove(t.id);s.tasks=s.tasks.filter(x=>x.tripId!==t.id||x.id===a?.id||intentional(x));return ['pole','english'].includes(t.sport)?refresh(s,now):s;
  }
  if(action==='catalogPreferences'){
    const loc=data.location;if(![...HOMES,'other'].includes(loc))throw Error('Ubicación no válida.');
    const values={};for(const k of ['pets','screen','crafts','ingredients','professional'])if(typeof data[k]==='boolean')values[k]=data[k];
    s.preferences??={};s.preferences.resources??={};s.preferences.resources[loc]={...s.preferences.resources[loc],...values};
    return refresh(s,now);
  }
  if(action==='personalRoutinePreference'){
    const d=stepDefinition(data.key),loc=data.location,frequency=Number(data.frequency);
    if(!d||![-1,0,1,2,3,7,14,30].includes(frequency)||![...HOMES,'other'].includes(loc))throw Error('Preferencia de rutina no válida.');
    s.preferences??={};s.preferences.personalRoutines??={};s.preferences.personalRoutines[loc]??={};
    s.preferences.personalRoutines[loc][d.id]=frequency;return refresh(s,now);
  }
  if(action==='earlyNight'){
    if(a||s.closed?.[day(now)]||!context(s,now)||minute(now)<1080)throw Error('Puedes adelantar la rutina de noche a partir de las 18:00.');
    s.preferences??={};s.preferences.earlyNight??={};s.preferences.earlyNight[day(now)]=now;
    return refresh(s,now);
  }
  const finalizeRoutine=(t)=>{
    if(!t)return;
    const steps=blockSteps(s,t.catalogKey,now).filter(d=>d.applicable&&d.automatic);
    const unresolved=steps.filter(d=>['pending','deferred'].includes(d.status));
    if(unresolved.length){
      t.ready=Math.min(...unresolved.map(d=>d.status==='deferred'?d.ready:now));
      return;
    }
    // A block is resolved, not a bulk claim that all its contents were done.
    log(t,'done',0,'routine-resolved');remove(t.id);
  };
  if(action==='start'&&typeof data.id==='string'&&data.id.startsWith('routine:')){
    const r=schedule(s,now).find(x=>x.task.id===data.id&&x.start<=now&&x.end>now);
    if(!r?.routineSteps?.length)throw Error('El paso ya no está disponible.');
    return change(s,'routineStep',{key:r.routineSteps[0].id,operation:'start',executionId:data.executionId},now);
  }
  if(action==='routineStep'||a?.routineStep&&['finish','partial','cancelToday','cancelReplan','cancelTomorrow'].includes(action)){
    const finishing=action!=='routineStep',id=finishing?a.routineStep:data.key,d=stepDefinition(id);
    if(!d||d.link||!context(s,now)||s.closed?.[day(now)]&&!finishing)throw Error('Paso no disponible.');
    if(a&&!finishing)throw Error('Termina primero la actividad en curso.');
    let st=routineStepState(s,d,now);const t=finishing?target:s.tasks.find(x=>isRoutineAnchor(x.catalogKey)&&anchorKey(x.catalogKey)===d.anchor&&x.date<=day(now));
    const op=finishing?(action==='finish'?'done':action==='cancelToday'?'omit':action==='partial'?'partial':'defer'):data.operation;
    if(!finishing&&(!st.applicable||['done','omitted'].includes(st.status)))throw Error('Paso no disponible en este contexto.');
    if(!['done','omit','defer','start','partial'].includes(op))throw Error('Acción de rutina no válida.');
    if(op==='start'){
      const urgentBathroom=d.id==='am-bathroom'&&bathroomPending(s,now);
      if(data.advance){const choice=advanceRoutine(s,t,d,now,startLimit(s,now,t));if(!choice)throw Error('El paso no cabe ahora o tiene un requisito pendiente.');st={...st,seconds:choice.seconds};}
      if(d.anchor==='coffee'&&bathroomPending(s,now))throw Error('Primero ve al baño o resuelve ese paso.');
      if(!t||!data.advance&&!urgentBathroom&&(st.status==='deferred'||!schedule(s,now).some(r=>(r.task.id===t.id||r.task.routineAnchorId===t.id&&r.routineSteps?.[0]?.id===d.id)&&r.start<=now&&r.end>now)))throw Error('El paso está aplazado o fuera de su bloque.');
      const next=s.tasks.filter(x=>x.fixedStart!=null&&x.fixedEnd>now&&x.date===day(now)).sort((a,b)=>a.fixedStart-b.fixedStart)[0];
      if(!activityFits(s,{...t,...(urgentBathroom||data.advance?{ready:now}:{}),seconds:st.seconds,customDuration:true},now,now,false)||now+st.seconds*1000>Math.min(sleepEnd(s,now),next?.fixedStart??Infinity))throw Error('El paso no cabe ahora sin afectar a un compromiso o al descanso.');
      validateStart(s,now,t,st.seconds);
      if(d.after){const pre=routineStepState(s,stepDefinition(d.after),now);if(pre.applicable&&pre.automatic&&['pending','deferred'].includes(pre.status))throw Error('Resuelve primero el paso anterior.');}
      s.active={id:t.id,started:now,...(data.executionId?{executionId:data.executionId}:{}),segmentSeconds:st.seconds,routineStep:d.id,routineDate:day(now),routineLocation:context(s,now).location};return s;
    }
    const seconds=finishing?elapsed(s,now):data.minutes==null?null:Number(data.minutes)*60;
    if(seconds!=null&&(!Number.isFinite(seconds)||seconds<0||seconds>7200))throw Error('Duración de paso no válida.');
    s.history.push({id:s.nextId++,name:d.name,routineKey:d.id,routineDate:finishing?a.routineDate:day(now),location:finishing?a.routineLocation:context(s,now).location,at:now,status:op==='done'?'done':op==='omit'?'cancelled':op==='partial'?'partial':'deferred',seconds:op==='done'?(seconds!=null?seconds+(st.partialSeconds||0):null):op==='partial'?seconds:null,...(['defer','partial'].includes(op)?{ready:now+15*MIN,reason:'defer'}:op==='omit'?{reason:'omit'}:{})});
    if(finishing)s.active=null;
    finalizeRoutine(t);
    return refresh(s,now);
  }
  if(action==='goalPreference'){
    if(kind({catalogKey:data.key})!=='goal'||!['normal','priority'].includes(data.value))throw Error('Prioridad no válida.');
    s.preferences??={};s.preferences.goals??={};s.preferences.goals[data.key]=data.value;return s;
  }
  if(action==='hobbyPreference'){
    if(!definition(data.key)?.hobby||!['normal','favorite'].includes(data.value))throw Error('Preferencia no válida.');
    s.preferences??={};s.preferences.hobbies??={};s.preferences.hobbies[data.key]=data.value;return s;
  }
  if(action==='routinePreferences'){
    const loc=data.location;if(!['valladolid','mataro','other'].includes(loc))throw Error('Ubicación no válida.');
    const values={};for(const key of ['gym-out','gym-back','pole-out','pole-back']){
      const v=data[key];if(v==null)continue;if(!Number.isInteger(v)||v<1||v>120)throw Error('Indica trayectos de 1 a 120 minutos.');values[key]=v;
    }
    s.preferences??={};s.preferences.travel??={};s.preferences.travel[loc]=values;
    s.preferences.mealPrep??={};s.preferences.mealPrep[day(now)]={};
    for(const k of ['breakfast','lunch','dinner'])if(['yes','no'].includes(data[k]))s.preferences.mealPrep[day(now)][k]=data[k];
    return refresh(s,now);
  }
  if(action==='preferences'){
    const valid=v=>Number.isInteger(v)&&v>=0&&v<1440;
    for(const k of ['work','free','today'])if(data[k]!=null&&!valid(data[k]))throw Error('Hora de descanso no válida.');
    if(data.workMinutes!=null&&(!Number.isInteger(data.workMinutes)||data.workMinutes<0||data.workMinutes>720))throw Error('Indica entre 0 y 720 minutos de trabajo.');
    if(Object.hasOwn(data,'energy')&&!['auto','low','normal','high'].includes(data.energy))throw Error('Energía no válida.');
    s.preferences??={};s.preferences.sleep??={};
    for(const k of ['work','free','today']){const key=k==='today'?day(now):k;if(data[k]!=null)s.preferences.sleep[key]=data[k];else delete s.preferences.sleep[key];}
    // Do not introduce an explicit preference for an untouched automatic default.
    // Otherwise an unrelated wake-time edit clashes with an offline energy edit.
    if(Object.hasOwn(data,'energy')&&(data.energy!=='auto'||Object.hasOwn(s.preferences.energy??{},day(now)))){s.preferences.energy??={};s.preferences.energy[day(now)]=data.energy;}
    if(Object.hasOwn(data,'wake')||Object.hasOwn(data,'wakeTomorrow')){
      s.preferences.wake??={};
      for(const [input,key] of [['wake','default'],['wakeTomorrow',day(now,1)]])if(Object.hasOwn(data,input)){if(data[input]!=null&&!valid(data[input]))throw Error('Hora de despertar no válida.');if(data[input]==null)delete s.preferences.wake[key];else s.preferences.wake[key]=data[input];}
    }
    if(Object.hasOwn(data,'sleepMinutes')){
      if(data.sleepMinutes!=null&&(!Number.isInteger(data.sleepMinutes)||data.sleepMinutes<60||data.sleepMinutes>900))throw Error('Indica una duración entre 1 y 15 horas.');
      if(data.sleepMinutes==null)delete s.preferences.sleepMinutes;else s.preferences.sleepMinutes=data.sleepMinutes;
    }
    if(Object.hasOwn(data,'workMinutes')){
      s.preferences.workMinutes??={};if(data.workMinutes==null)delete s.preferences.workMinutes[day(now)];else s.preferences.workMinutes[day(now)]=data.workMinutes;
      const task=s.tasks.find(t=>t.catalogKey==='work'&&t.id!==a?.id&&t.date<=day(now));
      if(task){const left=workGoal(s,now)-worked(s,now);if(left>0)task.seconds=left;else remove(task.id);}
    }
    return refresh(s,now);
  }
  if(action==='reopen'){
    if(s.closed?.[day(now)]){
      const onDay=s.history.filter(h=>day(h.at)===day(now)&&h.prepareFor===day(now,1));
      const lastById=new Map(onDay.map(h=>[h.id,h]));
      for(const h of lastById.values())if(h.closedPrep&&!s.tasks.some(t=>t.id===h.id))s.tasks.push(structuredClone(h.closedPrep));
    }
    if(s.closed)delete s.closed[day(now)];
    s.tasks=s.tasks.map(t=>{if(t.closedShift?.day!==day(now))return t;const {closedShift,...rest}=t;return {...rest,date:closedShift.date,ready:closedShift.ready};});
    return refresh(s,now);
  }
  if(action==='closeDay'||action==='bedtime'){
    if(a)throw Error('Resuelve primero la actividad en curso.');
    if(s.tasks.some(t=>t.fixedStart!=null&&t.fixedEnd>now&&day(t.fixedStart)===day(now)))throw Error('Todavía tienes un compromiso de hoy. Confírmalo o quítalo antes de cerrar el día.');
    s.closed??={};
    if(action==='bedtime'&&!s.closed[day(now)]&&!s.history.some(h=>h.catalogKey==='sleep'&&h.status==='done'&&day(h.at)===day(now)))log({name:'Acostarse',id:s.nextId++,catalogKey:'sleep'},'done',null);
    s.closed[day(now)]=true;
    // Keep every obligation, manual task, and explicit tomorrow choice. Recurrent
    // pending tasks are recalculated tomorrow without manufacturing overdue meals.
    s.tasks=s.tasks.filter(t=>{
      if(t.date>day(now))return true;
      if(t.fixedStart!=null){log(t,'missed',null);return false;}
      if(isPrep(t)){log(t,'dayEnded',null);s.history.at(-1).closedPrep=structuredClone(t);return false;}
      if(expiresAtBoundary(t)){archiveBoundary(s,t,now);return false;}
      return true;
    }).map(t=>t.date<=day(now)?{...t,closedShift:{day:day(now),date:t.date,ready:t.ready},dueSince:t.dueSince||t.date,date:day(now,1),ready:Math.max(t.ready,stamp(now,1440))}:t);
    return s;
  }
  if(action==='mealChoice'){
    const conflict=mealConflict(s,now);if(!conflict||conflict.key!==data.key)throw Error('El conflicto ya ha cambiado. Revisa el día.');
    const mid=s.tasks.find(t=>t.id===conflict.midId), main=s.tasks.find(t=>t.id===conflict.mainId);
    if(data.choice==='omit'){log(mid,'cancelled',null);remove(mid.id);}
    else if(data.choice==='delay'&&conflict.canDelay){main.ready=Math.max(main.ready,conflict.earliest+estimate(s,mid,now)*1000+60*MIN);}
    else throw Error('Elige cómo organizar las comidas.');
    s.mealChoices??={};s.mealChoices[conflict.key]=data.choice;return refresh(s,now);
  }
  if(action==='chooseRest'){
    if(a||s.closed?.[day(now)]||!context(s,now))throw Error('No puedes iniciar una pausa ahora.');
    const minutes=Number(data.minutes??15);
    if(!Number.isInteger(minutes)||minutes<1||minutes>120)throw Error('Indica una duración de 1 a 120 minutos.');
    validateStart(s,now,null,minutes*60);
    let t=s.tasks.find(t=>t.catalogKey==='rest'&&t.date<=day(now));
    if(!t){t={id:s.nextId++,catalogKey:'rest',name:definition('rest').name,date:day(now),ready:now,seconds:minutes*60};s.tasks.push(t);}
    else{t.seconds=minutes*60;t.ready=now;}
    s.active={id:t.id,started:now,...(data.executionId?{executionId:data.executionId}:{})};return s;
  }
  if(action==='undoCompletion'||action==='undoShower'){
    // Exact record identity: never undo another occurrence of a recurring task.
    const matches=s.history.map((h,i)=>({h,i})).filter(({h})=>h.status==='done'&&h.reason!=='routine-resolved'&&h.id===data.id&&h.at===data.at&&(!data.record||JSON.stringify(h)===JSON.stringify(data.record)));
    if(matches.length!==1)throw Error('El registro ya se ha corregido, ha cambiado o no se identifica de forma única.');
    const {h,i}=matches[0];
    s.history.splice(i,1);
    // A routine summary is derived, not a second actual completion. Invalidate
    // only summaries for the affected anchor and date, retaining individual steps.
    if(h.routineKey){
      const d=stepDefinition(h.routineKey);
      if(d?.anchor)s.history=s.history.filter(x=>!(x.reason==='routine-resolved'&&anchorKey(x.catalogKey)===d.anchor&&day(x.at)===h.routineDate&&x.at>=h.at));
    }
    const today=day(now),open=!s.closed?.[today];
    const current=(h.routineDate??day(h.at))===today;
    if(current&&open&&workActivity(h)){
      const work=s.tasks.find(t=>t.catalogKey==='work'&&t.date<=today);
      const left=Math.max(0,workGoal(s,now)-worked(s,now));
      if(work&&left>0){
        // Keep the running segment's original countdown and execution identity.
        if(a?.id===work.id&&!a.segmentSeconds)a.segmentSeconds=work.seconds;
        work.seconds=left;
      }
    }
    if(current&&open&&!h.routineKey&&h.catalogKey!=='work'&&h.catalogKey!=='sleep'){
      // Exact snapshots only; a historical measured duration is not a plan.
      // Legacy trip records are the exception: their original times were saved.
      const saved=h.task??(h.trip&&Number.isFinite(h.fixedStart)&&Number.isFinite(h.fixedEnd)&&h.fixedEnd>h.fixedStart?{name:h.name,id:h.id,seconds:Math.ceil((h.fixedEnd-h.fixedStart)/1000),date:day(h.fixedStart),ready:h.fixedStart,fixedStart:h.fixedStart,fixedEnd:h.fixedEnd,trip:h.trip}:null);
      const later=s.history.some(x=>x.id===h.id&&x.at>=h.at&&['done','cancelled','partial','deferred'].includes(x.status));
      const exists=s.tasks.some(t=>t.id===h.id||saved?.catalogKey&&!saved.tripId&&!saved.prepareFor&&t.catalogKey===saved.catalogKey);
      const overlap=saved?.fixedStart!=null&&s.tasks.some(t=>t.fixedStart!=null&&t.fixedStart<saved.fixedEnd&&t.fixedEnd>saved.fixedStart||saved.sport==='pole'&&t.sport==='pole'&&t.date===saved.date);
      // Restore real/manual choices and fixed plans, not expired automatic
      // suggestions; normal catalogue occurrences are reevaluated by refresh.
      if(saved&&saved.date===today&&(!saved.catalogKey||intentional(saved)||saved.tripId||saved.prepareFor||saved.fixedStart!=null)&&!later&&!exists&&!overlap&&!excluded(s,saved))
        s.tasks.push(structuredClone(saved));
    }
    // A dependent generated task cannot survive an invalidated prerequisite.
    // Preserve explicit choices and active work; the planner/start checks still
    // enforce the prerequisite. Never invalidate another real completion.
    s.tasks=s.tasks.filter(t=>{
      const d=definition(t.catalogKey);
      return !d?.dependent||d.after!==h.catalogKey||t.id===a?.id||intentional(t)||s.history.some(x=>x.catalogKey===d.after&&x.status==='done'&&x.at>(s.history.findLast(y=>y.catalogKey===t.catalogKey&&y.status==='done')?.at??0));
    });
    return refresh(s,now);
  }
  if(action==='workExtra'||action==='activityExtra'){
    if(!a||!target||action==='workExtra'&&target.catalogKey!=='work'||data.expectedActive?.id!==a.id||data.expectedActive?.executionId!==a.executionId||data.expectedActive?.started!==a.started)throw Error('La actividad principal ha cambiado.');
    a.extras??={};const old=a.extras[data.key];
    if(old){if(data.operation!=='stop'||data.expectedStarted!==old.started)throw Error('El cronómetro simultáneo ha cambiado.');finishExtra(data.key,old);delete a.extras[data.key];}
    else{if(data.operation!=='start'||!simultaneousChoices(s,now).some(x=>x.key===data.key&&x.started==null))throw Error('Actividad simultánea no disponible.');a.extras[data.key]={started:now,location:context(s,now)?.location};}
    return refresh(s,now);
  }
  if(action==='record'){
    if(a?.extras?.[data.key])throw Error('Termina primero el cronómetro simultáneo.');
    const entry=definition(data.key);if(!entry||entry.concurrent||entry.location&&context(s,now)?.location!==entry.location)throw Error('Actividad no disponible en esta ubicación.');
    const existing=s.tasks.find(t=>t.catalogKey===entry.key&&t.date<=day(now));
    if(entry.key.startsWith('close-window:')&&!existing)throw Error('Registra primero la ventilación pendiente de cerrar.');
    if(existing&&existing.id===a?.id)throw Error('Termina primero esa actividad.');
    const t=existing??{id:s.nextId++,name:entry.name,catalogKey:entry.key,location:entry.location};
    if(entry.key==='work'){const seconds=Number(data.minutes)*60;if(!Number.isInteger(seconds)||seconds<=0||seconds>86400)throw Error('Indica los minutos reales trabajados.');log(t,'done',seconds);if(existing){if(existing.seconds>seconds)move({...existing,seconds:existing.seconds-seconds,partial:true},day(now),now+breakMinutes(s,now)*MIN);else remove(existing.id);}}else{const measured=durationGoal(s,entry.key,now)&&data.minutes!=null?Number(data.minutes)*60:null;if(measured!==null&&(!Number.isInteger(measured)||measured<=0||measured>86400))throw Error('Indica los minutos reales.');log(t,'done',measured);if(existing)remove(existing.id);}
    // Recording a meal also makes its optional preparation redundant, not completed.
    s.tasks=s.tasks.filter(t=>t.id===a?.id||definition(t.catalogKey)?.prepFor!==entry.key);
    return refresh(s,now);
  }
  if(action==='add') {const t=validate(); if(data.location&&!HOMES.includes(data.location)) throw Error('Ubicación no válida.'); s.tasks.push({...t,...(data.location?{location:data.location}:{}),id:s.nextId++,date:day(now),ready:now}); return s;}
  if(data.id!=null&&!a&&target&&action!=='edit'&&target.fixedStart==null&&(!compatible(s,target,now)||target.date>day(now)||target.ready>now))throw Error('La actividad todavía no está disponible.');
  if (!target||target.provisional) throw Error('No hay actividad disponible.');
  if (a && !(action==='exclude'&&definition(target.catalogKey)?.homeKind)&&!['finish','partial','cancelToday','cancelReplan','cancelTomorrow'].includes(action)) throw Error('Resuelve primero la actividad en curso.');
  if (!a && ['finish','cancelToday','cancelReplan','cancelTomorrow'].includes(action)) throw Error('No hay actividad en curso.');
  if(a&&action==='exclude'&&definition(target.catalogKey)?.homeKind&&(data.id!==a.id||data.expectedActive?.id!==a.id||data.expectedActive?.started!==a.started||data.expectedActive?.executionId!==a.executionId))throw Error('La actividad en curso ha cambiado.');
  if(a&&(timerActions.includes(action)||action==='exclude'&&definition(target.catalogKey)?.homeKind))for(const [key,extra] of Object.entries(a.extras??{}))finishExtra(key,extra);
  switch(action) {
    case 'start': {
      if(target.catalogKey==='coffee'&&bathroomPending(s,now))throw Error('Primero ve al baño o resuelve ese paso.');
      const d=definition(target.catalogKey);
      if(gymVisitKeys.includes(target.catalogKey)){const rows=schedule(s,now),reason=gymPrerequisite(s,target,now,rows);if(reason)throw Error(reason);if(!rows.some(r=>r.task.id===target.id&&(data.voluntary||r.start<=now&&r.end>now)))throw Error(startBlockReason(s,target,now,rows));}
      if(!homePrerequisites(s,d,now)||d?.homeCurtains&&!curtainsReady(s,d))throw Error('Falta completar una actividad previa.');
      if(d?.dependent){
        const prior=s.history.findLast(h=>h.catalogKey===d.after&&h.status==='done');
        if(!prior||now<prior.at+d.gap*MIN)throw Error('Todavía no ha terminado la fase anterior o su tiempo de espera.');
      }
      if(isPrep(target)&&!data.voluntary&&!schedule(s,now).some(x=>x.task.id===target.id&&x.start<=now))throw Error('El preparativo no cabe ahora sin afectar al descanso.'); if(!activityFits(s,data.voluntary?{...target,voluntary:true}:target,now,now,false))throw Error('Esta actividad queda fuera de su franja horaria.'); if(target.fixedStart!=null&&(now<target.fixedStart||now>=target.fixedEnd))throw Error('Este compromiso queda fuera de su horario.'); const requested=target.fixedStart!=null?Math.ceil((target.fixedEnd-now)/1000):data.segmentSeconds??data.plannedSeconds??estimate(s,target,now);validateStart(s,now,target,requested);if(target.fixedStart!=null||target.catalogKey==='work')data.segmentSeconds=requested; if(target.fixedStart==null&&target.catalogKey!=='work'&&data.plannedSeconds&&Number.isFinite(data.plannedSeconds)&&data.plannedSeconds>0){target.seconds=Math.round(data.plannedSeconds);if(data.partial)target.partial=true;} s.active={id:target.id,started:now,...(data.executionId?{executionId:data.executionId}:{}),...(data.segmentSeconds?{segmentSeconds:data.segmentSeconds}:{})}; break;}
    case 'done': if(target.fixedStart!=null&&now<target.fixedStart)throw Error('El compromiso todavía no empieza.');if(target.catalogKey==='work'){const seconds=Number(data.minutes!=null?data.minutes*60:data.segmentSeconds);if(!Number.isInteger(seconds)||seconds<=0||seconds>86400)throw Error('Indica los minutos reales trabajados.');log(target,'done',seconds);if(seconds<target.seconds)move({...target,seconds:target.seconds-seconds,partial:true},day(now),now+breakMinutes(s,now)*MIN);else remove(target.id);}else{const measured=['english','work'].includes(target.sport)||durationGoal(s,target.catalogKey,now)&&data.minutes!=null?Number(data.minutes)*60:null;if(measured!==null&&(!Number.isInteger(measured)||measured<=0||measured>86400))throw Error('Indica los minutos reales.');log(target,'done',measured);remove(target.id);}break;
    case 'finish': {const spent=elapsed(s,now); if(target.fixedStart==null&&a.segmentSeconds&&a.segmentSeconds<target.seconds&&spent<target.seconds){log(target,'partial',spent);move({...target,partial:true,seconds:target.seconds-spent},day(now),now+(target.catalogKey==='work'?breakMinutes(s,now):15)*MIN);}else{log(target,'done',spent);remove(target.id);}s.active=null;break;}
    case 'partial': {
      if(!a){if(!definition(target.catalogKey)?.homeKind)throw Error('No hay actividad en curso.');log(target,'partial',null);move({...target,partial:true},day(now),now+15*MIN);break;}
      if(target.fixedStart!=null)throw Error('Finaliza el compromiso o cancélalo.');
      const spent=elapsed(s,now);
      if(definition(target.catalogKey)?.homeKind){log(target,'partial',spent);move({...target,partial:true,seconds:Math.max(60,target.seconds-spent)},day(now),now+15*MIN);}
      else if(spent>=target.seconds) {log(target,'done',spent);remove(target.id);}
      else {log(target,'partial',spent);move({...target,partial:true,seconds:target.seconds-spent},day(now),now+(target.catalogKey==='work'?breakMinutes(s,now):15)*MIN);}
      s.active=null; break;
    }
    case 'defer': {
      if(target.fixedStart!=null)throw Error('Un compromiso tiene horario fijo.');
      // Explicit intervals are unchanged. A skipped discretionary suggestion
      // needs a meaningful cooldown, not the length of a filler/recovery break.
      let ready=now+(data.minutes||15)*MIN;
      if(!data.minutes){
        const copy=structuredClone(s);copy.tasks=copy.tasks.filter(t=>t.id!==target.id);
        const first=schedule(copy,now).find(x=>x.start<=now&&x.end>now&&x.task.catalogKey!=='rest');
        const d=definition(target.catalogKey);
        const discretionary=d&&(d.hobby||['goal','personal'].includes(d.priority))&&!['work','training','pole'].includes(target.catalogKey);
        ready=Math.max(first?.end??now+5*MIN,discretionary?now+60*MIN:now+5*MIN);
      }
      move({...target,deferred:true},day(now),ready);break;
    }
    case 'tomorrow': if(target.fixedStart!=null||isPrep(target))throw Error('Este elemento corresponde a su fecha.');move({...target,explicitTomorrow:true},day(now,1),now); break;
    case 'omit': log(target,'cancelled',null,'omit');remove(target.id);break;
    case 'exclude': {if(a){log(target,'partial',elapsed(s,now));s.active=null;}const key=exclusionKey(target);s.excluded.push(key);if(target.catalogKey)s.excluded.push('catalog:'+target.catalogKey);s.tasks=s.tasks.filter(t=>exclusionKey(t)!==key);break;}
    case 'edit': {Object.assign(target,validate(),{customDuration:true});if(target.catalogKey){s.preferences??={};if(['gym-out','gym-back','pole-out','pole-back'].includes(target.catalogKey)){s.preferences.travel??={};const loc=context(s,now)?.location;if(loc){s.preferences.travel[loc]??={};s.preferences.travel[loc][target.catalogKey]=target.seconds/60;}}else{s.preferences.durations??={};s.preferences.durations[target.catalogKey]=target.seconds;}}break;}
    case 'cancelToday': log(target,'cancelled',null,'omit');remove(target.id);s.active=null;break;
    case 'cancelReplan': if(target.fixedStart!=null)throw Error('Cancela y añade un nuevo horario si es necesario.');log(target,'cancelled',null,'replan');move({...target,deferred:true},day(now),now+15*60000);s.active=null;break;
    case 'cancelTomorrow': if(target.fixedStart!=null||isPrep(target))throw Error('Este elemento corresponde a su fecha.');log(target,'cancelled',null,'tomorrow');move({...target,explicitTomorrow:true},day(now,1),now);s.active=null;break;
    default: throw Error('Acción desconocida.');
  }
  if(['done','finish'].includes(action)&&target.sport==='work')reconcileWork();
  if(['done','finish'].includes(action)&&!s.tasks.some(t=>t.id===target.id))s.tasks=s.tasks.filter(t=>t.id===s.active?.id||definition(t.catalogKey)?.prepFor!==target.catalogKey||!target.catalogKey);
  return refresh(s,now);
}
export function read(storage) {
  const raw=storage.getItem(KEY);
  if(!raw) return initial();
  const s=JSON.parse(raw);
  if(s.schema!==1 || !Array.isArray(s.tasks)||!Array.isArray(s.history)||!Array.isArray(s.excluded)||!Number.isInteger(s.nextId)) throw Error('No se reconoce el almacenamiento de Reboot.');
  // La versión 0.3.15 puede haber guardado el metadato reservado al volver
  // temporalmente a ella. No se convierte en una preferencia ni en actividad.
  delete s._rebootSync;
  return s;
}
export function write(storage,s) {storage.setItem(KEY,JSON.stringify(s));}
