'use strict';
// Paired equal-arena battle experiment. Offline only; no production changes.
// The policy-specific rules share a test-only rule ID to allow different policies on opposite seats.
// Agents evaluate each legal action with exact one-action outcome (including deterministic RNG),
// a stronger information model than players have. Not a human win-rate forecast.
const colors=['sapphire','ruby','emerald'];
const sumMana=f=>colors.reduce((s,k)=>s+f.counts[k],0);
const sumBag=f=>Object.values(f.bag||{}).reduce((a,b)=>a+b,0);
const other=s=>s==='left'?'right':'left';
function study({rules,hero,N=100,seedBase=560001}){
 const policies=['standard','no-drops','unchanged','both','both-no-extra'];
 const cases=[...policies.map(p=>['none',p]),['standard','both']];
 function simulate(seed,level,faction,policy,seat,opponent,style){
  let s=rules.standard.createBattle({seed,first:'left',left:hero(level,faction),right:hero(level,faction)}),tides=0,mana=0,drops=0,extra=0,steps=0,casts=0;
  for(;!s.result&&steps<450;steps++){
   const side=s.turn,foe=other(side),r=rules[side===seat?policy:(opponent==='none'?'standard':opponent)],f=s.fighters[side],g=s.fighters[foe],o=r.options(s,side),base={side,revision:s.revision};
   let best=null,bscore=-Infinity,bkind='',bspell='';
   function consider(out,kind,spell=''){
    if(!out.ok)return;
    const a=out.state.fighters[side],b=out.state.fighters[foe],gain=sumMana(a)-sumMana(f),d=sumBag(a)-sumBag(f),hold=out.state.turn===side;
    const win=out.state.result?(out.state.result.winner===side?1e6:-1e6):0;
    const sc=win+(g.hp-b.hp)*110/g.max+(a.hp-f.hp)*110/f.max+gain*(style==='farm'?.85:.38)+d*(style==='farm'?6:3)+((a.charge||0)-(f.charge||0))*.04+(hold?5:0)+(kind==='item'?2:0);
    if(sc>bscore){best=out;bscore=sc;bkind=kind;bspell=spell;}
   }
   for(const m of r.legalMoves(s))consider(r.swap(s,{...base,...m}),'swap');
   for(const spell of ['strike','heal'])if(o.spells.some(x=>x.spell===spell&&x.ready)&&(spell!=='heal'||f.hp<f.max*.82))consider(r.cast(s,{...base,spell}),'cast',spell);
   if((side===seat||opponent!=='none')&&o.spells.some(x=>x.spell==='tide'&&x.ready))for(let from=0;from<3;from++)if(s.board.typ.includes(from))for(let to=0;to<3;to++)if(to!==from)consider(r.cast(s,{...base,spell:'tide',from,to}),'cast','tide');
   if(o.factionReady)consider(r.factionAbility(s,{...base,...(f.faction==='elf'?{cell:0}:{})}),'faction');
   for(const item of o.items.filter(x=>x.ready))consider(r.useItem(s,{...base,key:item.key}),'item');
   if(!best)throw Error('no legal action');
   if(side===seat&&bspell==='tide'){tides++;const price=best.events.find(e=>e.kind==='spell').cost;mana+=sumMana(best.state.fighters[side])-sumMana(f)+3*price;drops+=best.events.filter(e=>e.kind==='drops').flatMap(e=>e.drops).length;extra+=!best.state.result&&best.state.turn===side?1:0;}
   if(side===seat&&bkind==='cast')casts++;
   s=best.state;
  }
  return {win:s.result?.winner===seat?1:0,draw:!s.result?1:0,steps,tides,mana,drops,extra,casts};
 }
 const result={};
 for(const [opponent,policy] of cases){
  const a={matches:0,wins:0,draws:0,steps:0,tides:0,mana:0,drops:0,extra:0,casts:0,pairsBoth:0,pairsSplit:0,pairsNeither:0};
  for(let i=0;i<N;i++){
   let wins=0;
   for(const seat of ['left','right']){
    const x=simulate(seedBase+i,[41,71,100][i%3],['human','dwarf','elf','lizard'][Math.floor(i/3)%4],policy,seat,opponent,Math.floor(i/12)%2?'farm':'balanced');
    a.matches++;a.wins+=x.win;a.draws+=x.draw;a.steps+=x.steps;a.tides+=x.tides;a.mana+=x.mana;a.drops+=x.drops;a.extra+=x.extra;a.casts+=x.casts;wins+=x.win;
   }
   a[wins===2?'pairsBoth':wins===1?'pairsSplit':'pairsNeither']++;
  }
  result[opponent+'/'+policy]=a;
 }
 return result;
}
module.exports={study};
if(require.main===module){
 const {createDevelopmentRules}=require('../src/development-rules.cjs'),{createBattleRules}=require('../src/pvp-battle.cjs');
 const policies=['standard','no-drops','unchanged','both','both-no-extra'];
 const d=Object.fromEntries(policies.map(tidePolicy=>[tidePolicy,createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,tidePolicy,timerEnabled:false,penaltiesEnabled:false,ruleId:'tide-experiment-compare'})})]));
 const N=Number(process.argv[2]||100);if(!Number.isSafeInteger(N)||N<1||N>5000)throw Error('invalid pair count');
 const hero=(level,faction)=>{const f=d.standard.hero({level,faction});f.bag={};return f;};
 console.log(JSON.stringify({N,seedBase:560001,results:study({rules:Object.fromEntries(policies.map(p=>[p,d[p].pvp])),hero,N})},null,2));
}
