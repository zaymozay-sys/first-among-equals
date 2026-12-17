'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
(async()=>{
 const js=fs.readFileSync(process.argv[2],'utf8'),lines=js.split('\n');
 const i=lines.findIndex(x=>x.includes('const stageArenaFetch=window.fetch.bind(window);'));
 assert.ok(i>=0);assert.equal(lines.filter(x=>x.includes('const stageArenaFetch=')).length,1);
 const guard=lines.slice(i,i+2).join('\n');
 assert.ok(js.indexOf(guard)<js.indexOf('window.openFriendRoom=function'));
 for(const origin of ['https://qa.wiparena.ru','https://wiparena.ru','https://wipgame.ru','https://other.test']){
  const calls=[],window={fetch:async(...args)=>{calls.push(args);return {status:200}}};
  vm.runInNewContext(guard,{window,location:{origin}});
  const request={method:'POST',body:JSON.stringify({action:'status'})};
  if(origin==='https://qa.wiparena.ru')assert.equal((await window.fetch('/api/v1/arena',request)).status,200);
  else await assert.rejects(window.fetch('/api/v1/arena',request));
  for(const [url,opts] of [['/api/v1/arena',{method:'GET'}],['/api/v1/save',request],['https://other.test/api/v1/arena',request],['/api/v1/arena?x=1',request]])await assert.rejects(window.fetch(url,opts));
  assert.equal(calls.length,origin==='https://qa.wiparena.ru'?1:0);
 }
 console.log('PSR_STAGE_CLIENT_NETWORK_QA '+JSON.stringify({stageArenaPost:true,otherOriginsDenied:true,otherPathsDenied:true,legacyGuardPreserved:true}));
})().catch(e=>{console.error(e);process.exitCode=1;});
