'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core'),Engine=require('../vendor/game-core/src/engine.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  for(const width of [1440,390,320]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[],requests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
   await page.goto(pathToFileURL(path.join(__dirname,'../preview-dist/index.html')).href);
   await page.locator('#start:not([disabled])').waitFor();
   assert.equal(await page.locator('#catalog button').count(),89);
   await page.locator('#faction').selectOption('elf');await page.locator('#hero-appearance').selectOption('f');
   await page.locator('#hero-preview-art').evaluate(img=>img.decode());
   await page.locator('#search').fill('Крыса-падальщик');await page.locator('#monster-name').getByText('Крыса-падальщик',{exact:true}).waitFor();
   await page.locator('#start:not([disabled])').click();await page.locator('#board .cell').last().waitFor();
   await page.locator('#hero-battle-portrait').evaluate(img=>img.decode());
   await page.locator('#enemy-portrait').evaluate(img=>img.decode());
   for(const im of await page.locator('#spells .action-mark img').all())await im.evaluate(img=>img.decode());
   const board=await page.locator('#board .cell').evaluateAll(c=>c.map(b=>{const img=b.querySelector('img');return img?['sapphire','ruby','emerald','onyx'].indexOf(img.getAttribute('src').split('/').pop().split('.')[0]):-1;}));
   const m=Engine.legalMoves(board)[0];assert.ok(m);
   await page.locator('#board .cell').nth(m.a).click();await page.locator('#board .cell').nth(m.b).click();
   await page.locator('#feedback-content[data-revision]').waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.locator('#back').click();await page.locator('#hall').waitFor();
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await page.close();
  }
  console.log('Offline file:// preview: desktop and mobile, original art, battle action, no network requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
