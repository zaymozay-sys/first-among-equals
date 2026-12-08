'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createLocalServer}=require('../src/local-web.cjs'),Engine=require('../vendor/game-core/src/engine.cjs');
const manifest=require('../dev/ui-assets.json');
for(const [p,sha] of Object.entries(manifest.files)){const b=fs.readFileSync(path.join(__dirname,'../public',p));assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,p);}
async function main(){
 const srv=createLocalServer();await new Promise(r=>srv.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+srv.address().port;
 const get=async(p,opts)=>{const r=await fetch(url+p,opts);return {status:r.status,body:await r.json()};};
 const post=(p,b,headers={})=>get(p,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(b)});
 try{
  for(const p of ['/','/style.css','/app.js','/shared/board-surface.js','/shared/board-surface.css','/shared/sound.js']){const r=await fetch(url+p);assert.equal(r.status,200);assert.ok((await r.text()).length>100);}
  for(const p of Object.keys(manifest.files)){const r=await fetch(url+'/'+p);assert.equal(r.status,200);const b=Buffer.from(await r.arrayBuffer());assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),manifest.files[p]);}
  const c=await get('/api/catalog');assert.equal(c.status,200);assert.equal(c.body.species.length,89);assert.equal(c.body.species.filter(s=>s.portraitUrl).length,89);assert.equal(Object.keys(manifest.files).length,127);
  const a=await get('/api/preview?id=rat&level=1'),b=await get('/api/preview?id=rat&level=100');assert.ok(b.body.baseHp>a.body.baseHp);assert.equal(b.body.level,100);
  assert.equal((await get('/api/preview?id=rat&level=101')).status,400);
  assert.equal((await get('/api/preview?id=__proto__&level=1')).status,400);
  assert.equal((await get('/vendor/game-core/src/rng.cjs')).status,404);
  const selection={faction:'human',heroLevel:10,monsterId:'rat',monsterLevel:1};
  assert.equal((await post('/api/start',{...selection,seed:1})).status,400);
  assert.equal((await post('/api/start',selection,{Origin:'https://example.com'})).status,403);
  const started=await post('/api/start',selection);assert.equal(started.status,200);let {session,view}=started.body;
  assert.equal(view.turn,'left');assert.equal(view.opponent.id,'rat');assert.equal(view.opponent.level,1);assert.ok(!Object.hasOwn(view,'rng'));assert.ok(!Object.hasOwn(view.fighters.right,'bag'));
  assert.equal((await post('/api/enemy',{session,revision:view.revision})).body.error,'wrong-turn');
  assert.equal((await post('/api/action',{session,revision:-1,kind:'swap',payload:{a:0,b:1}})).body.error,'stale-revision');
  let actions=0,enemy=0;
  for(let n=0;n<200&&!view.result;n++){
   if(view.turn==='left'){
    const m=Engine.legalMoves(view.board.typ.slice()).find(m=>view.lockCol===null||m.a%6!==view.lockCol&&m.b%6!==view.lockCol);assert.ok(m);
    const req={session,revision:view.revision,kind:'swap',payload:{a:m.a,b:m.b}},r=await post('/api/action',req);
    assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.view.revision,view.revision+1);
    assert.equal((await post('/api/action',req)).status,409);view=r.body.view;
   }else{
    assert.equal((await post('/api/action',{session,revision:view.revision,kind:'swap',payload:{a:0,b:1}})).body.error,'wrong-turn');
    const r=await post('/api/enemy',{session,revision:view.revision});assert.equal(r.status,200);view=r.body.view;enemy++;
   }
   actions++;
   assert.ok(!Object.hasOwn(view,'rng'));assert.ok(view.fighters.left.hp>=0&&view.fighters.right.hp>=0);
  }
  assert.ok(actions>0&&enemy>0);const again=await get('/api/battle?session='+session);assert.deepEqual(again.body.view,view);
  console.log('Local web: 89 catalogue entries, '+Object.keys(manifest.files).length+' original assets verified, '+actions+' HTTP battle actions ('+enemy+' enemy), '+(view.result?'finished':'bounded')+'; origin, revision and side checks passed.');
 }finally{await new Promise(r=>srv.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
