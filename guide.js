// A tour link opens a separate, in-memory diary, even on a returning device.
let walk=tourLink?{step:0}:null;
function welcome(){
 const illustration=`<div class="diary-art" aria-hidden="true">${book}${art('milk',92)}</div>`;
 $('main').innerHTML=`<section class="welcome card">
  ${illustration}
  <div class="welcome-text">
   <div class="eyebrow">${t('घर का हिसाब','Household diary')}</div>
   <h2>${t('12 तारीख को दूध आया था?', 'Did the milk come on the 12th?')}</h2>
   <p>${t('मैंने ये डायरी माँ के लिए बनाई। वो एक बार रेट लिखती हैं और फिर सिर्फ़ उन दिनों पर निशान लगाती हैं जब दूध कम, ज़्यादा या बिल्कुल नहीं आया। महीने का बिल अपने आप बन जाता है।','I made this for my mom. She sets the price once and marks only the days we got extra milk, less milk or none at all. The diary adds up the monthly bill.')}</p>
   <div class="first-actions">
    ${btn('settings',ic('settings',20)+t('सेटिंग्स खोलें','Open Settings'),'primary')}
    ${btn('create-service',ic('plus',19)+t('पहली सेवा जोड़ें','Add my first service'),'outline')}
   </div>
   <p class="hint">${ic('play',16)}<span>${t('पहले आज़माने के लिए सेटिंग्स में <strong>डेमो देखें</strong> चुनें।','Choose <strong>Try Demo</strong> in Settings to practice first.')}</span></p>
   ${tourLink?btn('return-home',t('अपनी डायरी खोलें','Open my diary'),'link'):''}
  </div>
 </section>`
}
function pickService(){
 if(demo||storageError||recovering)return;
 show(t('क्या जोड़ना है?','What do you want to track?'),`<div class="stack">
  <p>${t('रेट और तारीख जाँचकर सेव करें। फ़ोन नंबर और UPI ID देना ज़रूरी नहीं है।','Check the rate and start date before saving. Phone and UPI details are optional.')}</p>
  <div class="service-picks">${defaults().map(s=>btn('preset',art(s.icon,38)+nameOf(s),'soft','data-preset="'+s.id+'"')).join('')}${btn('new',art('other',38)+t('कुछ और','Other'),'soft')}</div>
 </div>`)
}
function beginGuide(){
 if(modal.open)modal.close();
 hideToast();
 if(!demo)real=data;
 demo=true;
 const period=shift(today,-1).slice(0,7);
 const milk={...defaults()[0],tracking:period,first:period+'-01'};
 walk={step:1,period,milk,day:period+'-12'};
 data=[milk];selected=milk.id;month=period;
 // Reloading a shared tour starts at the same clean welcome screen.
 if(!tourLink)updateDemoURL(true);
 guideStep(1)
}
function leaveDemo(add=false){
 hideToast();
 if(modal.open)modal.close();
 if(demoBoot){
  const url=new URL(location.href);
  url.searchParams.delete('tour');url.searchParams.delete('demo');
  if(add)url.searchParams.set('add',t('hi','en'));
  location.replace(url.href);return
 }
 updateDemoURL(false);
 walk=null;demo=false;data=real;month=currentPeriod();
 syncRecords();selected=startService(data);
 render();reveal();
 if(add)pickService()
}
function guideStep(step){
 walk.step=step;
 render();
 const heading=$('main h2');
 heading?.focus({preventScroll:true});
 heading?.scrollIntoView?.({block:'nearest'})
}
function guideCopy(title,description){
 return `<div class="guide-copy"><div class="eyebrow">${t('डेमो','Practice')} · ${walk.step} / 3</div>
 <h2 tabindex="-1">${title}</h2><p>${description}</p></div>`
}
function guideNav(){
 return `<div class="guide-nav">${walk.step>1?btn('guide-back',t('पीछे','Back'),'link'):''}
 ${btn('explore',t('नमूना डायरी खुद देखें','Explore sample diary'),'link')}</div>`
}
function drawGuide(){
 const {step,milk,period,day}=walk;
 if(!step){welcome();return}
 const host=$('main');
 const b=bill(milk,period);
 const full=countDays(period),cost=charge(milk.qty,milk.rate);
 const label=fmt(day),monthLabel=monthTitle(period);
 const skipped=milk.days[day]===0;
 const original=bill({...milk,days:{}},period).amount;
 const delivery=`<div class="guide-service">${art('milk',50)}<div><strong>${nameOf(milk)}</strong><span>${monthLabel}</span></div></div>`;
 if(step===1){
  host.innerHTML=`<section class="guide-panel card">
   <div>${guideCopy(t('एक बार रेट लिखें','Set the rate once'),t('मान लीजिए रोज़ एक लीटर दूध आता है। रेट बदलकर भी देख सकते हैं। सेव करते ही पूरे महीने का हिसाब दिखेगा।','Say we get one litre every morning. Try a different price if you like, then save to see a full month.'))}
   <p class="hint">${t('यह सिर्फ़ अभ्यास है। आपके हिसाब में कुछ नहीं जुड़ेगा।','This example stays out of your diary.')}</p></div>
   <form class="guide-form stack" id="guide-rate">${delivery}
    ${field(t('एक लीटर का रेट (₹)','Price per litre (₹)'),'rate',milk.rate,'type="number" min="0.01" max="9999" step=".01" inputmode="decimal" required')}
    <div class="guide-line"><span>${t('हर सुबह','Every morning')}</span><strong>${times(1,milk)}</strong></div>
    <button class="primary wide">${t('सेव करके महीना देखें','Save and see the month')}</button>
   </form></section>${guideNav()}`;
  const form=$('#guide-rate');
  form.onsubmit=e=>{
   e.preventDefault();
   if(form.isConnected&&form.reportValidity()){milk.rate=form.elements.rate.valueAsNumber;guideStep(2)}
  };
  return
 }
 if(step===2){
  const title=skipped?t('एक दिन का पैसा हट गया','One less day to pay for'):t('12 तारीख को दूध नहीं आया','No milk on the 12th');
  const note=skipped?t('अब तारीख और रक़म दोनों दिखती हैं। दूधवाले के साथ हिसाब मिलाते समय अंदाज़ा नहीं लगाना पड़ेगा।','The date and the deduction are on the same bill. Mom and the milk vendor can check it together.'):t('सभी दिन अपने आप जुड़ गए हैं। 12 तारीख पर टैप करके उस दिन का दूध हटाएँ।','The usual deliveries are already counted. Tap the 12th to mark the missed delivery.');
  const days=b.cells.map(c=>{
   const marked=c.k===day;
   const content=c.n+(c.status==='skip'?ic('x',13):'');
   return marked?btn('guide-day',content,'day '+c.status+' guide-date','aria-pressed="'+skipped+'" aria-label="'+label+' · '+(skipped?t('फिर से जोड़ें','Restore delivery'):t('नहीं आया','Mark missed'))+'"'):
    '<span class="day normal">'+content+'</span>'
  }).join('');
  host.innerHTML=`<section class="guide-panel card practice-month">
   <div>${guideCopy(title,note)}
    <div class="guide-math" role="status">
     <div class="guide-line"><span>${dayCount(full)} × ${money(cost)}</span><strong>${money(original)}</strong></div>
     ${skipped?`<div class="guide-line deduction"><span>${label} · ${missed(milk)}</span><strong>−${money(cost)}</strong></div>`:''}
     <div class="guide-line due"><span>${dueWord()}</span><strong>${money(b.due)}</strong></div>
    </div>
   </div>
   <div class="practice-calendar">${delivery}
    <div class="grid" style="--start:${date(period+'-01').getDay()+1}">${weekdayNames().map(w=>'<strong>'+w+'</strong>').join('')}${days}</div>
    ${skipped?btn('guide-review',t('महीने का बिल देखें','Review monthly bill'),'wide primary'):btn('guide-day',t('12 तारीख को नहीं आया','Mark the 12th as missed'),'wide soft')}
   </div></section>${guideNav()}`;
  return
 }
 const row=(title,value)=>`<div class="guide-line"><span>${esc(title)}</span><strong>${esc(value)}</strong></div>`;
 host.innerHTML=`<section class="guide-panel card guide-result">
  <div>${guideCopy(t('अब हिसाब मिलाना आसान है','Check the bill together'),t('पर्ची में छूटी हुई तारीख भी है। चाहें तो WhatsApp पर भेजें या UPI ऐप में रकम जाँचें। दोनों वैकल्पिक हैं।','The slip shows exactly which day was missed. You can share it on WhatsApp or check the amount in a UPI app. Both are optional.'))}
   <p class="hint">${t('यहाँ सिर्फ़ झलक दिखेगी। कोई संदेश या पैसा नहीं जाएगा।','Preview only. No message or money will be sent.')}</p>
  </div>
  <div class="practice-slip">${delivery}${row(t('कुल दूध','Delivered'),times(b.total,milk))}${row(missed(milk),label)}
   ${row(times(b.total,milk)+' × '+money(milk.rate),money(b.amount))}<div class="due">${row(dueWord(),money(b.due))}</div>
   <div class="preview-pair">${btn('guide-chat',ic('wa',19)+t('WhatsApp देखें','WhatsApp preview'),'soft')}${btn('guide-upi',t('UPI देखें','UPI preview'),'outline')}</div>
   ${btn('create-service',ic('plus',18)+t('अपनी सेवा जोड़ें','Add my own service'),'primary wide')}
  </div></section>${guideNav()}`
}
function guidePreview(chat){
 const {milk,period}=walk,b=bill(milk,period);
 const content=chat?`<div class="guide-message">${esc(billText(receiptLines(milk,b)))}</div>
 <p>${t('अपनी डायरी में दूधवाले का नंबर एक बार सेव करें। फिर बिल से सीधे उनकी चैट खोलकर संदेश जाँच सकते हैं।','Save the vendor’s number once in your diary. Next month, open their chat with the bill filled in and review it before sending.')}</p>`:
 `<div class="guide-message"><strong>${t('दूधवाला · उदाहरण','Milk vendor · Example')}</strong><div class="amount">${money(b.due)}</div>${monthTitle(period)}</div>
 <p>${t('अपनी डायरी में UPI ID सेव करने पर बिल की रकम अपने आप भर जाती है। अपने UPI ऐप में नाम और रकम जाँचकर ही भुगतान करें।','With a saved UPI ID, the bill amount is filled in for you. Check the recipient and amount in your UPI app before you approve a payment.')}</p>`;
 show(chat?t('WhatsApp संदेश का नमूना','WhatsApp preview'):t('UPI का नमूना','UPI preview'),`<div class="stack"><small class="muted">${t('सिर्फ़ डेमो · कुछ भी नहीं भेजा जाएगा','Demo only · Nothing will be sent')}</small>${content}${btn('close',t('बिल पर लौटें','Back to bill'),'primary')}</div>`)
}
function guideAction(act,el){
 switch(act){
 case 'create-service':if(demo)leaveDemo(true);else pickService();return true;
 case 'return-home':leaveDemo();return true;
 case 'preset':{
  const item=defaults().find(s=>s.id===el.dataset.preset);
  if(item&&!demo)editor('',false,item);
  return true
 }
 case 'guide-day':{
  const {milk,day}=walk;
  if(milk.days[day]===0)delete milk.days[day];else milk.days[day]=0;
  guideStep(2);return true
 }
 case 'guide-review':guideStep(3);return true;
 case 'guide-back':guideStep(walk.step-1);return true;
 case 'guide-chat':case 'guide-upi':guidePreview(act==='guide-chat');return true;
 case 'explore':
  walk=null;month=currentPeriod();data=sample();selected=data[0].id;
  updateDemoURL(true);render();reveal();return true
 }
 return false
}
