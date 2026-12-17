'use strict';
// Disposable archive candidate. No real rating updates, no credentials,
// raw combat state, inventory, RNG, receipt or account identifiers in views.
const {calculate,INITIAL_RATING}=require('../../src/elo.cjs');
const assert=require('node:assert/strict');
const side=s=>s==='left'||s==='right';
function resultRow(item){
 const room=item?.room,s=item?.game?.record?.state;
 if(!s?.result)return null;
 if(!room||typeof room.id!=='string'||!Array.isArray(room.players)||room.players.length!==2||room.players[0]===room.players[1]||!room.players.every(x=>typeof x==='string')||!['private','search'].includes(room.kind)||!side(s.result.winner)||!Number.isSafeInteger(s.revision)||!Number.isFinite(item.end))throw Error('invalid completed room');
 const stats=item.game.record.matchStats;
 const payload={version:1,mode:room.kind,ruleId:s.ruleId,revision:s.revision,winner:s.result.winner,reason:s.result.reason,finishedAt:item.end-300000,factions:[s.fighters.left.faction,s.fighters.right.faction],hp:[s.fighters.left.hp,s.fighters.right.hp],stats:stats?.throughRevision===s.revision?stats:null,
  // Hypothetical one-match preview using equal initial ratings only.
  // No accumulation, no ranking, no actual rating write.
  eloPreview:room.kind==='search'?{base:INITIAL_RATING,...calculate(INITIAL_RATING,INITIAL_RATING,s.result.winner==='left'?1:0)}:null};
 return {id:room.id,players:[...room.players],payload};
}
async function archiveCompleted(db,items){
 for(const item of items||[]){
  const row=resultRow(item);if(!row)continue;
  const args=[row.id,row.players[0],row.players[1],JSON.stringify(row.payload)];
  const r=await db.query('INSERT INTO arena_v2.results(id,left_account,right_account,payload) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(id) DO NOTHING',args);
  if(!r.rowCount){
   const {rows:[old]}=await db.query('SELECT left_account,right_account,payload FROM arena_v2.results WHERE id=$1',[row.id]);
   assert.deepEqual(old,{left_account:row.players[0],right_account:row.players[1],payload:row.payload},'conflicting final result');
  }
 }
}
async function history(db,user){
 const {rows}=await db.query("SELECT id,left_account=$1 AS mine_left,payload FROM arena_v2.results WHERE left_account=$1 OR right_account=$1 ORDER BY (payload->>'finishedAt')::bigint DESC,id DESC LIMIT 20",[user]);
 return rows.map(r=>({id:r.id,...r.payload,seat:r.mine_left?0:1}));
}
module.exports={resultRow,archiveCompleted,history};
