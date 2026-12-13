'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const url=require('node:url').pathToFileURL(require('node:path').resolve('original-battle-dist/index.html')).href;
const nav=['back','hero','gear','talents','battle','quests','rating','chronicle','settings'];
const headings=['Главное меню','Герои','Снаряжение','Таланты','Выбор боя','Задания','Рейтинг','Летопись','Настройки'];
const centers=[.032,.134,.246,.36,.489,.603,.715,.825,.969];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  // On some Android browsers 980 CSS pixels are scaled onto a 354px screen.
  for(const [w,h,physical] of [[320,568,320],[980,1805,354],[390,844,390]]){
   const p=await browser.newPage({viewport:{width:w,height:h},screen:{width:physical,height:800},hasTouch:true});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(9000);
   await p.goto(url);
   await p.waitForSelector('#psr-loading[data-state=hidden]',{state:'attached'});
   const fit=async selector=>{
    const report=await p.evaluate(selector=>{
     const root=document.querySelector(selector);
     return {fits:document.documentElement.scrollWidth<=innerWidth+1&&root.scrollWidth<=root.clientWidth+1,
      clipped:[...root.querySelectorAll('button,label,strong,h3')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.id||el.textContent)};
    },selector);
    assert.deepEqual(report,{fits:true,clipped:[]},w+' '+selector+' '+JSON.stringify(report));
   };
   await p.tap('#psr-nav-settings');
   await p.tap('#psr-text');
   await fit('.psr-options');
   await p.tap('#psr-public-back');
   await p.tap('#psr-nav-back');
   await fit('.psr-destinations');
   await p.tap('#psr-continue');
   await p.tap('#arena-hero');
   await fit('.psr-duels');
   await p.tap('#psr-arena-to-hunt');
   for(const g of ['f','m']){
    await p.selectOption('#psr-hunt-gender',g);
    for(const nation of ['elf','human','dwarf','lizard']){
     await p.tap('#hunter-'+nation);
     assert.equal(await p.inputValue('#psr-hunt-faction'),nation);
     assert.equal(await p.locator('.hunter-nations [aria-pressed=true]').count(),1);
     assert.ok((await p.textContent('.hunter-trait small')).includes(await p.textContent('#hunter-'+nation+' > span:last-child')));
     await fit('#hunter-form');
    }
   }
   assert.equal(await p.locator('.hunter-nations').evaluate(n=>getComputedStyle(n).gridTemplateColumns.split(' ').length),2);
   await p.fill('#psr-hunt-name','Странствующий рыцарь');
   await p.tap('#psr-hunt-create');
   await p.waitForSelector('#psr-hunt-progress');
   assert.deepEqual(await p.evaluate(()=>{const v=PSRProgressStore.read();return [v.name,v.faction,v.gender];}),['Странствующий рыцарь','lizard','m']);
   assert.deepEqual(errors,[]);
   console.log('Mobile entry passed',w,h,physical);
   await p.close();
  }
  for(const [width,height,touch] of [[1440,900,false],[320,568,true],[390,844,true],[768,1024,true],[1024,1366,true]]){
   const p=await browser.newPage({viewport:{width,height},hasTouch:touch});
   p.setDefaultTimeout(6000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url);await p.waitForSelector('#psr-loading[data-state=hidden]',{state:'attached'});
   const press=async id=>touch?p.tap('#'+id):p.click('#'+id);
   for(const [w,h] of touch?[[width,height],[height,width]]:[[width,height]]){
    await p.setViewportSize({width:w,height:h});
    for(const [i,id] of [...nav.map(n=>'psr-nav-'+n),'arena-hero','arena-monster'].entries()){
     const art=p.locator('#psr-approved-art');
     if(await art.isVisible()){
      const box=await art.boundingBox();
      const x=box.x+box.width*(i<9?centers[i]:i===9?.29:.71),y=box.y+box.height*(i<9?.953:.77);
      assert.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.id,[x,y]),id,w+'x'+h+' '+id);
      if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
     }else await press(id);
     assert.equal(await p.textContent('#psr-public-content h2'),[...headings,'Арена героев','Путь охотника'][i],id);
     if(i===9)for(const mode of ['equal','champion']){
      await press('psr-mode-'+mode);
      await p.waitForSelector('#psr-mode-hunt');
      await press('psr-public-back');
     }
     await press('psr-public-back');
    }
    assert.ok(await p.locator('#arena-monster-info').isVisible());
    assert.match(await p.textContent('#arena-hero-info'),/закрыты/);
    await press('arena-hero');
    await press('psr-arena-to-hunt');
    await press('hunter-elf');
    assert.equal(await p.getAttribute('#hunter-elf','aria-pressed'),'true');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'creation overflow '+w);
    await press('psr-public-back');
    console.log('Hall controls passed',w,h);
   }
   assert.deepEqual(errors,[]);
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
