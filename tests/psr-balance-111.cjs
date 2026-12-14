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
assert.equal(game.split('afterSpell(side, true, 1, 2)').length,2);
assert.match(game,/await resolveBoard\(side, cascadeMult, manaCap\)/);
const amount=game.match(/const amount = tile.value \* \(MAGIC_TYPES[^;]+;/)[0];
const evaluate=vm.runInNewContext('(tile,bon,manaCap=Infinity)=>{const i=0;'+amount+'return amount}',{MAGIC_TYPES:['ruby','emerald','sapphire']});
for(const type of ['ruby','emerald','sapphire','onyx'])for(const value of [1,3,5])for(const b of [1,2,3,10]){
 assert.equal(evaluate({type,value},[b]),value*b);
 assert.equal(evaluate({type,value},[b],2),value*(type==='onyx'?b:Math.min(2,b)));
}
