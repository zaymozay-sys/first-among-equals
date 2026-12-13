'use strict';
const assert=require('node:assert/strict');
const root=require('node:path').resolve(process.argv[2]||'../upstream-hm');
const sim=require(root+'/tools/sim.js');
const {Hero,Gear}=global;
const World=require(root+'/js/world.js');
function kit(level,faction,plus){
 let gear=Gear.emptyLoadout(),coins=0;
 const tier=Hero.tierFor(level);
 for(const slot of Gear.SLOTS){
  if(['leash','compass'].includes(slot))continue;
  const score=i=>(i.stats.power||0)*8+(i.stats.health||0)+(i.stats.defense||0)*3;
  const items=Gear.itemsFor(faction).filter(i=>Gear.fits(slot,i.type)&&i.type!=='weapon2'&&['common','rare','epic'].includes(i.rarity)).sort((a,b)=>score(b)-score(a));
  for(const item of items){
   const entry={id:item.id,tier,uid:'hunt-'+slot,plus:0};
   if(!Gear.canEquip(gear,entry,slot,faction,level).ok)continue;
   while(entry.plus<plus){const step=Gear.temperCost(entry);coins+=step.coins;entry.plus=step.plus;}
   gear=Gear.equip(gear,entry,slot);
   break;
  }
 }
 assert(Object.values(gear).filter(Boolean).length>=5);
 return {gear,coins,tier};
}
const factions=['human','dwarf','elf','lizard'];
const trials=[[50,'wolf'],[100,'troll']];
module.exports={kit,factions,trials};
if(require.main===module){
 for(const [level,monster] of trials)for(const faction of factions)for(const plus of [0,5]){
  const {gear,tier,coins}=kit(level,faction,plus);
  const elite=World.AFFIX_IDS[(level/10-1)%World.AFFIX_IDS.length];
  const n=30;
  const result=sim.simulate({monster,level,mlvl:level,tier,elite,n,player:'avg',seedBase:170000,pairedFactions:true,faction,gear});
  console.log(level,elite,faction,plus,coins,Math.round(n*result.win),Math.round(n*result.draws),result.actions.toFixed(1));
 }
}
