import {available,change,day,elapsed,initial,read,write,context,compatible,refresh} from './core.js?v=0.2.0';
import {LOCATIONS,HOMES} from './catalog.js?v=0.2.0';
const $=id=>document.getElementById(id);
let state, blocked=false;
try {state=read(localStorage)} catch(e) {state=initial();blocked=true;$('notice').textContent='No se pueden leer los datos. No se sobrescribirán.'}
const fmt=seconds=>{const n=Math.max(0,Math.floor(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};
const duration=s=>s%60?fmt(s)+' min':s/60+' min';
let menuOpen=false, mode=null;
const button=(text,fn,cls='')=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;b.disabled=blocked;b.addEventListener('click',fn);return b};
function run(action,data={}) {
  if(blocked)return;
  try {const current=read(localStorage);const next=change(current,action,data);write(localStorage,next);state=next;menuOpen=false;$('notice').textContent=({partial:'Avance guardado.',defer:'Actividad aplazada.',tomorrow:'Actividad trasladada a mañana.',exclude:'Actividad excluida.',finish:'Actividad completada.',done:'Actividad completada.'})[action]||'';render();return true;}
  catch(e){$('notice').textContent=e.message;return false;}
}
function current(){return state.active?state.tasks.find(t=>t.id===state.active.id):available(state)[0]}
function timer(){const t=current();if(!state.active||!t)return;const remaining=t.seconds-elapsed(state);$('clock').textContent=(remaining<0?'+':'')+fmt(Math.abs(remaining));$('clock').classList.toggle('overtime',remaining<0);$('timer-label').textContent=remaining<0?'Tiempo adicional':'Tiempo restante'}
function item(name,meta,tag='div'){const li=document.createElement(tag);li.className='row';const a=document.createElement('span');a.textContent=name;const b=document.createElement('span');b.className='meta';b.textContent=meta;li.append(a,b);return li}
function sync() {
  if(blocked)return;
  try {const current=read(localStorage), next=refresh(current);if(next!==current)write(localStorage,next);state=next;}
  catch(e){blocked=true;$('notice').textContent='No se pueden guardar los datos. No se sobrescribirán.';}
}
function render(){
  const t=current(), active=!!state.active;
  $('date').textContent=new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
  const c=context(state);
  $('context-summary').textContent=c?LOCATIONS[c.location]+' · '+(c.work?'Trabajo':'Sin trabajo')+' · '+(c.train?'Entreno':'Sin entreno'):'Responde tres preguntas para organizar tu día.';
  $('context-edit').textContent=c?'Editar día':'Configurar día';$('context-edit').disabled=blocked;
  $('status').textContent=active?'EN CURSO':'AHORA';
  $('activity-title').textContent=t?.name||(!c?'Configura tu día':'No hay actividad disponible');
  $('duration').textContent=t?(t.location?LOCATIONS[t.location]+' · ':'')+'Duración prevista · '+duration(t.seconds):(!c?'Indica dónde estás, si trabajas y si entrenas.':'Añade una actividad o disfruta del tiempo libre.');
  $('timer').hidden=!active;$('more').hidden=!t;$('more').setAttribute('aria-expanded',String(menuOpen));
  $('actions').replaceChildren();$('menu').replaceChildren();$('menu').hidden=!menuOpen||!t;
  if(t&&active){
    $('actions').append(button('Terminar',()=>run('finish')));
    $('menu').append(button('Guardar avance parcial',()=>run('partial')),button('Cancelar',()=>open('cancel')));
    timer();
  }else if(t){
    $('actions').append(button('Empezar',()=>run('start')),button('Marcar como hecha',()=>run('done'),'outline'));
    $('menu').append(button('Aplazar',()=>open('defer')),button('Pasar a mañana',()=>run('tomorrow')),button('No volver a proponer',()=>open('exclude')),button('Editar',()=>open('edit')));
  }else $('actions').append(!c?button('Configurar día',()=>open('context')):button('Añadir actividad',()=>open('add')));
  const next=available(state).filter(x=>x.id!==t?.id).slice(0,3);
  $('next').replaceChildren(...next.map(x=>item(x.name,duration(x.seconds),'li')));
  if(!next.length)$('next').append(item('No hay más actividades previstas','','li'));
  const scheduled=state.tasks.filter(x=>x.id!==t?.id&&compatible(state,x)&&!available(state).some(y=>y.id===x.id));
  const pendingTitle=document.createElement('h2');pendingTitle.textContent='Aplazadas y futuras';
  $('pending').replaceChildren(pendingTitle,...scheduled.map(x=>item(x.name,x.date>day()?x.date:new Date(x.ready).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}))));
  if(!scheduled.length)$('pending').append(item('Sin pendientes futuras',''));
  const histTitle=document.createElement('h2');histTitle.textContent='Historial reciente';
  const groups=[['','General / sin ubicación'],...HOMES.map(l=>[l,LOCATIONS[l]])];
  $('history').replaceChildren(histTitle);
  for(const [location,label] of groups){
    const records=state.history.filter(x=>(x.location||'')===location).slice(-10).reverse();
    if(!records.length)continue;
    const h=document.createElement('h2');h.textContent=label;$('history').append(h,...records.map(x=>item(x.name,({done:'Hecha',partial:'Parcial',cancelled:'Cancelada'})[x.status]+(x.seconds===null?'':' · '+duration(x.seconds)))));
  }
  if(!state.history.length)$('history').append(item('Aún no hay registros',''));
  if(state.excluded.length){const h=document.createElement('h2');h.textContent='Excluidas';$('history').append(h,...state.excluded.filter(n=>!n.startsWith('catalog:')).map(n=>item(n,'')));}
}
function field(name,type,value='',max){const label=document.createElement('label');label.textContent=name;const input=document.createElement('input');input.type=type;input.value=value;input.required=true;if(type==='number'){input.min='1';input.max=String(max);input.step='1'}else input.maxLength=120;label.append(input);$('fields').append(label);return input}
function selectField(name,options,value=''){
  const label=document.createElement('label');label.textContent=name;const input=document.createElement('select');input.required=true;
  for(const [key,text] of options){const option=document.createElement('option');option.value=key;option.textContent=text;input.append(option)}
  input.value=value;label.append(input);$('fields').append(label);return input;
}
function open(action){
  mode=action;const t=current();$('fields').replaceChildren();$('dialog-actions').replaceChildren();
  $('dialog-title').textContent=({context:'Tu día',add:'Nueva actividad',edit:'Editar actividad',defer:'Aplazar actividad',cancel:'¿Qué hacemos con esta actividad?',exclude:'Excluir de futuras propuestas'})[action];
  const finish=(a,d)=>{if(run(a,d))$('dialog').close()};
  if(action==='context'){
    const c=context(state);const yesNo=[['','Selecciona'],['yes','Sí'],['no','No']];
    const location=selectField('¿Dónde estás?',[['','Selecciona'],...Object.entries(LOCATIONS)],c?.location||'');
    const work=selectField('¿Trabajas hoy?',yesNo,c?c.work?'yes':'no':'');
    const train=selectField('¿Entrenas hoy?',yesNo,c?c.train?'yes':'no':'');
    const b=button('Guardar día',()=>{if($('form').reportValidity())finish('context',{location:location.value,work:work.value==='yes',train:train.value==='yes'})});
    $('dialog-actions').append(b);$('form').onsubmit=e=>{e.preventDefault();b.click()};
  }else if(action==='add'||action==='edit'){
    const name=field('Actividad','text',action==='edit'?t.name:'');const mins=field('Duración en minutos','number',action==='edit'?String(Math.ceil(t.seconds/60)):'20',1440);
    const location=action==='add'?selectField('Tipo',[['general','General'],...HOMES.map(l=>[l,'Casa · '+LOCATIONS[l]])],'general'):null;
    const b=button('Guardar',()=>{if($('form').reportValidity())finish(action,{name:name.value,minutes:mins.value,...(location&&location.value!=='general'?{location:location.value}:{})})});$('dialog-actions').append(b);
    $('form').onsubmit=e=>{e.preventDefault();b.click()};
  }else if(action==='cancel'){$('dialog-actions').append(button('Cancelar por hoy',()=>finish('cancelToday')),button('Replanificar',()=>finish('cancelReplan'),'outline'),button('Pasar a mañana',()=>finish('cancelTomorrow'),'outline'))}
  else if(action==='defer'){const mins=field('Minutos hasta volver a proponerla','number','15',1440);$('dialog-actions').append(button('Aplazar',()=>{if($('form').reportValidity())finish('defer',{minutes:Number(mins.value)})}));}
  else {const p=document.createElement('p');p.textContent='Se eliminarán las propuestas con el mismo nombre.';$('fields').append(p);$('dialog-actions').append(button('Confirmar exclusión',()=>finish('exclude')));}
  if(!['add','edit','context'].includes(action))$('form').onsubmit=e=>e.preventDefault();
  $('dialog').showModal();
}
$('context-edit').onclick=()=>open('context');$('close').onclick=()=>$('dialog').close();$('add').onclick=()=>open('add');$('more').onclick=()=>{menuOpen=!menuOpen;render()};
window.addEventListener('storage',e=>{if(e.key==='reboot:state:v1'){try{state=read(localStorage);menuOpen=false;if($('dialog').open)$('dialog').close();render()}catch{}}});
let signature='',lastDay=day();
function promptDay(){if(!blocked&&!context(state)&&!$('dialog').open)open('context')}
function tick(){timer();if(day()!==lastDay){lastDay=day();sync();promptDay()}const next=day()+':'+available(state).map(x=>x.id).join(',');if(next!==signature){signature=next;render()}}
sync();render();promptDay();setInterval(tick,1000);
