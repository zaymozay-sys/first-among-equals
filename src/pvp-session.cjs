'use strict';
// Server-only equal arena. No persistent rewards or client-owned state.
const {createDevelopmentRules}=require('./development-rules.cjs');
const {createBattleRules}=require('./pvp-battle.cjs');
let D;
function createPvpSession({seed=1,level=1,faction='human',opponentFaction='human',nowMs=1000,saved=null}={}){
  D ||= createDevelopmentRules({pvpRulesFactory:options=>createBattleRules({...options,ruleId:'psr-equal-pvp-2',tidePolicy:'both'})});
  const rules=D.pvp,protocol=D.pvpProtocol;
  const hero=faction=>{const f=D.hero({level,faction});f.bag={};return f;};
  if(saved&& (saved.version!==1||saved.record?.state?.ruleId!==rules.ruleId||saved.record?.matchId!=='equal-'+seed||!Number.isSafeInteger(saved.serial)||saved.serial<0))throw Error('Unsupported saved PvP session');
  let record=saved?structuredClone(saved.record):protocol.createMatch({matchId:'equal-'+seed,leftId:'left',rightId:'right',state:rules.createBattle({left:hero(faction),right:hero(opponentFaction),seed,first:'left',nowMs})});
  let serial=saved?saved.serial:0;
  const snapshot=()=>structuredClone({version:1,record,serial});
  function view(side='left'){
    return {...protocol.view(record,side),options:rules.options(record.state,side)};
  }
  function command(kind,payload={},side=record.state.turn,revision=record.state.revision,nowMs=record.state.clock.lastMs+1){
    const raw=JSON.stringify({...payload,v:1,matchId:record.matchId,requestId:'server-'+(++serial),revision,kind});
    const out=protocol.apply(record,side,raw,nowMs);
    if(out.ok)record=out.record;
    return {ok:out.ok,reason:out.reason,view:view(side)};
  }
  function expire(nowMs){
    const out=protocol.expire(record,record.state.revision,nowMs);
    if(out.ok)record=out.record;
    return out.ok;
  }
  function surrender(side,revision){
    const s=record.state;
    if(!['left','right'].includes(side)||s.result||revision!==s.revision)return false;
    const next=structuredClone(s);
    next.result={winner:side==='left'?'right':'left',reason:'surrender'};
    next.revision++;
    next.clock.deadlineMs=null;
    for(const f of Object.values(next.fighters))f.bag={};
    record={...record,state:next};
    return true;
  }
  return Object.freeze({view,command,expire,surrender,snapshot,legalMoves:()=>rules.legalMoves(record.state)});
}
module.exports={createPvpSession};
