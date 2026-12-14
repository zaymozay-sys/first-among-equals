'use strict';
// node tests/economy-100.cjs ../upstream-hm after building the original client.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {factions}=require('./elite-kit.cjs');
const {Gear,Hero,Tiers,Bestiary,Factions,Stones}=global;
const load=name=>require(require('node:path').resolve(process.argv[2],'js',name+'.js'));
const read=name=>fs.readFileSync('original-battle-dist/psr-'+name+'.js','utf8');
const host=read('battle-host');
const section=(a,b)=>host.slice(host.indexOf('function '+a+'('),host.indexOf('function '+b+'('));
const ctx={Gear,Hero,Tiers,Bestiary,Factions,Stones,World:load('world'),Runes:load('runes'),Balance:load('balance'),PSRDev:false,
 PSRGearSlots:Gear.SLOTS.filter(s=>!['leash','compass'].includes(s))};
vm.runInNewContext(read('hunt-enhancements')+'\n'+host.match(/^const PSRUnlock=.*$/m)[0]+'\n'+
 section('PSRFirstBonus','PSRHuntPreview')+section('PSRGearChance','PSRProgressReward')+
 section('PSRHuntWorkshopPrice','PSRHuntForgeControls')+section('PSRHuntGuard','PSRRecordLoss'),ctx);
const rng=require('../vendor/game-core/src/rng.cjs').createBattleRng(112);
const rand=()=>rng.next();
const totals={common:0,rare:0,epic:0};
for(let l=1;l<=100;l++){
 const tier=Hero.tierFor(l);
 const rows=[];
 for(const faction of factions){
  const hero={xp:Hero.totalFor(l),wins:25,items:[],faction};
  assert.equal(Hero.levelOf(hero.xp).level,l);
  const rune=ctx.PSRHuntWorkshopPrice('rune-vitality',l,faction);
  const punch=ctx.PSRHuntWorkshopPrice('punch',l,faction);
  assert.equal(rune!==null,l>=15);
  assert.equal(punch!==null,l>=20);
  if(rune)assert.equal(rune,ctx.PSRRunePrice(tier,faction));
  const ref=Bestiary.coinsAt('wolf',tier,tier*10-5);
  if(punch)assert.ok(punch<=Math.ceil(15*ref));
  if(rune)assert.ok(rune<=Math.ceil(8*ref*Factions.perk(faction,'shop')));
  assert.equal(ctx.PSRHuntGuard('guard-'+tier,l),l>=20?tier:0);
  const base=Bestiary.coinsAt('wolf',tier,l);
  const coins=n=>ctx.PSRHuntCoins(n,l,faction);
  assert.equal(ctx.PSRHuntCoins(100,l,faction,false),Math.round(100*Factions.perk(faction,"coins")));
  let gross=0,count=0;
  for(let i=0;i<1000;i++){
   const drop=ctx.PSRHuntGearRoll(hero,i,rand);
   if(drop){
    const item=Gear.item(drop.id);
    assert.ok(!item.faction||item.faction===faction);
    assert.ok(drop.tier===tier||drop.tier===tier-1);
    totals[item.rarity]++;count++;
   }
   const n=Bestiary.rollDrops('wolf',tier,rand,faction,tier,1,l).coins;
   assert.equal(coins(n),Math.round(n*Factions.perk(faction,'coins')*(l%10?1:1.2)));
   assert.ok(coins(n)>=coins(Math.round(base*.8))&&coins(n)<=coins(Math.round(base*1.2)));
   gross+=coins(n);
  }
  rows.push([faction,count,gross/1000,rune,punch,Stones.fixCost(tier).resin]);
 }
 console.log(l,JSON.stringify(rows));
}
const drops=Object.values(totals).reduce((a,b)=>a+b);
assert.ok(drops>78000&&drops<82000&&totals.epic/drops>.04&&totals.epic/drops<.06);
console.log({drops,...totals});
