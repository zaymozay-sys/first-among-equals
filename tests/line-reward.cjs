'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
const read=name=>fs.readFileSync(__dirname+'/../dev/psr-'+name+'.js','utf8');
function reload(){
 const window={localStorage:storage,addEventListener(){}};
 const context={window,location:{search:''},navigator:{},URLSearchParams,crypto,setInterval(){},clearInterval(){},
  Bestiary:{ORDER:['rat','wolf'],MONSTERS:{rat:{},wolf:{}}},Hero:{MAX_LEVEL:100,tierFor:()=>1},
  Gear:{itemsFor:()=>[]},Stones:{valid:()=>false},HuntRules:require('../dev/psr-progression.js')};
 vm.runInNewContext(read('battle-host').split('\n').find(l=>l.startsWith('function PSRFirstBonus'))+'\n'+read('isolation'),context);
 return window.PSRProgressStore;
}
let s=reload();
assert.ok(s.create({name:'Test',gender:'f',faction:'elf'}));
for(const id of ['rat','wolf']){
 const levels=Array.from({length:100},(_,i)=>i+1);
 if(id==='rat')levels.reverse();
 for(const [i,level] of [...levels,levels.at(-1)].entries()){
  if(i>=99)s=reload();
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
assert.deepEqual(rules.unlocked({}),[]);
assert.deepEqual(rules.unlocked({wolf:[49],troll:[99]}),['Следопыт']);
assert.deepEqual(rules.unlocked({wolf:[50],troll:[100]}),['Следопыт','Волчья хватка','Сокрушитель']);
assert(rules.unlocked(Object.fromEntries(Array.from({length:10},(_,i)=>[i,[10]]))).includes('Знаток зверей'));
assert(rules.unlocked({rat:Array.from({length:10},(_,i)=>10*(i+1))}).includes('Гроза элиты'));
console.log('Titles, old routes without move stats and exact trial levels passed');
