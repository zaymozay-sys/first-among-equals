'use strict';
// Candidate tables only, no production imports. Actual same-level fights use
// the same configuration for both seats; levels are not rounded to first tier.
const round=n=>Math.round(n*1000)/1000;
const strong=Object.freeze({vowReduce:.6,vowCap:.2,runePower:1,runeCap:.30});
const joint=Object.freeze({...strong,runeCap:.35,runeResonance:4,vowCounterMult:2,vowCounterCap:.30,windChargeCap:8,windHaste:true});
function profiles(level){
 if(!Number.isSafeInteger(level)||level<1||level>100)throw RangeError('level must be 1..100');
 const tier=Math.floor((level-1)/10),p=tier/9;
 const progress={...joint,
   vowCounterMult:round(1.5+.5*p),
   vowCounterCap:round(.25+.05*p),
   runeResonance:round(3+p),
   windChargeCap:4+Math.floor(4*p),
   windHaste:tier>=5
 };
 return {strong:{...strong},joint:{...joint},progress};
}
module.exports={profiles};
