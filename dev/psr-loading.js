(function(){
 const el=document.getElementById('psr-loading'),percent=document.getElementById('psr-loading-percent'),arc=document.getElementById('psr-loading-arc'),message=document.getElementById('psr-loading-message'),recovery=el.querySelector('.psr-loading-recovery');
 let progress=5,epoch=0,timer,started=performance.now(),failed=false;
 function set(n,label){if(failed)return;progress=Math.max(progress,n);percent.textContent=progress+'%';arc.setAttribute('stroke-dashoffset',100-progress);el.dataset.progress=String(progress);message.textContent=label;el.setAttribute('aria-label',label+' '+progress+'%');}
 function fail(){failed=true;clearTimeout(timer);el.dataset.state='error';message.textContent='Не удалось завершить загрузку. Попробуйте ещё раз.';el.setAttribute('aria-label',message.textContent);recovery.hidden=false;}
 function begin(label){epoch++;failed=false;progress=0;started=performance.now();recovery.hidden=true;el.hidden=false;el.dataset.state='loading';clearTimeout(timer);set(5,label);timer=setTimeout(fail,30000);}
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 function readyElement(n){return !!n&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0;}
 async function finish(){const version=epoch;if(failed)return;set(85,'Загрузка изображений…');await frame();const state=document.documentElement.dataset.psrOriginal;
 const root=state==='lobby'?document.getElementById('psr-lobby'):document.querySelector('.game');if(!readyElement(root)||state==='ready'&&!document.querySelector('#board .tile')){fail();return;}
 const images=[...root.querySelectorAll('img')].filter(n=>readyElement(n)&&n.loading!=='lazy');try{await Promise.all(images.map(n=>n.decode()));if(state==='ready'){const refs=[...document.querySelectorAll('#fighter-left .avatar svg image,#fighter-right .avatar svg image')].map(n=>n.getAttribute('href')||n.getAttribute('xlink:href')).filter(Boolean);await Promise.all(refs.map(src=>{const im=new Image();im.src=src;return im.decode();}));}}catch(e){if(version===epoch)fail();return;}
 if(version!==epoch||failed)return;set(100,'Готово');el.dataset.state='complete';await frame();await new Promise(r=>setTimeout(r,Math.max(200,650-(performance.now()-started))));if(version!==epoch||failed)return;clearTimeout(timer);el.hidden=true;el.dataset.state='hidden';
 }
 function navigate(search,label){begin(label);const version=epoch;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(version===epoch&&!failed)location.search=search;}));}
 document.getElementById('psr-loading-retry').onclick=()=>location.reload();
 document.getElementById('psr-loading-home').onclick=()=>{if(location.search)location.search='';else location.reload();};
 window.PSRLoading={set,navigate};begin(new URLSearchParams(location.search).has('mode')?'Подготовка арены…':'Загрузка игры…');
 window.addEventListener('wip-game-ready',finish,{once:true});
})();