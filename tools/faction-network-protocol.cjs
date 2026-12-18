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
// Opt-in staging-only frames: expose only bounded public board data, never raw events.
function visualTrace(before,after,events){
  if(before.veiled?.length||after.veiled?.length||before.lockCol!=null||after.lockCol!=null)return null;
  const frames=events.filter(e=>e.kind==='visual-frame');if(!frames.length||frames.length>24)return null;
  const clean=[];
  for(const f of frames){if(!['swap','clear','down','right','refill','spell','wind'].includes(f.phase)||!Array.isArray(f.typ)||f.typ.length!==36||!Array.isArray(f.val)||f.val.length!==36||!f.typ.every((t,i)=>integer(t,-1,3)&&(t===-1?f.val[i]===0:[1,3,5].includes(f.val[i])))||!Array.isArray(f.runes)||f.runes.length!==36||!f.runes.every((owner,i)=>owner===null||(f.typ[i]===3&&['left','right'].includes(owner)))||!Array.isArray(f.moves)||f.moves.length>36||!f.moves.every(m=>Array.isArray(m)&&m.length===2&&m.every(i=>integer(i,0,35))))return null;
    clean.push({phase:f.phase,typ:[...f.typ],val:[...f.val],runes:[...f.runes],moves:f.moves.map(m=>[...m])});}
  const last=clean.at(-1);if(last.typ.some((t,i)=>t!==after.board.typ[i]||last.val[i]!==after.board.val[i]))return null;
  return {from:before.revision,to:after.revision,frames:clean};
}
// A separate bounded visual-only packet, including free abilities with no board frames.
function abilityTrace(before,after,events,cmd,side){
  if(before.veiled?.length||after.veiled?.length||before.lockCol!=null||after.lockCol!=null)return null;
  const fx=[],other=side==='left'?'right':'left';
  const push=(kind,owner,extra={})=>{if(fx.length<12&&['left','right'].includes(owner))fx.push({kind,side:owner,...extra});};
  if(cmd.kind==='faction'){
    const faction=before.fighters[side].faction;
    if(faction==='human')push('vow-arm',side);
    if(faction==='dwarf')push('rune-seal',side,{cells:[...cmd.payload.cells]});
    if(faction==='elf'){const i=cmd.payload.cell;push('wind',side,{cells:[i,i+1,i+7,i+6],dir:cmd.payload.dir});}
  }
  for(const e of events){
    if(e.kind==='rune-wave'&&e.resonated)push('rune-resonance',e.side);
    else if(e.kind==='rune-wave'&&e.triggered)push('rune-hit',e.side);
    if(e.kind==='hit'&&e.side===side&&e.target===other)for(const h of e.hit?.qaEffects||[]){
      if(h.kind==='vow-counter'&&h.who==='attacker'&&integer(h.amount,1,Number.MAX_SAFE_INTEGER))push('vow-counter',side,{amount:h.amount});
      if(h.kind==='vow-guard'&&h.who==='target'&&integer(h.amount,1,Number.MAX_SAFE_INTEGER))push('vow-guard',other,{amount:h.amount});
    }
  }
  return fx.length?{from:before.revision,to:after.revision,fx}:null;
}
function createProtocol(rules,{visual=false}={}){
  if(visual&&rules?.ruleId!=='faction-experiment-account-timed-v2')throw Error('Visual protocol restricted to staging rule');
  if(!rules||typeof rules.ruleId!=='string')throw new TypeError('Rules required');
  const sideOf=(record,actor)=>typeof actor==='string'?(actor===record.players.left?'left':actor===record.players.right?'right':null):null;
  function createMatch({matchId,leftId,rightId,state}={}){
    if(!id(matchId)||!id(leftId)||!id(rightId)||leftId===rightId||state?.ruleId!==rules.ruleId||state?.revision!==0)throw new TypeError('Invalid match');
    return {matchId,players:{left:leftId,right:rightId},state:canonicalState(state),receipts:[]};
  }
  function view(record,actor){
    const side=sideOf(record,actor);if(!side)return null;
    const s=record.state,hidden=new Set(side==='left'?s.veiled||[]:[]);
    return {v:PROTOCOL,matchId:record.matchId,ruleId:s.ruleId,you:side,revision:s.revision,turn:s.turn,
      board:{typ:s.board.typ.map((v,i)=>hidden.has(i)?null:v),val:s.board.val.map((v,i)=>hidden.has(i)?null:v),runes:s.board.typ.map((_,i)=>{const r=s.board.runes?.[i];return !r||hidden.has(i)?null:{owner:r.owner,...safeNumbers(r,['amount','turns','resonanceTotal'])};})},veiled:[...hidden],
      lockCol:side==='left'?s.lockCol??null:null,deadlineMs:s.clock?.deadlineMs??null,
      fighters:{left:viewFighter(s.fighters.left,side==='left'),right:viewFighter(s.fighters.right,side==='right')},
      ...(visual&&record.visual?.to===s.revision&&!hidden.size&&s.lockCol==null?{visual:record.visual}:{}),
      ...(visual&&record.abilityFx?.to===s.revision&&!hidden.size&&s.lockCol==null?{abilityFx:record.abilityFx}:{}),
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
    const next={...record,state:canonicalState(r.state),receipts:[...record.receipts,{side,id:cmd.requestId,fingerprint,revision:r.state.revision}].slice(-MAX_RECEIPTS)};
    if(visual){next.visual=visualTrace(record.state,next.state,r.events);next.abilityFx=abilityTrace(record.state,next.state,r.events,cmd,side);}
    // Raw events remain on server: only validated symmetric board frames can be exposed.
    return {ok:true,duplicate:false,expectedRevision:record.state.revision,committedRevision:r.state.revision,record:next,view:view(next,actor)};
  }
  function expire(record,expectedRevision,nowMs){
    const r=rules.expireTurn(record.state,{side:record.state.turn,revision:expectedRevision},nowMs);
    if(!r.ok)return {ok:false,reason:r.reason,record};
    return {ok:true,expectedRevision,committedRevision:r.state.revision,record:{...record,state:canonicalState(r.state),...(visual?{visual:null,abilityFx:null}:{})}};
  }
  return Object.freeze({createMatch,view,apply,expire});
}
module.exports=Object.freeze({PROTOCOL,MAX_BYTES,MAX_RECEIPTS,decode,createProtocol});
