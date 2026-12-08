'use strict';
// Numeric rune rules; ownership and payment belong to the calling game.
function createRunes({gear:G,tierRules:T,stones:Stones,slots}={}) {
  if(!G||!T||!Stones||!Array.isArray(slots))throw new TypeError('Missing rune dependencies');
  const SLOTS=Object.freeze([...slots]);
  // Каталог рун: по одной-две на характеристику. value подобран по образцу вещей 1-го уровня (items.js)
  // так, чтобы руна была заметным, но не решающим бонусом — примерно треть среднего вклада одной вещи.
  const CATALOG = {
    'rune-might':    { name: "Руна мощи",       stat: 'power',      value: 2,  color: '#e0605a', desc: "+2 Сила (только в оружие)" },
    'rune-might2':   { name: "Двойная руна мощи", stat: 'power',    value: 4,  color: '#ff8a3c', twin: 'rune-might', desc: "+4 Сила (только в двуручное оружие)" },
    'rune-vitality': { name: "Руна жизни",      stat: 'health',     value: 8,  color: '#5fc98a', desc: "+8 Здоровье" },
    'rune-ward':     { name: "Руна оберега",    stat: 'defense',    value: 2,  color: '#6aa8e8', desc: "+2% Броня" },
    'rune-insight':  { name: "Руна меткости",   stat: 'power',      value: 2,  color: '#b58cff', desc: "+2 Сила" },
    'rune-haste':    { name: "Руна спешки",     stat: 'initiative', value: 3,  color: '#f4dc3f', desc: "+3% Проворство" },
    'rune-thorn':    { name: "Руна шипа",       stat: 'ricochet',   value: 2,  color: '#c9573c', desc: "+2% Рикошет" },
    'rune-bulwark':  { name: "Руна стены",      stat: 'block',      value: 2,  color: '#a9adb8', desc: "+2% Блок" },
    'rune-fury':     { name: "Руна ярости",     stat: 'fury',       value: 4,  color: '#d08a3a', desc: "+4% Ярость" },
  };
  const ORDER = Object.keys(CATALOG);
  // 2.0.8: двойная руна не продаётся и не выпадает — её сплавляет Журавль из двух рун мощи (SHOP — то, что можно купить)
  const SHOP = ORDER.filter((id) => !CATALOG[id].twin);

  // Гнёзда вещи: 2 — с постройкой «Мастерской художника» (Журавль-художник) второе гнездо открылось для
  // всех вещей (было 1, пока руны продавались как временная затычка в Лавке — см. js/hexmap.js: artistWorkshop).
  // 2.0.5: цвета 1–2 — без гнёзд, 3–5 — одно, с 6-го — два (плоские +2 Силы на первых цветах сильнее самой вещи)
  // третье гнездо вещи — не руна, а самоцвет (пробойник, см. stones.js: entry.hole)
  function socketsFor(item) { const t = (item && item.tier) || 1; return t >= 6 ? 2 : t >= 3 ? 1 : 0; }

  // entry — экземпляр вещи игрока { uid, id, tier, runes? } (см. items.js). runes — массив id рун по
  // гнёздам (индекс = номер гнезда), мутируется тем же способом, каким Кузница мутирует entry.tier
  // (см. screens.js: doUpgrade). Старое поле entry.rune (единственное гнездо, до Мастерской) читается
  // как миграция для уже сохранённых вещей и заменяется на runes при первой вставке/извлечении.
  function migrate(entry) {
    if (!Array.isArray(entry.runes)) entry.runes = entry.rune ? [entry.rune] : [];
    if ('rune' in entry) delete entry.rune;
    return entry.runes;
  }
  // 2.0.8: Сила — главный ресурс, поэтому руна мощи вставляется только в оружие (одноручное и двуручное).
  // Обычная руна мощи — только в одноручное, двойная (вдвое сильнее) — только в двуручное: Сила рун у двуручного равна двум одноручным.
  const ONLY = { 'rune-might': ['weapon1'], 'rune-might2': ['weapon2'] };
  function allows(entry, runeId) {
    const need = Object.hasOwn(ONLY,runeId) ? ONLY[runeId] : null;
    if (!need) return true;
    const it = entry && G.item ? G.item(entry) : null;
    return !!it && need.includes(it.type);
  }
  // slot не указан — вставка идёт в первое свободное гнездо (а если оба заняты — в 0-е, как раньше
  // повторная вставка без выбора гнезда просто заменяла руну).
  function insert(entry, runeId, slot, rank) {
    if (!entry || typeof entry !== 'object' || !G.item(entry) || !Object.hasOwn(CATALOG,runeId) || !allows(entry, runeId)) return false;
    if (slot !== undefined && (!Number.isInteger(slot) || slot < 0 || slot >= socketsFor(entry))) return false;
    if (!socketsFor(entry)) return false;
    const runes = migrate(entry);
    const sockets = socketsFor(entry);
    let idx = slot;
    if (idx === undefined) {
      idx = 0;
      while (idx < sockets && runes[idx]) idx++;
      if (idx >= sockets) idx = 0;
    }
    if (idx < 0 || idx >= sockets) return false;
    runes[idx] = runeId;
    entry.rr = Array.isArray(entry.rr) ? entry.rr : []; entry.rr[idx] = clampRank(rank);
    return true;
  }
  function upgrade(entry, slot, rank) { if (!entry || typeof entry !== 'object' || !Number.isInteger(slot) || slot < 0 || slot >= socketsFor(entry)) return false; const runes = migrate(entry); if (!runes || !runes[slot]) return false; entry.rr = Array.isArray(entry.rr) ? entry.rr : []; entry.rr[slot] = clampRank(rank); return true; }
  function remove(entry, slot = 0) {
    if (!entry || typeof entry !== 'object' || !Number.isInteger(slot) || slot < 0 || slot >= socketsFor(entry)) return false;
    const runes = migrate(entry);
    const had = !!runes[slot];
    if (had) { runes[slot] = undefined; if (entry.rr) entry.rr[slot] = undefined; }
    return had;
  }

  // Прибавка от рун одной вещи по всем её гнёздам (или пустой объект).
  // 2.0.7: сила руны зависит от её ранга, а не от цвета вещи. Ранг = цвет героя в тот день, когда Журавль нарисовал руну
  // (entry.rr[слот]); обновить руну до нового ранга можно у Журавля за монеты. Ранг 1 — прежние значения.
  const clampRank = (r) => Math.max(1, Math.min(10, Math.round(Number(r) || 1)));
  function valueAt(r, rank) {
    if (r.twin) return 2 * valueAt(CATALOG[r.twin], rank);
    const k = clampRank(rank);
    if (r.stat === 'defense') return Math.max(1, Math.round(r.value * 0.045 * T.HERO_DMG[k - 1]));
    // 2.0.8: здоровье от рун растёт медленнее (степень 0,35 вместо 0,5): на цветах 3–9 руна жизни слабее примерно на четверть
    return Math.max(r.value, Math.round(r.value * Math.pow(T.statMult(r.stat, k) / T.statMult(r.stat, 1), r.stat === 'health' ? 0.35 : 0.5)));
  }
  const valueOf = (id, rank) => (Object.hasOwn(CATALOG,id) ? valueAt(CATALOG[id], rank) : 0);
  const improves = (id, from, to) => clampRank(to) > clampRank(from) && valueOf(id, to) > valueOf(id, from);
  const rankOf = (entry, slot) => clampRank(entry && entry.rr && entry.rr[slot]);
  function statsOf(entry) {
    const s = G.blankStats();
    const runes = entry && (Array.isArray(entry.runes) ? entry.runes : (entry.rune ? [entry.rune] : null));
    if (runes) for (const [idx, id] of runes.slice(0, socketsFor(entry)).entries()) { const r = id && Object.hasOwn(CATALOG,id) && CATALOG[id]; if (r && allows(entry, id)) s[r.stat] += valueAt(r, entry && entry.rr && entry.rr[idx]); }   // 2.0.7: Броня руны — плоская, растёт с цветом вещи
    return s;
  }

  // Суммарная прибавка от рун во всех ячейках надетого снаряжения (см. recalcStats в game.js).
  // gear — «ячейка → экземпляр», как возвращает Profile.gear() (с сохранённым полем runes).
  function bonusForGear(gear) {
    let s = G.blankStats();
    for (const slot of SLOTS) {
      s = G.combine(s, statsOf(gear[slot]));
      const it = gear[slot];
      if (it && Stones) for (const c of Stones.gemList(it)) { const b = c > 0 && Stones.gemBonus(c); if (b) s = G.combine(s, { ...G.blankStats(), ...b }); }   // 2.0.7: самоцветы в гнёздах
      if (it && it.cut > 0 && slot !== 'belt' && Stones) { const b = Stones.cutBonus(it.cut); if (b) s = G.combine(s, { ...G.blankStats(), ...b }); }   // 1.8.9: огранка
    }
    return s;
  }


  for(const x of Object.values(CATALOG))Object.freeze(x);
  Object.freeze(CATALOG);Object.freeze(ORDER);Object.freeze(SHOP);
  return Object.freeze({CATALOG,ORDER,SHOP,valueOf,improves,rankOf,clampRank,upgrade,socketsFor,allows,insert,remove,statsOf,bonusForGear});
}
module.exports=Object.freeze({createRunes});
