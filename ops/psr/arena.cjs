'use strict';


// Attach only to the PSR API. No player identifiers ever leave the server.
module.exports=function arena(handler,identify,now=Date.now,createQueue=require('./queue.cjs').createQueue,createSession=require('./src/session.cjs').createSession){
  const q=createQueue(),rooms=new Map();
  return async(req,res)=>{
    if(req.url!=='/api/v1/arena')return handler(req,res);
    const reply=(status,data={})=>{
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'private, no-store'});
      res.end(JSON.stringify(data));
    };
    if(req.method!=='POST'||req.headers.origin!=='https://wiparena.ru')return reply(403);
    if(req.headers['content-type']!=='application/json')return reply(415);
    const token=(req.headers.cookie||'').match(/(?:^|;\s*)__Host-wip=([a-f0-9]{64})(?:;|$)/)?.[1];
    if(!token)return reply(401);
    try{
      let body='';
      for await(const chunk of req.iterator({destroyOnReturn:false})){
        body+=chunk;
        if(body.length>512){req.resume();return reply(413)}
      }
      const data=JSON.parse(body);
      const user=await identify(token,'psr');
      if(!user)return reply(401);
      const time=now();
      for(const [room,{end}] of rooms)if(end<=time){q.finish(room);rooms.delete(room)}
      const match=q.current(user);
      if(data?.action==='leave'){
        if(!match||match.id!==data.id)return reply(409);
        rooms.delete(match);
        q.finish(match);
      }else if(data?.action==='cancel'){
        if(!data.code||q.pending(user,time)?.code!==data.code)return reply(409);
        q.cancelInvite(user);
      }else if(data?.action==='create'){
        if(!q.invite(user,time))return reply(409);
      }else if(data?.action==='accept'){
        const room=q.accept(user,data.code,time);
        if(!room)return reply(409);
        try{
          const game=createSession({mode:'pvp',seed:room.seed,opponentFaction:'human'});
          rooms.set(room,{game,end:time+300000});
        }catch(e){q.finish(room);throw e}
      }else if(data?.action==='move'){
        if(!match||match.id!==data.id)return reply(409);
        const entry=rooms.get(match),game=entry.game,v=game.view();
        const {a,b,revision}=data;
        if(v.result||revision!==v.revision||match.players[v.turn==='left'?0:1]!==user)return reply(409);
        if(!game.legalMoves().some(m=>m.a===a&&m.b===b||m.a===b&&m.b===a))return reply(422);
        if(!game.command('swap',{a,b}).ok)return reply(422);
        entry.end=time+300000;
      }else if(data?.action!=='status')return reply(400);
      const room=q.current(user),invite=q.pending(user,time);
      if(room){
        const seat=room.players.indexOf(user),v=rooms.get(room).game.view(seat===0?'left':'right');
        return reply(200,{state:'paired',id:room.id,seat:room.players.indexOf(user),
          revision:v.revision,turn:v.turn,board:v.board.typ,values:v.board.val,fighters:v.fighters,hp:[v.fighters.left.hp,v.fighters.right.hp],result:v.result});
      }
      if(invite)return reply(200,{state:'waiting',code:invite.code,seconds:Math.ceil((invite.until-time)/1000)});
      return reply(200,{state:'idle'});
    }catch(e){return reply(e instanceof SyntaxError?400:503)}
  };
};
