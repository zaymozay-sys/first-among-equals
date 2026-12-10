'use strict';

const {RULES} = require('./match-rewards.cjs');
const {createElixirs} = require('../vendor/game-core/src/elixirs.cjs');
const elixirs = createElixirs({duration:'one-turn'});
const caps = {initiative:50,ricochet:40,block:50,fury:35,cunning:30,venom:30,leech:50,leechPower:30};
const scrollStats = {stoneskin:{defense:['armor','tempDef']},scrollvenom:{venom:['venom','tempVenom']},
  scrollregen:{leech:['leech','tempLeech'],leechPower:['leechPower','tempLeechP']}};
const reject = (state,reason) => ({ok:false,reason,state,events:[]});

function rebuildElixirStats(fighter) {
  for (const [stat,delta] of Object.entries(fighter.elxDelta)) fighter.stats[stat] -= delta;
  fighter.elxDelta = {};
  for (const [stat,value] of Object.entries(elixirs.bonusStats(fighter.elx))) {
    const base = fighter.stats[stat] || 0;
    const delta = Math.max(0,Math.min(value,(caps[stat]??Infinity)-base));
    fighter.stats[stat] = base+delta;
    fighter.elxDelta[stat] = delta;
  }
  fighter.elxPct = elixirs.activePct(fighter.elx);
}

function tick(fighter,clock,retained=false) {
  let changed = false;
  for (const [kind,effect] of Object.entries(fighter.elx)) {
    if (RULES[kind]?.clock!==clock || (retained&&clock==='own'&&RULES[kind].turns===1)) continue;
    if (--effect.left>0) continue;
    delete fighter.elx[kind];
    changed = true;
  }
  if (changed) rebuildElixirStats(fighter);
  for (const [kind,effect] of Object.entries(fighter.psrScrolls||{})) {
    if (RULES[kind].clock!==clock || (retained&&clock==='own'&&RULES[kind].turns===1) || --effect.left>0) continue;
    for (const [stat,[value,temp]] of Object.entries(scrollStats[kind]||{})) {
      fighter.stats[stat] -= effect[value];
      fighter[temp] -= effect[value];
    }
    if (kind==='scrollvenom') fighter.scrollVenom=false;
    if (kind==='scrollregen') fighter.scrollRegen=false;
    if (kind==='storm') Object.assign(fighter,{magic:false,magicFree:false,magicPaid:0,stormMult:0,magicCommitted:false});
    delete fighter.psrScrolls[kind];
  }
}

function createArenaCombatRules(core) {
  function useItem(state,cmd,time) {
    const kind = typeof cmd.key==='string' ? cmd.key.split(/[:@]/)[0] : '';
    if (!Object.hasOwn(RULES,kind)) return reject(state,'unsupported-item');
    const fighter = state.fighters[cmd.side];
    if (!fighter || cmd.side!==state.turn || cmd.revision!==state.revision || state.result) return core.useItem(state,cmd,time);
    const active = [...Object.keys(fighter.elx),...Object.keys(fighter.psrScrolls||{})];
    if (fighter.psrUsed) return reject(state,'already-used-this-turn');
    if (active.some(key=>RULES[key]?.group===RULES[kind].group)) return reject(state,'effect-active');
    const out = core.useItem(state,cmd,time);
    if (!out.ok) return out;
    const next = out.state.fighters[cmd.side], item = out.events.find(e=>e.kind==='item');
    next.psrUsed = true;
    if (next.elx[kind]) {
      next.elx[kind].left = RULES[kind].turns;
      item.effect.turns = RULES[kind].turns;
    }
    if (Object.hasOwn(scrollStats,kind) || kind==='storm') {
      (next.psrScrolls ||= {})[kind] = {...item.effect,left:RULES[kind].turns};
    }
    // The original PSR client disables permanent high-tier side effects.
    if (item.effect.sideEffect) {
      for (const stat of ['venom','leech','leechPower']) next.stats[stat]-=item.effect.sideEffect[stat]||0;
      delete item.effect.sideEffect;
    }
    return out;
  }

  const action = method => (state,cmd,time) => {
    const actor = state.turn, target = actor==='left'?'right':'left';
    const input = structuredClone(state);
    const before = state.fighters[actor];
    // The core ticks the actor's elixirs only on passing. Keep the overlay alive
    // through that tick, then apply the PSR clock from the action events.
    for (const effect of Object.values(input.fighters[actor].elx)) effect.left++;
    const out = core[method](input,cmd,time);
    if (!out.ok) return {...out,state};
    const next = out.state.fighters[actor], opponent = out.state.fighters[target];
    for (const [kind,effect] of Object.entries(next.elx)) effect.left=before.elx[kind].left;
    const completed = out.events.some(e=>e.kind==='turn' || e.kind==='extra');
    if (completed) {
      tick(next,'own',out.state.turn===actor);
      tick(opponent,'opponent');
      next.psrUsed = false;
      next.itemsUsed = {};
      for (const kind of Object.keys(next.elxCds)) next.elxCds[kind]=Math.max(0,next.elxCds[kind]-1);
      opponent.elxCds = {...state.fighters[target].elxCds};
    }
    return out;
  };
  return {...core,useItem,swap:action('swap'),cast:action('cast'),factionAbility:action('factionAbility'),expireTurn:action('expireTurn')};
}

module.exports = {createArenaCombatRules};
