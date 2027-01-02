import {memo} from './planning-cache.js?v=0.16.0';
// Generic, local-first food and shopping engine. Personal recipe packs are imported at runtime.
// All food mutations share one atomic array field in schema 1 (concurrent edits conflict safely).
const HOMES=['valladolid','mataro'], SLOTS=['prebreakfast','breakfast','lunch','dinner'];
export const SLOT_NAMES={prebreakfast:'Antes de entrenar',breakfast:'Desayuno',lunch:'Comida',dinner:'Cena'};
export const STORES=['despensa','nevera','congelador'];
const baseCatalog=[
 ['fruit','Fruta','u','Fruta y verdura','nevera',4,'🍎'],['vegetables','Verduras','g','Fruta y verdura','nevera',4,'🥬'],
 ['milk','Leche','ml','Lácteos y huevos','nevera',4,'🥛'],['eggs','Huevos','u','Lácteos y huevos','nevera',null,'🥚'],
 ['bread','Pan','g','Panadería','despensa',2,'🍞'],['rice','Arroz','g','Despensa','despensa',null,'🍚'],
 ['pasta','Pasta','g','Despensa','despensa',null,'🍝'],['chicken','Pollo','g','Carnicería','nevera',1,'🍗'],
 ['fish','Pescado','g','Pescadería','nevera',1,'🐟'],['soap','Jabón','u','Higiene','despensa',null,'🧼'],
 ['shampoo','Champú','u','Higiene','despensa',null,'🧴'],['toothpaste','Pasta de dientes','u','Higiene','despensa',null,''],
 ['detergent','Detergente','u','Limpieza','despensa',null,''],['paper','Papel higiénico','u','Hogar','despensa',null,''],
 ['pet-food','Alimento para mascotas','u','Mascotas','despensa',null,''],['pet-litter','Arena para mascotas','u','Mascotas','despensa',null,'']
].map(([id,name,unit,category,storage,reviewDays,icon])=>({id,name,unit,category,storage,reviewDays,icon}));
const uid=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,80}$/;
const day=(at,offset=0)=>{const d=new Date(at);d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const atDay=date=>new Date(date+'T12:00:00').getTime();
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(atDay(d))&&day(atDay(d))===d;
const norm=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const unitOK=u=>['g','ml','u','cda','cdta','ración'].includes(u);
const text=(x,max=200)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const amount=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1000000;
const positive=x=>amount(x)&&x>0;
const clone=x=>structuredClone(x);
function check(ok,msg='Datos de alimentación no válidos.'){if(!ok)throw Error(msg);}
export function createFood(){return {version:1,next:1,recipes:[],products:[],week:{},overrides:{},plan:{},events:[],manual:{valladolid:{},mataro:{}},favorites:[],rules:{valladolid:{},mataro:{}},freeDay:5};}
export const foodData=s=>s.foodData?.[0]??null;
export function foodProducts(f){const m=new Map(baseCatalog.map(p=>[p.id,p]));for(const p of f?.products??[])m.set(p.id,p);return [...m.values()];}
export const product=(f,id)=>foodProducts(f).find(p=>p.id===id);
export const recipe=(f,id)=>f?.recipes.find(r=>r.id===id);
function validateProduct(p){check(p&&uid.test(p.id)&&!['constructor','prototype'].includes(p.id)&&text(p.name,100)&&unitOK(p.unit)&&text(p.category,60)&&STORES.includes(p.storage)&& (p.reviewDays==null||Number.isInteger(p.reviewDays)&&p.reviewDays>=1&&p.reviewDays<=365));return {id:p.id,name:p.name.trim(),unit:p.unit,category:p.category,storage:p.storage,reviewDays:p.reviewDays??null,icon:text(p.icon,10)?p.icon:''};}
export function validatePack(pack){
 check(pack?.version===1&&Array.isArray(pack.products)&&pack.products.length<=500&&Array.isArray(pack.recipes)&&pack.recipes.length>0&&pack.recipes.length<=100,'Archivo de recetas no válido.');
 const products=pack.products.map(validateProduct),f={products}, ids=new Set();
 check(new Set(products.map(p=>p.id)).size===products.length);
 const recipes=pack.recipes.map(r=>{
  check(r&&uid.test(r.id)&&!ids.has(r.id)&&text(r.name,150)&&SLOTS.includes(r.slot)&&Array.isArray(r.types)&&r.types.length>0&&r.types.every(t=>['train','rest'].includes(t))&&Array.isArray(r.ingredients)&&r.ingredients.length>0&&r.ingredients.length<=60);ids.add(r.id);
  const ingredients=r.ingredients.map(i=>{
   check(i&&Array.isArray(i.options)&&i.options.length>0&&i.options.length<=20&&i.options.every(id=>product(f,id))&&i.options.every(id=>product(f,id).unit===i.unit)&&unitOK(i.unit)&&((i.min===null&&i.max===null)||((i.min===null||positive(i.min))&&positive(i.max)&&(i.min===null||i.max>=i.min))));
   return {options:[...new Set(i.options)],unit:i.unit,min:i.min,max:i.max,label:typeof i.label==='string'?i.label.slice(0,200):''};
  });
  return {id:r.id,name:r.name,slot:r.slot,types:[...new Set(r.types)],ingredients,instructions:typeof r.instructions==='string'?r.instructions.slice(0,4000):'',minutes:Number.isInteger(r.minutes)&&r.minutes>=1&&r.minutes<=180?r.minutes:null,batch:typeof r.batch==='string'?r.batch.slice(0,80):null};
 });
 return {products,recipes,title:text(pack.title,160)?pack.title:'Recetario privado',notes:typeof pack.notes==='string'?pack.notes.slice(0,4000):''};
}
const key=(date,slot)=>date+'|'+slot;
const eventId=f=>'f'+f.next++;
function addEvent(f,e,now){f.events.push({...e,id:eventId(f),at:now});return f.events.at(-1);}
const locOK=loc=>HOMES.includes(loc);
const homeFor=s=>s.contexts;
function itemOK(f,i){return i&&product(f,i.product)&&unitOK(i.unit)&&product(f,i.product).unit===i.unit&&(i.quantity===null||positive(i.quantity));}
function validateItems(f,items){check(Array.isArray(items)&&items.length<=100&&items.every(i=>itemOK(f,i)),'Revisa los productos, cantidades y unidades.');return items.map(i=>({product:i.product,unit:i.unit,quantity:i.quantity}));}
function placeFor(p,where){return STORES.includes(where)?where:p.storage;}
// Replay inventory movements in original order. Unknown stock is never inferred to be zero.
export function inventory(f,location){
 const stocks=new Map(), shortages=[],byId=new Map((f?.events??[]).map(e=>[e.id,e]));
 const get=id=>{if(!stocks.has(id))stocks.set(id,{product:id,known:false,lots:[],lastCheck:null});return stocks.get(id);};
 const add=(id,q,storage,at,opened=false)=>{const st=get(id);if(positive(q))st.lots.push({quantity:q,storage,at,opened});return st;};
 const take=(id,q,e,prefer)=>{const st=get(id);if(q==null){st.known=false;return;}let left=q;
  const order=[...st.lots].sort((a,b)=>(a.storage===prefer?-1:0)-(b.storage===prefer?-1:0)||a.at-b.at);
  for(const l of order){if(left<=0)break;const n=Math.min(left,l.quantity);l.quantity-=n;left-=n;}
  st.lots=st.lots.filter(l=>l.quantity>1e-8);if(left>1e-8){shortages.push({event:e.id,product:id,quantity:left});st.known=false;}
 };
 const events=(f?.events??[]).filter(e=>e.location===location&&!e.void);
 const effective=e=>e.kind==='meal'&&validDate(e.date)&&e.date<day(e.at)?new Date(e.date+'T23:59:59.999').getTime():e.at;
 if(events.some(e=>effective(e)!==e.at))events.sort((a,b)=>effective(a)-effective(b));
 for(const e of events){
  if(e.kind==='stock'){const st=get(e.product);st.known=e.quantity!==null;st.lots=[];st.lastCheck=e.at;if(e.quantity!==null)for(let i=shortages.length-1;i>=0;i--)if(shortages[i].product===e.product)shortages.splice(i,1);if(e.quantity>0)add(e.product,e.quantity,e.storage,e.at,e.opened);}
  else if(e.kind==='buy'){add(e.product,e.quantity,e.storage,e.at);get(e.product).lastCheck=e.at;}
  else if(['cook','meal'].includes(e.kind)){
   const candidate=e.preparedFrom&&byId.get(e.preparedFrom),prep=candidate&&!candidate.void&&candidate.location===e.location?candidate:null;
   if(!prep){for(const i of e.items??[])take(i.product,i.quantity,e);}
   else{const used=new Map();for(const i of prep.mealItems?.[e.meal]??[])if(i.quantity!=null)used.set(i.product,(used.get(i.product)||0)+i.quantity);
    for(const i of e.items??[]){if(i.quantity==null)continue;const extra=Math.max(0,i.quantity-(used.get(i.product)||0));used.set(i.product,Math.max(0,(used.get(i.product)||0)-i.quantity));if(extra)take(i.product,extra,e);}
   }
  }
  else if(e.kind==='move'){const st=get(e.product),lots=st.lots.filter(l=>l.storage===e.from).sort((a,b)=>a.at-b.at);if(lots.reduce((sum,l)=>sum+l.quantity,0)+1e-8>=e.quantity){let left=e.quantity;for(const lot of lots){if(left<=1e-8)break;const q=Math.min(left,lot.quantity);lot.quantity-=q;left-=q;add(e.product,q,e.storage,lot.at,lot.opened||e.opened);}st.lots=st.lots.filter(l=>l.quantity>1e-8);}else shortages.push({event:e.id,product:e.product,quantity:e.quantity});}
  else if(e.kind==='open'){const st=get(e.product);for(const l of st.lots.filter(l=>l.storage===e.storage))l.opened=true;}
 }
 return {get:id=>{const s=get(id);return {...s,quantity:s.lots.reduce((n,l)=>n+l.quantity,0),status:s.known?(s.lots.length?'available':'empty'):s.lots.length?'available':'unknown'};},shortages};
}
export function ingredientsFor(f,r,location,inv=inventory(f,location)){
 if(!r)return [];
 return r.ingredients.map(i=>{
  const id=[...i.options].sort((a,b)=>{const x=inv.get(a),y=inv.get(b),score=z=>z.quantity>=(i.max??1)?2:z.status==='unknown'?1:0;return score(y)-score(x)||i.options.indexOf(a)-i.options.indexOf(b);})[0];
  return {product:id,unit:i.unit,quantity:i.max,label:i.label,min:i.min,max:i.max,options:i.options};
 });
}
const doneMeal=(f,k)=>f.events.findLast(e=>e.kind==='meal'&&e.meal===k&&!e.void);
const prepared=(f,k)=>f.events.findLast(e=>e.kind==='cook'&&e.meals.includes(k)&&!e.void);
const pendingReady=(f,k)=>!doneMeal(f,k)?prepared(f,k):undefined;
export function preparedFor(f,k){return pendingReady(f,k);}
function mealIndex(f){const meals=new Map(),cooks=new Map();for(const e of f.events){if(e.void)continue;if(e.kind==='meal')meals.set(e.meal,e);if(e.kind==='cook')for(const k of e.meals)cooks.set(k,e);}return {meals,cooks};}
const travelDate=(s,now)=>s.tasks.filter(t=>t.trip&&t.fixedStart>=now).sort((a,b)=>a.fixedStart-b.fixedStart)[0]?.date;
function dayContext(s,f,date){const actual=s.contexts?.[date];if(actual)return !actual.train&&s.history.some(h=>h.catalogKey==='training'&&['done','partial'].includes(h.status)&&day(h.at)===date)?{...actual,train:true}:actual;const o=f.overrides[date],habit=f.week[new Date(date+'T12:00:00').getDay()];const forecast=o??habit??null;return forecast&&s.tasks.some(t=>t.catalogKey==='training'&&t.date===date&&t.explicitTomorrow)?{...forecast,train:true}:forecast;}
function chooseRecipe(f,pool,loc,prior,inv){
 const score=r=>ingredientsFor(f,r,loc,inv).reduce((n,i)=>{const x=inv.get(i.product);const soon=x.lots.some(l=>l.storage!=='congelador'&&l.opened);return n+(x.quantity>=(i.max??1)?3:0)+(soon?2:0)-(x.status==='empty'?2:0);},0)+(r.id===prior?10:0);
 return pool.map(r=>({r,score:score(r)})).sort((a,b)=>b.score-a.score||a.r.id.localeCompare(b.r.id))[0].r;
}
// Forecast is persisted only by an explicit context/food change, never by rendering.
// The visible horizon is distinct from retained choices and actual records.
function horizon(s,f,now){const dates=new Map(),trip=travelDate(s,now);let home=null;for(let i=0;i<7;i++){const date=day(now,i),c=dayContext(s,f,date);if(!c||!locOK(c.location)||typeof c.train!=='boolean'||trip&&date>=trip&&i>0)break;if(home===null)home=c.location;if(c.location!==home)break;dates.set(date,c);}return dates;}
function archiveKey(plan,k,location){const root=k.split('|').slice(0,2).join('|')+'|'+location;let id=root,i=1;while(plan[id])id=root+'|'+i++;return id;}
export function replanFood(s,now){
 const f=foodData(s);if(!f?.recipes.length||f.block)return;
 const today=day(now),original={...f.plan}, next={},idx=mealIndex(f),dates=horizon(s,f,now),active=s.active?.foodBinding;
 const activeKeys=new Set(active?.ids??(active?.id?[active.id]:[]));
 // Keep the original preparation in its own home, even if a running batch
 // spans several rows and the context or travel changes before completion.
 for(const k of Object.keys(original)){
  const p=original[k],prep=idx.cooks.get(k);
  if(k.split('|').length!==2||idx.meals.has(k))continue;
  const actual=dayContext(s,f,p.date),current=dayContext(s,f,today);
  const mismatch=actual&&actual.location!==p.location||activeKeys.has(k)&&current&&current.location!==p.location;
  if(!mismatch||!prep&&!activeKeys.has(k))continue;
  const archive=archiveKey(original,k,p.location);original[archive]=p;delete original[k];
  if(prep){prep.meals=prep.meals.map(x=>x===k?archive:x);if(prep.mealItems?.[k]){prep.mealItems[archive]=prep.mealItems[k];delete prep.mealItems[k];}idx.cooks.delete(k);idx.cooks.set(archive,prep);}
  if(activeKeys.delete(k)){activeKeys.add(archive);if(active.id===k)active.id=archive;if(active.ids)active.ids=active.ids.map(x=>x===k?archive:x);}
 }
 for(const [k,p] of Object.entries(original))if(idx.meals.has(k)||idx.cooks.has(k)||p.date>=today&&(p.keep||p.outside||p.outsideOrigin==='manual')||activeKeys.has(k))next[k]=p;
 const last={},inventories=new Map();
 for(const [date,c] of dates){
  const type=c.train?'train':'rest';let inv=inventories.get(c.location);if(!inv){inv=inventory(f,c.location);inventories.set(c.location,inv);}
  for(const slot of SLOTS){
   const k=key(date,slot);let old=original[k];
   if(old&&old.location!==c.location&&!idx.meals.has(k)&&!activeKeys.has(k)){
    // A choice from the other home is retained, not applied to the new home.
    if(old.keep||old.outside||old.outsideOrigin==='manual')next[archiveKey({...original,...next},k,old.location)]=old;
    delete next[k];old=null;
   }
   if(!old){const saved=Object.entries(original).find(([id,p])=>id.startsWith(k+'|')&&p.location===c.location&&!idx.cooks.has(id)&&!idx.meals.has(id)&&!activeKeys.has(id)&&(p.keep||p.outside||p.outsideOrigin==='manual'));if(saved){old=saved[1];delete next[saved[0]];delete original[saved[0]];}}
   if(idx.meals.has(k)||idx.cooks.has(k)||old?.keep||old?.outside||activeKeys.has(k)){if(old)next[k]=old;continue;}
   const pool=f.recipes.filter(r=>r.slot===slot&&r.types.includes(type));if(!pool.length)continue;
   const weekDay=new Date(date+'T12:00:00').getDay();
   const outside=slot==='dinner'&&weekDay===f.freeDay&&!old;
   const r=old?.type===type&&old.location===c.location&&pool.find(r=>r.id===old.recipeId)||chooseRecipe(f,pool,c.location,last[type+slot],inv);
   const same=old?.recipeId===r.id&&old.location===c.location;
   next[k]={date,slot,location:c.location,type,recipeId:r.id,outside:old?.outside??outside,...(old?.outsideOrigin?{outsideOrigin:old.outsideOrigin}:!old?{outsideOrigin:'weekly'}:{}),items:same?old.items:ingredientsFor(f,r,c.location,inv)};last[type+slot]=r.id;
  }
 }
 f.plan=next;
}
export function foodPlan(s,now){const f=foodData(s);if(!f)return [];const dates=horizon(s,f,now),idx=mealIndex(f),today=day(now);return Object.entries(f.plan).filter(([id,p])=>id.split('|').length===2&&(dates.get(p.date)?.location===p.location||p.date===today&&idx.meals.has(id))).sort(([,a],[,b])=>a.date.localeCompare(b.date)||SLOTS.indexOf(a.slot)-SLOTS.indexOf(b.slot)).map(([id,p])=>({...p,id,recipe:recipe(f,p.recipeId),prepared:idx.cooks.has(id)&&!idx.meals.has(id),record:idx.meals.get(id)}));}
export function shoppingList(s,location,now,inv=null){
 const f=foodData(s);if(!f||!locOK(location))return [];inv??=inventory(f,location);const needs=new Map();
 const ensure=id=>{if(!needs.has(id))needs.set(id,{product:id,needed:0,review:false,dates:[]});return needs.get(id);};
 for(const row of foodPlan(s,now).filter(r=>r.location===location&&!r.outside&&!r.record&&!r.prepared)){
  for(const i of row.items??[]){const n=ensure(i.product);if(i.quantity==null)n.review=true;else n.needed+=i.quantity;n.dates.push(row.date);}
 }
 for(const [id,r] of Object.entries(f.rules[location]??{})){const n=ensure(id);n.minimum=r.minimum;const st=inv.get(id);if(r.frequency&&st.lastCheck&&now-st.lastCheck>=r.frequency*86400000)n.dueCheck=true;}
 // Learn observed repurchase intervals, without treating an estimate as missing stock.
 const buys=new Map();for(const e of f.events)if(e.kind==='buy'&&!e.void&&e.location===location){if(!buys.has(e.product))buys.set(e.product,[]);buys.get(e.product).push(e);}
 for(const [id,purchases] of buys){const dates=[...new Set(purchases.map(e=>day(e.at)))];if(dates.length>=3){
   const gaps=dates.slice(1).map((d,i)=>(atDay(d)-atDay(dates[i]))/86400000).filter(n=>n>0).sort((a,b)=>a-b);
   const elapsed=(now-atDay(dates.at(-1)))/86400000;if(gaps.length&&elapsed>=gaps[Math.floor(gaps.length/2)]&&inv.get(id).lastCheck<=purchases.at(-1).at)ensure(id).dueCheck=true;
 }}
 const manual=f.manual[location]??{};
 for(const id of Object.keys(manual))ensure(id);
 const out=[];
 for(const n of needs.values()){
  const p=product(f,n.product);if(!p)continue;const st=inv.get(p.id),remaining=Math.max(0,Math.max(n.needed,n.minimum??0)-st.quantity);
  const man=manual[p.id],q=Math.max(man?.quantity??0,remaining);
  const checkNeeded=(n.dueCheck|| (n.review&&st.status!=='available')||remaining>0&&!st.known)&&!man;
  if(q>0||checkNeeded)out.push({...n,...p,quantity:q||null,review:checkNeeded,manual:!!man,first:n.dates.sort()[0]??null});
 }
 return out.sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
}
export function basket(f,loc,now){return (f?.events??[]).filter(e=>e.kind==='buy'&&!e.void&&e.location===loc&&day(e.at)===day(now));}
export function reviewStock(f,loc,now,inv=inventory(f,loc)){
 return foodProducts(f).flatMap(p=>{const st=inv.get(p.id),due=st.lots.some(l=>l.storage!=='congelador'&&p.reviewDays!=null&&now-l.at>=Math.max(1,p.reviewDays-(l.opened?1:0))*86400000);return due?[p.name]:[];});
}
function mealRow(f,id){const p=f.plan[id];check(p,'La comida ya no está en la planificación.');return p;}
function setMeal(f,id,p,items,now,{outside=false,usePrepared=true}={}){
 const previous=doneMeal(f,id),prep=usePrepared?prepared(f,id):null;
 if(previous){previous.items=items;previous.outside=outside;previous.preparedFrom=prep?.id??null;previous.recipeId=p.recipeId;return previous;}
 return addEvent(f,{kind:'meal',location:p.location,meal:id,recipeId:p.recipeId,items,outside,preparedFrom:prep?.id??null},now);
}
// Explicit list edits start a new request. Purchase corrections replay only
// deductions belonging to that request (including out-of-order reversals).
function manualRequest(f,loc,id){return f.manualRequests?.[loc]?.[id];}
function newManualRequest(f,loc,id,q){f.manualRequests??={valladolid:{},mataro:{}};const r={token:eventId(f),quantity:q??0};f.manualRequests[loc][id]=r;return r;}
function updateManual(f,loc,id,r){const bought=f.events.reduce((sum,e)=>sum+(e.kind==='buy'&&!e.void&&e.location===loc&&e.product===id&&e.manualToken===r.token?e.quantity:0),0),q=Math.max(0,r.quantity-bought);if(q)f.manual[loc][id]={quantity:q};else delete f.manual[loc][id];}
function adoptManual(f,loc,id){
 const existing=manualRequest(f,loc,id);if(existing)return existing;
 const current=f.manual[loc][id]?.quantity??0,buys=f.events.filter(e=>e.kind==='buy'&&!e.void&&e.location===loc&&e.product===id),chain=[];
 // Only reconstruct an unambiguous consecutive legacy chain ending at the
 // current list value. A later manual edit must not be overwritten.
 let q=current;for(let i=buys.length-1;i>=0;i--){const e=buys[i];if(!e.manual||e.manualToken||(e.manualAfter?.quantity??0)!==q)break;chain.unshift(e);q=e.manual.quantity;}
 const r=newManualRequest(f,loc,id,chain.length?q:current);for(const e of chain)e.manualToken=r.token;return r;
}
export function foodAction(s,action,data,now){
 if(action.startsWith('foodBlock'))return blockAction(s,action,data,now);
 const before=foodData(s);if(!before)s.foodData=[createFood()];const f=foodData(s),loc=data.location;
 if(f.block&&!['foodImport','foodInit','foodFavorite'].includes(action))throw Error('Esta acción pertenece al sistema anterior.');
 if(action==='foodImport'){
  const pack=validatePack(data.pack);
  if(f.recipes.length){check(JSON.stringify(f.recipes)===JSON.stringify(pack.recipes),'Ya existe un recetario. No se sobrescribirá.');return s;}
  const existing=new Map(f.products.map(p=>[p.id,p]));for(const p of pack.products){const old=product(f,p.id);check(!old||old.unit===p.unit,'Unidad incompatible con producto existente.');existing.set(p.id,p);}
  f.products=[...existing.values()];f.recipes=pack.recipes;f.title=pack.title;f.notes=pack.notes;
 }else if(action==='foodInit'){}
 else if(action==='foodWeek'){check(Number.isInteger(data.weekday)&&data.weekday>=0&&data.weekday<=6&&locOK(loc)&&typeof data.train==='boolean');f.week[data.weekday]={location:loc,train:data.train};}
 else if(action==='foodOverride'){check(validDate(data.date)&&locOK(loc)&&typeof data.train==='boolean');f.overrides[data.date]={location:loc,train:data.train};}
 else if(action==='foodFreeDay'){check([5,6].includes(data.weekday));const oldDay=f.freeDay;f.freeDay=data.weekday;for(const [id,p] of Object.entries(f.plan)){const weekday=new Date(p.date+'T12:00:00').getDay();if(p.date>=day(now)&&p.slot==='dinner'&&!p.keep&&!doneMeal(f,id)&&!prepared(f,id)&&p.outsideOrigin!=='manual'&&(p.outsideOrigin==='weekly'||!p.outside&&weekday!==oldDay)){p.outside=weekday===data.weekday;p.outsideOrigin='weekly';}}}
 else if(action==='foodProduct'){const p=validateProduct(data.product);check(!product(f,p.id)&&!foodProducts(f).some(x=>norm(x.name)===norm(p.name)&&x.unit===p.unit),'Ya existe un producto con ese nombre y unidad.');f.products.push(p);}
 else if(action==='foodFavorite'){check(product(f,data.product));f.favorites=f.favorites.includes(data.product)?f.favorites.filter(x=>x!==data.product):[...f.favorites,data.product];}
 else if(action==='foodStock'||action==='foodManual'||action==='foodBuy'||action==='foodRule'||action==='foodMove'||action==='foodOpen'){
  check(locOK(loc)&&product(f,data.product));const p=product(f,data.product),id=p.id;
  if(action==='foodStock'){check(data.quantity===null||amount(data.quantity));addEvent(f,{kind:'stock',location:loc,product:id,quantity:data.quantity,storage:placeFor(p,data.storage),opened:!!data.opened},now);}
  if(action==='foodManual'){check(data.quantity===null||positive(data.quantity));updateManual(f,loc,id,newManualRequest(f,loc,id,data.quantity));}
  if(action==='foodBuy'){check(positive(data.quantity));const r=adoptManual(f,loc,id);const e=addEvent(f,{kind:'buy',location:loc,product:id,quantity:data.quantity,storage:placeFor(p,data.storage),manual:clone(f.manual[loc][id]??null),...(f.manual[loc][id]?{manualToken:r.token}:{})},now);updateManual(f,loc,id,r);e.manualAfter=clone(f.manual[loc][id]??null);}
  if(action==='foodRule'){check(amount(data.minimum)&&Number.isInteger(data.frequency)&&data.frequency>=0&&data.frequency<=365);f.rules[loc][id]={minimum:data.minimum,frequency:data.frequency};}
  if(action==='foodMove'){check(positive(data.quantity)&&STORES.includes(data.from)&&STORES.includes(data.storage)&&data.from!==data.storage&&inventory(f,loc).get(id).lots.filter(l=>l.storage===data.from).reduce((sum,l)=>sum+l.quantity,0)+1e-8>=data.quantity,'No hay esa cantidad en el almacenamiento indicado.');addEvent(f,{kind:'move',location:loc,product:id,quantity:data.quantity,from:data.from,storage:data.storage,opened:!!data.opened},now);}
  if(action==='foodOpen'){check(STORES.includes(data.storage));addEvent(f,{kind:'open',location:loc,product:id,storage:data.storage},now);}
 }else if(action==='foodUndoBuy'){
  const e=f.events.find(e=>e.id===data.id&&e.kind==='buy'&&!e.void);check(e,'La compra ya se ha deshecho.');const r=adoptManual(f,e.location,e.product);e.void=true;if(e.manualToken===r.token)updateManual(f,e.location,e.product,r);
 }else if(action==='foodPurchaseEdit'){
  const e=f.events.find(e=>e.id===data.id&&e.kind==='buy'&&!e.void);check(e&&positive(data.quantity));const r=adoptManual(f,e.location,e.product);e.quantity=data.quantity;if(e.manualToken===r.token)updateManual(f,e.location,e.product,r);
 }else if(action==='foodTransferPrepared'){
  const source=mealRow(f,data.from),target=mealRow(f,data.to),prep=prepared(f,data.from);
  check(prep&&!doneMeal(f,data.from)&&!prepared(f,data.to)&&!doneMeal(f,data.to)&&source.location===target.location&&source.recipeId===target.recipeId&&!target.outside,'No se puede asociar esta preparación a ese plato.');
  prep.meals=prep.meals.map(x=>x===data.from?data.to:x);prep.mealItems??={};prep.mealItems[data.to]=prep.mealItems[data.from]??source.items;delete prep.mealItems[data.from];target.items=source.items;
 }else if(action==='foodMealChoice'){
  const p=mealRow(f,data.id);check(!doneMeal(f,data.id)&&!prepared(f,data.id),'La preparación o registro ya existe.');if(data.recipeId){const r=recipe(f,data.recipeId);check(r?.slot===p.slot&&r.types.includes(p.type));p.recipeId=r.id;p.items=ingredientsFor(f,r,p.location);}
  if(typeof data.outside==='boolean'){p.outside=data.outside;p.outsideOrigin='manual';}if(typeof data.keep==='boolean')p.keep=data.keep;
  if(data.items){const r=recipe(f,p.recipeId),items=validateItems(f,data.items);check(items.length===r.ingredients.length&&items.every((i,j)=>{const a=r.ingredients[j];return a.options.includes(i.product)&&i.unit===a.unit&&(a.max==null?i.quantity===null:i.quantity!=null&&i.quantity<=(a.max)&&i.quantity>=(a.min??0));}),'Elige una alternativa y cantidad contemplada en la receta.');p.items=items;}
 }else if(action==='foodCook'){
  const ids=[...new Set(data.ids??[])];check(ids.length>0&&ids.length<=7);const rows=ids.map(id=>mealRow(f,id));check(rows.every((p,i)=>p.location===rows[0].location&&!p.outside&&!doneMeal(f,ids[i])&&!prepared(f,ids[i])));
  const items=validateItems(f,data.items??rows.flatMap(p=>p.items??[]));
  addEvent(f,{kind:'cook',location:rows[0].location,meals:ids,items,mealItems:Object.fromEntries(ids.map((id,i)=>[id,ids.length===1?items:rows[i].items]))},now);
 }else if(action==='foodMeal'){
  const p=mealRow(f,data.id),items=validateItems(f,data.items??p.items??[]);setMeal(f,data.id,p,items,now,{outside:!!data.outside,usePrepared:data.usePrepared!==false&&!data.outside});
 }else if(action==='foodExtraMeal'){
  check(locOK(loc)&&validDate(data.date)&&SLOTS.concat(['midmorning','snack','other']).includes(data.slot));const items=validateItems(f,data.items??[]);addEvent(f,{kind:'meal',location:loc,meal:'extra:'+eventId(f),date:data.date,slot:data.slot,items,outside:!!data.outside,note:String(data.note??'').slice(0,250)},now);
 }else if(action==='foodEditMeal'){
  const e=f.events.find(x=>x.id===data.id&&x.kind==='meal'&&!x.void);check(e);e.items=validateItems(f,data.items);e.outside=!!data.outside;e.note=String(data.note??'').slice(0,250);
  if(data.usePrepared===false)e.preparedFrom=null;
 }else if(action==='foodUndoMeal'||action==='foodUndoCook'){
  const e=f.events.find(x=>x.id===data.id&&x.kind===(action==='foodUndoCook'?'cook':'meal')&&!x.void);check(e);check(e.kind!=='cook'||!f.events.some(x=>x.preparedFrom===e.id&&!x.void),'Corrige primero las comidas que utilizaron esta preparación.');e.void=true;
 }else throw Error('Acción de alimentación desconocida.');
 replanFood(s,now);return s;
}
export function foodTask(s,t,now){
 const f=foodData(s);if(!f||!t)return null;
 if(f.block)return blockTask(s,t,now);
 if(t.foodAction)return t.foodAction;if(!f.recipes.length)return null;
 const k=t.catalogKey,slot=k==='prep-breakfast'?'breakfast':k?.startsWith('prep-lunch:')?'lunch':k?.startsWith('prep-dinner:')?'dinner':SLOTS.includes(k)?k:null;
 if(!slot)return null;const id=key(t.date??day(now),slot),p=f.plan[id];if(!p||s.contexts?.[p.date]?.location&&s.contexts[p.date].location!==p.location)return null;
 return {kind:k?.startsWith('prep-')?'cook':'meal',id,location:p.location};
}
export function foodTaskAllowed(s,t,now){const f=foodData(s);if(f?.block)return blockAllowed(s,t,now);if(!f?.recipes.length)return true;const a=foodTask(s,t,now);if(a?.kind==='cook'){const p=f.plan[a.id];return !!p&&!p.outside&&!prepared(f,a.id)&&!doneMeal(f,a.id);}if(a?.kind==='meal')return !doneMeal(f,a.id);if(a?.kind==='batch'){const eligible=new Set(foodPlan(s,now).filter(p=>p.location===a.location&&!p.outside&&!p.record&&!p.prepared).map(p=>p.id));return a.ids.every(id=>eligible.has(id));}return true;}
export function completeFoodTask(s,binding,now,sourcePlan={}){
 const f=foodData(s);if(!f||!binding)return;if(f.block){blockComplete(s,binding,now);return;}
 const resolve=id=>{const p=sourcePlan[id]??f.plan[id];if(!p||p.location!==binding.location)return null;if(f.plan[id]?.location===p.location){if(!doneMeal(f,id)&&!prepared(f,id))f.plan[id]=clone(p);return id;}
  if(!f.plan[id]){f.plan[id]=clone(p);return id;}const archive=archiveKey(f.plan,id,p.location);f.plan[archive]=clone(p);return archive;};
 if(binding.id){const id=resolve(binding.id);if(!id)return;binding={...binding,id};}
 if(binding.ids)binding={...binding,ids:binding.ids.map(resolve).filter(Boolean)};
 if(binding.kind==='meal'){const p=f.plan[binding.id];if(p&&!doneMeal(f,binding.id))setMeal(f,binding.id,p,p.outside?[]:p.items??[],now,{outside:p.outside});}
 if(binding.kind==='cook'){const p=f.plan[binding.id];if(p&&!p.outside&&!prepared(f,binding.id)&&!doneMeal(f,binding.id))addEvent(f,{kind:'cook',location:p.location,meals:[binding.id],items:p.items??[],mealItems:{[binding.id]:p.items??[]}},now);}
 if(binding.kind==='batch'){const ids=binding.ids.filter(id=>f.plan[id]&&!prepared(f,id)&&!doneMeal(f,id)&&!f.plan[id].outside);if(ids.length)addEvent(f,{kind:'cook',location:binding.location,meals:ids,items:ids.flatMap(id=>f.plan[id].items??[]),mealItems:Object.fromEntries(ids.map(id=>[id,f.plan[id].items??[]]))},now);}
 if(binding.kind==='thaw'){for(const i of binding.items){const st=inventory(f,binding.location).get(i.product);if(st.lots.filter(l=>l.storage==='congelador').reduce((n,l)=>n+l.quantity,0)+1e-8>=i.quantity)addEvent(f,{kind:'move',location:binding.location,product:i.product,quantity:i.quantity,from:'congelador',storage:'nevera',opened:false},now);}}
 replanFood(s,now);
}
// Recipe minutes are preparation only. The five daily meals own their time.
export function mealPreparationMinutes(s,t,now){
 const defaults={breakfast:10,midmorning:5,lunch:30,snack:5,dinner:20};
 if(!(t.catalogKey in defaults))return 0;
 const a=foodTask(s,t,now),f=foodData(s),row=a?.row??(a?.id&&f?.plan[a.id]);
 return recipe(f,row?.recipeId)?.minutes??defaults[t.catalogKey];
}
export function foodTaskName(s,t,now){const a=foodTask(s,t,now),f=foodData(s),p=a?.block?a.row:a?.id&&f.plan[a.id];if(!p)return t.name;return p.outside?'Comida fuera del menú':recipe(f,p.recipeId)?.name??t.name;}
export function refreshFoodState(state,now){
 const old=foodData(state);if(!old)return state;if(old.block)return refreshBlock(state,now);
 const s=clone(state),f=foodData(s),c=s.contexts?.[day(now)],date=day(now);
 replanFood(s,now);
 // Manage only our own suggested tasks; explicitly edited/active tasks remain intact.
 const offers=[];
 if(c&&locOK(c.location)&&!s.closed?.[date]){
  const inv=inventory(f,c.location),list=shoppingList(s,c.location,now,inv).filter(x=>!x.review&&x.quantity>0);
  if(list.length>=3||list.some(x=>x.first===date||x.first===day(now,1))){
   offers.push({catalogKey:'shopping:'+c.location,name:'Comprar y guardar la compra',seconds:40*60,location:c.location,foodAction:{kind:'shop',location:c.location}});
  }
  const plan=foodPlan(s,now).filter(p=>p.location===c.location&&!p.prepared&&!p.record&&!p.outside);
  const pairs=plan.filter(p=>p.recipe?.batch&&p.date===date);
  for(const p of pairs){const next=plan.find(x=>x.date===day(now,1)&&x.recipeId===p.recipeId);if(!next)continue;
   const items=[...p.items,...next.items],totals=new Map();
   for(const i of items)if(i.quantity!=null)totals.set(i.product,(totals.get(i.product)||0)+i.quantity);
   if([...totals].every(([id,q])=>inv.get(id).quantity>=q)){offers.push({catalogKey:'batch-cook',name:'Preparar dos raciones',seconds:40*60,location:c.location,foodAction:{kind:'batch',location:c.location,ids:[p.id,next.id]}});break;}
  }
  const thaw=new Map(),totals=new Map();
  for(const p of plan.filter(p=>p.date===day(now,1)))for(const i of p.items)if(i.quantity!=null)totals.set(i.product,(totals.get(i.product)||0)+i.quantity);
  // Reserve any remaining fresh stock for today's pending meals first.
  const todayNeeds=new Map();for(const p of plan.filter(p=>p.date===date))for(const i of p.items)if(i.quantity!=null)todayNeeds.set(i.product,(todayNeeds.get(i.product)||0)+i.quantity);
  for(const [product,quantity] of totals){const st=inv.get(product),fresh=Math.max(0,st.lots.filter(l=>l.storage!=='congelador').reduce((n,l)=>n+l.quantity,0)-(todayNeeds.get(product)||0)),frozen=st.lots.filter(l=>l.storage==='congelador').reduce((n,l)=>n+l.quantity,0),need=Math.min(frozen,Math.max(0,quantity-fresh));if(need>0)thaw.set(product,need);}
  if(thaw.size)offers.push({catalogKey:'food-thaw',name:'Revisar alimentos congelados para mañana',seconds:5*60,location:c.location,ready:new Date(now).setHours(18,0,0,0),foodAction:{kind:'thaw',location:c.location,items:[...thaw].map(([product,quantity])=>({product,quantity}))}});
 }
 const desired=new Map(offers.map(t=>[t.catalogKey,t]));
 s.tasks=s.tasks.filter(t=>!t.foodGenerated||t.id===s.active?.id||t.customDuration||t.deferred||t.explicitTomorrow||desired.has(t.catalogKey)&&t.date===date);
 for(const offer of offers){
  if(s.excluded.includes('catalog:'+offer.catalogKey)||s.history.some(h=>h.catalogKey===offer.catalogKey&&day(h.at)===date&&h.status==='cancelled'))continue;
  const existing=s.tasks.find(t=>t.catalogKey===offer.catalogKey);
  if(existing){if(offer.foodAction.kind==='shop'&&existing.id!==s.active?.id&&!existing.foodAction)existing.foodAction=offer.foodAction;if(existing.foodGenerated&&existing.id!==s.active?.id&&!existing.customDuration&&!existing.deferred)Object.assign(existing,{foodAction:offer.foodAction});continue;}
  s.tasks.push({...offer,id:s.nextId++,date,ready:Math.max(now,offer.ready??now),foodGenerated:true});
 }
 return JSON.stringify(s)===JSON.stringify(state)?state:s;
}


// Block menus: additive snapshot inside the existing atomic foodData field.
// Legacy plan/ledger remain untouched for recovery; no inventory is read here.
export const blockData=f=>f?.block??null;
export const foodEvents=f=>f?.block?.events??f?.events??[];
const blockActive=(b,date)=>!!b?.menu&&date>=b.menu.start&&date<=b.menu.end;
const blockSlot=k=>k==='prep-breakfast'?'breakfast':k?.startsWith('prep-lunch:')?'lunch':k?.startsWith('prep-dinner:')?'dinner':SLOTS.includes(k)?k:null;
const blockPrep=k=>k?.startsWith('prep-');
const emptyLists=()=>({valladolid:[],mataro:[]});
function enableBlock(f){if(!f.block)f.block={version:1,next:1,menu:null,lists:emptyLists(),events:[],outside:{},portions:{}};return f.block;}
export function blockOptions(f){
 const out={train:{},rest:{}},used=new Set();
 for(const type of ['train','rest'])for(const slot of SLOTS){
  const pool=(f?.recipes??[]).filter(r=>r.slot===slot&&r.types.includes(type));
  if(!pool.length)continue;
  const score=r=>r.ingredients.reduce((n,i)=>n+(i.options.some(x=>used.has(x))?1:0),0);
  const recent=new Set(Object.values(f?.block?.menu?.choices?.[type]??{}).map(x=>x.recipeId));
  out[type][slot]=pool.map((r,index)=>({r,index,score:score(r)-(recent.has(r.id)?0.1:0)})).sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,3).map(x=>x.r);
  for(const i of out[type][slot][0].ingredients)used.add(i.options.find(x=>used.has(x))??i.options[0]);
 }
 return out;
}
function blockSelection(f,choices){
 const out={train:{},rest:{}},used=new Set();
 for(const type of ['train','rest'])for(const slot of SLOTS){
  const pool=f.recipes.filter(r=>r.slot===slot&&r.types.includes(type));
  if(!pool.length)continue;
  const r=pool.find(r=>r.id===choices?.[type]?.[slot]);check(r,'Elige una receta del recetario para cada comida disponible.');
  const items=r.ingredients.map(i=>{const id=i.options.find(x=>used.has(x))??i.options[0];used.add(id);return {product:id,unit:i.unit,quantity:i.max,label:i.label,min:i.min,max:i.max};});
  out[type][slot]={recipeId:r.id,items};
 }
 return out;
}
export function blockRows(s,now){return memo(s,'block-rows|'+day(now),()=>blockRowsUncached(s,now));}
function blockRowsUncached(s,now){
 const f=foodData(s),b=blockData(f),m=b?.menu;if(!m)return [];
 const rows=[],records=new Map(b.events.filter(e=>e.kind==='meal'&&!e.void).map(e=>[e.meal,e])),historical=new Set(s.history.filter(h=>SLOTS.includes(h.catalogKey)&&h.status==='done').map(h=>day(h.at)+'|'+h.catalogKey));
 for(const date of Object.keys(m.days)){
  const actual=s.contexts?.[date],type=(actual?.train??m.days[date])?'train':'rest',location=actual?.location??m.location;
  for(const slot of SLOTS){
   const id=m.id+'|'+date+'|'+slot,record=records.get(id);
   const p=record?.row??m.choices[type][slot];if(!p)continue;
   const already=record??(historical.has(date+'|'+slot)?{historical:true}:undefined);
   rows.push({...p,id,date,slot,type:record?.row?.type??type,location:record?.location??location,outside:!!(record?.outside??b.outside[id]),record:already});
  }
 }
 return rows;
}
function availablePrep(b,location,recipeId){
 const used=new Map();
 for(const e of b.events)if(!e.void&&e.location===location&&e.recipeId===recipeId&&e.preparedFrom)used.set(e.preparedFrom,(used.get(e.preparedFrom)??0)+e.quantity);
 return b.events.filter(e=>!e.void&&e.kind==='cook'&&e.location===location&&e.recipeId===recipeId).map(e=>({id:e.id,quantity:Math.max(0,e.quantity-(used.get(e.id)??0))})).filter(e=>e.quantity>0);
}
function countReady(b,location,recipeId){return availablePrep(b,location,recipeId).reduce((n,e)=>n+e.quantity,0);}
export function blockReady(f,location,recipeId){return blockData(f)?countReady(f.block,location,recipeId):0;}
export function blockList(f,location){return (blockData(f)?.lists?.[location]??[]).map(x=>({...x,productInfo:product(f,x.product),remaining:x.needed==null?null:Math.max(0,x.needed-(x.have??0))}));}
function blockEvent(b,e,now){const row={...e,id:'b'+b.next++,at:now};b.events.push(row);return row;}
function blockGenerate(f,b,data,now){
 check(f.recipes.length,'Necesitas un recetario.');
 check(!b.menu||day(now)>b.menu.end,'Aún tienes un menú vigente.');
 check(validDate(data.start)&&data.start>=day(now)&&[3,4].includes(data.length)&&locOK(data.location)&&Number.isInteger(data.servings)&&data.servings>0&&data.servings<=20);
 const dates=Array.from({length:data.length},(_,i)=>day(atDay(data.start),i));check(dates.every(d=>typeof data.days?.[d]==='boolean'),'Indica los días de entrenamiento.');
 const choices=blockSelection(f,data.choices),m={id:'m'+b.next++,start:data.start,end:dates.at(-1),location:data.location,servings:data.servings,days:Object.fromEntries(dates.map(d=>[d,data.days[d]])),choices};
 const totals=new Map();
 for(const d of dates)for(const p of Object.values(choices[m.days[d]?'train':'rest']))for(const i of p.items){
  const prev=totals.get(i.product);totals.set(i.product,i.quantity==null||prev===null?null:(prev??0)+i.quantity*m.servings);
 }
 // Carry outstanding manually added products, not obsolete menu calculations.
 const list=b.lists[m.location].filter(x=>x.manual&&x.status==='pending').map(x=>({...x,needed:x.manualQuantity??null,have:0}));
 for(const [id,q] of totals){
  const existing=list.find(x=>x.product===id);
  if(existing){existing.needed=q==null||existing.needed==null?null:Math.max(q,existing.needed);}
  else list.push({product:id,needed:q,status:'pending'});
 }
 b.lists[m.location]=list;b.menu=m;
}
function blockAction(s,action,data,now){
 if(!foodData(s))s.foodData=[createFood()];
 const f=foodData(s),b=enableBlock(f),loc=data.location;
 if(action==='foodBlockInit')return s;
 if(action==='foodBlockImport')return foodAction(s,'foodImport',data,now);
 if(action==='foodBlockGenerate')blockGenerate(f,b,data,now);
 else if(action==='foodBlockAdd'){
  check(locOK(loc));let id=data.product;
  if(!id){const name=String(data.name??'').trim();check(text(name,100));const existing=foodProducts(f).find(p=>norm(p.name)===norm(name));if(existing)id=existing.id;else{do{id='custom-'+b.next++;}while(product(f,id));f.products.push(validateProduct({id,name,unit:data.unit??'u',category:'Otros',storage:'despensa'}));}}
  check(product(f,id)&& (data.quantity==null||positive(data.quantity)));const list=b.lists[loc];let row=list.find(x=>x.product===id);
  if(!row){row={product:id,needed:data.quantity??null,status:'pending'};list.push(row);}
  else if(row.status!=='pending'){row.status='pending';row.have=0;delete row.bought;row.needed=data.quantity??null;}
  else if(data.quantity!=null)row.needed=row.needed==null?data.quantity:Math.max(row.needed,data.quantity);
  row.manual=true;row.manualQuantity=data.quantity??null;
 }else if(action==='foodBlockMark'){
  check(locOK(loc));const row=b.lists[loc].find(x=>x.product===data.product);check(row);
  check(['pending','have','partial','bought'].includes(data.status));check(data.quantity==null||positive(data.quantity));
  if(data.status==='partial'){check(row.needed!=null&&data.quantity!=null,'Indica una cantidad que ya tienes.');row.have=data.quantity;row.status=data.quantity>=row.needed?'have':'pending';delete row.bought;}
  else{const previous=row.status;row.status=data.status;if(data.status==='pending'){if(previous!=='bought')row.have=0;delete row.bought;}if(data.status==='have'){delete row.bought;}if(data.status==='bought')row.bought=data.quantity??null;}
 }else if(action==='foodBlockOutside'){
  const row=blockRows(s,now).find(r=>r.id===data.id);check(row&&!row.record&&!s.active?.foodBinding?.id?.includes(row.id));b.outside[row.id]=!!data.outside;
 }else if(action==='foodBlockPortions'){
  const row=blockRows(s,now).find(r=>r.id===data.id);check(row&&!row.record&&Number.isInteger(data.quantity)&&data.quantity>=1&&data.quantity<=20);b.portions[row.id]=data.quantity;
 }else if(action==='foodBlockDiscard'){
  const row=blockRows(s,now).find(r=>r.id===data.id);check(row&&locOK(row.location));
  for(const p of availablePrep(b,row.location,row.recipeId))blockEvent(b,{kind:'discard',location:row.location,recipeId:row.recipeId,quantity:p.quantity,preparedFrom:p.id},now);
 }else if(action==='foodBlockCook'){
  const row=blockRows(s,now).find(r=>r.id===data.id);check(row&&locOK(row.location)&&!row.record&&!row.outside&&Number.isInteger(data.quantity)&&data.quantity>=1&&data.quantity<=20);
  blockEvent(b,{kind:'cook',location:row.location,recipeId:row.recipeId,quantity:data.quantity,meals:[row.id]},now);
 }else throw Error('Acción de menú desconocida.');
 return s;
}
function blockTask(s,t,now){
 const f=foodData(s),b=blockData(f);if(!t||!b)return null;
 if(t.foodAction?.kind==='shop')return t.foodAction;
 const slot=blockSlot(t.catalogKey);if(!slot)return null;
 const row=blockRows(s,now).find(x=>x.date===(t.date??day(now))&&x.slot===slot);
 if(!row||!locOK(row.location))return null;
 return {kind:blockPrep(t.catalogKey)?'cook':'meal',id:row.id,location:row.location,row:clone(row),quantity:b.portions[row.id]??(blockPrep(t.catalogKey)&&recipe(f,row.recipeId)?.batch?Math.min(20,blockRows(s,now).filter(r=>r.date>=row.date&&r.recipeId===row.recipeId&&r.location===row.location&&!r.outside&&!r.record).length*b.menu.servings):b.menu.servings),block:true};
}
function blockAllowed(s,t,now){
 const b=blockData(foodData(s)),a=blockTask(s,t,now);
 if(t.foodAction&&!a)return false;
 if(blockPrep(t.catalogKey)&&blockActive(b,t.date??day(now))){
  if(!a||a.row.outside||a.row.record)return false;
  return countReady(b,a.location,a.row.recipeId)<b.menu.servings;
 }
 if(a?.kind==='meal')return !a.row.record;
 return true;
}
function blockComplete(s,a,now){
 const f=foodData(s),b=blockData(f);if(!a?.block||!b)return;
 const row=a.row;if(!row||!locOK(a.location))return;
 if(a.kind==='cook'){
  if(!row.outside)blockEvent(b,{kind:'cook',location:a.location,recipeId:row.recipeId,quantity:a.quantity,meals:[row.id]},now);
 }else if(a.kind==='meal'&&!b.events.some(e=>!e.void&&e.kind==='meal'&&e.meal===row.id)){
  const prep=!row.outside&&availablePrep(b,a.location,row.recipeId)[0];
  blockEvent(b,{kind:'meal',location:a.location,recipeId:row.recipeId,meal:row.id,row:{...row,record:undefined},quantity:1,outside:!!row.outside,preparedFrom:prep?prep.id:null},now);
 }
}
function refreshBlock(state,now){
 const f=foodData(state),b=f.block,date=day(now),loc=state.contexts?.[date]?.location;
 const need=locOK(loc)&&!state.closed?.[date]&&b.lists[loc].some(x=>x.status==='pending');
 const key='shopping:'+loc;
 const keep=t=>t.id===state.active?.id||t.customDuration||t.deferred||t.explicitTomorrow||!t.foodGenerated||need&&t.catalogKey===key&&t.date===date;
 const tasks=state.tasks.filter(keep),existing=tasks.find(t=>t.catalogKey===key);
 const allowed=need&&!state.excluded.includes('catalog:'+key)&&!state.history.some(h=>h.catalogKey===key&&day(h.at)===date&&['cancelled','done'].includes(h.status));
 const retired=tasks.filter(t=>['food-stock','shopping-list','food-thaw','batch-cook'].includes(t.catalogKey)&&t.id!==state.active?.id&&!t.customDuration&&!t.deferred&&!t.explicitTomorrow);
 if(!retired.length&&tasks.length===state.tasks.length&&(!allowed||existing?.foodAction?.kind==='shop'))return state;
 const s=clone(state);s.tasks=tasks.filter(t=>!retired.includes(t)).map(clone);
 if(allowed){const old=s.tasks.find(t=>t.catalogKey===key);if(old&&old.id!==s.active?.id)old.foodAction={kind:'shop',location:loc};else if(!old)s.tasks.push({catalogKey:key,name:'Hacer la compra',seconds:40*60,location:loc,foodAction:{kind:'shop',location:loc},foodGenerated:true,id:s.nextId++,date,ready:now});}
 return s;
}
