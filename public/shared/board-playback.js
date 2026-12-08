/* Shared event adapter for the original browser board surface.
 * Pure plan projection at the trusted host; playback only uses original surface operations.
 * Unknown board-changing events stop the plan rather than fabricate a cascade.
 */
function projectBoardPlayback(before,after,events,engine,payload={}){
 if(!before||!after||!Array.isArray(events)||before.typ.includes(null)||after.typ.includes(null))return [];
 const typ=before.typ.slice(),val=before.val.slice(),steps=[],types=['sapphire','ruby','emerald','onyx'];
 const swap=(a,b)=>{[typ[a],typ[b]]=[typ[b],typ[a]];[val[a],val[b]]=[val[b],val[a]];};
 const nonBoard=new Set(['hit','steal','extra','turn','poison','end','lock','lock-released','clone-hit','stun-skip','venom','sacrifice','spell-cancel']);
 const valid=i=>Number.isInteger(i)&&i>=0&&i<36;
 const clear=(cells,settle=true)=>{for(const i of cells){typ[i]=-1;val[i]=0;}if(settle){engine.gravity(typ,val);engine.shiftRight(typ,val);}};
 const same=(a,b)=>Math.floor(a/6)===Math.floor(b/6)||a%6===b%6;
 const near=(a,b)=>Math.abs(Math.floor(a/6)-Math.floor(b/6))<=1&&Math.abs(a%6-b%6)<=1;
 const transform=(cells,type,value,mode)=>{const changes=cells.map(i=>({i,type:type===null?typ[i]:type,value:value===null?val[i]:value===-1?val[i]+2:value}));steps.push({kind:'transform',changes,mode});for(const c of changes){typ[c.i]=c.type;val[c.i]=c.value;}};
 for(let index=0;index<events.length;index++){
  const e=events[index];
  if(steps.length>=64)break;
  if(e.kind==='swap'||e.kind==='invalid-swap'){
   if(!Number.isInteger(e.a)||!Number.isInteger(e.b)||e.a<0||e.a>=36||e.b<0||e.b>=36||typ[e.a]<0||typ[e.b]<0)break;
   steps.push({kind:e.kind,a:e.a,b:e.b});if(e.kind==='swap')swap(e.a,e.b);
  }else if(e.kind==='wave'){
   if(!Array.isArray(e.cells)||!e.cells.length||e.cells.some(c=>types[typ[c.index]]!==c.type||val[c.index]!==c.value))break;
   const cells=e.cells.map(c=>c.index);
   steps.push({kind:'wave',cells,step:e.step,bonus:e.maxBonus});
   for(const i of cells){typ[i]=-1;val[i]=0;}
   engine.gravity(typ,val);engine.shiftRight(typ,val);
  }else if(e.kind==='spell'){
   if(e.spell==='transmute'||e.spell==='temper'){
    const i=payload.cell;if(!valid(i)||typ[i]<0)break;
    const cells=typ.flatMap((t,j)=>t>=0&&near(i,j)&&(e.spell==='transmute'?t===typ[i]&&t!==3:same(i,j)&&val[j]<5)?[j]:[]);
    transform(cells,e.spell==='transmute'?3:null,e.spell==='temper'?-1:null,e.spell);
   }else if(e.spell==='lightning')steps.push({kind:'lightning'});
   else if(!['fire','square','pierce','heal','chaos','tide','strike','mirror','sacrifice','fury','divination'].includes(e.spell))break;
  }else if(e.kind==='area'||e.kind==='breath'){
   if(!Array.isArray(e.cells)||!e.cells.every(i=>valid(i)&&typ[i]>=0))break;
   const center=valid(payload.cell)?payload.cell:null;
   const cells=e.cells.map(i=>({i,dist:center===null?0:Math.abs(Math.floor(i/6)-Math.floor(center/6))+Math.abs(i%6-center%6)}));
   const settle=events[index+1]?.kind!=='end';
   steps.push({kind:'burn',cells,settle});clear(e.cells,settle);
  }else if(e.kind==='transform'){
   if(!Array.isArray(e.cells)||!e.cells.every(i=>valid(i)&&typ[i]>=0)||!Number.isInteger(e.type)||e.type<0||e.type>3||![1,3,5].includes(e.value))break;
   transform(e.cells,e.type,e.value,'transmute');
  }else if(e.kind==='tide'){
   if(![0,1,2].includes(e.from)||![0,1,2].includes(e.to))break;
   transform(typ.flatMap((t,i)=>t===e.from?[i]:[]),e.to,null,'transmute');
  }else if(e.kind==='heal'){
   const cells=typ.flatMap((t,i)=>t===2&&val[i]>1?[i]:[]);
   steps.push({kind:'heal',side:e.side,changes:cells.map(i=>({i,value:val[i]-2}))});for(const i of cells)val[i]-=2;
  }else if(e.kind==='prank'){
   if(!valid(e.a)||!valid(e.b)||typ[e.a]<0||typ[e.b]<0)break;
   steps.push({kind:'swap',a:e.a,b:e.b});swap(e.a,e.b);
  }else if(e.kind==='chaos'){
   if(!Array.isArray(e.cells)||!Array.isArray(e.from)||e.cells.length!==e.from.length||new Set(e.cells).size!==e.cells.length||new Set(e.from).size!==e.from.length||!e.cells.every(i=>valid(i)&&typ[i]>=0&&e.from.includes(i)))break;
   const ts=typ.slice(),vs=val.slice();
   steps.push({kind:'chaos',cells:e.cells.slice(),from:e.from.slice()});
   e.cells.forEach((i,n)=>{typ[i]=ts[e.from[n]];val[i]=vs[e.from[n]];});
  }else if(e.kind==='refill'){
   // Intermediate board comes from trusted opt-in event, never from a guessed RNG.
   const board=e.board||(!events.slice(index+1).some(x=>!nonBoard.has(x.kind))?after:null);
   if(!board||!Array.isArray(board.typ)||!Array.isArray(board.val)||board.typ.length!==36||board.val.length!==36||!board.typ.every((t,i)=>Number.isInteger(t)&&t>=0&&t<=3&&[1,3,5].includes(board.val[i])))break;
   steps.push({kind:'refill',board:{typ:board.typ.slice(),val:board.val.slice()}});
   for(let i=0;i<36;i++){typ[i]=board.typ[i];val[i]=board.val[i];}
  
  }else if(e.kind==='faction'||e.kind==='monster-ability'){
   if(e.kind==='monster-ability'&&!['prank','lock','veil','breath','stun','toxin','ward','howl','steal'].includes(e.ability))break;
  }else if(!nonBoard.has(e.kind))break;
 }
 return steps;
}
async function playBoardSteps({surface,grid,steps,timing,sleep,sound,alive=()=>true,onPhase=()=>{},onWave=()=>{},onHeal=()=>{},onRefill=()=>{}}){
 const pos=i=>({r:Math.floor(i/6),c:i%6}),types=['sapphire','ruby','emerald','onyx'];
 for(const e of steps){
  if(!alive())return false;
  if(e.kind==='swap'||e.kind==='invalid-swap'){
   const a=pos(e.a),b=pos(e.b);
   if(!grid()[a.r][a.c]||!grid()[b.r][b.c])return false;
   onPhase('swap');surface.swapCells(a,b);surface.placeTile(a);surface.placeTile(b);await sleep(timing.swap);
   if(!alive())return false;
   if(e.kind==='invalid-swap'){onPhase('return');sound.bad();surface.swapCells(a,b);surface.placeTile(a);surface.placeTile(b);await sleep(timing.swap);}
  }else if(e.kind==='wave'){
   const bon=Array(36).fill(0);for(const i of e.cells){const p=pos(i),t=grid()[p.r][p.c];if(!t)return false;bon[i]=1;}
   onPhase('clear');for(const i of e.cells){const p=pos(i);grid()[p.r][p.c].el.classList.add('pop');}
   sound.match(e.cells.length,e.bonus,e.step);onWave(e);
   await sleep(timing.clear);if(!alive())return false;
   surface.removeWave(bon);onPhase('settle');await surface.settle();
  }else if(e.kind==='burn'){
   onPhase('burn');sound.fire();const bon=Array(36).fill(0);let max=0;
   for(const {i,dist} of e.cells){const {r,c}=pos(i),t=grid()[r][c];if(!t)return false;surface.markBurn(t,dist);bon[i]=1;max=Math.max(max,dist);}
   await sleep(timing.burn+max*70);if(!alive())return false;surface.removeWave(bon);if(e.settle)await surface.settle();
  }else if(e.kind==='transform'){
   onPhase('morph');if(e.mode==='temper')sound.heal();else sound.transmute();
   for(const {i} of e.changes){const {r,c}=pos(i),t=grid()[r][c];if(!t)return false;t.el.classList.add('morph');}
   await sleep(e.mode==='temper'?500:600);if(!alive())return false;
   for(const {i,type,value} of e.changes){const {r,c}=pos(i),t=grid()[r][c];if(t.ti===type){surface.setTileValue(t,value);t.el.classList.remove('morph');t.el.classList.add('arrive');}else{t.el.remove();grid()[r][c]=surface.createTile({type:types[type],ti:type,value},r,c);grid()[r][c].el.classList.add('arrive');}}
   await sleep(e.mode==='temper'?300:350);
  }else if(e.kind==='heal'){
   onPhase('heal');sound.heal();for(const {i,value} of e.changes){const {r,c}=pos(i),t=grid()[r][c];if(t)surface.setTileValue(t,value);}onHeal(e.side);await sleep(1000);
  }else if(e.kind==='lightning'){onPhase('lightning');sound.lightning();}
  else if(e.kind==='chaos'){
   onPhase('chaos');sound.chaos();const tiles=e.from.map(i=>{const {r,c}=pos(i);return grid()[r][c];});if(tiles.some(t=>!t))return false;
   e.cells.forEach((i,n)=>{const {r,c}=pos(i),t=tiles[n];grid()[r][c]=t;surface.setPos(t,r,c);t.el.classList.add('chaos');});
   await sleep(650);if(!alive())return false;for(const t of tiles)t.el.classList.remove('chaos');
  }else if(e.kind==='refill'){
   onPhase('refill');onRefill(true);const old=grid().flat().filter(Boolean);for(const t of old)t.el.classList.add('dissolve');
   await sleep(timing.clear+(old.length?80:0));if(!alive())return false;
   for(const t of old)t.el.remove();const filled=[];
   for(let i=0;i<36;i++){const {r,c}=pos(i),ti=e.board.typ[i];grid()[r][c]=ti<0?null:{type:types[ti],ti,value:e.board.val[i],el:null};if(ti>=0)filled.push({r,c});}
   surface.spawnFilled(filled);await sleep(timing.spawn+120);if(alive())onRefill(false);
  }
 }
 return alive();
}
/* Reconcile only a public snapshot, retaining unchanged DOM nodes. Concealed tiles
 * are recreated without the original art or value; never merely hide secret data in CSS.
 * The actual veil artwork/class and tile creation remain the original HM surface. */
function reconcilePublicBoard({surface,grid,board}){
 const types=['sapphire','ruby','emerald','onyx'];
 if(!board||!Array.isArray(board.typ)||!Array.isArray(board.val)||board.typ.length!==36||board.val.length!==36||
    !board.typ.every((ti,i)=>ti===null?board.val[i]===null:ti===-1?board.val[i]===0:Number.isInteger(ti)&&ti>=0&&ti<=3&&[1,3,5].includes(board.val[i])))throw new TypeError('Invalid public board');
 let reused=0,replaced=0;
 for(let i=0;i<36;i++){
  const r=Math.floor(i/6),c=i%6,ti=board.typ[i],old=grid[r][c];
  const value=ti===null?1:board.val[i];
  if(ti===-1){if(old){old.el.remove();grid[r][c]=null;replaced++;}continue;}
  if(old&&old.ti===ti&&old.value===value){reused++;continue;}
  if(old)old.el.remove();
  const t=surface.createTile({type:ti===null?'hidden':types[ti],ti,value},r,c);
  if(ti===null)t.el.classList.add('veiled');
  grid[r][c]=t;replaced++;
 }
 return {reused,replaced};
}
if(typeof module!=='undefined')module.exports={projectBoardPlayback,playBoardSteps,reconcilePublicBoard};
