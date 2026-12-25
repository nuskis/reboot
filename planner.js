import {MEALS,definition,area} from './catalog.js?v=0.3.2';
export const MIN=60000;
export function day(now=Date.now(),offset=0){const d=new Date(now);d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function stamp(now,minutes){const d=new Date(now);d.setHours(0,minutes,0,0);return d.getTime()}
export function minute(at){const d=new Date(at);return d.getHours()*60+d.getMinutes()}
const match=(h,t)=>h.catalogKey===t.catalogKey&&!!t.catalogKey||!t.catalogKey&&h.id===t.id;
const completed=(s,key,now)=>s.history.findLast(h=>h.catalogKey===key&&h.status==='done'&&day(h.at)===day(now));
const events=(s,now)=>s.tasks.filter(t=>t.fixedStart!=null&&day(t.fixedStart)===day(now));
export function sleepEnd(s,now){
  const work=!!s.contexts?.[day(now)]?.work, type=work?'work':'free', cfg=s.preferences?.sleep||{};
  const bedtime=m=>stamp(now,m<360?m+1440:m);
  if(cfg[day(now)]!=null)return bedtime(cfg[day(now)]);
  if(cfg[type]!=null)return bedtime(cfg[type]);
  const samples=s.history.filter(h=>h.catalogKey==='sleep'&&h.status==='done'&&!!s.contexts?.[day(h.at)]?.work===work).slice(-8).map(h=>minute(h.at)).filter(m=>m>=1200&&m<1440);
  return stamp(now,samples.length>=3?Math.round(samples.sort((a,b)=>a-b)[Math.floor(samples.length/2)]/5)*5:work?1350:1380);
}
export function estimate(s,t,now){
  if(t.fixedStart!=null||t.customDuration||t.partial||!t.catalogKey||t.catalogKey==='work')return t.seconds;
  const corrected=s.preferences?.durations?.[t.catalogKey];if(Number.isFinite(corrected)&&corrected>0)return corrected;
  const samples=s.history.filter(h=>match(h,t)&&h.status==='done'&&h.seconds>0&&h.seconds<=4*t.seconds&&!!s.contexts?.[day(h.at)]?.work===!!s.contexts?.[day(now)]?.work&&s.contexts?.[day(h.at)]?.location===s.contexts?.[day(now)]?.location).slice(-7).map(h=>h.seconds);
  if(samples.length<3)return t.seconds;
  samples.sort((a,b)=>a-b);
  return Math.max(60,Math.round((t.seconds+samples[Math.floor(samples.length/2)])/120)*60);
}
// A window is a preferred range, with a bounded extension (60 min main, 30 min
// intermediate). Expiry affects automatic suggestions only, never actual records.
export function mealDeadline(s,t,now){
  const d=definition(t.catalogKey);
  const meal=d?.prepFor?definition(d.prepFor):d;
  if(!meal?.window)return Infinity;
  const cutoff=stamp(now,meal.window[1]+(meal.main?60:30));
  if(!d.prepFor)return cutoff;
  const target=s.tasks.find(x=>x.catalogKey===meal.key&&x.date<=day(now))??{catalogKey:meal.key,seconds:meal.minutes*60};
  return cutoff-estimate(s,target,now)*1000;
}
export function mealFits(s,t,now,at=now){
  const deadline=mealDeadline(s,t,now);
  if(!Number.isFinite(deadline))return true;
  if(t.date&&t.date<day(now))return false;
  const seconds=estimate(s,{...t,seconds:t.seconds??definition(t.catalogKey).minutes*60},now);
  return Math.max(at,t.ready??at)+seconds*1000<=deadline;
}
// An activity's temporal constraint is independent of recurrence and location.
export function activityWindow(s,t,now){
  const d=definition(t.catalogKey), bedtime=sleepEnd(s,now);
  let start=stamp(now,0),end=bedtime;
  if(d?.window){start=stamp(now,d.window[0]);end=Math.min(end,mealDeadline(s,t,now));}
  else if(d?.prepFor){start=stamp(now,definition(d.prepFor).window[0]-45);end=Math.min(end,mealDeadline(s,t,now));}
  else if(d?.beforeBed){start=Math.max(stamp(now,0),bedtime-d.beforeBed*MIN);}
  else if(d?.hours){start=stamp(now,d.hours[0]);end=Math.min(end,stamp(now,d.hours[1]));}
  // An explicit commitment retains its exact start and end, even after bedtime.
  if(t.fixedStart!=null)return {start:t.fixedStart,end:t.fixedEnd};
  return {start,end};
}
export function activityFits(s,t,now,at=now,allowFuture=true){
  if(!t.catalogKey)return true;
  if(!mealFits(s,t,now,at))return false;
  const {start,end}=activityWindow(s,t,now);
  const duration=estimate(s,{...t,seconds:t.seconds??definition(t.catalogKey).minutes*60},now);
  const seconds=divisible(t)?Math.min(duration,10*60):duration;
  const ready=Math.max(at,t.ready??at,start);
  return (allowFuture||ready<=at)&&ready+seconds*1000<=end;
}
export function mealConflict(s,now){
  if(!s.contexts?.[day(now)]||s.closed?.[day(now)])return null;
  for(const [mid,main] of [['midmorning','lunch'],['snack','dinner']]){
    const a=s.tasks.find(t=>t.catalogKey===mid&&t.date<=day(now)), b=s.tasks.find(t=>t.catalogKey===main&&t.date<=day(now));
    if(!a||!b||s.active?.id===a.id||s.active?.id===b.id||!mealFits(s,a,now)||!mealFits(s,b,now))continue;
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
export function important(t){return !t.catalogKey&&t.fixedStart==null||['work','trash','laundry','shopping'].includes(t.catalogKey?.split(':')[0])}
const divisible=t=>['work','learning','home','management','leisure'].includes(area(t))&&!definition(t.catalogKey)?.window&&!['laundry','hang','cook','prep-lunch','prep-dinner','shopping'].includes(t.catalogKey?.split(':')[0]);
function rating(s,t,at,now){
  const def=definition(t.catalogKey),a=area(t), today=day(now), work=s.contexts?.[today]?.work;
  const since=Math.max(0,(at-stamp(now,0))/MIN), overdue=def?.window||def?.prepFor||def?.dailyOnly?0:Math.max(0,(stamp(now,0)-new Date((t.dueSince||t.date)+'T00:00:00').getTime())/86400000);
  const recent=s.history.filter(h=>h.status==='done'&&h.at>=now-7*86400000);
  const todayCount=recent.filter(h=>day(h.at)===today&&area(h)===a).length, weekCount=recent.filter(h=>area(h)===a).length;
  let score=important(t)?45:25;
  if(a==='work')score+=since<840?35:10;
  if(a==='sport'&&since<780)score+=18;
  if(a==='care')score+=12;
  if(t.catalogKey==='nightcare')score+=25;
  if(def?.window){score+=48+Math.max(0,(at-stamp(now,def.window[0]))/MIN)/8;if(def.main)score+=12}
  if(def?.prepFor)score+=60;
  if(!important(t)){const declined=s.history.filter(h=>h.status==='cancelled'&&match(h,t)&&h.at>=now-7*86400000).length;score-=Math.min(10,declined*3);}
  score+=Math.min(25,overdue*(important(t)?7:2))-Math.min(20,todayCount*5+weekCount*.6);
  const matching=recent.filter(h=>match(h,t)&&!!s.contexts?.[day(h.at)]?.work===!!work&&s.contexts?.[day(h.at)]?.location===s.contexts?.[today]?.location);
  if(matching.length>=3){const mean=matching.reduce((n,h)=>n+minute(h.at),0)/matching.length;score+=Math.max(0,10-Math.abs(minute(at)-mean)/30)}
  const last=recent.at(-1), effort=recent.filter(h=>h.at>=now-120*MIN&&['work','sport','home','learning'].includes(area(h))).reduce((n,h)=>n+(h.seconds??(definition(h.catalogKey)?.minutes||15)*60),0);
  if(t.catalogKey==='rest'&&(effort>=60*60||s.preferences?.energy?.[today]==='low'))score+=55;
  if(s.preferences?.energy?.[today]==='low'&&['sport','work'].includes(a)&&!important(t))score-=15;
  if(s.preferences?.energy?.[today]==='high'&&['sport','learning'].includes(a))score+=8;
  if(last&&area(last)===a&&!important(t))score-=4;
  return score;
}
// Pure forecast; actual times are recomputed from wall clock and persisted decisions.
export function planDay(s,now,candidates){
  if(s.closed?.[day(now)])return [];
  const fixed=events(s,now).filter(t=>t.fixedEnd>now&&t.id!==s.active?.id).sort((a,b)=>a.fixedStart-b.fixedStart);
  let cursor=now, end=sleepEnd(s,now), result=[], remaining=candidates.filter(t=>t.fixedStart==null&&t.id!==s.active?.id);
  const virtual=new Map(), conflict=mealConflict(s,now);
  const active=s.tasks.find(t=>t.id===s.active?.id);
  if(active){cursor=Math.max(now,s.active.started+(s.active.segmentSeconds||active.seconds)*1000);result.push({task:active,start:s.active.started,end:cursor,seconds:s.active.segmentSeconds||active.seconds});if(active.catalogKey&&!s.active.segmentSeconds)virtual.set(active.catalogKey,cursor);if(active.catalogKey==='work'&&s.active.segmentSeconds<active.seconds)remaining.push({...active,seconds:active.seconds-s.active.segmentSeconds,ready:cursor+5*MIN,partial:true});}
  const finished=key=>virtual.get(key)??completed(s,key,now)?.at;
  // Check temporal viability at the forecast cursor, not just at app opening.
  const possible=(t,at=cursor)=>{
    if(!activityFits(s,t,now,at))return false;
    const d=definition(t.catalogKey);
    if(d?.window&&d.after){const done=finished(d.after);if(done!=null&&!mealFits(s,t,now,Math.max(at,done+d.gap*MIN)))return false;}
    return true;
  };
  const bounds=t=>{
    const d=definition(t.catalogKey), window=activityWindow(s,t,now);let earliest=Math.max(t.ready||now,window.start),latest=window.end;
    if(!possible(t))return null;
    if(d?.window){
      earliest=Math.max(earliest,stamp(now,d.window[0]));
      if(d.after){const done=finished(d.after);const prior=remaining.find(x=>x.catalogKey===d.after&&possible(x));if(done!=null)earliest=Math.max(earliest,done+d.gap*MIN);else if(prior)return null;}
    }
    if(d?.prepFor){
      const meal=remaining.find(x=>x.catalogKey===d.prepFor&&possible(x));if(!meal)return null;
      earliest=Math.max(earliest,stamp(now,definition(d.prepFor).window[0]-45));latest=Math.min(latest,end-estimate(s,meal,now)*1000);
      if(conflict?.main===d.prepFor)return null;
    }
    if(d?.main&&['lunch','dinner'].includes(d.key)){
      const mid=d.key==='lunch'?'midmorning':'snack', prev=finished(mid);
      if(remaining.some(x=>x.catalogKey===mid&&possible(x)))return null;
      if(prev!=null&&mealFits(s,t,now,prev+60*MIN))earliest=Math.max(earliest,prev+60*MIN);
      const prep=remaining.find(x=>definition(x.catalogKey)?.prepFor===d.key&&possible(x)&&cursor+estimate(s,x,now)*1000+estimate(s,t,now)*1000<=Math.min(end,mealDeadline(s,t,now)));
      if(prep&&!finished(prep.catalogKey))return null;
    }
    if(d?.dependent){const done=finished(d.after)??s.history.findLast(h=>h.catalogKey===d.after&&h.status==='done')?.at;if(done==null)return null;earliest=Math.max(earliest,done+d.gap*MIN);}
    if(t.catalogKey==='shower'){const train=remaining.find(x=>['training','pole'].includes(x.catalogKey));if(train&&possible(train)&&cursor<stamp(now,1080))return null;const done=Math.max(finished('training')||0,finished('pole')||0);if(done)earliest=Math.max(earliest,done);}
    if(conflict&&[conflict.mid,conflict.main].includes(t.catalogKey))return null;
    if(Number.isFinite(mealDeadline(s,t,now))&&Math.max(cursor,earliest)+estimate(s,t,now)*1000>latest)return null;
    return {earliest,latest};
  };
  // Walk time slots; reserve meal windows and fixed commitments, never overrun a boundary.
  for(let guard=0;guard<180&&(cursor<end||fixed.length);guard++){
    const f=fixed[0];
    if(f&&f.fixedStart<=cursor){fixed.shift();const start=Math.max(cursor,f.fixedStart);if(start<f.fixedEnd){result.push({task:f,start,end:f.fixedEnd,seconds:Math.ceil((f.fixedEnd-start)/1000)});cursor=f.fixedEnd;}continue;}
    if(cursor>=end){if(f){cursor=f.fixedStart;continue;}break;}
    const stops=[end,f?.fixedStart??Infinity];
    const options=remaining.map(t=>({t,b:bounds(t)})).filter(x=>x.b);
    for(const {t,b} of options){if((definition(t.catalogKey)?.window||definition(t.catalogKey)?.prepFor||t.catalogKey==='nightcare')&&b.earliest>cursor)stops.push(b.earliest);}
    const stop=Math.min(...stops);
    const gap=Math.max(0,Math.floor((stop-cursor)/1000));
    const feasible=options.filter(({b})=>b.earliest<=cursor).map(({t,b})=>{const planned=estimate(s,t,now),secs=t.catalogKey==='work'?Math.min(planned,50*60):planned,slot=Math.min(gap,Math.max(0,Math.floor((b.latest-cursor)/1000)));return {t,secs:secs<=slot?secs:divisible(t)&&slot>=10*60?slot:0,planned,score:rating(s,t,cursor,now)}}).filter(x=>x.secs>0).sort((a,b)=>b.score-a.score||a.t.id-b.t.id);
    const choice=feasible[0];
    if(choice){const {t,secs,planned}=choice;result.push({task:t,start:cursor,end:cursor+secs*1000,seconds:secs,planned,partial:secs<planned});cursor+=secs*1000;remaining=remaining.filter(x=>x.id!==t.id);if(t.catalogKey==='work'&&secs<planned)remaining.push({...t,seconds:planned-secs,ready:cursor+5*MIN,partial:true});if(t.catalogKey&&secs===planned)virtual.set(t.catalogKey,cursor);continue;}
    const later=options.map(x=>x.b.earliest).filter(x=>x>cursor);
    const jump=Math.min(stop,...later);if(!Number.isFinite(jump)||jump<=cursor)break;cursor=jump;
  }
  return result;
}
