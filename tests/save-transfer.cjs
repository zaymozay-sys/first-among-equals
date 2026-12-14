'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('original-battle-dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
async function serve(){const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(file,(err,buf)=>{if(err){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(buf);});});await new Promise(r=>server.listen(0,'127.0.0.1',r));return {server,url:'http://127.0.0.1:'+server.address().port};}
(async()=>{const a=await serve(),b=await serve();const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});try{
 const p=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
 await p.goto(a.url);await p.waitForSelector('#arena-monster');await p.click('#arena-monster');await p.selectOption('#psr-hunt-faction','human');await p.fill('#psr-hunt-name','Перенос героя');await p.click('#psr-hunt-create');await p.waitForSelector('#psr-hunt-progress');
 const saved=await p.evaluate(()=>PSRProgressStore.exportSave());assert.ok(saved);
 assert.equal(await p.evaluate(s=>PSRProgressStore.importSave(s),saved),false,'no overwrite');
 await p.goto(b.url);await p.waitForSelector('#arena-monster');
 assert.equal(await p.evaluate(()=>PSRProgressStore.read()),null,'separate origins');
 assert.equal(await p.evaluate(()=>PSRProgressStore.importSave('{"format":"wrong"}')),false);
 await p.click('#psr-nav-settings');
 await p.locator('#psr-import-file').setInputFiles({name:'psr-hunt-save.json',mimeType:'application/json',buffer:Buffer.from(saved)});
 await p.waitForFunction(()=>PSRProgressStore.read()?.name==='Перенос героя');
 assert.deepEqual(JSON.parse(await p.evaluate(()=>PSRProgressStore.exportSave())),JSON.parse(saved));
 const [download]=await Promise.all([p.waitForEvent('download'),p.click('#psr-export-save')]);assert.equal(download.suggestedFilename(),'psr-hunt-save.json');
 await p.reload();await p.waitForSelector('#arena-monster');assert.deepEqual(JSON.parse(await p.evaluate(()=>PSRProgressStore.exportSave())),JSON.parse(saved));
 console.log('PSR: two origins, invalid file, no overwrite, UI import/export and reload passed');
 }finally{await browser.close();a.server.close();b.server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
