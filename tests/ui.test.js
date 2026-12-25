import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('interfaz: arranque, contexto, plan, registro y conflicto mediante controles',async()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  class Element{
    constructor(tag='div'){this.tagName=tag;this.children=[];this.value='';this.textContent='';this.hidden=false;this.open=false;this.classList={toggle(){},add(){}}}
    append(...items){this.children.push(...items)}
    replaceChildren(...items){this.children=items}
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
  globalThis.Date=FakeDate;globalThis.setInterval=()=>0;
  globalThis.document={getElementById:get,createElement:t=>new Element(t)};
  globalThis.window={addEventListener(){}};globalThis.localStorage=storage;
  const fields=()=>get('fields').children.flatMap(e=>e.children);
  const submit=()=>get('dialog-actions').children[0].click();
  const data=()=>JSON.parse(storage.getItem('reboot:state:v1'));
  try{
    await import('../app.js');
    assert.equal(get('dialog').open,true);const [loc,work,train]=fields();loc.value='valladolid';work.value='no';train.value='no';submit();
    assert.equal(get('dialog').open,false);assert.match(get('context-summary').textContent,/Valladolid/);assert.match(get('now').textContent,/09:00/);
    get('add').click();const [name,start,end]=fields();name.value='Cita';start.value='11:00';end.value='11:30';submit();
    assert.ok(data().tasks.some(t=>t.name==='Cita'&&t.fixedStart));
    assert.equal(get('dialog').open,false,get('notice').textContent);
    current=new originalDate(2026,11,25,10,30).getTime();
    get('record').click();fields()[0].value='breakfast';submit();
    assert.ok(data().history.some(h=>h.catalogKey==='breakfast'),get('notice').textContent);assert.equal(get('meal-conflict').hidden,false);
    get('meal-choice').click();submit();
    assert.ok(!data().tasks.some(t=>t.catalogKey==='midmorning'));assert.ok(data().tasks.some(t=>t.catalogKey==='lunch'));
    assert.equal(get('dialog').open,false);assert.equal(get('meal-conflict').hidden,true);
    current=new originalDate(2026,11,25,21,30).getTime();
    get('record').click();fields()[0].value='nightcare';submit();
    assert.equal(get('status').textContent,'MODO NOCHE');
    assert.doesNotMatch(get('activity-title').textContent,/Ducharse|Sacar la basura|Arreglarse/);
    assert.ok(get('actions').children.some(b=>b.textContent==='Acostarme'));
    current=new originalDate(2026,11,25,22,16).getTime();
    get('record').click();fields()[0].value='dinner';submit();
    assert.equal(get('activity-title').textContent,'Acostarse');
    assert.ok(get('actions').children.some(b=>/Leer|Escuchar música/.test(b.textContent)));
    get('actions').children.find(b=>b.textContent==='Acostarme').click();
    assert.ok(data().history.some(h=>h.catalogKey==='sleep'&&h.status==='done'&&h.at===current));
    assert.equal(get('activity-title').textContent,'Día cerrado');
  }finally{globalThis.Date=originalDate;globalThis.setInterval=originalInterval;delete globalThis.document;delete globalThis.window;delete globalThis.localStorage;}
});
