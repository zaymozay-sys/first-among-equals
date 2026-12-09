'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const apply=require('../src/hunt-enhancements.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  await page.goto(pathToFileURL(path.resolve('original-preview-source/original-battle-dist/index.html')).href+'?dev=1');
  await page.locator('#psr-loading[data-state=hidden]').waitFor({state:'attached',timeout:30000});
  const initial={entry:{uid:'hunt-test-1',id:'sword-novice',tier:3,dur:0},hero:{faction:'dwarf',level:31},stock:{coins:1000000000,punch:2,runes:{'rune-vitality':1,'rune-haste':1},gems:{4:2,5:1},resources:{'resin:3':100}},unlock:{runes:15,sockets:20,gemUpgrade:25}};
  const original=JSON.stringify(initial);let state=initial;
  async function act(action,over={},ok=true){
   const input={...state,...over,action},out=await page.evaluate(apply,input);
   assert.equal(out.ok,ok,JSON.stringify({action,out}));
   if(ok){assert.equal(out.item.uid,state.entry.uid);assert.equal(out.item.id,state.entry.id);assert.equal('dur' in out.item,false);state={...state,entry:out.item,stock:out.stock};}
   return out;
  }
  await act({kind:'rune-insert',slot:0,id:'rune-vitality'},{hero:{faction:'dwarf',level:14}},false);
  await act({kind:'rune-insert',slot:1,id:'rune-vitality'},{},false);
  await act({kind:'rune-insert',slot:0,id:'rune-vitality'});assert.equal(state.entry.runes[0],'rune-vitality');assert.equal(state.stock.runes['rune-vitality'],undefined);
  await act({kind:'rune-insert',slot:0,id:'rune-haste'});assert.equal(state.stock.runes['rune-vitality'],1);
  await act({kind:'rune-remove',slot:0});assert.equal(state.stock.runes['rune-haste'],1);
  await act({kind:'rune-insert',slot:0,id:'rune-vitality'});
  await act({kind:'rune-insert',slot:0,id:'rune-vitality'},{},false);
  await act({kind:'drill'});assert.equal(state.stock.punch,1);
  const before=JSON.stringify(state);await act({kind:'gem-insert',slot:0,color:4},{stock:{...state.stock,resources:{}}},false);assert.equal(JSON.stringify(state),before);
  await act({kind:'gem-insert',slot:0,color:4});assert.equal(state.entry.gems[0],4);assert.equal(state.stock.gems[4],1);
  await act({kind:'gem-insert',slot:0,color:5},{},false);
  await act({kind:'gem-remove',slot:0});assert.equal(state.stock.gems[4],2);
  await act({kind:'gem-insert',slot:0,color:4});
  await act({kind:'drill'});await act({kind:'drill'},{},false);
  await act({kind:'cut',color:5},{hero:{faction:'dwarf',level:24}},false);
  await act({kind:'cut',color:5});assert.equal(state.entry.cut,5);assert.equal(state.stock.gems[5],undefined);
  await act({kind:'temper'});assert.equal(state.entry.plus,1);
  const cost=await page.evaluate(e=>Gear.upgradeCost(e),state.entry);assert.ok(cost&&cost.ok!==false);
  const resources={...state.stock.resources};for(const r of cost.res)resources[r.kind+':'+r.tier]=(resources[r.kind+':'+r.tier]||0)+r.n;
  await act({kind:'tier'},{stock:{...state.stock,resources:{}}},false);
  await act({kind:'tier'},{stock:{...state.stock,resources}});
  assert.equal(state.entry.tier,4);assert.equal(state.entry.plus,1);assert.equal(state.entry.cut,5);assert.equal(state.entry.runes[0],'rune-vitality');assert.deepEqual(state.entry.gems,[4,0]);assert.equal(JSON.stringify(initial),original);
  const bonus=await page.evaluate(e=>Runes.bonusForGear({main:e}),state.entry);assert.ok(bonus.health>0);
  console.log('Hunt enhancement transactions: original formulas, stock checks, stable UID, socket/level limits, preservation and combat bonus verified.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
