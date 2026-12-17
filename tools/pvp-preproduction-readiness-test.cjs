'use strict';
process.env.WIP_TEST_DATABASE='disposable';
const assert=require('node:assert/strict'),{createTacticalSession}=require('./faction-account-session.cjs');
function fixture(faction,edit){
 const s=createTacticalSession({seed:381216,faction,opponentFaction:'human'}),saved=s.snapshot();
 saved.record.state.fighters.left.charge=15;edit?.(saved.record.state);
 return createTacticalSession({seed:381216,saved});
}
let s=fixture('human');assert.equal(s.view().options.factionReady,true);
assert.ok(s.command('faction',{},'left',0,1001,'vow').ok);
let saved=s.snapshot();saved.record.state.fighters.left.charge=15;saved.record.state.fighters.left.qaUsed=false;
s=createTacticalSession({seed:381216,saved});assert.equal(s.view().options.factionReady,false);
assert.equal(s.command('faction',{},'left',1,1002,'vow2').reason,'vow-active');
s=fixture('dwarf');assert.equal(s.view().options.factionReady,true);
const cells=s.view().board.typ.flatMap((t,i)=>t===3?[i]:[]).slice(0,2);
assert.ok(s.command('faction',{cells},'left',0,1001,'rune').ok);
saved=s.snapshot();saved.record.state.fighters.left.charge=15;saved.record.state.fighters.left.qaUsed=false;
s=createTacticalSession({seed:381216,saved});assert.equal(s.view().options.factionReady,false);
s=fixture('dwarf',st=>{st.board.typ=st.board.typ.map(t=>t===3?0:t);});
assert.equal(s.view().options.factionReady,false);
s=fixture('elf');assert.equal(s.view().options.factionReady,true);
s=fixture('elf',st=>{st.board.typ=Array(36).fill(0);st.board.val=Array(36).fill(1);st.board.runes=Array(36).fill(null);});
assert.equal(s.view().options.factionReady,false);
s=fixture('lizard');assert.equal(s.view().options.factionReady,true);assert.equal(s.view('right').options.factionReady,false);
console.log('PREPRODUCTION_AVAILABILITY '+JSON.stringify({activeVow:true,activeRunes:true,noObsidian:true,noWindTarget:true,wrongTurn:true}));
