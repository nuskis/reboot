// Three-way merge of snapshots with a known common ancestor. Never guess a
// resolution when identities, a timer, or a real decision are ambiguous.
import {definition,intentional} from './catalog.js?v=0.14.4';
import {isRoutineAnchor} from './routines.js?v=0.14.4';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const fail=()=>{throw Error('Cambios incompatibles')};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function field(base,local,remote){
 if(equal(local,remote))return local;
 if(equal(local,base))return remote;
 if(equal(remote,base))return local;
 if((base===undefined||object(base))&&object(local)&&object(remote)){
  const out={};for(const k of new Set([...Object.keys(base||{}),...Object.keys(local),...Object.keys(remote)])){
   const v=field(base?.[k],local[k],remote[k]);if(v!==undefined)out[k]=v;
  }return out;
 }return fail();
}
const pristine=t=>t&&definition(t.catalogKey)&&!intentional(t)&&t.fixedStart==null&&!t.tripId&&!t.prepareFor;
const occurrence=t=>[t.catalogKey,t.date,t.location||''].join('|');
const without=(t,...keys)=>Object.fromEntries(Object.entries(t).filter(([k])=>!keys.includes(k)));
const atomic=(b,l,r)=>equal(l,r)?l:equal(l,b)?r:equal(r,b)?l:fail();
const taskMap=s=>new Map(s.tasks.map(t=>[t.id,t]));
const sameRoutine=(a,b)=>a.routineKey&&a.routineKey===b.routineKey&&a.routineDate===b.routineDate&&a.location===b.location;
const plainDone=h=>h.status==='done'&&h.seconds==null&&!h.reason;
const sameRecord=(a,b)=>sameRoutine(a,b)||a.id===b.id&&!a.routineKey&&!b.routineKey;
// A conservative set of independent effects, not a general guess about
// historical records. Morning hygiene/coffee and shower/dressing are separate
// except for their actual explicit dependencies; keep all other routine steps
// in the same family. A hobby is independent only if it has no dependency.
const wakeSteps=new Set(['am-blinds','am-water','am-bathroom','am-face','am-brush','am-teeth']);
const showers=new Set(['shower','gym-late-shower','pole-before-shower','pole-shower']);
function effect(h){
 const key=h.catalogKey,d=definition(key);
 if(h.tripId||h.trip||h.sport||h.prepareFor||h.planPrepFor||h.hairWashIncluded||h.reason==='plan-preparation'||h.reason==='included-in-shower'||h.task?.tripId||h.task?.sport||h.task?.prepareFor||h.task?.planPrepFor)return null;
 if(wakeSteps.has(h.routineKey)||h.reason==='routine-resolved'&&key==='morning-wash')return 'wake';
 if(showers.has(key))return 'shower';
 if(d?.hobby&&!d.after&&!d.dependent&&!d.prepFor&&!d.requires)return 'hobby:'+key;
 if(!key&&!h.routineKey&&h.task&&h.task.id===h.id&&!h.task.catalogKey)return 'manual:'+h.id;
 return null;
}
function independent(a,b){
 if(a.id===b.id||sameRoutine(a,b))return false;
 if(a.status!=='done'||b.status!=='done')return false;
 const x=effect(a),y=effect(b);
 return !!x&&!!y&&x!==y;
}
export function mergeConcurrent(base,local,remote,report=()=>{}){
 try{
  if(![base,local,remote].every(s=>s?.schema===1&&Number.isSafeInteger(s.nextId)))return null;
  // A correction removes exact existing completions, leaving all other records
  // in order. Changed/reordered records cannot be interpreted as corrections.
  const split=history=>{
   let i=0;const removed=[];
   for(let j=0;j<base.history.length;j++){
    const h=base.history[j];
    if(equal(h,history[i]))i++;
    else if(h.status==='done')removed.push(j);
    else fail();
   }
   return {removed,added:history.slice(i)};
  };
  const ls=split(local.history),rs=split(remote.history);
  // Check every removed record against every other-device realization.
  // Never infer independence for unknown or potentially dependent effects.
  if(ls.removed.some(i=>rs.added.some(h=>!independent(base.history[i],h)))||
     rs.removed.some(i=>ls.added.some(h=>!independent(base.history[i],h)))){
   report('Una corrección coincide con otro registro que podría depender de ella.');return null;
  }
  const removed=new Set([...ls.removed,...rs.removed]);
  const retained=base.history.filter((_,i)=>!removed.has(i));
  const b=taskMap(base),r=taskMap(remote),l=structuredClone(local),ids=new Map();
  let next=Math.max(base.nextId,local.nextId,remote.nextId);
  // New numeric IDs were formerly allocated by both devices from the same
  // counter. Remap every independently allocated local identity, including
  // trip references and history, before considering changes to shared rows.
  const newIds=new Set([...l.tasks,...ls.added].map(t=>t.id).filter(id=>Number.isSafeInteger(id)&&id>=base.nextId));
  for(const id of newIds)ids.set(id,next++);
  for(const t of l.tasks){
   if(!newIds.has(t.id)||!pristine(t)||l.active?.id===t.id)continue;
   const equivalent=remote.tasks.find(x=>x.id>=base.nextId&&pristine(x)&&remote.active?.id!==x.id&&occurrence(t)===occurrence(x)&&equal(without(t,'id','ready'),without(x,'id','ready')));
   if(equivalent)ids.set(t.id,equivalent.id);
  }
  const remap=t=>{if(!t)return t;const x={...t};for(const k of ['id','tripId','planPrepFor','hairWashId','parentCompletionId','laundryLoadId'])if(ids.has(x[k]))x[k]=ids.get(x[k]);if(x.closedPrep)x.closedPrep=remap(x.closedPrep);if(x.task)x.task=remap(x.task);return x};
  l.tasks=l.tasks.map(t=>{const x=remap(t);const equivalent=r.get(x.id);return equivalent&&t.id>=base.nextId&&pristine(t)&&pristine(equivalent)&&occurrence(t)===occurrence(equivalent)?equivalent:x});
  l.active=remap(l.active);l.history=[...retained,...ls.added.map(remap)];
  // The food ledger references the newly allocated planner realization too.
  for(const e of [...(l.foodData?.[0]?.events??[]),...(l.foodData?.[0]?.block?.events??[])]){const ref=e.plannerRecord;if(ref&&ids.has(ref.id)&&ls.added.some(h=>h.id===ref.id&&h.at===ref.at))e.plannerRecord={...ref,id:ids.get(ref.id)};}

  const lh=ls.added.map(remap),rh=rs.added;
  // A changed context can invalidate a concurrent action. Preserve both copies
  // rather than silently reinterpret where or when the action was performed.
  if(!equal(local.contexts,base.contexts)&&(rh.length||rs.removed.length)||!equal(remote.contexts,base.contexts)&&(lh.length||ls.removed.length))return null;
  const mergedHistory=[...rh];
  for(const h of lh){
   const matches=rh.filter(x=>sameRecord(h,x));
   if(matches.length){if(matches.some(x=>equal(x,h)||plainDone(x)&&plainDone(h)))continue;return null;}
   mergedHistory.push(h);
  }
  const lm=taskMap(l),tasks=[];
  for(const id of new Set([...b.keys(),...r.keys(),...lm.keys()])){
   const before=b.get(id),left=lm.get(id),right=r.get(id);let t;
   // Ready timestamps of the same routine anchor are derived from the
   // individual steps. A concurrent step completion may change only ready.
   if(before&&left&&right&&isRoutineAnchor(before.catalogKey)&&equal(without(left,'ready'),without(before,'ready'))&&equal(without(right,'ready'),without(before,'ready')))t={...before,ready:Math.min(left.ready,right.ready)};
   else if(before&&!left&&right?.deferred&&lh.some(h=>h.id===id&&h.status==='done'&&h.reason!=='routine-resolved')&&equal(without(right,'ready','deferred','dueSince','date'),without(before,'ready','deferred','dueSince','date')))t=undefined;
   else if(before&&!right&&left?.deferred&&rh.some(h=>h.id===id&&h.status==='done'&&h.reason!=='routine-resolved')&&equal(without(left,'ready','deferred','dueSince','date'),without(before,'ready','deferred','dueSince','date')))t=undefined;
   else t=atomic(before,left,right);
   if(t)tasks.push(t);
  }
  const active=field(base.active,l.active,remote.active);
  if(active&&(!tasks.some(t=>t.id===active.id)||active.hairWashId&&!tasks.some(t=>t.id===active.hairWashId&&t.catalogKey==='hair-wash')))return null;
  // Do not merge two independent starts, or an edit/removal of the task that
  // became active on the other device.
  if(!equal(l.active,base.active)&&!equal(remote.active,base.active)&&!equal(l.active,remote.active))return null;
  if(active&&base.active?.id!==active.id){const id=active.id;if(l.active?.id===id&&!equal(r.get(id),b.get(id))||remote.active?.id===id&&!equal(lm.get(id),b.get(id)))return null;}
  // Two independent plans may be individually valid and overlap together.
  const plans=tasks.filter(t=>t.fixedStart!=null).sort((a,b)=>a.fixedStart-b.fixedStart);
  if(plans.some((t,i)=>i&&plans[i-1].fixedEnd>t.fixedStart))return null;
  if(plans.some((t,i)=>t.sport==='pole'&&plans.slice(0,i).some(p=>p.sport==='pole'&&p.date===t.date)))return null;
  const auto=tasks.filter(t=>t.catalogKey&&!t.tripId&&!t.prepareFor);if(new Set(auto.map(t=>t.catalogKey)).size!==auto.length)return null;
  const rest=s=>without(s,'nextId','tasks','history','active','excluded','economyData');
  const economyData=atomic(base.economyData,l.economyData,remote.economyData);
  if(!equal(l.excluded,base.excluded)&&(rh.length||rs.removed.length)||!equal(remote.excluded,base.excluded)&&(lh.length||ls.removed.length))return null;
  const result={...field(rest(base),rest(l),rest(remote)),nextId:next,tasks,active,excluded:[...new Set([...remote.excluded,...l.excluded])],history:[...retained,...mergedHistory.sort((a,b)=>a.at-b.at)]};
  if(economyData!==undefined)result.economyData=economyData;
  const changedClosed=!equal(result.closed,base.closed);
  if(changedClosed&&(!equal(local.closed,base.closed)&&(rh.length||rs.removed.length)||!equal(remote.closed,base.closed)&&(lh.length||ls.removed.length)))return null;
  return result;
 }catch{report('Cambios incompatibles en actividades, preferencias o planificación.');return null;}
}

