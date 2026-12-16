'use strict';
// In-memory single-process queue. IDs come from the trusted session layer.
const {randomInt,randomUUID}=require('node:crypto');
function createQueue(pick=randomInt){
 const waiting=new Map(),active=new Map();
 // Private challenges are separate from random matchmaking. One live code per host.
 const invites=new Map(),byHost=new Map();
 const valid=id=>typeof id==='string'&&id.trim().length>0;
 function cancelInvite(id){
  const code=byHost.get(id);
  if(!code)return false;
  invites.delete(code);
  return byHost.delete(id);
 }
 function expire(now){
  for(const [id,until] of waiting)if(until<=now)waiting.delete(id);
  for(const {host,until} of invites.values())if(until<=now)cancelInvite(host);
 }
 function invite(host,now=Date.now()){
  expire(now);
  if(!valid(host)||waiting.has(host)||active.has(host))return null;
  if(byHost.has(host))return byHost.get(host);
  const code=randomUUID();
  invites.set(code,{host,until:now+300000});
  byHost.set(host,code);
  return code;
 }
 function accept(guest,code,now=Date.now()){
  expire(now);
  const entry=invites.get(code);
  if(!entry||!valid(guest)||guest===entry.host||active.has(guest)||
     waiting.has(guest)||byHost.has(guest)||active.has(entry.host))return null;
  const match=start(entry.host,guest);
  cancelInvite(entry.host);
  return match;
 }
 function join(id,now=Date.now()){
  expire(now);
  if(!valid(id)||active.has(id)||byHost.has(id))return false;
  waiting.set(id,now+60000);return true;
 }
 function pair(now=Date.now()){
  expire(now);
  if(waiting.size<2)return null;
  const ids=[...waiting.keys()],first=ids.shift(),second=ids[pick(ids.length)];
  return start(first,second);
 }
 function start(first,second){
  const players=pick(2)?[first,second]:[second,first];
  const match=Object.freeze({id:randomUUID(),players:Object.freeze(players),seed:randomInt(1,2**32)});
  for(const id of players){waiting.delete(id);active.set(id,match);}
  return match;
 }
 function detach(match,id){
  if(!match||active.get(id)!==match)return false;
  return active.delete(id);
 }
 function finish(match){
  if(!match)return false;
  let changed=false;
  for(const id of match.players)if(detach(match,id))changed=true;
  return changed;
 }
 function rematch(match){
  if(!match||!match.players.every(id=>active.get(id)===match))return null;
  // Alternate seats to give each participant the opening turn once per pair.
  const next=Object.freeze({id:randomUUID(),players:Object.freeze([...match.players].reverse()),seed:randomInt(1,2**32)});
  for(const id of next.players)active.set(id,next);
  return next;
 }
 function pending(id,now=Date.now()){
  expire(now);
  const code=byHost.get(id);
  return code?{code,until:invites.get(code).until}:null;
 }
 return {pending,join,pair,finish,detach,rematch,invite,accept,cancelInvite,cancel:id=>waiting.delete(id),current:id=>active.get(id)};
}
module.exports={createQueue};
