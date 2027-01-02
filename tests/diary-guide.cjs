const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync(require.resolve('../dist/index.html'),'utf8');
const base='https://household.invalid/hometally-diary/';

async function check(browser,width,height,link){
 const context=await browser.newContext({viewport:{width,height},timezoneId:'Asia/Kolkata',serviceWorkers:'block'});
 const page=await context.newPage();
 const errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',route=>{
  if(route.request().url().split('?')[0]===base)return route.fulfill({contentType:'text/html',body:html});
  if(route.request().url()===base+'icons/icon-192.png')return route.fulfill({path:require.resolve('../dist/icons/icon-192.png')});
  external.push(route.request().url());return route.abort()
 });
 page.setDefaultTimeout(6500);
 const find=q=>page.locator(q),tap=async a=>find('[data-act="'+a+'"]').first().click();
 const fit=async part=>{
  await page.evaluate(()=>document.fonts.ready);
  if(process.env.GUIDE_SCREENSHOTS)await page.screenshot({path:process.env.GUIDE_SCREENSHOTS+'/'+width+'-'+part+'.png',fullPage:true});
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('html,main,.guide-panel,.welcome,.practice-calendar,.practice-slip,.guide-form,dialog[open]')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className||n.tagName)),[],part+' overflow at '+width);
 };
 const stored=()=>page.evaluate(()=>localStorage.getItem('hometally-v2'));
 const run=async()=>{
  await find('.welcome').waitFor();
  await find('main [data-act="settings"]').click();
  await find('dialog [data-act="demo"]').click();
  await find('#guide-rate input').waitFor();
 };
 await page.clock.setFixedTime(new Date('2028-03-01T08:00:00+05:30'));
 await page.goto(base+(link?'?tour=1':''));
 await find('.welcome').waitFor();
 assert.equal(await find('.day,nav .pill,.amount').count(),0);
 const blank=await stored();
 if(link)assert.equal(blank,null);else assert.deepEqual(JSON.parse(blank).services,[]);
 await fit('welcome');
 await run();
 await fit('rate');
 await find('#guide-rate input').fill('65');
 await find('#guide-rate button').click();
 await fit('calendar');
 assert.equal(await find('.grid .day').count(),29);
 assert.equal(await find('.due strong').innerText(),'₹1,885');
 await find('.guide-date').click();
 await fit('correction');
 assert.equal(await find('.due strong').innerText(),'₹1,820');
 await find('.guide-date').click();
 assert.equal(await find('.due strong').innerText(),'₹1,885');
 await find('.guide-date').click();
 await tap('guide-review');
 await fit('bill');
 assert.equal(await find('.due strong').innerText(),'₹1,820');
 for(const action of ['guide-chat','guide-upi']){
  await tap(action);
  await fit(action);
  assert.match(await find('.guide-message').innerText(),/₹1,820/);
  if(action==='guide-chat')assert.match(await find('.guide-message').innerText(),/12/);
  assert.equal(await find('a').count(),0);
  await find('dialog .primary').click()
 }
 assert.equal(await stored(),blank);
 await tap('create-service');
 await find('.service-picks').waitFor();
 assert.equal(await find('html').getAttribute('lang'),link?'en':'hi');
 await fit('pick');
 await find('[data-preset="milk"]').click();
 await fit('add');
 await find('.vendor-details summary').click();
 assert.equal(await find('#service [name=vendorUpi]').isVisible(),true);
 await find('.vendor-details summary').click();
 await find('#service [name="rate"]').fill('62');
 await find('#service button.primary').click();
 await find('.day.now').waitFor();
 const own=await stored();
 assert.equal(JSON.parse(own).services.length,1);
 assert.equal(JSON.parse(own).services[0].rate,62);
 assert.equal(await find('.amount').innerText(),'₹62');
 await page.reload();await find('.day.now').waitFor();
 assert.equal(await find('html').getAttribute('lang'),link?'en':'hi');
 assert.equal(await find('.welcome').count(),0);
 await tap('settings');await find('dialog [data-act=demo]').click();
 await find('#guide-rate button').click();await find('.guide-date').click();
 await find('#banner button').click();await find('.day.now').waitFor();
 assert.equal(await stored(),own);
 assert.equal(await find('.amount').innerText(),'₹62');
 await page.goto(base+'?tour=1');await run();await page.reload();await find('.welcome').waitFor();
 assert.equal(await stored(),own);
 await tap('return-home');await find('.day.now').waitFor();
 assert.equal(await stored(),own);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 await context.close();
 console.log('PASS guided diary, previews and saved household at '+width+'px')
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{for(const size of [[390,844,true],[320,568,false],[1366,850,true],[768,1024,false]])await check(browser,...size)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
