import {routineStepState,stepDefinition} from './routines.js?v=0.12.11';
const day=now=>{const d=new Date(now);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export const PREPARATION_MODES=['none','basic','complete'];
const keys={basic:['am-outfit','am-dress'],complete:['am-outfit','am-dress','am-hair','am-makeup']};
// Preparation choices are explicit per appointment. Existing plans retain no preparation.
export function syncPlanPreparation(state,now){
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
 const obsolete=s.tasks.filter(t=>t.planPrepFor&&!used.has(t.id)&&t.id!==s.active?.id);
 if(obsolete.length){const ids=new Set(obsolete.map(t=>t.id));edit().tasks=s.tasks.filter(t=>!ids.has(t.id));}
 return s;
}
export function acknowledgePlanPreparation(s,t,now){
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

