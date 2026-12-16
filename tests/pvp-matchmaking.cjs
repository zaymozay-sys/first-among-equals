'use strict';
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {createQueue}=require('../src/queue.cjs');
const {createPvpSession}=require('../src/pvp-session.cjs');
const {calculate,expected,windowAt}=require('../src/elo.cjs');
const q=createQueue(()=>0);
assert.equal(expected(1000,1000),.5);
assert.deepEqual(calculate(1000,1000,1),{left:1016,right:984,delta:16});
assert.equal(calculate(1200,800,1).delta,3);
assert.equal(calculate(1000,1000,.5).delta,0);
assert.throws(()=>calculate(1000,1000,2));
assert.equal(windowAt(40000),300);
assert(q.join('a',0,1000,'elf'));
assert(q.join('a',500,1500,'dwarf'));
assert.deepEqual(q.searching('a',500),{since:0,until:60000,rating:1000,faction:'elf'});
assert(q.join('b',0,1240));assert.equal(q.pair(500),null);
assert(q.join('c',500,1040,'lizard'));
const pair=q.pair(500);assert.deepEqual([...pair.players].sort(),['a','c']);
assert.equal(pair.factions[pair.players.indexOf('a')],'elf');
assert(!q.join('a',600));assert(q.finish(pair));assert(q.join('a',1000,1000));
assert.equal(q.pair(1000),null);assert(q.pair(41000));
const expiry=createQueue();assert(expiry.join('a',0));assert(expiry.join('a',59000));assert.equal(expiry.searching('a',60000),null);
console.log('Elo calculation (no persistence), closest rating, widening, idempotent join, queue expiry OK');
async function network(){
  let now=1000;
  const server=createServer(require('../ops/psr/arena.cjs')(null,async t=>t[0],()=>now,createQueue,createPvpSession));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  async function call(id,action,payload={},status=200){
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/arena',{method:'POST',headers:{origin:'https://wiparena.ru','content-type':'application/json',cookie:'__Host-wip='+id.repeat(64)},body:JSON.stringify({action,...payload})});
    assert.equal(response.status,status,action);return response.json();
  }
  try{
    assert.equal((await call('a','search',{faction:'elf',rating:9999})).state,'searching');
    now+=1000;
    assert.equal((await call('a','search',{faction:'human'})).seconds,59);
    await call('a','create',{},409);
    const b=await call('b','search',{faction:'dwarf'});
    const a=await call('a','status');
    assert.equal(a.state,'paired');assert.equal(a.mode,'search');assert.equal(a.id,b.id);
    assert.deepEqual(a.board,b.board);assert.equal(a.fighters[a.seat===0?'left':'right'].faction,'elf');
    await call('a','cancel-search',{},409);
    await call('a','search',{},409);
    const end=await call('a','surrender',{id:a.id,revision:0});
    await call('a','leave',{id:a.id,revision:end.revision});
    await call('b','leave',{id:b.id,revision:end.revision});
    assert.equal((await call('c','search')).state,'searching');
    assert.equal((await call('c','cancel-search')).state,'idle');
    assert.equal((await call('c','cancel-search')).state,'idle');
    assert.equal((await call('d','search')).state,'searching');
    now+=60000;assert.equal((await call('d','status')).state,'idle');
    console.log('Search API: real two sessions, ignored rating input, cancel, repeat, reconnect, expiry OK');
  }finally{await new Promise(r=>server.close(r));}
}
network().catch(e=>{console.error(e);process.exitCode=1});
