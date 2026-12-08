'use strict';
// Profile-independent assembly; never grants inventory, medals or talent points.
function createFighterRules({gear:Gear,runes:Runes,elixirs:Elixirs,progression:Hero,tierRules:Tiers,factions,talents}={}) {
  if(!Gear||!Runes||!Elixirs||!Hero||!Tiers||!factions||!talents)throw new TypeError('Missing fighter dependencies');
  const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
  const LIST=freeze(structuredClone(factions)),C=freeze(structuredClone(talents));
  if(!Number.isInteger(C.every)||C.every<1||!Number.isInteger(C.rankMax)||C.rankMax<1||!C.per)throw new TypeError('Invalid talent rules');
  function statsAt(id, tf = 1) {
    const f = Object.hasOwn(LIST,id) ? LIST[id] : null, out = {};
    if (!f) return f ? { ...f.stats } : {};
    const T = { health: Tiers.GROWTH, power: Tiers.POWER_ABS, defense: Tiers.ARMOR_ABS };
    for (const [k, v] of Object.entries(f.stats)) out[k] = Math.round(v * Tiers.at(T[k] || Tiers.PCT_MULT, tf));
    return out;
  }

  const TREE = [
    { id: 'attack', name: "Атака", list: ['power', 'fury', 'cunning'] },
    { id: 'defence', name: "Защита", list: ['health', 'defense', 'block'] },
    { id: 'agility', name: "Ловкость", list: ['initiative', 'ricochet'] },
  ];
  const NAMES = { power: "Сила", fury: "Ярость", cunning: "Хитрость", health: "Здоровье", defense: "Броня", block: "Блок", initiative: "Проворство", ricochet: "Рикошет" };
  const IDS = TREE.flatMap((b) => b.list);
  const pointsFor = (level) => Math.floor(Math.max(0, level) / C.every);
  const ranks = (t) => (t && typeof t === 'object' ? t : {});
  const spent = (t) => IDS.reduce((s, id) => s + (ranks(t)[id] || 0), 0);
  const left = (t, level) => Math.max(0, pointsFor(level) - spent(t));
  // Приводит сохранённое к допустимому виду: только известные таланты, ступени в пределах, очков не больше, чем положено.
  function clean(t, level) {
    const out = {};
    let room = pointsFor(level);
    for (const id of IDS) {
      const r = Math.max(0, Math.min(C.rankMax, Math.floor(Number(ranks(t)[id]) || 0), room));
      if (r > 0) { out[id] = r; room -= r; }
    }
    return out;
  }
  const canAdd = (t, level, id) => IDS.includes(id) && (ranks(t)[id] || 0) < C.rankMax && left(t, level) > 0;
  function add(t, level, id) { if (!canAdd(t, level, id)) return t; return { ...ranks(t), [id]: (ranks(t)[id] || 0) + 1 }; }
  const bonus = (t) => { const s = {}; for (const id of IDS) if (ranks(t)[id]) s[id] = ranks(t)[id] * C.per[id]; return s; };

  for(const branch of TREE){Object.freeze(branch.list);Object.freeze(branch);}
  Object.freeze(TREE);Object.freeze(IDS);Object.freeze(NAMES);
  // Use only ranks permitted by the level for the new assembly path.
  const talentBonus=(t,level)=>bonus(clean(t,level));
function tempBonus(f) {
  if (f.tempVenom) f.stats.venom = (f.stats.venom || 0) + f.tempVenom;
  if (f.tempLeech) f.stats.leech = (f.stats.leech || 0) + f.tempLeech;
  if (f.tempLeechP) f.stats.leechPower = (f.stats.leechPower || 0) + f.tempLeechP;
}
function recalcStats(f,{side='left',pet=false,card=false,challenge=false,level=f.level||1,profileBonus={},stoneBlessPct=0}={}) {
  if (pet && side === 'left') return;               // боец питомца уже посчитан (Pets.petFighter)
  if (side === 'left' && card) {             // равные условия: как у тени по карточке
    f.stats = Gear.combine(Gear.combine(Gear.stats(f.gear), f.innate || {}), Runes.bonusForGear(f.gear));   // руны и огранка — как у тени
    if (f.tempDef) f.stats.defense = (f.stats.defense || 0) + f.tempDef;
    tempBonus(f);
    f.max = f.base + f.stats.health + (f.tempMax || 0); f.hp = Math.min(f.hp, f.max); f.weaponPerk = Gear.weaponPerk(f.gear);
    return;
  }
  if (side === 'left' && challenge) {           // 1.5.4: Испытание дня — одинаковый для всех герой без вещей и бонусов
    f.stats = Gear.combine(Gear.stats(Gear.emptyLoadout()), {});
    f.max = f.base + f.stats.health; f.hp = Math.min(f.hp, f.max); f.weaponPerk = null;
    return;
  }
  f.stats = Gear.combine(side === 'left' ? Gear.statsFor(f.gear, level) : Gear.stats(f.gear), f.innate || {});   // предметы + врождённые способности
  if (side === 'right' && f.shadowHero) f.stats = Gear.combine(f.stats, Runes.bonusForGear(f.gear));   // тень живого игрока: его руны и огранка
  if (side === 'left') {
    f.stats = Gear.combine(f.stats, profileBonus);
    f.stats = Gear.combine(f.stats, Elixirs.bonusStats(f.elx));   // 1.6.0: эликсиры, выпитые в этом бою
    f.elxPct = Elixirs.activePct(f.elx);                          // 2.0.4: эликсир силы — % к суммарной Силе (Combat.power)
    f.stats = Gear.combine(f.stats, Runes.bonusForGear(f.gear));   // + руны, вставленные в снаряжение (js/runes.js)

  }
  if (side === 'right') { f.stats = Gear.combine(f.stats, Elixirs.bonusStats(f.elx || {})); f.elxPct = Elixirs.activePct(f.elx || {}); }   // 2.0.4: трофейные эликсиры существа
  if (f.tempDef) f.stats.defense = (f.stats.defense || 0) + f.tempDef;   // Каменная кожа держится весь бой
  tempBonus(f);
  f.max = f.base + f.stats.health;
  if (side === 'left' && f.bless === 'stone') f.max = Math.round(f.max * (1 + stoneBlessPct / 100));   // 1.5.4: алтарь
  if (f.elx && f.elx.road && f.elx.road.left > 0) f.max = Math.round(f.max * (1 + Elixirs.ROAD_HP));   // 2.0.7: «Тоник дороги»
  if (f.tempMax) f.max += f.tempMax;                                      // Настой стойкости
  f.hp = Math.min(f.hp, f.max);
  f.weaponPerk = Gear.weaponPerk(f.gear);                       // приём особого оружия (арбалет, утренняя звезда)
}


  function applyLevel(f,level){
    if(!Number.isInteger(level)||level<1||level>Hero.MAX_LEVEL)throw new RangeError('Invalid hero level');
    f.level=level;f.dmg=Hero.dmgMult(level);if(!f.hpEdited)f.base=Hero.baseHp(level);
  }
  // Construct the initial numeric state; no network, UI, map, or developer boost.
  function createHero({level,faction,gear,medalBonus={},talentRanks={},elx={},stoneBlessPct=0,bless=null}={}){
    if(!Object.hasOwn(LIST,faction)||!gear||typeof gear!=='object')throw new TypeError('Invalid hero configuration');
    const f={hp:0,base:0,level,faction,gear:structuredClone(gear),innate:statsAt(faction,Hero.tierFloat(level)),elx:structuredClone(elx),bless,buffs:[],counts:{sapphire:0,ruby:0,emerald:0,onyx:0},haste:false,magic:false,charged:false,revived:false,turnNo:0};
    applyLevel(f,level);
    // The adapter provides medals only, talents are bounded and added here.
    const profileBonus={...medalBonus};
    for(const [k,v] of Object.entries(talentBonus(talentRanks,level)))profileBonus[k]=(profileBonus[k]||0)+v;
    recalcStats(f,{level,profileBonus,stoneBlessPct});f.hp=f.max;
    return f;
  }
  return Object.freeze({statsAt,talents:Object.freeze({TREE,IDS,pointsFor,spent,left,clean,canAdd,add,bonus,talentBonus}),recalcStats,applyLevel,createHero});
}
module.exports=Object.freeze({createFighterRules});
