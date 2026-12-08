'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createDevelopmentRules}=require('../src/development-rules.cjs'),{createSession}=require('../src/session.cjs');
const lock=require('../vendor-lock.json'),root=path.join(__dirname,'..');
for(const [p,m] of Object.entries(lock.files)){const b=fs.readFileSync(path.join(root,p));assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),m.blob,p);}
const D=createDevelopmentRules();
for(const faction of ['human','dwarf','elf','lizard'])for(const level of [1,10,30,60,100]){const h=D.hero({level,faction});assert.ok(h.hp>0&&h.hp===h.max);assert.equal(h.level,level);}
assert.throws(()=>D.target({strength:100}),RangeError);
assert.ok(D.target({strength:1.25}).max>D.target({strength:.75}).max);
let finished=0,actions=0;
for(const mode of ['pve','pvp'])for(let seed=1;seed<=15;seed++){
 const args={mode,seed,level:[1,10,30,60,100][seed%5],faction:['human','dwarf','elf','lizard'][seed%4],ability:['prank','stun','ward'][seed%3]};
 const a=createSession(args),b=createSession(args);
 assert.deepEqual(a.view(),b.view());
 assert.equal(a.command('item',{key:'unknown'}).ok,false);
 for(let n=0;n<250&&!a.view().result;n++){
  const x=a.autoStep(),y=b.autoStep();assert.ok(x.ok&&y.ok);assert.deepEqual(x,y);actions++;
  const v=a.view();assert.equal(v.revision,n+1);assert.ok(v.fighters.left.hp>=0&&v.fighters.right.hp>=0);assert.ok(!Object.hasOwn(v,'rng'));assert.ok(!Object.hasOwn(v.fighters.right,'bag'));
 }
 if(a.view().result)finished++;
}
assert.ok(finished>0);
const s=createSession({mode:'pvp',seed:101});
assert.ok(s.command('item',{key:'power:1'}).ok);assert.equal(s.view().fighters.left.bag['power:1'],0);
assert.equal(s.command('item',{key:'power:1'}).ok,false);
console.log('PSR smoke: '+Object.keys(lock.files).length+' pinned files verified; 20 hero assemblies, '+actions+' deterministic actions, '+finished+'/30 completed test matches.');
