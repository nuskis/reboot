import {memo,catalogHistory,routineHistory} from './planning-cache.js?v=0.12.12';
// Approved routine steps. A block is a planning container, not a bulk completion.
// A linked step uses its original catalogue identity; all other steps have their
// own history keys and opt-in frequencies. No product or treatment is inferred.
const step=(id,name,group,anchor,minutes,options={})=>({id,name,group,anchor,minutes,frequency:1,...options});
export const ROUTINE_STEPS=[
 step('am-bathroom','Ir al baño','wake','morning-wash',2,{essential:true}),
 step('am-water','Beber un vaso de agua','wake','morning-wash',1,{essential:true}),
 step('am-blinds','Abrir persianas','wake','morning-wash',1,{home:true,essential:true}),
 step('am-air','Ventilar la habitación','wake',null,1,{link:'air',home:true}),
 step('am-face','Lavarse la cara','wake','morning-wash',1,{essential:true}),
 step('am-teeth','Cepillarse los dientes','wake','morning-wash',2,{essential:true}),
 step('am-brush','Cepillarse el pelo','wake','morning-wash',1,{essential:true}),
 step('am-bed','Hacer la cama','wake',null,5,{link:'bed',home:true}),
 step('am-coffee-prepare','Preparar café','wake','coffee',3,{essential:true}),
 step('am-coffee-enjoy','Disfrutar del café','wake','coffee',8,{essential:true,after:'am-coffee-prepare'}),
 step('am-agenda','Revisar la agenda','wake','coffee',2),
 step('am-pets','Atender a los animales','wake',null,5,{link:'pet-dry',pets:true,home:true}),
 step('am-messages','Revisar mensajes y notificaciones','wake','coffee',2),
 step('am-shower','Ducharse','dress',null,15,{link:'shower'}),
 step('am-deodorant','Aplicar desodorante','dress','care',1,{essential:true}),
 step('am-moisturizer','Aplicar crema hidratante facial','dress','care',2,{product:true}),
 step('am-sunscreen','Aplicar protector solar','dress','care',2,{product:true,frequency:0}),
 step('am-lip','Aplicar bálsamo labial','dress','care',1,{product:true,frequency:0}),
 step('am-hair','Peinarse','dress','care',3,{essential:true}),
 step('am-outfit','Elegir ropa y llevarla al baño','dress','care',3,{essential:true}),
 step('am-dress','Vestirse','dress','care',4,{essential:true,after:'am-outfit'}),
 step('am-makeup','Maquillarse','dress','care',8,{product:true,frequency:0}),
 step('am-perfume','Ponerse perfume','dress','care',1,{product:true,frequency:0}),
 step('am-serum','Aplicar sérum facial','dress','care',1,{product:true,frequency:0}),
 step('am-eyes','Aplicar contorno de ojos','dress','care',1,{product:true,frequency:0}),
 step('am-body','Aplicar crema corporal','dress','care',3,{product:true,frequency:0,body:true}),
 step('am-hair-products','Aplicar productos capilares','dress','care',2,{product:true,frequency:0}),
 step('am-accessories','Elegir joyas y accesorios','dress','care',2,{frequency:0}),
 step('am-piercings','Cuidar piercings','dress','care',2,{frequency:0}),
 step('pm-blinds','Bajar persianas','close','nightcare',1,{home:true}),
 step('pm-bedroom','Preparar el dormitorio','close','nightcare',2,{home:true}),
 step('pm-pets','Atender a los animales','close',null,5,{link:'pet-wet-night',pets:true,home:true}),
 step('pm-agenda','Revisar la agenda de mañana','close','nightcare',2),
 step('pm-messages','Revisar mensajes pendientes','close','nightcare',2),
 step('pm-finance','Revisar cuentas y movimientos bancarios','close',null,5,{link:'finance-movements'}),
 step('pm-light','Reducir la iluminación','close','nightcare',1),
 step('pm-pajamas','Ponerse el pijama','close','nightcare',2,{essential:true}),
 step('pm-bathroom','Ir al baño','close','nightcare',1,{essential:true}),
 step('pm-dnd','Activar el modo no molestar del móvil','close','nightcare',1),
 step('pm-water','Preparar un vaso de agua para la noche','close','nightcare',1),
 step('pm-makeup','Desmaquillarse','night','nightcare',2,{product:true,frequency:0,makeup:true}),
 step('pm-face','Limpiar el rostro','night','nightcare',2,{essential:true,after:'pm-makeup'}),
 step('pm-serum','Aplicar sérum facial','night','nightcare',1,{product:true,frequency:0}),
 step('pm-eyes','Aplicar contorno de ojos','night','nightcare',1,{product:true,frequency:0}),
 step('pm-moisturizer','Aplicar crema hidratante facial','night','nightcare',2,{product:true}),
 step('pm-lip','Aplicar bálsamo labial','night','nightcare',1,{product:true,frequency:0}),
 step('pm-teeth','Cepillarse los dientes','night','nightcare',2,{essential:true}),
 step('pm-brush','Cepillarse y desenredarse el pelo','night','nightcare',2,{essential:true}),
 step('pm-body','Aplicar crema corporal','night','nightcare',3,{product:true,frequency:0,body:true}),
 step('pm-hands','Aplicar crema de manos','night','nightcare',1,{product:true,frequency:0,body:true}),
 step('pm-feet','Aplicar crema de pies','night','nightcare',1,{product:true,frequency:0,body:true}),
 step('pm-piercings','Cuidar piercings','night','nightcare',2,{frequency:0}),
 step('pm-shower','Ducharse si es necesario','night','nightcare',10,{frequency:0}),
 step('pm-accessories','Retirar joyas y accesorios','night','nightcare',1,{frequency:0}),
 step('pm-hair','Recogerse el pelo para dormir','night','nightcare',1)
];
// The derived close-window action is not counted among the 55 selected steps.
export const WINDOW_CLOSE=step('am-close-window','Cerrar ventanas','wake',null,1,{link:'close-window',home:true,derived:true});
const order=['am-blinds','am-air','am-bathroom','am-water','am-face','am-brush','am-coffee-prepare','am-pets','am-close-window','am-bed','am-coffee-enjoy','am-agenda','am-messages','am-teeth','am-outfit','am-shower','am-deodorant','am-serum','am-eyes','am-moisturizer','am-sunscreen','am-lip','am-body','am-hair-dry','am-hair-products','am-hair','am-dress','am-makeup','am-perfume','am-accessories','am-piercings','pm-blinds','pm-bedroom','pm-pets','pm-agenda','pm-messages','pm-finance','pm-light','pm-accessories','pm-shower','pm-makeup','pm-face','pm-serum','pm-eyes','pm-moisturizer','pm-lip','pm-teeth','pm-brush','pm-body','pm-hands','pm-feet','pm-piercings','pm-hair','pm-pajamas','pm-bathroom','pm-dnd','pm-water'];
const HAIR_DRY=step('am-hair-dry','Secar el pelo','dress','care',10,{frequency:0,conditionalHair:true});
export const ALL_ROUTINE_STEPS=[...ROUTINE_STEPS,WINDOW_CLOSE,HAIR_DRY].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
const FACE_AM=['am-serum','am-eyes','am-moisturizer','am-sunscreen','am-lip'];
const FACE_PM=['pm-makeup','pm-face','pm-serum','pm-eyes','pm-moisturizer','pm-lip'];
export const facialPeriod=id=>FACE_AM.includes(id)?'morning':FACE_PM.includes(id)?'night':null;
export const facialTitle=period=>period==='morning'?'Rutina facial de mañana':'Rutina facial de noche';
export function facialSteps(s,period,now){return (period==='morning'?FACE_AM:FACE_PM).map(id=>routineStepState(s,stepDefinition(id),now)).filter(d=>d.applicable&&(d.automatic||d.status==='done'||d.status==='omitted'||d.status==='deferred'));}
export const stepDefinition=id=>ALL_ROUTINE_STEPS.find(x=>x.id===id);
export const anchorKey=k=>k==='gym-late-care'?'care':k;
export const isRoutineAnchor=k=>['morning-wash','coffee','care','nightcare'].includes(anchorKey(k));
const dateOf=at=>{const d=new Date(at);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const minute=at=>new Date(at).getHours()*60+new Date(at).getMinutes();
const stamp=(at,min)=>new Date(at).setHours(0,min,0,0);
const done=(s,k,date)=>catalogHistory(s,k).some(h=>h.status==='done'&&dateOf(h.at)===date);
export const routineConfig=(s,d,location)=>s.preferences?.personalRoutines?.[location]?.[d.id]??d.frequency;
export function linkedKeys(d,location){
 if(d.link==='shower')return ['shower','gym-late-shower','pole-before-shower'];
 if(d.link==='pet-dry')return ['pet-dry','pet-water','pet-litter'].map(k=>k+':'+location);
 if(d.link==='pet-wet-night')return [d.link+':'+location];
 return d.link?[d.link==='finance-movements'?d.link:d.link+':'+location]:[];
}
const records=(s,d,date)=>routineHistory(s,d.id).filter(h=>h.routineDate===date);
export function routineStepState(s,d,now,{reduced=false}={}){
 const date=dateOf(now),c=s.contexts?.[date],loc=c?.location, cfg=routineConfig(s,d,loc);
 const pole=s.tasks.some(t=>t.sport==='pole'&&t.date===date&&t.fixedEnd>now);
 const applicable=!!c&&(!d.home||['valladolid','mataro'].includes(loc))&&(!d.pets||s.preferences?.resources?.[loc]?.pets===true)&&(!d.body||!pole);
 if(d.link){
   const keys=linkedKeys(d,loc), tasks=s.tasks.filter(t=>keys.includes(t.catalogKey)&&t.date<=date);
   const completed=keys.filter(k=>done(s,k,date));
   const omitted=s.history.some(h=>keys.includes(h.catalogKey)&&h.status==='cancelled'&&dateOf(h.at)===date);
   const deferred=tasks.length>0&&tasks.every(t=>t.deferred&&t.ready>now);
   return {...d,applicable:applicable&&cfg!==-1,cfg,keys,tasks,status:completed.length&&(!tasks.length||d.link==='shower')?'done':deferred?'deferred':tasks.length?'pending':omitted?'omitted':'not-scheduled',ready:deferred?Math.min(...tasks.map(t=>t.ready)):now,automatic:tasks.length>0&&cfg>0,seconds:tasks.reduce((n,t)=>n+t.seconds,0)};
 }
 const h=records(s,d,date).at(-1), last=routineHistory(s,d.id).findLast(h=>h.status==='done'&&h.routineDate!==date);
 const days=last?Math.round((stamp(now,0)-stamp(last.at,0))/86400000):Infinity;
 const due=cfg>0&&days>=cfg;
 const actualMakeup=records(s,stepDefinition('am-makeup'),date).some(h=>h.status==='done');
 const actualAccessories=records(s,stepDefinition('am-accessories'),date).some(h=>h.status==='done');
 const alreadyShower=['shower','gym-late-shower','pole-before-shower'].some(k=>done(s,k,date));
 const hairDue=!!d.conditionalHair&&(done(s,'hair-wash',date)||['valladolid','mataro'].includes(loc)&&s.tasks.some(t=>t.catalogKey==='hair-wash'&&t.date<=date));
 const needed=(d.makeup&&actualMakeup)||(d.id==='pm-accessories'&&actualAccessories)||hairDue;
 let automatic=applicable&&cfg>=0&&(due||needed)&&(!d.product||loc!=='other'||s.preferences?.personalRoutines?.[loc]?.[d.id]>0||needed);
 if(d.id==='pm-shower')automatic=automatic&&!alreadyShower; // a second shower is always a conscious optional choice
 if(['am-body','pm-body'].includes(d.id)&&done(s,'pole-after-care',date))automatic=false;
 const manualDue=automatic&&cfg!==-1;
 if(reduced&&!d.essential&&!needed&&!facialPeriod(d.id))automatic=false;
 const learned=routineHistory(s,d.id).filter(h=>h.status==='done'&&h.seconds>0&&h.location===loc).slice(-7).map(h=>h.seconds).sort((a,b)=>a-b);
 let seconds=learned.length>=3?Math.max(30,Math.round(learned[Math.floor(learned.length/2)])):d.minutes*60;
 if(d.id==='am-coffee-enjoy'&&(reduced||c?.work))seconds=Math.min(seconds,5*60);
 const status=h?.status==='done'?'done':h?.status==='cancelled'?'omitted':['deferred','partial'].includes(h?.status)&&h.ready>now?'deferred':'pending';
 const partialSeconds=records(s,d,date).filter(h=>h.status==='partial').reduce((n,h)=>n+(h.seconds||0),0);
 seconds=Math.max(30,seconds-partialSeconds);
 return {...d,applicable:applicable&&cfg!==-1,cfg,automatic:automatic&&cfg!==-1,manualDue,status,ready:h?.ready??now,seconds,partialSeconds};
}
export function routineReduced(s,anchor,now){
 const date=dateOf(now),c=s.contexts?.[date];
 const next=s.tasks.filter(t=>t.fixedStart!=null&&t.fixedEnd>now&&t.date===date).sort((a,b)=>a.fixedStart-b.fixedStart)[0];
 return anchor==='morning-wash'&&(c?.train||c?.work)||anchor==='nightcare'&&(minute(now)>=1320||minute(now)>=1275&&s.tasks.some(t=>t.catalogKey==='dinner'&&t.date===date))||next&&next.fixedStart-now<20*60000;
}
export function blockSteps(s,key,now){return memo(s,'block:'+key+':'+now,()=>blockStepsUncached(s,key,now));}
function blockStepsUncached(s,key,now){
 const a=anchorKey(key), reduced=!!routineReduced(s,a,now);
 return ALL_ROUTINE_STEPS.filter(d=>d.anchor===a).map(d=>routineStepState(s,d,now,{reduced}));
}
export function blockSeconds(s,key,now){
 return blockSteps(s,key,now).filter(d=>d.applicable&&d.automatic&&['pending','deferred'].includes(d.status)).reduce((n,d)=>n+d.seconds,0);
}
export function routineGroups(s,now){
 return ['wake','dress','close','night'].map(group=>({group,steps:learnedOrder(s,ALL_ROUTINE_STEPS.filter(d=>d.group===group).map(d=>routineStepState(s,d,now,{reduced:d.anchor?!!routineReduced(s,d.anchor,now):false})),now)}));
}

// Planning phases, not new activities: all records retain their original step / catalogue IDs.
export const MORNING_PHASES=[
 ['blinds','Dormitorio · abrir persianas',['am-blinds']],
 ['bathroom','Ir al baño',['am-bathroom']],
 ['wash','Agua e higiene básica',['am-water','am-face','am-brush']],
 ['coffee-prepare','Preparar café',['am-coffee-prepare']],
 ['coffee-enjoy','Disfrutar del café',['am-coffee-enjoy','am-agenda','am-messages']],
 ['teeth','Cepillarse los dientes',['am-teeth']]
];
const phaseByStep=new Map(MORNING_PHASES.flatMap(([p,,ids])=>ids.map(id=>[id,p])));
export const phaseOf=id=>phaseByStep.get(id);
export function learnedOrder(s,steps,now){
 const loc=s.contexts?.[dateOf(now)]?.location;
 // Learn only interchangeable neighbours; bathroom first, and coffee before agenda/messages.
 const flexible=new Set(['am-water','am-face','am-brush','am-agenda','am-messages']);
 const ranks=new Map(), samples=new Map();
 for(const h of s.history.slice(-400))if(h.status==='done'&&h.routineKey&&h.location===loc&&h.routineDate!==dateOf(now)){
   const phase=phaseOf(h.routineKey);if(!phase)continue;
   const key=h.routineDate+':'+phase;const arr=samples.get(key)||[];if(!arr.includes(h.routineKey))arr.push(h.routineKey);samples.set(key,arr);
 }
 for(const ids of samples.values())for(const [i,id] of ids.entries())if(flexible.has(id)){const a=ranks.get(id)||[];a.push(i);ranks.set(id,a)}
 const med=id=>{const a=ranks.get(id);return a?.length>=3?[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)]:null};
 return [...steps].sort((a,b)=>{if(!flexible.has(a.id)||!flexible.has(b.id)||phaseOf(a.id)!==phaseOf(b.id))return 0;const x=med(a.id),y=med(b.id);return x!=null&&y!=null?x-y:0});
}
export function morningPhases(s,t,now,omitStep=null){
 // Before showering, choose the clothes and carry them to the bathroom.
 // Both rows are forecast slices of the original persisted care anchor.
 if(['care','gym-late-care'].includes(t.catalogKey)&&!t.customDuration&&!t.partial&&!t.explicitTomorrow&&!s.preferences?.durations?.[t.catalogKey]){
   const all=blockSteps(s,t.catalogKey,now).filter(d=>d.id!==omitStep&&d.applicable&&d.automatic&&['pending','deferred'].includes(d.status));
   const outfit=all.find(d=>d.id==='am-outfit'),dry=all.find(d=>d.id==='am-hair-dry');
   const rows=[], add=(phase,part,name=t.name)=>{if(part.length)rows.push({...t,id:'routine:'+t.id+':'+phase,routineAnchorId:t.id,routinePhase:phase,name,seconds:part.reduce((n,d)=>n+d.seconds,0),ready:Math.max(t.ready??now,...part.map(d=>d.status==='deferred'?d.ready:now)),routineSteps:part.map(d=>({id:d.id,name:d.name,seconds:d.seconds}))});};
   if(outfit)add('outfit',[outfit],outfit.name);
   if(dry)add('hair-dry',[dry],dry.name);
   add('dress-after',all.filter(d=>d!==outfit&&d!==dry&&d.status==='pending'));
   // Independent readiness: one deferred step cannot hold the other steps.
   for(const d of all.filter(d=>d.status==='deferred'&&d!==outfit&&d!==dry))add('dress-later',[d],d.name);
   return rows.map((r,i)=>r.routinePhase==='dress-later'?{...r,id:r.id+':'+i}:r);
 }
 if(t.catalogKey==='nightcare'&&!t.customDuration&&!t.partial&&!t.explicitTomorrow&&!s.preferences?.durations?.nightcare){
   const all=blockSteps(s,t.catalogKey,now).filter(d=>d.id!==omitStep&&d.applicable&&d.automatic&&['pending','deferred'].includes(d.status));
   if(all.some(d=>d.status==='deferred')){
     const parts=[all.filter(d=>d.status==='pending'),...all.filter(d=>d.status==='deferred').map(d=>[d])].filter(a=>a.length);
     return parts.map((part,i)=>({...t,id:'routine:'+t.id+':night:'+i,routineAnchorId:t.id,routinePhase:'night',seconds:part.reduce((n,d)=>n+d.seconds,0),ready:Math.max(t.ready??now,...part.map(d=>d.status==='deferred'?d.ready:now)),routineSteps:part.map(d=>({id:d.id,name:d.name,seconds:d.seconds}))}));
   }
 }

 if(!['morning-wash','coffee'].includes(t.catalogKey)||t.customDuration||t.partial||t.explicitTomorrow||s.preferences?.durations?.[t.catalogKey])return [t];
 const steps=blockSteps(s,t.catalogKey,now).filter(d=>d.id!==omitStep&&d.applicable&&d.automatic&&['pending','deferred'].includes(d.status));
 const rows=[];
 for(const [phase,name,ids] of MORNING_PHASES){
   const selected=learnedOrder(s,steps.filter(d=>ids.includes(d.id)),now);
   // A deferred step does not postpone the other steps in its phase.
   for(const [suffix,part] of [['',selected.filter(d=>d.status==='pending')],['-later',selected.filter(d=>d.status==='deferred')]]){
     if(!part.length)continue;
     rows.push({...t,id:'routine:'+t.id+':'+phase+suffix,routineAnchorId:t.id,routinePhase:phase,name:part.length===1?part[0].name:phase==='coffee-enjoy'&&!part.some(d=>d.id==='am-coffee-enjoy')?'Revisar agenda y mensajes':name,seconds:part.reduce((n,d)=>n+d.seconds,0),ready:Math.max(t.ready??now,...part.map(d=>d.status==='deferred'?d.ready:now)),routineSteps:part.map(d=>({id:d.id,name:d.name,seconds:d.seconds}))});
   }
 }
 return rows;
}

// The first bathroom visit is a prerequisite, independent of learned durations or phases.
export function bathroomPending(s,now){
 const d=routineStepState(s,stepDefinition('am-bathroom'),now);
 const anchor=s.tasks.find(t=>t.catalogKey==='morning-wash'&&t.date<=dateOf(now));
 if(!anchor||!d.applicable||!d.automatic||!['pending','deferred'].includes(d.status))return false;
 const exclusions=s.excluded??[];
 return !['catalog:morning-wash','aseo matinal',anchor.name?.trim().toLocaleLowerCase('es')].some(k=>exclusions.includes(k));
}

