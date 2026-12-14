'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const load=name=>require(path.resolve(process.argv[2],'js',name+'.js'));
const E=load('engine'),B=load('balance');
const rng=require('../vendor/game-core/src/rng.cjs').createBattleRng(14122026);
const variants={current:n=>n,hard30:n=>Math.min(30,n),early:n=>Math.min(36,n,18+Math.floor((n-18)/2)),hm:n=>Math.min(40,n,24+Math.floor((n-24)/2)),late:n=>Math.min(44,n,28+Math.floor((n-28)/2))};
// Run against the built original-battle-dist directory.
const C=load('combat');
for(const haste of [false,true]){
 const f={prepUsed:{tide:true},buffs:[],haste};
 assert.ok(C.finishAction(f,!haste).extra);
 assert.equal(C.preparedSpellAvailable(f,'tide'),false);
 f.prepUsed={};
 assert.equal(C.preparedSpellAvailable(f,'tide'),true);
}
assert.deepEqual(C.tideCollector()([0,1,2,3],[1,3,5,5],[6,4,1,3],3,true),[0,6,5,0]);
const boards=[];
for(let i=0;i<10000;i++){
 const t=Array(E.N**2).fill(-1),v=t.slice();
 E.fillEmpty(t,v,()=>rng.next(),B.board.multiplierChance);
 const choices=[];
 for(let a=0;a<3;a++)for(let b=a+1;b<3;b++){
  // Both directions produce identical matches and total mana.
  const types=t.map(x=>x===a?b:x);
  const line=E.longestLine(types,b);
  let raw=0,actual=0; const collect=C.tideCollector();
  E.resolve(types,v.slice(),[0,0,0,0],3,(ts,vs,bon)=>{
   actual+=collect(ts,vs,bon,3,false).reduce((x,y)=>x+y,0);
   bon.forEach((m,j)=>{if(ts[j]!==3&&m)raw+=vs[j]*Math.min(2,m)});
  });
  assert.equal(actual,variants.hm(raw));
  choices.push({raw,line});
 }
 boards.push(choices.sort((a,b)=>b.raw-a.raw));
}
const mean=arr=>+(arr.reduce((a,b)=>a+b,0)/arr.length).toFixed(3);
for(const [name,f] of Object.entries(variants)){
 const best=boards.map(c=>f(c[0].raw));
 const six=boards.flat().filter(c=>c.line>=6);
 console.log(name,{mean:mean(best),max:Math.max(...best),cap:best.filter(n=>n===f(Infinity)).length,
 unique:boards.filter(([a,b])=>f(a.raw)>f(b.raw)).length,
 six:mean(six.map(c=>f(c.raw))),sixCount:six.length,random:mean(boards.flat().map(c=>f(c.raw)))});
}
