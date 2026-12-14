'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const url=dir=>require('node:url').pathToFileURL(require('node:path').resolve(dir,'index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  const hm=await browser.newPage({locale:'ru-RU',viewport:{width:1366,height:768}});
  await hm.goto(url(process.argv[2])+'#dev-map-village');
  await hm.waitForFunction(()=>typeof Profile!=='undefined'&&!!Profile.data);
  const result=await hm.evaluate(()=>{
   Profile.sandbox(false);
   const d=Profile.data;
   d.faction='human';d.xp=Hero.totalFor(20);
   const entries=['wand-dagger','guard-shield','berserk-axe','guard-head'].map(id=>Gear.makeEntry(id,1));
   d.items=entries;
   d.loadout={...Gear.emptyLoadout(),main:entries[0].uid,off:entries[1].uid};
   d.stash=entries.slice(2).map(e=>e.uid);
   const panel=document.createElement('div');
   panel.innerHTML='<button class="to-map"></button>';
   document.body.append(panel);
   LootCompare.mount(panel,entries.slice(2).map(e=>e.uid));
   const cards=panel.querySelectorAll('.fit-card');
   if(cards.length!==2)throw Error('Missing loot cards');
   const label=cards[0].textContent;
   const before=JSON.stringify(d.loadout);
   const save=Profile.save;
   try{Profile.save=()=>false;cards[0].querySelector('.fit-wear').click();}finally{Profile.save=save;}
   if(JSON.stringify(d.loadout)!==before)throw Error('Save rollback failed');
   cards[0].querySelector('.fit-wear').click();
   panel.querySelector('.fit-card > button').click();
   const persisted=JSON.parse(localStorage.getItem('gem-match-profile-v2'));
   return [label.includes(Gear.item(entries[0]).name),label.includes(Gear.item(entries[1]).name),
    persisted.loadout.main===entries[2].uid,persisted.loadout.off===null,!persisted.loadout.head,
    [0,1,3].every(i=>persisted.stash.includes(entries[i].uid)),persisted.items.length];
  });
  assert.deepEqual(result,[true,true,true,true,true,true,4]);
  console.log('HM: both hands, rollback, multiple drops, bag and persistence passed');
  await hm.close();
  for(const width of [320,390,1280]){
   const page=await browser.newPage({locale:'ru-RU',viewport:{width,height:width===320?568:820}});
   page.setDefaultTimeout(12000);
   const errors=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
   await page.goto(url('original-battle-dist'));
   await page.click('#arena-monster');await page.selectOption('#psr-hunt-faction','human');
   await page.click('#psr-hunt-create');await page.click('#psr-hunt-rat');await page.click('#psr-encounter-start');
   const ready=()=>page.waitForSelector('html[data-psr-mode=monster][data-psr-original=ready]');
   await ready();
   const uid=await page.evaluate(()=>{
    moves=100;
    const rand=Math.random;
    try{Math.random=()=>0;showOverlay('Победа!',grantRewards());}finally{Math.random=rand;}
    return PSRProgressStore.equipment()[0].uid;
   });
   assert.match(await page.textContent('.fit-grid'),/Было.*Станет/);
   const chip=page.locator('.result-panel .loot-chip[data-uid="'+uid+'"]');
   await chip.waitFor({state:'visible'});
   assert.ok(await chip.locator('img,svg').count(),'reward art');
   await chip.click();
   await page.waitForSelector('.item-info-back .ic-nums');
   await page.click('.item-info-back [data-act="close"]');
   assert.equal(await page.locator('link[rel="icon"]').getAttribute('href'),'psr-favicon.webp');
   assert.equal(await page.evaluate(async()=>{const img=new Image();img.src=document.querySelector('link[rel="icon"]').href;await img.decode();return img.naturalWidth;}),32);
   assert.equal(await page.evaluate(()=>Profile.gear().main),null);
   await page.click('.rw-more-btn');
   await page.waitForSelector('.rw-more .result-summary');
   await page.click('.rw-more .result-action');
   await page.waitForSelector('.rw-more .analysis');
   const layout=await page.evaluate(()=>{
    const scroller=document.querySelector('.psr-result-scroll'),footer=document.querySelector('.psr-result-footer');
    scroller.scrollTop=scroller.scrollHeight;
    const r=footer.getBoundingClientRect();
    return {visible:r.top>=0&&r.bottom<=innerHeight+1,clear:scroller.getBoundingClientRect().bottom<=r.top+1,
     fits:scroller.scrollWidth<=scroller.clientWidth+1&&footer.scrollWidth<=footer.clientWidth+1};
   });
   assert.deepEqual(layout,{visible:true,clear:true,fits:true});
   await page.click('.rw-more-btn');
   await page.selectOption('.fit-card select','off');
   await page.click('.fit-wear');
   assert.equal(await page.evaluate(()=>PSRProgressStore.armory().loadout.off),uid);
   await page.click('#psr-next-fight');
   await page.waitForFunction(()=>typeof fighters!=='undefined'&&fighters.right?.lvl===2);
   await ready();
   assert.equal(await page.evaluate(()=>fighters.left.gear.off?.uid),uid);
   await page.reload();await page.waitForSelector('#arena-monster');
   assert.deepEqual(await page.evaluate(()=>[PSRProgressStore.armory().loadout.off,PSRProgressStore.equipment().length]),[uid,1]);
   assert.deepEqual(errors,[]);
   console.log('PSR: actual victory overlay, equip, next fight and reload passed',width);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
