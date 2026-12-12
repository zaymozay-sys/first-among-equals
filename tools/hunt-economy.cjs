'use strict';
// node tools/hunt-economy.cjs ../hunt ../review
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const [hunt,hm]=process.argv.slice(2).map(p=>path.resolve(p));
const load=name=>require(path.join(hm,'js',name+'.js'));
const Hero=load('hero'),Gear=load('items'),Balance=load('balance'),F=load('factions'),B=load('bestiary');
const rules=require(path.join(hunt,'dev/psr-progression.js'));
const src=fs.readFileSync(path.join(hunt,'dev/psr-battle-host.js'),'utf8');
const parts=[src.slice(src.indexOf('function PSRGearChance('),src.indexOf('function PSRProgressReward(')),src.split('\n').find(line=>line.startsWith('function PSRFirstBonus('))];
const api={Hero,Gear,Balance,PSRGearSlots:Gear.SLOTS.filter(s=>!['leash','compass'].includes(s))};
vm.runInNewContext(parts.join('\n'),api);
const {createBattleRng}=require('../vendor/game-core/src/rng.cjs');
const summary=values=>{
 const sorted=values.toSorted((a,b)=>a-b);
 return [.1,.5,.9].map(p=>sorted[Math.ceil(p*sorted.length)-1]);
};
for(const id of ['rat','wolf']){
 const item=[],temper=[],sockets=[],cash=[];
 for(let i=0;i<1000;i++){
  const rng=createBattleRng(i+8128),random=()=>rng.next(),faction=['human','dwarf','elf','lizard'][i%4];
  let xp=0,coins=0,previous=0,first=0,can=0,price=Infinity,win=0;
  while(Hero.levelOf(xp).level<20){
   const {level,need}=Hero.levelOf(xp),t=Hero.tierFor(level);
   const entry=api.PSRHuntGearRoll({xp,faction,wins:win,items:first?[first]:[]},++win,random);
   if(entry){
    first||=win;
    const cost=Gear.temperCost(entry);
    if(cost?.coins>0)price=Math.min(price,cost.coins);
   }
   const drops=B.rollDrops(id,t,random,faction,t,1,level);
   coins+=Math.round(drops.coins*F.perk(faction,'coins'));
   if(previous!==level)coins+=api.PSRFirstBonus(level);
   if(win===3)coins+=20;
   if(win===15)coins+=100;
   if(coins>=price)can||=win;
   if(win===23)cash.push(coins);
   previous=level;xp+=rules.xp(Hero.xpReward(B.MONSTERS[id],t,level,level),level,level,need);
  }
  item.push(first||Infinity);temper.push(can||Infinity);sockets.push(win);
 }
 console.log(id,{item:summary(item),temper:summary(temper),sockets:summary(sockets),cash:summary(cash),noGearAt5:item.filter(n=>n>8).length,unaffordableAt10:temper.filter(n=>n>23).length});
}
