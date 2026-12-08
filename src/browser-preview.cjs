'use strict';
// Untrusted offline demonstration. Never export rewards or progress to a real account.
const {createDevelopmentRules}=require('./development-rules.cjs');
const {createSession}=require('./session.cjs');
const D=createDevelopmentRules();
const factions={human:'Люди',dwarf:'Гномы',elf:'Эльфы',lizard:'Ящеры'};
const species=D.bestiary.list().map(m=>({...m,portraitUrl:m.portrait?m.portrait.path:null}));
let session=null,id=null;
const ok=data=>({ok:true,...data}),fail=(error,view)=>({ok:false,error,...(view?{view}:{})});
const int=n=>Number.isInteger(n)&&n>=1&&n<=100;
async function api(url,body){
 try{
  const u=new URL(url,'https://offline.invalid'),p=u.pathname;
  if(!body&&p==='/api/catalog')return ok({species,factions,prototype:true});
  if(!body&&p==='/api/preview'){
   const id=u.searchParams.get('id'),level=Number(u.searchParams.get('level')),m=D.bestiary.preview(id,level);
   return ok({...m,portraitUrl:species.find(s=>s.id===id).portraitUrl});
  }
  if(body&&p==='/api/start'){
   if(!Object.hasOwn(factions,body.faction)||!int(body.heroLevel)||!int(body.monsterLevel)||!species.some(s=>s.id===body.monsterId))return fail('invalid-selection');
   const seed=crypto.getRandomValues(new Uint32Array(1))[0];
   session=createSession({mode:'pve',seed,level:body.heroLevel,faction:body.faction,monsterId:body.monsterId,monsterLevel:body.monsterLevel});id='offline-'+seed;
   return ok({session:id,view:session.view('left')});
  }
  if(body&&(p==='/api/action'||p==='/api/enemy')){
   if(!session||body.session!==id)return fail('session-not-found');
   const v=session.view('left');
   if(v.revision!==body.revision)return fail('stale-revision',v);
   if(v.result)return fail('battle-ended',v);
   if(v.turn!==(p==='/api/enemy'?'right':'left'))return fail('wrong-turn',v);
   if(p==='/api/action'&&!['swap','cast','faction','item'].includes(body.kind))return fail('invalid-command',v);
   const r=p==='/api/enemy'?session.autoStep():session.command(body.kind,body.payload);
   return {ok:r.ok,error:r.reason,view:session.view('left'),animation:r.animation||[]};
  }
  return fail('not-found');
 }catch(e){return fail(e instanceof RangeError?'invalid-selection':'invalid-request');}
}
globalThis.PSRPreview=Object.freeze({api});
