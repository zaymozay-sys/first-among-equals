'use strict';
// Run from the client directory after building it. No writes to upstream.
const fs=require('fs'),path=require('path'),Module=require('module'),assert=require('assert/strict');
const {kit,factions,trials}=require('./elite-kit.cjs');
const root=path.resolve(process.argv[2]),file=root+'/tools/sim.js';
let src=fs.readFileSync(file,'utf8');
function patch(a,b){assert.equal(src.split(a).length,2,a);src=src.replace(a,b);}
patch('for (const kind of kinds) if (simFree','if(TUNE.disable || f.prepUsed?.tide) A.tide=false; for (const kind of kinds) if (simFree');
patch("else if (kind === 'tide') {","else if (kind === 'tide') { (f.prepUsed ||= {}).tide=true; S.collect=require("+JSON.stringify(path.resolve('original-battle-dist/js/combat.js'))+").tideCollector();");
patch('let extra = false, bon = burst();','const collect=S.collect;delete S.collect;let extra = false, bon = burst();');
patch("if(side==='left'&&bon.some", "const mana=collect?.(S.typ,S.val,bon,ONYX,S.f.right.ability==='wisp');if(side==='left'&&bon.some");
patch('const amount = S.val[i] * bon[i];','const amount = mana && S.typ[i]!==ONYX ? mana[i] : S.val[i]*bon[i];');
patch('if (S.typ[i] === home) charge += amount;', 'if (S.typ[i] === home) charge += S.val[i]*bon[i];');
const m=new Module(file,module);m.filename=file;m.paths=module.paths;m._compile(src,file);
const World=require(root+'/js/world.js');
for(const [level,monster] of trials)for(const faction of factions){
 const {gear,tier}=kit(level,faction,5);
 for(const mode of ['off','choice','force']){
 const n=30,r=m.exports.simulate({level,mlvl:level,monster,faction,tier,gear,n,player:'avg',seedBase:170000,pairedFactions:true,elite:World.AFFIX_IDS[(level/10-1)%World.AFFIX_IDS.length],tune:{utility:true,fullSpells:true,tideChoice:'both',disable:mode==='off',forceTide:mode==='force'}});
 if(mode==='off')assert.ok(!r.bySpell.tide);
 console.log(level,faction,mode,Math.round(r.win*n),Math.round(r.draws*n),r.bySpell.tide||0,r.actions.toFixed(1));
 }
}
