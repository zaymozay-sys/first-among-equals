'use strict';
const assert=require('node:assert/strict'),{createDevelopmentRules}=require('../src/development-rules.cjs'),{createBattleRules}=require('./faction-pvp-experiment.cjs'),{RULES,POOLS,drops}=require('../src/match-rewards.cjs');
const D=createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,ruleId:'faction-experiment-items-audit',timerEnabled:false,penaltiesEnabled:false,tidePolicy:'both',tactical:{vowReduce:.6,vowCap:.2,vowCounterMult:2,vowCounterCap:.30,vowMulti:true,runePower:1,runeCap:.35,runeResonance:4,windHaste:true}})}),R=D.pvp;
const base=s=>({side:s.turn,revision:s.revision}),keys=['sapphire','ruby','emerald'];
let fixtures=0,extraChecks=0,clockChecks=0,dropChecks=0;
for(let tier=1;tier<=10;tier++){
 const level=(tier-1)*10+1;
 for(const [kind,rule] of Object.entries(RULES)){
  const key=kind+':'+tier,hero=()=>{const h=D.hero({level,faction:'human'});h.bag={[key]:2};h.max=100000;h.hp=50000;h.counts={sapphire:90,ruby:40,emerald:20,onyx:0};return h;};
  let s=R.createBattle({left:hero(),right:hero(),seed:810000+tier,first:'left'});
  assert.ok(R.options(s,'left').items.find(x=>x.key===key)?.ready,key);
  const before=structuredClone(s),out=R.useItem(s,{...base(s),key});assert.ok(out.ok,key+': '+out.reason);assert.deepEqual(s,before);
  s=out.state;assert.equal(s.fighters.left.bag[key],1);assert.equal(s.turn,'left');assert.equal(s.revision,1);
  assert.equal(R.useItem(s,{...base(s),key}).reason,'already-used-this-turn');
  assert.equal(R.useItem(s,{side:'right',revision:s.revision,key}).reason,'wrong-turn');
  if(rule.turns)assert.equal(s.fighters.left.psrEffects[rule.group].left,rule.turns,key);
  // A real natural extra turn must preserve item clocks and the use limit.
  if(kind!=='scroll'&&kind!=='storm'){
   for(const m of R.legalMoves(s)){
    const x=R.swap(s,{...base(s),...m});if(!x.ok||x.state.turn!=='left'||x.state.result)continue;
    assert.equal(x.state.fighters.left.psrItemUsed,true,key);
    if(rule.turns)assert.equal(x.state.fighters.left.psrEffects[rule.group].left,rule.turns,key);
    extraChecks++;break;
   }
  }
  // Paid strike is a deterministic turn-finishing action except while
  // lightning is active; then a legal swap resolves the active magic.
  let own=0,opp=0;
  for(let step=0;step<35&&own<4&&opp<4&&!s.result;step++){
   const side=s.turn;for(const k of keys)s.fighters[side].counts[k]=100;
   let x=R.cast(s,{...base(s),spell:'strike'});
   if(!x.ok){for(const m of R.legalMoves(s)){const y=R.swap(s,{...base(s),...m});if(y.ok&&y.state.turn!==side){x=y;break;}}}
   if(!x.ok)x=R.swap(s,{...base(s),...R.legalMoves(s)[0]});
   assert.ok(x.ok,key+': turn advance');
   s=x.state;
   if(s.turn!==side){if(side==='left')own++;else opp++;}
   if(rule.turns){const elapsed=rule.clock==='own'?own:opp,remaining=Math.max(0,rule.turns-elapsed);
    assert.equal(s.fighters.left.psrEffects[rule.group]?.left||0,remaining,key+' clock');clockChecks++;}
  }
  assert.ok(own>=3&&opp>=3,key+' insufficient completed turns');
  assert.equal(s.fighters.left.psrItemUsed,false,key);fixtures++;
 }
 for(let color=0;color<4;color++)for(let pool=0;pool<4;pool++){
  const board=Array.from({length:36},(_,i)=>(Math.floor(i/6)+i%6)%4);board.fill(color,0,5);
  const result=drops(board,level,()=> (pool+.5)/4);
  assert.ok(result.some(x=>x.tier===tier&&x.length>=5&&x.kind===Object.values(POOLS)[color][pool]));dropChecks++;
 }
}
console.log('PVP_ITEMS_AUDIT '+JSON.stringify({fixtures,extraChecks,clockChecks,dropChecks,tiers:10,kinds:16}));
