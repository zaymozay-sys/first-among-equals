'use strict';
// Run with the same upstream checkout as elite-kit. Estimate gross coins only.
const {kit,factions}=require('./elite-kit.cjs');
const {Hero,Factions,Bestiary,Tiers,Stones}=global;
const rules=require('../dev/psr-progression.js');
const vm=require('node:vm');
const host=require('node:fs').readFileSync(__dirname+'/../dev/psr-battle-host.js','utf8');
const ctx={Bestiary,Hero,Factions,Tiers,Stones,Runes:require(require('node:path').resolve(process.argv[2]||'../upstream-hm','js/runes.js')),PSRUnlock:{runes:1,sockets:1}};
const enhancements=require('node:fs').readFileSync(__dirname+'/../src/hunt-enhancements.cjs','utf8');
vm.runInNewContext(enhancements.slice(0,enhancements.indexOf('module.exports'))+host.slice(host.indexOf('function PSRFirstBonus'),host.indexOf('function PSREliteAt'))+
 host.slice(host.indexOf('function PSRHuntWorkshopPrice'),host.indexOf('function PSRHuntForgeControls')),ctx);
for(const faction of factions){
 const income=(id,l)=>Bestiary.coinsAt(id,Tiers.tierOfLevel(l),l)*Factions.perk(faction,'coins')*(l%10?1:1.2);
 for(const level of [50,100]){
  const prices=[kit(level,faction,1).coins,kit(level,faction,5).coins,...['rune-vitality','punch'].map(id=>ctx.PSRHuntWorkshopPrice(id,level,faction))];
  for(const id of ['rat','wolf','troll','dragon']){
   let total=0,progress;
   const levels=[];
   for(let l=1;l<=level;l++){
    const daily=rules.challenges(progress,0,true);
    progress=daily.progress;
    total+=income(id,l)+ctx.PSRFirstBonus(l)+rules.lineBonus(levels,l,100)+daily.bonus;
    levels.push(l);
   }
   console.log(faction,level,id,'route',Math.round(total),'wins +1/+5/rune/punch',prices.map(n=>Math.ceil(n/income(id,level))).join('/'));
  }
 }
}
