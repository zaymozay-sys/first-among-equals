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
let html=replaceOnce(src,'<head>','<head>\n<script src="psr-isolation.js"></script>\n<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; worker-src \'none\'; object-src \'none\'; form-action \'none\'">');
html=html.replace(/<link rel="manifest"[^>]*>/,'').replace(/<script src="js\/(?:update|devjump)\.js[^"]*"><\/script>/g,'');
html=replaceOnce(html,'<title>Хрупкий мир — три в ряд</title>','<title>Первый среди равных — оригинальный бой (тест)</title>');
html=replaceOnce(html,'<body class="mode-map">','<body class="mode-map psr-original-battle">\n'+fs.readFileSync(path.join(root,'dev/psr-loading.html'),'utf8')+'\n<script>'+fs.readFileSync(path.join(root,'dev/psr-loading.js'),'utf8')+'</script>');
html=replaceOnce(html,'<head>','<head>\n<style>'+fs.readFileSync(path.join(root,'dev/psr-loading.css'),'utf8')+'</style>');
html=html.replace('</head>','<link rel="stylesheet" href="psr-lobby.css"><link rel="stylesheet" href="psr-drop-fx.css"><style>body.psr-original-battle #map-view,body.psr-original-battle #splash{display:none!important}</style></head>');
// Preserve all original combat UI, all original CSS and game.js. Only boot routing changes.
let boot=fs.readFileSync(path.join(out,'js/boot.js'),'utf8');
boot=replaceOnce(boot,'buildSpellbar();','PSRPrepare();\nbuildSpellbar();');
const begin=boot.indexOf('MapView.init();'),end=boot.indexOf("window.dispatchEvent(new Event('wip-game-ready'));",begin);
assert.ok(begin>=0&&end>begin);boot=boot.slice(0,begin)+'MapView.init();\nPSRStart();\n'+boot.slice(end);
fs.writeFileSync(path.join(out,'js/boot.js'),boot);
html=html.replace(/(<script src="js\/boot\.js[^"]*"><\/script>)/,'<script src="psr-match-rewards.js"></script>\n<script src="psr-drop-fx.js"></script>\n<script src="psr-battle-host.js"></script>\n$1');
fs.writeFileSync(path.join(out,'index.html'),html);
fs.copyFileSync(path.join(root,'dev/psr-isolation.js'),path.join(out,'psr-isolation.js'));
fs.copyFileSync(path.join(root,'dev/psr-battle-host.js'),path.join(out,'psr-battle-host.js'));
fs.copyFileSync(path.join(root,'dev/psr-lobby.css'),path.join(out,'psr-lobby.css'));
for(const p of ['psr-match-rewards.js','psr-drop-fx.js','psr-drop-fx.css'])fs.copyFileSync(path.join(root,'dev',p),path.join(out,p));
require('./build-arena-art.cjs')(out);
for(const [file,r] of Object.entries(manifest.files))if(r.source!=='index.html')assert.equal(hash(fs.readFileSync(path.join(out,r.source))),r.blob,file);
for(const [p,sha] of Object.entries(manifest.originalArt))assert.equal(hash(fs.readFileSync(path.join(out,p))),sha,p);
// PSR-only legacy screen adaptation after verifying the original source hashes.
const invPath=path.join(out,'js/inventory.js'),screensPath=path.join(out,'js/screens.js');
let inv=fs.readFileSync(invPath,'utf8'),screens=fs.readFileSync(screensPath,'utf8');
inv=replaceOnce(inv,",['repair',_t(\"Нужен ремонт\")]",'');
inv=replaceOnce(inv,"const durability=document.createElement('small'); durability.textContent=_t(\"Прочность {0}/{1}\",[item.dur,item.maxDur]); if(item.dur<item.maxDur) durability.className='stash-wear'; info.append(durability);",'/* PSR: no equipment durability */');
screens=replaceOnce(screens,"const forgeOpen = (id) => { const t =", "const forgeOpen = (id) => { if (id === 'repair') return false; const t =");
fs.writeFileSync(invPath,inv);fs.writeFileSync(screensPath,screens);
const gamePath=path.join(out,'js/game.js');let game=fs.readFileSync(gamePath,'utf8');
game=replaceOnce(game,"function grantRewardsBase() {\n  if (rewarded) return '';\n  rewarded = true;","function grantRewardsBase() {\n  if (rewarded) return '';\n  rewarded = true;\n  if (typeof PSRProgressBattle !== 'undefined' && PSRProgressBattle) return PSRProgressReward();");
game=replaceOnce(game,"f.monsterId === 'dragon' ? Figures.avatar('dragon', f.gear)","f.monsterId === 'dragon' && Art.hasMonster('dragon') ? Art.monster('dragon', tierColor(f.tier)) : f.monsterId === 'dragon' ? Figures.avatar('dragon', f.gear)");
game=replaceOnce(game,'  while (bon) {\n    step++;','  while (bon) {\n    step++;\n'+ "    // PSR: real maximal lines before the original wave is cleared. Never grant on monster turns.\n    if (!PSRDev && PSRProgressBattle && host.main && !PET && side === 'left') {\n      const loot=PSRConsumables.drops(typOf(),Hero.levelOf(PSRProgressBattle.hero.xp).level,()=>BattleRand.next());\n      for(const item of loot){\n        const elixir=Object.hasOwn(Elixirs.KINDS,item.kind),k=Gear.COLORED.includes(item.kind)?Gear.tierKey(item.kind,item.tier):item.kind;\n        if(elixir)Profile.addElixir(item.kind,item.tier);else Profile.addConsumable(k);\n        const name=elixir?Elixirs.KINDS[item.kind].name:Gear.CONSUMABLES[item.kind].name;\n        const rects=Array.from({length:item.length},(_,i)=>item.axis==='vertical'?grid[item.start+i][item.line].el.getBoundingClientRect():grid[item.line][item.start+i].el.getBoundingClientRect());\n        try{PSRDropFX.play(item,rects,bagEl,elixir?Elixirs.icon(item.kind,item.tier):itemIcon(k),name,step);}catch(e){console.warn('PSR reward presentation',e);}\n        logEvent('left','Получен расходник: '+name,'extra');\n      }\n      if(loot.length)renderBag();\n    }");
fs.writeFileSync(gamePath,game);
fs.writeFileSync(path.join(out,'SOURCE.txt'),'Test only. Original HM source '+manifest.commit+'; original styles and artwork are unchanged. PSR-only boot, inventory/forge display and battle reward adapter, local XP progression. Local match-five consumables and original-icon reward animation; no persistent consumable economy or network progression yet.\n');
console.log('Original battle test build; source hashes verified before PSR-only adapters; CSS and art unchanged.');
