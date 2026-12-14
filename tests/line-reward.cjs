'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
const read=name=>fs.readFileSync(__dirname+'/../dev/psr-'+name+'.js','utf8');
function reload(){
 const window={localStorage:storage,addEventListener(){}};
 const context={Talents:{respecCost:()=>300,clean:t=>t,spent:t=>t.health||0},window,location:{search:''},navigator:{},URLSearchParams,crypto,setInterval(){},clearInterval(){},
  Bestiary:{ORDER:['rat','wolf'],MONSTERS:{rat:{},wolf:{}}},Hero:{MAX_LEVEL:100,levelOf:()=>({level:1}),tierFor:()=>1},
  Gear:{itemsFor:()=>[{id:'test'}],fits:()=>true},PSRGearSlots:['head'],PSRItem:v=>v,Stones:{valid:()=>false},HuntRules:require('../dev/psr-progression.js')};
 vm.runInNewContext(read('battle-host').split('\n').find(l=>l.startsWith('function PSRFirstBonus'))+'\n'+read('isolation'),context);
 return window.PSRProgressStore;
}
let s=reload();
assert.ok(s.create({name:'Test',gender:'f',faction:'elf'}));
for(const id of ['rat','wolf']){
 const levels=Array.from({length:100},(_,i)=>i+1);
 assert.equal(s.issue('monster',{id,level:2}),null);
 assert.equal(s.issue('monster',{id,level:100}),null);
 for(const [i,level] of [...levels,levels.at(-1)].entries()){
  if(i>=99)s=reload();
  if(i<98)assert.equal(s.issue('monster',{id,level:level+1}),null);
  const target={id,level},ticket=s.issue('monster',target),h=s.claim(ticket).hero;
  const before=s.materials().coins;
  const award=()=>s.award(h.id,h.xp,h.wins,0,1000,ticket,null,{coins:1,resources:[]},target);
  const r=award();
  assert.equal(r.lineBonus,i===99?500:0);
  assert.equal(award(),null);
  assert.equal(reload().materials().coins-before,1+r.challengeBonus+r.lineBonus+(i===100?0:level%10?10:50));
 }
}
console.log('Two lines, 202 awards, reloads and replay checks passed');
const hero=s.read().id;
assert.equal(s.setTitle(hero,'Сокрушитель'),false);
assert.equal(s.setTitle('other','Следопыт'),false);
assert.equal(s.setTitle(hero,'Покоритель линии'),true);
assert.equal(reload().read().title,'Покоритель линии');
assert.equal(s.setTitle(hero,'Волчья хватка'),true);
assert.equal(s.setTitle(hero,''),true);
assert.equal(reload().read().title,'');
const rules=require('../dev/psr-progression.js');
for(let level=1;level<=100;level++){
 const routes={rat:[level,level]};
 assert.equal(rules.pressure(routes,'rat',level),0);
 assert.equal(rules.pressure(routes,'wolf',level),1);
 assert.equal(rules.pressure(routes,'wolf',level===100?1:level+1),0);
 for(let i=1;i<=90;i++)routes['species'+i]=[level];
 assert.equal(rules.pressure(routes,'wolf',level),88);
 assert.equal(rules.boostedHp(400,88),488);
 assert.equal(rules.boostedHp(170,1),170);
 assert.equal(rules.boostedHp(170,40),187);
}
assert.deepEqual(rules.unlocked({}),[]);
assert.deepEqual(rules.unlocked({wolf:[49],troll:[99]}),['Следопыт']);
assert.deepEqual(rules.unlocked({wolf:[50],troll:[100]}),['Следопыт','Волчья хватка','Сокрушитель']);
assert(rules.unlocked(Object.fromEntries(Array.from({length:10},(_,i)=>[i,[10]]))).includes('Знаток зверей'));
assert(rules.unlocked({rat:Array.from({length:10},(_,i)=>10*(i+1))}).includes('Гроза элиты'));
console.log('Titles, old routes without move stats and exact trial levels passed');
const key='first-among-equals:preview-original:hunt:v1';
const items=Array.from({length:499},(_,i)=>({uid:'hunt-'+i,id:'test',tier:1}));
storage.setItem(key,JSON.stringify({...s.read(),items}));
for(const size of [499,500]){
 const target={id:'rat',level:1},ticket=s.issue('monster',target),h=s.claim(ticket).hero;
 const before=s.materials().coins;
 const r=s.award(h.id,h.xp,h.wins,10,1000,ticket,{uid:'hunt-'+ticket,id:'test',tier:1},{coins:7,resources:[]},target);
 assert.equal(r.xp,h.xp+10);
 assert.equal(reload().materials().coins,before+7+r.challengeBonus);
 assert.equal(reload().equipment().length,500);
 assert.equal(r.items.some(e=>e.uid==='hunt-'+ticket),size===499);
 assert.equal(r.items[0].uid,'hunt-0');
}
console.log('Inventory boundary, existing items, coins and XP passed');
const fixture={...s.read(),armoryRevision:4,armory:{talents:{health:1},favoriteItems:['hunt-0']},materials:{coins:321}};
for(const patch of [{activeBattle:'playing'},{ticket:{id:'next'}},{materials:{coins:299}}]){
 storage.setItem(key,JSON.stringify({...fixture,...patch}));
 const before=data.get(key);
 assert.equal(s.resetTalents(hero,4,300),false);
 assert.equal(data.get(key),before);
}
storage.setItem(key,JSON.stringify(fixture));
assert.equal(s.resetTalents(hero,3,300),false);
assert.equal(s.resetTalents(hero,4,1),false);
assert.equal(s.resetTalents(hero,4,300),true);
assert.equal(s.resetTalents(hero,4,300),false);
assert.equal(s.resetTalents(hero,5,300),false);
assert.equal(reload().materials().coins,21);
assert.deepEqual(structuredClone(reload().read().armory),{talents:{},favoriteItems:['hunt-0']});
console.log('Respec, insufficient funds, stale revision, replay and battle locks passed');
for(const [n,bonus] of [[0,0],[8,0],[9,1],[22,2],[44,5],[66,7],[88,10],[99,10]]){
 assert.equal(rules.huntIntelligence(12,n),12+bonus);
 assert.equal(rules.huntIntelligence(98,n),Math.min(100,98+bonus));
}
