'use strict';
// Optional Chromium smoke, requires playwright-core and a local Chromium executable.
const fs=require('node:fs');const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{createLocalServer}=require('../src/local-web.cjs'),Engine=require('../vendor/game-core/src/engine.cjs');
(async()=>{
 const s=createLocalServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));
 let browser;try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  for(const width of [1440,390,320]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+s.address().port);
   await page.locator('#start:not([disabled])').waitFor();
   for(const faction of ['human','dwarf','elf','lizard']){
    await page.locator('#faction').selectOption(faction);
    for(const sex of ['m','f']){
     await page.locator('#hero-appearance').selectOption(sex);
     const portrait=page.locator('#hero-preview-art');assert.equal(await portrait.getAttribute('src'),'/art/heroes/'+faction+'-'+sex+'-portrait.webp');
     await portrait.evaluate(img=>img.decode());assert.ok(await portrait.evaluate(img=>img.naturalWidth>0));
     const emblem=page.locator('#hero-preview-emblem');assert.equal(await emblem.getAttribute('src'),'/art/ui/emblem-'+faction+'.webp');await emblem.evaluate(img=>img.decode());
    }
   }
   await page.locator('#faction').selectOption('human');await page.locator('#hero-appearance').selectOption('f');
   assert.equal(await page.locator('#catalog button').count(),89);
   assert.equal(await page.locator('#catalog img').count(),89);
   assert.equal(await page.locator('#tier-buttons button').count(),10);
   await page.locator('#tier-buttons button').nth(9).click();await page.locator('#tier').getByText(/91 уровень/).waitFor();
   await page.locator('#tier-buttons button').first().click();await page.locator('#tier').getByText(/1 уровень/).waitFor();
   await page.locator('#expand-portrait').click();await page.locator('#portrait-dialog[open]').waitFor();assert.ok(await page.locator('#dialog-image').evaluate(img=>img.complete&&img.naturalWidth>0));await page.keyboard.press('Escape');await page.locator('#portrait-dialog[open]').waitFor({state:'hidden'});
   await page.locator('#search').fill('не существующее существо');await page.locator('#catalog-empty').waitFor();assert.equal(await page.locator('#start').isDisabled(),true);await page.locator('#reset-filters').click();await page.locator('#start:not([disabled])').waitFor();
   await page.locator('#family').selectOption('Звери');assert.ok(await page.locator('#catalog button').count()<89);await page.locator('#reset-filters').click();await page.locator('#start:not([disabled])').waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(process.env.CI){fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/hall-'+width+'.png',fullPage:true});}
   await page.locator('#search').fill('Тролль');await page.locator('#monster-name').getByText('Тролль',{exact:true}).waitFor();
   assert.equal(await page.locator('#catalog button').count(),1);
   await page.locator('#level-number').fill('12');await page.locator('#level-number').press('Tab');
   await page.locator('#tier').getByText(/12 уровень/).waitFor();
   await page.locator('#search').fill('Крыса-падальщик');
   await page.locator('#monster-name').getByText('Крыса-падальщик',{exact:true}).waitFor();
   await page.locator('#level-number').fill('1');await page.locator('#level-number').press('Tab');
   await page.locator('#tier').getByText(/1 уровень/).waitFor();
   await page.locator('#start:not([disabled])').click();await page.locator('#board .cell').last().waitFor();
   const geometry=await page.locator('#board').evaluate(node=>{const b=node.getBoundingClientRect(),a=node.parentElement.getBoundingClientRect(),tile=node.querySelector('.tile'),gem=tile.querySelector('.gem');return {board:b.width,frame:a.width,square:Math.abs(b.width-b.height),gem:gem.getBoundingClientRect().width/tile.getBoundingClientRect().width,frameArt:getComputedStyle(node,'::after').backgroundImage};});
   assert.ok(geometry.square<=2&&geometry.board/geometry.frame>=.87&&geometry.board/geometry.frame<=.89,JSON.stringify(geometry));
   assert.ok(Math.abs(geometry.gem-.86)<.02);assert.match(geometry.frameArt,/battle3-board-full\.webp/);
   assert.equal(await page.locator('#board .cell-bg i').count(),36);assert.equal(await page.locator('#board .turn-glow .seam').count(),14);assert.equal(await page.locator('#board .tile').count(),36);
   assert.equal(await page.locator('#board .cell').count(),36);
   assert.equal(await page.locator('#battle .fighter').count(),2);
   const heroPortrait=page.locator('#hero-battle-portrait');assert.equal(await heroPortrait.getAttribute('src'),'/art/heroes/human-f-portrait.webp');await heroPortrait.evaluate(img=>img.decode());
   const heroEmblem=page.locator('#hero-battle-emblem');assert.equal(await heroEmblem.getAttribute('src'),'/art/ui/emblem-human.webp');await heroEmblem.evaluate(img=>img.decode());
   assert.equal(await page.locator('#turn').getAttribute('data-state'),'player');
   assert.equal(await page.locator('.fighter-hero').getAttribute('data-active'),'true');
   assert.ok(await page.locator('#enemy-portrait').evaluate(img=>img.complete&&img.naturalWidth>0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const bounds=await page.locator('#board').boundingBox();assert.ok(bounds&&Math.abs(bounds.width-bounds.height)<=2);
   if(width<=640){const hero=await page.locator('.fighter-hero').boundingBox(),actions=await page.locator('.battle-actions').boundingBox();assert.ok(hero.y<bounds.y&&actions.y>bounds.y);}
   if(process.env.CI){fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/battle-'+width+'.png',fullPage:true});}

   assert.equal(await page.locator('#spells .action-card').count(),14);
   assert.equal(await page.locator('#spells .action-mark img').count(),14);
   await page.locator('#spells .action-mark.has-art').last().waitFor();
   for(const img of await page.locator('#spells .action-mark img').all()){await img.waitFor({state:'visible'});assert.ok(await img.evaluate(i=>i.complete&&i.naturalWidth>0));}
   for(const img of await page.locator('#items .action-mark img').all()){await img.waitFor({state:'visible'});assert.ok(await img.evaluate(i=>i.complete&&i.naturalWidth>0));}
   await page.locator('#spells [data-action=fire]').click();
   assert.equal(await page.locator('#spells [data-action=fire]').getAttribute('aria-pressed'),'true');
   await page.locator('#cancel-aim').click();assert.equal(await page.locator('#spells [data-action=fire]').getAttribute('aria-pressed'),'false');
   assert.equal(await page.locator('#cancel-aim').isVisible(),false);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(process.env.CI)await page.screenshot({path:'test-results/actions-'+width+'.png',fullPage:true});
   const board=await page.locator('#board .cell').evaluateAll(c=>c.map(b=>Number(b.dataset.type)));
   const m=Engine.legalMoves(board)[0];assert.ok(m);
   assert.equal(await page.locator('#feedback-content').getAttribute('data-revision'),null);
   const initialResponse=await page.locator('#feedback-content').innerText();
   await page.locator('#board .cell').nth(m.a).click();
   assert.equal(await page.locator('#feedback-content').innerText(),initialResponse);
   await page.locator('#board .cell').nth(m.a).click();
   await page.locator('#board .cell').nth(m.a).click();
   const response=page.waitForResponse(r=>r.url().endsWith('/api/action')&&r.request().method()==='POST');
   await page.locator('#board .cell').nth(m.b).click();
   const accepted=await (await response).json();assert.equal(accepted.ok,true);
   await page.locator('#board .cell:not([disabled])').first().or(page.locator('#result:not([hidden])')).first().waitFor();
   const revision=Number(await page.locator('#feedback-content').getAttribute('data-revision'));assert.ok(revision>=accepted.view.revision&&revision>0);
   assert.equal(await page.locator('#feedback-content .feedback-label').count(),1);
   const deltas=await page.locator('#feedback-content [data-delta]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.delta)));assert.ok(deltas.every(n=>Number.isFinite(n)&&n!==0));
   if(process.env.CI)await page.screenshot({path:'test-results/feedback-'+width+'.png',fullPage:true});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.locator('#back').click();await page.locator('#hall').waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('Browser smoke: 1440/390/320, 89 portraits, filters/reset, ten tiers, full-size portrait dialog, start/swap/back, no JS errors or horizontal overflow.');
 }finally{if(browser)await browser.close();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
