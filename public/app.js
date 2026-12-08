'use strict';
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const stoneNames=['Сапфир','Рубин','Изумруд','Обсидиан'],stoneKeys=['sapphire','ruby','emerald','onyx'],statLabels={power:'Сила',defense:'Броня',initiative:'Инициатива',block:'Блок, %',ricochet:'Рикошет, %',fury:'Ярость, %',cunning:'Хитрость, %',venom:'Отрава, %',leech:'Регенерация, %',leechPower:'Сила регенерации, %'};
const spellNames={lightning:'Шаровая молния',strike:'Удар',heal:'Целебный дождь',fire:'Огненный крест',square:'Захват',transmute:'Превращение',pierce:'Выпад',temper:'Закалка',chaos:'Хаос',tide:'Прилив',mirror:'Зеркало',sacrifice:'Жертва',fury:'Кулак ярости'};
const errors={'no-match':'Обмен не создаёт комбинацию.','locked-cell':'Клетка скована.','spell-locked':'Заклинание откроется на более высоком уровне.','insufficient-stones':'Недостаточно камней.','full-health':'Здоровье уже полное.','already-used-this-turn':'Расходник уже применён в этот ход.','wrong-turn':'Сейчас ход противника.','preparation-unavailable':'Подготовка уже использована.','no-target':'Нет подходящей цели.','invalid-cell':'Выберите подходящую клетку.','stale-revision':'Состояние боя обновлено.','insufficient-charge':'Недостаточно заряда.','no-faction-ability':'Нет фракционной способности.'};
let catalog=[],factions={},chosen=null,preview=null,previewSeq=0,session=null,view=null,selected=null,aim=null,busy=false,generation=0;
const status=s=>{$('status').textContent=s||'';};
async function api(url,body){const r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);const x=await r.json();return {ok:r.ok,...x};}
const clamp=n=>Math.max(1,Math.min(100,Math.round(Number(n)||1)));
function setLevel(n){n=clamp(n);updateTiers(n);$('monster-level').value=n;$('level-number').value=n;$('level-value').textContent=n;loadPreview();}
function portrait(img,placeholder,url,name){img.hidden=!url;placeholder.hidden=!!url;if(url){img.src=url;img.alt=name;}else img.removeAttribute('src');}
const tierNames=['Красный','Оранжевый','Жёлтый','Зелёный','Голубой','Синий','Фиолетовый','Серебряный','Золотой','Обсидиановый'];
function updateTiers(level){for(const b of $('tier-buttons').children)b.setAttribute('aria-pressed',String(Number(b.dataset.tier)===Math.ceil(level/10)));}
function renderCatalog(){
 const family=$('family').value,q=$('search').value.trim().toLowerCase(),list=catalog.filter(m=>(!family||m.family===family)&&(!q||(m.name+' '+m.ability.name).toLowerCase().includes(q)));
 $('count').textContent=list.length+' из '+catalog.length+' существ';$('catalog').replaceChildren();
 if(!list.some(m=>m.id===chosen))chosen=list[0]?.id||null;
 for(const m of list){const b=el('button',null,'monster-card');b.type='button';b.dataset.monster=m.id;b.setAttribute('aria-pressed',String(m.id===chosen));const art=el('div',null,'card-art');if(m.portraitUrl){const im=el('img');im.src=m.portraitUrl;im.alt='';im.loading='lazy';im.decoding='async';art.append(im);}else art.textContent='✦';const copy=el('div',null,'card-copy');copy.append(el('strong',m.name),el('small',m.ability.name));b.append(art,copy);b.onclick=()=>{chosen=m.id;for(const card of $('catalog').children)card.setAttribute('aria-pressed',String(card.dataset.monster===chosen));loadPreview();};$('catalog').append(b);} $('catalog-empty').hidden=!!list.length;
 if(!chosen){preview=null;$('start').disabled=true;$('expand-portrait').disabled=true;$('monster-name').textContent='Нет подходящих существ';$('monster-family').textContent='';$('monster-desc').textContent='';$('stats').replaceChildren();$('ability-name').textContent='';$('ability-desc').textContent='';$('special').textContent='';$('tier').textContent='';portrait($('portrait'),$('portrait-empty'),null,'');}
}
async function loadPreview(){
 const seq=++previewSeq;$('start').disabled=true;$('expand-portrait').disabled=true;if(!chosen)return;
 let data;try{data=await api('/api/preview?id='+encodeURIComponent(chosen)+'&level='+clamp($('level-number').value));}catch{if(seq===previewSeq)status('Не удалось загрузить карточку.');return;}
 if(seq!==previewSeq)return;if(!data.ok){status('Не удалось загрузить карточку.');return;}preview=data;
 $('monster-family').textContent=data.family;$('monster-name').textContent=data.name;$('monster-desc').textContent=data.description||'';
 portrait($('portrait'),$('portrait-empty'),data.portraitUrl,data.name);$('expand-portrait').disabled=!data.portraitUrl;updateTiers(data.level);
 $('tier').textContent=data.color.name+' цвет · '+data.level+' уровень';
 $('stats').replaceChildren();for(const [label,val] of [['Здоровье',data.baseHp],['Урон камней',Number(data.damage.toFixed(2))],...Object.entries(data.stats).filter(([k,v])=>statLabels[k]&&v>0).map(([k,v])=>[statLabels[k],v])]){const box=el('div',null,'stat');box.append(el('span',label),el('strong',String(val)));$('stats').append(box);}
 $('ability-name').textContent=data.ability.name;$('ability-desc').textContent=data.ability.description;$('special').textContent=(data.swarmSizes.length>1?'Размер роя определяется при призыве. ': '')+(data.hasEquipment?'Существо может иметь снаряжение.':'');
 $('start').disabled=false;
}
function hp(id,f){const node=$(id),bar=el('div',null,'hp'),fill=el('span');fill.style.width=Math.max(0,Math.min(100,100*f.hp/f.max))+'%';bar.append(fill);node.replaceChildren(bar,el('p',f.hp+' / '+f.max+' ХП','hp-text'));}
function counts(id,f){const node=$(id);node.replaceChildren();stoneKeys.forEach((k,i)=>{const n=el('span',null,'stone-count'),im=el('img');im.src='/art/gems/'+k+'.webp';im.alt=stoneNames[i];n.append(im,el('span',String(f.counts[k]||0)));node.append(n);});}
const spellMarks={lightning:'ϟ',strike:'✦',heal:'✚',fire:'✣',square:'▣',transmute:'◇',pierce:'➶',temper:'◆',chaos:'✺',tide:'≋',mirror:'◈',sacrifice:'◉',fury:'✧'};
const heroLooks={human:['Вольные города','Странствующий рыцарь','Странствующая всадница'],dwarf:['Подгорные кланы','Дварф','Боевая гномка'],elf:['Лесные дома','Лесной лучник','Лесная лучница'],lizard:['Болотные племена','Ящер-следопыт','Ящерица-следопыт']};
function applyHeroArt(faction,appearance,battle=false){
 const data=heroLooks[faction];if(!data)return;
 const sex=appearance==='f'?'f':'m',title=data[sex==='f'?2:1],portraitId=battle?'hero-battle-portrait':'hero-preview-art',emblemId=battle?'hero-battle-emblem':'hero-preview-emblem';
 const img=$(portraitId),emblem=$(emblemId);img.src='/art/heroes/'+faction+'-'+sex+'-portrait.webp';img.alt=title;img.hidden=false;
 emblem.src='/art/ui/emblem-'+faction+'.webp';emblem.hidden=false;
 $(battle?'hero-battle-house':'hero-preview-house').textContent=data[0];
 if(!battle)$('hero-preview-title').textContent=title;
}
function previewHero(){applyHeroArt($('faction').value,$('hero-appearance').value);}
const factionArt={human:['Знамя','banner'],dwarf:['Рунный молот','hammer'],elf:['Дикий рост','growth'],lizard:['Ядовитый укус','venom']};
const aimedSpells=new Set(['fire','square','transmute','pierce','temper','chaos','tide']);
function actButton(label,fn,disabled,{mark='◆',meta='',tone='neutral',active=false,id,art}={}){
 const b=el('button',null,'action action-card');b.type='button';b.disabled=disabled;b.onclick=fn;b.dataset.tone=tone;
 if(id)b.dataset.action=id;
 const icon=el('span',mark,'action-mark');icon.setAttribute('aria-hidden','true');
 if(art){const im=el('img');im.alt='';im.decoding='async';im.onload=()=>icon.classList.add('has-art');im.onerror=()=>im.remove();im.src='/'+art;icon.append(im);}
 const copy=el('span',null,'action-copy');copy.append(el('strong',label));if(meta)copy.append(el('small',meta));b.append(icon,copy);
 if(active)b.classList.add('aim-active');if(id&&aimedSpells.has(id)||id==='faction-target')b.setAttribute('aria-pressed',String(active));
 return b;
}
function cancelAim(){aim=null;selected=null;$('hint').textContent='Выберите два соседних камня.';render();}

function resetFeedback(){
 const n=$('feedback-content');n.replaceChildren(el('p','Поединок начался.','feedback-label'));delete n.dataset.revision;
 $('result').replaceChildren();delete $('result').dataset.outcome;
}
function acceptView(next,label,confirmed){
 const previous=view;view=next;
 if(!confirmed||!previous||next.revision<=previous.revision)return;
 const n=$('feedback-content'),summary=el('p',label,'feedback-label'),changes=el('div',null,'feedback-changes');
 n.dataset.revision=String(next.revision);
 for(const [side,name] of [['left','Герой'],['right','Противник']]){
  const before=previous.fighters[side],after=next.fighters[side],delta=after.hp-before.hp;
  if(delta!==0){const chip=el('span',name+' '+(delta>0?'+':'−')+Math.abs(delta)+' ХП','feedback-chip '+(delta>0?'gain':'loss'));chip.dataset.side=side;chip.dataset.delta=String(delta);changes.append(chip);}
 }
 if(!changes.childElementCount)changes.append(el('span','Здоровье не изменилось','feedback-neutral'));
 n.replaceChildren(summary,changes);
}
function actionLabel(kind,payload){
 if(kind==='swap')return 'Герой · обмен камней';
 if(kind==='cast')return 'Герой · '+(spellNames[payload.spell]||'заклинание');
 if(kind==='faction')return 'Герой · фракционный приём';
 return 'Герой · расходник';
}
// Host adapter: authoritative public projection -> original HM board surface.
// Buttons are transparent accessibility hit targets, never the visual representation.
let boardGrid=[],boardSurface=null,boardKey=null;
const boardTiming={swap:200,clear:230,fall:280,shift:280,spawn:320,think:600,burn:650};
const boardSleep=ms=>new Promise(r=>setTimeout(r,matchMedia('(prefers-reduced-motion: reduce)').matches?0:ms));
const boardGems=Object.fromEntries(stoneKeys.map(k=>[k,'<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="art/gems/'+k+'.webp" x="0.0" y="0.0" width="100" height="100" preserveAspectRatio="xMidYMid meet"/></svg>']));
boardGems.hidden='';
function surface(){
 if(!boardSurface){const grid=boardGrid;boardSurface=createBoardSurface({boardEl:$('board'),N:6,GEM_SVG:boardGems,Engine,getGrid:()=>grid,typOf:()=>grid.flat().map(t=>t?t.ti:-1),sleep:boardSleep,RULES:{timing:boardTiming},SND:Sound,document});}
 return boardSurface;
}
function renderSharedBoard(board,can){
 const node=$('board'),key=JSON.stringify(board);
 if(boardKey!==key||!node.querySelector('.cell-bg')){
  boardKey=key;boardGrid=Array.from({length:6},()=>Array(6).fill(null));boardSurface=null;surface().buildBoard();
  for(let i=0;i<36;i++){
   const ti=board.typ[i],r=Math.floor(i/6),c=i%6;if(ti===-1)continue;
   const t=surface().createTile({type:ti===null?'hidden':stoneKeys[ti],ti,value:ti===null?1:board.val[i]},r,c);
   if(ti===null)t.el.classList.add('veiled');boardGrid[r][c]=t;
  }
  const input=el('div',null,'board-input');for(let i=0;i<36;i++){
   const b=el('button',null,'cell');b.type='button';b.dataset.index=i;b.onclick=()=>cell(i);input.append(b);
  }node.append(input);
 }
 const locks=node.querySelector('.locks');locks.replaceChildren();if(view.lockCol!==null){const lock=el('i',null,'lock-col stone');lock.style.left=view.lockCol*100/6+'%';locks.append(lock);}
 node.classList.toggle('enemy-turn',view.turn==='right');
 const buttons=node.querySelectorAll('.cell');for(let i=0;i<36;i++){
  const b=buttons[i],ti=board.typ[i],t=boardGrid[Math.floor(i/6)][i%6];b.disabled=!can;b.dataset.type=ti===null?'hidden':String(ti);
  b.setAttribute('aria-label',ti===null?'Скрытый камень':ti===-1?'Пустая клетка':stoneNames[ti]+' ×'+board.val[i]);
  b.setAttribute('aria-pressed',String(selected===i));if(t)t.el.classList.toggle('selected',selected===i);
 }
 const mode=aim?.spell||(aim?.kind==='faction'?'growth':aim?.kind);
 for(const name of [...node.classList])if(name.startsWith('aiming-'))node.classList.remove(name);
 node.classList.toggle('aiming',!!mode);if(mode)node.classList.add('aiming-'+mode);else surface().hideCross();
}
let boardDrag=null,swiped=false;
$('board').addEventListener('pointermove',e=>{if(aim&&!busy){const mode=aim.spell||(aim.kind==='faction'?'growth':aim.kind);surface().showCross(surface().cellFromEvent(e),mode,2);}});
$('board').addEventListener('pointerleave',()=>{if(boardSurface)boardSurface.hideCross();});
$('board').addEventListener('pointerdown',e=>{swiped=false;if(!view||busy||aim||view.turn!=='left'||view.result)return;const pos=surface().cellFromEvent(e);if(pos)boardDrag={pos,x:e.clientX,y:e.clientY};});
$('board').addEventListener('pointerup',e=>{const d=boardDrag;boardDrag=null;if(!d||busy||aim)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.max(Math.abs(dx),Math.abs(dy))<$('board').clientWidth/24)return;const b={...d.pos};if(Math.abs(dx)>Math.abs(dy))b.c+=Math.sign(dx);else b.r+=Math.sign(dy);if(b.r<0||b.r>=6||b.c<0||b.c>=6)return;swiped=true;send('swap',{a:d.pos.r*6+d.pos.c,b:b.r*6+b.c});});
$('board').addEventListener('pointercancel',()=>{boardDrag=null;swiped=false;});
$('board').addEventListener('click',e=>{if(swiped){e.stopImmediatePropagation();swiped=false;}},true);
async function animateConfirmed(x,g){
 if(!x.view)return;
 const node=$('board'),grid=boardGrid,s=surface();
 try{
  if(x.playback?.length){
   await playBoardSteps({surface:s,grid:()=>grid,steps:x.playback,timing:boardTiming,sleep:boardSleep,sound:Sound,alive:()=>g===generation,onPhase:p=>{node.dataset.phase=p;},onHeal:side=>s.showRain($(side+'-name').closest('.fighter')),onRefill:on=>node.classList.toggle('refilling',on)});
   if(g===generation){
    const typ=grid.flat().map(t=>t?t.ti:-1),val=grid.flat().map(t=>t?t.value:0);
    if(typ.every((v,i)=>v===x.view.board.typ[i]&&val[i]===x.view.board.val[i]))boardKey=JSON.stringify(x.view.board);else boardKey=null;
   }
  }
 }finally{if(g===generation){delete node.dataset.phase;node.classList.remove('refilling');}}
}
function render(){
 if(!view)return;const left=view.fighters.left,right=view.fighters.right,can=!busy&&!view.result&&view.turn==='left';
 $('left-name').textContent=(factions[left.faction]||'Герой')+' · '+left.level+' ур.';$('right-name').textContent=view.opponent?.name||right.monsterId||'Противник';
 $('battle-title').textContent='Бой: '+$('right-name').textContent;$('enemy-ability').textContent=view.opponent?.ability?.name||'';
 hp('left-hp',left);hp('right-hp',right);counts('left-counts',left);counts('right-counts',right);
 $('turn').textContent=view.result?'Сражение окончено':view.turn==='left'?'Ваш ход':'Ход противника';
 $('turn').dataset.state=view.result?'finished':view.turn==='left'?'player':'enemy';
 $('left-name').closest('.fighter').dataset.active=String(!view.result&&view.turn==='left');
 $('right-name').closest('.fighter').dataset.active=String(!view.result&&view.turn==='right');
 renderSharedBoard(view.board,can);
 $('items').replaceChildren();for(const [key,n] of Object.entries(left.bag||{})){
 const [kind,tier]=key.split(':'),label=kind==='health'?'Лечение':kind==='power'?'Сила':kind==='stones'?'Камни':key;
 $('items').append(actButton(label+(tier?' · '+tier:''),()=>send('item',{key}),!can||n<=0,{mark:kind==='health'?'✚':kind==='stones'?'◇':'✦',meta:'В наличии: '+n,tone:kind==='health'?'heal':'item',id:'item-'+key,art:['health','power','stones'].includes(kind)?'art/items/elx-'+kind+'.webp':undefined}));
 }if(!$('items').childElementCount)$('items').append(el('p','Нет расходников','muted small'));
 $('spells').replaceChildren();for(const [spell,label] of Object.entries(spellNames)){const aimed=['fire','square','transmute','pierce','temper','chaos'].includes(spell);$('spells').append(actButton(label,()=>{if(aim?.spell===spell||(spell==='tide'&&aim?.kind==='tide')){cancelAim();return;}if(spell==='tide'){const present=[0,1,2].filter(k=>view.board.typ.includes(k));if(!present.length)return;aim={kind:'tide',from:null};selected=null;$('hint').textContent='Прилив: выберите исходный цвет на поле.';render();}else if(aimed){aim={kind:'cast',spell};selected=null;$('hint').textContent='Выберите цель: '+label;render();}else send('cast',{spell});},!can,{mark:spellMarks[spell],meta:aimedSpells.has(spell)?'Выбор на поле':'Без выбора цели',tone:spell==='heal'?'heal':'spell',active:aim?.spell===spell||(spell==='tide'&&aim?.kind==='tide'),id:spell,art:'art/spells/'+spell+'.webp'}));}
 const faction=factionArt[left.faction];$('spells').append(actButton(faction?.[0]||'Фракционный приём',()=>{if(left.faction==='elf'){if(aim?.kind==='faction'){cancelAim();return;}selected=null;aim={kind:'faction'};$('hint').textContent='Выберите цель Дикого роста';render();}else send('faction',{});},!can,{mark:'✦',meta:'Заряд: '+(left.charge||0),tone:'faction',active:aim?.kind==='faction',id:left.faction==='elf'?'faction-target':'faction',art:faction?'art/spells/ability-'+faction[1]+'.webp':undefined}));
 $('cancel-aim').hidden=!aim;$('board').classList.toggle('aiming',!!aim);
 const result=$('result');result.hidden=!view.result;
 if(view.result){const outcome=view.result.winner==='left'?'victory':view.result.winner==='right'?'defeat':'draw';if(result.dataset.outcome!==outcome){result.dataset.outcome=outcome;result.replaceChildren(el('span',outcome==='victory'?'✦':'◆','result-emblem'),el('strong',outcome==='victory'?'Победа!':outcome==='defeat'?'Поражение':'Ничья','result-title'),el('span','Испытание завершено','result-caption'));}}
}
function cell(i){if(busy||view.turn!=='left'||view.result)return;if(aim){const a=aim;if(a.kind==='tide'){const type=view.board.typ[i];if(![0,1,2].includes(type))return;if(a.from===null){a.from=type;$('hint').textContent='Прилив: выберите другой цвет на поле.';return;}if(type===a.from)return;aim=null;send('cast',{spell:'tide',from:a.from,to:type});return;}aim=null;send(a.kind,a.spell?{spell:a.spell,cell:i}:{cell:i});return;}if(selected===null){selected=i;render();return;}const a=selected;selected=null;if(a===i){render();return;}if(Math.abs(Math.floor(a/6)-Math.floor(i/6))+Math.abs(a%6-i%6)!==1){selected=i;render();return;}send('swap',{a,b:i});}
async function send(kind,payload){
 if(busy||!session||!view||view.turn!=='left'||view.result)return;busy=true;selected=null;aim=null;render();const g=generation;
 try{const x=await api('/api/action',{session,revision:view.revision,kind,payload});if(g!==generation)return;if(x.view){await animateConfirmed(x,g);if(g!==generation)return;acceptView(x.view,actionLabel(kind,payload),x.ok);}status(x.ok?'':errors[x.error]||x.error||'Действие недоступно');$('hint').textContent='Выберите два соседних камня.';}
 catch{status('Связь с локальным сервером потеряна.');}finally{if(g===generation){busy=false;render();enemyLoop(g);}}
}
async function enemyLoop(g){
 if(g!==generation||!session||!view||view.result||view.turn!=='right'||busy)return;
 busy=true;render();await new Promise(r=>setTimeout(r,420));if(g!==generation)return;
 try{const x=await api('/api/enemy',{session,revision:view.revision});if(g!==generation)return;if(x.view){await animateConfirmed(x,g);if(g!==generation)return;acceptView(x.view,'Противник · обмен камней',x.ok);}if(!x.ok){status(errors[x.error]||x.error);busy=false;render();return;}}
 catch{if(g===generation){status('Не удалось выполнить ход противника.');busy=false;render();}return;}
 if(g===generation){busy=false;render();enemyLoop(g);}
}
$('start').onclick=async()=>{if(!preview||preview.id!==chosen)return;const g=++generation,choice={...preview},appearance=$('hero-appearance').value;$('start').disabled=true;status('');try{const x=await api('/api/start',{faction:$('faction').value,heroLevel:clamp($('hero-level').value),monsterId:choice.id,monsterLevel:choice.level});if(g!==generation)return;if(!x.ok){status('Не удалось начать бой.');return;}session=x.session;view=x.view;boardKey=null;resetFeedback();$('hint').textContent='Выберите два соседних камня.';selected=null;aim=null;busy=false;$('hall').hidden=true;$('battle').hidden=false;applyHeroArt(view.fighters.left.faction,appearance,true);$('enemy-portrait').hidden=!choice.portraitUrl;if(choice.portraitUrl){$('enemy-portrait').src=choice.portraitUrl;$('enemy-portrait').alt=choice.name;}render();enemyLoop(g);}catch{status('Сервер недоступен.');}finally{if(g===generation)$('start').disabled=false;}};
$('cancel-aim').onclick=cancelAim;
$('back').onclick=()=>{generation++;delete $('board').dataset.phase;boardKey=null;boardDrag=null;session=null;view=null;busy=false;selected=null;aim=null;$('battle').hidden=true;$('hall').hidden=false;status('');};
$('expand-portrait').onclick=()=>{if(!preview?.portraitUrl)return;$('dialog-name').textContent=preview.name;$('dialog-image').src=preview.portraitUrl;$('dialog-image').alt=preview.name;$('portrait-dialog').showModal();};
$('close-portrait').onclick=()=>$('portrait-dialog').close();
$('reset-filters').onclick=()=>{$('family').value='';$('search').value='';renderCatalog();loadPreview();};
for(const [i,name] of tierNames.entries()){const b=el('button',String(i+1),'tier-choice tier-'+(i+1));b.type='button';b.dataset.tier=i+1;b.title=name+' · '+(i*10+1)+'–'+(i*10+10);b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(i===0));b.onclick=()=>setLevel(i*10+1);$('tier-buttons').append(b);}
$('faction').onchange=previewHero;$('hero-appearance').onchange=previewHero;
$('family').onchange=()=>{renderCatalog();loadPreview();};$('search').oninput=()=>{renderCatalog();loadPreview();};$('monster-level').oninput=e=>setLevel(e.target.value);$('level-number').onchange=e=>setLevel(e.target.value);
(async()=>{try{const x=await api('/api/catalog');if(!x.ok)throw Error();catalog=x.species;factions=x.factions;for(const [id,name] of Object.entries(factions)){const o=el('option',name);o.value=id;$('faction').append(o);}for(const family of [...new Set(catalog.map(m=>m.family))].sort()){const o=el('option',family);o.value=family;$('family').append(o);}previewHero();renderCatalog();await loadPreview();}catch{status('Не удалось загрузить бестиарий.');}})();
