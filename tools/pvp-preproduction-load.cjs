'use strict';
// Disposable local PostgreSQL only. Never accept a host or production credentials.
process.env.WIP_TEST_DATABASE='disposable';
const assert=require('node:assert/strict'),{Pool}=require('pg'),{createServer}=require('node:http'),{performance}=require('node:perf_hooks'),fs=require('node:fs');
const {createArenaStore}=require('../ops/psr/arena-store.cjs'),{createQueue}=require('../src/queue.cjs'),{createTacticalSession}=require('./faction-account-session.cjs');
const DB='wip_pvp_load_qa',ROLE=DB,origin='https://wiparena.ru',now=1000;
const quant=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*p)-1)]||0;
const summary=a=>({n:a.length,medianMs:quant(a,.5),p95Ms:quant(a,.95),p99Ms:quant(a,.99),maxMs:Math.max(0,...a)});
(async()=>{
 if(process.env.WIP_LOAD_DATABASE!=='disposable'||process.env.PGHOST||process.env.PGDATABASE||process.env.PGUSER||process.env.PGPASSWORD||process.env.DATABASE_URL)throw Error('Disposable local load test only');
 const db=new Pool({host:'/var/run/postgresql',database:DB,user:ROLE,max:8,statement_timeout:120000,connectionTimeoutMillis:120000});
 let queries=0;
 const measured={async connect(){const c=await db.connect();return {query(...args){queries++;return c.query(...args);},release:()=>c.release()};}};
 const monitor=new Pool({host:'/var/run/postgresql',database:DB,user:ROLE,max:1,statement_timeout:10000});
 let server,clock=now,readsFast=0;
 try{
 const {rows:[identity]}=await db.query('SELECT current_database() AS db,current_user AS role');
 assert.deepEqual(identity,{db:DB,role:ROLE});
 const legacy=await createArenaStore(measured),mode=process.env.WIP_LOAD_STORAGE||'singleton';
 assert.ok(['singleton','rooms'].includes(mode));
 const store=mode==='rooms'?await require('../ops/psr/arena-room-store.cjs').createRoomStore(measured):legacy;
 if(mode==='rooms'){
  const {rows:[r]}=await db.query('SELECT snapshot FROM arena_v1.state WHERE singleton=true');
  if(r.snapshot.version===1){await store.importSnapshot(r.snapshot);assert.deepEqual(await store.exportSnapshot(),r.snapshot);}
 }
 const optimized={run:store.run,async readRoom(user){readsFast++;return store.readRoom(user);},...(store.runRoom?{runRoom:store.runRoom}:{})};
 const players=new Map(),handler=require('../ops/psr/arena.cjs')((req,res)=>{res.writeHead(404);res.end();},async token=>players.get(token),()=>clock,createQueue,createTacticalSession,optimized,true);
 server=createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/api/v1/arena';
 const call=async(id,payload)=>{const start=performance.now();const r=await fetch(url,{method:'POST',headers:{origin,cookie:'__Host-wip='+id.toString(16).padStart(64,'0'),'content-type':'application/json'},body:JSON.stringify(payload)});const data=await r.json();return {ms:performance.now()-start,status:r.status,data};};
 const reports=[];let lastFixtures;
 for(const count of [2,10,20,50,100,200,500]){
  players.clear();const q=createQueue(()=>1),rooms=[],fixtures=[];
  for(let i=0;i<count;i++)players.set(i.toString(16).padStart(64,'0'),'qa-'+i);
  for(let i=0;i<count;i+=2){
   const a='qa-'+i,b='qa-'+(i+1),room=q.accept(b,q.invite(a,now),now);
   const factions=['human','lizard'],game=createTacticalSession({seed:room.seed,faction:factions[0],opponentFaction:factions[1],nowMs:now});
   rooms.push({room,game:game.snapshot(),factions,votes:['pending','pending'],end:null});
   const m=game.legalMoves()[0];assert.ok(m);
   fixtures.push({id:i,match:room.id,move:{action:'move',id:room.id,revision:0,requestId:'load-'+i,a:m.a,b:m.b}});
  }
  await store.run(()=>({response:null,snapshot:{version:1,queue:q.snapshot(),choices:[],rooms}}));
  lastFixtures=fixtures;
  const beforeQ=queries,beforeFast=readsFast,mem0=process.memoryUsage().rss,cpu0=process.cpuUsage(),t0=performance.now();
  let maxRss=mem0,maxWait=0,sampling=false,samples=0;
  const timer=setInterval(async()=>{maxRss=Math.max(maxRss,process.memoryUsage().rss);if(sampling)return;sampling=true;try{const {rows:[r]}=await monitor.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'");maxWait=Math.max(maxWait,r.n);samples++;}catch{}finally{sampling=false;}},100);
  let results,reads;
  try{
   results=await Promise.all(fixtures.map(f=>call(f.id,f.move)));
   reads=await Promise.all(Array.from({length:count},(_,i)=>call(i,{action:'status'})));
  }finally{clearInterval(timer);}
  const elapsed=performance.now()-t0,cpu=process.cpuUsage(cpu0);
  assert.equal(readsFast-beforeFast,count);assert.equal(queries-beforeQ,count*(mode==='rooms'?4:3),'expected 6 or 4 SQL operations per move and one per status');
  const errors=results.filter(x=>x.status!==200).length+reads.filter(x=>x.status!==200).length;
  let desync=0;
  for(let i=0;i<fixtures.length;i++){const a=reads[2*i].data,b=reads[2*i+1].data;if(a.revision!==1||b.revision!==1||a.id!==b.id||JSON.stringify(a.board)!==JSON.stringify(b.board)||JSON.stringify(a.hp)!==JSON.stringify(b.hp))desync++;}
  const {rows:[size]}=await db.query(mode==='rooms'?'SELECT coalesce(sum(pg_column_size(item)),0)::int AS stored,coalesce(sum(octet_length(item::text)),0)::int AS json FROM arena_v2.rooms':'SELECT pg_column_size(snapshot)::int AS stored,octet_length(snapshot::text)::int AS json FROM arena_v1.state WHERE singleton=true');
  const row={mode,players:count,battles:count/2,move:summary(results.map(x=>x.ms)),status:summary(reads.map(x=>x.ms)),elapsedMs:elapsed,cpuMs:(cpu.user+cpu.system)/1000,processCpuPercent:(cpu.user+cpu.system)/1000/elapsed*100,rssBefore:mem0,rssPeak:Math.max(maxRss,process.memoryUsage().rss),queries:queries-beforeQ,lockWaitMaxSample:maxWait,lockSamples:samples,jsonBytes:size.json,storedBytes:size.stored,errors,desync};
  reports.push(row);console.log('PVP_LOAD '+JSON.stringify(row));
 }
 if(mode==='rooms'){
  const prior=await store.exportSnapshot(),first=lastFixtures[0];
  const repeat=await Promise.all([call(first.id,first.move),call(first.id,first.move)]);
  assert.ok(repeat.every(x=>x.status===200&&x.data.revision===1));assert.deepEqual(await store.exportSnapshot(),prior);
  await assert.rejects(store.runRoom('qa-0',s=>{s.queue.active=[];return {response:null,snapshot:s};}));
  assert.deepEqual(await store.exportSnapshot(),prior);
  await legacy.run(()=>({response:null,snapshot:prior}));
  const {rows:[back]}=await db.query('SELECT snapshot FROM arena_v1.state WHERE singleton=true');
  assert.deepEqual(back.snapshot,prior);
  assert.equal(await store.readRoom('unknown-account'),null);
  console.log('PVP_ROOM_MIGRATION '+JSON.stringify({import:true,export:true,reverse:true,concurrentReplay:true,rollback:true}));
 }
 // Verify expired rooms still use the transaction and cannot bypass timeouts.
 const before=await call(0,{action:'status'});assert.equal(before.status,200);
 clock=before.data.deadlineMs??(now+300001);
 const previousQ=queries,expired=await call(0,{action:'status'});assert.equal(expired.status,200);
 assert.ok(queries-previousQ>=5,'expiry must fall back to transactional dispatcher');
 assert.ok(expired.data.state==='idle'||expired.data.revision>before.data.revision);
 assert.equal(await store.readRoom('unknown-account'),null);
 console.log('PVP_FAST_STATUS '+JSON.stringify({readOnlyQueries:1,expiryFallback:true,unknownAccount:true}));
 fs.writeFileSync(mode==='rooms'?'pvp-room-load-results.json':'pvp-load-results.json',JSON.stringify({scope:'isolated local PostgreSQL, synthetic accounts, fixed logical time, one simultaneous move per match then one status per player',reports},null,2));
 assert.ok(reports.every(x=>x.errors===0&&x.desync===0),'errors or desync in load matrix');
 }finally{if(server)await new Promise(r=>server.close(r));await monitor.end();await db.end();}
})().catch(e=>{console.error(e);process.exitCode=1;});
