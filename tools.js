const currentPeriod=()=>periodOf(today);
const shortDate=k=>fmt(k,{day:'numeric',month:'short',year:'numeric'});
const methodLabel=method=>method==='Cash'?t('नकद','Cash'):method;
const creditWord=()=>t('अग्रिम शेष','Advance left');
const dueWord=()=>t('देना बाकी','Still due');
const gotWord=()=>t('कुल दिए','Paid');
const chargeWord=()=>t('कुल बिल','Charges');
const cardNumber=b=>b.credit||b.due;
const statusWord=b=>b.future?t('आने वाला महीना','Upcoming'):b.credit?creditWord():b.paid?paidLabel(b.paid):b.due?dueWord():noCharge();
function amounts(b){
 const rows=[];
 if(b.brought>0)rows.push([t('पिछला बाकी','Previous balance')+' ('+monthTitle(shift(b.period+'-01',-1).slice(0,7))+')',money(b.brought)]);
 else if(b.brought<0)rows.push([t('अग्रिम शेष','Advance credit')+' ('+monthTitle(shift(b.period+'-01',-1).slice(0,7))+')',money(-b.brought)]);
 for(const p of b.entries)rows.push([t('दिए','Paid')+' · '+shortDate(p.date)+(p.method?' · '+methodLabel(p.method):''),money(p.value/100)]);
 return rows
}
// Compress only consecutive delivery dates. Gaps and exceptions remain visible.
function dateRuns(dates){
 const runs=[];
 for(const k of dates){
  const n=Number(k.slice(-2)),last=runs.at(-1);
  if(last&&last.end+1===n)last.end=n;
  else runs.push({start:n,end:n})
 }
 return runs.map(r=>r.start===r.end?r.start:r.start+'–'+r.end).join(', ')+' '+fmt(dates[0],{month:'short'})
}
function rateRows(s,b){
 if(s.type==='fixed'||!b.groups.length)return [[t('रेट','Rate'),price(s,b)]];
 return b.groups.map(g=>[b.groups.length>1?dateRuns(g.dates):t('कुल आया','Delivered'),times(g.units/1000,s)+' × '+money(g.rate)])
}
function receiptLines(s,b){
 return [[nameOf(s),monthTitle(b.period)],...rateRows(s,b),...(s.type!=='fixed'&&b.groups.length!==1?[[t('कुल आया','Delivered'),times(b.total,s)]]:[]),...details(s,b),[chargeWord(),money(b.amount)],...amounts(b),[t('स्थिति','Status'),b.paid?t('हिसाब हो गया','Paid'):b.due?t('बाकी','Due'):noCharge()],[dueWord(),money(b.due)],...(b.credit?[[creditWord(),money(b.credit)]]:[])]
}
function paymentControls(s,b){
 if(b.future)return '<div class="nothing-due">'+t('अभी भुगतान बाकी नहीं है','No payment due yet')+'</div>';
 const history=b.entries.length?btn('payments',ic('clock',18)+t('दिए हुए पैसे देखें','Payment history'),'link wide'):'';
 const status=b.paid?'<div class="paid">'+ic('done')+'<strong>'+esc(paidLabel(b.paid))+'</strong></div>':!b.due?'<div class="nothing-due">'+noCharge()+'</div>':'';
 const label=b.due?t('पैसे दिए','Record payment')+' · '+money(b.due):t('अग्रिम दर्ज करें','Record advance');
 const record=(!s.stopped&&b.period===currentPeriod())||b.due?btn('pay',ic('done')+label,b.due?'primary wide':'link wide'):'';
 const upi=b.due&&s.vendorUpi?btn('upi',t(money(b.due)+' UPI से दें','Pay '+money(b.due)+' via UPI'),'outline wide'):
  b.due?'':'';
 return status+history+(record&&upi?'<div class="payment-options">'+record+upi+'</div>':record+upi)
}
function upiAmount(value){
 const numberValue=Number(value);
 if(!Number.isFinite(numberValue)||numberValue<=0||numberValue>100000000)return '';
 const cents=Math.round(numberValue*100);
 return cents>0?(cents/100).toFixed(2):''
}
function upiHref(s,m,amount){
 const name=nameOf(s),note=name+' · '+monthTitle(m)+' '+t('का बिल','bill');
 return 'upi://pay?pa='+encodeURIComponent(s.vendorUpi.trim())+'&pn='+encodeURIComponent(name)+'&am='+amount+'&cu=INR&tn='+encodeURIComponent(note)
}
function upiSheet(s=active(),m=month){
 if(!s||s!==active()||s.type==='remind'||!s.vendorUpi)return;
 const b=bill(s,m);
 if(b.due<=0)return;
 show(t('UPI से भुगतान','Pay via UPI'),`<div class="upi-sheet stack">
  <div class="upi-recipient"><span>${esc(nameOf(s))}${s.vendorName?' · '+esc(s.vendorName):''}</span><strong>${esc(s.vendorUpi)}</strong></div>
  <div class="copy-row"><input id="upi-copy" type="text" readonly value="${esc(s.vendorUpi)}" aria-label="${t('UPI ID','UPI ID')}">${btn('copy-upi',t('UPI ID कॉपी करें','Copy UPI ID'),'soft')}</div><small id="upi-copy-status" role="status" class="muted"></small>
  <form id="upi-payment" class="stack">${field(t('कितने भेजने हैं? (₹)','Amount to send (₹)'),'amount',b.due,'type="number" inputmode="decimal" required min=".01" max="100000000" step=".01"')}
   <a id="upi-open" class="primary wide" data-act="launch-upi" data-id="${s.id}" data-period="${m}" data-amount="${upiAmount(b.due)}" href="${esc(upiHref(s,m,upiAmount(b.due)))}">${t('UPI ऐप खोलें','Open UPI App')}</a>
  </form><small class="muted">${t('अगर आपका UPI ऐप personal UPI ID के लिए direct link न खोले, तो ऊपर ID कॉपी करके सामान्य तरीके से भुगतान करें।','If your UPI app blocks direct links for a personal UPI ID, copy the UPI ID above and pay normally.')}</small>
  ${btn('close',t('अभी नहीं','Not now'),'link wide')}</div>`);
 const form=$('#upi-payment'),amount=form.elements.amount,open=$('#upi-open');
 function update(){
  const value=upiAmount(amount.value),valid=Boolean(value)&&amount.validity.valid;
  open.href=valid?upiHref(s,m,value):'#';open.setAttribute('aria-disabled',String(!valid));
  if(valid)open.dataset.amount=value;else delete open.dataset.amount
 }
 amount.oninput=update;update()
}
async function copyUpi(){
 const input=$('#upi-copy'),status=$('#upi-copy-status');if(!input)return;
 let ok=false;
 try{await navigator.clipboard?.writeText(input.value);ok=Boolean(navigator.clipboard)}catch{}
 if(!ok)try{input.focus();input.select();ok=document.execCommand('copy')}catch{}
 status.textContent=ok?t('UPI ID कॉपी हो गया।','UPI ID copied.'):t('ID चुन लिया है — कॉपी करें।','UPI ID selected — copy it.');
}
function upiAttempt(s,m,amount){
 const value=upiAmount(amount);
 if(!s||s!==active()||!value||!s.vendorUpi)return false;
 if(pendingUPI&&Date.now()-pendingUPI.time<15*60*1000)return false;
 pendingUPI={serviceId:s.id,month:m,value:Math.round(Number(value)*100),time:Date.now(),paymentId:uid(),recorded:false};
 return true
}
function pendingUPIConfirm(){
 const attempt=pendingUPI;
 if(!attempt)return;
 if(Date.now()-attempt.time>=15*60*1000){pendingUPI=null;return}
 const s=data.find(x=>x.id===attempt.serviceId);
 if(!s||s.type==='remind'||!s.payments)return;
 show(t('भुगतान हुआ?','Payment made?'),`<p>${esc(nameOf(s))} · ${monthTitle(attempt.month)}<br><strong>${money(attempt.value/100)} ${t('UPI से भेजे?','paid via UPI?')}</strong></p><div class="actions">${btn('upi-no',t('अभी नहीं','Not yet'),'soft')}${btn('upi-yes',t('हाँ, दर्ज करें','Yes, record it'),'primary')}</div>`)
}
function recordPendingUPI(){
 const attempt=pendingUPI;
 if(!attempt||attempt.recorded||Date.now()-attempt.time>=15*60*1000){pendingUPI=null;modal.close();return}
 const s=data.find(x=>x.id===attempt.serviceId);
 if(!s){pendingUPI=null;modal.close();return}
 attempt.recorded=true;pendingUPI=null;modal.close();
 const payment={id:attempt.paymentId,month:attempt.month,date:today,method:'UPI',value:attempt.value};
 change(nameOf(s)+' · '+money(payment.value/100)+' · '+t('दर्ज हुआ','Recorded'),()=>{
  s.payments??=[];
  if(!s.payments.some(p=>p.id===payment.id))s.payments.push(payment);
  rememberCharges(s,attempt.month)
 },true)
}
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'&&pendingUPI)pendingUPIConfirm()
});
function paySheet(s=active(),m=month,fromList=false,edit=null){
 if(!s||s.type==='remind'||m>currentPeriod())return;
 const b=bill(s,m),who=nameOf(s)+(s.vendorName?' · '+s.vendorName:'');
 const amount=edit?edit.value/100:b.due||'';
 const back=edit?btn('payments',t('वापस','Back'),'link'):fromList?btn('overview',t('सभी बिल देखें','Back to bills'),'link','data-period="'+m+'"'):'';
 const option=(method,label)=>btn('method',label,edit?.method===method?'primary':!method?'link':'soft','data-method="'+method+'"');
 show(edit?t('भुगतान सुधारें','Edit payment'):t('भुगतान दर्ज करें','Record payment'),`<div class="payment-detail"><strong>${esc(who)}</strong><span>${monthTitle(m)}</span><strong>${dueWord()} · ${money(b.due)}</strong></div>
 <form id="payment" class="stack">${field(t('कितने दिए? (₹)','Amount paid (₹)'),'sum',amount,'type="number" inputmode="decimal" required min=".01" max="100000000" step=".01"')}
 ${field(t('कब दिए?','Payment date'),'when',edit?.date||today,'type="date" required min="1900-01-01" max="'+today+'"')}
 <output class="net" aria-live="polite"></output>
 ${s.type==='daily'&&m===currentPeriod()&&Number(today.slice(8))<b.days?'<small class="muted cutoff">'+t('आगे की डिलीवरी अपने आप जुड़ती रहेंगी।','New deliveries will keep counting.')+'</small>':''}
 <div class="pair">${option('Cash',t('नकद दिए','Paid in cash'))}${option('UPI',t('UPI से दिए','Paid by UPI'))}</div>
 ${option('',t('तरीका बताए बिना दर्ज करें','Save without method'))}${back}</form>`);
 const f=$('#payment'),{sum,when}=f.elements;
 function info(){
  const after=paise(b.due)-paise(b.credit)+(edit?.value||0)-paise(+sum.value);
  f.querySelector('.net').textContent=sum.validity.valid?(after<0?t('इसके बाद अग्रिम','Credit after payment'):t('इसके बाद बाकी','Due after payment'))+' · '+money(Math.abs(after)/100):'';
 }
 f.oninput=info;info();
 f.onsubmit=e=>e.preventDefault();
 f.onclick=e=>{
  const button=e.target.closest('[data-method]');
  if(!button||!f.isConnected||!modal.open||!f.reportValidity()||!data.includes(s))return;
  const payment={id:edit?.id||uid(),month:m,date:when.value,method:button.dataset.method,value:paise(+sum.value)};
  const duplicate=b.entries.some(p=>p.id!==payment.id&&p.date===payment.date&&p.value===payment.value);
  const commit=()=>{
   if(!data.includes(s))return;
   modal.close();
   const ok=change(nameOf(s)+' · '+money(payment.value/100)+' · '+t('दर्ज हुआ','Recorded'),()=>{
    s.payments??=[];
    if(edit)s.payments[s.payments.indexOf(edit)]=payment;
    else s.payments.push(payment);
    rememberCharges(s,m)
   },true);
   if(ok&&fromList){hideToast();overview(m,s.id)}
   else if(ok&&edit){hideToast();paymentHistory()}
  };
  if(duplicate)confirmDialog(t('इतने पैसे पहले भी दर्ज हैं','Possible duplicate payment'),who+' · '+shortDate(payment.date)+' · '+money(payment.value/100)+' — '+t('क्या यह अलग भुगतान है?','Was this another payment?'),t('हाँ, अलग है','Record another'),commit);
  else commit()
 }
}
function removePayment(s,m,p,fromList){
 if(!p||!s?.payments?.includes(p))return;
 modal.close();
 const ok=change(t('भुगतान हटाया','Payment removed'),()=>{
  s.payments=s.payments.filter(v=>v.id!==p.id);
  rememberCharges(s,m)
 },true);
 if(ok&&fromList){hideToast();overview(m)}
}
function paymentHistory(){
 const s=active(),b=bill(s);
 show(t('दिए हुए पैसे','Payment history'),'<p>'+esc(nameOf(s))+' · '+monthTitle()+'</p><div class="stack">'+b.entries.map(p=>
  '<div class="pay-entry"><strong>'+money(p.value/100)+'</strong><span>'+shortDate(p.date)+' '+methodLabel(p.method)+'</span><div class="pair">'+btn('change-payment',t('सुधारें','Edit'),'soft','data-entry="'+p.id+'"')+btn('remove-payment',t('हटाएँ','Remove'),'danger','data-entry="'+p.id+'"')+'</div></div>').join('')+'</div>')
}
function ledgerRows(entries){
 const rank=({b})=>b.paid?2:b.due?0:1;
 return entries.sort((a,b)=>rank(a)-rank(b)).map(({s,b})=>{
  const attrs='data-id="'+s.id+'" data-period="'+b.period+'"';
  const open=btn('open-bill',art(s.icon,30)+'<span>'+esc(nameOf(s))+'<small>'+esc(statusWord(b))+'</small></span><strong>'+money(b.credit||b.due||b.amount)+'</strong>'+ic('next',17),'bill-row'+(b.paid?' closed':b.due?'':' empty-bill'),attrs);
  const record=b.due?btn('list-pay',t('पैसे दिए','Mark paid'),'soft record',attrs+' aria-label="'+esc(t(nameOf(s)+' का भुगतान दर्ज करें','Record payment for '+nameOf(s)))+'"'):'';
  return '<div class="ledger-line">'+open+record+'</div>'
 }).join('')
}
function relevant(s,m){
 return s.type!=='remind'&&(!s.stopped||m<=periodOf(s.stopped)||entriesFor(s,m).length||Object.keys(s.days).some(k=>periodOf(k)===m))
}
function overview(period=month,lastPaid=''){
 const entries=data.filter(s=>relevant(s,period)).map(s=>({s,b:bill(s,period)}));
 const {total,paidAmount,remaining,credit}=balance(entries.map(v=>v.b));
 const last=data.find(s=>s.id===lastPaid),payment=last&&entriesFor(last,period).at(-1);
 const undoRow=payment?`<div class="payment-note" role="status"><span>${esc(nameOf(last))} · ${money(payment.value/100)} ${t('दर्ज हुआ','recorded')}</span>${btn('list-undo',t('वापस करें','Undo'),'link','data-id="'+last.id+'" data-period="'+period+'" data-entry="'+payment.id+'"')}</div>`:'';
 const step=(d,label)=>iconBtn('overview',d<0?'prev':'next',label,'icon',(d<0?period==='1000-01':period>=currentPeriod())?'disabled':'data-period="'+shift(period+'-01',d).slice(0,7)+'"');
 const prior=period===currentPeriod()?olderBills(period):[];
 const arrears=prior.reduce((a,v)=>a+paise(v.b.due),0);
 const earlier=arrears?'<details class="weekly"><summary>'+t('पिछला बाकी','Earlier dues')+' · '+money(arrears/100)+'</summary>'+prior.map(({s,b})=>btn('overview',esc(nameOf(s))+' · '+monthTitle(b.period)+' · '+money(b.due),'link wide','data-period="'+b.period+'"')).join('')+'</details>':'';
 show(monthTitle(period),`<div class="ledger-totals"><div>${dueWord()}<strong>${money(remaining)}</strong></div><div>${gotWord()}<strong>${money(paidAmount)}</strong></div></div>
 <div class="ledger-sub">${chargeWord()} · ${money(total)}${credit?'　'+creditWord()+' · '+money(credit):''}</div>
 ${undoRow}<div class="all-bills">${ledgerRows(entries)}</div>${earlier}`);
 const heading=$('#heading');
 heading.insertAdjacentHTML('beforebegin',step(-1,t('पिछला महीना','Previous month')));
 heading.insertAdjacentHTML('afterend',step(1,t('अगला महीना','Next month')));
 heading.parentElement.classList.add('ledger-title')
}

function specialEditor(s){
 const config=dated(s.tariffs,today,{}).special||{};
 return `<details class="weekly special-days"><summary>${t('किसी दिन अलग रेट या मात्रा?', 'Different price or quantity on some days?')}</summary>
 <small class="muted">${t('खाली छोड़ने पर रोज़ वाला हिसाब लगेगा।','Leave a box empty to use the usual value.')}</small>
 <div class="special-grid"><span></span><strong>${t('रेट','Rate')} ₹</strong><strong>${t('मात्रा','Quantity')}</strong>
 ${weekdayNames().map((name,i)=>`<span>${name}</span>${['rate','qty'].map(k=>`<input type="number" inputmode="decimal" name="${k}${i}" value="${config[i]?.[k]??''}" aria-label="${name} ${k==='rate'?t('रेट','rate'):t('मात्रा','quantity')}" min="${k==='rate'?0:.001}" step="${k==='rate'?.01:.001}" max="999999">`).join('')}`).join('')}</div></details>`
}
function restEditor(s){
 const mask=dated(s.rest,today,0);
 return `<details class="weekly"><summary>${t('साप्ताहिक छुट्टी','Weekly holidays')}</summary><div class="weekdays rest-week">${weekdayNames().map((name,i)=>`<label><input type="checkbox" value="${1<<i}" ${(mask&(1<<i))?'checked':''}><span>${name}</span></label>`).join('')}</div><small class="muted">${t('इन दिनों की कटौती नहीं होगी। बदलाव आज से लागू होगा।','No deduction on these days. Changes start today.')}</small></details>`
}
function specials(form){
 const result={};
 for(let i=0;i<7;i++){
  const row={};
  for(const k of ['rate','qty']){
   const input=form.elements[k+i];
   if(input.value!=='')row[k]=+input.value
  }
  if(Object.keys(row).length)result[i]=row
 }
 return result
}
function tariffChanged(f,s){
 const e=f.elements;
 return s.id&&e.type.value===s.type&&['daily','count'].includes(s.type)&&
  (+e.rate.value!==s.rate||s.type==='daily'&&(+e.qty.value!==s.qty||JSON.stringify(specials(f))!==JSON.stringify(dated(s.tariffs,today,{}).special||{})))
}
function applySchedule(f,s,service){
 const kind=service.type;
 if(!s.id||s.type!==kind){
  delete service.tariffs;delete service.rest;
  service.tracking=periodOf(service.first||today)
 }
 if(kind==='fixed'){
  const mask=Array.from(f.querySelectorAll('.rest-week input:checked')).reduce((m,input)=>m|+input.value,0);
  if(mask!==dated(service.rest,today,0))service.rest={...service.rest,[today]:mask}
  return
 }
 if(kind==='remind')return;
 if(kind==='daily'&&service.first&&(!service.tracking||periodOf(service.first)<service.tracking))service.tracking=periodOf(service.first);
 const special=kind==='daily'?specials(f):{};
 if(!s.id||s.type!==kind){
  if(Object.keys(special).length)service.tariffs={[service.first||today]:{rate:service.rate,qty:service.qty,special}};
  return
 }
 if(!tariffChanged(f,s))return;
 const since=f.elements.effective.value||today;
 const history={...s.tariffs},first=currentPeriod()+'-01';
 if(!history[first]&&since>first){
  const base=dated(history,first,s);
  history[first]={rate:base.rate,qty:base.qty,special:base.special||{}}
 }
 for(const k of Object.keys(history))if(k>=since)delete history[k];
 history[since]={rate:service.rate,qty:service.qty,special};
 service.tariffs=history
}
function leaveSheet(s){
 show(t('छुट्टी दर्ज करें','Record leave')+' · '+nameOf(s),`<form id="leave" class="stack">
 <div class="pause-dates">${field(t('कब से','From'),'start',today,'type="date" required min="1900-01-01"')}${field(t('कब तक','Through'),'end',today,'type="date" required max="9999-12-31"')}</div>
 <label class="check"><input type="checkbox" name="remove">${t('पहले दर्ज छुट्टी हटाएँ','Remove recorded leave')}</label>
 <output class="net" aria-live="polite"></output>
 <small class="muted">${t('साप्ताहिक छुट्टी नहीं कटेगी। आने वाले दिन तारीख आने पर गिने जाएँगे।','Weekly holidays are excluded. Future leave counts on the day.')}</small>
 <button class="primary">${t('सेव करें','Save')}</button></form>`);
 const form=$('#leave'),e=form.elements;
 function plan(){
  const a=e.start.value,b=e.end.value,clear=e.remove.checked;
  const good=validDate(a)&&validDate(b)&&b>=a&&b<=shift(a,12);
  const copy=clone(s),dates=[],periods=new Set();
  if(good)for(let d=a;d<=b;d=nextDate(d)){
   if(!holiday(s,d)&&(clear?s.days[d]===0:s.days[d]!==0)){
    if(clear)delete copy.days[d];else copy.days[d]=0;
    dates.push(d);periods.add(periodOf(d))
   }
   if(d===b)break
  }
  const rows=[good?dayCount(dates.length):t('एक साल तक की सही तारीखें चुनें।','Choose a valid range up to one year.')];
  for(const m of periods){
   const last=m+'-'+pad(countDays(m)),preview=charges(copy,m,last);
   rows.push(monthTitle(m)+' · '+t('कटौती','Deduction')+' '+money(preview.rate-preview.amount)+' · '+t('वेतन','Salary')+' '+money(preview.amount))
  }
  form.querySelector('output').textContent=rows.join('\n');form.querySelector('button').disabled=!dates.length;
  return {dates,clear,copy,periods}
 }
 form.oninput=()=>{if(e.start.value>e.end.value)e.end.value=e.start.value;plan()};form.onchange=plan;plan();
 form.onsubmit=event=>{
  event.preventDefault();
  if(!form.isConnected||s!==active())return;
  const {dates,clear,copy,periods}=plan();
  if(!dates.length)return;
  const apply=()=>{modal.close();change(nameOf(s)+' · '+dayCount(dates.length),()=>{s.days=copy.days},true)};
  if([...periods].some(m=>s.paid[m]))confirmDialog(t('वेतन सुधारें?','Update salary?'),t('दिए हुए पैसे सुरक्षित रहेंगे।','Recorded payments will stay.'),t('सेव करें','Save'),apply);
  else apply()
 }
}
function archiveService(s){
 if(!s||s.stopped)return;
 const note=t('आज के बाद अपने आप गिनती बंद होगी। पुराने बिल और नंबर सेटिंग्स में मिलेंगे।','Automatic counting stops after today. Find past bills and contacts in Settings.');
 confirmDialog(t('सेवा बंद करें?','Stop service?'),nameOf(s)+' · '+shortDate(today)+' — '+note,t('बंद करें','Stop service'),()=>{
  change(nameOf(s)+' · '+t('सेवा बंद','Stopped'),()=>{
   s.stopped=today;
   if(s.id===selected)selected=data.find(x=>!x.stopped)?.id||s.id
  },true);
  rememberSelection();reveal()
 })
}
function oldServices(){
 show(t('बंद सेवाएँ','Stopped services'),'<div class="stack">'+data.filter(s=>s.stopped).map(s=>btn('view-old',esc(nameOf(s))+' · '+shortDate(s.stopped),'soft','data-id="'+s.id+'"')).join('')+'</div>')
}
function showReminder(reminders,s){
 $('#renewals').innerHTML=reminders.filter(v=>v!==s&&v.last).map(v=>{
  const due=v.due||shift(v.last,v.cycle);
  const n=Math.round((date(due)-date(today))/86400000);
  if(n>7)return '';
  const text=n===0?t('आज रिचार्ज','Recharge today'):n<0?t('रिचार्ज बाकी','Recharge overdue'):t('रिचार्ज','Recharge');
  return btn('renewal',ic('clock',18)+esc(nameOf(v))+' · '+text+' · '+shortDate(due),'link','data-id="'+v.id+'"')
 }).join('')
}
