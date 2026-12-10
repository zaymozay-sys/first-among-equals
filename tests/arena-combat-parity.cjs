'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {createCombat} = require('../vendor/game-core/src/combat.cjs');
const {createDevelopmentRules} = require('../src/development-rules.cjs');
const {createArenaCombatRules} = require('../src/arena-combat-rules.cjs');

if (!process.argv[2]) throw new Error('Pass the pinned HM checkout path');
const hmPath = file=>path.resolve(process.argv[2],'js',file);
const hm = require(hmPath('combat.js'));
const hmElixirs = require(hmPath('elixirs.js'));
const coreElixirs = require('../vendor/game-core/src/elixirs.cjs').createElixirs();
const {RULES} = require('../src/match-rewards.cjs');
let dosageChecks = 0;
for (let tier=1;tier<=10;tier++) {
  for (const kind of Object.keys(RULES)) {
    if (!Object.hasOwn(hmElixirs.KINDS,kind)) continue;
    assert.equal(coreElixirs.bonus(tier,kind),hmElixirs.bonus(tier,kind),kind+' at '+tier);
    dosageChecks++;
  }
  for (const amount of ['heal','stonesGain','swapAmount']) assert.equal(coreElixirs[amount](tier),hmElixirs[amount](tier));
}
const hmBalance = require(hmPath('balance.js'));
const moduleContext = {module:{exports:{}},_t:s=>s};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../dev/legacy/wip-balance-293.cjs'),'utf8'),moduleContext);
const balance = structuredClone(moduleContext.module.exports);
const combat = createCombat({balance,random:()=>0.99});
const D = createDevelopmentRules();
const arena = createArenaCombatRules(D.pvp);
const spells = ['lightning','fire','square','transmute','heal','pierce','strike','mirror','tide','sacrifice','temper','fury','chaos'];
assert.deepEqual(balance.spellUnlock,hmBalance.spellUnlock);
let hitChecks = 0, costChecks = 0;
for (const level of [1,10,20,40,60,80,100]) {
  const base = D.hero({level});
  for (const spell of spells) {
    assert.equal(combat.spellCost(base,spell),hm.spellCost(base,spell),spell+' at '+level);
    costChecks++;
  }
  assert.equal(combat.strikeDamage(base),hm.strikeDamage(base));
  assert.equal(combat.rainHeal({...base,hp:base.max/2},14),hm.rainHeal({...base,hp:base.max/2},14));
  for (const roll of [0,0.12,0.31,0.77,0.99]) for (const defense of [0,15,60]) for (const raw of [true,false]) {
    const f = {...structuredClone(base),stats:{...base.stats,fury:28,venom:14,leech:18,leechPower:8}};
    const t = {...structuredClone(base),stats:{...base.stats,defense,block:30,ricochet:15},hp:base.max};
    const lf=structuredClone(f),rt=structuredClone(t);
    const expected=hm.hit(lf,rt,13,raw,()=>roll,1.2);
    assert.deepEqual(combat.hit(f,t,13,raw,()=>roll,1.2),expected);
    assert.deepEqual([f.hp,t.hp,t.poison],[lf.hp,rt.hp,rt.poison]);
    hitChecks++;
  }
}
const expectedBag = {'defense:10':2,'power:1':1,'stoneskin@1':1,'scrollvenom@1':1,'storm@1':1,'cunning:10':1,'health:10':1,'stones:1':2,'scroll':1};
const fighter = (faction='human') => ({...D.hero({level:100,faction}),bag:{...expectedBag},
  hp:18000,max:20000,counts:{ruby:100,sapphire:100,emerald:100,onyx:0}});
const start = (seed=2)=>arena.createBattle({left:fighter(),right:fighter(),seed,first:'left',nowMs:1000});
function command(state,method,args) { return arena[method](state,{...args,side:state.turn,revision:state.revision},state.clock.lastMs+1); }
const item = (state,key)=>command(state,'useItem',{key});
function skip(state) {
  for (const move of arena.legalMoves(state)) {
    const out = command(state,'swap',move);
    if (out.ok && out.state.turn!==state.turn) return out.state;
  }
  throw new Error('Fixture has no passing swap');
}
const first = start();
const applied = item(first,'defense:10');
assert.ok(applied.ok);
assert.equal(applied.state.fighters.left.elx.defense.left,3);
assert.equal(item(applied.state,'power:1').reason,'already-used-this-turn');
const cunning = item(first,'cunning:10').state;
assert.equal(cunning.fighters.left.stats.venom,first.fighters.left.stats.venom);
const health = item(first,'health:10').state;
assert.equal(health.fighters.left.hp-first.fighters.left.hp,hmElixirs.heal(10));
assert.equal(health.fighters.left.stats.leech,first.fighters.left.stats.leech);
const haste = item(first,'scroll').state;
const extra = command(haste,'swap',arena.legalMoves(haste)[0]);
assert.equal(extra.state.turn,'left');
assert.equal(extra.state.fighters.left.haste,false);
assert.equal(extra.state.fighters.left.psrUsed,false);
let state = skip(applied.state);
assert.equal(state.fighters.left.elx.defense.left,3);
state = skip(state);
assert.equal(state.fighters.left.elx.defense.left,2);
assert.equal(item(state,'stoneskin@1').reason,'effect-active');
assert.equal(item(state,'defense:10').reason,'effect-active');
state = skip(skip(state));
assert.equal(state.fighters.left.elx.defense.left,1);
state = skip(skip(state));
assert.equal(state.fighters.left.elx.defense,undefined);
assert.equal(state.fighters.left.stats.defense,first.fighters.left.stats.defense);
// A natural extra action retains one-turn effects until control passes.
state = item(start(),'power:1').state;
function bonusAction(state) {
  for (const move of arena.legalMoves(state)) {
    const out=command(state,'swap',move);
    if(out.ok && out.events.some(event=>event.kind==='extra')) return out;
  }
  throw new Error('Fixture has no extra action');
}
let swap = bonusAction(state);
assert.equal(swap.state.turn,'left');
assert.equal(swap.state.fighters.left.elx.power.left,1);
assert.ok(swap.state.fighters.left.elxPct>0);
assert.equal(skip(swap.state).fighters.left.elx.power,undefined);
assert.equal(swap.state.fighters.left.psrUsed,false);
state = item(start(),'storm@1').state;
swap = bonusAction(state);
assert.equal(swap.state.fighters.left.magic,true);
assert.ok(swap.state.fighters.left.stormMult>0);
assert.equal(skip(swap.state).fighters.left.magic,false);
assert.equal(skip(swap.state).fighters.left.stormMult,0);
state = item(start(),'scrollvenom@1').state;
assert.ok(state.fighters.left.stats.venom>first.fighters.left.stats.venom);
for (let i=0;i<3;i++) state=skip(skip(state));
assert.equal(state.fighters.left.stats.venom,first.fighters.left.stats.venom);
assert.equal(state.fighters.left.scrollVenom,false);

for (const spell of spells) {
  let accepted;
  for (let seed=1;seed<16&&!accepted;seed++) for (let cell=0;cell<36&&!accepted;cell++) {
    const s=start(seed);
    const out=command(s,'cast',{spell,cell,from:0,to:1});
    if (!out.ok) continue;
    accepted=out;
    assert.ok(out.events.some(e=>e.kind==='spell'&&e.spell===spell));
    assert.deepEqual(command(s,'cast',{spell,cell,from:0,to:1}),out);
  }
  assert.ok(accepted,'No valid scenario for '+spell);
}
console.log('Combat parity: '+costChecks+' HM spell costs, '+hitChecks+' damage cases, '+dosageChecks+' elixir bonuses; 13 deterministic spells and PSR effect clocks.');
