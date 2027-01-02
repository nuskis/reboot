import {EVENT_MODES,PREPARATION_MODES,syncPlanPreparation,acknowledgePlanPreparation,hairConfig,hairWashFor,hairDue,maskReady,SHOWER_KEYS} from './care-planning.js?v=0.16.0';
import {domesticNeed,homePrerequisites,saveHomeRatings,curtainsReady,lastDone,pendingCurtains,laundryPhases,laundryPhaseFor,laundryKey,laundryBlocksWash,laundryTextilesDue,kitchenAfterUse,floorOrderReady,homeReviewAllowed,homeReviewDue} from './home-planning.js?v=0.16.0';
import {catalogHistory} from './planning-cache.js?v=0.16.0';
import {foodEvents,foodData,foodAction,foodTask,foodTaskAllowed,completeFoodTask,refreshFoodState} from './food.js?v=0.16.0';
import {planningScope} from './planning-cache.js?v=0.16.0';
import {goalAction,reminderCandidates,durationGoal,workGoalExtra,workWindows,englishPurpose,leisureGoalPending} from './goals.js?v=0.16.0';
import {ALL_ROUTINE_STEPS,stepDefinition,anchorKey,isRoutineAnchor,blockSteps,blockSeconds,routineStepState,routineConfig,linkedKeys,bathroomPending} from './routines.js?v=0.16.0';
import {CATALOG,HOMES,MEALS,definition,intentional,kind,realPending,continuableHobby,GYM_KEYS,POLE_KEYS,resourceAvailable,frequencyLead,exploratoryDelay,careInterval} from './catalog.js?v=0.16.0';
import {workBlockSeconds,minimumSession,planDay,workActivity,workRowSeconds,forecastMeetingSeconds,returnedBeforeTraining,sleepEnd,mealConflict,mealFits,activityFits,activityWindow,estimate,important,breakMinutes,recentEffort,laundryOpen,nightMode,sleepRecommendation,travelMinutes,rotationReady,MIN,stamp,minute} from './planner.js?v=0.16.0';
export {sleepEnd,mealConflict,estimate,minute,activityFits,activityWindow,nightMode,sleepRecommendation};
export const KEY = 'reboot:state:v1';
export const VERSION = '0.16.0';
export function day(now = Date.now(), offset = 0) {
  const d = new Date(now); d.setDate(d.getDate() + offset);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export const initial = () => ({schema:1, nextId:1, tasks:[], active:null, excluded:[], history:[], contexts:{}});
export function workGoal(s,now=Date.now()){const weekday=new Date(now).getDay();return (s.preferences?.workMinutes?.[day(now)]??(weekday===5?360:weekday>=1&&weekday<=4?510:480))*60}
export function worked(s,now){return s.history.filter(h=>workActivity(h)&&day(h.at)===day(now)&&['done','partial'].includes(h.status)).reduce((n,h)=>n+(h.seconds??(h.catalogKey==='work'?50*60:0)),0)}
export const normalized = name => name.trim().normalize('NFC').toLocaleLowerCase('es');
export const context = (s, now = Date.now()) => s.contexts?.[day(now)] ?? null;
export const tomorrowContext=(s,now=Date.now())=>s.contexts?.[day(now,1)]??null;
const validContext=d=>[...HOMES,'other'].includes(d.location)&&typeof d.work==='boolean'&&typeof d.train==='boolean'&&(!Object.hasOwn(d,'trainPriority')||typeof d.trainPriority==='boolean'&&(!d.trainPriority||d.train));
// An optional additive flag retains compatibility with all saved boolean contexts.
const contextValue=d=>({location:d.location,work:d.work,train:d.train,...(d.train&&d.trainPriority===true?{trainPriority:true}:{})});
const validMinute=v=>Number.isInteger(v)&&v>=0&&v<1440;
const isPrep=t=>!!t.prepareFor;
export const canPostponeTomorrow=t=>!!t&&t.fixedStart==null&&!t.prepareFor&&!t.planPrepFor&&t.catalogKey!=='work';
const dateLimited=t=>!!(t.planPrepFor||(isRoutineAnchor(t.catalogKey)||['bed','air','shower','finance-movements'].includes(t.catalogKey?.split(':')[0]))&&!t.partial&&!t.customDuration||definition(t.catalogKey)?.category==='pets'&&definition(t.catalogKey)?.dailyOnly||definition(t.catalogKey)?.window||definition(t.catalogKey)?.prepFor||['gym-prepare','gym-out','gym-back','morning-wash','coffee','prep-breakfast',...POLE_KEYS].includes(t.catalogKey));
// Today's voluntary pending choices are not automatically tomorrow's debt.
const optionalDaily=t=>['habit','goal','hobby'].includes(kind(t));
const resumableLeisure=t=>t.partial&&continuableHobby(t);
const carryPending=t=>!t.reviewedOnly&&(realPending(t)&&!optionalDaily(t)||resumableLeisure(t));
const expiresAtBoundary=t=>!carryPending(t)||dateLimited(t);
function boundaryRetire(s,t,now){
  if(t.id===s.active?.id||t.fixedStart!=null||t.reviewedOnly||t.eventReturn&&day(t.planPrepDeadline)>=day(now))return false;
  if(t.catalogKey==='work'&&(t.workDay??t.dueSince??t.date)<day(now))return true;
  if(t.tripId&&t.tripDate&&day(now)>t.tripDate&&!intentional(t))return true;
  if(optionalDaily(t)&&t.closedShift?.day===day(now)&&s.closed?.[day(now)])return false;
  const oldDate=t.closedShift?.date??t.date;
  const stale=t.date<day(now)||oldDate<day(now)||s.closed?.[day(now)]&&t.closedShift?.day===day(now);
  if(dateLimited(t)&&t.date<day(now))return true;
  if(t.explicitTomorrow&&t.date>=day(now))return false;
  return (definition(t.catalogKey)?.legacy||definition(t.catalogKey)?.superseded)&&!intentional(t)||stale&&(isPrep(t)||expiresAtBoundary(t));
}
function archiveBoundary(s,t,now){
  s.history.push({name:t.name,id:t.id,status:'dayEnded',reason:'reassess',seconds:null,remaining:t.seconds,at:now,...(t.location?{location:t.location}:{}),...(t.laundryLoadId!=null?loadLink(t):{}),...(t.dryMode?{dryMode:t.dryMode}:{}),...(t.catalogKey?{catalogKey:t.catalogKey}:{}),...(t.prepareFor?{prepareFor:t.prepareFor,prepSource:t.prepSource,prepKind:t.prepKind}:{})});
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
  const carried=state.tasks.filter(t=>t.date<=date&&!t.tomorrowExtra&&t.fixedStart==null&&t.catalogKey!=='work'&&(carryPending(t)||t.explicitTomorrow&&t.date===date)&&(!dateLimited(t)||t.date===date));
  const preparations=state.tasks.filter(t=>t.prepareFor===date);
  const todayRows=schedule(state,now),prepIds=new Set(todayRows.map(x=>x.task.id));
  const base={date,context:structuredClone(c),wake,start:wake==null?null:start,plans:structuredClone(plans),extras:structuredClone(extras),carried:structuredClone(carried),preparations:preparations.map(t=>({...t,fits:prepIds.has(t.id)})),rows:[],unplaced:[],workExpected:0,workPlanned:0,meetingPlanned:0};
  if(!c)return base;
  let copy=structuredClone(state);copy.active=null;
  // Actual unfinished activity is not assumed complete. Expired preparations are today's only.
  copy=refresh(copy,start);
  const rows=schedule(copy,start),ids=new Set(rows.map(x=>x.task.id));
  const pending=copy.tasks.filter(t=>t.date<=date&&t.fixedStart==null&&(carryPending(t)||t.explicitTomorrow&&t.date===date));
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
  if((!s.active||t.id!==s.active.id)&&t.catalogKey?.startsWith('air:')&&phaseAfter(s,now,t.catalogKey,['close-window:'+t.location]))return false;
  const c=context(s,now);
  const d=definition(t.catalogKey);
  if(!t.voluntary&&d?.goalFamily==='english'&&(!s.active||t.id!==s.active.id)&&!intentional(t)){
    const upcoming=s.tasks.some(x=>x.sport==='english'&&day(x.fixedStart)===day(now)&&x.fixedStart>now);
    const completed=s.history.some(h=>h.sport==='english'&&h.status==='done'&&day(h.at)===day(now));
    if(d.preply==='before'&&!upcoming||d.preply==='after'&&!completed||!d.preply&&!englishContext(s,now))return false;
    if(s.excluded.includes('catalog:english')||s.excluded.includes('practicar inglés'))return false;
  }
  if(!t.voluntary&&t.catalogKey==='english'&&(!s.active||t.id!==s.active.id)&&!intentional(t)&&englishContext(s,now))return false;
  const linked=ALL_ROUTINE_STEPS.find(x=>x.link&&linkedKeys(x,c?.location).includes(t.catalogKey));
  const explicit=linked&&s.preferences?.personalRoutines?.[c?.location]?.[linked.id];
  if(!t.voluntary&&explicit!=null&&t.id!==s.active?.id&&!intentional(t)&&!d?.dependent){
    if(explicit<=0)return false;
    const last=catalogHistory(s,t.catalogKey).findLast(h=>h.status==='done');
    if(last&&day(last.at,explicit)>day(now))return false;
  }
  return (!t.location || t.location===c?.location) && (!d?.locations||d.locations.includes(c?.location)) &&
    (!t.catalogKey || !!c) && (t.foodAction?.kind==='batch'||intentional(t)&&!['pets','professional'].includes(d?.resource)||resourceAvailable(s,d,c?.location)) && (!(d?.prepFor||t.catalogKey==='prep-breakfast')||intentional(t)||(t.catalogKey==='prep-breakfast'?(s.preferences?.mealPrep?.[day(now)]?.breakfast==='yes'||!!foodTask(s,t,now)&&s.preferences?.mealPrep?.[day(now)]?.breakfast!=='no'):s.preferences?.mealPrep?.[day(now)]?.[d.prepFor]!=='no')) && (!t.requires || c?.[t.requires]===true || t.catalogKey==='gym-back'&&s.history.some(h=>h.catalogKey==='gym-out'&&h.status==='done'&&day(h.at)===day(now))) &&
    (t.voluntary||t.ignoreTime||t.date>day(now)||mealFits(s,t,now)) &&
    (t.voluntary||t.ignoreTime||t.date>day(now)||!definition(t.catalogKey)?.dailyOnly||activityFits(s,t,now)||t.catalogKey==='shower'&&c?.train===true&&now<sleepEnd(s,now));
}
export const available = (s, now = Date.now()) => s.tasks.filter(t => !t.reviewedOnly && t.date <= day(now) && t.ready <= now && !excluded(s,t) && compatible(s,t,now) && activityFits(s,t,now,now,false)&&rotationReady(s,t,now)&&(!definition(t.catalogKey)?.hobby||t.partial||!catalogHistory(s,t.catalogKey).some(h=>h.status==='done'&&day(h.at)===day(now)&&h.at<=now)||leisureGoalPending(s,t.catalogKey,now)));
export function schedule(s,now=Date.now(),options){return planningScope(s,()=>scheduleUncached(s,now,options));}
function scheduleUncached(s,now,options){
  const candidates=s.tasks.filter(t=>!t.reviewedOnly&&!s.active?.extras?.[t.catalogKey]&&!(t.catalogKey==='ai'&&!intentional(t)&&workGoalExtra(s,'work-ai',now))&&t.date<=day(now)&&!excluded(s,t)&&compatible(s,t,now)&&(!options?.onlyHobby||definition(t.catalogKey)?.hobby));
  if(!options?.onlyHobby){
    if(context(s,now)&&!s.closed?.[day(now)])candidates.push(...reminderCandidates(s,now).filter(t=>!excluded(s,t)));
    // Forecast-only dependency nodes. No ID from nextId, task insertion, or
    // completion logs. A real task can only be created by refresh after a record.
    for(const d of CATALOG.filter(x=>x.dependent)){
      if(d.homeCurtains||s.tasks.some(t=>t.catalogKey===d.key)||!candidates.some(t=>t.catalogKey===d.after))continue;
      if(catalogHistory(s,d.key).some(h=>h.status==='cancelled'&&day(h.at)===day(now)))continue;
      const t={id:'forecast:'+d.key,catalogKey:d.key,name:d.name,location:d.location,seconds:d.minutes*60,date:day(now),ready:now,provisional:true};
      if(!excluded(s,t)&&compatible(s,t,now))candidates.push(t);
    }
  }
  const readyMask=maskReady(s,now);
  for(let i=candidates.length-1;i>=0;i--){const t=candidates[i];if(t.catalogKey==='hair-wash'&&t.id!==s.active?.id)candidates.splice(i,1);else if(readyMask&&SHOWER_KEYS.includes(t.catalogKey)&&t.id!==s.active?.id)candidates[i]={...t,ready:Math.max(t.ready,readyMask)};}
  const recoverableMeals=s.tasks.filter(t=>t.date===day(now)&&t.fixedStart==null&&!excluded(s,t)&&compatible(s,{...t,ignoreTime:true},now)&&(MEALS.some(m=>m.key===t.catalogKey)||definition(t.catalogKey)?.prepFor||t.catalogKey==='prep-breakfast'));
  const credit=forecastMeetingSeconds(s,now);
  return planDay(s,now,credit?candidates.map(t=>t.catalogKey==='work'?{...t,seconds:Math.max(0,t.seconds-credit)}:t).filter(t=>t.catalogKey!=='work'||t.seconds>0||t.id===s.active?.id):candidates,{...options,recoverableMeals:options?.onlyHobby?[]:recoverableMeals});
}
// A voluntary choice is not a reservation: calculate what can actually start
// now, without writing the forecast or treating its estimated start as a lock.
function routineAdvanceBlock(s,t,d,now,limit){
  if(!t||!d||excluded(s,t)||!compatible(s,{...t,voluntary:true,ready:now},now)||t.date>day(now))return 'El paso no está disponible en el contexto de hoy.';
  const st=blockSteps(s,t.catalogKey,now).find(x=>x.id===d.id);
  if(!st?.applicable||!(st.automatic||st.manualDue)||!['pending','deferred'].includes(st.status))return 'El paso no está pendiente o no aplica hoy.';
  if(d.id==='am-coffee-enjoy'){const pre=routineStepState(s,stepDefinition('am-coffee-prepare'),now);if(pre.applicable&&pre.automatic&&['pending','deferred'].includes(pre.status))return 'Primero completa: Preparar café.';}
  if(now+st.seconds*1000>limit)return 'El paso no cabe antes del siguiente compromiso o del cambio de fecha.';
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
  return routineAdvanceBlock(s,t,stepDefinition(key),now,startLimit(s,now,null,forecast,true))??'Este paso puede adelantarse.';
}
// Fixed appointments and their required preparation/departure are hard limits.
function startLimit(s,now,task,forecast,voluntary=false){
  const fixed=s.tasks.filter(t=>t.id!==task?.id&&t.fixedStart!=null&&t.fixedEnd>now&&day(t.fixedStart)===day(now));
  let limit=Math.min(voluntary?stamp(now,1440):sleepEnd(s,now),...fixed.map(t=>t.fixedStart));
  if(task?.fixedStart!=null)return Math.min(task.fixedEnd,...fixed.map(t=>t.fixedStart));
  for(const pole of fixed.filter(t=>t.sport==='pole')){
    const keys=['pole-prepare','pole-out'];
    const prep=s.tasks.filter(t=>keys.includes(t.catalogKey)&&t.date<=day(now));
    const own=prep.find(t=>t.id===task?.id);
    if(!prep.length)continue;
    const rows=(forecast??=schedule(s,now)).filter(r=>prep.some(t=>t.id===r.task.id));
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
function validateStart(s,now,task,seconds,voluntary=false,forecast){
  if(!voluntary&&task?.catalogKey==='professional-learning'){const slots=workWindows(s,now);if(slots&&!slots.some(([a,b])=>now>=stamp(now,a)&&now+seconds*1000<=stamp(now,b)))throw Error('La formación queda fuera del horario laboral.');}
  if(task?.eventStep&&!task.eventReturn&&now+seconds*1000>task.planPrepDeadline)throw Error('No cabe antes de la salida del evento.');
  if(!Number.isFinite(seconds)||seconds<=0||now+seconds*1000>startLimit(s,now,task,forecast,voluntary)+(task?.fixedStart!=null?999:0))throw Error('No cabe ahora sin afectar a un compromiso, desplazamiento o límite del día.');
}
const gymVisitKeys=['gym-prepare','gym-out','training','gym-back'];
function gymPrerequisite(s,t,now){
  if(!gymVisitKeys.includes(t.catalogKey))return null;
  const pending=k=>s.tasks.find(x=>x.catalogKey===k&&x.date<=day(now)&&compatible(s,{...x,voluntary:true,ready:now},now)&&!excluded(s,x));
  const require=k=>pending(k)?'Primero completa: '+pending(k).name+'.':null;
  if(t.catalogKey==='training'&&pending('gym-out'))return require('gym-out');
  if(t.catalogKey==='training'&&returnedBeforeTraining(s,now))return 'Ya has regresado del gimnasio. Registra una nueva ida antes de entrenar.';
  if(t.catalogKey==='gym-back'&&pending('gym-out'))return require('gym-out');
  return null;
}
function actualDependency(s,t,now){
 const d=definition(t.catalogKey);if(!d?.dependent)return null;
 if(laundryKey(t.catalogKey))return laundryPhaseFor(s,t,now)?.ready??Infinity;
 const h=catalogHistory(s,d.after).findLast(h=>h.status==='done'&&h.at<=now);
 return h?h.at+d.gap*MIN:Infinity;
}
const loadLink=p=>({laundryLoadId:p.laundryLoadId,laundryLoadAt:p.laundryLoadAt});
const laundryName=(key,mode)=>key.startsWith('hang:')?(mode==='dryer'?'Poner la secadora':'Tender la ropa'):definition(key).name;
function advancePrerequisite(s,t,now){
  const d=definition(t.catalogKey),k=t.catalogKey;
  const pending=key=>s.tasks.find(x=>x.catalogKey===key&&x.date<=day(now)&&compatible(s,{...x,voluntary:true,ready:now},now)&&!excluded(s,x));
  const require=key=>pending(key)?'Primero completa: '+pending(key).name+'.':null;
  const gym=gymPrerequisite(s,t,now);if(gym)return gym;
  if(['gym-out','gym-back','pole-out','pole-back'].includes(k)&&travelMinutes(s,k,now)==null)return 'Falta configurar la duración del trayecto.';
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
  if(t.eventStep){
    if(['shower','wash-before'].includes(t.eventStep)&&maskReady(s,now)>now)return 'Espera a que termine el tiempo de la mascarilla capilar.';
    const p=s.tasks.find(p=>p.id===t.planPrepFor&&p.fixedStart!=null);
    if(t.eventReturn){if(now<t.ready||p&&p.fixedEnd>now)return 'Primero termina el compromiso.';}
    else if(!p||p.fixedStart<=now||now>=t.planPrepDeadline)return 'No cabe antes del compromiso asociado.';
    if(['dry','dry-before'].includes(t.eventStep)&&s.tasks.some(x=>x.planPrepFor===t.planPrepFor&&x.eventStep===(t.eventStep==='dry'?'shower':'wash-before')))return 'Primero termina el lavado del pelo.';
  }else if(t.planPrepFor&&(!s.tasks.some(p=>p.id===t.planPrepFor&&p.fixedStart>now)||now+estimate(s,t,now)*1000>t.planPrepDeadline))return 'No cabe antes del compromiso asociado.';
  if(t.prepareFor&&t.prepareFor!==day(now,1))return 'El preparativo corresponde a otra fecha.';
  if(k==='plant-soak:valladolid'&&physicalPhases(s,now).some(p=>p.key==='plant-drain:valladolid'))return 'Primero resuelve el remojo anterior.';
  if(k?.startsWith('air:')&&physicalPhases(s,now).some(p=>p.key==='close-window:'+t.location))return 'Ya hay una ventilación pendiente de cerrar.';
  if(k?.startsWith('laundry:')&&laundryBlocksWash(s,t.location,now))return 'Primero termina la fase de lavado o secado anterior.';
  if(d?.homeGroup==='mop'&&!floorOrderReady(s,d,now))return 'Primero aspira o barre esta estancia.';
  if(d?.homeCurtains&&!curtainsReady(s,d))return 'Primero termina el lavado, secado y recogida de las cortinas.';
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
  const prerequisite=advancePrerequisite(s,t,now);if(prerequisite)return prerequisite;
  if(d?.dependent){const ready=actualDependency(s,t,now);if(!Number.isFinite(ready))return 'Primero completa: '+(definition(d.after)?.name??d.after)+'.';if(now<ready)return 'Espera hasta '+(day(ready)!==day(now)?day(ready)+' ':'')+localTime(ready)+' por el requisito previo.';}
  const window=activityWindow(s,{...t,voluntary:true},now);
  if(now<window.start)return 'Disponible a partir de las '+localTime(window.start)+'.';
  if(now+Math.min(estimate(s,t,now),definition(t.catalogKey)?.divisible?minimumSession(t):Infinity)*1000>window.end)return 'No cabe dentro de su franja, que termina a las '+localTime(window.end)+'.';
  if(now+estimate(s,t,now)*1000>startLimit(s,now,t,forecast,true))return 'No cabe antes del siguiente compromiso, salida o cierre del día.';
  if(row&&row.start>now)return 'Prevista a las '+localTime(row.start)+'; espera a sus requisitos o a su franja.';
  return 'No hay un hueco compatible con su duración y los requisitos de hoy.';
}
const sleepWarning=(s,now,seconds)=>now+seconds*1000>sleepRecommendation(s,now);
export function startChoices(s,now=Date.now(),forecast){return planningScope(s,()=>startChoicesUncached(s,now,forecast??schedule(s,now)));}
function startChoicesUncached(s,now,forecast){
  if(s.active||s.closed?.[day(now)])return [];
  const fixed=s.tasks.filter(t=>t.fixedStart!=null&&t.fixedEnd>now&&day(t.fixedStart)===day(now));
  const limit=Math.min(stamp(now,1440),...fixed.map(t=>t.fixedStart));
  if(limit<=now)return [];
  const result=[],seen=new Set(),add=x=>{const id=x.key??x.id;if(!seen.has(id)){seen.add(id);result.push({...x,...(sleepWarning(s,now,x.seconds)?{sleepWarning:true}:{})});}};
  // Departure/preparation tied to a real fixed class is a genuine boundary.
  // Gym reservations remain preferences and are not treated as appointments.
  const protectedLimit=startLimit(s,now,null,forecast,true);
  const normal=(t,r)=>{
    if(!t||seen.has(t.id)||t.provisional||t.goalId||t.fixedStart!=null||isRoutineAnchor(t.catalogKey)||t.date>day(now)||excluded(s,t)||!compatible(s,{...t,ready:Math.min(t.ready,now),voluntary:true},now))return;
    const d=definition(t.catalogKey),current=r&&r.start<=now&&r.end>now;
    if(advancePrerequisite(s,t,now))return;
    if(d?.homeCurtains&&!curtainsReady(s,d))return;
    if(d?.dependent&&now<actualDependency(s,t,now))return;
    // Manual choices can resume postponed or partial tasks; actual dependency delays still apply.
    const candidate={...t,voluntary:true,ready:Math.min(t.ready,now)};
    if(!activityFits(s,candidate,now,now,false))return;
    const planned=current?(r.planned||r.seconds):t.catalogKey==='work'?Math.max(60,estimate(s,t,now)):estimate(s,t,now);
    let boundary=Math.min(startLimit(s,now,t,forecast,true),activityWindow(s,candidate,now).end);
    if(t.eventStep&&!t.eventReturn)boundary=Math.min(boundary,t.planPrepDeadline);
    const room=Math.floor((boundary-now)/1000);
    const wanted=current?r.seconds:t.eventStep&&t.eventMode==='strong'&&['hair','makeup'].includes(t.eventStep)&&!t.partial&&!t.eventEdited&&room<planned&&room>=Math.max(180,Math.floor(planned/120)*60)?Math.max(180,Math.floor(planned/120)*60):planned;
    const split=d?.divisible??(!t.catalogKey&&!t.planPrepFor);
    const seconds=t.catalogKey==='work'?(room>=Math.min(60,planned)?workBlockSeconds(estimate(s,t,now),now,room,r?.seconds):0):wanted<=room?wanted:split&&room>=Math.min(wanted,minimumSession(candidate))?room:0;
    if(seconds>0)add({id:t.id,name:t.name,seconds,planned:!continuableHobby(t)&&!t.partial&&!intentional(t)&&['goal','personal'].includes(d?.priority)&&t.catalogKey!=='work'?seconds:planned});
  };
  const routine=(t,key)=>{if(seen.has(key))return;const d=stepDefinition(key);if(!d)return;const x=advanceRoutine(s,t,d,now,protectedLimit);if(x)add(x);};
  for(const r of forecast){
    const t=s.tasks.find(t=>t.id===(r.task.routineAnchorId??r.task.id));
    if(r.routineSteps?.length){for(const step of r.routineSteps)routine(t,step.id);}
    else normal(t,r);
  }
  for(const t of s.tasks){
    if(isRoutineAnchor(t.catalogKey)){for(const step of blockSteps(s,t.catalogKey,now))routine(t,step.id);}
    else normal(t,forecast.find(r=>r.task.id===t.id));
  }
  return result;
}
// Compare forecasts for information only; never veto a manual choice or persist the forecast.
export function advanceImpact(s,next,now=Date.now(),before=schedule(s,now)){
  const after=schedule(next,now), afterIds=new Set(after.map(r=>r.task.routineAnchorId??r.task.id));
  const lost=before.filter(r=>!afterIds.has(r.task.routineAnchorId??r.task.id)&&r.task.fixedStart==null);
  const meals=lost.filter(r=>MEALS.some(m=>m.key===r.task.catalogKey)||definition(r.task.catalogKey)?.prepFor||r.task.catalogKey==='prep-breakfast');
  return {meals:[...new Set(meals.map(r=>r.task.name))],mealTasks:[...new Map(meals.map(r=>[r.task.id,{id:r.task.id,name:r.task.name}])).values()],workMinutes:Math.max(0,Math.ceil((workRowSeconds(before)-workRowSeconds(after))/60)),training:lost.some(r=>r.task.catalogKey==='training')};
}
// Pure impact preview. The actual start still revalidates the latest storage and clock.
export function previewAdvance(s,data,now=Date.now(),before=schedule(s,now)){
  const next=changeWithForecast(s,'startNow',data,now,before);
  return advanceImpact(s,next,now,before);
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
  const limit=Math.min(t.fixedEnd??Infinity,stamp(now,1440),...s.tasks.filter(x=>x.id!==t.id&&x.fixedStart!=null&&x.fixedEnd>now&&day(x.fixedStart)===day(now)).map(x=>x.fixedStart));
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
  return !!t&&!s.active&&!t.partial&&t.ready<=now&&!s.history.some(h=>['gym-out','training'].includes(h.catalogKey)&&['done','partial'].includes(h.status)&&day(h.at)===day(now));
}
export function unplacedToday(s,now=Date.now(),forecast=schedule(s,now)){
  const ids=new Set(forecast.map(r=>r.task.routineAnchorId??r.task.id)),steps=new Set(forecast.flatMap(r=>[...(r.routineSteps??[]).map(d=>d.id),...(r.task.planPrepSteps??[])]));
  return s.tasks.filter(t=>!t.reviewedOnly&&t.date<=day(now)&&t.fixedStart==null&&t.id!==s.active?.id&&!excluded(s,t)&&compatible(s,{...t,ignoreTime:true},now)&&t.catalogKey!=='rest'&&(isRoutineAnchor(t.catalogKey)?blockSteps(s,t.catalogKey,now).some(d=>d.applicable&&(d.automatic||d.manualDue)&&['pending','deferred'].includes(d.status)&&!steps.has(d.id)):!ids.has(t.id)));
}
// A cancelled proposal is not evidence that a physical cycle ended. Use the
// actual start/end records, including after a day boundary or omission.
function phaseAfter(s,now,startKey,endKeys){
 let last=null;
 for(const key of [startKey,...endKeys])for(const h of catalogHistory(s,key))if(h.status==='done'&&h.at<=now&&(!last||h.at>last.at||h.at===last.at&&s.history.lastIndexOf(h)>s.history.lastIndexOf(last)))last=h;
 return last?.catalogKey===startKey?last:null;
}
export function physicalPhases(s,now=Date.now()){
 const loc=context(s,now)?.location,out=[];
 const add=(key,start)=>{if(start)out.push({key,name:definition(key)?.name??'Aclarar la mascarilla capilar',started:start.at,startedId:start.id});};
 if(HOMES.includes(loc)){
   add('close-window:'+loc,phaseAfter(s,now,'air:'+loc,['close-window:'+loc]));
   for(const p of laundryPhases(s,loc,now))out.push({...p,name:laundryName(p.key,p.mode)});
   if(loc==='valladolid')add('plant-drain:'+loc,phaseAfter(s,now,'plant-soak:'+loc,['plant-drain:'+loc]));
 }
 const mask=phaseAfter(s,now,'hair-mask',[...SHOWER_KEYS,'hair-wash','hair-mask-rinse']);
 if(mask)add('hair-mask-rinse',mask);
 return out;
}
export function unfinishedPhases(s,now=Date.now()){return physicalPhases(s,now).map(p=>p.name);}
export const overdueCommitments=(s,now=Date.now())=>s.tasks.filter(t=>t.fixedStart!=null&&t.fixedEnd<=now&&t.id!==s.active?.id).sort((a,b)=>a.fixedStart-b.fixedStart);
export function notices(s,now=Date.now(),forecast=null,pending=null){
  const out=[], plans=s.tasks.filter(t=>t.fixedStart!=null&&day(t.fixedStart)<=day(now));
  if(overdueCommitments(s,now).length)out.push('Hay compromisos vencidos sin confirmar.');
  const active=s.tasks.find(t=>t.id===s.active?.id);
  if(active&&plans.some(t=>t.id!==active.id&&t.fixedStart<Math.max(now+1,s.active.started+(s.active.segmentSeconds||active.seconds)*1000)&&t.fixedEnd>now))out.push('La actividad en curso coincide con un compromiso.');
  const rows=()=>forecast??=schedule(s,now);
  if(active){
    const plannedEnd=s.active.started+(s.active.segmentSeconds||active.seconds)*1000;
    if(Math.max(now,plannedEnd)>sleepRecommendation(s,now))out.push('La actividad en curso supera la hora recomendada de dormir. Tú decides cuándo terminar.');
    if(Object.keys(s.active.extras??{}).length&&now>=Math.min(plannedEnd,active.fixedEnd??Infinity))out.push('Hay cronómetros simultáneos activos fuera del tiempo previsto. Revisa cuándo terminarlos; se registra el tiempo real.');
  }
  if(context(s,now)&&!s.closed?.[day(now)]){
    const missing=(pending??unplacedToday(s,now,rows())).filter(t=>MEALS.some(m=>m.key===t.catalogKey)||definition(t.catalogKey)?.prepFor||t.catalogKey==='prep-breakfast'||t.catalogKey==='prebreakfast'&&minute(now)<720);
    if(missing.length)out.push('Comidas pendientes fuera del plan: '+missing.map(t=>t.name).join(', ')+'. Puedes elegirlas ahora o más tarde.');
  }
  const missingPrep=s.tasks.filter(t=>t.planPrepFor&&!t.eventOptional&&t.date<=day(now)&&t.id!==s.active?.id&&!excluded(s,t)&&plans.some(p=>p.id===t.planPrepFor&&p.fixedStart>now)&&!rows().some(r=>r.task.id===t.id||t.eventCanReuseShower&&SHOWER_KEYS.includes(r.task.catalogKey)&&r.end<=t.planPrepDeadline));
  if(active&&s.tasks.some(t=>t.eventStep&&!t.eventOptional&&t.id!==active.id&&t.date===day(now)&&t.planPrepDeadline>now&&Math.max(now,s.active.started+(s.active.segmentSeconds||active.seconds)*1000)>t.planPrepDeadline-t.seconds*1000))out.push('La actividad en curso puede comprometer la preparación o la salida del evento. Tú decides cuándo terminar.');
  const missingReturn=s.tasks.filter(t=>t.eventReturn&&t.date<=day(now)&&t.id!==s.active?.id&&!rows().some(r=>r.task.id===t.id));
  if(!s.closed?.[day(now)]&&missingReturn.length)out.push('Desplazamiento de vuelta sin hueco: '+missingReturn.map(t=>t.name).join(', ')+'. Revisa el plan.');
  if(!s.closed?.[day(now)]&&missingPrep.length)out.push('Preparación sin hueco antes del compromiso: '+missingPrep.map(t=>t.name).join(', ')+'. Revisa el plan.');
  const work=s.tasks.find(t=>t.catalogKey==='work'&&t.date<=day(now));
  const balance=Math.max(0,workGoal(s,now)-worked(s,now));
  if(context(s,now)?.work&&!s.closed?.[day(now)]){
    if(workGoal(s,now)===0)out.push('El objetivo laboral de hoy está configurado en 0 min. Puedes cambiarlo en Preferencias.');
    else if(balance>workRowSeconds(rows())){
      const missing=Math.ceil((balance-workRowSeconds(rows()))/60);
      out.push(!work?'Quedan '+missing+' min de trabajo sin plan. Revisa o recupera la propuesta laboral.':context(s,now)?.trainPriority?'Entrenamiento prioritario: quedan '+missing+' min de trabajo sin hueco. Objetivo laboral sin modificar; puedes ajustarlo en Preferencias.':'No encaja todo el trabajo previsto: '+missing+' min sin hueco. El objetivo no cambia; puedes seguir eligiendo actividades.');
    }
  }
  if(trainingWithoutSlot(s,now,rows))out.push('No hay hueco completo para entrenar con preparación, trayectos y cuidados. Revisa el día; si aún no has iniciado la sesión, puedes pasarla a mañana.');
  if(plans.some(t=>t.sport==='pole'&&t.fixedEnd>now)&&s.tasks.some(t=>['pole-prepare','pole-out','pole-back','pole-after-care'].includes(t.catalogKey)&&t.date<=day(now)&&!rows().some(r=>r.task.id===t.id)))out.push('Algún preparativo o trayecto de pole no encaja; revisa tiempos y compromisos.');
  if(now>=sleepRecommendation(s,now)||s.closed?.[day(now)]){const pending=unfinishedPhases(s,now);if(pending.length)out.push('Fases iniciadas pendientes de atender: '+pending.join(', ')+'.');}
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
export function refresh(state,now=Date.now()) {let base=reconcileGymDecision(state,now);const loc=context(base,now)?.location;if(HOMES.includes(loc)&&!base.homeIntroduced?.[loc]){base=structuredClone(base);base.homeIntroduced??={};base.homeIntroduced[loc]=day(now);}return syncPlanPreparation(refreshFoodState(planningScope(base,()=>refreshBase(base,now)),now),now);}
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
  // Refresh only untouched old economic suggestions. Never rewrite historical records.
  for(const t of s.tasks.filter(t=>['finance','finance-movements'].includes(t.catalogKey)&&t.id!==s.active?.id&&!intentional(t)&&t.name!==definition(t.catalogKey)?.name)){
    if(s===state)s=structuredClone(state);const row=s.tasks.find(x=>x.id===t.id),d=definition(t.catalogKey);row.name=d.name;row.seconds=d.minutes*60;
  }
  // The omitted/completed meal no longer needs its linked preparation today.
  const today=day(now),resolvedMeals=new Set(s.history.filter(h=>MEALS.some(m=>m.key===h.catalogKey)&&(h.status==='done'||h.status==='cancelled'&&h.reason==='omit')&&day(h.at)===today).map(h=>h.catalogKey));
  const mergedPrep=t=>definition(t.catalogKey)?.prepFor??(t.catalogKey==='prep-breakfast'?'breakfast':null);
  const resolvedMealPrep=t=>t.id!==s.active?.id&&t.date<=today&&resolvedMeals.has(definition(t.catalogKey)?.prepFor??(t.catalogKey==='prep-breakfast'?'breakfast':null));
  if(s.tasks.some(resolvedMealPrep)){if(s===state)s=structuredClone(state);s.tasks=s.tasks.filter(t=>!resolvedMealPrep(t));}
  if(!c||s.closed?.[day(now)]) return s;
  // Retire untouched daily preparation proposals, not timed/partial work.
  for(const prep of s.tasks.filter(t=>mergedPrep(t)&&t.id!==s.active?.id&&!t.partial&&t.date===today)){
    const meal=s.tasks.find(t=>t.catalogKey===mergedPrep(prep)&&t.date===today);
    if(!meal||meal.id===s.active?.id)continue;
    if(s===state)s=structuredClone(state);
    const target=s.tasks.find(t=>t.id===meal.id);
    if(prep.deferred){target.ready=Math.max(target.ready,prep.ready);target.deferred=true;}
    if(prep.customDuration&&!target.customDuration){target.seconds=definition(target.catalogKey).minutes*60+prep.seconds;target.customDuration=true;}
    s.tasks=s.tasks.filter(t=>t.id!==prep.id);
  }
  const workTask=s.tasks.find(t=>t.catalogKey==='work'&&t.date<=today&&t.id!==s.active?.id);
  if(workTask&&c.work){
    const left=Math.max(0,workGoal(s,now)-worked(s,now));
    if(workTask.seconds!==left){if(s===state)s=structuredClone(state);if(left)s.tasks.find(t=>t.id===workTask.id).seconds=left;else s.tasks=s.tasks.filter(t=>t.id!==workTask.id);}
  }
  for(const t of s.tasks.filter(t=>t.reviewedOnly&&t.location===c.location&&homeReviewDue(s,definition(t.catalogKey),now))){
    if(s===state)s=structuredClone(state);
    const row=s.tasks.find(x=>x.id===t.id);delete row.reviewedOnly;delete row.dueSince;row.date=today;row.ready=now;if(!domesticNeed(s,definition(row.catalogKey),now).due)row.homeMealRepeat=true;
  }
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
  // Each laundry phase is tied to a real load; keep at most one selectable
  // row per phase, while all remaining loads are visible under Fases iniciadas.
  if(HOMES.includes(c.location))for(const key of ['hang:'+c.location,'collect-laundry:'+c.location]){
    const phases=laundryPhases(s,c.location,now).filter(p=>p.key===key);
    const old=s.tasks.find(t=>t.catalogKey===key);
    if(old?.id===s.active?.id&&old)continue;
    const omitted=p=>s.history.some(h=>h.catalogKey===key&&h.status==='cancelled'&&h.reason==='omit'&&day(h.at)===day(now)&&(h.laundryLoadId!=null?h.laundryLoadId===p.laundryLoadId&&h.laundryLoadAt===p.laundryLoadAt:h.at>=p.started));
    const selected=excluded(s,{catalogKey:key,name:definition(key).name,location:c.location})?null:phases.find(p=>old&&(old.laundryLoadId==null||old.laundryLoadId===p.laundryLoadId&&old.laundryLoadAt===p.laundryLoadAt)&&!omitted(p))??phases.find(p=>!omitted(p));
    if(!selected){if(old){if(s===state)s=structuredClone(state);s.tasks=s.tasks.filter(t=>t.id!==old.id);}continue;}
    const same=old&&(old.laundryLoadId==null||old.laundryLoadId===selected.laundryLoadId&&old.laundryLoadAt===selected.laundryLoadAt);
    const mode=key.startsWith('hang:')&&same?old.dryMode??'line':selected.mode;
    const name=laundryName(key,mode);
    if(!same||old.laundryLoadId!==selected.laundryLoadId||old.laundryLoadAt!==selected.laundryLoadAt||old.name!==name||old.dryMode!==mode){
      if(s===state)s=structuredClone(state);
      const t=same?{...old,name,...loadLink(selected),dryMode:mode}:{id:s.nextId++,name,catalogKey:key,location:c.location,date:day(now),ready:Math.max(now,selected.ready),seconds:definition(key).minutes*60,...loadLink(selected),dryMode:mode};
      s.tasks=s.tasks.filter(x=>x.id!==old?.id);s.tasks.push(t);
    }
  }
  // Old automatic outing rows are retired without touching actual history or
  // an explicit user choice; fixed plans are never converted or removed.
  if(s.tasks.some(t=>definition(t.catalogKey)?.manualPlanOnly&&t.fixedStart==null&&t.id!==s.active?.id&&!intentional(t))){
    if(s===state)s=structuredClone(state);
    s.tasks=s.tasks.filter(t=>{if(!definition(t.catalogKey)?.manualPlanOnly||t.fixedStart!=null||t.id===s.active?.id||intentional(t))return true;archiveBoundary(s,t,now);return false;});
  }
  for(const entry of CATALOG) {
    const {key,name,minutes,interval,requires,location}=entry;
    if(laundryKey(key)||entry.prepFor||key==='prep-breakfast')continue;
    const textileDue=key.startsWith('laundry:')&&laundryTextilesDue(s,location,now);
    const cookRepeat=kitchenAfterUse(s,entry,now);
    const exploreDelay=exploratoryDelay(s,entry,now);
    if(exploreDelay&&s.history.some(h=>h.catalogKey===key&&h.reason==='explore-defer'&&day(h.at,exploreDelay)>day(now)))continue;
    if(foodData(s)&&key.startsWith('shopping:'))continue;
     if(foodData(s)?.block&&['food-stock','shopping-list','food-thaw','batch-cook'].includes(key))continue;
    if(isRoutineAnchor(key)&&key!=='gym-late-care'&&!blockSeconds(s,key,now)&&!blockSteps(s,key,now).some(d=>(d.automatic||d.manualDue)&&['pending','deferred'].includes(d.status)))continue;
    if(key==='ai'&&workGoalExtra(s,'work-ai',now))continue;
    if(entry.superseded)continue;
    if(entry.economyMonthly&&s.tasks.some(t=>t.catalogKey==='finance-month'))continue;
    if(entry.homeCurtains&&!curtainsReady(s,entry))continue;
    if(key.startsWith('bed:')&&day(lastDone(state,'sheets:'+location)?.at??0)===day(now))continue;
    if(key.startsWith('pet-litter:')&&day(lastDone(state,'litter-change:'+location)?.at??0)===day(now))continue;
    if(entry.onDemand&&!(['hair-wash','hair-mask'].includes(key)&&hairDue(s,key,now))&&!(key==='professional-learning'&&resourceAvailable(s,entry,c.location))&&!(POLE_KEYS.includes(key)&&poleToday&&key!=='pole-shower')&&!(key==='prep-breakfast'&&(s.preferences?.mealPrep?.[day(now)]?.breakfast==='yes'||!!foodTask(s,{catalogKey:key,date:day(now)},now)&&s.preferences?.mealPrep?.[day(now)]?.breakfast!=='no')))continue;
    if(entry.supersedes&&s.excluded.includes('catalog:'+entry.supersedes))continue;
    if(entry.prepFor&&s.preferences?.mealPrep?.[day(now)]?.[entry.prepFor]==='no')continue;
    if(key==='pole-before-shower'&&s.history.some(h=>['shower','gym-late-shower'].includes(h.catalogKey)&&h.status==='done'&&day(h.at)===day(now)))continue;
    if(key.startsWith('laundry:')&&laundryBlocksWash(s,location,now))continue;
    if(key.includes('-curtains-remove:')&&pendingCurtains(state,location).includes(key))continue;
    if(entry.dependent&&!s.history.some(h=>h.catalogKey===entry.after&&h.status==='done'&&h.at>(s.history.findLast(x=>x.catalogKey===key&&x.status==='done')?.at??0)))continue;
    if((entry.prepFor||key==='prep-breakfast')&&s.history.some(h=>h.catalogKey===(entry.prepFor||'breakfast')&&['done','cancelled'].includes(h.status)&&day(h.at)===day(now)))continue;
    const candidate={name,catalogKey:key,requires,location};
    if(!compatible(s,{...candidate,ignoreTime:true},now)||excluded(s,candidate)) continue;
    if(s.tasks.some(t=>t.catalogKey===key || (!t.catalogKey && normalized(t.name)===normalized(name) && t.location===location))) continue;
    const last=[...catalogHistory(state,key),...(entry.supersedes?catalogHistory(state,entry.supersedes).filter(h=>h.status==='done'):[])].sort((a,b)=>a.at-b.at).findLast(h=>['done','cancelled'].includes(h.status));
    if(entry.homeKind&&!entry.homeCurtains&&!key.startsWith('dishes:')){const needed=domesticNeed(state,entry,now,frequencyLead(entry));if(!needed.due&&!needed.early&&!cookRepeat&&!textileDue||last?.status==='cancelled'&&day(last.at)===day(now))continue;}
    const dishRepeat=key.startsWith('dishes:')&&last?.status==='done'&&day(last.at)===day(now)&&MEALS.map(m=>m.key).some(k=>catalogHistory(state,k).some(h=>h.status==='done'&&h.at>last.at&&day(h.at)===day(now)));
    const recentTrain=['shower','care'].includes(key)&&s.history.findLast(h=>['training','pole'].includes(h.catalogKey)&&h.status==='done');
    const dueShower=['shower','care'].includes(key)&&recentTrain&&day(recentTrain.at)===day(now)&&(!last||last.at<recentTrain.at)&&!(recentTrain.at>=stamp(now,840)&&last&&day(last.at)===day(now));
    const effort=key==='rest'?recentEffort(s,now):0;
    const dueRest=key==='rest'&&last?.status==='done'&&now-last.at>=30*MIN&&effort>=50*60;
    const duePlantDrain=key==='plant-drain:valladolid'&&last?.status==='done'&&s.history.some(h=>h.catalogKey==='plant-soak:valladolid'&&h.status==='done'&&h.at>last.at);
    const dueReturn=key==='gym-back'&&last?.status==='done'&&s.history.some(h=>h.catalogKey==='gym-out'&&h.status==='done'&&day(h.at)===day(now)&&h.at>last.at);
    if((textileDue||cookRepeat)&&last?.status==='cancelled'&&day(last.at)===day(now))continue;
    const repeat=(entry.hobby||entry.repeatGap)&&last?.status==='done'&&day(last.at)===day(now);
    if(key==='work'){if(worked(s,now)>=workGoal(s,now)||last?.status==='cancelled'&&last.reason!=='replan'&&day(last.at)===day(now))continue;}else if(last&&!dueShower&&!dueRest&&!repeat&&!dishRepeat&&!dueReturn&&!duePlantDrain&&!textileDue&&!cookRepeat){
      if(last.status==='cancelled'){if(day(last.at)===day(now))continue;}
      else if(entry.homeKind){if(!entry.homeCurtains&&day(last.at)===day(now))continue;}
      else if(entry.priority==='maintenance'){
        if(day(last.at)===day(now)||Object.entries(s.contexts).filter(([date,c])=>date>day(last.at)&&date<=day(now)&&c.location===location).length<(key.startsWith('laundry:')?2:interval))continue;
      }else if(entry.economyMonthly?day(last.at).slice(0,7)===day(now).slice(0,7):day(last.at,Math.max(1,careInterval(s,entry,now)-frequencyLead(entry)))>day(now))continue;
    }
    if(s===state) s=structuredClone(state);
    s.tasks.push({name,seconds:key==='work'?Math.max(60,workGoal(s,now)-worked(s,now)):(key==='training'&&c.location==='mataro'?120:minutes)*60,...(key==='work'?{workDay:day(now)}:{}),id:s.nextId++,date:day(now),ready:repeat?Math.max(now,last.at+(entry.repeatGap??90)*MIN):now,...(repeat?{repeat:true}:{}),...(dishRepeat||cookRepeat?{homeMealRepeat:true}:{}),catalogKey:key,...(location?{location}:{}),...(requires?{requires}:{})});
  }
  for(const t of [...s.tasks]){
    if(t.catalogKey==='laundry:'+c.location&&t.id!==s.active?.id&&!intentional(t)){
      const batch=pendingCurtains(state,c.location).filter(k=>!catalogHistory(state,t.catalogKey).some(h=>h.status==='done'&&h.at>(lastDone(state,k)?.at??Infinity)&&h.task?.textileBatch?.includes(k)));
      if(batch.length&&JSON.stringify(t.textileBatch)!==JSON.stringify(batch)){if(s===state)s=structuredClone(state);const row=s.tasks.find(x=>x.id===t.id);row.textileBatch=batch;row.name='Poner una lavadora · cortinas';}
    }
    const d=definition(t.catalogKey);
    if(t.reviewedOnly||!d?.homeBefore||t.location!==c.location||t.date>day(now))continue;
    for(const key of d.homeBefore){
      if(d.homeGroup==='mop'?floorOrderReady(s,d,now)||s.tasks.some(x=>x.catalogKey===key)||catalogHistory(state,key).some(h=>h.status==='cancelled'&&h.reason==='omit'&&day(h.at)===day(now)):lastDone(state,key)&&day(lastDone(state,key).at)===day(now)||catalogHistory(state,key).some(h=>h.status==='cancelled'&&h.reason==='omit'&&day(h.at)===day(now))||s.tasks.some(x=>x.catalogKey===key))continue;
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
 const expected=e.kind==='meal'?h=>h.catalogKey===e.meal?.split('|')[e.meal?.startsWith('m')?2:1]:e.kind==='cook'?h=>h.catalogKey==='batch-cook'||h.catalogKey==='prep-breakfast'||h.catalogKey?.startsWith('prep-lunch:')||h.catalogKey?.startsWith('prep-dinner:'):e.kind==='move'?h=>h.catalogKey==='food-thaw':()=>false;
 const direct=matches.find(h=>h.id===ref.id&&expected(h));if(direct)return direct;
 // Prior versions could remap the planner ID without the food link. Repair
 // only uniquely identifiable same-time, same-kind realizations; never guess.
 const candidates=matches.filter(expected);return candidates.length===1?candidates[0]:null;
}
export function change(state,action,data={},now=Date.now()){return changeWithForecast(state,action,data,now);}
function changeWithForecast(state,action,data,now,beforeForecast){
  const f=foodData(state);
  if(action.startsWith('food')){
    const event=['foodUndoMeal','foodUndoCook'].includes(action)&&foodEvents(f).find(e=>e.id===data.id&&!e.void);
    const linked=event&&linkedFoodHistory(state,event);
    const next=foodAction(structuredClone(state),action,data,now);
    if(linked)return change(next,'undoCompletion',{id:linked.id,at:linked.at,record:linked},now);
    return refresh(next,now);
  }
  if(!f)return changeBase(state,action,data,now,beforeForecast);
  let base=state;
  if(action==='undoCompletion'||action==='undoShower'){
    base=structuredClone(state);
    for(const e of foodEvents(foodData(base)).filter(x=>!x.void)){
      const h=linkedFoodHistory(state,e);if(!h||h.id!==data.id||h.at!==data.at)continue;
      if(e.kind==='cook'&&foodEvents(foodData(base)).some(x=>!x.void&&(x.preparedFrom===e.id)))throw Error('Corrige primero las comidas que utilizaron esta preparación.');
      e.void=true;
    }
  }
  const target=action==='record'?(state.tasks.find(t=>t.catalogKey===data.key&&t.date<=day(now))??{catalogKey:data.key,date:day(now)}):state.tasks.find(t=>t.id===(state.active?.id??data.id))??(data.id==null?available(state,now)[0]:null);
  const binding=action==='record'?foodTask(state,target,now):state.active?.foodBinding??foodTask(state,target,now);
  const next=changeBase(base,action,data,now,beforeForecast);
  if(['start','startNow'].includes(action)&&next.active&&!state.active){const t=next.tasks.find(t=>t.id===next.active.id),b=foodTask(next,t,now);if(b)next.active.foodBinding=structuredClone(b);}
  if(['done','finish','record'].includes(action)&&binding&&next.history.slice(state.history.length).some(h=>h.status==='done'&&(target?.id==null||h.id===target.id))){
    const oldCount=foodEvents(foodData(next)).length;completeFoodTask(next,binding,now,f.plan);
    const h=next.history.slice(state.history.length).find(h=>h.status==='done'&&(target?.id==null||h.id===target.id));
    for(const e of foodEvents(foodData(next)).slice(oldCount)){e.plannerRecord={id:h.id,at:h.at};}
  }
  return refreshFoodState(next,now);
}
function changeBase(state, action, data = {}, now = Date.now(),beforeForecast) {
  const s = structuredClone(state);
  s.contexts ??= {};
  if(action==='startNow'){
    const before=beforeForecast??schedule(s,now);
    const choice=startChoices(s,now,before).find(x=>data.key!=null?x.key===data.key:data.id!=null&&x.id===data.id);
    if(!choice)throw Error(data.id!=null?startBlockReason(s,s.tasks.find(t=>t.id===data.id),now,before):'El paso ya no cabe ahora o tiene un requisito físico pendiente.');
    if(choice.key)return change(s,'routineStep',{key:choice.key,operation:'start',advance:true,executionId:data.executionId},now);
    const t=s.tasks.find(t=>t.id===choice.id);if(t.ready>now)t.ready=now;
    let seconds=choice.seconds,planned=choice.planned;
    if(data.workMinutes!=null){
      if(t.catalogKey!=='work'||!Number.isInteger(data.workMinutes)||data.workMinutes<1||data.workMinutes>120)throw Error('Indica un bloque de trabajo de 1 a 120 minutos.');
      seconds=data.workMinutes*60;planned=Math.max(planned,seconds);
    }
    return change(s,'start',{id:t.id,plannedSeconds:planned,...(t.catalogKey==='work'||seconds<planned?{segmentSeconds:seconds}:{}),executionId:data.executionId,voluntary:true},now);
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
  const move = (t, date = day(now), ready = now) => { remove(t.id); const moved={...t,dueSince:t.dueSince||t.date,date,ready};if(moved.mealAt!=null)delete moved.mealAt;s.tasks.push(moved); };
  const log = (t, status, seconds,reason,at=now) => s.history.push({name:t.name,id:t.id,status,seconds,at,...(reason?{reason}:{}),...(t.prepareFor?{prepareFor:t.prepareFor,prepKind:t.prepKind,prepSource:t.prepSource}:{}),...(t.location?{location:t.location}:{}),...(t.laundryLoadId!=null?loadLink(t):{}),...(t.dryMode?{dryMode:t.dryMode}:{}),...(t.catalogKey?{catalogKey:t.catalogKey}:{}),...(t.sport?{sport:t.sport}:{}),...(t.tripId?{tripId:t.tripId}:{}),...(t.planPrepFor?{planPrepFor:t.planPrepFor}:{}),...(t.eventStep?{eventStep:t.eventStep,eventMode:t.eventMode,eventLocation:t.eventLocation,eventReduced:!!t.eventReduced,eventPartial:!!t.partial,eventRetouch:!!t.eventRetouch,eventUpgrade:!!t.eventUpgrade}:{}),...(SHOWER_KEYS.includes(t.catalogKey)&&(a?.hairWashId||action==='done'&&data.includeHair===true)?{hairWashIncluded:true}:{}),...(t.trip?{trip:t.trip,fixedStart:t.fixedStart,fixedEnd:t.fixedEnd}:{}),...(status==='done'&&reason!=='routine-resolved'&&s.tasks.some(x=>x.id===t.id)?{task:structuredClone(t)}:{})});
  function logTimed(t,status,seconds){
    if(!workActivity(t)||day(a.started)===day(now)){log(t,status,seconds);return;}
    // Split only measured work; preserve the total seconds and correct local day.
    let start=a.started,left=seconds;
    while(start<now){const next=stamp(start,1440),end=Math.min(now,next),part=end===now?left:Math.min(left,Math.floor((end-start)/1000));
      if(part>0)log(t,end===now?status:'partial',part,undefined,end===next?end-1:end);
      left-=part;start=end;
    }
  }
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
    const preparationMode=data.preparationMode??old?.preparationMode??'none';if(!PREPARATION_MODES.includes(preparationMode))throw Error('Preparación no válida.');
    const pole=(data.sport??old?.sport)==='pole';
    const out=pole?0:Number(data.travelOut??old?.eventTravel?.out??0),back=pole?0:Number(data.travelBack??old?.eventTravel?.back??0);
    if(![out,back].every(v=>Number.isInteger(v)&&v>=0&&v<=240))throw Error('Indica desplazamientos de 0 a 240 minutos.');
    const eventShower=data.eventShower??old?.eventShower??'auto',eventWash=data.eventWash??old?.eventWash??false,eventRepeat=data.eventRepeat??old?.eventRepeat??false;
    if(!['auto','yes','no'].includes(eventShower)||typeof eventWash!=='boolean'||typeof eventRepeat!=='boolean')throw Error('Preparación no válida.');
    const eventOptions=EVENT_MODES.includes(preparationMode)||out||back?{eventTravel:{out,back},eventShower,eventWash,eventRepeat}:{};
    const t={...eventOptions,name,id:old?.id??s.nextId++,seconds:Math.ceil((end-start)/1000),date:day(start),ready:start,fixedStart:start,fixedEnd:end,...(['pole','english','work'].includes(data.sport??old?.sport)?{sport:data.sport??old.sport}:{}),...(trip?{trip}:{}),...(preparationMode!=='none'?{preparationMode}:{})};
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
    return [t.sport,old?.sport].some(k=>['pole','english'].includes(k))?refresh(s,now):syncPlanPreparation(s,now);
  }
  if(action==='resumeWork'){
    if(!context(s,now)?.work||s.closed?.[day(now)])throw Error('Activa un día laboral abierto.');
    const left=workGoal(s,now)-worked(s,now);
    if(left<=0)throw Error('No quedan minutos laborales pendientes.');
    const d=definition('work'),existing=s.tasks.find(t=>t.catalogKey==='work');
    if(existing?.id===a?.id&&existing)throw Error('El trabajo ya está en curso.');
    s.excluded=s.excluded.filter(x=>x!=='catalog:work'&&x!==normalized(d.name)&&(!existing||x!==normalized(existing.name)));
    if(existing){existing.date=day(now);existing.workDay=day(now);existing.ready=now;existing.seconds=left;delete existing.deferred;delete existing.reviewedOnly;delete existing.closedShift;}
    else s.tasks.push({id:s.nextId++,name:d.name,catalogKey:'work',requires:'work',seconds:left,date:day(now),workDay:day(now),ready:now});
    return refresh(s,now);
  }
  if(action==='confirmPlan'||action==='done'&&data.id!=null&&!a&&s.tasks.some(t=>t.id===data.id&&t.fixedStart!=null&&t.fixedEnd<=now)){
    const t=s.tasks.find(t=>t.id===data.id&&t.fixedStart!=null);
    if(!t||t.id===a?.id||t.fixedEnd>now)throw Error('El compromiso ya se ha resuelto, sigue en curso o todavía no termina.');
    const done=action==='done'||data.completed===true;
    if(action==='confirmPlan'&&typeof data.completed!=='boolean')throw Error('Confirma si se realizó.');
    const seconds=done&&['english','work'].includes(t.sport)?Number(data.minutes)*60:null;
    if(seconds!==null&&(!Number.isInteger(seconds)||seconds<=0||seconds>86400))throw Error('Indica los minutos reales.');
    // Attribute the realization to its scheduled local date, never to the date of the late confirmation.
    const at=Math.min(t.fixedEnd,stamp(t.fixedStart,1440)-1);
    log(t,done?'done':'cancelled',seconds,done?'plan-confirmed':'plan-not-realized',at);
    Object.assign(s.history.at(-1),{task:structuredClone(t),fixedStart:t.fixedStart,fixedEnd:t.fixedEnd,confirmedAt:now});
    remove(t.id);
    if(!done)s.tasks=s.tasks.filter(x=>x.tripId!==t.id||x.id===a?.id||intentional(x));
    if(t.sport==='work')reconcileWork();
    return refresh(s,now);
  }
  if(action==='removePlan'){
    const t=s.tasks.find(t=>t.id===data.id&&t.fixedStart!=null);
    if(!t||t.id===a?.id)throw Error('No puedes quitar este compromiso.');
    log(t,'cancelled',null);remove(t.id);s.tasks=s.tasks.filter(x=>x.tripId!==t.id||x.id===a?.id||intentional(x));return ['pole','english'].includes(t.sport)?refresh(s,now):syncPlanPreparation(s,now);
  }
  if(action==='catalogPreferences'){
    const loc=data.location;if(![...HOMES,'other'].includes(loc))throw Error('Ubicación no válida.');
    const values={};for(const k of ['pets','screen','crafts','ingredients','professional'])if(typeof data[k]==='boolean')values[k]=data[k];
    s.preferences??={};s.preferences.resources??={};s.preferences.resources[loc]={...s.preferences.resources[loc],...values};
    return refresh(s,now);
  }
  if(action==='phaseAction'){
    const p=physicalPhases(s,now).find(x=>x.key===data.key&&x.startedId===data.startedId&&x.started===data.started);
    if(!p||!['resolve','defer','omit'].includes(data.operation))throw Error('La fase ha cambiado. Revisa las actividades iniciadas.');
    const d=definition(p.key),existing=s.tasks.find(t=>t.catalogKey===p.key&&(!laundryKey(p.key)||t.laundryLoadId===p.laundryLoadId&&t.laundryLoadAt===p.laundryLoadAt));
    if(existing&&existing.id===a?.id)throw Error('Termina primero el cronómetro de esta fase.');
    if(data.operation!=='resolve'&&s.closed?.[day(now)])throw Error('Reabre el día para modificar la planificación.');
    const t=existing??{id:s.nextId++,name:p.name,catalogKey:p.key,location:d?.location,date:day(now),ready:now,seconds:(d?.minutes??1)*60,...(laundryKey(p.key)?{...loadLink(p),dryMode:p.mode}: {})};
    if(data.operation==='resolve'){
      log(t,'done',null,'phase-confirmed');if(existing)remove(existing.id);
    }else if(data.operation==='defer'){
      if(d&&(!laundryKey(p.key)||existing||!s.tasks.some(x=>x.catalogKey===p.key)))move({...t,deferred:true},day(now),now+15*MIN);
      else log(t,'deferred',null,'phase-defer');
    }else{
      if(existing||!s.history.some(h=>h.catalogKey===p.key&&day(h.at)===day(now)&&h.status==='cancelled'&&h.at>=p.started&&(!laundryKey(p.key)||h.laundryLoadId===p.laundryLoadId)))log(t,'cancelled',null,'omit');
      if(existing)remove(existing.id);
    }
    return refresh(s,now);
  }
  if(action==='laundryMode'){
    const t=s.tasks.find(x=>x.id===data.id&&x.catalogKey==='hang:valladolid');if(!t||s.active||s.closed?.[day(now)]||context(s,now)?.location!=='valladolid'||!['line','dryer'].includes(data.mode))throw Error('Modo de secado no disponible.');
    t.dryMode=data.mode;t.name=laundryName(t.catalogKey,t.dryMode);return s;
  }
  if(action==='laundryNew'){
    const loc=context(s,now)?.location,key='laundry:'+loc,d=definition(key);
    if(!d||s.active||s.closed?.[day(now)]||laundryBlocksWash(s,loc,now))throw Error('Primero termina el lavado o secado anterior.');
    if(!s.tasks.some(t=>t.catalogKey===key))s.tasks.push({id:s.nextId++,name:d.name,catalogKey:key,location:loc,date:day(now),ready:now,seconds:d.minutes*60,deferred:true});
    return s;
  }
  if(action==='plantSoak'){
    if(context(s,now)?.location!=='valladolid'||s.closed?.[day(now)]||s.active)throw Error('Riego no disponible en este contexto.');
    if(s.tasks.some(t=>['plant-soak:valladolid','plant-drain:valladolid'].includes(t.catalogKey))||physicalPhases(s,now).some(p=>p.key==='plant-drain:valladolid'))throw Error('Ya hay un ciclo de riego pendiente.');
    const d=definition('plant-soak:valladolid');if(excluded(s,{catalogKey:d.key,name:d.name}))throw Error('Actividad excluida.');
    s.tasks.push({id:s.nextId++,name:d.name,catalogKey:d.key,seconds:d.minutes*60,date:day(now),ready:now,location:'valladolid',customDuration:true});return refresh(s,now);
  }
  if(action==='hairToday'){
    const loc=context(s,now)?.location;if(!HOMES.includes(loc)||s.closed?.[day(now)]||!['hair-wash','hair-mask'].includes(data.key))throw Error('Cuidado no disponible hoy.');
    const d=definition(data.key);if(excluded(s,{catalogKey:d.key,name:d.name}))throw Error('Actividad excluida.');
    if(!s.tasks.some(t=>t.catalogKey===d.key&&t.date<=day(now)))s.tasks.push({id:s.nextId++,name:d.name,catalogKey:d.key,seconds:d.minutes*60,date:day(now),ready:now,customDuration:true});
    return refresh(s,now);
  }
  if(action==='hairPreferences'){
    const loc=data.location;if(!HOMES.includes(loc))throw Error('Ubicación no válida.');
    const washEvery=Number(data.washEvery),maskEvery=Number(data.maskEvery),waitMinutes=Number(data.waitMinutes);
    if(![washEvery,maskEvery].every(v=>Number.isInteger(v)&&v>=0&&v<=30)||!Number.isInteger(waitMinutes)||waitMinutes<1||waitMinutes>120)throw Error('Indica frecuencias de 0 a 30 días y espera de 1 a 120 minutos.');
    s.preferences??={};s.preferences.hairCare??={};s.preferences.hairCare[loc]={washEvery,maskEvery,waitMinutes};return refresh(s,now);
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
    const steps=blockSteps(s,t.catalogKey,now).filter(d=>d.applicable&&(d.automatic||d.manualDue));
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
      const choice=advanceRoutine(s,t,d,now,startLimit(s,now,t,undefined,true));if(!choice)throw Error(routineAdvanceBlock(s,t,d,now,startLimit(s,now,t,undefined,true))??'No cabe ahora.');
      st={...st,seconds:choice.seconds};
      validateStart(s,now,t,st.seconds,true);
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
      const task=s.tasks.find(t=>t.catalogKey==='work'&&t.date<=day(now));
      if(task){const left=workGoal(s,now)-worked(s,now);if(task.id===a?.id){a.segmentSeconds??=task.seconds;task.seconds=Math.max(a.segmentSeconds,left);}else if(left>0)task.seconds=left;else remove(task.id);}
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
    s.tasks=s.tasks.map(t=>{if(t.closedShift?.day!==day(now))return t;const {closedShift,...rest}=t;return {...rest,date:closedShift.date,ready:closedShift.ready,...(closedShift.explicitTomorrow?{explicitTomorrow:true}:{})};});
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
      if(t.reviewedOnly||t.date>day(now))return true;
      if(t.fixedStart!=null)return true;
      if(isPrep(t)){log(t,'dayEnded',null);s.history.at(-1).closedPrep=structuredClone(t);return false;}
      // Keep intentional voluntary tasks only in the reversible closure buffer.
      // Tomorrow retires their original occurrence; reopening today restores it.
      if(expiresAtBoundary(t)&&!(optionalDaily(t)&&intentional(t)&&!dateLimited(t))){archiveBoundary(s,t,now);return false;}
      return true;
    }).map(t=>{
      if(t.reviewedOnly||t.date>day(now)||t.fixedStart!=null)return t;
      const next={...t,closedShift:{day:day(now),date:t.date,ready:t.ready},dueSince:t.dueSince||t.date,date:day(now,1),ready:Math.max(t.ready,stamp(now,1440))};
      if(optionalDaily(t)&&t.explicitTomorrow){next.closedShift.explicitTomorrow=true;delete next.explicitTomorrow;}
      return next;
    });
    return s;
  }
  if(action==='mealTime'){
    const meal=s.tasks.find(t=>t.id===data.id&&(MEALS.some(m=>m.key===t.catalogKey)||t.catalogKey==='prebreakfast')&&t.date===day(now));
    if(!meal||meal.id===a?.id||s.closed?.[day(now)]||!compatible(s,{...meal,ignoreTime:true},now))throw Error('La comida ya no está pendiente.');
    if(!Number.isFinite(data.at)||data.at<now||day(data.at)!==day(now))throw Error('Elige una hora de hoy que aún no haya pasado.');
    meal.ready=data.at;meal.mealAt=data.at;meal.deferred=true;return refresh(s,now);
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
    validateStart(s,now,null,minutes*60,true);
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
    // Undo only records actually generated by this completion, never separately
    // recorded care. Older releases appended derived records immediately after
    // the parent, with a matching timestamp and explicit derived reason.
    const linked=x=>x.status==='done'&&x.at===h.at&&(
      SHOWER_KEYS.includes(h.catalogKey)&&x.reason==='included-in-shower'&&x.catalogKey==='hair-wash'&&(!h.task?.hairWashId||x.id===h.task.hairWashId)||
      h.planPrepFor&&x.reason==='plan-preparation'&&(h.eventStep&&x.parentCompletionId===h.id||h.task?.planPrepSteps?.includes(x.routineKey)));
    const children=s.history.filter(x=>x.parentCompletionId===h.id&&x.parentCompletionAt===h.at&&linked(x));
    for(let j=i+1;j<s.history.length;j++){
      const x=s.history[j];if(!linked(x)||x.parentCompletionId!=null)break;
      children.push(x);if(SHOWER_KEYS.includes(h.catalogKey))break;
    }
    const removed=new Set([h,...children]);s.history=s.history.filter(x=>!removed.has(x));
    // A routine summary is derived, not a second actual completion.
    for(const entry of removed)if(entry.routineKey){
      const d=stepDefinition(entry.routineKey);
      if(d?.anchor)s.history=s.history.filter(x=>!(x.reason==='routine-resolved'&&anchorKey(x.catalogKey)===d.anchor&&day(x.at)===entry.routineDate&&x.at>=entry.at));
    }
    const today=day(now),open=!s.closed?.[today];
    const current=(h.routineDate??day(h.at))===today;
    if(current&&open)for(const child of children){
      // A manually selected wash may have no automatic frequency. Restore its
      // exact original pending task when available; do not duplicate later work.
      const saved=child.task;
      if(child.catalogKey==='hair-wash'&&saved?.date===today&&!excluded(s,saved)&&!s.tasks.some(t=>t.id===saved.id||t.catalogKey==='hair-wash')&&!s.history.some(x=>x.catalogKey==='hair-wash'&&x.status==='done'&&x.at>=child.at))s.tasks.push(structuredClone(saved));
    }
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
    if(entry.key.startsWith('close-window:')&&!existing&&!physicalPhases(s,now).some(p=>p.key===entry.key))throw Error('Registra primero la ventilación pendiente de cerrar.');
    if(entry.key.startsWith('air:')&&physicalPhases(s,now).some(p=>p.key==='close-window:'+entry.location))throw Error('Primero confirma el cierre de la ventilación anterior.');
    if(entry.key==='plant-soak:valladolid'&&physicalPhases(s,now).some(p=>p.key==='plant-drain:valladolid'))throw Error('Primero resuelve el remojo anterior.');
    if(existing&&existing.id===a?.id)throw Error('Termina primero esa actividad.');
    let t=existing??{id:s.nextId++,name:entry.name,catalogKey:entry.key,location:entry.location};
    if(laundryKey(entry.key)){
      const p=laundryPhaseFor(s,t,now);if(!p)throw Error('No hay una carga pendiente de esta fase.');
      t={...t,...loadLink(p),dryMode:entry.key.startsWith('hang:')&&entry.location==='valladolid'&&data.dryMode==='dryer'?'dryer':t.dryMode??p.mode};
      t.name=laundryName(entry.key,t.dryMode);
    }
    if(entry.key==='work'){const seconds=Number(data.minutes)*60;if(!Number.isInteger(seconds)||seconds<=0||seconds>86400)throw Error('Indica los minutos reales trabajados.');log(t,'done',seconds);if(existing){if(existing.seconds>seconds)move({...existing,seconds:existing.seconds-seconds,partial:true},day(now),now);else remove(existing.id);}}else{const measured=durationGoal(s,entry.key,now)&&data.minutes!=null?Number(data.minutes)*60:null;if(measured!==null&&(!Number.isInteger(measured)||measured<=0||measured>86400))throw Error('Indica los minutos reales.');log(t,'done',measured);if(existing)remove(existing.id);}
    // Recording a meal also makes its optional preparation redundant, not completed.
    s.tasks=s.tasks.filter(t=>t.id===a?.id||t.date>day(now)||(definition(t.catalogKey)?.prepFor??(t.catalogKey==='prep-breakfast'?'breakfast':null))!==entry.key);
    return refresh(s,now);
  }
  if(action==='add') {const t=validate(); if(data.location&&!HOMES.includes(data.location)) throw Error('Ubicación no válida.'); s.tasks.push({...t,...(data.location?{location:data.location}:{}),id:s.nextId++,date:day(now),ready:now}); return s;}
  if(data.id!=null&&!a&&target&&action!=='edit'&&target.fixedStart==null&&(!compatible(s,{...target,voluntary:true,ready:now},now)||target.date>day(now)||action==='start'&&!data.voluntary&&target.ready>now&&!definition(target.catalogKey)?.dependent))throw Error('La actividad todavía no está disponible.');
  if (!target||target.provisional) throw Error('No hay actividad disponible.');
  if (a && !(action==='exclude'&&definition(target.catalogKey)?.homeKind)&&!['finish','partial','cancelToday','cancelReplan','cancelTomorrow'].includes(action)) throw Error('Resuelve primero la actividad en curso.');
  if (!a && ['finish','cancelToday','cancelReplan','cancelTomorrow'].includes(action)) throw Error('No hay actividad en curso.');
  if(a&&action==='exclude'&&definition(target.catalogKey)?.homeKind&&(data.id!==a.id||data.expectedActive?.id!==a.id||data.expectedActive?.started!==a.started||data.expectedActive?.executionId!==a.executionId))throw Error('La actividad en curso ha cambiado.');
  if(a&&(timerActions.includes(action)||action==='exclude'&&definition(target.catalogKey)?.homeKind))for(const [key,extra] of Object.entries(a.extras??{}))finishExtra(key,extra);
  switch(action) {
    case 'start': {
      const d=definition(target.catalogKey);
      if(target.reviewedOnly){delete target.reviewedOnly;target.deferred=true;}
      const physical=advancePrerequisite(s,target,now);if(physical)throw Error(physical);
      if(d?.homeCurtains&&!curtainsReady(s,d))throw Error('Falta completar el lavado y secado real.');
      if(d?.dependent){
        if(now<actualDependency(s,target,now))throw Error('Todavía no ha terminado la fase anterior o su tiempo de espera.');
      }
      const startForecast=isPrep(target)&&!data.voluntary?schedule(s,now):undefined;
      if(startForecast&&!startForecast.some(x=>x.task.id===target.id&&x.start<=now))throw Error('El preparativo no cabe ahora sin afectar al descanso.'); if(!activityFits(s,data.voluntary?{...target,ready:now,voluntary:true}:target,now,now,false))throw Error('Esta actividad queda fuera de su franja horaria.'); if(target.fixedStart!=null&&(now<target.fixedStart||now>=target.fixedEnd))throw Error('Este compromiso queda fuera de su horario.'); const includedHair=hairWashFor(s,target,now);const requested=target.fixedStart!=null?Math.ceil((target.fixedEnd-now)/1000):data.segmentSeconds??data.plannedSeconds??estimate(s,target,now);validateStart(s,now,target,requested,data.voluntary===true,startForecast);if(includedHair){target.hairWashId=includedHair.id;target.seconds=data.plannedSeconds??requested;}if(MEALS.some(m=>m.key===target.catalogKey)){target.seconds=requested;target.mealCombined=true;}if(target.fixedStart!=null||target.catalogKey==='work')data.segmentSeconds=requested; if(target.eventStep&&requested<target.seconds)target.eventReduced=true;if(target.fixedStart==null&&target.catalogKey!=='work'&&data.plannedSeconds&&Number.isFinite(data.plannedSeconds)&&data.plannedSeconds>0){target.seconds=Math.round(data.plannedSeconds);if(data.partial)target.partial=true;} s.active={id:target.id,started:now,...(includedHair?{hairWashId:includedHair.id}:{}),...(data.executionId?{executionId:data.executionId}:{}),...(data.segmentSeconds?{segmentSeconds:data.segmentSeconds}:{})}; break;}
    case 'done': if(target.fixedStart!=null&&now<target.fixedStart)throw Error('El compromiso todavía no empieza.');if(target.catalogKey==='work'){const seconds=Number(data.minutes!=null?data.minutes*60:data.segmentSeconds);if(!Number.isInteger(seconds)||seconds<=0||seconds>86400)throw Error('Indica los minutos reales trabajados.');log(target,'done',seconds);if(seconds<target.seconds)move({...target,seconds:target.seconds-seconds,partial:true},day(now),now);else remove(target.id);}else{const measured=['english','work'].includes(target.sport)||durationGoal(s,target.catalogKey,now)&&data.minutes!=null?Number(data.minutes)*60:null;if(measured!==null&&(!Number.isInteger(measured)||measured<=0||measured>86400))throw Error('Indica los minutos reales.');log(target,'done',measured);remove(target.id);}break;
    case 'finish': {const spent=elapsed(s,now); if(target.catalogKey==='work'&&day(a.started)!==day(now)){logTimed(target,'done',spent);remove(target.id);s.active=null;break;} if(target.fixedStart==null&&a.segmentSeconds&&a.segmentSeconds<target.seconds&&spent<target.seconds){logTimed(target,'partial',spent);move({...target,partial:true,seconds:target.seconds-spent},day(now),now+ (target.catalogKey==='work'?0:15)*MIN);}else{logTimed(target,'done',spent);remove(target.id);}s.active=null;break;}
    case 'partial': {
      if(!a){if(!definition(target.catalogKey)?.homeKind)throw Error('No hay actividad en curso.');log(target,'partial',null);move({...target,partial:true},day(now),now+15*MIN);break;}
      if(target.fixedStart!=null)throw Error('Finaliza el compromiso o cancélalo.');
      const spent=elapsed(s,now);
      if(target.catalogKey==='work'&&day(a.started)!==day(now)){logTimed(target,'partial',spent);remove(target.id);s.active=null;break;}
      if(definition(target.catalogKey)?.homeKind||definition(target.catalogKey)?.hobby){logTimed(target,'partial',spent);move({...target,partial:true,seconds:Math.max(60,target.seconds-spent)},day(now),now+15*MIN);}
      else if(spent>=target.seconds) {logTimed(target,'done',spent);remove(target.id);}
      else {logTimed(target,'partial',spent);move({...target,partial:true,seconds:target.seconds-spent},day(now),now+ (target.catalogKey==='work'?0:15)*MIN);}
      s.active=null; break;
    }
    case 'defer': {
      if(target.fixedStart!=null)throw Error('Un compromiso tiene horario fijo.');
      // Explicit intervals are unchanged. A skipped discretionary suggestion
      // needs a meaningful cooldown, not the length of a filler/recovery break.
      let ready=now+(data.minutes||15)*MIN;
      const rotate=!data.minutes&&(definition(target.catalogKey)?.hobby||kind(target)==='goal')&&!target.tripId&&!target.planPrepFor&&!target.prepareFor;
      if(rotate)ready=now;
      else if(!data.minutes){
        const copy=structuredClone(s);copy.tasks=copy.tasks.filter(t=>t.id!==target.id);
        const first=schedule(copy,now).find(x=>x.start<=now&&x.end>now&&x.task.catalogKey!=='rest');
        const d=definition(target.catalogKey);
        const discretionary=d&&(d.hobby||['goal','personal'].includes(d.priority))&&!['work','training','pole'].includes(target.catalogKey);
        ready=Math.max(first?.end??now+5*MIN,discretionary?now+60*MIN:now+5*MIN);
      }
      if(definition(target.catalogKey)?.explore)log(target,'deferred',null,'explore-defer');
      const moved={...target,deferred:true};if(rotate)moved.rotationAfter=now;else delete moved.rotationAfter;
      move(moved,day(now),ready);break;
    }
    case 'tomorrow': if(!canPostponeTomorrow(target))throw Error('Este elemento corresponde a su fecha.');move({...target,explicitTomorrow:true},day(now,1),now); break;
    case 'homeReview': {
      if(!homeReviewAllowed(definition(target.catalogKey))||target.partial||target.reviewedOnly||target.id===a?.id)throw Error('Esta actividad no admite revisión sin realizar.');
      log(target,'reviewed',null,'not-needed');
      const {deferred,explicitTomorrow,homePrerequisite,homeMealRepeat,dueSince,closedShift,...rest}=target;
      remove(target.id);s.tasks.push({...rest,reviewedOnly:true,date:day(now),ready:now});break;
    }
    case 'omit': log(target,'cancelled',null,'omit');remove(target.id);break;
    case 'exclude': {if(a){log(target,'partial',elapsed(s,now));s.active=null;}const key=exclusionKey(target);s.excluded.push(key);if(target.catalogKey)s.excluded.push('catalog:'+target.catalogKey);s.tasks=s.tasks.filter(t=>exclusionKey(t)!==key);break;}
    case 'edit': {Object.assign(target,validate(),{customDuration:true,...(target.eventStep?{eventEdited:true}:{})});if(target.catalogKey){s.preferences??={};if(['gym-out','gym-back','pole-out','pole-back'].includes(target.catalogKey)){s.preferences.travel??={};const loc=context(s,now)?.location;if(loc){s.preferences.travel[loc]??={};s.preferences.travel[loc][target.catalogKey]=target.seconds/60;}}else{s.preferences.durations??={};s.preferences.durations[MEALS.some(m=>m.key===target.catalogKey)?'meal-total:'+target.catalogKey:target.catalogKey]=target.seconds;}}break;}
    case 'cancelToday': log(target,'cancelled',null,'omit');remove(target.id);s.active=null;break;
    case 'cancelReplan': if(target.fixedStart!=null)throw Error('Cancela y añade un nuevo horario si es necesario.');log(target,'cancelled',null,definition(target.catalogKey)?.explore?'explore-defer':'replan');const rotate=(definition(target.catalogKey)?.hobby||kind(target)==='goal')&&!target.tripId&&!target.planPrepFor&&!target.prepareFor;move({...target,deferred:true,...(rotate?{rotationAfter:now}:{})},day(now),rotate?now:now+15*60000);s.active=null;break;
    case 'cancelTomorrow': if(!canPostponeTomorrow(target))throw Error('Este elemento corresponde a su fecha.');log(target,'cancelled',null,'tomorrow');move({...target,explicitTomorrow:true},day(now,1),now);s.active=null;break;
    default: throw Error('Acción desconocida.');
  }
  if((['finish','partial'].includes(action)&&a?.hairWashId||action==='done'&&data.includeHair===true)&&!s.tasks.some(t=>t.id===target.id)){const hair=action!=='done'?s.tasks.find(t=>t.id===a.hairWashId):hairWashFor(state,target,now);if(hair){log(hair,'done',null,'included-in-shower');Object.assign(s.history.at(-1),{parentCompletionId:target.id,parentCompletionAt:now});remove(hair.id);}}
  if(['done','finish','partial'].includes(action)&&target.planPrepFor&&!s.tasks.some(t=>t.id===target.id))acknowledgePlanPreparation(s,target,now);
  if(['done','finish','partial'].includes(action)&&workActivity(target))reconcileWork();
  if(['done','finish'].includes(action)&&!s.tasks.some(t=>t.id===target.id))s.tasks=s.tasks.filter(t=>t.id===s.active?.id||t.date>day(now)||(definition(t.catalogKey)?.prepFor??(t.catalogKey==='prep-breakfast'?'breakfast':null))!==target.catalogKey||!target.catalogKey);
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

