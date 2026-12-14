'use strict';
const assert=require('node:assert/strict');
const Engine=require('../original-battle-dist/js/engine.js');
/* Restriction safety: fog and petrification on stable boards. */
{
  let seed=298;
  const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  let checked=0,single=0;
  const verify=(typ,cols,hidden)=>{
    const before=typ.slice(),result=Engine.restrictionRepair(typ,cols,hidden);
    assert.deepStrictEqual(typ,before);
    const hiddenSet=new Set(hidden),allowedCols=result.clearLock?[]:cols;
    assert.ok(result.reveal.every(i=>hiddenSet.has(i)));
    for(const i of result.reveal)hiddenSet.delete(i);
    const visible=typ.map((v,i)=>hiddenSet.has(i)?-1:v);
    assert.ok(Engine.legalMoves(visible).some(({a,b})=>!hiddenSet.has(a)&&!hiddenSet.has(b)&&!allowedCols.includes(a%6)&&!allowedCols.includes(b%6)));
    if(result.clearLock)assert.ok(!Engine.legalMoves(typ.slice()).some(({a,b})=>!cols.includes(a%6)&&!cols.includes(b%6)));
  };
  const sparse=new Array(36).fill(-1);sparse[0]=0;sparse[1]=0;sparse[8]=0;
  verify(sparse,[2],[0,1,8]);
  for(let k=0;k<10000;k++){
    const typ=new Array(36).fill(-1);
    for(let i=0;i<36;i++){const options=[0,1,2,3].filter(t=>!Engine.makesLine(typ,i,t));typ[i]=options[rnd(options.length)];}
    const legal=Engine.legalMoves(typ.slice());if(!legal.length)continue;
    if(legal.length===1)single++;
    const hidden=Array.from({length:36},(_,i)=>i).filter(()=>rnd(3)===0);
    verify(typ,[rnd(6)],hidden);verify(typ,[],hidden);checked++;
  }
  console.log('restriction safety: '+checked+' random boards, '+single+' single-move boards plus sparse fixture');
}
