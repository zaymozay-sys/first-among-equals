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
   await page.locator('#hero-battle-portrait').evaluate(img=>img.decode());
   assert.equal(await page.locator('#board .turn-glow .seam').count(),14);
   await page.locator('#sound-toggle').click();assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'),'false');
   await page.locator('#enemy-portrait').evaluate(img=>img.decode());
   for(const im of await page.locator('#spells .action-mark img').all())await im.evaluate(img=>img.decode());
   await page.locator('#spells [data-action=fire]').click();
   await page.locator('#board .cell').nth(14).hover();
   assert.equal(await page.locator('#board .target-preview').count(),9);
   await page.locator('#cancel-aim').click();
   assert.equal(await page.locator('#board .target-preview').count(),0);
   const board=await page.locator('#board .cell').evaluateAll(c=>c.map(b=>{const img=b.querySelector('img');return img?['sapphire','ruby','emerald','onyx'].indexOf(img.getAttribute('src').split('/').pop().split('.')[0]):-1;}));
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
