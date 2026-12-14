'use strict';
const assert=require('node:assert/strict'),rules=require('../dev/psr-progression.js');
let progress;
for(let i=1;i<=16;i++){
 const r=rules.challenges(progress,Date.UTC(2026,11,13,20),true);
 assert.equal(r.bonus,(i===3?20:0)+(i===15?100:0));
 progress=r.progress;
}
const reset=rules.challenges(progress,Date.UTC(2026,11,13,21)).progress;
assert.deepEqual([reset.day.count,reset.week.count],[0,0]);
assert.equal(rules.xp(6,1,1,50),25);
assert.equal(rules.xp(6,5,1,150),6);
assert.equal(rules.xp(6,10,10,500),100);
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium}=require('playwright-core');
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
 try{
  const p=await browser.newPage({viewport:{width:320,height:780}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{window.testStorage=window.localStorage;});
  await p.goto('http://127.0.0.1:'+server.address().port+'/index.html');
  await p.click('#arena-monster');await p.click('#psr-hunt-create');
  assert.match(await p.evaluate(()=>PSRHuntPreview('pinestump',1,false)),/Смола 78%/);
  assert.doesNotMatch(await p.evaluate(()=>PSRHuntPreview('wolf',1,false)),/Смола/);
  assert.deepEqual(await p.evaluate(()=>['human','dwarf','elf','lizard'].map(faction=>{
   const roll=(wins,items)=>!!PSRHuntGearRoll({xp:0,faction,wins,items},'fixture',()=>.99);
   return [roll(6,[]),roll(7,[]),roll(7,[{}]),roll(8,[]),PSRGearChance({items:Array(500)}),PSRGearChance({items:Array(499)})>0];
  })),Array(4).fill([false,true,false,false,0,true]));
  const id=await p.evaluate(()=>{
   const s=PSRProgressStore;
   for(let i=0;i<3;i++){
    const t=s.issue('monster',{id:'rat',level:1}),h=s.claim(t).hero;
    const r=s.award(h.id,h.xp,h.wins,10,1000,t,null,{coins:1,resources:[]},{id:'rat',level:1,moves:5-i});
    if(!r)throw Error('Award failed');
   }
   const id=s.read().id;
   const key='first-among-equals:preview-original:hunt:v1';
   const backup=JSON.parse(window.testStorage.getItem(key+':backup'));
   if(backup?.id!==id||backup.wins!==3)throw Error('Missing backup before reload');
   window.testStorage.setItem(key,'{');
   if(s.read()?.id!==id)throw Error('Backup unreadable before reload');
   return id;
  });
  await p.reload();await p.waitForSelector('#arena-monster');
  assert.deepEqual(await p.evaluate(()=>{const s=PSRProgressStore,v=s.read();return [v.id,v.wins,v.stats.rat.best,s.materials().coins];}),[id,3,3,33]);
  await p.click('#psr-nav-hero');
  assert.match(await p.textContent('#psr-summary'),/Броня/);
  await p.click('#psr-public-back');await p.click('#psr-nav-settings');
  await p.click('#psr-speed');assert.match(await p.textContent('#psr-speed'),/быстрые/);
  await p.click('#psr-public-back');
  await p.click('#psr-nav-quests');
  assert.match(await p.textContent('.hunt-record'),/Получено/);
  await p.click('#psr-public-back');await p.click('#psr-nav-chronicle');await p.click('#psr-book');
  assert.equal(await p.locator('.hunt-record').count(),89);
  await p.selectOption('#psr-book-filter','new');
  assert.equal(await p.locator('.hunt-record').count(),88);
  await p.selectOption('#psr-book-filter','done');
  assert.equal(await p.locator('.hunt-record').count(),0);
  await p.selectOption('#psr-book-filter','started');
  assert.equal(await p.locator('.hunt-record').count(),1);
  await p.fill('#psr-public-content input[type=search]','крыса');
  assert.ok(await p.locator('.hunt-record').count()>0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=320));
  await p.click('#psr-continue-rat');
  assert.equal(await p.inputValue('#psr-encounter-level'),'2');
  await p.click('#psr-encounter-close');
  await p.waitForSelector('#psr-book-filter');
  assert.equal(await p.inputValue('#psr-book-filter'),'started');
  assert.equal(await p.inputValue('.psr-book-controls input'),'крыса');
  await p.click('#psr-book-reset');
  assert.equal(await p.locator('.hunt-record').count(),89);
  await p.click('#psr-public-back');await p.click('#psr-nav-rating');
  await p.click('#psr-continue-rat');
  assert.equal(await p.inputValue('#psr-encounter-level'),'2');
  await p.click('#psr-encounter-close');await p.waitForSelector('.psr-ranking');
  await p.click('#psr-public-back');await p.click('#psr-nav-chronicle');
  await p.click('#psr-goal-filter');
  assert.equal(await p.locator('.hunter-goals [data-earned=true]:visible').count(),0);
  await p.click('#psr-goal-filter');
  assert.equal(await p.locator('.hunter-goals article:visible').count(),7);
  await p.click('#psr-public-back');await p.click('#arena-monster');
  await p.click('#psr-hunt-map-from-catalog');
  await p.locator('.psr-route-legend button').nth(1).click();
  assert.equal(await p.textContent('.psr-route-legend [aria-pressed=true]'),'11–20');
  await p.locator('.psr-route-legend button').first().click();
  await p.getByRole('button',{name:'Ближайшая непройденная станция'}).click();
  assert.match(await p.textContent('.psr-route-map output'),/уровень 2 ·/);
  // The final missing station can be anywhere, including below the elite levels.
  const win=({start,end})=>{
   const s=PSRProgressStore;
   let result;
   for(let level=start;level>=end;level--){
    const target={id:'rat',level},t=s.issue('monster',target),h=s.claim(t).hero;
    const before=s.materials().coins;
    const award=()=>s.award(h.id,h.xp,h.wins,0,1000,t,null,{coins:1,resources:[]},target);
    const r=award();
    if(award()!==null)throw Error('Replayed ticket');
    result=[r.lineBonus,s.materials().coins-before-r.challengeBonus,s.routeWins().rat.length];
    if(level>2&&r.lineBonus)throw Error('Premature bonus');
   }
   return result;
  };
  // Legacy saves can have a gap below previously completed levels.
  await p.evaluate(()=>{
   const v=PSRProgressStore.read();
   v.routeWins={rat:[1,...Array.from({length:98},(_,i)=>i+3)]};
   window.testStorage.setItem('first-among-equals:preview-original:hunt:v1',JSON.stringify(v));
  });
  assert.match(await p.evaluate(()=>PSRHuntPreview('rat',2,false)),/За всю линию/);
  assert.deepEqual(await p.evaluate(win,{start:2,end:2}),[500,511,100]);
  await p.reload();await p.waitForSelector('#arena-monster');
  assert.deepEqual(await p.evaluate(win,{start:2,end:2}),[0,1,100]);
  await p.click('#psr-nav-hero');
  await p.selectOption('#psr-title','Покоритель линии');
  await p.reload();await p.click('#arena-monster');
  assert.match(await p.textContent('#psr-hunt-progress'),/Покоритель линии/);
  await p.click('#psr-trials summary');
  for(const trial of rules.trials){
   await p.click('#psr-trial-'+trial.level);
   assert.equal(await p.inputValue('#psr-encounter-level'),String(trial.level));
   assert.ok((await p.textContent('.psr-hunt-threat')).includes(trial.title));
   assert.ok(await p.isDisabled('#psr-encounter-start'));
   await p.click('#psr-encounter-close');
  }
  await p.click('#psr-public-back');
  const cost=await p.evaluate(()=>{
   const price=Talents.respecCost(20),key='first-among-equals:preview-original:hunt:v1';
   const v=PSRProgressStore.read();
   v.xp=Hero.totalFor(20);
   v.armory={talents:{health:1}};
   v.materials.coins=price+17;
   window.testStorage.setItem(key,JSON.stringify(v));
   return price;
  });
  await p.click('#psr-nav-talents');
  await p.click('#psr-reset-talents');await p.click('#psr-reset-cancel');
  assert.equal(await p.evaluate(()=>PSRProgressStore.materials().coins),cost+17);
  await p.click('#psr-reset-talents');await p.click('#psr-reset-confirm');
  await p.reload();await p.waitForSelector('#arena-monster');
  assert.deepEqual(await p.evaluate(()=>[PSRProgressStore.materials().coins,Talents.spent(PSRProgressStore.armory().talents)]),[17,0]);
  assert.deepEqual(errors,[]);
  console.log('Backup, awards, rollover, records, search and nearest station passed');
 }finally{server.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
