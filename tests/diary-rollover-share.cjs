const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync(require.resolve('../dist/index.html'),'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block',timezoneId:'Asia/Kolkata'});
  const page=await ctx.newPage();page.setDefaultTimeout(10000);
  await page.addInitScript(()=>{
   window.canvasPrinted=[];
   const original=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(value,...args){window.canvasPrinted.push(String(value));return original.call(this,value,...args)}
  });
  const url='https://rollover.invalid/';
  await ctx.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html',body:html}):r.abort());
  await page.clock.setFixedTime(new Date('2028-03-16T08:00:00+05:30'));await page.goto(url);await page.evaluate(()=>storageReady);await page.evaluate(require('./household.js'));
  await page.evaluate(()=>window.eval('today="2028-03-16";month="2028-03";hi=false;const milk=data.find(s=>s.id==="milk");milk.tracking="2028-01";milk.days["2028-01-01"]=0;milk.payments=[{id:"jan-part",month:"2028-01",date:"2028-01-31",method:"Cash",value:100000}];selected="milk";render()'));
  const due=await page.evaluate(()=>bill(active()).due);
  const prior=await page.evaluate(()=>bill(active()).brought);
  assert.ok(due>0);assert.ok(prior>0);
  await page.locator('[data-act=share]').click();await page.locator('.slip').waitFor();
  const printed=await page.evaluate(()=>canvasPrinted.join('\n'));
  assert.match(printed,/Previous[\s\S]*balance[\s\S]*\(February 2028\)/);
  assert.ok(printed.includes('₹'+prior.toLocaleString('en-IN')));
  assert.ok(printed.includes('Still due'));assert.ok(printed.includes('₹'+due.toLocaleString('en-IN')));
  const message=new URL(await page.locator('.direct').getAttribute('href')).searchParams.get('text');
  assert.match(message,/Previous balance \(February 2028\)/);assert.match(message,/Still due/);
  assert.equal(await page.locator('[data-act=upi]').count(),0);
  console.log('PASS rolled balance appears in the visible bill, PNG canvas, and WhatsApp text with the same due amount');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
