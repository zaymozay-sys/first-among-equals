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
 const memory=()=>{const data=new Map();return {get length(){return data.size;},key(i){return [...data.keys()][i]??null;},getItem(k){return data.has(String(k))?data.get(String(k)):null;},setItem(k,v){data.set(String(k),String(v));},removeItem(k){data.delete(String(k));},clear(){data.clear();}};};
 for(const key of ['localStorage','sessionStorage'])Object.defineProperty(window,key,{value:memory(),configurable:false,writable:false});
 window.fetch=()=>Promise.reject(new Error('Offline original-battle test'));
 if(navigator.serviceWorker)try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
})();
