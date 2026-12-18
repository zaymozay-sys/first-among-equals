'use strict';
// Standalone staging entry point. Never import from the public runtime.
const http=require('node:http'),fs=require('node:fs'),{Pool}=require('pg');
const login=require('./accounts/login.cjs'),mail=require('./accounts/mail.cjs'),api=require('./accounts/api.cjs');
const {createArenaStore}=require('./arena-store.cjs'),{createTacticalSession}=require('./tools/faction-account-session.cjs');
const ORIGIN='https://qa.wiparena.ru',DB='wip_psr_stage',ROLE='wip_psr_stage';
function allowedEmails(raw){
 const list=String(raw).split(/\r?\n/).map(s=>s.trim().toLowerCase()).filter(Boolean);
 if(list.length<2||list.length>10||new Set(list).size!==list.length||list.some(x=>! /^[a-z0-9._%+-]{1,64}@[a-z0-9.-]+\.[a-z]{2,63}$/.test(x)))throw Error('staging allowlist');
 return new Set(list);
}
async function buildStage(key,transport,rawAllowlist){
 if(process.env.WIP_TACTICAL_STAGE!=='isolated'||process.env.WIP_TEST_DATABASE)throw Error('isolated staging only');
 const allowed=allowedEmails(rawAllowlist);
 const db=new Pool({user:ROLE,database:DB,host:'/var/run/postgresql',max:4,connectionTimeoutMillis:4000,statement_timeout:8000});
 db.on('error',()=>console.error('Staging database interrupted'));
 try{
  const {rows:[actual]}=await db.query('SELECT current_database() AS db,current_user AS role');
  if(actual.db!==DB||actual.role!==ROLE)throw Error('staging database mismatch');
  await db.query('SELECT id FROM identity_v1.accounts LIMIT 0');
  await db.query('SELECT revision FROM cloud_v1.saves LIMIT 0');
  const real=login(db,key,mail(transport));
  const sessions={...real,request:async(address,game)=>{if(game!=='psr'||typeof address!=='string'||!allowed.has(address.trim().toLowerCase()))throw Error('unauthorized');return real.request(address,game);},
   identify:async(token,game)=>{const account=await real.identify(token,game);if(!account)return null;
    const {rows:[r]}=await db.query('SELECT email FROM identity_v1.accounts WHERE id=$1',[account]);return r&&allowed.has(r.email.toLowerCase())?account:null;}};
  const base=await api(db,'psr',sessions);
  const store=await createArenaStore(db);
  const handler=require('./arena.cjs')(base,sessions.identify,undefined,undefined,createTacticalSession,store,true,ORIGIN);
  const server=http.createServer({requestTimeout:20000,headersTimeout:10000},handler);
  server.once('close',()=>db.end());return server;
 }catch(e){await db.end();throw e;}
}
async function main(){
 const dir=process.env.CREDENTIALS_DIRECTORY;if(!dir)throw Error('credentials');
 const read=n=>fs.readFileSync(dir+'/'+n,'utf8').trim(),key=read('key'),pass=read('smtp');
 if(!/^[a-f0-9]{64}$/.test(key)||!pass)throw Error('credentials');
 const transport=require('nodemailer').createTransport({host:'smtp.timeweb.ru',port:465,secure:true,auth:{user:'noreply@wipgame.ru',pass},connectionTimeout:8000,greetingTimeout:8000,socketTimeout:15000,disableFileAccess:true,disableUrlAccess:true});
 await transport.verify();
 const server=await buildStage(Buffer.from(key,'hex'),transport,read('allowlist'));
 server.listen(18143,'127.0.0.1');process.once('SIGTERM',()=>server.close());
}
module.exports={buildStage,allowedEmails};
if(require.main===module)main().catch(()=>{console.error('Staging startup failed; check isolated DB, SMTP and credentials');process.exitCode=1;});
