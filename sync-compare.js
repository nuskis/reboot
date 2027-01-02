import {equal} from './sync.js?v=0.16.0';
// Compare snapshots as they are, without claiming which absent rows were
// added or deleted when there is no authenticated common base.
function unique(rows,other){
  const key=h=>[h.id,h.at,h.status,h.routineKey].join('|'),index=new Map();
  for(const h of other){const k=key(h);if(!index.has(k))index.set(k,[]);index.get(k).push(h)}
  return rows.filter(h=>{const list=index.get(key(h)),i=list?.findIndex(x=>equal(x,h))??-1;if(i<0)return true;list.splice(i,1);return false});
}
export function compareVersions(local,remote){
  if(!remote)return ['No hay versión compartida disponible.'];
  const date=at=>Number.isFinite(at)?new Date(at).toLocaleString('es-ES'):'sin hora';
  const lines=(label,rows)=>[label+' ('+rows.length+'):',...rows.map(h=>'• '+h.name+' · '+h.status+' · '+date(h.at))];
  const a=unique(local.history,remote.history),b=unique(remote.history,local.history);
  const fields=[['tasks','Plan y pendientes'],['preferences','Preferencias'],['contexts','Contexto'],['active','Cronómetro'],['excluded','Exclusiones'],['closed','Cierre de día'],['goalData','Objetivos y progreso'],['foodData','Alimentación, compra e inventario'],['economyData','Economía (contenido privado)']];
  const result=[...lines('Solo en este dispositivo o con datos distintos',a),...lines('Solo en la versión compartida o con datos distintos',b)];
  for(const [k,label] of fields)if(!equal(local[k],remote[k])){
    result.push(label+': diferente');
    if(k==='active')for(const [name,s] of [['Dispositivo',local],['Compartida',remote]])result.push(name+': '+(s.active?(s.tasks.find(t=>t.id===s.active.id)?.name||'Actividad')+' · '+date(s.active.started):'sin actividad en curso'));
    if(k==='tasks'){for(const [name,s,o] of [['Dispositivo',local,remote],['Compartida',remote,local]])for(const t of s.tasks.filter(t=>!o.tasks.some(x=>equal(t,x))))result.push(name+': '+t.name+' · '+t.date+(t.fixedStart?' · '+date(t.fixedStart):'')+' · '+Math.ceil(t.seconds/60)+' min');}
  }
  return result;
}

