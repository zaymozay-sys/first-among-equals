'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright-core');
const root=path.resolve('preview-dist'),candidate=path.resolve(process.env.PREVIEW_ORIGINAL_DIR||'original-preview-source/original-battle-dist');
const prefix='/first-among-equals/',sub=prefix+'preview-original/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.json':'application/json','.txt':'text/plain'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),original=u.pathname.startsWith(sub),base=original?candidate:root,start=original?sub:prefix;
 if(!u.pathname.startsWith(start)){res.writeHead(404);return res.end();}
 const f=path.resolve(base,decodeURIComponent(u.pathname.slice(start.length))||'index.html');if(!f.startsWith(base+path.sep)){res.writeHead(404);return res.end();}
 fs.readFile(f,(err,b)=>{if(err){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(b);});
});
(async()=>{let browser;await new Promise(r=>server.listen(0,'127.0.0.1',r));try{
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],external=[];
  await page.goto(origin+prefix);await page.evaluate(()=>localStorage.setItem('psr-preview-isolation-probe','original'));
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+sub))external.push(r.url());});
  await page.goto(origin+sub);await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});await page.locator('[data-section=hero]').click();
  await page.locator('#psr-hero-name').fill('Хранитель');await page.locator('#faction').selectOption('elf');await page.locator('#gender').selectOption('f');await page.locator('#level').fill('17');await page.locator('#psr-save-hero').click();assert.match(await page.locator('#psr-save-status').textContent(),/сохранён в этом браузере/);
  await page.reload();await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});await page.locator('[data-section=hero]').click();assert.equal(await page.locator('#psr-hero-name').inputValue(),'Хранитель');assert.equal(await page.locator('#faction').inputValue(),'elf');assert.equal(await page.locator('#gender').inputValue(),'f');assert.equal(await page.locator('#level').inputValue(),'17');
  await page.locator('[data-section=gear]').click();await page.locator('#psr-gear-slot').selectOption('main');await page.locator('#psr-gear-tier').selectOption('1');await page.locator('#psr-gear-item').selectOption('sword-novice');await page.locator('#psr-gear-equip').click();await page.locator('[data-action=favorite]').click();await page.locator('[data-action=protect]').click();await page.locator('#psr-preset-name').fill('Арена');await page.locator('#psr-preset-create').click();await page.locator('#psr-save-gear').click();assert.match(await page.locator('#psr-gear-status').textContent(),/сохранены/);
  await page.reload();await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});await page.locator('[data-section=gear]').click();assert.equal(await page.locator('.psr-inventory-card').count(),1);assert.match(await page.locator('.psr-inventory-card').textContent(),/Надет/);assert.equal(await page.locator('.psr-inventory-card button').last().isDisabled(),true);assert.equal(await page.locator('[data-action=favorite]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('[data-action=protect]').getAttribute('aria-pressed'),'true');await page.locator('#psr-preset-select').selectOption('Арена');assert.equal(await page.locator('#psr-preset-apply').isDisabled(),false);assert.equal(await page.evaluate(()=>PSRApplyPreset({slots:{main:'psr-absent-1'}},[],{level:17,faction:'elf'}).ok),false);
  await page.locator('[data-section=talents]').click();await page.locator('[data-talent-add=health]').click();await page.locator('#psr-talent-save').click();assert.match(await page.locator('#psr-talent-status').textContent(),/сохранены/);await page.reload();await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});await page.locator('[data-section=talents]').click();assert.equal(await page.locator('[data-rank=health]').textContent(),'1 / 5');assert.equal(await page.evaluate(()=>Object.keys(PSRCleanTalents({health:5,power:5},9)).length),0);
  await page.goto(origin+sub+'?faction=dwarf&level=1&monster=rat&monsterLevel=1');
  await page.locator('html[data-psr-original=ready]').waitFor({timeout:30000});
  assert.ok(await page.locator('#board .tile').count()>0);assert.ok(await page.locator('#fighter-left .avatar').isVisible());assert.ok(await page.locator('#fighter-right .avatar').isVisible());
  assert.equal(await page.evaluate(()=>localStorage.getItem('psr-preview-isolation-probe')),null);
  await page.evaluate(()=>localStorage.setItem('psr-preview-isolation-probe','candidate'));
  await page.waitForTimeout(500);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  await page.goto(origin+prefix);assert.equal(await page.evaluate(()=>localStorage.getItem('psr-preview-isolation-probe')),'original');external.length=0;
  const key='first-among-equals:preview-original:training-hero:v1';const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.equal(saved.name,'Хранитель');assert.equal(saved.faction,'elf');assert.equal(saved.level,17);assert.equal(saved.talents.health,1);assert.equal(saved.gear.main.id,'sword-novice');assert.equal(saved.items.length,1);
  await page.evaluate(k=>localStorage.setItem(k,'{invalid'),key);await page.goto(origin+sub);await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});await page.locator('[data-section=hero]').click();assert.equal(await page.locator('#psr-hero-name').inputValue(),'Герой');assert.equal(await page.locator('#psr-load-hero').isDisabled(),true);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await page.close();
 }
 console.log('Hosted original battle at GitHub Pages subpath: board and panels loaded, isolated browser storage, no external requests.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
