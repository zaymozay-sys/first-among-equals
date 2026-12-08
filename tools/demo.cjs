'use strict';
// Reproducible headless demo, not a released user interface.
const {createSession}=require('../src/session.cjs');
const mode=process.argv[2]||'pve',seed=Number(process.argv[3]||1);
const session=createSession({mode,seed,monsterId:process.argv[4]||'goblin',monsterLevel:Number(process.argv[5]||1)});
for(let n=0;n<300&&!session.view().result;n++){
  const r=session.autoStep();if(!r.ok)throw Error(r.reason);
}
const v=session.view();console.log(JSON.stringify({mode,seed,revision:v.revision,result:v.result,hp:[v.fighters.left.hp,v.fighters.right.hp]},null,2));
