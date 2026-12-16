'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright-core'),{createHarness}=require('./faction-network-server.cjs'),T=require('./faction-tactical-rules.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 fs.mkdirSync('test-results/tactical-two-browsers',{recursive:true});
 try{
  for(const [left,right] of [['human','lizard'],['dwarf','elf']]){
   const h=createHarness({left,right,seed:381216});await new Promise(r=>h.server.listen(0,'127.0.0.1',r));
   const url='http://127.0.0.1:'+h.server.address().port,contexts=[],pages={},errors=[],activated=new Set();
   try{
    for(const side of ['left','right']){
     const c=await browser.newContext({viewport:{width:side==='left'?1280:390,height:900},reducedMotion:'reduce'});contexts.push(c);
     const p=pages[side]=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
     await p.goto(url+'/play#'+h.tokens[side]);await p.locator('#board .cell').last().waitFor();
    }
    const waitRev=async revision=>{for(const p of Object.values(pages))await p.waitForFunction(r=>Number(document.querySelector('#revision').textContent)===r,revision);};
    const dom=async p=>p.evaluate(()=>({revision:document.querySelector('#revision').textContent,board:[...document.querySelectorAll('#board .cell')].map(x=>[x.dataset.type,x.querySelector('.gem')?.textContent||null,x.dataset.rune||null]),fighters:['left','right'].map(s=>document.querySelector('#fighter-'+s).textContent)}));
    const sync=async()=>{const s=h.inspect().state;await waitRev(s.revision);assert.deepEqual(await dom(pages.left),await dom(pages.right));assert.ok(await pages.right.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));return s;};
    let s=await sync();assert.equal(await pages.right.locator('#ability').isDisabled(),true);
    for(let k=0;k<14&&!s.result;k++){
     const side=s.turn,p=pages[side],f=s.fighters[side],rev=s.revision;
     if(!activated.has(side)&&f.charge>=15){
      await p.locator('#ability').click();
      if(f.faction==='dwarf'){
       const cells=s.board.typ.flatMap((t,i)=>t===3?[i]:[]).slice(0,2);assert.ok(cells.length);
       for(const i of cells)await p.locator('#board .cell').nth(i).click();await p.locator('#confirm').click();
      }else if(f.faction==='elf'){
       const b=s.board.typ.map((type,i)=>type<0?null:{id:i,type,value:s.board.val[i]});let target;
       for(let i=0;i<30&&!target;i++)if(i%6!==5)for(const dir of [1,-1])if(T.wind(b,i,dir)){target={i,dir};break;}
       assert.ok(target);await p.locator('#board .cell').nth(target.i).click();await p.locator(target.dir===1?'#clockwise':'#counterclockwise').click();
      }
      await waitRev(rev+1);s=await sync();activated.add(side);
      assert.equal(s.fighters[side].charge,0);
      if(f.faction==='human')assert.ok(s.fighters[side].qaVow);
      if(f.faction==='dwarf')assert.ok(s.board.runes.some(Boolean));
      if(f.faction==='elf')assert.ok(s.fighters[side].qaUsed);
      if(f.faction==='lizard')assert.ok(s.fighters[side==='left'?'right':'left'].poison);
      await p.screenshot({path:'test-results/tactical-two-browsers/'+f.faction+'.png',fullPage:true});
     }else{
      const m=h.rules.legalMoves(s)[0];if(!m)break;
      await p.locator('#board .cell').nth(m.a).click();await p.locator('#board .cell').nth(m.b).click();await waitRev(rev+1);s=await sync();
     }
     if(activated.size===2&&s.revision>=5)break;
    }
    assert.equal(activated.size,2,'both players must activate their faction abilities');
    // Disconnect one actual browser context, continue from the other one,
    // then open a fresh context with the same seat credential.
    const offline=s.turn==='left'?'right':'left';await pages[offline].close();
    if(!s.result){const m=h.rules.legalMoves(s)[0];assert.ok(m);const p=pages[s.turn],rev=s.revision;await p.locator('#board .cell').nth(m.a).click();await p.locator('#board .cell').nth(m.b).click();await p.waitForFunction(r=>Number(document.querySelector('#revision').textContent)===r,rev+1);}
    const fresh=await browser.newContext({viewport:{width:390,height:900}});contexts.push(fresh);pages[offline]=await fresh.newPage();pages[offline].on('pageerror',e=>errors.push(e.message));await pages[offline].goto(url+'/play#'+h.tokens[offline]);await pages[offline].locator('#board .cell').last().waitFor();
    s=await sync();assert.deepEqual(errors,[]);console.log('TACTICAL_TWO_BROWSERS '+JSON.stringify({left,right,revision:s.revision,activated:[...activated],reconnected:offline}));
   }finally{for(const c of contexts)await c.close();await new Promise(r=>h.server.close(r));}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
