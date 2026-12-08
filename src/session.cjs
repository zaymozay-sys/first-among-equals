'use strict';
// Trusted local development adapter. No login, persistent economy or live PvP transport.
const {createDevelopmentRules}=require('./development-rules.cjs');
const {createBattleRng}=require('../vendor/game-core/src/rng.cjs');
const {createProtocol}=require('../vendor/game-core/src/protocol.cjs'),Engine=require('../vendor/game-core/src/engine.cjs'),{projectBoardPlayback}=require('../public/shared/board-playback.js');
function createSession({mode='pve',seed=1,level=1,faction='human',monsterId='rat',monsterLevel=level,swarmSize,opponentFaction='dwarf',nowMs=1000}={}){
  if(!['pve','pvp'].includes(mode))throw new TypeError('Invalid mode');
  const D=createDevelopmentRules(),rules=D[mode];let events=[];
  const wrapped={...rules};for(const method of ['swap','cast','factionAbility','useItem'])wrapped[method]=(...args)=>{const r=rules[method](...args);events=r.ok?r.events:[];return r;};
  const protocol=createProtocol(wrapped);
  const left=D.hero({level,faction}),right=mode==='pve'?D.target({id:monsterId,level:monsterLevel,seed:(seed+991)>>>0,swarmSize}):D.hero({level,faction:opponentFaction});
  let record=protocol.createMatch({matchId:'local-'+seed,leftId:'local-left',rightId:'local-right',state:rules.createBattle({left,right,seed,first:'left',nowMs})});
  const opponent=mode==='pve'?{...D.bestiary.preview(monsterId,monsterLevel,right.swarmSize),hp:right.max}:null;
  let serial=0;
  const rng=createBattleRng((seed+127)>>>0);
  function command(kind,payload={}){
    const side=record.state.turn,actor=record.players[side];
    const raw=JSON.stringify({...payload,v:1,matchId:record.matchId,requestId:'local-'+(++serial),revision:record.state.revision,kind});
    const before=protocol.view(record,record.players.left).board;events=[];
    const out=protocol.apply(record,actor,raw,record.state.clock.lastMs+1);
    if(out.ok)record=out.record;
    return {ok:out.ok,reason:out.reason,view:protocol.view(record,actor),playback:mode==='pve'&&out.ok?projectBoardPlayback(before,protocol.view(record,record.players.left).board,events,Engine,payload):[]};
  }
  function autoStep(){
    if(record.state.result)return {ok:false,reason:'battle-ended'};
    const moves=rules.legalMoves(record.state);if(!moves.length)throw Error('No legal moves');
    return command('swap',moves[Math.floor(rng.next()*moves.length)]);
  }
  function view(side='left'){if(!['left','right'].includes(side))throw new TypeError('Invalid side');return {...protocol.view(record,record.players[side]),opponent:opponent?structuredClone(opponent):null};}
  function legalMoves(){return rules.legalMoves(record.state);}
  return Object.freeze({command,autoStep,view,legalMoves});
}
module.exports=Object.freeze({createSession});
