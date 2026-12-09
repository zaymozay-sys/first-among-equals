'use strict';

const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {chromium} = require('playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
    args: ['--no-sandbox']
  });
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({viewport: {width, height: 900}});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        const key = 'first-among-equals:preview-original:hunt:v1';
        const storage = localStorage;
        if (!storage.getItem(key)) storage.setItem(key, JSON.stringify({
          version: 1, id: 'hunter', name: 'Охотник', faction: 'dwarf', gender: 'm',
          xp: 0, wins: 1, items: [{id: 'sword-novice', tier: 3, uid: 'hunt-test-sword'}],
          materials: {punch: 1, runes: {'rune-vitality': 1}, gems: {4: 1}, resources: {'resin:3': 10}}
        }));
        Object.defineProperty(window, 'promoteTestHero', {value: xp => {
          const hero = JSON.parse(storage.getItem(key));
          storage.setItem(key, JSON.stringify({...hero, xp}));
        }});
      });
      await page.goto(pathToFileURL(path.resolve('original-battle-dist/index.html')).href);
      await page.locator('#psr-loading[data-state=hidden]').waitFor({state: 'attached'});
      await page.evaluate(() => {
        // Set the level using the pinned experience table.
        promoteTestHero(Hero.totalFor(31));
      });
      await page.reload();
      await page.locator('#psr-loading[data-state=hidden]').waitFor({state: 'attached'});
      await page.locator('#psr-nav-gear').click();
      await page.locator('#psr-open-equipment').click();
      if (width < 700) await page.locator(".home-modal [data-itab=gear]").click();
      await page.locator('.stash-grid button[data-stash]').first().click();
      const card = page.locator('.icard-modal');
      await card.locator('[data-rune-insert=rune-vitality]').click();
      await card.locator('[data-gem=drill]').click();
      await card.locator('[data-gem-insert="4"]').click();
      await card.locator('[data-ic=equip]').click();
      const after = await page.evaluate(() => ({
        armory: PSRProgressStore.armory(), materials: PSRProgressStore.materials()
      }));
      assert.equal(after.armory.items[0].uid, 'hunt-test-sword');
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
      await page.locator('#psr-hunt-rat').click();
      await page.locator('html[data-psr-original=ready][data-psr-mode=monster]').waitFor();
      const equipped = await page.evaluate(() => fighters.left.gear.main);
      assert.equal(equipped.uid, 'hunt-test-sword');
      assert.equal(equipped.runes[0], 'rune-vitality');
      assert.deepEqual(equipped.gems, [4]);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('Hunt armory enhancements persisted on desktop and mobile.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
