'use strict';
window.openFriendRoom=function(){
  if(document.querySelector('#friend-room'))return;
  const box=document.createElement('dialog');
  box.id='friend-room';
  box.innerHTML=`<style>
  #friend-room{width:min(360px,88vw);box-sizing:border-box;padding:20px;border:1px solid #c7a363;border-radius:16px;background:linear-gradient(155deg,#263044,#111824);color:#fff3d5;box-shadow:0 20px 70px #0009;font:16px/1.4 system-ui;text-align:center}
  #friend-room::backdrop{background:#040713bb}
  #friend-room h2{font: bold 24px Georgia;margin:0 0 14px}
  #friend-room :is(input,button){box-sizing:border-box;width:100%;margin:5px 0;padding:11px;border-radius:9px;border:1px solid #b09057;font:inherit}
  #friend-room select{width:100%;padding:9px;background:#111621;color:white;border:1px solid #b09057;border-radius:8px}
  #friend-room .magic{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:5px}
  #friend-room .magic button{display:flex;align-items:center;gap:5px;margin:0;padding:5px;color:#f5e4be;background:#222937;font-size:12px;text-align:left;min-height:44px}
  #friend-room .magic img{width:32px;height:32px;object-fit:contain;flex-shrink:0}
  #friend-room .magic button{min-width:0;overflow-wrap:anywhere}
  #friend-room .magic button span{min-width:0}
  #friend-room .battle-layout > *{min-width:0}
  #friend-room .fighter{overflow-wrap:anywhere}
  #friend-room .turn-timer .tt-n{font-variant-numeric:tabular-nums}
  #friend-room .turn-timer.low{color:#ff5d5d}
  #friend-room .turn-clock-meta{font-size:12px;margin-bottom:4px}
  @media(max-width:680px){#friend-room .turn-timer .tt-lead{display:none}#friend-room .turn-timer.low{color:#ff8c7a}}
  #friend-room .result-panel{margin:10px 0;padding:12px;border:1px solid #c7a363;background:#222735;border-radius:9px}
  #friend-room .result-title{font:700 24px Georgia;color:#f3d49b}
  #friend-room .item-bag{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;font-size:13px}
  #friend-room .item-bag button{width:auto;margin:0;min-height:44px;padding:6px 10px;background:#24382e;color:#e0f5d5;display:flex;gap:5px;align-items:center;font-size:13px}
  #friend-room .item-bag img{width:28px;height:28px;object-fit:contain}
  #friend-room .item-bag button:disabled{opacity:.5}
  #friend-room .magic button:disabled{opacity:.45}
  #friend-room .magic button[aria-pressed=true]{outline:2px solid gold}
  #friend-room input{background:#111621;color:white}
  #friend-room button{background:#e7c88c;color:#231906;cursor:pointer;font-weight:bold}
  #friend-room button.secondary{background:transparent;color:#edd6aa}
  #friend-room [hidden]{display:none!important}
  #friend-room[data-battle=true]{width:min(1000px,96vw);max-height:94dvh;overflow:auto;padding:clamp(8px,2vw,20px)}
  #friend-room .battle-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.2fr) minmax(0,1fr);gap:12px;align-items:start}
  #friend-room .fighter{min-width:0;padding:8px;border:1px solid #675334;border-radius:8px;background:linear-gradient(145deg,#252832,#161a21)}
  #friend-room .fighter[data-active=true]{border-color:#e6bf77;box-shadow:0 0 12px #d7b46c55}
  #friend-room .portrait{width:100%;max-height:180px;object-fit:contain;display:block}
  #friend-room .hp{height:10px;background:#130e12;border:1px solid #675334;border-radius:5px;overflow:hidden}
  #friend-room .hp span{display:block;height:100%;background:linear-gradient(#db7968,#922c2c);transition:width .25s}
  #friend-room .hp-text{font-size:13px;margin:4px 0;font-variant-numeric:tabular-nums}
  #friend-room .counts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;font-size:12px}
  #friend-room .counts span{display:flex;align-items:center;justify-content:center;gap:2px;min-width:0}
  #friend-room .counts img{width:19px;height:19px;object-fit:contain}
  #friend-room .delta{min-height:1.4em;font-size:14px;font-weight:bold;color:#ff9c8c}
  #friend-room .delta[data-heal=true]{color:#80e6ac}
  #friend-room .grid{box-sizing:border-box;min-width:0;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:3px;padding:5px;aspect-ratio:1;background:#26211e url('/arena-art/gems/board.webp') center/cover;border:2px solid #80663e;border-radius:6px}
  #friend-room .grid button{position:relative;min-width:0;min-height:0;display:grid;place-items:center}
  #friend-room .grid img{display:block;width:100%;height:100%;min-height:0;object-fit:contain;pointer-events:none}
  #friend-room .grid .value{position:absolute;bottom:2px;right:2px;font:700 clamp(10px,2vw,15px) system-ui;background:#111b;color:white;padding:0 3px;border-radius:3px;pointer-events:none}
  #friend-room .grid button:disabled{cursor:default;opacity:1}
  #friend-room .changed{animation:arena-change .32s ease-out}
  @keyframes arena-change{from{filter:brightness(1.8);transform:scale(.9)}to{filter:brightness(1);transform:scale(1)}}
  @media(prefers-reduced-motion:reduce){#friend-room .changed{animation:none}#friend-room .hp span{transition:none}}
  @media(max-width:680px){#friend-room .battle-layout{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#friend-room .grid{grid-column:1/-1;grid-row:2;max-width:500px;width:100%;justify-self:center}#friend-room .fighter{padding:5px;display:grid;grid-template-columns:52px minmax(0,1fr);column-gap:4px;align-items:center}#friend-room .portrait{grid-row:1/5;max-height:82px}#friend-room .counts{grid-column:1/-1;grid-template-columns:repeat(4,minmax(0,1fr))}#friend-room .delta{grid-column:1/-1}#friend-room h2{font-size:20px}}
  #friend-room .grid button{margin:0;padding:0;aspect-ratio:1;background:#111b2c;font-size:24px;border-color:#46516a}
  #friend-room .grid button[aria-pressed=true]{outline:2px solid gold;background:#42506a}
  #friend-room .rune-mark{position:absolute;top:2px;left:2px;color:#ffdb84;background:#17120edd;border-radius:4px;padding:0 3px;font-size:clamp(11px,2vw,18px);pointer-events:none}
  #friend-room .rune-mark[data-owner=right]{color:#dac0ff}
  #friend-room .tactical-effects{grid-column:1/-1;display:flex;gap:3px;flex-wrap:wrap;justify-content:center;font-size:12px}
  #friend-room .tactical-effects span{padding:2px 5px;border:1px solid #9f8756;border-radius:4px}
  #friend-room .tactical-targets{grid-column:1/-1;display:flex;gap:5px;flex-wrap:wrap}
  #friend-room .tactical-targets button{flex:1;min-width:90px}
  #friend-room .battle-log{grid-column:1/-1;text-align:left;font-size:12px;color:#ebd9b5;background:#151b25;border:1px solid #675334;border-radius:6px;padding:5px 8px;max-height:120px;overflow:auto}
  #friend-room .battle-layout{position:relative}
  #friend-room .cascade-overlay{position:absolute;z-index:3;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(6,minmax(0,1fr));gap:3px;padding:5px;border:2px solid #80663e;box-sizing:border-box;border-radius:6px;background:#26211e url('/arena-art/gems/board.webp') center/cover;pointer-events:none;overflow:hidden}
  #friend-room .cascade-overlay .tile{position:relative;min-width:0;min-height:0;background:#111b2c;border:1px solid #46516a;border-radius:6px}
  #friend-room .cascade-overlay img{width:100%;height:100%;object-fit:contain;display:block}
  #friend-room .cascade-overlay .value{position:absolute;bottom:2px;right:2px;background:#111b;color:white;font-size:11px}
  #friend-room .cascade-overlay .matched{filter:brightness(1.7);box-shadow:inset 0 0 0 2px #ffe9ab}
  #friend-room .battle-log summary{cursor:pointer;font-weight:bold}
  #friend-room .battle-log ol{padding-left:20px;margin:4px 0}
  #friend-room .match-stats{grid-column:1/-1;text-align:left;font-size:12px;color:#ebd9b5;background:#151b25;border:1px solid #675334;border-radius:6px;padding:5px 8px}
  #friend-room .history-list{text-align:left;font-size:13px;max-height:40dvh;overflow:auto}
  #friend-room .history-list article{padding:8px 6px;border-bottom:1px solid #675334;overflow-wrap:anywhere}
  #friend-room .history-list small{display:block;color:#b9b3a8}
  #friend-room .match-stats summary{cursor:pointer;font-weight:bold}
  #friend-room .match-stats table{width:100%;border-collapse:collapse;table-layout:fixed;font-variant-numeric:tabular-nums}
  #friend-room .match-stats th,#friend-room .match-stats td{padding:3px 2px;border-bottom:1px solid #67533455;text-align:right;overflow-wrap:anywhere}
  #friend-room .match-stats :is(th,td):first-child{width:54%;text-align:left}
  #friend-room .stats-coverage{font-size:11px;color:#b9b3a8;margin:4px 0}
  #friend-room .grid .event-pulse{animation:arena-event .45s ease-out}
  @keyframes arena-event{0%{box-shadow:inset 0 0 0 2px #ffe9ab,0 0 10px #ffd470;filter:brightness(1.7)}100%{box-shadow:none;filter:none}}
  @media(prefers-reduced-motion:reduce){#friend-room .grid .event-pulse{animation:none}}
  </style><h2>Дружеская арена</h2><p role="status">Проверяем вход…</p>
  <section hidden><label>Народ<select aria-label="Народ"><option value="human">Люди</option><option value="dwarf">Гномы</option><option value="elf">Эльфы</option><option value="lizard">Ящеры</option></select></label><button data-action="search">Найти соперника</button><button data-action="create">Создать приглашение</button>
  <label>Есть код друга?<input maxlength="36" autocomplete="off" placeholder="Вставьте код"></label>
  <button data-action="accept">Присоединиться</button></section>
  <section hidden><input readonly aria-label="Код приглашения"><button data-action="copy">Скопировать код</button>
  <button class="secondary" data-action="cancel">Отменить приглашение</button></section>
  <section hidden class="search-panel"><p>Поиск живого соперника</p><button class="secondary" data-action="cancel-search">Отменить поиск</button></section>
  <div class="turn-timer turn-clock" hidden></div><div class="turn-clock-meta" hidden></div><div class="battle-layout" hidden><div class="fighter" data-seat="0"></div><div class="grid"></div><div class="fighter" data-seat="1"></div><div class="magic"></div><div class="item-bag" aria-label="Расходники"></div><details class="battle-log" hidden><summary>Последние события</summary><ol></ol></details><details class="match-stats" hidden><summary>Статистика боя</summary><p class="stats-coverage"></p><table><thead><tr><th scope="col">Показатель</th><th scope="col">Вы</th><th scope="col">Соперник</th></tr></thead><tbody></tbody></table></details><div class="tactical-targets" hidden><button data-action="seal">Отметить руны</button><button data-action="cw">↻ 90°</button><button data-action="ccw">↺ 90°</button></div><button class="secondary" data-action="cancel-aim" hidden>Отменить выбор цели</button></div><div class="result-panel" hidden><strong class="result-title"></strong><p class="rematch-status"></p><button data-action="rematch">Предложить реванш</button><button class="secondary" data-action="decline">Отказаться от реванша</button></div><button class="secondary" hidden data-action="surrender">Сдаться</button><button hidden data-action="leave">В главное меню</button>
  <button class="secondary" data-action="history" hidden>История сражений</button><div class="history-list" hidden aria-label="История сражений"></div><button class="secondary" data-action="close">Закрыть</button>`;
  const [idle,waiting,searching]=box.querySelectorAll('section'),[input,code]=box.querySelectorAll('input');
  const note=box.querySelector('p'),leave=box.querySelector('[data-action=leave]');
  const grid=box.querySelector('.grid'),battle=box.querySelector('.battle-layout');
  const surrender=box.querySelector('[data-action=surrender]'),resultPanel=box.querySelector('.result-panel'),rematch=box.querySelector('[data-action=rematch]'),decline=box.querySelector('[data-action=decline]');
  const colors=['sapphire','ruby','emerald','onyx'],names=['Сапфир','Рубин','Изумруд','Обсидиан'];
  const img=(path,alt='')=>Object.assign(document.createElement('img'),{src:'/arena-art/'+path,alt});
  const elem=(tag,cls,txt)=>{const n=document.createElement(tag);n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
  const magic=box.querySelector('.magic'),cancelAim=box.querySelector('[data-action=cancel-aim]'),faction=box.querySelector('select');
  const spellNames={lightning:'Шаровая молния',strike:'Удар',heal:'Целебный дождь',fire:'Огненный крест',square:'Захват',transmute:'Превращение',pierce:'Выпад',temper:'Закалка',chaos:'Хаос',tide:'Прилив',mirror:'Зеркало',sacrifice:'Жертва',fury:'Кулак ярости'};
  const abilities={human:['banner','Боевой стяг'],dwarf:['hammer','Рунный молот'],elf:['growth','Дикий рост'],lizard:['venom','Ядовитый укус']};
  const aimed=new Set(['fire','square','transmute','pierce','temper','chaos']);
  const bag=box.querySelector('.item-bag');
  const itemNames={block:'Блок',ricochet:'Рикошет',stones:'Камни',storm:'Гроза',venom:'Отрава',cunning:'Хитрость',scrollvenom:'Свиток отравы',scroll:'Свиток спешки',health:'Жизнь',leech:'Регенерация',scrollregen:'Свиток регенерации',swap:'Превращение',power:'Сила',fury:'Ярость',defense:'Броня',stoneskin:'Каменная кожа'};
  const tacticalNames={human:'Клятва возмездия',dwarf:'Резонанс рун',elf:'Лесной ветер',lizard:'Ядовитый укус'};
  const targetBar=box.querySelector('.tactical-targets');
  let previous,aim,pending=null,logAnimation=0,frameSerial=0,frameTimer=null,overlay=null;
  function cancelFrames(){
    frameSerial++;clearTimeout(frameTimer);frameTimer=null;overlay?.remove();overlay=null;
  }
  function animateFrames(data){
    cancelFrames();
    const pack=data.publicFrames;
    if(!tactical(data)||!previous||previous.id!==data.id||data.revision!==previous.revision+1||pack?.revision!==data.revision||!pack.frames?.length||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const serial=frameSerial,frames=pack.frames.slice(0,12),rect=grid.getBoundingClientRect(),parent=battle.getBoundingClientRect();
    if(rect.width<=0||rect.height<=0)return;
    const layer=overlay=elem('div','cascade-overlay');layer.setAttribute('aria-hidden','true');
    Object.assign(layer.style,{left:rect.left-parent.left+'px',top:rect.top-parent.top+'px',width:rect.width+'px',height:rect.height+'px'});
    battle.append(layer);
    let n=0;
    function play(){
      if(serial!==frameSerial||!box.open||document.hidden)return cancelFrames();
      if(n>=frames.length)return cancelFrames();
      const f=frames[n++],matched=new Set(f.cells||[]);
      layer.dataset.stage=f.stage;layer.dataset.revision=String(data.revision);
      layer.replaceChildren(...f.typ.map((t,i)=>{
        const tile=elem('div','tile');if(matched.has(i)&&f.stage==='match')tile.classList.add('matched');
        if(colors[t]){tile.append(img('gems/'+colors[t]+'.webp'));if(f.val[i]>1)tile.append(elem('span','value','×'+f.val[i]));}
        const rune=f.runes?.[i];if(rune){const mark=elem('span','rune-mark','ᚱ');mark.dataset.owner=rune.owner;tile.append(mark);}
        return tile;
      }));
      const positions=[...layer.children].map(n=>n.getBoundingClientRect());
      for(const [from,to] of f.moves||[]){
        const tile=layer.children[to],source=layer.children[from];if(!tile||!source||!tile.animate)continue;
        const a=positions[from],b=positions[to];
        tile.animate([{transform:'translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px)'},{transform:'translate(0,0)'}],{duration:120,easing:'ease-out'});
      }
      frameTimer=setTimeout(play,f.stage==='match'?150:110);
    }
    play();
  }
  const stopOnResize=()=>cancelFrames();
  window.addEventListener('resize',stopOnResize);
  document.addEventListener('visibilitychange',stopOnResize);
  const journal=box.querySelector('.battle-log'),statsPanel=box.querySelector('.match-stats');
  function renderMatchStats(data){
    const stats=data.matchStats;
    statsPanel.hidden=!tactical(data)||!stats||stats.version!==1||stats.throughRevision!==data.revision;
    if(statsPanel.hidden)return;
    if(previous?.id!==data.id)statsPanel.open=false;
    if(data.result)statsPanel.open=true;
    const mine=data.seat===0?'left':'right',foe=mine==='left'?'right':'left';
    const labels={swaps:'Успешные обмены',casts:'Применения магии',factions:'Национальные умения',items:'Расходники',waves:'Волны комбинаций',matchedCells:'Камни в волнах',areaCells:'Клетки магии области',extraActions:'Дополнительные действия',turnsPassed:'Передачи хода',invalidMoves:'Ошибочные обмены',timeouts:'Пропуски по времени',hpLost:'Потеря ОЗ (нетто)',hpGained:'Прирост ОЗ (нетто)',manaGained:'Прирост маны (нетто)',manaSpent:'Расход маны (нетто)'};
    statsPanel.querySelector('.stats-coverage').textContent=(stats.fromRevision===0?'С начала боя.':'Начиная с ревизии '+stats.fromRevision+' (предыдущие действия не учтены).')+' Изменения ОЗ и маны — по итогам отдельных действий, не полный урон или лечение.';
    statsPanel.querySelector('tbody').replaceChildren(...Object.entries(labels).map(([key,label])=>{
      const row=elem('tr',''),name=elem('th','',label);name.scope='row';
      row.append(name,elem('td','',String(stats[mine]?.[key]??0)),elem('td','',String(stats[foe]?.[key]??0)));return row;
    }));
    statsPanel.dataset.revision=String(data.revision);
  }
  function renderJournal(data){
    journal.hidden=!tactical(data);if(journal.hidden)return;
    const list=journal.querySelector('ol'),rows=[];
    const actor=s=>s===(data.seat===0?'left':'right')?'Вы':'Соперник';
    for(const r of (data.publicLog||[]).slice(-8)){
      const words=[];
      for(const e of r.events||[]){
        const who=actor(e.side);
        if(e.kind==='swap')words.push(who+': обмен');
        else if(e.kind==='spell')words.push(who+': '+(spellNames[e.spell]||'магия'));
        else if(e.kind==='faction')words.push(who+': национальное умение');
        else if(e.kind==='wave')words.push('Каскад '+e.step+' ('+e.cells.length+' камн.)');
        else if(e.kind==='extra'||e.kind==='wind-haste')words.push(who+': дополнительное действие');
        else if(e.kind==='rune-wave'&&e.resonated)words.push('Резонанс рун');
        else if(e.kind==='poison')words.push(who+': яд '+e.damage);
        else if(e.kind==='invalid-swap')words.push(who+': неверный ход');
        else if(e.kind==='timeout')words.push(who+': пропуск хода');
      }
      for(const side of ['left','right'])if(r.hp?.[side])words.push(actor(side)+': '+(r.hp[side]>0?'+':'')+r.hp[side]+' ОЗ');
      if(words.length)rows.push(elem('li','',words.join(' · ')));
    }
    list.replaceChildren(...rows.reverse());
    const serial=++logAnimation;
    if(previous?.id!==data.id||data.revision!==previous.revision+1||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const latest=(data.publicLog||[]).find(r=>r.revision===data.revision);
    const cells=new Set();
    for(const e of latest?.events||[]){
      if(e.kind==='swap'){cells.add(e.a);cells.add(e.b);}
      if(['wave','area'].includes(e.kind))for(const i of e.cells||[])cells.add(i);
    }
    requestAnimationFrame(()=>{if(serial!==logAnimation||!box.open)return;for(const i of cells){const n=grid.children[i];if(!n)continue;n.classList.remove('event-pulse');void n.offsetWidth;n.classList.add('event-pulse');n.addEventListener('animationend',()=>n.classList.remove('event-pulse'),{once:true});}});
  }
  const tactical=data=>data?.protocol===2;
  function targetUI(){
    const kind=aim?.target;targetBar.hidden=!kind;
    for(const b of targetBar.querySelectorAll('button')){b.hidden=kind==='runes'?b.dataset.action!=='seal':b.dataset.action==='seal';b.disabled=kind==='runes'?!aim?.cells?.length:aim?.cell===undefined;}
    for(const [i,n] of [...grid.children].entries())n.setAttribute('aria-pressed',String(kind==='runes'?aim.cells.includes(i):kind==='wind'&&aim.cell!==undefined&&[aim.cell,aim.cell+1,aim.cell+6,aim.cell+7].includes(i)));
  }
  function clearAim(){aim=undefined;selected=undefined;cancelAim.hidden=true;targetBar.hidden=true;for(const n of [...grid.children,...magic.children])n.setAttribute('aria-pressed','false');}
  function actions(data,active){
    magic.replaceChildren();bag.replaceChildren(elem('strong','','Расходники:'));clearAim();
    const stock=data.options?.items||[];
    if(!stock.length)bag.append(elem('span','','Пусто — соберите 5 камней в ряд'));
    for(const item of stock){const [kind,tier]=item.key.split(':');if(!itemNames[kind])continue;const b=elem('button','');b.type='button';b.dataset.item=item.key;b.disabled=!active||!item.ready;
      if(['health','power','stones'].includes(kind))b.append(img('items/elx-'+kind+'.webp'));
      b.append(elem('span','',itemNames[kind]+' '+tier+' · '+item.count));b.onclick=()=>{if(!busy){clearAim();run('item',{key:item.key,revision});}};bag.append(b);
    }
    for(const e of data.options?.effects||[])bag.append(elem('span','',itemNames[e.kind]+' · '+e.left+' х.'));

    const card=(key,label,ready,fn)=>{const b=elem('button','');b.type='button';b.dataset.spell=key;if(key==='tide')b.title="Преобразует камни одного цвета в другой, кроме обсидиана. Преобразованные камни участвуют в комбинациях, но не пополняют запас маны. Каскады заклинания не приносят эликсиров и свитков.";b.disabled=!active||!ready;b.append(img('spells/'+key+'.webp'),elem('span','',label));b.onclick=()=>{if(busy)return;clearAim();fn(b)};magic.append(b);return b;};
    const choose=(b,value,hint)=>{aim=value;b.setAttribute('aria-pressed','true');cancelAim.hidden=false;note.textContent=hint;};
    for(const s of data.options?.spells||[]){if(!spellNames[s.spell])continue;card(s.spell,spellNames[s.spell]+' · '+s.cost,s.ready,b=>{
      if(s.spell==='tide')choose(b,{kind:'cast',spell:s.spell,from:null},'Прилив: выберите исходный цвет');
      else if(aimed.has(s.spell))choose(b,{kind:'cast',spell:s.spell},'Выберите цель на поле');
      else run('cast',{spell:s.spell,revision});
    });}
    const f=data.fighters?.[data.seat===0?'left':'right'],a=abilities[f?.faction];
    if(a)card('ability-'+a[0],(tactical(data)?tacticalNames[f.faction]:a[1])+' · '+f.charge+'/'+data.options?.chargeNeed,data.options?.factionReady,b=>{
      if(tactical(data)&&f.faction==='dwarf'){choose(b,{kind:'faction',target:'runes',cells:[]},'Отметьте один или два свободных обсидиана');targetUI();}
      else if(tactical(data)&&f.faction==='elf'){choose(b,{kind:'faction',target:'wind'},'Выберите квадрат 2×2 и направление');targetUI();}
      else if(a[0]==='growth')choose(b,{kind:'faction'},'Выберите камень для Дикого роста');else run('faction',{revision});
    });
  }
  function fighter(seat,data){
    const side=seat===0?'left':'right',f=data.fighters?.[side],card=box.querySelector('[data-seat="'+seat+'"]');
    card.dataset.active=String(!data.result&&data.turn===side);
    const faction=['human','dwarf','elf','lizard'].includes(f?.faction)?f.faction:'human';
    const portrait=img('heroes/'+faction+'-m-portrait.webp');portrait.className='portrait';
    const title=elem('strong','',seat===data.seat?'Вы':'Соперник');
    const bar=elem('div','hp'),fill=elem('span','');const max=f?.max||data.hp[seat]||1;
    bar.setAttribute('role','meter');bar.setAttribute('aria-label','Здоровье');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(max));bar.setAttribute('aria-valuenow',String(Math.max(0,data.hp[seat])));
    fill.style.width=Math.max(0,Math.min(100,100*data.hp[seat]/max))+'%';bar.append(fill);
    const hp=elem('div','hp-text',data.hp[seat]+' / '+max),counts=elem('div','counts');
    colors.forEach((color,i)=>{const n=elem('span','');n.append(img('gems/'+color+'.webp',names[i]),document.createTextNode(String(f?.counts?.[color]||0)));counts.append(n)});
    const delta=previous&&previous.id===data.id?data.hp[seat]-previous.hp[seat]:0;
    const feedback=elem('div','delta',delta?(delta>0?'+':'')+delta+' ОЗ':'');feedback.dataset.heal=String(delta>0);if(delta)feedback.classList.add('changed');
    card.replaceChildren(portrait,title,bar,hp,counts,feedback);
    if(tactical(data)){const effects=elem('div','tactical-effects');
      if(f?.vow)effects.append(elem('span','','Клятва: '+(f.vow.phase==='guard'?'защита':'контратака')+' · '+f.vow.bank+' ОЗ · '+f.vow.turns+' х.'));
      for(const l of f?.poison?.layers||[])effects.append(elem('span','','Яд: '+l.dmg+' ОЗ · '+l.turns+' х.'));
      if(f?.haste)effects.append(elem('span','','Бонусное действие'));
      card.append(effects);
    }
  }
  let retries=0,timer,busy=false,id,last,revision,selected;
  const clock=box.querySelector('.turn-clock'),clockMeta=box.querySelector('.turn-clock-meta');
  let clockEnd=null,clockSide='',clockSkips='';
  function paintClock(){
    if(clockEnd===null){clock.hidden=clockMeta.hidden=true;return;}
    const seconds=Math.max(0,Math.ceil((clockEnd-performance.now())/1000));
    // The VPS bundle imports the exact renderer from original js/game.js.
    // Standalone automated browser fixture has no original game scripts.
    if(typeof window.PSRRenderNetworkTurnTimer==='function')window.PSRRenderNetworkTurnTimer(clock,seconds);
    else {
      clock.hidden=false;clock.setAttribute('role','timer');clock.setAttribute('aria-label','Ход истекает через '+seconds+' с');
      const lead=elem('span','tt-lead','Ход истекает через '),n=elem('b','tt-n',seconds+' с');
      lead.setAttribute('aria-hidden','true');n.setAttribute('aria-hidden','true');clock.replaceChildren(lead,n);
      clock.classList.toggle('low',seconds<=10);
    }
    clockMeta.hidden=false;clockMeta.textContent=clockSide+clockSkips+(seconds===0?' · обновляем…':'');
  }
  function syncClock(data){
    clockEnd=!data.result&&Number.isFinite(data.deadlineMs)&&Number.isFinite(data.serverNowMs)?performance.now()+Math.max(0,data.deadlineMs-data.serverNowMs):null;
    clockSide=data.turn===(data.seat===0?'left':'right')?'Ваш ход':'Ход соперника';
    const n=data.streaks?.[data.seat===0?'left':'right']?.skips;
    clockSkips=Number.isInteger(n)&&n>0?' · пропуски: '+n+'/3':'';
    paintClock();
  }
  const clockInterval=setInterval(paintClock,250);
  function draw(data){
    syncClock(data);
    const mine=data.seat===0?'left':'right',active=!data.result&&mine===data.turn;
    const outcome=data.result?(data.result.winner===mine?'Победа!':data.result.winner===('left'===mine?'right':'left')?'Поражение':'Ничья'):active?'Ваш ход':'Ход друга';
    note.textContent='Ваше место — '+(data.seat+1)+' · '+outcome+' · Моё здоровье '+data.hp[data.seat]+' · У друга '+data.hp[1-data.seat];
    resultPanel.hidden=!data.result;surrender.hidden=!!data.result;leave.hidden=!data.result;
    if(data.result){
      resultPanel.querySelector('.result-title').textContent=outcome+(data.result.reason==='surrender'?' · сдача':data.result.reason==='timeout-limit'?' · время истекло':'');
      const vote=data.rematch||{},closed=vote.mine==='declined'||vote.other==='declined';
      rematch.disabled=closed||vote.mine==='accepted';decline.disabled=closed;
      rematch.textContent=vote.other==='accepted'?'Принять реванш':'Предложить реванш';
      resultPanel.querySelector('.rematch-status').textContent=closed?'Реванш отклонён':vote.mine==='accepted'?'Ожидаем ответа соперника':vote.other==='accepted'?'Соперник предлагает реванш':'Можно сыграть ещё раз';
    }
    if(id===data.id&&revision===data.revision){if(aim)note.textContent=aim.target==='runes'?'Отметьте один или два свободных обсидиана':aim.target==='wind'?'Выберите квадрат 2×2 и направление':aim.spell==='tide'?(aim.from===null?'Прилив: выберите исходный цвет':'Прилив: выберите другой цвет'):'Выберите цель на поле';return;}
    fighter(0,data);fighter(1,data);
    selected=undefined;
    revision=data.revision;
    grid.dataset.revision=revision;
    const sameRoom=previous?.id===data.id&&grid.children.length===data.board.length;
    if(!sameRoom)grid.replaceChildren(...data.board.map(()=>document.createElement('button')));
    data.board.forEach((type,i)=>{
      const cell=grid.children[i],value=data.values?.[i]||1,rune=tactical(data)&&data.runes?.[i];
      const prevRune=sameRoom&&tactical(previous)&&previous.runes?.[i];
      const changed=!sameRoom||previous.board[i]!==type||previous.values?.[i]!==data.values?.[i];
      const runeChanged=(rune?.owner||null)!==(prevRune?.owner||null)||(rune?.turns||0)!==(prevRune?.turns||0);
      if(changed||runeChanged){
        cell.replaceChildren();
        if(colors[type]){cell.append(img('gems/'+colors[type]+'.webp'));if(value>1)cell.append(elem('span','value','×'+value));}
        else cell.textContent='?';
        if(rune){const mark=elem('span','rune-mark','ᚱ');mark.dataset.owner=rune.owner;mark.title='Руна · '+rune.turns+' х.';cell.append(mark);}
      }
      cell.dataset.type=type===null?'':String(type);
      cell.classList.toggle('changed',sameRoom&&changed);
      cell.onanimationend=()=>cell.classList.remove('changed');
      cell.disabled=!active;
      cell.setAttribute('aria-label',(names[type]||'Скрытый камень')+' ×'+value+', клетка '+(i+1));
      cell.onclick=()=>{
        if(busy)return;
        if(overlay){cancelFrames();return;}
        if(aim){
          if(aim.target==='runes'){if(type!==3||data.runes?.[i])return;const at=aim.cells.indexOf(i);if(at>=0)aim.cells.splice(at,1);else if(aim.cells.length<2)aim.cells.push(i);targetUI();return;}
          if(aim.target==='wind'){if(i>=30||i%6===5)return;aim.cell=i;targetUI();return;}
          if(aim.spell==='tide'){
            if(![0,1,2].includes(type))return;
            if(aim.from===null){aim.from=type;note.textContent='Прилив: выберите другой цвет';return;}
            if(type===aim.from)return;
            const from=aim.from;clearAim();return run('cast',{spell:'tide',from,to:type,revision});
          }
          const {kind,spell}=aim;clearAim();return run(kind,{spell,cell:i,revision});
        }
        if(selected!==undefined){
          grid.children[selected].setAttribute('aria-pressed','false');
          const a=selected;
          selected=undefined;
          if(a===i)return;
          if(Math.abs(a-i)===6||Math.abs(a-i)===1&&Math.floor(a/6)===Math.floor(i/6))return run('move',{a,b:i,revision});
        }
        selected=i;
        cell.setAttribute('aria-pressed','true');
      };
    });
    actions(data,active);renderJournal(data);renderMatchStats(data);animateFrames(data);previous=data;
  }
  document.body.append(box);
  box.onclose=()=>{cancelFrames();window.removeEventListener('resize',stopOnResize);document.removeEventListener('visibilitychange',stopOnResize);clearTimeout(timer);clearInterval(clockInterval);box.remove()};
  box.showModal();
  const historyButton=box.querySelector('[data-action=history]'),historyList=box.querySelector('.history-list');
  let historyLoading=false;
  async function loadHistory(){
    if(historyLoading||busy||last!=='idle'||!box.open)return;
    if(!historyList.hidden){historyList.hidden=true;return;}
    historyLoading=true;historyButton.disabled=true;
    try{
      const r=await fetch('/api/v1/arena',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'history'}),signal:AbortSignal.timeout(9000)});
      if(!r.ok)throw Error('history');
      const data=await r.json();if(!Array.isArray(data.history))throw Error('history');
      if(!box.open||last!=='idle')return;
      const factionLabel={human:'Люди',dwarf:'Гномы',elf:'Эльфы',lizard:'Ящеры'},reasonLabel={hp:'по здоровью',surrender:'сдача','timeout-limit':'по времени','invalid-limit':'ошибочные ходы'};
      historyList.replaceChildren(...data.history.slice(0,20).map(m=>{
        const side=m.seat===0?'left':'right',win=m.winner===side,card=elem('article','');
        card.append(elem('strong','',(win?'Победа':'Поражение')+' · '+(m.mode==='search'?'Арена равных':'Дружеский бой')),elem('small','',(factionLabel[m.factions?.[m.seat]]||'Герой')+' — '+(factionLabel[m.factions?.[1-m.seat]]||'Соперник')+' · '+(reasonLabel[m.reason]||m.reason)),elem('small','',new Date(m.finishedAt).toLocaleString('ru-RU')));
        if(m.eloPreview){const delta=m.eloPreview[side]-m.eloPreview.base;card.append(elem('small','', 'Пробный Elo от 1000: '+(delta>0?'+':'')+delta+' (не начислен)'));}
        return card;
      }));
      if(!data.history.length)historyList.append(elem('p','','Пока нет завершённых сражений.'));
      historyList.hidden=false;
    }catch{if(box.open&&last==='idle'){historyList.replaceChildren(elem('p','','Не удалось загрузить историю. Повторите попытку.'));historyList.hidden=false;}}
    finally{historyLoading=false;historyButton.disabled=false;}
  }
  async function run(action,move){
    if(busy||!box.open)return;
    if(action!=='status')cancelFrames();
    clearTimeout(timer);
    busy=true;
    const mutation=['move','cast','faction','item'].includes(action)&&tactical(previous);
    if(mutation&&!pending)pending={action,move:{...move,requestId:crypto.randomUUID()},id};
    if(action==='status'&&pending){action=pending.action;move=pending.move;}
    else if(mutation)move=pending.move;
    try{
      const r=await fetch('/api/v1/arena',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,id:pending?.id||id,...move,...(['create','accept','search'].includes(action)?{faction:faction.value}:{}),code:action==='accept'?input.value.trim():code.value}),
        signal:AbortSignal.timeout(9000)});
      if(!box.open)return;
      if(r.status<500&&!r.ok)pending=null;
      if(['move','cast','faction','item','surrender','leave','rematch','decline','search','cancel-search'].includes(action)&&[409,422].includes(r.status)){
        clearAim();
        note.textContent=r.status===422?(action==='move'?'Выберите обмен, который соберёт линию.':'Действие недоступно: проверьте цель, камни и заряд.'):'Обновляем поле…';
        timer=setTimeout(()=>run('status'),900);
        return;
      }
      if(r.status===409){
        note.textContent='Код недействителен или уже использован. Проверьте, что это приглашение другого игрока.';
        if(last!=='idle')timer=setTimeout(()=>run('status'),1800);
        return;
      }
      if(!r.ok)throw Error(r.status===401?'login':'offline');
      const data=await r.json();
      if(!['waiting','idle','paired','searching'].includes(data.state))throw Error();
      pending=null;
      retries=0;
      idle.hidden=data.state!=='idle';
      historyButton.hidden=data.state!=='idle'||!data.historyAvailable;if(historyButton.hidden)historyList.hidden=true;
      waiting.hidden=data.state!=='waiting';
      searching.hidden=data.state!=='searching';
      box.querySelector('h2').textContent=data.state==='paired'&&data.mode==='search'?'Арена равных':'Дружеская арена';
      leave.hidden=surrender.hidden=resultPanel.hidden=true;
      battle.hidden=data.state!=='paired';
      box.dataset.battle=String(!battle.hidden);
      if(battle.hidden){cancelFrames();revision=undefined;previous=undefined;clockEnd=null;paintClock();}
      if(data.state==='waiting'){
        code.value=data.code;
        note.textContent='Передайте код другу. Осталось '+data.seconds+' с.';
      }else if(data.state==='searching'){
        note.textContent='Ищем живого соперника… '+data.seconds+' с.';
      }else if(data.state==='paired'){
        draw(data);
      }else{
        input.value=code.value='';
        note.textContent=last==='paired'?'Комната закрыта.':last==='waiting'?'Приглашение больше не действует.':last==='searching'?'Поиск завершён. Можно начать новый.':'Код действует пять минут.';
      }
      id=data.id;last=data.state;
      if(idle.hidden)timer=setTimeout(()=>run('status'),3000);
    }catch(e){
      cancelFrames();clockEnd=null;paintClock();
      battle.hidden=idle.hidden=waiting.hidden=searching.hidden=leave.hidden=surrender.hidden=resultPanel.hidden=true;
      if(e.message!=='login'&&box.open&&retries<20){
        note.textContent='Связь прервалась. Проверяем состояние комнаты…';
        // Legacy commands are never replayed. v2 retains the original request ID in memory.
        timer=setTimeout(()=>run('status'),Math.min(10000,1500*2**retries++));
        return;
      }
      note.textContent=e.message==='login'?'Войдите через личный кабинет и откройте арену снова.':'Нет связи с ареной. Откройте её повторно.';
    }finally{busy=false}
  }
  box.onclick=async e=>{
    const action=e.target.dataset.action;
    if(!action)return;
    if(['seal','cw','ccw'].includes(action)){
      if(busy||!aim)return;
      const payload=action==='seal'&&aim.target==='runes'&&aim.cells.length?{cells:[...aim.cells]}:aim.target==='wind'&&aim.cell!==undefined?{cell:aim.cell,dir:action==='cw'?1:-1}:null;
      if(!payload)return;clearAim();return run('faction',{...payload,revision});
    }
    if(action==='cancel-aim'){clearAim();note.textContent='Ваш ход';return;}
    if(action==='close')return box.close();
    if(action==='history')return loadHistory();
    if(action==='copy'){
      try{await navigator.clipboard.writeText(code.value);note.textContent='Код скопирован'}
      catch{code.select();note.textContent='Скопируйте выделенный код'}
      return;
    }
    if(action==='accept'&&!input.value.trim()){input.focus();return}
    if(action==='surrender'&&!window.confirm('Сдаться и засчитать поражение?'))return;
    if(['surrender','leave','rematch','decline'].includes(action))return run(action,{revision});
    run(action);
  };
  run('status');
};
