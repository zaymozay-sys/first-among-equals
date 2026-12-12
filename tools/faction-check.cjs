const {createSession}=require('../src/session.cjs'),assert=require('node:assert/strict');
const factions=['human','dwarf','elf','lizard'];
let first=0,finished=0,actions=0;
const wins=Object.fromEntries(factions.map(f=>[f,0]));
for(const faction of factions)for(const opponentFaction of factions)for(let seed=1;seed<=10;seed++){
 const game=createSession({mode:'pvp',faction,opponentFaction,seed,level:[1,10,30,60,100][seed%5]});
 const start=game.view().turn;
 for(let n=0;n<500&&!game.view().result;n++){assert(game.autoStep().ok);actions++;}
 const result=game.view().result;
 if(!result)continue;
 finished++;
 if(result.winner===start)first++;
 if(result.winner==='left')wins[faction]++;
 if(result.winner==='right')wins[opponentFaction]++;
}
console.log({first,finished,actions,wins});
