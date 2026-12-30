import {foodData,foodProducts,product,recipe,foodTask,foodTaskName,SLOT_NAMES,blockData,blockOptions,blockRows,blockList,blockReady} from './food.js?v=0.13.3';
const homes=[['valladolid','Valladolid'],['mataro','Mataró']];
const day=(at,offset=0)=>{const d=new Date(at);d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const fmt=(n,u)=>n==null?'':(Math.round(n*100)/100)+' '+u;
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function mountFood($,getState,mutate,button,nav){
 let loc='valladolid',lastHome=null,tab='pending',query='',draft=null,dirty=false,stale=false,last=null,heroToken=null;
 const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
 const row=(...children)=>{const e=el('div',null,'food-controls');e.append(...children);return e;};
 const pick=(options,value,name)=>{const e=el('select');e.setAttribute('aria-label',name);for(const [v,t] of options)e.append(new Option(t,v));e.value=value;return e;};
 const input=(type,value,name)=>{const e=el('input');e.type=type;e.value=value??'';e.setAttribute('aria-label',name);if(type==='number'){e.min='0';e.step='any';}return e;};
 const label=(title,e)=>{const l=el('label',title);l.append(e);return l;};
 const btn=(title,fn,cls='outline small')=>button(title,fn,cls);
 const run=(a,data)=>{if(stale){$('notice').textContent='La lista ha cambiado en otro dispositivo. Actualiza la vista.';return false;}const was=dirty;dirty=false;const ok=mutate(a,data);if(!ok)dirty=was;return ok;};
 const action=(title,a,data,cls)=>btn(title,()=>run(a,typeof data==='function'?data():data),cls);
 const settings=(area,view)=>area.append(row(btn('Menú',()=>nav.show('food'),view==='food'?'small':'outline small'),btn('Compra',()=>nav.show('shopping'),view==='shopping'?'small':'outline small')));
 function recipeDetail(area,f,p){
  const r=recipe(f,p.recipeId);if(!r)return;
  const details=el('details');details.append(el('summary','Ingredientes y preparación'));
  for(const i of p.items??[])details.append(el('p',(product(f,i.product)?.name??i.product)+(i.quantity==null?' · al gusto':' · '+fmt(i.quantity,i.unit))));
  if(r.instructions)details.append(el('p',r.instructions));area.append(details);
 }
 function importPack(area){
  const file=input('file','','Recetario JSON');file.accept='.json,application/json';
  area.append(label('Recetario JSON',file),btn('Importar recetario',async()=>{try{const pack=JSON.parse(await file.files[0].text());run('foodBlockImport',{pack});}catch(e){$('notice').textContent='No se ha podido importar el recetario: '+e.message;}},'small'));
 }
 function menuForm(s,f,area,now){
  if(!draft){const start=day(now),options=blockOptions(f);draft={start,length:3,location:loc,servings:1,days:{},choices:{train:{},rest:{}}};for(const type of ['train','rest'])for(const [slot,rs] of Object.entries(options[type]))draft.choices[type][slot]=rs[0].id;}
  const d=draft,opts=blockOptions(f);
  area.append(el('h3','Preparar nuevo menú'));
  const start=input('date',d.start,'Fecha de inicio');start.min=day(now);
  const length=pick([['3','3 días'],['4','4 días']],String(d.length),'Duración');
  const home=pick(homes,d.location,'Domicilio'),servings=input('number',d.servings,'Raciones');servings.min='1';servings.max='20';servings.step='1';
  const saveFields=()=>{d.start=start.value;d.length=Number(length.value);d.location=home.value;d.servings=Number(servings.value);dirty=true;};
  for(const x of [start,length])x.addEventListener('change',()=>{saveFields();renderForm()});
  home.onchange=saveFields;servings.oninput=saveFields;
  area.append(label('Inicio',start),row(label('Duración',length),label('Raciones',servings)),label('Domicilio',home),el('h3','Días de entrenamiento'));
  const dateArea=el('div');area.append(dateArea);
  function renderForm(){
   dateArea.replaceChildren();if(!d.start||!Number.isFinite(new Date(d.start+'T12:00:00').getTime()))return;
   for(let i=0;i<d.length;i++){const date=day(new Date(d.start+'T12:00:00'),i);const choice=pick([['','Selecciona'],['yes','Entreno'],['no','Descanso']],d.days[date]===undefined?'':d.days[date]?'yes':'no','Entrenamiento '+date);choice.onchange=()=>{if(choice.value)d.days[date]=choice.value==='yes';else delete d.days[date];dirty=true;};dateArea.append(label(new Date(date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'short'}),choice));}
  }
  renderForm();
  for(const type of ['train','rest']){
   const panel=el('div',null,'food-panel');panel.append(el('h3',type==='train'?'Días de entrenamiento':'Días de descanso'));
   for(const [slot,rs] of Object.entries(opts[type])){
    const selector=pick(rs.map(r=>[r.id,r.name]),d.choices[type][slot],SLOT_NAMES[slot]+' '+type);selector.onchange=()=>{d.choices[type][slot]=selector.value;dirty=true;};panel.append(label(SLOT_NAMES[slot],selector));
   }area.append(panel);
  }
  area.append(btn('Confirmar menú y preparar compra',()=>{saveFields();const data=structuredClone(d);draft=null;if(!run('foodBlockGenerate',data))draft=d;},'small'),btn('Cancelar',()=>{draft=null;dirty=false;render(true)}));
 }
 function renderMenu(s,f,area,now){
  const b=blockData(f),m=b?.menu;area.replaceChildren();settings(area,'food');
  if(f&&!b){area.append(el('p','Termina la actividad de alimentación que tienes en curso antes de activar el nuevo módulo.'));return;}
  if(!f?.recipes.length){area.append(el('p','Importa el recetario para preparar menús.'));importPack(area);return;}
  const today=day(now),ended=!m||today>m.end;
  if(draft){menuForm(s,f,area,now);return;}
  if(ended){if(m)area.append(el('p','El menú anterior ha terminado.','muted'));area.append(btn('Preparar nuevo menú',()=>{draft=null;menuForm(s,f,area,now);render(true);dirty=true},'small'));return;}
  area.append(el('h3','Menú actual'),el('p',m.start+' – '+m.end+' · '+(homes.find(x=>x[0]===m.location)?.[1]??m.location),'muted'));
  if(today===m.end)area.append(el('p','El menú termina hoy.','muted'));
  for(const type of ['train','rest']){
   const panel=el('div',null,'food-panel');panel.append(el('h3',type==='train'?'Días de entrenamiento':'Días de descanso'));
   for(const [slot,p] of Object.entries(m.choices[type])){
    panel.append(el('p',SLOT_NAMES[slot],'muted'),el('strong',recipe(f,p.recipeId)?.name??''));recipeDetail(panel,f,p);
   }area.append(panel);
  }
  const todayRows=blockRows(s,now).filter(r=>r.date===today);
  if(todayRows.length){area.append(el('h3','Hoy'));for(const r of todayRows){
   const panel=el('div',null,'food-panel');panel.append(el('strong',SLOT_NAMES[r.slot]+' · '+(r.outside?'Fuera':recipe(f,r.recipeId)?.name??'')));
   if(r.record)panel.append(el('p','Realizada','muted'));
   else{
    const ready=blockReady(f,r.location,r.recipeId);if(ready)panel.append(el('p',ready+' raciones preparadas · comprueba conservación','muted'),action('Descartar raciones','foodBlockDiscard',{id:r.id}));
    if(['lunch','dinner'].includes(r.slot))panel.append(action(r.outside?'Comer en casa':r.slot==='lunch'?'Comer fuera':'Cenar fuera','foodBlockOutside',{id:r.id,outside:!r.outside}));
    if(!r.outside&&homes.some(x=>x[0]===r.location)){
     const q=input('number',b.portions[r.id]??foodTask(s,{catalogKey:r.slot==='breakfast'?'prep-breakfast':'prep-'+r.slot+':'+r.location,date:r.date},now)?.quantity??m.servings,'Raciones de '+SLOT_NAMES[r.slot]);q.min='1';q.max='20';q.step='1';q.oninput=()=>dirty=true;
     const details=el('details');details.append(el('summary','Preparación'),label('Raciones',q),row(action('Guardar raciones','foodBlockPortions',()=>({id:r.id,quantity:Number(q.value)})),action('Añadir raciones preparadas','foodBlockCook',()=>({id:r.id,quantity:Number(q.value)}))));panel.append(details);
    }
   }area.append(panel);
  }}
 }
 function renderShop(s,f,area){
  area.replaceChildren();settings(area,'shopping');
  if(f&&!blockData(f)){area.append(el('p','Termina la actividad en curso para activar el nuevo módulo.'));return;}
  const home=pick(homes,loc,'Domicilio');home.onchange=()=>{loc=home.value;render(true)};area.append(home);
  const list=blockList(f,loc),tabs=[['pending','Pendientes'],['have','Ya tengo'],['bought','Comprados']];
  area.append(row(...tabs.map(([v,name])=>btn(name+' ('+list.filter(x=>x.status===v).length+')',()=>{tab=v;render(true)},v===tab?'small':'outline small'))));
  const categories=[...new Set(list.filter(x=>x.status===tab).map(x=>x.productInfo?.category??'Otros'))].sort((a,b)=>a.localeCompare(b,'es'));
  if(!categories.length)area.append(el('p',tab==='pending'?'No tienes productos pendientes.':'No hay productos en esta lista.','muted'));
  for(const cat of categories){
   area.append(el('h3',cat));for(const x of list.filter(x=>x.status===tab&&(x.productInfo?.category??'Otros')===cat)){
    const p=x.productInfo;if(!p)continue;
    const panel=el('div',null,'food-panel');panel.append(el('strong',p.name));
    if(x.needed!=null)panel.append(el('p',(tab==='pending'?'Falta '+fmt(x.remaining,p.unit):'Necesidad '+fmt(x.needed,p.unit)),'muted'));
    if(tab==='pending'){
     const q=input('number','','Cantidad de '+p.name);q.oninput=()=>dirty=true;
     panel.append(row(action('Comprado','foodBlockMark',()=>({location:loc,product:p.id,status:'bought',quantity:q.value===''?null:Number(q.value)}),'small'),action('Ya tengo','foodBlockMark',{location:loc,product:p.id,status:'have'})));
     const details=el('details');details.append(el('summary','Cantidad (opcional)'),label(p.unit,q));
     if(x.needed!=null)details.append(action('Tengo una parte','foodBlockMark',()=>({location:loc,product:p.id,status:'partial',quantity:q.value===''?null:Number(q.value)})));
     panel.append(details);
    }else{
     if(tab==='bought'&&x.bought!=null)panel.append(el('p','Comprado '+fmt(x.bought,p.unit),'muted'));
     panel.append(action('Deshacer','foodBlockMark',{location:loc,product:p.id,status:'pending'}));
    }
    area.append(panel);
   }
  }
  area.append(el('h3','Añadir productos'));
  const search=input('search',query,'Buscar producto');search.placeholder='Buscar o añadir…';const results=el('div');area.append(search,results);
  function renderResults(){
   results.replaceChildren();const products=foodProducts(f),q=norm(query.trim()),filtered=q?products.filter(p=>norm(p.name).includes(q)):products.filter(p=>(f?.favorites??[]).includes(p.id));
   for(const p of filtered.slice(0,30)){
    const q=input('number','','Cantidad de '+p.name);q.oninput=()=>dirty=true;const panel=el('div',null,'food-panel');panel.append(el('strong',p.name),action('Añadir','foodBlockAdd',()=>({location:loc,product:p.id,quantity:q.value===''?null:Number(q.value)})));
    const details=el('details');details.append(el('summary','Cantidad (opcional)'),label(p.unit,q));panel.append(details);
    if(f)panel.append(action((f.favorites??[]).includes(p.id)?'Quitar de habituales':'Guardar habitual','foodFavorite',{product:p.id}));results.append(panel);
   }
   if(q&&!filtered.some(p=>norm(p.name)===q)){const unit=pick([['u','unidades'],['g','gramos'],['ml','mililitros']],'u','Unidad opcional');results.append(label('Unidad',unit),action('Añadir «'+query.trim()+'»','foodBlockAdd',()=>({location:loc,name:query.trim(),unit:unit.value}))); }
  }
  search.oninput=()=>{query=search.value;renderResults();};renderResults();
 }
 function render(force=false){
  const view=nav.current();if(!['food','shopping'].includes(view))return;
  const s=getState(),f=foodData(s),now=Date.now(),home=s.contexts?.[day(now)]?.location;
  const token=JSON.stringify([view,f?.block??null,f?.recipes??[],f?.products??[],f?.favorites??[],day(now),home,s.contexts?.[day(now)]?.train]);
  if(!force&&last===token)return;
  if(!force&&dirty&&last!=null){stale=true;const area=$(view==='food'?'food-content':'shopping-content');if(!area.querySelector('.food-draft-warning')){const note=el('div',null,'food-draft-warning');note.append(el('p','Hay cambios en los datos. Actualiza antes de guardar.'),btn('Actualizar vista',()=>{draft=null;render(true)}));area.prepend(note);}return;}
  if(home!==lastHome){if(homes.some(x=>x[0]===home))loc=home;lastHome=home;}
  dirty=false;stale=false;last=token;const area=$(view==='food'?'food-content':'shopping-content');if(view==='food')renderMenu(s,f,area,now);else renderShop(s,f,area);
 }
 function hero(t,now){
  const s=getState(),f=foodData(s),a=foodTask(s,t,now),area=$('food-hero');const token=JSON.stringify([t?.id,a,f?.block?.events?.length]);if(token===heroToken)return;heroToken=token;area.replaceChildren();area.hidden=!a;if(!a)return;
  if(a.kind==='shop'){area.append(btn('Abrir lista de la compra',()=>nav.show('shopping')));return;}
  if(!a.block)return;area.append(el('strong',foodTaskName(s,t,now)));recipeDetail(area,f,a.row);
  if(a.kind==='cook')area.append(el('p','Raciones previstas: '+a.quantity,'muted'));
  area.append(btn('Abrir alimentación y compras',()=>nav.show('food')));
 }
 return {render,hero,hasDraft:()=>dirty&&['food','shopping'].includes(nav.current())};
}
