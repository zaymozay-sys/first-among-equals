'use strict';
// Guardian stones are separate from the four types of board stones.
function createStones({tierRules:S_T}={}) {
  if(!S_T||typeof S_T.statMult!=='function')throw new TypeError('tierRules required');
  const num = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
  const COLORS = 10;
  const NAMES = [() => "Рубин", () => "Янтарь", () => "Цитрин", () => "Изумруд", () => "Бирюза", () => "Сапфир", () => "Аметист", () => "Розовый кварц", () => "Горный хрусталь", () => "Чёрный алмаз"];
  const HEX = ['#d9453b', '#e08a2c', '#e8cf3a', '#4fbf6b', '#35bfb3', '#4a86e0', '#8a5fe0', '#e07ab8', '#dfe8ee', '#2b2b36'];
  const valid = (c) => Number.isInteger(c) && c >= 1 && c <= COLORS;
  const name = (c) => (valid(c) ? NAMES[c - 1]() : '');
  const CUT_POWER = [1, 1, 2, 2, 3, 3, 4, 5, 6, 7];   // 2.0.7 (D2): ровный рост Силы огранки по цветам вместо рывка на 9–10
  const cutBonus = (c) => (valid(c) ? { power: CUT_POWER[c - 1] } : null);          // самоцвет несёт Силу — самую ценную характеристику
  const beltCap = (c) => (valid(c) ? Math.ceil(c / 2) : 0);
  const GEM_BONUS = [          // цвет → [характеристика, очки]: ~8 очков вещи (вес характеристики как в items.js), растут с цветом по statMult
    [['power', 8]], [['fury', 3]], [['initiative', 4]], [['health', 16]], [['ricochet', 3]], [['block', 4]], [['cunning', 3]], [['defense', 5]],
    [['power', 4], ['health', 8]], [['power', 3], ['defense', 2], ['initiative', 1]],
  ];
  const gemBonus = (c) => {
    if (!valid(c) || !S_T) return null;
    const out = {};
    for (const [k, pts] of GEM_BONUS[c - 1]) out[k] = Math.max(1, Math.round(pts * S_T.statMult(k, c)));
    return out;
  };
  const MAX_HOLES = 2;
  function gemList(e) {
    if (!e) return [];
    if (Array.isArray(e.gems)) return e.gems;
    return e.hole ? [e.gem > 0 ? e.gem : 0] : [];
  }
  const maxHoles = (extra) => MAX_HOLES + (extra ? 1 : 0);

  for(const list of GEM_BONUS){for(const pair of list)Object.freeze(pair);Object.freeze(list);}
  for(const x of [GEM_BONUS,CUT_POWER,HEX,NAMES])Object.freeze(x);
  // Pure checked modifications; caller validates ownership and pays before committing.
  function drill(entry,extra=false){
    if(!entry||typeof entry!=='object')return {ok:false,reason:'invalid-entry'};
    const gems=gemList(entry);
    if(gems.length>=maxHoles(extra))return {ok:false,reason:'no-socket'};
    return {ok:true,entry:withGems(entry,[...gems,0])};
  }
  function withGems(entry,gems){const next={...entry,gems};delete next.hole;delete next.gem;return next;}
  function inlay(entry,slot,color,extra=false){
    if(!entry||typeof entry!=='object'||!valid(color))return {ok:false,reason:'invalid-input'};
    const gems=gemList(entry).slice();
    if(!Number.isInteger(slot)||slot<0||slot>=gems.length||slot>=maxHoles(extra))return {ok:false,reason:'invalid-slot'};
    if(gems[slot]!==0)return {ok:false,reason:'occupied'};
    gems[slot]=color;return {ok:true,entry:withGems(entry,gems)};
  }
  function extract(entry,slot,extra=false){
    if(!entry||typeof entry!=='object')return {ok:false,reason:'invalid-entry'};
    const gems=gemList(entry).slice();
    if(!Number.isInteger(slot)||slot<0||slot>=gems.length||slot>=maxHoles(extra)||!valid(gems[slot]))return {ok:false,reason:'empty-or-invalid'};
    const color=gems[slot];gems[slot]=0;return {ok:true,color,entry:withGems(entry,gems)};
  }
  return Object.freeze({COLORS,HEX,name,valid,cutBonus,beltCap,GEM_BONUS,gemBonus,MAX_HOLES,maxHoles,gemList,drill,inlay,extract});
}
module.exports=Object.freeze({createStones});
