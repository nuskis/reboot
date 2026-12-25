// Catálogo genérico: sin nombres, datos personales ni información de otras aplicaciones.
const general = [
  ['work','Trabajar',50,1,'work'], ['training','Entrenamiento de fuerza',90,1,'train'],
  ['walk','Caminar',25,1], ['care','Arreglarse y cuidado personal',20,1],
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
CATALOG.push(...MEALS,{key:'shower',name:'Ducharse',minutes:15,interval:1},{key:'sleep',name:'Acostarse',minutes:5,interval:1,onDemand:true},
  ...HOMES.map(location=>({key:'hang:'+location,name:'Tender o secar la ropa',minutes:10,interval:1,location,after:'laundry:'+location,gap:60,dependent:true})),
  ...HOMES.flatMap(location=>['lunch','dinner'].map(meal=>({key:'prep-'+meal+':'+location,name:meal==='lunch'?'Preparar la comida':'Preparar la cena',minutes:25,interval:1,location,prepFor:meal}))));
export const definition=key=>CATALOG.find(x=>x.key===key);
export function area(t){
  const k=t.catalogKey?.split(':')[0];
  if(t.fixedStart!=null)return 'plan';
  if(t.location)return 'home';
  if(MEALS.some(x=>x.key===k)||['care','shower','sleep','rest'].includes(k))return 'care';
  if(k==='work')return 'work';
  if(['training','pole','walk'].includes(k))return 'sport';
  if(['english','catalan','ai','coding','history'].includes(k))return 'learning';
  if(['finance','meal'].includes(k))return 'management';
  return 'leisure';
}
