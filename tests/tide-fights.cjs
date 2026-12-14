'use strict';
// Run from the client directory after building it. No writes to upstream.
const fs=require('fs'),path=require('path'),Module=require('module'),assert=require('assert/strict');
const {kit,factions,trials}=require('./elite-kit.cjs');
const root=path.resolve(process.argv[2]),file=root+'/tools/sim.js';
let src=fs.readFileSync(file,'utf8');
function patch(a,b){assert.equal(src.split(a).length,2,a);src=src.replace(a,b);}
patch('for (const kind of kinds) if (simFree','if(TUNE.omit) A[TUNE.omit]=false; if(TUNE.disable || f.prepUsed?.tide) A.tide=false; for (const kind of kinds) if (simFree');
patch("else if (kind === 'tide') {","else if (kind === 'tide') { (f.prepUsed ||= {}).tide=true; S.collect=require("+JSON.stringify(path.resolve('original-battle-dist/js/combat.js'))+").tideCollector();");
patch('let extra = false, bon = burst();','const collect=S.collect;delete S.collect;let extra = false, bon = burst();');
patch("if(side==='left'&&bon.some", "const mana=collect?.(S.typ,S.val,bon,ONYX,S.f.right.ability==='wisp');if(side==='left'&&bon.some");
patch('const amount = S.val[i] * bon[i];','const amount = mana && S.typ[i]!==ONYX ? mana[i] : S.val[i]*bon[i];');
patch('if (S.typ[i] === home) charge += amount;', 'if (S.typ[i] === home) charge += S.val[i]*bon[i];');
const stress=process.argv.includes('--stress');
patch('if(TUNE.forceTide){',`if(TUNE.priority){
 const k=TUNE.priority;
 if(A[k]&&((k==='sacrifice'&&h.hp>h.max*.5)||k==='fury'))return {kind:k};
 const choice=options.find(o=>o.kind===k);if(choice)return choice;
}
if(TUNE.forceTide){`);
const m=new Module(file,module);m.filename=file;m.paths=module.paths;m._compile(src,file);
const World=require(root+'/js/world.js');
for(const [level,monster] of trials)for(const faction of factions){
 const {gear,tier}=kit(level,faction,5);
 for(const mode of (process.argv.includes('--all')?['baseline','lightning','fire','square','transmute','heal','chaos','strike','mirror','sacrifice','fury','tide','temper','pierce']:['off','choice','force'])){
 const n=30,r=m.exports.simulate({level,mlvl:level,monster,faction,tier,gear,n,player:'avg',seedBase:170000,pairedFactions:true,elite:World.AFFIX_IDS[(level/10-1)%World.AFFIX_IDS.length],startHpFraction:stress?.65:1,tune:{priority:stress?mode:null,omit:stress?null:mode,utility:true,fullSpells:true,tideChoice:'both',disable:mode==='off',forceTide:mode==='force'}});
 if(process.argv.includes("--all")){if(!stress)assert.ok(!r.bySpell[mode]);console.log(JSON.stringify({level,faction,mode,wins:Math.round(r.win*n),casts:r.bySpell}));continue;}
 if(mode==='off')assert.ok(!r.bySpell.tide);
 console.log(level,faction,mode,Math.round(r.win*n),Math.round(r.draws*n),r.bySpell.tide||0,r.actions.toFixed(1));
 }
}
