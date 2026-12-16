'use strict';
const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const build=require('./runtime.cjs');
async function test(){
  if(process.env.WIP_TEST_DATABASE!=='disposable')throw Error('CI only');
  const id=process.argv[2],hm=id==='hm';
  assert.ok(['hm','psr'].includes(id));
  const origin=hm?'https://wipgame.ru':'https://wiparena.ru';
  const profile=hm?{coins:10,items:[],loadout:{},xp:10}:{version:1,id:'demo',name:'Hero',faction:'elf',gender:'m',wins:0,xp:10};
  let code;
  const email=randomUUID()+'@example.invalid';
  const server=await build(randomBytes(32),{async sendMail(message){
    assert.equal(message.to.address,email);
    assert.equal(message.from.address,'noreply@wipgame.ru');
    assert.ok(message.text.includes(origin.slice(8)));
    assert.ok(message.subject.includes(hm?'Хрупкий мир':'Первый среди равных'));
    code=message.text.match(/^\d{6}$/m)[0];
    return {accepted:[email]};
  }},id);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    async function call(route,status,cookie='',data){
      const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/'+route,{
        method:data?(route==='save'?'PUT':'POST'):'GET',body:JSON.stringify(data),
        headers:{origin,cookie,'Content-Type':'application/json'}});
      assert.equal(r.status,status,route);
      if(route==='verify'&&status===200)return r.headers.get('set-cookie').split(';')[0];
      return r.json();
    }
    async function signIn(){
      const {challenge}=await call('request',202,'',{email});
      const session=await call('verify',200,'',{challenge,code});
      await call('verify',400,'',{challenge,code});
      return session;
    }
    const desktop=await signIn();
    const {account}=await call('save',200,desktop);
    await call('save',200,desktop,{account,expected:0,profile});
    const db=new (require('pg').Client)({host:'/var/run/postgresql',user:'wip_auth',database:'wip_auth'});
    await db.connect();
    try{await db.query("UPDATE identity_v1.challenges SET created_at=now()-interval '2 minutes' WHERE email=$1",[email])}
    finally{await db.end()}
    const phone=await signIn();
    assert.notEqual(phone,desktop);
    assert.equal((await call('save',200,phone)).save.profile.xp,10);
    await call('save',409,phone,{account,expected:0,profile:{...profile,xp:1}});
    await call('revoke',200,desktop,{account,target:'others'});
    await call('save',401,phone);
    await call('save',200,desktop);
    console.log(id,'PostgreSQL: two sessions, save, conflict, logout OK');
  }finally{server.close()}
}
test().catch(e=>{console.error(e.message);process.exitCode=1});
