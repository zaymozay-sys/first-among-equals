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
 for(const k of ['faction','gender','level'])if(q.has(k))keep.set(k,q.get(k));
 location.search=keep.toString();
}
function PSRStart(){
 const q=new URLSearchParams(location.search),mode=q.get('mode')||(q.has('monster')?'monster':'');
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
 const root=make('main',{id:'psr-lobby'}),head=make('header',{class:'psr-heading'}),crest=make('div',{class:'psr-crest','aria-hidden':'true'},'ПСР'),h=make('h1',{},'Первый среди равных');head.append(crest,h,make('p',{class:'psr-intro'},'Выбор противника'));root.append(head);
 const form=make('form'),own=make('section',{class:'psr-panel'}),ownFields=make('div',{class:'psr-fields'});own.append(make('h2',{},'Ваш герой'),ownFields);
 const field=(parent,label,id,type,items,value)=>{
  const wrap=make('label',{for:id},label);let input;
  if(type==='select'){input=make('select',{id,name:id});for(const [v,t] of items)input.append(make('option',{value:v},t));input.value=value;}
  else{input=make('input',{id,name:id,type,min:1,max:100,value});}
  wrap.append(input);parent.append(wrap);return input;
 };
 const facOptions=PSR_FACS.map(k=>[k,Factions.get(k).name]),genders=[['m','Мужской'],['f','Женский']];
 const faction=field(ownFields,'Народ','faction','select',facOptions,PSRFac(q.get('faction'))),gender=field(ownFields,'Пол','gender','select',genders,PSRGender(q.get('gender'))),level=field(ownFields,'Уровень','level','number',null,PSRLevel(q.get('level')));
 const ownPic=make('div',{class:'psr-portrait'});own.prepend(ownPic);
 function heroPic(f,g){return Art.portrait(Factions.heroKind(f,g));}
 function updateOwn(){ownPic.innerHTML=heroPic(faction.value,gender.value);}
 faction.onchange=gender.onchange=updateOwn;updateOwn();form.append(own);
 const tabs=make('div',{class:'psr-arenas',role:'group','aria-label':'Площадка'}),heroTab=make('button',{type:'button',id:'arena-hero'},'Арена героев'),monsterTab=make('button',{type:'button',id:'arena-monster'},'Арена монстров');
 function decorateArena(button,kind,title,subtitle,detail,cta){
 button.className='psr-arena-card psr-'+kind;button.replaceChildren();
 const art=make('img',{src:'art/psr/arena-'+kind+'.webp',alt:'',width:'1536',height:'1024',decoding:'async'}),shade=make('span',{class:'psr-arena-shade'}),body=make('span',{class:'psr-card-copy'});
 body.append(make('span',{class:'psr-arena-kicker'},kind==='heroes'?'ПОЕДИНОК':'ИСПЫТАНИЕ'),make('strong',{class:'psr-arena-title'},title),make('span',{class:'psr-arena-sub'},subtitle),make('span',{class:'psr-arena-detail'},detail),make('span',{class:'psr-arena-cta'},cta));
 button.setAttribute('aria-label',title);button.append(art,shade,body);
 }
 decorateArena(heroTab,'heroes','Арена героев','Сразись с равным соперником','Четыре фракции · уровень 1–100','Выбрать соперника');
 decorateArena(monsterTab,'monsters','Арена монстров','Испытай свою силу','Бестиарий ХМ · уровень 1–100','Выбрать противника');
 tabs.append(heroTab,monsterTab);form.prepend(tabs);
 const hero=make('section',{class:'psr-panel',id:'hero-arena'}),hf=make('div',{class:'psr-fields'}),hp=make('div',{class:'psr-portrait'});
 hero.append(hp,make('h2',{},'Герой против героя'),make('p',{},'Выберите народ, пол и уровень соперника. Пока противником управляет оригинальный ИИ ХМ.'),hf);
 const opponentFaction=field(hf,'Народ соперника','opponentFaction','select',facOptions,'human'),opponentGender=field(hf,'Пол соперника','opponentGender','select',genders,'m'),opponentLevel=field(hf,'Уровень соперника','opponentLevel','number',null,level.value);
 function updateHero(){hp.innerHTML=heroPic(opponentFaction.value,opponentGender.value);}
 opponentFaction.onchange=opponentGender.onchange=updateHero;updateHero();
 const monster=make('section',{class:'psr-panel',id:'monster-arena'}),mf=make('div',{class:'psr-fields'}),mp=make('div',{class:'psr-portrait'}),desc=make('p',{id:'monster-description'}),search=make('input',{id:'monster-search',type:'search',placeholder:'Поиск по названию','aria-label':'Поиск монстра'});
 monster.append(mp,make('h2',{},'Герой против монстра'),search,desc,mf);
 const entries=Object.entries(Bestiary.MONSTERS).sort((a,b)=>a[1].name.localeCompare(b[1].name,'ru'));
 const mon=field(mf,'Монстр','monster','select',entries.map(([id,m])=>[id,m.name]),'rat'),ml=field(mf,'Уровень монстра','monsterLevel','number',null,level.value);
 function updateMonster(){const id=mon.value,m=Bestiary.MONSTERS[id];if(!m){mp.replaceChildren();desc.textContent='Нет подходящих монстров';return;}mp.innerHTML=Art.hasMonster(id)?Art.monster(id,Tiers.get(Tiers.tierOfLevel(PSRLevel(ml.value))).color):'';desc.textContent=m.name+' · '+((Bestiary.ability(id)||{}).name||'');}
 mon.onchange=ml.oninput=updateMonster;search.oninput=()=>{const old=mon.value,s=search.value.trim().toLowerCase();mon.replaceChildren(...entries.filter(([,m])=>m.name.toLowerCase().includes(s)).map(([id,m])=>make('option',{value:id},m.name)));if([...mon.options].some(o=>o.value===old))mon.value=old;updateMonster();};
 updateMonster();form.append(hero,monster);
 const go=make('button',{type:'submit',id:'psr-start'},'Начать бой');form.append(go,make('p',{class:'psr-build-note'},'Тренировочная сборка · соперниками управляет ИИ · награды и рейтинг пока не начисляются'));let mode='hero';
 function setMode(m){mode=m;hero.hidden=m!=='hero';monster.hidden=m!=='monster';heroTab.setAttribute('aria-pressed',String(m==='hero'));monsterTab.setAttribute('aria-pressed',String(m==='monster'));}
 heroTab.onclick=()=>setMode('hero');monsterTab.onclick=()=>setMode('monster');setMode('hero');
 form.onsubmit=e=>{e.preventDefault();if(mode==='monster'&&!Object.hasOwn(Bestiary.MONSTERS,mon.value))return;const p=new URLSearchParams({mode,faction:faction.value,gender:gender.value,level:String(PSRLevel(level.value))});if(mode==='hero'){p.set('opponentFaction',opponentFaction.value);p.set('opponentGender',opponentGender.value);p.set('opponentLevel',String(PSRLevel(opponentLevel.value)));}else{p.set('monster',mon.value);p.set('monsterLevel',String(PSRLevel(ml.value)));}location.search=p.toString();};
 root.append(form);document.body.append(root);
}
