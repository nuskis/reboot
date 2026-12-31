import {freezeBudgets,planningAction,validatePaymentLink} from './economy-planning.js?v=0.15.0';
// Amounts are integer EUR cents. Observations never change the ledger.
export const EXPENSES=['Vivienda','Alimentación','Transporte','Salud','Deporte','Imagen personal','Mascotas','Formación','Ocio','Viajes','Regalos','Deudas','Gastos financieros','Otros'];
export const INCOMES=['Nómina','Bizum recibido','Reembolso','Intereses','Otros ingresos'];
export const emptyEconomy=pin=>({version:1,pin,accounts:[],movements:[]});
const requireValue=(ok,message)=>{if(!ok)throw Error(message)};
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export const cents=v=>{
 const s=String(v).trim(),m=/^(-?)(\d{1,10})(?:[,.](\d{1,2}))?$/.exec(s);
 requireValue(m,'Introduce un importe en euros, con un máximo de dos decimales.');
 return (m[1]?-1:1)*(Number(m[2])*100+Number((m[3]??'').padEnd(2,'0')));
};
const amountOK=n=>Number.isSafeInteger(n)&&Math.abs(n)<=999999999999;
const nameOK=n=>typeof n==='string'&&n.trim().length>0&&n.trim().length<=100;
export const moneyValue=n=>n==null?'':(n/100).toFixed(2);
export function movementEffect(m,id){
 if(m.type==='transfer')return (m.account===id?-m.amount:0)+(m.to===id?m.amount:0);
 return m.account===id?(m.type==='income'?m.amount:-m.amount):0;
}
export function ledgerBalance(e,a,date='9999-12-31'){
 return a.opening+e.movements.reduce((sum,m)=>sum+(m.date<=date?movementEffect(m,a.id):0),0);
}
export function accountStatus(e,a){
 const last=a.observations.at(-1),date=last?.date??a.date,actual=last?.amount??a.opening;
 const asOf=ledgerBalance(e,a,date);
 return {actual,date,ledger:ledgerBalance(e,a),difference:last?actual-asOf:0,observed:!!last};
}
export function historicalDifferences(e,a){return a.observations.map(o=>({...o,difference:o.amount-ledgerBalance(e,a,o.date)}));}
export function totals(e){
 let total=0,savings=0,difference=0,netDifference=0;
 for(const a of e.accounts){const x=accountStatus(e,a);total+=x.actual;if(a.type==='saving')savings+=x.actual;difference+=Math.abs(x.difference);netDifference+=x.difference}
 return {total,savings,difference,netDifference};
}
export function economyAction(existing,action,data,today=new Date().toISOString().slice(0,10)){
 if(action==='init'){
   requireValue(!existing,'Economía ya está configurada.');
   requireValue(data.pin?.salt&&data.pin?.hash,'PIN no válido.');
   return emptyEconomy(data.pin);
 }
 requireValue(existing?.version===1,'Configura Economía primero.');
 if(action==='setup'){
   const p=existing.planning;
   requireValue(!existing.accounts.length&&!existing.movements.length&&!p?.budgets?.length&&!p?.payments?.length&&!p?.debts?.length&&!p?.property,'La configuración inicial no puede sobrescribir datos.');
   requireValue(data?.version===1&&Array.isArray(data.actions)&&data.actions.length>0&&data.actions.length<=100,'Archivo de configuración no válido.');
   let next=structuredClone(existing);
   for(const a of data.actions){
     requireValue(a&&['account','budget','payment','debt','property'].includes(a.action)&&a.data&&typeof a.data==='object','La configuración no puede cargar movimientos ni otras operaciones.');
     if(a.action==='account')requireValue(dateOK(a.data.date)&&a.data.date<=today,'La fecha de apertura aún no ha llegado.');
     next=economyAction(next,a.action,a.data,today);
   }
   return next;
 }

 if(action==='importHistory'){
   requireValue(existing.accounts.length>0&&data?.version===1&&Array.isArray(data.months)&&data.months.length>0&&data.months.length<=60,'Histórico no válido.');
   const first=existing.accounts.map(a=>a.date).sort()[0],next=structuredClone(existing),past=next.historicalMonths??=[];
   const seen=new Set();
   for(const r of data.months){
     requireValue(r&&typeof r.month==='string'&&dateOK(r.month+'-01')&&dateOK(r.through)&&r.through.slice(0,7)===r.month&&r.through<first&&r.through<=today&&!seen.has(r.month),'Los meses deben ser anteriores a la apertura, sin repeticiones.');
     const last=new Date(Date.UTC(Number(r.month.slice(0,4)),Number(r.month.slice(5,7)),0)).toISOString().slice(0,10);
     const boundary=new Date(Date.parse(first+'T00:00:00Z')-86400000).toISOString().slice(0,10);
     requireValue(r.through===(last<boundary?last:boundary),'La fecha de corte no cubre el periodo anterior completo.');
     seen.add(r.month);
     requireValue([r.income,r.expense,r.uncertain].every(n=>amountOK(n)&&n>=0)&&Array.isArray(r.balances)&&r.balances.length>0&&r.balances.length<=existing.accounts.length,'Importes históricos no válidos.');
     const ids=new Set();
     const balances=r.balances.map(b=>{
       requireValue(b&&existing.accounts.some(a=>a.id===b.id&&a.type==='current')&&!ids.has(b.id)&&amountOK(b.amount),'Saldo histórico o cuenta corriente no válidos.');
       ids.add(b.id);return {id:b.id,amount:b.amount};
     }).sort((a,b)=>a.id.localeCompare(b.id));
     requireValue(!past.length||JSON.stringify(past[0].balances.map(b=>b.id))===JSON.stringify(balances.map(b=>b.id)),'Mantén las mismas cuentas en el histórico para comparar saldos.');
     const record={month:r.month,through:r.through,balances,income:r.income,expense:r.expense,uncertain:r.uncertain};
     const old=past.find(x=>x.month===record.month);
     requireValue(!old||['month','through','income','expense','uncertain'].every(k=>old[k]===record[k])&&old.balances.length===balances.length&&balances.every(b=>old.balances.some(x=>x.id===b.id&&x.amount===b.amount)),'El histórico ya contiene este mes con otros datos. No se sobrescribe.');
     if(!old)past.push(record);
   }
   next.historicalMonths.sort((a,b)=>a.month.localeCompare(b.month));return next;
 }
 const e=structuredClone(existing),account=id=>{const a=e.accounts.find(x=>x.id===id);requireValue(a,'Cuenta no encontrada.');return a};
 freezeBudgets(e,today);
 if(['budget','payment','endPayment','debt','debtBalance','property'].includes(action))return planningAction(e,action,data,today,EXPENSES,INCOMES);
 if(action==='account'||action==='editAccount'){
   const {id,name,type,opening,date}=data;
   requireValue(nameOK(name)&&['current','saving'].includes(type)&&amountOK(opening)&&dateOK(date),'Revisa el nombre, tipo, saldo y fecha de apertura.');
   requireValue(typeof id==='string'&&id.length>0,'Identificador inválido.');
   if(action==='account'){
     requireValue(!e.historicalMonths?.some(h=>h.through>=date),'La fecha solaparía el histórico importado.');
     requireValue(!e.accounts.some(x=>x.id===id),'La cuenta ya existe.');
     requireValue(!e.accounts.some(x=>x.name.toLocaleLowerCase('es')===name.trim().toLocaleLowerCase('es')),'Ya existe una cuenta con ese nombre.');
     e.accounts.push({id,name:name.trim(),type,opening,date,observations:[]});
   }else{
     const a=account(id);
     requireValue(!e.historicalMonths?.some(h=>h.through>=date),'La fecha solaparía el histórico importado.');
     requireValue(type==='current'||!e.historicalMonths?.some(h=>h.balances.some(b=>b.id===id)),'La cuenta forma parte del histórico corriente.');
     requireValue(!e.accounts.some(x=>x.id!==id&&x.name.toLocaleLowerCase('es')===name.trim().toLocaleLowerCase('es')),'Ya existe una cuenta con ese nombre.');
     requireValue(!e.movements.some(m=>(m.account===id||m.to===id)&&m.date<date)&&!a.observations.some(o=>o.date<date),'La fecha dejaría movimientos o saldos fuera de la cuenta.');
     Object.assign(a,{name:name.trim(),type,opening,date});
   }
 }else if(action==='observe'){
   const {date,balances}=data;requireValue(dateOK(date)&&Array.isArray(balances)&&balances.length>0,'Indica una fecha y algún saldo.');
   requireValue(new Set(balances.map(x=>x.id)).size===balances.length,'Cuenta repetida.');
   for(const {id,amount} of balances){
     const a=account(id);requireValue(amountOK(amount)&&date>=a.date,'Saldo o fecha no válido para '+a.name+'.');
     a.observations=a.observations.filter(o=>o.date!==date);a.observations.push({date,amount});a.observations.sort((x,y)=>x.date.localeCompare(y.date));
   }
 }else if(action==='movement'||action==='editMovement'){
   const {id,type,date,amount,concept='',category}=data,a=account(data.account);
   requireValue(typeof id==='string'&&id.length>0&&['income','expense','transfer'].includes(type)&&dateOK(date)&&date>=a.date&&amountOK(amount)&&amount>0,'Movimiento no válido.');
   requireValue(typeof concept==='string'&&concept.length<=160,'Concepto demasiado largo.');
   let m={id,type,date,amount,account:a.id,concept:concept.trim()};
   if(type==='transfer'){
     const b=account(data.to);requireValue(a.id!==b.id&&date>=b.date,'La transferencia requiere dos cuentas distintas y abiertas en esa fecha.');m.to=b.id;
   }else{requireValue((type==='income'?INCOMES:EXPENSES).includes(category),'Elige una categoría.');m.category=category}
   if(data.plannedId){m.plannedId=data.plannedId;validatePaymentLink(e,m)}
   const at=e.movements.findIndex(x=>x.id===id);
   if(action==='movement'){requireValue(at<0,'Movimiento ya registrado.');e.movements.push(m)}
   else{requireValue(at>=0,'Movimiento no encontrado.');e.movements[at]=m}
 }else if(action==='deleteMovement'){
   requireValue(e.movements.some(m=>m.id===data.id),'Movimiento no encontrado.');e.movements=e.movements.filter(m=>m.id!==data.id);
 }else throw Error('Acción económica no reconocida.');
 return e;
}
// A local privacy lock, not encryption. A salted slow verifier, never the PIN.
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
async function hashPin(pin,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
 return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:310000,hash:'SHA-256'},key,256)));
}
export async function makePin(pin){
 requireValue(/^\d{6,12}$/.test(pin),'Elige un PIN de 6 a 12 cifras.');
 const salt=hex(crypto.getRandomValues(new Uint8Array(16)));return {salt,hash:await hashPin(pin,salt)};
}
export async function verifyPin(pin,verifier){
 if(!/^\d{6,12}$/.test(pin)||!/^[a-f0-9]{32}$/.test(verifier?.salt??'')||!/^[a-f0-9]{64}$/.test(verifier?.hash??''))return false;
 return await hashPin(pin,verifier.salt)===verifier.hash;
}
// Backups may contain several versions (including a different PIN). Never
// export them silently: validate each unique verifier, without altering data.
export function backupPins(data){
 const found=new Map();function visit(x){
   if(typeof x==='string'&&x.includes('\"economyData\"')&&x.trim().startsWith('{'))throw Error('Copia económica no reconocida; no se puede exportar sin protección.');
   if(!x||typeof x!=='object')return;
   if(Object.hasOwn(x,'economyData')){const p=x.economyData?.pin;if(!p?.salt||!p?.hash)throw Error('Datos económicos no reconocidos; no se puede exportar sin protección.');found.set(p.salt+':'+p.hash,p)}
   for(const v of Object.values(x))visit(v);
 }
 visit(data);return [...found.values()];
}
