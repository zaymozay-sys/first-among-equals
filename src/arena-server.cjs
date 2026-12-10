'use strict';

const http = require('node:http');
const {randomBytes, randomUUID} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {createDevelopmentRules} = require('./development-rules.cjs');
const rewards = require('./match-rewards.cjs');
const {createBattleRng} = require('../vendor/game-core/src/rng.cjs');
const {MAX_BYTES,createProtocol} = require('../vendor/game-core/src/protocol.cjs');

const randomSeed = () => randomBytes(4).readUInt32LE();

function createArenaServer({snapshotFile, now = Date.now, seed = randomSeed, externalOrigin} = {}) {
  const external = externalOrigin ? new URL(externalOrigin) : null;
  if (external && (external.protocol!=='https:'||external.origin!==externalOrigin||!snapshotFile)) {
    throw new TypeError('Use an exact HTTPS origin and a persistent snapshot for the closed arena');
  }
  const {hero, pvp} = createDevelopmentRules();
  const withRewards = method => (state,cmd,time) => {
    const out = pvp[method](state,cmd,time);
    if (!out.ok) return out;
    const rng = createBattleRng((state.rewardSeed ^ Math.imul(out.state.revision,0x9e3779b9)) >>> 0);
    for (const event of out.events) {
      if (event.kind !== 'wave') continue;
      const board = Array(36).fill(-1);
      for (const cell of event.cells) board[cell.index] = rewards.COLORS.indexOf(cell.type);
      const fighter = out.state.fighters[event.side];
      for (const {kind,tier} of rewards.drops(board,fighter.level,rng.next)) {
        const key = kind === 'scroll' ? kind : ['storm','scrollvenom','scrollregen','stoneskin'].includes(kind) ? kind+'@'+tier : kind+':'+tier;
        fighter.bag[key] = (fighter.bag[key] || 0) + 1;
      }
    }
    return out;
  };
  const protocol = createProtocol({...pvp,swap:withRewards('swap'),cast:withRewards('cast'),factionAbility:withRewards('factionAbility')});
  const db = snapshotFile && fs.existsSync(snapshotFile)
    ? JSON.parse(fs.readFileSync(snapshotFile, 'utf8'))
    : {players:{}, invites:{}, waiting:null, matches:{}, champions:{}, ratings:{}};
  function commit(update) {
    if (snapshotFile) {
      const tmp = snapshotFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({...db,...update}), {mode:0o600});
      fs.renameSync(tmp, snapshotFile);
    }
    Object.assign(db, update);
  }
  const champion = id => db.champions?.[id] || {wins:0,bag:{},weapon:null};
  function start(left, right, mode='equal', rated=false) {
    function fighter(id) {
      const saved = champion(id),loadout = {};
      if (mode==='champion' && saved.weapon) loadout.main = saved.weapon;
      const f = hero({loadout});
      f.bag = mode==='champion' ? {...saved.bag} : {};
      return f;
    }
    const id = randomUUID();
    const match = protocol.createMatch({matchId:id,leftId:left,rightId:right,
      state:{...pvp.createBattle({left:fighter(left),right:fighter(right),seed:seed(),nowMs:now()}), rewardSeed:seed()}});
    return {...match,mode,rated};
  }
  function putMatch(match, changes = {}) {
    if (match.mode==='champion' && match.state.result && !db.matches[match.matchId]?.state.result) {
      const champions = {...db.champions};
      for (const side of ['left','right']) {
        const id = match.players[side],saved = champion(id);
        const won = match.state.result.winner===side && match.state.result.reason==='hp';
        champions[id] = {
          wins:saved.wins+Number(won),
          bag:Object.fromEntries(Object.entries(match.state.fighters[side].bag).filter(([,count])=>count>0)),
          weapon:saved.weapon || (won ? {id:'sword-novice',uid:'arena-'+match.matchId,tier:1} : null)
        };
      }
      changes = {...changes,champions};
    }
    const result = match.state.result;
    if (match.rated && result?.reason==='hp' && !db.matches[match.matchId]?.state.result) {
      const {left,right} = match.players;
      const ratings = {...db.ratings};
      const a = ratings[left] ?? 1500, b = ratings[right] ?? 1500;
      const actual = result.winner==='left'?1:result.winner==='right'?0:0.5;
      const change = Math.round(32*(actual-1/(1+10**((b-a)/400))));
      ratings[left] = a+change;
      ratings[right] = b-change;
      changes = {...changes,ratings};
    }
    commit({...changes,matches:{...db.matches,[match.matchId]:match}});
  }
  function available(id) {
    return !Object.values(db.matches).some(m=>!m.state.result&&Object.values(m.players).includes(id));
  }
  function expire() {
    const time = now();
    for (const m of Object.values(db.matches)) {
      if (m.state.result || time < m.state.clock.deadlineMs) continue;
      const result = protocol.expire(m,m.state.revision,time);
      if (result.ok) putMatch(result.record);
    }
  }
  function view(m,id) {
    const data = protocol.view(m,id);
    if (!data) return null;
    return {...data,mode:m.mode||'equal',legalMoves:data.you===data.turn?pvp.legalMoves(m.state):[]};
  }
  async function handle(req,res) {
    const send = (status,data) => {
      res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});
      res.end(JSON.stringify(data));
    };
    const authority = external?.host || '127.0.0.1:'+server.address().port;
    const origin = external?.origin || 'http://'+authority;
    if (req.headers.host!==authority || req.headers['sec-fetch-site']==='cross-site' ||
        (req.headers.origin && req.headers.origin!==origin)) return send(403,{reason:'origin'});
    const url = new URL(req.url,'http://localhost'), pathname = url.pathname;
    const preview = {'/':['text/html','index.html'],'/arena.js':['text/javascript','arena.js'],'/arena.css':['text/css','arena.css']};
    const asset = /^\/gems\/(sapphire|ruby|emerald|onyx)\.webp$/.exec(pathname);
    if (req.method==='GET' && (Object.hasOwn(preview,pathname)||asset)) {
      const [contentType,file] = asset?['image/webp','../../public/art'+pathname]:preview[pathname];
      res.writeHead(200,{'content-type':contentType,'content-security-policy':"default-src 'self'; object-src 'none'; frame-ancestors 'none'",'x-content-type-options':'nosniff'});
      return res.end(fs.readFileSync(path.join(__dirname,'../dev/arena',file)));
    }
    if (req.method==='POST' && pathname==='/sessions') {
      const token = randomBytes(24).toString('hex'),id = randomUUID();
      commit({players:{...db.players,[token]:id}});
      return send(201,{token,id});
    }
    const token = req.headers['x-psr-session'] || /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization||'')?.[1];
    const id = typeof token==='string' && /^[a-f0-9]{48}$/.test(token) && Object.hasOwn(db.players,token) ? db.players[token] : null;
    if (!id) return send(401,{reason:'session-required'});
    expire();
    if (req.method==='GET' && pathname==='/champion') return send(200,champion(id));
    if (req.method==='GET' && pathname==='/rating') return send(200,{rating:db.ratings?.[id]??1500});
    if (req.method==='POST' && pathname==='/invites') {
      const mode = url.searchParams.get('mode') || 'equal';
      if (!['equal','champion'].includes(mode)) return send(400,{reason:'mode'});
      if (!available(id)) return send(409,{reason:'match-active'});
      const code = randomBytes(12).toString('hex');
      commit({invites:{...db.invites,[code]:{owner:id,mode}}});
      return send(201,{code});
    }
    const invitation = /^\/invites\/([a-f0-9]{24})$/.exec(pathname);
    if (req.method==='POST' && invitation) {
      const code = invitation[1],entry = db.invites[code],owner = entry?.owner;
      if (!owner || owner===id || !available(owner) || !available(id)) return send(409,{reason:'invite-unavailable'});
      const m = start(owner,id,entry.mode),invites = {...db.invites};
      delete invites[code];
      putMatch(m,{invites,waiting:[owner,id].includes(db.waiting)?null:db.waiting});
      return send(201,view(m,id));
    }
    if (req.method==='POST' && pathname==='/queue') {
      if (!available(id)) return send(409,{reason:'match-active'});
      if (db.waiting && db.waiting!==id && available(db.waiting)) {
        const m = start(db.waiting,id,'equal',true);
        putMatch(m,{waiting:null});
        return send(201,view(m,id));
      }
      commit({waiting:id});
      return send(202,{waiting:true});
    }
    if (req.method==='DELETE' && pathname==='/queue') {
      if (db.waiting===id) commit({waiting:null});
      return send(200,{waiting:false});
    }
    if (req.method==='GET' && pathname==='/matches') {
      return send(200,Object.values(db.matches).filter(m=>Object.values(m.players).includes(id)).map(m=>view(m,id)));
    }
    const parts = /^\/matches\/([a-z0-9-]+)(?:\/(commands|resign))?$/.exec(pathname);
    const m = parts && db.matches[parts[1]];
    if (!m || !Object.values(m.players).includes(id)) return send(404,{reason:'match-not-found'});
    const [,matchId,operation] = parts;
    if (req.method==='GET' && !operation) return send(200,view(m,id));
    if (req.method!=='POST') return send(405,{reason:'method'});
    if (operation==='resign') {
      if (!m.state.result) {
        const winner = m.players.left===id?'right':'left';
        putMatch({...m,state:{...m.state,revision:m.state.revision+1,result:{winner,reason:'resign'}}});
      }
      return send(200,view(db.matches[matchId],id));
    }
    if (operation!=='commands') return send(404,{reason:'route'});
    let raw = '',bytes = 0;
    req.setEncoding('utf8');
    for await (const chunk of req) {
      bytes += Buffer.byteLength(chunk);
      if (bytes > MAX_BYTES) {
        req.resume();
        return send(413,{reason:'command-too-large'});
      }
      raw += chunk;
    }
    // Read the current revision after the request body arrives.
    expire();
    const outcome = protocol.apply(db.matches[matchId],id,raw,now());
    if (!outcome.ok) return send(409,{reason:outcome.reason});
    if (!outcome.duplicate) putMatch(outcome.record);
    return send(200,{duplicate:outcome.duplicate,committedRevision:outcome.committedRevision,view:view(outcome.record,id)});
  }
  const server = http.createServer((req,res)=>handle(req,res).catch(error=>{
    console.error('Arena request failed:',error.message);
    if (!res.headersSent) res.writeHead(500,{'content-type':'application/json'});
    res.end('{"reason":"server-error"}');
  }));
  // Trusted server time is applied on every authorized request and while idle.
  const timer = setInterval(()=>{
    try { expire(); } catch (error) { console.error('Arena timer could not save:',error.message); }
  },1000);
  timer.unref();
  server.on('close',()=>clearInterval(timer));
  return server;
}

if (require.main===module) createArenaServer({snapshotFile:process.env.PSR_TEST_ARENA_SNAPSHOT,externalOrigin:process.env.PSR_TEST_ARENA_ORIGIN})
  .listen(Number(process.env.PSR_TEST_ARENA_PORT||8091),'127.0.0.1');
module.exports = {createArenaServer};
