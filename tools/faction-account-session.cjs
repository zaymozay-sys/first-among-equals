'use strict';
// CI-only adapter to the existing arena room interface. No production activation.
const {createDevelopmentRules}=require('../src/development-rules.cjs');
const {createBattleRules}=require('./faction-pvp-experiment.cjs');
const {createProtocol}=require('./faction-network-protocol.cjs');
let D;
function createTacticalSession({seed=1,level=1,faction='human',opponentFaction='human',saved=null}={}){
 if(process.env.WIP_TEST_DATABASE!=='disposable')throw Error('Disposable QA only');
 D ||= createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,ruleId:'faction-experiment-account-v2',timerEnabled:false,penaltiesEnabled:false,tidePolicy:'both',tactical:{vowReduce:.6,vowCap:.2,vowCounterMult:2,vowCounterCap:.30,vowMulti:true,runePower:1,runeCap:.35,runeResonance:4,windHaste:true}})});
 const rules=D.pvp,protocol=createProtocol(rules),matchId='equal-'+seed;
 const hero=faction=>{const h=D.hero({level,faction});h.bag={};return h;};
 if(saved&&(saved.version!==2||saved.record?.state?.ruleId!==rules.ruleId||saved.record?.matchId!==matchId))throw Error('Unsupported tactical session');
 let record=saved?structuredClone(saved.record):protocol.createMatch({matchId,leftId:'left',rightId:'right',state:rules.createBattle({left:hero(faction),right:hero(opponentFaction),seed,first:'left'})});
 const snapshot=()=>structuredClone({version:2,record});
 const view=(side='left')=>({...protocol.view(record,side),options:rules.options(record.state,side)});
 function command(kind,payload={},side=record.state.turn,revision=record.state.revision,_nowMs,requestId){
  const raw=JSON.stringify({...payload,v:2,matchId,requestId,revision,kind});
  const out=protocol.apply(record,side,raw);
  if(out.ok)record=out.record;
  return {ok:out.ok,reason:out.reason,duplicate:!!out.duplicate,view:view(side)};
 }
 function surrender(side,revision){
  const s=record.state;if(!['left','right'].includes(side)||s.result||revision!==s.revision)return false;
  const next=structuredClone(s);next.result={winner:side==='left'?'right':'left',reason:'surrender'};next.revision++;
  for(const f of Object.values(next.fighters))f.bag={};
  record={...record,state:next};return true;
 }
 return Object.freeze({view,command,expire:()=>false,surrender,snapshot,legalMoves:()=>rules.legalMoves(record.state)});
}
module.exports={createTacticalSession};
