'use strict';
// Local development server, not an authenticated production service.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createDevelopmentRules}=require('./development-rules.cjs'),{createSession}=require('./session.cjs');
const manifest=require('../dev/bestiary-source.json'),assets=require('../dev/ui-assets.json');
const root=path.join(__dirname,'../public');
const allowed=new Set(Object.keys(assets.files));
const factionNames={human:'Люди',dwarf:'Гномы',elf:'Эльфы',lizard:'Ящеры'};
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
function createLocalServer(){
 const D=createDevelopmentRules(),sessions=new Map();
 const catalog=D.bestiary.list().map(m=>({...m,portraitUrl:m.portrait&&fs.existsSync(path.join(root,m.portrait.path))?'/'+m.portrait.path:null}));
 function respond(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
 function sendFile(res,p,mime){fs.readFile(path.join(root,p),(err,buf)=>{if(err)return respond(res,404,{error:'not-found'});res.writeHead(200,{'Content-Type':mime,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});res.end(buf);});}
 async function body(req){if(!String(req.headers['content-type']).startsWith('application/json'))throw Error('invalid-content-type');let size=0,chunks=[];for await(const c of req){size+=c.length;if(size>4096)throw Error('body-too-large');chunks.push(c);}const b=JSON.parse(Buffer.concat(chunks).toString());if(!plain(b))throw Error('invalid-body');return b;}
 function fullView(s){return s.view('left');}
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  try{
   const host=req.headers.host||'';
   if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host))return respond(res,403,{error:'local-only'});
   if(req.method==='POST'&&req.headers.origin&&req.headers.origin!=='http://'+host)return respond(res,403,{error:'wrong-origin'});
   const u=new URL(req.url,'http://'+host),p=u.pathname;
   if(req.method==='GET'){
    if(p==='/')return sendFile(res,'index.html','text/html; charset=utf-8');
    if(p==='/app.js')return sendFile(res,'app.js','text/javascript; charset=utf-8');
    if(p==='/style.css'||p==='/shared/board-surface.css')return sendFile(res,p.slice(1),'text/css; charset=utf-8');
    if(['/shared/board-surface.js','/shared/sound.js','/shared/engine.js','/shared/board-playback.js'].includes(p))return sendFile(res,p.slice(1),'text/javascript; charset=utf-8');
    if(allowed.has(p.slice(1)))return sendFile(res,p.slice(1),'image/webp');
    if(p==='/api/catalog')return respond(res,200,{species:catalog,factions:factionNames,prototype:true});
    if(p==='/api/preview'){
     const id=u.searchParams.get('id'),level=Number(u.searchParams.get('level')),swarm=Number(u.searchParams.get('swarm')||1);
     const preview=D.bestiary.preview(id,level,swarm),species=catalog.find(m=>m.id===id);
     return respond(res,200,{...preview,portraitUrl:species.portraitUrl});
    }
    if(p==='/api/battle'){const s=sessions.get(u.searchParams.get('session'));return s?respond(res,200,{view:fullView(s)}):respond(res,404,{error:'session-not-found'});}
   }
   if(req.method==='POST'&&p==='/api/start'){
    const b=await body(req);
    if(!Object.keys(b).every(k=>['faction','heroLevel','monsterId','monsterLevel'].includes(k))||!Object.hasOwn(factionNames,b.faction)||!int(b.heroLevel,1,100)||!int(b.monsterLevel,1,100)||typeof b.monsterId!=='string'||!catalog.some(m=>m.id===b.monsterId))return respond(res,400,{error:'invalid-selection'});
    const seed=crypto.randomBytes(4).readUInt32LE(),s=createSession({mode:'pve',seed,level:b.heroLevel,faction:b.faction,monsterId:b.monsterId,monsterLevel:b.monsterLevel});
    const id=crypto.randomUUID();if(sessions.size>=32)sessions.delete(sessions.keys().next().value);sessions.set(id,s);
    return respond(res,200,{session:id,view:fullView(s)});
   }
   if(req.method==='POST'&&(p==='/api/action'||p==='/api/enemy')){
    const b=await body(req),s=sessions.get(b.session);if(!s)return respond(res,404,{error:'session-not-found'});
    const v=fullView(s);if(b.revision!==v.revision)return respond(res,409,{error:'stale-revision',view:v});
    if(v.result)return respond(res,409,{error:'battle-ended',view:v});
    let r;
    if(p==='/api/enemy'){
     if(!Object.keys(b).every(k=>['session','revision'].includes(k)))return respond(res,400,{error:'invalid-command'});
     if(v.turn!=='right')return respond(res,409,{error:'wrong-turn',view:v});
     r=s.autoStep();
    }else{
     if(v.turn!=='left')return respond(res,409,{error:'wrong-turn',view:v});
     if(!['swap','cast','faction','item'].includes(b.kind)||!plain(b.payload)||!Object.keys(b).every(k=>['session','revision','kind','payload'].includes(k)))return respond(res,400,{error:'invalid-command'});
     r=s.command(b.kind,b.payload);
    }
    return respond(res,r.ok?200:409,{ok:r.ok,error:r.reason,view:fullView(s),playback:r.playback||[]});
   }
   return respond(res,404,{error:'not-found'});
  }catch(e){return respond(res,400,{error:e instanceof RangeError?'invalid-selection':'invalid-request'});}
 });
 return server;
}
if(require.main===module){
 const port=Number(process.env.PORT||8080);
 if(!int(port,1,65535))throw Error('Invalid port');
 createLocalServer().listen(port,'127.0.0.1',()=>console.log('PSR local prototype: http://127.0.0.1:'+port));
}
module.exports=Object.freeze({createLocalServer});
