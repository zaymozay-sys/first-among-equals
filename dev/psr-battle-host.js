'use strict';
// PSR selection hub. The original battle client is not modified.
const PSR_FACS=['human','dwarf','elf','lizard'];
const PSRLevel=v=>Math.max(1,Math.min(100,Math.floor(Number(v)||1)));
const PSRFac=v=>PSR_FACS.includes(v)?v:'dwarf';
const PSRGender=v=>v==='f'||v==='female'?'f':'m';
const PSRName=v=>String(v||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,32)||'Герой';
function PSRHeroParams(q){const saved=PSRHeroStore.read()||{};return {name:PSRName(q.get('name')??saved.name),faction:PSRFac(q.get('faction')??saved.faction),gender:PSRGender(q.get('gender')??saved.gender),level:PSRLevel(q.get('level')??saved.level)};}
function PSRPrepare(){
 window.PSRLoading?.set(40,'Подготовка героя…');
 Profile.sandbox(true);
 const q=new URLSearchParams(location.search),d=Profile.data;
 const chosen=PSRHeroParams(q);d.name=chosen.name;d.faction=chosen.faction;d.gender=chosen.gender;d.xp=Hero.totalFor(chosen.level);d.petStay=true;
 d.tutorial=Object.assign(d.tutorial||{},{done:true,step:null});d.testX10=false;d.testAllSpells=false;
}
function PSRHome(){
 const q=new URLSearchParams(location.search),keep=new URLSearchParams();
 for(const k of ['name','faction','gender','level','opponentFaction','opponentGender','opponentLevel','monster','monsterLevel'])if(q.has(k))keep.set(k,q.get(k));
 keep.set('arena',q.get('mode')||'hero');
 window.PSRLoading.navigate(keep.toString(),'Возвращение в зал…');
}
function PSRStart(){
 const q=new URLSearchParams(location.search),mode=q.get('mode')||(!q.has('arena')&&q.has('monster')?'monster':'');
 window.PSRLoading?.set(65,mode?'Подготовка арены…':'Подготовка зала…');
 MapView.returnFromBattle=PSRHome;
 if(typeof Screens!=='undefined'&&Screens.isOpen)Screens.close();
 document.getElementById('splash')?.remove();
 if(mode==='hero'){
  const faction=PSRFac(q.get('opponentFaction')),gender=PSRGender(q.get('opponentGender')),level=PSRLevel(q.get('opponentLevel'));
  MapView.startSpecial({id:'bandit',tier:Tiers.tierOfLevel(level),arena:{nick:Factions.heroTitle(faction,gender),faction,gender,level,ai:level,seed:1}});
 }else if(mode==='monster'){
  const id=Object.hasOwn(Bestiary.MONSTERS,q.get('monster'))?q.get('monster'):'rat',lvl=PSRLevel(q.get('monsterLevel'));
  MapView.startTraining(id,Tiers.tierOfLevel(lvl),{lvl});
 }else{
  PSRSelection(q);document.documentElement.dataset.psrOriginal='lobby';return;
 }
 document.documentElement.dataset.psrMode=mode;
 document.documentElement.dataset.psrOriginal='ready';
}
function PSRSelection(q){
 document.body.classList.add('psr-lobby');document.body.classList.remove('mode-battle');document.body.classList.add('mode-map');
 const make=(tag,attrs={},content='')=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);n.textContent=content;return n;};
 const root=make('main',{id:'psr-lobby'}),head=make('header',{class:'psr-heading'}),crest=make('div',{class:'psr-crest','aria-hidden':'true'},'ПСР'),h=make('h1',{},'Первый среди равных');head.append(crest,h,make('p',{class:'psr-intro'},'Выбор противника'));root.append(head);head.hidden=true;
 const form=make('form',{id:'psr-prepare',hidden:''}),own=make('section',{class:'psr-panel'}),ownFields=make('div',{class:'psr-fields'});own.append(make('h2',{},'Ваш герой'),ownFields);
 const field=(parent,label,id,type,items,value)=>{
  const wrap=make('label',{for:id},label);let input;
  if(type==='select'){input=make('select',{id,name:id});for(const [v,t] of items)input.append(make('option',{value:v},t));input.value=value;}
  else{input=make('input',{id,name:id,type,min:1,max:100,value});}
  wrap.append(input);parent.append(wrap);return input;
 };
 const facOptions=PSR_FACS.map(k=>[k,Factions.get(k).name]),genders=[['m','Мужской'],['f','Женский']];
 const chosen=PSRHeroParams(q),nameLabel=make('label',{for:'psr-hero-name'},'Имя героя'),nameInput=make('input',{id:'psr-hero-name',name:'heroName',type:'text',maxlength:'32',value:chosen.name});nameLabel.append(nameInput);ownFields.append(nameLabel);
 const faction=field(ownFields,'Народ','faction','select',facOptions,chosen.faction),gender=field(ownFields,'Пол','gender','select',genders,chosen.gender),level=field(ownFields,'Тренировочный уровень','level','number',null,chosen.level);
 const currentHero=()=>({name:PSRName(nameInput.value),faction:PSRFac(faction.value),gender:PSRGender(gender.value),level:PSRLevel(level.value)});
 const saveRow=make('div',{class:'psr-hero-save'}),saveHero=make('button',{type:'button',id:'psr-save-hero',class:'psr-small-action'},'Сохранить героя'),loadHero=make('button',{type:'button',id:'psr-load-hero',class:'psr-small-action'},'Восстановить сохранённого'),saveStatus=make('p',{id:'psr-save-status',role:'status'},PSRHeroStore.read()?'Есть локальное сохранение.':'Герой ещё не сохранён.');saveRow.append(saveHero,loadHero,saveStatus);own.append(saveRow);
 loadHero.disabled=!PSRHeroStore.read();
 saveHero.onclick=()=>{const v=currentHero();nameInput.value=v.name;level.value=v.level;updateOwn();const ok=PSRHeroStore.write(v);saveStatus.textContent=ok?'Герой сохранён в этом браузере.':'Не удалось сохранить героя: хранилище браузера недоступно.';loadHero.disabled=!PSRHeroStore.read();};
 loadHero.onclick=()=>{const v=PSRHeroStore.read();if(!v){saveStatus.textContent='Сохранение не найдено.';loadHero.disabled=true;return;}nameInput.value=v.name;faction.value=v.faction;gender.value=v.gender;level.value=v.level;updateOwn();saveStatus.textContent='Сохранённый герой восстановлен.';};
 const ownPic=make('div',{class:'psr-portrait'});own.prepend(ownPic);
 const ownStats=make('p',{class:'psr-summary',id:'own-summary'}),heroDetails=make('div',{id:'psr-hero-details'}),heroIdentity=make('div',{class:'psr-hero-identity'}),heroTitle=make('h3',{id:'psr-hero-title'}),heroNation=make('p',{id:'psr-hero-nation'}),heroDesc=make('p',{id:'psr-hero-desc'}),heroTier=make('p',{id:'psr-hero-tier'}),heroAbility=make('section',{class:'psr-hero-ability'}),abilityTitle=make('h3',{id:'psr-hero-ability-name'}),abilityDesc=make('p',{id:'psr-hero-ability-desc'}),heroGrid=make('dl',{class:'psr-hero-stats','aria-label':'Базовые характеристики без экипировки'}),heroXP=make('p',{id:'psr-hero-xp'}),heroNote=make('p',{class:'psr-section-status'},'Предпросмотр без экипировки, талантов, медалей и активных эффектов. Сохранение содержит только настройки тренировочного героя. Опыт, предметы и награды за бои пока не сохраняются.');
 heroIdentity.append(heroTitle,heroNation,heroTier,heroDesc);heroAbility.append(abilityTitle,abilityDesc);heroDetails.append(heroIdentity,heroGrid,heroAbility,heroXP,heroNote);own.append(ownStats,heroDetails);
 const statDefs=[['health','Здоровье',''],['power','Сила',''],['defense','Броня',''],['initiative','Проворство','%'],['block','Блок','%'],['ricochet','Рикошет','%'],['fury','Ярость','%'],['cunning','Хитрость','%'],['venom','Отрава','%'],['leech','Шанс регенерации','%'],['leechPower','Сила регенерации','%']];
 function heroPic(f,g){return Art.portrait(Factions.heroKind(f,g));}
 function updateOwn(){const id=PSRFac(faction.value),g=PSRGender(gender.value),l=PSRLevel(level.value),fac=Factions.get(id),title=Factions.heroTitle(id,g),tier=Tiers.get(Hero.tierFor(l));
 const preview=Combat.heroPreview(Hero.baseHp(l),Hero.dmgMult(l),Factions.statsAt(id,Hero.tierFloat(l)));
 ownPic.innerHTML=heroPic(id,g);ownStats.textContent=PSRName(nameInput.value)+' · '+title+' · уровень '+l+' · здоровье '+preview.max;
 heroTitle.textContent=title;heroNation.textContent=fac.name+' · '+fac.people;heroDesc.textContent=fac.desc;heroTier.textContent='Уровень '+l;heroTier.style.color=tier.color;
 abilityTitle.textContent=fac.ability.name;abilityDesc.textContent=fac.ability.desc;
 heroGrid.replaceChildren(...statDefs.map(([key,label,suffix])=>{const value=key==='health'?preview.max:key==='power'?Combat.basePower(preview):key==='defense'?Combat.armorOf(preview):preview.stats[key]||0;const cell=make('div',{class:'psr-hero-stat'});cell.append(make('dt',{},label),make('dd',{'data-stat':key},String(value)+suffix));return cell;}));
 heroXP.textContent=l>=Hero.MAX_LEVEL?'Максимальный уровень':'Опыт для следующего уровня: '+Hero.need(l).toLocaleString('ru-RU')+' (по шкале ХМ)';
 }
 nameInput.oninput=faction.onchange=gender.onchange=level.oninput=updateOwn;level.onchange=()=>{level.value=PSRLevel(level.value);updateOwn();};updateOwn();form.append(own);
 const hall=make('section',{id:'psr-arena-hall','aria-label':'Выбор противника'}),scene=make('div',{class:'psr-approved-scene'}),full=make('img',{id:'psr-approved-art',src:'art/psr/approved-hall.webp',width:'1672',height:'941',alt:'ПСР — Первый среди равных. Золотой зал с двумя аренами.'});
 const mobileTitle=make('img',{class:'psr-mobile-title',src:'art/psr/approved-title.png',alt:'ПСР — Первый среди равных. Выбор противника.'});
 const heroTab=make('button',{type:'button',id:'arena-hero',class:'psr-scene-hit','aria-label':'Арена героев — выбрать соперника'}),monsterTab=make('button',{type:'button',id:'arena-monster',class:'psr-scene-hit','aria-label':'Арена монстров — выбрать противника'});
 heroTab.append(make('img',{src:'art/psr/approved-heroes.png',class:'psr-mobile-panel',alt:''}));
 monsterTab.append(make('img',{src:'art/psr/approved-monsters.png',class:'psr-mobile-panel',alt:''}));
 scene.append(full,mobileTitle,heroTab,monsterTab);hall.append(scene,make('p',{class:'psr-hall-note'},'Тренировочная версия: две арены против ИИ. Рейтинг, награды и развитие пока не начисляются.'));
 root.append(hall);
 const section=make('section',{id:'psr-section',class:'psr-panel',hidden:'','aria-labelledby':'psr-section-title'}),sectionTitle=make('h2',{id:'psr-section-title',tabindex:'-1'}),sectionBody=make('div',{id:'psr-section-body'});section.append(sectionTitle,sectionBody);
 const nav=make('nav',{id:'psr-bottom-nav','aria-label':'Главное меню'});
 const destinations=[['back','Назад'],['hero','Герой'],['gear','Снаряжение'],['talents','Таланты'],['battle','Бой'],['quests','Задания'],['rating','Рейтинг'],['chronicle','Летопись'],['settings','Настройки']];
 const navButtons={};for(const [id,title] of destinations){const button=make('button',{type:'button','data-section':id,'aria-label':title});button.append(make('img',{class:'psr-nav-art',src:'art/psr/nav-'+id+'.png',alt:'',decoding:'async'}),make('span',{class:'psr-nav-label'},title));button.onclick=()=>navigate(id);navButtons[id]=button;nav.append(button);}
 const back=make('button',{type:'button',id:'psr-back-hall',class:'psr-small-action'},'← Вернуться в зал');form.prepend(back);
 const hero=make('section',{class:'psr-panel',id:'hero-arena'}),hf=make('div',{class:'psr-fields'}),hp=make('div',{class:'psr-portrait'});
 hero.append(hp,make('h2',{},'Герой против героя'),make('p',{},'Выберите народ, пол и уровень соперника. Пока противником управляет оригинальный ИИ ХМ.'),hf);
 const opponentFaction=field(hf,'Народ соперника','opponentFaction','select',facOptions,q.has('opponentFaction')?PSRFac(q.get('opponentFaction')):'human'),opponentGender=field(hf,'Пол соперника','opponentGender','select',genders,PSRGender(q.get('opponentGender'))),opponentLevel=field(hf,'Уровень соперника','opponentLevel','number',null,q.has('opponentLevel')?PSRLevel(q.get('opponentLevel')):level.value);
 const heroCards=make('div',{class:'psr-faction-grid',role:'group','aria-label':'Народ соперника'}),heroSummary=make('p',{id:'hero-summary',class:'psr-summary'}),heroRandom=make('button',{type:'button',id:'random-hero',class:'psr-small-action'},'Случайный герой');
 hero.insertBefore(heroCards,hf);hero.append(heroSummary,heroRandom);
 for(const [id,name] of facOptions){const b=make('button',{type:'button',class:'psr-faction-card','data-faction':id});const pic=make('span',{class:'psr-faction-art'});b.append(pic,make('span',{},name));b.onclick=()=>{opponentFaction.value=id;updateHero();};heroCards.append(b);}
 function updateHero(){
 hp.innerHTML=heroPic(opponentFaction.value,opponentGender.value);
 for(const b of heroCards.children){b.querySelector('.psr-faction-art').innerHTML=heroPic(b.dataset.faction,opponentGender.value);b.setAttribute('aria-pressed',String(b.dataset.faction===opponentFaction.value));}
 const l=PSRLevel(opponentLevel.value);heroSummary.textContent=Factions.heroTitle(opponentFaction.value,opponentGender.value)+' · базовое здоровье '+Hero.baseHp(l)+' · уровень '+l;
 }
 opponentFaction.onchange=opponentGender.onchange=opponentLevel.oninput=updateHero;
 heroRandom.onclick=()=>{opponentFaction.value=PSR_FACS[Math.floor(Math.random()*PSR_FACS.length)];opponentGender.value=Math.random()<.5?'m':'f';opponentLevel.value=PSRLevel(level.value);updateHero();};updateHero();
 const monster=make('section',{class:'psr-panel',id:'monster-arena'}),mf=make('div',{class:'psr-fields'}),mp=make('div',{class:'psr-portrait'}),desc=make('p',{id:'monster-description'}),search=make('input',{id:'monster-search',type:'search',placeholder:'Поиск по названию','aria-label':'Поиск монстра'});
 monster.append(mp,make('h2',{},'Герой против монстра'),search,desc,mf);
 const entries=Object.entries(Bestiary.MONSTERS).sort((a,b)=>a[1].name.localeCompare(b[1].name,'ru'));
 const mon=field(mf,'Монстр','monster','select',entries.map(([id,m])=>[id,m.name]),Object.hasOwn(Bestiary.MONSTERS,q.get('monster'))?q.get('monster'):'rat'),ml=field(mf,'Уровень монстра','monsterLevel','number',null,q.has('monsterLevel')?PSRLevel(q.get('monsterLevel')):level.value);
 const families=[...new Set(entries.map(([,m])=>m.family))].sort((a,b)=>a.localeCompare(b,'ru'));
 const filter=field(mf,'Семейство','monster-family','select',[['','Все семейства'],...families.map(x=>[x,x])],'');
 const catalog=make('div',{class:'psr-monster-grid',id:'monster-catalog',role:'group','aria-label':'Каталог монстров'}),count=make('p',{id:'monster-count',class:'psr-summary'}),random=make('button',{type:'button',id:'random-monster',class:'psr-small-action'},'Случайный монстр');
 monster.append(count,catalog,random);
 const visible=()=>entries.filter(([,m])=>(!filter.value||m.family===filter.value)&&m.name.toLowerCase().includes(search.value.trim().toLowerCase()));
 function updateMonster(){const id=mon.value,m=Bestiary.MONSTERS[id];if(!m){mp.replaceChildren();desc.textContent='Нет подходящих монстров';return;}const l=PSRLevel(ml.value),color=Tiers.get(Tiers.tierOfLevel(l)).color,sc=Bestiary.scaledAt(id,l,1,PSRLevel(level.value)),ability=Bestiary.ability(id)||{};mp.innerHTML=Art.hasMonster(id)?Art.monster(id,color):'';desc.textContent=m.name+' · '+m.family+' · базовое здоровье '+sc.hp+' · '+(ability.name||'');if(ability.desc)desc.title=ability.desc;else desc.removeAttribute('title');for(const b of catalog.children)b.setAttribute('aria-pressed',String(b.dataset.monster===id));}
 function rebuildCatalog(){const old=mon.value,list=visible();mon.replaceChildren(...list.map(([id,m])=>make('option',{value:id},m.name)));if(list.some(([id])=>id===old))mon.value=old;
 catalog.replaceChildren(...list.map(([id,m])=>{const b=make('button',{type:'button',class:'psr-monster-card','data-monster':id}),pic=make('span',{class:'psr-monster-art'});if(Art.hasMonster(id)){const img=make('img',{src:Art.url('monsters/'+id),alt:'',loading:'lazy',decoding:'async'});pic.append(img);}b.append(pic,make('span',{},m.name));b.onclick=()=>{mon.value=id;updateMonster();};return b;}));
 count.textContent='Найдено: '+list.length;random.disabled=!list.length;updateMonster();}
 mon.onchange=ml.oninput=updateMonster;search.oninput=filter.onchange=rebuildCatalog;
 random.onclick=()=>{const list=visible();if(!list.length)return;mon.value=list[Math.floor(Math.random()*list.length)][0];ml.value=PSRLevel(level.value);updateMonster();};
 rebuildCatalog();form.append(hero,monster);
 const go=make('button',{type:'submit',id:'psr-start'},'Начать бой');form.append(go,make('p',{class:'psr-build-note'},'Тренировочная сборка · соперниками управляет ИИ · награды и рейтинг пока не начисляются'));let mode='hero';
 function setMode(m){mode=m;hero.hidden=m!=='hero';monster.hidden=m!=='monster';heroTab.setAttribute('aria-pressed',String(m==='hero'));monsterTab.setAttribute('aria-pressed',String(m==='monster'));}
 let current='battle';const history=[];
 function restoreOwn(){if(own.parentElement!==form)form.insertBefore(own,hero);}
 function active(id){current=id;for(const [key,b] of Object.entries(navButtons)){if(key===id||(id==='prepare'&&key==='battle'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}navButtons.back.disabled=history.length===0;}
 function showHall(){restoreOwn();section.hidden=true;hall.hidden=false;form.hidden=true;head.hidden=true;document.body.classList.add('psr-hall-view');scene.append(nav);active('battle');window.scrollTo(0,0);}
 function showArena(m){restoreOwn();setMode(m);section.hidden=true;hall.hidden=true;form.hidden=false;head.hidden=false;document.body.classList.remove('psr-hall-view');root.append(nav);active('prepare');window.scrollTo(0,0);back.focus({preventScroll:true});}
 const descriptions={
 gear:['Оружейная','Экипировка, комплекты, руны, инкрустация и улучшения будут объединены здесь.','В тренировочной сборке нет постоянного инвентаря или торговли.'],
 talents:['Таланты','Здесь будет развитие героя по направлениям атаки, защиты и ловкости.','Распределение очков и сохранение талантов пока не подключены.'],
 quests:['Задания','Здесь будут доступны испытания и боевые задания.','Активных заданий нет: система заданий ещё не подключена.'],
 rating:['Рейтинг','Рейтинговых поединков пока нет.','Бои против ИИ не изменяют PvP-рейтинг. Рейтинг, сезоны и ранги появятся после подключения соревновательного режима.'],
 chronicle:['Летопись','История боёв, медали и рекорды героя.','Тренировочные бои пока не сохраняются в летописи.'],
 settings:['Настройки','Режим: локальная тренировка против ИИ.','Язык интерфейса: русский. Настройки звука и профиля пока не подключены.']
 };
 function showSection(id){restoreOwn();hall.hidden=true;form.hidden=true;head.hidden=false;section.hidden=false;document.body.classList.remove('psr-hall-view');sectionBody.replaceChildren();root.append(nav);active(id);
 if(id==='hero'){sectionTitle.textContent='Герой';sectionBody.append(make('p',{},'Настройте тренировочного героя. Выбранные параметры будут использованы в обеих аренах.'),own);}
 else{const [title,intro,status]=descriptions[id];sectionTitle.textContent=title;sectionBody.append(make('p',{},intro),make('p',{class:'psr-section-status'},status));}
 window.scrollTo(0,0);sectionTitle.focus({preventScroll:true});}
 function open(id){if(id==='battle')showHall();else if(id==='prepare')showArena(mode);else showSection(id);}
 function navigate(id){if(id==='back'){if(history.length)open(history.pop());return;}if(id===current)return;history.push(current);if(history.length>30)history.shift();open(id);}
 function chooseArena(m){if(current!=='prepare')history.push(current);showArena(m);}
 heroTab.onclick=()=>chooseArena('hero');monsterTab.onclick=()=>chooseArena('monster');back.onclick=()=>{history.length=0;showHall();};
 root.append(form,section);document.body.append(root);
 if(q.has('arena')){history.push('battle');showArena(q.get('arena')==='monster'?'monster':'hero');}else{setMode('hero');showHall();}
 form.onsubmit=e=>{e.preventDefault();if(mode==='monster'&&!Object.hasOwn(Bestiary.MONSTERS,mon.value))return;const p=new URLSearchParams({mode,name:PSRName(nameInput.value),faction:faction.value,gender:gender.value,level:String(PSRLevel(level.value))});if(mode==='hero'){p.set('opponentFaction',opponentFaction.value);p.set('opponentGender',opponentGender.value);p.set('opponentLevel',String(PSRLevel(opponentLevel.value)));}else{p.set('monster',mon.value);p.set('monsterLevel',String(PSRLevel(ml.value)));}window.PSRLoading.navigate(p.toString(),'Подготовка арены…');};
}
