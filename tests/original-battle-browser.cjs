'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
 for(const width of [1440,390,320]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  await page.goto(pathToFileURL(path.resolve('original-battle-dist/index.html')).href+'?faction=dwarf&level=1&monster=rat&monsterLevel=1');
  await page.locator('html[data-psr-original=ready]').waitFor({timeout:30000});
  await page.locator('#board .tile').last().waitFor();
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
