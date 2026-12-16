'use strict';
const assert=require('node:assert/strict');
const R=require('./faction-tactical-rules.cjs');
const {createDevelopmentRules}=require('../src/development-rules.cjs');
const {createBattleRules}=require('./faction-pvp-experiment.cjs');
const cfg={...R.config,vowReduce:.6,vowCap:.2,vowCounterMult:2,vowCounterCap:.3,runePower:1,runeCap:.35,runeResonance:4,windChargeCap:8,windHaste:true};
const v=R.armVow(null,100,cfg),g=R.guardVow(v,80,cfg);
assert.equal(g.prevented,20);assert.equal(g.damage,60);
assert.equal(R.strikeVow(g.vow,0).vow,g.vow);
assert.deepEqual(R.strikeVow(g.vow,10),{damage:40,vow:null,bonus:30});
const board=Array.from({length:36},(_,id)=>({id,type:id%4,value:3}));
const runes=R.runeSeal(board,[3,7],'left',100,1000,cfg),wave=Array(36).fill(0);wave[3]=10;wave[7]=3;
assert.equal(R.runeWave(runes,wave,'left').bonus,350);
assert.equal(R.runeWave(runes,wave,'right').bonus,0);
const partial=R.runeWave(runes,wave.map((x,i)=>i===7?0:x),'left');
assert.equal(partial.bonus+R.runeWave(partial.board,wave,'left').bonus,200);
const d=createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,timerEnabled:false,penaltiesEnabled:false,ruleId:'faction-experiment-stage2-test',tidePolicy:'both',tactical:cfg})});
let legal=0,bonus=0,charge=0;
for(const side of ['left','right'])for(const seed of [31,32,33,34,35]){
 const a=d.hero({level:51,faction:'elf'}),b=d.hero({level:51,faction:'lizard'});a.charge=15;
 const s=d.pvp.createBattle({seed,first:side,left:side==='left'?a:b,right:side==='right'?a:b});
 const before=JSON.stringify(s);
 for(let cell=0;cell<30;cell++)if(cell%6!==5)for(const dir of [-1,1]){
  const args={side,revision:s.revision,cell,dir};
  const out=d.pvp.factionAbility(s,args);if(!out.ok)continue;
  legal++;
  assert.equal(JSON.stringify(s),before);
  assert.deepEqual(out,d.pvp.factionAbility(s,args));
  assert.ok(out.state.fighters[side].charge>=0&&out.state.fighters[side].charge<=8);
  assert.ok(!out.events.some(e=>e.kind==='drops'));
  charge+=out.state.fighters[side].charge;
  if(out.state.result)continue;
  assert.equal(out.state.turn,side);
  const hasExtra=out.events.some(e=>e.kind==='wave'&&e.maxBonus>1);
  assert.equal(!!out.state.fighters[side].haste,hasExtra);
  bonus+=+hasExtra;
  const retry=structuredClone(out.state);retry.fighters[side].charge=15;
  assert.equal(d.pvp.factionAbility(retry,{...args,revision:retry.revision}).reason,'faction-used');
 }
}
assert.ok(legal>0&&bonus>0&&charge>0);
console.log(JSON.stringify({legal,bonus,charge,status:'passed'}));
