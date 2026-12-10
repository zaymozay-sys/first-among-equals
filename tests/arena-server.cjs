'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createArenaServer} = require('../src/arena-server.cjs');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'psr-arena-'));
  const snapshotFile = path.join(dir,'arena.json');
  let clock = 1000, server, base, port = 0, browser;
  const tabs = new Map();
  async function start(options={}) {
    server = createArenaServer({snapshotFile,now:()=>clock,seed:()=>2,queueWindow:0,lobbyDirectory:process.env.PSR_TEST_ARENA_LOBBY,...options});
    await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
    port = server.address().port;
    base = 'http://127.0.0.1:'+port;
  }
  async function stop() {
    if(server?.listening) await new Promise(resolve=>server.close(resolve));
  }
  async function call(method,url,token,body,status=200) {
    const headers = token ? {authorization:'Bearer '+token} : {};
    const options = {method,headers,body:body&&JSON.stringify(body)};
    let response;
    if (browser) {
      let page = tabs.get(token);
      if (!page) {
        page = await browser.newPage();
        await page.goto(base+'/sessions');
      }
      response = await page.evaluate(async ({url,options})=>{
        const result = await fetch(url,options);
        return {status:result.status,data:await result.json()};
      },{url,options});
      if (!token && response.data.token) tabs.set(response.data.token,page);
    } else {
      const result = await fetch(base+url,{...options,headers:{...headers,connection:'close'}});
      response = {status:result.status,data:await result.json()};
    }
    const {data} = response;
    assert.equal(response.status,status,JSON.stringify(data));
    return data;
  }
  try {
    if (process.env.PSR_ARENA_BROWSER==='1') {
      const {chromium} = require('playwright-core');
      browser = await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
    }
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
    async function play(matchId,a,b,restart=false) {
      const url = '/matches/'+matchId;
      for (let serial=0;serial<1000;serial++) {
        const left = await call('GET',url,a), right = await call('GET',url,b);
        assert.equal(left.revision,right.revision);
        assert.deepEqual(left.board,right.board);
        assert.deepEqual(left.result,right.result);
        if (left.result) break;
        const [actor,turn] = left.turn==='left' ? [a,left] : [b,right];
        const move = serial===0 ? {a:16,b:17} : turn.legalMoves[serial % turn.legalMoves.length];
        const cmd = {v:1,matchId,requestId:'move-'+serial,revision:turn.revision,kind:'swap',a:move.a,b:move.b};
        const applied = await call('POST',url+'/commands',actor,cmd);
        assert.equal(applied.committedRevision,left.revision+1);
        if (serial===0) {
          assert.ok(Object.values(applied.view.fighters[turn.you].bag).some(n=>n>0),'A real five awards an item during the match');
          await call('POST',url+'/commands',actor,{...cmd,requestId:'stale-move'},409);
        }
        const duplicate = await call('POST',url+'/commands',actor,cmd);
        assert.equal(duplicate.duplicate,true);
        assert.equal(duplicate.view.revision,applied.view.revision);
        if (serial===0 && restart) {
          await stop();
          await start();
          assert.deepEqual(await call('GET',url,actor),applied.view);
        }
      }
      const result = (await call('GET',url,a)).result;
      assert.ok(result,'Automated clients finished the match');
      return result;
    }
    await play(joined.matchId,a,b,true);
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
    const finish = await play(championMatch.matchId,a,b);
    assert.equal(finish.reason,'hp');
    const [winner,loser] = finish.winner==='left'?[a,b]:[b,a];
    const prize = await call('GET','/champion',winner);
    assert.equal(prize.wins,1);
    assert.equal(prize.weapon.id,'sword-novice');
    const losingStock = await call('GET','/champion',loser);
    assert.ok(Object.keys(prize.bag).length+Object.keys(losingStock.bag).length>0);
    await stop();
    await start();
    await call('POST',championUrl+'/resign',b);
    assert.deepEqual(await call('GET','/champion',winner),prize);
    const again = await call('POST','/invites?mode=champion',winner,null,201);
    const championNext = await call('POST','/invites/'+again.code,loser,null,201);
    assert.ok(championNext.fighters.left.stats.power > championNext.fighters.right.stats.power);
    await call('POST','/matches/'+championNext.matchId+'/resign',b);
    const equalInvite = await call('POST','/invites',a,null,201);
    const equalAgain = await call('POST','/invites/'+equalInvite.code,b,null,201);
    assert.deepEqual(equalAgain.fighters.left.stats,equalAgain.fighters.right.stats);
    assert.deepEqual(equalAgain.fighters[equalAgain.you].bag,{});
    await call('POST','/matches/'+equalAgain.matchId+'/resign',a);
    await call('POST','/queue',a,null,202);
    const ratedMatch = await call('POST','/queue',b,null,201);
    const ratedResult = await play(ratedMatch.matchId,a,b);
    assert.equal(ratedResult.reason,'hp');
    const pair = await Promise.all([call('GET','/rating',a),call('GET','/rating',b)]);
    assert.deepEqual(pair.map(x=>x.rating).sort((x,y)=>x-y),[1484,1516]);
    await call('POST','/matches/'+ratedMatch.matchId+'/resign',a);
    assert.deepEqual(await Promise.all([call('GET','/rating',a),call('GET','/rating',b)]),pair);
    const started = performance.now();
    await Promise.all(Array.from({length:browser?0:12},async () => {
      const [left,right] = await Promise.all([client(),client()]);
      const {code} = await call('POST','/invites',left,null,201);
      const match = await call('POST','/invites/'+code,right,null,201);
      const url = '/matches/'+match.matchId;
      const [l,r] = await Promise.all([call('GET',url,left),call('GET',url,right)]);
      assert.deepEqual(l.board,r.board);
      await call('POST',url+'/resign',left);
    }));
    if (!browser) console.log('12 concurrent local match lifecycles: '+Math.round(performance.now()-started)+' ms.');
    if (browser) {
      const ui = await Promise.all([browser.newPage({viewport:{width:1440,height:900}}),
        browser.newPage({viewport:{width:390,height:900}})]);
      if (process.env.PSR_TEST_ARENA_LOBBY) {
        for (const page of ui) {
          await page.goto(base+'/game/');
          await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});
          await page.locator('#arena-hero').click();
          await page.locator('#psr-online-equal').click();
          await page.waitForURL('**/?mode=equal');
          assert.equal(await page.locator('#mode').inputValue(),'equal');
          await page.locator('#main-lobby').click();
          await page.waitForURL('**/game/');
          await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});
          await page.locator('#arena-hero').click();
          await page.locator('#psr-online-champion').click();
          await page.waitForURL('**/?mode=champion');
          assert.equal(await page.locator('#mode').inputValue(),'champion');
        }
      } else await Promise.all(ui.map(page=>page.goto(base+'/')));
      for (const [i,page] of ui.entries()) {
        await page.locator('#username').fill('browser-test-'+i);
        await page.locator('#password').fill('test-password-2026');
        await page.locator('[value=register]').click();
        await page.locator('#queue').waitFor();
      }
      await ui[0].locator('#queue').click();
      await ui[0].locator('#status').filter({hasText:'Поиск соперника…'}).waitFor();
      await ui[1].locator('#queue').click();
      for (const page of ui) {
        await page.locator('#board button').first().waitFor();
        assert.match(await page.locator('#turn-clock').textContent(),/До конца хода: \d+ с/);
      }
      const active = await ui[0].locator('#board button').first().isEnabled()?ui[0]:ui[1];
      const lightning = active.locator('[data-spell=lightning]');
      await lightning.click();
      await lightning.filter({hasText:'Отменить молнию'}).waitFor();
      await lightning.click();
      await lightning.filter({hasText:'Шаровая молния'}).waitFor();
      await active.locator('[data-spell=fire]').click();
      await active.locator('#action-hint').filter({hasText:'Выберите клетку'}).waitFor();
      await active.locator('#cancel-aim').click();
      await active.locator('#board button').nth(16).click();
      await active.locator('#board button').nth(17).click();
      await active.locator('#items button').first().waitFor();
      const inventory = await active.locator('#items').textContent();
      await active.reload();
      await active.locator('#items button').first().waitFor();
      assert.equal(await active.locator('#items').textContent(),inventory);
      const matchRequest = /\/matches\/[a-z0-9-]+$/;
      await active.route(matchRequest,route=>route.abort());
      await active.locator('#status').filter({hasText:'Связь потеряна'}).waitFor();
      await active.unroute(matchRequest);
      await active.locator('#status').filter({hasText:/^(Ваш ход|Ход соперника)$/}).waitFor();
      const restored = await browser.newPage();
      await restored.goto(base+'/');
      await restored.locator('#username').fill('browser-test-'+ui.indexOf(active));
      await restored.locator('#password').fill('test-password-2026');
      await restored.locator('[value=login]').click();
      await restored.locator('#items button').first().waitFor();
      assert.equal(await restored.locator('#items').textContent(),inventory);
      await restored.locator('#resign').click();
      await restored.locator('#lobby-back').waitFor();
      assert.equal(await restored.locator('#status').textContent(),'Поражение');
      await restored.close();
      await Promise.all(ui.map(page=>page.close()));
    }
    await stop();
    const candidateCounts = [];
    await start({queueWindow:2500,choose:count=>{candidateCounts.push(count);return count-1;}});
    const password = 'test-only-password-2026';
    const accounts = [];
    for (const username of ['queue-one','queue-two','queue-three','other-mode']) {
      accounts.push(await call('POST','/register',null,{username,password},201));
    }
    await call('POST','/register',null,{username:'QUEUE-ONE',password},409);
    await call('POST','/login',null,{username:'queue-one',password:'incorrect-password'},401);
    for (const account of accounts.slice(0,3)) await call('POST','/queue?mode=equal',account.token,null,202);
    await call('POST','/queue?mode=champion',accounts[3].token,null,202);
    clock += 2500;
    const first = await call('GET','/queue',accounts[0].token);
    assert.equal(candidateCounts[0],2);
    assert.equal(first.match.mode,'equal');
    assert.equal((await call('GET','/matches',accounts[2].token))[0].matchId,first.match.matchId);
    assert.deepEqual(await call('GET','/matches',accounts[1].token),[]);
    assert.equal((await call('GET','/queue',accounts[3].token)).mode,'champion');
    await call('DELETE','/queue',accounts[1].token);
    assert.equal((await call('GET','/queue',accounts[1].token)).waiting,false);
    await stop();
    await start();
    const relogin = await call('POST','/login',null,{username:'QUEUE-ONE',password});
    assert.equal(relogin.id,accounts[0].id);
    await call('GET','/matches',accounts[0].token,null,401);
    assert.equal((await call('GET','/matches',relogin.token))[0].matchId,first.match.matchId);
    await call('POST','/logout',relogin.token);
    await call('GET','/matches',relogin.token,null,401);
    assert.equal(fs.readFileSync(snapshotFile,'utf8').includes(password),false);
    assert.throws(()=>createArenaServer({externalOrigin:'http://arena.example',snapshotFile}),/HTTPS/);
    assert.throws(()=>createArenaServer({externalOrigin:'https://arena.example'}),/persistent snapshot/);
    await stop();
    server = createArenaServer({snapshotFile,externalOrigin:'https://arena.example'});
    await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
    const viaProxy = origin => new Promise((resolve,reject)=>{
      require('node:http').get(base+'/matches',{headers:{host:'arena.example',origin,'x-psr-session':a}},response=>{
        response.resume();
        resolve(response.statusCode);
      }).on('error',reject);
    });
    assert.equal(await viaProxy('https://arena.example'),200);
    assert.equal(await viaProxy('https://other.example'),403);
    assert.equal((await fetch(base+'/matches')).status,403);
    console.log('Arena HTTP: invitation, two clients, all turns, duplicate handling, restart, queue, timeout, registration, random pool and account reconnection passed.');
  } finally {
    await browser?.close();
    await stop();
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(error => {console.error(error);process.exitCode=1;});
