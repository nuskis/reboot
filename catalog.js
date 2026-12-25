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
