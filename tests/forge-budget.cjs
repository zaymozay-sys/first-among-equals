'use strict';
// Offline price proposals only. Run with node tests/forge-budget.cjs ../upstream-hm
const assert=require('node:assert/strict');
const {kit,factions}=require('./elite-kit.cjs');
const rules=require('../dev/psr-progression.js');
function price(step,tier,factor){
 const reference=Bestiary.coinsAt('wolf',tier,tier*10-5);
 return Math.min(step.coins,Math.ceil(reference*factor*[1,2,3,5,8][step.plus-1]));
}
for(const faction of factions){
 let xp=0,wins=0;
 for(let level=1;level<=100;level++){
  const tier=Hero.tierFor(level);
  if(level%10===1)wins=0;
  if(level<100)while(Hero.levelOf(xp).level===level){
   const {need}=Hero.levelOf(xp);
   xp+=rules.xp(Hero.xpReward(Bestiary.MONSTERS.wolf,tier,level,level),level,level,need);
   assert(++wins<10000);
  }
  if(level%10)continue;
  const {gear,coins}=kit(level,faction,5);
  const totals=[0,0,0,0];
  for(const item of Object.values(gear).filter(Boolean)){
   const entry={...item,plus:0};
   while(entry.plus<5){
    const step=Gear.temperCost(entry);
    totals[0]+=step.coins;
    for(const [i,factor] of [.5,1,2].entries()){
     const cost=price(step,tier,factor);
     assert(cost>=0&&cost<=step.coins);
     if(!step.coins)assert.equal(cost,0);
     totals[i+1]+=cost;
    }
    entry.plus=step.plus;
   }
  }
  assert.equal(totals[0],coins);
  const income=id=>Bestiary.coinsAt(id,tier,level)*Factions.perk(faction,'coins');
  console.log(faction,level,'level-up wins',wins,'wolf old/half/standard/double',...totals.map(n=>Math.ceil(n/income('wolf'))),'troll old/standard',...[0,2].map(i=>Math.ceil(totals[i]/income('troll'))));
 }
}
