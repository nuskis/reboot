import {mealPreparationMinutes} from './food.js?v=0.16.0';
import {hairWashFor,maskReady,hairConfig,SHOWER_KEYS} from './care-planning.js?v=0.16.0';
import {domesticNeed,homePrerequisites,curtainsReady,laundryBlocksWash,laundryGap,laundryPhaseFor,laundryKey,laundryTextilesDue,kitchenAfterUse} from './home-planning.js?v=0.16.0';
import {memo,catalogHistory,matchingHistory} from './planning-cache.js?v=0.16.0';
import {goalBoost,workWindows,leisureGoalPending} from './goals.js?v=0.16.0';
import {facialPeriod,isRoutineAnchor,blockSeconds,blockSteps,morningPhases,bathroomPending} from './routines.js?v=0.16.0';
import {MEALS,definition,area,intentional,kind,realPending,continuableHobby,GYM_KEYS,POLE_KEYS,frequencyLead,exploratoryDelay} from './catalog.js?v=0.16.0';
export const MIN=60000;
export function day(now=Date.now(),offset=0){const d=new Date(now);d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function stamp(now,minutes){const d=new Date(now);d.setHours(0,minutes,0,0);return d.getTime()}
export function minute(at){const d=new Date(at);return d.getHours()*60+d.getMinutes()}
const match=(h,t)=>h.catalogKey===t.catalogKey&&!!t.catalogKey||!t.catalogKey&&h.id===t.id;
const completed=(s,key,now)=>memo(s,'completed:'+key+':'+now,()=>catalogHistory(s,key).findLast(h=>h.status==='done'&&day(h.at)===day(now)));
const events=(s,now)=>s.tasks.filter(t=>t.fixedStart!=null&&day(t.fixedStart)===day(now));
export function returnedBeforeTraining(s,now){const back=completed(s,'gym-back',now),out=completed(s,'gym-out',now);return !!back&&back.at>=(out?.at??0);}
export const workActivity=t=>t?.catalogKey==='work'||t?.sport==='work';
export const workRowSeconds=rows=>rows.filter(r=>workActivity(r.task)).reduce((n,r)=>n+r.seconds,0);
// Forecast credits only the usable future portion, never an unconfirmed past meeting.
export function forecastMeetingSeconds(s,now){
 const active=s.tasks.find(t=>t.id===s.active?.id),busyUntil=active?Math.max(now,s.active.started+(s.active.segmentSeconds||active.seconds)*1000):now;
 return events(s,now).filter(t=>t.sport==='work'&&(t.fixedEnd>now||t.id===s.active?.id)).reduce((n,t)=>n+(t.id===s.active?.id?(s.active.segmentSeconds||t.seconds):Math.max(0,Math.ceil((t.fixedEnd-Math.max(busyUntil,t.fixedStart))/1000))),0);
}
const wakeStart=(s,now)=>{const wake=s.preferences?.wake?.[day(now)]??s.preferences?.wake?.default;return Number.isInteger(wake)&&wake<360?stamp(now,wake):null;};
export function sleepEnd(s,now){return memo(s,JSON.stringify(['sleep',now]),()=>sleepEndUncached(s,now));}
function sleepEndUncached(s,now){
  const work=!!s.contexts?.[day(now)]?.work, type=work?'work':'free', cfg=s.preferences?.sleep||{};
  const bedtime=m=>stamp(now,m<360?m+1440:m);
  if(cfg[day(now)]!=null)return bedtime(cfg[day(now)]);
  if(cfg[type]!=null)return bedtime(cfg[type]);
  const samples=catalogHistory(s,'sleep').filter(h=>h.status==='done'&&!!s.contexts?.[day(h.at)]?.work===work).slice(-8).map(h=>minute(h.at)).filter(m=>m>=1080||m<360).map(m=>m<360?m+1440:m);
  return stamp(now,samples.length>=3?Math.round(samples.sort((a,b)=>a-b)[Math.floor(samples.length/2)]/5)*5:work?1350:1380);
}

export function sleepRecommendation(s,now,at=now,projected=[]){
  const end=sleepEnd(s,now), cfg=s.preferences?.wake||{};
  // No inferred alarm: only use an explicitly configured next-morning wake time.
  const wake=cfg[day(now,1)]??cfg.default;
  const target=s.preferences?.sleepMinutes;
  const wakeLimit=Number.isInteger(wake)&&Number.isInteger(target)?stamp(now,1440+wake)-target*MIN:Infinity;
  return Math.min(end-45*MIN,wakeLimit);
}
export const nightMode=(s,now)=>!!completed(s,'nightcare',now);
const atDayDistance=(a,b)=>Math.round((stamp(b,0)-stamp(a,0))/86400000);
const latestDone=(s,key)=>catalogHistory(s,key).findLast(h=>h.status==='done')?.at;
const effortOf=t=>definition(t.catalogKey)?.effort??(t.fixedStart!=null?2:1);
const durationOf=h=>h.seconds??(definition(h.catalogKey)?.minutes??15)*60;
export function recentEffort(s,at,projected=[]){
  const done=[...memo(s,'effort:'+at,()=>s.history.filter(h=>!h.concurrent&&['done','partial'].includes(h.status)&&h.at<=at&&h.at>=at-120*MIN)),...projected.map(x=>({...x.task,at:x.end,seconds:x.seconds}))].filter(h=>h.at<=at&&h.at>=at-120*MIN);
  const rest=Math.max(0,...done.filter(h=>h.catalogKey==='rest').map(h=>h.at));
  return done.filter(h=>h.at>rest&&effortOf(h)>=2).reduce((n,h)=>n+durationOf(h),0);
}
export function breakMinutes(s,at,projected=[]){
  const effort=recentEffort(s,at,projected);
  return effort>=100*60?20:effort>=50*60?10:5;
}
export function laundryOpen(s,location,now){return laundryBlocksWash(s,location,now);}
function homeLimit(s,now){
  const c=s.contexts?.[day(now)];
  if(!c||c.location==='other')return 0;
  const busy=Number(c.work)+Number(c.train);
  const base=c.location==='mataro'?30:90;
  return Math.max(0,base-busy*(c.location==='mataro'?10:20));
}
// Only recorded stays count (including today's declared context), not calendar absence.
export function houseNeed(s,t,now){return memo(s,JSON.stringify(['house',now,t.catalogKey,t.location,intentional(t),t.foodAction?.kind]),()=>houseNeedUncached(s,t,now));}
function houseNeedUncached(s,t,now){
  const d=definition(t.catalogKey),today=day(now);
  if(t.catalogKey?.startsWith('laundry:')&&laundryTextilesDue(s,t.location,now))return {due:true,score:26};
  if(t.foodAction?.kind==='shop')return {due:true,score:40};
  if(d?.priority!=='maintenance')return {due:true,score:0};
  if(d.homeKind){const need=domesticNeed(s,d,now,frequencyLead(d));return {...need,due:need.due||need.early||intentional(t)||t.homePrerequisite||t.homeMealRepeat||kitchenAfterUse(s,d,now)||!!d.homeCurtains};}
  const last=s.history.findLast(h=>(h.catalogKey===t.catalogKey||d.supersedes&&h.catalogKey===d.supersedes)&&h.status==='done');
  const lastDate=last?day(last.at):null;
  const visits=Object.entries(s.contexts??{}).filter(([date,c])=>date<=today&&(!lastDate||date>lastDate)&&c.location===t.location).length;
  const interval=t.catalogKey.startsWith('laundry:')?2:d.interval;
  const phase=1+[...t.catalogKey].reduce((n,c)=>n+c.charCodeAt(0),0)%Math.min(interval,4);
  return {due:intentional(t)||(last?visits>=interval:visits>=phase),score:Math.min(12,visits*2),visits};
}
function returnDay(s,now){
  const today=day(now),loc=s.contexts?.[today]?.location;
  const prior=Object.entries(s.contexts??{}).filter(([date])=>date<today).sort(([a],[b])=>b.localeCompare(a))[0];
  return !!prior&&prior[1].location!==loc&&Object.entries(s.contexts??{}).some(([date,c])=>date<today&&c.location===loc);
}
export function travelMinutes(s,key,now){return memo(s,JSON.stringify(['travel',now,key]),()=>travelMinutesUncached(s,key,now));}
function travelMinutesUncached(s,key,now){
  const loc=s.contexts?.[day(now)]?.location, pole=key.startsWith('pole-');
  const defaults=pole?{valladolid:30,mataro:15}:{valladolid:15,mataro:20};
  const v=s.preferences?.travel?.[loc]?.[key];
  if(Number.isInteger(v))return v;
  const samples=catalogHistory(s,key).filter(h=>h.status==='done'&&h.seconds>0&&h.seconds<=120*60&&s.contexts?.[day(h.at)]?.location===loc).slice(-7).map(h=>Math.ceil(h.seconds/60)).sort((a,b)=>a-b);
  return samples.length>=3?samples[Math.floor(samples.length/2)]:defaults[loc]??null;
}
const isTravel=k=>['gym-out','gym-back','pole-out','pole-back'].includes(k);
export function estimate(s,t,now){return memo(s,JSON.stringify(['estimate',now,t.catalogKey,t.id,t.seconds,t.routinePhase,t.fixedStart,t.customDuration,t.partial,t.mealCombined]),()=>estimateUncached(s,t,now));}
function estimateUncached(s,t,now){
  if(t.routinePhase)return t.seconds;
  if(MEALS.some(m=>m.key===t.catalogKey)&&!t.customDuration&&!t.partial&&t.fixedStart==null){
    if(t.id===s.active?.id)return s.active.segmentSeconds??t.seconds;
    const explicitTotal=s.preferences?.durations?.['meal-total:'+t.catalogKey];if(Number.isFinite(explicitTotal)&&explicitTotal>0)return explicitTotal;
    // Previously measured consumption is distinct from a combined execution.
    // Preserve legacy explicitly recorded preparation; never add twice.
    const d=definition(t.catalogKey),prepKey=t.catalogKey==='breakfast'?'prep-breakfast':'prep-'+t.catalogKey+':'+s.contexts?.[day(now)]?.location;
    const separate=s.tasks.some(x=>x.catalogKey===prepKey&&x.id===s.active?.id)||completed(s,prepKey,now);
    const base=s.preferences?.durations?.[t.catalogKey]??d.minutes*60;
    const samples=matchingHistory(s,t).filter(h=>h.status==='done'&&h.seconds>0&&!h.task?.mealCombined&&!h.mealCombined&&h.at<=now&&h.seconds<=4*d.minutes*60&&!!s.contexts?.[day(h.at)]?.work===!!s.contexts?.[day(now)]?.work&&s.contexts?.[day(h.at)]?.location===s.contexts?.[day(now)]?.location).slice(-7).map(h=>h.seconds).sort((a,b)=>a-b);
    const consumption=s.preferences?.durations?.[t.catalogKey]??(samples.length>=3?samples[Math.floor(samples.length/2)]:base);
    return consumption+(separate||s.preferences?.mealPrep?.[day(now)]?.[t.catalogKey]==='no'?0:mealPreparationMinutes(s,t,now)*60);
  }
  if(t.fixedStart!=null||t.customDuration||t.partial||t.hairWashId||!t.catalogKey||t.catalogKey==='work')return t.seconds;
  if(t.catalogKey?.startsWith('air:')&&!s.preferences?.durations?.[t.catalogKey])return 60;
  if(isTravel(t.catalogKey))return (travelMinutes(s,t.catalogKey,now)??t.seconds/60)*60;
  const hair=hairWashFor(s,t,now);if(hair){const base=s.preferences?.durations?.[t.catalogKey]??definition(t.catalogKey)?.minutes*60??t.seconds;return base+hair.seconds;}
  const corrected=s.preferences?.durations?.[t.catalogKey];if(Number.isFinite(corrected)&&corrected>0)return corrected;
  if(t.catalogKey==='training'&&s.contexts?.[day(now)]?.location==='mataro'&&!matchingHistory(s,t).some(h=>h.status==='done'&&s.contexts?.[day(h.at)]?.location==='mataro'))return 120*60;
  if(isRoutineAnchor(t.catalogKey)){
    const seconds=blockSeconds(s,t.catalogKey,now);
    if(seconds>0)return seconds;
    // A legacy aggregate already explicitly started/edited stays intact; later
    // post-gym care retains a short change when all morning steps were recorded.
    if(t.catalogKey==='gym-late-care')return 10*60;
    return 0;
  }
  if(t.catalogKey==='care'){
    const c=s.contexts?.[day(now)], outing=c?.train||events(s,now).some(p=>p.fixedEnd>now&&p.fixedStart<stamp(now,780));
    return (outing?25:c?.work?15:20)*60;
  }
  if(t.catalogKey==='rest')return Math.max(10,breakMinutes(s,now))*60;
  const samples=[], portions=new Map();
  for(const h of matchingHistory(s,t)){
    if(h.at>now||h.concurrent)continue;
    if(h.status==='partial'&&h.id!=null){const prior=portions.get(h.id)??0;portions.set(h.id,Number.isFinite(h.seconds)&&h.seconds>=0?prior+h.seconds:NaN);continue;}
    if(h.status!=='done')continue;
    const prefix=portions.get(h.id),seconds=(prefix??0)+h.seconds;portions.delete(h.id);
    if(!h.hairWashIncluded&&h.seconds>0&&Number.isFinite(seconds)&&seconds<=4*t.seconds&&!(h.task?.partial&&prefix==null)&&!!s.contexts?.[day(h.at)]?.work===!!s.contexts?.[day(now)]?.work&&s.contexts?.[day(h.at)]?.location===s.contexts?.[day(now)]?.location)samples.push(seconds);
  }
  if(samples.length>7)samples.splice(0,samples.length-7);
  if(samples.length<3)return t.seconds;
  samples.sort((a,b)=>a-b);
  return Math.max({'series':20*60,'film':30*60}[t.catalogKey]??60,Math.round(samples[Math.floor(samples.length/2)]/60)*60);
}
// A window is a preferred range, with a bounded extension (60 min main, 30 min
// intermediate). Expiry affects automatic suggestions only, never actual records.
export function mealDeadline(s,t,now){
  const d=definition(t.catalogKey);
  const meal=d?.prepFor?definition(d.prepFor):d;
  if(!meal?.window)return Infinity;
  const cutoff=Number.isFinite(t.mealAt)&&(MEALS.some(m=>m.key===t.catalogKey)||t.catalogKey==='prebreakfast')?t.mealAt+estimate(s,t,now)*1000:meal.key==='prebreakfast'?stamp(now,720):meal.key==='breakfast'?(completed(s,'prebreakfast',now)&&completed(s,'gym-back',now)&&completed(s,'gym-back',now).at<stamp(now,720)&&now<stamp(now,720)?stamp(now,780):stamp(now,720)):stamp(now,meal.window[1]+(meal.main?60:30));
  if(!d.prepFor)return cutoff;
  const target=s.tasks.find(x=>x.catalogKey===meal.key&&x.date<=day(now))??{catalogKey:meal.key,seconds:meal.minutes*60};
  return cutoff-estimate(s,target,now)*1000;
}
export function mealFits(s,t,now,at=now){
  const deadline=mealDeadline(s,t,now);
  if(t.mealAt==null&&t.catalogKey==='prebreakfast'&&completed(s,'breakfast',now))return false;
  if(t.mealAt==null&&t.catalogKey==='midmorning'&&((now>=stamp(now,720)&&!completed(s,'breakfast',now)&&s.tasks.some(x=>x.catalogKey==='lunch'&&x.date===day(now)))||(completed(s,'gym-back',now)?.at??0)>=stamp(now,720)&&!completed(s,'breakfast',now)))return false;
  if(!Number.isFinite(deadline))return true;
  if(t.date&&t.date<day(now))return false;
  const seconds=estimate(s,{...t,seconds:t.seconds??definition(t.catalogKey).minutes*60},now);
  return Math.max(at,t.ready??at)+seconds*1000<=deadline;
}
// An activity's temporal constraint is independent of recurrence and location.
export function activityWindow(s,t,now){return memo(s,JSON.stringify(['window',now,t.catalogKey,t.fixedStart,t.fixedEnd,t.voluntary,t.mealAt]),()=>activityWindowUncached(s,t,now));}
function activityWindowUncached(s,t,now){
  const d=definition(t.catalogKey), bedtime=sleepEnd(s,now);
  if(t.fixedStart!=null)return {start:t.fixedStart,end:t.fixedEnd};
  if(t.voluntary){
    const opening=t.catalogKey==='training'?stamp(now,s.contexts?.[day(now)]?.location==='valladolid'?390:420):stamp(now,0);
    return {start:opening,end:stamp(now,1440)};
  }
  let start=stamp(now,0),end=bedtime;
  if(d?.window){start=t.mealAt??stamp(now,d.window[0]);end=Math.min(end,mealDeadline(s,t,now));}
  else if(d?.prepFor){start=stamp(now,definition(d.prepFor).window[0]-45);end=Math.min(end,mealDeadline(s,t,now));}
  else if(t.catalogKey==='nightcare'){start=Math.max(stamp(now,0),s.preferences?.earlyNight?.[day(now)]??Math.min(bedtime-120*MIN,sleepRecommendation(s,now)-30*MIN-Math.max(0,blockSeconds(s,'nightcare',now))*1000));}
  else if(d?.beforeBed){start=Math.max(stamp(now,0),t.catalogKey==='sleep'?Math.min(bedtime-45*MIN,sleepRecommendation(s,now)):Math.min(bedtime-d.beforeBed*MIN,sleepRecommendation(s,now)-30*MIN));}
  else if(d?.hours&&!(t.voluntary&&d.hobby&&d.key!=='museum'&&d.key!=='plant-hobby')){start=stamp(now,d.hours[0]);end=Math.min(end,stamp(now,d.hours[1]));}
  // Explicit early waking advances quiet wake-related steps only, not commercial
  // opening hours, gym access, work windows or noisy household activities.
  const wake=wakeStart(s,now);
  if(t.catalogKey==='lunch'&&t.mealAt==null&&now>=stamp(now,720)&&!completed(s,'breakfast',now))start=stamp(now,720);
  if(wake!=null&&(['morning-wash','coffee','care','shower','gym-prepare','gym-out','prebreakfast','prep-breakfast'].includes(t.catalogKey)||/^(bed|air|close-window):/.test(t.catalogKey??'')))start=Math.min(start,wake);
  if(t.catalogKey==='training'&&s.contexts?.[day(now)]?.location==='valladolid')start=stamp(now,390);
  if(t.catalogKey==='care'&&completed(s,'training',now))end=Math.min(bedtime,Math.max(end,completed(s,'training',now).at+180*MIN));
  if(t.catalogKey==='shower'){
    const trained=Math.max(completed(s,'training',now)?.at??0,completed(s,'pole',now)?.at??0);
    if(trained){start=Math.max(start,trained);end=Math.min(end,trained+120*MIN);}
    else end=Math.min(end,stamp(now,780));
  }
  // An explicit commitment retains its exact start and end, even after bedtime.
  if(t.catalogKey?.startsWith('trash:')||t.catalogKey?.startsWith('shopping:')){
    const dep=events(s,now).find(p=>p.fixedStart>=now&&['travel','pole'].includes(p.sport));
    if(dep)start=Math.min(start,Math.max(now,dep.fixedStart-90*MIN));
  }
  if(t.fixedStart!=null)return {start:t.fixedStart,end:t.fixedEnd};
  if(['work','professional-learning'].includes(t.catalogKey)){const slots=workWindows(s,now);if(slots?.length){start=t.catalogKey==='work'&&t.voluntary?stamp(now,slots[0][0]):Math.max(start,stamp(now,slots[0][0]));end=t.catalogKey==='work'&&t.voluntary?Math.min(bedtime,stamp(now,slots.at(-1)[1])):Math.min(end,stamp(now,slots.at(-1)[1]));}else if(t.catalogKey==='work'&&t.voluntary&&slots==null){start=stamp(now,0);end=bedtime;}}
  if(d?.preply==='before'&&!intentional(t)){
    const next=events(s,now).filter(x=>x.sport==='english'&&x.fixedStart>now).sort((a,b)=>a.fixedStart-b.fixedStart)[0];
    end=Math.min(end,next?.fixedStart??now);
  }
  if(d?.preply==='after'&&!intentional(t)){
    const last=s.history.findLast(h=>h.sport==='english'&&h.status==='done'&&day(h.at)===day(now));
    start=Math.max(start,last?.at??end);
  }
  return {start,end};
}
export function activityFits(s,t,now,at=now,allowFuture=true){
  if(!t.catalogKey)return true;
  if(!t.voluntary&&!mealFits(s,t,now,at))return false;
  if(isTravel(t.catalogKey)&&travelMinutes(s,t.catalogKey,now)==null)return false;
  const {start,end}=activityWindow(s,t,now);
  const duration=estimate(s,{...t,seconds:t.seconds??definition(t.catalogKey).minutes*60},now);
  const seconds=divisible(t)?Math.min(duration,t.voluntary&&t.catalogKey==='work'?60:minimumSession(t)):duration;
  const ready=Math.max(at,t.ready??at,start);
  if(!t.voluntary&&['work','professional-learning'].includes(t.catalogKey)){const slots=workWindows(s,now);if(slots)return slots.some(([a,b])=>{const r=Math.max(ready,stamp(now,a));return (allowFuture||r<=at)&&r+seconds*1000<=Math.min(end,stamp(now,b));});}
  return (allowFuture||ready<=at)&&ready+seconds*1000<=end;
}
export function mealConflict(s,now){
  if(!s.contexts?.[day(now)]||s.closed?.[day(now)])return null;
  for(const [mid,main] of [['midmorning','lunch'],['snack','dinner']]){
    const a=s.tasks.find(t=>t.catalogKey===mid&&t.date<=day(now)), b=s.tasks.find(t=>t.catalogKey===main&&t.date<=day(now));
    if(!a||!b||a.mealAt||b.mealAt||s.active?.id===a.id||s.active?.id===b.id||!mealFits(s,a,now)||!mealFits(s,b,now))continue;
    const def=definition(mid),prev=completed(s,def.after,now), earlier=s.tasks.find(t=>t.catalogKey===def.after&&t.date<=day(now)&&mealFits(s,t,now));
    const previousEnd=prev?.at??(earlier?Math.max(now,earlier.ready,stamp(now,definition(def.after).window[0]))+estimate(s,earlier,now)*1000:null);
    const earliest=Math.max(now,a.ready,stamp(now,def.window[0]),previousEnd==null?0:previousEnd+def.gap*MIN);
    const mainStart=Math.max(now,stamp(now,definition(main).window[0]),b.ready);
    const key=day(now)+':'+mid;
    const bedtime=sleepEnd(s,now);
    if(!mealFits(s,a,now,earliest)||!mealFits(s,b,now,mainStart)||earliest+estimate(s,a,now)*1000>bedtime||mainStart+estimate(s,b,now)*1000>bedtime)continue;
    if(earliest+estimate(s,a,now)*1000+60*MIN>mainStart && !s.mealChoices?.[key]){
      const delayedStart=Math.max(mainStart,earliest+estimate(s,a,now)*1000+60*MIN);
      const canDelay=mealFits(s,b,now,delayedStart)&&delayedStart+estimate(s,b,now)*1000<=bedtime;
      return {key,mid,main,midId:a.id,mainId:b.id,earliest,mainStart,canDelay};
    }
  }
  return null;
}
export function important(t){return t.prepareFor?t.prepKind==='essential':!t.catalogKey&&t.fixedStart==null||['required','dependency'].includes(definition(t.catalogKey)?.priority)}
// A stable weighted draw from date and remaining work, not the clock or a
// random call in render(). The forecast and both devices derive the same block.
export function workBlockSeconds(remaining,now,room=Infinity,preferred){
  const max=Math.min(remaining,Math.floor(room));
  if(max<=0)return 0;
  if(preferred!=null&&preferred<=max)return preferred;
  if(max<600)return max; // Actual short gap or final balance.
  const weighted=[10,15,20,25,30,30,35,35,40,40,45,45,50,50,50];
  let hash=2166136261;
  for(const char of day(now)+'|'+remaining)hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;
  const target=preferred??(room<=1800&&room<remaining?room:weighted[hash%weighted.length]*60);
  let seconds=Math.min(remaining,Math.max(600,target),Math.floor(max/300)*300,3000);
  // Avoid leaving a tiny final fragment when a single useful block fits.
  if(remaining<=max&&remaining-seconds<600){
    if(remaining<=3000)return remaining;
    seconds=Math.min(seconds,Math.floor((remaining-600)/300)*300);
  }
  return seconds;
}
export const minimumSession=t=>((!t.voluntary?{'series':20*60,'film':30*60}[t.catalogKey]:null)??minimumDefault(t));
const minimumDefault=t=>t.catalogKey!=='work'&&((!intentional(t)&&['goal','personal'].includes(definition(t.catalogKey)?.priority))||definition(t.catalogKey)?.divisible&&definition(t.catalogKey)?.homeKind||t.partial&&definition(t.catalogKey)?.divisible)?300:600;
const divisible=t=>definition(t.catalogKey)?.divisible??(!t.catalogKey&&t.fixedStart==null&&!t.prepareFor&&!t.planPrepFor);
function varietyWeight(key,date){
 let hash=2166136261;for(const c of date+'|'+key)hash=Math.imul(hash^c.charCodeAt(0),16777619);
 return (hash>>>0)%13;
}
const rotationKey=t=>t.catalogKey??t.routineKey??(t.fixedStart!=null?'commitment:'+t.id:'manual:'+String(t.name??t.id).trim().toLowerCase());
export function rotationReady(s,t,now,projected=[]){
 if(!Number.isFinite(t.rotationAfter)||day(t.rotationAfter)!==day(now))return true;
 const key=rotationKey(t), distinct=new Set();
 const consider=x=>{const k=rotationKey(x);if(k!==key&&x.catalogKey!=='rest'&&x.catalogKey!=='sleep'&&!x.goalId)distinct.add(k);};
 for(const h of memo(s,'rotation:'+t.rotationAfter,()=>s.history.filter(h=>h.at>t.rotationAfter&&h.at<=now&&['done','partial'].includes(h.status)&&!(h.status==='partial'&&!(h.seconds>0))&&!h.concurrent&&!h.parentCompletionId&&!['routine-resolved','plan-preparation','included-in-shower'].includes(h.reason))))consider(h);
 for(const r of projected)if(r.start>=t.rotationAfter&&r.seconds>0)consider(r.task);
 return distinct.size>=2;
}
const isErrand=t=>!!t&&(t.foodAction?.kind==='shop'||/^(shopping|trash):/.test(t.catalogKey??''));
function rating(s,t,at,now,projected=[]){
  const def=definition(t.catalogKey),a=area(t), today=day(now), work=s.contexts?.[today]?.work;
  const since=Math.max(0,(at-stamp(now,0))/MIN), overdue=def?.window||def?.prepFor||def?.dailyOnly?0:Math.max(0,(stamp(now,0)-new Date((t.dueSince||t.date)+'T00:00:00').getTime())/86400000);
  const recent=memo(s,'recent:'+now,()=>s.history.filter(h=>!h.concurrent&&h.status==='done'&&h.at>=now-7*86400000&&h.at<=now));
  const [todayTotal,weekCount]=memo(s,'area:'+now+':'+a,()=>[recent.filter(h=>day(h.at)===today&&area(h)===a).length,recent.filter(h=>area(h)===a).length]);const todayCount=todayTotal+projected.filter(r=>area(r.task)===a).length;
  let score=important(t)?45:25;
  if(t.prepareFor)score=t.prepKind==='essential'?85:38;
  if(def?.priority==='maintenance')score+=houseNeed(s,t,now).score+(intentional(t)?65:10);
  if(t.catalogKey?.startsWith('laundry:'))score+=65;
  if(def?.homeGroup==='vacuum'||def?.homeGroup==='mop')score+=varietyWeight(t.catalogKey,today);
  if(def?.explore)score-=exploratoryDelay(s,def,now)*2;
  if(def?.careType==='periodic'&&projected.some(r=>['shower','gym-late-shower'].includes(r.task.catalogKey)&&at-r.end<=45*MIN))score+=18;
  if(kitchenAfterUse(s,def,now))score+=18;
  if(isErrand(t)&&s.tasks.some(x=>x.fixedStart>=at&&x.fixedStart-at<=90*MIN&&x.sport!=='work'&&(x.planPrepFor||['travel','pole'].includes(x.sport)||x.preparationMode&&x.preparationMode!=='none')))score+=24;
  const priorErrand=projected.at(-1);if(isErrand(t)&&priorErrand?.end===at&&(isErrand(priorErrand.task)&&priorErrand.task.location===t.location||['gym-back','pole-back'].includes(priorErrand.task.catalogKey)))score+=40;
  if(def?.homeKind){score+=def.homeEssential?38:def.homeKind==='order'?22:def.homeKind==='hygiene'?18:0; if(since<720)score+=16;else if(since<960)score+=10;else if(!def.homeEssential&&!intentional(t))score-=18;const prev=definition(projected.at(-1)?.task.catalogKey);if(prev?.homeGroup&&prev.homeGroup===def.homeGroup)score+=12;if(prev?.room&&prev.room===def.room&&prev.location===def.location)score+=8;if(def.homeKind==='improvement')score-=15;}
  if(kind(t)==='goal'){
    const lastGoal=matchingHistory(s,t).findLast(h=>['done','partial'].includes(h.status));
    const days=lastGoal?Math.max(0,(stamp(now,0)-stamp(lastGoal.at,0))/86400000):7;
    // Bounded opportunity, not debt. Existing interval expresses relative preference.
    score+=Math.min(12,days*2)+Math.max(0,8-(def.interval??1));
    if(s.preferences?.goals?.[t.catalogKey]==='priority')score+=20;
    if(lastGoal&&day(lastGoal.at)===today)score-=12;
  }
  if(def?.priority==='personal')score+=since>=840?22:8;
  if(def?.category==='pets')score+=90;
  if(t.tripId)score+=40;if(t.planPrepFor)score+=Math.max(20,110-Math.floor((t.planPrepDeadline-at)/MIN))+(t.planPrepSteps?.includes('am-dress')&&projected.some(r=>SHOWER_KEYS.includes(r.task.catalogKey))?300:0);
  if(def?.careType==='periodic')score-=15;
  if(def?.hobby||kind(t)==='goal'){
    const lastDone=matchingHistory(s,t).findLast(h=>['done','partial'].includes(h.status)&&h.at<=now);
    score+=varietyWeight(t.catalogKey,today)+Math.min(18,lastDone?Math.max(0,atDayDistance(lastDone.at,now))*3:18);
  }
  if(def?.hobby){
    const sameContext=h=>s.contexts?.[day(h.at)]?.location===s.contexts?.[today]?.location&&Math.abs(minute(h.at)-minute(at))<=180;
    const liked=recent.filter(h=>match(h,t)), repeats=liked.filter(h=>h.at>=now-2*86400000).length;
    const rejects=matchingHistory(s,t).filter(h=>h.status==='cancelled'&&h.reason==='omit'&&h.at>=now-30*86400000&&sameContext(h)).length;
    score+=Math.min(8,liked.length*2)-Math.min(18,repeats*9)-(rejects>=2?Math.min(15,rejects*4):0);
    if(s.preferences?.hobbies?.[t.catalogKey]==='favorite')score+=15;
    if(def.explore)score-=12-Math.min(12,liked.length*3)+Math.min(24,projected.filter(r=>definition(r.task.catalogKey)?.explore).length*12);
    if(['film','series'].includes(def.key)&&projected.some(r=>['film','series'].includes(r.task.catalogKey)))score-=14;
  }
  if(['bed','air','dishes'].includes(t.catalogKey?.split(':')[0])&&since<600)score+=55;
  if(t.catalogKey==='care')score+=90;
  if(t.catalogKey==='shower')score+=75;
  if(def?.priority==='dependency')score+=55;
  if(a==='work')score+=since<840?50:35;
  if(a==='sport'&&since<780)score+=18;
  if(a==='care')score+=12;
  if(t.catalogKey==='nightcare')score+=160;
  if(t.catalogKey==='coffee')score+=85;
  if(t.catalogKey?.startsWith('close-window:'))score+=130;
  if(def?.window){score+=48+Math.max(0,(at-stamp(now,def.window[0]))/MIN)/8;if(def.main)score+=12}
  if(def?.prepFor)score+=85;
  if(!important(t)&&!def?.hobby){const declined=matchingHistory(s,t).filter(h=>h.status==='cancelled'&&h.reason!=='replan'&&h.reason!=='tomorrow'&&h.at>=now-7*86400000).length;score-=Math.min(10,declined*3);}
  score+=Math.min(25,(!realPending(t)||t.location||def?.hobby||def?.legacy?0:overdue)*(important(t)?7:2))-Math.min(20,todayCount*5+weekCount*.6);
  const matching=recent.filter(h=>match(h,t)&&!!s.contexts?.[day(h.at)]?.work===!!work&&s.contexts?.[day(h.at)]?.location===s.contexts?.[today]?.location);
  if(matching.length>=3){const mean=matching.reduce((n,h)=>n+minute(h.at),0)/matching.length;score+=Math.max(0,10-Math.abs(minute(at)-mean)/30)}
  const last=recent.at(-1), effort=recent.filter(h=>h.at>=now-120*MIN&&['work','sport','home','learning'].includes(area(h))).reduce((n,h)=>n+(h.seconds??(definition(h.catalogKey)?.minutes||15)*60),0);
  if(t.catalogKey==='rest')score+=55;
  const previous=projected.at(-1)?.task??last;
  const streak=[...recent.filter(h=>day(h.at)===today),...projected.map(r=>r.task)].slice(-3);
  const pleasant=x=>definition(x?.catalogKey)?.hobby||definition(x?.catalogKey)?.priority==='personal';
  if(previous&&area(previous)===a&&!important(t))score-=8;
  if(streak.length===3&&streak.every(x=>!pleasant(x)&&!['basic','dependency'].includes(definition(x.catalogKey)?.priority))&&pleasant(t))score+=8;
  if(streak.length===3&&streak.every(pleasant)&&!pleasant(t)&&!important(t))score+=8;
  if(def&&!important(t)&&!def.window&&!def.dailyOnly&&!def.hobby&&kind(t)!=='goal'){
    const lastDone=matchingHistory(s,t).findLast(h=>h.status==='done');
    if(lastDone)score+=Math.min(10,Math.max(0,(at-lastDone.at)/86400000/(def.interval||1))*4);
  }
  // Vary the type of effort, not a daily quota. After a focused block, prefer a
  // different concrete activity, without inferring the user's energy.
  if(!important(t)&&def?.effort>=2)score-=Math.min(24,recentEffort(s,at,projected)/300);

  if(def?.hobby&&since>=840)score+=8;
  if(t.repeat)score-=since>=1200?8:28;
  if(def?.introduced&&def.priority!=='maintenance'&&!recent.some(h=>match(h,t))&&!intentional(t)){
    const introduced=[...recent,...projected.map(r=>r.task)].filter(h=>definition(h.catalogKey)?.introduced).length;
    // Familiar alternatives first; recency and declared stays gradually reduce
    // the initial novelty penalty, rather than a blanket count limit.
    const stays=Object.keys(s.contexts??{}).filter(date=>date<=today).length;
    score-=Math.max(0,14-Math.min(10,stays*2))+Math.min(15,introduced*2);
  }
  // Postponing a discretionary proposal is not evidence of preference.
  // Keep the occurrence available manually, but rotate other eligible tasks first.
  const postponedOptional=t.deferred&&!t.partial&&day(t.ready)===today&&(def?.hobby||['goal','personal'].includes(def?.priority))&&!['work','training','pole'].includes(t.catalogKey);
  if(t.tripId||intentional(t)&&!postponedOptional)score+=12;
  if(t.partial&&t.catalogKey!=='work')score+=12;
  if(postponedOptional&&!Number.isFinite(t.rotationAfter))score-=35;
  const deferredCategories=s.tasks.filter(x=>x.deferred&&x.ready>at&&day(x.ready)===today&&(definition(x.catalogKey)?.hobby||['goal','personal'].includes(definition(x.catalogKey)?.priority))&&!['work','training','pole'].includes(x.catalogKey));
  if(def&&!important(t)&&deferredCategories.some(x=>area(x)===a))score-=35;
  if(t.goalId)score+=28;
  if(!important(t)&&def?.priority!=='basic'&&t.catalogKey!=='rest')score+=goalBoost(s,t,now,projected);
  return score;
}
// Reserve complete sequences before filling optional activities. The reservation
// is a forecast only; on every real completion it is recalculated from the clock.
function routineReservations(s,now,candidates,cursor,end,fixed,recoveryUntil,allowNewGym,rescueMeals=[]){
  const slots=new Map(), reserved=[];
  const today=day(now), c=s.contexts?.[today], byKey=k=>candidates.find(t=>t.catalogKey===k&&t.id!==s.active?.id&&t.routinePhase!=='outfit'&&!t.routinePhase?.endsWith('-later'));
  const withOutfit=keys=>keys.flatMap(k=>{const task=byKey(k);if(!task)return [];if(k==='shower'||k==='gym-late-shower'||k==='pole-before-shower'){const outfit=candidates.find(t=>t.routinePhase==='outfit'&&t.catalogKey===(k==='gym-late-shower'?'gym-late-care':'care'));return outfit?[outfit,task]:[task];}return [task];});
  const done=k=>completed(s,k,now), activeKey=s.tasks.find(t=>t.id===s.active?.id)?.catalogKey;
  const timeFor=t=>estimate(s,t,now)*1000;
  const overlap=(a,b)=>[...fixed.map(t=>[t.fixedStart,t.fixedEnd]),...reserved].find(([x,y])=>a<y&&b>x);
  const place=(tasks,start)=>{let at=start;for(const t of tasks){const finish=at+timeFor(t);slots.set(t.id,{earliest:at,latest:finish});reserved.push([at,finish]);at=finish;}return at;};
  const matchSequence=(tasks,start,limit)=>{
    if(!tasks.length)return null;
    const total=tasks.reduce((n,t)=>n+timeFor(t),0);let at=start;
    for(let i=0;i<30&&at+total<=limit;i++){
      let offset=0,shift=at;
      for(const t of tasks){shift=Math.max(shift,(t.ready??at)-offset,(t.mealAt??-Infinity)-offset);offset+=timeFor(t);}
      if(shift>at){at=shift;continue;}
      let offsetCheck=0;for(const t of tasks){if(t.mealAt!=null&&at+offsetCheck!==t.mealAt)return null;offsetCheck+=timeFor(t);}
      const blocked=overlap(at,at+total);if(blocked){at=blocked[1];continue;}
      return at;
    }return null;
  };
  // Explicit pole class: protect both sides of the fixed appointment.
  const pole=s.tasks.find(t=>t.sport==='pole'&&t.date===today&&t.fixedEnd>now);
  if(pole){
    const pre=withOutfit(['pole-before-shower','pole-prepare','pole-out']).filter(t=>t&&!(t.catalogKey==='pole-before-shower'&&(done('shower')||done('gym-late-shower')||activeKey==='shower'||activeKey==='gym-late-shower'||byKey('shower')&&matchSequence([byKey('shower')],Math.max(cursor,stamp(now,390)),Math.min(stamp(now,780),pole.fixedStart-45*MIN))!=null))).filter((t,_,arr)=>t.routinePhase!=='outfit'||arr.some(x=>x.catalogKey==='pole-before-shower')),post=['pole-back','pole-after-care'].map(byKey).filter(Boolean);
    const known=travelMinutes(s,'pole-out',now)!=null&&travelMinutes(s,'pole-back',now)!=null;
    const preStart=pole.fixedStart-5*MIN-pre.reduce((n,t)=>n+timeFor(t),0);
    if(known&&pre.length&&preStart>=cursor&&pre.every(t=>(t.ready??cursor)<=preStart)&&!overlap(preStart,pole.fixedStart))place(pre,preStart);
    const after=matchSequence(post,pole.fixedEnd,end);if(known&&after!=null)place(post,after);
  }else if(done('pole')||s.history.some(h=>h.sport==='pole'&&h.status==='done'&&day(h.at)===today)){
    const post=['pole-back','pole-after-care'].map(byKey).filter(Boolean),after=matchSequence(post,cursor,end);
    if(after!=null&&travelMinutes(s,'pole-back',now)!=null)place(post,after);
  }
  const returned=returnedBeforeTraining(s,now)&&activeKey!=='gym-out';
  const gym=returned?null:byKey('training'), outbound=!returned&&(done('gym-out')||activeKey==='gym-out');
  const afterTraining=done('training')||activeKey==='training';
  const early=candidates.filter(t=>t.routinePhase&&['blinds','bathroom','wash','coffee-prepare','coffee-enjoy'].includes(t.routinePhase)||['morning-wash','coffee'].includes(t.catalogKey)&&!t.routinePhase||t.catalogKey?.startsWith('air:')||t.catalogKey?.startsWith('close-window:')||t.catalogKey?.startsWith('bed:')&&(!definition(t.catalogKey)?.collaborationOnly||s.preferences?.personalRoutines?.[c?.location]?.['am-bed']>0));
  const teeth=candidates.find(t=>t.routinePhase==='teeth'&&t.ready<=cursor), breakfast=byKey('breakfast');
  const known=travelMinutes(s,'gym-out',now)!=null&&travelMinutes(s,'gym-back',now)!=null;
  let gymReserved=false, split=false,skipMorningMeals=cursor>=stamp(now,720)&&!done('breakfast')&&!!byKey('lunch');
  const noon=stamp(now,720), light=byKey('prebreakfast');
  const reserveLight=()=>{if(!light||slots.has(light.id)||done('breakfast')||cursor>=noon)return;const start=matchSequence([light],Math.max(cursor,activityWindow(s,light,now).start),noon);if(start!=null)place([light],start);};
  const beforeGym=new Set(slots.keys());
  const preparedShower=done('shower'), lateShower=done('gym-late-shower');
  const gymFinished=done('training')?.at??(activeKey==='training'?cursor:0);
  const cleanAfter=!!gymFinished&&Math.max(preparedShower?.at??0,lateShower?.at??0,...(['shower','gym-late-shower'].includes(activeKey)?[s.active.started]:[]))>=gymFinished;
  const careAfter=!!gymFinished&&Math.max(done('care')?.at??0,done('gym-late-care')?.at??0)>=gymFinished;
  const postKeys=(late=false)=>['gym-back',...(!cleanAfter?[late?'gym-late-shower':'shower']:[]),...(!careAfter?[late?'gym-late-care':'care']:[])];
  if(afterTraining||outbound&&!gym){
    const late=!byKey('shower')&&!cleanAfter||!byKey('care')&&!careAfter;
    const keys=postKeys(late).filter(k=>k!=='gym-back'||outbound);
    if(done('prebreakfast')&&breakfast&&cursor<noon){const idx=keys.findIndex(k=>k.endsWith('care'));keys.splice(idx<0?keys.length:idx,0,'prep-breakfast','breakfast');}
    const tasks=withOutfit(keys),start=matchSequence(tasks,cursor,Math.min(end,cursor+180*MIN));
    const mealEnd=start==null||!tasks.includes(breakfast)?null:start+tasks.slice(0,tasks.indexOf(breakfast)+1).reduce((n,t)=>n+timeFor(t),0);
    if(breakfast&&done('prebreakfast')&&(cursor>=noon||mealEnd!=null&&mealEnd-timeFor(breakfast)>=noon))skipMorningMeals=true;
    if(start!=null&&(mealEnd==null||mealEnd<=mealDeadline(s,breakfast,now))&&(start===cursor||!tasks.includes(breakfast)))place(tasks,start);
    else{
      const tail=tasks.filter(t=>['care','gym-late-care'].includes(t.catalogKey)&&t.routinePhase!=='outfit');
      const first=tasks.filter(t=>!tail.includes(t)&&!(skipMorningMeals&&t.catalogKey==='breakfast'&&t.mealAt==null));
      const essentialStart=matchSequence(first,cursor,Math.min(end,cursor+180*MIN,...(first.includes(breakfast)?[mealDeadline(s,breakfast,now)]:[])));
      if(essentialStart!=null){
        const finish=essentialStart+first.reduce((n,t)=>n+timeFor(t),0);
        const tailStart=tail.length?matchSequence(tail,finish,Math.min(end,cursor+240*MIN)):finish;
        if(tailStart!=null){place(first,essentialStart);if(tail.length)place(tail,tailStart);}
      }
      // A late or impossible breakfast must never strand a real outbound
      // visit. Reserve the return first, and the remaining physical care as a
      // separate block when there is a gap; let the ordinary meal rules apply.
      if(!slots.has(byKey('gym-back')?.id)&&byKey('gym-back')){
        const back=byKey('gym-back'),backStart=matchSequence([back],cursor,end);
        if(backStart!=null)place([back],backStart);
      }
    }
  }else if(gym&&c?.train&&known&&allowNewGym){
    const prep=['gym-prepare','gym-out'].map(byKey).filter(Boolean);
    // The active light breakfast is already occupying the initial forecast row.
    // Count it in the projected sequence, not as a real history completion.
    // Preparation of the normal breakfast belongs with that meal after training.
    const pre=[byKey('prebreakfast'),teeth,...prep].filter(Boolean);
    const post=withOutfit(['gym-back','shower','prep-breakfast','breakfast','care']);
    const useSplit=!done('breakfast')&&!!breakfast&&(!!byKey('prebreakfast')||!!done('prebreakfast')||activeKey==='prebreakfast');
    const morning=[...pre.filter(t=>useSplit||t.catalogKey!=='prebreakfast'),gym,...post.filter(t=>useSplit||!['prep-breakfast','breakfast'].includes(t.catalogKey))];
    const gymWindow=activityWindow(s,gym,now);
    const before=morning.slice(0,morning.indexOf(gym)).reduce((n,t)=>n+timeFor(t),0);
    const earliest=Math.max(cursor+(cursor<stamp(now,780)?early.filter(t=>t.ready<=cursor).reduce((n,t)=>n+timeFor(t),0):0),gymWindow.start-before);
    const fitsWorkIntervals=intervals=>{
      if(!c.work||c.trainPriority===true)return true;
      const w=candidates.find(t=>t.catalogKey==='work');if(!w)return true;
      const windows=workWindows(s,now)??[[480,1140]];
      let free=0;
      for(const [a,b] of windows){
        const lo=Math.max(cursor,stamp(now,a)),hi=Math.min(end,stamp(now,b));if(hi<=lo)continue;
        const blocked=[...fixed.map(p=>[p.fixedStart,p.fixedEnd]),...reserved,...intervals].map(([x,y])=>[Math.max(x,lo),Math.min(y,hi)]).filter(([x,y])=>y>x).sort((a,b)=>a[0]-b[0]);
        let at=lo;for(const [x,y] of blocked){free+=Math.max(0,x-at);at=Math.max(at,y);}free+=Math.max(0,hi-at);
      }
      return free>=w.seconds*1000+30*MIN;
    };
    const protectsMealsIntervals=intervals=>{
      for(const key of ['lunch','dinner']){
        const meal=byKey(key);if(!meal||!mealFits(s,meal,now))continue;
        const prep=candidates.find(t=>definition(t.catalogKey)?.prepFor===key&&mealFits(s,t,now));
        const length=timeFor(meal)+(prep?timeFor(prep):0);
        const first=Math.max(cursor,(meal.ready??cursor)-(prep?timeFor(prep):0),prep?.ready??cursor,stamp(now,definition(key).window[0])-(prep?timeFor(prep):0));
        const last=Math.min(end,mealDeadline(s,meal,now));
        const blocks=[...fixed.map(t=>[t.fixedStart,t.fixedEnd]),...reserved].sort((a,b)=>a[0]-b[0]);
        const fits=extra=>{let at=first;for(const [a,b] of [...blocks,...extra].sort((a,b)=>a[0]-b[0]))if(at<b&&at+length>a)at=b;return at+length<=last;};
        if(fits([])&&!fits(intervals))return false;
      }return true;
    };
    const tryReserve=(tasks,first,limit,check)=> {
      const beforeGym=tasks.slice(0,tasks.indexOf(gym)).reduce((n,t)=>n+timeFor(t),0),total=tasks.reduce((n,t)=>n+timeFor(t),0);
      for(let at=first;at<limit;at+=5*MIN){
        const start=matchSequence(tasks,Math.max(at,recoveryUntil,gymWindow.start-beforeGym),Math.min(limit,sleepRecommendation(s,now)));if(start==null)return false;
        const trainingEnd=start+beforeGym+timeFor(gym);
        if(trainingEnd>gymWindow.end)return false;
        const intervals=[[start,start+total]];
        if(check(start)&&fitsWorkIntervals(intervals)&&protectsMealsIntervals(intervals)){place(tasks,start);return true;}
        at=Math.max(at,start);
      }return false;
    };
    // When the contiguous preference fails, only the last flexible care phase
    // may cross a fixed appointment. The real visit, shower and complete meal
    // remain one protected sequence. Quiet household/coffee tasks need not
    // delay a priority visit; basic wash and actual teeth remain before departure.
    const tryStagedMorning=()=>{
      const tail=morning.filter(t=>t.catalogKey==='care'&&t.routinePhase!=='outfit');
      const essential=morning.filter(t=>!tail.includes(t));
      const basic=early.filter(t=>t.ready<=cursor&&(t.catalogKey==='morning-wash'&&(!t.routinePhase||['bathroom','wash'].includes(t.routinePhase))));
      const stages=[...basic,...essential];
      const lead=stages.slice(0,stages.indexOf(gym)).reduce((n,t)=>n+timeFor(t),0);
      const duration=stages.reduce((n,t)=>n+timeFor(t),0);
      const first=Math.max(cursor,recoveryUntil,gymWindow.start-lead);
      const limit=Math.min(stamp(now,780),sleepRecommendation(s,now));
      for(let at=first;at<limit;at+=5*MIN){
        const start=matchSequence(stages,at,limit);if(start==null)return false;
        const finish=start+duration;
        const mealStart=essential.includes(breakfast)?start+stages.slice(0,stages.indexOf(breakfast)).reduce((n,t)=>n+timeFor(t),0):start;
        if(mealStart>=noon)return false;
        if(start+lead+timeFor(gym)>gymWindow.end)return false;
        const tailLimit=Math.min(end,stamp(now,780),sleepRecommendation(s,now));
        const tailStart=tail.length?matchSequence(tail,finish,tailLimit):finish;
        if(tailStart==null){at=Math.max(at,start);continue;}
        const intervals=[[start,finish],...(tail.length?[[tailStart,tailStart+tail.reduce((n,t)=>n+timeFor(t),0)]]:[])];
        if(fitsWorkIntervals(intervals)&&protectsMealsIntervals(intervals)){place(stages,start);if(tail.length)place(tail,tailStart);return true;}
        at=Math.max(at,start);
      }
      return false;
    };
    // Before noon, prefer the light breakfast and a complete morning visit.
    // The full breakfast is only proposed if the sequence finishes it before noon.
    if(allowNewGym!=='late'&&cursor<noon&&useSplit&&(tryReserve(morning,earliest,noon,()=>true)||tryStagedMorning())){gymReserved=true;split=true;}
    else if(allowNewGym!=='late'&&cursor<noon){
      const basic=early.filter(t=>t.ready<=cursor&&t.catalogKey==='morning-wash'&&(!t.routinePhase||['blinds','bathroom','wash'].includes(t.routinePhase)));
      const morningCore=[...basic,...pre.filter(t=>useSplit||t.catalogKey!=='prebreakfast'),gym,...withOutfit(postKeys(false))];
      const lead=morningCore.slice(0,morningCore.indexOf(gym)).reduce((n,t)=>n+timeFor(t),0);
      const first=Math.max(cursor,gymWindow.start-lead);
      const back=morningCore.find(t=>t.catalogKey==='gym-back');
      const returnOffset=back?morningCore.slice(0,morningCore.indexOf(back)+1).reduce((n,t)=>n+timeFor(t),0):lead+timeFor(gym);
      // A late morning workout may finish after noon; lunch replaces the full breakfast.
      if(tryReserve(morningCore,first,Math.min(end,stamp(now,930)),start=>start+lead<noon&&(done('breakfast')||start+returnOffset>=noon)&&(!light||!morningCore.includes(light)||start+morningCore.slice(0,morningCore.indexOf(light)+1).reduce((n,t)=>n+timeFor(t),0)<=noon))){gymReserved=true;split=true;skipMorningMeals=!!breakfast&&!done('breakfast');}
    }
    if(!gymReserved){
      reserveLight();
      const hasLate=!!byKey('gym-late-shower')&&!!byKey('gym-late-care');
      if(hasLate){
        const late=[...prep,gym,...withOutfit(postKeys(true))];
        let earliestLate=Math.max(cursor,stamp(now,930)-prep.reduce((n,t)=>n+timeFor(t),0));
        const lunch=byKey('lunch');
        // If the morning intake is no longer applicable, protect lunch before the afternoon visit.
        if(lunch&&!done('lunch')&&!done('breakfast')&&lunch.mealAt==null){
          skipMorningMeals=true;
          const lunchStart=matchSequence([lunch],Math.max(cursor,stamp(now,now>=noon?720:780),lunch.ready??cursor,(done('midmorning')?.at??0)+60*MIN),mealDeadline(s,lunch,now));
          if(lunchStart!=null){place([lunch],lunchStart);earliestLate=Math.max(earliestLate,lunchStart+timeFor(lunch));}
          else earliestLate=Math.max(earliestLate,mealDeadline(s,lunch,now));
        }
        gymReserved=tryReserve(late,earliestLate,Math.min(end,stamp(now,1200)),()=>true);
      }
    }
  }
  if(c?.train&&!done('training')&&!outbound){reserveLight();if(!gymReserved&&!done('breakfast'))skipMorningMeals=true;}
  if(outbound&&!gymReserved&&!afterTraining&&!slots.has(byKey('gym-back')?.id)){
    const back=byKey('gym-back'),start=back&&matchSequence([back],cursor,end);if(start!=null)place([back],start);
  }
  // If the ordinary forecast loses a main meal, try a concrete slot before
  // the next main meal. This is a soft forecast reservation, never a manual veto.
  for(const meal of rescueMeals.filter(t=>MEALS.some(m=>m.key===t.catalogKey&&m.main))){
    if(slots.has(meal.id)||meal.id===s.active?.id||meal.catalogKey==='breakfast'&&skipMorningMeals&&meal.mealAt==null)continue;
    const def=definition(meal.catalogKey),nextMain=MEALS.find(m=>m.main&&m.window[0]>def.window[0]);
    const limit=Math.min(end,meal.catalogKey==='breakfast'?noon:nextMain?stamp(now,nextMain.window[0]):end);
    const start=Math.max(cursor,stamp(now,def.window[0]),meal.ready??cursor);
    const prep=rescueMeals.find(t=>t.id!==s.active?.id&&(definition(t.catalogKey)?.prepFor===meal.catalogKey||meal.catalogKey==='breakfast'&&t.catalogKey==='prep-breakfast'));
    const chain=prep&&!slots.has(prep.id)?[prep,meal]:[meal];
    let at=matchSequence(chain,start,Math.min(limit,mealDeadline(s,meal,now)));
    if(at==null)at=matchSequence(chain,start,limit);
    if(at!=null)place(chain,at);
  }
  return {slots,reserved,gymReserved,split,skipMorningMeals,gymSlots:gymReserved?[...slots.keys()].filter(id=>!beforeGym.has(id)):[],gymPending:!!gym,afterTraining:!!afterTraining};
}
// Pure forecast; actual times are recomputed from wall clock and persisted decisions.
export function planDay(s,now,candidates,options={}){
  const reuse=candidates.filter(t=>t.eventCanReuseShower&&t.id!==s.active?.id);
  const omitReuse=xs=>xs.filter(t=>!reuse.some(x=>x.id===t.id));
  const withReuse=reuse.length?preferredPlan(s,now,omitReuse(candidates),options):null;
  const reusable=withReuse&&reuse.every(t=>withReuse.some(r=>SHOWER_KEYS.includes(r.task.catalogKey)&&r.end<=t.planPrepDeadline));
  if(reusable)candidates=omitReuse(candidates);
  let baseline=reusable?withReuse:preferredPlan(s,now,candidates,options);
  // Drop optional event care from the forecast if it costs a viable meal.
  if(candidates.some(t=>t.eventOptional)&&baseline.some(r=>r.task.eventOptional)){
    const missing=(rows)=>options.recoverableMeals?.filter(t=>definition(t.catalogKey)?.main&&!rows.some(r=>r.task.id===t.id)).length??0;
    if(missing(baseline)){const tighter=preferredPlan(s,now,candidates.filter(t=>!t.eventOptional),options);
      if(missing(tighter)<missing(baseline)){baseline=tighter;candidates=candidates.filter(t=>!t.eventOptional);}}
  }
  if(!options.recoverableMeals?.length||s.closed?.[day(now)])return baseline;
  const ids=new Set(baseline.map(r=>r.task.id));
  const missing=options.recoverableMeals.filter(t=>{
    const d=definition(t.catalogKey);
    if(!d?.main||t.mealAt||ids.has(t.id)||t.id===s.active?.id||t.catalogKey==='breakfast'&&(now>=stamp(now,720)||s.contexts?.[day(now)]?.train&&!completed(s,'training',now)||baseline.some(r=>r.task.catalogKey==='gym-back'&&r.end>=stamp(now,720))))return false;
    const next=MEALS.find(m=>m.main&&m.window[0]>d.window[0]);
    return Math.max(now,t.ready??now,stamp(now,d.window[0]))+estimate(s,t,now)*1000<=Math.min(sleepEnd(s,now),next?stamp(now,next.window[0]):Infinity);
  });
  if(!missing.length)return baseline;
  const rescueMeals=options.recoverableMeals.filter(t=>missing.some(m=>m.id===t.id||definition(t.catalogKey)?.prepFor===m.catalogKey||m.catalogKey==='breakfast'&&t.catalogKey==='prep-breakfast'));
  const rescued=preferredPlan(s,now,candidates,{...options,rescueMeals});
  const newIds=new Set(rescued.map(r=>r.task.id));
  // Do not exchange a meal already planned or an actual gym visit for a recovery.
  const loses=baseline.some(r=>(r.task.fixedStart!=null||definition(r.task.catalogKey)?.main||r.task.catalogKey==='training'||r.task.catalogKey==='gym-back')&&!newIds.has(r.task.id));
  return !loses&&missing.some(t=>newIds.has(t.id))?rescued:baseline;
}
function preferredPlan(s,now,candidates,options={}){
  const first=planDayPass(s,now,candidates,options,true);
  if(!first.routine?.gymReserved)return first.rows;
  const rows=first.rows, ids=new Set(rows.map(r=>r.task.id));
  const priority=s.contexts?.[day(now)]?.train===true&&s.contexts[day(now)].trainPriority===true;
  const work=candidates.find(t=>t.catalogKey==='work');
  const workSeconds=rs=>rs.filter(r=>r.task.catalogKey==='work').reduce((n,r)=>n+r.seconds,0);
  const protectedKeys=['breakfast','lunch','dinner'];
  const mainMeals=candidates.filter(t=>protectedKeys.includes(t.catalogKey)||protectedKeys.includes(definition(t.catalogKey)?.prepFor));
  const missing=mainMeals.filter(t=>mealFits(s,t,now)&&!ids.has(t.id));
  const incomplete=first.routine.gymSlots.some(id=>!ids.has(id));
  // Only retry a risky reservation with the same engine, not a second planner.
  // Never trade otherwise viable work or a main meal for a flexible gym session.
  if(!incomplete&&(priority||!work||workSeconds(rows)>=work.seconds)&&!missing.length)return rows;
  const alternative=planDayPass(s,now,candidates,options,false).rows;
  const losesBasics=rs=>!priority&&workSeconds(alternative)>workSeconds(rs)||mainMeals.some(t=>alternative.some(r=>r.task.id===t.id)&&!rs.some(r=>r.task.id===t.id));
  if(!incomplete&&!losesBasics(rows))return rows;
  // Try the existing afternoon sequence once, only when the morning plan
  // actually lost a protected activity. Do not promise a shorter workout.
  if(rows.some(r=>r.task.catalogKey==='training'&&r.start<stamp(now,780))){
    const late=planDayPass(s,now,candidates,options,'late');
    if(late.routine?.gymReserved&&late.routine.gymSlots.every(id=>late.rows.some(r=>r.task.id===id))&&!losesBasics(late.rows))return late.rows;
  }
  return alternative;
}
function planDayPass(s,now,candidates,{allowEveningLeisure=false,rescueMeals=[]}={},allowNewGym){
  if(s.closed?.[day(now)])return {rows:[]};
  const fixed=events(s,now).filter(t=>t.fixedEnd>now&&t.id!==s.active?.id).sort((a,b)=>a.fixedStart-b.fixedStart);
  let cursor=now, end=sleepEnd(s,now), result=[], remaining=candidates.filter(t=>t.fixedStart==null&&t.id!==s.active?.id).flatMap(t=>morningPhases(s,t,now));
  // An explicit commitment prep owns its pending routine steps, not a second copy.
  const prepKeys=new Set(remaining.filter(t=>t.planPrepFor&&t.planPrepDeadline>now).flatMap(t=>t.planPrepSteps??[]));
  remaining=remaining.flatMap(t=>{
    if(!t.routineSteps?.some(d=>prepKeys.has(d.id)))return [t];
    const steps=t.routineSteps.filter(d=>!prepKeys.has(d.id));
    return steps.length?[{...t,routineSteps:steps,seconds:steps.reduce((n,d)=>n+d.seconds,0)}]:[];
  });
  const virtual=new Map(), projectedDone=new Map(), conflict=mealConflict(s,now);
  const needsBathroom=bathroomPending(s,now);let projectedBathroom=s.active?.routineStep==='am-bathroom';
  const dependencySlots=new Map();
  const location=s.contexts?.[day(now)]?.location;
  const today=day(now),realToday=memo(s,'real-today:'+today,()=>s.history.filter(h=>['done','partial'].includes(h.status)&&day(h.at)===today));
  const homeToday=realToday.filter(h=>h.location===location&&definition(h.catalogKey)?.priority==='maintenance');
  let homeUsed=homeToday.reduce((n,h)=>n+durationOf(h)/60,0);
  const returning=returnDay(s,now);
  const budget=Math.min(homeLimit(s,now),returning?(location==='valladolid'?45:20):Infinity);
  let periodicUsed=homeToday.filter(h=>definition(h.catalogKey)?.interval>1).length;
  
  const nightCutoff=end-30*MIN;
  const recoveryUntil=0;
  const active=s.tasks.find(t=>t.id===s.active?.id);
  if(active){cursor=Math.max(now,s.active.started+(s.active.segmentSeconds||active.seconds)*1000);result.push({task:active,start:s.active.started,end:cursor,seconds:active.catalogKey==='work'?Math.ceil((cursor-s.active.started)/1000):s.active.segmentSeconds||active.seconds});if(active.catalogKey&&!s.active.segmentSeconds)virtual.set(active.catalogKey,cursor);if(s.active.routineStep){const remainingSteps=blockSteps(s,active.catalogKey,now).filter(d=>d.id!==s.active.routineStep&&d.applicable&&d.automatic&&['pending','deferred'].includes(d.status));const seconds=remainingSteps.reduce((n,d)=>n+d.seconds,0);if(seconds){const phases=morningPhases(s,{...active,ready:cursor},now,s.active.routineStep);if(phases.every(t=>t.routinePhase))remaining.push(...phases);else remaining.push({...active,id:'routine-next:'+active.id,seconds,customDuration:true,ready:cursor,provisional:true,routineSteps:remainingSteps.map(d=>({id:d.id,name:d.name,seconds:d.seconds}))});}else virtual.set(active.catalogKey,cursor);}if(active.catalogKey==='work'){const rest=Math.max(0,(candidates.find(t=>t.id===active.id)?.seconds??0)-Math.ceil((cursor-s.active.started)/1000));if(rest>0)remaining.push({...active,seconds:rest,ready:cursor,partial:true});}}
  const routine=routineReservations(s,now,[...remaining,...candidates.filter(t=>t.fixedStart!=null)],cursor,end,fixed,recoveryUntil,allowNewGym,rescueMeals);
  // Reserve event steps backwards from departure, leaving other activities
  // manually selectable. Existing fixed plans and protected routine slots win.
  const eventRows=remaining.filter(t=>t.eventStep),eventMargins=[];
  const eventAppointments=fixed.filter(t=>['normal','strong'].includes(t.preparationMode));
  if(eventRows.length||eventAppointments.length){
  // A deliberately late event and its travel can extend the forecast, without
  // changing the saved or recommended bedtime for other activities.
  end=Math.max(end,...eventRows.filter(t=>t.date===day(now)&&!t.eventEarly).map(t=>t.planPrepDeadline),...eventAppointments.map(t=>t.fixedStart));
  const eventIds=new Set(eventRows.map(t=>t.id)), placedEvents=new Set();
  const busy=[...fixed.map(p=>[p.fixedStart,p.fixedEnd]),...routine.reserved];
  const addEventSlot=(t,a,b,seconds=t.seconds)=>{
    if(seconds!==t.seconds){const i=remaining.findIndex(x=>x.id===t.id);remaining[i]={...t,seconds,eventReduced:true};}
    routine.slots.set(t.id,{earliest:a,latest:b});routine.reserved.push([a,b]);busy.push([a,b]);placedEvents.add(t.id);
  };
  const overlaps=(a,b)=>busy.some(([x,y])=>a<y&&b>x);
  const backSlot=(t,latest,len,earliest=cursor)=>{
    const start=Math.max(cursor,t.ready??cursor,earliest);
    let b=latest;
    for(let i=0;i<busy.length+1;i++){
      const a=b-len*1000;
      if(a<start)return null;
      const cross=busy.filter(([x,y])=>a<y&&b>x);
      if(!cross.length)return [a,b];
      b=Math.min(...cross.map(([x])=>x));
    }return null;
  };
  for(const t of eventRows.filter(t=>t.eventExact)){
    const a=t.ready,b=a+t.seconds*1000;
    if(a>=cursor&&!overlaps(a,b)){addEventSlot(t,a,b);if(t.eventReturn)end=Math.max(end,b);}
    else if(t.eventReturn&&cursor>=a){const start=cursor,finish=start+t.seconds*1000;if(!overlaps(start,finish)){addEventSlot(t,start,finish);end=Math.max(end,finish);}}
  }
  const prepOrder=['outfit','wash-before','dry-before','shower','dry','hair','makeup','dress','accessories'];
  for(const id of [...new Set([...eventRows.map(t=>t.planPrepFor),...eventAppointments.map(t=>t.id)])]){
    const all=eventRows.filter(t=>t.planPrepFor===id&&!t.eventExact);
    const mandatory=all.filter(t=>!t.eventOptional);
    const regular=remaining.find(t=>SHOWER_KEYS.includes(t.catalogKey)&&!t.eventStep);
    const shower=mandatory.find(t=>t.eventStep==='shower'&&t.eventCanReuseShower);
    const reuse=shower&&regular&&(routine.slots.get(regular.id)?.latest??Infinity)<=shower.planPrepDeadline;
    const steps=mandatory.filter(t=>!(reuse&&t.id===shower.id)).sort((a,b)=>prepOrder.indexOf(a.eventStep)-prepOrder.indexOf(b.eventStep));
    const deadline=Math.min(...all.map(t=>t.planPrepDeadline),end);
    // Keep the five-minute margin free in the automatic plan.
    const appointment=s.tasks.find(t=>t.id===id&&t.fixedStart!=null);
    if(appointment&&appointment.date===day(now)&&['normal','strong'].includes(appointment.preparationMode)){
      const b=appointment.fixedStart-(appointment.eventTravel?.out??0)*MIN,a=b-5*MIN;
      if(a>=cursor&&!overlaps(a,b)){routine.reserved.push([a,b]);busy.push([a,b]);eventMargins.push([a,b]);}
    }
    const body=all.find(t=>t.eventStep==='body'),attempt=(reduce,includeBody=false)=>{
      const placed=[];let last=deadline;
      const sequence=[...steps];
      if(includeBody&&body){const i=sequence.findIndex(t=>t.eventStep==='hair');sequence.splice(i<0?sequence.length:i,0,body);}
      for(const t of sequence.reverse()){
        const secs=reduce&&['hair','makeup'].includes(t.eventStep)&&!t.partial&&!t.eventEdited?Math.max(180,Math.floor(t.seconds/120)*60):t.seconds;
        const b=backSlot(t,Math.min(last,t.planPrepDeadline),secs,t.eventLate?deadline-120*MIN:cursor);
        if(!b)return null;
        placed.push([t,...b,secs]);last=b[0];
      }return placed;
    };
    const placement=attempt(false,true)??attempt(false)??attempt(true);
    if(placement)for(const [t,a,b,secs] of placement)addEventSlot(t,a,b,secs);
    // Optional care never consumes a required preparation slot. Prefer the
    // earlier part of the day and place exfoliation before hydration.
    if(placement||!steps.length){
      let limit=Math.min(deadline,placement?.at(-1)?.[1]??deadline);
      for(const t of all.filter(t=>t.eventOptional&&t.eventStep!=='body'&&!placedEvents.has(t.id)).reverse()){
        const b=backSlot(t,Math.min(limit,t.planPrepDeadline),t.seconds);
        if(b){addEventSlot(t,...b);limit=b[0];}
      }
    }
  }
  // An unplaced event step stays in Pendientes, not an ordinary filler task.
  remaining=remaining.filter(t=>!eventIds.has(t.id)||placedEvents.has(t.id));
  const heldCare=new Set(eventRows.filter(t=>placedEvents.has(t.id)&&t.eventCareKey&&t.eventCareKey!=='shower').map(t=>t.eventCareKey));
  remaining=remaining.filter(t=>!heldCare.has(t.catalogKey)||intentional(t));
  }
  for(const t of rescueMeals)if(routine.slots.has(t.id)&&!remaining.some(x=>x.id===t.id)&&t.id!==s.active?.id)remaining.push(t);
  // Reserve the first compatible handling slot after the wash. Nothing here
  // creates an actual task or completion; the real record still gates refresh.
  const hangSlot=(t,washEnd)=>{
    const hang=remaining.find(x=>x.catalogKey==='hang:'+t.location);
    if(!hang)return null;
    const window=activityWindow(s,hang,now), length=estimate(s,hang,now)*1000;
    let at=Math.max(washEnd+definition(hang.catalogKey).gap*MIN,window.start,hang.ready??now);
    const blocks=[...fixed.map(p=>[p.fixedStart,p.fixedEnd]),...routine.reserved,...[...dependencySlots.values()].map(p=>[p.earliest,p.latest])].sort((a,b)=>a[0]-b[0]);
    for(const [a,b] of blocks)if(at<b&&at+length>a)at=b;
    return at+length<=Math.min(window.end,nightCutoff)?{task:hang,earliest:at,latest:at+length}:null;
  };
  if(active?.catalogKey?.startsWith('laundry:')){const slot=hangSlot(active,cursor);if(slot)dependencySlots.set(slot.task.id,slot);}

  const finished=key=>virtual.get(key)??completed(s,key,now)?.at;
  // Check temporal viability at the forecast cursor, not just at app opening.
  const possible=(t,at=cursor)=>{
    const d=definition(t.catalogKey);
    if(t.mealAt==null&&routine.skipMorningMeals&&['breakfast','midmorning'].includes(t.catalogKey))return false;
    if(t.catalogKey==='shower'&&(finished('training')||finished('pole'))){
      const trained=Math.max(finished('training')||0,finished('pole')||0);
      if(Math.max(at,t.ready??at,trained)+estimate(s,t,now)*1000>Math.min(end,trained+120*MIN))return false;
    }else if(!activityFits(s,t,now,at))return false;
    if(d?.window&&d.after){const done=finished(d.after);if(done!=null&&!mealFits(s,t,now,Math.max(at,done+d.gap*MIN)))return false;}
    return true;
  };
  const bounds=t=>{
    const d=definition(t.catalogKey);
    if(d?.manualPlanOnly)return null;
    if(d?.explore&&exploratoryDelay(s,d,now)>0&&now<(catalogHistory(s,d.key).findLast(h=>h.reason==='explore-defer'&&h.at<=now)?.at??0)+exploratoryDelay(s,d,now)*86400000)return null;
    if(!rotationReady(s,t,now,result))return null;
    if(d?.hobby&&!t.partial&&memo(s,'hobby-completed:'+t.catalogKey+':'+now,()=>catalogHistory(s,t.catalogKey).some(h=>h.status==='done'&&day(h.at)===day(now)&&h.at<=now))&&!leisureGoalPending(s,t.catalogKey,now))return null;
    if(isRoutineAnchor(t.catalogKey)&&!(estimate(s,t,now)>0))return null;
    if(needsBathroom&&!projectedBathroom&&(t.catalogKey==='coffee'||t.routinePhase==='wash'))return null;
    const slot=routine.slots.get(t.id)??dependencySlots.get(t.id);
    if(slot){
      const gymPriority=s.contexts?.[day(now)]?.trainPriority===true&&routine.gymSlots.includes(t.id);
      if(gymPriority&&slot.earliest<recoveryUntil&&d&&!['basic','dependency'].includes(d.priority))return null;
      return cursor>slot.earliest?null:slot;
    }
    if(routine.gymReserved&&!finished('training')&&['shower','care','gym-late-shower','gym-late-care'].includes(t.catalogKey))return null;
    if(routine.gymReserved&&['shower','care'].includes(t.catalogKey)&&[...routine.slots.keys()].some(id=>remaining.some(x=>x.id===id&&['gym-late-shower','gym-late-care'].includes(x.catalogKey))))return null;
    if((finished('gym-late-shower')||finished('shower')&&finished('training')&&finished('shower')>=finished('training'))&&['shower','gym-late-shower'].includes(t.catalogKey)&&!intentional(t))return null;
    if(finished('gym-late-care')&&t.catalogKey==='care'&&!intentional(t))return null;
    if(t.catalogKey==='training'&&returnedBeforeTraining(s,now)&&active?.catalogKey!=='gym-out')return null;
    if(['gym-prepare','prebreakfast','gym-out','training'].includes(t.catalogKey)&&!routine.gymReserved&&!(t.catalogKey==='prebreakfast'&&t.mealAt!=null))return null;
    if(t.mealAt==null&&routine.skipMorningMeals&&['breakfast','midmorning'].includes(t.catalogKey))return null;
    if(t.catalogKey==='breakfast'&&t.mealAt==null&&s.contexts?.[day(now)]?.train&&!finished('training')&&!finished('gym-back'))return null;
    if(['gym-prepare','prebreakfast','gym-out','gym-back','training','gym-late-shower','gym-late-care',...POLE_KEYS].includes(t.catalogKey)&&!intentional(t))return null;
    if(t.catalogKey==='pole'&&!intentional(t))return null;
    if(t.catalogKey==='prep-breakfast'&&(!remaining.some(x=>x.catalogKey==='breakfast'&&possible(x))||routine.split))return null;
    if(t.catalogKey==='breakfast'&&remaining.some(x=>x.catalogKey==='prep-breakfast'&&possible(x)&&!finished('prep-breakfast')))return null;
    if(t.catalogKey==='nightcare'&&s.tasks.some(x=>x.sport==='pole'&&x.fixedEnd>cursor))return null;
    const morning=cursor<stamp(now,780);
    const pending=k=>remaining.some(x=>x.catalogKey===k&&possible(x));
    const morningBasic=['morning-wash','coffee','breakfast',...(!routine.gymReserved?['shower','care']:[])].some(k=>pending(k)&&!finished(k)&&!routine.slots.has(remaining.find(x=>x.catalogKey===k)?.id));
    const brief=['bed','air','dishes'].includes(t.catalogKey?.split(':')[0]);
    if(morning&&t.catalogKey!=='hair-mask'&&!intentional(t)&&(d?.hobby||d?.careType||kind(t)==='goal'||d?.priority==='maintenance'&&!brief||['walk','pole'].includes(t.catalogKey))&&morningBasic)return null;
    if(morning&&t.catalogKey==='work'&&morningBasic&&pending('breakfast')&&cursor<stamp(now,480))return null;
    const legacyWash=remaining.some(x=>x.catalogKey==='morning-wash'&&!x.routinePhase&&possible(x));
    if(morning&&legacyWash&&t.catalogKey!=='morning-wash'&&['coffee','breakfast','shower','care','work'].includes(t.catalogKey))return null;
    if(t.routinePhase==='teeth'&&!finished('prebreakfast')&&!finished('breakfast')&&pending('breakfast'))return null;
    if(['shower','care'].includes(t.catalogKey)&&!intentional(t)&&!finished('breakfast')&&pending('breakfast')&&!routine.split&&cursor>=stamp(now,375)&&cursor<stamp(now,660))return null;
    if(t.routinePhase==='outfit'&&routine.split&&!finished('training')&&routine.gymReserved)return null;
    if(['shower','gym-late-shower','pole-before-shower'].includes(t.catalogKey)&&remaining.some(x=>x.routinePhase==='outfit'&&x.catalogKey===(t.catalogKey==='gym-late-shower'?'gym-late-care':'care')&&possible(x)&&!routine.slots.has(x.id)))return null;
    if(t.routinePhase==='hair-dry'&&remaining.some(x=>SHOWER_KEYS.includes(x.catalogKey)&&possible(x))&&!SHOWER_KEYS.some(k=>finished(k)))return null;
    if(t.routineSteps?.some(d=>['am-hair','am-hair-products'].includes(d.id))&&remaining.some(x=>x.routinePhase==='hair-dry'&&x.id!==t.id&&possible(x)))return null;
    if(t.routineSteps?.some(d=>d.id==='am-dress')&&remaining.some(x=>x.routinePhase==='outfit'&&x.id!==t.id&&possible(x)))return null;
    if(t.routinePhase==='coffee-enjoy'&&remaining.some(x=>x.routinePhase==='coffee-prepare'&&possible(x)))return null;
    let window=activityWindow(s,t,now);
    if(SHOWER_KEYS.includes(t.catalogKey)&&remaining.some(x=>x.catalogKey==='hair-mask'&&possible(x)&&x.ready<=cursor&&cursor+(estimate(s,x,now)+hairConfig(s,now).waitMinutes*60+estimate(s,t,now))*1000<=activityWindow(s,t,now).end))return null;
    if(t.catalogKey==='shower')window={start:Math.min(stamp(now,390),wakeStart(s,now)??Infinity),end:Math.min(end,stamp(now,1380))};
    let earliest=Math.max(t.ready||now,window.start),latest=window.end;
    if(t.catalogKey?.startsWith('trash:')||t.catalogKey?.startsWith('shopping:')){
      const departure=fixed.find(p=>p.fixedStart>=cursor&&p.fixedStart-cursor<=90*MIN&&['travel','pole'].includes(p.sport));
      if(departure)earliest=Math.min(earliest,Math.max(t.ready||now,cursor));
    }
    if(t.planPrepFor&&!t.eventStep){
      latest=Math.min(latest,t.planPrepDeadline);
      if(remaining.some(x=>SHOWER_KEYS.includes(x.catalogKey)&&possible(x)&&Math.max(cursor,x.ready)+estimate(s,x,now)*1000+estimate(s,t,now)*1000<=latest))return null;
    }

    if(SHOWER_KEYS.includes(t.catalogKey)){const applied=virtual.get('hair-mask');if(applied!=null)earliest=Math.max(earliest,applied+hairConfig(s,now).waitMinutes*MIN);}
    if(t.catalogKey==='hair-mask'){
      const shower=remaining.find(x=>SHOWER_KEYS.includes(x.catalogKey));
      if(!shower)return null;
      const reservedShower=routine.slots.get(shower.id);
      if(reservedShower)latest=Math.min(latest,reservedShower.earliest-hairConfig(s,now).waitMinutes*MIN);
    }
    const night=finished('nightcare')!=null;
    if((d?.legacy||d?.superseded)&&!intentional(t))return null;
    if(d?.collaborationOnly&&!intentional(t)&&!(t.catalogKey?.startsWith('bed:')&&s.preferences?.personalRoutines?.[location]?.['am-bed']>0))return null;
    if(d?.supersedes&&!intentional(t)&&s.excluded.includes('catalog:'+d.supersedes))return null;
    if(d?.supersedes&&!intentional(t)&&(remaining.some(x=>x.catalogKey===d.supersedes&&intentional(x))||result.some(r=>r.task.catalogKey===d.supersedes)||completed(s,d.supersedes,now)))return null;
    if(!homePrerequisites(s,d,now,virtual)||d?.homeCurtains&&!curtainsReady(s,d))return null;
    if(d?.requiresRecent){
      const prior=virtual.get(d.requiresRecent)??latestDone(s,d.requiresRecent);
      if(prior==null||atDayDistance(prior,cursor)>d.recentDays)return null;
    }
    if(t.tripId){
      const trip=s.tasks.find(x=>x.id===t.tripId&&x.trip)||s.history.findLast(x=>x.id===t.tripId&&x.trip&&x.status==='done');
      if(!trip&&!intentional(t))return null;
      if(trip?.fixedStart!=null){if(t.tripPhase==='before')latest=Math.min(latest,trip.fixedStart);else earliest=Math.max(earliest,trip.fixedEnd);}
      if(t.tripPhase==='before'&&trip&&!trip.fixedStart)return null;
      if(t.tripPhase==='before'&&t.tripDate>day(now))latest=Math.min(latest,sleepRecommendation(s,now,cursor,result));
      if(['trip-home','trip-pets'].includes(t.catalogKey)&&!['valladolid','mataro'].includes(location))return null;
    }
    if(d?.category==='professional'){
      if(!s.contexts?.[day(now)]?.work)return null;
      // Separate from work counter; only when the expected work has a viable margin.
      const work=remaining.find(x=>x.catalogKey==='work');
      if(work&&!intentional(t))return null;
    }
    if(d?.category==='pets'&&!intentional(t)&&d.interval===1&&atDayDistance(now,cursor)>0)return null;
    
    if(d?.hobby&&!intentional(t)){
      
      
      
      if(!allowEveningLeisure&&(night||cursor>=stamp(now,1200)))latest=Math.min(latest,sleepRecommendation(s,now,cursor,result));
    }
    if(night&&d&&!d.nightAllowed){
      const trained=Math.max(completed(s,'training',now)?.at??0,completed(s,'pole',now)?.at??0);
      if(t.catalogKey!=='shower'||!trained||cursor>=trained+120*MIN)return null;
    }
    // A work break is protected from another demanding block; essentials can still fit.
    if(cursor<recoveryUntil&&(!d||!['basic','dependency'].includes(d.priority)&&!(d.priority==='personal'&&d.effort===0)))earliest=Math.max(earliest,recoveryUntil);
    if(t.prepareFor){
      if(t.prepareFor!==day(now,1)||t.prepSource==='gym'&&(!s.contexts?.[t.prepareFor]?.train||s.contexts?.[t.prepareFor]?.location!==t.location))return null;
      earliest=Math.max(earliest,stamp(now,1020));
      latest=Math.min(latest,sleepRecommendation(s,now,cursor,result));
    }else if(night&&!d)return null;
    if(d?.priority==='maintenance'){
      if(!houseNeed(s,t,now).due)return null;
      if(returning&&d.interval>1&&periodicUsed>=1&&!intentional(t))return null;
      if(d.key.startsWith('cook:')&&!t.deferred&&!t.explicitTomorrow)return null;
      if(d.key.startsWith('clothes:')&&laundryOpen(s,t.location,cursor))return null;
      if(location==='mataro'&&['linen','floor','dust','bath','plants','laundry'].includes(d.key.split(':')[0])&&!t.deferred&&!t.explicitTomorrow)return null;
      if(!intentional(t)&&!['air','bed'].includes(t.catalogKey?.split(':')[0])&&homeUsed+(divisible(t)?Math.min(estimate(s,t,now),minimumSession(t)):estimate(s,t,now))/60>budget)return null;
      latest=Math.min(latest,nightCutoff);
      if(d.key.startsWith('laundry:')){
        if(laundryOpen(s,t.location,cursor))return null;
        if(!hangSlot(t,Math.max(cursor,earliest)+estimate(s,t,now)*1000))return null;
      }
    }
    if(d?.priority==='goal')latest=Math.min(latest,nightCutoff);
    if(d&&['goal','personal','maintenance'].includes(d.priority)&&!intentional(t)&&!allowEveningLeisure&&(cursor>=stamp(now,1200)||Number.isInteger(s.preferences?.sleepMinutes)&&Number.isInteger(s.preferences?.wake?.[day(now,1)]??s.preferences?.wake?.default)))latest=Math.min(latest,sleepRecommendation(s,now,cursor,result));
    // Rest is started only by explicit choice.
    if(t.catalogKey==='rest')return null;

    // A provisional dependency is feasible only after its projected predecessor,
    // never from an older historic load.
    if(t.repeatAfter!=null){
      const previous=projectedDone.get(t.repeatAfter);
      if(previous==null)return null;
      earliest=Math.max(earliest,previous+d.repeatGap*MIN);
    }else if(t.provisional&&!virtual.has(d.after))return null;
    if(t.catalogKey==='care'&&t.routinePhase!=='outfit'&&finished('shower')==null&&cursor<stamp(now,780)){
      const shower=remaining.find(x=>x.catalogKey==='shower'&&possible(x));
      // Do not wait for an afternoon training session just to get dressed.
      if(shower&&shower.ready<=cursor&&(!s.contexts?.[day(now)]?.train||!routine.split||finished('training')||finished('pole')))return null;
    }
    if(!possible(t))return null;
    if(d?.window){
      earliest=Math.max(earliest,t.mealAt??(t.catalogKey==='lunch'&&now>=stamp(now,720)&&!completed(s,'breakfast',now)?stamp(now,720):stamp(now,d.window[0])));
      if(t.catalogKey==='midmorning'&&routine.gymReserved&&!finished('training')){const train=remaining.find(x=>x.catalogKey==='training');const slot=train&&routine.slots.get(train.id);if(slot&&slot.earliest<stamp(now,720))return null;}
      if(t.catalogKey==='midmorning'&&finished('training')&&!finished('gym-back')&&remaining.some(x=>x.catalogKey==='gym-back'))return null;
      if(d.after){const done=finished(d.after);const prior=remaining.find(x=>x.catalogKey===d.after&&possible(x));if(done!=null)earliest=Math.max(earliest,done+d.gap*MIN);else if(prior)return null;}
    }
    if(d?.prepFor){
      const meal=remaining.find(x=>x.catalogKey===d.prepFor&&possible(x));if(!meal)return null;
      earliest=Math.max(earliest,stamp(now,definition(d.prepFor).window[0]-45));latest=Math.min(latest,end-estimate(s,meal,now)*1000);

    }
    if(d?.main&&['lunch','dinner'].includes(d.key)){
      const mid=d.key==='lunch'?'midmorning':'snack', prev=finished(mid);
      if(remaining.some(x=>x.catalogKey===mid&&possible(x)&&(!finished(definition(mid).after)||mealFits(s,x,now,Math.max(cursor,finished(definition(mid).after)+definition(mid).gap*MIN)))))return null;
      if(prev!=null)earliest=Math.max(earliest,prev+60*MIN);
      const prep=remaining.find(x=>definition(x.catalogKey)?.prepFor===d.key&&possible(x)&&cursor+estimate(s,x,now)*1000+estimate(s,t,now)*1000<=Math.min(end,mealDeadline(s,t,now)));
      if(prep&&!finished(prep.catalogKey))return null;
    }
    if(d?.dependent){
      if(laundryKey(t.catalogKey)&&!t.provisional){const p=laundryPhaseFor(s,t,now);if(!p)return null;earliest=Math.max(earliest,p.ready);}
      else{const done=virtual.get(d.after)??(!t.provisional?s.history.findLast(h=>h.catalogKey===d.after&&h.status==='done')?.at:null);if(done==null)return null;earliest=Math.max(earliest,done+(t.catalogKey?.startsWith('collect-laundry:')?laundryGap(result.findLast(r=>r.task.catalogKey===d.after)?.task.dryMode):d.gap)*MIN);}
    }
    if(t.catalogKey==='shower'){
      if(finished('pole-before-shower'))return null;
      const done=Math.max(finished('training')||0,finished('pole')||0);
      if(done){earliest=Math.max(earliest,done);latest=Math.min(latest,done+120*MIN);}
      else{
        const train=remaining.find(x=>x.catalogKey==='training'&&possible(x));
        const trainWindow=train&&activityWindow(s,train,now);
        if(train&&routine.gymReserved)return null;
        latest=Math.min(latest,stamp(now,780));
      }
    }
    if(t.catalogKey==='nightcare'){
      if(remaining.some(x=>x.catalogKey?.startsWith('pet-wet-night:')&&possible(x)))return null;
      // Do not begin winding down while dinner or a feasible after-training shower is still pending.
      if(!s.preferences?.earlyNight?.[day(now)]&&remaining.some(x=>x.catalogKey==='dinner'&&possible(x)&&!conflict))return null;
      const shower=remaining.find(x=>x.catalogKey==='shower');
      const trained=Math.max(finished('training')||0,finished('pole')||0);
      if(shower&&trained&&Math.max(cursor,trained,shower.ready)+estimate(s,shower,now)*1000<=Math.min(end,trained+120*MIN))return null;
    }
    if(['work','professional-learning'].includes(t.catalogKey)){
      const slots=workWindows(s,now);if(slots){const start=Math.max(cursor,earliest),minSeconds=(divisible(t)?Math.min(estimate(s,t,now),minimumSession(t)):estimate(s,t,now))*1000;
      const slot=slots.find(([a,b])=>Math.max(start,stamp(now,a))+minSeconds<=Math.min(latest,stamp(now,b)));
      if(!slot)return null;earliest=Math.max(earliest,stamp(now,slot[0]));latest=Math.min(latest,stamp(now,slot[1]));}
    }

    if(Math.max(cursor,earliest)+(divisible(t)?Math.min(estimate(s,t,now),minimumSession(t)):estimate(s,t,now))*1000>latest)return null;
    return {earliest,latest};
  };
  // Walk time slots; reserve meal windows and fixed commitments, never overrun a boundary.
  const lastActual=realToday.findLast(h=>!h.concurrent&&!['routine-resolved','reassess'].includes(h.reason));
  for(let guard=0;guard<180&&(cursor<end||fixed.length);guard++){
    const f=fixed[0];
    if(f&&f.fixedStart<=cursor){fixed.shift();const start=Math.max(cursor,f.fixedStart);if(start<f.fixedEnd){result.push({task:f,start,end:f.fixedEnd,seconds:Math.ceil((f.fixedEnd-start)/1000)});cursor=f.fixedEnd;}continue;}
    const margin=eventMargins.find(([a,b])=>a<=cursor&&cursor<b);if(margin){cursor=margin[1];continue;}
    if(cursor>=end){if(f){cursor=f.fixedStart;continue;}break;}
    const stops=[end,f?.fixedStart??Infinity,...routine.reserved.map(([a])=>a).filter(a=>a>cursor),...[...dependencySlots.values()].map(p=>p.earliest).filter(a=>a>cursor)];
    if(cursor<stamp(now,480)&&remaining.some(t=>t.catalogKey==='work'))stops.push(stamp(now,480));
    if(cursor<recoveryUntil)stops.push(recoveryUntil);
    const options=remaining.map(t=>({t,b:bounds(t)})).filter(x=>x.b);
    for(const {t,b} of options){if((definition(t.catalogKey)?.window||definition(t.catalogKey)?.prepFor||definition(t.catalogKey)?.dependent||definition(t.catalogKey)?.category==='pets'&&definition(t.catalogKey)?.dailyOnly||t.catalogKey==='nightcare'||t.catalogKey==='work'&&workWindows(s,now)||t.routinePhase||SHOWER_KEYS.includes(t.catalogKey)&&(maskReady(s,now)||virtual.has('hair-mask')))&&b.earliest>cursor)stops.push(b.earliest);}
    const stop=Math.min(...stops);
    const gap=Math.max(0,Math.floor((stop-cursor)/1000));
    const afterWork=workActivity(result.at(-1)?.task??lastActual);
    const compare=(a,b)=>b.score-a.score||(typeof a.t.id==='number'&&typeof b.t.id==='number'?a.t.id-b.t.id:String(a.t.id)<String(b.t.id)?-1:1);
    const feasible=options.filter(({b})=>b.earliest<=cursor).map(({t,b})=>{
      const d=definition(t.catalogKey),reserved=routine.slots.has(t.id)||dependencySlots.has(t.id);
      let planned=t.catalogKey==='rest'&&!t.customDuration&&!t.partial&&!s.preferences?.durations?.rest?
        Math.min(breakMinutes(s,cursor,result)*60,Math.floor((b.latest-cursor)/1000)):estimate(s,t,now);
      const homeRoom=d?.priority==='maintenance'&&!intentional(t)&&!['air','bed'].includes(t.catalogKey?.split(':')[0])?Math.max(0,(budget-homeUsed)*60):Infinity;
      const slot=Math.min(reserved?Infinity:gap,Math.max(0,Math.floor((b.latest-cursor)/1000)),homeRoom);
      // Time-flexible familiar hobbies can make a genuine longer session of a
      // large gap. Never lengthen a fixed/learned explicit duration or a film.
      if(d?.hobby&&['reading','music','games','puzzle','miniatures'].includes(d.key)&&!t.customDuration&&!t.partial&&!intentional(t)&&!s.preferences?.durations?.[t.catalogKey]&&!matchingHistory(s,t).some(h=>h.status==='done'&&h.seconds>0)){
        const max=({reading:60,music:35,games:90,puzzle:90,miniatures:90})[d.key]*60;
        if(cursor>=stamp(now,840)&&slot>=planned+15*60)planned=Math.min(max,Math.floor(slot/300)*300);
      }
      const closing=t.catalogKey?.startsWith('air:')?remaining.find(x=>x.catalogKey==='close-window:'+t.location):null;
      const openClose=options.find(x=>x.t.catalogKey?.startsWith('close-window:')&&x.b.earliest<=cursor&&x.t.id!==t.id);
      const closingSlack=openClose&&!reserved?estimate(s,openClose.t,now):0;
      const workRoom=Math.min(slot,gap-closingSlack);
      const shortFixedGap=stop===f?.fixedStart&&workRoom>=Math.min(planned,60);
      const secs=t.catalogKey==='work'?workBlockSeconds(planned,now,workRoom>=Math.min(planned,600)||shortFixedGap?workRoom:Infinity):planned;
      let usable=closing&&secs+definition(closing.catalogKey).gap*60+estimate(s,closing,now)>slot?0:secs<=slot&&secs+closingSlack<=gap?secs:reserved&&secs<=slot?secs:divisible(t)&&slot-closingSlack>=Math.min(secs,minimumSession(t))?slot-closingSlack:0;
      // A routine is made of whole individual steps. A nearly full short
      // gap (e.g. 179 seconds during ventilation) must not idle for minutes
      // simply because the grouped phase is 180 seconds long.
      let restRoutine=null;
      if(!usable&&!reserved&&t.routinePhase&&t.routineSteps?.length>1){
        const fit=Math.min(slot,gap-closingSlack);let total=0,index=0;
        while(index<t.routineSteps.length){const step=t.routineSteps[index],group=facialPeriod(step.id);let count=1;if(group)while(index+count<t.routineSteps.length&&facialPeriod(t.routineSteps[index+count].id)===group)count++;const cost=t.routineSteps.slice(index,index+count).reduce((n,x)=>n+x.seconds,0);if(total+cost>fit)break;total+=cost;index+=count;}
        if(index>0&&index<t.routineSteps.length){
          const first=t.routineSteps.slice(0,index),rest=t.routineSteps.slice(index);
          restRoutine={...t,id:t.id+':rest:'+rest[0].id,routineSteps:rest,seconds:rest.reduce((n,x)=>n+x.seconds,0),name:rest.length===1?rest[0].name:t.name};
          t={...t,routineSteps:first,seconds:total,name:first.length===1?first[0].name:t.name};
          usable=planned=total;
        }
      }
      // Do not let a long optional item consume the last viable work window.
      const work=remaining.find(x=>x.catalogKey==='work');
      const workDeadline=stamp(now,1140),workStart=Math.max(cursor,stamp(now,480));
      const blocked=fixed.reduce((n,p)=>n+Math.max(0,Math.min(p.fixedEnd,workDeadline)-Math.max(p.fixedStart,workStart)),0)+routine.reserved.reduce((n,[a,b])=>n+Math.max(0,Math.min(b,workDeadline)-Math.max(a,workStart)),0);
      const workSlack=workDeadline-workStart-blocked-(work?.seconds??0)*1000;
      const optional=d&&['goal','personal','maintenance'].includes(d.priority)&&!['air','bed'].includes(t.catalogKey?.split(':')[0])||!d&&!important(t);
      const switchActivity=afterWork&&t.catalogKey!=='work'&&usable>0;
      const squeeze=work&&optional&&!intentional(t)&&!reserved&&cursor>=stamp(now,480)&&cursor<workDeadline&&workSlack<usable*1000+60*MIN&&!(switchActivity&&usable<=20*60);
      const phaseScore={outfit:375,'hair-dry':465,'dress-after':435,blinds:490,bathroom:470,wash:460,'coffee-prepare':440,'coffee-enjoy':390,teeth:380};
      const wakeScore=t.routinePhase?phaseScore[t.routinePhase]:t.catalogKey==='shower'&&cursor<stamp(now,780)?440:t.catalogKey?.startsWith('air:')?480:t.catalogKey?.startsWith('pet-')&&cursor<stamp(now,780)?430:t.catalogKey?.startsWith('close-window:')?425:t.catalogKey?.startsWith('bed:')?410:null;
      const mealPriority=MEALS.some(m=>m.key===t.catalogKey)?(mealDeadline(s,t,now)-cursor-estimate(s,t,now)*1000<=45*MIN?550:100):0;
      const score=(d?.category==='pets'?200:0)+mealPriority+(reserved?1000:wakeScore??(t.catalogKey==='morning-wash'?200:rating(s,t,cursor,now,result)))+(t.catalogKey==='shower'&&(finished('training')||finished('pole'))?40:0)-(secs>slot?8:0)+Math.min(8,usable/600);
      // A short, automatically selected optional session is a complete
      // useful session, not a fictitious debt of unused minutes.
      const flexibleSession=d&&!continuableHobby(t)&&['goal','personal'].includes(d.priority)&&divisible(t)&&!intentional(t)&&t.catalogKey!=='work';
      return {t,secs:squeeze?0:usable,planned:flexibleSession&&usable>0?usable:planned,score,restRoutine};
    }).filter(x=>x.secs>0).sort(compare);

    const readyForSleep=finished('nightcare')!=null&&!fixed.length&&!allowEveningLeisure&&cursor>=sleepRecommendation(s,now,cursor,result);
    const essential=feasible.find(x=>['basic','dependency'].includes(definition(x.t.catalogKey)?.priority)&&x.t.catalogKey!=='rest');
    if(readyForSleep&&!essential){
      result.push({task:{id:'sleep-now',catalogKey:'sleep',name:'Acostarse',seconds:0},start:cursor,end:cursor,seconds:0});break;
    }
    const alternate=afterWork?feasible.find(x=>definition(x.t.catalogKey)?.window||definition(x.t.catalogKey)?.prepFor||x.t.catalogKey==='prep-breakfast')??feasible.find(x=>['basic','dependency'].includes(definition(x.t.catalogKey)?.priority)&&x.t.catalogKey!=='work'&&x.secs<=20*60)??feasible.find(x=>definition(x.t.catalogKey)?.priority==='maintenance'&&x.secs<=20*60)??feasible.find(x=>x.t.catalogKey!=='work'&&x.secs<=20*60)??(!feasible.some(x=>x.t.catalogKey==='work')?feasible.find(x=>x.t.catalogKey!=='work'):null):null;
    const choice=readyForSleep?essential:feasible[0]?.score>=1000?feasible[0]:alternate??feasible[0];
    if(choice){const {t,secs,planned,restRoutine}=choice;const display=finished('nightcare')!=null&&t.catalogKey==='leisure'&&!t.customDuration?{...t,name:'Dedicar tiempo a una afición tranquila'}:t;result.push({task:display,start:cursor,end:cursor+secs*1000,seconds:secs,planned,partial:secs<planned,...(isRoutineAnchor(t.catalogKey)?{routineSteps:t.routineSteps??blockSteps(s,t.catalogKey,now).filter(d=>d.applicable&&d.automatic&&['pending','deferred'].includes(d.status)).map(d=>({id:d.id,name:d.name,seconds:d.seconds}))}:{})});cursor+=secs*1000;if(definition(t.catalogKey)?.priority==='maintenance'){homeUsed+=secs/60;if(definition(t.catalogKey)?.interval>1)periodicUsed++;}remaining=remaining.filter(x=>x.id!==t.id);if(restRoutine)remaining.push({...restRoutine,ready:cursor});if(t.catalogKey==='work'&&secs<planned)remaining.push({...t,seconds:planned-secs,ready:cursor,partial:true});if(t.catalogKey&&secs===planned){if(t.routinePhase==='bathroom'||t.catalogKey==='morning-wash'&&!t.routinePhase)projectedBathroom=true;if(!t.routinePhase||!remaining.some(x=>x.routineAnchorId===t.routineAnchorId))virtual.set(t.catalogKey,cursor);projectedDone.set(t.id,cursor);}
      dependencySlots.delete(t.id);
      
      if(t.catalogKey?.startsWith('laundry:')&&secs===planned){const slot=hangSlot(t,cursor);if(slot)dependencySlots.set(slot.task.id,slot);}
      continue;}
    const later=options.map(x=>x.b.earliest).filter(x=>x>cursor);
    const sleepAt=finished('nightcare')!=null&&!fixed.length&&!allowEveningLeisure&&sleepRecommendation(s,now,cursor,result)>cursor?sleepRecommendation(s,now,cursor,result):Infinity;
    const jump=Math.min(stop,sleepAt,...later);if(!Number.isFinite(jump)||jump<=cursor)break;cursor=jump;
  }
  return {rows:result,routine};
}

