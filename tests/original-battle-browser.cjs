'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
 for(const width of [1440,390,320]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  await page.goto(pathToFileURL(path.resolve('original-battle-dist/index.html')).href);
  await page.locator('#psr-lobby').waitFor();
  assert.equal(await page.locator('#arena-hero').getAttribute('aria-pressed'),'true');
  for(const id of ['arena-hero','arena-monster']){const art=page.locator('#'+id+' img');await art.evaluate(img=>img.decode());assert.equal(await art.evaluate(img=>img.naturalWidth),1536);assert.equal(await art.evaluate(img=>img.naturalHeight),1024);}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.locator('#opponentFaction').selectOption('elf');await page.locator('#opponentGender').selectOption('f');await page.locator('#opponentLevel').fill('10');
  if(process.env.CI){fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/original-battle-lobby-'+width+'.png',fullPage:true});}
  await page.locator('#psr-start').click();await page.locator('html[data-psr-original=ready][data-psr-mode=hero]').waitFor({timeout:30000});
  assert.equal(await page.evaluate(()=>fighters.right.shadowHero.faction),'elf');assert.equal(await page.evaluate(()=>fighters.right.shadowHero.level),10);assert.equal(await page.evaluate(()=>fighters.right.shadowHero.gender),'f');
  if(process.env.CI)await page.screenshot({path:'test-results/original-battle-hero-'+width+'.png'});
  await page.goto(pathToFileURL(path.resolve('original-battle-dist/index.html')).href);
  await page.locator('#arena-monster').click();assert.ok(await page.locator('#monster option').count()>=89);
  await page.locator('#monster').selectOption('rat');await page.locator('#monsterLevel').fill('1');await page.locator('#psr-start').click();
  await page.locator('html[data-psr-original=ready]').waitFor({timeout:30000});
  await page.locator('#board .tile').last().waitFor();
  assert.equal(await page.evaluate(()=>fighters.right.monsterId),'rat');assert.equal(await page.evaluate(()=>fighters.right.shadowHero),null);
  assert.ok(await page.locator('#fighter-left .avatar').isVisible());assert.ok(await page.locator('#fighter-right .avatar').isVisible());
  assert.ok(await page.locator('#spellbar button.magic').count()>0);assert.equal(await page.locator('#map-view').isVisible(),false);
  assert.ok(await page.locator('#board').evaluate(n=>Math.abs(n.getBoundingClientRect().width-n.getBoundingClientRect().height)<2));
  await page.waitForTimeout(1000);
  if(process.env.CI){fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/original-battle-'+width+'.png'});}
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await page.close();
 }
 console.log('Original HM client battle boot and original panels verified at 1440/390/320; no external requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
