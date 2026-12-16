'use strict';
// Separate, loopback-only network harness; no production account or database.
const http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const {createDevelopmentRules}=require('../src/development-rules.cjs');
const {createBattleRules}=require('./faction-pvp-experiment.cjs');
const {createProtocol,MAX_BYTES}=require('./faction-network-protocol.cjs');
const {openStore,hash}=require('./faction-network-store.cjs');
const config={vowReduce:.6,vowCap:.2,vowCounterMult:2,vowCounterCap:.30,vowMulti:true,runePower:1,runeCap:.35,runeResonance:4,windHaste:true};
function createHarness({left='human',right='dwarf',level=51,seed=381216,hmVenom=false,storePath=null}={}){
 const store=storePath?openStore(storePath):null,saved=store?.load();
 const settings={left,right,level,seed,hmVenom};
 if(saved&&JSON.stringify(saved.settings)!==JSON.stringify(settings))throw Error('snapshot rules/settings mismatch');
 const d=createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,ruleId:'faction-experiment-network-v2',timerEnabled:false,penaltiesEnabled:false,tidePolicy:'both',tactical:{...config,hmVenom}})});
 const rules=d.pvp,protocol=createProtocol(rules),matchId=saved?saved.record.matchId:'qa-'+crypto.randomBytes(12).toString('hex');
 const tokens=saved?null:{left:crypto.randomBytes(24).toString('hex'),right:crypto.randomBytes(24).toString('hex')};
 const auth=saved?saved.auth:Object.fromEntries(Object.entries(tokens).map(([k,v])=>[k,hash(v)]));
 const hero=faction=>{const h=d.hero({level,faction});h.charge=15;return h;};
 let record=saved?saved.record:protocol.createMatch({matchId,leftId:'left',rightId:'right',state:rules.createBattle({left:hero(left),right:hero(right),seed,first:'left'})});
 if(record.state?.ruleId!==rules.ruleId||record.players?.left!=='left'||record.players?.right!=='right'||!Number.isSafeInteger(record.state.revision)||record.state.revision<0||!Array.isArray(record.receipts)||record.receipts.length>256)throw Error('invalid persisted match');
 const persist=next=>store?.save({schema:1,settings,auth,record:next});
 if(!saved)persist(record);
 let storageFault=false;
 const actor=req=>{
  const raw=req.headers.authorization;
  if(typeof raw!=='string'||!/^Bearer [a-f0-9]{48}$/.test(raw))return null;
  const digest=Buffer.from(hash(raw.slice(7)),'hex');
  return ['left','right'].find(side=>crypto.timingSafeEqual(digest,Buffer.from(auth[side],'hex')));
 };
 const clientView=side=>({state:protocol.view(record,side),options:record.state.turn===side&&!record.state.result?rules.options(record.state,side):{chargeNeed:15,factionReady:false,spells:[]},moves:record.state.turn===side?rules.legalMoves(record.state):[]});
 const server=http.createServer(async(req,res)=>{
  const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
  try{
   if(req.method==='GET'&&req.url==='/play'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});return res.end(fs.readFileSync(path.join(__dirname,'faction-network-browser.html')));}
   const side=actor(req);if(!side)return json(401,{ok:false,reason:'not-participant'});
   if(storageFault)return json(503,{ok:false,reason:'storage-restart-required'});
   if(req.method==='GET'&&req.url==='/client')return json(200,clientView(side));
   if(req.method==='GET'&&req.url==='/state')return json(200,protocol.view(record,side));
   if(req.method!=='POST'||req.url!=='/action')return json(404,{ok:false,reason:'not-found'});
   let size=0;const chunks=[];for await(const b of req){size+=b.length;if(size>MAX_BYTES)return json(413,{ok:false,reason:'too-large'});chunks.push(b);}
   // No await between validating the current revision and replacing it.
   const result=protocol.apply(record,side,Buffer.concat(chunks).toString('utf8'));
   if(!result.ok)return json(409,{ok:false,reason:result.reason,view:protocol.view(record,side)});
   if(!result.duplicate){
    try{persist(result.record);}catch(e){if(e.commitUncertain)storageFault=true;return json(503,{ok:false,reason:'storage-unavailable'});}
    record=result.record;
   }
   return json(200,{ok:true,duplicate:result.duplicate,committedRevision:result.committedRevision,view:result.view,client:clientView(side)});
  }catch(e){return json(400,{ok:false,reason:'invalid-action'});}
 });
 return {server,tokens,matchId,rules,protocol,inspect:()=>JSON.parse(JSON.stringify(record))};
}
module.exports={createHarness};
