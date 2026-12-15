import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sync, autosave} from '../cloud-source/server/accounts/sync.mjs';

function setup(){
  const server = {account:'player', save:null, loseReply:false};
  async function request(url, opts){
    assert.equal(url, '/api/v1/save');
    const reply = (status, data={}) => Response.json(data,{status});
    const {account,save} = server;
    if (!opts.method) return reply(200,{account,save});
    const body = JSON.parse(opts.body);
    if (account !== body.account) return reply(401);
    if (body.expected !== (save?.revision ?? 0)) return reply(409);
    server.save = {revision:body.expected+1, profile:body.profile};
    if (server.loseReply) {
      server.loseReply=false;
      throw Error('connection lost after commit');
    }
    return reply(200,{account,revision:server.save.revision});
  }
  function device(){
    const map=new Map();
    const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
    return {game:'psr',account:'player',storage,request};
  }
  return {server,device};
}

for (const choice of ['local','remote']) test('Two devices choose '+choice, async()=>{
  const {server,device}=setup();
  const phone=sync(device()), pc=sync(device());
  phone.stage(0,{level:2});
  pc.stage(0,{level:3});
  await phone.flush();
  const {state,remote}=await pc.flush();
  assert.equal(state,'conflict');
  let applied;
  const result=await pc.resolve(choice,{local:{level:3},remote},p=>{applied=p;return true});
  assert.equal(result.state,'saved');
  assert.equal(pc.pending(),null);
  assert.equal(server.save.profile.level,choice==='local'?3:2);
  assert.equal(applied?.level,choice==='local'?undefined:2);
  assert.deepEqual(await phone.latest(),server.save);
});

test('An outdated choice cannot overwrite newer progress',async()=>{
  const {device,server}=setup();
  const a=sync(device()), b=sync(device());
  a.stage(0,{level:4});
  await a.flush();
  b.stage(0,{level:3});
  const {remote}=await b.flush();
  a.stage(1,{level:5});
  await a.flush();
  await assert.rejects(b.resolve('local',{remote,local:{level:3}}),/remote_changed/);
  assert.equal(server.save.profile.level,5);
  assert.equal(b.pending().profile.level,3);
});

test('Restart after lost confirmation preserves later rewards exactly once',async()=>{
  const {device,server}=setup();
  const options=device(), a=sync(options);
  server.loseReply=true;
  a.stage(0,{coins:10});
  assert.equal((await a.flush()).state,'retry');
  a.append(0,{coins:15});
  const restarted=sync(options);
  assert.deepEqual(await restarted.flush(),{state:'saved',revision:2});
  assert.equal(server.save.profile.coins,15);
  assert.equal(restarted.pending(),null);
});

test('Changed login keeps pending data isolated',async()=>{
  const {device,server}=setup();
  const options=device(), a=sync(options);
  a.stage(0,{coins:10});
  server.account='other';
  assert.equal((await a.flush()).state,'login');
  assert.equal(sync({...options,account:'other'}).pending(),null);
  assert.equal(a.pending().profile.coins,10);
  assert.equal(server.save,null);
});

test('Only completed battles can update progress',async t=>{
  const {device,server}=setup();
  const a=autosave({...device(),events:new EventTarget(),revision:0});
  t.after(()=>a.stop());
  for(const key of ['battle','activeBattle','ticket']) assert.equal(a.capture({[key]:true}),false);
  assert.equal(a.pending(),null);
  assert.equal(a.capture({coins:5}),true);
  await a.send();
  assert.equal(server.save.profile.coins,5);
});
