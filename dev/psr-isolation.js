'use strict';
// This experimental client must never read or write the user's HM save or settings.
(function(){
 const memory=()=>{const data=new Map();return {get length(){return data.size;},key(i){return [...data.keys()][i]??null;},getItem(k){return data.has(String(k))?data.get(String(k)):null;},setItem(k,v){data.set(String(k),String(v));},removeItem(k){data.delete(String(k));},clear(){data.clear();}};};
 for(const key of ['localStorage','sessionStorage'])Object.defineProperty(window,key,{value:memory(),configurable:false,writable:false});
 window.fetch=()=>Promise.reject(new Error('Offline original-battle test'));
 if(navigator.serviceWorker)try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
})();
