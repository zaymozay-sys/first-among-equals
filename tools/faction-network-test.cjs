'use strict';
const assert=require('node:assert/strict'),{createHarness}=require('./faction-network-server.cjs'),{decode}=require('./faction-network-protocol.cjs');
(async()=>{
 let matches=0,commands=0;
 for(const [left,right] of [['human','lizard'],['dwarf','elf'],['elf','dwarf'],['lizard','human']]){
  const h=createHarness({left,right});await new Promise(r=>h.server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+h.server.address().port;
  const call=async(side,cmd)=>{const res=await fetch(url+(cmd?'/action':'/state'),{method:cmd?'POST':'GET',headers:{authorization:'Bearer '+(h.tokens[side]||'wrong'),'content-type':'application/json'},...(cmd?{body:JSON.stringify(cmd)}:{})});return {status:res.status,data:await res.json()};};
  let seq=0;
  const command=(revision,kind,payload={})=>({v:2,matchId:h.matchId,requestId:'q'+(++seq),revision,kind,...payload});
  const shared=v=>({board:v.board,revision:v.revision,turn:v.turn,result:v.result,fighters:Object.fromEntries(Object.entries(v.fighters).map(([s,f])=>{const {bag,cooldowns,spells,...pub}=f;return [s,pub];}))});
  const sync=async()=>{const a=(await call('left')).data,b=(await call('right')).data;assert.deepEqual(shared(a),shared(b));assert.equal(a.you,'left');assert.equal(b.you,'right');assert.ok(!('bag'in a.fighters.right));assert.ok(!('bag'in b.fighters.left));assert.ok(!('rng'in a));return a;};
  try{
   let a=await sync();assert.equal((await call('intruder')).status,401);
   const original=h.inspect();
   const bad=command(0,'faction',{cells:[1,1]});assert.equal(decode(JSON.stringify(bad)),null);
   assert.equal((await call('left',bad)).status,409);
   assert.equal((await call('left',{...command(0,'faction'),v:1})).status,409);
   assert.equal((await call('left',{...command(0,'faction'),side:'right'})).status,409);
   assert.equal((await call('right',command(0,'faction',right==='elf'?{cell:0,dir:1}:right==='dwarf'?{cells:[0]}:{}))).status,409);
   assert.deepEqual(h.inspect(),original);
   const target=()=>{
    if(left==='dwarf')return {cells:a.board.typ.flatMap((t,i)=>t===3?[i]:[]).slice(0,2)};
    if(left==='elf'){
     const T=require('./faction-tactical-rules.cjs'),b=a.board.typ.map((type,i)=>type<0?null:{id:i,type,value:a.board.val[i]});
     for(let i=0;i<30;i++)if(i%6!==5)for(const dir of [1,-1])if(T.wind(b,i,dir))return {cell:i,dir};
     throw Error('no wind target');
    }return {};
   };
   const cmd=command(0,'faction',target());
   // Identical requests may arrive together; only one commit.
   const both=await Promise.all([call('left',cmd),call('left',cmd)]);
   assert.ok(both.every(x=>x.status===200));assert.equal(both.filter(x=>x.data.duplicate).length,1);
   commands++;a=await sync();assert.equal(a.revision,1);assert.equal(a.fighters.left.charge,0);
   if(left==='human')assert.equal(a.fighters.left.vow.phase,'guard');
   if(left==='dwarf')assert.equal(a.board.runes.filter(Boolean).length,cmd.cells.length);
   if(left==='elf')assert.equal(a.fighters.left.factionUsed,true);
   if(left==='lizard')assert.equal(a.fighters.right.poison.layers.length,1);
   assert.equal((await call('left',command(0,'faction',target()))).data.reason,'stale-revision');
   const conflict={...cmd,kind:'cast',spell:'strike'};delete conflict.cells;delete conflict.cell;delete conflict.dir;
   assert.equal((await call('left',conflict)).data.reason,'request-id-conflict');
   for(let i=0;i<12&&!a.result;i++){
    const moves=h.rules.legalMoves(h.inspect().state);if(!moves.length)break;
    const m=moves[0],side=a.turn;
    const c=command(a.revision,'swap',m);
    const response=await call(side,c);assert.equal(response.status,200,JSON.stringify(response.data));
    commands++;a=await sync();assert.equal(a.revision,response.data.committedRevision);
   }
   // Reconnect via a fresh HTTP request and replay a previously accepted command.
   const repeat=await call('left',cmd);assert.equal(repeat.status,200);assert.equal(repeat.data.duplicate,true);assert.equal(repeat.data.view.revision,a.revision);
   matches++;console.log('TACTICAL_NET '+JSON.stringify({left,right,revision:a.revision,result:a.result}));
  }finally{await new Promise(r=>h.server.close(r));}
 }
 console.log(JSON.stringify({matches,commands,status:'passed'}));
})().catch(e=>{console.error(e);process.exitCode=1;});
