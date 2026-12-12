'use strict';
// In-memory single-process queue. IDs come from the trusted session layer.
const {randomInt,randomUUID}=require('node:crypto');
function createQueue(pick=randomInt){
 const waiting=new Map(),active=new Map();
 function expire(now){for(const [id,until] of waiting)if(until<=now)waiting.delete(id);}
 function join(id,now=Date.now()){
  if(typeof id!=='string'||!id.trim()||active.has(id))return false;
  expire(now);waiting.set(id,now+60000);return true;
 }
 function pair(now=Date.now()){
  expire(now);
  if(waiting.size<2)return null;
  const ids=[...waiting.keys()],first=ids.shift(),second=ids[pick(ids.length)];
  const players=pick(2)?[first,second]:[second,first];
  const match=Object.freeze({id:randomUUID(),players:Object.freeze(players),seed:randomInt(1,2**32)});
  for(const id of players){waiting.delete(id);active.set(id,match);}
  return match;
 }
 function finish(match){
  if(!match||active.get(match.players[0])!==match)return false;
  for(const id of match.players)active.delete(id);
  return true;
 }
 return {join,pair,finish,cancel:id=>waiting.delete(id),current:id=>active.get(id)};
}
module.exports={createQueue};
