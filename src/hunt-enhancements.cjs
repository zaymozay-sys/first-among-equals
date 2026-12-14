'use strict';
// Pure transaction for the hunt armory, using the pinned original HM rules.
// The caller must supply the owned item, trusted inventory and approved unlock configuration.
// The same quote is used by the item card and the transaction.
function PSRRunePrice(tier,faction){
 const base=Math.min(140*Tiers.PRICE_MULT[tier-1],8*Bestiary.coinsAt('wolf',tier,tier*10-5));
 return Math.round(base*Factions.perk(faction,'shop'));
}
function PSRTemperCost(entry){
 const step=Gear.temperCost(entry);
 if(!step||!step.coins)return step;
 const reference=Bestiary.coinsAt('wolf',entry.tier,entry.tier*10-5);
 const cap=Math.ceil(reference*[1,2,3,5,8][step.plus-1]);
 return {...step,coins:Math.min(step.coins,cap)};
}
module.exports = function applyHuntEnhancement({entry, hero, stock, action, unlock}) {
 const fail=reason=>({ok:false,reason});
 const clone=x=>JSON.parse(JSON.stringify(x));
 const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 if(!entry||!hero||!stock||!action||!unlock||!integer(hero.level,1,100)||
 !['human','dwarf','elf','lizard'].includes(hero.faction)||
 !/^hunt-[a-zA-Z0-9-]{1,100}$/.test(entry.uid||'')||
 !integer(entry.tier,1,Tiers.MAX)||!Hero.canWear(entry.tier,hero.level)||
 !Gear.itemsFor(hero.faction).some(i=>i.id===entry.id&&PSRGearSlots.some(s=>Gear.fits(s,i.type))))return fail('invalid-item');
 if(!integer(stock.coins)||!integer(stock.punch)||!['runes','gems','resources'].every(k=>stock[k]&&typeof stock[k]==='object'&&!Array.isArray(stock[k])&&Object.values(stock[k]).every(n=>integer(n))))return fail('invalid-stock');
 const item=clone(entry),next=clone(stock);delete item.dur;
 const open=k=>integer(unlock[k],1,100)&&hero.level>=unlock[k];
 const debit=(bag,k,n)=>{if(!integer(n,1)||!integer(bag[k])||bag[k]<n)return false;bag[k]-=n;if(!bag[k])delete bag[k];return true;};
 const credit=(bag,k)=>{const n=(bag[k]||0)+1;if(!integer(n))return false;bag[k]=n;return true;};
 const pay=n=>{if(!integer(n)||next.coins<n)return false;next.coins-=n;return true;};
 const rank=Hero.tierFor(hero.level),slot=action.slot;
 if(action.kind==='temper'){
  const cost=PSRTemperCost(item);if(!cost||!pay(cost.coins))return fail('temper-cost-or-limit');item.plus=cost.plus;
 }else if(action.kind==='tier'){
  if(item.tier>=Tiers.MAX||!Hero.canWear(item.tier+1,hero.level))return fail('tier-level-or-limit');
  const cost=Gear.upgradeCost(item,action.choice);
  if(!cost||cost.ok===false||!Array.isArray(cost.res)||!pay(cost.coins))return fail('tier-cost');
  for(const r of cost.res)if(!debit(next.resources,r.kind+':'+r.tier,r.n))return fail('resources');
  item.tier++;
 }else if(['rune-insert','rune-remove','rune-upgrade'].includes(action.kind)){
  if(!open('runes')||!integer(slot,0,Runes.socketsFor(item)-1))return fail('rune-locked');
  const old=item.runes?.[slot];
  if(action.kind==='rune-insert'){
   const id=action.id;if(!Object.hasOwn(Runes.CATALOG,id)||!Runes.allows(item,id)||!debit(next.runes,id,1))return fail('rune-stock-or-type');
   if(old&&(!Object.hasOwn(Runes.CATALOG,old)||!credit(next.runes,old)))return fail('rune-return');
   if(!Runes.insert(item,id,slot,rank))return fail('rune-insert');
  }else if(action.kind==='rune-remove'){
   if(!Object.hasOwn(Runes.CATALOG,old)||!credit(next.runes,old)||!Runes.remove(item,slot))return fail('rune-remove');
  }else{
   if(!old||!Runes.improves(old,Runes.rankOf(item,slot),rank))return fail('rune-rank');
   const price=PSRRunePrice(rank,hero.faction);
   if(!pay(price)||!Runes.upgrade(item,slot,rank))return fail('rune-cost');
  }
 }else if(['drill','gem-insert','gem-remove','cut'].includes(action.kind)){
  const gate=action.kind==='cut'?'gemUpgrade':'sockets';if(!open(gate))return fail('gem-locked');
  const gems=Stones.gemList(item).slice();if(gems.length>Stones.MAX_HOLES||gems.some(c=>c!==0&&!Stones.valid(c)))return fail('invalid-sockets');
  const c=action.color;
  if(action.kind==='drill'){
   const n=Stones.drillCost(item.tier).punch;if(gems.length>=Stones.MAX_HOLES||next.punch<n)return fail('punch-or-limit');next.punch-=n;gems.push(0);
  }else if(action.kind==='gem-insert'){
   if(!integer(slot,0,gems.length-1)||gems[slot]!==0||!Stones.valid(c)||!debit(next.gems,c,1))return fail('gem-slot-or-stock');
   const cost=Stones.fixCost(item.tier);let paid=false;
   for(let t=cost.resinTier;t<=Tiers.MAX;t++)if(debit(next.resources,'resin:'+t,cost.resin)){paid=true;break;}
   if(!paid)return fail('resin');gems[slot]=c;
  }else if(action.kind==='gem-remove'){
   if(!integer(slot,0,gems.length-1)||!Stones.valid(gems[slot])||!credit(next.gems,gems[slot]))return fail('gem-remove');gems[slot]=0;
  }else{
   if(!Stones.valid(c)||item.cut===c||!debit(next.gems,c,Stones.cutCost(c)))return fail('cut-stock');item.cut=c;
  }
  if(action.kind!=='cut'){item.gems=gems;delete item.hole;delete item.gem;}
 }else return fail('unknown-action');
 return {ok:true,item,stock:next};
};
