'use strict';
// Apply approved Tide wording and behavior only after historical pinned-client tests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dist=path.resolve(process.argv[2]);
const description="Преобразует камни одного цвета в другой, кроме обсидиана. Преобразованные камни участвуют в комбинациях, но не пополняют запас маны. Каскады заклинания не приносят эликсиров и свитков.";
const translation="Transforms stones of one colour into another, except obsidian. Transformed stones participate in combinations but do not replenish mana. The spell's cascades do not grant elixirs or scrolls.";
function once(s,from,to){assert.equal(s.split(from).length,2,'Expected exactly one: '+from);return s.replace(from,to);}
const gamePath=path.join(dist,'js/game.js');
let s=fs.readFileSync(gamePath,'utf8');
s=once(s,'Выберите, какой цвет перекрасить и в какой. Все его камни меняют цвет; обсидиан не участвует. Ход тратится, каскады действуют как обычно.',description);
s=once(s,'Один случайный цвет на поле, кроме обсидиана, целиком перекрашивается в другой случайный цвет.',description);
s=s.replaceAll('Прилив: на поле нет камней, которые можно перекрасить','Прилив: на поле нет камней, которые можно преобразовать');
const start=s.indexOf('async function castTide('),end=s.indexOf('async function castTemper(',start);
assert(start>=0&&end>start);
let cast=s.slice(start,end);
cast=once(cast,'const changed = [];','const changed = [], transformed = new WeakSet();');
cast=once(cast,"grid[r][c].el.classList.add('arrive');","transformed.add(grid[r][c]);\n    grid[r][c].el.classList.add('arrive');");
cast=once(cast,'return afterSpell(side, true, 1, Combat.tideCollector());','const collect = Combat.tideCollector();\n  return afterSpell(side, true, 1, (types, values, bonuses, onyx, wisp) => collect(types, values, Array.from(bonuses, (b,i) => transformed.has(grid[Math.floor(i / N)][i % N]) ? 0 : b), onyx, wisp));');
s=s.slice(0,start)+cast+s.slice(end);
s=once(s,'if (!PSRDev && PSRProgressBattle && host.main && !PET && side === \'left\') {\n      const loot=PSRConsumables.drops','if (!collectTide && !PSRDev && PSRProgressBattle && host.main && !PET && side === \'left\') {\n      const loot=PSRConsumables.drops');
s=once(s,'if (tile.type === home) charge += amount;','if (tile.type === home) charge += amount;'); // assert pinned charge uses actual credited mana
new Function(s);fs.writeFileSync(gamePath,s);
const enPath=path.join(dist,'js/en.js');
let en=fs.readFileSync(enPath,'utf8');
en=once(en,'"Прилив": "Tide",','"Прилив": "Tide",\n  '+JSON.stringify(description)+': '+JSON.stringify(translation)+',\n  "Прилив: на поле нет камней, которые можно преобразовать": "Tide: no stones on the board can be transformed",');
new Function(en);fs.writeFileSync(enPath,en);
const index=path.join(dist,'index.html');let html=fs.readFileSync(index,'utf8');
html=html.replace(/(src="js\/(?:game|en)\.js)([^"]*)"/g,(_,p,q)=>p+q+(q.includes('?')?'&':'?')+'tide=approved-20261216"');fs.writeFileSync(index,html);
console.log('Approved Tide: text, transformed identity, cascade reward guard, translation and cache tag applied');
