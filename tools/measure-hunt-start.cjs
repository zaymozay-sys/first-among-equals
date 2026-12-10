'use strict';

const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {chromium} = require('playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
    args: ['--no-sandbox']
  });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.resolve('original-battle-dist/index.html')).href);
    await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached'});
    const result = await page.evaluate(() => {
      const samples = 2000;
      return PSR_FACS.flatMap(faction => ['rat','wolf'].map(monsterId => {
        const firstItem = [], firstTemper = [], sockets = [];
        let seed = 20261210;
        const rand = () => {
          seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        for (let i = 0; i < samples; i++) {
          let xp = 0, coins = 0, entry = null, tempered = false;
          for (let win = 1; win <= 5000; win++) {
            const level = Hero.levelOf(xp).level, tier = Hero.tierFor(level);
            const loot = PSRHuntGearRoll({xp,faction},String(win),rand);
            const reward = Bestiary.rollDrops(monsterId,tier,rand,faction,tier,1,level);
            coins += Math.round(reward.coins * Factions.perk(faction,'coins'));
            xp += Hero.xpReward(Bestiary.MONSTERS[monsterId],tier,level,level);
            if (!entry && loot) { entry = loot; firstItem.push(win); }
            if (!tempered && entry && coins >= Gear.temperCost(entry).coins) {
              tempered = true;
              firstTemper.push(win);
            }
            if (Hero.levelOf(xp).level >= PSRUnlock.sockets && tempered) {
              sockets.push(win);
              break;
            }
          }
        }
        const summary = values => {
          values.sort((a,b)=>a-b);
          if (values.length !== samples) throw new Error('Simulation hit the win limit');
          return [0.1,0.5,0.9].map(p=>values[Math.ceil(p*samples)-1]);
        };
        return {faction,monsterId,samples,firstItem:summary(firstItem),firstTemper:summary(firstTemper),sockets:summary(sockets)};
      }));
    });
    console.log(JSON.stringify({percentiles:[10,50,90], assumption:'All fights are wins, no purchases before first temper', result},null,2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
