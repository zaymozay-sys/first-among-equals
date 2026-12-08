'use strict';
function createTierRules({growth=[1,1.3,1.7,2.2,2.8,3.5,4.4,5.5,7,9],power=[1,1.15,1.3,1.45,1.6,1.75,1.9,2.05,2.2,2.35],heroDmg=[1.67,2.17,2.83,3.63,4.59,5.75,7.22,9.09,11.61,14.93],percent=[.35,.455,.56,.665,.77,.875,.98,1.085,1.19,1.295]}={}) {
  if(![growth,power,heroDmg,percent].every(a=>Array.isArray(a)&&a.length===10&&a.every(x=>Number.isFinite(x)&&x>0)))throw new TypeError('Ten positive tier values required');
  const GROWTH=Object.freeze([...growth]),POWER_MULT=Object.freeze([...power]),HERO_DMG=Object.freeze([...heroDmg]),PCT_MULT=Object.freeze([...percent]);
  const POWER_ABS=Object.freeze(POWER_MULT.map((m,i)=>Math.round(m*.045*HERO_DMG[i]*1000)/1000));
  const ARMOR_UNIT=Object.freeze(HERO_DMG.map(d=>.045*d));
  const ARMOR_ABS=Object.freeze(PCT_MULT.map((m,i)=>Math.round(m*ARMOR_UNIT[i]*1000)/1000));
  const MAX=10,clamp=t=>Math.max(1,Math.min(MAX,Math.round(t)||1));
  function at(table, t) {
    if (t <= 1) return table[0];
    const i = Math.floor(t) - 1, f = t - Math.floor(t);
    if (i >= table.length - 1) {
      const r = table[table.length - 1] / table[table.length - 2];
      return table[table.length - 1] * Math.pow(r, t - table.length);
    }
    return table[i] * Math.pow(table[i + 1] / table[i], f);
  }

  const STAT_TABLE={health:GROWTH,power:POWER_ABS,defense:ARMOR_ABS,block:PCT_MULT,ricochet:PCT_MULT,initiative:PCT_MULT,fury:PCT_MULT,cunning:PCT_MULT,venom:PCT_MULT,leech:PCT_MULT,leechPower:PCT_MULT};
  const statMult=(stat,tier)=>(STAT_TABLE[stat]||POWER_MULT)[clamp(tier)-1];
  return Object.freeze({MAX,clamp,at,statMult,GROWTH,POWER_MULT,HERO_DMG,PCT_MULT,POWER_ABS,ARMOR_UNIT,ARMOR_ABS});
}
function createProgression({balance,tierRules=createTierRules()}={}) {
  if(!balance||!balance.hero||!balance.damage)throw new TypeError('Missing progression balance');
  const H_B=structuredClone(balance),H_T=tierRules,C=H_B.hero,MAX_LEVEL=C.maxLevel;
  if(!Number.isInteger(MAX_LEVEL)||MAX_LEVEL<1||!Number.isInteger(C.levelsPerTier)||C.levelsPerTier<1)throw new TypeError('Invalid level configuration');
  const clampL = (L) => Math.max(1, Math.min(MAX_LEVEL, Math.floor(L) || 1));

  // «Дробный цвет» уровня: 1-й уровень — 1.0 (Красный), 6-й — 2.0 (Оранжевый), 50-й — 10.8.
  const tierFloat = (L) => 1 + (clampL(L) - 1) / C.levelsPerTier;
  // Цвет, с существами которого герой этого уровня сражается на равных.
  const tierFor = (L) => Math.min(H_T.MAX, Math.floor(tierFloat(L)));
  const growth = (L) => H_T.at(H_T.GROWTH, tierFloat(L));

  const baseHp = (L) => Math.round(C.baseHp * growth(L));
  // 2.0.7 (D2): Сила уровня — кусочно-линейно: 2,5 на 1-м уровне, +0,4 за уровень до 30-го, +0,8 на 31–60, дальше +1,5 (100-й даёт ≈98; нет излома на стыке цветов 5–6).
  // dmgMult — тот же рост в виде множителя (его читает Combat.levelPower, он же масштабирует усиления боя).
  const levelPower = (L) => Math.round(2.5 + 0.4 * (Math.min(L, 30) - 1) + 0.8 * (Math.min(Math.max(L, 30), 60) - 30) + 1.5 * Math.max(0, L - 60));   // 2.0.5: целое
  const dmgMult = (L) => Math.round((1 + levelPower(L) / (3 * H_B.damage.stone * (H_B.damage.levelMul || 1))) * 100) / 100;

  const clothBonus = (L) => 0.01 * (tierFloat(L) % 1);
  const itemLevel = (tier) => (H_T.clamp(tier) - 1) * C.levelsPerTier + 1;
  const canWear = (tier, L) => clampL(L) >= itemLevel(tier);

  return Object.freeze({MAX_LEVEL,tierFloat,tierFor,growth,baseHp,levelPower,dmgMult,clothBonus,itemLevel,canWear});
}
module.exports=Object.freeze({createTierRules,createProgression});
