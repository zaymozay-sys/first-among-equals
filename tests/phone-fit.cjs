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
   for(const battle of [false,true]){
    await p.goto(url+(battle?'?dev=1&mode=monster&monster=rat':''));
    await p.waitForSelector(battle?'#board .tile':'#arena-monster');
    await p.waitForSelector('#psr-loading[data-state=hidden]',{state:'attached'});
    for(const [width,height] of wide?[[980,1628],[980,1870]]:[[354,588],[354,676],[320,568],[390,844],[412,732],[430,932]]){
     await p.setViewportSize({width,height});
     const m=await p.evaluate(async battle=>{
      await document.fonts.ready;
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
      const b=box('#board'),side=b.width*1.109;
      const gap=(side-b.width)/2;
      return {...base,frame:Math.round(side),ok:fit&&side>=innerWidth*.75&&side<=innerWidth-5&&Math.abs(b.width-b.height)<2&&b.top-gap>=box('#status').bottom-2&&b.bottom+gap<=last.top+1};
     },battle);
     console.log(battle?'battle':'hall',JSON.stringify(m));
     if(!m.ok)failures.push(m);
    }
   }
   await p.close();
  }
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
