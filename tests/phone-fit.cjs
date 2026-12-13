'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const url=require('node:url').pathToFileURL(require('node:path').resolve('original-battle-dist/index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  const failures=[];
  for(const wide of [false,true]){
   const p=await browser.newPage({viewport:{width:wide?980:354,height:wide?1628:588},screen:{width:354,height:790},hasTouch:true,isMobile:!wide});
   if(wide)await p.addInitScript(()=>{Object.defineProperty(screen,"width",{get:()=>354});Object.defineProperty(screen,"height",{get:()=>790});});
   await p.addInitScript(()=>localStorage.setItem('first-among-equals:preview-original:hunt:v1',JSON.stringify({
    version:1,id:'test',name:'Герой',gender:'m',faction:'human',xp:0,wins:0
   })));
   for(const battle of [false,true]){
    await p.goto(url+(battle?'?dev=1&mode=monster&monster=rat':''));
    await p.waitForSelector(battle?'#board .tile':'#arena-monster');
    await p.waitForSelector('#psr-loading[data-state=hidden]',{state:'attached'});
    for(const [width,height] of wide?[[980,1628],[980,1805],[980,1870]]:[[354,588],[354,652],[354,676],[320,568],[390,844],[412,732],[430,932]]){
     await p.setViewportSize({width,height});
     const m=await p.evaluate(async battle=>{
      await document.fonts.ready;
      if(battle){document.querySelector('#fighter-left > .name > .fname').textContent='Странствующий рыцарь';window.dispatchEvent(new Event('resize'));}
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const q=s=>document.querySelector(s),box=s=>q(s).getBoundingClientRect();
      const last=box(battle?'#battle-dock':'#psr-bottom-nav');
      const fit=last.bottom<=innerHeight+2&&document.documentElement.scrollWidth<=innerWidth+1;
      const base={zoom:document.documentElement.style.zoom,w:innerWidth,h:innerHeight,bottom:Math.round(last.bottom),fit};
      if(!battle){
       const crest=box('.psr-hall-crest'),nav=[...document.querySelectorAll('#psr-bottom-nav button')];
       const labels=nav.every(b=>b.scrollWidth<=b.clientWidth+1);
       return {...base,crest:crest.height,labels,ok:fit&&labels&&crest.height>innerHeight*.28&&crest.top>=-1};
      }
      const name=q('#fighter-left > .name > .fname');
      const namesFit=name.scrollHeight<=name.clientHeight+1&&name.scrollWidth<=name.clientWidth+1&&
       box('#fighter-left > .name > .fname').bottom<=box('#fighter-left .hpbar').top+1;
      const b=box('#board'),side=b.width*1.109;
      const gap=(side-b.width)/2;
      const counters=[...document.querySelectorAll('#fighter-left .counter,#fighter-right .counter')];
      const visible=counters.length===6&&counters.every(el=>{
       const card=el.closest('.fighter'),r=card.getBoundingClientRect(),c=el.getBoundingClientRect();
       const border=parseFloat(getComputedStyle(card).borderBottomWidth)*(Number(document.documentElement.style.zoom)||1);
       return c.height>0&&c.bottom<=r.bottom-border+1&&c.left>=r.left&&c.right<=r.right;
      });
      Tips.show('Шаровая молния усиливает удар всех камней в 1,5 раза на этот ход.');
      const tip=box('#tip-banner'),clear=tip.height>0&&tip.bottom<=box('#fighter-left').top+1;
      q('#tip-banner').hidden=true;
      const minimum=innerHeight/innerWidth>=1.84 ? .98 : .86;
      return {...base,visible,clear,namesFit,font:getComputedStyle(name).fontSize,frame:Math.round(side),ok:namesFit&&clear&&visible&&fit&&side>=innerWidth*minimum&&side<=innerWidth-5&&Math.abs(b.width-b.height)<2&&b.top-gap>=box('#status').bottom-2&&b.bottom+gap<=last.top+1};
     },battle);
     if(battle&&(width===320||height===1805)){
      if(width===320){
       await p.waitForFunction(()=>!busy&&!over);
       await p.evaluate(()=>{
        const belt=document.querySelector('#bagbar');
        for(let i=0;i<20;i++){
         const b=document.createElement('button');b.className='bagitem '+(i%2?'scroll':'elixir');b.textContent=String(i);belt.append(b);
        }
        belt._updateArrows();
       });
       await p.tap('#battle-dock .bag-arrow.r',{timeout:4000});
       await p.waitForFunction(()=>document.querySelector('#bagbar').scrollLeft>5);
       await p.waitForTimeout(500);
       await p.tap('#battle-dock .bag-arrow.l');
       await p.waitForFunction(()=>document.querySelector('#bagbar').scrollLeft<=1);
       await p.evaluate(()=>renderBag());
      }
      const name=p.locator('#fighter-left > .name > .fname');
      const setName=async text=>name.evaluate(async (el,text)=>{
       el.textContent=text;
       await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
       return [parseFloat(getComputedStyle(el).fontSize),el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1];
      },text);
      const [small,fits]=await setName('АлександрАлександрович');
      assert.ok(fits&&small<12,JSON.stringify({small,fits,html:await name.evaluate(e=>[e.outerHTML,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight])}));
      assert.deepEqual(await setName('Лев'),[12,true]);
      await p.waitForFunction(()=>!busy&&!over&&turnSide==='left'&&!document.querySelector('#overlay'));
      await p.evaluate(()=>{Tips.show('Длинная подсказка о действии заклинания. '.repeat(5));toggleAim('growth');});
      await p.waitForSelector('#psr-aim button',{timeout:3000});
      assert.ok(await p.isHidden('#tip-banner'));
      assert.ok(await p.evaluate(()=>document.querySelector('#psr-aim').getBoundingClientRect().bottom<=document.querySelector('#fighter-left').getBoundingClientRect().top+1));
      await p.tap('#psr-aim button');
      assert.ok(await p.isHidden('#psr-aim'));
      assert.ok(await p.evaluate(()=>!aiming&&!document.querySelector('#board').classList.contains('aiming')));
     }
     console.log(battle?'battle':'hall',JSON.stringify(m));
     if(!m.ok)failures.push(m);
     if(!battle&&width===980&&height===1628){
      for(const id of ['settings','talents','quests','chronicle','gear']){
       await p.click('#psr-nav-'+id);
       if(id==='settings')assert.ok((await p.textContent('#psr-public-content')).includes('Версия '+require('../package.json').version));
       if(id==='talents')assert.equal(await p.locator('.hunter-points strong').count(),2);
       if(id==='quests')assert.equal(await p.locator('.hunt-record progress').count(),2);
       if(id==='chronicle')assert.equal(await p.locator('.hunter-goals progress').count(),7);
       assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
        [...document.querySelectorAll('.hunter-goals article,.hunter-points>div,.hunt-record')].every(n=>n.scrollWidth<=n.clientWidth+1)),id);
       await p.click('#psr-public-back');
      }
     }
     if(!battle){
      await p.click('#psr-nav-hero');
      await p.waitForSelector('#psr-summary');
      const report=await p.evaluate(()=>{
       const oneLine=el=>{const r=document.createRange();r.selectNodeContents(el);return r.getClientRects().length===1&&el.scrollWidth<=el.clientWidth+1;};
       const nodes=[...document.querySelectorAll('.hunter-heading strong,.hunter-values b,.hunter-values span')];
       const broken=nodes.filter(n=>!oneLine(n)).map(n=>n.textContent);
       const title=document.querySelector('#psr-title'),panel=document.querySelector('#psr-summary');
       return {broken,count:nodes.length,titleFits:title.clientWidth>=panel.clientWidth-4,fit:document.documentElement.scrollWidth<=innerWidth+1};
      });
      console.log('profile',width,JSON.stringify(report));
      if(report.broken.length||report.count<17||!report.titleFits||!report.fit)failures.push(report);
      await p.click('#psr-public-back');
      if(width===320||height===1805){
       await p.click('#arena-monster');
       await p.fill('#psr-hunt-search','zzzz');
       assert.equal(await p.locator('.psr-hunt-card').count(),0);
       await p.click('#psr-reset-catalog');
       await p.click('#psr-hunt-rat');
       await p.fill('#psr-encounter-level','99');
       await p.click('#psr-level-up');
       assert.equal(await p.inputValue('#psr-encounter-level'),'100');
       assert.ok(await p.isDisabled('#psr-level-up'));
       assert.ok(await p.evaluate(()=>{const d=document.querySelector('.psr-hunt-feature');return d.scrollWidth<=d.clientWidth+1;}));
       await p.click('#psr-encounter-close');
       await p.click('#psr-trials summary');
       await p.click('#psr-trial-50');
       assert.equal(await p.inputValue('#psr-encounter-level'),'50');
       await p.click('#psr-encounter-close');
       await p.click('#psr-hunt-map-from-catalog');
       await p.fill('.psr-route-tools input[type=search]','zzzz');
       assert.ok(await p.isDisabled('.psr-route-legend button:first-child'));
       await p.click('#psr-reset-map');
       assert.ok(await p.isEnabled('.psr-route-tools select'));
       await p.click('#psr-hunt-map-back');
       await p.click('#psr-public-back');
      }
     }
    }
   }
   await p.close();
  }
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
