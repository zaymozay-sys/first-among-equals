'use strict';
process.env.WIP_TEST_DATABASE='disposable';
const assert=require('node:assert/strict'),{createTacticalSession}=require('./faction-account-session.cjs'),Engine=require('../vendor/game-core/src/engine.cjs');
function session(faction='human',opponentFaction='elf'){return createTacticalSession({seed:381216,faction,opponentFaction,nowMs:1000});}
let s=session(),v=s.view();
assert.equal(v.deadlineMs,31000);
const m=s.legalMoves()[0];
assert.equal(s.command('swap',m,'left',0,31000,'late').reason,'deadline-expired');
assert.equal(s.expire(30999),false);assert.equal(s.expire(31000),true);
v=s.view();assert.equal(v.revision,1);assert.equal(v.turn,'right');assert.equal(v.deadlineMs,61000);assert.equal(v.streaks.left.skips,1);
assert.equal(s.expire(31000),false);
const saved=s.snapshot();s=createTacticalSession({seed:381216,saved});
assert.deepEqual(s.snapshot(),saved);
while(!s.view().result){const d=s.view().deadlineMs;assert.ok(s.expire(d));}
assert.equal(s.view().result.reason,'timeout-limit');assert.equal(s.view().result.winner,'right');assert.equal(s.view().deadlineMs,null);
s=session();v=s.view();
function wrongMove(s){
 const t=s.view().board.typ,moves=s.legalMoves();
 for(let a=0;a<36;a++)for(const b of [a+1,a+6])if(b<36&&(b!==a+1||a%6!==5)&&t[a]!==t[b]&&!moves.some(m=>m.a===a&&m.b===b||m.b===a&&m.a===b))return {a,b};
 throw Error('no invalid move');
}
const invalid=wrongMove(s),before=v.fighters.left.hp;
let r=s.command('swap',invalid,'left',0,2000,'bad1');assert.ok(r.ok);v=s.view();
assert.ok(v.fighters.left.hp<before);assert.equal(v.streaks.left.invalid,1);assert.equal(v.turn,'right');assert.equal(v.deadlineMs,32000);
const duplicate=s.command('swap',invalid,'left',0,3000,'bad1');assert.ok(duplicate.ok&&duplicate.duplicate);assert.equal(s.view().revision,1);
assert.equal(s.command('swap',invalid,'left',0,3000,'bad2').reason,'stale-revision');
// A free faction action must not extend the original deadline. Inject
// charge only into a private restored fixture, never into a real account.
for(const faction of ['human','dwarf','elf','lizard']){
 let x=session(faction),snap=x.snapshot();snap.record.state.fighters.left.charge=15;
 x=createTacticalSession({seed:381216,saved:snap});
 const v=x.view(),T=require('./faction-tactical-rules.cjs');let target={};
 if(faction==='dwarf')target={cells:v.board.typ.flatMap((t,i)=>t===3?[i]:[]).slice(0,2)};
 if(faction==='elf'){const b=v.board.typ.map((type,i)=>type<0?null:{id:i,type,value:v.board.val[i]});outer:for(let i=0;i<30;i++)if(i%6!==5)for(const dir of [1,-1])if(T.wind(b,i,dir)){target={cell:i,dir};break outer;}}
 const out=x.command('faction',target,'left',0,30000,'ability');assert.ok(out.ok,JSON.stringify(out));
 assert.equal(x.view().deadlineMs,31000);assert.equal(x.view().turn,'left');
 assert.equal(x.expire(31000),true);assert.equal(x.view().turn,'right');
 assert.equal(x.view().fighters.left.factionUsed,false);
}
console.log('TACTICAL_TIMED_ARENA '+JSON.stringify({timeoutLimit:true,invalidPenalty:true,duplicate:true,restart:true,freeAbilities:4,deadlineUnchanged:true}));
