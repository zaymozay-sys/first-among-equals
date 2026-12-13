'use strict';
// Matched scenarios in the shared offline simulator. No game saves are written.
const sim=require(require('node:path').resolve(process.argv[2]||'../review','tools/sim.js'));
const {kit,factions}=require('./elite-kit.cjs');
const rules=require('../dev/psr-progression.js');
let xp=0;
for(const id of Bestiary.ORDER.slice(0,-1)){
 const {level,need}=Hero.levelOf(xp);
 xp+=rules.xp(Hero.xpReward(Bestiary.MONSTERS[id],1,level,1),level,1,need);
}
const level=Hero.levelOf(xp).level;
console.log({level,xp});
const base=Bestiary.scaledAt;
for(const geared of [false,true])for(const [hp,dmg] of [[0,0],[.22,0],[.22,.088],[.44,.44]]){
 Bestiary.scaledAt=(...args)=>{
  const s=base(...args);
  return {...s,hp:Math.round(s.hp*(1+hp)),dmg:s.dmg*(1+dmg)};
 };
 const results={};
 for(const monster of ['rat','wolf','troll','dragon',Bestiary.ORDER.at(-1)]){
  let wins=0;
  for(const faction of factions){
   const gear=geared?kit(level,faction,0).gear:Gear.emptyLoadout();
   const r=sim.simulate({monster,level,mlvl:1,tier:1,gear,faction,seedBase:141226,n:30,player:'avg',pairedFactions:true});
   wins+=Math.round(30*r.win);
  }
  results[monster]=wins;
 }
 console.log(JSON.stringify({geared,hp,dmg,results,total:Object.values(results).reduce((a,b)=>a+b)}));
}
Bestiary.scaledAt=base;
