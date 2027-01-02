import {planningScope} from './planning-cache.js?v=0.16.0';
import {laundryBlocksWash} from './home-planning.js?v=0.16.0';
import {rotationReady,stamp,estimate} from './planner.js?v=0.16.0';
import {leisureGoalPending} from './goals.js?v=0.16.0';
import {HOME_ROOMS} from './home-catalog.js?v=0.16.0';
import {mountFood} from './food-ui.js?v=0.16.0';
import {foodTaskName,foodTask,foodData,blockData,blockList} from './food.js?v=0.16.0';
import {mountGoals} from './goals-ui.js?v=0.16.0';
import {AREAS,STATUSES,manualGoal,goalMonths,durationGoal,workGoalExtra} from './goals.js?v=0.16.0';
import {createArchive} from './sync-storage.js?v=0.16.0';
import {backup,equal} from './sync.js?v=0.16.0';
import {mountCloud} from './sync-ui.js?v=0.16.0';
import {facialPeriod,facialTitle,facialSteps,routineGroups,stepDefinition,isRoutineAnchor,anchorKey,blockSteps,ALL_ROUTINE_STEPS,routineConfig,bathroomPending} from './routines.js?v=0.16.0';
import {change,day,elapsed,initial,read,write,context,compatible,refresh,schedule,mealConflict,sleepEnd,minute,notices,trainingWithoutSlot,canMoveTraining,workGoal,activityFits,nightMode,sleepRecommendation,previewTomorrow,tomorrowContext,startChoices,previewAdvance,unplacedToday,unfinishedPhases,physicalPhases,startBlockReason,routineStartBlockReason,simultaneousChoices,canPostponeTomorrow,overdueCommitments,worked} from './core.js?v=0.16.0';
import {LOCATIONS,HOMES,CATALOG,MEALS,definition,intentional,kind,realPending,area} from './catalog.js?v=0.16.0';
import {mountEconomy} from './economy-ui.js?v=0.16.0';
import {economyAction} from './economy.js?v=0.16.0';
import {mountNavigation} from './navigation.js?v=0.16.0';
const $=id=>document.getElementById(id);
let cloud=null;
let goalsUI=null,foodUI=null,economyUI=null,pendingDayPrompt=false;
let state,blocked=false,menuOpen=false,shown=null,forecast=[],mode=null,dialogDay=null,dialogBase=null,lastHistory=null,lastExcluded=null,lastHistoryContext=null,historyLimits={};
const workActionNeeded=(s,now=Date.now())=>context(s,now)?.work&&!s.closed?.[day(now)]&&!s.active&&workGoal(s,now)>worked(s,now)+forecast.filter(r=>r.task.catalogKey==='work'||r.task.sport==='work').reduce((n,r)=>n+r.seconds,0);
const nav=mountNavigation($,view=>{$('warnings').hidden=view!=='today';$('resolve-warnings').hidden=view!=='today'||!overdueCommitments(state??initial()).length;$('work-warning-action').hidden=view!=='today'||!workActionNeeded(state??initial())||forecast.some(r=>r.task.catalogKey==='work');foodUI?.render(true);economyUI?.render(true);if(goalsUI){goalsUI.render(true);if(view==='today'&&pendingDayPrompt)promptDay();if(view==='space')renderSpace();}});
const archive=typeof window.location==='undefined'?localStorage:createArchive(localStorage);
try{if(archive.prepare){if(globalThis.navigator?.locks)await navigator.locks.request('reboot-sync-v1',()=>archive.prepare());else await archive.prepare()}}catch(e){$('notice').textContent=e.message}
try{state=read(localStorage)}catch{state=initial();blocked=true;$('notice').textContent='No se pueden leer los datos. No se sobrescribirán.'}
const fmt=seconds=>{const n=Math.max(0,Math.floor(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};
const duration=s=>Math.max(1,Math.ceil(s/60))+' min';
const trainOptions=[['','Selecciona'],['no','No entrenar'],['yes','Entrenar si encaja'],['priority','Entrenamiento prioritario']];
const trainValue=c=>c?c.train?c.trainPriority?'priority':'yes':'no':'';
const trainLabel=c=>c.train?c.trainPriority?'Entreno prioritario':'Entreno':'Sin entreno';
const trainData=value=>({train:['yes','priority'].includes(value),trainPriority:value==='priority'});
const timeFormat=new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit'});
const time=at=>timeFormat.format(new Date(at));
const hhmm=m=>m==null?'':String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const parseTime=v=>v?Number(v.split(':')[0])*60+Number(v.split(':')[1]):null;
const timestamp=(v,offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);const m=parseTime(v);return m==null?NaN:d.setHours(0,m,0,0)};
const button=(text,fn,cls='')=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;b.disabled=blocked;b.addEventListener('click',()=>{const snapshot=state;const invoke=()=>{if(snapshot!==state&&JSON.stringify(snapshot)!==JSON.stringify(state)){ $('notice').textContent='El estado ha cambiado. Revisa la actividad actual.';return;}return fn()};if(globalThis.navigator?.locks)navigator.locks.request('reboot-sync-v1',invoke).catch(e=>{$('notice').textContent=e.message});else invoke()});return b};
function run(action,data={},protectedRaw=null){
  if(blocked)return false;
  try{
    const latest=read(localStorage);if($('dialog').open&&dialogBase&&JSON.stringify(latest)!==dialogBase)throw Error('Los datos han cambiado en otra pestaña. Cierra y vuelve a abrir este formulario para aplicar tu decisión.');if(JSON.stringify(latest)!==JSON.stringify(state)){state=latest;menuOpen=false;render();throw Error('El estado ha cambiado en otro dispositivo. Revisa la actividad actual.')}
    const targetActions=['start','done','partial','defer','tomorrow','exclude','edit','omit','homeReview'];
    if(targetActions.includes(action)&&data.id==null&&shown)data={...data,id:shown.task.id};
    if(action==='start'||action==='startNow'||action==='chooseRest'||action==='routineStep'&&data.operation==='start')data={...data,executionId:crypto.randomUUID()};
    if(action.startsWith('goal')&&action!=='goalPreference')data={...data,event:crypto.randomUUID()};
    const correction=['undoCompletion','foodUndoMeal','foodUndoCook','foodUndoBuy','foodPurchaseEdit'].includes(action);
    if(correction&&protectedRaw===null){
      const raw=JSON.stringify(latest);
      return backup(archive,'corrección de historial',latest).then(()=>run(action,data,raw)).catch(e=>{ $('notice').textContent=e.message;if($('dialog').open)$('dialog-error').textContent=e.message;return false;});
    }
    if(correction&&JSON.stringify(latest)!==protectedRaw)throw Error('Los datos han cambiado; revisa el registro antes de corregirlo.');
    let next=change(latest,action,data);if(foodData(next)&&!foodData(next).block&&!next.active?.foodBinding)next=change(next,'foodBlockInit');write(localStorage,next);state=next;if($('dialog').open)dialogBase=JSON.stringify(next);menuOpen=false;$('dialog-error').textContent='';
    $('notice').textContent=(action==='routineStep'?({done:'Paso realizado.',defer:'Paso aplazado.',omit:'Paso omitido hoy.'})[data.operation]:null)||({homeReview:'Revisada: no hacía falta.',partial:'Avance guardado.',defer:'Aplazada; sigue pendiente.',tomorrow:'Trasladada a mañana.',exclude:'Actividad excluida.',finish:'Registro guardado.',done:'Actividad completada.',confirmPlan:'Compromiso confirmado.',resumeWork:'Propuesta laboral recuperada.',record:'Actividad registrada.',phaseAction:data.operation==='resolve'?'Fase resuelta.':data.operation==='defer'?'Fase aplazada.':'Omitida hoy; fase aún sin resolver.',undoCompletion:'Registro corregido. Día actualizado.',foodUndoMeal:'Registro corregido.',foodUndoCook:'Preparación corregida.',foodUndoBuy:'Compra deshecha.',plan:'Plan guardado.',closeDay:'Día cerrado.',bedtime:'Hora de acostarte registrada. Día cerrado.'})[action]||'';
    if(action==='undoCompletion'){const h=data.record;if(h&&!h.routineKey&&!h.catalogKey&&!next.tasks.some(t=>t.id===h.id))$('notice').textContent='Registro corregido. El plan original no se ha recuperado.';}
    cloud?.queue();render();
    const completed=next.history.slice(latest.history.length).filter(h=>['done','partial'].includes(h.status)&&definition(h.catalogKey)?.homeKind);
    if(completed.length&&!$('dialog').open&&!definition(shown?.task.catalogKey)?.homeKind&&HOME_ROOMS[context(next)?.location]){
      const rooms=[...new Set(next.history.filter(h=>['done','partial'].includes(h.status)&&day(h.at)===day()&&h.location===context(next)?.location).map(h=>definition(h.catalogKey)?.room).filter(r=>HOME_ROOMS[context(next).location]?.[r]))];
      if(rooms.length)open('homeRating',{rooms});
    }
    return true;
  }catch(e){const message=e.name==='QuotaExceededError'?'No hay espacio para guardar este cambio. No borres datos: descarga una copia desde Sincronización.':e.message;$('notice').textContent=message;if($('dialog').open)$('dialog-error').textContent=message;return false;}
}
function sync(){
  if(blocked)return;
  try{const current=read(localStorage),f=foodData(current),migrated=f&&!f.block&&!current.active?.foodBinding?change(current,'foodBlockInit'):current,next=migrated===current?refresh(current):migrated;if(next!==current){write(localStorage,next);cloud?.queue()}state=next}
  catch{blocked=true;$('notice').textContent='No se pueden guardar los datos. No se sobrescribirán.'}
}
function adoptStored(){
  if(blocked)return false;
  let current=read(localStorage);
  if(foodData(current)&&!foodData(current).block&&!current.active?.foodBinding&&!foodUI?.hasDraft()){current=change(current,'foodBlockInit');write(localStorage,current);cloud?.queue();}
  if(!equal(state,current)){state=current;menuOpen=false;render();promptDay()}
  return !state.active||state.tasks.some(t=>t.id===state.active.id);
}
function item(name,meta,tag='div'){const li=document.createElement(tag);li.className='row';const a=document.createElement('span');a.textContent=name;const b=document.createElement('span');b.className='meta';b.textContent=meta;li.append(a,b);return li}
// Only visual grouping; the forecast and persisted state are untouched.
function decoratedRow(x,meta,tag='li'){
  const dish=foodTaskName(state,x.task,Date.now()),row=item(dish===x.task.name?x.task.name:x.task.name+' · '+dish,meta,tag),d=definition(x.task.catalogKey);
  const category=d?.homeKind?'home':area(x.task),icons={plan:'▣',pets:'♧',professional:'▣',management:'≡',care:'✳',home:'⌂',work:'▣',sport:'↗',learning:'▤',leisure:'♪'};
  const icon=document.createElement('span');icon.textContent=icons[category]||'•';icon.className='category-icon category-'+category;icon.setAttribute('aria-hidden','true');
  row.children[0].className='row-name';row.children[0].prepend?.(icon);
  if(x.task.fixedStart!=null)row.classList.add('fixed-row');
  return row;
}
function rowChoice(row,choices){
  if(row.task.fixedStart!=null||row.task.provisional&&!row.task.routineAnchorId)return null;
  if(row.routineSteps?.length)return row.routineSteps.map(step=>choices.find(c=>c.key===step.id)).find(Boolean);
  return choices.find(c=>c.id===row.task.id);
}
// All flexible rows expose the action. Starting is still transactional:
// if a real constraint prevents it, explain it rather than hide the control.
function requestAdvance(target,choice,preview){
  if(choice&&target.task.catalogKey==='rest'){open('restChoice');return;}
  if(!choice){open('advanceReview',{...target,choice});return;}
  try{
    const now=preview?.now??Date.now(),impact=previewAdvance(state,choice,now,preview?.before);
    if(impact.meals.length||impact.training){open('advanceReview',{...target,choice,impact});return;}
    if(run('startNow',choice))nav.show('today');
  }catch(e){open('advanceReview',{...target,choice,reason:e.message});}
}
function requestCurrentAdvance(t){
  const now=Date.now(),before=schedule(state,now),choice=startChoices(state,now,before).find(x=>x.id===t.id);
  requestAdvance({task:t},choice,{now,before});
}
function advanceButton(row,choice,target){
  const task=target?.task;
  if(state.active||state.closed?.[day()]||!task||task.fixedStart!=null||task.id==='sleep-now'||task.id===state.active?.id||task.date>day())return row;
  row.classList.add('plan-row');
  const controls=document.createElement('div');controls.className='mini-actions';
  const b=button(task.goalId?'Registrar progreso':'Adelantar a ahora',()=>task.goalId?open('goalRecord',{id:task.goalId}):requestAdvance(target,choice),'outline small');
  b.title=choice?'Empezar ahora: '+choice.name:'Revisar si puede adelantarse: '+task.name;
  b.setAttribute('data-advance',String(choice?.key??choice?.id??task.routineAnchorId??task.id));controls.append(b);row.append(controls);return row;
}
function renderSpace(){
  const now=Date.now(),c=context(state,now),f=foodData(state),rooms=HOME_ROOMS[c?.location];
  $('show-home').hidden=!rooms;
  $('stat-home').textContent=rooms?Object.keys(state.homeRatings?.[c.location]??{}).filter(k=>rooms[k]).length+'/'+Object.keys(rooms).length+' valoradas':'';
  const real=state.history.filter(h=>day(h.at)===day(now)&&['done','partial'].includes(h.status)&&!['routine-resolved','reassess'].includes(h.reason));
  $('stat-routines').textContent=real.filter(h=>h.routineKey&&h.status==='done').length+' pasos hechos hoy';
  $('stat-food').textContent=f?.block?.menu?'Menú · '+blockList(f,c?.location).filter(x=>x.status==='pending').length+' por comprar':'Menú y compra';
  $('stat-shopping').textContent=f&&rooms?(f.events??[]).filter(e=>e.location===c.location&&e.kind==='buy'&&!e.void&&day(e.at)===day(now)).length+' en la cesta hoy':'Lista e inventario';
  $('stat-goals').textContent=Object.keys(state.goalData?.goals??{}).length+' objetivos';
  $('stat-history').textContent=real.length+' registros hoy';
}
function timer(){if(!state.active)return;const t=state.tasks.find(t=>t.id===state.active.id);if(!t)return;const remaining=(state.active.segmentSeconds||t.seconds)-elapsed(state);$('clock').textContent=(remaining<0?'+':'')+fmt(Math.abs(remaining));$('clock').classList.toggle('overtime',remaining<0);$('timer-label').textContent=remaining<0?'Tiempo adicional':'Tiempo restante';const ring=$('timer-ring');ring.style?.setProperty('--remaining',String(Math.max(0,Math.min(1,remaining/(state.active.segmentSeconds||t.seconds||1)))));ring.classList.toggle('overtime',remaining<0)}
function bedRequest(){
  if(!tomorrowContext(state)&&!state.closed?.[day()])open('bedtimeInvite');
  else run('bedtime');
}
let renderedAt=0,renderedState=null;
function render(){return planningScope(state,renderScoped);}
function renderScoped(){
  $('home-rating').hidden=!HOME_ROOMS[context(state)?.location];
  const focused=document.activeElement,focusParent=focused?.closest('#actions,#menu,#facial-steps,#pending,#commitments,#full-plan,#next');
  const focusLabel=focused?.textContent;
  const now=Date.now(),c=context(state,now),active=!!state.active,closed=!!state.closed?.[day(now)];
  forecast=schedule(state,now);
  shown=active?forecast.find(x=>x.task.id===state.active.id)||null:forecast.find(x=>x.start<=now&&x.end>=now)||null;
  if(active&&!shown){
    const task=state.tasks.find(t=>t.id===state.active.id);
    if(task){const seconds=state.active.segmentSeconds||task.seconds;shown={task,start:state.active.started,end:state.active.started+seconds*1000,seconds};}
  }
  const activeAtRender=state.active;
  const t=shown?.task,night=nightMode(state,now),sleep=!active&&(t?.catalogKey==='sleep'||night&&!t&&!closed&&now>=sleepRecommendation(state,now)&&!state.tasks.some(x=>x.fixedStart!=null&&x.fixedEnd>now&&day(x.fixedStart)===day(now)));
  // Only the current individual step is actionable, never the whole forecast block.
  const readySteps=!active&&t&&isRoutineAnchor(t.catalogKey)?blockSteps(state,t.catalogKey,now).filter(x=>x.applicable&&x.automatic&&x.status==='pending'):[];
  const currentStep=shown?.routineSteps?.find(d=>readySteps.some(x=>x.id===d.id));
  const facial=facialPeriod(state.active?.routineStep??currentStep?.id);
  const faceSteps=facial?facialSteps(state,facial,now):[];
  const faceCurrent=state.active?.routineStep??currentStep?.id;
  const faceOpen=$('facial-steps').querySelector('details')?.open??false;
  $('facial-steps').hidden=!facial;$('facial-steps').replaceChildren();
  $('facial-current').hidden=!facial;
  if(facial){
    $('facial-current').textContent='Paso actual: '+stepDefinition(faceCurrent).name;
    const steps=document.createElement('details'),head=document.createElement('summary');head.textContent='Ver pasos · '+faceSteps.filter(x=>x.status==='done').length+'/'+faceSteps.length;steps.open=faceOpen;steps.append(head);
    for(const d of faceSteps)steps.append(item(d.name,d.status==='done'?'Hecho':d.status==='omitted'?'Omitido':d.status==='deferred'?'Aplazado':d.id===faceCurrent?'Ahora':'Pendiente'));
    $('facial-steps').append(steps);
  }
  const date=new Intl.DateTimeFormat('es-ES',{weekday:'short',day:'numeric',month:'short'}).format(new Date(now));
  $('date').textContent=date.charAt(0).toUpperCase()+date.slice(1);$('now').textContent=time(now);
  $('context-summary').textContent=c?LOCATIONS[c.location]+' · '+(c.work?'Trabajo':'Sin trabajo')+' · '+trainLabel(c):'Responde tres preguntas para organizar tu día.';
  $('context-location').textContent=c?LOCATIONS[c.location]:'Configura tu día';
  for(const [id,label,enabled] of [['context-work','Trabajo',c?.work],['context-train','Entreno',c?.train]]){
    const b=$(id),description=label+': '+(enabled==null?'sin configurar':enabled?'sí':'no')+' · Editar día';
    b.setAttribute('aria-label',description);b.setAttribute('title',description);b.classList.toggle('context-on',enabled===true);b.setAttribute('data-context',enabled==null?'unknown':enabled?'yes':'no');b.disabled=blocked;
  }
  $('context-edit').setAttribute('aria-label',c?'Editar día':'Configurar día');$('context-edit').disabled=blocked;
  $('home-rating').disabled=blocked;
  $('status').textContent=active?'EN CURSO':t?.fixedStart!=null?'COMPROMISO':night?'MODO NOCHE':'AHORA';
  $('activity-title').textContent=sleep?'Acostarse':facial?facialTitle(facial):state.active?.routineStep?stepDefinition(state.active.routineStep)?.name:currentStep?.name||t?.name||(closed?'Día cerrado':!c?'Configura tu día':now>=sleepEnd(state,now)?'Tiempo de descanso':'Tiempo libre');
  $('duration').textContent=sleep?'Puedes terminar el día cuando quieras.':t?(t.location?LOCATIONS[t.location]+' · ':'')+duration(currentStep?.seconds??shown.seconds)+' · Hasta las '+time(currentStep?now+currentStep.seconds*1000:shown.end)+(shown.partial?' · avance parcial':''):closed?'Puedes reabrir el día si lo necesitas.':!c?'Indica dónde estás, si trabajas y si entrenas.':forecast.length?'Próxima actividad estimada a las '+time(forecast[0].start):'No hay más actividades que encajen en la jornada.';
  if(t&&(['shower','gym-late-shower','pole-before-shower'].includes(t.catalogKey))&&(state.active?.hairWashId||!active&&HOMES.includes(c?.location)&&state.tasks.some(x=>x.catalogKey==='hair-wash'&&(t.hairWashId===x.id||!t.customDuration&&!t.partial&&x.date<=day(now)&&x.ready<=now&&!state.excluded.includes('catalog:hair-wash')))))$('activity-title').textContent=t.name+' y lavar el pelo';
  if(t?.planPrepSteps?.length)$('duration').textContent+=' · '+t.planPrepSteps.map(k=>stepDefinition(k)?.name).filter(Boolean).join(', ');
  if(t&&foodTask(state,t,now)?.id){const dish=foodTaskName(state,t,now);if(dish!==t.name)$('activity-title').textContent=t.name+' · '+dish;}
  if(!active&&!sleep&&t&&t.fixedStart==null&&now+(currentStep?.seconds??shown.seconds)*1000>sleepRecommendation(state,now))$('duration').textContent+=' · supera hora recomendada de dormir';
  $('timer').hidden=!active;$('more').hidden=!t||sleep;$('more').setAttribute('aria-expanded',String(menuOpen));
  $('actions').replaceChildren();$('menu').replaceChildren();$('menu').hidden=!menuOpen||!t||sleep;
  if(sleep&&!active){
    $('actions').append(button('Acostarme',()=>bedRequest()));
    const alt=schedule(state,now,{allowEveningLeisure:true,onlyHobby:true}).find(x=>x.start<=now&&x.end>now&&definition(x.task.catalogKey)?.hobby);
    if(alt)$('actions').append(button(alt.task.name+' · '+duration(alt.seconds),()=>run('start',{id:alt.task.id,plannedSeconds:alt.planned||alt.seconds,...(alt.partial?{segmentSeconds:alt.seconds}:{})}),'outline'));
  }else if(t&&active){
    $('actions').append(button(definition(t.catalogKey)?.homeKind?'Hecho':'Terminar',()=>run('finish',{expectedActive:activeAtRender})));
    if(definition(t.catalogKey)?.homeKind){$('actions').append(button('Hecho en parte',()=>run('partial',{expectedActive:activeAtRender}),'outline secondary-action'),button('Aplazar',()=>open('cancel',{...t,expectedActive:activeAtRender}),'outline secondary-action'));$('menu').append(button('No volver a proponer',()=>open('exclude',{...t,expectedActive:activeAtRender})));}else{if(t.fixedStart==null)$('actions').append(button('Guardar avance parcial',()=>run('partial',{expectedActive:activeAtRender}),'outline secondary-action'));$('actions').append(button('Cancelar',()=>open('cancel',{...t,expectedActive:activeAtRender}),'outline secondary-action'));}
    if(t.catalogKey==='work')for(const [key,label] of [['work-walk','caminadora'],['work-ai','formación de IA']]){
      const extra=state.active.extras?.[key];if(!extra&&(!workGoalExtra(state,key,now)||!c?.work||key==='work-walk'&&!HOMES.includes(c.location)))continue;
      $('actions').append(button(extra?'Parar '+label+' · '+fmt((now-extra.started)/1000):'Empezar '+label,()=>run('workExtra',{key,operation:extra?'stop':'start',expectedStarted:extra?.started,expectedActive:activeAtRender}),'outline secondary-action'));
    }
    if(t.catalogKey!=='work'){
      const choices=simultaneousChoices(state,now);
      for(const x of choices.filter(x=>x.started!=null))$('actions').append(button('Parar · '+x.name+' · '+fmt((now-x.started)/1000),()=>run('activityExtra',{key:x.key,operation:'stop',expectedStarted:x.started,expectedActive:activeAtRender}),'outline secondary-action'));
      if(choices.some(x=>x.started==null))$('actions').append(button('Combinar con…',()=>open('chooseExtra'),'outline secondary-action'));
    }
    timer();
  }else if(currentStep){
    const period=anchorKey(t.catalogKey)==='nightcare'?'night':'morning',group=stepDefinition(currentStep.id).group;
    const stepAction=operation=>run('routineStep',{key:currentStep.id,operation});
    $('actions').append(button('Empezar',()=>stepAction('start')),button('Hecho',()=>stepAction('done'),'outline secondary-action'),button('Aplazar paso',()=>stepAction('defer'),'outline secondary-action'));
    $('menu').append(button('Abrir rutina',()=>open('personalRoutine',{period,group})),button('Omitir paso hoy',()=>stepAction('omit')));
    if(facial)$('actions').append(button('Omitir paso',()=>stepAction('omit'),'outline secondary-action'));
  }else if(t&&isRoutineAnchor(t.catalogKey)&&blockSteps(state,t.catalogKey,now).some(d=>d.applicable&&d.automatic&&['pending','deferred'].includes(d.status))){
    const period=anchorKey(t.catalogKey)==='nightcare'?'night':'morning';
    $('actions').append(button('Abrir rutina',()=>open('personalRoutine',{period,group:anchorKey(t.catalogKey)==='care'?'dress':period==='night'?'close':'wake'})));
  }else if(t?.goalId){
    $('actions').append(button('Registrar progreso',()=>open('goalRecord',{id:t.goalId})),button('Aplazar',()=>run('goalReminder',{id:t.goalId,defer:true}),'outline secondary-action'));
    $('menu').append(button('Omitir hoy',()=>run('goalReminder',{id:t.goalId})));
  }else if(t){
    $('actions').append(button('Empezar',()=>t.fixedStart!=null?run('start',{id:t.id,plannedSeconds:shown.planned||shown.seconds}):requestCurrentAdvance(t)),button('Hecho',()=>t.catalogKey==='work'?open('recordWork',t):(['english','work'].includes(t.sport)||durationGoal(state,t.catalogKey,now))?open('recordDuration',t):run('done',{id:t.id,...($('activity-title').textContent.endsWith(' y lavar el pelo')?{includeHair:true}:{})}),'outline secondary-action'));
    if(t.catalogKey==='plants:valladolid'&&!state.tasks.some(x=>['plant-soak:valladolid','plant-drain:valladolid'].includes(x.catalogKey))&&!physicalPhases(state,now).some(x=>x.key==='plant-drain:valladolid'))$('menu').append(button('Preparar riego por inmersión',()=>run('plantSoak')));
    if(['shower','gym-late-shower','pole-before-shower'].includes(t.catalogKey)&&HOMES.includes(c?.location)){if(!state.tasks.some(x=>x.catalogKey==='hair-wash'&&x.date<=day(now)))$('menu').append(button('Incluir lavado del pelo',()=>run('hairToday',{key:'hair-wash'})));if(!state.tasks.some(x=>x.catalogKey==='hair-mask'&&x.date<=day(now)))$('menu').append(button('Preparar mascarilla hoy',()=>run('hairToday',{key:'hair-mask'})));}
    if(t.fixedStart!=null)$('menu').append(button('Editar compromiso',()=>open('plan',t)),button('Cancelar compromiso',()=>open('removePlan',t)));
    else if(definition(t.catalogKey)?.homeKind){$('actions').append(button('Aplazar',()=>open('homeDefer',t),'outline secondary-action'));$('menu').append(button('Hecho en parte',()=>run('partial',{id:t.id})),button('Pasar a mañana',()=>run('tomorrow',{id:t.id})),button('Otra propuesta · omitir hoy',()=>run('omit',{id:t.id})),button('No volver a proponer',()=>open('exclude',t)),button('Editar',()=>open('edit',t)));}
    else {$('actions').append(button('Aplazar',()=>run('defer',{id:t.id}),'outline secondary-action'));$('menu').append(...(!canPostponeTomorrow(t)?[]:[button('Pasar a mañana',()=>run('tomorrow',{id:t.id}))]),button('Otra propuesta · omitir hoy',()=>run('omit',{id:t.id})),button('No volver a proponer',()=>open('exclude',t)),button('Editar',()=>open('edit',t)));}
    if(kind(t)==='goal'){const priority=state.preferences?.goals?.[t.catalogKey]==='priority';$('menu').append(button(priority?'Quitar prioridad al objetivo':'Priorizar objetivo',()=>run('goalPreference',{key:t.catalogKey,value:priority?'normal':'priority'})));}
    if(definition(t.catalogKey)?.hobby){const favorite=state.preferences?.hobbies?.[t.catalogKey]==='favorite';$('menu').append(button(favorite?'Quitar de favoritas':'Marcar como favorita',()=>run('hobbyPreference',{key:t.catalogKey,value:favorite?'normal':'favorite'})));}
  }else if(closed)$('actions').append(button('Reabrir día',()=>run('reopen'),'outline'));
  else if(!c)$('actions').append(button('Configurar día',()=>open('context')));
  else if(now>=sleepEnd(state,now))$('actions').append(button('Cerrar día',()=>open('closeDay')));
  if(t&&!active&&!closed&&!sleep&&currentStep?.id!=='am-bathroom'&&minute(now)>=360&&minute(now)<780&&bathroomPending(state,now))$('menu').append(button('Ir al baño ahora',()=>run('routineStep',{key:'am-bathroom',operation:'start'})));
  if((night||t?.catalogKey==='nightcare'||c&&minute(now)>=1260)&&!closed&&!sleep){const bed=button('Acostarme',()=>bedRequest(),'outline');bed.disabled=blocked||active;$('actions').append(bed);}
  if(!active&&!closed&&c&&t?.fixedStart==null){const rest=button('Descansar',()=>open('restChoice'),'outline');if(t&&!sleep)$('menu').append(rest);else $('actions').append(rest);}
  const errand=x=>!!x&&(x.foodAction?.kind==='shop'||/^(shopping|trash):/.test(x.catalogKey??''));
  const hd=definition(t?.catalogKey);const group=hd?.homeKind||errand(t)?forecast.slice(Math.max(0,forecast.indexOf(shown))+1).find(x=>x.start>=shown.end):null;
  const gd=definition(group?.task.catalogKey);
  $('home-block').hidden=!(group&&group.start===shown.end&&(hd?.homeKind&&gd?.homeKind&&(gd.homeGroup===hd.homeGroup||gd.room===hd.room)||errand(t)&&errand(group.task)&&t.location===group.task.location));
  $('home-block').textContent=$('home-block').hidden?'':(errand(t)&&errand(group.task)?'En la misma salida: ':'En el mismo bloque: ')+group.task.name;
  const upcoming=forecast.filter(x=>x!==shown),next=upcoming.slice(0,2);
  const choices=!active&&!closed?startChoices(state,now,forecast):[];
  if(!active&&!closed&&c&&t?.fixedStart==null){
    const first=next[0];
    const advance=first&&rowChoice(first,choices);
    const choose=()=>open('chooseActivity',t?{skipKey:currentStep?.id,skipId:t.routineAnchorId??t.id}:null);
    if(!t||sleep){
      if(advance)$('actions').replaceChildren(button('Adelantar · '+advance.name,()=>requestAdvance(first,advance)),...$('actions').children);
      if(choices.some(x=>x!==advance)||state.tasks.some(x=>x.date<=day(now)&&x.fixedStart==null&&realPending(x)&&!choices.some(c=>c.id===x.id)))$('actions').append(button('Elegir actividad',choose,'outline secondary-action'));
    }else if(choices.some(x=>x.key?x.key!==currentStep?.id:x.id!==t.id)||state.tasks.some(x=>x.date<=day(now)&&x.fixedStart==null&&x.id!==(t.routineAnchorId??t.id)&&realPending(x)))$('actions').append(button('Elegir otra actividad',choose,'outline secondary-action'));
  }
  // Keep the existing action callbacks and enable visual compactness by role.
  for(const b of $('actions').children){
    const label=b.textContent;
    if(['Empezar','Hecho','Aplazar','Aplazar paso'].includes(label)&&!active)b.classList.add('compact-action');
    if(label.startsWith('Elegir')||label==='Omitir paso'||label.startsWith('Combinar'))b.classList.add('wide-action');
    if(label.startsWith('Parar '))b.classList.add('extra-clock');
    if(label==='Cancelar')b.classList.add('danger-action');
  }
  $('actions').classList.toggle('compact-actions',!active&&!!t&&!sleep&&!t.goalId);
  if(!$('menu').children.length){$('more').hidden=true;$('menu').hidden=true;}
  $('next').replaceChildren(...next.map(x=>advanceButton(decoratedRow(x,(x.task.fixedStart==null?'≈ ':'')+time(x.task.fixedStart??x.start)+(x.task.catalogKey==='sleep'?' · opcional':' · '+duration(x.seconds))+(x.task.provisional?' · provisional':''),'li'),rowChoice(x,choices),x)));
  if(!next.length)$('next').append(item('Sin próximas actividades','','li'));
  const openPeriods=new Map([...($('full-plan').querySelectorAll?.('details')??[])].map(d=>[d.getAttribute('data-period'),d.open]));
  $('full-plan').replaceChildren();
  for(const [period,label,from,to] of [['morning','Mañana',0,840],['afternoon','Tarde',840,1260],['night','Noche',1260,1440]]){
    const entries=forecast.filter(x=>minute(x.start)>=from&&minute(x.start)<to);if(!entries.length)continue;
    const li=document.createElement('li'),details=document.createElement('details'),head=document.createElement('summary'),list=document.createElement('ul');
    details.setAttribute('data-period',period);details.open=openPeriods.get(period)??true;head.textContent=label;list.className='timeline';
    let eventGroup=null,eventList=null;
    for(const x of entries){
      const row=advanceButton(decoratedRow(x,(x===shown?'Ahora · ':x.task.fixedStart!=null?'Fijo · '+time(x.task.fixedStart)+' · ':'≈ '+time(x.start)+' · ')+duration(x.seconds)+(x.task.provisional?' · provisional':'')),rowChoice(x,choices),x);
      if(x.task.eventStep&&!['out','back'].includes(x.task.eventStep)){
        if(eventGroup!==x.task.planPrepFor){eventGroup=x.task.planPrepFor;const holder=document.createElement('li'),group=document.createElement('details'),title=document.createElement('summary');title.textContent='Preparación '+(x.task.eventMode==='strong'?'fuerte':'normal')+' · '+(state.tasks.find(t=>t.id===eventGroup)?.name??'Evento');group.open=true;eventList=document.createElement('ul');eventList.className='timeline';group.append(title,eventList);holder.append(group);list.append(holder);}eventList.append(row);
      }else{eventGroup=null;eventList=null;list.append(row);}
    }
    details.append(head,list);li.append(details);$('full-plan').append(li);
  }
  if(!forecast.length)$('full-plan').append(item('Sin actividades previstas','','li'));
  const nightPrompt=$('night-prompt');
  nightPrompt.hidden=!night||active||closed||!c||sleep;
  nightPrompt.textContent=tomorrowContext(state,now)?'Cerrar día':'Preparar mañana';
  const unplaced=closed?[]:unplacedToday(state,now,forecast);
  const pendingMeals=unplaced.filter(x=>MEALS.some(m=>m.key===x.catalogKey)||x.catalogKey==='prebreakfast'&&minute(now)<720);
  $('meal-conflict').hidden=!pendingMeals.length||closed;
  if(pendingMeals.length){
    $('meal-conflict-text').textContent=pendingMeals.length?'Comidas pendientes fuera del plan: '+pendingMeals.map(x=>x.name).join(', ')+'.':'Revisa el horario de las comidas.';
    $('meal-choice').textContent='Revisar comidas';$('meal-choice').onclick=()=>open('mealChoice');
  }
  $('warnings').textContent=notices(state,now,forecast,unplaced).filter(x=>!x.startsWith('Comidas pendientes fuera del plan:')).join(' ');
  const overdue=overdueCommitments(state,now);
  const review=$('resolve-warnings');review.hidden=!overdue.length||nav.current()!=='today';review.textContent='Revisar compromisos vencidos ('+overdue.length+')';
  const workAction=$('work-warning-action'),workTask=state.tasks.find(x=>x.catalogKey==='work'&&x.date<=day(now));
  workAction.hidden=!workActionNeeded(state,now)||forecast.some(r=>r.task.catalogKey==='work')||nav.current()!=='today';
  workAction.textContent=workTask?'Revisar trabajo pendiente':'Recuperar propuesta de trabajo';

  const openPhases=physicalPhases(state,now);$('physical-phases').hidden=!openPhases.length;$('physical-phases').textContent='Fases iniciadas ('+openPhases.length+')';$('physical-phases').disabled=blocked;
  const unplacedTraining=trainingWithoutSlot(state,now,forecast),gymAlternatives=$('gym-alternatives');
  gymAlternatives.hidden=!unplacedTraining;
  gymAlternatives.replaceChildren(...(unplacedTraining?[button('Revisar el día',()=>open('context'),'outline small'),...(canMoveTraining(state,unplacedTraining,now)?[button('Pasar entreno a mañana',()=>run('tomorrow',{id:unplacedTraining.id}),'outline small')]:[])]:[]));
  const scheduledIds=new Set(forecast.map(x=>x.task.routineAnchorId??x.task.id));
  const unplacedIds=new Set(unplaced.map(x=>x.id));
  const critical=unplaced.filter(x=>{const d=definition(x.catalogKey);return !x.eventOptional&&(realPending(x)||d?.priority==='basic'||d?.category==='pets'||x.catalogKey==='work'||x.catalogKey==='training');});
  $('unplaced-today').hidden=!critical.length;
  $('unplaced-summary').textContent=critical.length+' actividades pendientes fuera del plan';
  const others=state.tasks.filter(x=>x.date<=day(now,1)&&(x.fixedStart!=null||x.id!==state.active?.id&&x.id!==(t?.routineAnchorId??t?.id)));
  const commitments=others.filter(x=>x.fixedStart!=null).sort((a,b)=>a.fixedStart-b.fixedStart);
  const remaining=others.filter(x=>x.fixedStart==null);
  const isPending=x=>!x.reviewedOnly&&!(x.date<=day(now)&&x.requires==='train'&&!c?.train&&!compatible(state,x,now))&&(realPending(x)||x.date<=day(now)&&compatible(state,{...x,voluntary:true},now));
  const meetingSeconds=forecast.filter(r=>r.task.sport==='work').reduce((n,r)=>n+r.seconds,0);
  const pending=remaining.filter(x=>!x.eventOptional&&isPending(x)&&(!scheduledIds.has(x.id)||unplacedIds.has(x.id))&&!(x.catalogKey==='work'&&x.date<=day(now)&&meetingSeconds>=x.seconds));
  $('commitments').replaceChildren();$('pending').replaceChildren();
  for(const x of commitments){
    const row=item(x.name,(day(x.fixedStart)===day(now)?'Hoy':day(x.fixedStart)===day(now,1)?'Mañana':day(x.fixedStart))+' · '+time(x.fixedStart)+'–'+time(x.fixedEnd)+(x.fixedEnd<=now?' · Sin confirmar':''));
    const actions=document.createElement('div');actions.className='mini-actions';
    if(x.fixedEnd<=now&&x.id!==state.active?.id){
      actions.append(button('Realizado',()=>open('confirmPlan',x),'outline small'),button('No realizado',()=>run('confirmPlan',{id:x.id,completed:false}),'outline small'));
      const pendingRow=item(x.name,day(x.fixedStart)+' · '+time(x.fixedStart)+'–'+time(x.fixedEnd)+' · Sin confirmar');
      pendingRow.classList.add('plan-row');pendingRow.append(button('Realizado',()=>open('confirmPlan',x),'outline small'),button('No realizado',()=>run('confirmPlan',{id:x.id,completed:false}),'outline small'));$('pending').append(pendingRow);
    }else{
      if(x.id!==state.active?.id&&[day(now),day(now,1)].includes(day(x.fixedStart)))actions.append(button('Editar',()=>open('plan',x),'outline small'));
      if(x.id!==state.active?.id)actions.append(button('Quitar',()=>open('removePlan',x),'outline small'));
      if(x.fixedStart<=now&&!active)actions.append(button('Hecho',()=>['english','work'].includes(x.sport)?open('recordDuration',x):run('done',{id:x.id}),'outline small'));
    }
    row.append(actions);row.classList.add('plan-row');$('commitments').append(row);
  }
  for(const x of pending){
    const choice=choices.find(c=>c.id===x.id);
    const label=x.date>day(now)?'Mañana':isRoutineAnchor(x.catalogKey)?'Pasos pendientes':!choice&&!active?startBlockReason(state,x,now,forecast):x.deferred&&x.ready>now?'Aplazada hasta las '+time(x.ready):x.rotationAfter!=null&&!rotationReady(state,x,now)?'Aplazada · tras otras actividades':x.repeat&&definition(x.catalogKey)?.hobby&&!leisureGoalPending(state,x.catalogKey,now)?'Repetir voluntariamente':choice?'Sin hueco estimado · disponible ahora':!compatible(state,{...x,ignoreTime:true},now)?'No disponible en este contexto':'Pendiente de hueco';
    const row=item(x.name,label);
    if(isRoutineAnchor(x.catalogKey)&&x.date<=day(now)){row.classList.add('plan-row');row.append(button('Abrir rutina',()=>open('personalRoutine',{period:anchorKey(x.catalogKey)==='nightcare'?'night':'morning'}),'outline small'));}
    else{advanceButton(row,choice,{task:x});if(!active&&!closed&&x.date<=day(now)&&compatible(state,{...x,ignoreTime:true},now)&&(definition(x.catalogKey)?.window||definition(x.catalogKey)?.prepFor||x.eventStep||['prep-breakfast','hair-wash','hair-mask'].includes(x.catalogKey))){const controls=row.querySelector('.mini-actions');if(controls)controls.append(button('Aplazar',()=>run('defer',{id:x.id}),'outline small'),button('Omitir hoy',()=>run('omit',{id:x.id}),'outline small'));}}
    $('pending').append(row);
  }
  if(!commitments.length)$('commitments').append(item('Sin compromisos',''));
  if(!pending.length&&!overdue.length)$('pending').append(item('Sin pendientes reales',''));
  const historyContext=day(now)+':'+active+':'+closed;if(lastHistory!==state.history||lastExcluded!==state.excluded||lastHistoryContext!==historyContext){lastHistory=state.history;lastExcluded=state.excluded;lastHistoryContext=historyContext;
  const realToday=state.history.filter(x=>day(x.at)===day(now)&&['done','partial'].includes(x.status)&&!['routine-resolved','reassess'].includes(x.reason));
  $('done-today').replaceChildren(...realToday.slice().reverse().map(x=>item(x.name,time(x.at)+' · '+(x.status==='partial'?'Parcial':'Hecho'))));
  if(!realToday.length)$('done-today').append(item('Aún no hay actividades realizadas hoy',''));
  const histTitle=document.createElement('h2');histTitle.textContent='Historial reciente';$('history').replaceChildren(histTitle);
  for(const [location,label] of [['','General / sin ubicación'],...HOMES.map(l=>[l,LOCATIONS[l]]),['other','Otra ubicación']]){
    const all=state.history.filter(x=>(x.location||'')===location&&x.reason!=='reassess');
    const limit=historyLimits[location]||10,records=all.slice(-limit).reverse();
    if(!records.length)continue;
    const h=document.createElement('h2');h.textContent=label;$('history').append(h,...records.map(x=>{
      const status=x.reason==='routine-resolved'?'Bloque resuelto':({done:'Hecha',deferred:'Aplazada',partial:'Parcial',reviewed:'Revisada · no hacía falta',cancelled:'Cancelada',missed:'Sin confirmar',dayEnded:'Fin de día'})[x.status]||x.status;
      const row=item(x.name,status+' · '+(day(x.at)===day(now)?'Hoy':day(x.at))+' '+time(x.at));
      if(x.status==='done'&&x.reason!=='routine-resolved'){
        const controls=document.createElement('div');controls.className='mini-actions';
        controls.append(button('Deshacer registro',()=>run('undoCompletion',{id:x.id,at:x.at,record:x}),'outline small'));row.append(controls);
      }
      return row;
    }));
    if(all.length>limit)$('history').append(button('Ver más historial',()=>{historyLimits[location]=limit+20;lastHistory=null;render()},'outline small'));
  }
  if(!state.history.length)$('history').append(item('Aún no hay registros',''));
  if(state.excluded.length){const h=document.createElement('h2');h.textContent='Excluidas';$('history').append(h,...state.excluded.filter(n=>!n.startsWith('catalog:')).map(n=>item(n,'')));}
  }
  $('prepare-tomorrow').textContent=tomorrowContext(state,now)?'Mañana · preparado':'Preparar mañana';

  if(nav.current()==='space')renderSpace();
  goalsUI?.render();foodUI?.hero(t,now);foodUI?.render();economyUI?.render();
  for(const id of ['add','add-task','add-trip','record','settings','end-day','prepare-tomorrow','night-prompt'])$(id).disabled=blocked;
  renderedAt=now;renderedState=state;
  if(focusParent&&!focused.isConnected&&!$('dialog').open){
    const target=[...focusParent.querySelectorAll('button,summary')].find(x=>x.textContent===focusLabel&&!x.disabled&&(!focused.dataset?.advance||x.dataset.advance===focused.dataset.advance));
    if(target)target.focus({preventScroll:true});else if(nav.current()==='today')$('activity-title').focus?.({preventScroll:true});else if(nav.current()==='plan')$('tab-'+($('panel-pending').hidden?'plan':'pending')).focus?.({preventScroll:true});
  }
}
function field(name,type,value='',max){
  const label=document.createElement('label');label.textContent=name;const input=document.createElement('input');input.type=type;input.value=value;input.required=true;input.setAttribute('aria-label',name);
  if(type==='number'){input.min='1';input.max=String(max);input.step='1'}else if(type==='text')input.maxLength=120;
  label.append(input);$('fields').append(label);return input;
}
function selectField(name,options,value=''){
  const label=document.createElement('label');label.textContent=name;const input=document.createElement('select');input.required=true;input.setAttribute('aria-label',name);
  for(const [key,text] of options){const option=document.createElement('option');option.value=key;option.textContent=text;input.append(option)}
  input.value=value;label.append(input);$('fields').append(label);return input;
}
function textField(text){const p=document.createElement('p');p.textContent=text;$('fields').append(p)}
function homeRatingFields(panel,loc,ratings,rooms){
  panel.replaceChildren();
  if(!HOME_ROOMS[loc])return;
  const intro=document.createElement('p');intro.textContent='Valora solo las estancias que quieras. Se conserva la última valoración.';panel.append(intro);
  for(const [room,label] of Object.entries(HOME_ROOMS[loc])){
    if(rooms&&!rooms.includes(room))continue;
    const field=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=label;field.append(legend);field.className='home-rating';
    const current=state.homeRatings?.[loc]?.[room];
    if(current){const small=document.createElement('small');small.textContent='Última: '+({green:'Bien',yellow:'Regular',red:'Necesita atención'}[current.value])+' · '+current.date;field.append(small);}
    const row=document.createElement('div');row.className='home-rating-options';
    for(const [value,name] of [['green','Bien'],['yellow','Regular'],['red','Mal']]){
      const b=button(name,()=>{ratings[room]=value;for(const x of row.children)x.setAttribute('aria-pressed',String(x===b));},'outline small');b.setAttribute('aria-pressed','false');b.dataset.rating=value;row.append(b);
    }field.append(row);panel.append(field);
  }
}
function open(action,target){
  if(blocked||$('dialog').open)return;
  nav.closeMenus();
  mode=action;dialogDay=day();dialogBase=JSON.stringify(state);$('dialog-error').textContent='';const t=target||shown?.task;$('fields').replaceChildren();$('dialog-actions').replaceChildren();
  $('dialog-title').textContent=({routineChooser:'Rutinas',chooseExtra:'Combinar actividades',chooseActivity:'Empezar otra actividad',choosePending:'Elegir actividad pendiente de hoy',advanceReview:'Adelantar a ahora',restChoice:'Descansar',personalRoutine:target?.period==='night'?'Rutina de noche':'Rutina de mañana',personalRoutineSettings:'Frecuencia de rutinas',context:'Tu día',homeRating:'Estado de las estancias',homeDefer:'Aplazar actividad',addTask:'Tarea pendiente',plan:'Compromiso con horario fijo',edit:'Editar actividad',record:'Ya he hecho…',physicalPhases:'Fases iniciadas',recordWork:'Registrar trabajo realizado',recordDuration:'Registrar tiempo realizado',overduePlans:'Compromisos sin confirmar',confirmPlan:'Confirmar compromiso',settings:'Preferencias del día',routineSettings:'Entrenamiento y comidas',hairSettings:'Cuidado del pelo',catalogSettings:'Disponibilidad de actividades',mealChoice:'Organizar las comidas',cancel:'¿Qué hacemos con esta actividad?',exclude:'Excluir de futuras propuestas',removePlan:'Quitar compromiso',closeDay:'Cerrar día',bedtimeInvite:'¿Preparamos mañana?',tomorrow:'Preparar mañana',tomorrowSummary:'Mañana',tomorrowExtra:'Actividad adicional de mañana',preparation:'Preparativo de hoy'})[action];
  const finish=(a,d)=>{if(run(a,d))$('dialog').close()};
  const save=(label,fn)=>{const b=button(label,()=>{if($('form').reportValidity())fn()});$('dialog-actions').append(b);$('form').onsubmit=e=>{e.preventDefault();b.click()};return b};
  $('form').onsubmit=e=>e.preventDefault();
  const navigate=(a,t)=>{$('dialog').close();open(a,t)};
  const tomorrowDate=day(Date.now(),1);
  if(['goalEdit','goalRecord','goalCorrect'].includes(action)){
    const g=state.goalData?.goals?.[target?.id];if(!g)return;
    $('dialog-title').textContent=action==='goalEdit'?'Editar objetivo':action==='goalRecord'?'Registrar progreso':'Corregir progreso';
    textField(g.name);
    if(action==='goalEdit'){
      const name=field('Nombre','text',g.name),area=selectField('Área',Object.entries(AREAS),g.area),status=selectField('Estado',Object.entries(STATUSES),g.status),priority=selectField('Importancia',[['1','Normal'],['2','Alta'],['3','Muy alta']],String(g.priority)),deadline=field('Fecha límite','date',g.deadline??'');deadline.required=false;
      const quantity=['milestone','group','pending','criterion'].includes(g.metric)?null:field('Meta','number',g.target,1e9);if(quantity){quantity.min=g.metric==='value'&&g.direction==='down'?'0':'0.000001';quantity.step='any';}
      const reminder=manualGoal(g)?field('Recordatorio cada X días (0 desactiva)','number',g.reminderDays,365):null;if(reminder)reminder.min='0';
      save('Guardar objetivo',()=>finish(action,{id:g.id,name:name.value,area:area.value,status:status.value,priority:Number(priority.value),deadline:deadline.value||null,...(quantity?{target:Number(quantity.value)}:{}),...(reminder?{reminderDays:Number(reminder.value)}:{})}));
    }else{
      const month=g.metric==='months'&&action==='goalRecord'?selectField('Mes finalizado',goalMonths(g,Date.now()).map(x=>[x,x])):null;
      if(month&&!month.options.length)textField('Aún no hay un mes finalizado para registrar.');
      const amount=['milestone','months'].includes(g.metric)?selectField('Cantidad',[['1',g.metric==='months'?'Saldo positivo':'Conseguido'],['0',g.metric==='months'?'Saldo no positivo':'No conseguido']],String(target.quantity??1)):field('Cantidad','number',target.quantity??'',1e9);
      if(!['milestone','months'].includes(g.metric)){amount.min='0';amount.step='any';}
      save('Guardar progreso',()=>finish(action,{id:g.id,quantity:Number(amount.value),record:target.record,...(month?{month:month.value}:{})}));
      if(action==='goalCorrect')$('dialog-actions').append(button(target.automatic?'Restaurar valor automático':'Anular registro',()=>finish(action,{id:g.id,record:target.record,remove:true}),'outline'));
    }
  }else if(action==='chooseExtra'){
    const options=simultaneousChoices(state).filter(x=>x.started==null),expectedActive=state.active;
    if(options.length){const selected=selectField('Actividad compatible',options.map(x=>[x.key,x.name]),options[0].key);save('Empezar también',()=>finish('activityExtra',{key:selected.value,operation:'start',expectedActive}));}
    else textField('No hay combinaciones disponibles ahora.');
  }else if(action==='restChoice'){
    const minutes=field('Duración (minutos)','number',15,120);minutes.min='1';
    save('Empezar descanso',()=>finish('chooseRest',{minutes:Number(minutes.value)}));
  }else if(action==='advanceReview'){
    const now=Date.now(),rows=schedule(state,now),choices=startChoices(state,now,rows);
    const task=target.task,real=state.tasks.find(x=>x.id===(task.routineAnchorId??task.id));
    const choice=target.choice??rowChoice(target,choices);
    textField(choice?.name??task.name);
    if(choice&&!target.reason){
      if(real?.catalogKey==='work')textField('Bloque previsto: '+duration(choice.seconds));
      const reviewed=target.reviewedMeals??[];
      const reviewedIds=new Set(reviewed.map(m=>m.id));
      const remaining=impact=>impact?{...impact,mealTasks:impact.mealTasks.filter(m=>!reviewedIds.has(m.id)),meals:[...new Set(impact.mealTasks.filter(m=>!reviewedIds.has(m.id)).map(m=>m.name))]}:null;
      const impact=remaining(target.impact);
      for(const meal of reviewed)textField(meal.name+(meal.action==='omit'?' · Omitida hoy.':' · Aplazada; sigue pendiente.'));
      if(impact?.meals.length)textField('El plan automático dejaría sin hueco: '+impact.meals.join(', ')+'. Siguen pendientes; tú decides si las haces después o las omites.');
      if(impact?.training)textField('El entrenamiento podría quedarse sin hueco en la previsión. No se cancela automáticamente.');
      if(impact?.workMinutes)textField('La previsión laboral perdería '+impact.workMinutes+' min. El objetivo no cambia.');
      save(impact||reviewed.length?'Empezar y mantener pendientes':'Empezar ahora',()=>{
        const data=choice;
        try{
          const at=Date.now(),fresh=previewAdvance(state,data,at),warning=remaining(fresh);
          const displayedIds=new Set(impact?.mealTasks.map(m=>m.id)??[]);
          if(warning.mealTasks.some(m=>!displayedIds.has(m.id))||warning.training&&!impact?.training){
            navigate('advanceReview',{task,choice:data,impact:fresh,reviewedMeals:reviewed});return;
          }
          if(run('startNow',data)){$('dialog').close();nav.show('today');}
        }catch(e){$('dialog-error').textContent=e.message;}
      });
      if(impact?.mealTasks)for(const meal of impact.mealTasks.filter(x=>state.tasks.some(t=>t.id===x.id)))for(const [action,label] of [['defer','Aplazar'],['omit','Omitir hoy']])$('fields').append(button(label+': '+meal.name,()=>{
        const data={id:meal.id,...(action==='defer'?{minutes:Math.max(5,Math.ceil(choice.seconds/60))}:{})};
        if(!run(action,data))return;
        const reviewedMeals=[...reviewed,{...meal,action}];
        try{const fresh=previewAdvance(state,choice,Date.now());navigate('advanceReview',{task,choice,impact:fresh,reviewedMeals});}
        catch(e){navigate('advanceReview',{task,choice,reason:e.message});}
      },'outline small'));
    }else{
      textField(target.reason??(target.routineSteps?.length?routineStartBlockReason(state,real,target.routineSteps[0].id,now,rows):startBlockReason(state,real??task,now,rows)));
      const prerequisite=definition(task.catalogKey)?.after;
      const prior=prerequisite&&state.tasks.find(x=>x.catalogKey===prerequisite&&x.date<=day(now));
      const priorChoice=prior&&choices.find(x=>x.id===prior.id);
      if(priorChoice)$('dialog-actions').append(button('Empezar: '+prior.name,()=>{$('dialog').close();requestAdvance({task:prior},priorChoice);},'outline'));
      if(target.routineSteps?.length)$('dialog-actions').append(button('Abrir rutina',()=>navigate('personalRoutine',{period:anchorKey(task.catalogKey)==='nightcare'?'night':'morning',group:stepDefinition(target.routineSteps[0].id)?.group}),'outline'));
    }
    $('dialog-actions').append(button('Elegir otra actividad',()=>navigate('choosePending',{}),'outline'));
  }else if(action==='chooseActivity'||action==='choosePending'){
    const now=Date.now(),rows=schedule(state,now);
    const choices=startChoices(state,now,rows).filter(x=>x.key?x.key!==target?.skipKey:x.id!==target?.skipId);
    if(action==='chooseActivity')$('fields').append(button('Elegir actividad pendiente de hoy',()=>navigate('choosePending',target),'outline'));
    else textField('Elige una actividad pendiente. El horario es orientativo; se respetan los compromisos y requisitos reales.');
    if(!choices.length)textField('No hay actividades que puedas iniciar ahora.');
    else{
      const search=field('Buscar actividad','search');search.required=false;search.placeholder='Escribe el nombre…';search.autocomplete='off';
      const options=choices.map(x=>[String(x.key??x.id),x.name+' · '+duration(x.seconds)+(state.tasks.find(t=>t.id===x.id)?.reviewedOnly?' · revisada, opcional':'')+(x.sleepWarning?' · supera hora recomendada de dormir':'')]);
      const selected=selectField('Actividad',options,options[0][0]);
      const status=document.createElement('p');status.className='muted';status.setAttribute('role','status');status.hidden=true;$('fields').append(status);
      const summary=action==='choosePending'?document.createElement('p'):null;
      const update=()=>{if(summary){summary.textContent=selected.selectedOptions[0]?.textContent??'';summary.hidden=!selected.value;}};
      if(summary){summary.className='selected-pending';selected.addEventListener('change',update);update();$('fields').append(summary);}
      const start=save('Empezar ahora',()=>{const choice=choices.find(x=>String(x.key??x.id)===selected.value);if(choice){const real=state.tasks.find(t=>t.id===choice.id)??state.tasks.find(t=>isRoutineAnchor(t.catalogKey)&&blockSteps(state,t.catalogKey,now).some(d=>d.id===choice.key));const target={task:real??{id:choice.id,name:choice.name},...(choice.key?{routineSteps:[{id:choice.key}]}:{})};$('dialog').close();requestAdvance(target,choice);}});
      const normalize=x=>x.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es');
      const indexed=options.map(([id,label],i)=>({id,label,name:normalize(choices[i].name)}));
      search.addEventListener('input',()=>{
        const terms=normalize(search.value).trim().split(/\s+/).filter(Boolean),previous=selected.value;
        const matches=indexed.filter(x=>terms.every(term=>x.name.includes(term)));
        selected.replaceChildren(...matches.map(x=>new Option(x.label,x.id)));
        if(matches.some(x=>x.id===previous))selected.value=previous;
        selected.disabled=!matches.length;start.disabled=!matches.length||blocked;
        status.hidden=matches.length>0;status.textContent=matches.length?'':'No hay actividades que coincidan.';
        update();
      });
    }
    if(action==='choosePending'){
      const availableIds=new Set(choices.filter(x=>x.id!=null).map(x=>x.id));
      const unavailable=state.tasks.filter(t=>t.date<=day(now)&&t.fixedStart==null&&t.id!==target?.skipId&&!availableIds.has(t.id)&&!isRoutineAnchor(t.catalogKey)&&(realPending(t)||t.prepareFor||t.catalogKey==='work'&&context(state,now)?.work||definition(t.catalogKey)?.category==='pets'&&definition(t.catalogKey)?.dailyOnly&&compatible(state,t,now)||compatible(state,{...t,voluntary:true},now)||rows.some(r=>r.task.id===t.id)||context(state,now)?.train&&['gym-prepare','gym-out','training','gym-back','prebreakfast'].includes(t.catalogKey)));
      const blockedSteps=[];const keys=new Set(choices.map(x=>x.key));for(const t of state.tasks.filter(x=>x.date<=day(now)&&isRoutineAnchor(x.catalogKey)&&compatible(state,{...x,voluntary:true},now)))for(const d of blockSteps(state,t.catalogKey,now)){if(d.applicable&&(d.automatic||d.manualDue)&&['pending','deferred'].includes(d.status)&&d.id!==target?.skipKey&&!keys.has(d.id))blockedSteps.push({task:t,step:d});}
      if(unavailable.length||blockedSteps.length){const details=document.createElement('details'),head=document.createElement('summary');head.textContent='No disponibles ahora ('+(unavailable.length+blockedSteps.length)+')';details.className='blocked-choices';details.append(head);for(const t of unavailable){const row=item(t.name,startBlockReason(state,t,now,rows));row.classList.add('blocked-choice');details.append(row);}for(const {task,step} of blockedSteps){const row=item(step.name,routineStartBlockReason(state,task,step.id,now,rows));row.classList.add('blocked-choice');details.append(row);}$('fields').append(details);}
    }
  }else if(action==='routineChooser'){
    $('fields').append(button('Rutina de mañana',()=>navigate('personalRoutine',{period:'morning',group:'wake'}),'outline'),button('Rutina de noche',()=>navigate('personalRoutine',{period:'night',group:'close'}),'outline'));
  }else if(action==='personalRoutine'){
    const now=Date.now(),availableNow=startChoices(state,now,forecast),period=target?.period||'morning',night=period==='night',groups=routineGroups(state,now).filter(g=>night?['close','night'].includes(g.group):['wake','dress'].includes(g.group));
    const label={wake:'Al despertar y café',dress:'Ducha y cuidado personal',close:'Cierre del día',night:'Autocuidado nocturno'};
    if(night&&minute(now)>=1080&&!state.active&&!state.closed?.[day()])$('fields').append(button('Adelantar rutina de noche',()=>{if(run('earlyNight'))navigate('personalRoutine',{period,group:'close'})},'outline small'));
    const reopen=group=>navigate('personalRoutine',{period,group});
    const actionFor=(d,operation,group)=>{if(run('routineStep',{key:d.id,operation})){if(operation==='start'){$('dialog').close();if(nav.current()!=='today')nav.show('today');}else reopen(group)}};
    for(const g of groups){
      const relevant=g.steps.filter(d=>d.applicable&&(!d.derived||d.tasks.length||d.status==='done'));
      if(!relevant.length)continue;
      const details=document.createElement('details'),head=document.createElement('summary');
      head.textContent=label[g.group]+' · '+relevant.filter(d=>d.status==='done').length+'/'+relevant.length+' hechos';details.open=(target?.group||groups[0].group)===g.group;details.append(head);
      for(const d of relevant){
        const status={done:'Hecho',omitted:'Omitido hoy',deferred:'Aplazado hasta '+time(d.ready),pending:d.automatic?'Pendiente':'Opcional', 'not-scheduled':'Según contexto'};
        const row=item(d.name,status[d.status]+(d.seconds&&d.status!=='done'?' · '+duration(d.seconds):''));row.classList.add('routine-row');
        if(d.id==='am-coffee-enjoy'){const note=document.createElement('small');note.textContent='Si te apetece: música, lectura o revisar la agenda.';row.append(note);}
        const controls=document.createElement('div');controls.className='mini-actions';
        if(!state.active&&!state.closed?.[day()]&&!['done','omitted'].includes(d.status)){
          if(d.link){
            const tasks=d.tasks.filter(t=>compatible(state,{...t,ignoreTime:true},now)).sort((a,b)=>(forecast.find(r=>r.task.id===a.id)?.start??Infinity)-(forecast.find(r=>r.task.id===b.id)?.start??Infinity));
            const chosen=d.link==='shower'?tasks.slice(0,1):tasks;
            for(const task of chosen){
              const r=forecast.find(x=>x.task.id===task.id);
              if(chosen.length>1)controls.append(item(task.name,r?time(r.start):'Pendiente'));
              const choice=availableNow.find(x=>x.id===task.id);if(choice)controls.append(button('Empezar',()=>{if(run('startNow',choice)){$('dialog').close();if(nav.current()!=='today')nav.show('today');}},'outline small'));
              if(!d.derived||state.history.some(h=>h.catalogKey===definition(task.catalogKey)?.after&&h.status==='done'))controls.append(button('Hecho',()=>{if(run('record',{key:task.catalogKey}))reopen(g.group)},'outline small'));
              if(task.ready<=now)controls.append(button('Omitir',()=>{if(run('omit',{id:task.id}))reopen(g.group)},'outline small'),button('Aplazar',()=>{if(run('defer',{id:task.id}))reopen(g.group)},'outline small'));
            }
            if(!chosen.length&&!d.derived&&d.cfg!==-1&&d.keys.length&&d.link!=='shower'&&d.link!=='pet-dry'&&d.link!=='pet-wet-night')controls.append(button('Ya hecho',()=>{if(run('record',{key:d.keys[0]}))reopen(g.group)},'outline small'));
          }else{
            const anchor=forecast.find(r=>isRoutineAnchor(r.task.catalogKey)&&anchorKey(r.task.catalogKey)===d.anchor&&(!r.task.routinePhase||r.routineSteps?.[0]?.id===d.id)&&r.start<=now&&r.end>now);
            if(availableNow.some(x=>x.key===d.id))controls.append(button('Empezar',()=>{if(run('startNow',{key:d.id})){$('dialog').close();if(nav.current()!=='today')nav.show('today');}},'outline small'));
            else if(anchor&&d.status!=='deferred'||d.id==='am-bathroom'&&minute(now)>=360&&minute(now)<780&&bathroomPending(state,now))controls.append(button('Empezar',()=>actionFor(d,'start',g.group),'outline small'));
            controls.append(button('Hecho',()=>actionFor(d,'done',g.group),'outline small'),button('Omitir',()=>actionFor(d,'omit',g.group),'outline small'));
            if(d.status!=='deferred')controls.append(button('Aplazar',()=>actionFor(d,'defer',g.group),'outline small'));
          }
        }
        row.append(controls);details.append(row);
      }
      $('fields').append(details);
    }
    $('dialog-actions').append(button('Configurar frecuencia',()=>navigate('personalRoutineSettings'),'outline'));
    if(night&&!state.active&&minute(now)>=1080)$('dialog-actions').append(button('Acostarme',()=>{ $('dialog').close();bedRequest() }));
  }else if(action==='personalRoutineSettings'){
    const c=context(state),location=selectField('Ubicación',Object.entries(LOCATIONS),c?.location||'other');
    const chosen=selectField('Paso',ALL_ROUTINE_STEPS.filter(d=>!d.derived).map(d=>[d.id,({wake:'Mañana',dress:'Cuidado mañana',close:'Cierre',night:'Cuidado noche'})[d.group]+' · '+d.name]));
    const freq=selectField('Frecuencia',[['-1','No proponer'],['0','Solo cuando haga falta / manual'],['1','Diaria'],['2','Cada 2 días'],['3','Cada 3 días'],['7','Semanal'],['14','Cada 2 semanas'],['30','Mensual']]);
    const update=()=>{const d=stepDefinition(chosen.value)||ALL_ROUTINE_STEPS[0];freq.value=String(routineConfig(state,d,location.value))};chosen.value=ALL_ROUTINE_STEPS[0].id;chosen.onchange=location.onchange=update;update();
    save('Guardar frecuencia',()=>{if(run('personalRoutinePreference',{location:location.value,key:chosen.value,frequency:freq.value}))update()});
  }else if(action==='bedtimeInvite'){
    const phases=unfinishedPhases(state,Date.now());if(phases.length){textField('Quedan fases de actividades iniciadas: '+phases.join(', ')+'.');$('fields').append(button('Revisar fases',()=>navigate('physicalPhases'),'outline small'));}
    textField('Puedes preparar el día siguiente ahora o acostarte directamente.');
    $('dialog-actions').append(button('Preparar mañana',()=>navigate('tomorrow')),button('Acostarme sin preparar',()=>finish('bedtime'),'outline'));
  }else if(action==='tomorrow'){
    const c=tomorrowContext(state),yesNo=[['','Selecciona'],['yes','Sí'],['no','No']];
    const loc=selectField('¿Dónde estarás?',[['','Selecciona'],...Object.entries(LOCATIONS)],c?.location||'');
    const work=selectField('¿Trabajarás?',yesNo,c?c.work?'yes':'no':''),train=selectField('¿Entrenarás?',trainOptions,trainValue(c));
    const wake=field('Hora de levantarme (opcional)','time',hhmm(state.preferences?.wake?.[tomorrowDate]));wake.required=false;
    if(state.preferences?.wake?.default!=null)textField('Si no indicas otra hora, se utiliza la habitual: '+hhmm(state.preferences.wake.default)+'.');
    const configured=state.preferences?.workMinutes?.[tomorrowDate];
    const workMinutes=field('Trabajo previsto mañana (minutos, opcional)','number',configured??'',720);workMinutes.min='0';workMinutes.required=false;workMinutes.placeholder=String(workGoal(state,new Date(tomorrowDate+'T12:00:00').getTime())/60);
    const updateWork=()=>{workMinutes.parentElement.hidden=!(work.value==='yes'&&(train.value==='priority'||configured!=null));};
    train.addEventListener('change',updateWork);work.addEventListener('change',updateWork);updateWork();
    save('Guardar y ver mañana',()=>{if(run('prepareTomorrow',{date:tomorrowDate,location:loc.value,work:work.value==='yes',...trainData(train.value),wake:parseTime(wake.value),...(!workMinutes.parentElement.hidden&&(workMinutes.value!==''||configured!=null)?{workMinutes:workMinutes.value===''?null:Number(workMinutes.value)}:{})}))navigate('tomorrowSummary');});
  }else if(action==='tomorrowSummary'){
    const p=previewTomorrow(state);
    if(!p.context){textField('Primero configura el contexto de mañana.');$('dialog-actions').append(button('Configurar mañana',()=>navigate('tomorrow')));}
    else{
      textField(new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:'long'}).format(new Date(p.date+'T12:00:00')));
      textField(LOCATIONS[p.context.location]+' · '+(p.context.work?'Trabajo':'Sin trabajo')+' · '+trainLabel(p.context));
      textField(p.wake==null?'Sin hora de inicio indicada; orden orientativo, sin horas estimadas para actividades flexibles.':'Inicio previsto: '+hhmm(p.wake)+' · se recalcula al abrir mañana.');
      const priorities=[...(p.context.trainPriority?['Entrenamiento prioritario']:[]),...(p.context.work?['Trabajo']:[]),...(p.context.train&&!p.context.trainPriority?['Entrenamiento']:[]),'Rutinas básicas',...(p.plans.length?['Compromisos']:[])];
      textField('Prioridades: '+priorities.join(' · '));
      if(p.workExpected)textField('Trabajo previsto: '+Math.round(p.workPlanned/60)+' min de '+duration(p.workExpected)+(p.meetingPlanned?' · '+duration(p.meetingPlanned)+' en reuniones':'')+'.');
      if(p.context.trainPriority&&p.workExpected>p.workPlanned)textField('Quedan '+Math.ceil((p.workExpected-p.workPlanned)/60)+' min de trabajo sin hueco. Tu objetivo no cambia. Puedes ajustarlo en Editar contexto.');
      if(p.trainingMissing)textField(p.context.trainPriority?'No encaja la sesión completa sin afectar a compromisos, comidas o descansos. Revisa los horarios.':'No encaja el entrenamiento completo sin desplazar trabajo viable, comidas, descansos o compromisos. Revisa los horarios.');
      if(p.plans.length)textField(p.plans.length+' compromiso'+(p.plans.length===1?'':'s')+' · desde '+time(p.plans[0].fixedStart)+'.');
      const pendingCount=p.carried.length+p.extras.length;
      if(pendingCount)textField(pendingCount+' pendiente'+(pendingCount===1?' real':'s reales')+(p.unplaced.length?' · '+p.unplaced.length+' sin hueco':'')+'.');
      const rowFor=(x,meta)=>{
        const row=item(x.name,meta),kind=x.fixedStart!=null?'plan':x.prepareFor?'preparation':x.tomorrowExtra&&x.date===p.date?'tomorrowExtra':null;
        if(kind){
          const actions=document.createElement('div');actions.className='mini-actions';
          actions.append(button('Editar',()=>navigate(kind,x),'outline small'),button('Quitar',()=>{if(run(kind==='plan'?'removePlan':'removeTomorrowItem',{id:x.id,date:p.date}))navigate('tomorrowSummary')},'outline small'));
          row.append(actions);row.classList.add('plan-row');
        }
        return row;
      };
      const fold=(title,rows)=>{if(!rows.length)return;const d=document.createElement('details'),h=document.createElement('summary');h.textContent=title;d.append(h,...rows);$('fields').append(d);};
      const prepRows=p.preparations.map(x=>rowFor(x,duration(x.seconds)+' · '+(x.prepKind==='essential'?'Necesario':'Opcional')+(x.fits?'':' · sin hueco hoy')));
      if(prepRows.length===1){const h=document.createElement('h2');h.textContent='Preparativo de hoy';$('fields').append(h,prepRows[0]);}
      else fold('Preparativos de hoy ('+prepRows.length+')',prepRows);
      const shownIds=new Set(p.rows.map(r=>r.task.id));
      const pending=[...p.plans.filter(t=>!shownIds.has(t.id)),...p.unplaced];
      fold('Pendientes reales sin encajar ('+pending.length+')',pending.map(t=>rowFor(t,t.fixedStart!=null?time(t.fixedStart)+'–'+time(t.fixedEnd)+(p.start!=null&&t.fixedStart<p.start?' · antes de tu inicio previsto':' · sin hueco'):duration(t.seconds)+' · sin hueco')));
      fold('Ver planificación completa',p.rows.map(r=>{
        const t=r.task,meta=t.fixedStart!=null?time(t.fixedStart)+'–'+time(t.fixedEnd)+(p.start!=null&&t.fixedStart<p.start?' · antes de tu inicio previsto':''):(p.wake!=null?time(r.start)+' · ':'')+(t.catalogKey==='sleep'?'Opcional':duration(r.seconds))+(t.provisional?(t.repeatAfter!=null?' · sesión adicional orientativa':' · provisional tras la fase anterior'):realPending(t)&&t.fixedStart==null?' · pendiente real':'');
        if(r.routineSteps?.length){const d=document.createElement('details'),h=document.createElement('summary');h.textContent=t.name+' · '+meta;d.append(h,...r.routineSteps.map(x=>item(x.name,duration(x.seconds))));return d;}
        return rowFor(t,meta);
      }));
      $('fields').append(button('+ Compromiso de mañana',()=>navigate('plan',{date:p.date}),'outline small'),button('+ Actividad adicional',()=>navigate('tomorrowExtra'),'outline small'));
      if(!state.closed?.[day()])$('fields').append(button('+ Preparativo',()=>navigate('preparation'),'outline small'));
      $('dialog-actions').append(button('Editar contexto',()=>navigate('tomorrow'),'outline'));
      if(nightMode(state,Date.now())&&!state.closed?.[day()])$('dialog-actions').append(button('Acostarme',()=>finish('bedtime')));
    }
  }else if(action==='tomorrowExtra'||action==='preparation'){
    const existing=target?.id!=null,prep=action==='preparation';
    const name=field('Actividad','text',existing?t.name:'');
    const minutes=field('Duración en minutos','number',existing?String(Math.ceil(t.seconds/60)):'10',1440);
    const kind=prep?selectField('Importancia',[['optional','Opcional'],['essential','Necesario']],existing?t.prepKind:'optional'):null;
    save('Guardar',()=>{if(run(prep?(existing?'editPreparation':'addPreparation'):(existing?'editTomorrowExtra':'addTomorrowExtra'),{id:existing?t.id:undefined,date:tomorrowDate,name:name.value,minutes:minutes.value,...(kind?{kind:kind.value}:{})}))navigate('tomorrowSummary')});
  }else if(action==='homeDefer'){
    $('dialog-actions').append(button('Aplazar hoy',()=>finish('defer',{id:t.id})),button('Mañana',()=>finish('tomorrow',{id:t.id}),'outline'));
  }else if(action==='homeRating'){
    const loc=context(state)?.location,ratings={};
    homeRatingFields($('fields'),loc,ratings,target?.rooms);
    save('Guardar valoración',()=>finish('homeRatings',{location:loc,ratings}));
  }else if(action==='context'){
    const c=context(state),yesNo=[['','Selecciona'],['yes','Sí'],['no','No']];
    const loc=selectField('¿Dónde estás?',[['','Selecciona'],...Object.entries(LOCATIONS)],c?.location||'');
    const work=selectField('¿Trabajas hoy?',yesNo,c?c.work?'yes':'no':''),train=selectField('¿Entrenas hoy?',trainOptions,trainValue(c));
    const ratings={},panel=document.createElement('div'),details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Valorar estado de casa (opcional)';details.append(summary,panel);$('fields').append(details);
    const showRatings=()=>{for(const k of Object.keys(ratings))delete ratings[k];homeRatingFields(panel,loc.value,ratings);details.hidden=!HOME_ROOMS[loc.value];};loc.addEventListener('change',showRatings);showRatings();
    save('Guardar día',()=>finish('context',{location:loc.value,work:work.value==='yes',...trainData(train.value),ratings}));
    if(!cloud?.hasSession())$('dialog-actions').append(button('Conectar dispositivos',()=>{$('dialog').close();cloud?.reveal()},'outline'));
  }else if(action==='addTask'){
    const name=field('Actividad','text',''),minutes=field('Duración en minutos','number','20',1440);
    save('Guardar tarea',()=>finish('add',{name:name.value,minutes:minutes.value}));
  }else if(action==='plan'){
    const existing=t?.fixedStart!=null&&!!target,fromTomorrow=target?.date===tomorrowDate;
    const name=field('Nombre','text',existing?t.name:'');
    const start=field('Inicio','time',existing?time(t.fixedStart):fromTomorrow?'':hhmm(minute(Date.now())));
    const end=field('Fin','time',existing?time(t.fixedEnd):fromTomorrow?'':hhmm(Math.min(1439,minute(Date.now())+30)));
    const date=selectField('Día',[['today','Hoy'],['tomorrow','Mañana']],fromTomorrow?'tomorrow':'today');
    const sport=selectField('Tipo',[['normal','Compromiso'],['work','Reunión de trabajo'],['pole','Clase de pole dance'],['english','Clase de Preply'],['travel','Viaje']],target?.defaultType==='travel'||t?.trip?'travel':['pole','english','work'].includes(t?.sport)?t.sport:'normal');
    const preparation=selectField('Preparación',[['none','Sin preparación'],['normal','Normal · 15 min'],['strong','Fuerte · 60 min']],({basic:'normal',complete:'strong'})[t?.preparationMode]??t?.preparationMode??'none');
    const travelOut=field('Desplazamiento de ida (min)','number',String(t?.eventTravel?.out??0),240),travelBack=field('Desplazamiento de vuelta (min)','number',String(t?.eventTravel?.back??0),240);
    travelOut.min=travelBack.min='0';
    const shower=selectField('Ducha',[['auto','Si aún no me he duchado'],['yes','Ducha adicional'],['no','No necesito ducha']],t?.eventShower??'auto');
    const wash=selectField('¿Lavar el pelo?',[['no','No'],['yes','Sí']],t?.eventWash?'yes':'no');
    const repeat=selectField('Si hay otro evento antes',[['no','Aprovechar lo realizado y retocar'],['yes','Repetir preparación completa']],t?.eventRepeat?'yes':'no');
    const togglePrep=()=>{const strong=preparation.value==='strong';for(const el of [shower,wash])el.parentElement.hidden=!strong;repeat.parentElement.hidden=preparation.value==='none';};preparation.onchange=togglePrep;togglePrep();
    const tripFields=document.createElement('div');$('fields').append(tripFields);
    const origin=field('Origen del viaje','text',t?.trip?.origin||''),destination=field('Destino del viaje','text',t?.trip?.destination||'');
    const transport=selectField('Transporte',[['','Selecciona'],['train','Tren'],['car','Coche'],['plane','Avión'],['bus','Autobús'],['other','Otro']],t?.trip?.transport||'');
    const needs=Object.fromEntries(['trip-bag','trip-docs','trip-food','trip-home','trip-pets','trip-unpack'].map(key=>[key,selectField(definition(key).name,[['no','No hace falta'],['yes','Necesario']],t?.trip?.needs?.includes(key)?'yes':'no')]));
    const all=[origin,destination,transport,...Object.values(needs)];for(const input of all)tripFields.append(input.parentElement);
    const toggle=()=>{if(!name.value.trim()&&['english','work'].includes(sport.value))name.value=sport.value==='english'?'Clase de Preply':'Reunión de trabajo';const travel=sport.value==='travel';travelOut.parentElement.hidden=travelBack.parentElement.hidden=sport.value==='pole';tripFields.hidden=!travel;for(const input of all)input.required=travel;};sport.onchange=toggle;toggle();
    save('Guardar plan',()=>{const offset=date.value==='tomorrow'?1:0;if(run(existing?'editPlan':'plan',{name:name.value,sport:sport.value||'normal',preparationMode:preparation.value,travelOut:travelOut.value,travelBack:travelBack.value,eventShower:shower.value,eventWash:wash.value==='yes',eventRepeat:repeat.value==='yes',...(sport.value==='travel'?{origin:origin.value,destination:destination.value,transport:transport.value,needs:Object.keys(needs).filter(k=>needs[k].value==='yes')}:{}),date:offset?tomorrowDate:dialogDay,start:timestamp(start.value,offset),end:timestamp(end.value,offset),...(existing?{id:t.id}:{})})){if(fromTomorrow)navigate('tomorrowSummary');else $('dialog').close();}});
  }else if(action==='edit'){
    const name=field('Actividad','text',t.name),mins=field('Duración en minutos','number',String(Math.ceil((MEALS.some(m=>m.key===t.catalogKey)?estimate(state,t,Date.now()):t.seconds)/60)),1440);
    save('Guardar',()=>finish('edit',{id:t.id,name:name.value,minutes:mins.value}));
  }else if(action==='record'){
    const c=context(state),choices=CATALOG.filter(x=>x.key!=='goal-reminder'&&!x.concurrent&&(!x.location||x.location===c?.location)).map(x=>[x.key,x.name]).sort((a,b)=>a[1].localeCompare(b[1],'es'));
    const steps=state.active?[]:routineGroups(state,Date.now()).flatMap(g=>g.steps).filter(d=>d.applicable&&!d.link&&!d.derived&&!['done','omitted'].includes(d.status)).map(d=>['routine:'+d.id,d.name+' · rutina']);
    const selected=selectField('Actividad',[['','Selecciona'],...choices,...steps]);
    const minutes=field('Minutos reales','number','',1440);minutes.required=false;minutes.parentElement.hidden=true;
    selected.onchange=()=>{const work=selected.value==='work',measured=work||durationGoal(state,selected.value,Date.now());minutes.parentElement.hidden=!measured;minutes.required=measured;minutes.setAttribute('aria-label',work?'Minutos reales trabajados':'Minutos reales');};
    save('Registrar como hecha',()=>selected.value.startsWith('routine:')?finish('routineStep',{key:selected.value.slice(8),operation:'done'}):finish('record',{key:selected.value,...(selected.value==='work'||durationGoal(state,selected.value,Date.now())?{minutes:Number(minutes.value)}:{})}));
  }else if(action==='overduePlans'){
    for(const x of overdueCommitments(state)){
      const row=item(x.name,day(x.fixedStart)+' · '+time(x.fixedStart)+'–'+time(x.fixedEnd));
      row.classList.add('plan-row');row.append(button('Realizado',()=>navigate('confirmPlan',x),'outline small'),button('No realizado',()=>{if(run('confirmPlan',{id:x.id,completed:false})){$('dialog').close();if(overdueCommitments(state).length)open('overduePlans');}},'outline small'));$('fields').append(row);
    }
  }else if(action==='confirmPlan'){
    textField(t.name+' · '+day(t.fixedStart)+' · '+time(t.fixedStart)+'–'+time(t.fixedEnd));
    const measured=['english','work'].includes(t.sport),minutes=measured?field('Minutos reales','number','',1440):null;
    const complete=completed=>{if(run('confirmPlan',{id:t.id,completed,...(measured&&completed?{minutes:Number(minutes.value)}:{})})){$('dialog').close();if(overdueCommitments(state).length)open('overduePlans');}};
    save('Confirmar realizado',()=>complete(true));
    $('dialog-actions').append(button('No realizado',()=>complete(false),'outline'));
  }else if(action==='recordWork'||action==='recordDuration'){
    const minutes=field(action==='recordWork'?'Minutos reales trabajados':'Minutos reales','number','',1440);
    save('Registrar como hecha',()=>finish('done',{id:t.id,minutes:Number(minutes.value)}));
  }else if(action==='settings'){
    const cfg=state.preferences?.sleep||{}, work=field('Acostarme · días de trabajo','time',hhmm(cfg.work)),free=field('Acostarme · días libres','time',hhmm(cfg.free)),today=field('Solo hoy (opcional)','time',hhmm(cfg[day()]));
    for(const input of [work,free,today])input.required=false;
    const workMinutes=field('Trabajo previsto hoy (minutos, opcional)','number',state.preferences?.workMinutes?.[day()]??'',720);workMinutes.min='0';workMinutes.required=false;workMinutes.placeholder=String(workGoal(state)/60);
    const wake=field('Hora habitual de levantarme (opcional)','time',hhmm(state.preferences?.wake?.default)),wakeTomorrow=field('Mañana me levanto a (opcional)','time',hhmm(state.preferences?.wake?.[day(Date.now(),1)]));
    wake.required=false;wakeTomorrow.required=false;
    const sleepMinutes=field('Tiempo en cama deseado (minutos, opcional)','number',state.preferences?.sleepMinutes??'',900);sleepMinutes.min='60';sleepMinutes.required=false;
    textField('Si no indicas las horas, Reboot aprende de los registros de «Acostarse»; referencia inicial: 22:30 laborables y 23:00 libres.');
    $('fields').append(button('Entrenamiento y comidas',()=>navigate('routineSettings'),'outline small'),button('Cuidado del pelo',()=>navigate('hairSettings'),'outline small'),button('Disponibilidad de actividades',()=>navigate('catalogSettings'),'outline small'),button('Frecuencia de rutinas',()=>navigate('personalRoutineSettings'),'outline small'));
    save('Guardar',()=>finish('preferences',{work:parseTime(work.value),free:parseTime(free.value),today:parseTime(today.value),workMinutes:workMinutes.value===''?null:Number(workMinutes.value),wake:parseTime(wake.value),wakeTomorrow:parseTime(wakeTomorrow.value),sleepMinutes:sleepMinutes.value===''?null:Number(sleepMinutes.value)}));
  }else if(action==='catalogSettings'){
    const location=context(state)?.location||'other',cfg=state.preferences?.resources?.[location]||{};
    textField(LOCATIONS[location]+' · Indica solo lo que está disponible o te corresponde.');
    const values={};
    for(const [key,label] of [['pets','Soy responsable de animales aquí'],['screen','Tengo dispositivo para ocio'],['crafts','Tengo materiales creativos'],['ingredients','Tengo ingredientes para cocinar'],['professional','Permitir formación dentro de jornada (no computa como trabajo)']])values[key]=selectField(label,[['no','No / sin confirmar'],['yes','Sí']],(cfg[key]??(key==='screen'&&HOMES.includes(location)))?'yes':'no');
    save('Guardar',()=>finish('catalogPreferences',{location,...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.value==='yes']))}));
  }else if(action==='hairSettings'){
    const location=selectField('Ubicación',HOMES.map(k=>[k,LOCATIONS[k]]),HOMES.includes(context(state)?.location)?context(state).location:HOMES[0]);
    const wash=field('Lavar pelo cada X días (0 = manual)','number','0',30),mask=field('Mascarilla cada X días (0 = manual)','number','0',30),wait=field('Tiempo de actuación de mascarilla (min)','number','25',120);
    wash.min='0';mask.min='0';const update=()=>{const cfg=state.preferences?.hairCare?.[location.value]??{};wash.value=cfg.washEvery??0;mask.value=cfg.maskEvery??0;wait.value=cfg.waitMinutes??25;};location.onchange=update;update();
    save('Guardar',()=>finish('hairPreferences',{location:location.value,washEvery:Number(wash.value),maskEvery:Number(mask.value),waitMinutes:Number(wait.value)}));
  }else if(action==='routineSettings'){
    const loc=context(state)?.location||'other',cfg=state.preferences?.travel?.[loc]||{},food=state.preferences?.mealPrep?.[day()]||{};
    textField(LOCATIONS[loc]+' · Trayectos en minutos. Vacío: estimación o aprendizaje.');
    const values={};
    for(const [key,label] of [['gym-out','Ida al gimnasio'],['gym-back','Vuelta del gimnasio'],['pole-out','Ida a pole'],['pole-back','Vuelta de pole']]){
      values[key]=field(label,'number',cfg[key]??'',120);values[key].required=false;
    }
    const meals={};for(const [key,label] of [['breakfast','Desayuno'],['lunch','Comida'],['dinner','Cena']])meals[key]=selectField('Preparación · '+label,[['auto','Automática'],['yes','Necesito preparar'],['no','Ya preparada / fuera']],food[key]||'auto');
    save('Guardar',()=>finish('routinePreferences',{location:loc,...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.value===''?null:Number(v.value)])),...Object.fromEntries(Object.entries(meals).map(([k,v])=>[k,v.value]))}));
  }else if(action==='mealChoice'){
    const now=Date.now(),rows=schedule(state,now),missing=unplacedToday(state,now,rows).filter(x=>MEALS.some(m=>m.key===x.catalogKey)||x.catalogKey==='prebreakfast'&&minute(now)<720);
    const conflict=mealConflict(state,now);
    const meals=state.tasks.filter(x=>x.date===day(now)&&x.id!==state.active?.id&&(MEALS.some(m=>m.key===x.catalogKey)||x.catalogKey==='prebreakfast')&&(missing.some(m=>m.id===x.id)||[conflict?.midId,conflict?.mainId].includes(x.id)));
    for(const meal of meals){
      const def=definition(meal.catalogKey),start=Math.max(now,meal.ready??now,stamp(now,def.window[0])),end=Math.max(start,meal.mealAt??stamp(now,def.window[1]+(def.main?60:30)));
      const blocking=rows.filter(r=>r.task.fixedStart!=null&&r.start<end&&r.end>start);
      textField(meal.name+' · '+(blocking.length?'Compromisos en la franja: '+blocking.map(r=>r.task.name+' ('+time(r.start)+'–'+time(r.end)+')').join(', '):'Sin hueco compatible con las franjas, las comidas anteriores y el entrenamiento.'));
    }
    const selected=selectField('Comida',meals.map(x=>[String(x.id),x.name]));
    const hour=field('Nueva hora','time','');hour.required=true;
    save('Cambiar hora',()=>{const parts=hour.value.split(':').map(Number);finish('mealTime',{id:Number(selected.value),at:stamp(now,parts[0]*60+parts[1])})});
    $('dialog-actions').append(button('Recalcular',()=>{$('dialog').close();render()},'outline'));
  }else if(action==='cancel'&&definition(t.catalogKey)?.homeKind){
    $('dialog-actions').append(button('Aplazar hoy',()=>finish('cancelReplan',{expectedActive:t.expectedActive})),button('Mañana',()=>finish('cancelTomorrow',{expectedActive:t.expectedActive}),'outline'));
  }else if(action==='cancel'){
    $('dialog-actions').append(button('Cancelar por hoy',()=>finish('cancelToday',{expectedActive:t.expectedActive})),...(t?.fixedStart!=null?[]:[button('Replanificar',()=>finish('cancelReplan',{expectedActive:t.expectedActive}),'outline'),...(!canPostponeTomorrow(t)||state.active?.routineStep?[]:[button('Pasar a mañana',()=>finish('cancelTomorrow',{expectedActive:t.expectedActive}),'outline')])]));
  }else if(action==='exclude'){
    textField('La actividad dejará de proponerse.');$('dialog-actions').append(button('Confirmar exclusión',()=>finish('exclude',{id:t.id,expectedActive:t.expectedActive})));
  }else if(action==='removePlan'){
    textField(t.name);$('dialog-actions').append(button('Quitar compromiso',()=>finish('removePlan',{id:t.id})));
  }else if(action==='physicalPhases'){
    const phases=physicalPhases(state,Date.now());
    for(const phase of phases){
      const phaseTask=state.tasks.find(t=>t.catalogKey===phase.key&&t.laundryLoadAt===phase.laundryLoadAt&&t.laundryLoadId===phase.laundryLoadId);
      const row=item(phaseTask?.name??phase.name,phase.ready>Date.now()?'Disponible aprox. '+new Date(phase.ready).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'}):'Pendiente de resolver'),controls=document.createElement('div');controls.className='mini-actions';
      const options=[['Ya está resuelta','resolve'],...(!state.closed?.[day()]&&definition(phase.key)?[['Aplazar','defer'],['Omitir hoy','omit']]:[])];
      for(const [label,operation] of options)controls.append(button(label,()=>finish('phaseAction',{...phase,operation}),'outline small'));
      if(phase.key==='hang:valladolid'&&phaseTask&&!state.active&&!state.closed?.[day()])controls.append(button(phaseTask.dryMode==='dryer'?'Tender en lugar de secadora':'Usar secadora',()=>finish('laundryMode',{id:phaseTask.id,mode:phaseTask.dryMode==='dryer'?'line':'dryer'}),'outline small'));
      row.append(controls);$('fields').append(row);
    }
    const loc=context(state,Date.now())?.location;if(HOMES.includes(loc)&&!state.active&&!state.closed?.[day()]&&!laundryBlocksWash(state,loc,Date.now())&&phases.some(p=>p.key==='collect-laundry:'+loc))$('fields').append(button('Poner otra lavadora',()=>finish('laundryNew'),'outline'));
    if(!phases.length)textField('No quedan fases iniciadas pendientes.');
  }else if(action==='closeDay'){
    const phases=unfinishedPhases(state,Date.now());if(phases.length){textField('Quedan fases de actividades iniciadas: '+phases.join(', ')+'.');$('fields').append(button('Revisar fases',()=>navigate('physicalPhases'),'outline small'));}
    textField('Quedan '+state.tasks.filter(t=>t.date<=day()&&t.fixedStart==null&&realPending(t)).length+' actividades pendientes de hoy. Las obligaciones reales se conservan; el ocio, el aprendizaje y los hábitos se recalculan sin deuda. No necesitas resolverlas ahora. Los compromisos sin confirmar quedarán en el historial.');
    $('dialog-actions').append(button('Cerrar día',()=>finish('closeDay')));
  }
  $('dialog').showModal();
}
$('physical-phases').onclick=()=>open('physicalPhases');
$('unplaced-today').onclick=()=>{nav.show('plan');$('tab-pending').click();};
$('resolve-warnings').onclick=()=>open('overduePlans');
$('work-warning-action').onclick=()=>{
  const t=state.tasks.find(x=>x.catalogKey==='work'&&x.date<=day());
  if(t)requestCurrentAdvance(t);
  else run('resumeWork');
};
$('context-edit').onclick=$('context-work').onclick=$('context-train').onclick=()=>open('context');
$('show-home').onclick=()=>open('homeRating');
$('show-routines').onclick=()=>{open('routineChooser')};$('home-rating').onclick=()=>open('homeRating');$('close').onclick=()=>$('dialog').close();$('add').onclick=()=>open('plan');$('record').onclick=()=>open('record');
$('prepare-tomorrow').onclick=()=>open(tomorrowContext(state)?'tomorrowSummary':'tomorrow');
$('add-task').onclick=()=>open('addTask');$('add-trip').onclick=()=>open('plan',{defaultType:'travel'});$('night-prompt').onclick=()=>tomorrowContext(state)?open('closeDay'):open('tomorrow');$('settings').onclick=()=>open('settings');$('end-day').onclick=()=>open('closeDay');$('more').onclick=()=>{menuOpen=!menuOpen;$('menu').hidden=!menuOpen;$('more').setAttribute('aria-expanded',String(menuOpen))};
window.addEventListener('storage',e=>{if(e.key==='reboot:state:v1'){try{adoptStored()}catch{}}});
let lastMinute='',lastDay=day();
function promptDay(){if(blocked||cloud?.initializing()||context(state)) {pendingDayPrompt=false;return;}if(nav.current()!=='today'){pendingDayPrompt=true;return;}if(!$('dialog').open){pendingDayPrompt=false;open('context')}}
function tick(){
  timer();const now=Date.now();cloud?.poll(now);$('now').textContent=time(now);
  // Update simultaneous labels without replacing focused controls.
  for(const [key,extra] of Object.entries(state.active?.extras??{})){
    const label=key==='work-walk'?'Parar caminadora':key==='work-ai'?'Parar formación de IA':'Parar · '+definition(key)?.name;
    const control=[...$('actions').querySelectorAll('button')].find(b=>b.textContent.startsWith(label+' · '));
    if(control)control.textContent=label+' · '+fmt((now-extra.started)/1000);
  }
  if(day(now)!==lastDay){lastDay=day(now);if($('dialog').open)$('dialog').close();sync();render();promptDay();return;}
  const m=Math.floor(now/15000);if(m===lastMinute)return;lastMinute=m;
  adoptStored(); // adopts and renders only if stored data changed
  const boundary=state.active?state.active.started+(state.active.segmentSeconds||state.tasks.find(t=>t.id===state.active.id)?.seconds||0)*1000:shown?.end??forecast[0]?.start;
  if(renderedState!==state||Math.floor(now/60000)!==Math.floor(renderedAt/60000)||boundary>renderedAt&&boundary<=now)render();
}
cloud=mountCloud({storage:localStorage,archive,blocked:()=>blocked,canPull:()=>!$('dialog').open&&!foodUI?.hasDraft()&&!economyUI?.hasDraft(),onReveal:()=>nav.show('account'),onState:adoptStored,onVerified:adoptStored,onReady:()=>{sync();render();promptDay()}});
$('show-account').onclick=()=>cloud.reveal();
$('dialog').addEventListener('close',()=>cloud?.queue());
goalsUI=mountGoals($,()=>state,open,button);foodUI=mountFood($,()=>state,run,button,nav);
async function commitEconomy(action,data,expected){
  if(blocked)throw Error('No se puede guardar en este navegador.');
  const apply=()=>{
    const latest=read(localStorage);
    if(!equal(latest.economyData,expected))throw Error('Economía ha cambiado en otro dispositivo. Vuelve a abrir el formulario.');
    const next={...latest,economyData:economyAction(latest.economyData,action,data,day())};
    write(localStorage,next);state=next;cloud?.queue();
  };
  if(globalThis.navigator?.locks)return navigator.locks.request('reboot-sync-v1',apply);
  apply();
}
economyUI=mountEconomy($,()=>state,commitEconomy,nav,()=>day());
render();cloud.start();setInterval(tick,1000);


if(globalThis.navigator?.serviceWorker&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});

