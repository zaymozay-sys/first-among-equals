'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright-core');
const {createWorkbench}=require('./faction-browser-server.cjs');
const Tactical=require('./faction-tactical-rules.cjs'),Engine=require('../vendor/game-core/src/engine.cjs');
(async()=>{
 const server=createWorkbench();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  fs.mkdirSync('test-results/faction-workbench',{recursive:true});
  for(const width of [1440,390,320]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port);
   await page.locator('#board .cell').last().waitFor();
   const state=()=>page.evaluate(()=>fetch('/state').then(r=>r.json()));
   const reset=async(faction)=>{
    await page.locator('#left').selectOption(faction);await page.locator('#right').selectOption('lizard');await page.locator('#venom').selectOption('hm');
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/reset')&&r.ok()),page.locator('#reset').click()]);
    await page.locator('#ability:not([disabled])').waitFor();
    assert.equal((await state()).state.fighters.left.faction,faction);
   };
   const activate=async(selector)=>{
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/action')&&r.ok()),page.locator(selector).click()]);
    await page.waitForFunction(()=>document.querySelector('#revision').textContent==='1');
    return (await state()).state;
   };
   for(const faction of ['human','dwarf','elf','lizard']){
    await reset(faction);
    assert.equal(await page.locator('#board .cell').count(),36);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    let s;
    if(faction==='human'){s=await activate('#ability');assert.equal(s.fighters.left.qaVow.phase,'guard');}
    else if(faction==='lizard'){s=await activate('#ability');assert.equal(s.fighters.right.poison.layers.length,1);assert.ok(s.fighters.right.poison.layers[0].firstBonus>0);}
    else if(faction==='dwarf'){
     await page.locator('#ability').click();const cells=page.locator('#board [data-type="3"]');assert.ok(await cells.count()>=2);
     await cells.nth(0).click();await cells.nth(1).click();s=await activate('#confirm');assert.equal(s.board.runes.filter(Boolean).length,2);
     assert.equal(await page.locator('#board [data-rune="left"]').count(),2);
    }else{
     const before=(await state()).state;const b=before.board.typ.map((type,i)=>type<0?null:{id:i,type,value:before.board.val[i]});
     let target;
     for(let i=0;i<30&&!target;i++)if(i%6!==5)for(const dir of [1,-1]){
      const rotated=Tactical.wind(b,i,dir);if(rotated&&Engine.bonusMap(rotated.map(t=>t?.type??-1))){target={i,dir};break;}
     }
     assert.ok(target,'test board has a matching rotation');await page.locator('#ability').click();await page.locator('#board .cell').nth(target.i).click();
     assert.equal(await page.locator('#board .selected').count(),4);
     s=await activate(target.dir===1?'#clockwise':'#counterclockwise');assert.equal(s.fighters.left.charge,0);assert.equal(s.turn,'left');assert.equal(s.fighters.left.qaUsed,true);
    }
    assert.equal(s.revision,1);
    const expected={human:'vow',dwarf:'runes',elf:'wind',lizard:'poison'}[faction];
    assert.equal(await page.locator('#fx-message').getAttribute('data-effect'),expected);
    assert.ok((await page.locator('#fx-message').textContent()).length>8);
    assert.equal(await page.locator('#fx-layer').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
    if(faction==='human')assert.equal(await page.locator('#fighter-left').getAttribute('data-vow'),'guard');
    if(faction==='lizard')assert.equal(await page.locator('#fighter-right').getAttribute('data-poison'),'true');
    if(width===320){await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('#fx-layer').evaluate(e=>getComputedStyle(e).animationName),'none');}
    await page.screenshot({path:'test-results/faction-workbench/'+faction+'-'+width+'.png',fullPage:true});
    if(!s.result){
     const stale=await page.evaluate(()=>fetch('/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'faction',side:'left',revision:0})}).then(r=>r.json()));
     assert.equal(stale.ok,false);assert.equal(stale.reason,'stale-revision');
     const fresh=await state(),m=fresh.moves[0];
     if(m){await page.locator('#board .cell').nth(m.a).click();await Promise.all([page.waitForResponse(r=>r.url().endsWith('/action')&&r.ok()),page.locator('#board .cell').nth(m.b).click()]);await page.waitForFunction(()=>document.querySelector('#revision').textContent==='2');}
    }
   }
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('Four factions x three viewports, real combat commands, stale revision, screenshots: passed');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
