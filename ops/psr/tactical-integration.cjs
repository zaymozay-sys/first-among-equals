'use strict';
const assert=require('node:assert/strict'),{randomBytes,randomUUID}=require('node:crypto'),build=require('./runtime.cjs');
(async()=>{
 if(process.env.WIP_TEST_DATABASE!=='disposable')throw Error('CI only');
 const origin='https://wiparena.ru',key=randomBytes(32);let code,email;
 const transport={async sendMail(msg){assert.equal(msg.to.address,email);code=msg.text.match(/^\d{6}$/m)[0];return {accepted:[email]};}};
 let server=await build(key,transport,'psr',{tacticalQA:true});
 const start=()=>new Promise(r=>server.listen(0,'127.0.0.1',r));
 const stop=()=>new Promise((r,j)=>server.close(e=>e?j(e):r()));
 await start();
 const req=async(route,cookie,data,status=200)=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/'+route,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(data)});
  const body=await r.json();assert.equal(r.status,status,route+' '+JSON.stringify(body));return {body,cookie:r.headers.get('set-cookie')?.split(';')[0]};
 };
 const login=async address=>{email=address;const {body}=await req('request','',{email},202);return (await req('verify','',{challenge:body.challenge,code})).cookie;};
 const arena=async(cookie,action,payload={},status=200)=>(await req('arena',cookie,{action,...payload},status)).body;
 const address=randomUUID()+'@example.invalid';
 try{
  const a=await login(address),b=await login(randomUUID()+'@example.invalid'),outsider=await login(randomUUID()+'@example.invalid');
  await arena('','status',{},401);
  const invitation=await arena(a,'create',{faction:'dwarf'});assert.ok(invitation.code);
  await arena(a,'accept',{code:invitation.code},409);
  const guest=await arena(b,'accept',{code:invitation.code,faction:'elf'}),host=await arena(a,'status');
  assert.equal(host.id,guest.id);assert.equal(host.protocol,2);assert.equal(guest.protocol,2);assert.notEqual(host.seat,guest.seat);
  assert.deepEqual(host.board,guest.board);assert.deepEqual(host.runes,guest.runes);assert.equal(host.runes.length,36);
  const bySide=host.seat===0?{left:a,right:b}:{left:b,right:a};
  const current=()=>arena(a,'status');
  let v=host,seq=0,accepted=0;
  const Engine=require('./vendor/game-core/src/engine.cjs');
  const T=require('./tools/faction-tactical-rules.cjs');
  const activated=new Set();
  const sync=async()=>{const x=await arena(a,'status'),y=await arena(b,'status');assert.equal(x.revision,y.revision);assert.deepEqual(x.board,y.board);assert.deepEqual(x.runes,y.runes);assert.deepEqual(x.hp,y.hp);assert.equal(x.turn,y.turn);assert.equal(x.fighters[x.seat===0?'right':'left'].bag,undefined);assert.equal(y.fighters[y.seat===0?'right':'left'].bag,undefined);return x;};
  const m=Engine.legalMoves(v.board.slice())[0];assert.ok(m);
  const first={id:v.id,revision:v.revision,requestId:'race',a:m.a,b:m.b};
  await arena(outsider,'move',first,409);
  await arena(bySide[v.turn==='left'?'right':'left'],'move',first,409);
  const actor=bySide[v.turn];
  const pair=await Promise.all([arena(actor,'move',first),arena(actor,'move',first)]);
  assert.equal(pair[0].revision,1);assert.equal(pair[1].revision,1);accepted++;v=await sync();
  await arena(actor,'move',{...first,b:first.a},409);
  for(let k=0;k<100&&!v.result;k++){
   const side=v.turn,cookie=bySide[side],f=v.fighters[side],base={id:v.id,revision:v.revision,requestId:'step-'+(++seq)};
   let payload=null;
   if(v.options.factionReady&&f.charge>=15&&!activated.has(f.faction)){
    if(f.faction==='dwarf'){const cells=v.board.flatMap((t,i)=>t===3&&!v.runes[i]?[i]:[]).slice(0,2);if(cells.length)payload={cells};}
    else {const board=v.board.map((type,i)=>type<0?null:{id:i,type,value:v.values[i]});for(let i=0;i<30&&!payload;i++)if(i%6!==5)for(const dir of [1,-1])if(T.wind(board,i,dir)){payload={cell:i,dir};break;}}
   }
   // options belong to the caller; obtain active player's actual options.
   const active=await arena(cookie,'status');
   if(!payload&&active.options.factionReady&&!activated.has(f.faction)){
    if(f.faction==='dwarf'){const cells=v.board.flatMap((t,i)=>t===3&&!v.runes[i]?[i]:[]).slice(0,2);if(cells.length)payload={cells};}
    else {const board=v.board.map((type,i)=>type<0?null:{id:i,type,value:v.values[i]});for(let i=0;i<30&&!payload;i++)if(i%6!==5)for(const dir of [1,-1])if(T.wind(board,i,dir)){payload={cell:i,dir};break;}}
   }
   if(payload){await arena(cookie,'faction',{...base,...payload});activated.add(f.faction);}
   else {const moves=Engine.legalMoves(v.board.slice());assert.ok(moves.length);const gem=f.faction==='dwarf'?3:2;
    const score=m=>{const t=v.board.slice();[t[m.a],t[m.b]]=[t[m.b],t[m.a]];const bon=Engine.bonusMap(t);return bon?bon.reduce((n,x,i)=>n+(t[i]===gem?x:0),0):0;};
    moves.sort((a,b)=>score(b)-score(a));await arena(cookie,'move',{...base,a:moves[0].a,b:moves[0].b});}
   accepted++;v=await sync();if(activated.size===2)break;
  }
  // At level 1 combat may end before either charge fills. Verify natural
  // commands and restart regardless, report actual activations, don't fake them.
  const before=await sync();await stop();server=await build(key,transport,'psr',{tacticalQA:true});await start();
  const restored=await sync();assert.equal(restored.revision,before.revision);assert.deepEqual(restored.board,before.board);assert.deepEqual(restored.runes,before.runes);assert.deepEqual(restored.fighters,before.fighters);
  await arena(actor,'move',first);assert.equal((await current()).revision,before.revision);
  if(!restored.result)await arena(b,'surrender',{id:restored.id,revision:restored.revision});
  const end=await current();assert.ok(end.result);
  await arena(a,'leave',{id:end.id,revision:end.revision});await arena(b,'leave',{id:end.id,revision:end.revision});
  await arena(a,'search',{faction:'human'});await arena(b,'search',{faction:'lizard'});const q=await current();assert.equal(q.state,'paired');assert.equal(q.protocol,2);
  console.log('TACTICAL_ACCOUNT_ARENA '+JSON.stringify({accepted,activated:[...activated],restart:true,invite:true,queue:true,duplicate:true,outsiderRejected:true}));
 }finally{await stop();}
})().catch(e=>{console.error(e);process.exitCode=1;});
