'use strict';
// Offline only; compare the actual server rules, not human win-rate forecasts.
// No changes to rules, costs, or existing game data.
const assert=require('node:assert/strict'),{createDevelopmentRules}=require('../src/development-rules.cjs'),{createBattleRules,tideYield}=require('./faction-pvp-experiment.cjs'),Engine=require('../vendor/game-core/src/engine.cjs'),T=require('./faction-tactical-rules.cjs');
const spells=['lightning','fire','square','transmute','heal','pierce','strike','mirror','tide','sacrifice','temper','fury','chaos'];
const factions=['human','dwarf','elf','lizard'],manaKeys=['sapphire','ruby','emerald'],other=s=>s==='left'?'right':'left';
const D=createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,ruleId:'faction-experiment-spell-audit',timerEnabled:false,penaltiesEnabled:false,tidePolicy:'both',tactical:{vowReduce:.6,vowCap:.2,vowCounterMult:2,vowCounterCap:.30,vowMulti:true,runePower:1,runeCap:.35,runeResonance:4,windHaste:true}})}),R=D.pvp;
const mana=f=>manaKeys.reduce((n,k)=>n+f.counts[k],0),bag=f=>Object.values(f.bag||{}).reduce((a,b)=>a+b,0);
const hero=(level,faction)=>{const h=D.hero({level,faction});h.bag={};return h;};
const game=(level,left,right,seed,first)=>R.createBattle({left:hero(level,left),right:hero(level,right),seed,first});
const base=s=>({side:s.turn,revision:s.revision});
const targets=(s,spell,full=false)=>{
 if(spell==='tide')return [0,1,2].flatMap(from=>[0,1,2].filter(to=>to!==from&&s.board.typ.includes(from)).map(to=>({from,to})));
 if(!['fire','square','transmute','pierce','temper','chaos'].includes(spell))return [{}];
 // Full local sweep except computationally expensive Chaos; battle agents use
 // deterministic five-cell samples, not omniscient exhaustive strategies.
 let cells=Array.from({length:36},(_,i)=>i).filter(i=>s.board.typ[i]>=0);
 if(!full||spell==='chaos')cells=cells.filter(i=>(i+s.revision)%7===0);
 return cells.map(cell=>({cell}));
};
function metrics(s,out,cost=0){
 const side=s.turn,foe=other(side),a=s.fighters[side],b=s.fighters[foe],x=out.state.fighters[side],y=out.state.fighters[foe];
 return {netMana:mana(x)-mana(a),manaAfterCost:mana(x)-mana(a)+3*cost,damage:b.hp-y.hp,heal:x.hp-a.hp,retained:+(out.state.turn===side&&!out.state.result),extra:+out.events.some(e=>e.kind==='extra'),drops:out.events.filter(e=>e.kind==='drops').reduce((n,e)=>n+e.drops.length,0),waves:out.events.filter(e=>e.kind==='wave').length,charge:x.charge-a.charge,score:(b.hp-y.hp)*110/b.max+(x.hp-a.hp)*110/a.max+(mana(x)-mana(a))*.25+(bag(x)-bag(a))*2+(out.state.turn===side?4:0)+(out.state.result?(out.state.result.winner===side?100000:-100000):0)};
}
function tideCheck(s,out,cost){
 assert.ok(!out.events.some(e=>e.kind==='drops'),'Tide generated loot');
 let raw=0;
 for(const e of out.events.filter(e=>e.kind==='wave'))for(const c of e.cells)if(c.type!=='onyx'&&!c.blocked&&!c.recolored)raw+=c.value*Math.min(2,c.bonus);
 const a=s.fighters[s.turn],b=out.state.fighters[s.turn],credit=mana(b)-mana(a)+3*cost;
 // Steal may reduce the actual credited amount. Other effects cannot
 // create more mana in this fixture (empty bag, no active buffs).
 assert.ok(credit<=tideYield(raw),'Tide over-credit '+credit+' > '+tideYield(raw));
 if(!out.state.result&&out.state.turn===s.turn){
  const again=R.cast(out.state,{...base(out.state),spell:'tide',...targets(out.state,'tide')[0]});
  assert.ok(!again.ok,'Tide repeated in same full turn');
 }
 return credit;
}
function local(){
 const rows={};let attempts=0,tideCases=0;
 for(const level of [1,11,21,31,41,51,61,91])for(let k=0;k<12;k++){
  const s=game(level,factions[k%4],factions[(k+1)%4],470000+level*100+k,'left');
  const a=s.fighters.left;a.hp=Math.ceil(a.max*.6);for(const key of manaKeys)a.counts[key]=100;
  const opt=R.options(s,'left');
  for(const spell of spells){
   const row=rows[spell]??={states:0,unlocked:0,legalStates:0,attempts:0,accepted:0,bestNet:0,bestDamage:0,bestHeal:0,bestExtra:0,bestRetained:0,bestDrops:0,maxReturn:0,maxNet: -Infinity};
   row.states++;const o=opt.spells.find(x=>x.spell===spell);if(!o)continue;row.unlocked++;if(!o.ready)continue;
   let best=null;
   for(const target of targets(s,spell,true)){
    row.attempts++;attempts++;
    const out=R.cast(s,{...base(s),spell,...target});if(!out.ok)continue;
    row.accepted++;const m=metrics(s,out,o.cost);
    if(spell==='tide'){tideCases++;tideCheck(s,out,o.cost);}
    if(!best||m.score>best.score)best=m;
    row.maxReturn=Math.max(row.maxReturn,m.manaAfterCost);row.maxNet=Math.max(row.maxNet,m.netMana);
   }
   if(best){row.legalStates++;row.bestNet+=best.netMana;row.bestDamage+=best.damage;row.bestHeal+=best.heal;row.bestExtra+=best.extra;row.bestRetained+=best.retained;row.bestDrops+=best.drops;}
  }
 }
 for(const [spell,r] of Object.entries(rows)){assert.ok(r.accepted>0,spell+' never accepted');const n=r.legalStates;console.log('SPELL_LOCAL '+JSON.stringify({spell,...r,meanBestNet:r.bestNet/n,meanBestDamage:r.bestDamage/n,meanBestHeal:r.bestHeal/n,extraPct:100*r.bestExtra/n,retainedPct:100*r.bestRetained/n}));}
 console.log('SPELL_LOCAL_TOTAL '+JSON.stringify({attempts,tideCases,levels:8,states:96,allSpells:true}));
}
function simulate(level,left,right,seed,first,disabledSide,disabledSpell){
 const deep=process.env.WIP_SPELL_LOOKAHEAD==='1';
 let s=game(level,left,right,seed,first),steps=0;const uses=Object.fromEntries(spells.map(x=>[x,0])),net=Object.fromEntries(spells.map(x=>[x,0]));
 for(;steps<220&&!s.result;steps++){
  const side=s.turn,o=R.options(s,side),f=s.fighters[side];let best=null;
  const prep=new Set(['lightning','mirror','sacrifice','temper','fury','chaos','pierce','item','faction']);
  function value(out){
   let score=metrics(s,out).score;
   // Compare a sampled opponent reply for moves that pass the turn.
   if(deep&&!out.state.result&&out.state.turn!==side){
    let risk=0;const next=out.state;
    for(const m of R.legalMoves(next).slice(0,5)){
     const reply=R.swap(next,{...base(next),...m});if(!reply.ok)continue;
     const x=next.fighters[side],y=reply.state.fighters[side];
     risk=Math.max(risk,(x.hp-y.hp)*110/x.max+(reply.state.result?.winner===other(side)?100000:0));
    }
    score-=risk*.7;
   }
   return score;
  }
  function consider(out,kind,cost=0,bonus=0){
   if(!out.ok)return;
   const m=metrics(s,out,cost);let score=deep?value(out):m.score+bonus;
   if(deep&&prep.has(kind)&&!out.state.result&&out.state.turn===side){
    let follow=-Infinity;
    for(const swap of R.legalMoves(out.state)){
     const r=R.swap(out.state,{...base(out.state),...swap});if(r.ok)follow=Math.max(follow,value(r));
    }
    // A preparation must beat the ordinary move after paying its full cost.
    if(Number.isFinite(follow))score=Math.max(score,follow-.25);
    if(kind==='faction')score+=2;
   }
   if(!best||score>best.score)best={out,kind,m,score};
  }
  for(const m of R.legalMoves(s))consider(R.swap(s,{...base(s),...m}),'swap');
  for(const x of o.spells)if(x.ready&&!(side===disabledSide&&x.spell===disabledSpell)){
   // Cancellation has zero tactical value and can produce a prep/cancel loop.
   if(x.spell==='lightning'&&f.magic)continue;
   for(const target of targets(s,x.spell))consider(R.cast(s,{...base(s),spell:x.spell,...target}),x.spell,x.cost,x.spell==='lightning'?8:0);
  }
  if(o.factionReady){
   if(f.faction==='dwarf'){const cells=s.board.typ.flatMap((t,i)=>t===3&&!s.board.runes?.[i]?[i]:[]).slice(0,2);if(cells.length)consider(R.factionAbility(s,{...base(s),cells}),'faction',0,12);}
   else if(f.faction==='elf'){for(let cell=0;cell<30;cell++)if(cell%6!==5&&cell%3===s.revision%3)for(const dir of [-1,1])consider(R.factionAbility(s,{...base(s),cell,dir}),'faction',0,12);}
   else consider(R.factionAbility(s,base(s)),'faction',0,12);
  }
  for(const i of o.items.filter(x=>x.ready))consider(R.useItem(s,{...base(s),key:i.key}),'item',0,1);
  assert.ok(best,'no action');
  if(Object.hasOwn(uses,best.kind)){uses[best.kind]++;net[best.kind]+=best.m.netMana;}
  assert.equal(best.out.state.revision,s.revision+1);s=best.out.state;
 }
 return {winner:s.result?.winner||'draw',steps,uses,net};
}
// Paired independent confirmation: both factions in each pair are restricted
// in turn, both seats, same board seed and same opening seat. Count matched
// wins lost/gained rather than relying on unpaired raw win percentages.
function focused(spell){
 assert.ok(['chaos','lightning','pierce','tide'].includes(spell));
 assert.equal(process.env.WIP_SPELL_LOOKAHEAD,'1');
 const rows=[];let gained=0,lost=0,unchanged=0,drawPairs=0,uses=0,baseWins=0,restrictedWins=0;
 for(const level of [41,91])for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)for(const seat of ['left','right'])for(const restricted of ['left','right'])for(let trial=0;trial<2;trial++){
  if(spell==='pierce'&&level<61)continue;
  const left=seat==='left'?factions[i]:factions[j],right=seat==='left'?factions[j]:factions[i],seed=1320000+trial*10000+level*100+i*4+j;
  const a=simulate(level,left,right,seed,'left',restricted,'none'),b=simulate(level,left,right,seed,'left',restricted,spell);
  const score=x=>x.winner==='draw'?.5:+(x.winner===restricted),x=score(a),y=score(b);
  baseWins+=x;restrictedWins+=y;uses+=a.uses[spell];
  if(x===y)unchanged++;else if(x>y)lost++;else gained++;
  if(a.winner==='draw'||b.winner==='draw')drawPairs++;
  rows.push({level,left,right,seed,restricted,base:a.winner,restrictedWinner:b.winner,baseUses:a.uses[spell]});
 }
 console.log('SPELL_FOCUSED '+JSON.stringify({spell,pairs:rows.length,games:rows.length*2,baseWins,restrictedWins,lost,gained,unchanged,drawPairs,uses,rows}));
}
function tournament(disabled){
 const row={games:0,wins:0,losses:0,draws:0,steps:0,uses:Object.fromEntries(spells.map(x=>[x,0])),net:Object.fromEntries(spells.map(x=>[x,0]))};
 const deep=process.env.WIP_SPELL_LOOKAHEAD==='1',levels=deep?[91]:disabled==='none'?[1,41,91]:[91];
 const repetitions=deep?4:1;
 const byLevel={};
 for(const level of levels)for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)for(const seat of ['left','right'])for(let trial=0;trial<repetitions;trial++){
  const left=seat==='left'?factions[i]:factions[j],right=seat==='left'?factions[j]:factions[i];
  // same seeds/seat across ablations; restricted player alternates actual opening.
  const x=simulate(level,left,right,(deep?910000+trial*10000:610000)+level*100+i*4+j,'left',seat,disabled);
  const v=byLevel[level]??={games:0,wins:0,losses:0,draws:0};v.games++;v.wins+=+(x.winner===seat);v.losses+=+(x.winner===other(seat));v.draws+=+(x.winner==='draw');
  row.games++;row.wins+=+(x.winner===seat);row.losses+=+(x.winner===other(seat));row.draws+=+(x.winner==='draw');row.steps+=x.steps;
  for(const spell of spells){row.uses[spell]+=x.uses[spell];row.net[spell]+=x.net[spell];}
 }
 console.log('SPELL_ABLATION '+JSON.stringify({disabled,levels,byLevel,lookahead:deep,repetitions,...row}));
}
const mode=process.argv[2]||'local';if(mode==='local')local();else if(mode.startsWith('focused-'))focused(mode.slice(8));else if(mode==='none'||spells.includes(mode))tournament(mode);else throw Error('unknown study');
