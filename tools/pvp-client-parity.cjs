'use strict';
// Compare network rules against the actual generated, pinned PSR client, not a second hand-written formula.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const dist=path.resolve(process.argv[2]);
const browser=require(path.join(dist,'js/combat.js'));
const server=require('../src/pvp-battle.cjs');
let waves=0;
for(let seed=1;seed<=1000;seed++){
  const left=browser.tideCollector(),right=server.tideCollector();
  for(let w=0;w<5;w++){
    const types=Array.from({length:36},(_,i)=>(seed*17+i*7+w)%4);
    const values=types.map((_,i)=>[1,3,5][(seed+i+w)%3]);
    const bonuses=types.map((_,i)=>[0,1,2,3,10][(seed+i*3+w)%5]);
    const args=[types,values,bonuses,3,seed%2===0];
    assert.deepEqual(right(...args),left(...args));waves++;
  }
}
const game=fs.readFileSync(path.join(dist,'js/game.js'),'utf8');
const start=game.indexOf('function renderTurnTimer() {');
const end=game.indexOf('\n}',start);
assert(start>=0&&end>start,'Original timer renderer not found');
const renderer=game.slice(start,end+2);
assert(renderer.includes("timerEl.classList.toggle('low', turnTimerLeft <= 10)"));
const adapter='\n;window.PSRRenderNetworkTurnTimer=function(timerEl,turnTimerLeft){\n'+
  'const _t=typeof window._t==="function"?window._t:(s,args=[])=>s.replace(/\\{(\\d+)\\}/g,(_,i)=>String(args[i]));\n'+
  renderer+'\nrenderTurnTimer();\n};\n';
const window={};
vm.runInNewContext(adapter,{window});
for(const seconds of [30,11,10,1,0]){
  const attrs={},classes={};
  const el={hidden:true,setAttribute:(k,v)=>attrs[k]=v,classList:{toggle:(k,v)=>classes[k]=v}};
  window.PSRRenderNetworkTurnTimer(el,seconds);
  assert.equal(el.hidden,false);assert.equal(attrs.role,'timer');assert.ok(attrs['aria-label'].includes(String(seconds)));
  assert.equal(classes.low,seconds<=10);assert.ok(el.innerHTML.includes('tt-lead')&&el.innerHTML.includes('tt-n'));
}
fs.appendFileSync(path.join(dist,'psr-isolation.js'),adapter);
console.log('Pinned original client parity: '+waves+' Tide waves; exact original timer renderer integrated and tested');
