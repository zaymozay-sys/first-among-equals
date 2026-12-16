'use strict';
// Offline paired-seat tournament on the actual PSR server controller fork.
// Agents see exact immediate outcomes including deterministic RNG; not human win rates.
const assert=require('node:assert/strict');
const {createDevelopmentRules}=require('../src/development-rules.cjs');
const {createBattleRules}=require('./faction-pvp-experiment.cjs');
const Engine=require('../vendor/game-core/src/engine.cjs');
const factions=['human','dwarf','elf','lizard'],other=s=>s==='left'?'right':'left';
const level=Number(process.argv[2]||1),N=Number(process.argv[3]||10),gearMode=process.argv[4]||'guard';
assert.ok(Number.isInteger(level)&&level>=1&&level<=100&&Number.isInteger(N)&&N>=1);
assert.ok(['none','guard','berserk'].includes(gearMode));
const tier=Math.floor((level-1)/10)+1;
const resonance={vowReduce:.6,vowCap:.2,runePower:1,runeCap:.35,runeResonance:4,windHaste:true};
const multi={...resonance,vowCounterMult:2,vowCounterCap:.30,vowMulti:true};
const variants={disabled:null,current:null,fixed:multi,initiative:multi,currentBroad:null,multiBroad:multi};
const mana=f=>['sapphire','ruby','emerald'].reduce((s,k)=>s+f.counts[k],0),bag=f=>Object.values(f.bag||{}).reduce((a,b)=>a+b,0);
const loadouts={guard:{off:'guard-shield',head:'guard-head',chest:'guard-chest',arms:'guard-arms',legs:'guard-legs',belt:'guard-belt'},berserk:{main:'berserk-axe',head:'berserk-head',chest:'berserk-chest',arms:'berserk-arms',legs:'berserk-legs',belt:'berserk-belt',amulet:'berserk-amulet'}};
function make(mode){
 const d=createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,timerEnabled:false,penaltiesEnabled:false,ruleId:'faction-experiment-initiative-'+mode,tidePolicy:'both',factionsEnabled:mode!=='disabled',tactical:variants[mode]})});
 const hero=faction=>{
  let loadout=d.gear.emptyLoadout();
  for(const [slot,id] of Object.entries(loadouts[gearMode]||{})){
    const entry={id,tier:d.progression.tierFor(level),plus:0};
    const check=d.gear.canEquip(loadout,entry,slot,faction,level);
    assert.ok(check.ok,JSON.stringify({slot,id,level,check}));
    loadout=d.gear.equip(loadout,entry,slot);
  }
  const h=d.hero({level,faction,loadout});h.bag={};
  return h;
 };
 return {r:d.pvp,hero};
}
function runeTargets(s,side){
 const board=s.board,t=board.typ,v=board.val;
 const options=t.flatMap((x,i)=>x===3&&!board.runes?.[i]?[i]:[]),scores=new Map();
 let best=[],value=-1;
 for(const {a,b} of Engine.legalMoves(t.slice())){
  const tt=t.slice(),vv=v.slice(),ids=Array.from({length:36},(_,i)=>i);
  [tt[a],tt[b]]=[tt[b],tt[a]];[vv[a],vv[b]]=[vv[b],vv[a]];[ids[a],ids[b]]=[ids[b],ids[a]];
  const bon=Engine.matchWave(tt,vv,3);if(!bon)continue;
  const hits=ids.flatMap((id,i)=>tt[i]===3&&bon[i]&&options.includes(id)?[{id,score:vv[i]*bon[i]}]:[]).sort((a,b)=>b.score-a.score||a.id-b.id);
  for(const h of hits)scores.set(h.id,Math.max(scores.get(h.id)||0,h.score));
  const pair=hits.slice(0,2),score=pair.length*100+pair.reduce((a,b)=>a+b.score,0);
  if(score>value){best=pair.map(x=>x.id);value=score;}
 }
 return [...new Set([...best,...options.sort((a,b)=>(scores.get(b)||0)-(scores.get(a)||0)||v[b]-v[a]||a-b)])].slice(0,2);
}
function simulate(d,mode,left,right,seed,style){
 const {r,hero}=d;let s=r.createBattle({seed,...(mode==='fixed'?{first:'left'}:{}),left:hero(left),right:hero(right)}),steps=0;
 const starter=s.turn;
 const abilities={left:0,right:0},factionThisTurn={left:false,right:false},telemetry={left:{poison:0,loggedHit:0,turns:0},right:{poison:0,loggedHit:0,turns:0}};
 for(;!s.result&&steps<450;steps++){
  const side=s.turn,foe=other(side),f=s.fighters[side],g=s.fighters[foe],o=r.options(s,side),base={side,revision:s.revision};
  let best=null,bscore=-Infinity,kind='';
  function consider(out,k,bonus=0){
   if(!out.ok)return;
   const a=out.state.fighters[side],b=out.state.fighters[foe],win=out.state.result?(out.state.result.winner===side?1e6:-1e6):0;
   const sc=win+(g.hp-b.hp)*110/g.max+(a.hp-f.hp)*110/f.max+(mana(a)-mana(f))*(style==='farm'?.85:.38)+(bag(a)-bag(f))*3+((a.charge||0)-(f.charge||0))*.04+(out.state.turn===side?5:0)+bonus;
   if(sc>bscore){best=out;bscore=sc;kind=k;}
  }
  // Activate once per full turn in both agent policies. Old engine itself may allow more.
  if(o.factionReady&&!factionThisTurn[side]){
   if(f.faction==='elf'){
    for(let cell=0;cell<36;cell++){
     if(!variants[mode]){if(s.board.typ[cell]>=0)consider(r.factionAbility(s,{...base,cell}),'faction',20);}
     else if(cell<30&&cell%6!==5)for(const dir of [-1,1])consider(r.factionAbility(s,{...base,cell,dir}),'faction',20);
    }
   }else{
    const cells=variants[mode]&&f.faction==='dwarf'?runeTargets(s,side):undefined;
    consider(r.factionAbility(s,{...base,cells}),'faction',20);
   }
  }
  // Positive activation bonus makes passive abilities a viable agent option.
  {
  for(const m of r.legalMoves(s))consider(r.swap(s,{...base,...m}),'swap');
  for(const spell of ['strike','heal'])if(o.spells.some(x=>x.spell===spell&&x.ready)&&(spell!=='heal'||f.hp<f.max*.82))consider(r.cast(s,{...base,spell}),'cast');
  if(o.spells.some(x=>x.spell==='tide'&&x.ready))for(let from=0;from<3;from++)if(s.board.typ.includes(from))for(let to=0;to<3;to++)if(to!==from)consider(r.cast(s,{...base,spell:'tide',from,to}),'cast');
  if(mode.endsWith('Broad'))for(const spell of ['fire','square','transmute'])if(o.spells.some(x=>x.spell===spell&&x.ready)){
    for(let cell=0;cell<36;cell++)if(s.board.typ[cell]>=0&&(spell!=='transmute'||s.board.typ[cell]!==3))consider(r.cast(s,{...base,spell,cell}),'cast');
  }
  for(const item of o.items.filter(x=>x.ready))consider(r.useItem(s,{...base,key:item.key}),'item');
  }
  if(!best)throw Error('no legal action');
  if(kind==='faction'){abilities[side]++;factionThisTurn[side]=true;if(variants[mode]&&f.faction==='elf'){assert.ok(best.state.fighters[side].charge<=(variants[mode].windChargeCap??0));assert.ok(!best.events.some(e=>e.kind==='drops'));}}
  if(best.state.turn!==side)factionThisTurn[side]=false;
  assert.equal(best.state.revision,s.revision+1);
  if(best.state.board.runes)for(let i=0;i<36;i++)if(best.state.board.runes[i])assert.equal(best.state.board.typ[i],3);
  for(const e of best.events){if(e.kind==='poison')telemetry[e.side].poison+=e.damage||0;if(e.kind==='hit'&&e.hit?.kind==='hit'&&e.target)telemetry[e.target].loggedHit+=e.hit.amount||0;if(e.kind==='turn')telemetry[e.side].turns++;}
  s=best.state;
 }
 return {winner:s.result?.winner??'draw',steps,abilities,telemetry,starter};
}
const result={},initial={};
for(const mode of Object.keys(variants)){
 const d=make(mode);
 if(mode==='disabled')for(const faction of factions){const h=d.hero(faction);initial[faction]={max:h.max,dmg:h.dmg,stats:h.stats};}
 // Invalid commands are immutable, and a replay of the same action is deterministic.
 let state=d.r.createBattle({seed:12345,first:'left',left:d.hero('elf'),right:d.hero('dwarf')});
 const before=JSON.stringify(state);
 assert.equal(d.r.factionAbility(state,{side:'right',revision:0,cell:0,dir:1}).ok,false);
 assert.equal(JSON.stringify(state),before);
 const m=d.r.legalMoves(state)[0];assert.deepEqual(d.r.swap(state,{side:'left',revision:0,...m}),d.r.swap(state,{side:'left',revision:0,...m}));
 const cases={};for(let i=0;i<factions.length;i++)for(let j=i+1;j<factions.length;j++){
  const A=factions[i],B=factions[j],row={games:0,aWins:0,bWins:0,draws:0,aAbilities:0,bAbilities:0,steps:0,aPoison:0,bPoison:0,aLoggedHit:0,bLoggedHit:0,aTurns:0,bTurns:0,aStarts:0,bStarts:0};
  for(let k=0;k<N;k++){
   const seed=341216+k,style=k%2?'farm':'balanced';
   for(const seat of ['left','right']){
    const x=simulate(d,mode,seat==='left'?A:B,seat==='left'?B:A,seed,style);
    row.games++;row.aWins+=+(x.winner===seat);row.bWins+=+(x.winner===other(seat));row.draws+=+(x.winner==='draw');row.aAbilities+=x.abilities[seat];row.bAbilities+=x.abilities[other(seat)];row.steps+=x.steps;row.aStarts+=+(x.starter===seat);row.bStarts+=+(x.starter===other(seat));row.aPoison+=x.telemetry[seat].poison;row.bPoison+=x.telemetry[other(seat)].poison;row.aLoggedHit+=x.telemetry[seat].loggedHit;row.bLoggedHit+=x.telemetry[other(seat)].loggedHit;row.aTurns+=x.telemetry[seat].turns;row.bTurns+=x.telemetry[other(seat)].turns;
   }
  }
  assert.equal(row.aWins+row.bWins+row.draws,row.games);assert.equal(row.aStarts+row.bStarts,row.games);if(mode==='fixed')assert.equal(row.aStarts,row.bStarts);if(mode==='disabled')assert.equal(row.aAbilities+row.bAbilities,0);cases[A+'/'+B]=row;
 }
 result[mode]=cases;
}
console.log(JSON.stringify({tier,level,N,gearMode,initial,games:6*2*N*Object.keys(variants).length,result},null,2));
