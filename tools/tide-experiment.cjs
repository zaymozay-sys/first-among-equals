'use strict';
// 10000 fresh fields, all six colour conversions. No battle-level win-rate claim.
const E=require('../vendor/game-core/src/engine.cjs'),R=require('../vendor/game-core/src/rng.cjs'),drops=require('../src/match-rewards.cjs');
const {tideCollector}=require('../src/pvp-battle.cjs');
const sum=xs=>xs.reduce((a,b)=>a+b,0);
function evaluate(typ,val,from,to){
 const t=typ.slice(),v=val.slice(),changed=t.map(x=>x===from);
 E.convertColor(t,from,to);let n=0,n6=0,extra=false,onyx=0,allMana=0,oldMana=0;const all=tideCollector(),old=tideCollector();
 for(let bon=E.matchWave(t,v,3);bon;bon=E.matchWave(t,v,3)){
  const lines=drops.lines(t);n+=lines.length;n6+=lines.filter(l=>l.length===6).length;
  allMana+=sum(all(t,v,bon,3,false));oldMana+=sum(old(t,v,Array.from(bon,(x,i)=>changed[i]?0:x),3,false));
  for(let i=0;i<36;i++)if(bon[i]){if(t[i]===3)onyx+=v[i]*bon[i];if(bon[i]>1)extra=true;t[i]=-1;v[i]=0;changed[i]=false;}
  for(const axis of ['down','right'])for(const [a,b] of E.compactMoves(t,axis)){t[b]=t[a];v[b]=v[a];changed[b]=changed[a];t[a]=-1;v[a]=0;changed[a]=false;}
 }
 return {n,n6,extra,onyx,allMana,oldMana};
}
const N=Number(process.argv[2]||10000),variants=['current','noDrops','unchanged','both','bothNoExtra'],strategies=['random','bestMana','bestItems','bestJoint'];
if(!Number.isSafeInteger(N)||N<1||N>1000000)throw Error('Invalid sample size');
const totals={},init=()=>({n:0,mana:0,profitable:0,zero:0,drop:0,drops:0,six:0,extra:0,onyx:0,atCap:0});
for(const strategy of strategies)for(const variant of variants)totals[strategy+'/'+variant]=init();
const mana=(x,v)=>v==='unchanged'||v.startsWith('both')?x.oldMana:x.allMana;
const items=(x,v)=>v==='current'||v==='unchanged'?x.n:0;
const extra=(x,v)=>v!=='bothNoExtra'&&x.extra?1:0;
function score(x,v,strategy){const m=mana(x,v),d=items(x,v);return strategy==='bestMana'?m:strategy==='bestItems'?d*100+m:m+d*12+extra(x,v)*8+x.onyx*.3;}
for(let seed=1;seed<=N;seed++){
 const rng=R.createBattleRng(seed).next,t=Array(36).fill(-1),v=Array(36).fill(0);E.fillEmpty(t,v,rng,{x5:.05,x3:.12},4);
 const choices=[];for(let f=0;f<3;f++)if(t.includes(f))for(let to=0;to<3;to++)if(f!==to)choices.push(evaluate(t,v,f,to));
 for(const strategy of strategies)for(const variant of variants){
 const x=strategy==='random'?choices[Math.floor((seed*0.61803398875%1)*choices.length)]:choices.reduce((best,y)=>score(y,variant,strategy)>score(best,variant,strategy)?y:best);
 const m=mana(x,variant),d=items(x,variant),a=totals[strategy+'/'+variant];a.n++;a.mana+=m;a.profitable+=m>12;a.zero+=m===0;a.drop+=d>0;a.drops+=d;a.six+=x.n6>0;a.extra+=extra(x,variant);a.onyx+=x.onyx;a.atCap+=m===40;
 }
}
console.log(JSON.stringify({N,results:Object.fromEntries(Object.entries(totals).map(([k,a])=>[k,Object.fromEntries(Object.entries(a).filter(([k])=>k!=='n').map(([k,v])=>[k,+(v/a.n).toFixed(4)]))]))},null,2));
