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
function PSRItem(v){if(!v||typeof v.id!=='string'||!Number.isInteger(v.tier)||v.tier<1||v.tier>Tiers.MAX||!Gear.ITEMS.some(i=>i.id===v.id)||!PSRGearSlots.some(s=>Gear.fits(s,Gear.item(v.id).type)))return null;const e={id:v.id,tier:v.tier,uid:'psr-'+v.id+'-'+v.tier};const runes=Array.isArray(v.runes)?v.runes:[];for(let i=0;i<Runes.socketsFor(e);i++){const id=runes[i],rank=v.rr?.[i];if(typeof id==='string'&&Object.hasOwn(Runes.CATALOG,id)&&Runes.allows(e,id))Runes.insert(e,id,i,Number.isInteger(rank)?Runes.clampRank(rank):1);}const gems=Stones.gemList(v).slice(0,Stones.MAX_HOLES).map(c=>Stones.valid(c)?c:0);if(gems.length)e.gems=gems;if(Stones.valid(v.cut))e.cut=v.cut;if(Number.isInteger(v.plus)&&v.plus>0)e.plus=Math.min(Gear.TEMPER_MAX,v.plus);/* PSR ignores legacy durability. */return e;}
function PSRInventory(raw){const out=new Map();for(const v of (Array.isArray(raw)?raw.slice(0,500):[])){const e=PSRItem(v);if(e)out.set(e.uid,e);}return [...out.values()];}
function PSRItemFlags(raw,items){const valid=new Set(items.map(i=>i.uid));return new Set((Array.isArray(raw)?raw.slice(0,500):[]).filter(k=>typeof k==='string'&&valid.has(k)));}
const PSRPresetName=v=>String(v??'').trim().slice(0,32);
function PSRPresets(raw,items){const out=[],used=new Set();for(const p of (Array.isArray(raw)?raw.slice(0,5):[])){if(!p||typeof p.name!=='string'||!p.slots||typeof p.slots!=='object')continue;const name=PSRPresetName(p.name),key=name.toLocaleLowerCase('ru');if(!name||used.has(key))continue;const slots={};for(const s of PSRGearSlots){const uid=p.slots[s];if(typeof uid==='string'&&uid.length<=160&&uid.startsWith('psr-'))slots[s]=uid;}if(!Object.keys(slots).length)continue;used.add(key);out.push({name,slots});}return out;}
function PSRApplyPreset(preset,items,hero){let gear=Gear.emptyLoadout();if(!preset)return {ok:false,reason:'Выберите комплект.'};for(const slot of PSRGearSlots){const uid=preset.slots[slot];if(!uid)continue;const entry=items.find(i=>i.uid===uid);if(!entry)return {ok:false,reason:'Предмет отсутствует: '+Gear.SLOT_NAMES[slot]};if(!Gear.itemsFor(hero.faction).some(i=>i.id===entry.id))return {ok:false,reason:'Предмет недоступен фракции: '+Gear.item(entry).name};const check=Gear.canEquip(gear,entry,slot,hero.faction,hero.level);if(!check.ok)return {ok:false,reason:Gear.item(entry).name+': '+check.reason};gear=Gear.equip(gear,entry,slot);}return {ok:true,gear};}
function PSRValidateGear(raw,hero){let out=Gear.emptyLoadout();if(!raw||typeof raw!=='object')return out;for(const slot of PSRGearSlots){const v=raw[slot];if(!v||typeof v.id!=='string'||!Number.isInteger(v.tier)||v.tier<1||v.tier>Tiers.MAX||!Gear.itemsFor(hero.faction).some(i=>i.id===v.id))continue;const e=PSRItem(v);if(e&&Gear.canEquip(out,e,slot,hero.faction,hero.level).ok)out=Gear.equip(out,e,slot);}return out;}
// Validate upgrades without mutating inventory, equipment or preset references.
function PSRUpgradeItem(entry,items,hero){const old=PSRItem(entry);if(!old)return {ok:false,reason:'Предмет не выбран.'};if(old.tier>=Tiers.MAX)return {ok:false,reason:'Максимальный цвет.'};const next=PSRItem({...old,tier:old.tier+1});if(!Hero.canWear(next.tier,hero.level))return {ok:false,reason:'Необходим уровень '+Hero.itemLevel(next.tier)+'.'};if(items.some(i=>i.uid===next.uid))return {ok:false,reason:'Предмет такого цвета уже есть. Удалите дубликат или выберите другой предмет.'};return {ok:true,next};}
function PSRReadGear(q,hero){try{return PSRValidateGear(q.has('gear')?JSON.parse(q.get('gear')):PSRHeroStore.read()?.gear,hero);}catch{return Gear.emptyLoadout();}}
// Preliminary onboarding threshold; adjustable independently of HM.
const PSRUnlock=Object.freeze({talents:10,runes:15,sockets:20,gemUpgrade:25});
function PSRCleanTalents(raw,level){return level>=PSRUnlock.talents?Talents.clean(raw,level):{};}
function PSRReadTalents(q,hero){try{return PSRCleanTalents(q.has('talents')?JSON.parse(q.get('talents')):PSRHeroStore.read()?.talents,hero.level);}catch{return {};}}
function PSRActiveGear(gear,hero){const out=PSRValidateGear(gear,hero);for(const e of Object.values(out)){if(!e)continue;if(hero.level<PSRUnlock.runes){delete e.runes;delete e.rr;}else if(Array.isArray(e.rr))e.rr=e.rr.map(r=>Math.min(Runes.clampRank(r),Hero.tierFor(hero.level)));if(hero.level<PSRUnlock.sockets)delete e.gems;if(hero.level<PSRUnlock.gemUpgrade)delete e.cut;}return out;}
function PSRPreview(hero,gear,talents={}){const active=PSRActiveGear(gear,hero);return Combat.heroPreview(Hero.baseHp(hero.level),Hero.dmgMult(hero.level),Gear.combine(Gear.combine(Gear.combine(Gear.statsFor(active,hero.level),Factions.statsAt(hero.faction,Hero.tierFloat(hero.level))),Talents.bonus(PSRCleanTalents(talents,hero.level))),Runes.bonusForGear(active)));}
const PSRDev=new URLSearchParams(location.search).get('dev')==='1';
const PSRHuntStarter=['rat','wolf','bandit','goblin'];
const PSRHuntRoster=[...new Set([...PSRHuntStarter,...Bestiary.ORDER])].filter(id=>Object.hasOwn(Bestiary.MONSTERS,id));
function PSRHuntSuggestedLevel(id,routes){
 return HuntRules.nextLevel(routes[id]);
}
function PSRHuntGuard(id,level){
 const match=/^guard-(10|[1-9])$/.exec(id||'');
 const color=match?Number(match[1]):0;
 return level>=PSRUnlock.sockets&&color<=Hero.tierFor(level)?color:0;
}
let PSRProgressBattle=null;
function PSRRecordLoss(){
 const b=PSRProgressBattle;
 if(!PSRDev&&b&&!b.settled&&b.ticket.opponent?.id===fighters.right.monsterId){
  b.settled=PSRProgressStore.lose(b.ticket.id,fighters.right.monsterId);
 }
}
function PSRFirstBonus(level){return Hero.tierFor(level)*(level%10===0?50:10);}
function PSREliteAt(level){
 return !PSRDev&&level%10===0?World.AFFIX_IDS[(level/10-1)%World.AFFIX_IDS.length]:null;
}
function PSRHuntScale(id,level,stats){
 const battle=PSRProgressBattle,target=battle?.ticket.opponent;
 if(!battle?.pressure||target.id!==id||target.level!==level)return stats;
 return {...stats,hp:HuntRules.boostedHp(stats.hp,battle.pressure)};
}
function PSRMonsterMind(base,bonus,n=PSRProgressBattle?.pressure||0){
 const cap=v=>Math.max(1,Math.min(100,Math.round(v)));
 const normal=cap(base+bonus);
 const total=cap(HuntRules.huntIntelligence(base,n)+bonus);
 return {total,gain:total-normal};
}
// Elite encounters occur on every tenth level. Apply after the random roll.
function PSRHuntCoins(coins,level,faction,elite=PSREliteAt(level)){
 return Math.round(coins*Factions.perk(faction,'coins')*(elite?1.2:1));
}
function PSRHuntPreview(id,level,won){
 const profile=PSRProgressStore.read(),hero=Hero.levelOf(profile?.xp||0).level;
 const base=Bestiary.coinsAt(id,Tiers.tierOfLevel(level),level);
 const coins=factor=>Tiers.moneyText(PSRHuntCoins(Math.round(base*factor),level,profile?.faction||'human'));
 const baseXp=Hero.xpReward(Bestiary.MONSTERS[id],Tiers.tierOfLevel(level),hero,level);
 const xp=HuntRules.xp(baseXp,hero,level,Hero.levelOf(profile?.xp||0).need);
 const elite=PSREliteAt(level);
 const effect=elite&&World.AFFIXES[World.affixFor(elite,Bestiary.MONSTERS[id].ability)];
 const difficulty=effect?'★ Элита (+20% монет) · '+effect.name+' — '+effect.desc:level>hero+2?'Высокий риск':level<hero-2?'Легко':'По силам';
 const trial=HuntRules.trials.find(t=>t.id===id&&t.level===level);
 const routes=PSRProgressStore.routeWins(),pressure=HuntRules.pressure(routes,id,level);
 const ai=Bestiary.scaledAt(id,level,1,hero).ai;
 const extra=PSRMonsterMind(ai,Combat.intelBonus({stoneMode:true,tier:Tiers.tierOfLevel(level)}),pressure).gain;
 const intelligence=extra>0?' · Интеллект +'+extra:'';
 const health=pressure?' · Здоровье +'+String(pressure/4).replace('.',',')+'%':'';
 const bonus=HuntRules.lineBonus(routes[id],level,Hero.MAX_LEVEL);
 const resin=Bestiary.MONSTERS[id].drops.find(([kind])=>kind==='resin');
 const resinInfo=resin?(Tiers.tierOfLevel(level)<=Hero.tierFor(hero)-2?' · Смола не выпадает — противник слишком слаб':' · Смола '+Number((100*resin[1]/(Balance.gameLength||1)).toFixed(1)).toLocaleString('ru-RU')+'%'):'';

 return (trial&&!won?'Звание «'+trial.title+'» · ':'')+difficulty+health+intelligence+' · Опыт до '+xp+' · '+coins(.8)+' – '+coins(1.2)+resinInfo+(profile?.items?.length>=500?' · Инвентарь полон (500/500) · Предметы не выпадают':' · Шанс предмета '+Math.round(PSRGearChance(profile)*100)+' %')+(won?'':' · Первая победа +'+Tiers.moneyText(PSRFirstBonus(level)))+(bonus?' · За всю линию +'+Tiers.moneyText(bonus):'');
}
// Keep the original listeners, including LootCompare's save callback.
function PSRResultLayout(overlay){
 const panel=overlay.querySelector('.result-panel');
 const back=panel?.querySelector('.to-map');
 if(!back||panel.querySelector('.psr-result-scroll'))return;
 const scroll=document.createElement('div'),footer=document.createElement('footer');
 scroll.className='psr-result-scroll';
 scroll.tabIndex=0;
 scroll.setAttribute('role','region');
 scroll.setAttribute('aria-label','Итоги боя');
 footer.className='psr-result-footer';
 const next=panel.querySelector('#psr-next-fight');
 if(next)footer.append(next);
 footer.append(back);
 const more=panel.querySelector('.rw-more-btn');
 const fit=panel.querySelector('.loot-fit');
 if(more&&fit)more.before(fit);
 if(more){
  more.textContent='Статистика и журнал';
  more.addEventListener('click',()=>{
   const expanded=more.getAttribute('aria-expanded')==='true';
   more.textContent=expanded?'Свернуть подробности':'Статистика и журнал';
   if(expanded)scroll.scrollTop+=more.getBoundingClientRect().top/(Number(document.documentElement.style.zoom)||1)-scroll.getBoundingClientRect().top/(Number(document.documentElement.style.zoom)||1);
  });
 }
 scroll.append(...panel.children);
 panel.append(scroll,footer);
}
function PSRNextFight(panel){
 const target=PSRProgressBattle?.nextTarget;
 if(!target)return;
 const btn=document.createElement('button');
 btn.type='button';btn.id='psr-next-fight';
 btn.textContent=(target.level%10===0?'★ Элитный бой':'Следующий бой')+' · ур. '+target.level;
 btn.onclick=()=>{
  const ticket=PSRProgressStore.issue('monster',target);
  if(!ticket){btn.classList.add('psr-unavailable');btn.textContent='Бой недоступен. Вернитесь в зал';return;}
  btn.disabled=true;
  window.PSRLoading.navigate(new URLSearchParams({ticket}).toString(),'Подготовка боя…');
 };
 panel.querySelector('.to-map').before(btn);
}
// HM's original probability and rarity weighting, restricted to PSR combat slots.
function PSRGearChance(hero){
 if(hero?.items?.length>=500)return 0;
 return hero?.wins===7&&!hero.items?.length?1:Balance.rewards.itemChance;
}
function PSRHuntGearRoll(hero,battleId,rand=Math.random){
 const level=Hero.levelOf(hero.xp).level,t=Hero.tierFor(level);
 if(rand()>=PSRGearChance(hero))return null;
 const pool=[];for(const it of Gear.itemsFor(hero.faction)){if(!PSRGearSlots.some(s=>Gear.fits(s,it.type)))continue;for(let n=0;n<({common:6,rare:3,epic:2}[it.rarity]||0);n++)pool.push(it);}
 if(!pool.length)return null;
 const pick=pool[Math.floor(rand()*pool.length)],tier=rand()<.3?Math.max(1,t-1):t;
 return {uid:'hunt-'+battleId,id:pick.id,tier};
}
function PSRProgressReward(){
 const b=PSRProgressBattle;
 if(!b||b.settled)return '';
 b.settled=true;
 const {left,right}=fighters;
 if(!heroActed()||left.hpEdited||right.hpEdited||testMult()!==1)return 'Зачётный опыт не начислен: проверочный бой.';
 const level=Hero.levelOf(b.hero.xp).level,heroTier=Hero.tierFor(level);
 const monsterId=Object.hasOwn(Bestiary.MONSTERS,right.monsterId)?right.monsterId:'rat';
 const monster=Bestiary.MONSTERS[monsterId];
 const baseXp=Hero.xpReward(PSRDev?{xp:1}:monster,right.tier,level,right.lvl);
 const amount=PSRDev||b.ticket.opponent?.id!==monsterId?baseXp:HuntRules.xp(baseXp,level,right.lvl,Hero.levelOf(b.hero.xp).need);
 let materials=null,item=null;
 if(!PSRDev){
  item=PSRHuntGearRoll(b.hero,b.ticket.id);
  const drops=Bestiary.rollDrops(monsterId,right.tier,Math.random,b.hero.faction,heroTier,1,right.lvl);
  // Hunt has no dungeon depth. Use HM's first-floor chance for the original scorpion color.
  const guard=monsterId==='golem'?PSRHuntGuard(b.ticket.opponent?.id,level):0;
  const gem=guard||(Stones.valid(monster.scorp)&&Math.random()<Stones.scorpChance(1)?monster.scorp:null);
  const gemCount=guard?Stones.dropCount(Math.random()):gem?1:0;
  materials={coins:PSRHuntCoins(drops.coins,right.lvl,b.hero.faction,!!right.elite),resources:drops.resources,gem,gemCount};
 }
 const encounter=b.ticket.mode==='monster'&&b.ticket.opponent?.id===monsterId?{id:monsterId,level:right.lvl,moves}:null;
 const knownRoutes=PSRProgressStore.routeWins();
 const first=!PSRDev&&encounter&&!knownRoutes[monsterId]?.includes(right.lvl);
 const next=PSRProgressStore.award(b.hero.id,b.hero.xp,b.hero.wins,amount,Hero.totalFor(Hero.MAX_LEVEL),b.ticket.id,item,materials,encounter);
 if(!next)return 'Награда не сохранена: профиль изменился или хранилище недоступно.';
 const gained=next.xp-b.hero.xp,to=Hero.levelOf(next.xp).level;
 Profile.data.xp=next.xp;
 if(materials)PSRRestoreMaterials();
 const loot=next.items?.find(i=>i.uid==='hunt-'+b.ticket.id),it=loot&&Gear.item(loot);
 if(loot&&!PSRDev)b.rewardRevision=next.armoryRevision||0;
 if(loot&&!Profile.data.items.some(i=>i.uid===loot.uid))Profile.data.items.push(loot);
 if(it&&it.rarity!=='common')setTimeout(()=>Sound.rare(),900);
 const reward=(label,value)=>PSRDev?label+' '+value:
  '<span class="psr-reward-row"><span>'+label+'</span> <b>'+value+'</b></span>';
 const lines=[PSRDev?'Зачётный бой: опыт +'+gained:'<span class="psr-xp-line">Путь охотника: опыт +'+gained+'</span>'];
 if(encounter&&!PSRDev&&next.challengeBonus)lines.push('Задания выполнены · +'+MonsterArt.moneyHtml(next.challengeBonus));
 if(!PSRDev&&next.lineBonus)lines.push('Все уровни пройдены · '+monster.name+' · +'+MonsterArt.moneyHtml(next.lineBonus));
 if(first){
  const before=HuntRules.unlocked(knownRoutes);
  for(const title of HuntRules.unlocked(next.routeWins))if(!before.includes(title))lines.push('Открыто звание «'+title+'»');
 }
 if(first)lines.push(reward('Первая победа:', '+'+MonsterArt.moneyHtml(PSRFirstBonus(right.lvl))));
 if(!PSRDev&&encounter&&right.lvl<Hero.MAX_LEVEL)b.nextTarget={id:monsterId,level:right.lvl+1};
 if(to>level)lines.push('<b class="lvlup">Новый уровень: '+to+'</b>');
 lines.push(reward('Зачётных побед:',next.wins));
 if(!PSRDev&&b.hero.items?.length>=500)lines.push('Инвентарь полон · Предметы не выпадают');
 if(it)lines.push('<b>Добыча: </b>'+it.name+' ('+Tiers.get(it.tier).name+')');
 if(materials){
  lines.push(reward('Монеты:',MonsterArt.moneyHtml(materials.coins)));
  if(materials.gem)lines.push('Самоцвет: '+Stones.name(materials.gem)+' ×'+materials.gemCount);
  for(const r of materials.resources){
   lines.push('<span class="psr-material">'+MonsterArt.resIcon(r.kind,r.tier)+
    '<span>'+Bestiary.RESOURCES[r.kind].name+' <small>'+Tiers.get(r.tier).name+'</small></span><b>×'+r.n+'</b></span>');
  }
 }
 return PSRDev?lines.join('<br>'):lines.map(line=>'<div class="psr-reward">'+line+'</div>').join('\n');
}
// The HM profile is sandboxed in PSR. Commit the new slots to the hunt record instead.
function PSREquipReward({loadout,stash}){
 const b=PSRProgressBattle;
 if(PSRDev||!b?.settled||b.rewardRevision===undefined)return false;
 const uid='hunt-'+b.ticket.id;
 const state=PSRProgressStore.armory(),v=PSRProgressStore.read();
 if(!state||!v||v.activeBattle||v.ticket||state.heroId!==b.hero.id||
    state.revision!==b.rewardRevision||v.wins!==b.hero.wins+1||
    !state.items.some(entry=>entry.uid===uid)||!Object.values(loadout).includes(uid))return false;
 const saved=PSRProgressStore.saveArmory(state.heroId,state.revision,{...state,loadout,stash});
 if(!saved)return false;
 PSRRestoreArmory(Profile.data,saved);
 delete b.rewardRevision;
 return true;
}
function PSRHuntStockChange(type,key,delta){
 const b=PSRProgressBattle;if(PSRDev||!b||b.ticket.mode!=='monster')return false;
 const next=PSRProgressStore.changeStock(b.hero.id,b.ticket.id,type,key,delta);
 if(!next)return false;
 // Preserve original bag objects (the renderer and useConsumable may hold references).
 const bag=type==='elixirs'?Profile.data.elixirs.bag:Profile.data.backpack;
 for(const k of Object.keys(bag))delete bag[k];Object.assign(bag,next[type]);
 return true;
}
let PSRArmorySession=null;
function PSRRestoreArmory(d,state=PSRProgressStore.armory()){
 d.items=state?.items||[];d.loadout=state?.loadout||Gear.emptyLoadout();d.favoriteItems=state?.favoriteItems||[];d.equipmentPresets=state?.equipmentPresets||[];d.stash=state?.stash||[];d.talents=state?.talents||{};
}
function PSRRestoreMaterials(){
 const stock=PSRProgressStore.materials();
 Object.assign(Profile.data,{coins:stock.coins,runeBag:stock.runes,stones:{bag:stock.gems,punch:stock.punch},resources:stock.resources});
}
function PSRHuntWorkshopPrice(id,level,faction){
 const tier=Hero.tierFor(level);
 if(id==='punch')return level>=PSRUnlock.sockets?Math.min(Stones.punchPrice(tier),Math.ceil(15*Bestiary.coinsAt('wolf',tier,10*tier-5))):null;
 if(level<PSRUnlock.runes||!Runes.SHOP.includes(id))return null;
 return PSRRunePrice(tier,faction);
}
function PSRHuntForgeControls(entry){
 if(!entry||!PSRArmorySession||!Inventory.inArmory||PSRProgressBattle)return '';
 const level=Profile.level(),stock=PSRProgressStore.materials();
 const temper=PSRTemperCost(entry);
 const upgrade=entry.tier<Tiers.MAX&&Hero.canWear(entry.tier+1,level)&&Gear.upgradeCost(entry);
 const rows=[];
 const button=(kind,label,disabled)=>`<button type="button" data-psr-forge="${kind}" ${disabled?'disabled':''}>${label}</button>`;
 const coins=n=>MonsterArt.moneyHtml(n);
 if(temper)rows.push(button('temper','Закалить до +'+temper.plus+' · '+coins(temper.coins),stock.coins<temper.coins));
 if(upgrade&&upgrade.ok!==false&&Array.isArray(upgrade.res)){
  const materials=upgrade.res.map(r=>`<span>${MonsterArt.resIcon(r.kind,r.tier)} × ${r.n}</span>`).join(' ');
  const short=upgrade.res.some(r=>(stock.resources[r.kind+':'+r.tier]||0)<r.n);
  rows.push(`<div class="ic-socket">${materials} ${button('tier','Повысить цвет · '+coins(upgrade.coins),short||stock.coins<upgrade.coins)}</div>`);
 }
 if(level>=PSRUnlock.gemUpgrade){
  for(let color=1;color<=Stones.COLORS;color++){
   if(!stock.gems[color]||entry.cut===color)continue;
   const cost=Stones.cutCost(color);
   rows.push(button('cut:'+color,'Огранить · '+Stones.name(color)+' × '+cost,stock.gems[color]<cost));
  }
 }
 return rows.length?`<section class="ic-runes"><h3>Кузница</h3>${rows.join(' ')}</section>`:'';
}
function PSRHuntCardEnhancement(uid,button){
 if(PSRProgressBattle||!PSRArmorySession||!Inventory.inArmory)return false;
 const d=button.dataset;
 const actions={
  drill:{kind:'drill'},remove:{kind:'gem-remove',slot:Number(d.gemSlot)},
  gemInsert:{kind:'gem-insert',color:Number(d.gemInsert),slot:Number(d.gemSlot)},
  runeInsert:{kind:'rune-insert',id:d.runeInsert,slot:Number(d.runeSlot)},
  runeUp:{kind:'rune-upgrade',slot:Number(d.runeUp)},
  runeRemove:{kind:'rune-remove',slot:Number(d.runeRemove)}
 };
 const [forge,color]=(d.psrForge||'').split(':');
 const action=forge?{kind:forge,color:Number(color)}:actions[d.gem||Object.keys(d).find(k=>Object.hasOwn(actions,k))];
 if(!action)return false;
 const {heroId,revision}=PSRArmorySession;
 const result=PSRProgressStore.enhance(heroId,revision,uid,action);
 if(!result.ok){
  if(result.reason==='stale'||result.reason==='storage')button.textContent='Откройте оружейную заново';
  return false;
 }
 PSRArmorySession={heroId,revision:result.revision};
 PSRRestoreArmory(Profile.data);
 PSRRestoreMaterials();
 return true;
}
function PSRSaveArmory(d){
 if(PSRDev||PSRProgressBattle||!PSRArmorySession||!Inventory.inArmory)return null;
 const next=PSRProgressStore.saveArmory(PSRArmorySession.heroId,PSRArmorySession.revision,{loadout:d.loadout,equipmentPresets:d.equipmentPresets,favoriteItems:d.favoriteItems,stash:d.stash,talents:d.talents});
 if(next){PSRArmorySession={heroId:next.heroId,revision:next.revision};return true;}
 PSRRestoreArmory(d);PSRArmorySession=null;
 // Original calls do not always check save's return value. Clearly report and restore the stored state.
 window.alert('Снаряжение не сохранено. Профиль изменён в другой вкладке или хранилище недоступно. Откройте оружейную заново.');setTimeout(()=>{ItemInfo.close();Inventory.close();},0);return false;
}
function PSRPrepare(){
 window.PSRLoading?.set(40,'Подготовка героя…');
 Profile.sandbox(true);
 // PSR battle policy: use original result handling, but never wear equipment.
 const end=Profile.battleEnd.bind(Profile);
 Profile.battleEnd=(result,options={})=>end(result,{...options,noWear:true});
 Profile.wearLoss=()=>({worn:0,broken:[]});
 Profile.repairItem=()=>false;
 const q=new URLSearchParams(location.search),d=Profile.data;
 PSRProgressBattle=q.has('ticket')?PSRProgressStore.claim(q.get('ticket')):null;if(PSRProgressBattle)PSRProgressBattle.settled=false;const publicHero=!PSRDev?PSRProgressStore.read():null;const chosen=PSRProgressBattle?{...PSRProgressBattle.hero,level:Hero.levelOf(PSRProgressBattle.hero.xp).level}:publicHero?{...publicHero,level:Hero.levelOf(publicHero.xp).level}:PSRDev?PSRHeroParams(q):{name:'Герой',faction:'human',gender:'m',level:1};d.name=chosen.name;d.faction=chosen.faction;d.gender=chosen.gender;d.xp=PSRProgressBattle?PSRProgressBattle.hero.xp:publicHero?publicHero.xp:Hero.totalFor(chosen.level);d.petStay=true;
 d.talents=PSRProgressBattle?{}:PSRReadTalents(q,chosen);const gear=PSRProgressBattle?Gear.emptyLoadout():PSRActiveGear(PSRReadGear(q,chosen),chosen);d.items=Object.values(gear).filter(Boolean);d.loadout=Object.fromEntries(Gear.SLOTS.map(s=>[s,gear[s]?.uid||null]));
 if(!PSRDev){
  PSRRestoreArmory(d);Profile.budget=()=>Infinity;
  const addTalent=Profile.addTalent.bind(Profile);Profile.addTalent=id=>!PSRProgressBattle&&!!PSRArmorySession&&Inventory.inArmory&&addTalent(id);Profile.resetTalents=()=> 'coins';
  const stock=PSRProgressStore.stock();d.backpack={...stock.backpack};d.elixirs={active:{},bag:{...stock.elixirs}};
  if(PSRProgressBattle){Profile.addElixir=(kind,tier,n=1)=>PSRHuntStockChange('elixirs',Elixirs.key(kind,tier),n);
  Profile.takeElixir=(kind,tier)=>PSRHuntStockChange('elixirs',Elixirs.key(kind,tier),-1);
  Profile.addConsumable=(key,n=1)=>PSRHuntStockChange('backpack',key,n);}
 }
 d.tutorial=Object.assign(d.tutorial||{},{done:true,step:null});d.testX10=false;d.testAllSpells=false;
}
function PSRHome(){
 const q=new URLSearchParams(location.search),keep=new URLSearchParams();if(PSRDev)keep.set('dev','1');if(q.has('ticket')){if(!PSRDev&&PSRProgressBattle)PSRProgressStore.closeStockBattle(PSRProgressBattle.hero.id,PSRProgressBattle.ticket.id);keep.set('arena',PSRProgressBattle?.ticket.mode||'hero');window.PSRLoading.navigate(keep.toString(),'Возвращение в зал…');return;}
 for(const k of ['name','faction','gender','level','gear','talents','opponentFaction','opponentGender','opponentLevel','monster','monsterLevel'])if(q.has(k))keep.set(k,q.get(k));
 keep.set('arena',q.get('mode')||'hero');
 window.PSRLoading.navigate(keep.toString(),'Возвращение в зал…');
}
function PSRStart(){
 const q=new URLSearchParams(location.search),mode=PSRProgressBattle?PSRProgressBattle.ticket.mode:q.has('ticket')||!PSRDev?'':q.get('mode')||(!q.has('arena')&&q.has('monster')?'monster':'');
 window.PSRLoading?.set(65,mode?'Подготовка арены…':'Подготовка зала…');
 MapView.returnFromBattle=PSRHome;
 if(typeof Screens!=='undefined'&&Screens.isOpen)Screens.close();
 document.getElementById('splash')?.remove();
 if(mode==='hero'){
  const faction=PSRFac(PSRProgressBattle?PSRProgressBattle.ticket.opponent?.faction:q.get('opponentFaction')),gender=PSRGender(PSRProgressBattle?PSRProgressBattle.ticket.opponent?.gender:q.get('opponentGender')),level=PSRProgressBattle?Hero.levelOf(PSRProgressBattle.hero.xp).level:PSRLevel(q.get('opponentLevel'));
  MapView.startSpecial({id:'bandit',tier:Tiers.tierOfLevel(level),arena:{nick:Factions.heroTitle(faction,gender),faction,gender,level,ai:level,seed:1}});
 }else if(mode==='monster'){
  const opponent=PSRProgressBattle?.ticket.opponent;
  const heroLevel=PSRProgressBattle?Hero.levelOf(PSRProgressBattle.hero.xp).level:1;
  const guard=PSRProgressBattle&&!PSRDev&&PSRHuntGuard(opponent?.id,heroLevel);
  const requestedId=PSRProgressBattle?(PSRDev?'rat':opponent?.id):q.get('monster');
  const id=guard?'golem':Object.hasOwn(Bestiary.MONSTERS,requestedId)?requestedId:'rat';
  const lvl=PSRProgressBattle?(guard||PSRDev||opponent?.level==null?heroLevel:PSRLevel(opponent.level)):PSRLevel(q.get('monsterLevel'));
  const elite=guard?null:PSREliteAt(lvl);
  if(PSRProgressBattle&&!PSRDev&&!guard&&opponent?.id===id)PSRProgressBattle.pressure=HuntRules.pressure(PSRProgressStore.routeWins(),id,lvl);
  MapView.startTraining(id,Tiers.tierOfLevel(lvl),{lvl,elite});
 }else{
  if(PSRDev)PSRSelection(q);else PSRPublicSelection(q);document.documentElement.dataset.psrOriginal='lobby';return;
 }
 document.documentElement.dataset.psrMode=mode;
 document.documentElement.dataset.psrOriginal='ready';
}
function PSRScreenLabel(){
 const on=!!(document.fullscreenElement||document.webkitFullscreenElement||document.documentElement.classList.contains('pseudo-fs'));
 for(const b of document.querySelectorAll('#psr-fullscreen,#more-menu [data-do="fullscreen"]')){
  b.textContent=on?'⛶ Свернуть':'⛶ Полный экран';
  b.setAttribute('aria-pressed',String(on));
 }
}
const psrScreenItem=document.querySelector('#more-menu [data-do="fullscreen"]');
if(psrScreenItem)psrScreenItem.parentElement.prepend(psrScreenItem);
for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,PSRScreenLabel);
PSRScreenLabel();
function PSRPublicSelection(q){
 document.body.classList.add('psr-lobby');document.body.classList.remove('mode-battle');document.body.classList.add('mode-map');
 const make=(tag,attrs={},content='')=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);n.textContent=content;return n;};
 const root=make('main',{id:'psr-lobby'}),head=make('header',{class:'psr-heading'});head.append(make('h1',{},'Первый среди равных'));root.append(head);document.body.append(root);
 function button(id,label,fn){const b=make('button',{type:'button',id,class:'psr-small-action'},label);b.onclick=fn;return b;}
 const content=make('section',{id:'psr-public-content',class:'psr-panel'});root.append(content);
 const views={'Герои':'herocard','Снаряжение':'forge','Таланты':'castle','Мастерская художника':'artistWorkshop','Летопись':'library','Задания':'help','Книга монстров':'best','Рейтинг':'valor','Настройки':'wiki','Выбор боя':'arena','Арена героев':'arena','Арена равных':'arena','Путь чемпиона':'castle','Главное меню':'castle'};
 function setScene(id){
  content.dataset.room=id;
  document.body.style.setProperty('--psr-room','url("art/ui/bg-'+id+'.webp")');
 }
 function leaveHall(){setScene('hunter');document.body.classList.remove('psr-hall-view');head.hidden=false;content.classList.add('psr-panel');}
 function home(){
  document.body.classList.add('psr-hall-view');head.hidden=true;content.classList.remove('psr-panel');content.replaceChildren();
  const hall=make('section',{id:'psr-arena-hall','aria-label':'Выбор противника'}),scene=make('div',{class:'psr-approved-scene psr-public-scene'}),art=make('img',{id:'psr-approved-art',src:'art/psr/approved-hall.webp',width:'1672',height:'941',alt:'Первый среди равных — выбор противника'});
  const mobileArt=make('img',{class:'psr-mobile-hall-art',src:'art/psr/mobile-hall.webp',alt:''});
  mobileArt.addEventListener('error',()=>scene.classList.add('psr-mobile-art-failed'));
  const mobileTitle=make('p',{class:'psr-mobile-hall-title'},'Первый среди равных');
  const hero=button('arena-hero','Арена героев',pvp),monster=button('arena-monster','Путь охотника',hunt);
  for(const [b,name] of [[hero,'Арена героев'],[monster,'Путь охотника']]){
   b.className='psr-scene-hit';b.setAttribute('aria-label',name);b.replaceChildren(make('span',{class:'psr-hit-label'},name));
  }
  const hunter=PSRProgressStore.read();
  const journey=hunter?PSRName(hunter.name)+' · ур. '+Hero.levelOf(hunter.xp).level:'Начать охоту';
  for(const [b,title,subtitle,action] of [
   [hero,'Два режима дуэлей','Сетевые бои пока закрыты','Условия арены'],
   [monster,journey,PSRHuntRoster.length+' видов монстров · 100 уровней',hunter?'Продолжить':'Создать героя']
  ]){
   const info=make('span',{class:'hall-inlay',id:b.id+'-info'});
   info.append(make('strong',{},title),make('span',{},subtitle));
   b.setAttribute('aria-describedby',info.id);
   b.append(info,make('span',{class:'hall-action','aria-hidden':'true'},action));
  }
  const nav=make('nav',{id:'psr-bottom-nav',class:'psr-public-nav','aria-label':'Главное меню'});
  for(const [id,label,fn] of [['back','Назад',startMenu],['hero','Герой',heroInfo],['gear','Снаряжение',equipment],['talents','Таланты',talents],['battle','Бой',battleMenu],['quests','Задания',()=>rewards(true)],['rating','Рейтинг',rating],['chronicle','Летопись',rewards],['settings','Настройки',settings]]){
   const b=button('psr-nav-'+id,label,fn);b.dataset.section=id;b.setAttribute('aria-label',label);nav.append(b);
  }
  art.addEventListener('error',()=>scene.classList.add('psr-art-failed'));
  const crest=make('div',{class:'psr-hall-crest'});crest.append(mobileArt);
  const screenButton=button('psr-fullscreen','⛶ Полный экран',async()=>{await toggleFullscreen();PSRScreenLabel();});
  scene.append(art,crest,mobileTitle,hero,monster,nav,screenButton);hall.append(scene);content.append(hall);PSRScreenLabel();
 }
 function section(title,desc){leaveHall();setScene(views[title]||"castle");content.replaceChildren(make('h2',{},title),button('psr-public-back','Назад',home));if(desc)content.append(make('p',{},desc));}
 const makeHuntPortrait=portrait;
 function portrait(faction,gender){
  const pic=make('span',{class:'hunter-portrait'});
  pic.innerHTML=Art.portrait(Factions.heroKind(faction,gender));
  return pic;
 }
 function createHunter(){
  setScene("faction");
  const form=make('form',{id:'hunter-form'}),fields=make('div',{class:'hunter-fields'});
  const name=make('input',{id:'psr-hunt-name',maxlength:32,value:'Герой',autocomplete:'off'});
  const fac=make('select',{id:'psr-hunt-faction'}),gender=make('select',{id:'psr-hunt-gender'});
  for(const f of PSR_FACS)fac.append(make('option',{value:f},Factions.get(f).name));
  for(const [g,t] of [['m','Мужской'],['f','Женский']])gender.append(make('option',{value:g},t));
  for(const [title,field] of [['Имя героя',name],['Народ',fac],['Пол',gender]]){
   const label=make('label',{for:field.id},title);label.append(field);fields.append(label);
  }
  const cards=make('div',{class:'hunter-nations',role:'group','aria-label':'Выберите народ'}),trait=make('div',{class:'hunter-trait','aria-live':'polite'});
  const status=make('span',{role:'status'});
  function refresh(){
   const f=Factions.get(fac.value);
   trait.replaceChildren(make('small',{},f.name+' · Особенность народа'),make('strong',{},f.ability.name),make('span',{},f.ability.desc));
   for(const card of cards.children){
    card.setAttribute('aria-pressed',String(card.dataset.nation===fac.value));
    card.replaceChildren(portrait(card.dataset.nation,gender.value),make('span',{},Factions.get(card.dataset.nation).name));
   }
  }
  for(const f of PSR_FACS){
   const card=button('hunter-'+f,'',()=>{fac.value=f;refresh();});
   card.dataset.nation=f;cards.append(card);
  }
  gender.onchange=fac.onchange=refresh;refresh();
  form.onsubmit=e=>{
   e.preventDefault();
   if(PSRProgressStore.create({name:PSRName(name.value),faction:fac.value,gender:gender.value}))hunt();
   else status.textContent='Не удалось создать героя. Проверьте сохранение.';
  };
  form.append(make('h3',{},'Выберите народ'),cards,trait,fields,
   make('button',{id:'psr-hunt-create',type:'submit',class:'psr-small-action'},'Создать героя'),status,
   make('small',{},'Первый уровень · Прогресс охоты сохраняется отдельно от арены.'));
  content.append(form);
 }
 function heroInfo(){const v=PSRProgressStore.read();section('Герои',v?'':'Создайте героя в Пути охотника.');
  if(v){
   const state=PSRProgressStore.armory(),info=Hero.levelOf(v.xp),hero={...v,level:info.level};
   const gear=Object.fromEntries(Object.entries(state.loadout).map(([slot,uid])=>[slot,state.items.find(i=>i.uid===uid)||null]));
   const bare=PSRPreview(hero,{},{}),worn=PSRPreview(hero,gear,{}),full=PSRPreview(hero,gear,state.talents);
   const panel=make('article',{id:'psr-summary',class:'hunt-record'});
   const titles=HuntRules.unlocked(PSRProgressStore.routeWins());
   const select=make('select',{id:'psr-title','aria-label':'Звание героя'});
   select.append(make('option',{value:''},'Без звания'));
   for(const title of titles)select.append(make('option',{value:title},title));
   select.value=titles.includes(v.title)?v.title:'';
   const message=make('span',{role:'status'},titles.length?'':'Выполняйте задания летописи, чтобы открыть звания.');
   select.onchange=()=>{
    if(PSRProgressStore.setTitle(v.id,select.value))message.textContent=select.value?'Звание выбрано':'Звание снято';
    else {select.value=PSRProgressStore.read()?.title||'';message.textContent='Не удалось сохранить звание.';}
   };
   const identity=make('div',{class:'hunter-identity'});
   const infoBox=make('div',{class:'hunter-heading'});
   const max=info.level===Hero.MAX_LEVEL;
   infoBox.append(make('strong',{},v.name),make('span',{},Factions.get(v.faction).name+' · Уровень '+info.level),
    make('progress',{'aria-label':'Опыт',value:max?1:info.into,max:max?1:info.need}),
    make('small',{},max?'Максимальный уровень':'До уровня '+(info.level+1)+' · '+(info.need-info.into)+' опыта'));
   identity.append(portrait(v.faction,v.gender),infoBox);
   const titlesBox=make('div',{class:'hunter-title'});
   const titleText=make('strong',{class:'hunter-current-title'},select.value);
   select.addEventListener('change',()=>{titleText.textContent=select.value;});
   titlesBox.append(make('label',{for:select.id},'Звание героя'),select,titleText,message);
   const modes=make('div',{class:'hunter-switch',role:'group','aria-label':'Расчёт характеристик'});
   const grid=make('div',{class:'hunter-values','aria-live':'polite'});
   const names=['Основа','С вещами','Итог'];
   const caption=make('small',{class:'hunter-note'});
   function show(index){
    const fighter=[bare,worn,full][index];
    caption.textContent=['Уровень и особенности народа','Снаряжение, комплекты, руны и самоцветы','Все постоянные характеристики с талантами'][index];
    Array.from(modes.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(index===i)));
    grid.replaceChildren();
    for(const key of ['health','power','defense','initiative','block','ricochet','fury','cunning','venom','leech','leechPower']){
     const val=key==='health'?fighter.max:key==='power'?Combat.basePower(fighter):key==='defense'?Combat.armorOf(fighter):fighter.stats[key]||0;
     if(!val&&['venom','leech','leechPower'].includes(key))continue;
     const tile=make('div',{'data-stat':key});
     const suffix=['health','power','defense'].includes(key)?'':'%';
     tile.append(make('img',{src:Art.url('ui/stat-'+key),alt:''}),make('span',{},Gear.STAT_NAMES[key]),
      make('b',{},Number(val).toLocaleString('ru',{maximumFractionDigits:2})+suffix));
     grid.append(tile);
    }
   }
   names.forEach((name,i)=>modes.append(button('hunter-stats-'+i,name,()=>show(i))));
   show(2);
   const actions=make('div',{class:'hunter-actions'});
   actions.append(button('psr-hero-gear','Снаряжение · '+state.items.length+'/500',equipment),button('hunter-talents','Таланты · '+Talents.left(state.talents,info.level),talents));
   panel.append(identity,titlesBox,modes,caption,grid,actions);
   content.append(panel);
  }
  content.append(button('psr-open-hunt','Путь охотника',hunt));}
 function equipment(){const v=PSRProgressStore.read();if(!v){section('Снаряжение','Создайте героя в Пути охотника.');content.append(button('psr-open-hunt','Путь охотника',hunt));return;}Object.assign(Profile.data,{name:v.name,faction:v.faction,gender:v.gender,xp:v.xp});PSRRestoreArmory(Profile.data);section('Снаряжение','Добыто предметов: '+Profile.data.items.length+'. Менять снаряжение можно между боями.');content.append(button('psr-open-equipment','Открыть оружейную',openArmory));if(Hero.levelOf(v.xp).level>=PSRUnlock.runes)content.append(button('psr-open-workshop','Мастерская художника',()=>workshop()));
  const state=PSRProgressStore.armory();
  if(state.items.length)showBag(state);
 }
 function showBag(state){
  const controls=make('div',{class:'hunter-fields'});
  const query=make('input',{type:'search',placeholder:'Название вещи','aria-label':'Поиск вещей'});
  const filter=make('select',{'aria-label':'Показать вещи'}),sort=make('select',{'aria-label':'Сортировка вещей'});
  for(const [key,name] of [['all','Все вещи'],['fav','Избранное'],['worn','Надето'],['free','В сумке'],['saved','В комплектах']])filter.append(make('option',{value:key},name));
  for(const [key,name] of [['new','Сначала новые'],['tier','По цвету'],['plus','По закалке'],['name','По названию']])sort.append(make('option',{value:key},name));
  const reset=button('psr-bag-reset','Сбросить фильтры',()=>{
   query.value='';filter.value='all';sort.value='new';render();query.focus();
  });
  controls.append(query,filter,sort,reset);
  const list=make('div',{class:'hunter-items'}),count=make('p',{role:'status'});
  const rows=state.items.map((entry,i)=>({entry,i,it:Gear.item(entry)}));
  const dialog=make('dialog',{class:'hunter-fit','aria-label':'Примерка снаряжения'});
  function fit(entry){
   const close=button('hunter-close','Закрыть',()=>dialog.close());
   close.classList.add('to-map');
   dialog.replaceChildren(close);
   LootCompare.mount(dialog,[entry.uid],plan=>{
    const current=PSRProgressStore.read();
    if(!current||current.activeBattle||current.ticket||current.wins!==wins)return false;
    const saved=PSRProgressStore.saveArmory(state.heroId,state.revision,{...state,...plan});
    if(!saved)return false;
    state=saved;PSRRestoreArmory(Profile.data,state);render();
    return true;
   });
   const heading=dialog.querySelector('.fit-card strong');
   if(heading)heading.textContent=heading.textContent.replace(/^Добыча · /,'');
   const leave=dialog.querySelector('.fit-card > button');
   if(leave)leave.onclick=()=>dialog.close();
   dialog.showModal();
  }
  const wins=PSRProgressStore.read().wins;
  function render(){
   const term=query.value.trim().toLocaleLowerCase('ru');
   const fav=new Set(state.favoriteItems),worn=new Set(Object.values(state.loadout));
   const saved=new Set(state.equipmentPresets.flatMap(p=>Object.values(p.slots)));
   const matches=rows.filter(({entry:e,it})=>it.name.toLocaleLowerCase('ru').includes(term)&&
    ({all:true,fav:fav.has(e.uid),worn:worn.has(e.uid),free:!worn.has(e.uid),saved:saved.has(e.uid)})[filter.value]);
   matches.sort((a,b)=>(sort.value==='name'?a.it.name.localeCompare(b.it.name,'ru'):sort.value==='tier'?b.entry.tier-a.entry.tier:sort.value==='plus'?(b.entry.plus||0)-(a.entry.plus||0):0)||b.i-a.i);
   reset.hidden=!query.value&&filter.value==='all'&&sort.value==='new';
   count.textContent=matches.length?'Найдено '+matches.length+' из '+rows.length+' · Комплекты '+state.equipmentPresets.length+'/5':'Вещи не найдены. Измените запрос или сбросьте фильтры.';
   list.replaceChildren();
   for(const {entry:e,it} of matches){
    const card=make('article',{'data-gear':e.uid});
    const icon=make('span',{class:'hunter-item-icon'});icon.innerHTML=itemIcon(it.type,'',it.id);
    const tier=Tiers.get(e.tier);
    card.style.setProperty('--tone',tier.color);
    card.append(icon,make('strong',{},it.name+(e.plus?' +'+e.plus:'')),
     make('small',{},[tier.name,fav.has(e.uid)&&'★ Избранное',worn.has(e.uid)&&'Надето'].filter(Boolean).join(' · ')));
    if(saved.has(e.uid)){
     const names=state.equipmentPresets.filter(p=>Object.values(p.slots).includes(e.uid)).map(p=>p.name);
     card.append(make('small',{class:'hunter-saved-in'},'Комплекты · '+names.join(', ')));
    }
    if(!worn.has(e.uid))card.append(button('fit-'+e.uid,'Сравнить',()=>fit(e)));
    list.append(card);
   }
  }
  query.oninput=filter.onchange=sort.onchange=render;
  const ids=PSRProgressStore.duplicateIds();
  if(ids.length){
   const clear=button('psr-clear-duplicates','Убрать повторы · '+ids.length,()=>{
    if(!window.confirm('Удалить лишние копии без возврата и компенсации? Количество — '+ids.length+'. По одному экземпляру каждого вида и цвета останется. Избранное, надетое, комплекты и улучшения сохранятся.'))return;
    if(!PSRProgressStore.discardDuplicates(state.heroId,state.revision,ids))window.alert('Состав сумки изменился или сохранение недоступно. Проверьте вещи ещё раз.');
    equipment();
   });
   content.append(clear);
  }
  content.append(controls,count,list,dialog);render();
 }
 function workshop(message=''){
  const hero=PSRProgressStore.read(),state=PSRProgressStore.armory();
  if(!hero||!state)return equipment();
  const level=Hero.levelOf(hero.xp).level,stock=PSRProgressStore.materials();
  if(level<PSRUnlock.runes)return equipment();
  section('Мастерская художника','Монеты: '+Tiers.moneyText(stock.coins));
  const grid=make('div',{class:'psr-public-choices'}),status=make('p',{role:'status'},message);
  for(const id of [...Runes.SHOP,'punch']){
   const price=PSRHuntWorkshopPrice(id,level,hero.faction);
   if(price===null)continue;
   const name=id==='punch'?'Пробойник':Runes.CATALOG[id].name;
   const count=id==='punch'?stock.punch:stock.runes[id]||0;
   const buy=button('psr-buy-'+id,'Купить · '+Tiers.moneyText(price),()=>{
    const saved=PSRProgressStore.buyWorkshop(hero.id,state.revision,id);
    workshop(saved?'Куплено: '+name:'Покупка не выполнена. Проверьте запас монет.');
    document.getElementById('psr-buy-'+id)?.focus();
   });
   buy.disabled=stock.coins<price;
   const card=make('section',{class:'psr-panel'});
   card.classList.add('hunter-supply');
   const title=make('h3',{},name);
   if(id!=='punch')title.insertAdjacentHTML('afterbegin',Runes.icon(id));
   const hint=id==='punch'?'Открывает гнездо. Для установки нужна смола. Чаще всего она выпадает у Смоляного пня.':Runes.descAt(id,Hero.tierFor(level))+(id==='rune-might'?' · Одноручное оружие':'');
   card.append(title,make('p',{class:'hunter-effect'},hint),make('small',{},'В запасе · '+count),buy);
   if(buy.disabled)card.append(make('small',{class:'hunter-short'},'Не хватает '+Tiers.moneyText(price-stock.coins)));
   grid.append(card);
  }
  content.append(button('psr-workshop-gear','К снаряжению',equipment),status,grid);
 }
 document.addEventListener('psr-armory-closed',()=>{if(content.querySelector('#psr-open-equipment'))equipment();else if(content.querySelector('#psr-open-talents'))talents();});
 function openArmory(){const v=PSRProgressStore.read(),state=PSRProgressStore.armory();if(!v||!state)return;Object.assign(Profile.data,{name:v.name,faction:v.faction,gender:v.gender,xp:v.xp});PSRRestoreArmory(Profile.data,state);PSRRestoreMaterials();PSRArmorySession={heroId:state.heroId,revision:state.revision};document.body.classList.add('psr-hunt-armory');Inventory.open('left',{armory:true});}
 function talents(message=''){
  const v=PSRProgressStore.read();
  if(!v){section('Таланты','Создайте героя в Пути охотника.');content.append(button('psr-open-hunt','Путь охотника',hunt));return;}
  const state=PSRProgressStore.armory(),level=Hero.levelOf(v.xp).level;
  const spent=Talents.spent(state.talents),cost=Talents.respecCost(level),coins=PSRProgressStore.materials().coins;
  section('Таланты','Одно очко каждые '+Talents.EVERY+' ур.');
  const points=make('div',{class:'hunter-points'});
  for(const [label,value] of [['Свободно',Talents.left(state.talents,level)],['Вложено',spent]]){
   const line=make('div');line.append(make('span',{},label),make('strong',{},String(value)));points.append(line);
  }
  const next=(Math.floor(level/Talents.EVERY)+1)*Talents.EVERY;
  content.append(points,make('p',{class:'hunter-note'},next<=Hero.MAX_LEVEL?'Следующее очко на уровне '+next:'Все очки за уровни получены'));
  const status=make('p',{role:'status'},typeof message==='string'?message:'');
  content.append(button('psr-open-talents','Открыть таланты героя',openArmory),status);
  if(!spent)return;
  content.append(make('p',{},'Баланс · '+Tiers.moneyText(coins)+' · Стоимость сброса · '+Tiers.moneyText(cost)));
  if(coins<cost){content.append(make('p',{},'Для сброса не хватает '+Tiers.moneyText(cost)),button('psr-earn','Путь охотника',hunt));return;}
  const reset=button('psr-reset-talents','Сбросить таланты',()=>{
   reset.remove();
   status.textContent='Вернуть все вложенные очки и списать '+Tiers.moneyText(cost)+'?';
   content.append(button('psr-reset-confirm','Подтвердить списание',()=>{
    const ok=PSRProgressStore.resetTalents(v.id,state.revision,cost);
    talents(ok?'Очки возвращены. Списано '+Tiers.moneyText(cost):'Сброс отклонён. Проверьте баланс и активные бои.');
   }),button('psr-reset-cancel','Отмена',()=>talents()));
  });
  content.append(reset);
 }
 function rewards(tasks=false){
  const routes=PSRProgressStore.routeWins(),species=PSRHuntRoster.filter(id=>routes[id]?.length);
  const goals=HuntRules.achievements(routes);
  section(tasks===true?'Задания':'Летопись','Побед в Пути охотника: '+(PSRProgressStore.read()?.wins||0)+' · Открыто видов: '+species.length+' / '+PSRHuntRoster.length);
  const profile=PSRProgressStore.read();
  if(tasks===true){
   const {day,week}=HuntRules.challenges(profile?.challenges,Date.now()).progress;
   for(const [label,m] of [['Сегодня',day],['На этой неделе',week]]){
    const row=make('article',{class:'hunt-record'});
    row.dataset.earned=String(m.count===m.goal);
    row.append(make('strong',{},label),make('span',{},'Победы над монстрами · '+m.count+' / '+m.goal),make('progress',{value:m.count,max:m.goal}),make('span',{},(m.count===m.goal?'Получено · ':'Награда · ')+Tiers.moneyText(m.coins)));
    if(m.count<m.goal)row.append(make('small',{},'Осталось побед · '+(m.goal-m.count)));
    content.append(row);
   }
   content.append(make('p',{},'Награды зачисляются автоматически. Новый день начинается в полночь по Москве, неделя — в понедельник.'));
  }
  const progress=make('div',{class:'hunter-goals'});
  for(const [title,n,goal,label] of goals){
   const row=make('article',{'data-earned':String(n>=goal)});
   const medal={'Следопыт':'visit','Знаток зверей':'tactician','Гроза элиты':'elite','Мастер охоты':'flawless','Покоритель линии':'lines','Волчья хватка':'swift','Сокрушитель':'giant'}[title];
   if(medal)row.style.setProperty('--distinction','url("art/ui/medal-'+medal+'.webp")');
   row.append(make('strong',{},(n>=goal?'✓ ':'')+title),make('small',{},label+' · '+Math.min(n,goal)+' / '+goal),
    make('progress',{'aria-label':title,value:Math.min(n,goal),max:goal}));
   progress.append(row);
  }
  const earned=goals.filter(([,n,total])=>n>=total).length;
  const toggle=button('psr-goal-filter','Только незавершённые',()=>{
   const active=toggle.getAttribute('aria-pressed')!=='true';
   toggle.setAttribute('aria-pressed',String(active));
   toggle.textContent=active?'Все звания':'Только незавершённые';
   for(const row of progress.children)row.hidden=active&&row.dataset.earned==='true';
  });
  toggle.setAttribute('aria-pressed','false');
  content.append(make('h3',{},'Звания · '+earned+' из '+goals.length));
  if(earned&&earned<goals.length)content.append(toggle);
  content.append(progress);
  if(tasks!==true)content.append(button('psr-book','Книга монстров',book));
  content.append(button('psr-chronicle-hunt','Путь охотника',hunt));
 }
 function routeButton(id,won){
  const level=HuntRules.nextLevel(won);
  const b=button('psr-continue-'+id,(won.length===100?'Повторить':'К бою')+' · ур. '+level,()=>{
   const nodes=Array.from(content.children),y=window.scrollY,top=root.scrollTop;
   hunt();
   const dialog=document.querySelector('.psr-hunt-feature');
   if(!dialog)return;
   dialog.addEventListener('close',()=>{
    content.replaceChildren(...nodes);root.scrollTop=top;window.scrollTo(0,y);b.focus({preventScroll:true});
   },{once:true});
   document.getElementById('psr-hunt-'+id).click();
  });
  return b;
 }
 function book(){
  section('Книга монстров','Статистика новых боёв и все пройденные уровни');
  const profile=PSRProgressStore.read(),routes=PSRProgressStore.routeWins();
  const search=make('input',{type:'search',placeholder:'Имя или ресурс','aria-label':'Поиск по книге'});
  const list=make('div',{class:'hunt-book'});
  const controls=make('div',{class:'psr-book-controls'});
  const filter=make('select',{'aria-label':'Прогресс охоты',id:'psr-book-filter'});
  for(const [key,text] of [['all','Все монстры'],['new','Без побед'],['started','В процессе'],['done','Пройдены полностью']])filter.append(make('option',{value:key},text));
  const reset=button('psr-book-reset','Сбросить',()=>{search.value='';filter.value='all';render();search.focus();});
  const found=make('p',{role:'status',id:'psr-book-count'});
  controls.append(search,filter,reset);
  function render(){
   list.replaceChildren();
   for(const id of PSRHuntRoster){
    const m=Bestiary.MONSTERS[id],won=routes[id]||[],record=profile?.stats?.[id]||{};
    if(filter.value==='new'&&won.length||filter.value==='started'&&(!won.length||won.length===100)||filter.value==='done'&&won.length!==100)continue;
    const loot=m.drops.map(([kind])=>Bestiary.RESOURCES[kind].name).join(', ');
    if(!(m.name+' '+loot).toLowerCase().includes(search.value.trim().toLowerCase()))continue;
    const row=make('article',{class:'hunt-record'});
    if(Art.hasMonster(id))row.append(make('img',{src:Art.url('monsters/'+id),loading:'lazy',alt:'',class:won.length?'':'psr-route-unwon'}));
    row.append(make('strong',{},m.name+' · '+won.length+' %'),make('progress',{value:won.length,max:100}),
     make('span',{},m.desc||''),make('span',{},'Приём · '+(Bestiary.ABILITIES[m.ability]?.name||'Обычная атака')),
     make('span',{},'Ресурсы · '+(loot||'нет')),make('span',{},'Победы ≥ '+(record.wins??won.length)+' · Поражения '+(record.losses||0)+' · Макс. уровень '+Math.max(0,...won)+' · Рекорд ходов '+(record.best||'—')));
    if(profile)row.append(routeButton(id,won));
    list.append(row);
   }
   found.textContent=list.children.length?'Найдено · '+list.children.length+' из '+PSRHuntRoster.length:'Совпадений нет. Измените запрос или сбросьте фильтр.';
  }
  search.oninput=filter.onchange=render;content.append(controls,found,list);render();
 }
 function startHuntBattle(id, level){
  const ticket=PSRProgressStore.issue('monster',{id,level});
  if(!ticket){return false;}
  window.PSRLoading.navigate(new URLSearchParams({ticket}).toString(),'Подготовка боя…');
  return true;
 }
 function openHuntMap(back, label){
  leaveHall();
  content.replaceChildren(button('psr-hunt-map-back',label,back),PSRHuntMap(PSRHuntRoster,PSRProgressStore.routeWins(),(id,level)=>{
   if(!PSRProgressStore.read()){hunt();document.getElementById('psr-hunt-name')?.focus();return true;}
   return startHuntBattle(id,level);
  }));
 }
 function mapFromHunt(){openHuntMap(hunt,'К выбору монстра');}
 function settings(){
  section('Настройки','Первый среди равных · Версия '+GAME_VERSION+' · '+GAME_UPDATED);
  const sound=button('psr-sound-toggle',Sound.muted?'Включить звук':'Выключить звук',()=>{
   Sound.setMuted(!Sound.muted);
   sound.textContent=Sound.muted?'Включить звук':'Выключить звук';
  });
  const speed=button('psr-speed',AnimSpeed.label(),()=>{AnimSpeed.cycle();speed.textContent=AnimSpeed.label();});
  const size=button('psr-text',TextSize.label(),()=>{TextSize.toggle();size.textContent=TextSize.label();});
  const options=make('div',{class:'psr-options'});
  options.append(speed,size,sound,button('psr-hunt-map-open','Схема охоты',()=>openHuntMap(settings,'К настройкам')));
  content.append(options,make('p',{class:'psr-save-note'},PSRProgressStore.backupStatus()));
 }
 function startMenu(){
  section('Главное меню','Выберите свой путь или изучите противников перед боем.');
  const menu=make('div',{class:'psr-public-choices psr-destinations'});
  menu.append(button('psr-continue','Выбор противника',home),button('psr-start-hero','Герой',heroInfo),
   button('psr-start-settings','Настройки',settings),button('psr-start-book','Книга монстров',book));
  content.append(menu);
 }
 function battleMenu(){
  section('Выбор боя','Выберите режим или найдите противника на схеме.');
  const menu=make('div',{class:'psr-public-choices psr-destinations'});
  menu.append(button('psr-fight-hunt','Путь охотника',hunt),
   button('psr-fight-map','Схема охоты',()=>openHuntMap(battleMenu,'К выбору боя')),
   button('psr-fight-pvp','Арена героев',pvp));
  const last=PSRProgressStore.read()?.lastTarget;
  if(PSRHuntRoster.includes(last?.id)){
   const retry=button('psr-fight-last','Повторить · '+Bestiary.MONSTERS[last.id].name+' · ур. '+last.level,()=>{
    if(!startHuntBattle(last.id,last.level))retry.textContent='Не удалось начать бой. Проверьте другие вкладки.';
   });
   menu.append(retry);
  }
  content.append(menu);
 }
 function rating(){
  section('Рейтинг','Личные рекорды охоты · Сетевой рейтинг пока недоступен.');
  const profile=PSRProgressStore.read(),routes=PSRProgressStore.routeWins();
  const ids=PSRHuntRoster.filter(id=>routes[id]?.length).sort((a,b)=>routes[b].length-routes[a].length||Math.max(...routes[b])-Math.max(...routes[a]));
  if(!ids.length)content.append(make('p',{},'Одержите первую победу, чтобы увидеть свои результаты.'));
  content.append(button('psr-rating-hunt','Путь охотника',hunt));
  const records=make('div',{class:'hunt-book psr-ranking'});
  content.append(records);
  ids.forEach((id,i)=>{
   const row=make('article',{class:'hunt-record'});
   row.append(make('img',{src:Art.url('monsters/'+id),alt:'',loading:'lazy'}),make('strong',{},(i+1)+'. '+Bestiary.MONSTERS[id].name),
    make('span',{},'Станции · '+routes[id].length+' / 100 · Высший уровень '+Math.max(...routes[id])+' · Рекорд ходов '+(profile?.stats?.[id]?.best||'—')));
   row.append(make('progress',{value:routes[id].length,max:100,'aria-label':Bestiary.MONSTERS[id].name}),routeButton(id,routes[id]));
   records.append(row);
  });
 }
 function pvp(){
  section('Арена героев','Сетевые поединки пока закрыты. Сравните условия двух режимов.');
  const choices=make('div',{class:'psr-public-choices psr-duels'});
  for(const [id,title,desc,detail] of [
   ['equal','Арена равных','Одинаковые характеристики и экипировка.','Расходники действуют только в текущем поединке. Победы в охоте не дают преимущества.'],
   ['champion','Путь чемпиона','Своя экипировка и запас эликсиров.','Снаряжение и эликсиры накапливаются между боями. Прогресс хранится отдельно от охоты.']
  ]){
   const c=button('psr-mode-'+id,'',()=>{
    section(title,desc);
    document.getElementById('psr-public-back').onclick=pvp;
    content.append(make('p',{},detail),make('p',{class:'psr-section-status'},'Сетевые бои пока недоступны.'),
     button('psr-mode-hunt','Перейти к охоте',hunt));
   });
   c.className='psr-panel psr-mode';c.dataset.mode=id;
   c.append(make('h3',{},title),make('span',{},desc),make('p',{},'Условия режима →'));
   choices.append(c);
  }
  content.append(choices,button('psr-arena-to-hunt','Начать охоту на монстров',hunt));
 }
 function hunt(){leaveHall();const toolbar=make('div',{class:'psr-hunt-header'});toolbar.append(button('psr-public-back','Назад',home),make('h2',{},'Путь охотника'),button('psr-hunt-map-from-catalog','Схема охоты',mapFromHunt));content.replaceChildren(toolbar);let v=PSRProgressStore.read();if(!v)return createHunter();
 const info=Hero.levelOf(v.xp);
 const stock=PSRProgressStore.stock();
 const actions=make('div',{class:'psr-hunt-tools','aria-label':'Развитие охотника'});
 actions.append(button('psr-hunt-book','Книга монстров',book));
 if(PSRHuntRoster.includes(v.lastTarget?.id)&&HuntRules.canFight(v.routeWins?.[v.lastTarget.id]||[],v.lastTarget.level)){
  const {id,level}=v.lastTarget;
  actions.append(button('psr-retry','Повторить · '+Bestiary.MONSTERS[id].name+' · ур. '+level,()=>{
   if(!startHuntBattle(id,level))document.getElementById('psr-retry').textContent='Бой недоступен. Проверьте другие вкладки.';
  }));
 }
 actions.append(button('psr-hunt-gear','Снаряжение',equipment),button('psr-hunt-talents','Таланты',talents));
 if(info.level>=PSRUnlock.runes)actions.append(button('psr-hunt-workshop','Мастерская художника',()=>workshop()));
 const routes=PSRProgressStore.routeWins();
 const honor=HuntRules.unlocked(routes).includes(v.title)?' · '+v.title:'';
 const summary=make('div',{class:'hunt-banner'});
 const details=make('div',{id:'psr-hunt-progress'});
 const xp=make('progress',{max:info.level>=Hero.MAX_LEVEL?1:info.need,value:info.level>=Hero.MAX_LEVEL?1:info.into,'aria-label':'Опыт героя'});
 details.append(make('strong',{},v.name+honor),make('span',{},'Уровень '+info.level+' · Победы '+v.wins),xp,
  make('small',{},'Опыт '+(info.level>=Hero.MAX_LEVEL?'максимум':info.into+' / '+info.need)));
 const stockCount=[...Object.values(stock.elixirs),...Object.values(stock.backpack)].reduce((a,n)=>a+n,0);
 const resources=make('div',{id:'psr-hunt-stock'});
 resources.append(make('span',{},'Расходники в сумке: '+stockCount),make('span',{},'Снаряжение '+(v.items?.length||0)+' / 500'));
 summary.append(makeHuntPortrait(v.faction,v.gender),details,resources);
 content.append(summary,actions);
 const gallery=make('section',{class:'psr-hunt-gallery','aria-labelledby':'psr-gallery-title'});
 const title=make('h3',{id:'psr-gallery-title'},'Выбор монстра');
 const feature=make('dialog',{class:'psr-hunt-feature','aria-labelledby':'psr-encounter-name'});
 const portrait=make('div',{class:'psr-hunt-hero-art','aria-hidden':'true'});
 const detail=make('div',{class:'psr-hunt-detail'});
 const name=make('h4',{id:'psr-encounter-name',tabindex:'-1'});
 const description=make('p');
 const level=make('input',{id:'psr-encounter-level',type:'number',min:'1',max:String(Hero.MAX_LEVEL),step:'1'});
 const levelName=make('label',{for:level.id},'Уровень монстра');
 const threat=make('p',{class:'psr-hunt-threat','aria-live':'polite'});
 const status=make('p',{role:'status'});
 let picked=PSRHuntRoster[0];
 function fight(id,monsterLevel){
  if(!startHuntBattle(id,monsterLevel))status.textContent=PSRProgressStore.busy()?'Завершите бой в другой вкладке.':'Не удалось начать бой.';
 }
 const start=button('psr-encounter-start','Начать бой',()=>fight(picked,PSRLevel(level.value)));
 const available=button('psr-available-level','',()=>{level.value=HuntRules.nextLevel(routes[picked]);updateLevel();});
 const close=button('psr-encounter-close','К списку',()=>feature.close());
 const viewport=window.visualViewport;
 function fitEncounter(){
  if(!feature.open||!viewport)return;
  const zoom=Number(document.documentElement.style.zoom)||1;
  feature.style.setProperty('--encounter-width',viewport.width/zoom+'px');
  feature.style.setProperty('--encounter-height',viewport.height/zoom+'px');
  feature.style.setProperty('--encounter-x',(viewport.offsetLeft+viewport.width/2)/zoom+'px');
  feature.style.setProperty('--encounter-y',(viewport.offsetTop+viewport.height/2)/zoom+'px');
 }
 feature.addEventListener('close',()=>{
  viewport?.removeEventListener('resize',fitEncounter);
  viewport?.removeEventListener('scroll',fitEncounter);
 });
 const search=make('input',{id:'psr-hunt-search',type:'search',placeholder:'Поиск по имени','aria-label':'Поиск монстра по имени'});
 const count=make('p',{class:'psr-hunt-count','aria-live':'polite'});
 const grid=make('div',{class:'psr-hunt-grid'});
 const steps=make('div',{class:'psr-level-steps'});
 const step=(delta,id,text,label)=>{
  const b=button(id,text,()=>{level.value=PSRLevel(level.value)+delta;updateLevel();});
  b.setAttribute('aria-label',label);
  return b;
 };
 const down=step(-1,'psr-level-down','−','Снизить уровень');
 const up=step(1,'psr-level-up','+','Повысить уровень');
 level.inputMode='numeric';
 steps.append(down,level,up);
 function updateLevel(){
  const target=PSRLevel(level.value),difference=target-info.level;
  const tier=Tiers.get(Hero.tierFor(target));
  level.value=target;
  const wins=routes[picked]||[];
  start.disabled=!HuntRules.canFight(wins,target);
  start.textContent=start.disabled?'Уровень закрыт':wins.includes(target)?'Повторить бой':'Начать бой';
  status.textContent=start.disabled?'Сначала победите этого монстра на уровне '+(target-1)+'.':'';
  available.hidden=!start.disabled;
  available.textContent='К доступному уровню '+HuntRules.nextLevel(wins);
  down.disabled=target===1;
  up.disabled=target===Hero.MAX_LEVEL;
  threat.classList.toggle('above-hero',difference>0);
  portrait.innerHTML=Art.hasMonster(picked)?Art.monster(picked,tier.color):'';
  threat.textContent=difference>0?'На '+difference+' ур. выше героя':difference<0?'На '+(-difference)+' ур. ниже героя':'На одном уровне с героем';
  const parts=PSRHuntPreview(picked,target,PSRProgressStore.routeWins()[picked]?.includes(target)).split(' · ');
  const risk=make('strong',{},threat.textContent);
  threat.replaceChildren(risk,...parts.map(t=>make('span',{},t)));
 }
 function pick(id){
  picked=id;
  const monster=Bestiary.MONSTERS[id];
  name.textContent=monster.name;
  description.textContent=monster.desc||'';
  level.value=PSRHuntSuggestedLevel(id,routes);
  updateLevel();
  for(const card of grid.children)card.setAttribute('aria-pressed',String(card.dataset.monster===id));
 }
 function renderCards(){
  const query=search.value.trim().toLocaleLowerCase('ru');
  const routes=PSRProgressStore.routeWins();
  const matches=PSRHuntRoster.filter(id=>{
   const m=Bestiary.MONSTERS[id],suggested=PSRHuntSuggestedLevel(id,routes);
   return (m.name+' '+m.drops.map(([k])=>Bestiary.RESOURCES[k].name).join(' ')).toLocaleLowerCase('ru').includes(query)
    &&(filter.value!=='fresh'||!routes[id]?.length)&&(filter.value!=='near'||Math.abs(suggested-info.level)<=2);
  });
  reset.hidden=!search.value&&filter.value==='all';
  count.textContent=matches.length?'Найдено: '+matches.length+' из '+PSRHuntRoster.length:'Монстры не найдены';
  grid.replaceChildren();
  for(const id of matches){
   const monster=Bestiary.MONSTERS[id],suggested=PSRHuntSuggestedLevel(id,routes);
   const card=make('button',{type:'button',class:'psr-hunt-card',id:'psr-hunt-'+id,'data-monster':id,'aria-pressed':String(id===picked)});
   const art=make('span',{class:'psr-hunt-card-art','aria-hidden':'true'});
   if(Art.hasMonster(id)){
    art.append(make('img',{src:Art.url('monsters/'+id),alt:'',loading:'lazy',decoding:'async'}));
   }
   card.append(art,make('strong',{},monster.name),make('small',{},'Доступен ур. '+suggested));
   if(Math.abs(suggested-info.level)<=2)card.classList.add("psr-suggested");
   const cleared=new Set(routes[id]||[]).size;
   const progress=make('span',{class:'hunt-cleared'},cleared?'Пройдено '+cleared+' / '+Hero.MAX_LEVEL:'Без побед');
   card.append(progress);
   card.onclick=()=>showTarget(id);
   grid.append(card);
  }
 }
 function showTarget(id,target){
    pick(id);
    if(target){level.value=target;updateLevel();}
    feature.showModal();fitEncounter();feature.scrollTop=0;
    viewport?.addEventListener('resize',fitEncounter);
    viewport?.addEventListener('scroll',fitEncounter);
    name.focus({preventScroll:true});
 }
 const challenges=make('details',{id:'psr-trials'});
 challenges.append(make('summary',{},'Испытания охоты · 50 и 100'));
 const choices=make('div',{class:'psr-public-choices'});
 for(const trial of HuntRules.trials){
  const done=routes[trial.id]?.includes(trial.level);
  const title=trial.level===100?'Владыка перевала':'Волчья тропа';
  const challenge=button('psr-trial-'+trial.level,'',()=>showTarget(trial.id,trial.level));
  challenge.append(make('strong',{},(done?'✓ ':'')+title),make('span',{},trial.label),make('span',{},'Звание «'+trial.title+'»'));
  choices.append(challenge);
 }
 challenges.append(choices);
 content.append(challenges);
 search.oninput=renderCards;
 level.onchange=updateLevel;
 level.oninput=()=>{if(level.validity.valid&&level.value)updateLevel();else {start.disabled=true;down.disabled=up.disabled=false;}};
 detail.append(name,levelName,steps,status,available,threat,start,description);
 const encounter=make('div',{class:'psr-hunt-encounter'});
 encounter.append(portrait,detail);
 feature.append(close,encounter);
 const cover=make('header',{class:'psr-hunt-cover'});
 const filter=make('select',{'aria-label':'Фильтр монстров'});
 for(const [value,title] of [['all','Все монстры'],['fresh','Без побед'],['near','По силам']])filter.append(make('option',{value},title));
 filter.onchange=renderCards;
 search.placeholder='Имя или ресурс';
 const reset=button('psr-reset-catalog','Сбросить фильтры',()=>{
  search.value='';filter.value='all';renderCards();grid.firstElementChild?.focus();
 });
 cover.append(title,search,filter,reset);
 gallery.append(cover,count,grid,feature);
 content.append(gallery);
 pick(picked);
 renderCards();

 if(info.level>=PSRUnlock.sockets){
  const guards=make('details',{class:'psr-hunt-guards'});
  const guardGrid=make('div',{class:'psr-public-choices'});
  guards.append(make('summary',{},'Стражи самоцветов'),guardGrid);
  for(let color=1;color<=Hero.tierFor(info.level);color++){
   const id='guard-'+color;
   guardGrid.append(button('psr-hunt-'+id,'Страж · '+Stones.name(color),()=>fight(id,info.level)));
  }
  content.append(guards);
 }
 }
 if(q.get('arena')==='monster')hunt();else home();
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
 function ownedItem(entry){const e=PSRItem(entry);return e?(trainingItems.find(i=>i.uid===e.uid)||e):null;}
 function rememberItem(entry){const item=PSRItem(entry);if(!item)return false;if(trainingItems.some(i=>i.uid===item.uid))return true;if(trainingItems.length>=500)return false;trainingItems.push(item);return true;}
 function saveTraining(){return PSRHeroStore.write({...currentHero(),gear:trainingGear,items:trainingItems,favorites:[...favorites],protectedItems:[...protectedItems],presets,talents:trainingTalents});}
 const saveRow=make('div',{class:'psr-hero-save'}),saveHero=make('button',{type:'button',id:'psr-save-hero',class:'psr-small-action'},'Сохранить героя'),loadHero=make('button',{type:'button',id:'psr-load-hero',class:'psr-small-action'},'Восстановить сохранённого'),saveStatus=make('p',{id:'psr-save-status',role:'status'},PSRHeroStore.read()?'Есть локальное сохранение.':'Герой ещё не сохранён.');saveRow.append(saveHero,loadHero,saveStatus);own.append(saveRow);
 loadHero.disabled=!PSRHeroStore.read();
 saveHero.onclick=()=>{const v=currentHero();nameInput.value=v.name;level.value=v.level;updateOwn();const ok=saveTraining();saveStatus.textContent=ok?'Герой сохранён в этом браузере.':'Не удалось сохранить героя: хранилище браузера недоступно.';loadHero.disabled=!PSRHeroStore.read();};
 loadHero.onclick=()=>{const v=PSRHeroStore.read();if(!v){saveStatus.textContent='Сохранение не найдено.';loadHero.disabled=true;return;}nameInput.value=v.name;faction.value=v.faction;gender.value=v.gender;level.value=v.level;trainingGear=PSRValidateGear(v.gear,v);trainingItems=PSRInventory([...PSRInventory(v.items),...Object.values(trainingGear).filter(Boolean)]);favorites=PSRItemFlags(v.favorites,trainingItems);protectedItems=PSRItemFlags(v.protectedItems,trainingItems);presets=PSRPresets(v.presets,trainingItems);trainingTalents=PSRCleanTalents(v.talents,v.level);updateOwn();saveStatus.textContent='Сохранённый герой восстановлен.';};
 const ownPic=make('div',{class:'psr-portrait'});own.prepend(ownPic);
 const ownStats=make('p',{class:'psr-summary',id:'own-summary'}),heroDetails=make('div',{id:'psr-hero-details'}),heroIdentity=make('div',{class:'psr-hero-identity'}),heroTitle=make('h3',{id:'psr-hero-title'}),heroNation=make('p',{id:'psr-hero-nation'}),heroDesc=make('p',{id:'psr-hero-desc'}),heroTier=make('p',{id:'psr-hero-tier'}),heroAbility=make('section',{class:'psr-hero-ability'}),abilityTitle=make('h3',{id:'psr-hero-ability-name'}),abilityDesc=make('p',{id:'psr-hero-ability-desc'}),heroGrid=make('dl',{class:'psr-hero-stats','aria-label':'Характеристики тренировочного героя'}),heroXP=make('p',{id:'psr-hero-xp'}),heroNote=make('p',{class:'psr-section-status'},'Предпросмотр с выбранным тренировочным снаряжением, с талантами, без медалей и активных эффектов. Можно сохранить героя, тренировочный инвентарь и надетые предметы. Тренировки не начисляют опыт. Зачётный герой развивается отдельно.');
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
 scene.append(full,mobileTitle,heroTab,monsterTab);hall.append(scene,make('p',{class:'psr-hall-note'},'Две арены против ИИ: тренировки и зачётные бои. Рейтинг пока не начисляется.'));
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
 const go=make('button',{type:'submit',id:'psr-start'},'Начать тренировку'),progressPanel=make('section',{class:'psr-panel',id:'psr-progress-panel'}),progressInfo=make('p',{id:'psr-progress-info'}),progressGo=make('button',{type:'button',id:'psr-progress-start',class:'psr-small-action'},'Начать зачётный бой'),progressStatus=make('p',{id:'psr-progress-status',role:'status'});progressPanel.append(make('h2',{},'Зачётный герой'),progressInfo,progressGo,progressStatus);form.append(go,progressPanel,make('p',{class:'psr-build-note'},'Тренировки не дают наград. Зачётные бои против ИИ дают опыт; рейтинг и экономика ещё не подключены.'));let mode='hero';
 function updateProgress(){const v=PSRProgressStore.read();if(!v){progressInfo.textContent='Создайте отдельного героя с 1-го уровня. Имя, народ и пол берутся из текущего выбора; тренировочные вещи и таланты не переносятся.';return;}const info=Hero.levelOf(v.xp);progressInfo.textContent=v.name+' · '+Factions.get(v.faction).name+' · уровень '+info.level+' · опыт '+(info.level>=Hero.MAX_LEVEL?'максимум':info.into+' / '+info.need)+' · победы '+v.wins;}
 progressGo.onclick=()=>{if(!PSRProgressStore.read()&&!PSRProgressStore.create(currentHero())){progressStatus.textContent='Не удалось создать зачётного героя.';return;}const id=PSRProgressStore.issue(mode,mode==='hero'?{faction:opponentFaction.value,gender:opponentGender.value}:{});if(!id){progressStatus.textContent='Не удалось сохранить начало боя.';return;}window.PSRLoading.navigate(new URLSearchParams({ticket:id,dev:'1'}).toString(),'Подготовка зачётного боя…');};updateProgress();
 function setMode(m){mode=m;hero.hidden=m!=='hero';monster.hidden=m!=='monster';heroTab.setAttribute('aria-pressed',String(m==='hero'));monsterTab.setAttribute('aria-pressed',String(m==='monster'));}
 let current='battle';const history=[];
 function restoreOwn(){if(own.parentElement!==form)form.insertBefore(own,hero);}
 function active(id){current=id;for(const [key,b] of Object.entries(navButtons)){if(key===id||(id==='prepare'&&key==='battle'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}navButtons.back.disabled=history.length===0;}
 function showHall(){restoreOwn();section.hidden=true;hall.hidden=false;form.hidden=true;head.hidden=true;document.body.classList.add('psr-hall-view');scene.append(nav);active('battle');window.scrollTo(0,0);}
 function showArena(m){restoreOwn();setMode(m);updateProgress();progressStatus.textContent=m==='monster'?'Пока зачётный противник — крыса вашего уровня.':'Зачётный соперник — выбранный народ, вашего уровня.';section.hidden=true;hall.hidden=true;form.hidden=false;head.hidden=false;document.body.classList.remove('psr-hall-view');root.append(nav);active('prepare');window.scrollTo(0,0);back.focus({preventScroll:true});}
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
 const runePanel=make('section',{id:'psr-runes',class:'psr-panel'});
 function renderRunes(){runePanel.replaceChildren();runePanel.hidden=hero.level<PSRUnlock.runes;if(runePanel.hidden)return;runePanel.append(make('h3',{},'Руны'),make('p',{},'Тренировочная мастерская · 1 гнездо с третьего цвета, 2 — с шестого. Ранг руны не выше цвета героя.'));const slot=slotSelect.value,e=trainingGear[slot];if(!e||!Runes.socketsFor(e)){runePanel.append(make('p',{},'Наденьте предмет третьего цвета или выше в выбранную ячейку.'));return;}const it=Gear.item(e);runePanel.append(make('strong',{},it.name));for(let i=0;i<Runes.socketsFor(e);i++){const row=make('div',{class:'psr-rune-row'}),label=make('p',{},'Гнездо '+(i+1)),current=e.runes?.[i],pic=make('span',{class:'psr-rune-picture'}),select=make('select',{'data-rune-select':i,'aria-label':'Руна в гнездо '+(i+1)}),rank=make('select',{'data-rune-rank':i,'aria-label':'Ранг руны '+(i+1)}),put=make('button',{type:'button',class:'psr-small-action','data-rune-insert':i},current?'Заменить':'Вставить'),del=make('button',{type:'button',class:'psr-small-action','data-rune-remove':i},'Извлечь'),desc=make('p',{class:'psr-rune-bonus'});for(const id of Runes.ORDER.filter(id=>Runes.allows(e,id)))select.append(make('option',{value:id},Runes.CATALOG[id].name));for(let r=1;r<=Hero.tierFor(hero.level);r++)rank.append(make('option',{value:r},Tiers.get(r).name));if(current)select.value=current;rank.value=String(current?Math.min(Runes.rankOf(e,i),Hero.tierFor(hero.level)):Hero.tierFor(hero.level));function preview(){const id=select.value,r=Number(rank.value),rule=Runes.CATALOG[id];pic.innerHTML=Runes.icon(id);desc.textContent=rule?'Бонус: +'+Runes.valueOf(id,r)+' '+(Gear.STAT_NAMES[rule.stat]||rule.stat)+(['power','health','defense'].includes(rule.stat)?'':'%'):'';}select.onchange=rank.onchange=preview;preview();del.disabled=!current;function commit(next){trainingItems=trainingItems.map(x=>x.uid===next.uid?next:x);trainingGear={...trainingGear,[slot]:next};updateOwn();renderSlots();renderInventory();previewItem();}put.onclick=()=>{const next=PSRItem(trainingGear[slot]);if(!next||hero.level<PSRUnlock.runes)return;if(current&&!window.confirm('Заменить руну в этом гнезде?'))return;if(Runes.insert(next,select.value,i,Math.min(Number(rank.value),Hero.tierFor(hero.level)))){commit(next);status.textContent='Руна вставлена. Сохраните героя и вещи.';}};del.onclick=()=>{const next=PSRItem(trainingGear[slot]);if(!next||!window.confirm('Извлечь руну?'))return;if(Runes.remove(next,i)){commit(next);status.textContent='Руна извлечена. Сохраните героя и вещи.';}};row.append(label,pic,select,rank,desc,put,del);runePanel.append(row);}}
 const gemPanel=make('section',{id:'psr-gems',class:'psr-panel'});
 function renderGems(){gemPanel.replaceChildren();gemPanel.hidden=hero.level<PSRUnlock.sockets;if(gemPanel.hidden)return;gemPanel.append(make('h3',{},'Инкрустация самоцветов'),make('p',{},'Тренировочный режим: пробивка, вставка и извлечение бесплатны. До двух гнёзд на предмет.'));const slot=slotSelect.value,e=trainingGear[slot];if(!e){gemPanel.append(make('p',{},'Наденьте предмет в выбранную ячейку.'));return;}const gl=Stones.gemList(e);
 function commit(next,message){trainingItems=trainingItems.map(x=>x.uid===next.uid?next:x);trainingGear={...trainingGear,[slot]:next};updateOwn();renderSlots();renderInventory();previewItem();status.textContent=message+' Сохраните героя и вещи.';}
 const drill=make('button',{type:'button',class:'psr-small-action',id:'psr-gem-drill'},'Пробить гнездо');drill.disabled=gl.length>=Stones.MAX_HOLES;drill.onclick=()=>{const next=PSRItem(trainingGear[slot]);if(!next||hero.level<PSRUnlock.sockets||Stones.gemList(next).length>=Stones.MAX_HOLES)return;next.gems=[...Stones.gemList(next),0];commit(next,'Гнездо готово.');};gemPanel.append(make('strong',{},Gear.item(e).name+' · '+gl.length+' / '+Stones.MAX_HOLES),drill);
 for(let i=0;i<gl.length;i++){const row=make('div',{class:'psr-rune-row'}),select=make('select',{'data-gem-select':i,'aria-label':'Самоцвет в гнездо '+(i+1)}),picture=make('span',{class:'psr-rune-picture'}),bonus=make('p',{class:'psr-rune-bonus'}),put=make('button',{type:'button',class:'psr-small-action','data-gem-insert':i},gl[i]?'Заменить':'Вставить'),removeGem=make('button',{type:'button',class:'psr-small-action','data-gem-remove':i},'Извлечь');for(let c=1;c<=Stones.COLORS;c++)select.append(make('option',{value:c},Stones.name(c)));select.value=String(gl[i]||1);
 function preview(){const c=Number(select.value);picture.replaceChildren();const url=Art.url('items/stone-'+c);if(url)picture.append(make('img',{src:url,alt:Stones.name(c)}));else{const dot=make('span',{'aria-hidden':'true'});dot.style.setProperty('--rc',Stones.HEX[c-1]);picture.append(dot);}bonus.textContent=Object.entries(Stones.gemBonus(c)||{}).map(([k,v])=>(Gear.STAT_NAMES[k]||k)+' +'+v+(['power','health','defense'].includes(k)?'':'%')).join(' · ');}
 select.onchange=preview;preview();removeGem.disabled=!gl[i];put.onclick=()=>{const next=PSRItem(trainingGear[slot]),c=Number(select.value);if(!next||hero.level<PSRUnlock.sockets||!Stones.valid(c)||i>=Stones.gemList(next).length)return;if(next.gems[i]&&!window.confirm('Заменить самоцвет?'))return;next.gems[i]=c;commit(next,'Самоцвет вставлен.');};removeGem.onclick=()=>{const next=PSRItem(trainingGear[slot]);if(!next||hero.level<PSRUnlock.sockets||!next.gems?.[i]||!window.confirm('Извлечь самоцвет?'))return;next.gems[i]=0;commit(next,'Самоцвет извлечён.');};row.append(make('p',{},'Гнездо '+(i+1)+' · '+(gl[i]?Stones.name(gl[i]):'пустое')),picture,select,bonus,put,removeGem);gemPanel.append(row);}
 }
 const forgePanel=make('section',{id:'psr-forge',class:'psr-panel'});
 function renderForge(){forgePanel.replaceChildren();forgePanel.append(make('h3',{},'Кузница'),make('p',{},'Тренировочные улучшения бесплатны. Рецепты и расход ресурсов подключим с экономикой.'));const slot=slotSelect.value,e=trainingGear[slot];if(!e){forgePanel.append(make('p',{},'Наденьте предмет в выбранную ячейку.'));return;}const it=Gear.item(e),step=Gear.temperCost(e),upgrade=PSRUpgradeItem(e,trainingItems,hero),temper=make('button',{type:'button',class:'psr-small-action',id:'psr-temper'},step?'Закалить до +'+step.plus:'Максимальная закалка'),raise=make('button',{type:'button',class:'psr-small-action',id:'psr-tier-upgrade'},'Повысить цвет'),reason=make('p',{id:'psr-upgrade-reason'},upgrade.ok?'Следующий цвет: '+Tiers.get(upgrade.next.tier).name:upgrade.reason);
 function commit(next,message){const old=e.uid;trainingItems=trainingItems.map(x=>x.uid===old?next:x);trainingGear={...trainingGear,[slot]:next};if(old!==next.uid){if(favorites.delete(old))favorites.add(next.uid);if(protectedItems.delete(old))protectedItems.add(next.uid);for(const p of presets)for(const s of PSRGearSlots)if(p.slots[s]===old)p.slots[s]=next.uid;}updateOwn();renderSlots();renderInventory();renderPresets();loadItems();status.textContent=message+' Сохраните героя и вещи.';}
 temper.disabled=!step;temper.onclick=()=>{const next=PSRItem(trainingGear[slot]),cost=Gear.temperCost(next);if(!cost)return;next.plus=cost.plus;commit(next,'Закалка +'+cost.plus+'.');};
 raise.disabled=!upgrade.ok;raise.onclick=()=>{const check=PSRUpgradeItem(trainingGear[slot],trainingItems,hero);if(!check.ok)return;if(!window.confirm('Повысить цвет предмета? Все его усиления и ссылки в комплектах сохранятся.'))return;commit(check.next,'Цвет предмета повышен.');};
 forgePanel.append(make('strong',{},it.name+' · '+Tiers.get(e.tier).name),make('p',{},'Закалка: +'+it.plus+' / '+Gear.TEMPER_MAX),temper,raise,reason);
 if(step){const next=Gear.item({...e,plus:step.plus});const changes=Object.entries(next.stats).filter(([k,v])=>v>it.stats[k]).map(([k,v])=>(Gear.STAT_NAMES[k]||k)+' '+it.stats[k]+' → '+v).join(' · ');forgePanel.append(make('p',{},'Закалка: '+(changes||'без изменения характеристик на этой ступени')));} 
 if(hero.level>=PSRUnlock.gemUpgrade){const cut=make('div',{id:'psr-cut',class:'psr-rune-row'}),select=make('select',{id:'psr-cut-color','aria-label':'Самоцвет огранки'}),pic=make('span',{class:'psr-rune-picture'}),bonus=make('p',{id:'psr-cut-bonus'}),apply=make('button',{type:'button',class:'psr-small-action',id:'psr-cut-apply'},e.cut?'Изменить огранку':'Огранить');for(let c=1;c<=Stones.COLORS;c++)select.append(make('option',{value:c},Stones.name(c)));select.value=String(e.cut||1);function preview(){const c=Number(select.value),url=Art.url('items/stone-'+c);pic.replaceChildren();if(url)pic.append(make('img',{src:url,alt:Stones.name(c)}));bonus.textContent=slot==='belt'?'Запас стрелок: +'+Stones.beltCap(c):'Сила: +'+Stones.cutBonus(c).power;apply.disabled=c===(e.cut||0);}select.onchange=preview;preview();apply.onclick=()=>{const next=PSRItem(trainingGear[slot]),c=Number(select.value);if(!next||!Stones.valid(c)||hero.level<PSRUnlock.gemUpgrade)return;if(next.cut&&!window.confirm('Заменить огранку?'))return;next.cut=c;commit(next,'Огранка выполнена.');};cut.append(make('h4',{},'Огранка'),make('p',{},e.cut?'Текущая: '+Stones.name(e.cut):'Отдельное усиление, не занимает гнёзда.'),pic,select,bonus,apply);forgePanel.append(cut);}
 }
 function previewItem(){renderRunes();renderGems();renderForge();const s=slotSelect.value,id=itemSelect.value,t=Number(tierSelect.value),entry=ownedItem({id,tier:t}),it=Gear.item(entry),check=it?Gear.canEquip(trainingGear,entry,s,hero.faction,hero.level):{ok:false,reason:'Выберите предмет'};detail.replaceChildren();comparison.textContent='';equip.disabled=!check.ok;addItem.disabled=!entry;remove.disabled=!trainingGear[s];if(!it)return;
 detail.append(icon(entry),make('h3',{},it.name),make('p',{},(Gear.RARITY_NAMES[it.rarity]||it.rarity)+' · '+(Gear.SETS[it.set]?.name||'Без комплекта')+' · требуется уровень '+Hero.itemLevel(it.wt)),make('p',{},Object.entries(it.stats).filter(([,v])=>v).map(([k,v])=>(Gear.STAT_NAMES[k]||k)+' +'+v).join(' · ')||'Без бонусов'));
 if(!check.ok){comparison.textContent=check.reason;return;}const before=PSRPreview(hero,trainingGear,trainingTalents),after=PSRPreview(hero,Gear.equip(trainingGear,entry,s),trainingTalents);const summary=p=>[p.max,Combat.basePower(p),Combat.armorOf(p)];comparison.textContent=['Здоровье','Сила','Броня'].map((name,i)=>name+': '+summary(before)[i]+' → '+summary(after)[i]).join(' · ');}
 function renderInventory(){const wornUid=uid=>PSRGearSlots.some(s=>trainingGear[s]?.uid===uid);const visible=trainingItems.filter(e=>filter.value==='all'||(filter.value==='favorites'&&favorites.has(e.uid))||(filter.value==='protected'&&protectedItems.has(e.uid))||(filter.value==='worn'&&wornUid(e.uid)));inventoryCount.textContent='Предметов: '+trainingItems.length+' / 500 · показано: '+visible.length;
 inventoryGrid.replaceChildren(...visible.map(e=>{const it=Gear.item(e),worn=wornUid(e.uid),fav=favorites.has(e.uid),locked=protectedItems.has(e.uid),inPreset=presetUses(e.uid),card=make('div',{class:'psr-inventory-card','data-uid':e.uid}),pick=make('button',{type:'button',class:'psr-small-action'},'Выбрать'),star=make('button',{type:'button',class:'psr-small-action','data-action':'favorite','aria-pressed':String(fav),'aria-label':fav?'Убрать из избранного':'Добавить в избранное'},fav?'★ В избранном':'☆ В избранное'),lock=make('button',{type:'button',class:'psr-small-action','data-action':'protect','aria-pressed':String(locked),'aria-label':locked?'Снять защиту':'Защитить предмет'},locked?'Защищён':'Защитить'),del=make('button',{type:'button',class:'psr-small-action','data-action':'delete','aria-label':'Удалить '+it.name},'Удалить');
 card.append(icon(e),make('strong',{},it.name),make('span',{},Tiers.get(e.tier).name+' · '+(worn?'Надет':'В сумке')+(inPreset?' · В комплекте':'')+(hero.level>=PSRUnlock.runes&&e.runes?.filter(Boolean).length?' · Рун: '+e.runes.filter(Boolean).length:'')+(hero.level>=PSRUnlock.sockets&&e.gems?.filter(Boolean).length?' · Самоцветов: '+e.gems.filter(Boolean).length:'')+(hero.level>=PSRUnlock.gemUpgrade&&e.cut?' · Огранка':'')),pick,star,lock,del);pick.onclick=()=>{const slots=PSRGearSlots.filter(s=>Gear.fits(s,it.type));if(!slots.includes(slotSelect.value))slotSelect.value=slots[0];loadItems();if(![...itemSelect.options].some(o=>o.value===e.id)){status.textContent='Предмет недоступен этой фракции.';return;}itemSelect.value=e.id;tierSelect.value=String(e.tier);previewItem();renderSlots();status.textContent='Предмет выбран.';};
 star.onclick=()=>{if(favorites.has(e.uid))favorites.delete(e.uid);else favorites.add(e.uid);renderInventory();status.textContent='Избранное изменено. Сохраните героя и вещи.';};
 lock.onclick=()=>{if(protectedItems.has(e.uid))protectedItems.delete(e.uid);else protectedItems.add(e.uid);renderInventory();status.textContent='Защита изменена. Сохраните героя и вещи.';};
 del.disabled=worn||fav||locked||inPreset;del.title=worn?'Сначала снимите предмет':fav?'Сначала уберите из избранного':locked?'Сначала снимите защиту':inPreset?'Предмет входит в сохранённый комплект':'';del.onclick=()=>{if(wornUid(e.uid)||favorites.has(e.uid)||protectedItems.has(e.uid)||presetUses(e.uid))return;if(!window.confirm('Удалить «'+it.name+'» из тренировочного инвентаря?'))return;trainingItems=trainingItems.filter(i=>i.uid!==e.uid);favorites.delete(e.uid);protectedItems.delete(e.uid);renderInventory();status.textContent='Предмет удалён из тренировочного инвентаря.';};return card;}));}
 filter.onchange=renderInventory;
 function loadItems(){const s=slotSelect.value,list=Gear.itemsFor(hero.faction).filter(i=>Gear.fits(s,i.type));itemSelect.replaceChildren(...list.map(i=>make('option',{value:i.id},i.name)));if(trainingGear[s]&&list.some(i=>i.id===trainingGear[s].id)){itemSelect.value=trainingGear[s].id;tierSelect.value=String(trainingGear[s].tier);}previewItem();}
 slotSelect.onchange=()=>{loadItems();renderSlots();};tierSelect.onchange=itemSelect.onchange=previewItem;
 equip.onclick=()=>{const s=slotSelect.value,e=ownedItem({id:itemSelect.value,tier:Number(tierSelect.value)});const check=Gear.canEquip(trainingGear,e,s,hero.faction,hero.level);if(!check.ok){status.textContent=check.reason;return;}if(!rememberItem(e)){status.textContent='Инвентарь заполнен.';return;}trainingGear=Gear.equip(trainingGear,e,s);updateOwn();renderSlots();renderInventory();previewItem();status.textContent='Предмет надет для тренировки.';};
 remove.onclick=()=>{trainingGear=Gear.unequip(trainingGear,slotSelect.value);updateOwn();renderSlots();renderInventory();previewItem();status.textContent='Предмет снят.';};
 addItem.onclick=()=>{const e=PSRItem({id:itemSelect.value,tier:Number(tierSelect.value)});if(!rememberItem(e)){status.textContent='Не удалось добавить предмет.';return;}renderInventory();status.textContent='Предмет в тренировочном инвентаре.';};saveGear.onclick=()=>{const ok=saveTraining();status.textContent=ok?'Герой и вещи сохранены в этом браузере.':'Хранилище браузера недоступно.';saveStatus.textContent=status.textContent;loadHero.disabled=!PSRHeroStore.read();};
 editor.append(slotSelect,tierSelect,itemSelect,detail,comparison,equip,remove,addItem,status);panel.append(make('p',{},'Примерка для '+hero.name+' · уровень '+hero.level+'.'),slotGrid,sets,presetsPanel,editor,runePanel,gemPanel,forgePanel,inventory);loadItems();renderSlots();renderInventory();renderPresets();return panel;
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
 form.onsubmit=e=>{e.preventDefault();if(mode==='monster'&&!Object.hasOwn(Bestiary.MONSTERS,mon.value))return;const p=new URLSearchParams({dev:'1',mode,name:PSRName(nameInput.value),faction:faction.value,gender:gender.value,level:String(PSRLevel(level.value))});if(mode==='hero'){p.set('opponentFaction',opponentFaction.value);p.set('opponentGender',opponentGender.value);p.set('opponentLevel',String(PSRLevel(opponentLevel.value)));}else{p.set('monster',mon.value);p.set('monsterLevel',String(PSRLevel(ml.value)));}p.set('gear',JSON.stringify(trainingGear));p.set('talents',JSON.stringify(trainingTalents));window.PSRLoading.navigate(p.toString(),'Подготовка арены…');};
}
