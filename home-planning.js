import {HOME_ROOMS} from './home-catalog.js?v=0.12.12';
import {catalogHistory,memo} from './planning-cache.js?v=0.12.12';
const date=t=>{const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const days=(a,b)=>Math.max(0,Math.round((Date.parse(b)-Date.parse(a))/86400000));
export const lastDone=(s,k)=>catalogHistory(s,k).findLast(h=>h.status==='done');
export function saveHomeRatings(s,location,ratings,now){
 if(!HOME_ROOMS[location]||!ratings||typeof ratings!=='object'||Array.isArray(ratings))throw Error('Valoración no válida.');
 for(const [room,value] of Object.entries(ratings)){
  if(!HOME_ROOMS[location][room]||!['green','yellow','red'].includes(value))throw Error('Valoración no válida.');
  s.homeRatings??={};s.homeRatings[location]??={};
  s.homeRatings[location][room]={value,date:date(now)};
 }
}
// Inspection is not completion: only physical records satisfy prerequisites.
export const homeReviewAllowed=d=>!!(d?.homeKind&&d.priority==='maintenance'&&!d.dependent&&!d.homeCurtains&&!d.key.includes('-curtains-remove:')&&!d.onDemand);
export function homeAssessment(s,d,now){
 return catalogHistory(s,d.key).findLast(h=>h.at<=now&&['done','reviewed'].includes(h.status));
}
function reviewFrequency(s,d,now){
 if(!homeReviewAllowed(d))return d.interval;
 const records=catalogHistory(s,d.key).filter(h=>h.at<=now&&['done','reviewed'].includes(h.status));
 const checked=new Set();for(let i=records.length-1;i>=0&&records[i].status==='reviewed';i--)checked.add(date(records[i].at));const streak=checked.size;
 return Math.min(d.interval*2,Math.ceil(d.interval*(streak>=3?2:streak===2?1.5:1)));
}
export function homeReviewDue(s,d,now){
 const last=homeAssessment(s,d,now);
 if(last?.status!=='reviewed')return true;
 if(d.key.startsWith('dishes:')&&s.history.some(h=>['prebreakfast','breakfast','midmorning','lunch','snack','dinner'].includes(h.catalogKey)&&h.status==='done'&&h.at>last.at&&h.at<=now&&(h.location??s.contexts?.[date(h.at)]?.location)===d.location))return true;
 return domesticNeed(s,d,now).due||kitchenAfterUse(s,d,now);
}
export function domesticNeed(s,d,now,lead=0){
 const today=date(now), exact=homeAssessment(s,d,now), legacy=d.supersedes?lastDone(s,d.supersedes):null,last=exact??legacy;
 const contexts=memo(s,'home-contexts:'+today,()=>Object.entries(s.contexts??{}).filter(([a])=>a<=today).sort(([a],[b])=>a.localeCompare(b)));
 const visits=memo(s,'home-visits:'+today+':'+d.location,()=>contexts.filter(([,c])=>c.location===d.location).map(([a])=>a));
 const first=s.homeIntroduced?.[d.location]??visits[0]??today;
 const lastDate=last?date(last.at):null;
 const n=d.homeClock==='calendar'?days(lastDate??first,today)+(last?0:1):visits.filter(a=>lastDate?a>lastDate:a>=first).length;
 const phase=1+[...d.key].reduce((v,c)=>v*31+c.charCodeAt(0)>>>0,0)%Math.max(1,Math.min(d.interval,30));
 const rating=s.homeRatings?.[d.location]?.[d.room]?.value;
 const threshold=last?reviewFrequency(s,d,now):phase, due=n>=threshold;
 const early=exact?.status==='done'&&!due&&lead>0&&n>=threshold-lead;
 const impact=d.homeEssential?3:d.homeKind==='hygiene'?2:1;
 const score=(due?Math.min(24,Math.floor(n/Math.max(1,d.interval)*12))+Math.min(20,Math.max(0,n-threshold)*impact):early?-12:0)+(rating==='red'?24:rating==='yellow'?10:rating==='green'?-14:0);
 return {due,early,score,visits:n};
}
// A load is identified by its real wash record. Pending phases are derived
// from completed records; neither the forecast nor an elapsed timer dries it.
export const laundryGap=mode=>mode==='dryer'?195:1440;
export function laundryCycles(s,loc,at=Infinity){
 return memo(s,'laundry-cycles:'+loc+':'+at,()=>{
  const keys=['laundry:','hang:','collect-laundry:'].map(k=>k+loc),loads=[];
  const events=s.history.filter(h=>keys.includes(h.catalogKey)&&h.status==='done'&&h.at<=at).sort((a,b)=>a.at-b.at);
  for(const h of events){
   if(h.catalogKey===keys[0]){loads.push({wash:h});continue;}
   const linked=h.laundryLoadId??h.task?.laundryLoadId,when=h.laundryLoadAt??h.task?.laundryLoadAt;
   const eligible=c=>c.wash.at<=h.at&&(h.catalogKey===keys[1]?!c.hang:!!c.hang&&!c.collect);
   const c=linked!=null?loads.find(c=>c.wash.id===linked&&c.wash.at===when&&eligible(c)):loads.find(eligible);
   if(!c)continue;
   if(h.catalogKey===keys[1]){c.hang=h;c.mode=(h.dryMode??h.task?.dryMode)==='dryer'?'dryer':'line';c.ready=h.at+laundryGap(c.mode)*60000;}
   else c.collect=h;
  }
  return loads;
 });
}
export function laundryBlocksWash(s,loc,now){return laundryCycles(s,loc,now).some(c=>!c.collect&&(!c.hang||c.ready>now));}
export const laundryKey=k=>/^(hang|collect-laundry):/.test(k??'');
export function laundryPhases(s,loc,now){
 return laundryCycles(s,loc,now).filter(c=>!c.collect).map(c=>({
  key:(c.hang?'collect-laundry:':'hang:')+loc,started:c.hang?.at??c.wash.at,startedId:c.hang?.id??c.wash.id,
  laundryLoadId:c.wash.id,laundryLoadAt:c.wash.at,ready:c.hang?c.ready:c.wash.at+60*60000,mode:c.mode??'line'
 })).map(p=>({...p,ready:Math.max(p.ready,...s.history.filter(h=>h.reason==='phase-defer'&&h.catalogKey===p.key&&h.laundryLoadId===p.laundryLoadId&&h.laundryLoadAt===p.laundryLoadAt).map(h=>h.at+15*60000))})).sort((a,b)=>a.ready-b.ready);
}
export function laundryPhaseFor(s,t,now){
 if(!laundryKey(t.catalogKey))return null;
 return laundryPhases(s,t.location??t.catalogKey.split(':')[1],now).find(p=>p.key===t.catalogKey&&(t.laundryLoadId==null||p.laundryLoadId===t.laundryLoadId&&p.laundryLoadAt===t.laundryLoadAt));
}
export function laundryTextilesDue(s,loc,now){
 const last=catalogHistory(s,'laundry:'+loc).findLast(h=>h.status==='done'&&h.at<=now)?.at??0;
 return ['sheets:','towels:'].some(k=>catalogHistory(s,k+loc).some(h=>h.status==='done'&&h.at>last&&h.at<=now));
}
export function kitchenAfterUse(s,d,now){
 const base=d?.key?.split(':')[0];if(!['counter','hob','kitchen-sink'].includes(base))return false;
 const last=homeAssessment(s,d,now)?.at??0;
 return memo(s,'cooking:'+d.location+':'+now,()=>s.history.filter(h=>h.status==='done'&&h.at<=now&&(/^(prep-(breakfast|lunch|dinner)|batch-cook|creative-cooking|cook)(:|$)/.test(h.catalogKey??''))&&date(h.at)===date(now)&&(h.location??s.contexts?.[date(h.at)]?.location)===d.location)).some(h=>h.at>last);
}
export function floorOrderReady(s,d,now,virtual){
 if(d?.homeGroup!=='mop')return true;
 const previous=lastDone(s,d.key)?.at??0;
 return (d.homeBefore??[]).every(k=>(virtual?.get(k)??lastDone(s,k)?.at??0)>previous);
}
export function homePrerequisites(s,d,now,virtual){
 if(d?.homeGroup==='mop')return floorOrderReady(s,d,now,virtual);
 if(d?.key==='sheets:valladolid'&&s.tasks.some(t=>t.catalogKey==='mattress:valladolid'&&t.date<=date(now))&&!virtual?.has('mattress:valladolid')&&date(lastDone(s,'mattress:valladolid')?.at??0)!==date(now))return false;
 return (d?.homeBefore??[]).every(k=>{const h=lastDone(s,k),skipped=catalogHistory(s,k).some(x=>x.status==='cancelled'&&x.reason==='omit'&&date(x.at)===date(now));return virtual?.has(k)||h&&date(h.at)===date(now)||skipped});
}
export function curtainsReady(s,d){
 const removed=lastDone(s,d.homeCurtains),installed=lastDone(s,d.key);
 const cycle=laundryCycles(s,d.location).findLast(c=>c.wash.at>(removed?.at??Infinity)&&c.wash.task?.textileBatch?.includes(d.homeCurtains)&&c.collect);
 return !!(removed&&cycle&&(!installed||installed.at<removed.at));
}

export function pendingCurtains(s,location){
 return ['lounge','office'].map(room=>room+'-curtains-remove:'+location).filter(k=>{const r=lastDone(s,k),i=lastDone(s,k.replace('-remove','-install'));return r&&(!i||r.at>i.at);});
}

