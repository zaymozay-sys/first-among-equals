'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createArenaServer} = require('../src/arena-server.cjs');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'psr-arena-'));
  const snapshotFile = path.join(dir,'arena.json');
  let clock = 1000, server, base;
  async function start() {
    server = createArenaServer({snapshotFile,now:()=>clock});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    base = 'http://127.0.0.1:'+server.address().port;
  }
  async function stop() {
    if(server?.listening) await new Promise(resolve=>server.close(resolve));
  }
  async function call(method,url,token,body,status=200) {
    const response = await fetch(base+url,{method,headers:token?{authorization:'Bearer '+token}:{},body:body&&JSON.stringify(body)});
    const data = await response.json();
    assert.equal(response.status,status,JSON.stringify(data));
    return data;
  }
  try {
    await start();
    const client = async () => (await call('POST','/sessions',null,null,201)).token;
    const [a,b,outside] = await Promise.all([client(),client(),client()]);
    const {code} = await call('POST','/invites',a,null,201);
    const joined = await call('POST','/invites/'+code,b,null,201);
    const url = '/matches/'+joined.matchId;
    await call('GET',url,outside,null,404);
    const views = await Promise.all([call('GET',url,a),call('GET',url,b)]);
    assert.deepEqual(views[0].board,views[1].board);
    assert.deepEqual(views[0].fighters.left.stats,views[0].fighters.right.stats);
    assert.deepEqual(views.map(v=>v.fighters[v.you].bag),[{},{}]);
    for (let serial=0;serial<1000;serial++) {
      const left = await call('GET',url,a), right = await call('GET',url,b);
      assert.equal(left.revision,right.revision);
      assert.deepEqual(left.board,right.board);
      assert.deepEqual(left.result,right.result);
      if (left.result) break;
      const [actor,turn] = left.turn==='left' ? [a,left] : [b,right];
      const move = turn.legalMoves[serial % turn.legalMoves.length];
      const cmd = {v:1,matchId:joined.matchId,requestId:'move-'+serial,revision:turn.revision,kind:'swap',a:move.a,b:move.b};
      const applied = await call('POST',url+'/commands',actor,cmd);
      assert.equal(applied.committedRevision,left.revision+1);
      const duplicate = await call('POST',url+'/commands',actor,cmd);
      assert.equal(duplicate.duplicate,true);
      assert.equal(duplicate.view.revision,applied.view.revision);
      if (serial===0) {
        await stop();
        await start();
        assert.deepEqual(await call('GET',url,actor),applied.view);
      }
    }
    assert.ok((await call('GET',url,a)).result,'Automated clients finished the match');
    await call('POST','/queue',a,null,202);
    const queued = await call('POST','/queue',outside,null,201);
    const match = '/matches/'+queued.matchId;
    clock = queued.deadlineMs;
    const expired = await call('GET',match,a);
    assert.equal(expired.revision,1);
    const surrendered = await call('POST',match+'/resign',a);
    assert.equal(surrendered.result.reason,'resign');
    assert.deepEqual(await call('POST',match+'/resign',a),surrendered);
    assert.deepEqual((await call('GET',match,outside)).result,surrendered.result);
    const championInvite = await call('POST','/invites?mode=champion',a,null,201);
    const championMatch = await call('POST','/invites/'+championInvite.code,b,null,201);
    assert.equal(championMatch.mode,'champion');
    const championUrl = '/matches/'+championMatch.matchId;
    await call('POST',championUrl+'/resign',b);
    const prize = await call('GET','/champion',a);
    assert.equal(prize.wins,1);
    assert.equal(prize.weapon.id,'sword-novice');
    await stop();
    await start();
    await call('POST',championUrl+'/resign',b);
    assert.deepEqual(await call('GET','/champion',a),prize);
    const again = await call('POST','/invites?mode=champion',a,null,201);
    const championNext = await call('POST','/invites/'+again.code,b,null,201);
    assert.ok(championNext.fighters.left.stats.power > championNext.fighters.right.stats.power);
    await call('POST','/matches/'+championNext.matchId+'/resign',b);
    const equalInvite = await call('POST','/invites',a,null,201);
    const equalAgain = await call('POST','/invites/'+equalInvite.code,b,null,201);
    assert.deepEqual(equalAgain.fighters.left.stats,equalAgain.fighters.right.stats);
    console.log('Arena HTTP: invitation, two clients, all turns, duplicate handling, restart, queue, timeout and resignation passed.');
  } finally {
    await stop();
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(error => {console.error(error);process.exitCode=1;});
