import {available,change,day,elapsed,initial,read,write} from './core.js';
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
function render(){
  const t=current(), active=!!state.active;
  $('date').textContent=new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
  $('status').textContent=active?'EN CURSO':'AHORA';
  $('activity-title').textContent=t?.name||'No hay actividad disponible';
  $('duration').textContent=t?'Duración prevista · '+duration(t.seconds):'Añade una actividad o disfruta del tiempo libre.';
  $('timer').hidden=!active;$('more').hidden=!t;$('more').setAttribute('aria-expanded',String(menuOpen));
  $('actions').replaceChildren();$('menu').replaceChildren();$('menu').hidden=!menuOpen||!t;
  if(t&&active){
    $('actions').append(button('Terminar',()=>run('finish')));
    $('menu').append(button('Guardar avance parcial',()=>run('partial')),button('Cancelar',()=>open('cancel')));
    timer();
  }else if(t){
    $('actions').append(button('Empezar',()=>run('start')),button('Marcar como hecha',()=>run('done'),'outline'));
    $('menu').append(button('Aplazar',()=>open('defer')),button('Pasar a mañana',()=>run('tomorrow')),button('No volver a proponer',()=>open('exclude')),button('Editar',()=>open('edit')));
  }else $('actions').append(button('Añadir actividad',()=>open('add')));
  const next=available(state).filter(x=>x.id!==t?.id).slice(0,3);
  $('next').replaceChildren(...next.map(x=>item(x.name,duration(x.seconds),'li')));
  if(!next.length)$('next').append(item('No hay más actividades previstas','','li'));
  const scheduled=state.tasks.filter(x=>x.id!==t?.id&&!available(state).some(y=>y.id===x.id));
  const pendingTitle=document.createElement('h2');pendingTitle.textContent='Aplazadas y futuras';
  $('pending').replaceChildren(pendingTitle,...scheduled.map(x=>item(x.name,x.date>day()?x.date:new Date(x.ready).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}))));
  if(!scheduled.length)$('pending').append(item('Sin pendientes futuras',''));
  const histTitle=document.createElement('h2');histTitle.textContent='Historial reciente';
  $('history').replaceChildren(histTitle,...state.history.slice(-10).reverse().map(x=>item(x.name,({done:'Hecha',partial:'Parcial',cancelled:'Cancelada'})[x.status]+(x.seconds===null?'':' · '+duration(x.seconds)))));
  if(!state.history.length)$('history').append(item('Aún no hay registros',''));
  if(state.excluded.length){const h=document.createElement('h2');h.textContent='Excluidas';$('history').append(h,...state.excluded.map(n=>item(n,'')));}
}
function field(name,type,value='',max){const label=document.createElement('label');label.textContent=name;const input=document.createElement('input');input.type=type;input.value=value;input.required=true;if(type==='number'){input.min='1';input.max=String(max);input.step='1'}else input.maxLength=120;label.append(input);$('fields').append(label);return input}
function open(action){
  mode=action;const t=current();$('fields').replaceChildren();$('dialog-actions').replaceChildren();
  $('dialog-title').textContent=({add:'Nueva actividad',edit:'Editar actividad',defer:'Aplazar actividad',cancel:'¿Qué hacemos con esta actividad?',exclude:'Excluir de futuras propuestas'})[action];
  const finish=(a,d)=>{if(run(a,d))$('dialog').close()};
  if(action==='add'||action==='edit'){
    const name=field('Actividad','text',action==='edit'?t.name:'');const mins=field('Duración en minutos','number',action==='edit'?String(Math.ceil(t.seconds/60)):'20',1440);
    const b=button('Guardar',()=>{if($('form').reportValidity())finish(action,{name:name.value,minutes:mins.value})});$('dialog-actions').append(b);
    $('form').onsubmit=e=>{e.preventDefault();b.click()};
  }else if(action==='cancel'){$('dialog-actions').append(button('Cancelar por hoy',()=>finish('cancelToday')),button('Replanificar',()=>finish('cancelReplan'),'outline'),button('Pasar a mañana',()=>finish('cancelTomorrow'),'outline'))}
  else if(action==='defer'){const mins=field('Minutos hasta volver a proponerla','number','15',1440);$('dialog-actions').append(button('Aplazar',()=>{if($('form').reportValidity())finish('defer',{minutes:Number(mins.value)})}));}
  else {const p=document.createElement('p');p.textContent='Se eliminarán las propuestas con el mismo nombre.';$('fields').append(p);$('dialog-actions').append(button('Confirmar exclusión',()=>finish('exclude')));}
  if(action!=='add'&&action!=='edit')$('form').onsubmit=e=>e.preventDefault();
  $('dialog').showModal();
}
$('close').onclick=()=>$('dialog').close();$('add').onclick=()=>open('add');$('more').onclick=()=>{menuOpen=!menuOpen;render()};
window.addEventListener('storage',e=>{if(e.key==='reboot:state:v1'){try{state=read(localStorage);menuOpen=false;if($('dialog').open)$('dialog').close();render()}catch{}}});
let signature='';
function tick(){timer();const next=day()+':'+available(state).map(x=>x.id).join(',');if(next!==signature){signature=next;render()}}
render();setInterval(tick,1000);
