'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
    args: ['--no-sandbox']
  });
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
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({viewport: {width, height: 900},isMobile:width<700,hasTouch:width<700,locale:'ru-RU'});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        const key = 'first-among-equals:preview-original:hunt:v1';
        const storage = localStorage;
        if (!storage.getItem(key)) storage.setItem(key, JSON.stringify({
          version: 1, id: 'hunter', name: 'Охотник', faction: 'dwarf', gender: 'm',
          xp: 0, wins: 1, items: [{id: 'sword-novice', tier: 3, uid: 'hunt-test-sword'}],
          materials: {coins: 1000000000, punch: 0, runes: {}, gems: {4: 1, 5: 1}, resources: {'resin:3': 10}}
        }));
        Object.defineProperty(window, 'promoteTestHero', {value: (xp, resources) => {
          const hero = JSON.parse(storage.getItem(key));
          storage.setItem(key, JSON.stringify({...hero, xp, materials: {...hero.materials, resources}}));
        }});
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
      await page.locator('#psr-loading[data-state=hidden]').waitFor({state: 'attached'});
      await page.evaluate(() => {
        // Set the level using the pinned experience table.
        const materials = {'resin:3': 10};
        for (const r of Gear.upgradeCost({id:'sword-novice',tier:3}).res) {
          const key = r.kind + ':' + r.tier;
          materials[key] = (materials[key] || 0) + r.n;
        }
        promoteTestHero(Hero.totalFor(31), materials);
      });
      await page.reload();
      await page.locator('#psr-loading[data-state=hidden]').waitFor({state: 'attached'});
      await page.locator('#psr-nav-gear').click();
      await page.locator('#psr-open-workshop').click();
      assert.equal(await page.locator('.hunter-supply:has(#psr-buy-rune-vitality) .hunter-effect').textContent(),
        await page.evaluate(()=>Runes.descAt('rune-vitality',Hero.tierFor(31))));
      const before = await page.evaluate(() => {
        const state=PSRProgressStore.armory();
        return {state, total: PSRHuntWorkshopPrice('rune-vitality',31,'dwarf')+PSRHuntWorkshopPrice('punch',31,'dwarf')};
      });
      await page.locator('#psr-buy-rune-vitality').click();
      await page.locator('#psr-buy-punch').click();
      const bought = await page.evaluate(() => PSRProgressStore.materials());
      assert.equal(bought.coins,1000000000-before.total);
      assert.equal(bought.punch,1);
      assert.equal(bought.runes['rune-vitality'],1);
      assert.equal(await page.evaluate(({heroId,revision})=>PSRProgressStore.buyWorkshop(heroId,revision,'punch'),before.state),false);
      await page.locator('#psr-workshop-gear').click();
      await page.locator('#psr-open-equipment').click();
      if (width < 700) await page.locator(".home-modal [data-itab=gear]").click();
      await page.locator('.stash-grid button[data-stash]').first().click();
      const card = page.locator('.icard-modal');
      await card.locator('[data-rune-insert=rune-vitality]').click();
      await card.locator('[data-gem=drill]').click();
      await card.locator('[data-gem-insert="4"]').click();
      const expectedCoins=await page.evaluate(()=>PSRProgressStore.materials().coins-PSRTemperCost(PSRProgressStore.armory().items[0]).coins);
      await card.locator('[data-psr-forge=temper]').click();
      assert.equal(await page.evaluate(()=>PSRProgressStore.materials().coins),expectedCoins);
      await card.locator('[data-psr-forge="cut:5"]').click();
      await card.locator('[data-psr-forge=tier]').click();
      await card.locator('[data-ic=equip]').click();
      const after = await page.evaluate(() => ({
        armory: PSRProgressStore.armory(), materials: PSRProgressStore.materials()
      }));
      assert.equal(after.armory.items[0].uid, 'hunt-test-sword');
      assert.equal(after.armory.items[0].tier, 4);
      assert.equal(after.armory.items[0].plus, 1);
      assert.equal(after.armory.items[0].cut, 5);
      assert.ok(after.materials.coins < 1000000000);
      assert.equal(after.armory.items[0].runes[0], 'rune-vitality');
      assert.deepEqual(after.armory.items[0].gems, [4]);
      assert.deepEqual(after.materials.runes, {});
      assert.deepEqual(after.materials.gems, {});
      assert.equal(after.materials.punch, 0);
      const stale = await page.evaluate(({heroId, revision}) =>
        PSRProgressStore.enhance(heroId, revision - 1, 'hunt-test-sword', {kind: 'gem-remove', slot: 0}), after.armory);
      assert.deepEqual(stale, {ok: false, reason: 'stale'});
      await page.reload();
      await page.locator('#psr-loading[data-state=hidden]').waitFor({state: 'attached'});
      assert.deepEqual(await page.evaluate(() => ({
        armory: PSRProgressStore.armory(), materials: PSRProgressStore.materials()
      })), after);
      const active = await page.locator('#psr-hunt-progress').isVisible();
      if (!active) await page.locator('#arena-monster').click();
      await page.locator('.psr-hunt-guards summary').click();
      await page.locator('#psr-hunt-guard-1').click();
      await page.locator('html[data-psr-original=ready][data-psr-mode=monster]').waitFor();
      const equipped = await page.evaluate(() => fighters.left.gear.main);
      assert.equal(equipped.tier, 4);
      assert.equal(equipped.plus, 1);
      assert.equal(equipped.cut, 5);
      assert.equal(equipped.uid, 'hunt-test-sword');
      assert.equal(equipped.runes[0], 'rune-vitality');
      assert.deepEqual(equipped.gems, [4]);
      const victory = await page.evaluate(() => {
        const monster = fighters.right, hero = PSRProgressBattle.hero;
        const stock = PSRProgressStore.materials();
        const expected = Bestiary.rollDrops(monster.monsterId, monster.tier, () => 0, hero.faction, Hero.tierFor(Hero.levelOf(hero.xp).level), 1, monster.lvl);
        moves = 100;
        const random = Math.random;
        try {
          Math.random = () => 0;
          const result = grantRewardsBase();
          return {stock, expected, result, duplicate: grantRewardsBase(), after: PSRProgressStore.materials(),
            coins: Math.round(expected.coins * Factions.perk(hero.faction, 'coins'))};
        } finally {
          Math.random = random;
        }
      });
      assert.match(victory.result, /Монеты/);
      assert.match(victory.result, /Самоцвет/);
      assert.deepEqual(victory.after.gems, {1: 2});
      assert.equal(victory.duplicate, '');
      assert.equal(victory.after.coins, victory.stock.coins + victory.coins);
      assert.ok(victory.expected.resources.length > 0);
      for (const {kind, tier, n} of victory.expected.resources) {
        const key = kind + ':' + tier;
        assert.equal(victory.after.resources[key], (victory.stock.resources[key] || 0) + n);
      }
      await page.reload();
      await page.locator('#psr-loading[data-state=hidden]').waitFor({state: 'attached'});
      assert.deepEqual(await page.evaluate(() => PSRProgressStore.materials()), victory.after);
      assert.deepEqual(errors, []);
      await page.close();
    }
    for (const width of [1440, 390]) {
      const page = await browser.newPage({viewport: {width, height: 900},isMobile:width<700,hasTouch:width<700,locale:'ru-RU'});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const ready = () => page.locator('#psr-loading[data-state=hidden]').waitFor({state: 'attached'});
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
      await ready();
      if(width<700)await page.evaluate(()=>localStorage.setItem('wip-battle-dock','old'));
      await page.locator('#arena-monster').click();
      await page.locator('#psr-hunt-create').click();
      await page.locator('#psr-hunt-map-from-catalog').click();
      await page.locator('.psr-route-canvas').waitFor();
      await page.locator('#psr-hunt-map-back').click();
      for (const id of ['rat','wolf','bandit','goblin']) assert.ok(await page.locator('#psr-hunt-'+id).isEnabled());
      assert.equal(await page.locator('.psr-hunt-card').count(), await page.evaluate(()=>new Set(Bestiary.ORDER).size));
      const dragon=page.locator('#psr-hunt-dragon');
      const dragonName=await dragon.locator('strong').textContent();
      await page.locator('#psr-hunt-search').fill(dragonName);
      assert.equal(await page.locator('#psr-hunt-rat').count(),0);
      await dragon.click();
      assert.equal(await page.locator('#psr-encounter-name').textContent(),dragonName);
      await page.locator('#psr-encounter-level').fill('100');
      assert.ok(await page.isDisabled('#psr-encounter-start'));
      await page.click('#psr-available-level');
      assert.equal(await page.inputValue('#psr-encounter-level'),'1');
      await page.locator('#psr-encounter-start').click();
      await page.locator('html[data-psr-original=ready][data-psr-mode=monster]').waitFor();
      assert.deepEqual(await page.evaluate(()=>[Profile.level(),fighters.right.monsterId,fighters.right.lvl]),[1,'dragon',1]);
      if(width<700){
        assert.equal(await page.evaluate(()=>document.body.classList.contains('old-dock')),false);
        assert.equal(await page.evaluate(()=>document.getElementById('dock-css').disabled),false);
      }
      await page.evaluate(()=>{stopTurnTimer();showOverlay('Поражение',defeatAdvice());});
      assert.equal(await page.locator('.psr-result-footer #psr-next-fight').count(),0);
      assert.ok(await page.locator('.psr-result-footer .to-map').isVisible());
      const returnToHunt=page.locator('.battle-result .to-map');
      assert.equal(await returnToHunt.textContent(),'К выбору монстра');
      assert.doesNotMatch(await page.locator('.battle-result').textContent(),/на карту|на карте/i);
      assert.ok((await returnToHunt.boundingBox()).height>=40);
      await returnToHunt.click();
      await page.locator('#psr-hunt-progress').waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3));
      await page.locator('#psr-hunt-gear').click();
      await page.locator('#psr-open-equipment').waitFor();
      await page.locator('#psr-public-back').click();
      await page.locator('#arena-monster').click();
      assert.equal(await page.evaluate(() => PSRProgressStore.materials().coins), 0);
      assert.deepEqual(await page.evaluate(() => PSRProgressStore.armory().items), []);
      let loot;
      for (let attempt = 0; attempt < 20; attempt++) {
        await page.locator('#psr-hunt-rat').click();
        await page.fill('#psr-encounter-level','1');
        await page.locator('#psr-encounter-start').click();
        await page.locator('html[data-psr-original=ready][data-psr-mode=monster]').waitFor();
        loot = await page.evaluate(() => {
          // Drive the victory callback with a deterministic roll. The game supplies all XP, gear and funds.
          moves = 100;
          const random = Math.random;
          try {
            Math.random = () => 0;
            assertReward();
            const state = PSRProgressStore.armory(), entry = state.items[0];
            return {entry, enough: !!entry && PSRProgressStore.materials().coins >= PSRTemperCost(entry).coins};
          } finally { Math.random = random; }
          function assertReward() {
            const report=grantRewardsBase(); if (!report.includes('Добыча')) throw new Error('Hunt reward did not produce gear: '+report);
          }
        });
        await page.evaluate(() => PSRHome());
        await ready();
        if (loot.enough) break;
      }
      assert.ok(loot?.enough, 'The starting hero should earn the first tempering cost');
      await page.locator('#psr-public-back').click();
      assert.deepEqual(await page.evaluate(()=>PSRProgressStore.routeWins()),{rat:[1]});
      await page.locator('#psr-nav-settings').click();
      await page.locator('#psr-hunt-map-open').click();
      const map=page.locator('.psr-route-map');
      await map.locator('canvas').waitFor();
      assert.equal(await map.locator('.psr-route-legend button').count(),10);
      assert.equal(await map.locator('select option').count(),89);
      assert.match(await map.locator('output').textContent(),/Пройдено/);
      await map.getByRole('button',{name:'Перейти в зону 41–50'}).click();
      const canvas=map.locator('canvas');
      const stationPoint=await canvas.evaluate(node=>({x:node.clientWidth/2,y:node.clientHeight/2-10*14*.65}));
      await canvas.click({position:stationPoint});
      assert.match(await map.locator('output').textContent(),/уровень 51 · Нет записи/);
      await map.getByRole('button',{name:'Перейти в зону 91–100'}).click();
      assert.match(await map.locator('output').textContent(),/уровень 91 · Нет записи/);
      await map.getByRole('button',{name:'Увеличить масштаб'}).click();
      await map.getByRole('button',{name:'Показать все зоны'}).click();
      await map.getByLabel('Только линии с победами').check();
      assert.equal(await map.locator('select option').count(),1);
      assert.ok(await map.getByRole('button',{name:'Начать бой с выбранным монстром'}).isDisabled());
      await map.getByRole('button',{name:'Ближайшая непройденная станция'}).click();
      await map.getByRole('button',{name:'Начать бой с выбранным монстром'}).click();
      await page.locator('html[data-psr-original=ready][data-psr-mode=monster]').waitFor();
      assert.deepEqual(await page.evaluate(()=>[fighters.right.monsterId,fighters.right.lvl]),['rat',2]);
      await page.evaluate(()=>PSRHome());
      await ready();
      await page.locator('#psr-public-back').click();

      await page.locator('#psr-nav-gear').click();
      await page.locator('#psr-open-equipment').click();
      if (width < 700) await page.locator('.home-modal [data-itab=gear]').click();
      await page.locator('.stash-grid button[data-stash]').first().click();
      const card = page.locator('.icard-modal');
      await card.locator('[data-psr-forge=temper]').click();
      await card.locator('[data-ic=equip]').click();
      await page.reload();
      await ready();
      if (!await page.locator('#psr-hunt-progress').isVisible()) await page.locator('#arena-monster').click();
      await page.locator('#psr-hunt-rat').click();
        await page.locator('#psr-encounter-start').click();
      await page.locator('html[data-psr-original=ready][data-psr-mode=monster]').waitFor();
      const worn = await page.evaluate(uid => Object.values(fighters.left.gear).find(entry => entry?.uid === uid), loot.entry.uid);
      assert.equal(worn?.plus, 1);
      const drop=await page.evaluate(async()=>{
        stopTurnTimer();
        const total=()=>Object.values(PSRProgressStore.stock()).flatMap(Object.values).reduce((a,b)=>a+b,0);
        const before=total();
        for(let r=0;r<6;r++)for(let c=0;c<6;c++){
          const ti=r===0&&c<5?2:(r+c)%4;
          grid[r][c]?.el.remove();
          grid[r][c]=createTile({type:GEM_TYPES[ti],ti,value:1},r,c);
        }
        await resolveBoard('left');
        return {delta:total()-before,hasDock:!!document.querySelector('#battle-dock .bagitem')};
      });
      assert.deepEqual(drop,{delta:1,hasDock:true});

      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('Hunt armory enhancements persisted on desktop and mobile.');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
