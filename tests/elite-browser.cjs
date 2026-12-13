'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {kit,factions,trials}=require('./elite-kit.cjs');
const url=require('node:url').pathToFileURL(require('node:path').resolve('original-battle-dist/index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  for(const [level,id] of trials)for(const faction of factions){
   const width=[390,768,1440,320][factions.indexOf(faction)];
   const p=await browser.newPage({viewport:{width,height:800},hasTouch:width<1000,locale:'ru-RU'});
   p.setDefaultTimeout(12000);
   const errors=[];
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
   const {gear}=kit(level,faction,5);
   const items=Object.values(gear).filter(Boolean);
   const loadout=Object.fromEntries(Object.entries(gear).filter(([,e])=>e).map(([slot,e])=>[slot,e.uid]));
   await p.addInitScript(hero=>{
    const key='first-among-equals:preview-original:hunt:v1';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(hero));
   },{version:1,id:'hunter',name:'Охотник',gender:'m',faction,xp:global.Hero.totalFor(level),wins:1,items,armory:{loadout}});
   await p.goto(url);
   await p.click('#arena-monster');
   await p.click('#psr-trials summary');
   await p.click('#psr-trial-'+level);
   const preview=await p.textContent('.psr-hunt-threat');
   await p.click('#psr-encounter-start');
   try{await p.waitForSelector('html[data-psr-mode=monster][data-psr-original=ready]');}
   catch(e){
    console.error(level,faction,await p.evaluate(()=>[document.documentElement.dataset.psrOriginal,document.body.className,document.querySelector('#psr-loading-message')?.textContent,document.documentElement.getBoundingClientRect().toJSON()]));
    throw e;
   }
   const state=await p.evaluate(()=>{
    const {left,right}=fighters;
    return {id:right.monsterId,elite:right.elite,affixes:right.affixes,effect:World.AFFIXES[right.affixes[0]].name,
     worn:Object.values(left.gear).filter(Boolean).map(e=>[e.uid,e.plus]).sort()};
   });
   assert.equal(state.id,id);
   assert.ok(state.elite&&preview.includes(state.effect),preview);
   assert.deepEqual(state.affixes,[level===50?'petrify':'mire']);
   assert.deepEqual(state.worn,items.map(e=>[e.uid,5]).sort());
   assert.deepEqual(errors,[]);
   console.log(level,faction,state.effect,state.worn.length);
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
