'use strict';
const assert=require('node:assert/strict'),{createSession}=require('../src/session.cjs'),{createDevelopmentRules}=require('../src/development-rules.cjs');
const D=createDevelopmentRules(),veilMonster=D.bestiary.list().find(m=>m.ability.id==='veil');assert.ok(veilMonster);
let chaos=0,refills=0,masked=0;
for(let seed=1;seed<=10;seed++){
 const s=createSession({mode:'pve',seed,level:100,monsterId:'rat',monsterLevel:100});
 for(let cell=0;cell<36;cell++){
  const before=s.view().board,r=s.command('cast',{spell:'chaos',cell});if(!r.ok)continue;
  const plan=r.playback.find(e=>e.kind==='chaos');assert.ok(plan);
  const after=s.view().board;
  assert.equal(plan.cells.length,plan.from.length);assert.deepEqual(plan.cells.map((i,n)=>[after.typ[i],after.val[i]]),plan.from.map(i=>[before.typ[i],before.val[i]]));chaos++;break;
 }
 for(let i=0;i<25&&!s.view().result;i++){
  const r=s.autoStep();assert.ok(r.ok);for(const e of r.playback.filter(e=>e.kind==='refill')){assert.equal(e.board.typ.length,36);assert.ok(e.board.typ.every(t=>t>=0&&t<=3));refills++;}
 }
}
for(let seed=1;seed<=8;seed++){
 const s=createSession({mode:'pve',seed,level:20,monsterId:veilMonster.id,monsterLevel:20});
 for(let i=0;i<40&&!s.view().result;i++){
  const before=s.view().board,r=s.autoStep(),after=s.view().board;assert.ok(r.ok);
  if(before.typ.includes(null)||after.typ.includes(null)){assert.deepEqual(r.playback,[]);for(let j=0;j<36;j++)if(after.typ[j]===null)assert.equal(after.val[j],null);masked++;}
 }
}
assert.ok(chaos>0&&refills>0&&masked>0);
console.log('Live PSR presentation: '+chaos+' exact Chaos shuffles, '+refills+' refills, '+masked+' concealed actions with no private playback.');
