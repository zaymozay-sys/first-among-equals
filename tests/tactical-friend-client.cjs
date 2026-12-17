'use strict';
process.env.WIP_TEST_DATABASE='disposable';
const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{readFileSync,mkdirSync}=require('node:fs'),{createServer}=require('node:http');
const {createTacticalSession}=require('../tools/faction-account-session.cjs'),T=require('../tools/faction-tactical-rules.cjs'),Engine=require('../vendor/game-core/src/engine.cjs');
const origin='https://wiparena.ru',script=readFileSync('src/friend-room.js','utf8');
const makeSession=o=>{
 const session=createTacticalSession(o);if(o.saved)return session;
 const saved=session.snapshot();for(const f of Object.values(saved.record.state.fighters))f.charge=15;
 return createTacticalSession({...o,saved});
};
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 mkdirSync('test-results/tactical-friend-client',{recursive:true});
 try{
  for(const [left,right] of [['human','lizard'],['dwarf','elf']]){
   const handler=require('../ops/psr/arena.cjs')((q,r)=>{r.writeHead(404);r.end();},async token=>token[0],Date.now,require('../src/queue.cjs').createQueue,makeSession,null,true);
   const server=createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
   const contexts=[],pages=[],errors=[],requests=[];let drop=true;
   try{
    async function device(key,width){
     const c=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});contexts.push(c);
     await c.route(origin+'/**',async route=>{
      const q=route.request();
      if(q.url()===origin+'/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body><script>'+script+';openFriendRoom()</script>'});
      if(q.url().startsWith(origin+'/arena-art/')){
       const name=q.url().slice((origin+'/arena-art/').length);
       if(!/^(gems|heroes|spells|items)\/[a-z-]+\.webp$/.test(name))return route.abort();
       try{return route.fulfill({contentType:'image/webp',body:readFileSync('public/art/'+name)});}catch{return route.abort();}
      }
      if(q.url()!==origin+'/api/v1/arena')return route.abort();
      const data=q.postDataJSON();if(data.action==='faction'||data.action==='move')requests.push(data);
      const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/arena',{method:'POST',body:q.postData(),headers:{origin,cookie:'__Host-wip='+key.repeat(64),'content-type':'application/json'}});
      const body=await res.text();
      if(drop&&data.action==='faction'&&res.ok){drop=false;return route.fulfill({status:200,contentType:'application/json',body:'{"state":'});}
      await route.fulfill({status:res.status,contentType:'application/json',body});
     });
     const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);await p.goto(origin);pages.push(p);return p;
    }
    const a=await device('a',1280),b=await device('b',360),btn=(p,x)=>p.locator('[data-action='+x+']');
    await a.getByLabel('Народ').selectOption(left);await btn(a,'create').click();await a.getByLabel('Код приглашения').waitFor();
    await b.getByLabel('Народ').selectOption(right);await b.getByPlaceholder('Вставьте код').fill(await a.getByLabel('Код приглашения').inputValue());await btn(b,'accept').click();
    for(const p of pages)await p.locator('.grid[data-revision="0"]').waitFor();
    for(const p of pages)await p.evaluate(()=>{window.__qaCells=[...document.querySelectorAll('.grid button')];});
    const seat0=(await a.getByRole('status').innerText()).includes('место — 1')?a:b,seat1=seat0===a?b:a;
    const byFaction={[left]:a,[right]:b},activated=new Set();
    const sync=async rev=>{for(const p of pages)await p.locator('.grid[data-revision="'+rev+'"]').waitFor();
     const read=p=>p.locator('.grid button').evaluateAll(ns=>ns.map(n=>[n.dataset.type,n.textContent,n.querySelector('.rune-mark')?.dataset.owner||null]));
     assert.deepEqual(await read(a),await read(b));
     for(const p of pages)assert.ok(await p.evaluate(()=>!window.__qaCells||[...document.querySelectorAll('.grid button')].every((n,i)=>n===window.__qaCells[i])),'existing cells must retain identity across revisions');
     for(const p of pages)assert.ok(await p.locator('#friend-room').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    };
    let rev=0,frameChecked=false;
    for(let k=0;k<12&&activated.size<2;k++){
     const p=(await seat0.getByRole('status').innerText()).includes('Ваш ход')?seat0:seat1,fac=p===a?left:right;
     const ability=p.locator('.magic [data-spell^="ability-"]'),cells=p.locator('.grid button');
     if(!activated.has(fac)&&await ability.isEnabled()){
      await ability.click();
      if(fac==='dwarf'){const types=await cells.evaluateAll(ns=>ns.map(n=>Number(n.dataset.type)));const marks=types.flatMap((t,i)=>t===3?[i]:[]).slice(0,2);assert.ok(marks.length);for(const i of marks)await cells.nth(i).click();await btn(p,'seal').click();}
      if(fac==='elf'){const board=await cells.evaluateAll(ns=>ns.map((n,i)=>n.dataset.type===''||Number(n.dataset.type)<0?null:({id:i,type:Number(n.dataset.type),value:Number((n.querySelector('.value')?.textContent||'1').replace('×',''))})));let target;outer:for(let i=0;i<30;i++)if(i%6!==5)for(const dir of [1,-1])if(T.wind(board,i,dir)){target={i,dir};break outer;}assert.ok(target);await cells.nth(target.i).click();await btn(p,target.dir===1?'cw':'ccw').click();}
      await sync(++rev);activated.add(fac);
      if(fac==='dwarf')assert.ok(await p.locator('.rune-mark').count());
      if(fac==='human')assert.ok((await p.locator('.tactical-effects').allTextContents()).some(x=>x.includes('Клятва')));
      if(fac==='lizard')assert.ok((await p.locator('.tactical-effects').allTextContents()).some(x=>x.includes('Яд')));
      await p.screenshot({path:'test-results/tactical-friend-client/'+fac+'.png',fullPage:true});
     }else{const board=await cells.evaluateAll(ns=>ns.map(n=>Number(n.dataset.type)));const move=Engine.legalMoves(board)[0];assert.ok(move);if(!frameChecked)await p.emulateMedia({reducedMotion:'no-preference'});
      await cells.nth(move.a).click();await cells.nth(move.b).click();
      if(!frameChecked){
       const layer=p.locator('.cascade-overlay');await layer.waitFor({state:'visible'});
       assert.equal(await layer.locator('.tile').count(),36);
       assert.equal(await layer.getAttribute('aria-hidden'),'true');
       const size=p.viewportSize();await p.setViewportSize({width:size.width+1,height:size.height});
       await layer.waitFor({state:'detached'});await p.setViewportSize(size);
       await p.emulateMedia({reducedMotion:'reduce'});frameChecked=true;
      }
      await sync(++rev);}
    }
    assert.equal(activated.size,2);assert.ok(frameChecked);assert.ok(requests.length>=3);const duplicates=requests.filter(x=>x.requestId===requests[0].requestId);assert.equal(duplicates.length,2);assert.deepEqual(duplicates[0],duplicates[1]);
    await b.reload();await sync(rev);assert.deepEqual(errors,[]);
    const stats=async p=>p.locator('.match-stats tbody tr').evaluateAll(ns=>ns.map(n=>[n.cells[1].textContent,n.cells[2].textContent]));
    await a.locator('.match-stats summary').click();await b.locator('.match-stats summary').click();
    const sa=await stats(a),sb=await stats(b);assert.equal(sa.length,15);assert.deepEqual(sa,sb.map(([x,y])=>[y,x]));
    assert.equal(await b.locator('.match-stats').getAttribute('data-revision'),String(rev));
    await a.locator('.match-stats summary').click();await b.locator('.match-stats summary').click();
    for(const [width,height] of [[320,568],[360,800],[390,844],[412,915],[768,1024],[1366,768],[1920,1080]]){
     await b.setViewportSize({width,height});
     const geometry=await b.locator('#friend-room').evaluate(el=>{const board=el.querySelector('.grid'),r=board.getBoundingClientRect();return {dialogWidth:el.clientWidth,scrollWidth:el.scrollWidth,boardWidth:r.width,boardHeight:r.height,cellCount:board.children.length,verticalScroll:el.scrollHeight>el.clientHeight+1};});
     assert.ok(geometry.scrollWidth<=geometry.dialogWidth+1,JSON.stringify({width,height,geometry}));
     assert.equal(geometry.cellCount,36);assert.ok(Math.abs(geometry.boardWidth-geometry.boardHeight)<=2);
     console.log('PREPRODUCTION_VIEWPORT '+JSON.stringify({width,height,...geometry}));
    }
    console.log('TACTICAL_FRIEND_CLIENT '+JSON.stringify({left,right,rev,activated:[...activated],sameRequestRetry:true,reload:true,frameOverlay:frameChecked,resizeCancels:true}));
   }finally{for(const c of contexts)await c.close();await new Promise(r=>server.close(r));}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
