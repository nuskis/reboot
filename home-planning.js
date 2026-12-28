import {HOME_ROOMS} from './home-catalog.js?v=0.12.8';
import {catalogHistory,memo} from './planning-cache.js?v=0.12.8';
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
export function domesticNeed(s,d,now,lead=0){
 const today=date(now), exact=lastDone(s,d.key), legacy=d.supersedes?lastDone(s,d.supersedes):null,last=exact??legacy;
 const contexts=memo(s,'home-contexts:'+today,()=>Object.entries(s.contexts??{}).filter(([a])=>a<=today).sort(([a],[b])=>a.localeCompare(b)));
 const visits=memo(s,'home-visits:'+today+':'+d.location,()=>contexts.filter(([,c])=>c.location===d.location).map(([a])=>a));
 const first=s.homeIntroduced?.[d.location]??visits[0]??today;
 const n=d.homeClock==='calendar'?days(last?date(last.at):first,today)+(last?0:1):visits.filter(a=>last?a>date(last.at):a>=first).length;
 const phase=1+[...d.key].reduce((v,c)=>v*31+c.charCodeAt(0)>>>0,0)%Math.max(1,Math.min(d.interval,30));
 const rating=s.homeRatings?.[d.location]?.[d.room]?.value;
 const threshold=last?d.interval:phase, due=n>=threshold;
 const early=!!exact&&!due&&lead>0&&n>=threshold-lead;
 const impact=d.homeEssential?3:d.homeKind==='hygiene'?2:1;
 const score=(due?Math.min(24,Math.floor(n/Math.max(1,d.interval)*12))+Math.min(20,Math.max(0,n-threshold)*impact):early?-12:0)+(rating==='red'?24:rating==='yellow'?10:rating==='green'?-14:0);
 return {due,early,score,visits:n};
}
export function homePrerequisites(s,d,now,virtual){
 if(d?.key==='sheets:valladolid'&&s.tasks.some(t=>t.catalogKey==='mattress:valladolid'&&t.date<=date(now))&&!virtual?.has('mattress:valladolid')&&date(lastDone(s,'mattress:valladolid')?.at??0)!==date(now))return false;
 return (d?.homeBefore??[]).every(k=>{const h=lastDone(s,k),skipped=catalogHistory(s,k).some(x=>x.status==='cancelled'&&x.reason==='omit'&&date(x.at)===date(now));return virtual?.has(k)||h&&date(h.at)===date(now)||skipped});
}
export function curtainsReady(s,d){
 const removed=lastDone(s,d.homeCurtains),installed=lastDone(s,d.key);
 const wash=catalogHistory(s,'laundry:'+d.location).findLast(h=>h.status==='done'&&h.at>(removed?.at??Infinity)&&h.task?.textileBatch?.includes(d.homeCurtains));
 const hang=catalogHistory(s,'hang:'+d.location).find(h=>h.status==='done'&&h.at>(wash?.at??Infinity));
 const collect=catalogHistory(s,'collect-laundry:'+d.location).find(h=>h.status==='done'&&h.at>(hang?.at??Infinity));
 return !!(removed&&wash&&hang&&collect&&wash.at>removed.at&&wash.task?.textileBatch?.includes(d.homeCurtains)&&hang.at>wash.at&&collect.at>hang.at&&(!installed||installed.at<removed.at));
}

export function pendingCurtains(s,location){
 return ['lounge','office'].map(room=>room+'-curtains-remove:'+location).filter(k=>{const r=lastDone(s,k),i=lastDone(s,k.replace('-remove','-install'));return r&&(!i||r.at>i.at);});
}
