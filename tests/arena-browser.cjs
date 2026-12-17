'use strict';
const {chromium}=require('playwright-core');
const {readFileSync}=require('node:fs');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const origin='https://wiparena.ru';
const handler=require('../ops/psr/arena.cjs')(null,async token=>token[0],Date.now,require('../src/queue.cjs').createQueue,require('../src/pvp-session.cjs').createPvpSession);
const server=createServer(handler);
const script=readFileSync('src/friend-room.js','utf8');
async function test(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
  try{
    let moves=0;
    async function device(key,width){
      const ctx=await browser.newContext({viewport:{width,height:720}});
      await ctx.route(origin+'/**',async route=>{
        const req=route.request();
        if(req.url()===origin+'/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body><script>'+script+';openFriendRoom()</script>'});
        if(req.url().startsWith(origin+'/arena-art/')){
          const path=req.url().slice((origin+'/arena-art/').length);
          if(!/^(gems|heroes|spells|items)\/[a-z-]+\.(webp|svg)$/.test(path))return route.abort();
          return route.fulfill({contentType:path.endsWith('.svg')?'image/svg+xml':'image/webp',body:readFileSync('public/art/'+path)});
        }
        if(req.url()!==origin+'/api/v1/arena')return route.abort();
        const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/arena',{
          method:req.method(),body:req.postData(),headers:{origin,cookie:'__Host-wip='+key.repeat(64),'content-type':req.headers()['content-type']}});
        if(req.postDataJSON().action==='move'&&++moves===1){
          assert.equal(res.status,200);
          await res.text();
          return route.abort('connectionreset');
        }
        await route.fulfill({status:res.status,contentType:'application/json',body:await res.text()});
      });
      const page=await ctx.newPage();
      page.setDefaultTimeout(10000);
      await page.goto(origin);
      return page;
    }
    const a=await device('a',1280),b=await device('b',360);
    const button=(page,action)=>page.locator('[data-action='+action+']');
    await a.getByLabel('Народ').selectOption('elf');
    await button(a,'create').click();
    const code=a.getByLabel('Код приглашения');
    await code.waitFor();
    await b.getByPlaceholder('Вставьте код').fill(await code.inputValue());
    await b.getByLabel('Народ').selectOption('dwarf');
    await button(b,'accept').click();
    await button(b,'surrender').waitFor();
    await button(a,'surrender').waitFor();
    const seat=await b.getByRole("status").innerText();
    assert.match(seat,/место — [12]/);
    assert.notEqual(seat,await a.getByRole("status").innerText());
    await b.reload();
    await button(b,'surrender').waitFor();
    assert.equal(await b.getByRole("status").innerText(),seat);
    const first=seat.includes('место — 1')?b:a;
    const cells=first.locator('.grid button');
    const board=await cells.evaluateAll(nodes=>nodes.map(x=>Number(x.dataset.type)));
    for(const page of [a,b]){
      assert.equal(await page.locator('.grid button img').count(),36);
      assert.equal(await page.locator('.fighter .portrait').count(),2);
      assert.ok(await page.locator('.magic [data-spell=strike]').count());
      await page.locator('.grid img').first().evaluate(img=>img.decode());
      const geometry=await page.locator('#friend-room').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
      assert.ok(geometry.scroll<=geometry.width+1,'arena must not overflow horizontally: '+JSON.stringify(geometry));
    }
    const move=require('../vendor/game-core/src/engine.cjs').legalMoves(board)[0];
    const from=await cells.nth(move.a).boundingBox(),to=await cells.nth(move.b).boundingBox();assert.ok(from&&to);
    await first.mouse.move(from.x+from.width/2,from.y+from.height/2);await first.mouse.down();await first.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:5});await first.mouse.up();
    await first.getByText(/Связь прервалась/).waitFor();
    const snapshot=async page=>{
      await page.locator('.grid[data-revision="1"]').waitFor();
      return page.locator('.grid button').evaluateAll(nodes=>nodes.map(n=>[n.dataset.type,n.textContent]));
    };
    const updated=await snapshot(a);
    assert.deepEqual(await snapshot(b),updated);
    await b.reload();
    assert.deepEqual(await snapshot(b),updated);
    assert.equal(moves,1,'lost response must not resend a move');
    b.once('dialog',d=>d.accept());
    await button(b,'surrender').click();
    await b.getByText('Поражение · сдача',{exact:true}).waitFor();
    await a.getByText('Победа! · сдача',{exact:true}).waitFor();
    await button(a,'rematch').click();
    await b.getByText('Соперник предлагает реванш',{exact:true}).waitFor();
    await button(b,'rematch').click();
    for(const page of [a,b])await page.locator('.grid[data-revision="0"]').waitFor();
    assert.notEqual((await b.getByRole('status').innerText()).match(/место — [12]/)[0],seat.match(/место — [12]/)[0]);
    b.once('dialog',d=>d.accept());await button(b,'surrender').click();
    await button(a,'decline').waitFor();await button(a,'decline').click();
    await b.getByText('Реванш отклонён',{exact:true}).waitFor();
    await button(b,'leave').click();await button(b,'create').waitFor();
    await a.getByText('Победа! · сдача',{exact:true}).waitFor();
    await button(a,'leave').click();await button(a,'create').waitFor();
    await button(a,'search').click();await button(a,'cancel-search').waitFor();
    await button(a,'cancel-search').click();await button(a,'search').waitFor();
    await button(a,'search').click();await button(a,'cancel-search').waitFor();
    await button(b,'search').click();
    for(const page of [a,b]){await button(page,'surrender').waitFor();assert.equal(await page.locator('#friend-room h2').innerText(),'Арена равных');}
    console.log('Room paired, reconnect, surrender, rematch, decline, separate exit and search OK');
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
