'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
 for(const width of [1440,390,320]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  await page.goto(pathToFileURL(path.resolve('original-battle-dist/index.html')).href);
  await page.locator('#psr-lobby').waitFor();
  await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});assert.equal(await page.locator('#psr-loading-percent').textContent(),'100%');assert.equal(await page.locator('#psr-loading').isVisible(),false);
  assert.equal(await page.locator('#arena-hero').getAttribute('aria-pressed'),'true');
  const full=page.locator('#psr-approved-art');await full.evaluate(img=>img.decode());assert.equal(await full.evaluate(img=>img.naturalWidth),1672);assert.equal(await full.evaluate(img=>img.naturalHeight),941);
  assert.equal(await page.locator('#psr-prepare').isVisible(),false);
  if(width>700){assert.ok(await full.isVisible());assert.ok(await page.locator('#arena-hero').evaluate(n=>Math.abs(n.getBoundingClientRect().left-n.parentElement.getBoundingClientRect().left-n.parentElement.getBoundingClientRect().width*.18)<2));}else{assert.ok(await page.locator('#arena-hero img').isVisible());await page.locator('#arena-monster img').evaluate(img=>img.decode());}
  assert.equal(await page.locator('#psr-bottom-nav button').count(),9);
  const symmetry=await page.locator('#psr-bottom-nav').evaluate(nav=>{const n=nav.getBoundingClientRect(),mid=n.left+n.width/2,centers=[...nav.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();return r.left+r.width/2;});return {center:Math.abs(centers[4]-mid),pairs:[0,1,2,3].map(i=>Math.abs(centers[i]+centers[8-i]-2*mid))};});
  assert.ok(symmetry.center<1,'Battle button must be centered');assert.ok(symmetry.pairs.every(x=>x<1),'Navigation positions must be symmetric');
  if(width>700){for(const art of await page.locator('#psr-bottom-nav img').all()){await art.evaluate(n=>n.decode());assert.ok(await art.isVisible());}}
  assert.ok(await page.locator('[data-section=back]').isDisabled());
  await page.locator('[data-section=hero]').click();assert.ok(await page.locator('#psr-section').isVisible());await page.locator('#level').fill('8');
  for(const faction of ['human','dwarf','elf','lizard']){await page.locator('#faction').selectOption(faction);for(const level of [1,50,100]){await page.locator('#level').fill(String(level));const expected=await page.evaluate(({faction,level})=>{const p=Combat.heroPreview(Hero.baseHp(level),Hero.dmgMult(level),Factions.statsAt(faction,Hero.tierFloat(level)));return {health:p.max,power:Combat.basePower(p),defense:Combat.armorOf(p),block:p.stats.block};},{faction,level});for(const [k,v] of Object.entries(expected))assert.equal(await page.locator('[data-stat='+k+']').textContent(),String(v)+(k==='block'?'%':''));assert.equal(await page.locator('#psr-hero-ability-name').textContent(),await page.evaluate(f=>Factions.get(f).ability.name,faction));}}
  await page.locator('#faction').selectOption('dwarf');await page.locator('#gender').selectOption('f');assert.equal(await page.locator('#psr-hero-title').textContent(),await page.evaluate(()=>Factions.heroTitle('dwarf','f')));await page.locator('#gender').selectOption('m');await page.locator('#level').fill('8');await page.locator('#psr-hero-name').fill('Альфа');await page.locator('#psr-save-hero').click();await page.locator('#psr-hero-name').fill('Другое имя');await page.locator('#psr-load-hero').click();assert.equal(await page.locator('#psr-hero-name').inputValue(),'Альфа');
  for(const id of ['gear','talents','quests','rating','chronicle','settings']){await page.locator('[data-section='+id+']').click();assert.ok(await page.locator('#psr-section').isVisible());assert.equal(await page.locator('[data-section='+id+']').getAttribute('aria-current'),'page');assert.ok(await page.locator('#psr-section-body > .psr-section-status').isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  await page.locator('[data-section=back]').click();assert.equal(await page.locator('[data-section=chronicle]').getAttribute('aria-current'),'page');
  await page.locator('[data-section=battle]').click();assert.ok(await page.locator('#psr-arena-hall').isVisible());
  if(process.env.CI){fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/original-battle-approved-hall-'+width+'.png',fullPage:true});}
  await page.locator('[data-section=gear]').click();assert.equal(await page.locator('.psr-gear-slot').count(),12);await page.locator('#psr-gear-slot').selectOption('main');await page.locator('#psr-gear-tier').selectOption('1');await page.locator('#psr-gear-item').selectOption('sword-novice');await page.locator('#psr-gear-equip').click();assert.match(await page.locator('#psr-gear-status').textContent(),/надет/);assert.equal(await page.locator('.psr-inventory-card').count(),1);assert.ok(await page.locator('.psr-inventory-card button').last().isDisabled());await page.locator('#psr-gear-remove').click();assert.equal(await page.locator('.psr-inventory-card').count(),1);assert.equal(await page.locator('.psr-inventory-card button').last().isDisabled(),false);await page.locator('[data-action=favorite]').click();assert.ok(await page.locator('[data-action=delete]').isDisabled());await page.locator('#psr-inventory-filter').selectOption('favorites');assert.equal(await page.locator('.psr-inventory-card').count(),1);await page.locator('[data-action=protect]').click();await page.locator('[data-action=favorite]').click();assert.equal(await page.locator('.psr-inventory-card').count(),0);await page.locator('#psr-inventory-filter').selectOption('protected');assert.equal(await page.locator('.psr-inventory-card').count(),1);assert.ok(await page.locator('[data-action=delete]').isDisabled());await page.locator('[data-action=protect]').click();await page.locator('#psr-inventory-filter').selectOption('all');assert.equal(await page.locator('[data-action=delete]').isDisabled(),false);await page.locator('[data-action=favorite]').click();await page.locator('#psr-gear-equip').click();await page.locator('#psr-save-gear').click();assert.match(await page.locator('#psr-gear-status').textContent(),/сохранены/);await page.locator('[data-section=battle]').click();
  await page.locator('#arena-hero').click();assert.equal(await page.locator('#level').inputValue(),'8');assert.ok(await page.locator('#hero-arena').isVisible());assert.equal(await page.locator('#psr-arena-hall').isVisible(),false);
  await page.locator('#psr-back-hall').click();assert.ok(await page.locator('#psr-arena-hall').isVisible());await page.locator('#arena-hero').click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(await page.locator('.psr-faction-card').count(),4);await page.locator('.psr-faction-card[data-faction=elf]').click();assert.equal(await page.locator('#opponentFaction').inputValue(),'elf');await page.locator('#opponentGender').selectOption('f');await page.locator('#opponentLevel').fill('10');assert.match(await page.locator('#hero-summary').textContent(),/10/);
  if(process.env.CI){fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/original-battle-lobby-'+width+'.png',fullPage:true});}
  await page.locator('#psr-start').click();await page.locator('html[data-psr-original=ready][data-psr-mode=hero]').waitFor({timeout:30000});
  await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});assert.equal(await page.locator('#psr-loading-percent').textContent(),'100%');
  assert.equal(await page.evaluate(()=>Profile.data.name),'Альфа');assert.equal(await page.evaluate(()=>Profile.gear().main.id),'sword-novice');assert.equal(await page.evaluate(()=>fighters.left.gear.main.id),'sword-novice');assert.equal(await page.evaluate(()=>fighters.right.shadowHero.faction),'elf');assert.equal(await page.evaluate(()=>fighters.right.shadowHero.level),10);assert.equal(await page.evaluate(()=>fighters.right.shadowHero.gender),'f');
  if(process.env.CI)await page.screenshot({path:'test-results/original-battle-hero-'+width+'.png'});
  await page.goto(pathToFileURL(path.resolve('original-battle-dist/index.html')).href);
  await page.locator('#arena-monster').click();assert.ok(await page.locator('#monster option').count()>=89);
  await page.locator('#monster-search').fill('несуществующиймонстр123');assert.equal(await page.locator('#monster option').count(),0);assert.ok(await page.locator('#random-monster').isDisabled());await page.locator('#monster-search').fill('');
  assert.ok(await page.locator('.psr-monster-card').count()>=89);await page.locator('.psr-monster-card[data-monster=rat]').click();assert.equal(await page.locator('#monster').inputValue(),'rat');await page.locator('#monsterLevel').fill('1');
  if(process.env.CI)await page.screenshot({path:'test-results/original-battle-monster-lobby-'+width+'.png',fullPage:true});
  await page.locator('#psr-start').click();
  await page.locator('html[data-psr-original=ready]').waitFor({timeout:30000});
  await page.locator('#board .tile').last().waitFor();
  await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});assert.equal(await page.locator('#psr-loading-percent').textContent(),'100%');
  assert.equal(await page.evaluate(()=>fighters.right.monsterId),'rat');assert.equal(await page.evaluate(()=>fighters.right.shadowHero),null);
  assert.ok(await page.locator('#fighter-left .avatar').isVisible());assert.ok(await page.locator('#fighter-right .avatar').isVisible());
  assert.ok(await page.locator('#spellbar button.magic').count()>0);assert.equal(await page.locator('#map-view').isVisible(),false);
  assert.ok(await page.locator('#board').evaluate(n=>Math.abs(n.getBoundingClientRect().width-n.getBoundingClientRect().height)<2));
  await page.waitForTimeout(1000);
  if(process.env.CI){fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/original-battle-'+width+'.png'});}
  await page.evaluate(()=>PSRHome());await page.locator('#psr-lobby').waitFor();await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});assert.equal(await page.locator('#arena-monster').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#monster').inputValue(),'rat');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await page.close();
 }
 console.log('Original HM client battle boot and original panels verified at 1440/390/320; no external requests.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
