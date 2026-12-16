'use strict';
const assert=require('node:assert/strict');
const {createDevelopmentRules}=require('../src/development-rules.cjs');
const {createBattleRules,tideYield}=require('../src/pvp-battle.cjs');
const D=createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,tidePolicy:'both',ruleId:'tide-experiment-1'})});
const E=createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,ruleId:'tide-standard-1'})});
const types=['sapphire','ruby','emerald'];
function hero(D){const f=D.hero({level:41,faction:'human'});f.counts={sapphire:100,ruby:100,emerald:100,onyx:0};f.bag={};f.stats.cunning=0;return f}
let n=0,recolored=0,dropped=0;
for(let seed=1;seed<=200;seed++){
 const init={seed,first:'left',nowMs:1000,left:hero(D),right:hero(D)};
 const a=D.pvp.createBattle(init),b=E.pvp.createBattle(init);
 const from=a.board.typ.find(t=>t<3),to=(from+1)%3,cmd={side:'left',revision:0,spell:'tide',from,to};
 const x=D.pvp.cast(a,cmd,1001),y=E.pvp.cast(b,cmd,1001);assert.ok(x.ok&&y.ok);
 const waves=x.events.filter(e=>e.kind==='wave'),old=y.events.filter(e=>e.kind==='wave');
 assert.equal(waves.length,old.length);
 const cells=waves.flatMap(w=>w.cells),raw=cells.reduce((n,c)=>n+(c.recolored||c.blocked||c.type==='onyx'?0:c.value*Math.min(2,c.bonus)),0);
 const gain=types.reduce((n,k)=>n+x.state.fighters.left.counts[k]-a.fighters.left.counts[k]+4,0);
 assert.equal(gain,tideYield(raw));assert.ok(gain<=40);
 assert.ok(!x.events.some(e=>e.kind==='drops'));assert.deepEqual(x.state.fighters.left.bag,{});
 assert.deepEqual(x.state.dropRng,a.dropRng);
 assert.deepEqual(waves.map(w=>w.damageStones),old.map(w=>w.damageStones));
 assert.equal(x.state.turn,y.state.turn);
 recolored+=cells.filter(c=>c.recolored).length;dropped+=y.events.filter(e=>e.kind==='drops').length;n++;
}
assert.ok(recolored>0&&dropped>0);
console.log('Experimental Tide: '+n+' casts, '+recolored+' recoloured stones tracked, '+dropped+' standard drop waves excluded; damage and turn unchanged');
