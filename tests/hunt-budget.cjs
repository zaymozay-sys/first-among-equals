'use strict';
// node tests/hunt-budget.cjs ../upstream-hm after building the original client.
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
const rules=require('../dev/psr-progression.js');
const apply=vm.runInNewContext('PSRApplyHuntEnhancement',ctx);
const unlock=vm.runInNewContext('PSRUnlock',ctx);
function route(routeId,faction,seed){
 const rng=require('../vendor/game-core/src/rng.cjs').createBattleRng(seed),rand=()=>rng.next();
 let stock={coins:0,punch:0,resources:{},runes:{},gems:{}};
 const items=[],routes={wolf:[],pinestump:[]},runes=new Set(),gems=new Set(),guards=new Set();
 let stumpWins=0,xp=0,wins=0,gross=0,temper=0,full=false;
 for(;;){
  const {level,need}=Hero.levelOf(xp),tier=Hero.tierFor(level);
  const guard=level>=20&&!guards.has(tier);
  // Keep the resin route open and farm it only until the current socket is filled.
  const id=routeId==='mixed'?(routes.pinestump.length<level||(level>=20&&!gems.has(tier)&&!items.some(e=>e.tier===tier&&e.gems?.[0]))?'pinestump':'wolf'):routeId;
  const levels=routes[id];
  const target=guard?level:Math.min(level,levels.length+1),t=Hero.tierFor(target);
  const monster=guard?'golem':id;
  assert.ok(guard||rules.canFight(levels,target));
  const item=ctx.PSRHuntGearRoll({xp,wins,items,faction},++wins,rand);
  if(item)items.push(item);
  if(items.length===500)full=true;
  if(monster==='pinestump')stumpWins++;
  const loot=Bestiary.rollDrops(monster,t,rand,faction,tier,1,target);
  let coins=ctx.PSRHuntCoins(loot.coins,target,faction,!guard&&target%10===0);
  if(guard){guards.add(tier);stock.gems[tier]=Stones.dropCount(rand());}
  else if(!levels.includes(target)){
   coins+=ctx.PSRFirstBonus(target)+rules.lineBonus(levels,target,100);levels.push(target);
  }
  gross+=coins;stock.coins+=coins;
  for(const r of loot.resources){
   const k=r.kind+':'+r.tier;
   stock.resources[k]=(stock.resources[k]||0)+r.n;
  }
  const hero={level,faction};
  function enhance(entry,action){
   const result=apply({hero,entry,stock,action,unlock});
   if(!result.ok)return false;
   stock=result.stock;Object.assign(entry,result.item);return true;
  }
  if(item&&enhance(item,{kind:'temper'}))temper++;
  if(level>=15&&!runes.has(tier)){
   const price=ctx.PSRHuntWorkshopPrice('rune-vitality',level,faction);
   if(stock.coins>=price){stock.coins-=price;runes.add(tier);stock.runes['rune-vitality']=runes.size;}
  }
  if(level>=20&&!gems.has(tier)){
   const entry=items.find(e=>e.tier===tier);
   const price=ctx.PSRHuntWorkshopPrice('punch',level,faction);
   if(entry&&!entry.gems&&stock.coins>=price){
    stock.coins-=price;stock.punch++;
    assert.ok(enhance(entry,{kind:'drill'}));
   }
   if(entry?.gems&&enhance(entry,{kind:'gem-insert',slot:0,color:tier}))gems.add(tier);
  }
  assert.ok(stock.coins>=0&&wins<5000);
  if(level===100&&!guard&&target===100&&(routeId!=='mixed'||(id==='wolf'&&gems.has(tier))))break;
  const base=Hero.xpReward(Bestiary.MONSTERS[monster],t,level,target);
  xp+=guard?base:rules.xp(base,level,target,need);
 }
 return {wins,stumpWins,gross,spent:gross-stock.coins,left:stock.coins,items:items.length,temper,runes:runes.size,gems:gems.size,full:+full};
}
for(const id of ['wolf','pinestump','mixed']){
 const rows=factions.flatMap(f=>Array.from({length:10},(_,i)=>route(id,f,11200+i)));
 for(const key of Object.keys(rows[0])){
  const a=rows.map(r=>r[key]).sort((a,b)=>a-b);
  console.log(id,key,a[0],a[19],a[39]);
 }
}
