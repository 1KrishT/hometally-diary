const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const fs=require('node:fs');
const html=fs.readFileSync(require.resolve('../dist/index.html'),'utf8');
const boot=(url='https://example.test/')=>{
 let visibility='hidden';
 const {window:w}=new JSDOM(html,{url,runScripts:'dangerously',beforeParse(w){
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.HTMLDialogElement.prototype.close=function(){this.open=false};
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  Object.defineProperty(w.document,'visibilityState',{get:()=>visibility});
 }});
 const run=code=>w.eval(code),el=q=>w.document.querySelector(q),act=(a,root='')=>{const x=el(root+' [data-act="'+a+'"]');assert.ok(x,a);x.click()};
 return {w,run,el,act,visible(){visibility='visible';w.document.dispatchEvent(new w.Event('visibilitychange'))}}
};
(async()=>{
const a=boot();
try{
 const {run,el,act}=a;
 run('today="2028-03-16";month="2028-03";data=defaults();data.forEach(s=>s.tracking="2028-01");selected="milk";render()');
 let milk=run('active()');
 run('active().payments=[{id:"feb-pay",month:"2028-02",date:"2028-02-20",method:"Cash",value:50000}]');
 let b=run('bill(active())');
 assert.equal(b.brought,3100);assert.equal(b.due,4060);
 run('active().days["2028-01-01"]=0');b=run('bill(active())');
 assert.equal(b.brought,3040);assert.equal(b.due,4000);
 run('hi=false;render()');
 const rows=run('receiptLines(active(),bill(active()))');
 assert.ok(rows.some(([label,value])=>label.includes('Previous balance (February 2028)')&&value==='₹3,040'));
 assert.ok(rows.some(([label,value])=>label==='Still due'&&value==='₹4,000'));
 const advance=run('(()=>{const s=clone(active());s.payments=[{id:"jan-over",month:"2028-01",date:"2028-01-31",method:"UPI",value:400000},{id:"feb-over",month:"2028-02",date:"2028-02-29",method:"UPI",value:400000}];return bill(s)})()');
 assert.equal(advance.due,0);assert.equal(advance.credit,3500);
 const advanceRows=run('(()=>{const s=clone(active());s.payments=[{id:"jan-over",month:"2028-01",date:"2028-01-31",method:"UPI",value:400000},{id:"feb-over",month:"2028-02",date:"2028-02-29",method:"UPI",value:400000}];return receiptLines(s,bill(s))})()');
 assert.ok(advanceRows.some(([label,value])=>label==='Still due'&&value==='₹0'));
 assert.ok(advanceRows.some(([label,value])=>label==='Advance left'&&value==='₹3,500'));
 assert.equal(run('bill(data.find(s=>s.id==="wifi")).brought'),0);
 run('active().vendorUpi="milk@okaxis";render()');
 assert.match(el('.summary').textContent,/Pay ₹4,000 via UPI/);
 assert.equal(run('bill(active()).due'),4000);
 act('edit');assert.equal(el('[name=vendorUpi]').value,'milk@okaxis');
 el('[name=vendorUpi]').value='not a valid id';el('[name=vendorUpi]').dispatchEvent(new a.w.Event('input',{bubbles:true}));
 el('#service').requestSubmit();assert.equal(el('[name=vendorUpi]').getAttribute('aria-invalid'),'true');assert.equal(run('active().vendorUpi'),'milk@okaxis');
 el('[name=vendorUpi]').value='  newmilk@ybl  ';el('[name=vendorUpi]').dispatchEvent(new a.w.Event('input',{bubbles:true}));el('#service').requestSubmit();
 assert.equal(run('active().vendorUpi'),'newmilk@ybl');milk=run('active()');
 act('edit');assert.equal(el('[name=vendorUpi]').value,'newmilk@ybl');act('close');
 act('upi');assert.equal(el('[name=amount]').value,'4000');
 el('[name=amount]').value='123.45';el('[name=amount]').dispatchEvent(new a.w.Event('input',{bubbles:true}));
 const link=el('#upi-open'),url=new URL(link.href);
 assert.equal(url.protocol,'upi:');assert.equal(url.hostname,'pay');assert.equal(url.searchParams.get('pa'),'newmilk@ybl');
 assert.equal(url.searchParams.get('pn'),'Milk');assert.equal(url.searchParams.get('am'),'123.45');assert.equal(url.searchParams.get('cu'),'INR');
 assert.match(url.searchParams.get('tn'),/Milk.*March 2028.*bill/);
 let copied='';Object.defineProperty(a.w.document,'execCommand',{value:()=>{copied=el('#upi-copy').value;return true}});
 await run('copyUpi()');assert.equal(copied,'newmilk@ybl');assert.match(el('#upi-copy-status').textContent,/copied/);
 act('close');
 assert.equal(run('upiAttempt(active(),"2028-03","123.45")'),true);
 a.visible();assert.match(el('#heading').textContent,/Payment made/);
 act('upi-yes');assert.equal(milk.payments.length,2);assert.equal(milk.payments.at(-1).method,'UPI');assert.equal(milk.payments.at(-1).value,12345);
 run('recordPendingUPI()');assert.equal(milk.payments.length,2);
 run('pendingUPI={serviceId:"milk",month:"2028-03",value:100,time:Date.now()-900001,paymentId:"expired",recorded:false}');a.visible();
 assert.equal(el('dialog').open,false);assert.equal(run('pendingUPI'),null);
 run('selected="news";render()');act('edit');assert.equal(el('[name=vendorUpi]').value,'');act('close');
 console.log('PASS monthly debt and advance math, retroactive recalculation, isolated UPI IDs, validation, partial deep link, copy fallback, return confirmation, expiry and idempotency');
}finally{a.w.close()}
const demo=boot('https://example.test/?demo=1');
let localTouches=0,indexedDBTouches=0;
try{
 const {w,run,el,act}=demo;
 const storage={getItem(){localTouches++;return null},setItem(){localTouches++},removeItem(){localTouches++}};
 Object.defineProperty(w,'localStorage',{configurable:true,get(){localTouches++;return storage}});
 Object.defineProperty(w,'indexedDB',{configurable:true,get(){indexedDBTouches++;return {open(){indexedDBTouches++},deleteDatabase(){indexedDBTouches++}}}});
 assert.equal(run('demo'),true);assert.equal(localTouches,0);assert.equal(indexedDBTouches,0);
 act('settings');assert.equal(el('[data-act=import]'),null);assert.equal(el('[data-act=reset]'),null);assert.equal(el('[data-act=folder]'),null);
 assert.equal(el('header [data-act=demo]'),null);
 run('updateDemoURL(false)');assert.equal(w.location.search,'');
 assert.equal(localTouches,0);assert.equal(indexedDBTouches,0);
 console.log('PASS query demo uses memory only, keeps restore/reset/folder controls hidden, and removes its URL flag');
}finally{demo.w.close()}
})().catch(e=>{console.error(e);process.exit(1)});
