// Amounts in the payment book are integer paise. Carry credit forward within
// one service only. An unpaid month remains separately payable.
const paise=x=>Math.round(x*100);
const periodOf=d=>d.slice(0,7);
const nextMonth=m=>periodOf(shift(m+'-01',1));
function dated(map,k,fallback){
 let found='';
 for(const d of Object.keys(map||{}))if(d<=k&&d>found)found=d;
 return found?map[found]:fallback
}
function holiday(s,k){return Boolean(dated(s.rest,k,0)&(1<<date(k).getDay()))}
function dayTerms(s,k,base=terms(s,periodOf(k))){
 const sheet=dated(s.tariffs,k,base);
 const override=sheet.special?.[date(k).getDay()];
 return {rate:override?.rate??sheet.rate,qty:override?.qty??sheet.qty}
}
function entriesFor(s,m){return (s.payments||[]).filter(p=>p.month===m)}
function checkBook(s){
 const validMonth=m=>typeof m==='string'&&validDate(m+'-01');
 const pair=p=>record(p)&&num(p.rate)&&num(p.qty)&&p.qty>0;
 function mapOK(obj,test){
  if(obj!==undefined&&(!record(obj)||Object.entries(obj).some(([k,v])=>!validDate(k)||!test(v))))throw Error()
 }
 const ids=new Set();
 if(s.payments!==undefined&&!Array.isArray(s.payments))throw Error();
 for(const p of s.payments||[]){
  if(!record(p)||typeof p.id!=='string'||!/^[-a-z0-9]{1,80}$/.test(p.id)||ids.has(p.id)||!validMonth(p.month)||!validDate(p.date)||!Number.isSafeInteger(p.value)||p.value<=0||!['','Cash','UPI'].includes(p.method))throw Error();
  ids.add(p.id)
 }
 if(s.tracking!==undefined&&(!validMonth(s.tracking)||s.tracking<'1900-01'))throw Error();
 if(s.stopped!==undefined&&!validDate(s.stopped))throw Error();
 if(s.vendorSince!==undefined&&!validDate(s.vendorSince))throw Error();
 if(s.contacts!==undefined&&(!Array.isArray(s.contacts)||s.contacts.some(c=>!record(c)||!validDate(c.until)||typeof c.name!=='string'||typeof c.phone!=='string'||c.name.length>60||c.phone.length>32)))throw Error();
 mapOK(s.rest,v=>Number.isInteger(v)&&v>=0&&v<127);
 mapOK(s.tariffs,p=>pair(p)&&record(p.special)&&Object.entries(p.special).every(([k,v])=>/^[0-6]$/.test(k)&&pair(v)));
 for(const p of Object.values(s.paid)){
  mapOK(p.locks,v=>pair(v)&&typeof v.on==='boolean'&&typeof v.rest==='boolean');
  if(p.legacyEnd!==undefined&&!validDate(p.legacyEnd))throw Error()
 }
}
function migrateBook(s){
 // v1 settled snapshots only stored terms and a cutoff. Calculate once,
 // using the exact old formula, including any manually entered future dates.
 s.payments=[];
 for(const [m,p] of Object.entries(s.paid)){
  const dates=Array.from({length:countDays(m)},(_,i)=>m+'-'+pad(i+1));
  const units=round(dates.reduce((sum,k)=>{
   const q=s.days[k];
   if(s.type==='count')return sum+(q||0);
   if(s.type==='fixed')return sum+Number(q===0);
   return sum+(q??(k<=(p.through||today)&&k>=(p.first||'')&&scheduled(p.weekly,k)&&!s.pauses?.[k]?p.qty:0))
  },0));
  const cuts=p.deduct?Math.max(0,units-p.free):0;
  const value=s.type==='fixed'?Math.round(paise(p.rate)*(dates.length-cuts)/dates.length):paise(charge(units,p.rate));
  p.legacyEnd=m<periodOf(today)?dates.at(-1):today;
  if(value)s.payments.push({id:'old-'+m,month:m,date:p.date,method:p.method,value})
 }
}
function charges(s,m,now){
 const days=countDays(m),lock=s.paid[m],base=terms(s,m),fixed=s.type==='fixed';
 const {free,deduct}=lock||base,weekly=s.weekly,first=lock?.first||s.first||'';
 const future=m>periodOf(now);
 let total=0,normal=0,extra=[],skip=[],orders=[],cells=[],off=[],scale=0n;
 const groups=new Map();
 for(let n=1;n<=days;n++){
  const k=m+'-'+pad(n),raw=s.days[k],frozen=lock?.locks?.[k];
  const legacy=lock?.legacyEnd&&k<=lock.legacyEnd;
  const {qty,rate}=frozen||(legacy?lock:dayTerms(s,k,base));
  const ended=s.stopped&&k>s.stopped;
  const later=k>now;
  const listed=raw!==undefined;
  let q=null,status='',on=false,rest=false;
  if(s.type==='daily'){
   const rules=legacy?lock.weekly:weekly;
   const begins=legacy?lock.first:s.first;
   rest=frozen?.rest??(k>=(begins||'')&&!scheduled(rules,k));
   on=frozen?.on??(k>=(begins||'')&&!rest&&(!legacy||k<=lock.through));
   const paused=!!s.pauses?.[k];
   if(later&&listed&&!ended)status='planned';
   else if(!later&&listed&&!ended)q=raw;
   else if(!ended){
    if(rest||paused){
     status=rest?'off':'paused';
     if(!later)off.push(k)
    }else if(!later&&on)q=qty
   }
   if(q!==null)status=q===0?'skip':q===qty?'normal':q<qty?'less':'extra';
   if(status==='normal')normal++;
   if(status==='skip')skip.push(k);
   if(status==='extra'||status==='less')extra.push({k,q:round(q-qty)})
  }else if(s.type==='count'&&raw>0&&!ended){
   if(later)status='planned';
   else{q=raw;status='normal';orders.push({k,q})}
  }else if(fixed){
   rest=frozen?.rest??holiday(s,k);
   if(rest&&!ended)status='off';
   else if(!ended&&raw===0){status=later?'planned':'skip';if(!later)skip.push(k)}
  }
  if(q>0){
   const units=Math.round(q*1000);
   scale+=BigInt(units)*BigInt(paise(rate));
   const group=groups.get(rate)||{rate,units:0,dates:[]};
   group.units+=units;group.dates.push(k);groups.set(rate,group)
  }
  total+=q||0;cells.push({n,k,q,status,qty,rate,on,rest})
 }
 const relevant=cells[m===periodOf(now)?Number(now.slice(-2))-1:days-1];
 const qty=relevant.qty,rate=fixed?(lock||base).rate:relevant.rate;
 const cuts=deduct?Math.max(0,skip.length-free):0;
 const upcoming=future&&fixed&&(!s.stopped||m<=periodOf(s.stopped));
 const cents=fixed?(future||s.stopped&&m>periodOf(s.stopped)?0:Math.round(paise(rate)*(days-cuts)/days)):Number((scale+500n)/1000n);
 return {days,rate,qty,total:round(total),normal,extra,skip,orders,cells,amount:cents/100,cuts,deduct,free,off,weekly,first,period:m,future,upcoming,groups:[...groups.values()]}
}
function carryInto(s,m,now){
 if(s.type==='remind')return 0;
 const known=[s.tracking,s.first&&periodOf(s.first),...Object.keys(s.days).map(periodOf),...Object.keys(s.paid),...(s.payments||[]).map(p=>p.month)].filter(Boolean).sort();
 let period=known[0]||m,carry=0;
 const funds=new Map();
 for(const p of s.payments||[])if(p.month<m)funds.set(p.month,(funds.get(p.month)||0)+p.value);
 while(period<m){
  if(period>periodOf(now)||s.stopped&&period>periodOf(s.stopped))break;
  carry+=paise(charges(s,period,now).amount)-(funds.get(period)||0);
  period=nextMonth(period)
 }
 return carry
}
function bill(s,m=month,now=today){
 const b=charges(s,m,now),entries=entriesFor(s,m);
 const brought=carryInto(s,m,now),received=entries.reduce((a,p)=>a+p.value,0);
 const billable=paise(b.amount)+brought,delta=billable-received;
 const paid=delta<=0&&(b.amount>0||brought>0&&received>0)?(entries.at(-1)||{credit:true}):null;
 return {...b,entries,paid,brought:brought/100,billable:Math.max(0,billable)/100,received:received/100,due:Math.max(0,delta)/100,credit:Math.max(0,-delta)/100}
}
function rememberCharges(s,m){
 const prev=s.paid[m],b=charges(s,m,today);
 const locks={...prev?.locks};
 for(const {k,rate,qty,on,rest} of b.cells)if(k<=today)locks[k]={rate,qty,on,rest};
 const p=entriesFor(s,m).at(-1);
 if(!p){delete s.paid[m];return}
 s.paid[m]={...prev,rate:b.rate,qty:b.qty,free:b.free,deduct:b.deduct,through:today,first:prev?.first||s.first,date:p.date,method:p.method,locks}
}
function olderBills(m){
 const rows=[];
 for(const s of data){
  if(s.type==='remind')continue;
  // Do not invent years of debt before the diary was in use.
  const dates=new Set([...Object.keys(s.days).map(periodOf),...(s.payments||[]).map(p=>p.month)]);
  for(let k=s.tracking;k&&k<m&&k<periodOf(today)&&(!s.stopped||k<=periodOf(s.stopped));k=nextMonth(k))dates.add(k);
  for(const k of dates)if(k<m&&k<periodOf(today)){
   const b=bill(s,k);
   if(b.due)rows.push({s,b})
  }
 }
 return rows.sort((a,b)=>b.b.period.localeCompare(a.b.period))
}
