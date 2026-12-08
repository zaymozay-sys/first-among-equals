'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core'),Engine=require('../vendor/game-core/src/engine.cjs');
const http=require('node:http'),fs=require('node:fs');
const root=path.join(__dirname,'../preview-dist'),prefix='/first-among-equals/';
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(!pathname.startsWith(prefix)){res.writeHead(404);return res.end();}
 const rel=pathname.slice(prefix.length)||'index.html',file=path.resolve(root,rel);
 if(!file.startsWith(root+path.sep)){res.writeHead(404);return res.end();}
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp'};
 fs.readFile(file,(err,buf)=>{if(err){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(buf);});
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  for(const hosted of [false,true])for(const width of [1440,390,320]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[],requests=[],failed=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
   page.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
   await page.goto(hosted?origin+prefix:pathToFileURL(path.join(root,'index.html')).href);
   await page.locator('#start:not([disabled])').waitFor();
   assert.equal(await page.locator('#catalog button').count(),89);
   await page.locator('#faction').selectOption('elf');await page.locator('#hero-appearance').selectOption('f');
   await page.locator('#hero-preview-art').evaluate(img=>img.decode());
   await page.locator('#search').fill('Крыса-падальщик');await page.locator('#monster-name').getByText('Крыса-падальщик',{exact:true}).waitFor();
   await page.locator('#start:not([disabled])').click();await page.locator('#board .cell').last().waitFor();
   const geometry=await page.locator('#board').evaluate(node=>{const b=node.getBoundingClientRect(),a=node.parentElement.getBoundingClientRect(),tile=node.querySelector('.tile'),gem=tile.querySelector('.gem');return {board:b.width,frame:a.width,square:Math.abs(b.width-b.height),gem:gem.getBoundingClientRect().width/tile.getBoundingClientRect().width,frameArt:getComputedStyle(node,'::after').backgroundImage};});
   assert.ok(geometry.square<=2&&geometry.board/geometry.frame>=.87&&geometry.board/geometry.frame<=.89,JSON.stringify(geometry));
   assert.ok(Math.abs(geometry.gem-.86)<.02);assert.match(geometry.frameArt,/battle3-board-full\.webp/);
   assert.equal(await page.locator('#board .cell-bg i').count(),36);assert.equal(await page.locator('#board .turn-glow .seam').count(),14);assert.equal(await page.locator('#board .tile').count(),36);
   // Exercise the exact shared renderer and safe concealment in a detached field.
   const veil=await page.evaluate(()=>{
    const node=document.createElement('div'),grid=Array.from({length:6},()=>Array(6).fill(null));
    const gems={sapphire:'<svg><image href="art/gems/sapphire.webp"/></svg>',hidden:''};
    const surface=createBoardSurface({boardEl:node,N:6,GEM_SVG:gems,getGrid:()=>grid,document});
    const visible={typ:Array(36).fill(0),val:Array(36).fill(5)};
    reconcilePublicBoard({surface,grid,board:visible});const old=grid[0][0].el,neighbor=grid[0][1].el;
    const hidden=structuredClone(visible);hidden.typ[0]=null;hidden.val[0]=null;
    reconcilePublicBoard({surface,grid,board:hidden});const tile=grid[0][0];
    const safe=!node.contains(old)&&!tile.el.querySelector('image,.mult')&&tile.el.classList.contains('veiled')&&grid[0][1].el===neighbor;
    reconcilePublicBoard({surface,grid,board:visible});
    return safe&&!!grid[0][0].el.querySelector('image,.mult')&&grid[0][1].el===neighbor;
   });assert.equal(veil,true);
   await page.locator('#hero-battle-portrait').evaluate(img=>img.decode());
   await page.locator('#enemy-portrait').evaluate(img=>img.decode());
   for(const im of await page.locator('#spells .action-mark img').all())await im.evaluate(img=>img.decode());
   const board=await page.locator('#board .cell').evaluateAll(c=>c.map(b=>Number(b.dataset.type)));
   const m=Engine.legalMoves(board)[0];assert.ok(m);
   await page.locator('#board .cell').nth(m.a).click();await page.locator('#board .cell').nth(m.b).click();
   await page.locator('#board[data-phase=swap]').waitFor();await page.locator('#board[data-phase=clear]').waitFor();
   await page.locator('#feedback-content[data-revision]').waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.locator('#back').click();await page.locator('#hall').waitFor();
   assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);if(hosted){assert.ok(requests.length>0);assert.ok(requests.every(u=>u.startsWith(origin+prefix)));}else assert.deepEqual(requests,[]);await page.close();
  }
  console.log('Offline and hosted-subpath preview: desktop/mobile, original art, battle action; no external requests.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
