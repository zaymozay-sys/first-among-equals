'use strict';
// Catalogue adapter for the unreleased PSR prototype. The historical baseline
// is read-only; the PSR unlock, reward and difficulty policy is separate.
const {createBattleRng}=require('../vendor/game-core/src/rng.cjs');
const {createCombat}=require('../vendor/game-core/src/combat.cjs');
const source=require('../dev/bestiary-source.json');
function createBestiary({Bestiary,Tiers,Gear,Balance,fighters,gear}){
  const has=id=>typeof id==='string'&&Object.hasOwn(Bestiary.MONSTERS,id);
  function validate(id,level){if(!has(id))throw new RangeError('Unknown monster');if(!Number.isInteger(level)||level<1||level>100)throw new RangeError('Monster level must be 1–100');}
  function species(id){
    if(!has(id))throw new RangeError('Unknown monster');
    const m=Bestiary.MONSTERS[id],ability=Bestiary.ABILITIES[m.ability];
    return {id,name:m.name,family:m.family,description:m.desc,ability:{id:m.ability,name:ability.name,description:ability.desc},legacyUnlock:m.unlock,swarmSizes:m.swarm?[...m.swarm.sizes]:[1],scorpionColor:m.scorp||null,hasEquipment:m.gear>0,portrait:source.portraits[id]?{...source.portraits[id]}:null};
  }
  function list({family}={}){
    if(family!==undefined&&typeof family!=='string')throw new TypeError('Invalid family');
    return Array.from(Bestiary.ORDER,species).filter(m=>family===undefined||m.family===family);
  }
  function preview(id,level,swarmSize=1){
    validate(id,level);const m=species(id);
    if(!m.swarmSizes.includes(swarmSize))throw new RangeError('Unsupported swarm size');
    const s=Bestiary.scaledAt(id,level,swarmSize),tier=Tiers.tierOfLevel(level),color=Tiers.LIST[tier-1];
    return {...m,level,tier,color:{name:color.name,hex:color.color},swarmSize,baseHp:s.hp,damage:s.dmg,stats:structuredClone(s.stats),ai:s.ai};
  }
  function target({id='rat',level=1,seed=1,swarmSize}={}){
    validate(id,level);
    const rng=createBattleRng(seed),m=Bestiary.MONSTERS[id];
    const size=swarmSize===undefined?Bestiary.rollSwarmSize(id,rng.next):swarmSize;
    const meta=preview(id,level,size),sc=Bestiary.scaledAt(id,level,size);
    // Dragon equipment uses the historical budget internally, not a displayed
    // gear score. Canonicalize generated IDs because legacy IDs contain time.
    let loadout=gear.emptyLoadout();
    if(sc.gearBudget){
      const original=Gear.randomLoadout(sc.gearBudget,rng.next,meta.tier);
      loadout=Object.fromEntries(Object.entries(original).map(([slot,e])=>[slot,e?{...e,uid:'monster-'+id+'-'+slot}:null]));
    }
    const f={monsterId:id,name:meta.name+(m.swarm?' ×'+size:''),monsterLevel:level,tier:meta.tier,swarmSize:size,level:sc.ai,base:sc.hp,hp:sc.hp,dmg:sc.dmg,innate:structuredClone(sc.stats),gear:loadout,ability:m.ability==='vampire'?null:m.ability,speciesAbility:m.ability,faction:null,stoneMode:true,soloPreparation:false,counts:{sapphire:0,ruby:0,emerald:0,onyx:0},buffs:[],bag:{},charge:0,turnNo:0,spores:0,clonesMade:0,elx:{}};
    // Vampire is passive leech in the original catalogue, not a turn action.
    fighters.recalcStats(f,{side:'right',level:sc.ai});f.hp=f.max;
    const combat=createCombat({balance:Balance,random:rng.next});combat.startStones(f);
    return f;
  }
  return Object.freeze({list,species,preview,target});
}
module.exports=Object.freeze({createBestiary});
