import {foodData,foodProducts,product,recipe,foodPlan,shoppingList,inventory,basket,reviewStock,preparedFor,foodTask,foodTaskName,SLOT_NAMES,STORES} from './food.js?v=0.12.12';
const locations=[['valladolid','Valladolid'],['mataro','Mataró']], day=at=>{const d=new Date(at);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const fmt=(n,u)=>n==null?'Al gusto':(Math.round(n*100)/100)+' '+u;
export function mountFood($,getState,mutate,button,nav){
 let loc='valladolid',shopTab='list',foodTab='menu',search='',last=null,lastHome=null,dirty=false,stale=false,heroToken=null;
 const openDays=new Set();
 const run=(a,data)=>{if(stale){$('notice').textContent='Hay cambios de otro dispositivo. Revisa y actualiza la vista antes de guardar.';return false;}const was=dirty;dirty=false;const ok=mutate(a,data);if(!ok)dirty=was;return ok;};
 const changed=()=>{dirty=true;};
 const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt!=null)a.textContent=txt;if(cls)a.className=cls;return a;};
 const pick=(options,value,label)=>{const x=el('select');x.setAttribute('aria-label',label);for(const [v,t] of options){const o=el('option',t);o.value=v;x.append(o);}x.value=value;x.addEventListener('change',changed);return x;};
 const input=(type,value,label)=>{const x=el('input');x.type=type;x.value=value??'';x.setAttribute('aria-label',label);if(type!=='search')x.addEventListener('input',changed);if(type==='number'){x.min='0';x.step='any';}return x;};
 const label=(title,x)=>{const l=el('label',title);l.append(x);return l;};
 const row=(...children)=>{const r=el('div',null,'food-controls');r.append(...children);return r;};
 const action=(title,a,data,cls='outline small')=>button(title,()=>run(a,typeof data==='function'?data():data),cls);
 const tabs=(opts,current,fn)=>row(...opts.map(([id,name])=>button(name,()=>{fn(id);render(true)},id===current?'small':'outline small')));
 const form=(area,title,fields,save)=>{const d=el('details');d.append(el('summary',title),...fields,button('Guardar',save,'small'));area.append(d);return d;};
 function homeSelect(){const x=pick(locations,loc,'Domicilio');x.onchange=()=>{loc=x.value;render(true)};return x;}
 function showRecipe(area,f,r,items){
  if(!r)return;const d=el('details');d.append(el('summary','Ingredientes y preparación'));
  for(const [idx,i] of r.ingredients.entries()){const names=i.options.map(id=>product(f,id)?.name??id).join(' / ');d.append(el('p',names+' · '+(i.min==null?(i.max==null?'al gusto':'hasta '+fmt(i.max,i.unit)):i.min===i.max?fmt(i.min,i.unit):i.min+'–'+i.max+' '+i.unit)+(i.label?' · '+i.label:''),'muted'));}
  if(r.instructions)d.append(el('p',r.instructions,'muted'));area.append(d);
 }
 function itemEditor(area,f,items,onSave,title='Modificar registro'){
  const d=el('details');d.append(el('summary',title));
  const controls=[],list=el('div');
  const add=i=>{const p=pick(foodProducts(f).map(p=>[p.id,p.name]),i?.product??foodProducts(f)[0].id,'Producto');const q=input('number',i?.quantity??'','Cantidad');const unit=el('span',product(f,p.value)?.unit,'muted');p.onchange=()=>unit.textContent=product(f,p.value)?.unit;
   const group=row(p,q,unit,button('Quitar',()=>{changed();group.remove();controls.splice(controls.indexOf(entry),1)},'outline small'));const entry={p,q};controls.push(entry);list.append(group);};
  for(const i of items??[])add(i);d.append(list,button('Añadir ingrediente',()=>{changed();add(null)},'outline small'),button('Guardar cambios',()=>onSave(controls.map(({p,q})=>({product:p.value,unit:product(f,p.value).unit,quantity:q.value===''?null:Number(q.value)}))),'small'));area.append(d);
 }
 function mealCard(area,s,f,p,inv){
  const card=el('article',null,'food-panel'),name=p.outside?'Fuera del menú':p.recipe?.name??'Comida';
  card.append(el('p',SLOT_NAMES[p.slot]+' · '+(p.type==='train'?'Gimnasio':'Descanso')+(p.record?' · Registrada':p.prepared?' · Preparada':''),'muted'),el('h3',name));showRecipe(card,f,p.recipe,p.items);
  if(!p.record){
   if(!p.outside&&['lunch','dinner'].includes(p.slot)){const start=new Date(p.date+'T'+(p.slot==='lunch'?'13:00':'20:00')).getTime(),end=start+2*3600000;if(s.tasks.some(t=>t.fixedStart!=null&&t.fixedStart<end&&t.fixedEnd>start))card.append(el('p','Hay un compromiso en esta franja. Puedes mantener el plato o marcar fuera del menú.','muted'));}
   const missing=(p.items??[]).filter(i=>i.quantity!=null&&inv.get(i.product).quantity<i.quantity);
   if(missing.length&&!p.prepared&&!p.outside)card.append(el('p','Revisar o comprar: '+missing.map(i=>product(f,i.product)?.name).join(', '),'muted'));
   card.append(action('Registrar comida','foodMeal',{id:p.id,outside:p.outside,items:p.outside?[]:p.items},'small food-primary'));
   const options=el('details');options.append(el('summary','Opciones y correcciones'));card.append(options);
   const choices=f.recipes.filter(r=>r.slot===p.slot&&r.types.includes(p.type));
   if(!p.prepared){if(choices.length>1){const select=pick(choices.map(r=>[r.id,r.name]),p.recipeId,'Plato');options.append(row(select,action('Cambiar','foodMealChoice',()=>({id:p.id,recipeId:select.value}))));}
    options.append(row(action(p.outside?'Volver al menú':'Fuera del menú','foodMealChoice',{id:p.id,outside:!p.outside}),action(p.keep?'Liberar menú':'Mantener plato','foodMealChoice',{id:p.id,keep:!p.keep})));
    if(!p.outside){options.append(action('Ya preparado','foodCook',{ids:[p.id]}));
      const opts=p.recipe.ingredients.map((ing,i)=>{const select=pick(ing.options.map(id=>[id,product(f,id).name]),p.items[i]?.product??ing.options[0],'Alternativa '+(i+1));const quantity=input('number',p.items[i]?.quantity??'','Cantidad de ingrediente '+(i+1));quantity.disabled=ing.max==null;return {ing,select,quantity};});
      const details=el('details');details.append(el('summary','Elegir ingredientes y cantidades'));for(const x of opts)details.append(row(x.select,x.quantity,el('span',x.ing.unit,'muted')));
      details.append(action('Guardar ingredientes','foodMealChoice',()=>({id:p.id,items:opts.map(x=>({product:x.select.value,unit:x.ing.unit,quantity:x.quantity.value===''?null:Number(x.quantity.value)}))})));options.append(details);
    }
   }
   if(p.prepared){const prep=preparedFor(f,p.id);if(prep)options.append(action(prep.meals.length>1?'Deshacer preparación de todas las raciones':'Deshacer preparación','foodUndoCook',{id:prep.id}));}
   itemEditor(options,f,p.outside?[]:p.items,items=>run('foodMeal',{id:p.id,items,outside:p.outside}),'Registrar con cambios');
  }else{itemEditor(card,f,p.record.items,items=>run('foodEditMeal',{id:p.record.id,items,outside:p.record.outside}),'Editar registro');card.append(action('Deshacer registro','foodUndoMeal',{id:p.record.id}));}
  area.append(card);
 }
 function renderFood(s,f,area,now){
  area.replaceChildren(tabs([['menu','Menú'],['recipes','Recetas'],['history','Registro'],['forecast','Previsión']],foodTab,v=>foodTab=v));
  if(!f?.recipes.length){
   area.append(el('p','Importa tu recetario privado. Solo se guarda en tus datos de Reboot.','muted'));
   const file=input('file','','Recetario JSON');file.accept='.json,application/json';
   area.append(file,button('Importar recetario',async()=>{try{if(!file.files?.[0])throw Error('Selecciona el archivo JSON.');if(file.files[0].size>1000000)throw Error('Archivo demasiado grande.');run('foodImport',{pack:JSON.parse(await file.files[0].text())});}catch(e){$('notice').textContent=e.message;}},'small'));
   if(!f)area.append(action('Activar compra sin recetario','foodInit',{}));if(!f)return;
  }
  if(foodTab==='menu'){
   const plans=foodPlan(s,now);
   area.append(el('p','Previsión de hasta siete días; prevalece tu contexto real.','muted'));
   if(!plans.length)area.append(el('p','Configura el día o la previsión semanal para calcular el menú.','muted'));
   const visible=new Set(plans.map(p=>p.id)),leftovers=Object.entries(f.plan).filter(([id,p])=>preparedFor(f,id)&&!visible.has(id));
   if(leftovers.length){area.append(el('h3','Preparaciones pendientes'));for(const [id,p] of leftovers){const card=el('article',null,'food-panel');card.append(el('p',recipe(f,p.recipeId)?.name+' · '+p.date+' · '+locations.find(x=>x[0]===p.location)?.[1]),el('p','Comprueba conservación antes de utilizar.','muted'));
    const matches=plans.filter(x=>x.recipeId===p.recipeId&&x.location===p.location&&!x.prepared&&!x.record&&!x.outside);if(matches.length){const target=pick(matches.map(x=>[x.id,x.date+' · '+SLOT_NAMES[x.slot]]),matches[0].id,'Usar preparación en');card.append(row(target,action('Asociar','foodTransferPrepared',()=>({from:id,to:target.value}))));}const prep=preparedFor(f,id);card.append(action(prep.meals.length>1?'Deshacer preparación de todas las raciones':'Deshacer preparación','foodUndoCook',{id:prep.id}));area.append(card);}}
   const inventories=new Map(),groups=new Map();for(const p of plans){if(!groups.has(p.date))groups.set(p.date,[]);groups.get(p.date).push(p);}
   for(const [date,rows] of groups){const heading=(date===day(now)?'Hoy · ':'')+date+' · '+locations.find(x=>x[0]===rows[0].location)?.[1];let section=area;
    if(date===day(now))area.append(el('h3',heading));else{section=el('details',null,'food-day');section.append(el('summary',heading+' · '+rows.length+' comidas'));section.open=openDays.has(date);section.ontoggle=()=>{if(section.open)openDays.add(date);else openDays.delete(date);};area.append(section);}
    for(const p of rows){if(!inventories.has(p.location))inventories.set(p.location,inventory(f,p.location));mealCard(section,s,f,p,inventories.get(p.location));}
   }
  }else if(foodTab==='recipes'){
   for(const r of f.recipes){const card=el('article',null,'food-panel');card.append(el('h3',r.name),el('p',r.types.map(t=>t==='train'?'Gimnasio':'Descanso').join(' / ')+' · '+SLOT_NAMES[r.slot],'muted'));showRecipe(card,f,r);area.append(card);}
  }else if(foodTab==='forecast'){
   area.append(el('p','Indica los días habituales; los cambios reales y viajes tienen prioridad.','muted'));
   const names=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
   for(const i of [1,2,3,4,5,6,0]){const v=f.week[i],h=pick(locations,v?.location??loc,'Domicilio '+names[i]),t=pick([['false','Descanso'],['true','Gimnasio']],String(v?.train??false),'Entreno '+names[i]);area.append(el('h3',names[i]+(v?'':' · sin configurar')),row(h,t,action('Guardar','foodWeek',()=>({weekday:i,location:h.value,train:t.value==='true'}))));}
   const date=input('date',day(now),'Fecha'),h=pick(locations,loc,'Domicilio previsto'),t=pick([['false','Descanso'],['true','Gimnasio']],'false','Entreno previsto');
   form(area,'Excepción de fecha',[label('Fecha',date),label('Domicilio',h),label('Entrenamiento',t)],()=>run('foodOverride',{date:date.value,location:h.value,train:t.value==='true'}));
   const free=pick([['5','Viernes'],['6','Sábado']],String(f.freeDay),'Cena libre semanal');area.append(label('Cena libre orientativa',free),action('Guardar cena','foodFreeDay',()=>({weekday:Number(free.value)})));
  }else{
   const h=homeSelect(),date=input('date',day(now),'Fecha de comida'),slot=pick(Object.entries({...SLOT_NAMES,midmorning:'Almuerzo',snack:'Merienda',other:'Otra'}),'lunch','Tipo de comida'),note=input('text','','Descripción');
   area.append(h,label('Fecha',date),label('Tipo',slot),label('Descripción (opcional)',note));itemEditor(area,f,[],items=>run('foodExtraMeal',{location:loc,date:date.value,slot:slot.value,note:note.value,items,outside:true}),'Registrar otra comida');
   for(const e of [...f.events].reverse().filter(e=>e.kind==='meal'&&!e.void)){
    const card=el('article',null,'food-panel');card.append(el('h3',recipe(f,e.recipeId)?.name??e.note??'Otra comida'),el('p',e.date??e.meal.split('|')[0]+' · '+locations.find(x=>x[0]===e.location)?.[1],'muted'));
    for(const i of e.items)card.append(el('p',product(f,i.product)?.name+' · '+fmt(i.quantity,i.unit),'muted'));
    itemEditor(card,f,e.items,items=>run('foodEditMeal',{id:e.id,items,outside:e.outside,note:e.note}),'Editar registro');card.append(action('Deshacer registro','foodUndoMeal',{id:e.id}));area.append(card);
   }
  }
 }
 function editStock(card,f,p,st){
  const quantity=input('number',st.known?st.quantity:'','Cantidad de '+p.name),storage=pick(STORES.map(x=>[x,x]),p.storage,'Almacenamiento'),opened=pick([['false','Sin abrir'],['true','Abierto']],'false','Apertura');
  form(card,'Ajustar existencias',[label('Cantidad ('+p.unit+') · vacío = sin comprobar',quantity),label('Guardar en',storage),label('Estado',opened)],()=>run('foodStock',{location:loc,product:p.id,quantity:quantity.value===''?null:Number(quantity.value),storage:storage.value,opened:opened.value==='true'}));
  const min=input('number',f.rules[loc][p.id]?.minimum??0,'Mínimo'),freq=input('number',f.rules[loc][p.id]?.frequency??0,'Días para revisar');
  form(card,'Reposición',[label('Mínimo ('+p.unit+')',min),label('Revisar cada N días (0 desactiva)',freq)],()=>run('foodRule',{location:loc,product:p.id,minimum:Number(min.value),frequency:Number(freq.value)}));
  if(st.lots.length){const from=pick(STORES.map(x=>[x,x]),st.lots[0].storage,'Origen'),dest=pick(STORES.map(x=>[x,x]),'congelador','Destino'),q=input('number',st.lots[0].quantity,'Cantidad a mover');
   form(card,'Mover o abrir',[label('Origen',from),label('Destino',dest),label('Cantidad',q)],()=>run('foodMove',{location:loc,product:p.id,from:from.value,storage:dest.value,quantity:Number(q.value)}));card.append(action('Marcar abierto','foodOpen',()=>({location:loc,product:p.id,storage:from.value})));
  }
 }
 function renderShop(s,f,area,now){
  area.replaceChildren(homeSelect(),tabs([['list','Lista'],['stock','Inventario'],['catalog','Catálogo']],shopTab,v=>shopTab=v));
  if(!f){area.append(action('Empezar lista','foodInit',{},'small'));return;}
  const inv=inventory(f,loc),all=foodProducts(f);
  if(shopTab==='list'){
   const list=shoppingList(s,loc,now);area.append(el('p',list.length+' pendientes · '+basket(f,loc,now).length+' en la cesta','muted'));
   if(!list.length)area.append(el('p','No hay productos pendientes.','muted'));
   const groups=[...new Set(list.map(p=>p.category))];for(const g of groups){area.append(el('h3',g));const grid=el('div',null,'food-grid');
    for(const p of list.filter(x=>x.category===g)){const tile=el('div',null,'food-tile');const b=button((p.icon?p.icon+' ':'')+p.name+' · '+fmt(p.quantity,p.unit)+(p.review?' · revisar':''),()=>{if(p.review){shopTab='stock';search=p.name;render(true)}else run('foodBuy',{location:loc,product:p.id,quantity:p.quantity});},p.review?'outline':'');b.setAttribute('aria-label',(p.review?'Revisar ':'Añadir a la cesta ')+p.name);tile.append(b);
     const q=input('number',p.quantity??'','Cantidad de '+p.name);
     const d=el('details');d.append(el('summary','Cantidad'),q,action('Meter en cesta','foodBuy',()=>({location:loc,product:p.id,quantity:Number(q.value)})),...(p.manual?[action('Quitar de lista','foodManual',{location:loc,product:p.id,quantity:null})]:[]));tile.append(d);grid.append(tile);}
    area.append(grid);
   }
   const bought=basket(f,loc,now);if(bought.length){area.append(el('h3','En la cesta'));for(const e of bought){const p=product(f,e.product),q=input('number',e.quantity,'Cantidad comprada de '+p.name);const tile=el('div',null,'food-panel');tile.append(row(el('span',p.name+' · '+fmt(e.quantity,p.unit)),action('Deshacer','foodUndoBuy',{id:e.id})),row(q,action('Corregir cantidad','foodPurchaseEdit',()=>({id:e.id,quantity:Number(q.value)}))));area.append(tile);}}
   area.append(button('Añadir productos',()=>{shopTab='catalog';render(true)},'outline'));
  }else{
   const find=input('search',search,'Buscar producto');const results=el('div');area.append(find,results);
   const draw=()=>{search=find.value;results.replaceChildren();let filtered=all.filter(p=>p.name.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es')));
    const recent=new Set([...f.events].reverse().filter(e=>e.location===loc&&e.kind==='buy'&&!e.void).slice(0,20).map(e=>e.product));
    filtered.sort((a,b)=>Number(f.favorites.includes(b.id))-Number(f.favorites.includes(a.id))||Number(recent.has(b.id))-Number(recent.has(a.id))||a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
    for(const p of filtered){const card=el('article',null,'food-panel'),st=inv.get(p.id);card.append(row(el('strong',(p.icon?p.icon+' ':'')+p.name),action(f.favorites.includes(p.id)?'★':'☆','foodFavorite',{product:p.id})),el('p',p.category+' · '+(st.status==='unknown'?'Sin comprobar':fmt(st.quantity,p.unit)+(st.known?'':' · al menos')),'muted'));
     if(shopTab==='stock'){editStock(card,f,p,st);}else{const q=input('number',1,'Cantidad de '+p.name);card.append(row(q,el('span',p.unit),action('Añadir','foodManual',()=>({location:loc,product:p.id,quantity:Number(q.value)}))));}
     results.append(card);}
   };find.oninput=draw;draw();
   if(shopTab==='stock'){const due=reviewStock(f,loc,now,inv);if(due.length)area.append(el('p','Revisar conservación (estimación, no fecha de seguridad): '+due.join(', '),'muted'));if(inv.shortages.length)area.append(el('p','Hay consumos sin existencias confirmadas. Comprueba el inventario; no se han borrado registros.','muted'));}
   else{const name=input('text','','Nombre del producto'),unit=pick([['u','Unidades'],['g','Gramos'],['ml','Mililitros']],'u','Unidad'),cat=input('text','Otros','Categoría'),storage=pick(STORES.map(x=>[x,x]),'despensa','Almacenamiento');
    form(area,'Crear producto',[label('Nombre',name),label('Unidad',unit),label('Categoría',cat),label('Almacenamiento',storage)],()=>run('foodProduct',{product:{id:'custom-'+crypto.randomUUID(),name:name.value,unit:unit.value,category:cat.value,storage:storage.value,reviewDays:null}}));}
  }
 }
 function render(force=false){const view=nav.current(),s=getState(),f=foodData(s),now=Date.now();if(!['food','shopping'].includes(view))return;const home=s.contexts?.[day(now)]?.location;
  const token=[view,f,day(now),home],sameView=last?.[0]===view;
  if(!force&&sameView&&last[1]===f&&last[2]===token[2]&&last[3]===home)return;
  if(!force&&sameView&&dirty){
   if(last[2]===token[2]&&last[3]===home&&JSON.stringify(last[1])===JSON.stringify(f)){last=token;return;}
   stale=true;const area=$(view==='food'?'food-content':'shopping-content');if(!area.querySelector('.food-draft-warning')){const note=el('div',null,'food-draft-warning');note.append(el('p','Los datos han cambiado. Tu edición sigue aquí; revísala antes de actualizar la vista.'),button('Actualizar vista',()=>render(true),'outline small'));area.prepend(note);}return;
  }
  if(home!==lastHome){if(locations.some(x=>x[0]===home))loc=home;lastHome=home;}
  dirty=false;stale=false;last=token;
  if(view==='food')renderFood(s,f,$('food-content'),now);else renderShop(s,f,$('shopping-content'),now);
 }
 function hero(t,now){const s=getState(),f=foodData(s),a=foodTask(s,t,now),area=$('food-hero');const token=[f,t?.id,JSON.stringify(a)];if(heroToken?.every((x,i)=>x===token[i]))return;heroToken=token;const opened=area.querySelector('details')?.open;area.replaceChildren();area.hidden=!a;if(!a||!f)return;
  if(a.kind==='shop'){area.append(button('Abrir lista de la compra',()=>nav.show('shopping'),'outline small'));return;}
  if(a.kind==='batch'){area.append(el('p','Preparar las raciones previstas; se descontarán ingredientes una sola vez.','muted'));return;}
  if(a.kind==='thaw'){area.append(el('p',a.items.map(i=>product(f,i.product)?.name+' · '+fmt(i.quantity,product(f,i.product)?.unit)).join(', '),'muted'));return;}
  const p=f.plan[a.id];if(!p)return;area.append(el('strong',foodTaskName(s,t,now)));showRecipe(area,f,recipe(f,p.recipeId),p.items);if(opened&&area.querySelector('details'))area.querySelector('details').open=true;area.append(button('Abrir alimentación',()=>nav.show('food'),'outline small'));
 }
 return {render,hero,hasDraft:()=>dirty&&['food','shopping'].includes(nav.current())};
}

