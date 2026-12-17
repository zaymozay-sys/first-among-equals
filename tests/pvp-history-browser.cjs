'use strict';
// Browser presentation test; real authenticated history persistence is
// covered independently by pvp-preproduction-archive-test.cjs.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{readFileSync}=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  for(const width of [320,1280]){
   const context=await browser.newContext({viewport:{width,height:850}}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const script=readFileSync('src/friend-room.js','utf8');let historyRequests=0,available=true;
   await page.route('https://wiparena.ru/**',async route=>{
    if(route.request().url()==='https://wiparena.ru/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body><script>'+script+';openFriendRoom()</script>'});
    if(route.request().url()!=='https://wiparena.ru/api/v1/arena')return route.abort();
    const action=route.request().postDataJSON().action;
    if(action==='status')return route.fulfill({json:{state:'idle',historyAvailable:available}});
    assert.equal(action,'history');historyRequests++;
    return route.fulfill({json:{history:[
     {id:'a',mode:'search',seat:0,winner:'left',reason:'hp',finishedAt:1800000000000,factions:['human','dwarf'],eloPreview:{base:1000,left:1016,right:984,delta:16}},
     {id:'b',mode:'private',seat:1,winner:'left',reason:'surrender',finishedAt:1799999999000,factions:['elf','lizard'],eloPreview:null}
    ]}});
   });
   await page.goto('https://wiparena.ru/');
   const button=page.getByRole('button',{name:'История сражений'}),panel=page.locator('.history-list');
   await button.click();await panel.waitFor({state:'visible'});assert.equal(await panel.locator('article').count(),2);
   assert.match(await panel.innerText(),/Победа/);assert.match(await panel.innerText(),/Поражение/);assert.match(await panel.innerText(),/не начислен/);
   assert.equal(await panel.locator('article').nth(1).getByText('Пробный Elo',{exact:false}).count(),0);
   assert.ok(await page.locator('#friend-room').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   await button.click();await panel.waitFor({state:'hidden'});assert.equal(historyRequests,1);
   available=false;await page.reload();await page.getByText('Код действует пять минут.').waitFor();assert.equal(await button.isVisible(),false);
   assert.deepEqual(errors,[]);await context.close();
  }
 }finally{await browser.close();}
 console.log('PVP_HISTORY_BROWSER '+JSON.stringify({mobile:true,desktop:true,privateUnrated:true,previewOnly:true,legacyHidden:true}));
})().catch(e=>{console.error(e);process.exitCode=1;});
