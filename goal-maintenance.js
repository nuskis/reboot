import {CATALOG,resourceAvailable} from './catalog.js?v=0.12.11';
const iso=at=>{const d=new Date(at);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
// One unresolved due occurrence per key; a completion resets its visits.
// Only declared stays and actual completion records determine eligibility.
export function maintenanceProgress(s,range){
 const days=Object.entries(s.contexts??{}).filter(([date])=>date<=range.today&&(!range.end||date<=range.end)).sort(([a],[b])=>a.localeCompare(b));
 let due=0,done=0;const rows=[];
 for(const d of CATALOG.filter(x=>x.priority==='maintenance'&&x.location&&!x.legacy&&!x.superseded&&!x.onDemand)){
  if(s.excluded.some(k=>k==='catalog:'+d.key||k==='catalog:'+d.supersedes||k===d.name.toLocaleLowerCase('es')))continue;
  const eligible=([date,c])=>c.location===d.location&&resourceAvailable(s,d,c.location)&&(!d.collaborationOnly||d.key.startsWith('bed:')&&s.preferences?.personalRoutines?.[c.location]?.['am-bed']>0);
  const completions=s.history.filter(h=>h.status==='done'&&(h.catalogKey===d.key||d.supersedes&&h.catalogKey===d.supersedes)).sort((a,b)=>a.at-b.at);
  let outstanding=false,lastDate=null,visits=0;
  const interval=d.key.startsWith('laundry:')?2:d.interval,phase=1+[...d.key].reduce((n,c)=>n+c.charCodeAt(0),0)%Math.min(interval,4);
  for(const entry of days){
   const [date,c]=entry;if(c.location!==d.location)continue;
   const previous=completions.findLast(h=>iso(h.at)<date),last=previous?iso(previous.at):null;
   if(last!==lastDate){lastDate=last;visits=0;outstanding=false;}
   visits++;
   if(date<range.start||!eligible(entry))continue;
   const completed=completions.some(h=>iso(h.at)===date&&h.catalogKey===d.key);
   const prereq=!d.key.startsWith('cook:')&&(!d.requiresRecent||s.history.some(h=>h.catalogKey===d.requiresRecent&&h.status==='done'&&iso(h.at)<=date&&Date.parse(date)-Date.parse(iso(h.at))<=d.recentDays*86400000));
   const openLaundry=d.key.startsWith('laundry:')&&s.history.some(h=>h.catalogKey===d.key&&h.status==='done'&&iso(h.at)<date&&h.at>(s.history.findLast(x=>x.catalogKey==='collect-laundry:'+d.location&&x.status==='done'&&iso(x.at)<date)?.at??0));
   if(!outstanding&&(completed||prereq&&!openLaundry&&visits>=(last?interval:phase))){due++;outstanding=true;rows.push({key:d.key,date,done:false});}
   if(completed&&outstanding){done++;rows.at(-1).done=true;outstanding=false;}
  }
 }
 return {due,done,rows};
}

