'use strict';
process.env.WIP_TEST_DATABASE='disposable';
const assert=require('node:assert/strict'),{createTacticalSession}=require('./faction-account-session.cjs');
const seed=732114;
let s=createTacticalSession({seed,nowMs:1000}),fixture=s.snapshot();
fixture.record.state.fighters.left.charge=15;fixture.record.state.fighters.left.bag={'stones:1':1};
s=createTacticalSession({seed,saved:fixture});
const totals={left:{hpLost:0,hpGained:0,manaGained:0,manaSpent:0},right:{hpLost:0,hpGained:0,manaGained:0,manaSpent:0}};
const tally=(before,after)=>{
 const stats=after.matchStats;assert.equal(stats.fromRevision,0);assert.equal(stats.throughRevision,after.revision);assert.deepEqual(stats,s.view('right').matchStats);
 for(const side of ['left','right']){
  const a=before.fighters[side],b=after.fighters[side],t=totals[side],h=b.hp-a.hp,m=['sapphire','ruby','emerald'].reduce((n,k)=>n+b.counts[k]-a.counts[k],0);
  t.hpLost+=Math.max(0,-h);t.hpGained+=Math.max(0,h);t.manaGained+=Math.max(0,m);t.manaSpent+=Math.max(0,-m);
  for(const [k,v] of Object.entries(t))assert.equal(stats[side][k],v,k);
 }
};
let now=1000;
function commit(kind,payload={}){
 const v=s.view(),id='stats-'+v.revision;
 const out=s.command(kind,payload,v.turn,v.revision,++now,id);assert.ok(out.ok,out.reason);
 tally(v,s.view());const snap=s.snapshot();
 assert.ok(s.command(kind,payload,v.turn,v.revision,now,id).duplicate);assert.deepEqual(s.snapshot(),snap);
 s=createTacticalSession({seed,saved:snap});assert.deepEqual(s.view().matchStats,snap.record.matchStats);
}
commit('faction');assert.equal(s.view().matchStats.left.factions,1);
commit('item',{key:'stones:1'});assert.equal(s.view().matchStats.left.items,1);
commit('cast',{spell:'strike'});assert.equal(s.view().matchStats.left.casts,1);
let swaps=0;
for(let i=0;i<14&&!s.view().result;i++){const v=s.view(),m=s.legalMoves()[0];commit('swap',m);swaps++;assert.equal(s.view().matchStats.left.swaps+s.view().matchStats.right.swaps,swaps);}
assert.ok(swaps>8);assert.ok(s.view().matchStats.left.waves+s.view().matchStats.right.waves>=swaps);assert.equal(s.view().publicLog.length,8);
if(!s.view().result){const v=s.view();assert.ok(s.expire(v.deadlineMs));tally(v,s.view());assert.equal(s.view().matchStats[v.turn].timeouts,1);}
if(!s.view().result){const v=s.view();assert.ok(s.surrender(v.turn,v.revision));tally(v,s.view());assert.equal(s.surrender(v.turn,v.revision),false);}
const old=createTacticalSession({seed,nowMs:1000});let v=old.view();assert.ok(old.command('swap',old.legalMoves()[0],v.turn,v.revision,1001,'old-a').ok);
const legacy=old.snapshot();delete legacy.record.matchStats;const resumed=createTacticalSession({seed,saved:legacy});assert.equal(resumed.view().matchStats,null);v=resumed.view();assert.ok(resumed.command('swap',resumed.legalMoves()[0],v.turn,v.revision,1002,'old-b').ok);
assert.equal(resumed.view().matchStats.fromRevision,1);assert.equal(resumed.view().matchStats.throughRevision,2);
console.log('PVP_MATCH_STATS '+JSON.stringify({swaps,allRevisions:true,netDeltas:true,duplicate:true,restore:true,partialLegacy:true,timeout:true,surrender:true}));
