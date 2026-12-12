'use strict';
const assert=require('node:assert/strict');
const D=require('../src/development-rules.cjs').createDevelopmentRules();
const {createBattleRng}=require('../vendor/game-core/src/rng.cjs');
const names=['human','dwarf','elf','lizard'],P=D.pvpProtocol;
const count=Number(process.argv[2]||1000);
const wins=[0,0,0,0],played=[0,0,0,0],levels={};
let firstWins=0,draws=0,actions=0;
for(let i=0;i<count;i++){
 const seed=10001+i,level=[1,10,30,60,100][i%5];
 const a=i%4,b=Math.floor(i/4)%4;
 const left=D.hero({level,faction:names[a]}),right=D.hero({level,faction:names[b]});
 const bucket=levels[level]??={pairs:0,both:0,neither:0,split:0};
 bucket.pairs++;
 let n=0;
 for(const first of ['left','right']){
  const rng=createBattleRng((seed+127)>>>0);
  let r=P.createMatch({matchId:'audit-'+seed,leftId:'a',rightId:'b',state:D.pvp.createBattle({left,right,seed,first,nowMs:1000})});
  assert.equal(r.state.turn,first);
  for(let k=0;k<500&&!r.state.result;k++){
   const moves=D.pvp.legalMoves(r.state);
   const raw=JSON.stringify({...moves[Math.floor(rng.next()*moves.length)],v:1,matchId:r.matchId,requestId:'test-'+k,revision:r.state.revision,kind:'swap'});
   const out=P.apply(r,r.players[r.state.turn],raw,r.state.clock.lastMs+1);
   assert(out.ok,out.reason);r=out.record;actions++;
  }
  assert(r.state.result);
  const winner=r.state.result.winner;
  if(winner===first){firstWins++;n++;}
  if(!['left','right'].includes(winner))draws++;
  else if(a!==b)wins[winner==='left'?a:b]++;
  if(a!==b){played[a]++;played[b]++;}
 }
 bucket[['neither','split','both'][n]]++;
}
console.log({count,actions,firstWins,draws,levels,names,wins,played});
