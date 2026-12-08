'use strict';
// Presentation only. Use authoritative events, never reroll stones or modify battle state.
// Concealed boards intentionally skip detailed playback; no hidden values leave the adapter.
const Engine=require('../vendor/game-core/src/engine.cjs');
function frames(before,after,events,payload={}){
 if(!before||!after||before.typ.includes(null)||after.typ.includes(null)||!Array.isArray(events))return [];
 const board={typ:before.typ.slice(),val:before.val.slice()},out=[];
 const snapshot=(kind,moves=[],cells=[],step=0,bonus=1)=>out.push({kind,moves,cells,step,bonus,board:{typ:board.typ.slice(),val:board.val.slice()}});
 const swap=(a,b)=>{[board.typ[a],board.typ[b]]=[board.typ[b],board.typ[a]];[board.val[a],board.val[b]]=[board.val[b],board.val[a]];snapshot('swap',[[a,b],[b,a]]);};
 const compact=axis=>{const moves=Engine.compactMoves(board.typ,axis);if(axis==='down')Engine.gravity(board.typ,board.val);else Engine.shiftRight(board.typ,board.val);if(moves.length)snapshot(axis,moves);};
 for(const e of events){
  if(out.length>90)break;
  if(e.kind==='swap')swap(e.a,e.b);
  else if(e.kind==='invalid-swap'){swap(e.a,e.b);swap(e.a,e.b);out[out.length-1].kind='return';}
  else if(e.kind==='wave'){
   // Only replay waves that match the actual visible intermediate board.
   const cells=e.cells.map(c=>c.index);
   if(e.cells.some(c=>['sapphire','ruby','emerald','onyx'][board.typ[c.index]]!==c.type||board.val[c.index]!==c.value))break;
   for(const i of cells){board.typ[i]=-1;board.val[i]=0;}snapshot('clear',[],cells,e.step,e.maxBonus);compact('down');compact('right');
  }else if(e.kind==='spell'&&['transmute','temper'].includes(e.spell)){
   const cell=payload.cell;if(!Number.isInteger(cell)||cell<0||cell>=36)break;
   const cells=board.typ.flatMap((t,i)=>{
    if(t<0||Math.abs(Math.floor(i/6)-Math.floor(cell/6))>1||Math.abs(i%6-cell%6)>1)return [];
    if(e.spell==='transmute')return t===board.typ[cell]?[i]:[];
    return (Math.floor(i/6)===Math.floor(cell/6)||i%6===cell%6)&&board.val[i]<5?[i]:[];
   });
   for(const i of cells){if(e.spell==='transmute')board.typ[i]=3;else board.val[i]+=2;}
   snapshot('change',[],cells);
  }else if(e.kind==='spell'&&e.spell==='lightning'){snapshot('lightning');}
  else if(e.kind==='prank'){swap(e.a,e.b);}
  else if(e.kind==='transform'){
   for(const i of e.cells){board.typ[i]=e.type;board.val[i]=e.value;}snapshot('change',[],e.cells);
  }else if(e.kind==='tide'){
   const cells=[];for(let i=0;i<36;i++)if(board.typ[i]===e.from){board.typ[i]=e.to;cells.push(i);}snapshot('change',[],cells);
  }else if(e.kind==='area'||e.kind==='breath'){
   const cells=e.cells;for(const i of cells){board.typ[i]=-1;board.val[i]=0;}
   snapshot(e.kind==='breath'||e.shape==='cross'?'burn':'clear',[],cells);
   // Area spells and breath do not compact after a lethal direct hit.
   if(events[events.indexOf(e)+1]?.kind!=='end'){compact('down');compact('right');}
  }else if(e.kind==='heal'){
   const cells=[];for(let i=0;i<36;i++)if(board.typ[i]===2){cells.push(i);if(board.val[i]>1)board.val[i]-=2;}snapshot('heal',[],cells);
  }else if(e.kind==='refill'){snapshot('refill');break;}
  else if(e.kind==='chaos'){snapshot('chaos',[],e.cells);break;}
  else if(e.kind==='veil')break;
  else if(e.kind==='monster-ability'&&!['breath','veil'].includes(e.ability))break;
 }
 if(board.typ.some((v,i)=>v!==after.typ[i]||board.val[i]!==after.val[i]))out.push({kind:'sync',moves:[],cells:[],step:0,board:{typ:after.typ.slice(),val:after.val.slice()}});
 return out;
}
module.exports={frames};
