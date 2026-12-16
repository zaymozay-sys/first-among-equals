'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{fork}=require('node:child_process');
const {createHarness}=require('./faction-network-server.cjs');
if(process.argv[2]==='worker'){
 const h=createHarness(JSON.parse(process.argv[3]));
 h.server.listen(0,'127.0.0.1',()=>process.send({port:h.server.address().port,tokens:h.tokens,matchId:h.matchId}));
 process.on('message',m=>{if(m==='inspect')process.send({record:h.inspect()});if(m==='stop')h.server.close(()=>process.exit(0));});
}else(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tactical-persist-')),file=path.join(dir,'battle.json');
 let child=null;
 const settings={left:'dwarf',right:'elf',seed:381216,level:51,hmVenom:true,storePath:file};
 const start=()=>new Promise((resolve,reject)=>{
  child=fork(__filename,['worker',JSON.stringify(settings)],{stdio:['ignore','inherit','inherit','ipc']});
  child.once('error',reject);child.once('exit',c=>reject(Error('worker exited '+c)));child.once('message',resolve);
 });
 const stop=async force=>{if(!child)return;const c=child;child=null;await new Promise(resolve=>{c.once('exit',resolve);if(force)c.kill('SIGKILL');else c.send('stop');});};
 const inspect=()=>new Promise(resolve=>{child.once('message',m=>resolve(m.record));child.send('inspect');});
 try{
  let info=await start();const tokens=info.tokens,matchId=info.matchId;assert.ok(tokens.left&&tokens.right);
  const call=async(side,cmd)=>{const r=await fetch('http://127.0.0.1:'+info.port+(cmd?'/action':'/state'),{method:cmd?'POST':'GET',headers:{authorization:'Bearer '+tokens[side],'content-type':'application/json'},...(cmd?{body:JSON.stringify(cmd)}:{})});return {status:r.status,data:await r.json()};};
  const initial=(await call('left')).data,cells=initial.board.typ.flatMap((v,i)=>v===3?[i]:[]).slice(0,2);
  const cmd={v:2,matchId,requestId:'persist-runes',revision:0,kind:'faction',cells};
  assert.equal((await call('left',cmd)).status,200);
  let old=await inspect(),left=(await call('left')).data,right=(await call('right')).data;
  assert.equal(old.state.revision,1);assert.ok(left.board.runes.some(Boolean));
  const raw=fs.readFileSync(file,'utf8');assert.ok(!raw.includes(tokens.left)&&!raw.includes(tokens.right));
  assert.equal(fs.statSync(file).mode&0o777,0o600);
  await stop(true);info=await start();assert.equal(info.tokens,null);assert.equal(info.matchId,matchId);
  assert.deepEqual(await inspect(),old);assert.deepEqual((await call('left')).data,left);assert.deepEqual((await call('right')).data,right);
  const replay=await call('left',cmd);assert.equal(replay.status,200);assert.equal(replay.data.duplicate,true);assert.deepEqual(await inspect(),old);
  // Compare the next authoritative move with a control executing the same command without restart.
  const control=createHarness({...settings,storePath:null});
  let record=structuredClone(old),moves=control.rules.legalMoves(record.state);assert.ok(moves.length);
  const next={v:2,matchId,requestId:'after-restart',revision:1,kind:'swap',a:moves[0].a,b:moves[0].b};
  const expected=control.protocol.apply(record,'left',JSON.stringify(next));assert.equal(expected.ok,true);
  // Simulate an unavailable storage directory before the rename boundary.
  const moved=dir+'-offline';fs.renameSync(dir,moved);
  try{const failed=await call('left',next);assert.equal(failed.status,503);assert.deepEqual(await inspect(),old);}
  finally{fs.renameSync(moved,dir);}
  assert.equal((await call('left',next)).status,200);assert.deepEqual(await inspect(),expected.record);
  old=await inspect();await stop(false);info=await start();assert.deepEqual(await inspect(),old);
  assert.equal((await call('left',next)).data.duplicate,true);
  await stop(false);
  assert.throws(()=>createHarness({...settings,hmVenom:false}),/mismatch/);
  const good=fs.readFileSync(file,'utf8');fs.writeFileSync(file,good.replace(/"sha256":"[a-f0-9]+"/,'"sha256":"bad"'));
  assert.throws(()=>createHarness(settings),/corrupt/);
  console.log('TACTICAL_PERSISTENCE '+JSON.stringify({revision:old.state.revision,forcedRestart:true,gracefulRestart:true,identicalRng:true,duplicateReceipts:true,corruptionRejected:true,settingsRejected:true,hashedTokens:true,storageFailureNoCommit:true}));
 }finally{await stop(true);fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
