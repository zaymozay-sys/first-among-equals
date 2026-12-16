'use strict';
// Test-only build: original HM client, not the previous reconstructed PSR battle.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),upstream=path.resolve(process.argv[2]||path.join(root,'upstream-hm')),out=path.join(root,'original-battle-dist');
const manifest=require('../dev/original-hm/source.json');
assert.equal(cp.execFileSync('git',['-C',upstream,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),manifest.commit);
const hash=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
for(const [file,r] of Object.entries(manifest.files))assert.equal(hash(fs.readFileSync(path.join(upstream,r.source))),r.blob,file);
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const dir of ['js','css','art','fonts','icons'])fs.cpSync(path.join(upstream,dir),path.join(out,dir),{recursive:true});
const src=fs.readFileSync(path.join(upstream,'index.html'),'utf8');
function replaceOnce(text,from,to){assert.equal(text.split(from).length,2,from);return text.replace(from,to);}
const viewportTag='<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">';
let html=replaceOnce(replaceOnce(src,viewportTag,''),'<head>','<head>\n'+viewportTag+'\n<script>'+fs.readFileSync(path.join(root,'dev/psr-phone-viewport.js'),'utf8')+'</script>\n<script defer src="psr-isolation.js"></script>\n<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; worker-src \'none\'; object-src \'none\'; form-action \'none\'">');
html=html.replace(/<script id="locale-loader">[\s\S]*?<\/script>/,'');
html=html.replace('<head>',`<head><script>
window.WIP_LANG="ru";
if(!Object.hasOwn) Object.defineProperty(Object,'hasOwn',{value:(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k),configurable:true,writable:true});
</script>`);
html=html.replace(/<link rel="manifest"[^>]*>/,'').replace(/<script src="js\/(?:update|devjump)\.js[^"]*"><\/script>/g,'');
html=replaceOnce(html,'<title>Хрупкий мир — три в ряд</title>','<title>Первый среди равных</title>');
html=html.replace(/<link rel="icon"[^>]*>/g,'').replace(/<link rel="apple-touch-icon"[^>]*>/g,'');
html=html.replace('</head>','<link rel="icon" type="image/webp" sizes="32x32" href="psr-favicon.webp"></head>');
fs.copyFileSync(path.join(root,'dev/psr-favicon.webp'),path.join(out,'psr-favicon.webp'));
html=replaceOnce(html,'<body class="mode-map">','<body class="mode-map psr-original-battle">\n'+fs.readFileSync(path.join(root,'dev/psr-loading.html'),'utf8')+'\n<script>'+fs.readFileSync(path.join(root,'dev/psr-loading.js'),'utf8')+'</script>');
html=replaceOnce(html,viewportTag,viewportTag+'\n<style>'+fs.readFileSync(path.join(root,'dev/psr-loading.css'),'utf8')+'</style>');
html=html.replace('</head>','<link rel="stylesheet" href="psr-lobby.css"><link rel="stylesheet" href="psr-drop-fx.css"><style>body.psr-original-battle #map-view,body.psr-original-battle #splash{display:none!important}</style></head>');
// Preserve all original combat UI, all original CSS and game.js. Only boot routing changes.
let boot=fs.readFileSync(path.join(out,'js/boot.js'),'utf8');
boot=replaceOnce(boot,'buildSpellbar();','PSRPrepare();\nbuildSpellbar();');
const begin=boot.indexOf('MapView.init();'),end=boot.indexOf("window.dispatchEvent(new Event('wip-game-ready'));",begin);
assert.ok(begin>=0&&end>begin);boot=boot.slice(0,begin)+"PSRLoading.waitStyles().then(()=>{MapView.init();\nPSRStart();\nwindow.dispatchEvent(new Event('wip-game-ready'));}).catch(e=>console.error('PSR boot',e));\n"+boot.slice(end+"window.dispatchEvent(new Event('wip-game-ready'));".length);
// The legacy width-only pass must not undo the two-dimensional fit in game.js.
boot=replaceOnce(boot,"        n.style.fontSize = '';",`        if(document.body.classList.contains('phone')&&matchMedia('(orientation:portrait)').matches&&n.matches('#fighter-left > .name > .fname,#fighter-right > .name > .fname'))continue;
        n.style.fontSize = '';`);
fs.writeFileSync(path.join(out,'js/boot.js'),boot);
html=html.replace(/(<script src="js\/boot\.js[^"]*"><\/script>)/,'<script src="psr-progression.js"></script><script src="psr-match-rewards.js"></script>\n<script src="psr-drop-fx.js"></script>\n<script src="psr-hunt-map.js"></script>\n<script src="psr-battle-host.js"></script>\n$1');
// Version only the derived client, after checking the upstream files.
const {version,releaseDate}=require('../package.json');
assert.match(version,/^\d[.]\d[.]\d$/);
assert.match(releaseDate,/^\d{2}[.]\d{2}[.]\d{4}$/);
const enhancementSource=fs.readFileSync(path.join(root,'src/hunt-enhancements.cjs'),'utf8');
const enhancementScript=replaceOnce(enhancementSource,'module.exports = function applyHuntEnhancement','const PSRApplyHuntEnhancement = function applyHuntEnhancement');
html=replaceOnce(html,'<script src="psr-battle-host.js">','<script src="psr-hunt-enhancements.js"></script>\n<script src="psr-battle-host.js">');
fs.writeFileSync(path.join(out,'psr-hunt-enhancements.js'),enhancementScript);
const psrCache=crypto.createHash('sha256').update(version+releaseDate).update(fs.readFileSync(__filename)).update(enhancementScript).update(fs.readFileSync(path.join(root,'dev/psr-progression.js'))).update(fs.readFileSync(path.join(root,'dev/psr-match-rewards.js'))).update(fs.readFileSync(path.join(root,'dev/psr-phone-viewport.js'))).update(fs.readFileSync(path.join(root,'dev/psr-hunt-map.js'))).update(fs.readFileSync(path.join(root,'dev/psr-battle-host.js'))).update(fs.readFileSync(path.join(root,'dev/psr-lobby.css'))).update(fs.readFileSync(path.join(root,'dev/psr-loading.js'))).update(fs.readFileSync(path.join(root,'dev/psr-isolation.js'))).digest('hex').slice(0,16);
html=html.replace(/((?:src|href)=")((?:js\/|css\/|psr-)[^"]+\.(?:js|css)(?:\?[^"]*)?)"/g,(_,prefix,url)=>prefix+url+(url.includes('?')?'&':'?')+'psr='+psrCache+'"');
// First paint must not depend on HM's external CSS or parser-blocking scripts.
let resourceCount=0;
html=html.replace(/<script(?: defer)? src="([^"]+)"([^>]*)><\/script>/g,(_,url,attrs)=>{resourceCount++;return '<script defer data-psr-resource src="'+url+'"'+attrs+'></script>';});
html=html.replace(/<link rel="stylesheet"([^>]+)>/g,(tag,attrs)=>{
 if(/href="css\/battle-dock\.css(?:\?|")/.test(attrs))return tag;
 return '<link rel="stylesheet" media="print" data-psr-style onload="this.dataset.psrStyleResult=\'loaded\'" onerror="this.dataset.psrStyleResult=\'error\'"'+attrs+'>';
});
html=replaceOnce(html,'</body>','<script>PSRLoading.countResources('+resourceCount+');</script></body>');
fs.writeFileSync(path.join(out,'index.html'),html);
fs.copyFileSync(path.join(root,'dev/psr-isolation.js'),path.join(out,'psr-isolation.js'));
fs.copyFileSync(path.join(root,'dev/psr-battle-host.js'),path.join(out,'psr-battle-host.js'));
fs.copyFileSync(path.join(root,'dev/psr-lobby.css'),path.join(out,'psr-lobby.css'));
for(const p of ['psr-progression.js','psr-match-rewards.js','psr-drop-fx.js','psr-drop-fx.css','psr-hunt-map.js'])fs.copyFileSync(path.join(root,'dev',p),path.join(out,p));
require('./build-arena-art.cjs')(out);
fs.copyFileSync(path.join(root,'dev/art-originals/mobile-hall.webp'),path.join(out,'art/psr/mobile-hall.webp'));
for(const [file,r] of Object.entries(manifest.files))if(r.source!=='index.html')assert.equal(hash(fs.readFileSync(path.join(out,r.source))),r.blob,file);
for(const [p,sha] of Object.entries(manifest.originalArt))assert.equal(hash(fs.readFileSync(path.join(out,p))),sha,p);
fs.writeFileSync(path.join(out,'js/version.js'),`const GAME_VERSION = '${version}';\nconst GAME_UPDATED = '${releaseDate}';\n`);
fs.writeFileSync(path.join(out,'version.json'),JSON.stringify({v:version,date:releaseDate}));
 // PSR-only legacy screen adaptation after verifying the original source hashes.
const invPath=path.join(out,'js/inventory.js'),screensPath=path.join(out,'js/screens.js');
let inv=fs.readFileSync(invPath,'utf8'),screens=fs.readFileSync(screensPath,'utf8');
inv=replaceOnce(inv,"Math.round(140 * Tiers.PRICE_MULT[heroRank - 1] * Factions.perk(Profile.data.faction, 'shop'))","PSRRunePrice(heroRank,Profile.data.faction)");
inv=replaceOnce(inv,"Math.round(140 * Tiers.PRICE_MULT[rk - 1] * Factions.perk(Profile.data.faction, 'shop'))","PSRRunePrice(rk,Profile.data.faction)");
inv=replaceOnce(inv,",['repair',_t(\"Нужен ремонт\")]",'');
inv=replaceOnce(inv,"const durability=document.createElement('small'); durability.textContent=_t(\"Прочность {0}/{1}\",[item.dur,item.maxDur]); if(item.dur<item.maxDur) durability.className='stash-wear'; info.append(durability);",'/* PSR: no equipment durability */');
screens=replaceOnce(screens,"const forgeOpen = (id) => { const t =", "const forgeOpen = (id) => { if (id === 'repair') return false; const t =");
// In sandbox mode route only original armory edits to the hunt profile. Other HM saves remain sandboxed.
inv=replaceOnce(inv,"    if (sandboxed || stale) return false;","    if(sandboxed && typeof PSRSaveArmory==='function'){const result=PSRSaveArmory(data);if(result!==null)return result;}\n    if (sandboxed || stale) return false;");
inv=replaceOnce(inv,"    statBase = null;                                  // 1.8.4: подсветка изменений","    if(typeof PSRArmorySession!=='undefined'&&PSRArmorySession){PSRArmorySession=null;document.body.classList.remove('psr-hunt-armory');document.dispatchEvent(new Event('psr-armory-closed'));}\n    statBase = null;                                  // 1.8.4: подсветка изменений");
inv=replaceOnce(inv,"    if (t.dataset.talent) { if (!canEditGear())","    if(document.body.classList.contains('psr-hunt-armory')&&(t.dataset.spell||['talreset','kennel','valor','buyrow','reset'].includes(t.dataset.act)))return say('Эта функция ещё не подключена в Пути охотника.');\n    if (t.dataset.talent) { if (!canEditGear())");
inv=replaceOnce(inv,"    if (b.dataset.gem === 'undo') { if (Profile.undoGear(uid)","    if(document.body.classList.contains('psr-hunt-armory')&&(b.dataset.psrForge||Object.keys(b.dataset).some(k=>k.startsWith('gem')||k.startsWith('rune')))){if(PSRHuntCardEnhancement(uid,b)){if(typeof onGearChanged==='function')onGearChanged();return render();}return;}\n    if (b.dataset.gem === 'undo') { if (Profile.undoGear(uid)");
inv=replaceOnce(inv,"if (Profile.addTalent(t.dataset.talent)) render(); return;","if(document.body.classList.contains('psr-hunt-armory')&&!Inventory.inArmory)return; if (Profile.addTalent(t.dataset.talent)){ if(document.body.classList.contains('psr-hunt-armory'))onGearChanged(); render(); } return;");
inv=replaceOnce(inv,"    if (mine && Runes.socketsFor(it) === 0)","    if (mine && document.body.classList.contains('psr-hunt-armory') && Profile.level()<PSRUnlock.runes) { runeBlock=''; } else if (mine && Runes.socketsFor(it) === 0)");
inv=replaceOnce(inv,"    {\n      const gl = Stones.gemList(entry), maxH","    if (!document.body.classList.contains('psr-hunt-armory') || Profile.level()>=PSRUnlock.sockets) {\n      const gl = Stones.gemList(entry), maxH");
inv=replaceOnce(inv,"    if (mine && Profile.canUndoGear(uid)) runeBlock","    if (mine && document.body.classList.contains('psr-hunt-armory')) runeBlock+=PSRHuntForgeControls(entry);\n    if (mine && Profile.canUndoGear(uid)) runeBlock");
fs.writeFileSync(invPath,inv);fs.writeFileSync(screensPath,screens);
const gamePath=path.join(out,'js/game.js');let game=fs.readFileSync(gamePath,'utf8');
game=replaceOnce(game,'  let sc = Bestiary.scaledAt(id, lvl, swarmSize, Profile.level());',
 '  let sc = PSRHuntScale(id, lvl, Bestiary.scaledAt(id, lvl, swarmSize, Profile.level()));');
game=replaceOnce(game,"LootCompare.mount(o.querySelector('.result-panel'), ids);","LootCompare.mount(o.querySelector('.result-panel'), ids, PSREquipReward);");
// The public mobile build always uses HM's current combined battle dock.
game=replaceOnce(game,"const compact = compactDock(), old = dockOld() && !compact, css = $('dock-css'), mb = $('dock-menu');","const compact = compactDock(), old = new URLSearchParams(location.search).get('dev') === '1' && dockOld() && !compact, css = $('dock-css'), mb = $('dock-menu');");
game=replaceOnce(game,'const small = Math.min(window.innerWidth, window.innerHeight) <= 520','const small = document.documentElement.classList.contains("psr-wide-phone") || (matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) <= 600) || Math.min(window.innerWidth, window.innerHeight) <= 520');
game=replaceOnce(game,'layoutBtn.disabled = compact;',"layoutBtn.disabled = compact || new URLSearchParams(location.search).get('dev') !== '1';");
game=replaceOnce(game,'${_t("На карту")}',"${document.documentElement.dataset.psrMode==='monster'?'К выбору монстра':'В зал испытаний'}");
game=replaceOnce(game,'Найдите противника по силам — кнопка «По силам» на карте.', 'В Пути охотника можно выбрать монстра уровнем ниже.');
game=replaceOnce(game,' — этому учит Бобёр в Библиотеке.', '.');
game=replaceOnce(game,'Загляните в посёлок: купите оружие и броню — и возвращайтесь.', 'Проверьте снаряжение или выберите монстра уровнем ниже.');
game=replaceOnce(game,'а слабое существо рядом даст опыт.', 'а за опыт можно сразиться с более слабым монстром.');
game=replaceOnce(game,"function grantRewardsBase() {\n  if (rewarded) return '';\n  rewarded = true;","function grantRewardsBase() {\n  if (rewarded) return '';\n  rewarded = true;\n  if (!PSRDev || PSRProgressBattle) return PSRProgressReward();");
game=replaceOnce(game,'  while (bon) {\n    step++;','  while (bon) {\n    step++;\n'+ "    // PSR: real maximal lines before the original wave is cleared. Never grant on monster turns or Tide cascades.\n    if (!collectTide && !PSRDev && PSRProgressBattle && host.main && !PET && side === 'left') {\n      const loot=PSRConsumables.drops(typOf(),Hero.levelOf(PSRProgressBattle.hero.xp).level,()=>BattleRand.next());\n      for(const item of loot){\n        const elixir=Object.hasOwn(Elixirs.KINDS,item.kind),k=Gear.COLORED.includes(item.kind)?Gear.tierKey(item.kind,item.tier):item.kind;\n        if(!(elixir?Profile.addElixir(item.kind,item.tier):Profile.addConsumable(k))){note('Расходник не сохранён: проверьте хранилище или откройте новый бой.');continue;}\n        const name=elixir?Elixirs.KINDS[item.kind].name:Gear.CONSUMABLES[item.kind].name;\n        const rects=Array.from({length:item.length},(_,i)=>item.axis==='vertical'?grid[item.start+i][item.line].el.getBoundingClientRect():grid[item.line][item.start+i].el.getBoundingClientRect());\n        try{PSRDropFX.play(item,rects,bagEl,elixir?Elixirs.icon(item.kind,item.tier):itemIcon(k),name,step);}catch(e){console.warn('PSR reward presentation',e);}\n        logEvent('left','Получен расходник: '+name,'extra');\n      }\n      if(loot.length)renderBag();\n    }");
game=game.split("Elixirs.describe(e.kind, e.tier)").join("psrElxDescribe(e.kind, e.tier)");
game=game.split("Elixirs.describe(k, el[k].tier)").join("psrElxDescribe(k, el[k].tier)");
game=game.split("Elixirs.describe(kind, tier)").join("psrElxDescribe(kind, tier)");
game=replaceOnce(game,"if (turnSide === 'left') elxTurnEnd();","if (turnSide === 'left' && !psrTimed()) elxTurnEnd();");
game=replaceOnce(game,"if (side === 'left' && side !== prevTurn) for (const k of Object.keys(fighters.left.elxCds || {}))","if (!psrTimed() && side === 'left' && side !== prevTurn) for (const k of Object.keys(fighters.left.elxCds || {}))");
game=replaceOnce(game,"async function passToEnemy(noEnd = false) {\n  if (over) return;","async function passToEnemy(noEnd = false) {\n  if (over) return;\n  if(psrTimed())psrTick('own');");
game=replaceOnce(game,"const r = Combat.finishAction(f, extra);\n  if (r.haste)","const r = Combat.finishAction(f, extra);\n  if(psrTimed() && r.extra)psrTick(side==='left'?'own':'opponent',true);\n  if (r.haste)");
game=replaceOnce(game,"  clearLocks('right');                         // Корни","  if(psrTimed())psrTick('opponent');\n  clearLocks('right');                         // Корни");
game=replaceOnce(game,"function elxSideApply(kind, tier) {\n","function elxSideApply(kind, tier) {\n  if(psrTimed())return;");
game=replaceOnce(game,"if (over || busy || aiming || turnSide !== 'left') return _t(\"Эликсир пьётся в свой ход\");","if (over || busy || aiming || turnSide !== 'left') return _t(\"Эликсир пьётся в свой ход\");\n  if(psrBlocked(kind))return 'Расходник уже применён или усиление ещё действует';");
game=replaceOnce(game,"if (!Profile.takeElixir(kind, tier)) return false;","if (!Profile.takeElixir(kind, tier)) return false;\n  if(psrTimed())f.psrUsed=true;");
game=replaceOnce(game,"Elixirs.drink(f.elx, kind, tier, elxExtra());","Elixirs.drink(f.elx, kind, tier, elxExtra());\n    if(psrTimed()&&psrRule(kind))f.elx[kind].left=psrRule(kind).turns;");
game=replaceOnce(game,"if (busy || over || aiming || !(bag[key] > 0) || isChallenge() || LIVE) return true;","if (busy || over || aiming || !(bag[key] > 0) || isChallenge() || LIVE) return true;\n  if(psrTimed()&&(turnSide!=='left'||psrBlocked(kind)))return true;");
game=replaceOnce(game,"  const usedNow = f.itemsUsed || (f.itemsUsed = {});","  if(psrTimed()&&side==='left'&&(turnSide!=='left'||busy||over||aiming||psrBlocked(kind)))return false;\n  const usedNow = f.itemsUsed || (f.itemsUsed = {});");
game=replaceOnce(game,"  usedNow[kind] = true;\n  if (kind === 'potion')","  usedNow[kind] = true;\n  if(psrTimed()&&side==='left'){f.psrUsed=true;if(['stoneskin','scrollvenom','scrollregen'].includes(kind)){const r=psrRule(kind);(f.psrScrolls||(f.psrScrolls={}))[kind]={...r,left:r.turns,tier:Gear.parseCons(key).tier||Hero.tierFor(Profile.level()),ef};}if(kind==='storm')f.psrStorm=true;}\n  if (kind === 'potion')");
game=replaceOnce(game,"  if (side === 'left') Profile.save();\n  renderFighters();\n  return true;","  if (side === 'left') Profile.save();\n  renderFighters();\n  if(psrTimed())renderBag();\n  return true;");
game=replaceOnce(game,"  renderElxBadges();\n  renderEnemyElx();","  renderElxBadges();\n  psrRenderScrollBadges();\n  renderEnemyElx();");
game=replaceOnce(game,"  if (Elixirs.KINDS[kind].road) {","  if(psrTimed()&&player&&psrRule(kind))return {text:active.left+' '+(psrRule(kind).clock==='opponent'?'хода противника':'своих хода'),badge:active.left};\n  if (Elixirs.KINDS[kind].road) {");
game=replaceOnce(game,"${c.name}: ${c.desc}","${c.name}: ${psrConsDescribe(k,c)}");
game=replaceOnce(game,"function elxTurnEnd() {","// PSR hunt only: duration clocks count completed actions, including bonus actions.\nfunction psrTimed(){return !PSRDev&&!!PSRProgressBattle&&host.main&&!PET;}\nfunction psrRule(k){return PSRConsumables.RULES[k];}\nfunction psrBlocked(k){\n if(!psrTimed())return false;\n const f=fighters.left,r=psrRule(k);\n return !r||!!f.psrUsed||Object.entries(f.elx||{}).some(([k,a])=>a.left>0&&psrRule(k)?.group===r.group)||Object.values(f.psrScrolls||{}).some(a=>a.left>0&&a.group===r.group);\n}\nfunction psrTick(clock,retained=false){\n if(!psrTimed())return;\n const f=fighters.left;\n for(const [k,a] of Object.entries(f.elx||{}))if(psrRule(k)?.clock===clock&&!(retained&&clock==='own'&&psrRule(k).turns===1)&&--a.left<=0)delete f.elx[k];\n for(const [k,a] of Object.entries(f.psrScrolls||{})){\n  if(a.clock!==clock||(retained&&clock==='own'&&psrRule(k).turns===1)||--a.left>0)continue;\n  if(k==='stoneskin')f.tempDef=(f.tempDef||0)-a.ef.armor;\n  if(k==='scrollvenom'){f.tempVenom=(f.tempVenom||0)-a.ef.venom;f.scrollVenom=false;}\n  if(k==='scrollregen'){f.tempLeech=(f.tempLeech||0)-a.ef.leech;f.tempLeechP=(f.tempLeechP||0)-a.ef.leechPower;f.scrollRegen=false;}\n  delete f.psrScrolls[k];\n }\n if(clock==='own'){\n  f.psrUsed=false;f.itemsUsed={};\n  for(const k of Object.keys(f.elxCds||{}))f.elxCds[k]=Math.max(0,f.elxCds[k]-1);\n  if(f.psrStorm&&!retained){f.magic=false;f.magicFree=false;f.magicPaid=0;f.stormMult=0;f.psrStorm=false;}\n }\n if(!f.elx?.fury)f.critExtra=0;\n elxRecalc();renderFighters();renderBag();renderElxMenu();\n}\nfunction psrDuration(k){const r=psrRule(k);return !r?'':r.clock==='instant'?'Мгновенно':k==='scroll'?'Один дополнительный ход':r.clock==='opponent'?r.turns+' хода противника':r.turns===1?'До передачи хода противнику':r.turns+' собственных хода';}\nfunction psrElxDescribe(k,t){\n if(!psrTimed()||!psrRule(k))return Elixirs.describe(k,t);\n if(k==='health')return 'Восстанавливает '+Elixirs.heal(t)+' ХП.';\n if(k==='stones')return 'Даёт по '+Elixirs.stonesGain(t)+' магических камней.';\n if(k==='swap')return 'Превращает до '+Elixirs.swapAmount(t)+' камней наиболее частого вида в редкий.';\n return '+'+Elixirs.bonus(t,k)+(['power','block','ricochet','fury','cunning','leech','venom'].includes(k)?'%':'')+' · '+psrDuration(k)+'.';\n}\nfunction psrConsDescribe(k,c){const kind=Gear.parseCons(k).base;return psrTimed()&&psrRule(kind)?psrDuration(kind):c.desc;}\nfunction psrRenderScrollBadges(){\n if(!psrTimed())return;const box=fEl('left');if(!box)return;\n let row=box.querySelector('.psr-scroll-badges');const act=Object.entries(fighters.left.psrScrolls||{});\n if(!act.length){row?.remove();return;}\n if(!row){row=document.createElement('div');row.className='elx-badges psr-scroll-badges';box.append(row);}\n row.replaceChildren(...act.map(([k,a])=>{const span=document.createElement('span');span.className='elx-badge';span.title=Gear.CONSUMABLES[k].name+' · '+a.left+' '+(a.clock==='opponent'?'хода противника':'своих хода');span.innerHTML=itemIcon(Gear.tierKey(k,a.tier))+'<i>'+a.left+'</i>';return span;}));\n}\n\nfunction elxTurnEnd() {");
// Display state only. Health and effect clocks are owned by the battle engine.
const hpLine="    el.querySelector('.hpbar i').style.width = (f.hp / f.max) * 100 + '%';";
game=replaceOnce(game,hpLine,hpLine+`
    el.querySelector('.hpbar').classList.toggle('psr-critical', f.hp > 0 && f.hp * 4 <= f.max);`);
const effectsLine='  const effects = battleEffects(f, side);';
game=replaceOnce(game,effectsLine,effectsLine+`
  for (const [kind, effect] of Object.entries(f.psrScrolls || {})) {
    if (effect.left > 0 && Gear.CONSUMABLES[kind]) effects.push({
      label: Gear.CONSUMABLES[kind].name, tone: 'magic',
      duration: psrScrollTime(kind, effect)
    });
  }`);
game=replaceOnce(game,'function psrRenderScrollBadges(){',`function psrScrollTime(kind, effect) {
  if (effect.clock === 'own' && psrRule(kind)?.turns === 1) return 'До передачи хода';
  return (effect.clock === 'opponent' ? 'Ходов противника: ' : 'Своих ходов: ') + effect.left;
}
function psrRenderScrollBadges(){`);
game=replaceOnce(game,"a.left+' '+(a.clock==='opponent'?'хода противника':'своих хода')","psrScrollTime(k,a)");
game=replaceOnce(game,"  const ef = Combat.useConsumable(f, key, MAGIC_TYPES);\n  if (!ef) return false;","  const persisted=psrTimed()&&side==='left';\n  if(persisted&&!PSRHuntStockChange('backpack',key,-1))return false;\n  const ef = Combat.useConsumable(f, key, MAGIC_TYPES);\n  if (!ef){if(persisted)PSRHuntStockChange('backpack',key,1);return false;}");
game=replaceOnce(game,"  bag[key]--;\n  if (side === 'left') Profile.save();","  if(!persisted)bag[key]--;\n  if (side === 'left') Profile.save();");
game=replaceOnce(game,"  o.querySelector('.to-map').addEventListener","  if(result==='win')PSRNextFight(o);else if(!interrupted)PSRRecordLoss();\n  o.querySelector('.to-map').addEventListener");
// Collapse the record list without losing any of the original labels.
game=replaceOnce(game,'${personalNotice}',`\${personalNotice ? '<details class="psr-records"><summary>Личные рекорды</summary>'+personalNotice+'</details>' : ''}`);
game=replaceOnce(game,"  countUpMoney(o);","  const tip=document.getElementById('tip-banner');if(tip)tip.hidden=true;\n  if(host.main)PSRResultLayout(o);\n  countUpMoney(o);");
const tipsPath=path.join(out,'js/tips.js');
const shortTips={
 four:'Четыре в ряд дают ещё ход и удваивают сбор.',
 wrong:'Соберите хотя бы три в ряд, иначе потеряете здоровье.',
 spell:'Заклинание готово. Нажмите на него под полем.',
 short:'Собирайте камни нужных цветов для заклинания.',
 lightning:'Шаровая молния усиливает удар всех камней в 1,5 раза на этот ход.',
 idle:'Кнопка «Подсказка» покажет возможный ход.',
 fury:'Ярость даёт шанс нанести двойной урон.',
 ricochet:'Рикошет возвращает часть урона противнику.',
 leech:'Регенерация восстанавливает здоровье при ударе.',
 venom:'Яд наносит урон в начале хода противника.'
};
fs.writeFileSync(tipsPath,replaceOnce(replaceOnce(fs.readFileSync(tipsPath,'utf8'),'el.textContent = text; el.hidden = false;', 'el.textContent = text; el.hidden = false; el.scrollTop=0;'),'show(t); return true;',`const compact=${JSON.stringify(shortTips)};show(document.body.classList.contains('phone')&&compact[id]||t); return true;`));
// Refit only when the name, its available space or the font changes.
game=replaceOnce(game,'const nameFitKey = new WeakMap();',`const nameFitKey = new WeakMap();
if(host.main&&typeof ResizeObserver==='function'&&typeof MutationObserver==='function'){
 const observedNames=new WeakSet();
 const watchNames=new MutationObserver(records=>{
  for(const record of records){
   const el=record.target.parentElement?.closest('.fname')||record.target.closest?.('.fname');
   if(el)nameFitKey.delete(el);
  }
  fitFighterNames();
 });
 const resizeNames=new ResizeObserver(()=>requestAnimationFrame(fitFighterNames));
 function attachNames(){
  for(const el of document.querySelectorAll('#fighter-left > .name > .fname,#fighter-right > .name > .fname')){
   if(observedNames.has(el))continue;
   observedNames.add(el);
   watchNames.observe(el,{subtree:true,characterData:true,childList:true});
   resizeNames.observe(el);
  }
  fitFighterNames();
 }
 const cards=new MutationObserver(attachNames);
 for(const card of document.querySelectorAll('#fighter-left,#fighter-right'))cards.observe(card,{childList:true});
 attachNames();
 document.fonts?.ready.then(()=>{
  for(const el of document.querySelectorAll('.fighter .fname'))nameFitKey.delete(el);
  fitFighterNames();
 });
}`);
game=replaceOnce(game,'    const base = fs, step = 0.5 * u;',`    if(el.matches('#fighter-left > .name > .fname,#fighter-right > .name > .fname')&&document.body.classList.contains('phone')&&matchMedia('(orientation:portrait)').matches){
      // Keep whole words first. Only the longest unbroken nicknames need two lines.
      for(const wrap of ['normal','anywhere']){
        el.style.setProperty('overflow-wrap',wrap,'important');
        for(let size=wrap==='normal'?12:10;size>=8;size-=.5){
          el.style.fontSize=size+'px';
          if(!over())break;
        }
        if(!over())break;
      }
      nameFitKey.set(el,el.textContent+'|'+el.clientWidth+'|'+el.clientHeight);
      continue;
    }
    const base = fs, step = 0.5 * u;`);
// The aim strip shares the slot with temporary tips, outside the board.
game=replaceOnce(game,'function toggleAim(kind) {',`function psrAimStrip(confirm=false){
  if(!host.main)return;
  let strip=document.getElementById('psr-aim');
  if(!strip){
    strip=document.createElement('div');strip.id='psr-aim';
    const prompt=document.createElement('span');prompt.setAttribute('role','status');
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Отмена';
    cancel.onclick=()=>{if(aiming){stopAim();note(_t("Ваш ход"));}};
    strip.append(prompt,cancel);document.body.append(strip);
  }
  const action={fire:'Центр креста',square:'Центр квадрата',chaos:'Центр области',temper:'Центр креста',transmute:'Камень кроме обсидиана',bomb:'Центр взрыва',growth:'Выберите камень',pierce:'Выберите камень'};
  strip.firstChild.textContent=confirm?'Нажмите ещё раз на цель':action[aimKind]||'Выберите цель';
  strip.hidden=false;
}
function toggleAim(kind) {`);
game=replaceOnce(game,"  aimKind = kind;", "  aimKind = kind;\n  psrAimStrip();");
game=replaceOnce(game,'      aimCell = cell;', '      aimCell = cell;\n      psrAimStrip(true);');
game=game.replaceAll('  aiming = false;', "  aiming = false; if(host.main)document.getElementById('psr-aim')?.setAttribute('hidden','');");
game=replaceOnce(game,'Коснитесь ещё раз, чтобы поджечь','Коснитесь цели ещё раз');
// PSR has its own splash. Keep the arrows present for a nonempty belt.
const arrowsStart=game.indexOf('(function bagArrows()');
const arrowsEnd=game.indexOf('})();',arrowsStart);
assert.ok(arrowsStart>=0&&arrowsEnd>arrowsStart);
let arrows=game.slice(arrowsStart,arrowsEnd);
arrows=replaceOnce(arrows,"if (document.querySelector('#splash:not(.hide)')) return;", "if(!bagEl.isConnected)return;");
arrows=replaceOnce(arrows,'L.hidden = R.hidden = !can;',`L.hidden = R.hidden = !bagEl.querySelector('.bagitem');
    L.disabled=R.disabled=!can;`);
arrows=replaceOnce(arrows,'  const upd = () => {',`  L.setAttribute('aria-label','Эликсиры и свитки влево');
  R.setAttribute('aria-label','Эликсиры и свитки вправо');
  const upd = () => {`);
game=game.slice(0,arrowsStart)+arrows+game.slice(arrowsEnd);
// Approved 16.12.2026: only untransformed stones give mana and faction charge; damage and extra turns are unchanged.
game=replaceOnce(game,"Один случайный цвет на поле, кроме обсидиана, целиком перекрашивается в другой случайный цвет.", "Преобразует камни одного цвета в другой, кроме обсидиана. Преобразованные камни участвуют в комбинациях, но не пополняют запас маны. Каскады заклинания не приносят эликсиров и свитков.");
// Port HM 2.9.7's accumulator without changing the pinned upstream.
const combatPath=path.join(out,'js/combat.js');
let combat=fs.readFileSync(combatPath,'utf8');
combat=replaceOnce(combat,'  const tidePairs =',`  // One accumulator per cast. Round only cumulative totals, including across cascades.
  function tideYield(raw) {
    return Math.min(40, Math.min(raw, 24) + Math.floor(Math.max(0, raw - 24) / 2));
  }
  function tideCollector(yieldFor = tideYield) {
    let raw = 0;
    return (types, values, bonuses, onyx, wisp) => {
      const weights = bonuses.map((b, i) => !b || types[i] === onyx || (wisp && values[i] < 3) ? 0 : values[i] * Math.min(2, b));
      const total = weights.reduce((a,b) => a + b, 0);
      if (!total) return weights;
      const grant = yieldFor(raw + total) - yieldFor(raw);
      raw += total;
      // Split each wave proportionally between colours, independently of board order.
      const sums = [0,0,0];
      weights.forEach((n,i) => { if (n) sums[types[i]] += n; });
      let prefix = 0;
      const remaining = sums.map(n => {
        const before = Math.round(prefix * grant / total);
        prefix += n;
        return Math.round(prefix * grant / total) - before;
      });
      return weights.map((n,i) => {
        if (!n) return 0;
        const amount = Math.min(n, remaining[types[i]]);
        remaining[types[i]] -= amount;
        return amount;
      });
    };
  }
  const tidePairs =`);
combat=replaceOnce(combat,'tidePairs, hit,','tidePairs, tideYield, tideCollector, hit,');
combat=replaceOnce(combat,'function preparedSpellAvailable(f, kind) {', "function preparedSpellAvailable(f, kind) { if(kind==='tide' && f.prepUsed?.tide)return false;");
fs.writeFileSync(combatPath,combat);
game=replaceOnce(game,'function showTidePicker() {', "function showTidePicker() { if(!Combat.preparedSpellAvailable(fighters.left,'tide'))return;");
game=replaceOnce(game,'async function castTide(side, choice) {', "async function castTide(side, choice) { if(!Combat.preparedSpellAvailable(fighters[side],'tide'))return 0;");
game=replaceOnce(game,"spendMagic(side, -1, 'tide');","(fighters[side].prepUsed ||= {}).tide = true; spendMagic(side, -1, 'tide');");
game=replaceOnce(game,"const tip = LIVE && kind === 'tide'", "const tip = kind === 'tide' && fighters.left.prepUsed?.tide ? _t('Прилив снова доступен после хода противника.') : LIVE && kind === 'tide'");
game=replaceOnce(game,'const bumped = new Set();', "const tide = collectTide?.(typOf(), valOf(), bon, ONYX, side === 'left' && fighters.right.ability === 'wisp'); const bumped = new Set();");
const tideStart=game.indexOf('async function castTide(');
const tideEnd=game.indexOf('async function castTemper(',tideStart);
assert(tideStart>=0&&tideEnd>tideStart);
let tideCode=game.slice(tideStart,tideEnd);
tideCode=replaceOnce(tideCode,'const changed = [];','const changed = [], transformed = new WeakSet();');
tideCode=replaceOnce(tideCode,"grid[r][c].el.classList.add('arrive');","transformed.add(grid[r][c]); grid[r][c].el.classList.add('arrive');");
tideCode=replaceOnce(tideCode,'return afterSpell(side);',`const collect = Combat.tideCollector();
  return afterSpell(side, true, 1, (types, values, bonuses, onyx, wisp) => collect(types, values, Array.from(bonuses, (b,i) => transformed.has(grid[Math.floor(i / N)][i % N]) ? 0 : b), onyx, wisp));`);
game=game.slice(0,tideStart)+tideCode+game.slice(tideEnd);
game=replaceOnce(game,'async function afterSpell(side, finish = true, cascadeMult = 1)','async function afterSpell(side, finish = true, cascadeMult = 1, collectTide = null)');
game=replaceOnce(game,'await resolveBoard(side, cascadeMult);','await resolveBoard(side, cascadeMult, collectTide);');
game=replaceOnce(game,'async function resolveBoard(side, cascadeMult = 1)','async function resolveBoard(side, cascadeMult = 1, collectTide = null)');
game=replaceOnce(game,'const amount = tile.value * bon[i];','const amount = tide && tile.ti !== ONYX ? tide[i] : tile.value * bon[i];');
// Faction charge uses the same eligible amount as mana; keep the original charge += amount.
game=replaceOnce(game,'Выберите, какой цвет перекрасить и в какой. Все его камни меняют цвет; обсидиан не участвует. Ход тратится, каскады действуют как обычно.', 'Преобразует камни одного цвета в другой, кроме обсидиана. Преобразованные камни участвуют в комбинациях, но не пополняют запас маны. Каскады заклинания не приносят эликсиров и свитков.');
assert.equal(game.split('Прилив: на поле нет камней, которые можно перекрасить').length,3);
game=game.replaceAll('Прилив: на поле нет камней, которые можно перекрасить','Прилив: на поле нет камней, которые можно преобразовать');
const enPath=path.join(out,'js/en.js');
let en=fs.readFileSync(enPath,'utf8');
en=replaceOnce(en,'"Прилив": "Tide",','"Прилив": "Tide",\n  "Преобразует камни одного цвета в другой, кроме обсидиана. Преобразованные камни участвуют в комбинациях, но не пополняют запас маны. Каскады заклинания не приносят эликсиров и свитков.": "Transforms stones of one colour into another, except obsidian. Transformed stones participate in combinations but do not replenish mana. The spell\'s cascades do not grant elixirs or scrolls.",\n  "Прилив: на поле нет камней, которые можно преобразовать": "Tide: no stones on the board can be transformed",');
fs.writeFileSync(enPath,en);
// Apply the same visible-turn safety as the HM maintenance branch, without changing the pinned upstream.
const restrictedEnginePath=path.join(out,'js/engine.js');
let restrictedEngine=fs.readFileSync(restrictedEnginePath,'utf8');
restrictedEngine=replaceOnce(restrictedEngine,"  const hasMoves = (typ) => legalMoves(typ, true).length > 0;","  const hasMoves = (typ) => legalMoves(typ, true).length > 0;\n\n"+fs.readFileSync(path.join(root,'dev/restriction-engine.inc'),'utf8'));
restrictedEngine=replaceOnce(restrictedEngine,"resolve, legalMoves, hasMoves, fourPlusMoves","resolve, legalMoves, hasMoves, restrictionRepair, fourPlusMoves");
fs.writeFileSync(restrictedEnginePath,restrictedEngine);
game=replaceOnce(game,"function veil(count) {",fs.readFileSync(path.join(root,'dev/restriction-game.inc'),'utf8')+"function veil(count) {");
game=replaceOnce(game,"function startTurnTimer() {\n  stopTurnTimer();","function startTurnTimer() {\n  if (turnSide === 'left' && !over) protectRestrictedTurn('left');\n  stopTurnTimer();");
game=replaceOnce(game,"    await enemyUseItems();\n\n    const f = fighters.right;","    await enemyUseItems();\n    protectRestrictedTurn('right');\n\n    const f = fighters.right;");
fs.writeFileSync(gamePath,game);
// Invalidate the old spell script without changing the release number.
const tideHtmlPath=path.join(out,'index.html');
let tideHtml=fs.readFileSync(tideHtmlPath,'utf8');
assert.equal((tideHtml.match(/src="js\/game\.js[^"]*"/g)||[]).length,1);
tideHtml=tideHtml.replace(/(src="js\/(?:game|en)\.js)([^"]*)"/g,(_,p,q)=>p+q+(q.includes('?')?'&':'?')+'tide=approved-20261216"');
fs.writeFileSync(tideHtmlPath,tideHtml);
// Keep modern viewport sizing intact and fall back only on older WebViews.
for(const f of [path.join(out,'psr-lobby.css'),...fs.readdirSync(path.join(out,'css')).filter(n=>n.endsWith('.css')).map(n=>path.join(out,'css',n))]){
 const css=fs.readFileSync(f,'utf8');
 if(/dvh|dvw/.test(css))fs.appendFileSync(f,'\n@supports not (height: 100dvh){\n'+css.replace(/dvh/g,'vh').replace(/dvw/g,'vw')+'\n}');
}
fs.writeFileSync(path.join(out,'SOURCE.txt'),'Original HM source '+manifest.commit+'; original artwork preserved with viewport compatibility styles. PSR-only boot, inventory/forge display and battle reward adapter, local XP progression. Match-five rewards persist in the local Hunt profile. Network progression is not enabled.\n');
console.log('Original battle test build; source hashes verified before PSR-only adapters; viewport fallbacks added, art unchanged.');
