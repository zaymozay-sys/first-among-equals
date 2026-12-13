'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const url=require('node:url').pathToFileURL(require('node:path').resolve('original-battle-dist/index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({locale:'en-US',viewport:{width:390,height:850}});
  const page=await ctx.newPage(),other=await ctx.newPage(),errors=[];
  for(const p of [page,other]){
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
   await p.goto(url);
   await p.waitForSelector('#arena-monster');
  }
  await page.click('#arena-monster');
  await page.click('#psr-hunt-create');
  await page.evaluate(()=>{
   const s=PSRProgressStore;
   for(let level=1;level<10;level++){
    const target={id:'rat',level},t=s.issue('monster',target),h=s.claim(t).hero;
    if(!s.award(h.id,h.xp,h.wins,0,1000,t,null,{coins:1,resources:[]},target))throw Error('Missing prior win');
   }
  });
  await page.click('#psr-public-back');await page.click('#arena-monster');
  assert.equal(await page.locator('.psr-hunt-card').count(),89);
  assert.equal(await page.locator('.hunt-cleared').count(),89);
  assert.match(await page.textContent('#psr-hunt-rat strong'),/[А-Яа-я]/);
  await page.click('#psr-hunt-rat');
  await page.fill('#psr-encounter-level','10');
  await page.click('#psr-encounter-start');
  const ready=()=>page.waitForSelector('html[data-psr-mode=monster][data-psr-original=ready]');
  await ready();
  assert.ok(await page.evaluate(()=>fighters.right.elite&&fighters.right.affixes.length===1));
  const display=await page.evaluate(()=>{
   const f=fighters.left, hp=f.hp, scrolls=f.psrScrolls;
   const inspect=value=>{
    f.hp=value;renderFighters();
    return document.querySelector('#fighter-left > .hpbar').classList.contains('psr-critical');
   };
   try{
    const low=inspect(Math.floor(f.max/4)), healed=inspect(f.max);
    f.psrScrolls={stoneskin:{clock:'opponent',left:2}};
    document.querySelector('#fighter-left > .avatar').click();
    const text=document.querySelector('.fi-pop').textContent;
    document.querySelector('#fighter-left > .avatar').click();
    return [low,healed,text.includes(Gear.CONSUMABLES.stoneskin.name),text.includes('Ходов противника: 2')];
   }finally{f.hp=hp;f.psrScrolls=scrolls;renderFighters();}
  });
  assert.deepEqual(display,[true,false,true,true]);
  assert.ok((await page.locator('#board').boundingBox()).width>150);
  assert.equal(await other.evaluate(()=>PSRProgressStore.issue('monster',{id:'rat',level:1})),null);
  const win=()=>page.evaluate(()=>{
   moves=100;
   const reward=grantRewardsBase();
   showOverlay('Победа!',reward);
   return reward;
  });
  assert.match(await win(),/Первая победа/);
  for(const [width,height] of [[354,652],[320,568],[390,850]]){
   await page.setViewportSize({width,height});
   await page.waitForSelector('#psr-next-fight');
   const layout=await page.evaluate(()=>{
    const panel=document.querySelector('#overlay .result-panel'),next=panel.querySelector('#psr-next-fight');
    const range=document.createRange();range.selectNodeContents(next);
    return {fits:panel.scrollWidth<=panel.clientWidth+1&&next.scrollWidth<=next.clientWidth+1,
     lines:range.getClientRects().length,xp:[...panel.querySelectorAll('.result-earned-xp,.psr-xp-line')].filter(n=>n.getClientRects().length).length};
   });
   assert.deepEqual(layout,{fits:true,lines:1,xp:1});
  }
  const previous=new URL(page.url()).searchParams.get('ticket');
  await Promise.all([page.waitForURL(u=>u.searchParams.has('ticket')&&u.searchParams.get('ticket')!==previous),page.click('#psr-next-fight')]);
  await ready();
  assert.deepEqual(await page.evaluate(()=>[fighters.right.lvl,fighters.right.elite]),[11,false]);
  await page.goto(url);
  await page.click('#arena-monster');
  await page.click('#psr-hunt-rat');
  await page.fill('#psr-encounter-level','10');
  await page.click('#psr-encounter-start');
  await ready();
  assert.doesNotMatch(await win(),/Первая победа/);
  assert.deepEqual(await page.evaluate(()=>PSRProgressStore.routeWins()),{rat:[1,2,3,4,5,6,7,8,9,10]});
  assert.deepEqual(errors,[]);
  console.log('RU, board, shared profile lock, elite, first win, next fight and replay passed.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
