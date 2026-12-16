'use strict';
const assert=require('node:assert/strict');
const {createDevelopmentRules}=require('../src/development-rules.cjs');
const {createBattleRules}=require('./faction-pvp-experiment.cjs');
const {createBattleRng}=require('../vendor/game-core/src/rng.cjs');
const d=createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,timerEnabled:false,penaltiesEnabled:false,ruleId:'faction-experiment-initiative-check',tidePolicy:'both'})});
let cases=0,starts=0;
for(const level of [1,51,100])for(const [L,R] of [['elf','lizard'],['lizard','elf'],['human','dwarf'],['dwarf','human']]){
 const left=d.hero({level,faction:L}),right=d.hero({level,faction:R});
 const chance=Math.max(5,Math.min(95,50+left.stats.initiative-right.stats.initiative));
 for(let seed=341216;seed<341236;seed++){
  const expected=createBattleRng(seed).next()*100<chance?'left':'right';
  const s=d.pvp.createBattle({seed,left,right});
  assert.equal(s.turn,expected);
  assert.equal(d.pvp.createBattle({seed,left,right,first:'left'}).turn,'left');
  cases++;starts+=+(s.turn==='left');
 }
}
console.log(JSON.stringify({cases,starts,status:'passed'}));
