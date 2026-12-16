'use strict';
// In-memory single-process queue. IDs come from the trusted session layer.
const {randomInt,randomUUID}=require('node:crypto');
const {INITIAL_RATING,validRating,windowAt}=require('./elo.cjs');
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
  for(const [id,entry] of waiting)if(entry.until<=now)waiting.delete(id);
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
 function join(id,now=Date.now(),rating=INITIAL_RATING,faction='human'){
  expire(now);
  if(!valid(id)||active.has(id)||byHost.has(id)||!validRating(rating)||!['human','dwarf','elf','lizard'].includes(faction))return false;
  if(!waiting.has(id))waiting.set(id,{since:now,until:now+60000,rating,faction});
  return true;
 }
 function searching(id,now=Date.now()){
  expire(now);
  const entry=waiting.get(id);
  return entry?{...entry}:null;
 }
 function pair(now=Date.now()){
  expire(now);
  const entries=[...waiting];
  for(let i=0;i<entries.length-1;i++){
   const [first,a]=entries[i];let best=Infinity,candidates=[];
   for(const [second,b] of entries.slice(i+1)){
    const gap=Math.abs(a.rating-b.rating);
    if(gap>Math.min(windowAt(now-a.since),windowAt(now-b.since)))continue;
    if(gap<best){best=gap;candidates=[];}
    if(gap===best)candidates.push(second);
   }
   if(candidates.length)return start(first,candidates[pick(candidates.length)],'search');
  }
  return null;
 }
 function start(first,second,kind='private'){
  const players=pick(2)?[first,second]:[second,first];
  const match=Object.freeze({id:randomUUID(),players:Object.freeze(players),seed:randomInt(1,2**32),kind,...(kind==='search'?{factions:Object.freeze(players.map(id=>waiting.get(id).faction))}:{})});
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
 function rematch(match,seed=randomInt(1,2**32)){
  if(!match||!match.players.every(id=>active.get(id)===match))return null;
  // Alternate seats to give each participant the opening turn once per pair.
  const next=Object.freeze({id:randomUUID(),players:Object.freeze([...match.players].reverse()),seed,kind:match.kind});
  for(const id of next.players)active.set(id,next);
  return next;
 }
 function pending(id,now=Date.now()){
  expire(now);
  const code=byHost.get(id);
  return code?{code,until:invites.get(code).until}:null;
 }
 function snapshot(){
  return structuredClone({waiting:[...waiting],invites:[...invites],active:[...active].map(([id,match])=>[id,match.id])});
 }
 function restore(saved,matches){
  if(waiting.size||invites.size||active.size)throw Error('Queue restore requires empty queue');
  for(const [id,entry] of saved.waiting)waiting.set(id,entry);
  for(const [code,entry] of saved.invites){invites.set(code,entry);byHost.set(entry.host,code);}
  for(const [id,matchId] of saved.active){
   const match=matches.get(matchId);
   if(!match||!match.players.includes(id)||active.has(id))throw Error('Invalid saved queue mapping');
   active.set(id,match);
  }
 }
 return {pending,join,searching,pair,finish,detach,rematch,invite,accept,cancelInvite,cancel:id=>waiting.delete(id),current:id=>active.get(id),snapshot,restore};
}
module.exports={createQueue};
