'use strict';
// node tools/hunt-economy.cjs ../hunt ../review
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const [hunt,hm]=process.argv.slice(2).map(p=>path.resolve(p));
const load=name=>require(path.join(hm,'js',name+'.js'));
const Hero=load('hero'),Gear=load('items'),Balance=load('balance'),F=load('factions'),B=load('bestiary');
const rules=require(path.join(hunt,'dev/psr-progression.js'));
const src=fs.readFileSync(path.join(hunt,'dev/psr-battle-host.js'),'utf8');
const parts=[src.slice(src.indexOf('function PSRGearChance('),src.indexOf('function PSRProgressReward(')),src.split('\n').find(line=>line.startsWith('function PSRFirstBonus('))];
const api={Hero,Gear,Balance,PSRGearSlots:Gear.SLOTS.filter(s=>!['leash','compass'].includes(s))};
vm.runInNewContext(parts.join('\n'),api);
// Reuse the quote displayed in the hunt armory, including free steps.
const enhancements=fs.readFileSync(path.join(hunt,'src/hunt-enhancements.cjs'),'utf8');
const quote=vm.runInNewContext(enhancements+'\nPSRTemperCost',{Gear,Bestiary:B,module:{}});
const assert=require('node:assert/strict');
for(const faction of ['human','dwarf','elf','lizard']){
 const hero={xp:0,wins:7,items:[],faction};
 const unlucky=()=>0.999999;
 assert.ok(api.PSRHuntGearRoll(hero,8,unlucky));
 assert.equal(api.PSRHuntGearRoll({...hero,wins:6},7,unlucky),null);
 assert.equal(api.PSRHuntGearRoll({...hero,items:[{}]},8,unlucky),null);
 assert.equal(api.PSRHuntGearRoll({...hero,items:Array(500)},8,()=>0),null);
}
const {createBattleRng}=require('../vendor/game-core/src/rng.cjs');
const summary=values=>{
 const sorted=values.toSorted((a,b)=>a-b);
 return [.1,.5,.9].map(p=>sorted[Math.ceil(p*sorted.length)-1]);
};
for(const id of ['rat','wolf']){
 const item=[],temper=[],winsToLevel20=[],cash=[];
 for(let i=0;i<1000;i++){
  const rng=createBattleRng(i+8128),random=()=>rng.next(),faction=['human','dwarf','elf','lizard'][i%4];
  let xp=0,coins=0,previous=0,first=0,can=0,price=Infinity,win=0;
  while(Hero.levelOf(xp).level<20){
   const {level,need}=Hero.levelOf(xp),t=Hero.tierFor(level);
   const entry=api.PSRHuntGearRoll({xp,faction,wins:win,items:first?[first]:[]},++win,random);
   if(entry){
    first||=win;
    const cost=quote(entry);
    if(cost?.coins>=0)price=Math.min(price,cost.coins);
   }
   const drops=B.rollDrops(id,t,random,faction,t,1,level);
   coins+=Math.round(drops.coins*F.perk(faction,'coins'));
   if(previous!==level)coins+=api.PSRFirstBonus(level);
   if(win===3)coins+=20;
   if(win===15)coins+=100;
   if(coins>=price)can||=win;
   if(win===23)cash.push(coins);
   previous=level;xp+=rules.xp(Hero.xpReward(B.MONSTERS[id],t,level,level),level,level,need);
  }
  assert.ok(first>=1&&first<=8);item.push(first);temper.push(can||Infinity);winsToLevel20.push(win);
 }
 console.log(id,{item:summary(item),temper:summary(temper),winsToLevel20:summary(winsToLevel20),cash:summary(cash),noGearAfter8Wins:item.filter(n=>n>8).length,unaffordableAfter23Wins:temper.filter(n=>n>23).length});
}
