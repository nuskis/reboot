import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('interfaz: arranque, contexto, plan, registro y conflicto mediante controles',async()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  class Element{
    constructor(tag='div'){this.tagName=tag;this.children=[];this.value='';this.textContent='';this.hidden=false;this.open=false;this.classList={toggle(){},add(){}}}
    append(...items){for(const item of items){if(item.parentElement)item.parentElement.children=item.parentElement.children.filter(x=>x!==item);item.parentElement=this;this.children.push(item)}}
    replaceChildren(...items){this.children=items}
    querySelector(tag){return this.children.find(x=>x.tagName===tag)||null}
    setAttribute(){}
    addEventListener(event,fn){this['on'+event]=fn}
    click(){this.onclick?.()}
    showModal(){this.open=true}
    close(){this.open=false}
    reportValidity(){return true}
  }
  const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const get=id=>{assert.ok(ids.has(id),'Falta ID: '+id);return ids.get(id)};
  const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const originalDate=globalThis.Date,originalInterval=globalThis.setInterval;let current=new originalDate(2026,11,25,9).getTime();
  class FakeDate extends originalDate{constructor(...a){super(...(a.length?a:[current]))}static now(){return current}}
  let tick;globalThis.Date=FakeDate;globalThis.setInterval=fn=>{tick=fn;return 0};
  globalThis.document={getElementById:get,createElement:t=>new Element(t)};
  globalThis.window={addEventListener(){}};globalThis.localStorage=storage;
  const fields=()=>get('fields').children.flatMap(e=>e.children);
  const submit=()=>get('dialog-actions').children[0].click();
  const data=()=>JSON.parse(storage.getItem('reboot:state:v1'));
  try{
    await import('../app.js');
    assert.equal(get('dialog').open,true);const [loc,work,train]=fields();loc.value='valladolid';work.value='no';train.value='no';submit();
    assert.equal(get('dialog').open,false);assert.match(get('context-summary').textContent,/Valladolid/);assert.match(get('now').textContent,/09:00/);
    assert.equal(get('activity-title').textContent,'Abrir persianas');
    get('actions').children.find(e=>e.textContent==='Hecho').click();
    assert.equal(data().history.filter(h=>h.routineKey&&h.status==='done').length,1);
    assert.ok(data().history.some(h=>h.routineKey==='am-blinds'&&h.status==='done'));
    assert.ok(data().tasks.some(t=>t.catalogKey==='morning-wash'));
    assert.match(get('activity-title').textContent,/ventilar/i);
    get('actions').children.find(e=>e.textContent==='Hecho').click();
    assert.equal(get('activity-title').textContent,'Ir al baño');
    get('actions').children.find(e=>e.textContent==='Empezar').click();assert.equal(data().active.routineStep,'am-bathroom');
    current+=120000;get('actions').children.find(e=>e.textContent==='Terminar').click();
    assert.ok(data().history.some(h=>h.routineKey==='am-bathroom'&&h.status==='done'));
    assert.equal(get('activity-title').textContent,'Beber un vaso de agua');
    get('more').click();get('menu').children.find(e=>e.textContent==='Omitir paso hoy').click();
    assert.ok(data().history.some(h=>h.routineKey==='am-water'&&h.status==='cancelled'));
    assert.ok(data().tasks.some(t=>t.catalogKey==='morning-wash'));
    assert.equal(get('activity-title').textContent,'Lavarse la cara');
    get('actions').children.find(e=>e.textContent==='Aplazar paso').click();
    assert.ok(data().history.some(h=>h.routineKey==='am-face'&&h.status==='deferred'));
    assert.ok(data().tasks.some(t=>t.catalogKey==='morning-wash'));
    get('nav-space').click();get('settings').click();get('fields').children.find(e=>e.textContent==='Frecuencia de rutinas').click();
    const [routineLocation,step,frequency]=fields();routineLocation.value='valladolid';step.value='am-serum';step.onchange();frequency.value='3';submit();assert.equal(data().preferences.personalRoutines.valladolid['am-serum'],3);get('close').click();
    get('add').click();const [name,start,end]=fields();name.value='Cita';start.value='11:00';end.value='11:30';submit();
    assert.ok(data().tasks.some(t=>t.name==='Cita'&&t.fixedStart));
    assert.equal(get('dialog').open,false,get('notice').textContent);
    current=new originalDate(2026,11,25,10,30).getTime();
    get('record').click();fields()[0].value='close-window:valladolid';submit();assert.ok(data().history.some(h=>h.catalogKey==='close-window:valladolid'&&h.status==='done'));
    get('record').click();fields()[0].value='breakfast';submit();
    assert.ok(data().history.some(h=>h.catalogKey==='breakfast'),get('notice').textContent);
    get('add').click();const [busyName,busyStart,busyEnd]=fields();busyName.value='Cita adicional';busyStart.value='11:30';busyEnd.value='13:00';submit();
    assert.equal(get('meal-conflict').hidden,false);
    get('meal-choice').click();const [meal,hour]=fields();meal.value=String(data().tasks.find(t=>t.catalogKey==='midmorning').id);hour.value='13:10';submit();
    assert.ok(data().tasks.some(t=>t.catalogKey==='midmorning'&&t.mealAt===new originalDate(2026,11,25,13,10).getTime()));assert.ok(data().tasks.some(t=>t.catalogKey==='lunch'));
    assert.equal(get('dialog').open,false);
    current=new originalDate(2026,11,25,21,30).getTime();
    get('record').click();fields()[0].value='dinner';submit();
    assert.ok(get('actions').children.some(e=>e.textContent==='Hecho'));
    const nightCount=data().history.filter(h=>h.routineKey?.startsWith('pm-')&&h.status==='done').length;
    get('actions').children.find(e=>e.textContent==='Hecho').click();
    assert.equal(data().history.filter(h=>h.routineKey?.startsWith('pm-')&&h.status==='done').length,nightCount+1);
    get('record').click();fields()[0].value='nightcare';submit();
    assert.equal(get('status').textContent,'MODO NOCHE');
    assert.doesNotMatch(get('activity-title').textContent,/Ducharse|Sacar la basura|Arreglarse/);
    assert.ok(get('actions').children.some(b=>b.textContent==='Acostarme'));
    current=new originalDate(2026,11,25,22,16).getTime();
    get('record').click();fields()[0].value='dinner';submit();
    assert.equal(get('activity-title').textContent,'Acostarse');
    assert.ok(get('actions').children.some(b=>/Leer|Escuchar música/.test(b.textContent)));
    get('actions').children.find(b=>b.textContent==='Acostarme').click();
    assert.equal(get('dialog-title').textContent,'¿Preparamos mañana?');
    get('dialog-actions').children.find(b=>b.textContent==='Acostarme sin preparar').click();
    assert.ok(data().history.some(h=>h.catalogKey==='sleep'&&h.status==='done'&&h.at===current));
    assert.equal(get('activity-title').textContent,'Día cerrado');
    get('prepare-tomorrow').click();assert.equal(get('dialog-title').textContent,'Preparar mañana');
    const [where,job,gym,wake]=fields();where.value='mataro';job.value='no';gym.value='yes';wake.value='07:00';submit();
    assert.equal(get('dialog-title').textContent,'Mañana');
    assert.equal(data().contexts['2026-12-26'].location,'mataro');
    get('fields').children.find(b=>b.textContent==='+ Compromiso de mañana').click();
    const [tomName,tomStart,tomEnd,tomDate]=fields();tomName.value='Plan de mañana';tomStart.value='11:00';tomEnd.value='12:00';assert.equal(tomDate.value,'tomorrow');submit();
    assert.equal(get('dialog-title').textContent,'Mañana');assert.ok(data().tasks.some(t=>t.name==='Plan de mañana'&&t.date==='2026-12-26'));
    get('fields').children.find(b=>b.textContent==='+ Actividad adicional').click();
    const [extraName,extraMinutes]=fields();extraName.value='Recoger pedido';extraMinutes.value='20';submit();
    assert.ok(data().tasks.some(t=>t.name==='Recoger pedido'&&t.tomorrowExtra));
    const all=e=>[e,...e.children.flatMap(all)];
    const summary=all(get('fields'));
    assert.equal(summary.filter(e=>e.textContent==='Plan de mañana').length,1);
    assert.equal(summary.filter(e=>e.textContent==='Recoger pedido').length,1);
    assert.ok(summary.some(e=>e.textContent==='Ver planificación completa'));
    assert.ok(summary.filter(e=>e.tagName==='details').every(e=>e.children.length>1));
    assert.ok(!summary.some(e=>e.textContent==='Ninguno.'));
    get('close').click();
    current=new originalDate(2026,11,26,9,30).getTime();tick();
    assert.equal(get('dialog').open,false);assert.match(get('context-summary').textContent,/Mataró/);assert.match(get('context-summary').textContent,/Entreno/);
    assert.ok(data().tasks.some(t=>t.name==='Plan de mañana'&&t.date==='2026-12-26'));
    get('add').click();const [poleName,poleStart,poleEnd,poleDate,poleType]=fields();
    poleName.value='Clase de pole';poleStart.value='18:00';poleEnd.value='19:00';poleDate.value='today';poleType.value='pole';submit();
    assert.ok(data().tasks.some(t=>t.name==='Clase de pole'&&t.sport==='pole'));
    get('settings').click();get('fields').children.find(e=>e.textContent==='Entrenamiento y comidas').click();
    const [gymOut,gymBack,poleOut,poleBack,prepBreakfast,prepLunch,prepDinner]=fields();
    gymOut.value='12';gymBack.value='14';poleOut.value='15';poleBack.value='15';prepBreakfast.value='yes';prepLunch.value='no';prepDinner.value='auto';submit();
    assert.equal(data().preferences.travel.mataro['gym-out'],12);
    assert.equal(data().preferences.mealPrep['2026-12-26'].lunch,'no');
    get('settings').click();get('fields').children.find(e=>e.textContent==='Disponibilidad de actividades').click();
    fields()[0].value='yes';submit();assert.equal(data().preferences.resources.mataro.pets,true);
    get('add').click();const [travelName,travelStart,travelEnd,travelDate,travelType]=fields();
    travelName.value='Viaje';travelStart.value='20:00';travelEnd.value='21:00';travelDate.value='today';travelType.value='travel';travelType.onchange();
    const travelControls=get('fields').children.find(e=>e.tagName==='div').children.map(e=>e.children[0]);
    const [origin,destination,transport,bag]=travelControls;origin.value='Origen';destination.value='Destino';transport.value='train';bag.value='yes';submit();
    assert.ok(data().tasks.some(t=>t.trip?.transport==='train'));
    assert.ok(data().tasks.some(t=>t.catalogKey==='trip-bag'&&t.tripId));
    current=new originalDate(2026,11,26,21,30).getTime();tick();get('nav-today').click();
    assert.equal(get('resolve-warnings').hidden,false);get('resolve-warnings').click();
    assert.equal(get('dialog-title').textContent,'Compromisos sin confirmar');
    const poleRow=get('fields').children.find(e=>e.children.some(x=>x.textContent==='Clase de pole'));
    assert.ok(poleRow);poleRow.children.find(e=>e.textContent==='Realizado').click();
    assert.equal(get('dialog-title').textContent,'Confirmar compromiso');submit();
    assert.ok(data().history.some(h=>h.name==='Clase de pole'&&h.status==='done'&&h.reason==='plan-confirmed'));
    assert.ok(!data().tasks.some(t=>t.name==='Clase de pole'));
    get('close').click();

  }finally{globalThis.Date=originalDate;globalThis.setInterval=originalInterval;delete globalThis.document;delete globalThis.window;delete globalThis.localStorage;}
});
