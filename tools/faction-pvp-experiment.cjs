'use strict';
// PSR-only server fork of vendor/game-core/src/battle.cjs at dad730c6.
// Keep vendor immutable. Compare with pinned upstream before updating this fork.
const tideMana=(value,bonus)=>value*Math.min(bonus,2);
// Exact PSR 1.1.1 collector, pinned client 827ce39c; one accumulator per cast.
function tideYield(raw) {
  return Math.min(40, Math.min(raw, 24) + Math.floor(Math.max(0, raw - 24) / 2));
}
function tideCollector(yieldFor = tideYield) {
  let raw = 0;
  return (types, values, bonuses, onyx, wisp) => {
    const weights = bonuses.map((b, i) => !b || types[i] === onyx || (wisp && values[i] < 3) ? 0 : values[i] * Math.min(2, b));
    const total = weights.reduce((a,b) => a + b, 0);
    if (!total) return weights;
    const grant = yieldFor(raw + total) - yieldFor(raw);
    raw += total;
    // Split each wave proportionally between colours, independently of board order.
    const sums = [0,0,0];
    weights.forEach((n,i) => { if (n) sums[types[i]] += n; });
    let prefix = 0;
    const remaining = sums.map(n => {
      const before = Math.round(prefix * grant / total);
      prefix += n;
      return Math.round(prefix * grant / total) - before;
    });
    return weights.map((n,i) => {
      if (!n) return 0;
      const amount = Math.min(n, remaining[types[i]]);
      remaining[types[i]] -= amount;
      return amount;
    });
  };
}

const Engine=require('../vendor/game-core/src/engine.cjs');
const {createBattleRng,restoreBattleRng}=require('../vendor/game-core/src/rng.cjs');
const {createCombat}=require('./faction-experiment-combat.cjs');
const {createAI}=require('../vendor/game-core/src/ai.cjs');
const {createBattleItems}=require('../src/pvp-items.cjs');
const rewards=require('../src/match-rewards.cjs');
const Tactical=require('./faction-tactical-rules.cjs');
const TYPES=Object.freeze(['sapphire','ruby','emerald','onyx']);
const other=s=>s==='left'?'right':'left';
const copy=structuredClone;
const VERSION=1;
const SPELLS=Object.freeze(['lightning','fire','square','transmute','heal','pierce','strike','mirror','tide','sacrifice','temper','fury','chaos']);
const ACTIVE=Object.freeze(['rage','regen','steal','prank','howl','petrify','veil','drum','breath','weaken','pinch','mire','sap','clone','evasion','retribution','stun','toxin','ward']);
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function validBoard(b){
  return b&&Array.isArray(b.typ)&&Array.isArray(b.val)&&b.typ.length===36&&b.val.length===36&&b.typ.every((t,i)=>integer(t,-1,3)&&(t===-1?b.val[i]===0:[1,3,5].includes(b.val[i])));
}
function adjacent(a,b){return integer(a,0,35)&&integer(b,0,35)&&Math.abs(Math.floor(a/6)-Math.floor(b/6))+Math.abs(a%6-b%6)===1;}
function createBattleRules({balance,caps,factions={},ruleId='wip-swap-v1', spellsEnabled=false, ignoreUnlocks=false, factionsEnabled=false, chaosMode='local', monstersEnabled=false, itemsEnabled=false, elixirDuration='one-turn', elixirExtra=0, penaltiesEnabled=false, timerEnabled=false,tidePolicy='standard',tactical=null}={}){
  if(!balance||!balance.board||!balance.magic||!balance.faction)throw new TypeError('Missing battle rules');
  const B=copy(balance),F=copy(factions),ch=B.board.multiplierChance;
  if(!ch||![ch.x3,ch.x5].every(x=>Number.isFinite(x)&&x>=0)||ch.x3+ch.x5>1)throw new TypeError('Invalid board chances');
  if(typeof ruleId!=='string'||!ruleId)throw new TypeError('Missing rule id');
  if(!['standard','no-drops','unchanged','both','both-no-extra'].includes(tidePolicy))throw new TypeError('Invalid experimental Tide policy');
  if(tidePolicy!=='standard'&&!ruleId.includes('experiment')&&!(tidePolicy==='both'&&ruleId==='psr-equal-pvp-2'))throw new TypeError('Experimental Tide requires separate rule ID');
  const tideNoDrops=tidePolicy==='no-drops'||tidePolicy.startsWith('both'),tideUnchanged=tidePolicy==='unchanged'||tidePolicy.startsWith('both');
  if(!['local','legacy-enemy'].includes(chaosMode))throw new TypeError('Invalid chaos mode');
  const items=itemsEnabled?createBattleItems({balance:B,caps,duration:elixirDuration,extra:elixirExtra}):null;
  if(!ruleId.includes('experiment')||monstersEnabled||((timerEnabled||penaltiesEnabled)&&(ruleId!=='faction-experiment-account-timed-v2'||(process.env.WIP_TEST_DATABASE!=='disposable'&&process.env.WIP_TACTICAL_STAGE!=='isolated'))))throw Error('Offline symmetric experiment or disposable timed arena only');
  const cfg=tactical?{...Tactical.config,...tactical}:null;
  let hitFx=null;
  const adjust=(a,t,n)=>{
    if(a.qaVow){const x=Tactical.strikeVow(a.qaVow,n);a.qaVow=x.vow;n=x.damage;if(x.bonus&&hitFx)hitFx.push({kind:'vow-counter',who:'attacker',amount:x.bonus});}
    n+=a.qaRuneBonus||0;
    if(t.qaVow){const x=Tactical.guardVow(t.qaVow,n,cfg);t.qaVow=x.vow;n=x.damage;if(x.prevented&&hitFx)hitFx.push({kind:'vow-guard',who:'target',amount:x.prevented});}
    return n;
  };
  const combat=rng=>createCombat({balance:B,random:rng.next,caps,qaAdjustDamage:cfg?adjust:null});
  const view=b=>b.typ.map((type,i)=>type<0?null:{id:i,type,value:b.val[i],...(b.runes?.[i]?{rune:b.runes[i]}:{})});
  const save=(b,x)=>{if(cfg)b.runes=x.map(t=>t?.rune??null);};
  // Only capture visible, authoritative board frames in timed equal PvP.
  const frame=(events,b,stage,moves=[],cells=[])=>{
    if(ruleId!=='faction-experiment-account-timed-v2')return;
    const count=events.filter(e=>e.kind==='board-frame').length;
    if(count>=12){if(!events.some(e=>e.kind==='frame-limit'))events.push({kind:'frame-limit'});return;}
    events.push({kind:'board-frame',stage,typ:[...b.typ],val:[...b.val],runes:b.typ.map((_,i)=>b.runes?.[i]?{owner:b.runes[i].owner,turns:b.runes[i].turns}:null),moves:moves.map(x=>[...x]),cells:[...cells]});
  };
  const compact=(b,axis,marked=null)=>{const moves=Engine.compactMoves(b.typ,axis);for(const [a,z] of moves){
      b.typ[z]=b.typ[a];b.val[z]=b.val[a];b.typ[a]=-1;b.val[a]=0;
      if(b.runes){b.runes[z]=b.runes[a];b.runes[a]=null;}
      if(marked){marked[z]=marked[a];marked[a]=false;}
  }return moves;};
  function fill(board,rng){
    board.typ.fill(-1);board.val.fill(0);if(cfg)board.runes=Array(36).fill(null);
    Engine.fillEmpty(board.typ,board.val,rng.next,ch,TYPES.length);
    if(Engine.bonusMap(board.typ)||!Engine.hasMoves(board.typ)||board.typ.includes(-1))throw new Error('Board generation failed');
  }
  function fighter(f,side){
    if(!f||!Number.isFinite(f.hp)||!Number.isFinite(f.max)||f.hp<=0||f.hp>f.max||!f.stats||!Number.isFinite(f.dmg)||f.dmg<=0)throw new TypeError('Invalid fighter');
    // First controller deliberately excludes active creature turns, clones, external elixir recalculation.
    if(f.ability&&!['wisp','undying','charge','backstab'].includes(f.ability)&&!(monstersEnabled&&side==='right'&&ACTIVE.includes(f.ability))||f.clone||f.elx&&Object.keys(f.elx).length||f.stunned||f.locked||(!spellsEnabled&&f.soloPreparation))throw new TypeError('Unsupported fighter state in swap prototype');
    if(monstersEnabled&&f.affixes&&(!Array.isArray(f.affixes)||side!=='right'||f.affixes.some(k=>!ACTIVE.includes(k))))throw new TypeError('Unsupported affix');
    const out=copy(f);if(spellsEnabled){if(out.isPet)throw new TypeError('Pet spells unsupported');if(out.spells!==undefined&&(!Array.isArray(out.spells)||out.spells.some(k=>!SPELLS.includes(k))))throw new TypeError('Invalid spell loadout');}out.buffs=out.buffs||[];out.counts={sapphire:0,ruby:0,emerald:0,onyx:0,...out.counts};
    for(const key of TYPES)if(!integer(out.counts[key],0,Number.MAX_SAFE_INTEGER))throw new TypeError('Invalid stone count');
    for(const key of ['power','defense','block','ricochet','fury','venom','leech','leechPower','initiative','cunning','health'])if(out.stats[key]===undefined)out.stats[key]=0;else if(!Number.isFinite(out.stats[key]))throw new TypeError('Invalid fighter stat');
    if(items)items.initialize(out);
    return out;
  }
  function createBattle({left,right,seed,first,board,nowMs}={}){
    const rng=createBattleRng(seed),c=combat(rng),fighters={left:fighter(left,'left'),right:fighter(right,'right')};
    if(first!==undefined&&!['left','right'].includes(first))throw new TypeError('Invalid first side');
    const turn=first??(rng.next()*100<c.firstMoveChance(fighters.left,fighters.right)?'left':'right');
    const b=board?copy(board):{typ:Array(36).fill(-1),val:Array(36).fill(0)};
    if(!validBoard(b))throw new TypeError('Invalid board');
    if(board){if(Engine.bonusMap(b.typ)||!Engine.hasMoves(b.typ))throw new TypeError('Initial board must be settled and playable');}else fill(b,rng);
    if(cfg)b.runes=Array(36).fill(null);
    const state={version:VERSION,ruleId,board:b,fighters,turn,revision:0,moves:0,result:null,rng:rng.snapshot(),dropRng:createBattleRng((seed^0x9e3779b9)>>>0).snapshot()};
    if(monstersEnabled){state.lockCol=null;state.veiled=[];const events=[];if(turn==='right'){startMonster(state,c,rng,events);if(!state.result&&fighters.right.hp<=0)advanceMonsterMode(state,'right',c,rng,events);}state.initialEvents=events;state.rng=rng.snapshot();}
    if(penaltiesEnabled||timerEnabled)state.streaks={left:{invalid:0,skips:0},right:{invalid:0,skips:0}};
    if(timerEnabled){if(!integer(nowMs,0,Number.MAX_SAFE_INTEGER-30000))throw new TypeError('Trusted nowMs required');state.clock={lastMs:nowMs,deadlineMs:state.result?null:nowMs+c.TURN_TIMER.seconds*1000};}
    return state;
  }
  const cDefeated=f=>f.hp<=0&&!(f.clone&&f.clone.hp>0);
  const victim=(state,side,c)=>monstersEnabled&&side==='left'?c.enemyTarget(state.fighters.right):state.fighters[other(side)];
  const lockOK=(state,m)=>!monstersEnabled||state.turn!=='left'||state.lockCol==null||(m.a%6!==state.lockCol&&m.b%6!==state.lockCol);
  function clearHeroEffects(state){if(monstersEnabled){state.lockCol=null;state.veiled=[];}}
  function ensureUnlocked(state,events){if(monstersEnabled&&state.lockCol!=null&&!Engine.legalMoves(state.board.typ.slice()).some(m=>m.a%6!==state.lockCol&&m.b%6!==state.lockCol)){state.lockCol=null;events.push({kind:'lock-released',reason:'no-legal-move'});}}
  const hitWithItems=(c,...args)=>{
    hitFx=[];
    try{const result=items?items.hit(c,...args):c.hit(...args);return hitFx.length?{...result,qaEffects:hitFx}:result;}
    finally{hitFx=null;}
  };
  function clearBags(state){for(const f of Object.values(state.fighters))f.bag={};}
  function finish(state,events){
    // Source checkEnd gives right defeat priority; retain for prototype.
    const winner=(monstersEnabled?cDefeated(state.fighters.right):state.fighters.right.hp<=0)?'left':state.fighters.left.hp<=0?'right':null;
    if(winner){state.result={winner,reason:'hp'};clearBags(state);events.push({kind:'end',...state.result});return true;}return false;
  }
  function wave(state,side,c,events,cascadeMult=1,isTide=false,recolored=null,wind=false){
    const {typ,val}=state.board,f=state.fighters[side],target=state.fighters[other(side)];
    let extra=false,step=0,windChargeGranted=0;const gained={};
    const collectTide=isTide?tideCollector():null;
    // Track identity through both compaction axes for this cast only.
    const compactMarked=axis=>{const moves=compact(state.board,axis,recolored);if(moves.length)frame(events,state.board,axis,moves);};
    for(let bon=Engine.matchWave(typ,val,3);bon;bon=Engine.matchWave(typ,val,3)){
      if(items&&!wind&&!(isTide&&tideNoDrops)){
        const dropRng=restoreBattleRng(state.dropRng),drops=rewards.drops(typ,f.level,dropRng.next);
        state.dropRng=dropRng.snapshot();
        for(const drop of drops){const key=drop.kind+':'+drop.tier;f.bag[key]=(f.bag[key]||0)+1;}
        if(drops.length)events.push({kind:'drops',side,drops});
      }
      const tide=collectTide?.(typ,val,recolored?Array.from(bon,(b,i)=>recolored[i]?0:b):bon,3,side==='left'&&target.ability==='wisp');
      step++;let dmg=0,maxBonus=1,charge=0;const cells=[],home=f.faction&&Object.hasOwn(F,f.faction)?F[f.faction].gem:null;
      for(let k=0;k<36;k++){
        if(!bon[k])continue;
        const type=TYPES[typ[k]],amount=val[k]*bon[k],blocked=side==='left'&&target.ability==='wisp'&&val[k]<3;
        cells.push({index:k,type,value:val[k],bonus:bon[k],blocked,...(recolored?{recolored:recolored[k]}:{})});
        if(blocked)continue;
        const mana=tide&&typ[k]!==3?tide[k]:amount;
        f.counts[type]+=mana;
        if(typ[k]!==3)gained[type]=(gained[type]||0)+mana;
        if(type===home)charge+=mana;
        if(typ[k]===3||f.magic)dmg+=amount;
        maxBonus=Math.max(maxBonus,bon[k]);
      }
      if(wind){charge=Math.min(charge,Math.max(0,(cfg?.windChargeCap??0)-windChargeGranted));windChargeGranted+=charge;}
      if(charge)f.charge=Math.min(B.faction.charge,(f.charge||0)+charge);
      if(maxBonus>1)extra=true;
      events.push({kind:'wave',side,step,cells,maxBonus,damageStones:dmg});
      frame(events,state.board,'match',[],cells.map(c=>c.index));
      if(monstersEnabled&&side==='right'&&f.ability==='clone')c.addSpores(f,cells.reduce((sum,k)=>sum+k.value*k.bonus,0));
      if(cfg){const x=Tactical.runeWave(view(state.board),bon,side);save(state.board,x.board);f.qaRuneBonus=x.bonus;if(x.triggered||x.defused)events.push({kind:'rune-wave',side,triggered:x.triggered,defused:x.defused,bonus:x.bonus,resonated:x.resonated,resonanceBonus:x.resonanceBonus});}
      if(dmg>0){const hit=hitWithItems(c,f,victim(state,side,c),dmg,false,undefined,Engine.cascadeMultiplier(typ,3,cascadeMult)*(f.magic?(f.stormMult||B.magic.lightning.mult):1));events.push({kind:'hit',side,target:other(side),hit});}
      if(cfg)delete f.qaRuneBonus;
      for(const cell of cells){typ[cell.index]=-1;val[cell.index]=0;if(state.board.runes)state.board.runes[cell.index]=null;if(recolored)recolored[cell.index]=false;}
      frame(events,state.board,'clear');
      compactMarked('down');compactMarked('right');
      if(finish(state,events)||monstersEnabled&&side==='right'&&f.hp<=0)return extra;
    }
    const stolen=c.cunningSteal(target,f,gained);if(stolen)events.push({kind:'steal',side:other(side),...stolen});
    return extra;
  }
  // Input is trusted server-owned state, never a client-provided snapshot.
  // Rejected requests leave both state and RNG unchanged. No network timer in this prototype.
  function swap(state,{side,a,b,revision}={}){
    const reject=reason=>({ok:false,reason,state,events:[]});
    if(!state||state.version!==VERSION||state.ruleId!==ruleId)throw new TypeError('Unsupported battle state');
    if(state.result)return reject('battle-ended');
    if(revision!==state.revision)return reject('stale-revision');
    if(side!==state.turn)return reject('wrong-turn');
    if(!adjacent(a,b))return reject('invalid-cells');
    if(!lockOK(state,{a,b}))return reject('locked-cell');
    if(!validBoard(state.board))throw new TypeError('Corrupt board');
    const t=state.board.typ;
    if(!Engine.legalMoves(t.slice()).some(m=>(m.a===a&&m.b===b)||(m.a===b&&m.b===a))){if(penaltiesEnabled&&t[a]!==t[b])return invalidSwap(state,side,a,b);return reject('no-match');}
    const next=copy(state),rng=restoreBattleRng(next.rng),c=combat(rng),events=[{kind:'swap',side,a,b}];
    const {typ,val}=next.board;
    [typ[a],typ[b]]=[typ[b],typ[a]];[val[a],val[b]]=[val[b],val[a]];if(next.board.runes)[next.board.runes[a],next.board.runes[b]]=[next.board.runes[b],next.board.runes[a]];
    next.moves++;next.revision++;if(next.streaks){next.streaks[side].invalid=0;next.streaks[side].skips=0;}if(side==='left')clearHeroEffects(next);
    frame(events,next.board,'swap',[[a,b],[b,a]]);
    const extra=wave(next,side,c,events),f=next.fighters[side];
    if(spellsEnabled&&f.magic)f.magicCommitted=true;
    completeAction(next,side,c,rng,events,extra,true);
    next.rng=rng.snapshot();
    return {ok:true,state:next,events};
  }
  function completeAction(next,side,c,rng,events,extra,finishTurn,forcePass=false){
    const f=next.fighters[side];
    if(!next.result){
      if(!Engine.hasMoves(next.board.typ)){fill(next.board,rng);events.push({kind:'refill'});frame(events,next.board,'refill');}
      if(!finishTurn&&!(monstersEnabled&&side==='right'&&f.hp<=0)){ensureUnlocked(next,events);return;}
      if(forcePass)f.haste=false;
      const end=c.finishAction(f,extra);
      if(end.extra&&!(monstersEnabled&&side==='right'&&f.hp<=0))events.push({kind:'extra',side,haste:end.haste});
      else {
        if(cfg){f.qaVow=Tactical.tickVow(f.qaVow);f.qaUsed=false;save(next.board,Tactical.tickRunes(view(next.board),side));}
        c.clearTurnEndBuffs(f);if(items)items.endTurn(f);f.magic=false;f.magicPaid=0;f.magicFree=false;f.stormMult=0;if(spellsEnabled){f.magicCommitted=false;f.prepUsed={};f.tideUsed=false;}
        if(monstersEnabled){advanceMonsterMode(next,side,c,rng,events);return;}
        next.turn=other(side);const incoming=next.fighters[next.turn];if(items){items.endTurn(incoming,'opponent');items.beginTurn(incoming);}incoming.turnNo=(incoming.turnNo||0)+1;
        events.push({kind:'turn',side:next.turn});
        if(incoming.poison&&incoming.poison.turns>0&&incoming.hp>0){
          const damage=c.tickPoison(incoming.poison);const revived=c.loseHp(incoming,damage);
          events.push({kind:'poison',side:next.turn,damage,revived});finish(next,events);
        }
      }
    }
  }
  function forfeit(state,side,reason,events){
    state.result={winner:other(side),reason};clearBags(state);events.push({kind:'end',...state.result});
  }
  function invalidSwap(state,side,a,b){
    const next=copy(state),rng=restoreBattleRng(next.rng),c=combat(rng),f=next.fighters[side],streak=next.streaks[side];
    next.revision++;next.moves++;streak.invalid++;streak.skips=0;
    const damage=c.invalidPenalty(f),revived=c.loseHp(f,damage),events=[{kind:'invalid-swap',side,a,b,damage,revived,streak:streak.invalid}];
    if(side==='left')clearHeroEffects(next);
    if(streak.invalid>=B.invalid.limit)forfeit(next,side,'invalid-limit',events);
    else if(!finish(next,events))completeAction(next,side,c,rng,events,false,true,true);
    next.rng=rng.snapshot();return {ok:true,state:next,events};
  }
  function clockError(state,nowMs){
    if(!integer(nowMs,0,Number.MAX_SAFE_INTEGER-30000)||!state.clock||nowMs<state.clock.lastMs)return 'invalid-server-time';
    return null;
  }
  // Time comes from a trusted server adapter, never from the command payload.
  function timed(fn,kind){
    return function(state,command,nowMs){
      if(!timerEnabled)return fn(state,command);
      const reject=reason=>({ok:false,reason,state,events:[]});
      if(!state||state.version!==VERSION||state.ruleId!==ruleId)throw new TypeError('Unsupported battle state');
      if(state.result)return reject('battle-ended');
      const err=clockError(state,nowMs);if(err)return reject(err);
      if(nowMs>=state.clock.deadlineMs)return reject('deadline-expired');
      const r=fn(state,command);if(!r.ok)return r;
      const reset=r.events.some(e=>['swap','invalid-swap','turn','extra'].includes(e.kind));
      const duration=combat(restoreBattleRng(r.state.rng)).TURN_TIMER.seconds*1000;
      r.state.clock={lastMs:nowMs,deadlineMs:r.state.result?null:reset?nowMs+duration:state.clock.deadlineMs};
      return r;
    };
  }
  function expireTurn(state,{side,revision}={},nowMs){
    const reject=reason=>({ok:false,reason,state,events:[]});
    if(!state||state.version!==VERSION||state.ruleId!==ruleId)throw new TypeError('Unsupported battle state');
    if(state.result)return reject('battle-ended');
    if(!timerEnabled)return reject('timer-disabled');
    if(revision!==state.revision)return reject('stale-revision');
    if(side!==state.turn)return reject('wrong-turn');
    const err=clockError(state,nowMs);if(err)return reject(err);
    if(nowMs<state.clock.deadlineMs)return reject('not-expired');
    const next=copy(state),rng=restoreBattleRng(next.rng),c=combat(rng),streak=next.streaks[side];
    const r=c.registerSkip(streak.skips);streak.skips=r.skips;next.revision++;
    const events=[{kind:'timeout',side,skips:r.skips}];if(side==='left')clearHeroEffects(next);
    if(r.defeated)forfeit(next,side,'timeout-limit',events);
    else completeAction(next,side,c,rng,events,false,true,true);
    next.rng=rng.snapshot();next.clock={lastMs:nowMs,deadlineMs:next.result?null:nowMs+c.TURN_TIMER.seconds*1000};
    return {ok:true,state:next,events};
  }
  function poisonStart(state,side,c,events){
    const f=state.fighters[side];
    if(f.poison&&f.poison.turns>0&&f.hp>0){const damage=c.tickPoison(f.poison),revived=c.loseHp(f,damage);events.push({kind:'poison',side,damage,revived});finish(state,events);}
  }
  function startMonster(state,c,rng,events){
    const f=state.fighters.right,hero=state.fighters.left,{typ,val}=state.board;
    if(items)items.beginTurn(f);f.turnNo=(f.turnNo||0)+1;poisonStart(state,'right',c,events);
    if(state.result||f.hp<=0)return;
    for(const ability of [f.ability,...(f.affixes||[])]){
      const keep=f.ability;let act;f.ability=ability;
      try{act=c.monsterTurnStart(f,hero,TYPES.slice(0,3));}finally{f.ability=keep;}
      if(!act)continue;
      events.push({kind:'monster-ability',side:'right',ability:act.kind,effect:copy(act)});
      const occupied=typ.flatMap((t,k)=>t>=0?[k]:[]);
      const pick=xs=>xs[Math.floor(rng.next()*xs.length)];
      if(act.kind==='prank'){
        for(let n=0;n<40&&occupied.length>1;n++){
          const a=pick(occupied),b=pick(occupied);
          if(typ[a]===typ[b])continue;
          [typ[a],typ[b]]=[typ[b],typ[a]];[val[a],val[b]]=[val[b],val[a]];
          if(!Engine.bonusMap(typ)&&Engine.hasMoves(typ)){events.push({kind:'prank',a,b});break;}
          [typ[a],typ[b]]=[typ[b],typ[a]];[val[a],val[b]]=[val[b],val[a]];
        }
      }
      if(act.kind==='petrify'){
        const cols=[...new Set(occupied.map(k=>k%6))];
        if(cols.length){state.lockCol=pick(cols);events.push({kind:'lock',column:state.lockCol});}
      }
      if(act.kind==='veil'){
        const cells=occupied.slice(),hidden=[];
        for(let n=0;n<act.stones&&cells.length;n++)hidden.push(cells.splice(Math.floor(rng.next()*cells.length),1)[0]);
        state.veiled=[...new Set([...state.veiled,...hidden])];events.push({kind:'veil',cells:hidden});
      }
      if(act.kind==='breath'){
        let row=-1,count=0;
        for(let r=0;r<6;r++){const n=typ.slice(r*6,r*6+6).filter(t=>t>=0).length;if(n>count){count=n;row=r;}}
        if(row>=0){
          const cells=occupied.filter(k=>Math.floor(k/6)===row),amount=cells.reduce((n,k)=>n+val[k]*act.mult,0);
          const hit=hitWithItems(c,f,hero,amount);events.push({kind:'breath',row,cells,hit});
          for(const k of cells){typ[k]=-1;val[k]=0;}
          if(finish(state,events))return;
          Engine.gravity(typ,val);Engine.shiftRight(typ,val);
          // Board positions changed; veil metadata must not point to different tiles.
          state.veiled=[];
          if(f.hp>0)wave(state,'right',c,events);
          if(state.result)return;
          if(!Engine.hasMoves(typ)){fill(state.board,rng);events.push({kind:'refill'});}
        }
      }
      if(state.result||f.hp<=0)return;
    }
  }
  function advanceMonsterMode(state,side,c,rng,events){
    // Automatic slots are bounded; an original that has died may still have a live clone.
    for(let n=0;n<4&&!state.result;n++){
      if(side==='right'&&c.cloneAlive(state.fighters.right)){
        const hit=hitWithItems(c,state.fighters.right.clone,state.fighters.left,c.cloneAttackAmount());
        events.push({kind:'clone-hit',side:'right',hit});if(finish(state,events))return;
      }
      if(side==='right'&&state.fighters.left.stunned){
        state.fighters.left.stunned=false;clearHeroEffects(state);events.push({kind:'stun-skip',side:'left'});
        state.turn='right';startMonster(state,c,rng,events);
        if(state.result||state.fighters.right.hp>0)return;
        continue;
      }
      state.turn=other(side);events.push({kind:'turn',side:state.turn});
      if(state.turn==='left'){
        const f=state.fighters.left;if(items)items.beginTurn(f);f.turnNo=(f.turnNo||0)+1;poisonStart(state,'left',c,events);ensureUnlocked(state,events);return;
      }
      startMonster(state,c,rng,events);
      if(state.result||state.fighters.right.hp>0)return;
      side='right';
    }
    if(!state.result)throw new Error('Automatic turn bound exceeded');
  }
  function cast(state,{side,revision,spell,cell,from,to}={}){
    const reject=reason=>({ok:false,reason,state,events:[]});
    if(!state||state.version!==VERSION||state.ruleId!==ruleId)throw new TypeError('Unsupported battle state');
    if(state.result)return reject('battle-ended');
    if(revision!==state.revision)return reject('stale-revision');
    if(side!==state.turn)return reject('wrong-turn');
    if(!spellsEnabled||!SPELLS.includes(spell))return reject('unsupported-spell');
    if(!validBoard(state.board))throw new TypeError('Corrupt board');
    const old=state.fighters[side],rng=restoreBattleRng(state.rng),c=combat(rng);
    if(spell!=='strike'&&old.spells&&!old.spells.includes(spell))return reject('spell-not-equipped');
    if(!ignoreUnlocks&&(old.level||1)<(B.spellUnlock?.[spell]||1))return reject('spell-locked');
    if(spell==='lightning'&&old.magic){
      if(old.magicCommitted)return reject('lightning-committed');
      const next=copy(state),f=next.fighters[side],paid=f.magicFree?0:(f.magicPaid||0);
      for(const k of TYPES.slice(0,3))f.counts[k]+=paid;
      f.magic=false;f.magicPaid=0;f.magicFree=false;f.stormMult=0;f.magicCommitted=false;
      next.revision++;return {ok:true,state:next,events:[{kind:'spell-cancel',side,spell,refund:paid}]};
    }
    if(old.magic&&!['transmute','pierce'].includes(spell))return reject('lightning-active');
    if(!c.preparedSpellAvailable(old,spell))return reject('preparation-unavailable');
    const cost=c.spellCost(old,spell);
    if(!Number.isSafeInteger(cost)||cost<0)throw new TypeError('Invalid spell cost');
    if(TYPES.slice(0,3).some(k=>old.counts[k]<cost))return reject('insufficient-stones');
    const aimed=['fire','square','transmute','pierce','temper'].includes(spell)||(spell==='chaos'&&!(chaosMode==='legacy-enemy'&&side==='right')),t=state.board.typ,v=state.board.val;
    if(aimed&&!integer(cell,0,35))return reject('invalid-cell');
    const near=(radius,cross=false)=>Array.from({length:36},(_,k)=>k).filter(k=>t[k]>=0&&Math.abs(Math.floor(k/6)-Math.floor(cell/6))<=radius&&Math.abs(k%6-cell%6)<=radius&&(!cross||Math.floor(k/6)===Math.floor(cell/6)||k%6===cell%6));
    let picks=[];
    if(spell==='fire')picks=near(2,true);
    if(spell==='square')picks=near(1);
    if(spell==='pierce')picks=t[cell]>=0?[cell]:[];
    if(spell==='temper')picks=near(1,true).filter(k=>v[k]<5);
    if(spell==='transmute')picks=t[cell]>=0&&t[cell]!==3?near(1).filter(k=>t[k]===t[cell]):[];
    if(spell==='chaos'&&aimed)picks=near(1);
    if(aimed&&!picks.length)return reject('no-target');
    if(spell==='chaos'&&aimed&&picks.length<2)return reject('no-target');
    if(spell==='heal'&&old.hp>=old.max)return reject('full-health');
    if(spell==='fury'&&Engine.dominantType(t,v)!==TYPES.indexOf(F[old.faction]?.gem))return reject('wrong-dominant-color');
    if(spell==='fury'&&!F[old.faction]?.gem)return reject('no-faction');
    const pairs=spell==='tide'?c.tidePairs(t):[];
    if(spell==='tide'&&old.tideUsed)return reject('tide-used');
    if(spell==='tide'&&!pairs.some(p=>p.from===from&&p.to===to))return reject('invalid-tide');
    const next=copy(state),f=next.fighters[side],target=next.fighters[other(side)],{typ,val}=next.board,events=[{kind:'spell',side,spell,cost}];
    for(const k of TYPES.slice(0,3))f.counts[k]-=cost;
    next.revision++;
    if(spell==='lightning'){f.magic=true;f.magicPaid=cost;f.magicCommitted=false;return {ok:true,state:next,events};}
    const enemyChaos=spell==='chaos'&&chaosMode==='legacy-enemy'&&side==='right';
    const free=!enemyChaos&&(c.freePreparation(spell,f)||spell==='pierce');
    if(!enemyChaos&&c.freePreparation(spell,f))(f.prepUsed||(f.prepUsed={}))[spell]=true;
    if(f.magic)f.magicCommitted=true;
    let cascadeMult=1,recolored=null;
    if(spell==='chaos'){
      const indices=enemyChaos?typ.flatMap((k,i)=>k>=0?[i]:[]):picks;
      const tiles=indices.map(i=>[typ[i],val[i],next.board.runes?.[i]??null]);
      const place=perm=>indices.forEach((i,n)=>{[typ[i],val[i]]=perm[n];if(next.board.runes)next.board.runes[i]=perm[n][2];});
      const shuffle=arr=>{for(let i=arr.length-1;i>0;i--){const j=Math.floor(rng.next()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;};
      let best;
      if(enemyChaos){
        let fallback;
        for(let k=0;k<200&&!best;k++){const perm=shuffle(tiles.slice());place(perm);fallback=fallback||perm;if(!Engine.bonusMap(typ)&&Engine.hasMoves(typ))best=perm;}
        best=best||fallback||tiles;
      }else{
        const ai=createAI({magic:B.magic,random:rng.next,now:()=>0});
        const value=perm=>{place(perm);return ai.layoutValue(typ,val);};
        best=tiles.slice();let bestV=value(best),cur=best,curV=bestV;
        for(let k=0;k<120;k++){
          const perm=k%3?cur.slice():shuffle(tiles.slice());
          if(k%3){const i=Math.floor(rng.next()*perm.length),j=Math.floor(rng.next()*perm.length);[perm[i],perm[j]]=[perm[j],perm[i]];}
          const score=value(perm);if(score>curV){cur=perm;curV=score;}if(score>bestV){best=perm;bestV=score;}
        }
        for(let k=0;k<200&&bestV===-Infinity;k++){const perm=shuffle(tiles.slice()),score=value(perm);if(score>-Infinity){best=perm;bestV=score;}}
        if(best.every((t,i)=>t[0]===tiles[i][0]&&t[1]===tiles[i][1]))return reject('unchanged-layout');
      }
      place(best);events.push({kind:'chaos',side,cells:indices});
      if(enemyChaos&&indices.length<36){const hit=hitWithItems(c,f,victim(next,side,c),(36-indices.length)*B.magic.chaos.perEmpty);events.push({kind:'hit',side,target:other(side),hit});finish(next,events);}
    }
    if(spell==='heal'){let sum=0;for(let k=0;k<36;k++)if(typ[k]===2){sum+=val[k];if(val[k]>1)val[k]-=2;}const amount=c.rainHeal(f,sum);f.hp+=amount;events.push({kind:'heal',side,amount});}
    if(spell==='strike'){const hit=hitWithItems(c,f,victim(next,side,c),c.strikeDamage(f),true);events.push({kind:'hit',side,target:other(side),hit});finish(next,events);}
    if(spell==='mirror')c.applyMirror(f);
    if(spell==='sacrifice'){const r=c.applySacrifice(f);events.push({kind:'sacrifice',side,...r});finish(next,events);}
    if(spell==='fury')c.applyFury(f);
    if(spell==='temper')for(const k of picks)val[k]+=2;
    if(spell==='transmute')for(const k of picks){typ[k]=3;if(next.board.runes)next.board.runes[k]=null;}
    if(spell==='tide'){
      f.tideUsed=true;
      if(tideUnchanged)recolored=typ.map(t=>t===from);
      const changed=Engine.convertColor(typ,from,to);events.push({kind:'tide',side,from,to,changed});
    }
    if(['fire','square','pierce'].includes(spell)){
      const shape=spell==='fire'?'cross':spell==='pierce'?'point':'square',area=c.areaSpellRules(shape),damageRule=shape==='square'?B.magic.square:B.magic.cross;
      let obs=0,charge=0;const home=F[f.faction]?.gem;
      for(const k of picks){const type=TYPES[typ[k]],value=val[k];if(side==='left'&&target.ability==='wisp'&&value<3)continue;if(typ[k]===3)obs+=value;if(area.collect){f.counts[type]+=value;if(type===home)charge+=value;}}
      if(charge)f.charge=Math.min(B.faction.charge,(f.charge||0)+charge);
      if(shape!=='point'){const hit=hitWithItems(c,f,victim(next,side,c),damageRule.fixed+obs,false,undefined,damageRule.mult);events.push({kind:'hit',side,target:other(side),hit});}
      for(const k of picks){typ[k]=-1;val[k]=0;if(next.board.runes)next.board.runes[k]=null;}
      events.push({kind:'area',side,shape,cells:picks,collect:area.collect});
      frame(events,next.board,'clear',[],picks);
      if(!finish(next,events)){for(const axis of ['down','right']){const moves=compact(next.board,axis);if(moves.length)frame(events,next.board,axis,moves);}}
      cascadeMult=area.cascadeMult;
    }
    if(monstersEnabled&&side==='left'&&(!free||['chaos','pierce'].includes(spell))){if(!free)clearHeroEffects(next);else next.veiled=[];}
    if(next.streaks&&!free){next.streaks[side].invalid=0;next.streaks[side].skips=0;}
    if(!next.result){const extra=wave(next,side,c,events,cascadeMult,spell==='tide',recolored);completeAction(next,side,c,rng,events,spell==='tide'&&tidePolicy==='both-no-extra'?false:extra,!free);}
    next.rng=rng.snapshot();
    return {ok:true,state:next,events};
  }
  function factionAbility(state,{side,revision,cell,dir,cells}={}){
    const reject=reason=>({ok:false,reason,state,events:[]});
    if(!state||state.version!==VERSION||state.ruleId!==ruleId)throw new TypeError('Unsupported battle state');
    if(state.result)return reject('battle-ended');
    if(revision!==state.revision)return reject('stale-revision');
    if(side!==state.turn)return reject('wrong-turn');
    if(!factionsEnabled)return reject('factions-disabled');
    if(!validBoard(state.board))throw new TypeError('Corrupt board');
    const old=state.fighters[side],fac=Object.hasOwn(F,old.faction)?F[old.faction]:null,id=fac?.ability?.id;
    if(!['banner','venom','hammer','growth'].includes(id))return reject('no-faction-ability');
    if(!Number.isFinite(old.charge)||old.charge<B.faction.charge)return reject('insufficient-charge');
    if(!cfg&&id==='growth'&&(!integer(cell,0,35)||state.board.typ[cell]<0))return reject('invalid-cell');
    const next=copy(state),f=next.fighters[side],foe=next.fighters[other(side)],rng=restoreBattleRng(next.rng),c=combat(rng),{typ,val}=next.board,events=[{kind:'faction',side,ability:id}];
    if(cfg&&id!=='venom'){
      if(f.qaUsed)return reject('faction-used');
      if(id==='banner'){const vow=Tactical.armVow(f.qaVow,f.max,cfg);if(!vow)return reject('vow-active');f.qaVow=vow;}
      else if(id==='hammer'){const b=Tactical.runeSeal(view(next.board),cells,side,c.power(f),foe.max,cfg);if(!b)return reject('invalid-runes');save(next.board,b);}
      else if(id==='growth'){
        const b=Tactical.wind(view(next.board),cell,dir);if(!b)return reject('invalid-wind');
        next.board.typ=b.map(t=>t?.type??-1);next.board.val=b.map(t=>t?.value??0);save(next.board,b);
        f.charge=0;f.qaUsed=true;next.revision++;
        const extra=Engine.bonusMap(next.board.typ)?wave(next,side,c,events,1,false,null,true):false;
        if(!next.result&&cfg.windHaste&&extra&&!f.haste){f.haste=true;events.push({kind:'wind-haste',side});}
        completeAction(next,side,c,rng,events,false,false);next.rng=rng.snapshot();
        return {ok:true,state:next,events};
      }
      f.charge=0;f.qaUsed=true;next.revision++;next.rng=rng.snapshot();return {ok:true,state:next,events};
    }
    f.charge=0;next.revision++;
    if(id==='banner')f.buffs.push({kind:'banner',pct:B.faction.banner.pct,turns:B.faction.banner.turns});
    if(id==='venom'){const dmg=c.venomTick(c.power(f),f.dmg),poison=cfg?.hmVenom?c.masteryVenom(foe,c.power(f),f.dmg,f.level):c.addVenomLayer(foe,dmg,B.faction.venom.turns);events.push({kind:'venom',side,target:other(side),damage:poison.layers[poison.layers.length-1].dmg,poison:copy(poison)});}
    if(id==='hammer'){
      if(monstersEnabled&&side==='left')next.veiled=[];
      const H=B.faction.hammer,candidates=typ.flatMap((t,i)=>t>=0&&t!==3?[i]:[]),picked=[];
      while(picked.length<H.stones&&candidates.length){const k=candidates.splice(Math.floor(rng.next()*candidates.length),1)[0];if(Engine.makesLine(typ,k,3))continue;typ[k]=3;val[k]=H.value;picked.push(k);}
      events.push({kind:'transform',side,cells:picked,type:3,value:H.value});
      completeAction(next,side,c,rng,events,false,false);
    }
    if(id==='growth'){
      if(monstersEnabled&&side==='left')next.veiled=[];
      const G=B.faction.growth;let value=G.value;
      for(const [lvl,v] of Object.entries(G.valueFrom))if((f.level||1)>=Number(lvl))value=v;
      const near=[cell-6,cell+6,cell-1,cell+1].filter(k=>adjacent(cell,k)&&typ[k]>=0),picks=[cell];
      while(picks.length<G.stones&&near.length)picks.push(near.splice(Math.floor(rng.next()*near.length),1)[0]);
      for(const k of picks){typ[k]=2;val[k]=value;}
      events.push({kind:'transform',side,cells:picks,type:2,value});
      if(Engine.bonusMap(typ)){if(f.magic)f.magicCommitted=true;wave(next,side,c,events);}
      completeAction(next,side,c,rng,events,false,false);
    }
    next.rng=rng.snapshot();return {ok:true,state:next,events};
  }
  function useItem(state,{side,revision,key}={}){
    const reject=reason=>({ok:false,reason,state,events:[]});
    if(!state||state.version!==VERSION||state.ruleId!==ruleId)throw new TypeError('Unsupported battle state');
    if(state.result)return reject('battle-ended');
    if(revision!==state.revision)return reject('stale-revision');
    if(side!==state.turn)return reject('wrong-turn');
    if(!items)return reject('items-disabled');
    const next=copy(state),rng=restoreBattleRng(next.rng),c=combat(rng);
    const r=items.use(next.fighters[side],key,c);
    if(!r.ok)return reject(r.reason);
    next.revision++;next.rng=rng.snapshot();
    return {ok:true,state:next,events:[{kind:'item',side,key,effect:r.effect}]};
  }
  function legalMoves(state){return state.result?[]:Engine.legalMoves(state.board.typ.slice()).filter(m=>lockOK(state,m));}
  function options(state,side){
    const f=state.fighters[side],c=combat(restoreBattleRng(state.rng));
    const active=!state.result&&state.turn===side;
    const spells=SPELLS.filter(k=>(k==='strike'||!f.spells||f.spells.includes(k))&&(ignoreUnlocks||f.level>=(B.spellUnlock?.[k]||1))).map(spell=>{
      const cost=c.spellCost(f,spell),cancel=spell==='lightning'&&f.magic&&!f.magicCommitted;
      const ready=active&&(cancel||(!f.magic||['transmute','pierce'].includes(spell))&&c.preparedSpellAvailable(f,spell)&&TYPES.slice(0,3).every(k=>f.counts[k]>=cost)&&!(spell==='tide'&&f.tideUsed)&&!(spell==='heal'&&f.hp>=f.max));
      return {spell,cost:cancel?0:cost,ready:!!ready};
    });
    const ready=active&&f.charge>=B.faction.charge&&(!cfg||!f.qaUsed||f.faction==='lizard');
    let factionReady=ready;
    if(ready&&cfg){
      if(f.faction==='human')factionReady=!f.qaVow;
      if(f.faction==='dwarf')factionReady=!state.board.runes?.some(r=>r?.owner===side)&&state.board.typ.some((t,i)=>t===3&&!state.board.runes?.[i])&&Math.floor(state.fighters[other(side)].max*cfg.runeCap)>=1;
      if(f.faction==='elf'){const board=view(state.board);factionReady=false;outer:for(let i=0;i<30;i++)if(i%6!==5)for(const dir of [1,-1])if(Tactical.wind(board,i,dir)){factionReady=true;break outer;}}
    }
    return {spells,items:items?items.options(f).map(x=>({...x,ready:active&&x.ready})):[],effects:Object.values(f.psrEffects||{}).map(({kind,tier,clock,left})=>({kind,tier,clock,left})),chargeNeed:B.faction.charge,factionReady};
  }
  return Object.freeze({options,createBattle,swap:timed(swap,'swap'),cast:timed(cast,'cast'),factionAbility:timed(factionAbility,'faction'),useItem:timed(useItem,'item'),expireTurn,legalMoves,ruleId});
}
module.exports=Object.freeze({createBattleRules,VERSION,tideMana,tideYield,tideCollector});
