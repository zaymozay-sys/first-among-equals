'use strict';
const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const build=require('./runtime.cjs');
async function test(){
  if(process.env.WIP_TEST_DATABASE!=='disposable')throw Error('CI only');
  const id=process.argv[2],hm=id==='hm';
  assert.ok(['hm','psr'].includes(id));
  const origin=hm?'https://wipgame.ru':'https://wiparena.ru';
  const profile=hm?{coins:10,items:[],loadout:{},xp:10}:{version:1,id:'demo',name:'Hero',faction:'elf',gender:'m',wins:0,xp:10};
  let code;
  let email=randomUUID()+'@example.invalid';
  const key=randomBytes(32),transport={async sendMail(message){
    assert.equal(message.to.address,email);
    assert.equal(message.from.address,'noreply@wipgame.ru');
    assert.ok(message.text.includes(origin.slice(8)));
    assert.ok(message.subject.includes(hm?'Хрупкий мир':'Первый среди равных'));
    code=message.text.match(/^\d{6}$/m)[0];
    return {accepted:[email]};
  }};
  let server=await build(key,transport,id);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    async function call(route,status,cookie='',data){
      const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/'+route,{
        method:data?(route==='save'?'PUT':'POST'):'GET',body:JSON.stringify(data),
        headers:{origin,cookie,'Content-Type':'application/json'}});
      assert.equal(r.status,status,route);
      if(route==='verify'&&status===200)return r.headers.get('set-cookie').split(';')[0];
      return r.json();
    }
    async function signIn(){
      const {challenge}=await call('request',202,'',{email});
      const session=await call('verify',200,'',{challenge,code});
      await call('verify',400,'',{challenge,code});
      return session;
    }
    const desktop=await signIn();
    const {account}=await call('save',200,desktop);
    await call('save',200,desktop,{account,expected:0,profile});
    const db=new (require('pg').Client)({host:'/var/run/postgresql',user:'wip_auth',database:'wip_auth'});
    await db.connect();
    try{await db.query("UPDATE identity_v1.challenges SET created_at=now()-interval '2 minutes' WHERE email=$1",[email])}
    finally{await db.end()}
    const phone=await signIn();
    assert.notEqual(phone,desktop);
    assert.equal((await call('save',200,phone)).save.profile.xp,10);
    await call('save',409,phone,{account,expected:0,profile:{...profile,xp:1}});
    // Run the shipped queue against the real HTTP handler, using separate device storage.
    const {sync}=await import('./accounts/sync.mjs');
    function device(cookie){
      const state=new Map();
      const storage={getItem:k=>state.get(k)??null,setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)};
      let drop=false;
      const request=async(path,options)=>{
        const response=await fetch('http://127.0.0.1:'+server.address().port+path,{
          ...options,headers:{...options.headers,origin,cookie}
        });
        if(drop&&options.method==='PUT'&&response.ok){
          drop=false;
          await response.text();
          throw Error('lost confirmation');
        }
        return response;
      };
      return {open:()=>sync({game:id,account,storage,request}),loseNext:()=>{drop=true}};
    }
    const pc=device(desktop),mobile=device(phone);
    const a=pc.open(),b=mobile.open();
    b.stage(1,{...profile,xp:20});
    mobile.loseNext();
    assert.equal((await b.flush()).state,'retry');
    const resumed=mobile.open();
    assert.deepEqual(await resumed.flush(),{state:'saved',revision:2});
    assert.equal((await a.latest()).profile.xp,20);
    a.stage(2,{...profile,xp:30});
    resumed.stage(2,{...profile,xp:25});
    assert.equal((await a.flush()).revision,3);
    const conflict=await resumed.flush();
    assert.equal(conflict.state,'conflict');
    assert.equal(conflict.remote.profile.xp,30);
    assert.equal(resumed.pending().profile.xp,25);
    assert.deepEqual((await call('history',200,desktop)).history.map(x=>x.revision),[3,2,1]);
    await call('restore',200,desktop,{account,expected:3,source:2});
    assert.equal((await resumed.latest()).profile.xp,20);
    await assert.rejects(resumed.resolve('local',{local:{...profile,xp:25},remote:conflict.remote}),/remote_changed/);
    assert.equal((await a.latest()).revision,4);
    console.log(id,'two-way sync, restart, conflict and restore OK');
    if(!hm){
      const command=(cookie,action,data={},status=200)=>call('arena',status,cookie,{action,...data});
      await command('','status',{},401);
      const {code:invite}=await command(desktop,'create');
      assert.ok(invite);
      await command(phone,'accept',{code:invite},409);
      email=randomUUID()+'@example.invalid';
      const other=await signIn();
      const guest=await command(other,'accept',{code:invite});
      const host=await command(phone,'status');
      assert.equal(host.state,'paired');
      assert.equal(host.id,guest.id);
      assert.deepEqual(host.board,guest.board);
      assert.equal(host.board.length,36);
      const [first,second]=host.seat===0?[phone,other]:[other,phone];
      const {a:x,b:y}=require('./vendor/game-core/src/engine.cjs').legalMoves(host.board.slice())[0];
      const move={id:host.id,revision:0,a:x,b:y};
      await command(second,'move',move,409);
      await command(first,'move',{...move,b:x},422);
      // Two concurrent deliveries of the same revision must commit only once.
      const moveRequest=()=>fetch('http://127.0.0.1:'+server.address().port+'/api/v1/arena',{
        method:'POST',headers:{origin,cookie:first,'Content-Type':'application/json'},
        body:JSON.stringify({action:'move',...move})
      });
      const races=await Promise.all([moveRequest(),moveRequest()]);
      assert.deepEqual(races.map(r=>r.status).sort(),[200,409]);
      const after=await races.find(r=>r.status===200).json();
      await races.find(r=>r.status===409).json();
      await command(first,'move',move,409);
      assert.equal(after.revision,1);
      assert.deepEqual((await command(second,'status')).board,after.board);
      assert.deepEqual((await command(desktop,'status')).board,after.board);
      assert.notEqual(host.seat,guest.seat);
      const live=await command(first,'status');
      const actor=live.turn===(live.seat===0?'left':'right')?first:second,otherActor=actor===first?second:first;
      const before=await command(actor,'status');
      assert.deepEqual(host.fighters[host.seat===0?'left':'right'].bag,{});
      assert.deepEqual(guest.fighters[guest.seat===0?'left':'right'].bag,{});
      await command(actor,'item',{id:before.id,revision:before.revision,key:'luck:10'},422);
      assert.equal(before.fighters[before.seat===0?'right':'left'].bag,undefined);
      const cast={id:before.id,revision:before.revision,spell:'strike'};
      await command(otherActor,'cast',cast,409);
      await command(actor,'cast',{...cast,spell:'not-a-spell'},422);
      const casted=await command(actor,'cast',cast);
      assert.equal(casted.revision,before.revision+1);
      await command(actor,'cast',cast,409);
      assert.deepEqual((await command(otherActor,'status')).hp,casted.hp);
      // Restart the HTTP process equivalent with the same DB and auth key.
      const preRestart=await command(other,'status');
      await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
      server=await build(key,transport,id);
      await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
      const restored=await command(other,'status'),restoredHost=await command(desktop,'status');
      assert.equal(restored.id,preRestart.id);
      assert.equal(restored.revision,preRestart.revision);
      assert.equal(restored.deadlineMs,preRestart.deadlineMs);
      assert.equal(restored.turn,preRestart.turn);
      assert.deepEqual(restored.board,preRestart.board);
      assert.deepEqual(restored.values,preRestart.values);
      assert.deepEqual(restored.fighters,preRestart.fighters);
      assert.deepEqual(restoredHost.board,restored.board);
      await command(actor,'cast',cast,409);
      const final=restored;
      console.log('Arena PostgreSQL: restart preserves field, private bags, clock, revision and participant mapping OK');
      const ended=await command(other,'surrender',{id:guest.id,revision:final.revision});
      assert.equal(ended.result.reason,'surrender');
      assert.equal(ended.result.winner,ended.seat===0?'right':'left');
      await command(other,'surrender',{id:guest.id,revision:ended.revision},409);
      assert.deepEqual((await command(desktop,'status')).result,ended.result);
      assert.equal((await command(other,'leave',{id:guest.id,revision:ended.revision})).state,'idle');
      const retained=await command(desktop,'status');
      assert.deepEqual(retained.result,ended.result);
      assert.equal(retained.rematch.other,'declined');
      assert.equal((await command(desktop,'leave',{id:guest.id,revision:ended.revision})).state,'idle');
      await command(other,'accept',{code:invite},409);
      console.log('Arena: two accounts, three sessions, reconnect, exit and replay OK');
    }
    await call('revoke',200,desktop,{account,target:'others'});
    await call('save',401,phone);
    await call('save',200,desktop);
    console.log(id,'PostgreSQL: two sessions, save, conflict, logout OK');
  }finally{server.close()}
}
test().catch(e=>{console.error(e.message);process.exitCode=1});
