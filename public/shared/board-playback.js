/* Shared event adapter for the original browser board surface.
 * Pure plan projection at the trusted host; playback only uses original surface operations.
 * Unknown board-changing events stop the plan rather than fabricate a cascade.
 */
function projectBoardPlayback(before,after,events,engine){
 if(!before||!after||!Array.isArray(events)||before.typ.includes(null)||after.typ.includes(null))return [];
 const typ=before.typ.slice(),val=before.val.slice(),steps=[],types=['sapphire','ruby','emerald','onyx'];
 const swap=(a,b)=>{[typ[a],typ[b]]=[typ[b],typ[a]];[val[a],val[b]]=[val[b],val[a]];};
 const nonBoard=new Set(['hit','steal','extra','turn','poison','end']);
 for(const e of events){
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
  }else if(!nonBoard.has(e.kind))break;
 }
 return steps;
}
async function playBoardSteps({surface,grid,steps,timing,sleep,sound,alive=()=>true,onPhase=()=>{},onWave=()=>{}}){
 const pos=i=>({r:Math.floor(i/6),c:i%6});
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
  }
 }
 return alive();
}
if(typeof module!=='undefined')module.exports={projectBoardPlayback,playBoardSteps};
