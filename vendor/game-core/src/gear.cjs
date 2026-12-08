'use strict';
// Equipment rules; all catalog, rarity and scaling data supplied by the game.
function createGear({items, relics=[], sets, slots, caps, tierRules, progression, setWindows={}, durabilityEnabled=true, temperMax=5, temperStep=.04}={}) {
  if(!Array.isArray(items)||!Array.isArray(relics)||!sets||!Array.isArray(slots)||!caps||!tierRules||!progression)throw new TypeError('Missing gear configuration');
  const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
  const ITEMS=freeze(structuredClone(items)), RELICS=freeze(structuredClone(relics)), SETS=freeze(structuredClone(sets)), SLOTS=freeze([...slots]), CAPS=freeze(structuredClone(caps)),SET_WINDOWS=freeze(structuredClone(setWindows));
  const T=tierRules, clothBonus=progression.clothBonus, BY_ID=Object.fromEntries([...ITEMS,...RELICS].map(i=>[i.id,i]));
  if(new Set([...ITEMS,...RELICS].map(i=>i.id)).size!==ITEMS.length+RELICS.length)throw new TypeError('Duplicate item id');
  if(SLOTS.length!==new Set(SLOTS).size||!Number.isInteger(temperMax)||temperMax<0||!Number.isFinite(temperStep)||temperStep<0)throw new TypeError('Invalid gear configuration');
  const TEMPER_MAX=temperMax,TEMPER_STEP=temperStep,DUR_BASE=25,DUR_STEP=5;
  const emptyLoadout=()=>Object.fromEntries(SLOTS.map(s=>[s,null]));
  const entryKey=e=>typeof e==='string'?e:(e.uid||e.id);
  const windowMult = (id, top) => {
    const w = SET_WINDOWS[id]; if (!w) return 1;
    if (top < w[0]) return Math.max(0.7, 1 - 0.08 * (w[0] - top));
    if (top > w[1]) return Math.max(0.6, 1 - 0.12 * (top - w[1]));
    return 1;
  };
  const scaleStats = (stats, tier) => Object.fromEntries(Object.entries(stats)
    .map(([k, v]) => [k, v > 0 ? (k === 'power' ? Math.max(v >= 6 ? 1 : 0, Math.round(v * T.statMult(k, tier))) : Math.max(1, Math.round(v * T.statMult(k, tier)))) : v]));   // 2.0.5: Сила — целое число   // у каждой характеристики свой темп роста
  const temperStats = (stats, plus) => Object.fromEntries(Object.entries(stats).map(([k, v]) => {
    if (!(v > 0)) return [k, v];
    const add = Math.ceil(v * TEMPER_STEP * plus - 1e-9);                      // вверх: даже мелкие характеристики растут с первого шага
    return [k, v + add];
  }));

  const durMax = (tier) => DUR_BASE + DUR_STEP * T.clamp(tier || 1);
  function durOf(entry) {
    const e = typeof entry === 'string' ? { tier: 1 } : (entry || {});
    const max = durMax(e.tier);
    const cur = Number.isFinite(e.dur) ? Math.max(0, Math.min(max, Math.round(e.dur))) : max;
    return { cur, max };
  }

  // Combat projection only: no prices, gear-point cost or inventory operations.
  function item(entry) {
    if(!entry)return null;
    const e=typeof entry==='string'?{id:entry,tier:1}:entry;
    const base=Object.hasOwn(BY_ID,e.id)?BY_ID[e.id]:null;
    if(!base)return null;
    const tier=T.clamp(e.tier||1),plus=Math.max(0,Math.min(TEMPER_MAX,e.plus||0));
    let st=scaleStats(base.stats,tier);
    if(plus>0)st=temperStats(st,plus);
    const {cost:legacyCost,price:legacyPrice,...data}=base;
    return {...data,uid:e.uid||null,tier,plus,fit:!!e.fit&&tier>1,wt:e.fit&&tier>1?tier-1:tier,name:plus>0?`${base.name} +${plus}`:base.name,
      stats:st,cut:e.cut>0?e.cut|0:undefined,runes:Array.isArray(e.runes)?e.runes:(e.rune?[e.rune]:undefined),
      broken:durabilityEnabled&&durOf(e).cur<=0};
  }
  function fits(slot, type) {
    if (slot === 'main') return type === 'weapon1' || type === 'weapon2';
    if (slot === 'off') return type === 'weapon1' || type === 'shield';
    return type === slot;
  }


  // Stable reason codes, separate from localized UI. Explicit level/faction required at server boundary.
  function canEquip(gear,entry,slot,faction,level){
    const it=item(entry);
    if(!it)return {ok:false,reason:'unknown-item'};
    if(it.broken)return {ok:false,reason:'broken-item'};
    if(it.faction&&faction&&it.faction!==faction)return {ok:false,reason:'wrong-faction'};
    if(level&&!progression.canWear(it.wt,level))return {ok:false,reason:'level-too-low',requiredLevel:progression.itemLevel(it.wt)};
    if(!SLOTS.includes(slot)||!fits(slot,it.type))return {ok:false,reason:'wrong-slot'};
    const main=item(gear.main);
    if(slot==='off'&&main&&main.type==='weapon2')return {ok:false,reason:'two-handed'};
    for(const s of SLOTS)if(s!==slot&&gear[s]&&entryKey(gear[s])===entryKey(entry))return {ok:false,reason:'already-equipped'};
    return {ok:true};
  }
  function equip(gear, entry, slot) {
    const next = { ...gear, [slot]: entry };
    if (slot === 'main' && item(entry).type === 'weapon2') next.off = null;
    return next;
  }

  function unequip(gear, slot) { return { ...gear, [slot]: null }; }

  const weaponPerk = (gear) => {
    const main = item(gear.main), off = item(gear.off);
    return (main && main.perk) || (off && off.perk) || null;
  };

  const equipped = (gear) => SLOTS.map((s) => item(gear[s])).filter(Boolean);
  // Максимум одновременно носимых вещей, а не число вариантов в каталоге.
  function setMaxPieces(id) {
    const items = ITEMS.filter(i => i.set === id);
    const single = items.filter(i => i.type === 'weapon1').length;
    const shield = items.some(i => i.type === 'shield') ? 1 : 0;
    const twoHand = items.some(i => i.type === 'weapon2') ? 1 : 0;
    const other = new Set(items.filter(i => !['weapon1', 'weapon2', 'shield'].includes(i.type)).map(i => i.type)).size;
    return other + Math.max(twoHand, Math.min(2, single + shield));
  }

  // Сколько предметов каждого набора надето и какие бонусы действуют.
  function setProgress(gear) {
    const counts = {};
    for (const it of equipped(gear)) if (it.set) counts[it.set] = (counts[it.set] || 0) + 1;
    return Object.entries(counts).map(([id, count]) => {
      const set = SETS[id];
      const active = [], next = [];
      const top = Math.max(1, ...equipped(gear).filter((it) => it.set === id).map((it) => it.tier || 1)), m = windowMult(id, top);
      const scaled = (b) => { if (m === 1) return b; const o = {}; for (const k in b) o[k] = k === 'pet' ? b[k] : k === 'defense' ? b[k] * m : Math.max(1, Math.round(b[k] * m)); return o; };
      for (const [need, b] of Object.entries(set.bonuses)) (count >= Number(need) ? active : next).push({ need: Number(need), bonus: scaled(b) });
      const total = setMaxPieces(id);
      return { id, name: set.name, color: set.color, count, total, active, next };
    });
  }

  // 2.0.7: «Следопыт» (5 вещей) усиливает питомца: сумма бонусов pet активных комплектов
  const petBonus = (gear) => setProgress(gear).reduce((n, p) => n + p.active.reduce((m, a) => m + (a.bonus.pet || 0), 0), 0);

  const blankStats = () => ({ power: 0, health: 0, defense: 0, initiative: 0, ricochet: 0, block: 0, fury: 0, cunning: 0, venom: 0, leech: 0, leechPower: 0 });
  const capStats = (s) => { for (const k in CAPS) s[k] = Math.max(0, Math.min(CAPS[k], s[k])); return s; };

  // Итоговые характеристики: предметы + бонусы наборов.
  function stats(gear) {
    const s = blankStats();
    for (const it of equipped(gear)) for (const k in it.stats) s[k] += it.stats[k];
    for (const p of setProgress(gear)) {
      const top = Math.max(1, ...equipped(gear).filter((it) => it.set === p.id).map((it) => it.tier || 1));
      for (const a of p.active) for (const k in a.bonus) if (k !== 'pet') s[k] += k === 'defense' ? Math.max(1, Math.round(a.bonus[k] * T.ARMOR_UNIT[T.clamp(top) - 1])) : a.bonus[k];   // 2.0.7: Броня комплекта — плоская, растёт с цветом (Сила/ХП комплектов пока без масштаба — решит бюджет)
    }
    s.power = Math.round(s.power);   // 2.0.5: целая; раньше — с десятыми. Сила вещей — число к удару с десятыми (на первых цветах одна вещь даёт меньше единицы)
    return capStats(s);
  }

  // Характеристики вещей героя уровня L: подуровень внутри цвета даёт до +1% (Hero.clothBonus).
  function statsFor(gear, L) {
    const s = stats(gear), k = L ? clothBonus(L) : 0;
    if (k > 0) for (const key in s) s[key] = Math.round(s[key] * (1 + k));
    return capStats(s);
  }

  // Складывает характеристики (предметы + врождённые способности монстра).
  function combine(a, b) {
    const s = blankStats();
    for (const k in s) s[k] = (a[k] || 0) + (b[k] || 0);
    s.power = Math.round(s.power);
    return capStats(s);
  }


  // Checked convenience method; callers must still verify inventory ownership.
  function equipChecked(gear,entry,slot,faction,level){
    if(typeof faction!=='string'||!faction||!Number.isInteger(level)||level<1)throw new TypeError('faction and level required');
    const result=canEquip(gear,entry,slot,faction,level);
    return result.ok?{ok:true,gear:equip(gear,entry,slot)}:result;
  }
  return Object.freeze({emptyLoadout,entryKey,item,scaleStats,temperStats,windowMult,durOf,fits,canEquip,equipChecked,equip,unequip,weaponPerk,equipped,setMaxPieces,setProgress,petBonus,blankStats,stats,statsFor,combine});
}
module.exports=Object.freeze({createGear});
