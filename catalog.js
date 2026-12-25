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
export const CATALOG = [
  ...general.map(([key,name,minutes,interval,requires])=>({key,name,minutes,interval,requires})),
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
CATALOG.push(...MEALS,{key:'shower',name:'Ducharse',minutes:15,interval:1},{key:'sleep',name:'Acostarse',minutes:5,interval:1,onDemand:true},{key:'nightcare',name:'Cuidado personal nocturno',minutes:15,interval:1},
  ...HOMES.map(location=>({key:'hang:'+location,name:'Tender o secar la ropa',minutes:10,interval:1,location,after:'laundry:'+location,gap:60,dependent:true})),
  ...HOMES.flatMap(location=>['lunch','dinner'].map(meal=>({key:'prep-'+meal+':'+location,name:meal==='lunch'?'Preparar la comida':'Preparar la cena',minutes:25,interval:1,location,prepFor:meal}))));
// Local-time proposal windows. Broad ranges, not fixed appointments. Meal and
// bedtime-relative ranges are calculated in the planner instead.
const WINDOWS={
 work:[480,1140],training:[420,1200],walk:[420,1260],care:[390,780],
 reading:[360,1440],english:[480,1260],catalan:[480,1260],meal:[480,1260],
 finance:[480,1200],ai:[480,1260],coding:[480,1260],history:[480,1260],
 pole:[420,1200],friends:[540,1320],solo:[360,1440],rest:[360,1440],
 leisure:[360,1440],culture:[540,1200],
 bed:[420,780],air:[420,780],tidy:[480,1260],kitchen:[480,1320],
 dishes:[420,1380],laundry:[540,1200],clothes:[480,1260],trash:[1020,1380],
 bath:[540,1200],floor:[540,1200],dust:[540,1200],linen:[480,1200],
 plants:[480,1260],shopping:[540,1260],cook:[480,1260],shower:[390,1380],
 hang:[480,1260]
};
for(const entry of CATALOG){
  const key=entry.key.split(':')[0];
  if(WINDOWS[key])entry.hours=WINDOWS[key];
  else if(['nightcare','sleep'].includes(key))entry.beforeBed=key==='nightcare'?120:30;
  // Meals and meal preparation already have their own bounded flexible windows.
  if(['care','nightcare','shower','rest'].includes(key))entry.dailyOnly=true;
}
export const definition=key=>CATALOG.find(x=>x.key===key);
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
