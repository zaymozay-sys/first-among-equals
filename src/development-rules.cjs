'use strict';
// Development-only baseline data. No PSR economy or final balance is implied.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const core='../vendor/game-core/src/';
const {createTierRules,createProgression}=require(core+'progression.cjs');
const {createGear}=require(core+'gear.cjs'),{createStones}=require(core+'stones.cjs'),{createRunes}=require(core+'runes.cjs');
const {createElixirs}=require(core+'elixirs.cjs'),{createFighterRules}=require(core+'fighter.cjs');
const {createCombat}=require(core+'combat.cjs');
const {createBestiary}=require('./bestiary.cjs');
const {createBattleRules}=require(core+'battle.cjs'),{createProtocol}=require(core+'protocol.cjs');
function load(name,globals={}){
  const ctx={_t:s=>s,module:{exports:{}},...globals};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../dev/legacy','wip-'+name+'-293.cjs'),'utf8'),ctx,{filename:name,timeout:5000});
  return ctx.module.exports;
}
function createDevelopmentRules(){
  const Balance=load('balance'),Tiers=load('tiers'),Hero=load('hero',{Tiers,Balance}),Gear=load('items',{Tiers,Hero,Balance}),Factions=load('factions',{Tiers,Balance});
  const Bestiary=load('bestiary',{Tiers,Gear,Balance});
  const tierRules=createTierRules(),progression=createProgression({balance:Balance,tierRules});
  const gear=createGear({items:Gear.ITEMS,relics:Gear.RELICS,sets:Gear.SETS,slots:Gear.SLOTS,caps:Gear.CAPS,setWindows:Gear.SET_WINDOWS,tierRules,progression});
  const stones=createStones({tierRules}),runes=createRunes({gear,tierRules,stones,slots:Gear.SLOTS});
  const fighters=createFighterRules({gear,runes,elixirs:createElixirs({duration:'one-turn'}),progression,tierRules,factions:Factions.LIST,talents:Balance.talents});
  const common={balance:Balance,factions:Factions.LIST,spellsEnabled:true,factionsEnabled:true,itemsEnabled:true,elixirDuration:'one-turn',penaltiesEnabled:true,timerEnabled:true};
  const pve=createBattleRules({...common,monstersEnabled:true,ruleId:'psr-dev-pve-1'});
  const pvp=createBattleRules({...common,ruleId:'psr-dev-pvp-1'});
  function hero({level=1,faction='human',loadout=gear.emptyLoadout(),talentRanks={}}={}){
    const f=fighters.createHero({level,faction,gear:loadout,talentRanks});
    f.soloPreparation=true;f.counts={ruby:8,sapphire:8,emerald:8,onyx:0};
    const tier=progression.tierFor(level);
    f.bag={['health:'+tier]:1,['power:'+tier]:1,['stones:'+tier]:1};
    f.charge=0;return f;
  }
  const bestiary=createBestiary({Bestiary,Tiers,Gear,Balance,fighters,gear});
  const target=bestiary.target;
  const combat=createCombat({balance:Balance,random:()=>0});
  const magicOptions=f=>['lightning','fire','square','transmute','heal','pierce','strike','mirror','tide','sacrifice','temper','fury','chaos']
    .filter(spell=>f.level>=(Balance.spellUnlock[spell]||1)&&(!f.spells||spell==='strike'||f.spells.includes(spell)))
    .map(spell=>({spell,cost:combat.spellCost(f,spell)}));
  return Object.freeze({hero,target,bestiary,magicOptions,gear,runes,stones,progression,pve,pvp,pveProtocol:createProtocol(pve),pvpProtocol:createProtocol(pvp)});
}
module.exports=Object.freeze({createDevelopmentRules});
