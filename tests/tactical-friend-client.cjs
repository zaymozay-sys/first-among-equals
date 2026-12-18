'use strict';
process.env.WIP_TEST_DATABASE='disposable';
const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{readFileSync,mkdirSync}=require('node:fs'),{createServer}=require('node:http');
const {createTacticalSession}=require('../tools/faction-account-session.cjs'),T=require('../tools/faction-tactical-rules.cjs'),Engine=require('../vendor/game-core/src/engine.cjs');
const dist=process.env.PSR_STAGE_DIST,origin=dist?'https://qa.wiparena.ru':'https://wiparena.ru',script=readFileSync('src/friend-room.js','utf8');
const path=require('node:path');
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
   const handler=require('../ops/psr/arena.cjs')((q,r)=>{r.writeHead(404);r.end();},async token=>token[0],Date.now,require('../src/queue.cjs').createQueue,makeSession,null,true,origin);
   const server=createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
   const contexts=[],pages=[],errors=[],requests=[];let drop=true,traceCount=0;const fxViews=new Map();
   try{
    async function device(key,width){
     const c=await browser.newContext({viewport:{width,height:width>700?720:850},reducedMotion:width>700&&dist?'no-preference':'reduce'});contexts.push(c);
     await c.route(origin+'/**',async route=>{
      const q=route.request();
      if(!dist&&q.url()===origin+'/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body><script>'+script+';openFriendRoom()</script>'});
      if(dist&&q.url()!==origin+'/api/v1/arena'){
       const u=new URL(q.url()),file=path.resolve(dist,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(path.resolve(dist)+path.sep))return route.abort();
       const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'}[path.extname(file)]||'application/octet-stream';
       try{return route.fulfill({contentType:mime,body:readFileSync(file)});}catch{return route.fulfill({status:404,body:''});}
      }
      if(q.url().startsWith(origin+'/art/heroes/')){const name=q.url().slice((origin+'/art/').length);try{return route.fulfill({contentType:name.endsWith('.svg')?'image/svg+xml':'image/webp',body:readFileSync('public/art/'+name)});}catch{return route.abort();}}
      if(q.url().startsWith(origin+'/arena-art/')){
       const name=q.url().slice((origin+'/arena-art/').length);
       if(!/^(gems|heroes|spells|items)\/[a-z-]+\.(webp|svg)$/.test(name))return route.abort();
       try{return route.fulfill({contentType:name.endsWith('.svg')?'image/svg+xml':'image/webp',body:readFileSync('public/art/'+name)});}catch{return route.abort();}
      }
      if(q.url()!==origin+'/api/v1/arena')return route.abort();
      const data=q.postDataJSON();if(data.action==='faction'||data.action==='move')requests.push(data);
      const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/arena',{method:'POST',body:q.postData(),headers:{origin,cookie:'__Host-wip='+key.repeat(64),'content-type':'application/json'}});
      const body=await res.text();const view=JSON.parse(body||'{}');if(view.visual){assert.equal(view.visual.to,view.revision);assert.equal(view.visual.from,view.revision-1);assert.ok(view.visual.frames.length<=24);const last=view.visual.frames.at(-1);assert.deepEqual(last.typ,view.board);assert.deepEqual(last.val,view.values);assert.ok(view.visual.frames.every(f=>f.runes.length===36&&f.runes.every((owner,i)=>owner===null||f.typ[i]===3&&['left','right'].includes(owner))));traceCount++;}
      if(view.abilityFx){const fx=view.abilityFx;assert.equal(fx.from,view.revision-1);assert.equal(fx.to,view.revision);assert.ok(fx.fx.length<=12);const old=fxViews.get(fx.to);if(old)assert.deepEqual(old,fx);else fxViews.set(fx.to,fx);}
      if(drop&&data.action==='faction'&&res.ok){drop=false;return route.abort('connectionreset');}
      await route.fulfill({status:res.status,contentType:'application/json',body});
     });
     const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);await p.goto(origin);if(dist){await p.waitForFunction(()=>typeof window.openFriendRoom==='function');await Promise.all([p.waitForURL('**/network-battle.html'),p.evaluate(()=>window.openFriendRoom()).catch(()=>{})]);await p.locator('#friend-room').waitFor();}pages.push(p);return p;
    }
    const a=await device('a',1280),b=await device('b',360),btn=(p,x)=>p.locator('[data-action='+x+']');
    const reference=[];
    if(dist)for(const [label,p] of [['desktop',a],['mobile',b]]){
      const c=await browser.newContext({viewport:p.viewportSize(),reducedMotion:'reduce'});contexts.push(c);
      await c.route(origin+'/**',async route=>{const u=new URL(route.request().url());if(u.pathname.startsWith('/api/'))return route.fulfill({status:401,contentType:'application/json',body:'{}'});const file=path.resolve(dist,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(path.resolve(dist)+path.sep))return route.abort();const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'}[path.extname(file)]||'application/octet-stream';try{return route.fulfill({contentType:mime,body:readFileSync(file)});}catch{return route.fulfill({status:404,body:''});}});
      const q=await c.newPage();q.setDefaultTimeout(25000);await q.goto(origin+'/?dev=1&mode=monster&monster=rat');await q.locator('#board .tile').first().waitFor();await q.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});
      const metrics=await q.evaluate(()=>{const b=document.querySelector('#board'),g=b.getBoundingClientRect(),style=getComputedStyle(b),tile=b.querySelector('.tile'),gem=tile.querySelector('.gem');return {width:g.width,height:g.height,background:style.backgroundImage,backgroundSize:style.backgroundSize,frame:getComputedStyle(b,'::after').backgroundImage,tileWidth:getComputedStyle(tile).width,gemWidth:getComputedStyle(gem).width,layout:getComputedStyle(document.querySelector('.arena')).gridTemplateColumns,phone:document.body.classList.contains('phone')};});
      reference.push(metrics);await q.screenshot({path:'test-results/tactical-friend-client/original-HM-'+label+'.png'});await c.close();contexts.pop();
    }
    await a.getByLabel('Народ').selectOption(left);await btn(a,'create').click();await a.getByLabel('Код приглашения').waitFor();
    await b.getByLabel('Народ').selectOption(right);await b.getByPlaceholder('Вставьте код').fill(await a.getByLabel('Код приглашения').inputValue());await btn(b,'accept').click();
    for(const p of pages){await p.locator('.grid[data-revision="0"]').waitFor();if(dist){
      assert.ok(await p.evaluate(()=>[...document.querySelectorAll('link[rel=stylesheet]')].every(l=>!l.media||l.media==='all'||matchMedia(l.media).matches)),'original stylesheets must be active on screen');
       const sizes=await p.locator('#friend-room').evaluate(e=>{const g=e.querySelector('#board').getBoundingClientRect(),r=e.getBoundingClientRect();return {width:r.width,height:r.height,vw:innerWidth,vh:innerHeight,grid:g.width,gridH:g.height,overflow:e.scrollWidth-e.clientWidth,art:getComputedStyle(e.querySelector('#board'),'::after').backgroundImage,frame:getComputedStyle(e.querySelector('.fighter')).borderImageSource,original:!!e.querySelector('main.game .arena .center #battle-dock #spellbar'),native:document.body.classList.contains('psr-native-network'),tiles:e.querySelectorAll('#board .tile').length};});await p.screenshot({path:'test-results/tactical-friend-client/'+(p===a?'desktop':'mobile')+'-'+left+'.png'});console.log('NATIVE_BATTLE_GEOMETRY '+JSON.stringify(sizes));console.log('NATIVE_STYLE_DIAGNOSTIC '+JSON.stringify(await p.evaluate(()=>({body:document.body.className,sheets:[...document.styleSheets].map(x=>({href:x.href,rules:x.cssRules?.length})),board:getComputedStyle(document.querySelector('#board')).getPropertyValue('--board'),bodyBoard:getComputedStyle(document.body).getPropertyValue('--board'),frame:getComputedStyle(document.body).getPropertyValue('--bt3-card')}))));assert.ok(sizes.original&&sizes.native&&sizes.tiles===36,JSON.stringify(sizes));
      assert.ok(sizes.width>=sizes.vw-2&&sizes.height>=sizes.vh-2,JSON.stringify(sizes));assert.ok(sizes.grid>=200&&Math.abs(sizes.grid-sizes.gridH)<2,JSON.stringify(sizes));assert.ok(sizes.overflow<=1,JSON.stringify(sizes));assert.match(sizes.art,/battle3-board-full/);assert.match(sizes.frame,/battle3-card-frame/);
      const images=await p.locator('#friend-room .portrait, #friend-room .grid svg image').evaluateAll(async nodes=>{const urls=nodes.map(n=>n instanceof HTMLImageElement?n.src:n.getAttribute('href'));await Promise.all(urls.map(async url=>{const im=new Image();im.src=url;await im.decode();if(!im.naturalWidth)throw Error('missing asset '+url);}));return urls.every(url=>new URL(url,location.href).pathname.startsWith('/art/'));});assert.ok(images);assert.equal(await p.locator('#friend-room .hpbar .hptext').count(),2);
      const appearance=await p.evaluate(()=>{const b=document.querySelector('#board'),style=getComputedStyle(b),tile=b.querySelector('.tile'),gem=tile.querySelector('.gem');return {background:style.backgroundImage,backgroundSize:style.backgroundSize,frame:getComputedStyle(b,'::after').backgroundImage,tileWidth:getComputedStyle(tile).width,gemWidth:getComputedStyle(gem).width,layout:getComputedStyle(document.querySelector('.arena')).gridTemplateColumns,phone:document.body.classList.contains('phone')};});
       const original=reference[p===a?0:1];console.log('HM_VS_NETWORK_LAYOUT '+JSON.stringify({original,network:appearance}));
       for(const key of ['background','frame']){assert.equal(new URL(appearance[key].match(/url\("?(.*?)"?\)/)[1],origin).pathname,new URL(original[key].match(/url\("?(.*?)"?\)/)[1],origin).pathname,key);}
       assert.equal(appearance.backgroundSize,original.backgroundSize);assert.equal(appearance.phone,original.phone);assert.ok(Math.abs(parseFloat(appearance.gemWidth)/parseFloat(appearance.tileWidth)-parseFloat(original.gemWidth)/parseFloat(original.tileWidth))<.02,'original gem proportions');
       const layout=await p.locator('#friend-room').evaluate(e=>{const within=n=>{const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=-1&&r.bottom<=innerHeight+1&&r.left>=-1&&r.right<=innerWidth+1};return {field:within(e.querySelector('#board')),magic:[...e.querySelectorAll('#spellbar button')].every(within),surrender:within(e.querySelector('[data-action=surrender]')),scroll:e.scrollHeight-e.clientHeight};});assert.ok(layout.field&&layout.magic,JSON.stringify(layout));if(!layout.surrender){await p.locator('#dock-menu').click();assert.ok(await p.locator('[data-action=surrender]').isVisible());const rect=await p.locator('[data-action=surrender]').boundingBox(),vp=p.viewportSize();assert.ok(rect&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=vp.width+1&&rect.y+rect.height<=vp.height+1,JSON.stringify(rect));await p.locator('#dock-menu').click();}
      await p.screenshot({path:'test-results/tactical-friend-client/'+(p===a?'desktop':'mobile')+'-'+left+'.png'});
     }}
    for(const p of pages){const sides=await p.locator('#friend-room .fighter').evaluateAll(ns=>ns.map(n=>({own:n.dataset.own,x:n.getBoundingClientRect().left})));assert.ok(sides.find(n=>n.own==='true').x<sides.find(n=>n.own==='false').x,'player must appear left on both devices');}
    const seat0=(await a.locator('#friend-room [role=status]').innerText()).includes('место — 1')?a:b,seat1=seat0===a?b:a;
    const byFaction={[left]:a,[right]:b},activated=new Set();
    const sync=async rev=>{for(const p of pages)await p.locator('.grid[data-revision="'+rev+'"]').waitFor();
     const read=p=>p.locator('#friend-room .grid button').evaluateAll(ns=>ns.map(n=>[n.dataset.type,n.textContent,n.querySelector('.rune-mark')?.dataset.owner||null]));
     assert.deepEqual(await read(a),await read(b));for(const p of pages)assert.ok(await p.locator('.grid button[data-empty=true]').evaluateAll(ns=>ns.every(n=>!n.textContent.includes('?')&&!n.querySelector('img,svg image'))));
     for(const p of pages)assert.ok(await p.locator('#friend-room').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    };
    let rev=0;
    for(let k=0;k<12&&activated.size<2;k++){
     const p=(await seat0.locator('#friend-room [role=status]').innerText()).includes('Ваш ход')?seat0:seat1,fac=p===a?left:right;
     const ability=p.locator('.magic [data-spell^="ability-"]'),cells=p.locator('.grid button');
     if(!activated.has(fac)&&await ability.isEnabled()){
       const key={human:'vow',dwarf:'resonance',elf:'wind',lizard:'venom'}[fac];assert.equal(await ability.getAttribute('data-spell'),'ability-'+key);assert.ok((await ability.getAttribute('title')).includes({human:'Клятва возмездия',dwarf:'Резонанс рун',elf:'Лесной ветер',lizard:'Ядовитый укус'}[fac]));const asset=await ability.locator('img,svg image').first().evaluate(n=>n.getAttribute('src')||n.getAttribute('href'));assert.ok(asset.endsWith('/ability-'+key+'.webp'),asset);
      await ability.click();
      if(fac==='dwarf'){const types=await cells.evaluateAll(ns=>ns.map(n=>Number(n.dataset.type)));const marks=types.flatMap((t,i)=>t===3?[i]:[]).slice(0,2);assert.ok(marks.length);for(const i of marks)await cells.nth(i).click();await btn(p,'seal').click();}
      if(fac==='elf'){const board=await cells.evaluateAll(ns=>ns.map((n,i)=>n.dataset.type===''||Number(n.dataset.type)<0?null:({id:i,type:Number(n.dataset.type),value:Number((n.querySelector('.value')?.textContent||'1').replace('×',''))})));let target;outer:for(let i=0;i<30;i++)if(i%6!==5)for(const dir of [1,-1])if(T.wind(board,i,dir)){target={i,dir};break outer;}assert.ok(target);await cells.nth(target.i).click();await btn(p,target.dir===1?'cw':'ccw').click();}
      await sync(++rev);activated.add(fac);
      if(fac!=='lizard'){const effect={human:'vow-arm',dwarf:'rune-seal',elf:'wind'}[fac],fx=fxViews.get(rev);assert.ok(fx?.fx.some(e=>e.kind===effect),JSON.stringify(fx));if(activated.size===2){for(const page of pages){assert.equal(await page.locator('.grid').getAttribute('data-fx-revision'),String(rev));assert.ok((await page.locator('.grid').getAttribute('data-fx-kinds')).includes(effect));}}}
      if(fac==='dwarf')assert.ok(await p.locator('.rune-mark').count());
      if(fac==='human')assert.ok((await p.locator('.tactical-effects').allTextContents()).some(x=>x.includes('Клятва')));
      if(fac==='lizard')assert.ok((await p.locator('.tactical-effects').allTextContents()).some(x=>x.includes('Яд')));
      await p.screenshot({path:'test-results/tactical-friend-client/'+fac+'.png',fullPage:true});
     }else{const board=await cells.evaluateAll(ns=>ns.map(n=>Number(n.dataset.type)));const move=Engine.legalMoves(board)[0];assert.ok(move);await cells.nth(move.a).click();await cells.nth(move.b).click();await sync(++rev);}
    }
    assert.equal(activated.size,2);
    // A fresh legal swap after the intentionally dropped response must animate on
    // the normal-motion desktop and immediately settle on reduced-motion mobile.
    const actor=(await seat0.locator('#friend-room [role=status]').innerText()).includes('Ваш ход')?seat0:seat1;
    const cells=actor.locator('.grid button'),board=await cells.evaluateAll(ns=>ns.map(n=>Number(n.dataset.type))),move=Engine.legalMoves(board)[0];assert.ok(move);await cells.nth(move.a).click();await cells.nth(move.b).click();await sync(++rev);
    if(dist){assert.equal(await a.locator('#friend-room .grid').getAttribute('data-played'),String(rev));assert.equal(await b.locator('#friend-room .grid').getAttribute('data-played'),null);}
    assert.ok(traceCount>0,'server must send actual board timeline');assert.ok(requests.length>=3);const duplicates=requests.filter(x=>x.requestId===requests[0].requestId);assert.equal(duplicates.length,2);assert.deepEqual(duplicates[0],duplicates[1]);
    await b.reload();if(dist)await b.locator('#friend-room').waitFor();await sync(rev);assert.equal(await b.locator('#friend-room .grid').getAttribute('data-played'),null);assert.equal(await b.locator('#friend-room .grid').getAttribute('data-fx-revision'),null);assert.deepEqual(errors,[]);
    console.log('TACTICAL_FRIEND_CLIENT '+JSON.stringify({left,right,rev,activated:[...activated],sameRequestRetry:true,reload:true,traceCount}));
   }finally{for(const c of contexts)await c.close();await new Promise(r=>server.close(r));}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
