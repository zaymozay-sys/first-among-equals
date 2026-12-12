'use strict';
const assert=require('node:assert/strict');
const load=name=>require(require('node:path').resolve(process.argv[2],'js',name+'.js'));
const E=load('engine'),H=load('hero'),B=load('bestiary'),C=load('balance');
let seed=296, moves=0,five=0,six=0;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
assert.equal(E.N,6);
const start=performance.now();
for(let i=0;i<100000;i++){
 const t=Array(36).fill(-1),v=Array(36).fill(0);
 E.fillEmpty(t,v,rand,C.board.multiplierChance,4);
 const longest=()=>Math.max(...[0,1,2,3].map(c=>E.longestLine(t,c)));
 assert(longest()<3);
 const options=E.legalMoves(t);
 assert(options.length&&E.hasMoves(t));
 moves+=options.length;
 let best=0;
 for(const {a,b} of options){
  [t[a],t[b]]=[t[b],t[a]];
  const line=longest();
  assert(line>=3);
  best=Math.max(best,line);
  [t[a],t[b]]=[t[b],t[a]];
 }
 if(best>=5)five++;
 if(best===6)six++;
}
console.log({boards:100000,moves,five,six,ms:Math.round(performance.now()-start)});
for(const id of ['rat','wolf','dragon']){
 let xp=0,wins=0,coins=0;
 for(let level=1;level<100;level++){
  const tier=H.tierFor(level),reward=require('../dev/psr-progression.js').xp(H.xpReward(B.MONSTERS[id],tier,level,level),level,level,H.levelOf(xp).need);
  assert(reward>0);
  const n=Math.max(0,Math.ceil((H.totalFor(level+1)-xp)/reward));
  xp+=n*reward;wins+=n;coins+=n*B.coinsAt(id,tier,level);
  if([5,10,20,30,50,75,100].includes(level+1))console.log(id,level+1,wins,Math.round(coins));
 }
}
