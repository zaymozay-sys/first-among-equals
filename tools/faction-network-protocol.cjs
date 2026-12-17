'use strict';
// Server-side protocol. Client input is only a small JSON command, never a battle snapshot.
const PROTOCOL=2,MAX_BYTES=2048,MAX_RECEIPTS=256;
const ID=/^[A-Za-z0-9_-]{1,80}$/;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const id=v=>typeof v==='string'&&ID.test(v);
const spellTargets=Object.freeze({fire:['cell'],square:['cell'],transmute:['cell'],pierce:['cell'],temper:['cell'],chaos:['cell'],tide:['from','to'],lightning:[],heal:[],strike:[],mirror:[],sacrifice:[],fury:[]});
const keys=(o,allowed)=>Object.keys(o).every(k=>allowed.includes(k));
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
function decode(raw){
  if(typeof raw!=='string'||Buffer.byteLength(raw,'utf8')>MAX_BYTES)return null;
  let x;try{x=JSON.parse(raw);}catch{return null;}
  if(!plain(x)||x.v!==PROTOCOL||!id(x.matchId)||!id(x.requestId)||!integer(x.revision,0,Number.MAX_SAFE_INTEGER))return null;
  const common=['v','matchId','requestId','revision','kind'];
  let payload={};
  if(x.kind==='swap'){
    if(!keys(x,[...common,'a','b'])||!integer(x.a,0,35)||!integer(x.b,0,35))return null;
    payload={a:x.a,b:x.b};
  }else if(x.kind==='cast'){
    if(typeof x.spell!=='string'||!Object.hasOwn(spellTargets,x.spell))return null;
    const targets=spellTargets[x.spell];
    if(!keys(x,[...common,'spell',...targets]))return null;
    payload={spell:x.spell};
    if(targets.includes('cell')){if(!integer(x.cell,0,35))return null;payload.cell=x.cell;}
    if(targets.includes('from')&&(x.from!==undefined||x.to!==undefined)){if(!integer(x.from,0,2)||!integer(x.to,0,2)||x.from===x.to)return null;payload.from=x.from;payload.to=x.to;}
  }else if(x.kind==='faction'){
    if(!keys(x,[...common,'cell','dir','cells']))return null;
    if(x.cells!==undefined){
      if(x.cell!==undefined||x.dir!==undefined||!Array.isArray(x.cells)||x.cells.length<1||x.cells.length>2||x.cells.some(i=>!integer(i,0,35))||new Set(x.cells).size!==x.cells.length)return null;
      payload.cells=[...x.cells].sort((a,b)=>a-b);
    }else if(x.cell!==undefined||x.dir!==undefined){
      if(!integer(x.cell,0,35)||x.cell>=30||x.cell%6===5||![-1,1].includes(x.dir))return null;
      payload.cell=x.cell;payload.dir=x.dir;
    }
  }else if(x.kind==='item'){
    if(!keys(x,[...common,'key'])||typeof x.key!=='string'||! /^[a-z]{1,24}(?:[@:]([1-9]|10))?$/.test(x.key))return null;
    payload.key=x.key;
  }else return null;
  return {v:PROTOCOL,matchId:x.matchId,requestId:x.requestId,revision:x.revision,kind:x.kind,payload};
}
const statKeys=['health','power','defense','initiative','block','ricochet','fury','cunning','venom','leech','leechPower'];
const scalar=(v)=>Number.isFinite(v)?v:0;
function safeNumbers(o,allowed){return Object.fromEntries(allowed.filter(k=>Number.isFinite(o?.[k])).map(k=>[k,o[k]]));}
function viewFighter(f,own){
  const r={hp:scalar(f.hp),max:scalar(f.max),level:scalar(f.level),tier:scalar(f.tier),charge:scalar(f.charge),ward:scalar(f.ward),magic:!!f.magic,haste:!!f.haste,
    stats:safeNumbers(f.stats,statKeys),counts:safeNumbers(f.counts,['ruby','sapphire','emerald','onyx'])};
  for(const k of ['faction','monsterId','ability'])if(id(f[k]))r[k]=f[k];
  if(f.poison)r.poison={...safeNumbers(f.poison,['turns','dmg']),layers:(f.poison.layers||[]).slice(0,3).map(x=>safeNumbers(x,['turns','dmg','firstBonus']))};
  if(f.qaVow)r.vow={phase:f.qaVow.phase==='guard'?'guard':'counter',...safeNumbers(f.qaVow,['bank','cap','turns','counterMult','counterCap'])};
  r.factionUsed=!!f.qaUsed;
  if(f.clone&&f.clone.hp>0)r.clone={hp:scalar(f.clone.hp),max:scalar(f.clone.max)};
  if(own){r.bag=Object.fromEntries(Object.entries(f.bag||{}).filter(([k,v])=>/^[a-z]{1,24}(?:[@:]([1-9]|10))?$/.test(k)&&integer(v,0,Number.MAX_SAFE_INTEGER)));r.cooldowns=safeNumbers(f.elxCds,['health','stones','swap']);r.spells=Array.isArray(f.spells)?f.spells.filter(k=>Object.hasOwn(spellTargets,k)):null;}
  r.elixirs=Object.fromEntries(Object.entries(f.elx||{}).filter(([k,v])=>/^[a-z]{1,24}$/.test(k)&&v&&v.left>0).map(([k,v])=>[k,safeNumbers(v,['tier','left'])]));
  return r;
}
// Canonical JSON representation at the persistence boundary. Sparse rune slots
// become null, undefined object fields disappear; nonfinite numbers are errors.
function canonicalState(s){
  return JSON.parse(JSON.stringify(s,(_k,v)=>{
    if(typeof v==='number'&&!Number.isFinite(v))throw new TypeError('Nonfinite battle state');
    return v;
  }));
}
// Explicit public event projection. Only for symmetric visible-board PvP.
// No raw event objects, RNG, item drops, private inventory or account IDs.
const publicSide=s=>s==='left'||s==='right';
const publicCell=n=>integer(n,0,35);
const publicAmount=n=>Number.isFinite(n)?Math.max(-100000000,Math.min(100000000,n)):0;
function publicEvents(events){
 const out=[];
 for(const e of events||[]){
  if(!publicSide(e.side)&&e.kind!=='end'&&e.kind!=='refill')continue;
  const side=e.side;
  if(e.kind==='swap'&&publicCell(e.a)&&publicCell(e.b))out.push({kind:'swap',side,a:e.a,b:e.b});
  else if(e.kind==='wave')out.push({kind:'wave',side,step:integer(e.step,1,10000)?e.step:1,cells:(e.cells||[]).filter(c=>publicCell(c.index)).slice(0,36).map(c=>c.index)});
  else if(e.kind==='hit'&&publicSide(e.target))out.push({kind:'hit',side,target:e.target});
  else if(e.kind==='heal')out.push({kind:'heal',side,amount:publicAmount(e.amount)});
  else if(e.kind==='spell'&&Object.hasOwn(spellTargets,e.spell))out.push({kind:'spell',side,spell:e.spell});
  else if(e.kind==='faction')out.push({kind:'faction',side});
  else if(e.kind==='poison')out.push({kind:'poison',side,damage:publicAmount(e.damage)});
  else if(e.kind==='area')out.push({kind:'area',side,cells:(e.cells||[]).filter(publicCell).slice(0,36)});
  else if(e.kind==='rune-wave')out.push({kind:'rune-wave',side,triggered:publicAmount(e.triggered),defused:publicAmount(e.defused),resonated:!!e.resonated});
  else if(['turn','extra','wind-haste','invalid-swap','timeout'].includes(e.kind))out.push({kind:e.kind,side});
  else if(e.kind==='end'&&publicSide(e.winner))out.push({kind:'end',winner:e.winner});
  else if(e.kind==='refill')out.push({kind:'refill'});
 }
 return out.slice(0,64);
}
function publicFrames(events,revision){
 const frames=[];
 for(const e of events||[]){
  if(e.kind!=='board-frame'||!['swap','match','clear','down','right','refill'].includes(e.stage))continue;
  if(!Array.isArray(e.typ)||e.typ.length!==36||!Array.isArray(e.val)||e.val.length!==36||!e.typ.every((t,i)=>integer(t,-1,3)&&(t===-1?e.val[i]===0:[1,3,5].includes(e.val[i]))))continue;
  frames.push({stage:e.stage,typ:e.typ.slice(),val:e.val.slice(),runes:e.typ.map((t,i)=>{const r=e.runes?.[i];return t===3&&publicSide(r?.owner)&&integer(r.turns,1,10)?{owner:r.owner,turns:r.turns}:null;}),moves:(e.moves||[]).filter(m=>Array.isArray(m)&&m.length===2&&m.every(publicCell)).slice(0,36),cells:(e.cells||[]).filter(publicCell).slice(0,36)});
  if(frames.length===12)break;
 }
 return {revision,frames,truncated:(events||[]).some(e=>e.kind==='frame-limit')};
}
// Lifetime counters are separate from the bounded replay journal. HP and
// mana are net per committed revision, not gross damage/healing or mana earned.
const statsCounters=()=>({swaps:0,casts:0,factions:0,items:0,waves:0,matchedCells:0,areaCells:0,extraActions:0,timeouts:0,invalidMoves:0,turnsPassed:0,hpLost:0,hpGained:0,manaGained:0,manaSpent:0});
function accumulateStats(record,next,events){
 const prior=record.state,s=next.state;
 const previous=record.matchStats;
 const stats=previous?.version===1&&previous.throughRevision===prior.revision?structuredClone(previous):{version:1,fromRevision:prior.revision,throughRevision:prior.revision,left:statsCounters(),right:statsCounters()};
 stats.throughRevision=s.revision;
 for(const e of events||[]){
  if(!publicSide(e.side))continue;
  const row=stats[e.side];
  if(e.kind==='swap')row.swaps++;
  else if(e.kind==='spell')row.casts++;
  else if(e.kind==='faction')row.factions++;
  else if(e.kind==='item')row.items++;
  else if(e.kind==='wave'){row.waves++;row.matchedCells+=(e.cells||[]).filter(c=>publicCell(c.index)).length;}
  else if(e.kind==='area')row.areaCells+=(e.cells||[]).filter(publicCell).length;
  else if(e.kind==='extra')row.extraActions++;
  else if(e.kind==='timeout')row.timeouts++;
  else if(e.kind==='invalid-swap')row.invalidMoves++;
  else if(e.kind==='turn')stats[e.side==='left'?'right':'left'].turnsPassed++;
 }
 for(const side of ['left','right']){
  const a=prior.fighters[side],b=s.fighters[side],row=stats[side],hp=b.hp-a.hp;
  row.hpLost+=Math.max(0,-hp);row.hpGained+=Math.max(0,hp);
  const delta=['sapphire','ruby','emerald'].reduce((n,k)=>n+(b.counts[k]||0)-(a.counts[k]||0),0);
  row.manaGained+=Math.max(0,delta);row.manaSpent+=Math.max(0,-delta);
 }
 return stats;
}
function appendPublic(record,next,events){
 const s=next.state,prior=record.state;
 // Only this specific PvP controller has fully public tile locations.
 if(s.ruleId!=='faction-experiment-account-timed-v2'||s.veiled?.length||prior.veiled?.length)return next;
 const entry={revision:s.revision,events:publicEvents(events),hp:{left:s.fighters.left.hp-prior.fighters.left.hp,right:s.fighters.right.hp-prior.fighters.right.hp}};
 return {...next,publicLog:[...(record.publicLog||[]),entry].slice(-8),publicFrames:publicFrames(events,s.revision),matchStats:accumulateStats(record,next,events)};
}
function createProtocol(rules){
  if(!rules||typeof rules.ruleId!=='string')throw new TypeError('Rules required');
  const sideOf=(record,actor)=>typeof actor==='string'?(actor===record.players.left?'left':actor===record.players.right?'right':null):null;
  function createMatch({matchId,leftId,rightId,state}={}){
    if(!id(matchId)||!id(leftId)||!id(rightId)||leftId===rightId||state?.ruleId!==rules.ruleId||state?.revision!==0)throw new TypeError('Invalid match');
    return {matchId,players:{left:leftId,right:rightId},state:canonicalState(state),receipts:[],publicLog:[]};
  }
  function view(record,actor){
    const side=sideOf(record,actor);if(!side)return null;
    const s=record.state,hidden=new Set(side==='left'?s.veiled||[]:[]);
    return {v:PROTOCOL,matchId:record.matchId,ruleId:s.ruleId,you:side,revision:s.revision,turn:s.turn,
      board:{typ:s.board.typ.map((v,i)=>hidden.has(i)?null:v),val:s.board.val.map((v,i)=>hidden.has(i)?null:v),runes:s.board.typ.map((_,i)=>{const r=s.board.runes?.[i];return !r||hidden.has(i)?null:{owner:r.owner,...safeNumbers(r,['amount','turns','resonanceTotal'])};})},veiled:[...hidden],
      publicLog:s.ruleId==='faction-experiment-account-timed-v2'&&!hidden.size?(record.publicLog||[]):[],
      matchStats:s.ruleId==='faction-experiment-account-timed-v2'&&!s.veiled?.length?record.matchStats??null:null,
      publicFrames:s.ruleId==='faction-experiment-account-timed-v2'&&!hidden.size&&record.publicFrames?.revision===s.revision?record.publicFrames:null,
      lockCol:side==='left'?s.lockCol??null:null,deadlineMs:s.clock?.deadlineMs??null,
      fighters:{left:viewFighter(s.fighters.left,side==='left'),right:viewFighter(s.fighters.right,side==='right')},
      result:s.result?{winner:s.result.winner,reason:s.result.reason}:null,
      streaks:s.streaks?{left:safeNumbers(s.streaks.left,['invalid','skips']),right:safeNumbers(s.streaks.right,['invalid','skips'])}:null};
  }
  function apply(record,actor,raw,nowMs){
    const fail=reason=>({ok:false,reason,record});
    const side=sideOf(record,actor);if(!side)return fail('not-participant');
    const cmd=decode(raw);if(!cmd)return fail('invalid-command');
    if(cmd.matchId!==record.matchId)return fail('wrong-match');
    const fingerprint=JSON.stringify(cmd);
    const receipt=record.receipts.find(r=>r.side===side&&r.id===cmd.requestId);
    if(receipt){
      if(receipt.fingerprint!==fingerprint)return fail('request-id-conflict');
      return {ok:true,duplicate:true,committedRevision:receipt.revision,record,view:view(record,actor)};
    }
    if(cmd.revision!==record.state.revision)return fail('stale-revision');
    if(cmd.kind==='faction'){
      const faction=record.state.fighters[side].faction,p=cmd.payload;
      if(faction==='dwarf'? !p.cells : faction==='elf'?p.cell===undefined:Object.keys(p).length!==0)return fail('invalid-target-shape');
    }
    const method={swap:'swap',cast:'cast',faction:'factionAbility',item:'useItem'}[cmd.kind];
    const r=rules[method](record.state,{...cmd.payload,side,revision:cmd.revision},nowMs);
    if(!r.ok)return fail(r.reason);
    const next=appendPublic(record,{...record,state:canonicalState(r.state),receipts:[...record.receipts,{side,id:cmd.requestId,fingerprint,revision:r.state.revision}].slice(-MAX_RECEIPTS)},r.events);
    // Raw events remain on server; only bounded allowlisted public events are persisted.
    return {ok:true,duplicate:false,expectedRevision:record.state.revision,committedRevision:r.state.revision,record:next,view:view(next,actor)};
  }
  function expire(record,expectedRevision,nowMs){
    const r=rules.expireTurn(record.state,{side:record.state.turn,revision:expectedRevision},nowMs);
    if(!r.ok)return {ok:false,reason:r.reason,record};
    return {ok:true,expectedRevision,committedRevision:r.state.revision,record:appendPublic(record,{...record,state:canonicalState(r.state)},r.events)};
  }
  return Object.freeze({createMatch,view,apply,expire});
}
module.exports=Object.freeze({PROTOCOL,MAX_BYTES,MAX_RECEIPTS,decode,createProtocol,recordPublicTransition:appendPublic});
