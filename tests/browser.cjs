'use strict';
// Optional Chromium smoke, requires playwright-core and a local Chromium executable.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{createLocalServer}=require('../src/local-web.cjs'),Engine=require('../vendor/game-core/src/engine.cjs');
(async()=>{
 const s=createLocalServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));
 let browser;try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+s.address().port);
   await page.locator('#start:not([disabled])').waitFor();
   assert.equal(await page.locator('#catalog button').count(),89);
   await page.locator('#search').fill('Тролль');await page.locator('#monster-name').getByText('Тролль',{exact:true}).waitFor();
   assert.equal(await page.locator('#catalog button').count(),1);
   await page.locator('#level-number').fill('12');await page.locator('#level-number').press('Tab');
   await page.locator('#tier').getByText(/12 уровень/).waitFor();
   await page.locator('#search').fill('Крыса-падальщик');
   await page.locator('#monster-name').getByText('Крыса-падальщик',{exact:true}).waitFor();
   await page.locator('#level-number').fill('1');await page.locator('#level-number').press('Tab');
   await page.locator('#tier').getByText(/1 уровень/).waitFor();
   await page.locator('#start:not([disabled])').click();await page.locator('#board .cell').last().waitFor();
   assert.equal(await page.locator('#board .cell').count(),36);
   const board=await page.locator('#board .cell').evaluateAll(c=>c.map(b=>{const img=b.querySelector('img');return img?['sapphire','ruby','emerald','onyx'].indexOf(img.getAttribute('src').split('/').pop().split('.')[0]):-1;}));
   const m=Engine.legalMoves(board)[0];assert.ok(m);
   await page.locator('#board .cell').nth(m.a).click();await page.locator('#board .cell').nth(m.b).click();
   await page.waitForFunction(()=>document.querySelector('#turn').textContent==='Ваш ход'||!document.querySelector('#result').hidden);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.locator('#back').click();await page.locator('#hall').waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('Browser smoke: desktop 1440 and mobile 390, catalogue/filter/level/start/swap/back, no JS errors or horizontal overflow.');
 }finally{if(browser)await browser.close();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
