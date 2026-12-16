'use strict';
const assert=require('node:assert/strict');
const {createPvpSession}=require('../src/pvp-session.cjs');
const {tideMana,tideYield,tideCollector}=require('../src/pvp-battle.cjs');
for(const value of [1,3,5])for(const bonus of [1,2,3,10])assert.equal(tideMana(value,bonus),value*Math.min(bonus,2));
// The released client uses a single accumulator across all cascade waves.
assert.deepEqual([0,24,25,26,40,56,100].map(tideYield),[0,24,24,25,32,40,40]);
const collect=tideCollector(),sum=xs=>xs.reduce((a,b)=>a+b,0);
assert.equal(sum(collect([0,0,1],[5,5,3],[10,3,2],3,false)),25);
assert.equal(sum(collect([1,2,3],[5,5,5],[10,10,10],3,false)),10);
assert.equal(sum(collect([2,1],[5,5],[10,10],3,false)),5);
assert.equal(sum(collect([0],[5],[10],3,false)),0);
assert.deepEqual(tideCollector()([0,1,3],[1,3,5],[3,3,10],3,true),[0,6,0]);
for(let seed=1;seed<=1000;seed++){
  const c=tideCollector();let raw=0,actual=0;
  for(let wave=0;wave<5;wave++){
    const types=Array.from({length:36},(_,i)=>(seed*17+i*7+wave)%4);
    const values=types.map((_,i)=>[1,3,5][(seed+i+wave)%3]);
    const bonuses=types.map((_,i)=>[0,1,2,3,10][(seed+i*3+wave)%5]);
    const got=c(types,values,bonuses,3,false);
    got.forEach((n,i)=>assert.ok(n>=0&&n<=(types[i]===3?0:values[i]*Math.min(2,bonuses[i]))));
    raw+=sum(types.map((t,i)=>t===3?0:values[i]*Math.min(2,bonuses[i])));
    actual+=sum(got);assert.equal(actual,tideYield(raw));
  }
}
console.log('Tide: pinned PSR 1.1.1 cap, cumulative rounding, per-colour distribution, obsidian/wisp and 5000 waves OK');
const early=createPvpSession({seed:1});
assert.deepEqual(early.view('left').fighters.left.bag,{});
assert.equal(early.view('right').fighters.left.bag,undefined);
assert.equal(early.command('cast',{spell:'tide',from:0,to:1}).ok,false);
assert.equal(early.command('cast',{spell:'strike'},'right',0).ok,false);
assert.equal(early.command('cast',{spell:'strike'},'left',0).ok,true);
assert.equal(early.command('cast',{spell:'strike'},'left',0).ok,false);
assert.deepEqual(early.view('left').board,early.view('right').board);
let tideChecks=0;
for(let seed=1;seed<=100;seed++){
  const g=createPvpSession({seed,level:41}),v=g.view();
  const from=v.board.typ.find(x=>x>=0&&x<3),to=(from+1)%3;
  assert.equal(g.command('cast',{spell:'tide',from,to:from}).ok,false);
  const a=g.command('cast',{spell:'tide',from,to});
  assert.equal(a.ok,true);
  if(a.view.turn==='left'&&!a.view.result){
    const b=g.command('cast',{spell:'tide',from:to,to:from});
    assert.equal(b.ok,false);assert.equal(b.reason,'tide-used');tideChecks++;
  }
}
assert.ok(tideChecks>0);
const factions=['human','dwarf','elf','lizard'],wins={left:0,right:0,draw:0},byFaction=Object.fromEntries(factions.map(f=>[f,{played:0,wins:0,abilities:0}]));
let actions=0,casts=0,abilities=0,tides=0,longest=0,unfinished=0,usedItems=0,earned=0;
for(let i=0;i<1000;i++){
  const left=factions[i%4],right=factions[Math.floor(i/4)%4],level=[1,41,100][Math.floor(i/16)%3];
  const g=createPvpSession({seed:10000+i,level,faction:left,opponentFaction:right});
  byFaction[left].played++;byFaction[right].played++;
  let n=0;
  for(;n<1000;n++){
    const v=g.view(),side=v.turn;if(v.result)break;
    const own=g.view(side),f=own.fighters[side],opts=own.options;
    let out;
    const item=opts.items.find(x=>x.ready);
    if(item&&n%2===0){out=g.command('item',{key:item.key},side,v.revision);if(out.ok)usedItems++;}
    if(!out?.ok&&opts.factionReady){
      const k=f.faction==='elf'?{cell:0}:{};
      out=g.command('faction',k,side,v.revision);
      if(out.ok){abilities++;byFaction[f.faction].abilities++;}
    }
    if(!out?.ok&&n%4===0&&opts.spells.some(s=>s.spell==='tide'&&s.ready)){
      const from=v.board.typ.find(x=>x>=0&&x<3);
      if(from!==undefined){out=g.command('cast',{spell:'tide',from,to:(from+1)%3},side,v.revision);if(out.ok){casts++;tides++;}}
    }
    if(!out?.ok&&n%3===0&&opts.spells.some(s=>s.spell==='strike'&&s.ready)){
      out=g.command('cast',{spell:'strike'},side,v.revision);if(out.ok)casts++;
    }
    if(!out?.ok){
      const moves=g.legalMoves();assert.ok(moves.length,'nonterminal match must have a move');
      out=g.command('swap',moves[(i+n*7)%moves.length],side,v.revision);
    }
    assert.equal(out.ok,true,out.reason);assert.equal(out.view.revision,v.revision+1);
    const a=g.view('left'),b=g.view('right');
    assert.deepEqual(a.board,b.board);assert.equal(a.turn,b.turn);assert.deepEqual(a.result,b.result);
    assert.equal(a.fighters.right.bag,undefined);assert.equal(b.fighters.left.bag,undefined);
    const count=o=>Object.values(o||{}).reduce((s,n)=>s+n,0);
    const old=count(f.bag),after=count(g.view(side).fighters[side].bag);
    if(after>old)earned+=after-old;
    if(a.result){assert.deepEqual(a.fighters.left.bag,{});assert.deepEqual(b.fighters.right.bag,{});}
    actions++;
  }
  longest=Math.max(longest,n);
  const res=g.view().result;
  if(!res){unfinished++;continue;}
  wins[res.winner]++;if(res.winner==='left'||res.winner==='right')byFaction[res.winner==='left'?left:right].wins++;
}
console.log(JSON.stringify({matches:1000,unfinished,actions,casts,tides,abilities,tideChecks,longest,wins,byFaction,usedItems,earned}));
assert.equal(unfinished,0,'1000-action bound exceeded');assert.ok(usedItems>0&&earned>0);
