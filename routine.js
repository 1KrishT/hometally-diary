// Weekly delivery patterns take effect on the day the user changes them.
// Single-day entries always win. Paid months keep the pattern used at payment.
const weekdayNames=()=>t(['रवि','सोम','मंगल','बुध','गुरु','शुक्र','शनि'],['Sun','Mon','Tue','Wed','Thu','Fri','Sat']);
function dayMask(rules,k){
 let since='',mask=127;
 for(const start of Object.keys(rules||{})){
  if(start<=k&&start>since){since=start;mask=rules[start]}
 }
 return mask
}
function scheduled(rules,k){
 const mask=dayMask(rules,k);
 return mask===127||Boolean(mask&(1<<date(k).getDay()))
}
function patternLabel(mask){
 if(mask===127)return t('रोज़','daily');
 const names=weekdayNames(),off=names.filter((v,i)=>!(mask&(1<<i)));
 return off.length===1?t(off[0]+' छोड़कर','except '+off[0]):names.filter((v,i)=>mask&(1<<i)).join(', ')
}
function checkRoutine(s){
 function rulesOK(rules){
  if(rules===undefined)return true;
  return record(rules)&&Object.entries(rules).every(([k,v])=>validDate(k)&&Number.isInteger(v)&&v>=1&&v<=127)
 }
 if([s,...Object.values(s.paid)].some(x=>x.first!==undefined&&!validDate(x.first)))throw Error();
 if(!rulesOK(s.weekly)||Object.values(s.paid).some(p=>!rulesOK(p.weekly)))throw Error();
 if(s.pauses!==undefined&&(!record(s.pauses)||Object.entries(s.pauses).some(([d,v])=>!validDate(d)||v!==true)))throw Error();
 if(s.prior!==undefined&&(!record(s.prior)||Object.entries(s.prior).some(([m,p])=>!validDate(m+'-01')||!record(p)||!num(p.rate)||!num(p.qty)||!p.qty||typeof p.deduct!=='boolean'||!Number.isInteger(p.free)||p.free<0||p.free>31)))throw Error()
}
function terms(s,m){
 const when=Object.keys(s.prior||{}).sort().find(k=>m<k);
 return when?s.prior[when]:s
}
function applyTerms(s,service){
 if(s.type!==service.type){
  delete service.weekly;delete service.pauses;delete service.prior;return
 }
 if(!s.id||service.type==='remind')return;
 const period=today.slice(0,7),{rate,qty,deduct,free}=s;
 if(rate===service.rate&&qty===service.qty&&deduct===service.deduct&&free===service.free)return;
 service.prior={...s.prior};
 service.prior[period]??={rate,qty,deduct,free}
}
function weekdayEditor(s){
 const mask=dayMask(s.weekly,today);
 const choices=weekdayNames().map((name,i)=>`<label><input type="checkbox" value="${1<<i}" ${(mask&(1<<i))?'checked':''}><span>${name}</span></label>`).join('');
 const first=field(t('कब से गिनें?','Count deliveries from'),'first',s.first||(s.id?'':today),'type="date" min="1900-01-01" max="'+today+'"'+(!s.id?' required':''));
 const hint=!s.id?t('जिन दिनों में आता है, उन्हें चुनें।','Choose delivery days.'):t('दिनों में बदलाव आज से लागू होगा।','Weekday changes apply from today.');
 return `${!s.id?'<div class="first-date">'+first+'</div>':''}<details class="weekly"><summary>${t('किस दिन आता है?','Delivery days')} · <span>${patternLabel(mask)}</span></summary>
 <div class="weekdays">${choices}</div>
 <small class="muted">${hint}</small>
 ${s.id?'<div class="first-date">'+first+'<small class="muted">'+t('इससे पहले सिर्फ़ हाथ से दर्ज डिलीवरी गिनी जाएँगी। चुकाए बिल नहीं बदलेंगे।','Only manual entries count before this date. Paid bills stay unchanged.')+'</small></div>':''}</details>`
}
function chosenMask(form){
 return Array.from(form.querySelectorAll('.weekdays:not(.rest-week) input:checked')).reduce((v,x)=>v|Number(x.value),0)
}
function bindPattern(form){
 const panel=form.querySelector('.weekly');
 panel.onchange=()=>{
  const mask=chosenMask(form);
  panel.querySelector('summary span').textContent=mask?patternLabel(mask):t('एक दिन चुनें','Select at least one day')
 }
}
function nextDate(k){
 const d=date(k);d.setDate(d.getDate()+1);return key(d)
}
function pauseSheet(){
 const services=data.filter(s=>s.type==='daily'&&!s.stopped);
 const choices=services.map(s=>`<label class="check"><input type="checkbox" name="service" value="${s.id}" ${s===active()?'checked':''}>${art(s.icon,26)}${esc(nameOf(s))}</label>`).join('');
 const canResume=services.some(s=>Object.keys(s.pauses||{}).length);
 show(t('कई दिन रोकें','Pause deliveries'),`<form id="pause" class="stack">
 ${canResume?`<label>${t('क्या करना है?','Action')}<select name="mode"><option value="pause">${t('डिलीवरी रोकें','Pause deliveries')}</option><option value="resume">${t('रोक हटाएं','Remove a pause')}</option></select></label>`:''}
 <div class="pause-dates">${field(t('कब से','From'),'start',today,'type="date" min="1900-01-01" max="9999-12-31" required')}${field(t('कब तक (यह दिन भी)','Through (inclusive)'),'end',today,'type="date" max="9999-12-31" required')}</div>
 <div class="pick-services">${choices}</div>
 <div id="pause-count" role="status"></div>
 <small class="muted">${t('सिर्फ़ हिसाब बदलेगा। दूध या अखबार वाले को अलग से बताएं।','Only your diary changes. Tell the vendors separately.')}</small>
 <button class="primary"></button></form>`);
 const f=$('#pause'),e=f.elements;
 function plan(){
  const start=e.start.value,end=e.end.value,remove=e.mode?.value==='resume';
  e.end.min=start;
  const selected=new Set(new FormData(f).getAll('service'));
  const rows=[],changes=[];
  let protectedDays=0;
  const valid=validDate(start)&&validDate(end)&&start<=end&&end<=shift(start,12);
  if(valid)for(const s of services){
   if(!selected.has(s.id))continue;
   const before=changes.length;
   for(let k=start;k<=end;){
    if(s.paid[k.slice(0,7)]?.locks?.[k]||s.paid[k.slice(0,7)]?.legacyEnd>=k||Object.hasOwn(s.days,k))protectedDays++;
    else if(remove?s.pauses?.[k]:k>=(s.first||'')&&!s.pauses?.[k]&&scheduled(s.weekly,k))changes.push({s,k});
    if(k===end)break;
    k=nextDate(k)
   }
   rows.push(esc(nameOf(s))+' · '+dayCount(changes.length-before))
  }
  const range=valid?fmt(start)+' – '+fmt(end,{day:'numeric',month:'short',year:'numeric'}):'';
  const info=valid?[range,...rows].join('<br>'):t('एक साल तक की सही तारीखें चुनें।','Select a valid range of up to one year.');
  $('#pause-count').innerHTML=info+(protectedDays?'<br>'+t('पहले दर्ज दिन और चुकाए बिल नहीं बदलेंगे।','Existing entries and paid bills stay unchanged.'):'');
  f.querySelector('button').textContent=remove?t('रोक हटाएं','Remove pause'):t('इन दिनों का हिसाब रोकें','Pause for these dates');
  f.querySelector('button').disabled=!changes.length;
  return {changes,remove,start,end}
 }
 f.oninput=event=>{
  if(event.target===e.start&&e.end.value<e.start.value)e.end.value=e.start.value;
  plan()
 };
 f.onchange=plan;plan();
 f.onsubmit=event=>{
  event.preventDefault();if(!modal.open||!f.isConnected)return;
  const {changes,remove,start,end}=plan();
  if(!changes.length)return;
  modal.close();
  change((remove?t('रोक हटाई','Resumed'):t('रोक दिया','Paused'))+' · '+fmt(start)+' – '+fmt(end),()=>{
   for(const {s,k} of changes){
    if(remove)delete s.pauses[k];
    else{ s.pauses??={};s.pauses[k]=true }
   }
  },true)
 }
}
