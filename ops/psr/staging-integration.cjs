'use strict';
const assert=require('node:assert/strict'),{randomBytes}=require('node:crypto'),{buildStage}=require('./staging-runtime.cjs');
(async()=>{
 const emailA='qa-a@example.invalid',emailB='qa-b@example.invalid',origin='https://qa.wiparena.ru',key=randomBytes(32),codes=new Map();
 const transport={async sendMail(m){assert.ok(m.text.includes('qa.wiparena.ru'));codes.set(m.to.address,m.text.match(/^\d{6}$/m)[0]);return {accepted:[m.to.address]};}};
 let server=await buildStage(key,transport,emailA+'\n'+emailB);
 const start=()=>new Promise(r=>server.listen(0,'127.0.0.1',r)),stop=()=>new Promise(r=>server.close(r));await start();
 const call=async(route,data,cookie='',status=200,from=origin)=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/'+route,{method:'POST',headers:{origin:from,cookie,'content-type':'application/json'},body:JSON.stringify(data)});
  assert.equal(r.status,status,route);return {body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
 };
 const sign=async email=>{const {body}=await call('request',{email},'',202);return (await call('verify',{challenge:body.challenge,code:codes.get(email)})).cookie;};
 const arena=async(cookie,action,extra={},status=200)=>(await call('arena',{action,...extra},cookie,status)).body;
 try{
  await call('request',{email:emailA},'',403,'https://wiparena.ru');
  await call('request',{email:'outsider@example.invalid'},'',401);assert.equal(codes.size,0);
  const a=await sign(emailA),b=await sign(emailB);assert.ok(a&&b&&a!==b);
  const inv=await arena(a,'create',{faction:'dwarf'}),guest=await arena(b,'accept',{code:inv.code,faction:'elf'}),host=await arena(a,'status');
  assert.equal(host.id,guest.id);assert.equal(host.protocol,2);assert.notEqual(host.seat,guest.seat);assert.deepEqual(host.board,guest.board);
  const m=require('./vendor/game-core/src/engine.cjs').legalMoves(host.board.slice())[0],actor=host.turn===(host.seat===0?'left':'right')?a:b;
  const cmd={id:host.id,revision:host.revision,requestId:'stage-test',a:m.a,b:m.b};
  const moved=await arena(actor,'move',cmd);assert.equal(moved.revision,1);
  await stop();server=await buildStage(key,transport,emailA+'\n'+emailB);await start();
  const restored=await arena(a,'status');assert.equal(restored.revision,1);assert.deepEqual(restored.board,moved.board);
  const retry=await arena(actor,'move',cmd);assert.equal(retry.revision,1);
  console.log('TACTICAL_STAGE '+JSON.stringify({isolatedDb:true,originRejected:true,allowlist:true,accounts:2,invite:true,move:true,restart:true,replay:true}));
 }finally{await stop();}
})().catch(e=>{console.error(e);process.exitCode=1;});
