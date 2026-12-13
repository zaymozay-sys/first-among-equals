'use strict';
const {kit,factions}=require('./elite-kit.cjs');
const root=require('node:path').resolve(process.argv[2]||'../upstream-hm');
const sim=require(root+'/tools/sim.js'),World=require(root+'/js/world.js');
const rules=require('../dev/psr-progression.js');
const base=Bestiary.scaledAt;
for(const [level,monster] of [[10,'rat'],[25,'wolf'],[50,'wolf'],[75,'troll'],[100,'troll']]){
 for(const n of [0,88]){
  Bestiary.scaledAt=(...args)=>{const s=base(...args);return {...s,hp:rules.boostedHp(s.hp,n)}};
  let wins=0,actions=0;
  for(const faction of factions){
   const {gear,tier}=kit(level,faction,5);
   const elite=level%10===0?World.AFFIX_IDS[(level/10-1)%World.AFFIX_IDS.length]:undefined;
   const result=sim.simulate({monster,level,mlvl:level,tier,elite,n:30,player:'avg',seedBase:170000,pairedFactions:true,faction,gear});
   wins+=Math.round(30*result.win);
   actions+=result.actions/4;
  }
  console.log(level,monster,n,wins,actions.toFixed(1));
 }
}
Bestiary.scaledAt=base;
