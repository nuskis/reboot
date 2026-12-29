import {AREAS,STATUSES,PERIODS,METRICS,goals,progress,periods,manualGoal} from './goals.js?v=0.12.12';
import {definition} from './catalog.js?v=0.12.12';
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x};
const fmt=v=>v==null?'Sin registro':new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(v);
const when=at=>new Date(at).toLocaleDateString('es-ES');
const measure=(g,p)=>g.metric==='pending'?'Pendiente de concretar':g.metric==='criterion'?'Sin cuota · criterio de planificación':g.metric==='group'?p.completed+' / '+p.denominator+' hitos':g.metric==='maintenance'?p.denominator?fmt(p.value)+'% · '+p.completed+' de '+p.denominator+' tareas':'Sin mantenimiento evaluable':g.metric==='milestone'?(p.reached?'Conseguido':'Pendiente'):fmt(p.value)+' / '+fmt(g.target)+(g.unit?' '+g.unit:'');
function bar(g,p){const w=el('div',null,'goal-progress');if(p.percent!=null){const b=el('progress');b.max=100;b.value=Math.min(100,Math.max(0,p.percent));b.setAttribute('aria-label','Progreso '+g.name);w.append(b,el('span',p.percent+'%','muted'));}return w;}
export function mountGoals($,getState,open,button){
 let selected=null,last=null;
 for(const [id,options] of [['goal-area',AREAS],['goal-period',PERIODS],['goal-status',STATUSES]]){
  $(id).append(...[['','Todos'],...Object.entries(options)].map(([v,n])=>{const o=el('option',n);o.value=v;return o;}));$(id).onchange=()=>render(true);
 }
 function render(force=false){
  if($('view-goals').hidden)return;
  const s=getState(),now=Date.now(),key=JSON.stringify([s.goalData,s.history,s.contexts,s.excluded,s.preferences,new Date(now).toDateString(),selected,...['goal-area','goal-period','goal-status'].map(id=>$(id).value)]);
  if(!force&&key===last)return;last=key;
  const all=goals(s),rows=all.map(g=>({g,p:progress(s,g,now)})),detail=$('goal-detail'),list=$('goal-list'),overview=$('goals-overview'),filters=$('goals-filters');
  const current=rows.find(x=>x.g.id===selected);if(!current)selected=null;
  list.hidden=overview.hidden=!!current;filters.hidden=!!current||!all.length;detail.hidden=!current;
  if(current){
   const {g,p}=current;detail.replaceChildren(button('‹ Todos los objetivos',()=>{selected=null;render(true)},'outline small'),el('h1',g.name),el('p',AREAS[g.area]+' · '+PERIODS[g.period]+' · '+STATUSES[p.status],'muted'),el('h2',measure(g,p)),bar(g,p));
   detail.append(el('p',g.start+(g.deadline?' – '+g.deadline:'')+' · '+METRICS[g.metric],'muted'));
   const parent=all.find(x=>x.id===g.parentId);if(parent)detail.append(el('p','Objetivo superior: '+parent.name,'muted'));
   for(const child of all.filter(x=>x.parentId===g.id))detail.append(button(child.name,()=>{selected=child.id;render(true)},'outline'));
   if(manualGoal(g))detail.append(button('Registrar progreso',()=>open('goalRecord',{id:g.id})));
   detail.append(button('Editar objetivo',()=>open('goalEdit',{id:g.id}),'outline'));
   if(g.actions.length)detail.append(el('p','Actividades relacionadas: '+g.actions.map(k=>definition(k)?.name??k).join(', '),'muted'));
   if(!['group','pending','criterion'].includes(g.metric)){const periodsPanel=el('details');periodsPanel.open=true;periodsPanel.append(el('summary','Progreso por periodo'));
   for(const q of periods(s,g,now)){const block=el('div',null,'goal-period-row');block.append(el('span',q.range.key),el('strong',measure(g,q)),bar(g,q));periodsPanel.append(block);}detail.append(periodsPanel);
   const history=el('details');history.append(el('summary','Registros de progreso'));
   const found=new Map();for(const q of periods(s,g,now))for(const r of q.records)found.set(r.id,r);
   for(const r of [...found.values()].sort((a,b)=>b.at-a.at)){const line=el('div',null,'row');line.append(el('span',(r.month??when(r.at))+' · '+fmt(r.quantity)+(g.unit?' '+g.unit:'')+(r.automatic?' · automático':'')),button('Corregir',()=>open('goalCorrect',{id:g.id,record:r.id,quantity:r.quantity,automatic:r.automatic}),'outline small'));history.append(line);}
   if(!found.size)history.append(el('p','Sin registros','muted'));detail.append(history);}
   const changes=el('details');changes.append(el('summary','Historial de cambios'));
   for(const c of Object.values(g.changes??{}).sort((a,b)=>b.at-a.at)){const labels={name:'nombre',area:'área',target:'meta',deadline:'fecha límite',priority:'prioridad',status:'estado',reminderDays:'recordatorio'};changes.append(el('p',when(c.at)+' · '+(c.action==='goalEdit'?'Edición: '+Object.keys(c.fields).map(k=>labels[k]).join(', '):c.action==='goalRecord'?'Progreso registrado: '+fmt(c.quantity):c.action==='goalCorrect'?'Corrección: '+fmt(c.before)+' → '+fmt(c.after):'Recordatorio actualizado')));}detail.append(changes);
   return;
  }
  overview.replaceChildren();list.replaceChildren();
  if(!all.length){overview.append(el('p','Todavía no hay objetivos. Se incorporarán directamente desde ChatGPT cuando los hayas definido.','muted'));return;}
  const grid=el('div',null,'goal-summary');for(const status of ['active','achieved','paused']){const c=el('div');c.append(el('strong',String(rows.filter(x=>x.p.status===status).length)),el('span',STATUSES[status]+'s'));grid.append(c);}overview.append(grid);
  const filtered=rows.filter(({g,p})=>(!g.parentId||$('goal-area').value||$('goal-period').value||$('goal-status').value)&&(!$('goal-area').value||g.area===$('goal-area').value)&&(!$('goal-period').value||g.period===$('goal-period').value)&&(!$('goal-status').value||p.status===$('goal-status').value));
  for(const {g,p} of filtered){const card=el('article',null,'goal-card');card.append(button(g.name,()=>{selected=g.id;render(true)},'outline goal-title'),el('p',AREAS[g.area]+' · '+PERIODS[g.period]+' · '+STATUSES[p.status],'muted'),el('strong',measure(g,p)),bar(g,p));list.append(card);}
  if(!filtered.length)list.append(el('p','No hay objetivos con estos filtros.','muted'));
 }
 return {render,select:id=>{selected=id;render(true)}};
}

