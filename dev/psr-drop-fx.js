'use strict';
// Pure presentation, no delayed inventory mutation. Original HM item icons only.
const PSRDropFX=(()=>{
 const colors={onyx:'#b1a9d4',ruby:'#ff6571',emerald:'#62e8a0',sapphire:'#72baff'};
 let sequence=0;
 function point(r){return {x:r.left+r.width/2,y:r.top+r.height/2};}
 function play(item,rects,bag,icon,name,step){
  if(!bag||!rects.length)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let layer=document.getElementById('psr-drop-layer');
  if(!layer){layer=document.createElement('div');layer.id='psr-drop-layer';layer.setAttribute('aria-hidden','true');document.body.append(layer);}
  let status=document.getElementById('psr-drop-status');
  if(!status){status=document.createElement('div');status.id='psr-drop-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');document.body.append(status);}
  const id=++sequence,c=colors[item.color]||'#e9d29b';
  const source={x:rects.reduce((s,r)=>s+point(r).x,0)/rects.length,y:rects.reduce((s,r)=>s+point(r).y,0)/rects.length},target=point(bag.getBoundingClientRect());
  const toast=document.createElement('div');toast.className='psr-drop-toast';toast.style.setProperty('--drop-color',c);
  const badge=document.createElement('span');badge.className='psr-drop-icon';badge.innerHTML=icon;
  const label=document.createElement('span');label.textContent='+1 '+name+(step>1?' · каскад':'');toast.append(badge,label);status.append(toast);
  // Keep the announcement legible without growing across the screen.
  while(status.children.length>4)status.firstElementChild.remove();
  setTimeout(()=>toast.remove(),1450);
  function pulse(){bag.classList.remove('psr-drop-pulse');void bag.offsetWidth;bag.classList.add('psr-drop-pulse');setTimeout(()=>bag.classList.remove('psr-drop-pulse'),280);}
  if(reduced){pulse();return;}
  for(const r of rects){const glow=document.createElement('div');glow.className='psr-drop-glow'+(item.length===6?' psr-drop-six':'');Object.assign(glow.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});glow.style.setProperty('--drop-color',c);layer.append(glow);setTimeout(()=>glow.remove(),300);}
  const fly=document.createElement('div');fly.className='psr-drop-fly';fly.dataset.reward=String(id);fly.style.setProperty('--drop-color',c);fly.innerHTML=icon;layer.append(fly);
  const dx=target.x-source.x,dy=target.y-source.y;
  fly.style.left=source.x+'px';fly.style.top=source.y+'px';
  const animation=fly.animate([{transform:'translate(-50%,-50%) scale(.45)',opacity:0},{transform:'translate(-50%,-50%) scale(1.1)',opacity:1,offset:.18},{transform:'translate(calc(-50% + '+dx*.55+'px),calc(-50% + '+(dy*.55-48)+'px)) scale(.95)',opacity:1,offset:.57},{transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) scale(.35)',opacity:.25}],{duration:650,delay:(id%3)*45,easing:'cubic-bezier(.25,.55,.45,1)',fill:'both'});
  animation.finished.then(()=>{fly.remove();pulse();},()=>fly.remove());
 }
 return Object.freeze({play});
})();
