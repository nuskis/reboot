import {EXPENSES,INCOMES,cents,moneyValue,accountStatus,historicalDifferences,totals,makePin,verifyPin} from './economy.js?v=0.14.1';
import {planning,monthOf,shiftMonth,budgetFor,monthlyPlan,paymentOccurs,paymentStatus,recurringSuggestions,debtStatus,debtProjection,debtTotal} from './economy-planning.js?v=0.14.1';
export function mountEconomy($,get,commit,nav,today){
 const root=$('economy-content'),eur=n=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n/100);
 let unlocked=null,hidden=false,screen='summary',selected=null,form=null,lastData=null,busy=false,attempts=0,waitUntil=0;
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
 function budgetForm(e){
   const month=monthOf(today()),b=budgetFor(e,month);
   drawForm('Presupuesto mensual',f=>{
     const income=input('text',moneyValue(b?.income),{inputMode:'decimal',required:true});f.append(field('Ingresos mensuales estimados (€)',income),el('p','Límites de referencia por categoría. Los meses siguientes se estimarán a partir de los movimientos registrados sin aumentar los límites autorizados.','muted'));
     const categories=EXPENSES.map(k=>{const n=input('text',moneyValue(b?.categories[k]),{inputMode:'decimal',placeholder:'0'});f.append(field(k+' (€)',n));return [k,n]});return {income,categories};
   },x=>save('budget',{month,income:cents(x.income.value),categories:Object.fromEntries(x.categories.map(([k,n])=>[k,n.value.trim()?cents(n.value):0]))}));
 }
 function paymentForm(e,p){
   drawForm('Previsión de pago o ingreso',f=>{
     const name=input('text',p?.name??'',{required:true,maxLength:100}),type=select([['expense','Gasto'],['income','Ingreso']],p?.type),account=select(e.accounts.map(a=>[a.id,a.name]),p?.account),category=select([],null),amount=input('text',moneyValue(p?.amount),{required:true,inputMode:'decimal'}),day=input('number',p?.day??1,{min:1,max:31,required:true}),start=input('month',p?.start??monthOf(today()),{min:monthOf(today()),required:true}),frequency=select([['monthly','Mensual'],['once','Extraordinario (una vez)']],p?.frequency);
     const refresh=cat=>{category.replaceChildren();for(const k of type.value==='expense'?EXPENSES:INCOMES){const o=el('option',k);o.value=k;category.append(o)}if(cat)category.value=cat};type.onchange=()=>refresh();refresh(p?.category);
     f.append(field('Concepto',name),field('Tipo',type),field('Cuenta',account),field('Categoría',category),field('Importe previsto (€)',amount),field('Día del mes',day),field('Primer mes',start),field('Frecuencia',frequency),el('p','Solo previsión. No crea movimientos. Confirma su pago vinculando el movimiento real.','muted'));return {name,type,account,category,amount,day,start,frequency};
   },x=>save('payment',{id:p?.id??crypto.randomUUID(),name:x.name.value,type:x.type.value,account:x.account.value,category:x.category.value,amount:cents(x.amount.value),day:Number(x.day.value),start:x.start.value,frequency:x.frequency.value}));
 }
 function debtForm(e,d){
   drawForm(d?'Editar deuda':'Añadir hipoteca o préstamo',f=>{
     const name=input('text',d?.name??'',{required:true,maxLength:100}),type=select([['mortgage','Hipoteca'],['loan','Préstamo personal']],d?.type),date=input('date',d?.date??today(),{required:true,max:today(),disabled:!!d}),opening=input('text',moneyValue(d?.opening),{inputMode:'decimal',required:true,disabled:!!d}),payment=input('text',moneyValue(d?.payment),{inputMode:'decimal'}),rate=input('text',d?.rate==null?'':moneyValue(d.rate),{inputMode:'decimal'}),link=select([['','Sin vincular'],...planning(e).payments.filter(p=>p.type==='expense'&&p.category==='Deudas').map(p=>[p.id,p.name])],d?.paymentId);
     f.append(field('Nombre',name),field('Tipo de deuda',type),field('Fecha del capital inicial',date),field('Capital pendiente inicial (€)',opening),field('Cuota mensual (€), opcional',payment),field('TIN anual (%), opcional',rate),field('Cuota prevista vinculada',link),el('p','Confirma el capital pendiente cada mes. La cuota solo se suma a la previsión si está vinculada a un gasto previsto; no se duplica.','muted'));return {name,type,date,opening,payment,rate,link};
   },x=>save('debt',{id:d?.id??crypto.randomUUID(),name:x.name.value,type:x.type.value,date:x.date.value,opening:cents(x.opening.value),payment:x.payment.value.trim()?cents(x.payment.value):null,rate:x.rate.value.trim()?cents(x.rate.value):null,paymentId:x.link.value}));
 }
 function debtBalanceForm(d){
   drawForm('Confirmar capital pendiente',f=>{const date=input('date',today(),{max:today(),required:true}),amount=input('text','',{inputMode:'decimal',required:true});f.append(field('Fecha de confirmación',date),field('Capital pendiente (€)',amount));return {date,amount};},x=>save('debtBalance',{id:d.id,date:x.date.value,amount:cents(x.amount.value)}));
 }
 function budgetsScreen(e){
   const m=selected??monthOf(today()),x=monthlyPlan(e,m,today()),p=panel('Presupuesto '+m);
   const actions=el('div',null,'quick-actions');actions.append(btn('Mes anterior',()=>go('budgets',shiftMonth(m,-1))),btn('Mes siguiente',()=>go('budgets',shiftMonth(m,1))));p.append(actions);
   if(x.budget){p.append(row('Presupuesto total',display(Object.values(x.budget.categories).reduce((a,b)=>a+b,0))),row('Gasto real',display(x.spent)),row('Presupuesto restante',display(x.remaining)),row('Ingresos reales',display(x.received)),row('Ingresos previstos',display(x.forecastIncome+x.received)),el('p',x.budget.source,'muted'));for(const k of EXPENSES){const limit=x.budget.categories[k]??0,actual=x.expense[k]??0;if(limit||actual)p.append(row(k,display(limit-actual),'Gasto: '+display(actual)+' · Límite: '+display(limit)))}}
   else p.append(el('p','Sin presupuesto configurado para este mes.','muted'),row('Gasto real',display(x.spent)),row('Ingresos reales',display(x.received)));
   if(!hidden&&m===monthOf(today()))p.append(btn(x.budget?'Editar límites de referencia':'Configurar presupuesto',()=>budgetForm(e),'food-primary'));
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
   for(const d of planning(e).debts){const x=debtStatus(d),estimate=debtProjection(d),a=panel(d.name);a.append(row(d.type==='mortgage'?'Hipoteca':'Préstamo personal',display(x.balance),x.date),el('p',monthOf(x.date)===monthOf(today())?'Capital de este mes':'Pendiente de revisión mensual','muted'));if(d.payment!=null)a.append(row('Cuota mensual',display(d.payment)));if(d.rate!=null)a.append(row('TIN anual',hidden?'••••':moneyValue(d.rate)+' %'));if(estimate)a.append(row('Plazo estimado',hidden?'••••':estimate.months+' meses'),row('Intereses estimados',display(estimate.interest)),el('p','Simulación de tipo fijo, cuota constante y sin comisiones.','muted'));else a.append(el('p','No hay condiciones suficientes para estimar la amortización.','muted'));if(d.payment!=null&&!planning(e).payments.some(p=>p.id===d.paymentId&&paymentOccurs(p,monthOf(today()))))a.append(el('p','Cuota no vinculada a la previsión mensual.','muted'));if(!hidden)a.append(btn('Confirmar capital pendiente',()=>debtBalanceForm(d)),btn('Editar deuda',()=>debtForm(e,d)));if(d.observations.length){const h=el('details');h.append(el('summary','Histórico de capital'));for(const v of d.observations.slice().reverse())h.append(row(v.date,display(v.amount)));a.append(h)}}
 }
 function render(force=false){
   if(nav.current()!=='economy'){if(unlocked||form)lock();return}
   const e=current();if(!force&&(e===lastData||JSON.stringify(e)===JSON.stringify(lastData)))return;
   if(!force&&form){if(lastData!==e){form=null;problem('Los datos han cambiado. Revisa el movimiento.');}else return}
   lastData=e;root.replaceChildren();
   if(!open()){unlocked=null;form=null;pinPanel(e);return}
   const toolbar=el('div',null,'quick-actions');
   toolbar.append(btn(hidden?'Mostrar importes':'Ocultar importes',()=>{hidden=!hidden;form=null;render(true)}),btn('Bloquear',lock));root.append(toolbar);
   const message=el('p','','notice');message.id='economy-message';message.setAttribute('role','status');root.append(message);
   if(screen!=='summary')root.append(btn('‹ Resumen',()=>go('summary')));
   if(screen==='summary'){
     const x=totals(e),p=panel('Saldos confirmados');
     p.append(row('Saldo total',display(x.total)),row('Ahorro total',display(x.savings)),row('Diferencias por conciliar',display(x.difference),'Suma de diferencias absolutas entre cuentas'));
     if(!e.accounts.length)p.append(el('p','Añade una cuenta para empezar.','muted'));
     else p.append(el('p','Cada cuenta conserva la fecha de su último saldo real.','muted'));
     if(!hidden){root.append(btn(e.accounts.length?'Actualizar saldos':'Añadir primera cuenta',()=>e.accounts.length?balanceForm(e.accounts):accountForm(),'food-primary'));}
     const budget=monthlyPlan(e,monthOf(today()),today());const f=panel('Este mes');f.append(row('Dinero disponible tras obligaciones',display(budget.available),'Saldo bancario confirmado menos obligaciones pendientes'),row('Remanente previsto',budget.budget?display(budget.projected):'Sin presupuesto'),row('Presupuesto restante',budget.remaining==null?'Sin presupuesto':display(budget.remaining)),row('Deuda total pendiente',display(debtTotal(e))));
     root.append(btn('Cuentas',()=>go('accounts')),btn('Movimientos',()=>go('movements')),btn('Presupuestos',()=>go('budgets')),btn('Pagos y suscripciones',()=>go('payments')),btn('Hipoteca y préstamos',()=>go('debts')));
   }else if(screen==='budgets'){budgetsScreen(e)}else if(screen==='payments'){paymentsScreen(e)}else if(screen==='debts'){debtsScreen(e)}else if(screen==='accounts'){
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
