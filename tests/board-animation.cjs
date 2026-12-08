'use strict';
const assert=require('node:assert/strict'),{frames}=require('../src/board-animation.cjs'),{createSession}=require('../src/session.cjs');
let actions=0,waves=0,falls=0,shifts=0;
for(let seed=1;seed<=12;seed++){
 const s=createSession({seed,level:15,monsterId:'rat',monsterLevel:15});
 for(let i=0;i<30&&!s.view().result;i++){
  const m=s.legalMoves()[0];assert.ok(m);
  const r=s.command('swap',m);assert.ok(r.ok);
  const after=s.view(),f=r.animation;
  assert.equal(f[0].kind,'swap');
  assert.ok(f.some(x=>x.kind==='clear'));
  assert.deepEqual(f.at(-1).board,after.board);
  for(const frame of f){assert.equal(frame.board.typ.length,36);assert.equal(frame.board.val.length,36);if(frame.kind==='clear')waves++;if(frame.kind==='down')falls++;if(frame.kind==='right')shifts++;}
  actions++;
 }
}
assert.ok(waves>=actions&&falls>0&&shifts>0);
const start={typ:Array(36).fill(0),val:Array(36).fill(1)};start.typ[0]=1;
const invalid=frames(start,start,[{kind:'invalid-swap',a:0,b:1}]);assert.deepEqual(invalid.map(f=>f.kind),['swap','return']);assert.deepEqual(invalid.at(-1).board,start);
const concealed=structuredClone(start);concealed.typ[0]=null;concealed.val[0]=null;
assert.deepEqual(frames(concealed,start,[{kind:'swap',a:0,b:1}]),[]);
const changed=structuredClone(start);for(const i of [0,1,6])changed.val[i]+=2;
const temper=frames(start,changed,[{kind:'spell',spell:'temper'}],{cell:0});assert.equal(temper[0].kind,'change');assert.deepEqual(temper[0].board,changed);
assert.equal(frames(start,start,[{kind:'spell',spell:'lightning'}])[0].kind,'lightning');
console.log('Board playback: '+actions+' legal swaps, '+waves+' real waves, '+falls+' falls, '+shifts+' shifts, invalid rollback, concealment and spell frames.');
