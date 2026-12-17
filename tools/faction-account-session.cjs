'use strict';
// CI-only adapter to the existing arena room interface. No production activation.
const {createDevelopmentRules}=require('../src/development-rules.cjs');
const {createBattleRules}=require('./faction-pvp-experiment.cjs');
const {createProtocol}=require('./faction-network-protocol.cjs');
let D;
function createTacticalSession({seed=1,level=1,faction='human',opponentFaction='human',saved=null,nowMs=1000}={}){
 if(process.env.WIP_TEST_DATABASE!=='disposable'&&process.env.WIP_TACTICAL_STAGE!=='isolated')throw Error('Disposable QA only');
 D ||= createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,ruleId:'faction-experiment-account-timed-v2',timerEnabled:true,penaltiesEnabled:true,tidePolicy:'both',tactical:{vowReduce:.6,vowCap:.2,vowCounterMult:2,vowCounterCap:.30,vowMulti:true,runePower:1,runeCap:.35,runeResonance:4,windHaste:true}})});
 const rules=D.pvp,protocol=createProtocol(rules),matchId='equal-'+seed;
 const hero=faction=>{const h=D.hero({level,faction});h.bag={};return h;};
 if(saved&&(saved.version!==2||saved.record?.state?.ruleId!==rules.ruleId||saved.record?.matchId!==matchId))throw Error('Unsupported tactical session');
 let record=saved?structuredClone(saved.record):protocol.createMatch({matchId,leftId:'left',rightId:'right',state:rules.createBattle({left:hero(faction),right:hero(opponentFaction),seed,first:'left',nowMs})});
 const snapshot=()=>structuredClone({version:2,record});
 const view=(side='left')=>({...protocol.view(record,side),options:rules.options(record.state,side)});
 function command(kind,payload={},side=record.state.turn,revision=record.state.revision,nowMs,requestId){
  const raw=JSON.stringify({...payload,v:2,matchId,requestId,revision,kind});
  const out=protocol.apply(record,side,raw,nowMs);
  if(out.ok)record=out.record;
  return {ok:out.ok,reason:out.reason,duplicate:!!out.duplicate,view:view(side)};
 }
 function surrender(side,revision){
  const s=record.state;if(!['left','right'].includes(side)||s.result||revision!==s.revision)return false;
  const next=structuredClone(s);next.result={winner:side==='left'?'right':'left',reason:'surrender'};next.revision++;next.clock.deadlineMs=null;
  for(const f of Object.values(next.fighters))f.bag={};
  record={...record,state:next,publicLog:[...(record.publicLog||[]),{revision:next.revision,events:[{kind:'end',winner:next.result.winner}],hp:{left:0,right:0}}].slice(-8)};return true;
 }
 return Object.freeze({view,command,expire:nowMs=>{const out=protocol.expire(record,record.state.revision,nowMs);if(out.ok)record=out.record;return out.ok;},surrender,snapshot,legalMoves:()=>rules.legalMoves(record.state)});
}
module.exports={createTacticalSession};
