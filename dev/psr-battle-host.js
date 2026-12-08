'use strict';
// PSR selection hub. The original battle client is not modified.
const PSR_FACS=['human','dwarf','elf','lizard'];
const PSRLevel=v=>Math.max(1,Math.min(100,Math.floor(Number(v)||1)));
const PSRFac=v=>PSR_FACS.includes(v)?v:'dwarf';
const PSRGender=v=>v==='f'||v==='female'?'f':'m';
function PSRPrepare(){
 Profile.sandbox(true);
 const q=new URLSearchParams(location.search),d=Profile.data;
 d.name='Герой';d.faction=PSRFac(q.get('faction'));d.gender=PSRGender(q.get('gender'));d.xp=Hero.totalFor(PSRLevel(q.get('level')));d.petStay=true;
 d.tutorial=Object.assign(d.tutorial||{},{done:true,step:null});d.testX10=false;d.testAllSpells=false;
}
function PSRHome(){
 const q=new URLSearchParams(location.search),keep=new URLSearchParams();
 for(const k of ['faction','gender','level','opponentFaction','opponentGender','opponentLevel','monster','monsterLevel'])if(q.has(k))keep.set(k,q.get(k));
 keep.set('arena',q.get('mode')||'hero');
 location.search=keep.toString();
}
function PSRStart(){
 const q=new URLSearchParams(location.search),mode=q.get('mode')||(!q.has('arena')&&q.has('monster')?'monster':'');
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
 const faction=field(ownFields,'Народ','faction','select',facOptions,PSRFac(q.get('faction'))),gender=field(ownFields,'Пол','gender','select',genders,PSRGender(q.get('gender'))),level=field(ownFields,'Уровень','level','number',null,PSRLevel(q.get('level')));
 const ownPic=make('div',{class:'psr-portrait'});own.prepend(ownPic);
 const ownStats=make('p',{class:'psr-summary',id:'own-summary'});own.append(ownStats);
 function heroPic(f,g){return Art.portrait(Factions.heroKind(f,g));}
 function updateOwn(){ownPic.innerHTML=heroPic(faction.value,gender.value);ownStats.textContent=Factions.heroTitle(faction.value,gender.value)+' · базовое здоровье '+Hero.baseHp(PSRLevel(level.value));}
 faction.onchange=gender.onchange=level.oninput=updateOwn;updateOwn();form.append(own);
 const hall=make('section',{id:'psr-arena-hall','aria-label':'Выбор противника'}),scene=make('div',{class:'psr-approved-scene'}),full=make('img',{id:'psr-approved-art',src:'art/psr/approved-hall.webp',width:'1672',height:'941',alt:'ПСР — Первый среди равных. Золотой зал с двумя аренами.'});
 const mobileTitle=make('img',{class:'psr-mobile-title',src:'art/psr/approved-title.png',alt:'ПСР — Первый среди равных. Выбор противника.'});
 const heroTab=make('button',{type:'button',id:'arena-hero',class:'psr-scene-hit','aria-label':'Арена героев — выбрать соперника'}),monsterTab=make('button',{type:'button',id:'arena-monster',class:'psr-scene-hit','aria-label':'Арена монстров — выбрать противника'});
 heroTab.append(make('img',{src:'art/psr/approved-heroes.png',class:'psr-mobile-panel',alt:''}));
 monsterTab.append(make('img',{src:'art/psr/approved-monsters.png',class:'psr-mobile-panel',alt:''}));
 scene.append(full,mobileTitle,heroTab,monsterTab);hall.append(scene,make('p',{class:'psr-hall-note'},'Тестовая версия: две арены доступны. Рейтинг, награды и разделы нижнего меню пока в разработке.'));
 root.append(hall);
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
 function showHall(){hall.hidden=false;form.hidden=true;head.hidden=true;document.body.classList.add('psr-hall-view');window.scrollTo(0,0);}
 function showArena(m){setMode(m);hall.hidden=true;form.hidden=false;head.hidden=false;document.body.classList.remove('psr-hall-view');window.scrollTo(0,0);back.focus({preventScroll:true});}
 heroTab.onclick=()=>showArena('hero');monsterTab.onclick=()=>showArena('monster');back.onclick=()=>showHall();
 if(q.has('arena'))showArena(q.get('arena')==='monster'?'monster':'hero');else{setMode('hero');showHall();}
 form.onsubmit=e=>{e.preventDefault();if(mode==='monster'&&!Object.hasOwn(Bestiary.MONSTERS,mon.value))return;const p=new URLSearchParams({mode,faction:faction.value,gender:gender.value,level:String(PSRLevel(level.value))});if(mode==='hero'){p.set('opponentFaction',opponentFaction.value);p.set('opponentGender',opponentGender.value);p.set('opponentLevel',String(PSRLevel(opponentLevel.value)));}else{p.set('monster',mon.value);p.set('monsterLevel',String(PSRLevel(ml.value)));}location.search=p.toString();};
 root.append(form);document.body.append(root);
}
