'use strict';
// Baseline only: development core, no browser elite modifiers.
const assert=require('node:assert/strict');
const {createSession}=require('../src/session.cjs');
const count=Number(process.argv[2]||30);
assert(Number.isSafeInteger(count)&&count>0);
const Gear=process.argv[3]&&require(require('node:path').resolve(process.argv[3],'js/items.js'));
function kit(level,faction){
 if(!Gear)return;
 let gear=Gear.emptyLoadout();
 for(const slot of Gear.SLOTS){
  if(['leash','compass'].includes(slot))continue;
  const score=i=>(i.stats.power||0)*8+(i.stats.health||0)+(i.stats.defense||0)*3;
  const item=Gear.itemsFor(faction).filter(i=>Gear.fits(slot,i.type)&&i.type!=='weapon2').sort((a,b)=>score(b)-score(a))[0];
  if(item)gear=Gear.equip(gear,{id:item.id,tier:level/10,uid:slot,plus:5},slot);
 }
 return gear;
}
for(const level of [50,100]){
 for(const monsterId of (process.argv[4]?[process.argv[4]]:['wolf','dragon'])){
  const wins={};
  for(const faction of ['human','dwarf','elf','lizard']){
   wins[faction]=0;
   for(let i=0;i<count;i++){
    const s=createSession({level,monsterId,faction,loadout:kit(level,faction),seed:170000+1000*level+i});
    let result;
    for(let n=0;n<600&&!result;n++){
     const r=s.autoStep();
     assert(r.ok,r.reason);
     result=r.view.result;
    }
    assert(result,'unfinished');
    if(result.winner==='left')wins[faction]++;
   }
  }
  console.log(level,monsterId,count,wins);
 }
}
