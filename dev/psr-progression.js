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
 // Input is the validated, unique list before the victory.
 function lineBonus(levels=[],target,max){
  return levels.length===max-1&&!levels.includes(target)?500:0;
 }
 function achievements(routes){
  const lines=Object.values(routes),levels=lines.flat();
  return [
   ['Следопыт',levels.length,1,'Первая станция'],
   ['Знаток зверей',lines.length,10,'Разные виды'],
   ['Гроза элиты',levels.filter(n=>n%10===0).length,10,'Элитные станции'],
   ['Мастер охоты',levels.length,100,'Разные станции'],
   ['Покоритель линии',lines.filter(line=>line.length===100).length,1,'Полные линии'],
   ...trials.map(({id,level,title,label})=>[title,Number(!!routes[id]?.includes(level)),1,label])
  ];
 }
 const trials=[
  {id:'wolf',level:50,title:'Волчья хватка',label:'Волк · ур. 50'},
  {id:'troll',level:100,title:'Сокрушитель',label:'Тролль · ур. 100'}
 ];
 function unlocked(routes){return achievements(routes).filter(([,n,goal])=>n>=goal).map(([title])=>title);}
 // Old saves may contain isolated victories. Replays never erase them.
 function canFight(wins,level){
  return Number.isInteger(level)&&level>=1&&level<=100&&
   (level===1||wins.includes(level)||wins.includes(level-1));
 }
 function nextLevel(wins=[]){
  const done=new Set(wins);
  for(let n=1;n<=100;n++)if(!done.has(n))return n;
  return 100;
 }
 function pressure(routes,id,level){
  if(routes[id]?.includes(level))return 0;
  return Math.min(88,Object.values(routes).filter(wins=>wins.includes(level)).length);
 }
 function boostedHp(hp,n){return Math.round(hp*(400+n)/400);}
 function huntIntelligence(base,n=0){
  const bonus=Math.floor(Math.min(88,Math.max(0,n))*10/88);
  return Math.min(100,base+bonus);
 }
 return {pressure,boostedHp,huntIntelligence,canFight,nextLevel,xp,challenges,lineBonus,achievements,unlocked,trials};
})();
if(typeof module!=='undefined')module.exports=HuntRules;
