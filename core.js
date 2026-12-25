import {CATALOG,HOMES} from './catalog.js?v=0.2.0';
export const KEY = 'reboot:state:v1';
export const VERSION = '0.2.0';
export function day(now = Date.now(), offset = 0) {
  const d = new Date(now); d.setDate(d.getDate() + offset);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export const initial = () => ({schema:1, nextId:1, tasks:[], active:null, excluded:[], history:[], contexts:{}});
export const normalized = name => name.trim().normalize('NFC').toLocaleLowerCase('es');
export const context = (s, now = Date.now()) => s.contexts?.[day(now)] ?? null;
const exclusionKey = t => t.location ? normalized(t.name)+':'+t.location : normalized(t.name);
const excluded = (s,t) => s.excluded.includes(normalized(t.name)) || s.excluded.includes(exclusionKey(t)) || !!(t.catalogKey && s.excluded.includes('catalog:'+t.catalogKey));
export function compatible(s,t,now=Date.now()) {
  const c=context(s,now);
  return (!t.location || t.location===c?.location) &&
    (!t.catalogKey || !!c) && (!t.requires || c?.[t.requires]===true);
}
export const available = (s, now = Date.now()) => s.tasks.filter(t => t.date <= day(now) && t.ready <= now && !excluded(s,t) && compatible(s,t,now));
// One pending instance per catalog key. Completed/cancelled instances govern recurrence;
// changing today's answers only hides incompatible tasks, never deletes them.
export function refresh(state,now=Date.now()) {
  const c=context(state,now);
  if(!c) return state;
  let s=state;
  for(const entry of CATALOG) {
    const {key,name,minutes,interval,requires,location}=entry;
    const candidate={name,catalogKey:key,requires,location};
    if(!compatible(s,candidate,now)||excluded(s,candidate)) continue;
    if(s.tasks.some(t=>t.catalogKey===key || (!t.catalogKey && normalized(t.name)===normalized(name) && t.location===location))) continue;
    const last=s.history.findLast(h=>h.catalogKey===key && ['done','cancelled'].includes(h.status));
    if(last && day(last.at, last.status==='cancelled'?1:interval)>day(now)) continue;
    if(s===state) s=structuredClone(state);
    s.tasks.push({name,seconds:minutes*60,id:s.nextId++,date:day(now),ready:now,catalogKey:key,...(location?{location}:{}),...(requires?{requires}:{})});
  }
  return s;
}
export const elapsed = (s, now = Date.now()) => s.active ? Math.max(0, Math.floor((now-s.active.started)/1000)) : 0;
export function change(state, action, data = {}, now = Date.now()) {
  const s = structuredClone(state);
  s.contexts ??= {};
  if(action==='context'){
    if(![...HOMES,'other'].includes(data.location)||typeof data.work!=='boolean'||typeof data.train!=='boolean') throw Error('Responde las tres preguntas del día.');
    s.contexts[day(now)]={location:data.location,work:data.work,train:data.train};
    return refresh(s,now);
  }
  const a = s.active;
  const target = a ? s.tasks.find(t=>t.id===a.id) : available(s, now)[0];
  const remove = id => {s.tasks = s.tasks.filter(t=>t.id!==id)};
  const move = (t, date = day(now), ready = now) => { remove(t.id); s.tasks.push({...t,date,ready}); };
  const log = (t, status, seconds) => s.history.push({name:t.name,id:t.id,status,seconds,at:now,...(t.location?{location:t.location}:{}),...(t.catalogKey?{catalogKey:t.catalogKey}:{})});
  const validate = () => {
    const name=String(data.name??'').trim();
    const minutes=Number(data.minutes);
    if (!name || name.length>120 || !Number.isInteger(minutes)||minutes<1||minutes>1440) throw Error('Indica un nombre y una duración de 1 a 1440 minutos.');
    if (excluded(s,{name,location:data.location??target?.location})) throw Error('Esta actividad está excluida. Elige otro nombre.');
    return {name,seconds:minutes*60};
  };
  if(action==='add') {const t=validate(); if(data.location&&!HOMES.includes(data.location)) throw Error('Ubicación no válida.'); s.tasks.push({...t,...(data.location?{location:data.location}:{}),id:s.nextId++,date:day(now),ready:now}); return s;}
  if (!target) throw Error('No hay actividad disponible.');
  if (a && !['finish','partial','cancelToday','cancelReplan','cancelTomorrow'].includes(action)) throw Error('Resuelve primero la actividad en curso.');
  if (!a && ['finish','partial','cancelToday','cancelReplan','cancelTomorrow'].includes(action)) throw Error('No hay actividad en curso.');
  switch(action) {
    case 'start': s.active={id:target.id,started:now}; break;
    case 'done': log(target,'done',null); remove(target.id); break;
    case 'finish': log(target,'done',elapsed(s,now)); remove(target.id); s.active=null; break;
    case 'partial': {
      const spent=elapsed(s,now);
      if(spent>=target.seconds) {log(target,'done',spent);remove(target.id);}
      else {log(target,'partial',spent);move({...target,seconds:target.seconds-spent},day(now),now+15*60*1000);}
      s.active=null; break;
    }
    case 'defer': move(target,day(now),now+(data.minutes||15)*60000); break;
    case 'tomorrow': move(target,day(now,1),now); break;
    case 'exclude': {const key=exclusionKey(target);s.excluded.push(key);if(target.catalogKey)s.excluded.push('catalog:'+target.catalogKey);s.tasks=s.tasks.filter(t=>exclusionKey(t)!==key);break;}
    case 'edit': Object.assign(target,validate()); break;
    case 'cancelToday': log(target,'cancelled',null);remove(target.id);s.active=null;break;
    case 'cancelReplan': log(target,'cancelled',null);move(target,day(now),now+15*60000);s.active=null;break;
    case 'cancelTomorrow': log(target,'cancelled',null);move(target,day(now,1),now);s.active=null;break;
    default: throw Error('Acción desconocida.');
  }
  return refresh(s,now);
}
export function read(storage) {
  const raw=storage.getItem(KEY);
  if(!raw) return initial();
  const s=JSON.parse(raw);
  if(s.schema!==1 || !Array.isArray(s.tasks)||!Array.isArray(s.history)||!Array.isArray(s.excluded)||!Number.isInteger(s.nextId)) throw Error('No se reconoce el almacenamiento de Reboot.');
  return s;
}
export function write(storage,s) {storage.setItem(KEY,JSON.stringify(s));}
