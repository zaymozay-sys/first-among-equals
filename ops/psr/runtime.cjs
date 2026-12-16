'use strict';
const http=require('node:http');
const fs=require('node:fs');
const {Pool}=require('pg');
const login=require('./accounts/login.cjs');
const mail=require('./accounts/mail.cjs');
const api=require('./accounts/api.cjs');

async function build(key,transport,id='psr',{tacticalQA=false}={}){
  if(tacticalQA&&(id!=='psr'||process.env.WIP_TEST_DATABASE!=='disposable'))throw Error('Disposable PSR QA only');
  if(!['psr','hm'].includes(id))throw Error('game');
  function pool(user){
    const db=new Pool({user,database:user,host:'/var/run/postgresql',max:4,
      connectionTimeoutMillis:4000,statement_timeout:8000});
    db.on('error',()=>console.error('PostgreSQL connection interrupted'));
    return db;
  }
  const auth=pool('wip_auth'), game=pool('wip_'+id);
  const close=()=>Promise.all([auth.end(),game.end()]);
  try{
    await auth.query('SELECT id FROM identity_v1.accounts LIMIT 0');
    await game.query('SELECT revision FROM cloud_v1.saves LIMIT 0');
    const sessions=login(auth,key,mail(transport));
    const base=await api(game,id,sessions);
    const store=id==='psr'?await require('./arena-store.cjs').createArenaStore(game):null;
    const session=tacticalQA?require('./tools/faction-account-session.cjs').createTacticalSession:undefined;
    const handler=id==='psr'?require('./arena.cjs')(base,sessions.identify,undefined,undefined,session,store,tacticalQA):base;
    const server=http.createServer({requestTimeout:20000,headersTimeout:10000},handler);
    server.once('close',close);
    return server;
  }catch(error){await close();throw error}
}
module.exports=build;
async function main(){
  const read=name=>fs.readFileSync(process.env.CREDENTIALS_DIRECTORY+'/'+name,'utf8').trim();
  const key=read('key'),pass=read('smtp');
  if(!/^[a-f0-9]{64}$/.test(key)||!pass)throw Error('credentials');
  const transport=require('nodemailer').createTransport({
    host:'smtp.timeweb.ru',port:465,secure:true,auth:{user:'noreply@wipgame.ru',pass},
    connectionTimeout:8000,greetingTimeout:8000,socketTimeout:15000,
    disableFileAccess:true,disableUrlAccess:true
  });
  await transport.verify();
  const id=process.env.WIP_GAME||'psr';
  const server=await build(Buffer.from(key,'hex'),transport,id);
  server.listen(id==='hm'?18142:18141,'127.0.0.1');
  process.once('SIGTERM',()=>server.close());
}
if(require.main===module)main().catch(()=>{console.error('WIP startup failed: check credentials, SMTP and database access');process.exitCode=1});
