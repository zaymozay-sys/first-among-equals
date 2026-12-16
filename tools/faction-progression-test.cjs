'use strict';
const assert=require('node:assert/strict');
const {profiles}=require('./faction-progression-profiles.cjs');
const R=require('./faction-tactical-rules.cjs');
let previous=null,cases=0;
for(let l=1;l<=100;l++){
 const {strong,joint,progress:p}=profiles(l);
 assert.equal(p.vowReduce,strong.vowReduce);assert.equal(p.vowCap,strong.vowCap);
 assert.ok(p.windChargeCap>=4&&p.windChargeCap<=8);
 assert.ok(p.runeResonance>=3&&p.runeResonance<=4);
 assert.ok(p.vowCounterMult>=1.5&&p.vowCounterMult<=2);
 if(previous){for(const k of ['vowCounterMult','vowCounterCap','runeResonance','windChargeCap','windHaste'])assert.ok(p[k]>=previous[k],k);if((l-1)%10!==0)assert.deepEqual(p,previous);}
 if(l===100)assert.deepEqual(p,joint);
 const cfg={...R.config,...p},v=R.armVow(null,1000,cfg),g=R.guardVow(v,900,cfg);
 assert.ok(g.prevented<=200);assert.ok(R.strikeVow(g.vow,100).bonus<=Math.floor(1000*p.vowCounterCap));
 const b=Array.from({length:36},(_,id)=>({id,type:id%4,value:3})),cast=R.runeSeal(b,[3,7],'left',200,1000,cfg),wave=Array(36).fill(0);wave[3]=1;wave[7]=10;
 const r=R.runeWave(cast,wave,'left');assert.ok(r.bonus<=350);assert.ok(r.resonated);
 previous=p;cases++;
}
for(const l of [0,101,1.5,NaN])assert.throws(()=>profiles(l));
console.log(JSON.stringify({levels:cases,status:'passed'}));
