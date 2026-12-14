'use strict';
// This experimental client must never read or write the user's HM save or settings.
(function(){
 // Native browser storage is accessible ONLY through this PSR-specific key, never by HM code.
 const key='first-among-equals:preview-original:training-hero:v1';
 let native;try{native=window.localStorage;}catch{}
 const valid=v=>v&&v.version===1&&typeof v.name==='string'&&v.name.trim().length>0&&v.name.length<=32&&/^[\p{L}\p{N} _-]+$/u.test(v.name)&&['human','dwarf','elf','lizard'].includes(v.faction)&&['m','f'].includes(v.gender)&&Number.isInteger(v.level)&&v.level>=1&&v.level<=100;
 window.PSRHeroStore=Object.freeze({
  read(){try{const v=JSON.parse(native.getItem(key));return valid(v)?v:null;}catch{return null;}},
  write(v){try{const record={version:1,name:String(v.name).trim(),faction:v.faction,gender:v.gender,level:v.level,gear:v.gear||{},items:Array.isArray(v.items)?v.items.slice(0,500):[],favorites:Array.isArray(v.favorites)?v.favorites.slice(0,500):[],protectedItems:Array.isArray(v.protectedItems)?v.protectedItems.slice(0,500):[],presets:Array.isArray(v.presets)?v.presets.slice(0,5):[],talents:v.talents&&typeof v.talents==='object'?v.talents:{}};if(!valid(record))return false;native.setItem(key,JSON.stringify(record));return true;}catch{return false;}}
 });
 // Progression is a distinct record: never copy training XP or gear.
 const dev=new URLSearchParams(location.search).get('dev')==='1';const progressKey=dev?'first-among-equals:preview-original:progress:v1':'first-among-equals:preview-original:hunt:v1';
 const validProgress=v=>valid({...v,level:1})&&Number.isSafeInteger(v.xp)&&v.xp>=0&&Number.isSafeInteger(v.wins)&&v.wins>=0&&typeof v.id==='string'&&v.id.length<=100;
 const backupKey=progressKey+':backup';
 function readRecord(key){
  try{const v=JSON.parse(native.getItem(key));return validProgress(v)?v:null;}catch{return null;}
 }
 const readProgress=()=>readRecord(progressKey)||(!dev&&readRecord(backupKey))||null;
 function writeProgress(v){
  if(!validProgress(v))return false;
  try{native.setItem(progressKey,JSON.stringify(v));}catch{return false;}
  if(!dev)try{
   native.setItem(backupKey,JSON.stringify({...v,activeBattle:null,ticket:null,busyUntil:0}));
  }catch{/* The primary write already succeeded. */}
  return true;
 }
 // Canonical original HM keys; never persist active effects, ammunition or unrelated HM inventory.
 const elixirKey=/^(?:block|ricochet|stones|venom|cunning|health|leech|swap|power|fury|defense):(?:[1-9]|10)$/;
 const consKey=/^(?:scroll|(?:storm|scrollvenom|scrollregen|stoneskin)@(?:[1-9]|10))$/;
 const stockKey=(type,k)=>typeof k==='string'&&(type==='elixirs'?elixirKey.test(k):type==='backpack'?consKey.test(k):false);
 function cleanStock(raw){const out={elixirs:{},backpack:{}};for(const type of Object.keys(out))for(const [k,n] of Object.entries(raw?.[type]||{}))if(stockKey(type,k)&&Number.isSafeInteger(n)&&n>0&&n<=9999)out[type][k]=n;return out;}
 function cleanMaterials(raw){
  const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
  const bag=(value,validKey)=>Object.fromEntries(Object.entries(value||{}).filter(([k,n])=>validKey(k)&&count(n)));
  return {
   coins:count(raw?.coins), punch:count(raw?.punch),
   runes:bag(raw?.runes,k=>Object.hasOwn(Runes.CATALOG,k)),
   gems:bag(raw?.gems,k=>String(Number(k))===k&&Stones.valid(Number(k))),
   resources:bag(raw?.resources,k=>{const [kind,tier]=k.split(':');return Object.hasOwn(Bestiary.RESOURCES,kind)&&k===kind+':'+Number(tier)&&Number.isInteger(Number(tier))&&Number(tier)>=1&&Number(tier)<=Tiers.MAX;})
  };
 }
 // Only original combat catalogue items and genuine unique instances are accepted.
 function cleanHuntItems(raw,hero){const allowed=new Set(Gear.itemsFor(hero.faction).filter(i=>PSRGearSlots.some(s=>Gear.fits(s,i.type))).map(i=>i.id)),seen=new Set(),out=[];for(const v of (Array.isArray(raw)?raw.slice(0,500):[])){if(!v||typeof v.uid!=='string'||!/^hunt-[a-zA-Z0-9-]{1,100}$/.test(v.uid)||seen.has(v.uid)||!allowed.has(v.id)||!Number.isInteger(v.tier)||v.tier<1||v.tier>Hero.tierFor(Hero.levelOf(hero.xp).level))continue;seen.add(v.uid);out.push({...PSRItem(v),uid:v.uid});}return out;}
 // Use original HM canEquip checks, including both hands and unique instance identity.
 function huntSlots(raw,items,hero,strict=false){
  let gear=Gear.emptyLoadout();const slots=Gear.emptyLoadout(),level=Hero.levelOf(hero.xp).level;
  for(const slot of Gear.SLOTS){const uid=raw?.[slot];if(!uid)continue;const e=items.find(x=>x.uid===uid);
   if(!PSRGearSlots.includes(slot)||!e||!Gear.canEquip(gear,e,slot,hero.faction,level).ok){if(strict)return null;continue;}
   gear=Gear.equip(gear,e,slot);slots[slot]=uid;
  }return slots;
 }
 function huntArmory(raw,hero,items,strict=false){
  const loadout=huntSlots(raw?.loadout,items,hero,strict);if(!loadout)return null;
  const ids=new Set(items.map(e=>e.uid)),worn=new Set(Object.values(loadout).filter(Boolean)),names=new Set(),equipmentPresets=[],favoriteItems=[...new Set((Array.isArray(raw?.favoriteItems)?raw.favoriteItems:[]).filter(x=>ids.has(x)))],seen=new Set();
  for(const p of (Array.isArray(raw?.equipmentPresets)?raw.equipmentPresets.slice(0,5):[])){
   const name=typeof p?.name==='string'?p.name.trim().slice(0,32):'',k=name.toLocaleLowerCase('ru'),slots=huntSlots(p?.slots,items,hero,strict);
   if(!name||names.has(k)||!slots){if(strict)return null;continue;}names.add(k);equipmentPresets.push({name,slots});
  }
  const stash=(Array.isArray(raw?.stash)?raw.stash.slice(0,600):[]).map(uid=>{if(!ids.has(uid)||worn.has(uid)||seen.has(uid))return null;seen.add(uid);return uid;});
  for(const uid of ids)if(!worn.has(uid)&&!seen.has(uid)){const n=stash.indexOf(null);if(n<0)stash.push(uid);else stash[n]=uid;}
  const level=Hero.levelOf(hero.xp).level,talents=Talents.clean(raw?.talents,level);if(strict){const old=Talents.clean(hero.armory?.talents,level),wanted=raw?.talents??old;if(typeof wanted!=='object'||!wanted||Array.isArray(wanted)||Object.keys(wanted).some(k=>!Talents.IDS.includes(k)||!Number.isInteger(wanted[k])||wanted[k]<0||wanted[k]>Talents.RANK_MAX)||Talents.spent(wanted)>Talents.pointsFor(level)||Talents.IDS.some(k=>(wanted[k]||0)<(old[k]||0))||Talents.spent(wanted)-Talents.spent(old)>1)return null;return {loadout,equipmentPresets,favoriteItems,stash,talents:Talents.clean(wanted,level)};}return {loadout,equipmentPresets,favoriteItems,stash,talents};
 }
 function duplicates(v){
  const items=cleanHuntItems(v.items,v);
  if(items.length!==v.items?.length)return [];
  const a=huntArmory(v.armory,v,items,true);
  if(!a)return [];
  const keep=new Set([...a.favoriteItems,...Object.values(a.loadout),...a.equipmentPresets.flatMap(p=>Object.values(p.slots))]);
  const seen=new Set(),drop=[];
  for(const e of v.items){
   if(keep.has(e.uid)||e.plus||e.cut||e.gems?.length||e.runes?.length||e.protected||e.locked||e.favorite||e.hole||e.gem)continue;
   const key=e.id+':'+e.tier;
   if(seen.has(key))drop.push(e.uid);else seen.add(key);
  }
  return drop;
 }
 const armoryRevision=v=>Number.isSafeInteger(v.armoryRevision)&&v.armoryRevision>=0?v.armoryRevision:0;
 function cleanRouteWins(raw){
  const wins={};
  for(const id of Bestiary.ORDER){
   if(!Array.isArray(raw?.[id]))continue;
   const levels=[...new Set(raw[id].filter(level=>Number.isInteger(level)&&level>=1&&level<=Hero.MAX_LEVEL))].sort((a,b)=>a-b);
   if(levels.length)wins[id]=levels;
  }
  return wins;
 }
 // A pending ticket bridges navigation. Only its claimant can renew the battle.
 function allowed(v,mode,opponent){
  if(dev)return true;
  if(mode!=='monster'||!opponent)return false;
  const {id,level}=opponent;
  if(/^guard-(10|[1-9])$/.test(id))return level===Hero.levelOf(v.xp).level;
  return Object.hasOwn(Bestiary.MONSTERS,id)&&HuntRules.canFight(cleanRouteWins(v.routeWins)[id]||[],level);
 }
 const busy=v=>!dev && !!v && !!(v.ticket||v.activeBattle) && v.busyUntil>Date.now();
 let ownId=null,heartbeat=null;
 function release(){
  clearInterval(heartbeat);
  const v=readProgress();
  if(ownId && v?.activeBattle===ownId)writeProgress({...v,activeBattle:null,busyUntil:0});
  ownId=null;
 }
 function own(id){
  ownId=id;
  clearInterval(heartbeat);
  heartbeat=setInterval(()=>{
   const v=readProgress();
   if(v?.activeBattle!==id){clearInterval(heartbeat);return;}
   writeProgress({...v,busyUntil:Date.now()+180000});
  },30000);
 }
 if(!dev)window.addEventListener('pagehide',release);
 window.PSRProgressStore=Object.freeze({
  // Offline-only transport. Never overwrite an existing record or import a training save.
  exportSave(){
   const v=readProgress();
   if(dev||!v||busy(v))return null;
   return JSON.stringify({format:'first-among-equals-hunt',version:1,profile:{...v,ticket:null,activeBattle:null,busyUntil:0}},null,2);
  },
  importSave(text){
   if(dev||typeof text!=='string'||text.length>2*1024*1024)return false;
   try{
    if(!native||native.getItem(progressKey)!==null||native.getItem(backupKey)!==null)return false;
    const data=JSON.parse(text,(k,v)=>{if(['__proto__','prototype','constructor'].includes(k))throw Error('unsafe key');return v;});
    if(data?.format!=='first-among-equals-hunt'||data.version!==1)return false;
    const v=data.profile;
    if(!v||!validProgress(v)||!v.id||v.xp>Hero.totalFor(Hero.MAX_LEVEL))return false;
    if(v.items!==undefined&&(!Array.isArray(v.items)||v.items.length>500))return false;
    const items=cleanHuntItems(v.items,v);
    if(items.length!==(v.items||[]).length)return false;
    if(!huntArmory(v.armory,v,items,true))return false;
    // Validate known structured fields before persisting the complete record.
    for(const k of ['armory','materials','stock','routeWins','stats','challenges'])if(v[k]!=null&&(typeof v[k]!=='object'||Array.isArray(v[k])))return false;
    cleanMaterials(v.materials);cleanStock(v.stock);cleanRouteWins(v.routeWins);
    for(const [id,s] of Object.entries(v.stats||{})){
     if(!Object.hasOwn(Bestiary.MONSTERS,id)||!s||typeof s!=='object'||Array.isArray(s))return false;
     for(const k of ['wins','losses','best'])if(s[k]!=null&&(!Number.isSafeInteger(s[k])||s[k]<0))return false;
    }
    return writeProgress({...v,ticket:null,activeBattle:null,busyUntil:0});
   }catch{return false;}
  },
  backupStatus(){return !dev&&readRecord(backupKey)?(readRecord(progressKey)?'Есть локальная копия':'Используется резервная копия'):'Резервная копия отсутствует';},
  lose(battleId,id){
   const v=readProgress();
   if(dev||!v||v.activeBattle!==battleId||!Object.hasOwn(Bestiary.MONSTERS,id))return false;
   const stats={...v.stats},entry=stats[id]||{};
   stats[id]={...entry,losses:(entry.losses||0)+1};
   return writeProgress({...v,stats,activeBattle:null,busyUntil:0});
  },
  busy(){return busy(readProgress());},
  armory(){const v=readProgress();if(!v||dev)return null;const items=cleanHuntItems(v.items,v);return {heroId:v.id,revision:armoryRevision(v),items,...huntArmory(v.armory,v,items)};},
  duplicateIds(){const v=readProgress();return !dev&&v?duplicates(v):[];},
  discardDuplicates(heroId,revision,ids){
   const v=readProgress();
   if(dev||!v||v.id!==heroId||v.ticket||v.activeBattle||armoryRevision(v)!==revision)return false;
   const drop=duplicates(v);
   if(!drop.length||JSON.stringify(drop)!==JSON.stringify(ids))return false;
   const removed=new Set(drop),items=v.items.filter(e=>!removed.has(e.uid));
   const armory=huntArmory(v.armory,v,items,true);
   return !!armory&&writeProgress({...v,items,armory,armoryRevision:revision+1});
  },
  saveArmory(heroId,revision,raw){const v=readProgress();if(dev||!v||v.id!==heroId||busy(v)||armoryRevision(v)!==revision)return null;const items=cleanHuntItems(v.items,v),armory=huntArmory(raw,v,items,true);if(!armory)return null;const next={...v,armory,armoryRevision:revision+1,activeBattle:null};if(!writeProgress(next))return null;return {heroId,revision:revision+1,items,...armory};},
  materials(){return cleanMaterials(dev?null:readProgress()?.materials);},
  resetTalents(heroId,revision,price){
   const v=readProgress();
   if(dev||!v||v.id!==heroId||v.activeBattle||v.ticket||armoryRevision(v)!==revision)return false;
   const level=Hero.levelOf(v.xp).level,materials=cleanMaterials(v.materials);
   if(!Number.isSafeInteger(price)||price<=0||price!==Talents.respecCost(level)||materials.coins<price)return false;
   if(!Talents.spent(Talents.clean(v.armory?.talents,level)))return false;
   materials.coins-=price;
   return writeProgress({...v,materials,armory:{...v.armory,talents:{}},armoryRevision:revision+1});
  },
  buyWorkshop(heroId,revision,id){
   const v=readProgress();
   if(dev||!v||v.id!==heroId||busy(v)||armoryRevision(v)!==revision)return false;
   const price=PSRHuntWorkshopPrice(id,Hero.levelOf(v.xp).level,v.faction),materials=cleanMaterials(v.materials);
   if(!Number.isSafeInteger(price)||price<=0||materials.coins<price)return false;
   const count=(id==='punch'?materials.punch:materials.runes[id]||0)+1;
   if(!Number.isSafeInteger(count))return false;
   materials.coins-=price;
   if(id==='punch')materials.punch=count;
   else materials.runes[id]=count;
   return writeProgress({...v,materials,armoryRevision:revision+1,activeBattle:null});
  },
  enhance(heroId,revision,uid,action){
   const v=readProgress();
   if(dev||!v||v.id!==heroId||busy(v)||armoryRevision(v)!==revision)return {ok:false,reason:'stale'};
   const level=Hero.levelOf(v.xp).level,items=cleanHuntItems(v.items,v);
   const index=items.findIndex(e=>e.uid===uid);
   const result=PSRApplyHuntEnhancement({entry:items[index],hero:{faction:v.faction,level},stock:cleanMaterials(v.materials),action,unlock:PSRUnlock});
   if(!result.ok)return result;
   items[index]=result.item;
   const next={...v,items,materials:result.stock,armoryRevision:revision+1,activeBattle:null};
   if(!writeProgress(next))return {ok:false,reason:'storage'};
   return {ok:true,revision:next.armoryRevision};
  },
  equipment(){const v=readProgress();return v&&!dev?cleanHuntItems(v.items,v):[];},
  stock(){return cleanStock(readProgress()?.stock);},
  changeStock(heroId,battleId,type,k,delta){if(dev||!stockKey(type,k)||!Number.isSafeInteger(delta)||delta===0)return null;const v=readProgress();if(!v||v.id!==heroId||v.activeBattle!==battleId)return null;const stock=cleanStock(v.stock),n=(stock[type][k]||0)+delta;if(n<0||n>9999)return null;if(n)stock[type][k]=n;else delete stock[type][k];return writeProgress({...v,stock})?stock:null;},
  closeStockBattle(heroId,battleId){if(dev)return false;const v=readProgress();return !!(v&&v.id===heroId&&v.activeBattle===battleId&&writeProgress({...v,activeBattle:null}));},
  read:readProgress,
  setTitle(heroId,title){
   const v=readProgress();
   if(dev||!v||busy(v)||v.id!==heroId)return false;
   if(title!==''&&!HuntRules.unlocked(cleanRouteWins(v.routeWins)).includes(title))return false;
   return writeProgress({...v,title});
  },
  routeWins(){return cleanRouteWins(readProgress()?.routeWins);},
  create(hero){if(readProgress())return false;return writeProgress({version:1,id:(typeof crypto.randomUUID==='function'?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join('-')),name:hero.name,faction:hero.faction,gender:hero.gender,xp:0,wins:0,ticket:null});},
  issue(mode,opponent){const v=readProgress();if(!v||busy(v)||!allowed(v,mode,opponent)||!(dev?['hero','monster']:['monster']).includes(mode))return null;const ticket={id:(typeof crypto.randomUUID==='function'?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join('-')),mode,opponent};return writeProgress({...v,ticket,lastTarget:opponent,activeBattle:null,busyUntil:Date.now()+60000})?ticket.id:null;},
  claim(id){const v=readProgress();if(!v||!v.ticket||v.ticket.id!==id||!allowed(v,v.ticket.mode,v.ticket.opponent))return null;const ticket=v.ticket;const hero={...v,ticket:null,activeBattle:ticket.id,busyUntil:Date.now()+180000};
   if(!writeProgress(hero))return null;
   if(!dev)own(id);
   return {hero,ticket};},
  award(id,xpBefore,winsBefore,amount,max,battleId,item=null,loot=null,encounter=null){const v=readProgress();if(!v||(!dev&&v.activeBattle!==battleId)||v.id!==id||v.xp!==xpBefore||v.wins!==winsBefore||!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(max)||max<0)return null;const next={...v,xp:Math.min(max,v.xp+amount),wins:v.wins+1};if(!dev){const items=cleanHuntItems(v.items,v);if(item&&items.length<500&&item.uid==='hunt-'+battleId&&!items.some(i=>i.uid===item.uid)){const clean=cleanHuntItems([item],v)[0];if(clean)items.push(clean);}next.items=items;
   next.lineBonus=0;
   if(encounter&&Object.hasOwn(Bestiary.MONSTERS,encounter.id)&&Number.isInteger(encounter.level)&&encounter.level>=1&&encounter.level<=Hero.MAX_LEVEL){
    const routes=cleanRouteWins(v.routeWins),levels=routes[encounter.id]||[];
    if(loot&&!levels.includes(encounter.level)){
     next.lineBonus=HuntRules.lineBonus(levels,encounter.level,Hero.MAX_LEVEL);
     loot={...loot,coins:loot.coins+PSRFirstBonus(encounter.level)+next.lineBonus};
    }
    routes[encounter.id]=[...new Set([...levels,encounter.level])].sort((a,b)=>a-b);
    next.routeWins=routes;
    const entry=v.stats?.[encounter.id]||{};
    const best=encounter.moves>0?Math.min(entry.best||Infinity,encounter.moves):entry.best;
    next.stats={...v.stats,[encounter.id]:{...entry,wins:(entry.wins??levels.length)+1,best}};
    if(loot){
     const result=HuntRules.challenges(v.challenges,Date.now(),true);
     next.challenges=result.progress;
     next.challengeBonus=result.bonus;
     loot={...loot,coins:loot.coins+result.bonus};
    }
   }
   if(loot){
    const materials=cleanMaterials(v.materials);
    materials.coins+=loot.coins;
    if(Stones.valid(loot.gem)&&[1,2].includes(loot.gemCount))materials.gems[loot.gem]=(materials.gems[loot.gem]||0)+loot.gemCount;
    for(const {kind,tier,n} of loot.resources){
     const key=kind+':'+tier;
     materials.resources[key]=(materials.resources[key]||0)+n;
    }
    const checked=cleanMaterials(materials);
    if(checked.coins!==materials.coins||Object.keys(checked.gems).length!==Object.keys(materials.gems).length||Object.keys(checked.resources).length!==Object.keys(materials.resources).length)return null;
    next.materials=checked;
   }
   next.activeBattle=null;
   next.busyUntil=0;
  }return writeProgress(next)?next:null;}
 });
 const memory=()=>{const data=new Map();return {get length(){return data.size;},key(i){return [...data.keys()][i]??null;},getItem(k){return data.has(String(k))?data.get(String(k)):null;},setItem(k,v){data.set(String(k),String(v));},removeItem(k){data.delete(String(k));},clear(){data.clear();}};};
 // Preserve only original HM device UI preferences, in a separate PSR namespace.
 const deviceKeys=new Set(['wip-battle-dock','wip-board-scale','wip-anim','wip-text','wip-turn-timer','wip-desk-land','wip-lang','gem-muted']);
 const devicePrefix='first-among-equals:device:';
 const local=memory(),get=local.getItem,set=local.setItem,remove=local.removeItem;
 local.getItem=k=>{k=String(k);if(deviceKeys.has(k))try{return native.getItem(devicePrefix+k);}catch{}return get(k);};
 local.setItem=(k,v)=>{k=String(k);if(deviceKeys.has(k))try{native.setItem(devicePrefix+k,String(v));return;}catch{}set(k,v);};
 local.removeItem=k=>{k=String(k);if(deviceKeys.has(k))try{native.removeItem(devicePrefix+k);}catch{}remove(k);};
 for(const [key,storage] of [['localStorage',local],['sessionStorage',memory()]])Object.defineProperty(window,key,{value:storage,configurable:false,writable:false});
 window.fetch=()=>Promise.reject(new Error('Offline original-battle test'));
 if(navigator.serviceWorker)try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
})();
