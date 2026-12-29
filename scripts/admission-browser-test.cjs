// Run after build with Playwright available on the Node module path.
// All page traffic is intercepted. No database, account, or real submission.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:360,height:740},deviceScaleFactor:2,reducedMotion:'reduce'});
  const errors=[];
  let submissions=0;
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.route('**/*',route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.hostname!=='test.local')return route.abort();
   const path=url.pathname;
   if(path==='/api/settings')return route.fulfill({json:{country:'IN',ready:true,admissionOpen:true,fee:'',singleFee:'',copy:{}}});
   if(path==='/api/register'){
    submissions++;
    const body=request.postDataBuffer().toString('latin1');
    for(const field of ['mobile','quotedFee','photo','agree'])if(!body.includes('name="'+field+'"'))errors.push(field);
    return route.fulfill({status:201,json:{id:'test',studentCode:'TEST-001',fee:999,batch:'Both',savings:2000}});
   }
   const local='dist'+path+(path.endsWith('/')?'index.html':'');
   if(!fs.existsSync(local)){errors.push(path);return route.fulfill({status:404})}
   return route.fulfill({path:local});
  });
  await page.goto('https://test.local/');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'auto');
  await page.click('#menu');
  assert.equal(await page.getAttribute('#menu','aria-expanded'),'true');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'menu');
  await page.click('#menu');
  await page.locator('.hero h1').dispatchEvent('pointerdown');
  assert.equal(await page.getAttribute('#menu','aria-expanded'),'false');
  await page.fill('#student','Example Student');
  await page.selectOption('#age','0');
  await page.fill('#guardian','Example Guardian');
  await page.selectOption('#age','1');
  assert.equal(await page.inputValue('#guardian'),'');
  await page.waitForFunction(()=>document.querySelector('#countryCode').options.length>100);
  await page.fill('#mobile','9876543210');
  await page.fill('#city','Example City');
  await page.fill('#education','Example class');
  await page.selectOption('#language','2');
  await page.selectOption('#batch','2');
  await page.check('#agree');
  await page.setInputFiles('#profilePhoto',{name:'broken.jpg',mimeType:'image/jpeg',buffer:Buffer.from('invalid')});
  await page.waitForSelector('#profilePhoto[aria-invalid=true]');
  for(let i=0;i<2;i++){
   await page.setInputFiles('#profilePhoto','al-misbah-favicon.png');
   await page.waitForSelector('.photo-preview:visible');
   if(!i){
    await page.click('.remove-photo');
    assert.equal(await page.isVisible('.photo-preview'),false);
   }
  }
  const form=await page.locator('#apply').elementHandle();
  await page.click('#theme');
  assert(await form.evaluate(el=>el.isConnected));
  assert(await page.isVisible('.photo-preview'));
  await page.selectOption('#lang','hi');
  assert.equal(await page.inputValue('#student'),'Example Student');
  assert(await page.isVisible('.photo-preview'));
  await page.waitForFunction(()=>document.querySelector('#countryCode').options.length>100);
  assert(await page.locator('#apply').evaluate(form=>form.checkValidity()));
  await page.click('#submitAdmission');
  await page.waitForURL('**/application-success/');
  await page.waitForSelector('#receipt:visible');
  assert.match(await page.innerText('#receipt'),/TEST-001/);
  assert.equal(submissions,1);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile navigation, theme, guardian, photo replacement, language, mock submission and receipt');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
