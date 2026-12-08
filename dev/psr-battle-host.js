'use strict';
// Test-only host routing. Original battle and its controls stay intact.
function PSRPrepare(){
 Profile.sandbox(true);
 const q=new URLSearchParams(location.search),d=Profile.data,level=Math.max(1,Math.min(100,Math.floor(Number(q.get('level'))||1)));
 d.name='Герой';d.faction=['human','dwarf','elf','lizard'].includes(q.get('faction'))?q.get('faction'):'dwarf';
 d.gender=q.get('gender')==='female'?'female':'male';d.xp=Hero.totalFor(level);d.petStay=true;
 d.tutorial=Object.assign(d.tutorial||{},{done:true,step:null});d.testX10=false;d.testAllSpells=false;
}
function PSRStart(){
 const q=new URLSearchParams(location.search),id=Object.hasOwn(Bestiary.MONSTERS,q.get('monster'))?q.get('monster'):'rat';
 const lvl=Math.max(1,Math.min(100,Math.floor(Number(q.get('monsterLevel'))||1)));
 // MapView is initialized as a compatibility dependency, but its screen is never shown.
 MapView.returnFromBattle=()=>location.reload();
 if(typeof Screens!=='undefined'&&Screens.isOpen)Screens.close();
 MapView.startTraining(id,Tiers.tierOfLevel(lvl),{lvl});
 document.getElementById('splash')?.remove();
 document.documentElement.dataset.psrOriginal='ready';
}
