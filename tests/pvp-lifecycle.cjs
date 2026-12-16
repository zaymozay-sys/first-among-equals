'use strict';
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {createQueue}=require('../src/queue.cjs');
const {createPvpSession}=require('../src/pvp-session.cjs');
const arena=require('../ops/psr/arena.cjs');
async function main(){
  let time=1000;
  const server=createServer(arena(null,async t=>t[0],()=>time,createQueue,createPvpSession));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  async function call(user,action,body={},status=200){
    const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/arena',{method:'POST',headers:{origin:'https://wiparena.ru','content-type':'application/json',cookie:'__Host-wip='+user.repeat(64)},body:JSON.stringify({action,...body})});
    assert.equal(r.status,status,action);return r.json();
  }
  try{
    const invite=await call('a','create',{faction:'elf'});
    const b=await call('b','accept',{code:invite.code,faction:'dwarf'}),a=await call('a','status');
    const command={id:a.id,revision:a.revision};
    await call('c','surrender',command,409);
    await call('a','rematch',command,409);
    await call('b','surrender',{...command,revision:99},409);
    const end=await call('b','surrender',command);
    const result={winner:b.seat===0?'right':'left',reason:'surrender'};
    assert.deepEqual(end.result,result);
    const fin={id:a.id,revision:end.revision};
    await call('b','surrender',fin,409);
    await call('a','cast',{...fin,spell:'strike'},409);
    assert.deepEqual((await call('a','status')).result,result);
    assert.deepEqual(end.fighters[b.seat===0?'left':'right'].bag,{});
    assert.equal((await call('a','rematch',fin)).rematch.mine,'accepted');
    await call('a','rematch',fin); // repeated offer is idempotent
    const newB=await call('b','rematch',fin),newA=await call('a','status');
    assert.notEqual(newB.id,b.id);assert.equal(newA.id,newB.id);
    assert.notEqual(newA.seat,a.seat);assert.equal(newA.revision,0);
    assert.deepEqual(newA.board,newB.board);
    assert.equal(newA.fighters[newA.seat===0?'left':'right'].faction,'elf');
    assert.deepEqual(newA.fighters[newA.seat===0?'left':'right'].bag,{});
    await call('a','surrender',fin,409);
    const end2=await call('a','surrender',{id:newA.id,revision:0});
    const fin2={id:newA.id,revision:end2.revision};
    await call('b','decline',fin2);
    await call('a','rematch',fin2,409);
    assert.equal((await call('a','leave',fin2)).state,'idle');
    assert.equal((await call('b','status')).rematch.other,'declined');
    const newInvite=await call('a','create');
    assert.ok(newInvite.code);
    time+=300001;
    assert.equal((await call('b','status')).state,'idle');
    assert.equal((await call('a','status')).state,'idle');
    console.log('Lifecycle: stale/foreign commands, surrender, immutable result, mutual rematch, seat rotation, refusal, independent exit and expiry OK');
  }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1});
