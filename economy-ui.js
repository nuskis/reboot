import {EXPENSES,INCOMES,cents,moneyValue,accountStatus,historicalDifferences,totals,makePin,verifyPin} from './economy.js?v=0.16.0';
import {planning,monthOf,shiftMonth,budgetFor,monthlyPlan,availableUntilPayday,paymentOccurs,paymentStatus,recurringSuggestions,debtStatus,debtProjection,debtTotal} from './economy-planning.js?v=0.16.0';
import {financialAt,historySeries,annualProjection,chartLayout} from './economy-dashboard.js?v=0.16.0';
export function mountEconomy($,get,commit,nav,today){
 const root=$('economy-content'),eur=n=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n/100);
 let unlocked=null,hidden=false,screen='summary',selected=null,form=null,lastData=null,lastDate=null,busy=false,attempts=0,waitUntil=0;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(text,fn,cls='outline small')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
 let fieldId=0;
 const field=(label,node)=>{const group=el('div',null,'economy-field'),l=el('label',label);node.id='economy-field-'+(++fieldId);l.htmlFor=node.id;group.append(l,node);return group};
 const input=(type,value='',opts={})=>{const n=el('input');n.type=type;n.value=value;Object.assign(n,opts);return n};
 const select=(options,value)=>{const n=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;n.append(o)}if(value!=null)n.value=value;return n};
 const display=n=>hidden?'••••':eur(n);
 const current=()=>get()?.economyData;
 const fingerprint=p=>p?.salt+':'+p?.hash;
 const open=()=>unlocked&&unlocked===fingerprint(current()?.pin);
 function lock(){unlocked=null;hidden=false;form=null;screen='summary';selected=null;lastData=null;root.replaceChildren();if(nav.current()==='economy')render(true)}
 function go(s,id=null){screen=s;selected=id;form=null;render(true)}
 function problem(msg){const n=$('economy-message');if(n)n.textContent=msg;}
 function row(title,value,sub){const r=el('div',null,'economy-row');const col=el('div');col.append(el('strong',title));if(sub)col.append(el('p',sub,'muted'));r.append(col,el('strong',value));return r}
 function panel(title){const p=el('section',null,'food-panel');if(title)p.append(el('h3',title));root.append(p);return p}
 async function save(action,data,after){
   if(busy)return;busy=true;
   try{await commit(action,data,current());form=null;after?.();render(true)}
   catch(e){problem(e.message)}
   finally{busy=false}
 }
 function drawForm(title,build,submit){
   form=title;root.replaceChildren();root.append(btn('‹ Volver',()=>{form=null;render(true)}),el('h3',title));
   const f=el('form');root.append(f);const fields=build(f);const error=el('p','','notice');error.id='economy-message';error.setAttribute('role','status');f.append(error);
   const b=el('button','Guardar');b.type='submit';f.append(b);f.onsubmit=async ev=>{ev.preventDefault();try{await submit(fields)}catch(e){problem(e.message)}};
 }
 function pinPanel(e){
   const f=el('form'),p=input('password','',{inputMode:'numeric',autocomplete:e?'current-password':'new-password',required:true,pattern:'[0-9]{6,12}',maxLength:12});
   f.append(el('h3',e?'Economía bloqueada':'Configurar acceso a Economía'),field('PIN (6–12 cifras)',p));
   let repeat;if(!e){repeat=input('password','',{inputMode:'numeric',autocomplete:'new-password',required:true,pattern:'[0-9]{6,12}',maxLength:12});f.append(field('Repite el PIN',repeat),el('p','El PIN oculta el módulo en la interfaz; no cifra tus datos. No uses el PIN de tu banco.','muted'))}
   const err=el('p','','notice');err.id='economy-message';const b=el('button',e?'Desbloquear':'Crear PIN');b.type='submit';f.append(b,err);root.append(f);
   f.onsubmit=async ev=>{ev.preventDefault();if(busy)return;busy=true;const snapshot=current();try{
      if(Date.now()<waitUntil)throw Error('Espera unos segundos antes de volver a intentarlo.');
      if(snapshot){if(!await verifyPin(p.value,snapshot.pin)){if(++attempts>=5){waitUntil=Date.now()+30000;attempts=0}throw Error('PIN incorrecto.')}
        if(fingerprint(snapshot.pin)!==fingerprint(current()?.pin))throw Error('El PIN ha cambiado. Vuelve a abrir Economía.');
        unlocked=fingerprint(snapshot.pin);
      }else{if(p.value!==repeat.value)throw Error('Los PIN no coinciden.');const pin=await makePin(p.value);await commit('init',{pin},snapshot);unlocked=fingerprint(pin)}
      attempts=0;p.value='';if(repeat)repeat.value='';render(true)
    }catch(e){err.textContent=e.message;p.value=''}finally{busy=false}};
 }
 function accountForm(a){
   drawForm(a?'Editar cuenta':'Añadir cuenta',f=>{
     const name=input('text',a?.name??'',{required:true,maxLength:100}),type=select([['current','Cuenta bancaria'],['saving','Cuenta de ahorro']],a?.type),date=input('date',a?.date??today(),{required:true}),opening=input('text',moneyValue(a?.opening),{inputMode:'decimal',required:true});
     f.append(field('Nombre de la cuenta',name),field('Tipo de cuenta',type),field('Fecha del saldo inicial',date),field('Saldo inicial (€)',opening),el('p','Saldo al empezar a registrar movimientos en esa fecha.','muted'));return {name,type,date,opening};
   },async x=>save(a?'editAccount':'account',{id:a?.id??crypto.randomUUID(),name:x.name.value,type:x.type.value,date:x.date.value,opening:cents(x.opening.value)},()=>{screen='accounts'}));
 }
 function balanceForm(accounts){
   drawForm('Actualizar saldos',f=>{
     const date=input('date',today(),{required:true,max:today()});f.append(field('Fecha del saldo',date));const entries=accounts.map(a=>{
       const n=input('text','',{inputMode:'decimal',placeholder:moneyValue(accountStatus(current(),a).actual)});f.append(field(a.name+' · saldo real (€)',n),btn('Sin cambios: '+a.name,()=>{n.value=moneyValue(accountStatus(current(),a).actual)}));return {a,n};
     });f.append(el('p','Deja en blanco las cuentas que no revises. Si el saldo no ha cambiado, puedes confirmarlo igualmente.','muted'));return {date,entries};
   },async x=>save('observe',{date:x.date.value,balances:x.entries.filter(z=>z.n.value.trim()!=='').map(z=>({id:z.a.id,amount:cents(z.n.value)}))},()=>{screen=accounts.length===1?'detail':'accounts';selected=accounts.length===1?accounts[0].id:null}));
 }
 function movementForm(e,a,m){
   drawForm(m?'Editar movimiento':'Registrar movimiento',f=>{
     const names=e.accounts.map(x=>[x.id,x.name]),type=select([['expense','Gasto'],['income','Ingreso'],['transfer','Transferencia']],m?.type??'expense'),account=select(names,m?.account??a?.id),to=select(names,m?.to),category=select([],null),date=input('date',m?.date??today(),{required:true,max:today()}),amount=input('text',moneyValue(m?.amount),{inputMode:'decimal',required:true}),concept=input('text',m?.concept??'',{maxLength:160});
     const toLabel=field('Cuenta de destino',to),catLabel=field('Categoría',category);
     const link=select([],null),linkLabel=field('Previsión vinculada (opcional)',link);
     function links(){const old=link.value||m?.plannedId;link.replaceChildren();const blank=el('option','Ninguna');blank.value='';link.append(blank);for(const p of planning(e).payments.filter(p=>p.type===type.value&&p.account===account.value&&p.category===category.value&&date.value&&paymentOccurs(p,monthOf(date.value))&&!e.movements.some(x=>x.id!==m?.id&&x.plannedId===p.id&&monthOf(x.date)===monthOf(date.value)))){const opt=el('option',p.name+' · '+eur(p.amount));opt.value=p.id;link.append(opt)}link.value=[...link.options].some(o=>o.value===old)?old:'';linkLabel.hidden=type.value==='transfer'||link.options.length===1;}
     function categories(value){category.replaceChildren();const blank=el('option','Selecciona');blank.value='';category.append(blank);for(const n of type.value==='income'?INCOMES:EXPENSES){const opt=el('option',n);opt.value=n;category.append(opt)}category.value=value??'';catLabel.hidden=type.value==='transfer';toLabel.hidden=type.value!=='transfer';category.required=type.value!=='transfer';links();}
     type.onchange=()=>categories();account.onchange=category.onchange=date.onchange=links;categories(m?.category);
     f.append(field('Tipo',type),field('Cuenta de origen / cuenta',account),toLabel,field('Importe (€)',amount),catLabel,field('Concepto (opcional)',concept),field('Fecha',date),linkLabel,el('p','Vincula una cuota o previsión al movimiento real para no contarla dos veces.','muted'));return {type,account,to,category,date,amount,concept,link};
   },async x=>save(m?'editMovement':'movement',{id:m?.id??crypto.randomUUID(),type:x.type.value,account:x.account.value,to:x.to.value,category:x.category.value,date:x.date.value,amount:cents(x.amount.value),concept:x.concept.value,plannedId:x.link.value},()=>{screen=a?'detail':'movements';selected=a?.id??null}));
 }
 function movementRows(e,a){
   const list=e.movements.filter(m=>!a||m.account===a.id||m.to===a.id).sort((a,b)=>b.date.localeCompare(a.date));
   if(!list.length){root.append(el('p','Sin movimientos registrados.','muted'));return}
   for(const m of list){
     const p=panel(),from=e.accounts.find(x=>x.id===m.account),to=e.accounts.find(x=>x.id===m.to),name=m.concept||m.category||'Transferencia';
     const sign=m.type==='transfer'?(a?.id===m.to?'+':a? '−':''):m.type==='income'?'+':'−';
     p.append(row(name,hidden?'••••':sign+eur(m.amount),m.date+' · '+(m.type==='transfer'?from.name+' → '+to.name:from.name+' · '+m.category)));
     if(m.plannedId)p.append(el('p','Previsión vinculada: '+(planning(e).payments.find(x=>x.id===m.plannedId)?.name??'Anterior'),'muted'));
     if(!hidden){const acts=el('div',null,'quick-actions');acts.append(btn('Editar',()=>movementForm(e,a,m)),btn('Eliminar',()=>{drawForm('Eliminar movimiento',f=>{f.append(el('p','Se recalcularán las diferencias de los saldos confirmados.'));return null},()=>save('deleteMovement',{id:m.id}));}));p.append(acts)}
   }
 }
 function budgetForm(e,month=monthOf(today())){
   const b=budgetFor(e,month,monthOf(today()));
   drawForm('Presupuesto mensual',f=>{
     const income=input('text',moneyValue(b?.income),{inputMode:'decimal',required:true});f.append(field('Ingresos mensuales estimados (€)',income),el('p','Límites de referencia por categoría. Los meses siguientes se estimarán a partir de los movimientos registrados sin aumentar los límites autorizados.','muted'));
     const categories=EXPENSES.map(k=>{const n=input('text',moneyValue(b?.categories[k]),{inputMode:'decimal',placeholder:'0'});f.append(field(k+' (€)',n));return [k,n]});return {income,categories};
   },x=>save('budget',{month,income:cents(x.income.value),categories:Object.fromEntries(x.categories.map(([k,n])=>[k,n.value.trim()?cents(n.value):0]))}));
 }
 function paymentForm(e,p){
   drawForm('Previsión de pago o ingreso',f=>{
     const name=input('text',p?.name??'',{required:true,maxLength:100}),type=select([['expense','Gasto'],['income','Ingreso']],p?.type),account=select(e.accounts.map(a=>[a.id,a.name]),p?.account),category=select([],null),amount=input('text',moneyValue(p?.amount),{required:true,inputMode:'decimal'}),day=input('number',p?.day??1,{min:1,max:31,required:true}),start=input('month',p?.start??monthOf(today()),{min:monthOf(today()),required:true}),frequency=select([['monthly','Mensual'],['once','Extraordinario (una vez)']],p?.frequency),end=input('month',p?.end??'');
     const refresh=cat=>{category.replaceChildren();for(const k of type.value==='expense'?EXPENSES:INCOMES){const o=el('option',k);o.value=k;category.append(o)}if(cat)category.value=cat};type.onchange=()=>refresh();refresh(p?.category);
     f.append(field('Concepto',name),field('Tipo',type),field('Cuenta',account),field('Categoría',category),field('Importe previsto (€)',amount),field('Día del mes',day),field('Primer mes',start),field('Frecuencia',frequency),field('Último mes (opcional)',end),el('p','Solo previsión. No crea movimientos. Confirma su pago vinculando el movimiento real.','muted'));return {name,type,account,category,amount,day,start,frequency,end};
   },x=>save('payment',{id:p?.id??crypto.randomUUID(),name:x.name.value,type:x.type.value,account:x.account.value,category:x.category.value,amount:cents(x.amount.value),day:Number(x.day.value),start:x.start.value,frequency:x.frequency.value,end:x.end.value||null}));
 }
 function debtForm(e,d){
   drawForm(d?'Editar deuda':'Añadir hipoteca o préstamo',f=>{
     const name=input('text',d?.name??'',{required:true,maxLength:100}),type=select([['mortgage','Hipoteca'],['loan','Préstamo personal']],d?.type),date=input('date',d?.date??today(),{required:true,max:today(),disabled:!!d}),opening=input('text',moneyValue(d?.opening),{inputMode:'decimal',required:true,disabled:!!d}),payment=input('text',moneyValue(d?.payment),{inputMode:'decimal'}),rate=input('text',d?.rate==null?'':moneyValue(d.rate),{inputMode:'decimal'}),link=select([['','Sin vincular'],...planning(e).payments.filter(p=>p.type==='expense'&&p.category==='Deudas').map(p=>[p.id,p.name])],d?.paymentId),original=input('text',moneyValue(d?.original),{inputMode:'decimal'}),maturity=input('date',d?.maturity??''),earlyFee=select([['','Sin confirmar'],['no','No'],['yes','Sí']],d?.earlyFee==null?'':d.earlyFee?'yes':'no');
     f.append(field('Nombre',name),field('Tipo de deuda',type),field('Fecha del capital inicial',date),field('Capital pendiente inicial (€)',opening),field('Cuota mensual (€), opcional',payment),field('TIN anual (%), opcional',rate),field('Cuota prevista vinculada',link),field('Capital contratado (€), opcional',original),field('Vencimiento contractual (opcional)',maturity),field('Comisión de amortización anticipada',earlyFee),el('p','Confirma el capital pendiente cada mes. La cuota solo se suma a la previsión si está vinculada a un gasto previsto; no se duplica.','muted'));return {name,type,date,opening,payment,rate,link,original,maturity,earlyFee};
   },x=>save('debt',{id:d?.id??crypto.randomUUID(),name:x.name.value,type:x.type.value,date:x.date.value,opening:cents(x.opening.value),payment:x.payment.value.trim()?cents(x.payment.value):null,rate:x.rate.value.trim()?cents(x.rate.value):null,paymentId:x.link.value,original:x.original.value.trim()?cents(x.original.value):null,maturity:x.maturity.value||null,earlyFee:x.earlyFee.value?x.earlyFee.value==='yes':null}));
 }
 function debtBalanceForm(d){
   drawForm('Confirmar capital pendiente',f=>{const date=input('date',today(),{max:today(),required:true}),amount=input('text','',{inputMode:'decimal',required:true});f.append(field('Fecha de confirmación',date),field('Capital pendiente (€)',amount));return {date,amount};},x=>save('debtBalance',{id:d.id,date:x.date.value,amount:cents(x.amount.value)}));
 }
 function budgetsScreen(e){
   const m=selected??monthOf(today()),x=monthlyPlan(e,m,today()),p=panel('Presupuesto '+m);
   const actions=el('div',null,'quick-actions');actions.append(btn('Mes anterior',()=>go('budgets',shiftMonth(m,-1))),btn('Mes siguiente',()=>go('budgets',shiftMonth(m,1))));p.append(actions);
   if(x.budget){p.append(row('Presupuesto total',display(Object.values(x.budget.categories).reduce((a,b)=>a+b,0))),row('Gasto real',display(x.spent)),row('Presupuesto restante',display(x.remaining)),row('Ingresos reales',display(x.received)),row('Ingresos previstos',display(x.forecastIncome+x.received)),el('p',x.budget.source,'muted'));for(const k of EXPENSES){const limit=x.budget.categories[k]??0,actual=x.expense[k]??0;if(limit||actual)p.append(row(k,display(limit-actual),'Gasto: '+display(actual)+' · Límite: '+display(limit)))}}
   else p.append(el('p','Sin presupuesto configurado para este mes.','muted'),row('Gasto real',display(x.spent)),row('Ingresos reales',display(x.received)));
   if(!hidden&&m>=monthOf(today()))p.append(btn(x.budget?'Editar límites de referencia':'Configurar presupuesto',()=>budgetForm(e,m),'food-primary'));
   if(m===monthOf(today())){const f=panel('Previsión de cierre');f.append(row('Gastos pendientes estimados',display(x.forecastExpense)),row('Ingresos pendientes estimados',display(x.forecastIncome)),row('Remanente previsto en cuentas bancarias',display(x.projected)),row('Capacidad de ahorro estimada',display(x.capacity)),el('p','Estimación sobre los últimos saldos confirmados, sin incluir cuentas de ahorro. Los movimientos pendientes de conciliar pueden cambiarla.','muted'));}
 }
 function paymentsScreen(e){
   const month=selected??monthOf(today()),x=monthlyPlan(e,month,today()),p=panel('Previsiones '+month);
   p.append(btn('Mes anterior',()=>go('payments',shiftMonth(month,-1))),btn('Mes siguiente',()=>go('payments',shiftMonth(month,1))));
   if(!hidden&&e.accounts.length)p.append(btn('Añadir previsión',()=>paymentForm(e),'food-primary'));
   if(!x.payments.length)p.append(el('p','Sin pagos o ingresos previstos para este mes.','muted'));
   for(const v of x.payments){const a=panel();a.append(row(v.name,display(v.amount),v.date+' · '+(v.type==='income'?'Ingreso':'Gasto')+' · '+(v.frequency==='once'?'Extraordinario':'Mensual')),el('p',v.paid?'Movimiento vinculado · importe real '+display(v.actual):v.date<today()?'Pendiente de confirmar (fecha pasada)':'Pendiente de confirmar','muted'));if(!hidden&&month===monthOf(today())){if(v.start>=month&&!v.paid)a.append(btn('Editar previsión',()=>paymentForm(e,v)));a.append(btn('Finalizar previsión',()=>drawForm('Finalizar previsión',f=>{f.append(el('p','Se dejará de prever este pago. Los movimientos reales se conservan.'));return null},()=>save('endPayment',{id:v.id}))));}}
   if(month===monthOf(today())){const suggestions=recurringSuggestions(e,month);if(suggestions.length){const s=panel('Posibles recurrentes');for(const v of suggestions){s.append(row(v.name,display(v.amount),'Detectado en los dos meses anteriores'));if(!hidden)s.append(btn('Confirmar previsión',()=>paymentForm(e,v)));}}}
 }
 function debtsScreen(e){
   const p=panel('Deuda total pendiente');p.append(row('Capital confirmado',display(debtTotal(e))));if(!hidden)p.append(btn('Añadir hipoteca o préstamo',()=>debtForm(e),'food-primary'));
   for(const d of planning(e).debts){const x=debtStatus(d),estimate=debtProjection(d),a=panel(d.name);a.append(row(d.type==='mortgage'?'Hipoteca':'Préstamo personal',display(x.balance),x.date),el('p',monthOf(x.date)===monthOf(today())?'Capital de este mes':'Pendiente de revisión mensual','muted'));if(d.original!=null)a.append(row('Capital contratado',display(d.original)));if(d.maturity)a.append(row('Vencimiento contractual',d.maturity));if(d.earlyFee!=null)a.append(row('Comisión de amortización anticipada',d.earlyFee?'Sí':'No'));if(d.payment!=null)a.append(row('Cuota mensual',display(d.payment)));if(d.rate!=null)a.append(row('TIN anual',hidden?'••••':moneyValue(d.rate)+' %'));if(estimate)a.append(row('Plazo estimado',hidden?'••••':estimate.months+' meses'),row('Intereses estimados',display(estimate.interest)),el('p','Simulación de tipo fijo, cuota constante y sin comisiones.','muted'));else a.append(el('p','No hay condiciones suficientes para estimar la amortización.','muted'));if(d.payment!=null&&!planning(e).payments.some(p=>p.id===d.paymentId&&paymentOccurs(p,monthOf(today()))))a.append(el('p','Cuota no vinculada a la previsión mensual.','muted'));if(!hidden)a.append(btn('Confirmar capital pendiente',()=>debtBalanceForm(d)),btn('Editar deuda',()=>debtForm(e,d)));if(d.observations.length){const h=el('details');h.append(el('summary','Histórico de capital'));for(const v of d.observations.slice().reverse())h.append(row(v.date,display(v.amount)));a.append(h)}}
 }
 function propertyForm(e){
   const property=planning(e).property;
   drawForm('Valor de la vivienda',f=>{
     const date=input('date',today(),{required:true,max:today()}),amount=input('text',moneyValue(property?.observations.at(-1)?.amount),{required:true,inputMode:'decimal'}),purchase=input('text',moneyValue(property?.purchase),{inputMode:'decimal'});
     f.append(field('Fecha de valoración',date),field('Valor de mercado estimado (€)',amount),field('Precio de compra (€), opcional',purchase),el('p','Estimación manual, no tasación. Los valores anteriores se conservan.','muted'));return {date,amount,purchase};
   },x=>save('property',{date:x.date.value,amount:cents(x.amount.value),purchase:x.purchase.value.trim()?cents(x.purchase.value):null}));
 }
 function assetsScreen(e){
   const x=financialAt(e,today()),p=panel('Patrimonio');p.append(row('Saldo de cuentas',display(x.total)),row('Deuda pendiente',display(x.debt)),row('Posición financiera neta',display(x.financial)),row('Vivienda estimada',x.property==null?'Sin valoración':display(x.property)),row('Patrimonio neto estimado',x.patrimony==null?'Sin valoración':display(x.patrimony)));
   const property=planning(e).property;if(property?.purchase!=null)p.append(row('Precio de compra',display(property.purchase)));
   if(!hidden)p.append(btn('Actualizar valor de vivienda',()=>propertyForm(e),'food-primary'));
   if(property?.observations.length){const h=el('details');h.append(el('summary','Histórico de valoraciones'));for(const o of property.observations.slice().reverse())h.append(row(o.date,display(o.amount)));p.append(h)}
 }
 // Compact temporal charts. Numeric values remain available in a disclosure,
 // and privacy mode does not mount any graph or financial data in the DOM.
 function chart(title,points,series,note,type='line'){
   const p=panel(title);if(hidden){p.append(el('p','Importes ocultos','muted'));return;}
   const l=chartLayout(points,series,type);if(!l){p.append(el('p','Todavía no hay datos.','muted'));return;}
   const {points:months,series:active,lo,hi,ticks}=l,ns='http://www.w3.org/2000/svg';
   const svg=(tag,attrs={},label)=>{const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(label!=null)node.textContent=label;return node};
   const width=320,height=174,left=52,right=10,top=10,bottom=145,step=(width-left-right)/months.length;
   const X=i=>left+step*(i+.5),Y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
   const colors={income:'#65d1c7',expense:'#f19887',saving:'#a4b8f5'};
   const hue=s=>colors[s.color]??colors.income,fmt=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}),labels=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
   const graph=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':title+' · '+months[0].month+' a '+months.at(-1).month,class:'economy-plot'});
   for(const v of ticks){const y=Y(v);graph.append(svg('line',{x1:left,y1:y,x2:width-right,y2:y,class:v===0?'economy-axis-zero':'economy-axis-grid'}),svg('text',{x:left-5,y:y+3,'text-anchor':'end',class:'economy-axis-label'},fmt.format(v/100)));}
   graph.append(svg('text',{x:3,y:9,class:'economy-axis-label'},'€'));
   const labelsCount=Math.min(6,months.length),labelIndices=new Set(Array.from({length:labelsCount},(_,i)=>labelsCount===1?0:Math.round(i*(months.length-1)/(labelsCount-1))));
   for(const [i,m] of months.entries())if(labelIndices.has(i)){
     const mm=Number(m.month.slice(5,7)),year=m.month.slice(2,4);
     graph.append(svg('text',{x:X(i),y:bottom+15,'text-anchor':'middle',class:'economy-axis-label'},labels[mm-1]+(mm===1?' '+year:'')));
   }
   if(type==='bar'){
     const group=Math.min(36,step*.76),barW=group/active.length;
     for(const [i,m] of months.entries())for(const [j,s] of active.entries()){
       const v=m[s.key];if(!Number.isFinite(v))continue;
       const y=Y(v),zero=Y(0),bar=svg('rect',{x:X(i)-group/2+j*barW+1,y:Math.min(y,zero),width:Math.max(1,barW-2),height:Math.abs(zero-y),rx:1.5,fill:v<0?colors.expense:hue(s),class:'economy-plot-bar'});
       bar.append(svg('title',{},m.month+' · '+s.name+': '+eur(v)));graph.append(bar);
     }
   }else{
     for(const s of active){
       let segment=[];
       const finish=()=>{if(segment.length>1)graph.append(svg('polyline',{points:segment.map(v=>v.join(',')).join(' '),fill:'none',stroke:hue(s),'stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round',class:'economy-plot-trend'}));segment=[]};
       for(const [i,m] of months.entries()){const v=m[s.key];if(!Number.isFinite(v)){finish();continue;}segment.push([X(i),Y(v)]);}finish();
       for(const [i,m] of months.entries()){const v=m[s.key];if(!Number.isFinite(v))continue;const dot=svg('circle',{cx:X(i),cy:Y(v),r:3,fill:hue(s),class:'economy-plot-point'});dot.append(svg('title',{},m.month+' · '+s.name+': '+eur(v)));graph.append(dot);}
     }
   }
   p.append(graph);
   const legend=el('div',null,'economy-legend');
   for(const s of active){const item=el('span',null,'economy-legend-item'),swatch=el('i');swatch.style.background=hue(s);item.append(swatch,el('span',s.name));legend.append(item);}
   if(type==='bar'&&active.length===1&&lo<0){const item=el('span',null,'economy-legend-item'),swatch=el('i');swatch.style.background=colors.expense;item.append(swatch,el('span','Déficit'));legend.append(item);}
   p.append(legend);
   if(type==='line'&&active.every(s=>months.filter(m=>Number.isFinite(m[s.key])).length<2))p.append(el('p','Solo hay un dato por serie. Aún no se puede ver una tendencia.','muted'));
   const detail=el('details',null,'economy-chart-details');detail.append(el('summary','Ver importes mensuales'));
   const table=el('table',null,'economy-chart-table'),thead=el('thead'),header=el('tr');header.append(el('th','Mes'));for(const s of active)header.append(el('th',s.name));thead.append(header);table.append(thead);
   const tbody=el('tbody');for(const m of months){const tr=el('tr');const th=el('th',m.month,'economy-chart-month');th.scope='row';tr.append(th);for(const s of active)tr.append(el('td',Number.isFinite(m[s.key])?eur(m[s.key]):'—'));tbody.append(tr);}table.append(tbody);const wrap=el('div',null,'economy-chart-table-wrap');wrap.append(table);detail.append(wrap);p.append(detail);
   if(note)p.append(el('p',note,'muted'));
 }
 function forecastScreen(e){
    const annual=annualProjection(e,today()),long=annualProjection(e,today(),60),p=panel('Previsión de los próximos 12 meses');
    p.append(row('Saldo bancario previsto al cierre',annual.closing==null?'Sin presupuesto':display(annual.closing)),row('Capacidad de ahorro estimada',annual.capacity==null?'Sin presupuesto':display(annual.capacity)),row('Escenario de saldo a 5 años',long.closing==null?'Sin presupuesto':display(long.closing)),el('p','Escenario de referencia con presupuestos y pagos previstos constantes; no contempla inflación ni ingresos no registrados.','muted'),el('p','Estimación, no genera movimientos. No incluye ingresos no previstos ni modifica tus saldos. No incluye una amortización anticipada.','muted'));
    chart('Ingresos y gastos previstos',annual.points,[{key:'income',name:'Ingresos',color:'income'},{key:'expense',name:'Gastos',color:'expense'}],'','bar');
    chart('Saldo bancario proyectado',annual.points,[{key:'projected',name:'Saldo',color:'income'}]);
 }
 function setupForm(){
   drawForm('Configuración inicial',f=>{const json=el('textarea');json.rows=5;json.required=true;json.maxLength=65536;f.append(field('Configuración JSON',json),el('p','Solo se admite una configuración inicial sin movimientos históricos. No sobrescribe cuentas ni presupuestos existentes.','muted'));return {json};},x=>{let payload;try{payload=JSON.parse(x.json.value)}catch{throw Error('El texto no es un JSON válido.')}return save('setup',payload);});
 }
 function historyForm(){drawForm('Cargar histórico',f=>{const json=el('textarea');json.rows=5;json.required=true;json.maxLength=65536;f.append(field('Histórico JSON',json),el('p','Solo estadísticas de meses anteriores a la apertura. No modifica saldos, movimientos, deudas ni presupuestos.','muted'));return {json};},x=>{let payload;try{payload=JSON.parse(x.json.value)}catch{throw Error('El texto no es un JSON válido.')}return save('importHistory',payload);});}
 function dashboard(e){
   const x=totals(e),b=monthlyPlan(e,monthOf(today()),today()),f=financialAt(e,today()),cash=availableUntilPayday(e,today());
   const controls=el('div',null,'economy-toolbar');
   const emptySetup=!e.accounts.length&&!e.movements.length&&!e.planning?.budgets?.length&&!e.planning?.payments?.length&&!e.planning?.debts?.length&&!e.planning?.property;
   if(!hidden){
     if(emptySetup)controls.append(btn('Configuración inicial',setupForm,'food-primary'));
     else controls.append(btn(e.accounts.length?'Actualizar saldos':'Añadir primera cuenta',()=>e.accounts.length?balanceForm(e.accounts):accountForm(),'food-primary'));
     if(e.accounts.length)controls.append(btn('Registrar movimiento',()=>movementForm(e,null)));
   }
   const menu=el('div',null,'economy-management');menu.id='economy-management-menu';menu.hidden=true;
   const toggle=btn('Gestión',()=>setMenu(menu.hidden));toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',menu.id);
   function setMenu(open){menu.hidden=!open;toggle.setAttribute('aria-expanded',String(open))}
   menu.onkeydown=ev=>{if(ev.key==='Escape'){setMenu(false);toggle.focus();ev.stopPropagation()}};
   controls.append(toggle);root.append(controls,menu);
   if(!hidden&&emptySetup)menu.append(btn('Añadir primera cuenta',()=>accountForm()));
   menu.append(btn('Cuentas',()=>go('accounts')),btn('Movimientos',()=>go('movements')),btn('Presupuestos',()=>go('budgets')),btn('Pagos y suscripciones',()=>go('payments')),btn('Hipoteca y préstamos',()=>go('debts')),btn('Patrimonio',()=>go('assets')),btn('Previsión anual',()=>go('forecast')),btn(hidden?'Mostrar importes':'Ocultar importes',()=>{hidden=!hidden;form=null;render(true)}),btn('Bloquear',lock));
   if(!hidden&&e.accounts.length)menu.append(btn('Cargar histórico',historyForm));
   const p=panel('Resumen económico');p.append(row('Dinero disponible tras obligaciones',display(cash.available),cash.payday?'Hasta la próxima nómina · '+cash.until:'Próximos 30 días · sin nómina fechada'),row('Obligaciones pendientes',display(cash.pending),'Pagos previstos sin confirmar hasta '+cash.until),row('Saldo total',display(x.total)),row('Ahorro total',display(x.savings)),row('Remanente previsto',b.budget?display(b.projected):'Sin presupuesto'),row('Deuda total pendiente',display(f.debt)),row('Presupuesto restante',b.remaining==null?'Sin presupuesto':display(b.remaining)),row('Diferencias pendientes de conciliar',display(x.difference)),row('Posición financiera neta',display(f.financial)),row('Patrimonio neto estimado',f.patrimony==null?'Sin valoración':display(f.patrimony)));
   if(!e.accounts.length)p.append(el('p','Todavía no hay saldos de apertura registrados.','muted'));
   if(!b.budget){const next=planning(e).budgets.map(b=>b.month).filter(m=>m>monthOf(today())).sort()[0];p.append(el('p',next?'Presupuesto configurado desde '+next+'.':'Presupuesto inicial aún sin configurar.','muted'));}
   const series=historySeries(e,today(),e.historicalMonths?.length?12:6);
   if(!series.length){panel('Evolución económica').append(el('p','Las gráficas aparecerán al registrar los primeros datos.','muted'));return;}
   const archive=e.historicalMonths??[],hasHistory=archive.length>0;
   chart('Evolución de saldo y ahorro',series,[...(hasHistory?[{key:'current',name:'Corrientes con extracto',color:'expense'}]:[]),{key:'total',name:'Saldo total',color:'income'},{key:'savings',name:'Ahorro total',color:'saving'}],hasHistory?'Histórico: solo las cuentas corrientes con extracto. Saldo y ahorro totales desde la apertura.':'Último saldo confirmado de cada cuenta.');
   chart('Ingresos y gastos mensuales',series,[{key:'income',name:'Ingresos',color:'income'},{key:'expense',name:'Gastos',color:'expense'}],hasHistory?'Extractos hasta '+archive.at(-1).through+'; después, movimientos registrados. Histórico estimado, sin traspasos propios, refinanciaciones ni importes sin identificar.':'','bar');
   if(hasHistory&&!hidden&&series.some(v=>v.uncertain)){const last=root.lastElementChild,detail=el('details',null,'economy-chart-details');detail.append(el('summary','Importes sin clasificar'));for(const x of series.filter(v=>v.uncertain))detail.append(el('p',x.month+' · importe sin clasificar: '+display(x.uncertain),'muted'));last.append(detail);}

   chart('Evolución de deuda',series,[{key:'debt',name:'Deuda',color:'expense'}],'Últimos capitales confirmados.');
   chart('Evolución del patrimonio',series.filter(x=>x.patrimony!=null),[{key:'patrimony',name:'Patrimonio',color:'income'}]);
   chart('Presupuesto frente a gasto real',series.filter(x=>x.budget!=null),[{key:'budget',name:'Presupuesto',color:'saving'},{key:'expense',name:'Gasto real',color:'expense'}],'','bar');
   chart('Capacidad de ahorro mensual',series,[{key:'capacity',name:'Ingresos menos gastos',color:'income'}],hasHistory?'Ingresos menos gastos del histórico estimado y movimientos registrados; no equivale al ahorro real.':'Movimientos registrados; el mes actual puede estar incompleto.','bar');
 }
 function render(force=false){
   if(nav.current()!=='economy'){if(unlocked||form)lock();return}
   const e=current(),same=e===lastData||JSON.stringify(e)===JSON.stringify(lastData);if(!force&&same&&(lastDate===today()||form))return;
   if(!force&&form){if(lastData!==e){form=null;problem('Los datos han cambiado. Revisa el movimiento.');}else return}
   lastData=e;lastDate=today();root.replaceChildren();
   if(!open()){unlocked=null;form=null;pinPanel(e);return}
   const toolbar=el('div',null,'quick-actions');
   if(screen!=='summary'){toolbar.append(btn(hidden?'Mostrar importes':'Ocultar importes',()=>{hidden=!hidden;form=null;render(true)}),btn('Bloquear',lock));root.append(toolbar);}
   const message=el('p','','notice');message.id='economy-message';message.setAttribute('role','status');root.append(message);
   if(screen!=='summary')root.append(btn('‹ Resumen',()=>go('summary')));
   if(screen==='summary'){
     dashboard(e);
   }else if(screen==='assets'){assetsScreen(e)}else if(screen==='forecast'){forecastScreen(e)}else if(screen==='budgets'){budgetsScreen(e)}else if(screen==='payments'){paymentsScreen(e)}else if(screen==='debts'){debtsScreen(e)}else if(screen==='accounts'){
     if(!hidden){root.append(btn('Añadir cuenta',()=>accountForm(),'food-primary'));if(e.accounts.length)root.append(btn('Actualizar saldos',()=>balanceForm(e.accounts),'food-primary'))}
     if(!e.accounts.length)root.append(el('p','No hay cuentas todavía.','muted'));
     for(const a of e.accounts){const x=accountStatus(e,a),p=panel();p.append(row(a.name,display(x.actual),(a.type==='saving'?'Ahorro':'Bancaria')+' · '+x.date),el('p',!x.observed?'Saldo inicial · pendiente de actualizar':x.difference===0?'Conciliada a esa fecha':'Pendiente de conciliar: '+display(x.difference),'muted'),btn('Ver cuenta',()=>go('detail',a.id)))}
   }else if(screen==='detail'){
     const a=e.accounts.find(x=>x.id===selected);if(!a){go('accounts');return}const x=accountStatus(e,a),p=panel(a.name);
     p.append(row('Saldo real',display(x.actual),x.date),row('Saldo contable',display(x.ledger)),row('Diferencia a fecha del saldo real',display(x.difference)),el('p',!x.observed?'Saldo inicial. Actualiza el saldo real para conciliar.':x.difference===0?'Conciliada a esa fecha':'Registra los movimientos reales que falten.','muted'));
     if(!hidden){p.append(btn('Actualizar saldo',()=>balanceForm([a])),btn('Registrar movimiento',()=>movementForm(e,a),'food-primary'),btn('Editar cuenta',()=>accountForm(a)))}
     const history=historicalDifferences(e,a);if(history.length){const h=el('details');h.append(el('summary','Histórico de saldos'));for(const o of history.slice().reverse())h.append(row(o.date,display(o.amount),'Diferencia: '+display(o.difference)));p.append(h)}
     movementRows(e,a)
   }else if(screen==='movements'){
     if(!hidden&&e.accounts.length)root.append(btn('Registrar movimiento',()=>movementForm(e,null),'food-primary'));movementRows(e,null)
   }
 }
 window.addEventListener('pagehide',lock);
 return {render,lock,hasDraft:()=>nav.current()==='economy'&&!!form};
}
