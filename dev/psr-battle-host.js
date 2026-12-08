'use strict';
// PSR selection hub. The original battle client is not modified.
const PSR_FACS=['human','dwarf','elf','lizard'];
const PSRLevel=v=>Math.max(1,Math.min(100,Math.floor(Number(v)||1)));
const PSRFac=v=>PSR_FACS.includes(v)?v:'dwarf';
const PSRGender=v=>v==='f'||v==='female'?'f':'m';
const PSRName=v=>String(v||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,32)||'Герой';
function PSRHeroParams(q){const saved=PSRHeroStore.read()||{};return {name:PSRName(q.get('name')??saved.name),faction:PSRFac(q.get('faction')??saved.faction),gender:PSRGender(q.get('gender')??saved.gender),level:PSRLevel(q.get('level')??saved.level)};}
// Only combat-relevant slots; pet leash and travel compass remain deferred.
const PSRGearSlots=Gear.SLOTS.filter(s=>!['leash','compass'].includes(s));
function PSRItem(v){if(!v||typeof v.id!=='string'||!Number.isInteger(v.tier)||v.tier<1||v.tier>Tiers.MAX||!Gear.ITEMS.some(i=>i.id===v.id)||!PSRGearSlots.some(s=>Gear.fits(s,Gear.item(v.id).type)))return null;return {id:v.id,tier:v.tier,uid:'psr-'+v.id+'-'+v.tier};}
function PSRInventory(raw){const out=new Map();for(const v of (Array.isArray(raw)?raw.slice(0,500):[])){const e=PSRItem(v);if(e)out.set(e.uid,e);}return [...out.values()];}
function PSRItemFlags(raw,items){const valid=new Set(items.map(i=>i.uid));return new Set((Array.isArray(raw)?raw.slice(0,500):[]).filter(k=>typeof k==='string'&&valid.has(k)));}
const PSRPresetName=v=>String(v??'').trim().slice(0,32);
function PSRPresets(raw,items){const out=[],used=new Set();for(const p of (Array.isArray(raw)?raw.slice(0,5):[])){if(!p||typeof p.name!=='string'||!p.slots||typeof p.slots!=='object')continue;const name=PSRPresetName(p.name),key=name.toLocaleLowerCase('ru');if(!name||used.has(key))continue;const slots={};for(const s of PSRGearSlots){const uid=p.slots[s];if(typeof uid==='string'&&uid.length<=160&&uid.startsWith('psr-'))slots[s]=uid;}if(!Object.keys(slots).length)continue;used.add(key);out.push({name,slots});}return out;}
function PSRApplyPreset(preset,items,hero){let gear=Gear.emptyLoadout();if(!preset)return {ok:false,reason:'Выберите комплект.'};for(const slot of PSRGearSlots){const uid=preset.slots[slot];if(!uid)continue;const entry=items.find(i=>i.uid===uid);if(!entry)return {ok:false,reason:'Предмет отсутствует: '+Gear.SLOT_NAMES[slot]};if(!Gear.itemsFor(hero.faction).some(i=>i.id===entry.id))return {ok:false,reason:'Предмет недоступен фракции: '+Gear.item(entry).name};const check=Gear.canEquip(gear,entry,slot,hero.faction,hero.level);if(!check.ok)return {ok:false,reason:Gear.item(entry).name+': '+check.reason};gear=Gear.equip(gear,entry,slot);}return {ok:true,gear};}
function PSRValidateGear(raw,hero){let out=Gear.emptyLoadout();if(!raw||typeof raw!=='object')return out;for(const slot of PSRGearSlots){const v=raw[slot];if(!v||typeof v.id!=='string'||!Number.isInteger(v.tier)||v.tier<1||v.tier>Tiers.MAX||!Gear.itemsFor(hero.faction).some(i=>i.id===v.id))continue;const e=PSRItem(v);if(e&&Gear.canEquip(out,e,slot,hero.faction,hero.level).ok)out=Gear.equip(out,e,slot);}return out;}
function PSRReadGear(q,hero){try{return PSRValidateGear(q.has('gear')?JSON.parse(q.get('gear')):PSRHeroStore.read()?.gear,hero);}catch{return Gear.emptyLoadout();}}
// Preliminary onboarding threshold; adjustable independently of HM.
const PSRUnlock=Object.freeze({talents:10,runes:15,sockets:20,gemUpgrade:25});
function PSRCleanTalents(raw,level){return level>=PSRUnlock.talents?Talents.clean(raw,level):{};}
function PSRReadTalents(q,hero){try{return PSRCleanTalents(q.has('talents')?JSON.parse(q.get('talents')):PSRHeroStore.read()?.talents,hero.level);}catch{return {};}}
function PSRPreview(hero,gear,talents={}){return Combat.heroPreview(Hero.baseHp(hero.level),Hero.dmgMult(hero.level),Gear.combine(Gear.combine(Gear.statsFor(gear,hero.level),Factions.statsAt(hero.faction,Hero.tierFloat(hero.level))),Talents.bonus(PSRCleanTalents(talents,hero.level))));}
function PSRPrepare(){
 window.PSRLoading?.set(40,'Подготовка героя…');
 Profile.sandbox(true);
 const q=new URLSearchParams(location.search),d=Profile.data;
 const chosen=PSRHeroParams(q);d.name=chosen.name;d.faction=chosen.faction;d.gender=chosen.gender;d.xp=Hero.totalFor(chosen.level);d.petStay=true;
 d.talents=PSRReadTalents(q,chosen);const gear=PSRReadGear(q,chosen);d.items=Object.values(gear).filter(Boolean);d.loadout=Object.fromEntries(Gear.SLOTS.map(s=>[s,gear[s]?.uid||null]));
 d.tutorial=Object.assign(d.tutorial||{},{done:true,step:null});d.testX10=false;d.testAllSpells=false;
}
function PSRHome(){
 const q=new URLSearchParams(location.search),keep=new URLSearchParams();
 for(const k of ['name','faction','gender','level','gear','talents','opponentFaction','opponentGender','opponentLevel','monster','monsterLevel'])if(q.has(k))keep.set(k,q.get(k));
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
 let trainingGear=PSRReadGear(q,chosen),trainingItems=PSRInventory([...PSRInventory(PSRHeroStore.read()?.items),...Object.values(trainingGear).filter(Boolean)]);
 let favorites=PSRItemFlags(PSRHeroStore.read()?.favorites,trainingItems),protectedItems=PSRItemFlags(PSRHeroStore.read()?.protectedItems,trainingItems);
 let presets=PSRPresets(PSRHeroStore.read()?.presets,trainingItems),trainingTalents=PSRReadTalents(q,chosen);
 function presetUses(uid){return presets.some(p=>Object.values(p.slots).includes(uid));}
 function rememberItem(entry){const item=PSRItem(entry);if(!item)return false;if(trainingItems.some(i=>i.uid===item.uid))return true;if(trainingItems.length>=500)return false;trainingItems.push(item);return true;}
 function saveTraining(){return PSRHeroStore.write({...currentHero(),gear:trainingGear,items:trainingItems,favorites:[...favorites],protectedItems:[...protectedItems],presets,talents:trainingTalents});}
 const saveRow=make('div',{class:'psr-hero-save'}),saveHero=make('button',{type:'button',id:'psr-save-hero',class:'psr-small-action'},'Сохранить героя'),loadHero=make('button',{type:'button',id:'psr-load-hero',class:'psr-small-action'},'Восстановить сохранённого'),saveStatus=make('p',{id:'psr-save-status',role:'status'},PSRHeroStore.read()?'Есть локальное сохранение.':'Герой ещё не сохранён.');saveRow.append(saveHero,loadHero,saveStatus);own.append(saveRow);
 loadHero.disabled=!PSRHeroStore.read();
 saveHero.onclick=()=>{const v=currentHero();nameInput.value=v.name;level.value=v.level;updateOwn();const ok=saveTraining();saveStatus.textContent=ok?'Герой сохранён в этом браузере.':'Не удалось сохранить героя: хранилище браузера недоступно.';loadHero.disabled=!PSRHeroStore.read();};
 loadHero.onclick=()=>{const v=PSRHeroStore.read();if(!v){saveStatus.textContent='Сохранение не найдено.';loadHero.disabled=true;return;}nameInput.value=v.name;faction.value=v.faction;gender.value=v.gender;level.value=v.level;trainingGear=PSRValidateGear(v.gear,v);trainingItems=PSRInventory([...PSRInventory(v.items),...Object.values(trainingGear).filter(Boolean)]);favorites=PSRItemFlags(v.favorites,trainingItems);protectedItems=PSRItemFlags(v.protectedItems,trainingItems);presets=PSRPresets(v.presets,trainingItems);trainingTalents=PSRCleanTalents(v.talents,v.level);updateOwn();saveStatus.textContent='Сохранённый герой восстановлен.';};
 const ownPic=make('div',{class:'psr-portrait'});own.prepend(ownPic);
 const ownStats=make('p',{class:'psr-summary',id:'own-summary'}),heroDetails=make('div',{id:'psr-hero-details'}),heroIdentity=make('div',{class:'psr-hero-identity'}),heroTitle=make('h3',{id:'psr-hero-title'}),heroNation=make('p',{id:'psr-hero-nation'}),heroDesc=make('p',{id:'psr-hero-desc'}),heroTier=make('p',{id:'psr-hero-tier'}),heroAbility=make('section',{class:'psr-hero-ability'}),abilityTitle=make('h3',{id:'psr-hero-ability-name'}),abilityDesc=make('p',{id:'psr-hero-ability-desc'}),heroGrid=make('dl',{class:'psr-hero-stats','aria-label':'Характеристики тренировочного героя'}),heroXP=make('p',{id:'psr-hero-xp'}),heroNote=make('p',{class:'psr-section-status'},'Предпросмотр с выбранным тренировочным снаряжением, с талантами, без медалей и активных эффектов. Можно сохранить героя, тренировочный инвентарь и надетые предметы. Опыт и награды за бои пока не начисляются.');
 heroIdentity.append(heroTitle,heroNation,heroTier,heroDesc);heroAbility.append(abilityTitle,abilityDesc);heroDetails.append(heroIdentity,heroGrid,heroAbility,heroXP,heroNote);own.append(ownStats,heroDetails);
 const statDefs=[['health','Здоровье',''],['power','Сила',''],['defense','Броня',''],['initiative','Проворство','%'],['block','Блок','%'],['ricochet','Рикошет','%'],['fury','Ярость','%'],['cunning','Хитрость','%'],['venom','Отрава','%'],['leech','Шанс регенерации','%'],['leechPower','Сила регенерации','%']];
 function heroPic(f,g){return Art.portrait(Factions.heroKind(f,g));}
 function updateOwn(){const id=PSRFac(faction.value),g=PSRGender(gender.value),l=PSRLevel(level.value),fac=Factions.get(id),title=Factions.heroTitle(id,g),tier=Tiers.get(Hero.tierFor(l));
 trainingGear=PSRValidateGear(trainingGear,currentHero());trainingTalents=PSRCleanTalents(trainingTalents,l);const preview=PSRPreview(currentHero(),trainingGear,trainingTalents);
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
 function renderArmory(){
 const panel=make('div',{id:'psr-armory'}),slotGrid=make('div',{class:'psr-gear-grid'}),editor=make('section',{class:'psr-panel'}),slotSelect=make('select',{id:'psr-gear-slot','aria-label':'Ячейка экипировки'}),tierSelect=make('select',{id:'psr-gear-tier','aria-label':'Цвет предмета'}),itemSelect=make('select',{id:'psr-gear-item','aria-label':'Предмет'}),detail=make('div',{id:'psr-gear-detail'}),comparison=make('p',{id:'psr-gear-comparison'}),sets=make('p',{id:'psr-gear-sets'}),status=make('p',{id:'psr-gear-status',role:'status'}),equip=make('button',{type:'button',id:'psr-gear-equip',class:'psr-small-action'},'Надеть'),remove=make('button',{type:'button',id:'psr-gear-remove',class:'psr-small-action'},'Снять');
 const hero=currentHero();trainingGear=PSRValidateGear(trainingGear,hero);
 const inventory=make('section',{class:'psr-panel',id:'psr-inventory'}),inventoryGrid=make('div',{class:'psr-inventory-grid'}),inventoryCount=make('p',{id:'psr-inventory-count'}),saveGear=make('button',{type:'button',id:'psr-save-gear',class:'psr-small-action'},'Сохранить героя и вещи'),addItem=make('button',{type:'button',id:'psr-inventory-add',class:'psr-small-action'},'Добавить в инвентарь');const filter=make('select',{id:'psr-inventory-filter','aria-label':'Фильтр инвентаря'});for(const [v,n] of [['all','Все предметы'],['favorites','Избранные'],['protected','Защищённые'],['worn','Надетые']])filter.append(make('option',{value:v},n));inventory.append(make('h3',{},'Тренировочный инвентарь'),filter,inventoryCount,inventoryGrid,saveGear);
 for(const s of PSRGearSlots)slotSelect.append(make('option',{value:s},Gear.SLOT_NAMES[s]));
 for(let t=1;t<=Tiers.MAX;t++)tierSelect.append(make('option',{value:t},Tiers.get(t).name));tierSelect.value=String(Hero.tierFor(hero.level));
 function icon(entry){const p=make('span',{class:'psr-gear-icon'});if(entry)p.innerHTML=itemIcon('', '',entry.id);return p;}
 const presetsPanel=make('section',{id:'psr-presets',class:'psr-panel'}),presetSelect=make('select',{id:'psr-preset-select','aria-label':'Сохранённый комплект'}),presetName=make('input',{id:'psr-preset-name',type:'text',maxlength:'32',placeholder:'Название комплекта','aria-label':'Название комплекта'}),presetCreate=make('button',{id:'psr-preset-create',type:'button',class:'psr-small-action'},'Сохранить новый'),presetApply=make('button',{id:'psr-preset-apply',type:'button',class:'psr-small-action'},'Надеть комплект'),presetUpdate=make('button',{id:'psr-preset-update',type:'button',class:'psr-small-action'},'Обновить выбранный'),presetDelete=make('button',{id:'psr-preset-delete',type:'button',class:'psr-small-action'},'Удалить комплект'),presetInfo=make('p',{id:'psr-preset-info',role:'status'}),presetSummary=make('p',{id:'psr-preset-summary'});presetsPanel.append(make('h3',{},'Мои комплекты'),presetSelect,presetName,presetCreate,presetApply,presetUpdate,presetDelete,presetSummary,presetInfo);
 function snapshot(){return Object.fromEntries(PSRGearSlots.filter(s=>trainingGear[s]).map(s=>[s,trainingGear[s].uid]));}
 function selectedPreset(){return presets.find(p=>p.name===presetSelect.value);}
 function renderPresets(preferred=presetSelect.value){presetSelect.replaceChildren(make('option',{value:''},'Выберите комплект'),...presets.map(p=>make('option',{value:p.name},p.name)));if(presets.some(p=>p.name===preferred))presetSelect.value=preferred;const p=selectedPreset(),check=p?PSRApplyPreset(p,trainingItems,hero):null;presetCreate.disabled=presets.length>=5;presetApply.disabled=!check?.ok;presetUpdate.disabled=!p;presetDelete.disabled=!p;presetSummary.textContent=presets.length+' / 5'+(p?' · предметов: '+Object.keys(p.slots).length+(check.ok?' · доступен':' · '+check.reason):'');}
 function validPresetName(except){const name=PSRPresetName(presetName.value);if(!name){presetInfo.textContent='Введите название.';return null;}if(presets.some(p=>p!==except&&p.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru'))){presetInfo.textContent='Название уже используется.';return null;}return name;}
 presetSelect.onchange=()=>{presetName.value=selectedPreset()?.name||'';renderPresets();};presetCreate.onclick=()=>{if(presets.length>=5)return;const name=validPresetName(null),slots=snapshot();if(!name)return;if(!Object.keys(slots).length){presetInfo.textContent='Сначала наденьте предметы.';return;}presets.push({name,slots});renderPresets(name);renderInventory();presetInfo.textContent='Комплект создан. Сохраните героя и вещи.';};
 presetApply.onclick=()=>{const check=PSRApplyPreset(selectedPreset(),trainingItems,hero);if(!check.ok){presetInfo.textContent=check.reason;return;}trainingGear=check.gear;updateOwn();renderSlots();renderInventory();loadItems();renderPresets();presetInfo.textContent='Комплект надет.';};
 presetUpdate.onclick=()=>{const p=selectedPreset();if(!p)return;const name=validPresetName(p),slots=snapshot();if(!name)return;if(!Object.keys(slots).length){presetInfo.textContent='Нельзя сохранить пустой комплект.';return;}if(!window.confirm('Обновить комплект «'+p.name+'» текущей экипировкой?'))return;p.name=name;p.slots=slots;renderPresets(name);renderInventory();presetInfo.textContent='Комплект обновлён. Сохраните героя и вещи.';};
 presetDelete.onclick=()=>{const p=selectedPreset();if(!p||!window.confirm('Удалить комплект «'+p.name+'»? Предметы останутся в инвентаре.'))return;presets=presets.filter(x=>x!==p);presetName.value='';renderPresets('');renderInventory();presetInfo.textContent='Комплект удалён. Предметы сохранены в инвентаре.';};
 function renderSlots(){slotGrid.replaceChildren(...PSRGearSlots.map(s=>{const entry=trainingGear[s],it=Gear.item(entry),b=make('button',{type:'button',class:'psr-gear-slot','data-slot':s,'aria-pressed':String(s===slotSelect.value)});b.append(icon(entry),make('span',{},Gear.SLOT_NAMES[s]),make('strong',{},it?it.name:'Пусто'));b.onclick=()=>{slotSelect.value=s;loadItems();renderSlots();};return b;}));const progress=Gear.setProgress(trainingGear);sets.textContent=progress.length?'Комплекты: '+progress.map(p=>Gear.SETS[p.id]?.name||p.id).join(' · '):'Комплекты: нет';}
 function previewItem(){const s=slotSelect.value,id=itemSelect.value,t=Number(tierSelect.value),entry=PSRItem({id,tier:t}),it=Gear.item(entry),check=it?Gear.canEquip(trainingGear,entry,s,hero.faction,hero.level):{ok:false,reason:'Выберите предмет'};detail.replaceChildren();comparison.textContent='';equip.disabled=!check.ok;addItem.disabled=!entry;remove.disabled=!trainingGear[s];if(!it)return;
 detail.append(icon(entry),make('h3',{},it.name),make('p',{},(Gear.RARITY_NAMES[it.rarity]||it.rarity)+' · '+(Gear.SETS[it.set]?.name||'Без комплекта')+' · требуется уровень '+Hero.itemLevel(it.wt)),make('p',{},Object.entries(it.stats).filter(([,v])=>v).map(([k,v])=>(Gear.STAT_NAMES[k]||k)+' +'+v).join(' · ')||'Без бонусов'));
 if(!check.ok){comparison.textContent=check.reason;return;}const before=PSRPreview(hero,trainingGear,trainingTalents),after=PSRPreview(hero,Gear.equip(trainingGear,entry,s),trainingTalents);const summary=p=>[p.max,Combat.basePower(p),Combat.armorOf(p)];comparison.textContent=['Здоровье','Сила','Броня'].map((name,i)=>name+': '+summary(before)[i]+' → '+summary(after)[i]).join(' · ');}
 function renderInventory(){const wornUid=uid=>PSRGearSlots.some(s=>trainingGear[s]?.uid===uid);const visible=trainingItems.filter(e=>filter.value==='all'||(filter.value==='favorites'&&favorites.has(e.uid))||(filter.value==='protected'&&protectedItems.has(e.uid))||(filter.value==='worn'&&wornUid(e.uid)));inventoryCount.textContent='Предметов: '+trainingItems.length+' / 500 · показано: '+visible.length;
 inventoryGrid.replaceChildren(...visible.map(e=>{const it=Gear.item(e),worn=wornUid(e.uid),fav=favorites.has(e.uid),locked=protectedItems.has(e.uid),inPreset=presetUses(e.uid),card=make('div',{class:'psr-inventory-card','data-uid':e.uid}),pick=make('button',{type:'button',class:'psr-small-action'},'Выбрать'),star=make('button',{type:'button',class:'psr-small-action','data-action':'favorite','aria-pressed':String(fav),'aria-label':fav?'Убрать из избранного':'Добавить в избранное'},fav?'★ В избранном':'☆ В избранное'),lock=make('button',{type:'button',class:'psr-small-action','data-action':'protect','aria-pressed':String(locked),'aria-label':locked?'Снять защиту':'Защитить предмет'},locked?'Защищён':'Защитить'),del=make('button',{type:'button',class:'psr-small-action','data-action':'delete','aria-label':'Удалить '+it.name},'Удалить');
 card.append(icon(e),make('strong',{},it.name),make('span',{},Tiers.get(e.tier).name+' · '+(worn?'Надет':'В сумке')+(inPreset?' · В комплекте':'')),pick,star,lock,del);pick.onclick=()=>{const slots=PSRGearSlots.filter(s=>Gear.fits(s,it.type));if(!slots.includes(slotSelect.value))slotSelect.value=slots[0];loadItems();if(![...itemSelect.options].some(o=>o.value===e.id)){status.textContent='Предмет недоступен этой фракции.';return;}itemSelect.value=e.id;tierSelect.value=String(e.tier);previewItem();renderSlots();status.textContent='Предмет выбран.';};
 star.onclick=()=>{if(favorites.has(e.uid))favorites.delete(e.uid);else favorites.add(e.uid);renderInventory();status.textContent='Избранное изменено. Сохраните героя и вещи.';};
 lock.onclick=()=>{if(protectedItems.has(e.uid))protectedItems.delete(e.uid);else protectedItems.add(e.uid);renderInventory();status.textContent='Защита изменена. Сохраните героя и вещи.';};
 del.disabled=worn||fav||locked||inPreset;del.title=worn?'Сначала снимите предмет':fav?'Сначала уберите из избранного':locked?'Сначала снимите защиту':inPreset?'Предмет входит в сохранённый комплект':'';del.onclick=()=>{if(wornUid(e.uid)||favorites.has(e.uid)||protectedItems.has(e.uid)||presetUses(e.uid))return;if(!window.confirm('Удалить «'+it.name+'» из тренировочного инвентаря?'))return;trainingItems=trainingItems.filter(i=>i.uid!==e.uid);favorites.delete(e.uid);protectedItems.delete(e.uid);renderInventory();status.textContent='Предмет удалён из тренировочного инвентаря.';};return card;}));}
 filter.onchange=renderInventory;
 function loadItems(){const s=slotSelect.value,list=Gear.itemsFor(hero.faction).filter(i=>Gear.fits(s,i.type));itemSelect.replaceChildren(...list.map(i=>make('option',{value:i.id},i.name)));if(trainingGear[s]&&list.some(i=>i.id===trainingGear[s].id)){itemSelect.value=trainingGear[s].id;tierSelect.value=String(trainingGear[s].tier);}previewItem();}
 slotSelect.onchange=()=>{loadItems();renderSlots();};tierSelect.onchange=itemSelect.onchange=previewItem;
 equip.onclick=()=>{const s=slotSelect.value,e=PSRItem({id:itemSelect.value,tier:Number(tierSelect.value)});const check=Gear.canEquip(trainingGear,e,s,hero.faction,hero.level);if(!check.ok){status.textContent=check.reason;return;}if(!rememberItem(e)){status.textContent='Инвентарь заполнен.';return;}trainingGear=Gear.equip(trainingGear,e,s);updateOwn();renderSlots();renderInventory();previewItem();status.textContent='Предмет надет для тренировки.';};
 remove.onclick=()=>{trainingGear=Gear.unequip(trainingGear,slotSelect.value);updateOwn();renderSlots();renderInventory();previewItem();status.textContent='Предмет снят.';};
 addItem.onclick=()=>{const e=PSRItem({id:itemSelect.value,tier:Number(tierSelect.value)});if(!rememberItem(e)){status.textContent='Не удалось добавить предмет.';return;}renderInventory();status.textContent='Предмет в тренировочном инвентаре.';};saveGear.onclick=()=>{const ok=saveTraining();status.textContent=ok?'Герой и вещи сохранены в этом браузере.':'Хранилище браузера недоступно.';saveStatus.textContent=status.textContent;loadHero.disabled=!PSRHeroStore.read();};
 editor.append(slotSelect,tierSelect,itemSelect,detail,comparison,equip,remove,addItem,status);panel.append(make('p',{},'Примерка для '+hero.name+' · уровень '+hero.level+'.'),slotGrid,sets,presetsPanel,editor,inventory);loadItems();renderSlots();renderInventory();renderPresets();return panel;
 }
 function renderTalents(){
 const panel=make('div',{id:'psr-talents'}),hero=currentHero(),l=hero.level;
 if(l<PSRUnlock.talents){panel.append(make('p',{},'Таланты откроются на '+PSRUnlock.talents+'-м уровне. Пока освойте бой и экипировку.'));return panel;}
 const count=make('p',{id:'psr-talent-points',role:'status'}),tree=make('div',{class:'psr-talent-tree'}),reset=make('button',{id:'psr-talent-reset',type:'button',class:'psr-small-action'},'Сбросить таланты'),save=make('button',{id:'psr-talent-save',type:'button',class:'psr-small-action'},'Сохранить героя и таланты'),status=make('p',{id:'psr-talent-status',role:'status'});
 function render(){trainingTalents=PSRCleanTalents(trainingTalents,l);count.textContent='Свободно: '+Talents.left(trainingTalents,l)+' / '+Talents.pointsFor(l)+' · получено: '+Talents.pointsFor(l)+' · распределено: '+Talents.spent(trainingTalents);reset.disabled=Talents.spent(trainingTalents)===0;
 tree.replaceChildren(...Talents.TREE.map(branch=>{const group=make('section',{class:'psr-talent-branch','data-branch':branch.id});group.append(make('h3',{},branch.name));for(const id of branch.list){const rank=trainingTalents[id]||0,card=make('div',{class:'psr-talent-card'}),row=make('div',{class:'psr-talent-row'}),title=make('strong',{},Talents.NAMES[id]),ranks=make('span',{class:'psr-talent-rank','data-rank':id},rank+' / '+Talents.RANK_MAX),bonus=make('p',{},'Бонус: +'+(rank*Talents.PER[id])+(['health','power','defense'].includes(id)?'':'%')+' · за ступень: +'+Talents.PER[id]+(['health','power','defense'].includes(id)?'':'%')),plus=make('button',{type:'button',class:'psr-small-action','data-talent-add':id,'aria-label':'Повысить: '+Talents.NAMES[id]},'+1');plus.disabled=!Talents.canAdd(trainingTalents,l,id);plus.onclick=()=>{trainingTalents=Talents.add(trainingTalents,l,id);updateOwn();render();status.textContent='Талант повышен. Сохраните героя.';};row.append(title,ranks,plus);card.append(row,bonus);group.append(card);}return group;}));}
 reset.onclick=()=>{if(!window.confirm('Сбросить все тренировочные таланты?'))return;trainingTalents={};updateOwn();render();status.textContent='Таланты сброшены. Сохраните героя.';};
 save.onclick=()=>{const ok=saveTraining();status.textContent=ok?'Таланты сохранены в этом браузере.':'Хранилище браузера недоступно.';saveStatus.textContent=status.textContent;loadHero.disabled=!PSRHeroStore.read();};
 panel.append(make('p',{},'Тренировочный уровень '+l+' · 1 очко каждые '+Talents.EVERY+' уровней.'),count,tree,reset,save,status);render();return panel;
 }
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
 else if(id==='talents'){sectionTitle.textContent='Таланты';sectionBody.append(renderTalents(),make('p',{class:'psr-section-status'},currentHero().level<PSRUnlock.talents?'Раздел пока закрыт.':'Тренировочный режим: сброс бесплатный; бонусы действуют в обеих аренах.'));}
 else if(id==='gear'){sectionTitle.textContent='Оружейная';sectionBody.append(renderArmory(),make('p',{class:'psr-section-status'},'Тренировочный инвентарь: предметы выдаются бесплатно из каталога, по одному экземпляру каждого вида и цвета. Сохранение локальное; торговля и боевая добыча пока не подключены.'));}
 else{const [title,intro,status]=descriptions[id];sectionTitle.textContent=title;sectionBody.append(make('p',{},intro),make('p',{class:'psr-section-status'},status));}
 window.scrollTo(0,0);sectionTitle.focus({preventScroll:true});}
 function open(id){if(id==='battle')showHall();else if(id==='prepare')showArena(mode);else showSection(id);}
 function navigate(id){if(id==='back'){if(history.length)open(history.pop());return;}if(id===current)return;history.push(current);if(history.length>30)history.shift();open(id);}
 function chooseArena(m){if(current!=='prepare')history.push(current);showArena(m);}
 heroTab.onclick=()=>chooseArena('hero');monsterTab.onclick=()=>chooseArena('monster');back.onclick=()=>{history.length=0;showHall();};
 root.append(form,section);document.body.append(root);
 if(q.has('arena')){history.push('battle');showArena(q.get('arena')==='monster'?'monster':'hero');}else{setMode('hero');showHall();}
 form.onsubmit=e=>{e.preventDefault();if(mode==='monster'&&!Object.hasOwn(Bestiary.MONSTERS,mon.value))return;const p=new URLSearchParams({mode,name:PSRName(nameInput.value),faction:faction.value,gender:gender.value,level:String(PSRLevel(level.value))});if(mode==='hero'){p.set('opponentFaction',opponentFaction.value);p.set('opponentGender',opponentGender.value);p.set('opponentLevel',String(PSRLevel(opponentLevel.value)));}else{p.set('monster',mon.value);p.set('monsterLevel',String(PSRLevel(ml.value)));}p.set('gear',JSON.stringify(trainingGear));p.set('talents',JSON.stringify(trainingTalents));window.PSRLoading.navigate(p.toString(),'Подготовка арены…');};
}
