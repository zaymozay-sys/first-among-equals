'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const arena = require('../vendor/game-core/src/engine.cjs');
const {createBattleRng} = require('../vendor/game-core/src/rng.cjs');

if (!process.argv[2]) throw new Error('Pass the pinned HM checkout path');
const hm = require(path.resolve(process.argv[2],'js/engine.js'));
const chances = {x3:0.12,x5:0.05};
let moves = 0, waves = 0;

function fill(engine,types,values,seed) {
  return engine.fillEmpty(types,values,createBattleRng(seed).next,chances,4);
}
function resolve(engine,board,move,seed) {
  const types = board.types.slice(), values = board.values.slice(), trace = [];
  for (const cells of [types,values]) [cells[move.a],cells[move.b]]=[cells[move.b],cells[move.a]];
  const gains = engine.resolve(types,values,[0,0,0,0],3,(typ,val,bon)=>{
    trace.push([typ.slice(),val.slice(),Array.from(bon)]);
  });
  const refill = fill(engine,types,values,seed);
  return {types,values,gains,extra:!!gains.extra,trace,refill};
}

for (let seed=1;seed<=128;seed++) {
  const board = {types:Array(36).fill(-1),values:Array(36).fill(0)};
  const original = structuredClone(board);
  assert.deepEqual(fill(arena,board.types,board.values,seed),fill(hm,original.types,original.values,seed));
  assert.deepEqual(board,original);
  const legal = hm.legalMoves(original.types);
  assert.deepEqual(arena.legalMoves(board.types),legal);
  for (const move of legal) {
    const expected = resolve(hm,original,move,seed+4096);
    assert.deepEqual(resolve(arena,board,move,seed+4096),expected,'seed '+seed+', move '+JSON.stringify(move));
    moves++;
    waves+=expected.trace.length;
  }
}
assert.ok(moves>0 && waves>moves);
console.log('Board parity: 128 seeded fields, '+moves+' legal swaps and '+waves+' waves match pinned HM.');
