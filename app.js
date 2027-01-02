const $=q=>document.querySelector(q), modal=$('#modal'), OLD=location.pathname.startsWith('/hometally/diary/')?'hometally-diary-v1':'hometally-v1',KEY=OLD.replace(/v1$/,'v2');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const date=k=>new Date(k+'T12:00:00');
function shift(k,n){
 const d=date(k), day=d.getDate();
 d.setDate(1);d.setMonth(d.getMonth()+n);
 d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));
 return key(d)
}
const countDays=m=>new Date(+m.slice(0,4),+m.slice(5),0).getDate();
const number=n=>n.toLocaleString('en-IN',{maximumFractionDigits:3});
function money(n){
 const paise=Math.round(n*100);
 return '₹'+(paise/100).toLocaleString('en-IN',{minimumFractionDigits:paise%100?2:0,maximumFractionDigits:2})
}
const round=n=>Math.round(n*1000)/1000;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
let today=key(new Date()),month=today.slice(0,7),demo=tourLink||params.get('demo')==='1',demoBoot=demo,hi=!tourLink,undo=null,timeout,selected,storageError=false,pendingUPI=null;
const t=(h,e)=>hi?h:e;
// Reuse the small set of date formats across all 31 calendar cells.
const formats=new Map();
function fmt(k,options={day:'numeric',month:'short'}){
 const locale=t('hi-IN','en-IN'),key=locale+JSON.stringify(options);
 if(!formats.has(key))formats.set(key,new Intl.DateTimeFormat(locale,options));
 return formats.get(key).format(date(k))
}
const monthTitle=(period=month)=>fmt(period+'-01',{month:'long',year:'numeric'});
const unit=s=>localizedLabel(s.unitHi,s.unitEn,commonUnits);
const nameOf=s=>localizedLabel(s.hi,s.en,commonNames);
const types=()=>({daily:t('हर दिन आता है','Daily delivery'),count:t('ज़रूरत पर आता है','On-demand count'),fixed:t('महीने की तनख्वाह','Fixed monthly salary'),remind:t('रिचार्ज की याद','Long-cycle reminder')});
function defaults(){
 return [
 ['milk','दूध','Milk','daily',60,'लीटर','L'],
 ['news','अखबार','Newspaper','daily',5,'अखबार','paper'],
 ['water','पानी का केन','RO Water','count',50,'केन','can'],
 ['maid','कामवाली','Maid','fixed',3000,'महीना','month'],
 ['wifi','वाई-फाई','WiFi','remind',3500,'रिचार्ज','recharge']
 ].map(([icon,hi,en,type,rate,unitHi,unitEn])=>({icon,id:icon,hi,en,type,rate,unitHi,unitEn,qty:1,vendorName:'',vendorPhone:'',vendorUpi:'',deduct:false,free:0,cycle:6,last:'',days:{},paid:{},payments:[],tracking:today.slice(0,7)}))
}
function sample(){
 const a=defaults(),m=today.slice(0,8),d=+today.slice(8);
 // These numbers cannot be Indian mobile subscribers.
 for(const s of a){
  s.vendorPhone=sampleMobile(s)
 }
 const days=(i,entries)=>entries.forEach(([day,q])=>{if(day<=d)a[i].days[m+pad(day)]=q});
 days(0,[[1,2],[Math.min(8,Math.max(2,d-1)),1.5],[Math.min(15,Math.max(3,d)),0]]);
 days(1,[[Math.min(5,d),0]]);
 for(let j=0;j<6;j++){let k=m+pad(1+Math.floor(j*d/6));a[2].days[k]=(a[2].days[k]||0)+1}
 days(3,[[Math.min(d,4),0],[Math.min(d,13),0]]);
 let due=date(today);due.setDate(due.getDate()+18);
 a[4].last=shift(key(due),-6);a[4].due=key(due);
 return a
}
const validDate=k=>typeof k==='string'&&/^\d{4}-\d\d-\d\d$/.test(k)&&key(date(k))===k;
const num=n=>Number.isFinite(n)&&n>=0&&n<=1e8;
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
// Validate before building a destination. Never truncate a pasted number or
// discard a leading 0/91. Formatting separators don't count as digits.
function mobileCheck(raw,sample=''){
 const digits=raw.replace(/[०-९]/g,c=>c.charCodeAt(0)-0x966);
 const clean=digits.replace(/[\s\-‐‑‒–—]/g,'');
 if(!raw.trim())return {number:''};
 if(!/^\d+(?:[\s\-‐‑‒–—]+\d+)*$/.test(digits.trim())||clean.length!==10)
  return {error:t('सिर्फ़ 10 अंक लिखें। शुरू में 0 या +91 न लगाएँ।','Enter exactly 10 digits without a leading 0 or +91.')};
 // The non-dialable demo fixtures work only for their original service.
 if(sample===clean&&/^000000000[1-4]$/.test(clean))return {number:clean};
 if(!/^[6-9]/.test(clean))
  return {error:t('मोबाइल नंबर 6, 7, 8 या 9 से शुरू होना चाहिए।','A mobile number must start with 6, 7, 8 or 9.')};
 // Conservative typo/placeholder policy. Patterns cannot establish fraud.
 const repeat=/^(\d{2})\1{4}$/.test(clean)||clean.slice(0,5)===clean.slice(5);
 const same=[...new Set(clean)].some(d=>clean.split(d).length-1>=9);
 const sequence='01234567890123456789'.includes(clean)||'98765432109876543210'.includes(clean);
 if(same||repeat||sequence)
  return {error:t('अंक दोहराए गए हैं या गिनती के क्रम में हैं। दूसरा नंबर लिखें या खाली छोड़ें।','This repeated or sequential number is blocked. Use another number or leave it blank.')};
 return {number:clean}
}
function sampleMobile(s){
 return demo?({milk:'0000000001',water:'0000000002',news:'0000000003',wifi:'0000000004'})[s.id]||'':''
}
function upiCheck(raw){
 const value=typeof raw==='string'?raw.trim():'';
 if(value.length>100||value&&(!/^[^\s@]{1,64}@[a-zA-Z0-9.-]{1,32}$/.test(value)||value.includes('..')))
  return {error:t('UPI ID सही लिखें, जैसे नाम@बैंक।','Enter a valid UPI ID, such as name@bank.')};
 return {value}
}
// Migrate only this record. An explicitly cleared field must stay empty.
function readVendor(s){
 const raw=Object.hasOwn(s,'vendorPhone')?s.vendorPhone:(s.phone??'');
 if(typeof raw!=='string'||raw.length>32)throw Error();
 s.vendorName=s.vendorName??'';
 if(typeof s.vendorName!=='string'||s.vendorName.length>60)throw Error();
 s.vendorName=s.vendorName.trim();
 s.vendorPhone=mobileCheck(raw).number||'';
 const upi=s.vendorUpi??'';
 if(typeof upi!=='string'||upi.length>100||upiCheck(upi).error)throw Error();
 s.vendorUpi=upi.trim();
 // Keep older non-mobile entries available in the editor, never as destinations.
 if(raw&&!s.vendorPhone&&!/^000000000[1-5]$/.test(raw))s.legacyContact=raw;
 if(s.legacyContact!==undefined&&(typeof s.legacyContact!=='string'||s.legacyContact.length>32))throw Error();
 if(s.vendorPhone)delete s.legacyContact;
 delete s.phone
}
function activeDigits(s,forBill=false){
 if(!s||s!==active()||(forBill&&s.vendorSince&&month+'-01'<s.vendorSince))return '';
 const mobile=mobileCheck(s.vendorPhone,sampleMobile(s)).number;
 return mobile?'91'+mobile:''
}
function recipient(s){
 const who=s.vendorName?nameOf(s)+' · '+s.vendorName:nameOf(s);
 return who+' (••'+s.vendorPhone.slice(-4)+')'
}
function validate(obj){
 const short=x=>typeof x==='string'&&x.trim()&&x.length<=80;
 if(![1,2].includes(obj?.version)||!Array.isArray(obj.services))throw Error();
 const ids=new Set();
 for(const s of obj.services){
  if(!record(s)||!short(s.id)||!/^[a-z0-9]+$/.test(s.id)||ids.has(s.id)||![s.en,s.hi,s.unitHi,s.unitEn].every(short)||
    !Object.hasOwn(types(),s.type)||!Object.hasOwn(drawings,s.icon)||!num(s.rate)||!num(s.qty)||!s.qty||
    typeof s.deduct!=='boolean'||
    !Number.isInteger(s.free)||s.free<0||s.free>31||!Number.isInteger(s.cycle)||s.cycle<1||s.cycle>120||
    (s.last!==''&&!validDate(s.last))||(s.due&&!validDate(s.due))||!record(s.days)||!record(s.paid))throw Error();
  checkRoutine(s);readVendor(s);ids.add(s.id);
  for(const [k,v] of Object.entries(s.days))if(!validDate(k)||!num(v))throw Error();
  for(const [k,p] of Object.entries(s.paid))if(!validDate(k+'-01')||!record(p)||!validDate(p.date)||(p.through!==undefined&&!validDate(p.through))||!['','Cash','UPI'].includes(p.method)||!num(p.rate)||!num(p.qty)||!p.qty||typeof p.deduct!=='boolean'||!num(p.free))throw Error()
 }
 // Preserve the displayed amount of bills saved before the cutoff was recorded.
 for(const s of obj.services)if(s.type==='daily'){
  for(const p of Object.values(s.paid))p.through??=today
 }
 for(const s of obj.services){
  if(obj.version===1)migrateBook(s);
  if(!Array.isArray(s.payments))throw Error();
  s.tracking??=currentPeriod();
  checkBook(s)
 }
 return obj.services
}
let data=[],real=data;
const active=()=>data.find(s=>s.id===selected);
function hideToast(){clearTimeout(timeout);undo=null;$('#feedback').replaceChildren()}
function toast(message,action=null){
 hideToast();undo=action;
 $('#feedback').innerHTML='<div>'+esc(message)+(action?btn('undo',t('वापस करें','Undo')):'')+'</div>';
 timeout=setTimeout(hideToast,5000)
}
const clone=x=>JSON.parse(JSON.stringify(x));
function change(message,fn,important=false){
 const before=clone(data),id=selected,period=month;
 fn();
 if(!save(message,important)){
  data=before;selected=id;month=period;real=data;render();
  if(writeConflict)syncRecords();
  show(t('सेव नहीं हुआ','Change not saved'),'<p>'+ (writeConflict?t('दूसरी विंडो में हिसाब बदला है। नया हिसाब देखकर फिर कोशिश करें।','The diary changed in another tab. Check the latest entry and try again.'):t('फ़ोन की जगह या ब्राउज़र की सेटिंग जाँचें। पिछला हिसाब नहीं बदला।','Check available storage and browser settings. The previous diary is unchanged.'))+'</p>'+btn('close',t('ठीक है','OK'),'soft wide'));
  return false
 }
 render();
 toast(message,()=>{
  const after=data,current=selected,currentMonth=month;
  data=before;selected=id;month=period;
  if(!save(t('वापस करें','Undo'))){data=after;selected=current;month=currentMonth;toast(t('बदलाव सेव नहीं हुआ','Could not undo'))}
  render()
 });
 return true
}
// Multiply thousandths of a unit by paise before rounding once for the month.
const charge=(q,rate)=>Math.round(Math.round(q*1000)*Math.round(rate*100)/1000)/100;
const btn=(a,label,c='',attrs='')=>`<button type="button" data-act="${a}" class="${c}" ${attrs}>${label}</button>`;
const iconBtn=(a,i,label,c='icon',attrs='')=>btn(a,ic(i),c,`aria-label="${label}" title="${label}" ${attrs}`);
const times=(q,s)=>number(q)+' '+unit(s);
const dayCount=n=>number(n)+t(' दिन',n===1?' day':' days');
const months=n=>number(n)+t(' महीने',n===1?' month':' months');
const paidLabel=p=>p.credit?t('अग्रिम से चुका','Covered by credit'):t('हिसाब हो गया','Paid')+(p.method?' ('+(p.method==='Cash'?t('नकद','Cash'):'UPI')+')':'')+' • '+fmt(p.date,{day:'numeric',month:'short',year:'numeric'});
const missed=s=>s.type==='fixed'?t('छुट्टी','Leave'):t('नहीं आया','Skipped');
function details(s,b){
 const lines=[];
 if(s.type==='daily'){
  if(b.first&&b.first.slice(0,7)===b.period)lines.push([t('गिनती शुरू','Counting from'),fmt(b.first)]);
  lines.push([t('सामान्य','Normal'),dayCount(b.normal)]);
  lines.push([missed(s),b.skip.map(k=>fmt(k)).join(', ')||'—']);
  const changes=sign=>b.extra.filter(({q})=>Math.sign(q)===sign).map(({k,q})=>fmt(k)+' ('+(q>0?'+':'−')+times(Math.abs(q),s)+')').join(', ');
  lines.push([t('एक्स्ट्रा','Extra'),changes(1)||'—']);
  if(b.off.length)lines.push([t('तय छुट्टी','No delivery scheduled'),b.off.map(k=>fmt(k)).join(', ')]);
  if(changes(-1))lines.push([t('कम आया','Short delivery'),changes(-1)])
 }else if(s.type==='count'){
  lines.push([t('आया','Deliveries'),b.orders.map(({k,q})=>fmt(k)+' × '+number(q)).join(', ')||'—'])
 }else{
  lines.push([t('कुल छुट्टियाँ','Total leave'),dayCount(b.skip.length)],[missed(s),b.skip.map(k=>fmt(k)).join(', ')||'—']);
  if(b.deduct&&!b.future)lines.push([t('बिना कटौती की छुट्टी','Free leave'),dayCount(b.free)],[t('कटौती','Deduction'),dayCount(b.cuts)+' • '+money(b.rate-b.amount)])
 }
 return lines
}
const price=(s,b)=>money(b.rate)+' / '+(s.type==='fixed'?t('महीना','month'):unit(s));
function serviceControls(s){
 const digits=activeDigits(s);
 const callLabel=t('कॉल करें','Call');
 const call=digits?`<a class="call" href="tel:+${digits}" data-contact="${s.id}" title="${esc(recipient(s))}">${ic('phone',17)}${callLabel}</a>`:'';
 return `<div class="controls">${call}
 ${btn('edit',ic('edit',17)+t('बदलें','Edit'),'edit','data-id="'+s.id+'"')}</div>`
}
function themeButton(){
 const dark=document.documentElement.dataset.theme==='dark';
 const label=dark?t('लाइट थीम लगाएं','Switch to light theme'):t('डार्क थीम लगाएं','Switch to dark theme');
 return iconBtn('theme',dark?'sun':'moon',label,'theme')
}
function header(){
 installUI();updateUI();
 document.documentElement.lang=t('hi','en');document.title=t('HomeTally • घर का हिसाब','HomeTally');
 $('#banner').innerHTML=walk?.step===0?'':demo?`<div class="demo">${t('डेमो मोड','Demo Mode')} • ${btn('demo',t('डेमो बंद करें','Exit Demo'))}</div>`:storageError?`<div class="demo">${t('हिसाब सेव नहीं हो रहा। सेटिंग्स में कॉपी जाँचें।','Unable to save. Check backups in Settings.')}</div>`:'';
 $('header').innerHTML=`<div class="brand">${art('home',36)}<h1>HomeTally</h1>${t('<span><b>• </b>घर का हिसाब</span>','')}</div>
 <div class="top"><div class="lang">${btn('hi','हिंदी',hi?'chosen':'','aria-pressed="'+hi+'"')}${btn('en','EN',!hi?'chosen':'','aria-pressed="'+!hi+'"')}</div>
 ${themeButton()}${iconBtn('settings','settings',t('सेटिंग्स','Settings'),'settings')}</div>`;
 const nav=$('nav'),x=nav.scrollLeft;
 nav.hidden=Boolean(walk)||!data.length;
 if(nav.hidden){nav.replaceChildren();return}
 nav.innerHTML=data.filter(s=>!s.stopped||s.id===selected).map(s=>btn('select',art(s.icon,34)+esc(nameOf(s)),'pill '+(s.id===selected?'current':''),`data-id="${s.id}" aria-pressed="${s.id===selected}"`)).join('')+btn('new',ic('plus',20)+t('नया जोड़ें','Add New'),'pill add');
 nav.scrollLeft=x
}
function quick(s,b){
 if(month!==today.slice(0,7))return '<div class="quick back-today">'+btn('today',ic('sun',21)+t('आज पर लौटें','Back to today'),'soft')+'</div>';
 if(s.stopped)return '<div class="nothing-due">'+t('सेवा बंद','Stopped')+' · '+shortDate(s.stopped)+'</div>';
 if(s.type==='fixed'){
  const away=s.days[today]===0;
  return '<div class="today-actions">'+(holiday(s,today)?'<strong>'+t('आज साप्ताहिक छुट्टी','Weekly holiday today')+'</strong>':btn('leave-today',away?t('आज की छुट्टी हटाएँ','Clear today’s leave'):t('आज छुट्टी थी','Leave today'),away?'soft':'outline'))+btn('leave-range',t('कई दिन','Several days'),'soft')+'</div>'+yesterday()
 }
 if(s.type==='count'){
  const last=Object.keys(s.days).filter(k=>k<today&&s.days[k]>0).sort().at(-1);
  return `<div class="count-info">${t('आज','Today')} · ${number(s.days[today]||0)}　${t('इस महीने','This month')} · ${number(b.total)}${last?'<small>'+t('पिछली बार','Previous delivery')+' · '+shortDate(last)+'</small>':''}</div>
  <div class="quick water">${btn('one',ic('plus')+'1 '+esc(unit(s))+' '+t('आज आया','Today'),'primary')}${btn('less','−1','soft',s.days[today]?'':'disabled')}</div>${yesterday()}`
 }
 const entry=b.cells[Number(today.slice(-2))-1];
 const status=entry.status==='off'?t('छुट्टी','Day off'):entry.status==='paused'?t('बंद','Paused'):entry.q===0?missed(s):entry.q===null?'':times(entry.q,s);
 const correct=entry.status!=='normal';
 const half=s.icon==='milk'&&entry.qty>=.002;
 return `<div class="quick"><div class="quick-head"><strong>${ic('sun',24)}${t('आज','Today')}${status?' · '+esc(status):''}</strong>${btn('pause',t('कई दिन रोकें','Pause deliveries'),'link')}</div>
 ${entry.q===0||entry.q===null?btn('received',ic('check',19)+t('आज आया','Delivered Today'),'soft'):btn('skipToday',ic('x',19)+t('आज नहीं आया','Skipped Today'),'red')}${btn('extraToday',ic('plus',20)+t('आज एक्स्ट्रा लिया','Extra Today'),'gold')}</div>
 <div class="small-actions">${correct&&entry.q?btn('received',t('सामान्य','Usual')+' · '+number(entry.qty),'link'):''}${half?btn('half',t('आधा','Half')+' · '+esc(times(round(entry.qty/2),s)),'link'):''}${yesterday()}</div>`
}
function yesterday(){
 const d=date(today);d.setDate(d.getDate()-1);
 return btn('day',t('कल','Yesterday')+' · '+fmt(key(d)),'link yesterday','data-day="'+key(d)+'"')
}
function calendar(s,b){
 const dayNames=weekdayNames();
 const labels={normal:t('आया','Delivered'),skip:missed(s),extra:t('एक्स्ट्रा','Extra')};
 if(b.extra.some(e=>e.q<0))labels.less=t('कम आया','Less');
 const marks={less:'minus',normal:'check',skip:'x',extra:'plus'};
 const start=date(month+'-01').getDay();
 const icon=(status)=>ic(marks[status],15);
 return `<section class="card tracker"><div class="row service"><div class="art">${art(s.icon,61)}</div><div class="grow"><h2>${esc(nameOf(s))}</h2><div class="sub">${esc(price(s,b))}${s.type==='daily'?' <span>•</span> '+esc(times(b.qty,s))+' '+patternLabel(dayMask(b.weekly,month===today.slice(0,7)?today:month+'-'+pad(b.days))):''}</div></div>${serviceControls(s)}</div>
 ${quick(s,b)}
 <div class="month">${iconBtn('prev','prev',t('पिछला महीना','Previous month'),'icon',month==='1000-01'?'disabled':'')}
 ${btn('today',esc(monthTitle()),'monthname','title="'+t('इस महीने पर जाएँ','Go to current month')+'"')}
 ${iconBtn('next','next',t('अगला महीना','Next month'),'icon',month==='9999-12'?'disabled':'')}</div>
 <div class="grid">${dayNames.map(d=>'<strong>'+d+'</strong>').join('')}${b.cells.map(({n,k,q,status})=>{
 const now=today===k;
 const caption=status==='planned'?t('तय','Plan'):status==='off'||status==='paused'?t('बंद','Off'):status==='extra'||status==='less'?(q>b.cells[n-1].qty?'+':'−')+number(Math.abs(round(q-b.cells[n-1].qty))):s.type==='count'&&q?'×'+q:now?t('आज','Today'):'';
 const label=fmt(k,{day:'numeric',month:'long',year:'numeric'})+' '+(labels[status]||(status==='planned'?t('तय','Scheduled'):'' )||((status==='off'||status==='paused')?t('बंद','Off'):''))+' '+(q!==null?times(q,s):'');
 return btn('day',`<span>${n}</span>${caption?'<small>'+caption+'</small>':''}${status==='skip'||status==='extra'?icon(status):''}`,'day '+status+(now?' now':''),`data-day="${k}" aria-label="${esc(label)}" ${now?'aria-current="date"':''} ${n===1?'style="grid-column:'+(start+1)+'"':''}`)
 }).join('')}</div>
 <div class="legend">${Object.keys(labels).filter(k=>s.type==='daily'||k===(s.type==='fixed'?'skip':'normal')).map(k=>`<span><i class="${k}">${icon(k)}</i>${labels[k]}</span>`).join('')}${s.type==='fixed'?'<span>'+t('छुट्टी के दिन पर टैप करें','Tap a date to mark leave')+'</span>':''}</div></section>`
}
function summary(s,b){
 const fixed=s.type==='fixed';
 const rows=[...details(s,b),...amounts(b)];
 const dots=new Map([[t('सामान्य','Normal'),'green'],[t('एक्स्ट्रा','Extra'),'amber'],[missed(s),'rust'],[t('कम आया','Short delivery'),'rust']]);
 const balanceRows=`<div><span>${dueWord()}</span><strong>${money(b.due)}</strong></div>${b.credit?`<div class="advance-row"><span>${creditWord()}</span><strong>${money(b.credit)}</strong></div>`:''}`;
 return `<section class="card summary">
 <div class="billhead"><div><h3 tabindex="-1">${b.future?t('आने वाला महीना','Upcoming'):b.credit?creditWord():b.due?dueWord():chargeWord()}</h3><div class="amount">${money(b.future?(b.upcoming?b.rate:0):b.credit||b.due||b.amount)}</div><div class="muted">${monthTitle()}</div></div>${book}</div>
 <div class="rule"></div>
 <div class="breakdown">${!fixed?rateRows(s,b).map(([l,v])=>'<div><strong>'+esc(l)+'</strong><strong>'+esc(v)+'</strong></div>').join(''):''}
 ${b.received||b.brought?'<div><strong>'+chargeWord()+'</strong><strong>'+money(b.amount)+'</strong></div>':''}
 ${rows.map(([l,v])=>`<div><span>${s.type==='daily'?'<b class="dot '+(dots.get(l)||'neutral')+'"></b>':''}${l}</span><span>${esc(v)}</span></div>`).join('')}${balanceRows}</div>
 ${paymentControls(s,b)}
 ${b.future?'':btn('share',ic('wa',23)+t('बिल देखें और भेजें','Preview bill'),'outline wide')}
 </section>`
}
function reminder(s){
 const due=s.last?(s.due||shift(s.last,s.cycle)):'';
 const left=due?Math.round((date(due)-date(today))/86400000):null;
 const label=!due?t('तारीख सेट करें','Set last paid date'):left<0?dayCount(-left)+t(' लेट',' overdue'):left===0?t('आज भरें','Due today'):dayCount(left)+t(' बाकी',' left');
 const full=k=>k?fmt(k,{day:'numeric',month:'short',year:'numeric'}):'—';
 return `<section class="card reminder"><div class="row"><div class="art">${art(s.icon,52)}</div><div class="grow"><h3>${esc(nameOf(s))}</h3>
 <div class="sub">${money(s.rate)} / ${months(s.cycle)}</div></div>${serviceControls(s)}</div>
 <div class="dates"><div>${t('पिछली बार भरा','Last paid')}<strong>${full(s.last)}</strong></div><div>${t('अगली तारीख','Next due')}<strong>${full(due)}</strong></div></div>
 <div class="recharge">${due?`<strong class="${left<=0?'late':''}">${ic('clock',17)}${label}</strong>`:btn('edit',ic('clock',18)+label,'link','data-id="'+s.id+'"')}
 ${s.stopped?'<span>'+t('सेवा बंद','Stopped')+'</span>':btn('recharge',ic('check',19)+t('रिचार्ज हो गया','Mark Recharged'),'soft','data-id="'+s.id+'"')}</div></section>`
}
// Keep paise as integers when adding bills. A service with no charge is
// neither paid nor outstanding. Its row stays available to record a delivery.
function balance(bills){
 let total=0,remaining=0,received=0,credit=0,due=0,paid=0;
 for(const b of bills){
  total+=paise(b.billable??b.amount);remaining+=paise(b.due);credit+=paise(b.credit);received+=paise(b.received);
  if(b.paid)paid++;else if(b.due)due++
 }
 return {total:total/100,remaining:remaining/100,paidAmount:received/100,credit:credit/100,due,paid}
}
function noCharge(){return t('कुछ देना नहीं है','Nothing due')}
function monthStrip(bills){
 if(!bills.size)return '';
 const {total,due,paid}=balance(bills.values());
 if(month>currentPeriod())return '<div class="month-strip">'+t('आने वाला महीना · अभी देय नहीं','Upcoming month · Nothing due yet')+'</div>';
 const status=due?t(due+' बाकी, '+paid+' हो गए',due+' due, '+paid+' paid')
                  :paid?t('इस महीने का सारा हिसाब हो गया ✓','All bills settled for this month ✓'):noCharge();
 return `<button type="button" class="month-strip${!due&&paid?' settled':''}" data-act="overview" aria-haspopup="dialog" title="${t('हर बिल देखें','View all bills')}">
 <strong>${t('इस महीने का कुल:','Month Total:')} ${money(total)}</strong>
 <span aria-hidden="true">•</span> <span>${status}</span>${ic('next',19)}</button>`
}
function render(){
 $('#renewals').replaceChildren();
 if(recovering){$('main').innerHTML='<p class="empty">'+t('हिसाब खुल रहा है…','Opening diary…')+'</p>';return}
 header();storageWarning();
 $('main').classList.toggle('guided',Boolean(walk));
 if(walk){drawGuide();return}
 if(storageError&&!demo&&!data.length){$('main').innerHTML='<div class="empty">'+btn('settings',t('पुराना हिसाब खोलें','Recover your diary'),'soft')+'</div>';return}
 const s=active(),reminders=data.filter(x=>x.type==='remind'&&!x.stopped);
 if(!s&&!data.length&&!demo){welcome();return}
 if(!s){$('main').innerHTML='<section class="card empty">'+btn('new',ic('plus')+t('नया जोड़ें','Add New'),'primary')+'</section>';return}
 const bills=new Map();
 for(const service of data)if(relevant(service,month))bills.set(service.id,bill(service));
 const b=bills.get(s.id)||(s.type!=='remind'?bill(s):null);
 const tracker=b?calendar(s,b)+'<aside>'+summary(s,b)+reminders.map(reminder).join('')+'</aside>'
                 :'<aside class="solo">'+reminder(s)+'</aside>';
 $('main').innerHTML=tracker+monthStrip(bills);showReminder(reminders,s)
}

const cancel=()=>btn('close',t('रहने दें','Cancel'),'soft');
let confirmFn=null,targetDay='';
function show(title,content){
 modal.innerHTML='<div class="title"><h2 id="heading">'+esc(title)+'</h2>'+iconBtn('close','x',t('बंद करें','Close'))+'</div>'+content;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0
}
function updateDemoURL(on){
 try{
  const url=new URL(location.href);
  url.searchParams.delete('tour');url.searchParams.delete('add');
  if(on)url.searchParams.set('demo','1');else url.searchParams.delete('demo');
  history.replaceState(null,'',url.pathname+url.search+url.hash)
 }catch{}
}
function confirmDialog(title,msg,label,fn){
 confirmFn=fn;
 show(title,'<p>'+esc(msg)+'</p><div class="actions">'+cancel()+btn('confirm',label,'red')+'</div>')
}
function daySheet(k,mode=''){
 const s=active(),b=bill(s,k.slice(0,7)),c=b.cells[+k.slice(8)-1],count=s.type==='count',fixed=s.type==='fixed';
 targetDay=k;
 if(fixed&&holiday(s,k)){show(nameOf(s),'<p>'+shortDate(k)+' · '+t('साप्ताहिक छुट्टी, कटौती नहीं','Weekly holiday, no deduction')+'</p>');return}
 b.qty=c.qty;b.rate=c.rate;
 if(k>today&&s.days[k]!==undefined){
  c.q=s.days[k];c.status=c.q>b.qty?'extra':c.q>0&&c.q<b.qty?'less':c.status
 }
 const half=s.icon==='milk'||s.icon==='other',less=mode==='short';
 const delta=less?Math.max(.001,round(b.qty/4)):(half&&!count?0.5:1);
 const q=count?s.days[k]||0:less?(c.status==='less'?c.q:Math.max(.001,round(b.qty/2))):c.status==='extra'?round(c.q-b.qty):delta;
 const choices=fixed?btn('skip',ic('x')+t('छुट्टी','Leave'),'red'):
  btn('normal',ic('check')+t('सामान्य','Normal')+' · '+esc(times(b.qty,s)),'soft')+
  btn('skip',ic('x')+missed(s),'red')+
  btn('extra',ic('plus')+t('एक्स्ट्रा लिया','Extra'),'gold')+
  (half&&b.qty>.001?btn('short',ic('minus')+t('कम आया','Less than usual'),'outline'):'');
 const label=count?t('कुल कितने आए?','How many arrived?'):less?t('कुल कितना आया?','Total delivered'):t('कितना एक्स्ट्रा लिया?','Extra quantity');
 const quantity=`<form id="quantity" class="stack">
 <label for="amount">${label} (${esc(unit(s))})</label>
 <div class="step">${btn('step','−','',`data-by="-${delta}" aria-label="${t('कम करें','Decrease')}"`)}
 <input id="amount" type="number" inputmode="${count?'numeric':'decimal'}" required min="${count?0:.001}" max="${less?round(b.qty-.001):999999}" step="${count?1:.001}" value="${q}">
 ${less?btn('step','+'+number(delta),'','data-by="'+delta+'"'):(half&&!count?btn('step','+0.5','','data-by="0.5"'):'')+btn('step','+1','','data-by="1"')}</div>
 <output for="amount" class="day-total"></output>
 <button class="primary">${t('सेव करें','Save')}</button></form>`;
 const clear=Object.hasOwn(s.days,k)?btn('clear',fixed?t('छुट्टी हटाएं','Clear leave'):t('इस दिन का बदलाव हटाएं','Clear day'),'link'):'';
 show(nameOf(s)+' • '+fmt(k,{day:'numeric',month:'long',year:'numeric'}),`<div class="stack">
 ${k>today?'<small class="muted">'+t('इस दिन से पहले बिल में नहीं जुड़ेगा।','Scheduled entries count only when the date arrives.')+'</small>':''}${count||mode?quantity:choices}
 ${mode?btn('day',t('वापस','Back'),'link','data-day="'+k+'"'):clear}</div>`);
 const f=$('#quantity');
 if(!f)return;
 const input=$('#amount'),total=()=>count||less?+input.value:round(b.qty+Number(input.value));
 function update(){
  const valid=input.validity.valid;
  const cost=charge(total(),b.rate);
  $('.day-total').textContent=valid?(k===today?t('आज का कुल','Today’s total'):fmt(k))+' · '+times(total(),s)+' · '+money(cost):
   less?t('रोज़ से कम मात्रा लिखें','Enter less than the usual quantity')+' ('+times(b.qty,s)+')':'';
  for(const step of f.querySelectorAll('[data-by]')){
   const next=round(+input.value+Number(step.dataset.by));
   step.disabled=next<+input.min||next>+input.max
  }
 }
 input.oninput=update;update();
 f.onsubmit=e=>{
  e.preventDefault();
  if(f.isConnected&&modal.open&&input.validity.valid)saveDay(total())
 }
}
function saveDay(q){
 const s=active(),k=targetDay;
 const period=k.slice(0,7);
 const clear=q==null||s.type==='count'&&q===0;
 const b=bill(s,period),cell=b.cells[+k.slice(-2)-1];
 if(clear?s.days[k]===undefined:s.days[k]===q||s.type==='daily'&&cell.q===q&&s.days[k]===undefined){modal.close();return}
 const apply=()=>{
  modal.close();
  const note=clear?t('बदलाव हटाया','Entry cleared'):q===0?missed(s):times(q,s);
  change(nameOf(s)+' · '+fmt(k)+' · '+note,()=>{
   if(clear)delete s.days[k];else s.days[k]=q;
   if(period<month&&k<today&&month===currentPeriod())month=period
  })
 };
 if(b.entries.length||period<currentPeriod()&&b.brought){
  const copy=clone(s);
  if(clear)delete copy.days[k];else copy.days[k]=q;
  const after=bill(copy,period);
  confirmDialog(t('बदलाव दर्ज करें?','Confirm correction'),nameOf(s)+' · '+shortDate(k)+' — '+t('दिए हुए पैसे सुरक्षित रहेंगे। ','Recorded payments will stay. ')+(after.credit?creditWord():dueWord())+' '+money(cardNumber(after)),t('दर्ज करें','Save change'),apply)
 }else apply()
}
function field(label,id,val,props=''){
 return `<label>${label}<input name="${id}" value="${esc(val)}" ${props}></label>`
}
// Provide common household labels offline. Keep a user's own words when no
// translation is known. Editing one language preserves the other saved label.
const commonNames=[
 ['दूध','Milk'],['अखबार','Newspaper'],['पानी का केन','RO Water'],['कामवाली','Maid'],['वाई-फाई','WiFi'],
 ['ब्रेड','Bread'],['दही','Curd','yogurt'],['अंडे','Eggs'],['सब्ज़ी','Vegetables','सब्जी'],
 ['फल','Fruit','fruits'],['पानी','Water'],['टिफ़िन','Tiffin','टिफिन'],['धुलाई','Laundry'],
 ['माली','Gardener'],['ड्राइवर','Driver'],['सफ़ाई','Cleaning','सफाई'],['बिजली','Electricity'],['गैस','Gas']
];
const commonUnits=[
 ['यूनिट','unit'],['लीटर','L','litre','liter','litres','liters','ltr'],['मिलीलीटर','mL','मि.ली.'],
 ['किलो','kg','किलोग्राम','kilogram'],['ग्राम','g','gram'],['केन','can','कैन'],['पैकेट','packet','pack'],
 ['बोतल','bottle'],['डिब्बा','box'],['दर्जन','dozen'],['अखबार','paper'],['पीस','piece','pc'],['दिन','day'],
 ['महीना','month'],['रिचार्ज','recharge'],['घंटा','hour'],['बार','time'],['टिफ़िन','tiffin','टिफिन']
];
function labelsFor(value,table){
 const row=table.find(words=>words.some(w=>w.toLowerCase()===value.toLowerCase()));
 return row?[row[0],row[1]]:[value,value]
}
function localizedLabel(h,e,table){
 if(!h||h!==e)return t(h,e);
 // Old one-language entries stored the same text twice. Translate known
 // words for display without rewriting the stored original.
 return t(...labelsFor(h,table))
}
function serviceLabels(s,title,measure){
 const labels={};
 for(const [a,b,value,table] of [['hi','en',title,commonNames],['unitHi','unitEn',measure,commonUnits]]){
  const current=t(a,b),other=t(b,a);
  if(!value){
   if(a==='unitHi'){labels[current]=t('यूनिट','unit');labels[other]=s[other]||t('unit','यूनिट')}
   continue
  }
  const [h,e]=labelsFor(value,table);
  labels[current]=value;
  const otherScript=hi?/[a-z]/i:/[\u0900-\u097f]/;
  const keepOther=s[other]&&(s[a]!==s[b]||otherScript.test(s[other]));
  labels[other]=keepOther?s[other]:t(e,h)
 }
 return labels
}
function editor(id,fromBill=false,preset=null){
 const s=id?data.find(x=>x.id===id):preset?{...preset,id:''}:{...defaults()[0],id:'',hi:'',en:'',unitHi:'',unitEn:'',rate:'',icon:'other',vendorName:'',vendorPhone:''};
 if(!s||(fromBill&&s!==active()))return;
 const titleKey=t('hi','en'),unitKey=t('unitHi','unitEn');
 const decimal='type="number" inputmode="decimal" min="0" step=".01" max="99999999" required';
 show(id?t('बदलें','Edit service')+' · '+nameOf(s):t('नया जोड़ें','Add New'),`<form id="service" data-id="${id}" class="stack" autocomplete="off">
 ${field(t('सेवा का नाम','Service name'),titleKey,nameOf(s),'maxlength="40"')}
 <label>${t('किस तरह का हिसाब?','Service type')}<select name="type">${Object.entries(types()).map(([k,v])=>`<option value="${k}" ${s.type===k?'selected':''}>${v}</option>`).join('')}</select></label>
 <div id="price-fields">${field(t('रेट (₹)','Rate (₹)'),'rate',s.rate,decimal)}
 <div id="unit-fields">${field(t('इकाई','Unit'),unitKey,unit(s),'maxlength="18" placeholder="'+t('जैसे लीटर','e.g. L')+'"')}</div>
 </div>
 <div data-kind="daily">${field(t('रोज़ कितना आता है?','Default daily quantity'),'qty',s.qty,'type="number" inputmode="decimal" min=".001" step=".001" max="999999" required')}${weekdayEditor(s)}${specialEditor(s)}</div>
 <div id="effective-box" hidden>${field(t('नया हिसाब कब से?','New rate or quantity from'),'effective',today,'type="date" min="'+currentPeriod()+'-01" max="'+today+'" required')}<small class="muted">${t('पहले की तारीखों का हिसाब नहीं बदलेगा।','Earlier dates keep their original amounts.')}</small></div>
 <div data-kind="fixed">${restEditor(s)}
 <label class="check"><input type="checkbox" name="deduct" ${s.deduct?'checked':''}>${t('छुट्टी के पैसे काटें?','Deduct pay for leaves?')}</label>
 ${field(t('महीने में कितनी छुट्टी बिना कटौती?','Free leave days per month'),'free',s.free,'type="number" inputmode="numeric" min="0" max="31" required')}
 </div>
 <div data-kind="remind" class="stack">${field(t('कितने महीने में?','Cycle in months'),'cycle',s.cycle,'type="number" inputmode="numeric" min="1" max="120" required')}${field(t('पिछली बार कब भरा?','Last paid date'),'last',s.last,'type="date" max="'+today+'" min="1900-01-01"')}</div>
 ${preset?'<details class="weekly vendor-details"><summary>'+t('WhatsApp और UPI (ज़रूरी नहीं)','WhatsApp and UPI (optional)')+'</summary><div class="stack">':''}
 ${field(t('किसे पैसे देते हैं? (ज़रूरी नहीं)','Vendor name (optional)'),'vendorName','','autocomplete="off" maxlength="60"')}
 ${field(t('उनका UPI ID (ज़रूरी नहीं)','Vendor UPI ID (optional)'),'vendorUpi','','type="text" inputmode="email" autocomplete="off" maxlength="100" placeholder="name@okaxis" aria-describedby="upi-help upi-message"')}
 <small id="upi-help" class="muted">${t('जैसे name@okaxis या 9876543210@ybl','e.g., name@okaxis or 9876543210@ybl')}</small><small id="upi-message" role="status" hidden></small>
 ${field(t('उनका फ़ोन नंबर (ज़रूरी नहीं)','Vendor phone number (optional)'),'vendorPhone','','type="tel" autocomplete="off" inputmode="numeric" aria-describedby="phone-message" placeholder="'+t('10 अंक, बिना +91','10 digits, no +91')+'"')}
 <small id="phone-message" role="status" hidden></small>
 ${preset?'</div></details>':''}
 ${s.legacyContact?`<small class="muted">${t('पुराना नंबर','Previous number')} · ${esc(s.legacyContact)}. ${t('कॉल और चैट के लिए यह नंबर बंद है।','Calls and direct chats are disabled for this number.')}</small>`:''}
 <button class="primary wide">${t('सेव करें','Save')}</button>
 ${s.contacts?.length?'<details class="weekly"><summary>'+t('पुराने संपर्क','Previous contacts')+'</summary>'+s.contacts.map(c=>'<p>'+esc(c.name)+' · '+esc(c.phone)+' · '+shortDate(c.until)+'</p>').join('')+'</details>':''}
 ${id&&!s.stopped?btn('archive',t('सेवा बंद करें, हिसाब रखें','Stop service and keep records'),'outline','data-id="'+id+'"'):''}
 ${id?btn('delete',ic('trash',18)+t('हटाएं','Delete service'),'danger','data-id="'+id+'"'):''}</form>`);
 const f=$('#service'),e=f.elements;
 f.reset();
 e.vendorName.value=s.vendorName||'';
 e.vendorUpi.value=s.vendorUpi||'';
 e.vendorPhone.value=s.vendorPhone;bindPattern(f);
 function update(){
  for(const div of f.querySelectorAll('[data-kind]')){
   div.hidden=div.dataset.kind!==e.type.value;
   for(const inp of div.querySelectorAll('input'))inp.disabled=div.hidden
  }
  $('#unit-fields').hidden=['fixed','remind'].includes(e.type.value);
  $('#price-fields').classList.toggle('pair',!$('#unit-fields').hidden);
  e.rate.parentElement.firstChild.nodeValue=({fixed:t('महीने की तनख्वाह (₹)','Monthly salary (₹)'),remind:t('रिचार्ज का खर्च (₹)','Recharge amount (₹)')})[e.type.value]||t('रेट (₹)','Rate (₹)');
  e.free.parentElement.hidden=!e.deduct.checked;
  e.free.disabled=!e.deduct.checked||e.type.value!=='fixed'
 }
 function changed(){
  const changed=tariffChanged(f,s);
  $('#effective-box').hidden=!changed;e.effective.disabled=!changed;
  const all=f.querySelectorAll('.rest-week input:checked').length===7;
  f.querySelectorAll('.rest-week input').forEach(x=>x.setCustomValidity(all&&e.type.value==='fixed'?t('एक काम का दिन चुनें','Keep at least one working day'):''))
 }
 f.addEventListener('input',changed);
 e.type.onchange=e.deduct.onchange=()=>{update();changed()};update();changed();
 if(fromBill){
  e.vendorPhone.focus({preventScroll:true});
  e.vendorPhone.scrollIntoView({block:'center'})
 }
 const phone=e.vendorPhone,message=$('#phone-message');
 const upi=e.vendorUpi,upiMessage=$('#upi-message');
 if(preset)f.querySelector('.vendor-details').addEventListener('invalid',event=>{event.currentTarget.open=true},true);
 function checkUpi(){
  const result=upiCheck(upi.value),error=result.error||'';
  upi.setCustomValidity(error);upi.setAttribute('aria-invalid',String(Boolean(error)));
  upiMessage.hidden=!error;upiMessage.textContent=error;return result
 }
 const fixture=s.vendorPhone===sampleMobile(s)?s.vendorPhone:'';
 function checkPhone(){
  const result=mobileCheck(phone.value,fixture);
  const error=result.error||'';
  phone.setCustomValidity(error);
  phone.setAttribute('aria-invalid',String(Boolean(error)));
  message.hidden=!error;message.textContent=error;
  return result
 }
 e[titleKey].oninput=()=>e[titleKey].setCustomValidity('');
 phone.oninput=()=>{
  if(message.hidden&&phone.value.replace(/[\s\-‐‑‒–—]/g,'').length<10)return;
  checkPhone()
 };
 phone.onblur=checkPhone;
 upi.oninput=()=>{if(upi.value.length>100||upi.value.includes(' ')||upi.value.includes('@'))checkUpi()};
 upi.onblur=checkUpi;
 phone.oninvalid=event=>{event.preventDefault();phone.focus()};
 f.onsubmit=event=>{
  event.preventDefault();
  if(!f.isConnected||!modal.open||(id&&data.find(x=>x.id===id)!==s))return;
  const val=k=>e[k].value.trim(),title=val(titleKey),type=val('type');
  if(!title){e[titleKey].setCustomValidity(t('नाम लिखें','Enter a name'));f.reportValidity();return}
  const result=checkPhone();
  if(result.error){phone.focus();return}
  const upiResult=checkUpi();
  if(upiResult.error){upi.focus();return}
  const vendorName=val('vendorName'),vendorPhone=result.number;
  const labels=serviceLabels(s,title,val(unitKey));
  const service={...s,...labels,id:id||uid(),vendorName,vendorPhone,vendorUpi:upiResult.value,type,rate:+val('rate'),qty:type==='daily'?+val('qty'):1,free:+val('free')||0,deduct:e.deduct.checked,cycle:+val('cycle')||6,last:val('last')};
  applyTerms(s,service);
  if(type!=='daily')delete service.first;
  if(type==='daily'){
   if(val('first'))service.first=val('first');
   else if(s.type!=='daily')service.first=today;
   else delete service.first;
   const mask=chosenMask(f);
   if(!mask){f.querySelector('.weekly').open=true;f.querySelector('.weekdays input').focus();return}
   const since=(!id||s.type!=='daily')?(service.first||today):today;
   if(mask!==dayMask(service.weekly,since))service.weekly={...service.weekly,[since]:mask}
  }
  applySchedule(f,s,service);
  if(s.vendorPhone&&s.vendorPhone!==vendorPhone){
   service.contacts=[...(s.contacts||[]),{until:today,name:s.vendorName,phone:s.vendorPhone}];
   service.vendorSince=today
  }
  if(vendorPhone)delete service.legacyContact;
  if(service.last!==s.last||service.cycle!==s.cycle)delete service.due;
  const apply=()=>{
   const index=data.findIndex(x=>x.id===id);
   if(id&&data[index]!==s)return;
   modal.close();
   if(preset&&!demo&&!data.length)try{localStorage.setItem('ht-lang',t('hi','en'))}catch{}
   change(nameOf(service)+' · '+t('सेव हो गया','Saved'),()=>{
    if(id)data[index]=service;else data.push(service);
    if(!id||s.id===selected)selected=service.id;
    if(!id)month=currentPeriod()
   },s.type!==type);
   rememberSelection();reveal();
   if(fromBill&&active()===service&&service.type!=='remind')preview()
  };
  if(id&&s.type!==type&&(Object.keys(s.days).length||Object.keys(s.paid).length||s.payments?.length||s.pauses||s.weekly||s.prior)){
   service.days={};service.paid={};service.payments=[];
   confirmDialog(t('हिसाब का तरीका बदलें?','Change service type?'),t('इस सेवा की पुरानी एंट्री, तय दिन और पेमेंट हट जाएंगे।','This removes entries, schedules and payments for this service.'),t('बदलें','Change type'),apply)
  }else apply()
 }
}
function settings(){
 const option=standalone()?'':btn('install',ic('install')+installLabel(),'primary');
 const guideButton=btn('demo',ic('play',19)+t('डेमो देखें','Try Demo'),'primary wide');
 const note='<p class="demo-note">'+t('एक महीने का दूध का बिल खुद बनाकर देखें। असली हिसाब नहीं बदलेगा।','Try a month of milk deliveries. Your own records stay separate.')+'</p>';
 if(walk?.step===0){show(t('सेटिंग्स','Settings'),'<div class="stack">'+note+guideButton+'</div>');return}
 const demoAction=demo?btn('demo',t('डेमो बंद करें','Exit Demo'),'outline'):guideButton+note;
 const controls=demo?demoAction:demoAction+option+btn('export',ic('down')+t('हिसाब की कॉपी सेव करें','Save a backup'),'soft')+btn('import',ic('up')+t('कॉपी से हिसाब वापस लाएं','Restore a backup'),'outline')+safetyOptions()+(data.some(s=>s.stopped)?btn('stopped',t('बंद सेवाएँ','Stopped services'),'outline'):'')+btn('reset',ic('trash')+t('सारा हिसाब मिटाएं','Reset all data'),'danger');
 show(t('सेटिंग्स','Settings'),'<div class="stack">'+(demo?option+controls:controls)+'</div>')
}
function download(blob,name){
 try{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);return true
 }catch{return false}
}
function exportDiary(final=false){
 const raw=demo?JSON.stringify({version:2,services:data,demo:true}):pack(data);
 if(!demo)stampCopy('export');
 return download(new Blob([raw],{type:'application/json'}),'HomeTally-'+(demo?'Demo-':final?'Final-':'')+today+'.json')
}
$('#importer').onchange=async e=>{
 if(demo){e.currentTarget.value='';return}
 const input=e.currentTarget,backup=input.files[0];input.value='';
 if(!backup)return;
 try{
  if(backup.size>16000000)throw Error();
  const trigger=modal.firstElementChild;
  const obj=JSON.parse(await backup.text());
  if(!modal.open||trigger!==modal.firstElementChild)return;
  if(obj.demo&&!demo)throw Error();
  const restored=validate(obj);
  restorePrompt(pack(restored))
 }catch{show(t('बैकअप नहीं खुला','Invalid backup'),'<p>'+t('HomeTally की सही JSON फ़ाइल चुनें।','Choose a valid HomeTally JSON file.')+'</p>'+btn('settings',t('वापस','Back'),'soft'))}
};
function replaceAll(list){
 const blocked=storageError&&!demo;
 if(blocked)storageError=false;
 const ok=change(t('हिसाब बदला','Diary replaced'),()=>{data=list;selected=list[0]?.id;month=today.slice(0,7)},true);
 if(blocked&&!ok){storageError=true;render()}
 if(blocked&&ok)hideToast()
}
function whatsappLink(s,text){
 const digits=activeDigits(s,true);
 const label=digits?t('सीधे WhatsApp भेजें','Send Direct on WhatsApp')+' • '+recipient(s)
                   :t('WhatsApp पर भेजें','Send on WhatsApp');
 const url='https://wa.me/'+digits+'?text='+encodeURIComponent(text);
 const prompt=digits?'':s.vendorSince&&month+'-01'<s.vendorSince?'<small class="muted">'+t('पुराने बिल के लिए संपर्क खुद चुनें।','Choose the contact for this earlier bill.')+'</small>':btn('add-vendor',ic('plus',17)+t('सीधे चैट के लिए नंबर जोड़ें','Add vendor number for 1-tap WhatsApp'),'add-vendor','data-id="'+s.id+'"');
 return `<div class="chat-option"><a class="direct primary" data-contact="${s.id}" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${ic('wa',23)}<span>${esc(label)}</span></a>${prompt}<div class="offline-note" hidden role="status"></div></div>`
}
function billText(lines){
 const [service,period]=lines[0];
 const body=lines.slice(1,-1).map(([label,value])=>label+': '+value);
 return [service+' • '+period,'',...body,'',lines.at(-1).join(': ')].join('\n')
}
function receiptActions(readyFile){
 try{
  const canSharePhoto=Boolean(navigator.canShare && readyFile && navigator.canShare({files:[readyFile]}));
  if(canSharePhoto && typeof navigator.share==='function'){
   return btn('send',ic('photo')+t('बिल फोटो (पर्ची) भेजें','Share Bill Photo'),'primary')
  }
 }catch{ /* Some browsers reject file capability checks. */ }
 return savePhotoButton()
}
function savePhotoButton(){
 return btn('download',ic('down')+t('फोटो सेव करें (PNG)','Save Photo (PNG)'),'outline')
}
function bindPhotoAction(readyFile){
 const save=()=>download(readyFile,readyFile.name);
 const share=modal.querySelector('[data-act="send"]');
 if(!share){modal.querySelector('[data-act="download"]').onclick=save;return}
 function failed(error){
  if(error?.name==='AbortError'||!share.isConnected)return;
  modal.querySelector('.offline-save')?.remove();
  share.outerHTML=savePhotoButton();
  modal.querySelector('[data-act="download"]').onclick=save;
  $('#shareInfo').textContent=t('फोटो शेयर नहीं हो सकी।','Photo sharing is unavailable.')
 }
 share.saveOffline=save;
 // Use the prepared file in the original click, before any asynchronous work.
 share.onclick=()=>{
  try{Promise.resolve(navigator.share({files:[readyFile]})).catch(failed)}catch(error){failed(error)}
 }
}
async function preview(){
 const s=active(),b=bill(s),lines=receiptLines(s,b);
 const text=billText(lines),chat=whatsappLink(s,text);
 const title=t('बिल की पर्ची','Bill photo');
 show(title,'<p data-loading role="status">'+t('पर्ची बन रही है…','Preparing bill…')+'</p>');
 const loading=modal.querySelector('[data-loading]');
 const current=()=>modal.open&&loading.isConnected&&s===active();
 try{
 await Promise.all([document.fonts.load('700 18px Diary','HomeTally'),document.fonts.load('700 18px Hindi','दूध')]);await document.fonts.ready;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),W=440;
 const font=(size,weight=700)=>ctx.font=weight+' '+size+'px Diary, "Noto Sans Devanagari", Hindi, system-ui, -apple-system, Roboto, sans-serif';
 function wrap(str,width){
  const out=[];let line='';
  const segments=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('hi',{granularity:'grapheme'}).segment(str)].map(a=>a.segment):[...str];
  for(const c of segments){
   if(ctx.measureText(line+c).width>width){
    let n=line.lastIndexOf(' ');if(n<1)n=line.length;
    out.push(line.slice(0,n));line=line.slice(n).trimStart()
   }
   line+=c
  }
  out.push(line);return out
 }
 font(18);
 function wrapEntries(value){
  const parts=value.split(', ');
  if(parts.length===1)return wrap(value,225);
  const lines=[];
  let current='';
  for(const entry of parts){
   const next=current?current+', '+entry:entry;
   if(ctx.measureText(next).width<=225){current=next;continue}
   if(current)lines.push(current);
   const pieces=wrap(entry,225);
   current=pieces.pop();lines.push(...pieces)
  }
  return [...lines,current]
 }
 const rows=lines.slice(1,-1).map(([k,v])=>[wrap(k,140),wrapEntries(v)]);
 font(24,800);const names=wrap(nameOf(s),380);
 const H=259+names.length*34+rows.reduce((h,[a,b])=>h+Math.max(a.length,b.length)*28+14,0);
 canvas.width=W*2;canvas.height=H*2;ctx.scale(2,2);
 ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,W,H);
 function print(str,x,y,size,align='left',color='#1f2421',weight=700,max=385){
  font(size,weight);ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(str,x,y,max)
 }
 function dash(y){ctx.strokeStyle='#bfb7a2';ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(25,y);ctx.lineTo(415,y);ctx.stroke()}
 print('HomeTally',220,40,22,'center','#326447',900);
 let y=82;
 for(const name of names){print(name,220,y,24,'center','#1f2421',800);y+=34}
 print(monthTitle(),220,y,19,'center');dash(y+22);y+=60;
 for(const [a,v] of rows){
  a.forEach((l,j)=>print(l,26,y+28*j,18,'left','#666353'));
  v.forEach((l,j)=>print(l,414,y+28*j,18,'right'));
  y+=Math.max(a.length,v.length)*28+14
 }
 dash(y-7);print(lines.at(-1)[0],220,y+30,21,'center');
 print(money(cardNumber(b)),220,y+84,40,'center','#285e40',900);
 const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!png)throw Error();
 if(!current())return;
 const readyFile=new File([png],'bill.png',{type:'image/png'});
 const imageUrl=URL.createObjectURL(readyFile);
 const release=()=>URL.revokeObjectURL(imageUrl);
 modal.addEventListener('close',release,{once:true});
 show(title,`<div class="stack"><img class="slip" alt="${esc(nameOf(s))}" src="${imageUrl}">
 ${chat}
 ${receiptActions(readyFile)}
 <div id="shareInfo" role="status"></div></div>`);
 bindPhotoAction(readyFile);
 updateOfflineBill()
 }catch{
  if(current()){
   show(t('फोटो नहीं बनी','Photo unavailable'),chat+'<textarea readonly rows="9">'+esc(text)+'</textarea>');
   updateOfflineBill()
  }
 }
}
function reveal(){
 const el=$('nav .current');
 if(el){const nav=$('nav');nav.scrollLeft+=el.getBoundingClientRect().left-nav.getBoundingClientRect().left-(nav.clientWidth-el.offsetWidth)/2}
}
document.addEventListener('click',e=>{
 const contact=e.target.closest('a[data-contact]');
 if(contact){
  if(contact.classList.contains('direct')&&!navigator.onLine){
   e.preventDefault();
   updateOfflineBill();
   modal.querySelector('.offline-note')?.scrollIntoView({block:'nearest'});
   return
  }
  const s=active();
  if(!s||contact.dataset.contact!==s.id||!contact.isConnected){e.preventDefault();return}
  const digits=activeDigits(s,contact.classList.contains('direct'));
  const target=contact.classList.contains('call')?'tel:+'+digits:'https://wa.me/'+digits;
  if(contact.href.split('?')[0]!==target)e.preventDefault();
  return
 }
 const el=e.target.closest('[data-act]');if(!el)return;
 const {act,id,day,method,by}=el.dataset,s=active(),item=data.find(v=>v.id===id);
 if(guideAction(act,el))return;
 if(act==='launch-upi'){
  const service=data.find(v=>v.id===el.dataset.id),value=el.dataset.amount;
  if(!service||!upiAttempt(service,el.dataset.period,value)){e.preventDefault();return}
  return
 }
 switch(act){
 case 'install':requestInstall();break;
 case 'dismiss-install':
  installDismissed=true;
  if(!demo)try{sessionStorage.setItem('ht-dismiss-install','yes')}catch{}
  installUI();break;
 case 'refresh':location.reload();break;
 case 'dismiss-update':hasUpdate=false;updateUI();break;
 case 'theme':{
  const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
  setTheme(theme);
  if(!demo)try{localStorage.setItem('ht-theme',theme)}catch{toast(t('थीम सेव नहीं हुई','Could not save theme'))}
  el.outerHTML=themeButton();
  if(e.detail===0)$('.theme').focus();
  break
 }
 case 'hi':case 'en':
  hi=act==='hi';if(!demo)try{localStorage.setItem('ht-lang',act)}catch{}render();hideToast();reveal();break;
 case 'demo':
  if(walk?.step===0||!demo)beginGuide();else leaveDemo();
  break;
 case 'settings':settings();break;
 case 'folder':chooseFolder();break;
 case 'history':historySheet();break;
 case 'new':editor('');break;
 case 'edit':editor(id);break;
 case 'add-vendor':if(item&&item===s&&!activeDigits(s))editor(id,true);break;
 case 'select':selected=id;rememberSelection();render();reveal();break;
 case 'overview':overview(el.dataset.period||month);break;
 case 'list-pay':paySheet(item,el.dataset.period,true);break;
 case 'list-undo':if(modal.open&&el.isConnected)removePayment(item,el.dataset.period,item?.payments.find(p=>p.id===el.dataset.entry),true);break;
 case 'payments':paymentHistory();break;
 case 'change-payment':case 'remove-payment':{
  const p=s.payments.find(p=>p.id===el.dataset.entry&&p.month===month);
  if(!p)return;
  if(act==='change-payment')paySheet(s,month,false,p);
  else confirmDialog(t('भुगतान हटाएँ?','Remove payment?'),nameOf(s)+' · '+shortDate(p.date)+' · '+money(p.value/100),t('हटाएँ','Remove'),()=>removePayment(s,month,p,false));
  break
 }
 case 'leave-range':leaveSheet(s);break;
 case 'archive':archiveService(item);break;
 case 'stopped':oldServices();break;
 case 'view-old':modal.close();selected=id;month=periodOf(item.stopped);render();reveal();break;
 case 'renewal':selected=id;month=currentPeriod();rememberSelection();render();reveal();break;
 case 'half':targetDay=today;saveDay(round(bill(s).qty/2));break;
 case 'open-bill':
  if(!item||item.type==='remind')return;
  modal.close();month=el.dataset.period||month;selected=id;rememberSelection();render();reveal();
  $('.summary').scrollIntoView({block:'center'});
  $('.billhead h3').focus({preventScroll:true});break;
 case 'today':month=today.slice(0,7);render();break;
 case 'prev':case 'next':month=shift(month+'-01',act==='prev'?-1:1).slice(0,7);render();break;
 case 'day':daySheet(day);break;
 case 'extraToday':daySheet(today,'extra');break;
 case 'received':targetDay=today;saveDay(bill(s).qty);break;
 case 'leave-today':if(s.type==='fixed'){targetDay=today;saveDay(s.days[today]===0?null:0)}break;
 case 'skipToday':targetDay=today;saveDay(0);break;
 case 'extra':case 'short':daySheet(targetDay,act);break;
 case 'skip':saveDay(0);break;
 case 'normal':saveDay(bill(s,periodOf(targetDay)).cells[+targetDay.slice(-2)-1].qty);break;
 case 'clear':saveDay(null);break;
 case 'one':case 'less':targetDay=today;saveDay(Math.max(0,(s.days[today]||0)+(act==='one'?1:-1)));break;
 case 'step':{
  const field=$('#amount');
  field.value=Math.max(0,round(+field.value+Number(by)));
  field.dispatchEvent(new Event('input',{bubbles:true}));break
 }
 case 'pause':pauseSheet();break;
 case 'pay':paySheet();break;
 case 'upi':upiSheet(s,month);break;
 case 'copy-upi':copyUpi();break;
 case 'upi-no':pendingUPI=null;modal.close();break;
 case 'upi-yes':recordPendingUPI();break;
 case 'method':break;
 case 'recharge':change(nameOf(item)+' · '+t('अगला रिचार्ज','Next recharge')+' '+fmt(shift(today,item.cycle),{day:'numeric',month:'short',year:'numeric'}),()=>{item.last=today;item.due=shift(today,item.cycle)});break;
 case 'delete':{
  const target=id;
  confirmDialog(t('हटाएं?','Delete service?'),nameOf(data.find(v=>v.id===target))+t(' और उसका सारा हिसाब हट जाएगा।',' and all its entries will be deleted.'),t('हटाएं','Delete'),()=>{
   change(t('हटा दिया','Deleted'),()=>{data=data.filter(x=>x.id!==target);if(selected===target)selected=data[0]?.id},true);reveal()
  });break
 }
 case 'undo':{const fn=undo;hideToast();fn?.();reveal();break}
 case 'confirm':modal.close();confirmFn();break;
 case 'close':modal.close();break;
 case 'export':exportDiary();break;
 case 'import':if(!demo)$('#importer').click();break;
 case 'reset':if(!demo)confirmDialog(t('सारा डेटा रीसेट करें?','Reset all data?'),t('सारे बिल और एंट्री हट जाएंगे।','This will erase all bills and entries.'),t('आगे बढ़ें','Continue'),prepareDataReset);break;
 case 'share':preview();break;
 }
});
modal.addEventListener('close',()=>{if(!modal.open){modal.replaceChildren();refreshDate()}});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
function refreshDate(){
 const k=key(new Date());
 if(k===today||modal.open)return;
 if(month===today.slice(0,7))month=k.slice(0,7);
 today=k;render()
}
window.addEventListener('pageshow',refreshDate);document.addEventListener('visibilitychange',refreshDate);setInterval(refreshDate,60000);
window.addEventListener('storage',e=>{
 if(demo)return;
 if(e.key==='ht-theme'){
  setTheme(e.newValue==='light'?'light':'dark');
  $('.theme').outerHTML=themeButton()
 }
 if((e.key===KEY||e.key===null)&&!recovering)syncRecords()
});
function syncRecords(){
 try{
  const raw=localStorage.getItem(KEY);
  if(raw===lastRaw)return;
  const latest=unpack(raw);
  lastRaw=raw;
  if(!latest){
   storageError=true;
   if(!demo){modal.close();hideToast();render()}
   return
  }
  storageError=false;real=latest;
  if(!demo){data=real;if(!active())selected=data[0]?.id;modal.close();hideToast();render()}
 }catch{storageError=true;render()}
}
