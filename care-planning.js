import {routineStepState,stepDefinition} from './routines.js?v=0.15.0';
const day=now=>{const d=new Date(now);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export const PREPARATION_MODES=['none','basic','complete','normal','strong'];
const keys={basic:['am-outfit','am-dress'],complete:['am-outfit','am-dress','am-hair','am-makeup']};
// Preparation choices are explicit per appointment. Existing plans retain no preparation.
function syncLegacyPreparation(state,now){
 const today=day(now),loc=state.contexts?.[today]?.location;
 if(!loc||state.closed?.[today])return state;
 let s=state;const edit=()=>{if(s===state)s=structuredClone(state);return s;};
 const plans=state.tasks.filter(t=>t.fixedStart!=null&&t.date===today&&t.fixedStart>now&&keys[t.preparationMode]);
 const used=new Set(),covered=new Set();
 for(const p of plans.sort((a,b)=>a.fixedStart-b.fixedStart)){
   const existing=s.tasks.find(t=>t.planPrepFor===p.id);
   if(existing&&existing.id===s.active?.id){used.add(existing.id);for(const k of existing.planPrepSteps??[])covered.add(k);continue;}
   if(!existing&&s.history.some(h=>h.planPrepFor===p.id&&(h.status==='done'||h.status==='cancelled'&&h.reason!=='replan')))continue;
   const pendingShower=s.tasks.some(t=>SHOWER_KEYS.includes(t.catalogKey)&&t.date<=today);
   const steps=keys[p.preparationMode].filter(k=>!covered.has(k)&&!(pendingShower&&k==='am-outfit')).map(key=>routineStepState(s,stepDefinition(key),now)).filter(x=>x.applicable&&!['done','omitted'].includes(x.status));
   for(const step of steps)covered.add(step.id);
   if(!steps.length)continue;
   const name=(p.preparationMode==='complete'?'Preparación completa':'Preparación básica')+' · '+p.name;
   const ready=Math.max(existing?.ready??now,...steps.filter(x=>x.status==='deferred').map(x=>x.ready)),ids=steps.map(x=>x.id);
   // A partial aggregate has no measured allocation per step. Preserve its remaining
   // duration only for the same set; changing the set must not invent completed steps.
   const sameSteps=JSON.stringify(existing?.planPrepSteps)===JSON.stringify(ids);
   const seconds=existing?.partial&&sameSteps?existing.seconds:steps.reduce((n,x)=>n+x.seconds,0);
   if(existing&&existing.seconds===seconds&&existing.name===name&&JSON.stringify(existing.planPrepSteps)===JSON.stringify(ids)&&existing.ready===ready&&existing.planPrepDeadline===p.fixedStart&&existing.date===today){used.add(existing.id);continue;}
   const copy=edit(),id=existing?.id??copy.nextId++;
   copy.tasks=copy.tasks.filter(t=>t.id!==id);copy.tasks.push({id,name,seconds,date:today,ready:existing?Math.max(existing.ready,ready):ready,planPrepFor:p.id,planPrepSteps:ids,planPrepDeadline:p.fixedStart,customDuration:true,...(existing?.deferred?{deferred:true}:{}),...(existing?.partial&&sameSteps?{partial:true}:{}),...(existing?.dueSince?{dueSince:existing.dueSince}:{})});
   used.add(id);
 }
 const obsolete=s.tasks.filter(t=>t.planPrepFor&&!t.eventStep&&!used.has(t.id)&&t.id!==s.active?.id);
 if(obsolete.length){const ids=new Set(obsolete.map(t=>t.id));edit().tasks=s.tasks.filter(t=>!ids.has(t.id));}
 return s;
}
export function syncPlanPreparation(state,now){return syncEventPreparation(syncLegacyPreparation(state,now),now);}
export function acknowledgePlanPreparation(s,t,now){
 if(t?.eventStep){
   const loc=s.contexts?.[day(now)]?.location;
   const add=(name,fields)=>s.history.push({id:s.nextId++,name,...fields,location:loc,status:'done',seconds:null,at:now,reason:'plan-preparation',parentCompletionId:t.id,parentCompletionAt:now});
   if(t.eventRoutineKey)add(stepDefinition(t.eventRoutineKey)?.name??t.name,{routineKey:t.eventRoutineKey,routineDate:day(now)});
   if(t.eventStep==='accessories')add('Ponerse perfume',{routineKey:'am-perfume',routineDate:day(now)});
   if(t.eventCareKey)add(t.name,{catalogKey:t.eventCareKey});
   if(t.eventWash)add('Lavar el pelo durante la ducha',{catalogKey:'hair-wash'});
   if(t.eventCareKey) s.tasks=s.tasks.filter(x=>x.id===s.active?.id||x.catalogKey!==t.eventCareKey||x.date>day(now)||x.partial||x.deferred);
   return;
 }
 if(!t?.planPrepSteps)return;
 const loc=s.contexts?.[day(now)]?.location;
 for(const key of t.planPrepSteps){
   const d=stepDefinition(key),st=d&&routineStepState(s,d,now);
   if(st?.applicable&&!['done','omitted'].includes(st.status)){
     s.history.push({id:s.nextId++,name:d.name,routineKey:key,routineDate:day(now),location:loc,status:'done',seconds:null,at:now,reason:'plan-preparation',parentCompletionId:t.id,parentCompletionAt:now});
   }
 }
}

export const SHOWER_KEYS=['shower','gym-late-shower','pole-before-shower'];
export function hairConfig(s,now){
 const loc=s.contexts?.[day(now)]?.location;
 return {washEvery:0,maskEvery:0,waitMinutes:25,...s.preferences?.hairCare?.[loc]};
}
export function hairWashFor(s,t,now){
 if(!['valladolid','mataro'].includes(s.contexts?.[day(now)]?.location)||!SHOWER_KEYS.includes(t?.catalogKey))return null;
 if(t.hairWashId)return s.tasks.find(x=>x.id===t.hairWashId&&x.catalogKey==='hair-wash')??null;
 if(t.customDuration||t.partial)return null;
 return s.tasks.find(x=>x.catalogKey==='hair-wash'&&x.date<=day(now)&&x.ready<=now&&!s.excluded.includes('catalog:hair-wash'))??null;
}
export function maskReady(s,now){
 const mask=s.history.findLast(h=>h.catalogKey==='hair-mask'&&h.status==='done'&&day(h.at)===day(now));
 const wash=s.history.findLast(h=>(SHOWER_KEYS.includes(h.catalogKey)||['hair-wash','hair-mask-rinse'].includes(h.catalogKey))&&h.status==='done'&&day(h.at)===day(now));
 return mask&&(!wash||wash.at<mask.at)?mask.at+hairConfig(s,now).waitMinutes*60000:null;
}
export function hairDue(s,key,now){
 const cfg=hairConfig(s,now),n=key==='hair-wash'?cfg.washEvery:cfg.maskEvery;
 if(!n)return false;
 const last=s.history.findLast(h=>h.catalogKey===key&&h.status==='done');
 if(!last)return true;
 const next=new Date(last.at);next.setDate(next.getDate()+n);return day(next.getTime())<=day(now);
}


// New events use independent steps. The previous aggregate is retained for
// saved basic/complete commitments, including partial executions.
export const EVENT_MODES=['normal','strong'];
const minute=60000;
const dayStart=at=>{const d=new Date(at);d.setHours(0,0,0,0);return +d;};
const steps=[
 ['outfit','Elegir conjunto',3,10,'am-outfit'],
 ['hair','Peinarse',4,20,'am-hair'],
 ['makeup','Maquillarse',3,20,'am-makeup'],
 ['dress','Vestirse',3,5,'am-dress'],
 ['accessories','Accesorios y perfume',2,5,'am-accessories']
];
const extra=[
 ['hair-removal','Depilación',20,14],['manicure','Manicura',25,14],
 ['pedicure','Pedicura',30,21],['exfoliate','Exfoliación corporal',10,14],
 ['brows','Arreglar las cejas',10,14]
];
const completedStep=(s,id,key)=>s.history.findLast(h=>h.planPrepFor===id&&h.eventStep===key&&(h.status==='done'||h.status==='cancelled'&&h.reason!=='replan'));
const learned=(s,mode,key,loc,minutes)=>{
 const samples=s.history.filter(h=>h.eventMode===mode&&h.eventStep===key&&h.eventLocation===loc&&h.status==='done'&&h.seconds>0&&!h.eventReduced&&!h.eventPartial&&!h.eventRetouch&&!h.eventUpgrade).slice(-7).map(h=>h.seconds).sort((a,b)=>a-b);
 return samples.length>=3?samples[Math.floor(samples.length/2)]:minutes*60;
};
export function syncEventPreparation(state,now){
 const today=day(now),loc=state.contexts?.[today]?.location;
 if(!loc||state.closed?.[today])return state;
 let s=state;const edit=()=>{if(s===state)s=structuredClone(state);return s;};
 const plans=state.tasks.filter(p=>p.fixedStart!=null&&p.fixedEnd+(p.eventTravel?.back??0)*minute>=dayStart(now)&&(EVENT_MODES.includes(p.preparationMode)||p.eventTravel));
 const finished=state.history.filter(h=>h.status==='done'&&h.task?.eventTravel&&h.task.fixedEnd<=now&&day(h.task.fixedEnd+(h.task.eventTravel?.back??0)*minute)>=today).map(h=>h.task);
 const used=new Set(), extrasClaimed=new Set();
 const offer=(p,key,name,seconds,attrs={})=>{
   const old=s.tasks.find(t=>t.planPrepFor===p.id&&t.eventStep===key);
   if(old?.id===s.active?.id&&old){used.add(old.id);return;}
   const decision=completedStep(s,p.id,key);
   const legacy=s.history.some(h=>h.planPrepFor===p.id&&h.status==='done'&&h.task?.planPrepSteps?.includes(attrs.eventRoutineKey));
   if(legacy)return;
   if(decision){
     if(decision.status!=='done'||decision.eventMode!=='normal'||p.preparationMode!=='strong'||!steps.some(x=>x[0]===key))return;
     const base=steps.find(x=>x[0]===key)[2]*60;
     seconds=Math.max(0,seconds-base);if(!seconds)return;
     attrs={...attrs,eventUpgrade:true};
   }
   const date=attrs.date??p.date;
   const task={id:old?.id??s.nextId,name:old?.eventEdited?old.name:name+' · '+p.name,seconds:old?.partial||old?.eventEdited?old.seconds:seconds,date,ready:old?.deferred?old.ready:attrs.ready??dayStart(p.fixedStart),planPrepFor:p.id,eventStep:key,eventMode:p.preparationMode,eventLocation:loc,customDuration:true,...attrs,...(old?.partial?{partial:true}:{}),...(old?.eventEdited?{eventEdited:true}:{}),...(old?.deferred?{deferred:true,ready:old.ready}:{})};
   if(old&&JSON.stringify(old)===JSON.stringify(task)){used.add(old.id);return;}
   const copy=edit();if(!old)copy.nextId++;copy.tasks=copy.tasks.filter(t=>t.id!==task.id);copy.tasks.push(task);used.add(task.id);
 };
 for(const p of [...plans,...finished.filter(p=>!plans.some(x=>x.id===p.id))].sort((a,b)=>a.fixedStart-b.fixedStart)){
   const mode=p.preparationMode, strong=mode==='strong', hasPrep=EVENT_MODES.includes(mode), travel=p.eventTravel??{out:0,back:0};
   const departure=p.fixedStart-travel.out*minute, deadline=departure-(hasPrep?5*minute:0);
   const attrs={planPrepDeadline:deadline};
   const previous=[...plans,...state.history.filter(h=>h.status==='done'&&h.task?.fixedStart!=null).map(h=>h.task)].some(x=>x.id!==p.id&&x.date===p.date&&x.fixedEnd<=p.fixedStart&&EVENT_MODES.includes(x.preparationMode));
   const earlierStrong=[...plans,...state.history.filter(h=>h.status==='done'&&h.task?.fixedStart!=null).map(h=>h.task)].some(x=>x.id!==p.id&&x.date===p.date&&x.fixedEnd<=p.fixedStart&&x.preparationMode==='strong');
   const repeat=p.eventRepeat===true;
   if(p.fixedStart>now){
    if(travel.out)offer(p,'out','Desplazamiento de ida',travel.out*60,{planPrepDeadline:p.fixedStart,eventExact:true,ready:departure});
    if(hasPrep){
     const isTomorrow=p.date>today, sameLocation=!isTomorrow||(!state.contexts?.[p.date]||state.contexts[p.date].location===loc);
     const alreadyShower=state.history.some(h=>SHOWER_KEYS.includes(h.catalogKey)&&h.status==='done'&&day(h.at)===p.date);
     const projectedEarlier=earlierStrong&&!repeat;
     const washPreviously=!!completedStep(s,p.id,'wash-before')&&completedStep(s,p.id,'wash-before').status==='done';
     const washEarly=strong&&p.eventWash===true&&isTomorrow&&sameLocation;
     const wash=strong&&p.eventWash===true&&!washPreviously&&!washEarly;
     if(washEarly&&!washPreviously){
       const earlyAttrs={...attrs,date:today,ready:dayStart(now),planPrepDeadline:dayStart(p.fixedStart),eventEarly:true};
       offer(p,'wash-before','Ducharse y lavar el pelo',25*60,{...earlyAttrs,eventCareKey:'shower',eventWash:true});
       offer(p,'dry-before','Secar el pelo',10*60,{...earlyAttrs,eventRoutineKey:'am-hair-dry'});
     }
     const shower=strong&&(wash||p.eventShower==='yes'||!alreadyShower&&!projectedEarlier&&p.eventShower!=='no');
     const regularShower=state.tasks.some(t=>SHOWER_KEYS.includes(t.catalogKey)&&t.date===p.date&&!t.eventStep);
     // A normal routine shower can satisfy an automatic event shower; the
     // planner removes the extra only after the actual completion.
     if(shower&&!washEarly)offer(p,'shower',wash?'Ducharse y lavar el pelo':'Ducharse', (wash?25:15)*60,{...attrs,eventCareKey:'shower',eventWash:wash,eventCanReuseShower:!wash&&p.eventShower!=='yes'&&regularShower,...(maskReady(s,now)?{ready:maskReady(s,now)}:{})});
     if(wash)offer(p,'dry','Secar el pelo',10*60,{...attrs,eventRoutineKey:'am-hair-dry'});
     for(const [key,name,normal,full,routine] of steps){
      const late=['hair','makeup','dress','accessories'].includes(key);
      const prior=(strong?earlierStrong:previous)&&!repeat;
      const duration=strong?full:normal;
      const minutes=prior&&['hair','makeup'].includes(key)?normal:duration;
      const early=key==='outfit'&&isTomorrow&&sameLocation;
      offer(p,key,prior&&['hair','makeup'].includes(key)?'Retocar '+(key==='hair'?'peinado':'maquillaje'):name,prior&&['hair','makeup'].includes(key)?minutes*60:learned(s,mode,key,loc,minutes),{...attrs,eventRoutineKey:routine,eventLate:late,eventRetouch:prior&&['hair','makeup'].includes(key),eventEarly:key==='outfit',...(early?{date:today,ready:dayStart(now),planPrepDeadline:Math.min(deadline,dayStart(p.fixedStart))}:{})});
     }
     if(strong&&sameLocation&&loc==='valladolid'&&!projectedEarlier){
      for(const [key,name,minutes,interval] of extra){
       if(extrasClaimed.has(key)||s.excluded.includes('catalog:'+key)||s.history.some(h=>h.catalogKey===key&&h.status==='done'&&h.at<=now&&now-h.at<interval*86400000))continue;
       extrasClaimed.add(key);
       offer(p,key,name,minutes*60,{...attrs,eventOptional:true,eventCareKey:key,eventEarly:true,...(isTomorrow?{date:today,ready:dayStart(now),planPrepDeadline:dayStart(p.fixedStart)}:{})});
      }
      if(!s.history.some(h=>h.routineKey==='am-body'&&h.status==='done'&&day(h.at)===p.date)&&!s.tasks.some(t=>t.sport==='pole'&&t.fixedStart>now&&t.date===p.date))
       offer(p,'body','Hidratación corporal',5*60,{...attrs,eventOptional:true,eventRoutineKey:'am-body'});
     }
    }
   }
   if(travel.back)offer(p,'back','Desplazamiento de vuelta',travel.back*60,{eventReturn:true,date:p.date<today?today:p.date,ready:p.fixedEnd,planPrepDeadline:p.fixedEnd+travel.back*minute,eventExact:true});
 }
 const obsolete=s.tasks.filter(t=>t.eventStep&&!used.has(t.id)&&t.id!==s.active?.id);
 if(obsolete.length){const ids=new Set(obsolete.map(t=>t.id));edit().tasks=s.tasks.filter(t=>!ids.has(t.id));}
 return s;
}
