'use strict';


// Attach only to the PSR API. No player identifiers ever leave the server.
module.exports=function arena(handler,identify,now=Date.now,createQueue=require('./queue.cjs').createQueue,createSession=require('./src/pvp-session.cjs').createPvpSession,store=null,tacticalQA=false,origin='https://wiparena.ru'){
  if(tacticalQA&&process.env.WIP_TEST_DATABASE!=='disposable'&&!(process.env.WIP_TACTICAL_STAGE==='isolated'&&origin==='https://qa.wiparena.ru'))throw Error('Isolated QA only');
  if(origin!=='https://wiparena.ru'&&!(tacticalQA&&origin==='https://qa.wiparena.ru'))throw Error('Invalid arena origin');
  function restore(saved){
    const q=createQueue(),rooms=new Map(),choices=new Map(saved?.choices||[]);
    if(saved){
      if(saved.version!==1)throw Error('Unsupported arena snapshot');
      const matches=new Map();
      for(const item of saved.rooms){
        const room=Object.freeze({...item.room,players:Object.freeze(item.room.players)});
        if(matches.has(room.id))throw Error('Duplicate saved room');
        matches.set(room.id,room);
        const game=createSession({seed:room.seed,saved:item.game});
        rooms.set(room,{game,factions:item.factions,votes:item.votes,end:item.end===null?Infinity:item.end});
      }
      q.restore(saved.queue,matches);
    }
    return {q,rooms,choices};
  }
  function snapshot({q,rooms,choices}){
    return {version:1,queue:q.snapshot(),choices:[...choices],rooms:[...rooms].map(([room,entry])=>({room,game:entry.game.snapshot(),factions:entry.factions,votes:entry.votes,end:Number.isFinite(entry.end)?entry.end:null}))};
  }
  const memory=store?null:restore(null);
  // Rating source is intentionally fixed until Work supplies a trusted durable store.
  // The deployment archive flattens queue/elo alongside arena; source checkout keeps them in src.
  const eloPath=require('node:fs').existsSync(require('node:path').join(__dirname,'elo.cjs'))?'./elo.cjs':'../../src/elo.cjs';
  const {INITIAL_RATING}=require(eloPath);
  const validFaction=f=>['human','dwarf','elf','lizard'].includes(f);
  function pairedView(room,entry,user,time){
    const seat=room.players.indexOf(user);
    if(seat<0)throw Error('Invalid active room membership');
    const v=entry.game.view(seat===0?'left':'right');
    return {state:'paired',mode:room.kind,id:room.id,seat,
      ...(tacticalQA?{protocol:v.v,ruleId:v.ruleId,runes:v.board.runes,publicLog:v.publicLog||[],publicFrames:v.publicFrames||null,matchStats:v.matchStats||null}:{}),revision:v.revision,turn:v.turn,deadlineMs:v.deadlineMs,serverNowMs:time,streaks:v.streaks,board:v.board.typ,values:v.board.val,fighters:v.fighters,options:v.options,hp:[v.fighters.left.hp,v.fighters.right.hp],result:v.result,rematch:v.result?{mine:entry.votes[seat],other:entry.votes[1-seat]}:null};
  }
  return async(req,res)=>{
    if(req.url!=='/api/v1/arena')return handler(req,res);
    const respond=(status,data={})=>{
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'private, no-store'});
      res.end(JSON.stringify(data));
    };
    if(req.method!=='POST'||req.headers.origin!==origin)return respond(403);
    if(req.headers['content-type']!=='application/json')return respond(415);
    const token=(req.headers.cookie||'').match(/(?:^|;\s*)__Host-wip=([a-f0-9]{64})(?:;|$)/)?.[1];
    if(!token)return respond(401);
    try{
      let body='';
      for await(const chunk of req.iterator({destroyOnReturn:false})){
        body+=chunk;
        if(body.length>512){req.resume();return respond(413)}
      }
      const data=JSON.parse(body);
      const user=await identify(token,'psr');
      if(!user)return respond(401);
      if(tacticalQA&&data?.action==='history'&&typeof store?.history==='function')return respond(200,{history:await store.history(user)});
      // Opt-in only for v2; expiry or missing mapping falls back to the locked
      // authoritative dispatcher. Reads never advance clocks or write a snapshot.
      if(tacticalQA&&data?.action==='status'&&typeof store?.readRoom==='function'){
        const item=await store.readRoom(user),time=now();
        if(item&&item.room.players.includes(user)){
          const game=createSession({seed:item.room.seed,saved:item.game}),v=game.view();
          const live=!v.result&&Number.isFinite(v.deadlineMs)&&v.deadlineMs>time;
          const finished=!!v.result&&Number.isFinite(item.end)&&item.end>time;
          if(live||finished)return respond(200,pairedView(item.room,{game,votes:item.votes},user,time));
        }
      }
      function dispatch({q,rooms,choices},time=now(),completed=[]){
      const capture=(room,entry)=>{if(typeof store?.history==='function'&&entry.game.view().result)completed.push({room,game:entry.game.snapshot(),end:entry.end});};
      const reply=(status,data={})=>({status,data});
      // Resolve elapsed deadlines before handling any request, even after both clients disconnect.
      // Use each original deadline, not poll arrival time, so polling cannot extend a turn.
      for(const [room,entry] of rooms){
        let v=entry.game.view();
        while(!v.result&&v.deadlineMs!==null&&v.deadlineMs<=time){
          const deadline=v.deadlineMs;
          if(!entry.game.expire(deadline))throw Error('Arena expiry failed');
          v=entry.game.view();
          if(v.result){entry.end=deadline+300000;capture(room,entry);}
          else if(v.deadlineMs<=deadline)throw Error('Arena clock failed to advance');
        }
        if(entry.end<=time){capture(room,entry);q.finish(room);rooms.delete(room)}
      }
      for(const [code,c] of choices)if(c.until<=time||q.pending(c.user,time)?.code!==code)choices.delete(code);
      const match=q.current(user);
      if(['leave','surrender','rematch','decline'].includes(data?.action)){
        if(!match||match.id!==data.id)return reply(409);
        const entry=rooms.get(match),seat=match.players.indexOf(user),side=seat===0?'left':'right',v=entry.game.view(side);
        if(data.action==='surrender'||data.action==='leave'&&!v.result){
          if(!entry.game.surrender(side,data.revision))return reply(409);
          entry.end=time+300000;capture(match,entry);
        }else{
          if(!v.result||data.revision!==v.revision)return reply(409);
          if(data.action==='leave'){
            entry.votes[seat]='declined';
            q.detach(match,user);
            if(!match.players.some(p=>q.current(p)===match)){capture(match,entry);rooms.delete(match);}
          }else if(data.action==='decline'){
            entry.votes[seat]='declined';
          }else{
            if(entry.votes.includes('declined')||!match.players.every(p=>q.current(p)===match))return reply(409);
            entry.votes[seat]='accepted';
            if(entry.votes.every(x=>x==='accepted')){
              const nextFactions=[...entry.factions].reverse();
              // Build before moving queue mappings; a failed construction leaves old result intact.
              const seed=require('node:crypto').randomInt(1,2**32);
              const game=createSession({seed,faction:nextFactions[0],opponentFaction:nextFactions[1],nowMs:time});
              const next=q.rematch(match,seed);
              if(!next)return reply(409);
              rooms.set(next,{game,factions:nextFactions,votes:['pending','pending'],end:Infinity});
              capture(match,entry);rooms.delete(match);
            }
          }
        }
      }else if(data?.action==='search'){
        if(data.faction!==undefined&&!validFaction(data.faction))return reply(422);
        if(!q.join(user,time,INITIAL_RATING,data.faction||'human'))return reply(409);
      }else if(data?.action==='cancel-search'){
        if(match)return reply(409);
        q.cancel(user); // idempotent cancellation, no effect on private invites
      }else if(data?.action==='cancel'){
        if(!data.code||q.pending(user,time)?.code!==data.code)return reply(409);
        q.cancelInvite(user);choices.delete(data.code);
      }else if(data?.action==='create'){
        if(data.faction!==undefined&&!validFaction(data.faction))return reply(422);
        const code=q.invite(user,time);if(!code)return reply(409);
        choices.set(code,{user,faction:data.faction||'human',until:q.pending(user,time).until});
      }else if(data?.action==='accept'){
        if(data.faction!==undefined&&!validFaction(data.faction))return reply(422);
        const choice=choices.get(data.code),room=q.accept(user,data.code,time);
        if(!room)return reply(409);
        try{
          choices.delete(data.code);
          const factions=room.players.map(p=>p===user?data.faction||'human':choice?.faction||'human');
          const game=createSession({seed:room.seed,faction:factions[0],opponentFaction:factions[1],nowMs:time});
          rooms.set(room,{game,factions,votes:['pending','pending'],end:Infinity});
        }catch(e){q.finish(room);throw e}
      }else if(['move','cast','faction','item'].includes(data?.action)){
        if(!match||match.id!==data.id)return reply(409);
        const entry=rooms.get(match),game=entry.game,v=game.view();
        const {a,b,revision}=data;
        if(!tacticalQA&&(v.result||revision!==v.revision||match.players[v.turn==='left'?0:1]!==user))return reply(409);
        const action=data.action,side=tacticalQA?(match.players.indexOf(user)===0?'left':'right'):v.turn;
        if(tacticalQA&&(!/^[A-Za-z0-9_-]{1,80}$/.test(data.requestId||'')||typeof data.requestId!=='string'))return reply(422);
        let payload;
        if(action==='move'){
          if(!tacticalQA&&!game.legalMoves().some(m=>m.a===a&&m.b===b||m.a===b&&m.b===a))return reply(422);
          payload={a,b};
        }else if(action==='cast'){
          payload={spell:data.spell};
          for(const k of ['cell','from','to'])if(data[k]!==undefined)payload[k]=data[k];
        }else if(action==='item')payload={key:data.key};
        else {payload={};for(const k of tacticalQA?['cell','dir','cells']:['cell'])if(data[k]!==undefined)payload[k]=data[k];}
        const out=game.command(action==='move'?'swap':action,payload,side,revision,time,data.requestId);
        if(!out.ok)return reply(tacticalQA&&['stale-revision','wrong-turn','request-id-conflict','battle-ended'].includes(out.reason)?409:422,{reason:out.reason});
        if(game.view().result&&!out.duplicate){entry.end=time+300000;capture(match,entry);}
      }else if(data?.action!=='status')return reply(400);
      // Only search/status can create a public pairing; cancellation cannot.
      if(['search','status'].includes(data.action)&&q.searching(user,time)){
        const paired=q.pair(time);
        if(paired){try{
          const factions=paired.factions;
          const game=createSession({seed:paired.seed,faction:factions[0],opponentFaction:factions[1],nowMs:time});
          rooms.set(paired,{game,factions,votes:['pending','pending'],end:Infinity});
        }catch(e){q.finish(paired);throw e}}
      }
      const room=q.current(user),invite=q.pending(user,time),search=q.searching(user,time);
      if(room){
        return reply(200,pairedView(room,rooms.get(room),user,time));
      }
      if(search)return reply(200,{state:'searching',seconds:Math.ceil((search.until-time)/1000)});
      if(invite)return reply(200,{state:'waiting',code:invite.code,seconds:Math.ceil((invite.until-time)/1000)});
      return reply(200,{state:'idle',...(tacticalQA&&typeof store?.history==='function'?{historyAvailable:true}:{})});
      }
      // Candidate per-room transaction: only ordinary battle mutations,
      // never queue membership, rematch, surrender or room expiration.
      if(tacticalQA&&['move','cast','faction','item'].includes(data?.action)&&typeof store?.runRoom==='function'){
        const fast=await store.runRoom(user,saved=>{
          const item=saved.rooms[0],time=now();
          const state=restore(saved),entry=[...state.rooms.values()][0],v=entry.game.view();
          if(v.result?!(Number.isFinite(item.end)&&item.end>time):!(Number.isFinite(v.deadlineMs)&&v.deadlineMs>time))return null;
          const completed=[],response=dispatch(state,time,completed);
          return {response,snapshot:snapshot(state),completed};
        });
        if(fast)return respond(fast.status,fast.data);
      }
      const result=store?await store.run(saved=>{
        const state=restore(saved),completed=[],response=dispatch(state,now(),completed);
        return {response,snapshot:snapshot(state),completed};
      }):dispatch(memory);
      return respond(result.status,result.data);
    }catch(e){return respond(e instanceof SyntaxError?400:503)}
  };
};
