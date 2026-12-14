'use strict';
const assert=require('node:assert/strict'),C=require('../dev/psr-match-rewards.js');
let count=0;
for(let level=1;level<=100;level++)for(let color=0;color<4;color++)for(const vertical of [false,true])for(const len of [4,5,6])for(let k=0;k<4;k++){
 const board=Array(36).fill(-1);
 for(let i=0;i<len;i++)board[i*(vertical?6:1)]=color;
 const items=C.drops(board,level,()=>(k+.5)/4);
 count++;
 assert.equal(items.length,len>=5?1:0);
 if(!items.length)continue;
 const {kind,tier}=items[0];
 assert.equal(tier,Math.ceil(level/10));
 assert.equal(kind,C.POOLS[C.COLORS[color]][k]);
 const {state}=C.use(C.grant(C.start('hunt'),items),kind,tier);
 const rule=C.RULES[kind],bonus=C.finish(state,'own',true);
 if(!rule.turns)continue;
 if(rule.turns===1){
  assert.equal(!!bonus.active[rule.group],kind!=='scroll');
  assert.ok(!C.finish(bonus,'own').active[rule.group]);
 }else{
  let s=state;
  for(let i=1;i<=3;i++){
   s=C.finish(s,rule.clock);
   assert.equal(s.active[rule.group]?.left||0,3-i);
  }
 }
}
console.log(count,'line and effect cases');
