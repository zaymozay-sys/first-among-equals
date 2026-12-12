'use strict';
// PSR rules only. Pure module; no HM mutations or browser storage.
const PSRConsumables=(()=>{
 const COLORS=Object.freeze(['sapphire','ruby','emerald','onyx']);
 const POOLS=Object.freeze(Object.fromEntries(Object.entries({
  sapphire:['block','ricochet','stones','storm'],
  ruby:['venom','cunning','scrollvenom','scroll'],
  emerald:['health','leech','scrollregen','swap'],
  onyx:['power','fury','defense','stoneskin']
 }).map(([k,v])=>[k,Object.freeze(v)])));
 const effect=(group,clock,turns)=>Object.freeze({group,clock,turns});
 const RULES=Object.freeze({
  block:effect('block','opponent',3),ricochet:effect('ricochet','opponent',3),
  stones:effect('stones','instant',0),storm:effect('storm','own',1),
  venom:effect('venom','own',1),cunning:effect('cunning','own',1),
  scrollvenom:effect('venom','own',3),scroll:effect('haste','own',1),
  health:effect('health','instant',0),leech:effect('leech','own',1),
  scrollregen:effect('leech','own',3),swap:effect('swap','instant',0),
  power:effect('power','own',1),fury:effect('fury','own',1),
  defense:effect('defense','opponent',3),stoneskin:effect('defense','opponent',3)
 });
 const MODES=Object.freeze(['hunt','equal','champion']);
 const key=(kind,tier)=>kind+':'+tier;
 const tierOf=level=>Math.ceil(Math.max(1,Math.min(100,Math.floor(Number(level)||1)))/10);
 function lines(board){
  if(!board||board.length!==36)throw new RangeError('Expected 6×6 board');
  const out=[];
  for(let axis=0;axis<2;axis++)for(let line=0;line<6;line++){
   let prev=-1,start=0;for(let pos=0;pos<=6;pos++){
    const c=pos===6?-1:board[axis?pos*6+line:line*6+pos];
    if(c===prev)continue;
    if(Number.isInteger(prev)&&prev>=0&&prev<4&&pos-start>=5)out.push({color:COLORS[prev],length:pos-start,axis:axis?'vertical':'horizontal',line,start});
    prev=c;start=pos;
   }
  }return out;
 }
 function drops(board,level,rand,{sixReward=1}={}){
  if(typeof rand!=='function')throw new TypeError('Explicit RNG required');
  if(![1,2].includes(sixReward))throw new RangeError('Invalid sixReward');
  const tier=tierOf(level),out=[];
  for(const line of lines(board))for(let i=0;i<(line.length===6?sixReward:1);i++){
   const x=rand();if(!Number.isFinite(x)||x<0||x>=1)throw new RangeError('Invalid RNG result');
   out.push({kind:POOLS[line.color][Math.floor(x*4)],tier,color:line.color,length:line.length,axis:line.axis,line:line.line,start:line.start});
  }return out;
 }
 function start(mode,stored={}){
  if(!MODES.includes(mode))throw new RangeError('Invalid mode');
  const bag={};if(mode!=='equal')for(const [k,n] of Object.entries(stored||{})){const [kind,t]=k.split(':');if(Object.hasOwn(RULES,kind)&&/^(?:[1-9]|10)$/.test(t)&&Number.isSafeInteger(n)&&n>0)bag[k]=n;}
  return {mode,bag,active:{},used:false};
 }
 function grant(state,items){const bag={...state.bag};for(const v of items){if(!Object.hasOwn(RULES,v.kind)||!Number.isInteger(v.tier)||v.tier<1||v.tier>10)throw new RangeError('Invalid reward');const k=key(v.kind,v.tier);bag[k]=(bag[k]||0)+1;}return {...state,bag};}
 // Effect metadata only. Actual HM stat values/application will be wired in the combat adapter.
 function use(state,kind,tier){
  const rule=RULES[kind],k=key(kind,tier);if(!Object.hasOwn(RULES,kind)||state.used||!(state.bag[k]>0))return null;
  const current=state.active[rule.group];
  if(current&&current.left>0)return null; // no stacking or shortening a running effect
  const bag={...state.bag},active={...state.active};if(--bag[k]===0)delete bag[k];
  if(rule.turns)active[rule.group]={kind,tier,clock:rule.clock,left:rule.turns};
  return {state:{...state,bag,active,used:true},effect:{kind,tier,...rule}};
 }
 function finish(state,clock,retained=false){if(!['own','opponent'].includes(clock))throw new RangeError('Invalid clock');const active={};for(const [k,v] of Object.entries(state.active)){const left=v.left-(v.clock===clock&&!(retained&&clock==='own'&&RULES[v.kind].turns===1&&v.kind!=='scroll')?1:0);if(left>0)active[k]={...v,left};}return {...state,active,used:clock==='own'?false:state.used};}
 function extraTurn(state,natural){return !!natural||!!state.active.haste;}
 function afterBattle(state){return state.mode==='equal'?{}:{...state.bag};}
 return Object.freeze({COLORS,POOLS,RULES,tierOf,lines,drops,start,grant,use,finish,extraTurn,afterBattle});
})();
if(typeof module!=='undefined')module.exports=PSRConsumables;
