'use strict';
process.env.WIP_TEST_DATABASE='disposable';
const assert=require('node:assert/strict'),{Pool}=require('pg'),{createServer}=require('node:http'),{createRoomStore}=require('../ops/psr/arena-room-store.cjs'),{createQueue}=require('../src/queue.cjs'),{createTacticalSession}=require('./faction-account-session.cjs');
(async()=>{
 if(process.env.WIP_LOAD_DATABASE!=='disposable'||process.env.PGHOST||process.env.PGDATABASE||process.env.PGUSER||process.env.PGPASSWORD||process.env.DATABASE_URL)throw Error('disposable only');
 const db=new Pool({host:'/var/run/postgresql',database:'wip_pvp_load_qa',user:'wip_pvp_load_qa',max:4});
 const a='archive-a',b='archive-b',c='archive-outsider',accounts=[a,b,c],origin='https://wiparena.ru';
 let server,clock=1000,store;
 async function start(){
  store=await createRoomStore(db);
  const handler=require('../ops/psr/arena.cjs')((q,r)=>{r.writeHead(404);r.end();},async token=>accounts[Number(token[0])-1],()=>clock,createQueue,createTacticalSession,store,true);
  server=createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 }
 const stop=async()=>{if(server){await new Promise(r=>server.close(r));server=null;}};
 const call=async(who,action,extra={},expected=200)=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/arena',{method:'POST',headers:{origin,cookie:'__Host-wip='+String(who).repeat(64),'content-type':'application/json'},body:JSON.stringify({action,...extra})});
  assert.equal(r.status,expected,action);return r.json();
 };
 const histories=async id=>(await call(id,'history')).history;
 try{
  await start();await store.importSnapshot({version:1,queue:{waiting:[],invites:[],active:[]},choices:[],rooms:[]});
  const inv=await call(1,'create',{faction:'human'}),joined=await call(2,'accept',{code:inv.code,faction:'dwarf'}),first=await call(1,'status');
  await call(1,'surrender',{id:first.id,revision:first.revision});
  let h=await histories(1),g=await histories(2);
  assert.equal(h.length,1);assert.equal(g.length,1);assert.equal(h[0].id,joined.id);assert.equal(h[0].eloPreview,null);assert.notEqual(h[0].seat,g[0].seat);assert.deepEqual(await histories(3),[]);
  assert.ok(!JSON.stringify(h).includes(a)&&!JSON.stringify(h).includes(b));
  await call(1,'leave',{id:first.id,revision:first.revision+1});await call(2,'leave',{id:first.id,revision:first.revision+1});
  assert.equal((await histories(1)).length,1);
  await call(1,'search',{faction:'human'});await call(2,'search',{faction:'lizard'});
  const v=await call(1,'status');assert.equal(v.mode,'search');assert.notEqual(v.id,first.id);
  // Private test fixture only: make next strike finish a match.
  await store.run(s=>{const item=s.rooms.find(x=>x.room.id===v.id),st=item.game.record.state;st.fighters.right.hp=1;for(const k of ['ruby','sapphire','emerald'])st.fighters.left.counts[k]=100;return {response:null,snapshot:s};});
  const actor=v.seat===0?1:2,cmd={id:v.id,revision:0,requestId:'archive-strike',spell:'strike'};
  const finished=await call(actor,'cast',cmd);assert.equal(finished.result.winner,'left');
  await call(actor,'cast',cmd);
  h=await histories(1);assert.equal(h.length,2);
  const rated=h.find(x=>x.id===v.id);assert.deepEqual(rated.eloPreview,{base:1000,left:1016,right:984,delta:16});assert.equal(rated.stats.left.casts,1);
  await stop();await start();assert.deepEqual(await histories(1),h);
  clock+=400000;await call(1,'status');assert.deepEqual(await histories(1),h);
  // Result and room write must roll back together on conflict.
  const count=await db.query('SELECT count(*)::int AS n FROM arena_v2.results');
  await assert.rejects(store.run(s=>({response:null,snapshot:s,completed:[{room:{id:v.id,players:[a,b],kind:'search'},game:{record:{state:{result:{winner:'right',reason:'hp'},revision:1,ruleId:'wrong',fighters:{left:{faction:'human',hp:0},right:{faction:'lizard',hp:10}}}}},end:301000}]})));
  assert.equal((await db.query('SELECT count(*)::int AS n FROM arena_v2.results')).rows[0].n,count.rows[0].n);
  assert.deepEqual(await histories(1),h);
  console.log('PVP_RESULT_ARCHIVE '+JSON.stringify({private:true,search:true,eloPreview:true,replay:true,restart:true,ttl:true,outsider:true,conflictRollback:true}));
 }finally{await stop();await db.end();}
})().catch(e=>{console.error(e);process.exitCode=1;});
