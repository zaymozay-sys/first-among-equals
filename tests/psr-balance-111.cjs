'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {kit,factions}=require('./elite-kit.cjs');
const read=name=>fs.readFileSync('original-battle-dist/'+name,'utf8');
const ctx={Gear,Hero,Tiers,Bestiary,PSRGearSlots:Gear.SLOTS.filter(s=>!['leash','compass'].includes(s))};
const [quote,apply]=vm.runInNewContext(read('psr-hunt-enhancements.js')+'\n;[PSRTemperCost,PSRApplyHuntEnhancement]',ctx);
let steps=0,free=0;
for(const faction of factions)for(let level=10;level<=100;level+=10){
 const {gear,tier}=kit(level,faction,0);
 let total=0;
 for(let entry of Object.values(gear).filter(Boolean)){
  for(let plus=1;plus<=5;plus++){
   const step=quote(entry);
   const cap=Math.ceil(Bestiary.coinsAt('wolf',tier,10*tier-5)*[1,2,3,5,8][plus-1]);
   assert.equal(step.coins,Math.min(cap,Gear.temperCost(entry).coins));
   const buy=coins=>apply({entry,hero:{level,faction},action:{kind:'temper'},unlock:{},stock:{coins,punch:0,runes:{},gems:{},resources:{}}});
   if(step.coins)assert.equal(buy(step.coins-1).ok,false);
   else free++;
   const res=buy(step.coins);
   assert.ok(res.ok,res.reason);
   assert.equal(res.stock.coins,0);
   assert.equal(res.item.plus,plus);
   assert.equal(entry.plus,plus-1);
   total+=step.coins;
   entry=res.item;
   steps++;
  }
  assert.equal(quote(entry),null);
 }
 if(faction==='human')console.log(level,Math.ceil(total/(Bestiary.coinsAt('wolf',tier,level)*Factions.perk(faction,'coins'))));
}
console.log({steps,free});
const game=read('js/game.js');
assert.equal(game.split('const changed = [], transformed = new WeakSet();').length,2);
assert.equal(game.split('Преобразует камни одного цвета в другой, кроме обсидиана. Преобразованные камни участвуют в комбинациях, но не пополняют запас маны. Каскады заклинания не приносят эликсиров и свитков.').length,3);
assert.ok(game.includes('if (!collectTide && !PSRDev && PSRProgressBattle'));
assert.ok(game.includes('if (tile.type === home) charge += amount;'));
assert.ok(game.includes('transformed.add(grid[r][c])'));
assert.ok(game.includes('transformed.has(grid[Math.floor(i / N)][i % N])'));
assert.ok(game.includes('await resolveBoard(side, cascadeMult, collectTide)'));
const collect=require('../original-battle-dist/js/combat.js').tideCollector;
const amount=game.match(/const amount = tide && tile.ti[^;]+;/)[0];
const evaluate=vm.runInNewContext('(tile,bon,tide)=>{const i=0;'+amount+'return amount}',{ONYX:3});
for(const ti of [0,1,2,3])for(const value of [1,3,5])for(const b of [1,2,3,10]){
 assert.equal(evaluate({ti,value},[b]),value*b);
 assert.equal(evaluate({ti,value},[b],collect()([ti],[value],[b],3,false)),value*(ti===3?b:Math.min(2,b)));
}
