'use strict';
// Local-only QA workbench; never mount on public server.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createDevelopmentRules}=require('../src/development-rules.cjs');
const {createBattleRules}=require('./faction-pvp-experiment.cjs');
const factions=['human','dwarf','elf','lizard'];
const tactical={vowReduce:.6,vowCap:.2,vowCounterMult:2,vowCounterCap:.30,vowMulti:true,runePower:1,runeCap:.35,runeResonance:4,windHaste:true};
function createWorkbench(){
 let state=null,rules=null;
 const view=()=>({state,options:rules.options(state,state.turn),moves:rules.legalMoves(state)});
 function reset({left='human',right='lizard',level=51,seed=351216,hmVenom=false}={}){
  if(!factions.includes(left)||!factions.includes(right)||!Number.isInteger(level)||level<1||level>100||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('invalid setup');
  const d=createDevelopmentRules({pvpRulesFactory:o=>createBattleRules({...o,ruleId:'faction-experiment-browser',timerEnabled:false,penaltiesEnabled:false,tidePolicy:'both',tactical:{...tactical,hmVenom:hmVenom===true}})});
  rules=d.pvp;
  const hero=faction=>{const h=d.hero({level,faction});h.charge=15;h.bag={};return h;};
  state=rules.createBattle({left:hero(left),right:hero(right),seed,first:'left'});return view();
 }
 reset();
 return http.createServer(async(req,res)=>{
  const json=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));};
  try{
   if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(fs.readFileSync(path.join(__dirname,'faction-browser.html')));}
   if(req.method==='GET'&&req.url==='/state')return json(200,view());
   if(req.method!=='POST'||!['/reset','/action'].includes(req.url))return json(404,{error:'not-found'});
   let raw='';for await(const b of req){raw+=b;if(raw.length>8192)return json(413,{error:'too-large'});}
   const data=JSON.parse(raw);
   if(req.url==='/reset')return json(200,reset(data));
   const {kind,side,revision}=data;
   const base={side,revision};
   let out;
   if(kind==='swap')out=rules.swap(state,{...base,a:data.a,b:data.b});
   else if(kind==='faction')out=rules.factionAbility(state,{...base,cell:data.cell,dir:data.dir,cells:data.cells});
   else if(kind==='cast')out=rules.cast(state,{...base,spell:data.spell,cell:data.cell,from:data.from,to:data.to});
   else return json(400,{error:'unknown-action'});
   if(out.ok)state=out.state;
   return json(200,{...view(),ok:out.ok,reason:out.reason,events:out.events});
  }catch(e){return json(400,{error:String(e.message||e)});}
 });
}
module.exports={createWorkbench};
if(require.main===module){const s=createWorkbench();s.listen(4179,'127.0.0.1',()=>console.log('QA workbench: http://127.0.0.1:4179'));}
