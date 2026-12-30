// Plans are estimates, never ledger entries. All amounts are integer cents.
const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999;
const monthOK=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export const monthOf=d=>d.slice(0,7);
export function shiftMonth(m,n){const [y,k]=m.split('-').map(Number);const x=new Date(Date.UTC(y,k-1+n,1));return x.toISOString().slice(0,7)}
export const planning=e=>e.planning??{budgets:[],closed:{},payments:[],debts:[]};
const realized=(e,m,type)=>e.movements.filter(x=>x.type===type&&monthOf(x.date)===m);
export function actualMonth(e,m){const expense={},income={};for(const x of e.movements){if(monthOf(x.date)!==m||x.type==='transfer')continue;const map=x.type==='expense'?expense:income;map[x.category]=(map[x.category]??0)+x.amount}return {expense,income,spent:sum(expense),received:sum(income)}}
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
const normalized=s=>s.trim().toLocaleLowerCase('es').replace(/\s+/g,' ');
const nameOK=s=>typeof s==='string'&&s.trim().length>0&&s.length<=100;
// Only historical complete months after all opening dates; skip months with
// no transactions rather than treating an incomplete record as zero.
function estimate(e,m,base,asOf=m){
 if(m===base.month)return {categories:{...base.categories},income:base.income,source:'Inicial'};
 const first=e.accounts.reduce((a,x)=>x.date>a?x.date:a,'0000-01-01');
 const previous=Array.from({length:3},(_,i)=>shiftMonth(m<asOf?m:asOf,-1-i)).filter(x=>x+'-01'>=first&&x>=base.month&&x<asOf&&e.movements.some(v=>monthOf(v.date)===x&&v.type!=='transfer'));
 if(previous.length<2)return {categories:{...base.categories},income:base.income,source:'Inicial'};
 const records=previous.map(x=>actualMonth({...e,movements:e.movements.filter(v=>!planning(e).payments.some(p=>p.id===v.plannedId&&p.frequency==='once'))},x)),avg=xs=>Math.round(xs.reduce((a,b)=>a+b,0)/xs.length);
 // Never automatically raise the approved limits due to overspending.
 const categories={};for(const [k,v] of Object.entries(base.categories))categories[k]=Math.min(v,avg(records.map(x=>x.expense[k]??0)));
 return {categories,income:avg(records.map(x=>x.received)),source:'Estimación de hasta 3 meses con registros'};
}
export function budgetFor(e,m,asOf=m){const p=planning(e);if(Object.hasOwn(p.closed,m))return p.closed[m];const base=p.budgets.filter(x=>x.month<=m).sort((a,b)=>b.month.localeCompare(a.month))[0];return base?estimate(e,m,base,asOf):null}
export function freezeBudgets(e,today){if(!e.planning?.budgets.length)return;const m=monthOf(today),p=e.planning;let i=p.budgets.map(b=>b.month).sort()[0];while(i<m){if(!Object.hasOwn(p.closed,i))p.closed[i]=budgetFor(e,i);i=shiftMonth(i,1)}}
export function dueDate(p,m){const last=new Date(Date.UTC(Number(m.slice(0,4)),Number(m.slice(5,7)),0)).getUTCDate();return m+'-'+String(Math.min(last,p.day)).padStart(2,'0')}
export function paymentOccurs(p,m){return p.start<=m&&(!p.end||m<=p.end)&&(p.frequency==='monthly'||p.start===m)}
export function paymentStatus(e,p,m){const linked=e.movements.find(x=>x.plannedId===p.id&&monthOf(x.date)===m);return {date:dueDate(p,m),paid:!!linked,actual:linked?.amount??null,remaining:linked?0:p.amount}}
// Cash reserve is independent of month boundaries and category budgets.
export function availableUntilPayday(e,today){
 const p=planning(e),month=monthOf(today),paid=new Set(e.movements.filter(m=>m.plannedId&&m.date<=today).map(m=>m.plannedId+'|'+monthOf(m.date)));
 const confirmedCurrent=e.accounts.filter(a=>a.type==='current'&&a.date<=today).reduce((s,a)=>s+(a.observations.filter(o=>o.date<=today).at(-1)?.amount??a.opening),0);
 let payday=null;
 for(const v of p.payments.filter(v=>v.type==='income'&&v.category==='Nómina'&&e.accounts.some(a=>a.id===v.account&&a.type==='current'))){
   let m=v.start>month?v.start:month;
   while(paymentOccurs(v,m)){
     const date=dueDate(v,m);
     if(date>=today&&!paid.has(v.id+'|'+m)){if(!payday||date<payday)payday=date;break;}
     m=shiftMonth(m,1);
   }
 }
 const until=payday??new Date(Date.parse(today+'T00:00:00Z')+30*86400000).toISOString().slice(0,10);
 let pending=0;
 for(const v of p.payments.filter(v=>v.type==='expense')){
   for(let m=v.start;m<=monthOf(until)&&paymentOccurs(v,m);m=shiftMonth(m,1)){
     if(dueDate(v,m)<=until&&!paid.has(v.id+'|'+m))pending+=v.amount;
   }
 }
 return {confirmedCurrent,pending,available:confirmedCurrent-pending,until,payday};
}
export function monthlyPlan(e,m,today){
 const a=actualMonth(e,m),b=budgetFor(e,m,monthOf(today)),payments=planning(e).payments.filter(p=>paymentOccurs(p,m)).map(p=>({...p,...paymentStatus(e,p,m)}));
 const pendingExpense={},extraExpense={},extraPaid={},extraIncome=payments.filter(x=>x.type==='income'&&x.frequency==='once').reduce((s,x)=>s+x.remaining,0),extraIncomePaid=payments.filter(x=>x.type==='income'&&x.frequency==='once').reduce((s,x)=>s+(x.actual??0),0),pendingIncome=payments.filter(x=>x.type==='income'&&x.frequency!=='once').reduce((s,x)=>s+x.remaining,0);
 for(const p of payments.filter(x=>x.type==='expense')){const map=p.frequency==='once'?extraExpense:pendingExpense;map[p.category]=(map[p.category]??0)+p.remaining;if(p.frequency==='once')extraPaid[p.category]=(extraPaid[p.category]??0)+(p.actual??0);}
 const rest=b?sum(b.categories)-a.spent:null;
 const cats=new Set([...Object.keys(b?.categories??{}),...Object.keys(pendingExpense)]);
 const forecastExpense=[...cats].reduce((s,k)=>s+Math.max(pendingExpense[k]??0,Math.max(0,(b?.categories[k]??0)-(a.expense[k]??0)+(extraPaid[k]??0))),0)+sum(extraExpense);
 // Baseline income applies to total monthly income, not in addition to recurrent income.
 const forecastIncome=Math.max(pendingIncome,Math.max(0,(b?.income??0)-a.received+extraIncomePaid))+extraIncome;
 const latest=e.accounts.filter(x=>x.type==='current').reduce((s,x)=>s+(x.observations.at(-1)?.amount??x.opening),0);
 return {...a,budget:b,payments,remaining:rest,forecastExpense,forecastIncome,confirmedCurrent:latest,
  available:latest-sum(pendingExpense)-sum(extraExpense),projected:latest+forecastIncome-forecastExpense,capacity:a.received+forecastIncome-a.spent-forecastExpense,
  overdue:payments.filter(x=>!x.paid&&x.date<today)};
}
export function recurringSuggestions(e,m){
 const groups=new Map();
 for(const x of e.movements){if(x.type==='transfer'||!x.concept||x.plannedId||monthOf(x.date)>=m)continue;const key=[x.type,x.account,x.category,normalized(x.concept)].join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(x)}
 const suggestions=[];
 for(const items of groups.values()){
  const byMonth=new Map();for(const x of items){const k=monthOf(x.date);const list=byMonth.get(k)??[];list.push(x);byMonth.set(k,list)}
  const last=shiftMonth(m,-1),prior=shiftMonth(m,-2);if(byMonth.get(last)?.length!==1||byMonth.get(prior)?.length!==1)continue;
  const x=byMonth.get(last)[0],y=byMonth.get(prior)[0];if(Math.abs(x.amount-y.amount)>Math.max(100,Math.round(y.amount*.15)))continue;
  if(planning(e).payments.some(p=>p.type===x.type&&p.account===x.account&&p.category===x.category&&normalized(p.name)===normalized(x.concept)))continue;
  suggestions.push({name:x.concept,type:x.type,account:x.account,category:x.category,amount:x.amount,day:Number(x.date.slice(-2)),start:m,frequency:'monthly'});
 }
 return suggestions;
}
export function debtStatus(d){const last=d.observations.at(-1);return {balance:last?.amount??d.opening,date:last?.date??d.date,observed:!!last}}
export function debtProjection(d,balance=debtStatus(d).balance){
 if(d.payment==null||d.rate==null||d.payment<=0)return null;
 let principal=balance,interest=0,months=0;
 while(principal>0&&months<600){const i=Math.round(principal*d.rate/120000);const amort=d.payment-i;if(amort<=0)return null;interest+=i;principal=Math.max(0,principal-amort);months++}
 return principal===0?{months,interest}:null;
}
export const debtTotal=e=>planning(e).debts.reduce((s,d)=>s+debtStatus(d).balance,0);
export function planningAction(e,action,d,today,categories,incomes){
 const p=e.planning??=planning(e);const current=monthOf(today);
 if(action==='budget'){
  fail(monthOK(d.month)&&d.month>=current&&d.month<=shiftMonth(current,120)&&money(d.income)&&d.categories&&categories.every(k=>money(d.categories[k]??0))&&Object.keys(d.categories).every(k=>categories.includes(k)),'Presupuesto inválido, de un mes cerrado o demasiado lejano.');
  p.budgets=p.budgets.filter(x=>x.month!==d.month);p.budgets.push({month:d.month,income:d.income,categories:Object.fromEntries(categories.map(k=>[k,d.categories[k]??0]))});
 }else if(action==='payment'){
  fail(nameOK(d.name)&&typeof d.id==='string'&&d.id&&['expense','income'].includes(d.type)&&e.accounts.some(a=>a.id===d.account)&&money(d.amount)&&d.amount>0&&Number.isInteger(d.day)&&d.day>=1&&d.day<=31&&monthOK(d.start)&&d.start>=current&&['monthly','once'].includes(d.frequency),'Revisa los datos del pago previsto.');
  fail((d.type==='expense'?categories:incomes).includes(d.category),'Categoría no válida.');
  fail(e.accounts.find(a=>a.id===d.account).date<=dueDate(d,d.start),'La cuenta no estaba abierta en la fecha prevista.');
  const old=p.payments.find(x=>x.id===d.id);
  if(old){fail(old.start>=current&&!e.movements.some(m=>m.plannedId===old.id),'No se puede reescribir un pago con historial. Finalízalo y crea otro.');}
  fail(!p.payments.some(x=>x.id!==d.id&&x.type===d.type&&x.account===d.account&&x.category===d.category&&normalized(x.name)===normalized(d.name)&&(!x.end||x.end>=d.start)&&(x.frequency==='monthly'||x.start===d.start)),'Ya existe una previsión equivalente.');
  fail(!d.end||d.frequency==='monthly'&&monthOK(d.end)&&d.end>=d.start,'Mes de finalización incorrecto.');
  const record={id:d.id,name:d.name.trim(),type:d.type,account:d.account,category:d.category,amount:d.amount,day:d.day,start:d.start,frequency:d.frequency,...(d.end?{end:d.end}:{})};
  p.payments=p.payments.filter(x=>x.id!==d.id);p.payments.push(record);
 }else if(action==='endPayment'){
  const x=p.payments.find(v=>v.id===d.id);fail(x,'Previsión no encontrada.');
  // End after the current month only if it already has a linked real movement.
  const end=e.movements.some(v=>v.plannedId===x.id&&monthOf(v.date)===current)?current:shiftMonth(current,-1);
  if(end<x.start){fail(!e.movements.some(v=>v.plannedId===x.id),'Hay movimientos vinculados.');if(p.debts.some(v=>v.paymentId===x.id))x.end=end;else p.payments=p.payments.filter(v=>v.id!==x.id)}
  else x.end=end;
 }else if(action==='property'){
  fail(money(d.amount)&&dateOK(d.date)&&d.date<=today&&(d.purchase==null||money(d.purchase)),'Valor de la vivienda o fecha no válido.');
  const property=p.property??={observations:[]};if(d.purchase!=null)property.purchase=d.purchase;
  property.observations=property.observations.filter(o=>o.date!==d.date);property.observations.push({date:d.date,amount:d.amount});property.observations.sort((a,b)=>a.date.localeCompare(b.date));
 }else if(action==='debt'){
  fail(nameOK(d.name)&&typeof d.id==='string'&&d.id&&['mortgage','loan'].includes(d.type)&&money(d.opening)&&dateOK(d.date)&&d.date<=today&&(d.payment==null||money(d.payment)&&d.payment>0)&&(d.rate==null||Number.isInteger(d.rate)&&d.rate>=0&&d.rate<=10000),'Revisa los datos de la deuda.');
  fail((d.original==null||money(d.original)&&d.original>=d.opening)&&(d.maturity==null||dateOK(d.maturity))&&(d.earlyFee==null||typeof d.earlyFee==='boolean'),'Condiciones de deuda inválidas.');
  const contract={...(d.original!=null?{original:d.original}:{}),...(d.maturity?{maturity:d.maturity}:{}),...(d.earlyFee!=null?{earlyFee:d.earlyFee}:{})};
  const old=p.debts.find(x=>x.id===d.id);fail(!p.debts.some(x=>x.id!==d.id&&normalized(x.name)===normalized(d.name)),'Ya existe una deuda con ese nombre.');
  const linked=d.paymentId?p.payments.find(x=>x.id===d.paymentId&&x.type==='expense'&&x.category==='Deudas'):null;
  fail(!d.paymentId||linked&&!p.debts.some(x=>x.id!==d.id&&x.paymentId===d.paymentId),'Selecciona una cuota de deuda no vinculada a otra deuda.');
  if(old){fail(old.date===d.date&&old.opening===d.opening,'El capital inicial no se modifica; confirma el capital pendiente.');Object.assign(old,{name:d.name.trim(),type:d.type,payment:d.payment??null,rate:d.rate??null,paymentId:linked?.id??null,...contract})}
  else p.debts.push({id:d.id,name:d.name.trim(),type:d.type,opening:d.opening,date:d.date,observations:[],payment:d.payment??null,rate:d.rate??null,paymentId:linked?.id??null,...contract});
 }else if(action==='debtBalance'){
  const x=p.debts.find(v=>v.id===d.id);fail(x&&money(d.amount)&&dateOK(d.date)&&d.date>=x.date&&d.date<=today,'Capital o fecha no válido.');
  x.observations=x.observations.filter(v=>v.date!==d.date);x.observations.push({date:d.date,amount:d.amount});x.observations.sort((a,b)=>a.date.localeCompare(b.date));
 }else throw Error('Acción de previsión no reconocida.');
 return e;
}
export function validatePaymentLink(e,m){
 if(!m.plannedId)return;
 const p=planning(e).payments.find(x=>x.id===m.plannedId);
 fail(p&&p.type===m.type&&p.account===m.account&&p.category===m.category&&paymentOccurs(p,monthOf(m.date)),'La previsión no coincide con el tipo, cuenta, categoría o mes del movimiento.');
 fail(!e.movements.some(x=>x.id!==m.id&&x.plannedId===p.id&&monthOf(x.date)===monthOf(m.date)),'Ya hay un movimiento vinculado a esta previsión en ese mes.');
}
