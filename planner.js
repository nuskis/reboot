import {MEALS,definition,area,intentional,kind,realPending,GYM_KEYS,POLE_KEYS} from './catalog.js?v=0.3.8';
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
  const samples=s.history.filter(h=>h.catalogKey==='sleep'&&h.status==='done'&&!!s.contexts?.[day(h.at)]?.work===work).slice(-8).map(h=>minute(h.at)).filter(m=>m>=1080||m<360).map(m=>m<360?m+1440:m);
  return stamp(now,samples.length>=3?Math.round(samples.sort((a,b)=>a-b)[Math.floor(samples.length/2)]/5)*5:work?1350:1380);
}

export function sleepRecommendation(s,now,at=now,projected=[]){
  const end=sleepEnd(s,now), cfg=s.preferences?.wake||{};
  // No inferred alarm: only use an explicitly configured next-morning wake time.
  const wake=cfg[day(now,1)]??cfg.default;
  const target=s.preferences?.sleepMinutes;
  const wakeLimit=Number.isInteger(wake)&&Number.isInteger(target)?stamp(now,1440+wake)-target*MIN:Infinity;
  const tired=s.preferences?.energy?.[day(now)]==='low'||recentEffort(s,at,projected)>=100*60;
  return Math.min(end-(tired?90:45)*MIN,wakeLimit);
}
export const nightMode=(s,now)=>!!completed(s,'nightcare',now);
const atDayDistance=(a,b)=>Math.round((stamp(b,0)-stamp(a,0))/86400000);
const latestDone=(s,key)=>s.history.findLast(h=>h.catalogKey===key&&h.status==='done')?.at;
const effortOf=t=>definition(t.catalogKey)?.effort??(t.fixedStart!=null?2:1);
const durationOf=h=>h.seconds??(definition(h.catalogKey)?.minutes??15)*60;
export function recentEffort(s,at,projected=[]){
  const done=[...s.history.filter(h=>['done','partial'].includes(h.status)),...projected.map(x=>({...x.task,at:x.end,seconds:x.seconds}))].filter(h=>h.at<=at&&h.at>=at-120*MIN);
  const rest=Math.max(0,...done.filter(h=>h.catalogKey==='rest').map(h=>h.at));
  return done.filter(h=>h.at>rest&&effortOf(h)>=2).reduce((n,h)=>n+durationOf(h),0);
}
export function breakMinutes(s,at,projected=[]){
  const energy=s.preferences?.energy?.[day(at)];
  const effort=recentEffort(s,at,projected);
  return energy==='low'||effort>=100*60?20:effort>=50*60?10:5;
}
export function laundryOpen(s,location){
  const wash=latestDone(s,'laundry:'+location), collected=latestDone(s,'collect-laundry:'+location);
  return wash!=null&&(collected==null||wash>collected);
}
function homeLimit(s,now){
  const c=s.contexts?.[day(now)],energy=s.preferences?.energy?.[day(now)];
  if(!c||c.location==='other')return 0;
  const busy=Number(c.work)+Number(c.train);
  const base=c.location==='mataro'?30:90;
  return Math.max(0,base-busy*(c.location==='mataro'?10:20)+(energy==='low'?-25:energy==='high'?15:0));
}
// Only recorded stays count (including today's declared context), not calendar absence.
export function houseNeed(s,t,now){
  const d=definition(t.catalogKey),today=day(now);
  if(d?.priority!=='maintenance')return {due:true,score:0};
  const last=s.history.findLast(h=>(h.catalogKey===t.catalogKey||h.catalogKey===d.supersedes)&&h.status==='done');
  const visits=Object.entries(s.contexts??{}).filter(([date,c])=>date<=today&&(!last||date>day(last.at))&&c.location===t.location).length;
  const interval=t.catalogKey.startsWith('laundry:')?2:d.interval;
  const phase=1+[...t.catalogKey].reduce((n,c)=>n+c.charCodeAt(0),0)%Math.min(interval,4);
  return {due:intentional(t)||(last?visits>=interval:visits>=phase),score:Math.min(12,visits*2),visits};
}
function returnDay(s,now){
  const today=day(now),loc=s.contexts?.[today]?.location;
  const prior=Object.entries(s.contexts??{}).filter(([date])=>date<today).sort(([a],[b])=>b.localeCompare(a))[0];
  return !!prior&&prior[1].location!==loc&&Object.entries(s.contexts??{}).some(([date,c])=>date<today&&c.location===loc);
}
function goalAllowance(s,now,end){
  const today=day(now),c=s.contexts?.[today],energy=s.preferences?.energy?.[today];
  const remaining=Math.max(0,(end-now)/MIN);
  const fixed=events(s,now).reduce((n,t)=>n+Math.max(0,Math.min(end,t.fixedEnd)-Math.max(now,t.fixedStart))/MIN,0);
  const required=s.tasks.filter(t=>t.date<=today&&(t.catalogKey==='work'&&c?.work||t.catalogKey==='training'&&c?.train)).reduce((n,t)=>n+t.seconds/60,0);
  // Ceiling for automatic proposals, not a daily goal. Leave room for meals,
  // personal time and unavoidable tasks before filling discretionary learning.
  const ceiling=energy==='low'?20:energy==='high'?90:60;
  return Math.max(0,Math.min(ceiling,Math.floor((remaining-fixed-required-120)*.25)));
}
export function travelMinutes(s,key,now){
  const loc=s.contexts?.[day(now)]?.location, pole=key.startsWith('pole-');
  const defaults=pole?{valladolid:30,mataro:15}:{valladolid:15,mataro:20};
  const v=s.preferences?.travel?.[loc]?.[key];
  if(Number.isInteger(v))return v;
  const samples=s.history.filter(h=>h.catalogKey===key&&h.status==='done'&&h.seconds>0&&h.seconds<=120*60&&s.contexts?.[day(h.at)]?.location===loc).slice(-7).map(h=>Math.ceil(h.seconds/60)).sort((a,b)=>a-b);
  return samples.length>=3?samples[Math.floor(samples.length/2)]:defaults[loc]??null;
}
const isTravel=k=>['gym-out','gym-back','pole-out','pole-back'].includes(k);
export function estimate(s,t,now){
  if(t.fixedStart!=null||t.customDuration||t.partial||!t.catalogKey||t.catalogKey==='work')return t.seconds;
  if(isTravel(t.catalogKey))return (travelMinutes(s,t.catalogKey,now)??t.seconds/60)*60;
  const corrected=s.preferences?.durations?.[t.catalogKey];if(Number.isFinite(corrected)&&corrected>0)return corrected;
  if(t.catalogKey==='training'&&s.contexts?.[day(now)]?.location==='mataro'&&!s.history.some(h=>match(h,t)&&h.status==='done'&&s.contexts?.[day(h.at)]?.location==='mataro'))return 120*60;
  if(t.catalogKey==='care'){
    const c=s.contexts?.[day(now)], outing=c?.train||events(s,now).some(p=>p.fixedEnd>now&&p.fixedStart<stamp(now,780));
    return (outing?25:c?.work?15:20)*60;
  }
  if(t.catalogKey==='rest')return Math.max(10,breakMinutes(s,now))*60;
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
  else if(d?.beforeBed){start=Math.max(stamp(now,0),t.catalogKey==='sleep'?Math.min(bedtime-45*MIN,sleepRecommendation(s,now)):Math.min(bedtime-d.beforeBed*MIN,sleepRecommendation(s,now)-30*MIN));}
  else if(d?.hours){start=stamp(now,d.hours[0]);end=Math.min(end,stamp(now,d.hours[1]));}
  if(t.catalogKey==='care'&&completed(s,'training',now))end=Math.min(bedtime,Math.max(end,completed(s,'training',now).at+180*MIN));
  if(t.catalogKey==='shower'){
    const trained=Math.max(completed(s,'training',now)?.at??0,completed(s,'pole',now)?.at??0);
    if(trained){start=Math.max(start,trained);end=Math.min(end,trained+120*MIN);}
    else end=Math.min(end,stamp(now,780));
  }
  // An explicit commitment retains its exact start and end, even after bedtime.
  if(t.fixedStart!=null)return {start:t.fixedStart,end:t.fixedEnd};
  return {start,end};
}
export function activityFits(s,t,now,at=now,allowFuture=true){
  if(!t.catalogKey)return true;
  if(!mealFits(s,t,now,at))return false;
  if(isTravel(t.catalogKey)&&travelMinutes(s,t.catalogKey,now)==null)return false;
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
export function important(t){return t.prepareFor?t.prepKind==='essential':!t.catalogKey&&t.fixedStart==null||['required','dependency'].includes(definition(t.catalogKey)?.priority)}
const divisible=t=>definition(t.catalogKey)?.divisible??(!t.catalogKey&&t.fixedStart==null&&!t.prepareFor);
function rating(s,t,at,now){
  const def=definition(t.catalogKey),a=area(t), today=day(now), work=s.contexts?.[today]?.work;
  const since=Math.max(0,(at-stamp(now,0))/MIN), overdue=def?.window||def?.prepFor||def?.dailyOnly?0:Math.max(0,(stamp(now,0)-new Date((t.dueSince||t.date)+'T00:00:00').getTime())/86400000);
  const recent=s.history.filter(h=>h.status==='done'&&h.at>=now-7*86400000);
  const todayCount=recent.filter(h=>day(h.at)===today&&area(h)===a).length, weekCount=recent.filter(h=>area(h)===a).length;
  let score=important(t)?45:25;
  if(t.prepareFor)score=t.prepKind==='essential'?85:38;
  if(def?.priority==='maintenance')score+=houseNeed(s,t,now).score+(intentional(t)?20:0);
  if(kind(t)==='goal'){
    const lastGoal=s.history.findLast(h=>match(h,t)&&['done','partial'].includes(h.status));
    const days=lastGoal?Math.max(0,(stamp(now,0)-stamp(lastGoal.at,0))/86400000):7;
    // Bounded opportunity, not debt. Existing interval expresses relative preference.
    score+=Math.min(12,days*2)+Math.max(0,8-(def.interval??1));
    if(s.preferences?.goals?.[t.catalogKey]==='priority')score+=20;
    if(lastGoal&&day(lastGoal.at)===today)score-=12;
  }
  if(def?.priority==='personal')score+=since>=1020?22:8;
  if(def?.category==='pets')score+=90;
  if(t.tripId)score+=40;
  if(def?.careType==='periodic')score-=15;
  if(def?.hobby){
    const sameContext=h=>s.contexts?.[day(h.at)]?.location===s.contexts?.[today]?.location&&Math.abs(minute(h.at)-minute(at))<=180;
    const liked=recent.filter(h=>match(h,t)), repeats=liked.filter(h=>h.at>=now-2*86400000).length;
    const rejects=s.history.filter(h=>match(h,t)&&h.status==='cancelled'&&h.reason==='omit'&&h.at>=now-30*86400000&&sameContext(h)).length;
    score+=Math.min(8,liked.length*2)-Math.min(18,repeats*9)-(rejects>=2?Math.min(15,rejects*4):0);
    if(s.preferences?.hobbies?.[t.catalogKey]==='favorite')score+=15;
    if(def.explore)score-=12-Math.min(12,liked.length*3);
    if(t.catalogKey==='reading'&&since<1080)score+=8;
    if(s.preferences?.energy?.[today]==='low')score+=def.effort===0?10:-12*def.effort;
    if(since>=1200&&t.catalogKey==='reading')score+=5;
  }
  if(['bed','air','dishes'].includes(t.catalogKey?.split(':')[0])&&since<600)score+=35;
  if(t.catalogKey==='care')score+=60;
  if(t.catalogKey==='shower')score+=75;
  if(def?.priority==='dependency')score+=55;
  if(a==='work')score+=since<840?35:10;
  if(a==='sport'&&since<780)score+=18;
  if(a==='care')score+=12;
  if(t.catalogKey==='nightcare')score+=25;
  if(def?.window){score+=48+Math.max(0,(at-stamp(now,def.window[0]))/MIN)/8;if(def.main)score+=12}
  if(def?.prepFor)score+=60;
  if(!important(t)&&!def?.hobby){const declined=s.history.filter(h=>h.status==='cancelled'&&h.reason!=='replan'&&h.reason!=='tomorrow'&&match(h,t)&&h.at>=now-7*86400000).length;score-=Math.min(10,declined*3);}
  score+=Math.min(25,(!realPending(t)||t.location||def?.hobby||def?.legacy?0:overdue)*(important(t)?7:2))-Math.min(20,todayCount*5+weekCount*.6);
  const matching=recent.filter(h=>match(h,t)&&!!s.contexts?.[day(h.at)]?.work===!!work&&s.contexts?.[day(h.at)]?.location===s.contexts?.[today]?.location);
  if(matching.length>=3){const mean=matching.reduce((n,h)=>n+minute(h.at),0)/matching.length;score+=Math.max(0,10-Math.abs(minute(at)-mean)/30)}
  const last=recent.at(-1), effort=recent.filter(h=>h.at>=now-120*MIN&&['work','sport','home','learning'].includes(area(h))).reduce((n,h)=>n+(h.seconds??(definition(h.catalogKey)?.minutes||15)*60),0);
  if(t.catalogKey==='rest')score+=55;
  if(s.preferences?.energy?.[today]==='low'&&def?.effort>=2&&!important(t))score-=18;
  if(s.preferences?.energy?.[today]==='high'&&['sport','learning'].includes(a))score+=8;
  if(last&&area(last)===a&&!important(t))score-=4;
  return score;
}
// Reserve complete sequences before filling optional activities. The reservation
// is a forecast only; on every real completion it is recalculated from the clock.
function routineReservations(s,now,candidates,cursor,end,fixed){
  const slots=new Map(), reserved=[];
  const today=day(now), c=s.contexts?.[today], byKey=k=>candidates.find(t=>t.catalogKey===k&&t.id!==s.active?.id);
  const done=k=>completed(s,k,now), activeKey=s.tasks.find(t=>t.id===s.active?.id)?.catalogKey;
  const timeFor=t=>estimate(s,t,now)*1000;
  const overlap=(a,b)=>[...fixed.map(t=>[t.fixedStart,t.fixedEnd]),...reserved].find(([x,y])=>a<y&&b>x);
  const place=(tasks,start)=>{let at=start;for(const t of tasks){const finish=at+timeFor(t);slots.set(t.id,{earliest:at,latest:finish});reserved.push([at,finish]);at=finish;}return at;};
  const matchSequence=(tasks,start,limit)=>{
    if(!tasks.length)return null;
    const total=tasks.reduce((n,t)=>n+timeFor(t),0);let at=start;
    for(let i=0;i<30&&at+total<=limit;i++){
      let offset=0,shift=at;
      for(const t of tasks){shift=Math.max(shift,(t.ready??at)-offset);offset+=timeFor(t);}
      if(shift>at){at=shift;continue;}
      const blocked=overlap(at,at+total);if(blocked){at=blocked[1];continue;}
      return at;
    }return null;
  };
  // Explicit pole class: protect both sides of the fixed appointment.
  const pole=s.tasks.find(t=>t.sport==='pole'&&t.date===today&&t.fixedEnd>now);
  if(pole){
    const pre=['pole-before-shower','pole-prepare','pole-out'].map(byKey).filter(t=>t&&!(t.catalogKey==='pole-before-shower'&&(done('shower')||done('gym-late-shower')||activeKey==='shower'||activeKey==='gym-late-shower'||byKey('shower')&&matchSequence([byKey('shower')],Math.max(cursor,stamp(now,390)),Math.min(stamp(now,780),pole.fixedStart-45*MIN))!=null))),post=['pole-back','pole-after-care'].map(byKey).filter(Boolean);
    const known=travelMinutes(s,'pole-out',now)!=null&&travelMinutes(s,'pole-back',now)!=null;
    const preStart=pole.fixedStart-5*MIN-pre.reduce((n,t)=>n+timeFor(t),0);
    if(known&&pre.length&&preStart>=cursor&&pre.every(t=>(t.ready??cursor)<=preStart)&&!overlap(preStart,pole.fixedStart))place(pre,preStart);
    const after=matchSequence(post,pole.fixedEnd,end);if(known&&after!=null)place(post,after);
  }else if(done('pole')||s.history.some(h=>h.sport==='pole'&&h.status==='done'&&day(h.at)===today)){
    const post=['pole-back','pole-after-care'].map(byKey).filter(Boolean),after=matchSequence(post,cursor,end);
    if(after!=null&&travelMinutes(s,'pole-back',now)!=null)place(post,after);
  }
  const gym=byKey('training'), outbound=done('gym-out')||activeKey==='gym-out';
  const afterTraining=done('training')||activeKey==='training';
  const wash=byKey('morning-wash'), breakfast=byKey('breakfast');
  const known=travelMinutes(s,'gym-out',now)!=null&&travelMinutes(s,'gym-back',now)!=null;
  let gymReserved=false, split=false;
  if(afterTraining||outbound&&!gym){
    const late=done('shower')&&(done('training')?.at??(activeKey==='training'?cursor:0))>done('shower').at;
    const keys=[...(outbound?['gym-back']:[]),late?'gym-late-shower':'shower',late?'gym-late-care':'care',...(done('prebreakfast')?['breakfast']:[])];
    const tasks=keys.map(byKey).filter(Boolean),start=matchSequence(tasks,cursor,Math.min(end,cursor+180*MIN));
    if(start!=null)place(tasks,start);
  }else if(gym&&c?.train&&known){
    const pre=['prep-breakfast','prebreakfast','gym-prepare','gym-out'].map(byKey).filter(Boolean);
    const post=['gym-back','shower','care','breakfast'].map(byKey).filter(Boolean);
    const useSplit=!done('breakfast')&&!!breakfast&&(!!byKey('prebreakfast')||!!done('prebreakfast'));
    const morning=[...pre.filter(t=>useSplit||!['prebreakfast','prep-breakfast'].includes(t.catalogKey)),gym,...post.filter(t=>useSplit||t.catalogKey!=='breakfast')];
    const before=morning.slice(0,morning.indexOf(gym)).reduce((n,t)=>n+timeFor(t),0);
    const learned=s.history.filter(h=>h.catalogKey==='training'&&h.status==='done'&&h.seconds>0&&s.contexts?.[day(h.at)]?.location===c.location).slice(-7).map(h=>minute(h.at)-Math.round(h.seconds/60)).filter(m=>m>=420&&m<=660).sort((a,b)=>a-b);
    const preferred=learned.length>=3?learned[Math.floor(learned.length/2)]:420;
    const earliest=Math.max(cursor+(wash?timeFor(wash):0),stamp(now,preferred)-before);
    const morningEnd=useSplit?stamp(now,660):stamp(now,840);
    const fitsWork=(tasks,start)=>{
      if(!c.work)return true;
      const w=candidates.find(t=>t.catalogKey==='work');if(!w)return true;
      const a=Math.max(cursor,stamp(now,480)),b=Math.min(end,stamp(now,1140));
      const overlapWork=(x,y)=>Math.max(0,Math.min(b,y)-Math.max(a,x));
      const busy=fixed.reduce((n,t)=>n+overlapWork(t.fixedStart,t.fixedEnd),0)+overlapWork(start,start+tasks.reduce((n,t)=>n+timeFor(t),0));
      return b-a-busy>=w.seconds*1000+Math.ceil(w.seconds/3000)*5*MIN+60*MIN;
    };
    let start=matchSequence(morning,earliest,Math.min(end,morningEnd));
    if(start!=null&&fitsWork(morning,start)){place(morning,start);gymReserved=true;split=useSplit;}
    else if(!done('prebreakfast')||outbound){
      // A late session must not postpone the ordinary breakfast.
      const alternative=[...pre.filter(t=>!['prebreakfast','prep-breakfast'].includes(t.catalogKey)),gym,...['gym-back','gym-late-shower','gym-late-care'].map(byKey).filter(Boolean)];
      const alt=matchSequence(alternative,Math.max(cursor,outbound?cursor:stamp(now,930)),Math.min(end,stamp(now,1200)));
      if(alt!=null&&(outbound||fitsWork(alternative,alt))){place(alternative,alt);gymReserved=true;}
    }
  }
  if(outbound&&!gymReserved&&!afterTraining&&!slots.has(byKey('gym-back')?.id)){
    const back=byKey('gym-back'),start=back&&matchSequence([back],cursor,end);if(start!=null)place([back],start);
  }
  return {slots,reserved,gymReserved,split,gymPending:!!gym,afterTraining:!!afterTraining};
}
// Pure forecast; actual times are recomputed from wall clock and persisted decisions.
export function planDay(s,now,candidates,{allowEveningLeisure=false}={}){
  if(s.closed?.[day(now)])return [];
  const fixed=events(s,now).filter(t=>t.fixedEnd>now&&t.id!==s.active?.id).sort((a,b)=>a.fixedStart-b.fixedStart);
  let cursor=now, end=sleepEnd(s,now), result=[], remaining=candidates.filter(t=>t.fixedStart==null&&t.id!==s.active?.id);
  const virtual=new Map(), conflict=mealConflict(s,now);
  const location=s.contexts?.[day(now)]?.location;
  let homeUsed=s.history.filter(h=>day(h.at)===day(now)&&h.location===location&&['done','partial'].includes(h.status)&&definition(h.catalogKey)?.priority==='maintenance').reduce((n,h)=>n+durationOf(h)/60,0);
  const returning=returnDay(s,now);
  const budget=Math.min(homeLimit(s,now),returning?(location==='valladolid'?45:20):Infinity);
  let periodicUsed=s.history.filter(h=>day(h.at)===day(now)&&h.location===location&&['done','partial'].includes(h.status)&&definition(h.catalogKey)?.priority==='maintenance'&&definition(h.catalogKey)?.interval>1).length;
  const goalCap=goalAllowance(s,now,end);
  let goalUsed=s.history.filter(h=>day(h.at)===day(now)&&['done','partial'].includes(h.status)&&kind(h)==='goal').reduce((n,h)=>n+durationOf(h)/60,0);
  const energy=s.preferences?.energy?.[day(now)];
  const nightCutoff=end-30*MIN;
  const lastWork=s.history.findLast(h=>h.catalogKey==='work'&&['done','partial'].includes(h.status)&&day(h.at)===day(now));
  let recoveryUntil=lastWork?lastWork.at+breakMinutes(s,lastWork.at)*MIN:0;
  const active=s.tasks.find(t=>t.id===s.active?.id);
  if(active){cursor=Math.max(now,s.active.started+(s.active.segmentSeconds||active.seconds)*1000);result.push({task:active,start:s.active.started,end:cursor,seconds:s.active.segmentSeconds||active.seconds});if(active.catalogKey&&!s.active.segmentSeconds)virtual.set(active.catalogKey,cursor);if(active.catalogKey==='work')recoveryUntil=cursor+breakMinutes(s,cursor,result)*MIN;if(active.catalogKey==='work'&&s.active.segmentSeconds<active.seconds)remaining.push({...active,seconds:active.seconds-s.active.segmentSeconds,ready:cursor+breakMinutes(s,cursor,result)*MIN,partial:true});}
  const routine=routineReservations(s,now,candidates,cursor,end,fixed);
  const finished=key=>virtual.get(key)??completed(s,key,now)?.at;
  // Check temporal viability at the forecast cursor, not just at app opening.
  const possible=(t,at=cursor)=>{
    const d=definition(t.catalogKey);
    if(t.catalogKey==='shower'&&(finished('training')||finished('pole'))){
      const trained=Math.max(finished('training')||0,finished('pole')||0);
      if(Math.max(at,t.ready??at,trained)+estimate(s,t,now)*1000>Math.min(end,trained+120*MIN))return false;
    }else if(!activityFits(s,t,now,at))return false;
    if(d?.window&&d.after){const done=finished(d.after);if(done!=null&&!mealFits(s,t,now,Math.max(at,done+d.gap*MIN)))return false;}
    return true;
  };
  const bounds=t=>{
    const d=definition(t.catalogKey);
    const slot=routine.slots.get(t.id);
    if(slot)return cursor>slot.earliest?null:slot;
    if(['gym-prepare','prebreakfast','gym-out','gym-back','training','gym-late-shower','gym-late-care',...POLE_KEYS].includes(t.catalogKey)&&!intentional(t))return null;
    if(t.catalogKey==='pole'&&!intentional(t))return null;
    if(t.catalogKey==='prep-breakfast'&&(!remaining.some(x=>x.catalogKey==='breakfast'&&possible(x))||routine.split))return null;
    if(t.catalogKey==='breakfast'&&remaining.some(x=>x.catalogKey==='prep-breakfast'&&possible(x)&&!finished('prep-breakfast')))return null;
    if(t.catalogKey==='nightcare'&&s.tasks.some(x=>x.sport==='pole'&&x.fixedEnd>cursor))return null;
    const morning=cursor<stamp(now,780);
    const pending=k=>remaining.some(x=>x.catalogKey===k&&possible(x));
    const morningBasic=['morning-wash','breakfast','shower','care'].some(k=>pending(k)&&!finished(k)&&!routine.slots.has(remaining.find(x=>x.catalogKey===k)?.id));
    const brief=['bed','air','dishes'].includes(t.catalogKey?.split(':')[0]);
    if(morning&&!intentional(t)&&(d?.hobby||d?.careType||kind(t)==='goal'||d?.priority==='maintenance'&&!brief||['walk','pole'].includes(t.catalogKey))&&(morningBasic||routine.gymReserved&&!finished('training')&&routine.split))return null;
    if(morning&&t.catalogKey==='work'&&morningBasic&&pending('breakfast')&&cursor<stamp(now,480))return null;
    if(morning&&brief&&pending('morning-wash')&&!finished('morning-wash'))return null;
    if(t.catalogKey!=='morning-wash'&&morning&&pending('morning-wash')&&['breakfast','shower','care','work'].includes(t.catalogKey))return null;
    let window=activityWindow(s,t,now);
    if(t.catalogKey==='shower')window={start:stamp(now,390),end:Math.min(end,stamp(now,1380))};
    let earliest=Math.max(t.ready||now,window.start),latest=window.end;
    const night=finished('nightcare')!=null;
    if((d?.legacy||d?.superseded)&&!intentional(t))return null;
    if(d?.collaborationOnly&&!intentional(t))return null;
    if(d?.supersedes&&!intentional(t)&&s.excluded.includes('catalog:'+d.supersedes))return null;
    if(d?.supersedes&&!intentional(t)&&remaining.some(x=>x.catalogKey===d.supersedes&&intentional(x)))return null;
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
    if(d?.careType==='periodic'&&!intentional(t)&&result.some(x=>definition(x.task.catalogKey)?.careType==='periodic'))return null;
    if(d?.hobby&&!intentional(t)){
      if(d.explore&&[...s.history.filter(h=>h.status==='done'&&h.at>=now-7*86400000),...result.map(x=>x.task)].some(h=>definition(h.catalogKey)?.explore))return null;
      if(['film','series'].includes(d.key)&&[...result.map(x=>x.task),...s.history.filter(h=>h.status==='done'&&day(h.at)===day(now))].some(h=>['film','series'].includes(h.catalogKey)))return null;
      const hobbyCount=result.filter(x=>definition(x.task.catalogKey)?.hobby).length;
      const doneCount=s.history.filter(h=>day(h.at)===day(now)&&h.status==='done'&&definition(h.catalogKey)?.hobby).length;
      if(!allowEveningLeisure&&(hobbyCount+doneCount>=2||night&&result.some(x=>definition(x.task.catalogKey)?.hobby&&x.start>=finished('nightcare'))))return null;
      if(energy==='low'&&d.effort>=2)return null;
      if(night&&!allowEveningLeisure)latest=Math.min(latest,sleepRecommendation(s,now,cursor,result));
    }
    if(night&&d&&!d.nightAllowed){
      const trained=Math.max(completed(s,'training',now)?.at??0,completed(s,'pole',now)?.at??0);
      if(t.catalogKey!=='shower'||!trained||cursor>=trained+120*MIN)return null;
    }
    // A work break is protected from another demanding block; essentials can still fit.
    if(cursor<recoveryUntil&&d&&!['basic','dependency','personal'].includes(d.priority))earliest=Math.max(earliest,recoveryUntil);
    if(t.prepareFor){
      if(t.prepareFor!==day(now,1)||t.prepSource==='gym'&&(!s.contexts?.[t.prepareFor]?.train||s.contexts?.[t.prepareFor]?.location!==t.location))return null;
      earliest=Math.max(earliest,stamp(now,1020));
      latest=Math.min(latest,sleepRecommendation(s,now,cursor,result));
    }else if(night&&!d)return null;
    if(d?.priority==='maintenance'){
      if(!houseNeed(s,t,now).due)return null;
      if(returning&&d.interval>1&&periodicUsed>=1&&!intentional(t))return null;
      if(d.key.startsWith('cook:')&&!t.deferred&&!t.explicitTomorrow)return null;
      if(d.key.startsWith('clothes:')&&laundryOpen(s,t.location))return null;
      if(location==='mataro'&&['linen','floor','dust','bath','plants','laundry'].includes(d.key.split(':')[0])&&!t.deferred&&!t.explicitTomorrow)return null;
      if(!intentional(t)&&homeUsed+estimate(s,t,now)/60>budget)return null;
      latest=Math.min(latest,nightCutoff);
      if(d.key.startsWith('laundry:')){
        if(laundryOpen(s,t.location))return null;
        // Reserve an uninterrupted opportunity for handling the load, after the wash.
        const washEnd=Math.max(cursor,earliest)+estimate(s,t,now)*1000;
        const hangEnd=Math.min(stamp(now,1260),nightCutoff);
        let slot=washEnd+60*MIN;
        for(const p of fixed)if(slot<p.fixedEnd&&slot+10*MIN>p.fixedStart)slot=p.fixedEnd;
        if(slot+10*MIN>hangEnd)return null;
      }
    }
    if(d?.priority==='goal')latest=Math.min(latest,nightCutoff);
    if(kind(t)==='goal'&&!intentional(t)){
      const left=goalCap-goalUsed;
      if(left<Math.min(10,estimate(s,t,now)/60))return null;
      if(energy==='low'&&d.effort>=2&&s.preferences?.goals?.[t.catalogKey]!=='priority')return null;
      latest=Math.min(latest,Math.max(cursor,earliest)+left*MIN);
    }
    if(t.catalogKey==='rest'&&recentEffort(s,cursor,result)<50*60&&!(energy==='low'&&!finished('rest')))return null;
    if(t.catalogKey==='care'&&finished('shower')==null&&cursor<stamp(now,780)){
      const shower=remaining.find(x=>x.catalogKey==='shower'&&possible(x));
      // Do not wait for an afternoon training session just to get dressed.
      if(shower&&shower.ready<=cursor&&(!s.contexts?.[day(now)]?.train||finished('training')||finished('pole')))return null;
    }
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
    if(t.catalogKey==='shower'){
      if(finished('pole-before-shower'))return null;
      const done=Math.max(finished('training')||0,finished('pole')||0);
      if(done){earliest=Math.max(earliest,done);latest=Math.min(latest,done+120*MIN);}
      else{
        const train=remaining.find(x=>x.catalogKey==='training'&&possible(x));
        const trainWindow=train&&activityWindow(s,train,now);
        if(train&&routine.gymReserved&&routine.split)return null;
        latest=Math.min(latest,stamp(now,780));
      }
    }
    if(t.catalogKey==='nightcare'){
      if(remaining.some(x=>x.catalogKey?.startsWith('pet-wet-night:')&&possible(x)))return null;
      // Do not begin winding down while dinner or a feasible after-training shower is still pending.
      if(remaining.some(x=>x.catalogKey==='dinner'&&possible(x)&&!conflict))return null;
      const shower=remaining.find(x=>x.catalogKey==='shower');
      const trained=Math.max(finished('training')||0,finished('pole')||0);
      if(shower&&trained&&Math.max(cursor,trained,shower.ready)+estimate(s,shower,now)*1000<=Math.min(end,trained+120*MIN))return null;
    }
    if(conflict&&[conflict.mid,conflict.main].includes(t.catalogKey))return null;
    if(Math.max(cursor,earliest)+(divisible(t)?Math.min(estimate(s,t,now),600):estimate(s,t,now))*1000>latest)return null;
    return {earliest,latest};
  };
  // Walk time slots; reserve meal windows and fixed commitments, never overrun a boundary.
  for(let guard=0;guard<180&&(cursor<end||fixed.length);guard++){
    const f=fixed[0];
    if(f&&f.fixedStart<=cursor){fixed.shift();const start=Math.max(cursor,f.fixedStart);if(start<f.fixedEnd){result.push({task:f,start,end:f.fixedEnd,seconds:Math.ceil((f.fixedEnd-start)/1000)});cursor=f.fixedEnd;}continue;}
    if(cursor>=end){if(f){cursor=f.fixedStart;continue;}break;}
    const stops=[end,f?.fixedStart??Infinity,...routine.reserved.map(([a])=>a).filter(a=>a>cursor)];
    if(cursor<stamp(now,480)&&remaining.some(t=>t.catalogKey==='work'))stops.push(stamp(now,480));
    if(cursor<recoveryUntil)stops.push(recoveryUntil);
    const options=remaining.map(t=>({t,b:bounds(t)})).filter(x=>x.b);
    for(const {t,b} of options){if((definition(t.catalogKey)?.window||definition(t.catalogKey)?.prepFor||definition(t.catalogKey)?.category==='pets'&&definition(t.catalogKey)?.dailyOnly||t.catalogKey==='nightcare')&&b.earliest>cursor)stops.push(b.earliest);}
    const stop=Math.min(...stops);
    const gap=Math.max(0,Math.floor((stop-cursor)/1000));
    const feasible=options.filter(({b})=>b.earliest<=cursor).map(({t,b})=>{const planned=t.catalogKey==='rest'&&!t.customDuration&&!t.partial&&!s.preferences?.durations?.rest?Math.max(10,breakMinutes(s,cursor,result))*60:estimate(s,t,now),secs=t.catalogKey==='work'?Math.min(planned,50*60):planned,slot=Math.min(routine.slots.has(t.id)?Infinity:gap,Math.max(0,Math.floor((b.latest-cursor)/1000)));return {t,secs:secs<=slot?secs:divisible(t)&&slot>=10*60?slot:0,planned,score:(routine.slots.has(t.id)?1000:t.catalogKey==='morning-wash'?200:rating(s,t,cursor,now))-(definition(t.catalogKey)?.hobby&&secs>slot?8:0)+(t.catalogKey==='shower'&&(finished('training')||finished('pole'))?40:0)}}).filter(x=>x.secs>0).sort((a,b)=>b.score-a.score||a.t.id-b.t.id);
    const readyForSleep=finished('nightcare')!=null&&!fixed.length&&!allowEveningLeisure&&cursor>=sleepRecommendation(s,now,cursor,result);
    const essential=feasible.find(x=>['basic','dependency'].includes(definition(x.t.catalogKey)?.priority)&&x.t.catalogKey!=='rest');
    if(readyForSleep&&!essential){
      result.push({task:{id:'sleep-now',catalogKey:'sleep',name:'Acostarse',seconds:0},start:cursor,end:cursor,seconds:0});break;
    }
    const choice=readyForSleep?essential:feasible[0];
    if(choice){const {t,secs,planned}=choice;const display=finished('nightcare')!=null&&t.catalogKey==='leisure'&&!t.customDuration?{...t,name:'Dedicar tiempo a una afición tranquila'}:t;result.push({task:display,start:cursor,end:cursor+secs*1000,seconds:secs,planned,partial:secs<planned});cursor+=secs*1000;if(definition(t.catalogKey)?.priority==='maintenance'){homeUsed+=secs/60;if(definition(t.catalogKey)?.interval>1)periodicUsed++;}if(kind(t)==='goal')goalUsed+=secs/60;remaining=remaining.filter(x=>x.id!==t.id);if(t.catalogKey==='work'){recoveryUntil=cursor+breakMinutes(s,cursor,result)*MIN;if(secs<planned)remaining.push({...t,seconds:planned-secs,ready:recoveryUntil,partial:true});}if(t.catalogKey&&secs===planned)virtual.set(t.catalogKey,cursor);continue;}
    const later=options.map(x=>x.b.earliest).filter(x=>x>cursor);
    const sleepAt=finished('nightcare')!=null&&!fixed.length&&!allowEveningLeisure&&sleepRecommendation(s,now,cursor,result)>cursor?sleepRecommendation(s,now,cursor,result):Infinity;
    const jump=Math.min(stop,sleepAt,...later);if(!Number.isFinite(jump)||jump<=cursor)break;cursor=jump;
  }
  return result;
}
