'use strict';
const sim=require(require('path').resolve(process.argv[2],'tools/sim.js'));
const {kit,factions}=require('./elite-kit.cjs'),rules=require('../dev/psr-progression.js');
const base=Bestiary.scaledAt;
for(const n of [22,44,88]){
 let xp=0;
 for(const id of Bestiary.ORDER.slice(0,n)){
  const {level,need}=Hero.levelOf(xp);
  xp+=rules.xp(Hero.xpReward(Bestiary.MONSTERS[id],1,level,1),level,1,need);
 }
 const level=Hero.levelOf(xp).level;
 for(const cap of [0,10,20,30]){
  let wins=0,actions=0;const byMob={};
  Bestiary.scaledAt=(...args)=>{
   const s=base(...args);
   return {...s,hp:rules.boostedHp(s.hp,n),ai:Math.min(100,s.ai+Math.floor(n*cap/88))};
  };
  for(const monster of ['rat','wolf','troll','dragon','scorp10']){
   byMob[monster]=0;
   for(const faction of factions){
    const r=sim.simulate({monster,level,mlvl:1,tier:1,gear:process.argv.includes('--kit')?kit(level,faction,0).gear:Gear.emptyLoadout(),faction,seedBase:141226,n:30,player:'avg',pairedFactions:true});
    byMob[monster]+=Math.round(30*r.win);actions+=r.actions;
   }
   wins+=byMob[monster];
  }
  console.log(JSON.stringify({n,level,cap,wins,actions:+(actions/20).toFixed(2),byMob}));
 }
}
Bestiary.scaledAt=base;
