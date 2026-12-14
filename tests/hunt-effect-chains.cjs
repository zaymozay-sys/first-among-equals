'use strict';
// Run after building the client. Exercise the shipped timer with rendering stubbed.
const vm=require('node:vm'),assert=require('node:assert/strict');
const Combat=require('../original-battle-dist/js/combat.js');
const {RULES}=require('../dev/psr-match-rewards.js');
const src=require('node:fs').readFileSync('original-battle-dist/js/game.js','utf8');
const tickSource=src.slice(src.indexOf('function psrTick('),src.indexOf('function psrDuration('));
const noop=()=>{};
let cases=0;
for(const kind of ['power','venom','leech','cunning','fury'])for(const haste of [false,true])for(let n=1;n<=12;n++){
 const f={elx:{[kind]:{left:1},block:{left:3}},magic:true,psrStorm:true,prepUsed:{tide:true},buffs:[],haste,
  psrScrolls:{stoneskin:{clock:'opponent',left:3,ef:{armor:7}}},tempDef:10};
 const tick=vm.runInNewContext(tickSource+';psrTick',{fighters:{left:f},psrTimed:()=>true,psrRule:k=>RULES[k],
  elxRecalc:noop,renderFighters:noop,renderBag:noop,renderElxMenu:noop});
 for(let i=0;i<n;i++){
  const r=Combat.finishAction(f,i>0||!haste);
  assert.ok(r.extra);tick('own',r.extra);
  assert.equal(f.elx[kind].left,1);assert.ok(f.magic);assert.ok(f.prepUsed.tide);
  assert.equal(f.elx.block.left,3);
 }
 assert.equal(Combat.finishAction(f,false).extra,false);tick('own');
 assert.ok(!f.magic&&!f.elx[kind]&&!f.psrStorm);
 for(let i=1;i<=3;i++){
  tick('opponent',i<3);
  assert.equal(f.elx.block?.left||0,3-i);
  assert.equal(f.tempDef,i<3?10:3);
 }
 tick('opponent');assert.equal(f.tempDef,3);
 cases++;
}
console.log(cases,'effect chains passed');
// Training wheels expire after the fifth win. AI spells unlock after three.
const start=src.slice(src.indexOf('const HINT_WINS'),src.indexOf('const softLevel =')).concat(src.match(/const softLevel = .*;/)[0]);
for(let wins=0;wins<=6;wins++){
 const context={PSRProgressBattle:{hero:{wins}},Profile:{data:{wins:0}},host:{main:true},LIVE:false,isTraining:()=>false,TUT:()=>false};
 const level=vm.runInNewContext(start+';softLevel(100)',context);
 assert.equal(level,[20,35,50,65,80,100,100][wins]);
 assert.equal(vm.runInNewContext('softWins0()',context),wins<3);
}
