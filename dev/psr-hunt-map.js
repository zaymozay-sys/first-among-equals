'use strict';

function PSRHuntMap(roster, victories) {
 const zones=['#f36569','#ff9851','#f5cd5b','#68d68a','#54cfea','#658eff','#be83ff','#c6d3e2','#f8b650','#a694bd'];
 const routes=roster.map(id=>({id,name:Bestiary.MONSTERS[id].name,wins:new Set(victories[id]||[])}));
 const max=Hero.MAX_LEVEL,step=22,row=42,gutter=142,header=46;
 const zoneCount=Math.ceil(max/10);
 const make=(tag,label='',className='')=>{
  const node=document.createElement(tag);node.textContent=label;node.className=className;return node;
 };
 const root=make('section','','psr-route-map');
 const title=make('h2','Схема охоты');
 const summary=make('p',routes.reduce((total,route)=>total+route.wins.size,0)+' / '+routes.length*max+' станций пройдено');
 const tools=make('div','','psr-route-tools');
 const search=make('input');search.type='search';search.placeholder='Найти монстра';search.setAttribute('aria-label','Найти монстра на схеме');
 const species=make('select');species.setAttribute('aria-label','Выбрать линию');
 const station=make('input');station.type='number';station.min=1;station.max=max;station.value=1;station.setAttribute('aria-label','Уровень станции');
 const label=make('label','Уровень ');label.append(station);
 const wins=make('label','','psr-route-filter');
 const winsOnly=make('input');winsOnly.type='checkbox';wins.append(winsOnly,' Только линии с победами');
 const legend=make('div','','psr-route-legend');legend.setAttribute('aria-label','Зоны уровней');
 const canvas=make('canvas','','psr-route-canvas');canvas.tabIndex=0;
 canvas.setAttribute('aria-label','Схема линий охоты. Стрелки перемещают схему, плюс и минус меняют масштаб. Линию и уровень можно выбрать над схемой.');
 const info=make('output','','psr-route-info');info.setAttribute('aria-live','polite');
 const hint=make('p','● Пройдено   ○ Нет записи о победе');hint.className='psr-route-key';
 const camera={x:0,y:0,scale:.72};
 const pointers=new Map();
 let visible=routes,selected=routes[0],level=1,width=0,height=0,frame=0,gesture=null,moved=false;
 const bar=make('div','','psr-route-zoom');
 const button=(text,aria,action)=>{
  const b=make('button',text,'psr-small-action');b.type='button';b.setAttribute('aria-label',aria);b.onclick=action;return b;
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw);};
 const verticalScale=(scale=camera.scale)=>Math.max(.32,scale);
 const clamp=(n,min,maxValue)=>Math.max(min,Math.min(maxValue,n));
 const overviewScale=()=>Math.min(.8,Math.max(.06,(width-gutter)/(max*step)));
 function bounds(){
  camera.x=clamp(camera.x,0,Math.max(0,max*step*camera.scale-(width-gutter)));
  camera.y=clamp(camera.y,0,Math.max(0,visible.length*row*verticalScale()-(height-header)));
 }
 function zoom(scale,x=(width+gutter)/2,y=(height+header)/2){
  const next=clamp(scale,overviewScale(),1.7),factor=next/camera.scale;
  camera.x=(camera.x+x-gutter)*factor-x+gutter;
  camera.y=(camera.y+y-header)*verticalScale(next)/verticalScale()-y+header;
  camera.scale=next;schedule();
 }
 function reveal(){
  const index=visible.indexOf(selected);
  if(index<0)return;
  camera.x=(level-.5)*step*camera.scale-Math.max(0,(width-gutter)/2);
  camera.y=(index+.5)*row*verticalScale()-Math.max(0,(height-header)/2);
 }
 function select(route,n,center=false){
  if(!route)return;
  selected=route;level=clamp(Math.round(Number(n)||1),1,max);
  species.value=selected.id;station.value=level;
  info.textContent=selected.name+' · уровень '+level+' · '+(selected.wins.has(level)?'Пройдено':'Нет записи о победе')+' · '+selected.wins.size+' / '+max+' уровней';
  if(center)reveal();
  schedule();
 }
 function filter(){
  const query=search.value.trim().toLocaleLowerCase();
  visible=routes.filter(route=>(!query||route.name.toLocaleLowerCase().includes(query))&&(!winsOnly.checked||route.wins.size));
  species.replaceChildren(...visible.map(route=>{const option=make('option',route.name);option.value=route.id;return option;}));
  species.disabled=station.disabled=!visible.length;
  if(!visible.length){info.textContent='Подходящие линии не найдены';schedule();return;}
  select(visible.includes(selected)?selected:visible[0],level,true);
 }
 function draw(){
  frame=0;bounds();
  const dpr=Math.min(2,window.devicePixelRatio||1);
  if(!width||!height)return;
  if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#111421';ctx.fillRect(0,0,width,height);
  const x=n=>gutter+n*step*camera.scale-camera.x;
  const y=n=>header+(n+.5)*row*verticalScale()-camera.y;
  ctx.save();ctx.beginPath();ctx.rect(gutter,0,Math.max(0,width-gutter),height);ctx.clip();
  ctx.font='600 11px system-ui';ctx.textBaseline='middle';
  for(let i=0;i<zoneCount;i++){
   const left=x(i*10),w=10*step*camera.scale;
   ctx.fillStyle=zones[i]+'23';ctx.fillRect(left,0,w,height);
   ctx.fillStyle=zones[i];ctx.fillRect(left,0,w,4);
   ctx.fillStyle='#fff0d9';
   if(w>=38)ctx.fillText((i*10+1)+'–'+Math.min(max,i*10+10),left+6,21);
  }
  ctx.beginPath();ctx.rect(gutter,header,Math.max(0,width-gutter),height-header);ctx.clip();
  const low=Math.max(0,Math.floor(camera.y/(row*verticalScale())));
  const high=Math.min(visible.length,Math.ceil((camera.y+height-header)/(row*verticalScale())));
  for(let i=low;i<high;i++){
   const route=visible[i],py=y(i);
   if(route===selected){ctx.fillStyle='#ffffff18';ctx.fillRect(gutter,py-row*verticalScale()/2,width,row*verticalScale());}
   for(let z=0;z<zoneCount;z++){
    ctx.strokeStyle=zones[z]+'b0';ctx.lineWidth=route===selected?3:2;
    ctx.beginPath();ctx.moveTo(x(z*10),py);ctx.lineTo(x(Math.min(max,(z+1)*10)),py);ctx.stroke();
   }
   for(let n=1;n<=max;n++){
    const px=x(n-.5),done=route.wins.has(n),active=route===selected&&n===level;
    if(px<gutter-8||px>width+8)continue;
    ctx.beginPath();ctx.arc(px,py,active?6:done?Math.min(4.5,step*camera.scale*.35):Math.min(3,step*camera.scale*.27),0,Math.PI*2);
    ctx.fillStyle=active?'#fff1c8':done?zones[Math.floor((n-1)/10)]:'#171724';
    ctx.fill();ctx.strokeStyle=done||active?'#fff1c8':zones[Math.floor((n-1)/10)]+'a0';ctx.lineWidth=active?2:1;ctx.stroke();
   }
  }
  ctx.restore();
  ctx.fillStyle='#151623';ctx.fillRect(0,0,gutter-1,height);
  ctx.fillStyle='#4b4457';ctx.fillRect(gutter-1,0,1,height);ctx.fillRect(0,header-1,width,1);
  ctx.font='700 11px system-ui';ctx.fillStyle='#f0d7a4';ctx.fillText('ЛИНИИ МОНСТРОВ',9,22);
  ctx.save();ctx.beginPath();ctx.rect(0,header,gutter-2,height-header);ctx.clip();
  for(let i=low;i<high;i++){
   const route=visible[i],py=y(i);
   if(row*verticalScale()<13&&route!==selected&&i%Math.ceil(13/(row*verticalScale())))continue;
   ctx.fillStyle=route===selected?'#2d2738':'#1d1b2b';ctx.fillRect(0,py-6,gutter-2,12);
   ctx.font=(route===selected?'700 ':'400 ')+'11px system-ui';ctx.fillStyle=route===selected?'#ffe5ae':'#ddd6e7';
   ctx.fillText(route.name,9,py,gutter-15);
  }
  ctx.restore();
 }
 bar.append(button('−','Уменьшить масштаб',()=>zoom(camera.scale/1.35)),button('Обзор','Показать все зоны',()=>{camera.scale=overviewScale();camera.x=0;camera.y=0;schedule();}),button('+','Увеличить масштаб',()=>zoom(camera.scale*1.35)));
 for(let i=0;i<zoneCount;i++){
  const zone=button((i*10+1)+'–'+Math.min(max,i*10+10),'Перейти в зону '+(i*10+1)+'–'+Math.min(max,i*10+10),()=>{
   camera.scale=Math.max(camera.scale,.65);select(visible.includes(selected)?selected:visible[0],i*10+1,true);
  });
  zone.title=Tiers.get(i+1).name;zone.style.setProperty('--route-zone',zones[i]);legend.append(zone);
 }
 function point(event){const r=canvas.getBoundingClientRect();return {x:event.clientX-r.left,y:event.clientY-r.top};}
 function pair(){
  const [a,b]=pointers.values();
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:null;
 }
 canvas.onpointerdown=event=>{
  if(event.button!==0)return;
  if(!pointers.size)moved=false;
  pointers.set(event.pointerId,point(event));canvas.setPointerCapture(event.pointerId);
  gesture=pair();if(gesture)moved=true;
 };
 canvas.onpointermove=event=>{
  const prev=pointers.get(event.pointerId);if(!prev)return;
  const current=point(event);pointers.set(event.pointerId,current);
  const next=pair(),dx=current.x-prev.x,dy=current.y-prev.y;
  if(next&&gesture?.d){zoom(camera.scale*next.d/gesture.d,gesture.x,gesture.y);camera.x+=gesture.x-next.x;camera.y+=gesture.y-next.y;gesture=next;}
  else{camera.x-=dx;camera.y-=dy;if(Math.abs(dx)+Math.abs(dy)>2)moved=true;}
  schedule();
 };
 function end(event,activate){
  if(!pointers.has(event.pointerId))return;
  pointers.delete(event.pointerId);gesture=pair();
  if(!activate||moved||pointers.size)return;
  const {x,y}=point(event);if(y<header)return;
  const route=visible[Math.floor((y-header+camera.y)/(row*verticalScale()))];
  if(route)select(route,x<gutter?level:Math.floor((x-gutter+camera.x)/(step*camera.scale))+1);
 }
 canvas.onpointerup=event=>end(event,true);
 canvas.onpointercancel=canvas.onlostpointercapture=event=>end(event,false);
 canvas.addEventListener('wheel',event=>{
  event.preventDefault();
  if(event.ctrlKey||event.metaKey){const p=point(event);zoom(camera.scale*Math.exp(-event.deltaY/400),p.x,p.y);}
  else{camera.x+=event.deltaX+(event.shiftKey?event.deltaY:0);camera.y+=event.shiftKey?0:event.deltaY;schedule();}
 },{passive:false});
 canvas.onkeydown=event=>{
  const actions={ArrowLeft:()=>camera.x-=64,ArrowRight:()=>camera.x+=64,ArrowUp:()=>camera.y-=48,ArrowDown:()=>camera.y+=48,'+':()=>zoom(camera.scale*1.35),'-':()=>zoom(camera.scale/1.35)};
  if(!Object.hasOwn(actions,event.key))return;
  event.preventDefault();actions[event.key]();schedule();
 };
 search.oninput=filter;winsOnly.onchange=filter;
 species.onchange=()=>select(visible.find(route=>route.id===species.value),level,true);
 station.onchange=()=>select(selected,station.value,true);
 tools.append(search,species,label,wins);root.append(title,summary,tools,legend,bar,canvas,info,hint);
 filter();
 requestAnimationFrame(()=>{
  if(!root.isConnected)return;
  const resize=new ResizeObserver(([entry])=>{width=entry.contentRect.width;height=entry.contentRect.height;camera.scale=Math.max(camera.scale,overviewScale());schedule();});
  resize.observe(canvas);
  const cleanup=new MutationObserver(()=>{if(!root.isConnected){resize.disconnect();cleanup.disconnect();cancelAnimationFrame(frame);}});
  cleanup.observe(root.parentNode,{childList:true});
 });
 return root;
}
