import {EXPENSES,INCOMES,cents,moneyValue,accountStatus,historicalDifferences,totals,makePin,verifyPin} from './economy.js?v=0.14.0';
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
     function categories(value){category.replaceChildren();const blank=el('option','Selecciona');blank.value='';category.append(blank);for(const n of type.value==='income'?INCOMES:EXPENSES){const opt=el('option',n);opt.value=n;category.append(opt)}category.value=value??'';catLabel.hidden=type.value==='transfer';toLabel.hidden=type.value!=='transfer';category.required=type.value!=='transfer';}
     type.onchange=()=>categories();categories(m?.category);
     f.append(field('Tipo',type),field('Cuenta de origen / cuenta',account),toLabel,field('Importe (€)',amount),catLabel,field('Concepto (opcional)',concept),field('Fecha',date));return {type,account,to,category,date,amount,concept};
   },async x=>save(m?'editMovement':'movement',{id:m?.id??crypto.randomUUID(),type:x.type.value,account:x.account.value,to:x.to.value,category:x.category.value,date:x.date.value,amount:cents(x.amount.value),concept:x.concept.value},()=>{screen=a?'detail':'movements';selected=a?.id??null}));
 }
 function movementRows(e,a){
   const list=e.movements.filter(m=>!a||m.account===a.id||m.to===a.id).sort((a,b)=>b.date.localeCompare(a.date));
   if(!list.length){root.append(el('p','Sin movimientos registrados.','muted'));return}
   for(const m of list){
     const p=panel(),from=e.accounts.find(x=>x.id===m.account),to=e.accounts.find(x=>x.id===m.to),name=m.concept||m.category||'Transferencia';
     const sign=m.type==='transfer'?(a?.id===m.to?'+':a? '−':''):m.type==='income'?'+':'−';
     p.append(row(name,hidden?'••••':sign+eur(m.amount),m.date+' · '+(m.type==='transfer'?from.name+' → '+to.name:from.name+' · '+m.category)));
     if(!hidden){const acts=el('div',null,'quick-actions');acts.append(btn('Editar',()=>movementForm(e,a,m)),btn('Eliminar',()=>{drawForm('Eliminar movimiento',f=>{f.append(el('p','Se recalcularán las diferencias de los saldos confirmados.'));return null},()=>save('deleteMovement',{id:m.id}));}));p.append(acts)}
   }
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
     root.append(btn('Cuentas',()=>go('accounts')),btn('Movimientos',()=>go('movements')));
   }else if(screen==='accounts'){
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
