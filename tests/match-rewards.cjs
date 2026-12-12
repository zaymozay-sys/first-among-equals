'use strict';
const assert=require('node:assert/strict'),R=require('../src/match-rewards.cjs');
const blank=()=>Array(36).fill(-1);
assert.equal(new Set(Object.values(R.POOLS).flat()).size,16);
for(let c=0;c<4;c++){const b=blank();for(let j=0;j<5;j++)b[j]=c;for(let q=0;q<4;q++){const d=R.drops(b,21,()=>q/4);assert.equal(d.length,1);assert.equal(d[0].kind,R.POOLS[R.COLORS[c]][q]);assert.equal(d[0].tier,3);}b[5]=c;assert.equal(R.drops(b,100,()=>0).length,1);assert.equal(R.drops(b,100,()=>0,{sixReward:2}).length,2);}
let b=blank();for(let i=0;i<4;i++)b[i]=3;assert.deepEqual(R.drops(b,1,()=>0),[]);b[4]=3;for(let i=0;i<5;i++)b[i*6]=3;assert.equal(R.lines(b).length,2);
const a=R.start('equal',{'power:1':99}),other=R.start('equal');assert.deepEqual(a.bag,{});assert.deepEqual(other.bag,{});let s=R.grant(a,[{kind:'defense',tier:1},{kind:'power',tier:1},{kind:'power',tier:1},{kind:'scroll',tier:1}]);s=R.use(s,'defense',1).state;assert.equal(R.use(s,'power',1),null);for(let i=0;i<6;i++)s=R.finish(s,'own');assert.equal(s.active.defense.left,3);s=R.finish(s,'opponent');assert.equal(s.active.defense.left,2);s=R.use(s,'power',1).state;assert.equal(s.active.power.left,1);s=R.finish(s,'own');assert.equal(s.active.power,undefined);s=R.finish(R.finish(s,'opponent'),'opponent');assert.equal(s.active.defense,undefined);s=R.use(s,'scroll',1).state;assert.equal(R.extraTurn(s,true),true);assert.equal(R.extraTurn(s,false),true);s=R.finish(s,'own');assert.equal(R.extraTurn(s,false),false);assert.deepEqual(R.afterBattle(s),{});assert.deepEqual(other.bag,{});
for(const mode of ['hunt','champion'])assert.deepEqual(R.afterBattle(R.start(mode,{'health:1':3,'invalid:1':4})),{'health:1':3});
assert.throws(()=>R.drops(Array(36).fill(3),1,()=>1));assert.equal(R.tierOf(10),1);assert.equal(R.tierOf(11),2);assert.equal(R.tierOf(100),10);
console.log('PSR match rewards: 16 kinds, exact lines, tier, independent bags, duration clocks and extra turn checks passed.');
for(const kind of ['power','fury','leech','cunning','storm','venom','scroll']){
 const effect=R.use(R.grant(R.start('equal'),[{kind,tier:1}]),kind,1).state;
 const retained=R.finish(effect,'own',true);
 assert.equal(Object.keys(retained.active).length,kind==='scroll'?0:1);
 assert.equal(Object.keys(R.finish(retained,'own').active).length,0);
}
