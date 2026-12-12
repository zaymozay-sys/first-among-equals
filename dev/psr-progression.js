'use strict';
const HuntRules=(()=>{
 function xp(base,level,target,need){
  if(!base||target<level||level>=100)return base;
  const battles=level<5?2:level<10?3:level<20?5:level<30?9:level<50?15:level<75?26:50;
  return Math.max(base,Math.ceil(need/battles));
 }
 function periods(now){
  const day=Math.floor((now+10800000)/86400000);
  return {day,week:Math.floor((day+3)/7)};
 }
 function challenges(old,now,win=false){
  const keys=periods(now),result={};
  let bonus=0;
  for(const [key,goal,coins] of [['day',3,20],['week',15,100]]){
   const before=old?.[key],count=before?.key===keys[key]?before.count:0;
   if(win&&count===goal-1)bonus+=coins;
   result[key]={key:keys[key],count:Math.min(goal,count+Number(win)),goal,coins};
  }
  return {progress:result,bonus};
 }
 return {xp,challenges};
})();
if(typeof module!=='undefined')module.exports=HuntRules;
