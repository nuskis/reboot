// Catálogo genérico: sin nombres, datos personales ni información de otras aplicaciones.
const general = [
  ['work','Trabajar',50,1,'work'], ['training','Entrenamiento de fuerza',90,1,'train'],
  ['walk','Caminar',25,1], ['care','Arreglarse',20,1],
  ['reading','Leer',25,1], ['english','Practicar inglés',30,1],
  ['catalan','Practicar catalán',20,2], ['meal','Planificar comidas',15,3],
  ['finance','Revisar finanzas',20,7], ['ai','Aprender IA aplicada',30,4],
  ['coding','Desarrollar aplicaciones',30,7], ['history','Aprender historia y cultura',30,7],
  ['pole','Practicar pole dance',60,3,'train'], ['friends','Contactar con amistades',15,7],
  ['solo','Tiempo a solas',30,2], ['rest','Descansar',15,1],
  ['leisure','Dedicar tiempo a una afición',40,2], ['culture','Plan cultural o paseo',60,7]
];
const home = [
  ['bed','Hacer la cama',5,1], ['air','Ventilar',5,1], ['tidy','Recoger y ordenar',15,1],
  ['kitchen','Limpiar la cocina',15,1], ['dishes','Recoger los platos',10,1],
  ['laundry','Poner una lavadora',15,3], ['clothes','Recoger y guardar ropa',15,3],
  ['trash','Sacar la basura',10,3], ['bath','Limpiar el baño',25,7],
  ['floor','Limpiar los suelos',25,7], ['dust','Quitar el polvo',20,7],
  ['linen','Cambiar sábanas y toallas',25,7], ['plants','Revisar las plantas',15,4],
  ['shopping','Comprar alimentos y básicos',40,3], ['cook','Cocinar',40,2]
];
export const HOMES=['valladolid','mataro'];
export const LOCATIONS={valladolid:'Valladolid',mataro:'Mataró',other:'Otra ubicación'};
// Recreational options are portable unless their materials/space are tied to a home.
const hobbies=[
 ['music','Escuchar música',15,0,true],['series','Ver una serie o película',35,0,false],
 ['games','Jugar a videojuegos',30,1,false],['puzzle','Hacer un puzle',30,1,false,['valladolid']],
 ['miniatures','Montar o pintar miniaturas',35,2,false,['valladolid']],
 ['decor','Explorar ideas de decoración',20,1,false,['valladolid']],
 ['plant-hobby','Disfrutar de las plantas',20,1,false,['valladolid','mataro']],
 ['museum','Visitar un museo o exposición',60,2,false,['valladolid','mataro']]
];
export const CATALOG = [
  ...general.map(([key,name,minutes,interval,requires])=>({key,name,minutes,interval,requires,...(['solo','leisure','culture'].includes(key)?{legacy:true,onDemand:true}:{}),...(key==='reading'?{hobby:true}:key==='pole'?{onDemand:true}:{})})),
  ...hobbies.map(([key,name,minutes,effort,nightAllowed,locations])=>({key,name,minutes,interval:1,hobby:true,effort,nightAllowed,locations,hours:key==='museum'?[600,1140]:key==='plant-hobby'?[480,1200]:nightAllowed?[420,1440]:[420,1320]})),
  ...HOMES.flatMap(location=>home.map(([key,name,minutes,interval])=>({key:key+':'+location,name,minutes,interval,location})))
];

// Las franjas son referencias editables por aprendizaje, no prescripciones.
export const MEALS=[
  {key:'breakfast',name:'Desayunar',minutes:20,interval:1,window:[420,600],main:true},
  {key:'midmorning',name:'Almorzar',minutes:15,interval:1,window:[630,750],after:'breakfast',gap:90},
  {key:'lunch',name:'Comer',minutes:30,interval:1,window:[780,930],main:true,after:'breakfast',gap:120},
  {key:'snack',name:'Merendar',minutes:15,interval:1,window:[990,1110],after:'lunch',gap:90},
  {key:'dinner',name:'Cenar',minutes:30,interval:1,window:[1170,1320],main:true,after:'lunch',gap:120}
];
// Independent routine steps are generated only for a compatible day.
export const GYM_KEYS=['gym-prepare','prebreakfast','gym-out','training','gym-back','shower','care','breakfast','gym-late-shower','gym-late-care'];
export const POLE_KEYS=['pole-prepare','pole-out','pole-back','pole-shower'];
CATALOG.push(
 {key:'morning-wash',name:'Aseo básico al despertar',minutes:5,interval:1},
 {key:'gym-prepare',name:'Prepararme para el gimnasio',minutes:10,interval:1,requires:'train'},
 {key:'prebreakfast',name:'Desayuno ligero antes de entrenar',minutes:10,interval:1,requires:'train',window:[360,660]},
 {key:'gym-out',name:'Ir al gimnasio',minutes:15,interval:1,requires:'train'},
 {key:'gym-back',name:'Volver del gimnasio',minutes:15,interval:1,requires:'train'},
 {key:'gym-late-shower',name:'Ducha después de entrenar',minutes:15,interval:1,requires:'train'},
 {key:'gym-late-care',name:'Arreglarme después de entrenar',minutes:20,interval:1,requires:'train'},
 {key:'pole-prepare',name:'Prepararme para pole (sin cremas corporales)',minutes:10,interval:1,onDemand:true},
 {key:'pole-out',name:'Ir a pole dance',minutes:30,interval:1,onDemand:true},
 {key:'pole-back',name:'Volver de pole dance',minutes:30,interval:1,onDemand:true},
 {key:'pole-shower',name:'Ducha y cambio después de pole',minutes:15,interval:1,onDemand:true},
 {key:'prep-breakfast',name:'Preparar el desayuno',minutes:5,interval:1,onDemand:true},
 ...MEALS,{key:'shower',name:'Ducharse',minutes:15,interval:1},{key:'sleep',name:'Acostarse',minutes:5,interval:1,onDemand:true},{key:'nightcare',name:'Cuidado personal nocturno',minutes:15,interval:1},
  ...HOMES.map(location=>({key:'hang:'+location,name:'Tender o secar la ropa',minutes:10,interval:1,location,after:'laundry:'+location,gap:60,dependent:true})),
  ...HOMES.map(location=>({key:'collect-laundry:'+location,name:'Comprobar, recoger y guardar la colada',minutes:15,interval:1,location,after:'hang:'+location,gap:1440,dependent:true})),
  ...HOMES.flatMap(location=>['lunch','dinner'].map(meal=>({key:'prep-'+meal+':'+location,name:meal==='lunch'?'Preparar la comida':'Preparar la cena',minutes:25,interval:1,location,prepFor:meal}))));
// Local-time proposal windows. Broad ranges, not fixed appointments. Meal and
// bedtime-relative ranges are calculated in the planner instead.
const WINDOWS={
 work:[480,1140],training:[420,1140],'morning-wash':[360,780],'gym-prepare':[360,1140],'gym-out':[360,1140],'gym-back':[420,1260],'gym-late-shower':[420,1320],'gym-late-care':[420,1320],'pole-prepare':[360,1320],'pole-out':[360,1320],'pole-back':[360,1440],'pole-shower':[360,1440],'prep-breakfast':[360,660],walk:[420,1260],care:[390,780],
 reading:[360,1440],english:[480,1260],catalan:[480,1260],meal:[480,1260],
 finance:[480,1200],ai:[480,1260],coding:[480,1260],history:[480,1260],
 pole:[420,1200],friends:[540,1320],solo:[360,1440],rest:[360,1440],
 leisure:[360,1440],culture:[540,1200],
 bed:[360,780],air:[360,780],tidy:[480,1260],kitchen:[480,1320],
 dishes:[420,1380],laundry:[540,1200],clothes:[480,1260],trash:[1020,1380],
 bath:[540,1200],floor:[540,1200],dust:[540,1200],linen:[480,1200],
 plants:[480,1260],shopping:[540,1260],cook:[480,1260],shower:[390,1380],
 hang:[480,1260],
 "collect-laundry":[480,1260]
};
// Policy for every catalog item: priority, effort, splitting and quiet-night eligibility.
// Household maintenance is a maximum, never a quota.
const POLICY={
 work:['required',2,true],training:['goal',3,false],walk:['goal',1,false],
 'morning-wash':['basic',0,false],'gym-prepare':['basic',1,false],prebreakfast:['basic',0,false],'gym-out':['basic',1,false],'gym-back':['basic',1,false],'gym-late-shower':['basic',1,false],'gym-late-care':['basic',1,false],'pole-prepare':['basic',1,false],'pole-out':['basic',1,false],'pole-back':['basic',1,false,true],'pole-shower':['basic',1,false,true],'prep-breakfast':['basic',1,false],care:['basic',1,false],shower:['basic',1,false],nightcare:['basic',1,false],
 sleep:['basic',0,false,true],rest:['basic',0,false,true],
 breakfast:['basic',0,false,true],midmorning:['basic',0,false,true],lunch:['basic',0,false,true],
 snack:['basic',0,false,true],dinner:['basic',0,false,true],
 reading:['personal',0,true,true],english:['goal',2,true],catalan:['goal',2,true],
 meal:['goal',1,true],finance:['goal',1,true],ai:['goal',2,true],coding:['goal',2,true],
 history:['goal',1,true],pole:['goal',3,false],friends:['personal',1,false],
 solo:['personal',0,true,true],leisure:['personal',0,true,true],culture:['personal',1,false],
 bed:['maintenance',1,false],air:['maintenance',1,false],tidy:['maintenance',1,true],
 kitchen:['maintenance',1,false],dishes:['maintenance',1,false],laundry:['maintenance',1,false],
 clothes:['maintenance',1,false],trash:['maintenance',1,false],bath:['maintenance',2,false],
 floor:['maintenance',2,false],dust:['maintenance',1,false],linen:['maintenance',2,false],
 plants:['maintenance',1,false],shopping:['maintenance',2,false],cook:['maintenance',2,false],
 hang:['dependency',1,false,true],'collect-laundry':['dependency',1,false],
 'prep-lunch':['basic',1,false,true],'prep-dinner':['basic',1,false,true]
};
for(const entry of CATALOG){
  const key=entry.key.split(':')[0];
  const [priority,effort,divisible,nightAllowed=false]=POLICY[key]??['personal',entry.effort,!['museum','miniatures'].includes(key),entry.nightAllowed];
  Object.assign(entry,{priority,effort,divisible,nightAllowed});
  if(WINDOWS[key])entry.hours=WINDOWS[key];
  else if(['nightcare','sleep'].includes(key))entry.beforeBed=key==='nightcare'?120:30;
  // Meals and meal preparation already have their own bounded flexible windows.
  if(['care','nightcare','shower','rest','morning-wash',...GYM_KEYS.filter(k=>k!=='training'&&k!=='breakfast'),...POLE_KEYS,'prep-breakfast'].includes(key))entry.dailyOnly=true;
}
export const intentional=t=>!!(t.partial||t.customDuration||t.explicitTomorrow||t.deferred);
export const definition=key=>CATALOG.find(x=>x.key===key);
// Lifecycle is separate from the scheduling priority: a useful habit is not a debt.
const flexibleGoals=new Set(['english','catalan','ai','coding','history','meal','finance','friends']);
export function kind(t){
  const d=definition(t.catalogKey??t.key);
  if(t.fixedStart!=null)return 'commitment';
  if(t.prepareFor)return 'preparation';
  if(!d)return 'obligation';
  if(d.priority==='dependency')return 'dependency';
  if(d.key==='work')return 'workday';
  if(d.priority==='maintenance')return 'maintenance';
  if(d.hobby||d.legacy)return 'hobby';
  if(flexibleGoals.has(d.key))return 'goal';
  return 'habit';
}
export function realPending(t){
  const k=kind(t);
  if(k==='preparation')return false;
  if(['commitment','obligation','dependency'].includes(k))return true;
  if(k==='workday')return !!t.explicitTomorrow;
  return intentional(t);
}

export function area(t){
  const k=t.catalogKey?.split(':')[0];
  if(t.fixedStart!=null)return 'plan';
  if(t.location)return 'home';
  if(MEALS.some(x=>x.key===k)||['care','nightcare','shower','sleep','rest'].includes(k))return 'care';
  if(k==='work')return 'work';
  if(['training','pole','walk'].includes(k))return 'sport';
  if(['english','catalan','ai','coding','history'].includes(k))return 'learning';
  if(['finance','meal'].includes(k))return 'management';
  return 'leisure';
}
