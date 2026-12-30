import {planning,monthOf,shiftMonth,monthlyPlan,budgetFor,actualMonth,debtStatus} from './economy-planning.js?v=0.14.3';
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const asOf=(r,d)=>r.date<=d?(r.observations??[]).filter(o=>o.date<=d).at(-1)?.amount??r.opening:null;
const lastOfMonth=m=>shiftMonth(m,1)+'-01';
export function financialAt(e,date){
 const accounts=e.accounts.filter(a=>a.date<=date),debts=planning(e).debts.filter(d=>d.date<=date);
 const total=sum(accounts.map(a=>asOf(a,date))),savings=sum(accounts.filter(a=>a.type==='saving').map(a=>asOf(a,date))),debt=sum(debts.map(d=>asOf(d,date)));
 const property=planning(e).property?.observations?.filter(o=>o.date<=date).at(-1)?.amount??null;
 return {total,savings,debt,financial:total-debt,property,patrimony:property===null?null:total+property-debt,hasAccounts:accounts.length>0};
}
export function historySeries(e,today,limit=12){
 const month=monthOf(today),dates=[...e.accounts.map(a=>a.date),...planning(e).debts.map(d=>d.date),...(planning(e).property?.observations??[]).map(o=>o.date)].filter(d=>d<=today).sort();
 if(!dates.length)return [];
 const samples=[];
 for(let i=limit-1;i>=0;i--){
  const m=shiftMonth(month,-i);if(m<monthOf(dates[0]))continue;
  const end=m===month?today:new Date(Date.parse(lastOfMonth(m)+'T00:00:00Z')-86400000).toISOString().slice(0,10);
  const x=financialAt(e,end),a=actualMonth(e,m),b=budgetFor(e,m,month);
  samples.push({month:m,...x,income:a.received,expense:a.spent,capacity:a.received-a.spent,budget:b?sum(Object.values(b.categories)):null});
 }
 return samples;
}
export function annualProjection(e,today,months=12){
 const m=monthOf(today),initial=financialAt(e,today);let balance=initial.total-initial.savings,complete=true;
 const points=[];
 for(let i=0;i<months;i++){
  const month=shiftMonth(m,i),p=monthlyPlan(e,month,today);
  // Future plans use no invented income if a budget is missing. Mark the
  // result incomplete, rather than reporting a misleading projected balance.
  complete&&=!!p.budget;const delta=p.forecastIncome-p.forecastExpense;balance+=delta;
  points.push({month,income:p.received+p.forecastIncome,expense:p.spent+p.forecastExpense,remaining:delta,projected:complete?balance:null,complete});
 }
 return {points,complete,closing:points.at(-1)?.projected??null,capacity:complete?sum(points.map(x=>x.income-x.expense)):null};
}
