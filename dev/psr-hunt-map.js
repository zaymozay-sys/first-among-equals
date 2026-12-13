'use strict';

function PSRHuntMap(roster, victories, startBattle) {
 const zones=['#f36569','#ff9851','#f5cd5b','#68d68a','#54cfea','#658eff','#be83ff','#c6d3e2','#f8b650','#a694bd'];
 const routes=roster.map(id=>({id,name:Bestiary.MONSTERS[id].name,wins:new Set(victories[id]||[])}));
 const max=Hero.MAX_LEVEL,step=14,hub=100,outer=hub+max*step,fullTurn=2*Math.PI;
 const angle=route=>routes.indexOf(route)*fullTurn/routes.length-Math.PI/2;
 const radius=level=>hub+(level-.5)*step;
 const zoneCount=Math.ceil(max/10);
 const make=(tag,label='',className='')=>{
  const node=document.createElement(tag);node.textContent=label;node.className=className;return node;
 };
 const root=make('section','','psr-route-map');
 const title=make('h2','Схема охоты');
 const total=routes.reduce((sum,route)=>sum+route.wins.size,0);
 const summary=make('p',total+' / '+routes.length*max+' станций пройдено · '+(100*total/(routes.length*max)).toLocaleString('ru',{maximumFractionDigits:2})+' %');
 const tools=make('div','','psr-route-tools');
 const search=make('input');search.type='search';search.placeholder='Найти монстра';search.setAttribute('aria-label','Найти монстра на схеме');
 const species=make('select');species.setAttribute('aria-label','Выбрать линию');
 const station=make('input');station.type='number';station.min=1;station.max=max;station.value=1;station.setAttribute('aria-label','Уровень станции');
 const label=make('label','Уровень ');label.append(station);
 const wins=make('label','','psr-route-filter');
 const winsOnly=make('input');winsOnly.type='checkbox';wins.append(winsOnly,' Только линии с победами');
 const legend=make('div','','psr-route-legend');legend.setAttribute('aria-label','Зоны уровней');
 const canvas=make('canvas','','psr-route-canvas');canvas.tabIndex=0;
 canvas.setAttribute('aria-label','Круговая схема охоты. Стрелки перемещают схему, плюс и минус меняют масштаб. Линию и уровень можно выбрать над схемой.');
 const portrait=make('img','','psr-route-portrait');portrait.alt='';portrait.hidden=true;
 const info=make('output','','psr-route-info');info.setAttribute('aria-live','polite');
 const hint=make('p','Цветной портрет — победа. Чёрно-белый — победы пока нет.');hint.className='psr-route-key';
 const camera={x:0,y:0,scale:.72};
 const pointers=new Map(),portraits=new Map();
 let markers=[];
 let visible=routes,selected=routes[0],level=1,width=0,height=0,frame=0,gesture=null,moved=false;
 const bar=make('div','','psr-route-zoom');
 const button=(text,aria,action)=>{
  const b=make('button',text,'psr-small-action');b.type='button';b.setAttribute('aria-label',aria);b.onclick=action;return b;
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw);};
 const action=button('Начать бой','Начать бой с выбранным монстром',()=>{
  action.disabled=true;
  if(!startBattle(selected.id,level)){info.textContent=PSRProgressStore.busy()?'Завершите бой в другой вкладке.':'Не удалось начать бой. Попробуйте ещё раз.';action.disabled=false;}
 });
 const encounter=make('div','','psr-route-encounter');
 const next=button('Новая цель','Ближайшая непройденная станция',()=>{
  let found=null,distance=Infinity;
  for(const route of [selected,...visible.filter(r=>r!==selected)]){
   for(let n=1;n<=max;n++)if(!route.wins.has(n)&&(n===1||route.wins.has(n-1))&&Math.abs(n-level)<distance){found={route,n};distance=Math.abs(n-level);}
   if(found)break;
  }
  if(!found){info.textContent='Все видимые линии пройдены';return;}
  camera.scale=Math.max(3.2,camera.scale);select(found.route,found.n,true);
 });
 encounter.append(portrait,info,action,next);
 function portraitFor(route){
  if(!Art.hasMonster(route.id))return null;
  if(!portraits.has(route.id)){
   const image=new Image();
   image.addEventListener('load',()=>{if(root.isConnected)schedule();},{once:true});
   image.src=Art.url('monsters/'+route.id);
   portraits.set(route.id,image);
  }
  return portraits.get(route.id);
 }

 const clamp=(n,min,maxValue)=>Math.max(min,Math.min(maxValue,n));
 const overviewScale=()=>Math.min(width||360,height||360)/(2*(outer+100));
 function bounds(){
  const limit=outer*camera.scale;
  camera.x=clamp(camera.x,-limit,limit);
  camera.y=clamp(camera.y,-limit,limit);
 }
 function zoom(scale,x=width/2,y=height/2){
  const next=clamp(scale,overviewScale(),5),factor=next/camera.scale;
  camera.x=(camera.x+x-width/2)*factor-x+width/2;
  camera.y=(camera.y+y-height/2)*factor-y+height/2;
  camera.scale=next;schedule();
 }
 function reveal(){
  if(!visible.includes(selected))return;
  const r=radius(level)*camera.scale,a=angle(selected);
  camera.x=r*Math.cos(a);
  camera.y=r*Math.sin(a);
 }
 function select(route,n,center=false){
  if(!route)return;
  selected=route;level=clamp(Math.round(Number(n)||1),1,max);
  [...legend.children].forEach((zone,i)=>zone.setAttribute('aria-pressed',String(i===Math.floor((level-1)/10))));
  species.value=selected.id;station.value=level;
  action.disabled=!HuntRules.canFight([...selected.wins],level);
  action.textContent=action.disabled?'Уровень закрыт':'Начать бой';
  const image=portraitFor(route);
  portrait.hidden=!image;
  portrait.classList.toggle('psr-route-unwon',!route.wins.has(level));
  if(image)portrait.src=image.src;
  else portrait.removeAttribute('src');
  info.textContent=selected.name+' · уровень '+level+' · '+(selected.wins.has(level)?'Пройдено':'Нет записи о победе')+' · '+selected.wins.size+' / '+max+' уровней · '+PSRHuntPreview(selected.id,level,selected.wins.has(level));
  if(action.disabled)info.textContent+=' · Сначала победите на уровне '+(level-1);
  if(center)reveal();
  schedule();
 }
 const reset=button('Сбросить фильтры','Сбросить фильтры схемы',()=>{
  search.value='';winsOnly.checked=false;filter();species.focus();
 });
 reset.id='psr-reset-map';
 function filter(){
  reset.hidden=!search.value&&!winsOnly.checked;
  for(const zone of legend.children)zone.disabled=false;
  const query=search.value.trim().toLocaleLowerCase();
  visible=routes.filter(route=>(!query||route.name.toLocaleLowerCase().includes(query))&&(!winsOnly.checked||route.wins.size));
  species.replaceChildren(...visible.map(route=>{const option=make('option',route.name);option.value=route.id;return option;}));
  species.disabled=station.disabled=action.disabled=next.disabled=!visible.length;
  if(!visible.length){for(const zone of legend.children){zone.disabled=true;zone.setAttribute('aria-pressed','false');}portrait.hidden=true;info.textContent='Подходящие линии не найдены';schedule();return;}
  if(query||winsOnly.checked)camera.scale=Math.max(camera.scale,.5);
  select(visible.includes(selected)?selected:visible[0],level,Boolean(query||winsOnly.checked));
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
  const cx=width/2-camera.x,cy=height/2-camera.y,scale=camera.scale;
  const pointAt=(r,a)=>[cx+r*scale*Math.cos(a),cy+r*scale*Math.sin(a)];
  for(let z=zoneCount-1;z>=0;z--){
   const r=(hub+Math.min(max,(z+1)*10)*step)*scale;
   ctx.beginPath();ctx.arc(cx,cy,r,0,fullTurn);
   ctx.fillStyle='#151727';ctx.fill();ctx.fillStyle=zones[z]+'35';ctx.fill();
   ctx.strokeStyle=zones[z]+'b0';ctx.lineWidth=1;ctx.stroke();
  }
  ctx.beginPath();ctx.arc(cx,cy,hub*scale,0,fullTurn);
  ctx.fillStyle='#151727';ctx.fill();ctx.strokeStyle='#e3ba79';ctx.stroke();
  const detailed=scale>=.48,overview=scale<.36;
  for(const route of visible){
   const a=angle(route),highlight=route===selected;
   for(let z=0;z<zoneCount;z++){
    const start=hub+z*10*step,end=hub+Math.min(max,(z+1)*10)*step;
    ctx.beginPath();ctx.moveTo(...pointAt(start,a));ctx.lineTo(...pointAt(end,a));
    ctx.strokeStyle=zones[z]+(highlight?'ff':overview?'48':'94');ctx.lineWidth=highlight?2.8:1;ctx.stroke();
   }
   for(let n=1;n<=max;n++){
    const done=route.wins.has(n),active=highlight&&n===level;
    if(!done&&!active&&!detailed&&!(highlight&&n%10===0))continue;
    const [x,y]=pointAt(radius(n),a);
    if(x<-10||y<-10||x>width+10||y>height+10)continue;
    ctx.beginPath();ctx.arc(x,y,active?6:done?3.5:2,0,fullTurn);
    ctx.fillStyle=done?zones[Math.floor((n-1)/10)]:'#151727';ctx.fill();
    ctx.strokeStyle=active||done?'#fff0c7':zones[Math.floor((n-1)/10)];ctx.lineWidth=active?2:1;ctx.stroke();
   }
   if(highlight||visible.length<=14){
    const [x,y]=pointAt(outer+30,a);
    ctx.font='600 12px system-ui';ctx.textBaseline='middle';
    ctx.fillStyle='#ffe2a8';ctx.textAlign=Math.cos(a)<-.15?'right':Math.cos(a)>.15?'left':'center';
    ctx.fillText(route.name,x,y,145);
   }
  }
  markers=[];
  const keep=(route,n,x,y,r)=>markers.push({route,n,x,y,r});
  function portraitStation(route,n,r){
   const [x,y]=pointAt(radius(n),angle(route));
   if(x<-r||y<-r||x>width+r||y>height+r)return;
   const active=route===selected&&n===level,done=route.wins.has(n);
   const color=zones[Math.floor((n-1)/10)],image=portraitFor(route);
   ctx.beginPath();ctx.arc(x,y,r,0,fullTurn);ctx.fillStyle='#242030';ctx.fill();
   ctx.save();ctx.clip();
   if(image?.naturalWidth){
    const ratio=r*2/Math.max(image.naturalWidth,image.naturalHeight);
    const w=image.naturalWidth*ratio,h=image.naturalHeight*ratio;
    ctx.filter=done?'none':'grayscale(100%)';
    ctx.drawImage(image,x-w/2,y-h/2,w,h);
   }
   ctx.restore();
   ctx.strokeStyle=active||done?'#ffe9b6':color;ctx.lineWidth=active?2:1.3;ctx.stroke();
   const text=String(n),badgeWidth=n===100?25:n>9?20:16,badgeY=y+r*.75;
   ctx.fillStyle='#161421';ctx.fillRect(x-badgeWidth/2,badgeY-5,badgeWidth,13);
   ctx.font='700 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle=done?'#ffe9b6':'#fff';ctx.fillText(text,x,badgeY+1);
   keep(route,n,x,y,r+5);
  }
  if(overview&&visible.length){
   const stride=Math.ceil(visible.length/10);
   visible.forEach((route,index)=>{
    if(index%stride===0&&route!==selected)portraitStation(route,65+(Math.floor(index/stride)%2)*15,12);
   });
  }
  if(scale>=2.7){
   for(const route of visible){
    if(route===selected)continue;
    for(let n=1;n<=max;n++)portraitStation(route,n,Math.min(20,radius(n)*scale*fullTurn/routes.length*.35));
   }
  }
  if(visible.includes(selected)){
   if(detailed){
    const stride=scale>=2.7?1:scale>=1.55?2:scale>=1?3:5;
    for(let n=1;n<=max;n++)if(n!==level&&(selected.wins.has(n)||(n-level)%stride===0))portraitStation(selected,n,Math.min(22,Math.max(11,step*scale*.38)));
   }
   portraitStation(selected,level,Math.min(24,Math.max(16,step*scale*.40)));
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f6d69d';
  ctx.font=(overview?'11':'15')+'px Georgia';ctx.fillText('✦',cx,cy);
 }
 bar.append(button('−','Уменьшить масштаб',()=>zoom(camera.scale/1.35)),button('Обзор','Показать все зоны',()=>{camera.scale=overviewScale();camera.x=0;camera.y=0;schedule();}),button('+','Увеличить масштаб',()=>zoom(camera.scale*1.35)));
 for(let i=0;i<zoneCount;i++){
  const zone=button((i*10+1)+'–'+Math.min(max,i*10+10),'Перейти в зону '+(i*10+1)+'–'+Math.min(max,i*10+10),()=>{
   camera.scale=.65;select(visible.includes(selected)?selected:visible[0],i*10+1,true);
  });
  zone.title=Tiers.get(i+1).name;zone.style.setProperty('--route-zone',zones[i]);legend.append(zone);
 }
 function point(event){const r=canvas.getBoundingClientRect();return {x:(event.clientX-r.left)*canvas.offsetWidth/r.width-canvas.clientLeft,y:(event.clientY-r.top)*canvas.offsetHeight/r.height-canvas.clientTop};}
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
  const pointOnCanvas=point(event);
  const marker=markers.slice().reverse().find(m=>Math.hypot(m.x-pointOnCanvas.x,m.y-pointOnCanvas.y)<=m.r);
  if(marker){select(marker.route,marker.n);return;}
  const x=pointOnCanvas.x-width/2+camera.x,y=pointOnCanvas.y-height/2+camera.y;
  const distance=Math.hypot(x,y)/camera.scale;
  if(distance<hub||distance>outer+step)return;
  const tappedAngle=Math.atan2(y,x);
  let nearest=null,best=Infinity;
  for(const route of visible){
   const diff=Math.abs(Math.atan2(Math.sin(tappedAngle-angle(route)),Math.cos(tappedAngle-angle(route))));
   if(diff<best){nearest=route;best=diff;}
  }
  if(best*distance*camera.scale<=14)select(nearest,Math.floor((distance-hub)/step)+1);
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
 species.onchange=()=>{camera.scale=Math.max(camera.scale,.5);select(visible.find(route=>route.id===species.value),level,true);};
 station.onchange=()=>select(selected,station.value,true);
 tools.append(search,species,label,wins,reset);root.append(title,summary,tools,legend,bar,canvas,encounter,hint);
 filter();
 const last=PSRProgressStore.read()?.lastTarget;
 const route=routes.find(r=>r.id===last?.id);
 if(route)select(route,last.level);
 requestAnimationFrame(()=>{
  if(!root.isConnected)return;
  const resize=new ResizeObserver(([entry])=>{const first=!width;width=entry.contentRect.width;height=entry.contentRect.height;camera.scale=first?3.2:Math.max(camera.scale,overviewScale());if(first)reveal();schedule();});
  resize.observe(canvas);
  const cleanup=new MutationObserver(()=>{if(!root.isConnected){resize.disconnect();cleanup.disconnect();cancelAnimationFrame(frame);}});
  cleanup.observe(root.parentNode,{childList:true});
 });
 return root;
}
