'use strict';
const assert=require('node:assert/strict');
const R=require('./faction-tactical-rules.cjs');
let cases=0;
for(const hp of [10,100,1000,10000])for(const multi of [false,true]){
 const cfg={...R.config,vowReduce:.6,vowCap:.2,vowCounterMult:2,vowCounterCap:.3,vowMulti:multi};
 let vow=R.armVow(null,hp,cfg),total=0;
 for(let i=0;i<12;i++){
  const hit=Math.max(1,Math.floor(hp*.1)),g=R.guardVow(vow,hit,cfg);
  assert.equal(g.damage+g.prevented,hit);assert.ok(g.prevented>=0);
  total+=g.prevented;vow=g.vow;
  assert.ok(total<=Math.floor(hp*.2));
  assert.equal(vow.bank,total);
 }
 const counter=R.strikeVow(vow,10);
 assert.equal(counter.bonus,Math.min(Math.floor(hp*.3),2*total));
 assert.equal(counter.vow,null);
 assert.equal(R.strikeVow(counter.vow,10).bonus,0);
 cases++;
}
console.log(JSON.stringify({cases,status:'passed'}));
