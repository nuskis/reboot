export const KEY = 'reboot:state:v1';
export const VERSION = '0.1.0';
export function day(now = Date.now(), offset = 0) {
  const d = new Date(now); d.setDate(d.getDate() + offset);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export const initial = () => ({schema:1, nextId:1, tasks:[], active:null, excluded:[], history:[]});
export const normalized = name => name.trim().normalize('NFC').toLocaleLowerCase('es');
export const available = (s, now = Date.now()) => s.tasks.filter(t => t.date <= day(now) && t.ready <= now && !s.excluded.includes(normalized(t.name)));
export const elapsed = (s, now = Date.now()) => s.active ? Math.max(0, Math.floor((now-s.active.started)/1000)) : 0;
export function change(state, action, data = {}, now = Date.now()) {
  const s = structuredClone(state);
  const a = s.active;
  const target = a ? s.tasks.find(t=>t.id===a.id) : available(s, now)[0];
  const remove = id => {s.tasks = s.tasks.filter(t=>t.id!==id)};
  const move = (t, date = day(now), ready = now) => { remove(t.id); s.tasks.push({...t,date,ready}); };
  const log = (t, status, seconds) => s.history.push({name:t.name,id:t.id,status,seconds,at:now});
  const validate = () => {
    const name=String(data.name??'').trim();
    const minutes=Number(data.minutes);
    if (!name || name.length>120 || !Number.isInteger(minutes)||minutes<1||minutes>1440) throw Error('Indica un nombre y una duración de 1 a 1440 minutos.');
    if (s.excluded.includes(normalized(name))) throw Error('Esta actividad está excluida. Elige otro nombre.');
    return {name,seconds:minutes*60};
  };
  if(action==='add') {const t=validate(); s.tasks.push({...t,id:s.nextId++,date:day(now),ready:now}); return s;}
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
    case 'exclude': {const key=normalized(target.name);s.excluded.push(key);s.tasks=s.tasks.filter(t=>normalized(t.name)!==key);break;}
    case 'edit': Object.assign(target,validate()); break;
    case 'cancelToday': log(target,'cancelled',null);remove(target.id);s.active=null;break;
    case 'cancelReplan': log(target,'cancelled',null);move(target,day(now),now+15*60000);s.active=null;break;
    case 'cancelTomorrow': log(target,'cancelled',null);move(target,day(now,1),now);s.active=null;break;
    default: throw Error('Acción desconocida.');
  }
  return s;
}
export function read(storage) {
  const raw=storage.getItem(KEY);
  if(!raw) return initial();
  const s=JSON.parse(raw);
  if(s.schema!==1 || !Array.isArray(s.tasks)||!Array.isArray(s.history)||!Array.isArray(s.excluded)||!Number.isInteger(s.nextId)) throw Error('No se reconoce el almacenamiento de Reboot.');
  return s;
}
export function write(storage,s) {storage.setItem(KEY,JSON.stringify(s));}
