'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {kit,factions,trials}=require('./elite-kit.cjs');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
  const root = path.resolve('original-battle-dist');
  const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css'};
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const file = path.resolve(root, '.' + pathname);
    try {
      if (!file.startsWith(root + path.sep)) throw new Error('Invalid path');
      const data = await fs.readFile(file);
      res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'});
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 const url='http://127.0.0.1:'+server.address().port+'/index.html';
 try{
  for(const [level,id] of trials)for(const faction of factions){
   const width=[390,768,1440,320][factions.indexOf(faction)];
   const p=await browser.newPage({viewport:{width,height:800},hasTouch:width<1000,locale:'ru-RU'});
   p.setDefaultTimeout(12000);
   const errors=[];
   p.on('console',msg=>{if(msg.text().startsWith('ticket-check'))console.log(msg.text());});
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
   const {gear}=kit(level,faction,5);
   const items=Object.values(gear).filter(Boolean);
   const loadout=Object.fromEntries(Object.entries(gear).filter(([,e])=>e).map(([slot,e])=>[slot,e.uid]));
   await p.addInitScript(hero=>{
    const key='first-among-equals:preview-original:hunt:v1';
    if(!location.search&&!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(hero));
    if(location.search.includes('ticket=')){
     const record=JSON.parse(localStorage.getItem(key)||'null');
     console.info('ticket-check',!!record,record?.ticket?.id===new URLSearchParams(location.search).get('ticket'));
    }
   },{version:1,id:'hunter',name:'Охотник',gender:'m',faction,xp:global.Hero.totalFor(level),wins:level-1,routeWins:{...Object.fromEntries(global.Bestiary.ORDER.map(key=>[key,[level]])),[id]:Array.from({length:level-1},(_,i)=>i+1)},items,armory:{loadout}});
   await p.goto(url);
   await p.click('#arena-monster');
   await p.click('#psr-trials summary');
   await p.click('#psr-trial-'+level);
   const preview=await p.textContent('.psr-hunt-threat');
   await p.click('#psr-encounter-start');
   try{await p.waitForSelector('html[data-psr-mode=monster][data-psr-original=ready]');}
   catch(e){
    console.error(level,faction,await p.evaluate(()=>[document.documentElement.dataset.psrOriginal,document.body.className,document.querySelector('#psr-loading-message')?.textContent,document.documentElement.getBoundingClientRect().toJSON()]));
    throw e;
   }
   const state=await p.evaluate(()=>{
    const {left,right}=fighters;
    return {base:right.base,expected:Math.round(Math.round(Bestiary.scaledAt(right.monsterId,right.lvl,1,Profile.level()).hp*488/400)*World.ELITE.hp),id:right.monsterId,elite:right.elite,affixes:right.affixes,effect:World.AFFIXES[right.affixes[0]].name,
     worn:Object.values(left.gear).filter(Boolean).map(e=>[e.uid,e.plus]).sort()};
   });
   assert.equal(state.id,id);
   assert.deepEqual(await p.evaluate(()=>[PSRMonsterMind(30,0).total,PSRMonsterMind(96,0).total]),[40,100]);
   assert.ok(preview.includes('Здоровье +22%'),preview);
   assert.equal(state.base,state.expected);
   assert.ok(state.elite&&preview.includes(state.effect),preview);
   assert.deepEqual(state.affixes,[level===50?'petrify':'mire']);
   assert.deepEqual(state.worn,items.map(e=>[e.uid,5]).sort());
   assert.ok(preview.includes('+20%'),preview);
   // The enemy portrait moves continuously. Tap its actual centre.
   await p.waitForSelector('#psr-loading[data-state=hidden]',{state:'attached'});
   const avatar=await p.locator('#fighter-right .avatar').boundingBox();
   await p.mouse.click(avatar.x+avatar.width/2,avatar.y+avatar.height/2);
   const info=p.locator('.fi-pop');
   await info.waitFor();
   const mind=await p.evaluate(()=>PSRMonsterMind(fighters.right.level,Combat.intelBonus(fighters.right)));
   assert.equal(await p.evaluate(()=>PSRProgressBattle.hero.wins),level-1);
   assert.ok((await info.innerText()).includes(mind.total+' / 100'));
   assert.equal(await info.locator('.psr-intel-note').count(),mind.gain?1:0);
   assert.ok(await info.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
   await info.locator('.fi-close').click();
   await p.locator('#fighter-left .avatar').click();
   assert.ok(!(await info.innerText()).includes('Интеллект'));
   await info.locator('.fi-close').click();
   const tide=await p.evaluate(async()=>{
    const f=fighters.left;
    (f.prepUsed ||= {}).tide=true;
    const before=JSON.stringify(f.counts);
    const result=await castTide('left',Combat.tidePairs(typOf())[0]);
    const collect=Combat.tideCollector();
    const wave=()=>collect([0,1,2],[5,5,5],[6,6,6],3,false).reduce((a,b)=>a+b,0);
    return [result,JSON.stringify(f.counts)===before,wave(),wave(),wave()];
   });
   assert.deepEqual(tide,[0,true,27,13,0]);
   assert.deepEqual(await p.evaluate(()=>{
    const f=fighters.left;
    f.elx.power={left:1,tier:1};
    f.haste='scroll';
    const extra=finishAction('left',false);
    return [extra,f.elx.power?.left,!!f.haste,Combat.preparedSpellAvailable(f,'tide')];
   }),[2,1,false,false]);
   assert.deepEqual(errors,[]);
   console.log(level,faction,state.effect,state.worn.length);
   await p.close();
  }
 }finally{server.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
