'use strict';
const assert=require('node:assert/strict');
const {createCombat}=require('./faction-experiment-combat.cjs');
const {createDevelopmentRules}=require('../src/development-rules.cjs');
let c,base,turns;
createDevelopmentRules({pvpRulesFactory:o=>{base=o.balance.faction.venom.base;turns=o.balance.faction.venom.turns;c=createCombat({balance:o.balance,random:()=>.5,caps:o.caps});return require('./faction-pvp-experiment.cjs').createBattleRules({...o,timerEnabled:false,penaltiesEnabled:false,ruleId:'hm-venom-experiment-test',tidePolicy:'both'});}});
assert.equal(turns,3);
let cases=0;
for(let level=1;level<=100;level++)for(const power of [0,4,20,100,300])for(const dmg of [1,1.48,5.92,16.56]){
 const tier=Math.floor((level-1)/10),b=Math.ceil((base+tier*.05)*dmg+.25*power),first=Math.ceil(b*(tier>=9?.5:tier>=5?.25:0));
 const t={};
 c.masteryVenom(t,power,dmg,level);
 assert.deepEqual([c.tickPoison(t.poison),c.tickPoison(t.poison),c.tickPoison(t.poison),c.tickPoison(t.poison)],[b+first,b,b,0]);
 const old={};c.addVenomLayer(old,c.venomTick(power,dmg),3);assert.deepEqual([c.tickPoison(old.poison),c.tickPoison(old.poison),c.tickPoison(old.poison)],[c.venomTick(power,dmg),c.venomTick(power,dmg),c.venomTick(power,dmg)]);
 const stack={};c.masteryVenom(stack,power,dmg,level);c.tickPoison(stack.poison);c.masteryVenom(stack,power,dmg,level);
 assert.equal(c.tickPoison(stack.poison),2*b+first);
 assert.equal(c.tickPoison(stack.poison),2*b);
 assert.equal(c.tickPoison(stack.poison),b);
 assert.equal(c.tickPoison(stack.poison),0);
 const full={};for(let i=0;i<4;i++)c.masteryVenom(full,power,dmg,level);assert.equal(full.poison.layers.length,3);assert.equal(c.tickPoison(full.poison),3*(b+first));
 cases++;
}
console.log(JSON.stringify({cases,levels:100,base,turns,status:'passed'}));
