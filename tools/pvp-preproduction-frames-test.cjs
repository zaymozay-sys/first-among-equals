'use strict';
process.env.WIP_TEST_DATABASE='disposable';
const assert=require('node:assert/strict'),{createTacticalSession}=require('./faction-account-session.cjs'),Engine=require('../vendor/game-core/src/engine.cjs');
let count=0,frames=0,clears=0,moves=0,truncated=0;
for(let seed=381216;seed<381248;seed++){
 let s=createTacticalSession({seed,nowMs:1000});
 for(let k=0;k<8&&!s.view().result;k++){
  const v=s.view(),m=s.legalMoves()[0];assert.ok(m);
  const r=s.command('swap',m,v.turn,v.revision,1001+k,'frame-'+k);assert.ok(r.ok,r.reason);
  const next=s.view(),p=next.publicFrames;assert.equal(p.revision,next.revision);assert.deepEqual(p,s.view('right').publicFrames);
  assert.ok(p.frames.length>0&&p.frames.length<=12);assert.equal(p.frames[0].stage,'swap');
  let typ=v.board.typ.slice(),val=v.board.val.slice();
  for(const f of p.frames){
   assert.equal(f.typ.length,36);assert.equal(f.val.length,36);assert.equal(f.runes.length,36);
   if(f.stage==='swap'){[typ[m.a],typ[m.b]]=[typ[m.b],typ[m.a]];[val[m.a],val[m.b]]=[val[m.b],val[m.a]];assert.deepEqual(f.typ,typ);assert.deepEqual(f.val,val);}
   if(f.stage==='match'){assert.deepEqual(f.typ,typ);assert.deepEqual(f.val,val);const bon=Engine.matchWave(typ,val,3);assert.ok(bon);assert.deepEqual(f.cells,Array.from(bon,(x,i)=>x?i:-1).filter(i=>i>=0));}
   if(f.stage==='clear'){for(const i of p.frames[p.frames.indexOf(f)-1].cells){typ[i]=-1;val[i]=0;}assert.deepEqual(f.typ,typ);assert.deepEqual(f.val,val);clears++;}
   if(f.stage==='down'||f.stage==='right'){assert.deepEqual(f.moves,Engine.compactMoves(typ,f.stage));for(const [a,b] of f.moves){typ[b]=typ[a];val[b]=val[a];typ[a]=-1;val[a]=0;moves++;}assert.deepEqual(f.typ,typ);assert.deepEqual(f.val,val);}
   if(f.stage==='refill'){assert.ok(Engine.hasMoves(f.typ));assert.ok(!Engine.bonusMap(f.typ));}
   typ=f.typ.slice();val=f.val.slice();frames++;
  }
  if(p.truncated)truncated++;
  else{assert.deepEqual(typ,next.board.typ);assert.deepEqual(val,next.board.val);}
  const snapshot=s.snapshot();s=createTacticalSession({seed,saved:snapshot});assert.deepEqual(s.view().publicFrames,p);
  assert.ok(s.command('swap',m,v.turn,v.revision,1001+k,'frame-'+k).duplicate);assert.deepEqual(s.snapshot(),snapshot);
  count++;
 }
}
assert.ok(count>100&&clears>0&&moves>0);
console.log('PREPRODUCTION_FRAMES '+JSON.stringify({commands:count,frames,clears,moves,truncated,restore:true,duplicate:true,finalParity:true}));
