'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const url=require('node:url').pathToFileURL(require('node:path').resolve('original-battle-dist/index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  for(const [width,height] of [[320,680],[768,1024],[1440,900]]){
   const p=await browser.newPage({viewport:{width,height},hasTouch:width<1000,locale:'ru-RU'});
   p.setDefaultTimeout(10000);
   const errors=[];
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
   await p.addInitScript(()=>{window.fixtureStorage=localStorage;});
   await p.goto(url);
   const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);
   await p.click('#psr-fullscreen');
   await p.waitForSelector('#psr-fullscreen[aria-pressed=true]');
   await p.click('#psr-fullscreen');
   await p.waitForSelector('#psr-fullscreen[aria-pressed=false]');
   await p.click('#arena-monster');await fits();
   await p.click('#hunter-elf');await p.selectOption('#psr-hunt-gender','f');
   assert.equal(await p.inputValue('#psr-hunt-faction'),'elf');
   await p.click('#hunter-human');await p.click('#psr-hunt-create');
   await p.waitForSelector('#psr-hunt-progress');
   await p.evaluate(()=>{
    const v=PSRProgressStore.read();
    v.xp=Hero.totalFor(21);
    v.items=[{uid:'hunt-helmet',id:'guard-head',tier:2,plus:1},{uid:'hunt-shield',id:'guard-shield',tier:1}];
    v.armory={favoriteItems:['hunt-shield'],talents:{defense:1}};
    fixtureStorage.setItem('first-among-equals:preview-original:hunt:v1',JSON.stringify(v));
   });
   if(width===320){
    const result=await p.evaluate(()=>{
     const key='first-among-equals:preview-original:hunt:v1',v=PSRProgressStore.read(),original=JSON.stringify(v);
     try{
      for(let i=0;i<498;i++)v.items.push({uid:'hunt-copy-'+i,id:'guard-shield',tier:1});
      v.items[3].plus=1;v.items[4].gems=[0];v.items[5].runes=['rune-vitality'];
      v.armory.loadout={off:'hunt-copy-4'};
      v.armory.equipmentPresets=[{name:'Тест',slots:{off:'hunt-copy-5'}}];
      fixtureStorage.setItem(key,JSON.stringify(v));
      const s=PSRProgressStore,a=s.armory(),ids=s.duplicateIds();
      const discard=(rev,list)=>s.discardDuplicates(a.heroId,rev,list);
      return [ids.length,discard(a.revision+1,ids),discard(a.revision,['hunt-shield']),discard(a.revision,ids),discard(a.revision,ids),s.armory().items.map(i=>i.uid)];
     }finally{fixtureStorage.setItem(key,original);}
    });
    assert.deepEqual(result,[492,false,false,true,false,['hunt-helmet','hunt-shield',...Array.from({length:6},(_,i)=>'hunt-copy-'+i)]]);
   }
   await p.click('#psr-public-back');await p.click('#psr-nav-hero');await fits();
   for(const i of [0,1,2]){
    await p.click('#hunter-stats-'+i);
    assert.match(await p.textContent('[data-stat=defense] b'),/^\d/);
   }
   await p.click('#psr-hero-gear');await fits();
   assert.ok(await p.locator('.hunter-fields select').evaluateAll(nodes=>nodes.length===2&&nodes.every(n=>n.clientWidth>=170)));
   await p.fill('.hunter-fields input[type=search]','zzz');
   assert.equal(await p.locator('[data-gear]').count(),0);
   await p.click('#psr-bag-reset');
   assert.equal(await p.locator('[data-gear]').count(),2);
   await p.selectOption('.hunter-fields select[aria-label="Сортировка вещей"]','tier');
   assert.equal(await p.locator('[data-gear]').first().getAttribute('data-gear'),'hunt-helmet');
   await p.selectOption('.hunter-fields select[aria-label="Показать вещи"]','fav');
   assert.equal(await p.locator('[data-gear]').count(),1);
   assert.equal(await p.evaluate(()=>Profile.canSellItem('hunt-shield')),false);
   await p.click('#fit-hunt-shield');
   await p.click('.hunter-fit .fit-wear');
   await p.click('#hunter-close');
   assert.deepEqual(await p.evaluate(()=>[PSRProgressStore.armory().loadout.off,PSRProgressStore.armory().favoriteItems]),['hunt-shield',['hunt-shield']]);
   await p.click('#psr-public-back');await p.click('#psr-nav-chronicle');
   assert.equal(await p.locator('.hunter-goals progress').count(),7);await fits();
   await p.click('#psr-chronicle-hunt');await p.click('#psr-hunt-rat');await p.click('#psr-encounter-start');
   await p.waitForSelector('html[data-psr-original=ready][data-psr-mode=monster]');
   const armor=await p.evaluate(()=>{
    renderGear('left');
    return [Combat.armorOf(fighters.left),Array.from(document.querySelectorAll('.sc.stat-defense'),el=>el.textContent.trim())];
   });
   assert(armor[0]>0&&armor[1].includes(String(armor[0])),JSON.stringify(armor));
   assert.deepEqual(errors,[]);
   console.log('Creation, profile, sorting, protected favorite, gear, chronicle and armor passed',width);
   await p.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
