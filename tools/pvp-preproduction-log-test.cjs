'use strict';
process.env.WIP_TEST_DATABASE='disposable';
const assert=require('node:assert/strict'),{createTacticalSession}=require('./faction-account-session.cjs');
let s=createTacticalSession({seed:381216,nowMs:1000});
let now=1000;
for(let k=0;k<12&&!s.view().result;k++){
 const v=s.view(),m=s.legalMoves()[0];assert.ok(m);
 const cmd=s.command('swap',m,v.turn,v.revision,++now,'journal-'+k);assert.ok(cmd.ok,cmd.reason);
 const after=s.view(),log=after.publicLog;
 assert.deepEqual(log,s.view('right').publicLog);assert.ok(log.length<=8);
 assert.equal(log.at(-1).revision,after.revision);
 assert.ok(log.at(-1).events.some(e=>e.kind==='swap'));
 assert.equal(log.at(-1).hp.left,after.fighters.left.hp-v.fighters.left.hp);
 assert.equal(log.at(-1).hp.right,after.fighters.right.hp-v.fighters.right.hp);
 for(const event of log.flatMap(e=>e.events)){
  for(const key of Object.keys(event))assert.ok(['kind','side','a','b','step','cells','target','amount','spell','damage','triggered','defused','resonated','winner'].includes(key),key);
 }
 const before=s.snapshot();assert.ok(s.command('swap',m,v.turn,v.revision,now,'journal-'+k).duplicate);
 assert.deepEqual(s.snapshot(),before);
 s=createTacticalSession({seed:381216,saved:before});assert.deepEqual(s.view().publicLog,log);
}
const old=s.snapshot();delete old.record.publicLog;
s=createTacticalSession({seed:381216,saved:old});assert.deepEqual(s.view().publicLog,[]);
if(!s.view().result){const v=s.view();assert.ok(s.surrender('left',v.revision));assert.equal(s.view().publicLog.at(-1).events[0].kind,'end');}
console.log('PREPRODUCTION_PUBLIC_LOG '+JSON.stringify({bounded:true,publicParity:true,netHp:true,replay:true,restore:true,legacySnapshot:true}));
