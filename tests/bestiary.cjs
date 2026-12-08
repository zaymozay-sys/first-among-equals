'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {createDevelopmentRules}=require('../src/development-rules.cjs'),{createSession}=require('../src/session.cjs');
const manifest=require('../dev/bestiary-source.json');
const fixture=n=>fs.readFileSync(path.join(__dirname,'../dev/legacy','wip-'+n+'-293.cjs'));
const buf=fixture('bestiary');assert.equal(crypto.createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex'),manifest.blob);
const load=(n,g={})=>{const c={_t:s=>s,module:{exports:{}},...g};vm.runInNewContext(fixture(n).toString(),c);return c.module.exports;};
const Balance=load('balance'),Tiers=load('tiers'),Hero=load('hero',{Tiers,Balance}),Gear=load('items',{Tiers,Hero,Balance}),B=load('bestiary',{Tiers,Gear,Balance});
const D=createDevelopmentRules(),catalog=D.bestiary.list();assert.equal(catalog.length,89);assert.deepEqual(catalog.map(m=>m.id),Array.from(B.ORDER));
let projections=0,assemblies=0,swarmCases=0,actions=0,finished=0;
for(const m of catalog){
 assert.ok(m.name&&m.family&&m.ability.id);assert.ok(m.portrait&&m.portrait.blob.length===40,m.id);
 for(let level=1;level<=100;level++){
  const p=D.bestiary.preview(m.id,level),s=B.scaledAt(m.id,level);
  assert.equal(p.baseHp,s.hp);assert.equal(p.damage,s.dmg);assert.equal(p.ai,s.ai);assert.deepEqual(p.stats,structuredClone(s.stats));assert.equal(p.tier,Tiers.tierOfLevel(level));projections++;
 }
 for(const level of [1,10,30,60,100]){
  const f=D.target({id:m.id,level,seed:17}),g=D.target({id:m.id,level,seed:17});
  assert.deepEqual(f,g);assert.ok(f.hp>0&&f.hp===f.max);assert.equal(f.monsterLevel,level);assert.equal(f.speciesAbility,m.ability.id);assemblies++;
  const state=D.pve.createBattle({left:D.hero({level}),right:f,seed:42,first:'left',nowMs:1000});assert.ok(state.fighters.right.hp===f.hp);
 }
}
for(const size of D.bestiary.species('wildbees').swarmSizes){const f=D.target({id:'wildbees',level:15,seed:5,swarmSize:size});assert.equal(f.swarmSize,size);assert.equal(f.base,B.scaledAt('wildbees',15,size).hp);swarmCases++;}
for(const id of ['__proto__','toString','bad'])assert.throws(()=>D.target({id}),RangeError);
for(const level of [0,101,1.5,'10'])assert.throws(()=>D.target({level}),RangeError);
assert.throws(()=>D.target({id:'rat',swarmSize:3}),RangeError);
assert.ok(D.bestiary.list({family:'Звери'}).every(m=>m.family==='Звери'));
for(const [i,id] of ['rat','wolf','goblin','troll','dragon','ghoul','leech','wildbees','mushroom','wisp','malachitelizard','scorp1','scorp10','rhino','golem'].entries()){
 const s=createSession({mode:'pve',seed:100+i,level:[1,10,30][i%3],monsterId:id,monsterLevel:[1,10,30][i%3]});
 assert.equal(s.view().opponent.id,id);assert.equal(s.view().fighters.right.hp,s.view().opponent.hp);
 for(let n=0;n<300&&!s.view().result;n++){const x=s.autoStep();assert.ok(x.ok,x.reason);actions++;}
 if(s.view().result)finished++;
}
console.log('Bestiary: '+catalog.length+' species, '+projections+' historical projections, '+assemblies+' deterministic fighters, '+swarmCases+' swarm sizes, '+actions+' actions, '+finished+'/15 real-species development battles; '+Object.keys(manifest.portraits).length+' source portrait references.');
