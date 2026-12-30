import {domesticEntries,HOME_ROOMS} from './home-catalog.js?v=0.14.5';
export {HOME_ROOMS};
// Catálogo genérico: sin nombres, datos personales ni información de otras aplicaciones.
const general = [
  ['work','Trabajar',50,1,'work'], ['training','Entrenamiento de fuerza',90,1,'train'],
  ['walk','Caminar',25,1], ['care','Arreglarse',20,1],
  ['reading','Leer',25,1], ['english','Practicar inglés',30,1],
  ['catalan','Practicar catalán',20,2], ['meal','Planificar comidas',15,3],
  ['finance','Revisión económica semanal',15,7], ['ai','Aprender IA aplicada',30,4],
  ['coding','Desarrollar aplicaciones',30,7], ['history','Aprender historia y cultura',30,7],
  ['pole','Practicar pole dance',60,3,'train'], ['friends','Contactar con amistades',15,7],
  ['solo','Tiempo a solas',30,2], ['rest','Descansar',15,1],
  ['leisure','Dedicar tiempo a una afición',40,2], ['culture','Plan cultural o paseo',60,7]
];
const home = [
  ['bed','Hacer la cama',5,1], ['air','Abrir ventanas para ventilar',1,1], ['tidy','Recoger y ordenar',15,1],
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
 ['music','Escuchar música',15,0,true],['series','Ver una serie',35,0,false],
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
export const POLE_KEYS=['pole-before-shower','pole-prepare','pole-out','pole-back','pole-after-care','pole-shower'];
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
  ...HOMES.map(location=>({key:'hang:'+location,name:'Tender la ropa',minutes:10,interval:1,location,after:'laundry:'+location,gap:60,dependent:true})),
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
// 0.3.8: selective, independent catalogue. Each row declares its own
// lifecycle, usable window, effort and optional prerequisite/resource.
const add=(key,name,minutes,interval,priority,hours,effort=1,extra={})=>
  CATALOG.push({key,name,minutes,interval,priority,hours,effort,divisible:false,nightAllowed:false,introduced:true,...extra});
const homeRows=[
 // room, key, label, duration, visits, effort, predecessor/group
 ['kitchen','counter','Recoger y limpiar encimera y fregadero',10,1,1,'kitchen'],
 ['kitchen','hob','Limpiar placa y salpicaduras',10,3,1,'kitchen'],
 ['kitchen','fridge','Revisar y limpiar frigorífico',20,21,2,'kitchen'],
 ['lounge','lounge-tidy','Ordenar el salón',10,2,1,'tidy'],
 ['lounge','lounge-dust','Quitar polvo del salón',15,7,1,'dust'],
 ['bedroom','bedroom-tidy','Recoger dormitorio',10,2,1,'tidy'],
 ['bedroom','bedroom-dust','Quitar polvo del dormitorio',10,7,1,'dust'],
 ['wardrobe','wardrobe-tidy','Ordenar ropa y vestidor',15,5,1,'tidy'],
 ['wardrobe','wardrobe-sort','Revisar una zona del armario',25,21,2,'tidy'],
 ['bathroom','sink','Limpiar lavabo y espejo',10,3,1,'bath'],
 ['bathroom','toilet','Limpiar inodoro',10,3,1,'bath'],
 ['bathroom','shower-clean','Limpiar ducha o bañera',20,7,2,'bath'],
 ['entrance','entrance-tidy','Recoger entrada y calzado',10,4,1,'tidy'],
 ['office','desk','Ordenar y limpiar escritorio',15,5,1,'tidy'],
 ['office','office-dust','Quitar polvo del despacho',10,7,1,'dust'],
 ['litter-room','litter-floor','Limpiar suelo alrededor de areneros',10,3,1,'floor'],
 ['whole','vacuum','Barrer o aspirar zonas necesarias',20,4,2,'floor'],
 ['whole','mop','Fregar suelos ya barridos o aspirados',15,7,2,'floor']
];
for(const [room,key,name,minutes,interval,effort,parent] of homeRows){
  add(key+':valladolid',name,minutes,interval,'maintenance',[540,1200],effort,
    {location:'valladolid',room,supersedes:parent+':valladolid',...(room==='litter-room'?{resource:'pets'}:{}),...(key==='mop'?{requiresRecent:'vacuum:valladolid',recentDays:1}:{})});
}
// Keep older broad identifiers and pending explicit choices; don't suggest them
// alongside the detailed Valladolid replacements.
for(const d of CATALOG)if(['tidy','kitchen','bath','floor','dust'].some(k=>d.key===k+':valladolid'))d.superseded=true;
for(const d of CATALOG)if(d.location==='mataro'&&['bed','linen','floor','dust','bath','plants','laundry'].includes(d.key.split(':')[0]))d.collaborationOnly=true;
for(const [key,name,minutes,interval,resource] of [
 ['hair-wash','Lavar el pelo durante la ducha',10,3,'shower'],['hair-mask','Aplicar mascarilla capilar',10,7,'shower'],
 ['body-care','Hidratar la piel',5,1,'shower'],['face-care','Cuidado facial específico (si hace falta)',5,1,'home'],
 ['exfoliate','Exfoliación corporal',10,14,'shower'],['feet','Cuidar los pies',15,14,'home'],
 ['manicure','Manicura',25,14,'home'],['pedicure','Pedicura',30,21,'home'],
 ['hair-removal','Depilación',20,14,'home'],['brows','Arreglar las cejas',10,14,'home'],
 ['hair-trim','Repasar flequillo o color (si hace falta)',30,30,'home'],['brushes','Limpiar brochas o cepillos',15,14,'home'],
 ['piercing-care','Revisar cuidado de piercings o tatuajes (si hace falta)',5,7,'home']
]){
  // Basic hygiene remains bundled into morning-wash, shower, care and nightcare.
  add(key,name,minutes,interval,'personal',[480,1200],1,{category:'selfcare',locations:['hair-wash','hair-mask'].includes(key)?HOMES:['valladolid'],onDemand:resource==='shower'||['face-care','hair-trim','piercing-care'].includes(key),careType:'periodic'});
}
Object.assign(CATALOG.find(d=>d.key==='exfoliate'),{onDemand:false});
Object.assign(CATALOG.find(d=>d.key==='hair-mask'),{priority:'basic',hours:[390,1320],careType:'hair'});
for(const [key,name,minutes,interval,hours] of [
 ['pet-dry','Poner comida seca a los animales',5,1,[510,600]],['pet-wet-mid','Dar comida húmeda a los animales',5,1,[810,900]],
 ['pet-wet-night','Dar comida húmeda a los animales (noche)',5,1,[1230,1320]],
 ['pet-water','Renovar agua de los animales',5,1,[420,1200]],['pet-litter','Revisar y limpiar areneros',10,1,[480,1200]],
 ['pet-textiles','Revisar camas y mantas para la próxima colada',15,14,[540,1140]],['pet-stock','Revisar existencias de alimento y arena',10,7,[540,1200]]
])for(const location of HOMES)add(key+':'+location,name,minutes,interval,'basic',hours,1,{location,category:'pets',resource:'pets',dailyOnly:interval===1,nightAllowed:key==='pet-wet-night'});
for(const [key,name,minutes,interval,effort,locations,resource,explore] of [
 ['film','Ver una película',110,3,0,null,'screen',false],
 ['photo','Hacer fotografía',25,4,1,null,null,false],
 ['style','Explorar estilo y combinaciones de ropa',25,5,1,['valladolid'],null,false],
 ['nature','Pasear por la naturaleza',60,5,1,null,null,false],
 ['creative-cooking','Cocinar por placer',50,7,2,HOMES,'ingredients',false],
 ['draw','Dibujar o pintar',35,7,1,HOMES,'crafts',true],
 ['writing','Escribir por placer',25,7,1,null,null,true],
 ['craft','Realizar una manualidad',45,7,2,['valladolid'],'crafts',true],
 ['photo-edit','Editar fotografías',30,7,1,null,'screen',true],
 ['sing','Cantar o explorar música',20,7,1,HOMES,null,true],
 ['science','Explorar una curiosidad científica',25,7,1,null,null,true],
 ['urban','Explorar un lugar cercano',45,7,1,null,null,true],
 ['secondhand','Visitar tiendas de segunda mano',45,14,1,HOMES,null,true],
 ['gastronomy','Explorar gastronomía local',60,14,1,null,null,true]
])add(key,name,minutes,interval,'personal',key==='secondhand'?[600,1200]:['nature','urban','photo'].includes(key)?[540,1140]:[600,1260],effort,{hobby:true,locations,resource,explore});
Object.assign(CATALOG.find(d=>d.key==='series'),{divisible:false,resource:'screen',nightAllowed:true});
Object.assign(CATALOG.find(d=>d.key==='games'),{minutes:45,divisible:false,resource:'screen'});
for(const key of ['puzzle','miniatures'])Object.assign(CATALOG.find(d=>d.key===key),{minutes:45,divisible:false});
for(const key of ['music','reading','series'])CATALOG.find(d=>d.key===key).portable=true;
for(const [key,name,minutes,interval] of [
 ['finance-movements','Actualizar cuentas',5,1],['finance-month','Revisar ahorro, deuda y suscripciones',25,30],['finance-subscriptions','Revisión de suscripciones',10,30],['finance-debt','Revisión de préstamos e hipoteca',10,30],
 ['goals-review','Revisar objetivos personales',15,7],['documents','Organizar documentación personal',20,14],
 ['digital','Ordenar archivos o fotos',20,14],['gifts','Preparar regalos o detalles (si hay alguno)',20,14],
 ['personal-project','Avanzar en un proyecto personal',30,7],
 ['food-stock','Revisar alimentos y básicos disponibles',10,4],['shopping-list','Preparar lista de compra según necesidades',10,4],
 ['batch-cook','Adelantar preparación de comidas (si hace falta)',40,4],['food-thaw','Revisar alimentos congelados para mañana',5,1]
])add(key,name,minutes,interval,'goal',[540,1200],1,{category:'management',...(['gifts','shopping-list','batch-cook','food-thaw'].includes(key)?{onDemand:true}:{}),...(['food-stock','shopping-list','batch-cook','food-thaw'].includes(key)?{locations:HOMES}:{}),...(key==='batch-cook'?{resource:'ingredients'}:{})});
add('professional-learning','Formación profesional (contenido libre)',30,7,'goal',[540,1080],2,{category:'professional',requires:'work',resource:'professional',onDemand:true});
for(const key of ['english','catalan','ai','coding','history'])CATALOG.find(d=>d.key===key).category='learning';
for(const [key,name,minutes,divisible,extra] of [
 ['english-read','Leer en inglés',25,true,{portable:true}],
 ['english-preply-prepare','Preparar una clase de Preply',20,true,{preply:'before'}],
 ['english-preply-review','Repasar una clase de Preply',15,true,{preply:'after'}],
 ['english-video','Ver una serie o vídeo en inglés',30,false,{resource:'screen'}]
])add(key,name,minutes,1,'goal',[480,1260],1,{category:'learning',goalFamily:'english',divisible,...extra});
add('documentary','Ver un documental',45,1,'personal',[540,1260],1,{category:'learning',hobby:true,resource:'screen',nightAllowed:true});
for(const [key,name,minutes] of [['trip-bag','Preparar equipaje',25],['trip-docs','Revisar documentación y billetes',10],['trip-food','Preparar comida o agua para el viaje',15],['trip-home','Dejar la vivienda preparada',15],['trip-pets','Organizar cuidado de animales durante el viaje',15],['trip-unpack','Deshacer equipaje',20]])
 add(key,name,minutes,1,'personal',[420,1260],1,{onDemand:true,category:'travel'});
// Explicit prerequisites for the pole reservation; legacy post-class key retained.
add('pole-before-shower','Ducharse antes de pole',15,1,'basic',[390,1320],1,{onDemand:true,dailyOnly:true});
add('pole-after-care','Cambiarme e hidratarme después de pole',10,1,'basic',[420,1440],1,{onDemand:true,dailyOnly:true,nightAllowed:true});
CATALOG.find(d=>d.key==='pole-shower').superseded=true;
// Optional soaking cycle starts only when explicitly selected; the real record gates drainage.
add('plant-soak:valladolid','Poner plantas en remojo',3,1,'personal',[480,1260],1,{location:'valladolid',onDemand:true});
add('plant-drain:valladolid','Retirar plantas del remojo',3,1,'dependency',[480,1440],1,{location:'valladolid',after:'plant-soak:valladolid',gap:10,dependent:true,nightAllowed:true});
export const petResponsible=(s,location)=>s.preferences?.resources?.[location]?.pets===true;
export function resourceAvailable(s,d,location){
  if(!d)return true;
  if(d.resource==='pets')return petResponsible(s,location);
  if(d.resource==='professional')return s.preferences?.resources?.[location]?.professional===true;
  if(d.resource&&s.preferences?.resources?.[location]?.[d.resource]===false)return false;
  if(d.resource&&location==='other')return s.preferences?.resources?.[location]?.[d.resource]===true;
  if(d.resource&&['crafts','ingredients'].includes(d.resource))return s.preferences?.resources?.[location]?.[d.resource]===true;
  return true;
}
// One or two days of opportunity for low-consequence periodic activities,
 // not for daily needs, physical dependencies, laundry or explicit rules.
export function frequencyLead(d){
 if(!d||d.interval<7||d.dependent||d.dailyOnly||d.window||d.prepFor||d.onDemand||d.homeEssential||d.resource==='pets'||d.key.startsWith('plants:'))return 0;
 if(d.homeKind||d.hobby||d.priority==='goal')return d.interval>=14?2:1;
 return 0;
}
export const intentional=t=>!!(t.partial||t.customDuration||t.explicitTomorrow||t.deferred);
for(const key of ['reading','music'])CATALOG.find(d=>d.key===key).repeatGap=90;
// Routine blocks retain original keys for old history and active tasks.
for(const [key,name] of [['morning-wash','Rutina de mañana · higiene básica'],['care','Rutina de mañana · cuidado personal'],['nightcare','Rutina de noche · cierre y autocuidado']]){const d=CATALOG.find(d=>d.key===key);d.routineBlock=true;d.name=name;}
CATALOG.push({key:'coffee',name:'Ritual del café',minutes:11,interval:1,priority:'basic',effort:0,divisible:false,nightAllowed:false,hours:[360,780],dailyOnly:true,routineBlock:true});
for(const location of HOMES)CATALOG.push({key:'close-window:'+location,name:'Cerrar ventanas',minutes:1,interval:1,priority:'dependency',effort:0,divisible:false,nightAllowed:true,location,hours:[360,1440],after:'air:'+location,gap:5,dependent:true});
Object.assign(CATALOG.find(d=>d.key==='finance-movements'),{hours:[1080,1320],nightAllowed:true});
CATALOG.find(d=>d.key==='finance-month').superseded=true;
for(const key of ['finance-subscriptions','finance-debt'])Object.assign(CATALOG.find(d=>d.key===key),{supersedes:'finance-month',economyMonthly:true});
for(const k of ['body-care','face-care','piercing-care']){const d=CATALOG.find(x=>x.key===k);if(d){d.onDemand=true;d.superseded=true;}}
CATALOG.push({key:"goal-reminder",name:"Actualizar progreso",minutes:2,interval:1,priority:"personal",effort:0,divisible:false,nightAllowed:false,hours:[540,1200],onDemand:true});
CATALOG.push({key:"work-walk",name:"Caminadora durante el trabajo",minutes:10,interval:1,priority:"personal",effort:0,divisible:false,nightAllowed:false,onDemand:true,hours:[480,1140],concurrent:true},{key:"work-ai",name:"Formación de IA durante el trabajo",minutes:20,interval:1,priority:"personal",effort:0,divisible:false,nightAllowed:false,onDemand:true,hours:[480,1140],concurrent:true});
for(const [key,name] of [['podcast','Escuchar un pódcast'],['audiobook','Escuchar un audiolibro']])CATALOG.push({key,name,minutes:20,interval:1,priority:'personal',effort:0,divisible:true,nightAllowed:true,hours:[360,1440],onDemand:true,hobby:true});
// Granular replacements retain catalogue identifiers and historical records.
for(const d of domesticEntries()){
 const existing=CATALOG.find(x=>x.key===d.key);
 const parent=d.homeGroup==='vacuum'||d.homeGroup==='mop'?'floor':d.homeGroup==='dust'?'dust':d.room==='kitchen'?'kitchen':d.room==='bathroom'?'bath':d.homeKind==='order'||d.homeKind==='improvement'?'tidy':null;
 const supersedes=existing?.supersedes??(parent?parent+':'+d.location:undefined);
 if(existing)Object.assign(existing,d,{supersedes});else CATALOG.push({...d,...(supersedes?{supersedes}:{})});
}
for(const d of CATALOG){
 const [k,loc]=d.key.split(':');
 if(!HOMES.includes(loc))continue;
 if(['tidy','kitchen','bath','floor','dust','vacuum','mop','lounge-tidy','bedroom-tidy','wardrobe-tidy','entrance-tidy','linen','clothes'].includes(k))d.superseded=true;
 if(k==='dishes'||k==='trash')Object.assign(d,{room:'kitchen',homeKind:'hygiene',homeEssential:true,homeClock:'visits',homeGroup:'hygiene'});
 if(k==='bed')Object.assign(d,{...(loc==='mataro'?{minutes:3}:{}),room:'bedroom',homeKind:'order',homeClock:'visits',homeGroup:'order'});
 if(k==='plants')Object.assign(d,{room:'whole',homeKind:'maintenance',homeClock:'calendar'});
}
// Outdoor plans are chosen explicitly after weekly research, not automatic outings.
for(const d of CATALOG){
 if(['museum','nature','urban','gastronomy','secondhand','photo'].includes(d.key)){d.onDemand=true;d.manualPlanOnly=true;}
 if(d.hobby&&!d.manualPlanOnly)d.divisible=true;
}
add('weekly-plans','Buscar planes para esta semana',20,7,'personal',[480,1260],1,{category:'management',divisible:true});
export function exploratoryDelay(s,d,now){
 if(!d?.explore)return 0;
 const limit=now-30*86400000;
 const records=s.history.filter(h=>h.catalogKey===d.key&&h.at>=limit&&h.at<=now);
 const lastDone=records.findLast(h=>h.status==='done')?.at??0;
 const count=records.filter(h=>h.reason==='explore-defer'&&h.at>lastDone).length;
 return count>=2?Math.min(14,(count-1)*3):0;
}
export function careInterval(s,d,now){
 if(d?.careType!=='periodic')return d.interval;
 const date=t=>{const x=new Date(t);return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-');};
 const current=s.contexts?.[date(now)]?.location;
 const days=[...new Set(s.history.filter(h=>h.catalogKey===d.key&&h.status==='done'&&h.at<=now&&(h.location??s.contexts?.[date(h.at)]?.location)===current).map(h=>date(h.at)))].sort().slice(-5);
 const gaps=days.slice(1).map((x,i)=>Math.round((Date.parse(x)-Date.parse(days[i]))/86400000)).sort((a,b)=>a-b);
 return gaps.length>=3?Math.max(1,Math.min(d.interval*2,Math.max(Math.ceil(d.interval/2),gaps[Math.floor(gaps.length/2)]))):d.interval;
}
const definitions=new Map(CATALOG.map(d=>[d.key,d]));
export const definition=key=>definitions.get(key);
// Lifecycle is separate from the scheduling priority: a useful habit is not a debt.
const flexibleGoals=new Set(['english','catalan','ai','coding','history','meal','finance','friends']);
export function kind(t){
  const d=definition(t.catalogKey??t.key);
  if(t.fixedStart!=null)return 'commitment';
  if(t.tripId)return 'obligation';
  if(t.prepareFor)return 'preparation';
  if(!d)return 'obligation';
  if(d.priority==='dependency')return 'dependency';
  if(d.key==='work')return 'workday';
  if(d.priority==='maintenance')return 'maintenance';
  if(d.hobby||d.legacy)return 'hobby';
  if(flexibleGoals.has(d.key)||d.priority==='goal'&&!['training','walk','pole'].includes(d.key))return 'goal';
  return 'habit';
}
export const continuableHobby=t=>['film','series','games','puzzle','miniatures','craft','writing','draw','photo-edit','reading','documentary'].includes(t.catalogKey);
export function realPending(t){
  if(t.reviewedOnly||t.partial&&continuableHobby(t))return false;
  const k=kind(t);
  if(k==='preparation')return false;
  if(['commitment','obligation','dependency'].includes(k))return true;
  if(k==='workday')return !!t.explicitTomorrow;
  return intentional(t);
}

export function area(t){
  const k=t.catalogKey?.split(':')[0];
  if(t.fixedStart!=null)return 'plan';
  const d=definition(t.catalogKey);
  if(d?.category==='pets')return 'pets';
  if(d?.category==='professional')return 'professional';
  if(d?.category==='management')return 'management';
  if(d?.category==='selfcare')return 'care';
  if(t.location)return 'home';
  if(MEALS.some(x=>x.key===k)||['care','nightcare','shower','sleep','rest'].includes(k))return 'care';
  if(k==='work')return 'work';
  if(['training','pole','walk'].includes(k))return 'sport';
  if(d?.category==='learning'||['english','catalan','ai','coding','history'].includes(k))return 'learning';
  if(['finance','meal'].includes(k))return 'management';
  return 'leisure';
}

