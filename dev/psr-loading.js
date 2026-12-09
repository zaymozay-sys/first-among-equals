(function(){
 const el=document.getElementById('psr-loading'),percent=document.getElementById('psr-loading-percent'),arc=document.getElementById('psr-loading-arc'),message=document.getElementById('psr-loading-message'),recovery=el.querySelector('.psr-loading-recovery');
 let progress=5,epoch=0,timer,started=performance.now(),failed=false;
 function set(n,label){if(failed)return;progress=Math.max(progress,n);percent.textContent=progress+'%';arc.setAttribute('stroke-dashoffset',100-progress);el.dataset.progress=String(progress);message.textContent=label;el.setAttribute('aria-label',label+' '+progress+'%');}
 function fail(){failed=true;clearTimeout(timer);el.dataset.state='error';message.textContent='Не удалось завершить загрузку. Попробуйте ещё раз.';el.setAttribute('aria-label',message.textContent);recovery.hidden=false;}
 function begin(label){epoch++;failed=false;progress=0;started=performance.now();recovery.hidden=true;el.hidden=false;el.dataset.state='loading';clearTimeout(timer);set(5,label);timer=setTimeout(fail,30000);}
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 function readyElement(n){return !!n&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0;}
 async function finish(){const version=epoch;if(failed)return;set(85,'Загрузка изображений…');await frame();const state=document.documentElement.dataset.psrOriginal;
 const root=state==='lobby'?document.getElementById('psr-lobby'):document.querySelector('.game');const usable=()=>['lobby','ready'].includes(state)&&readyElement(root)&&(state!=='ready'||!!document.querySelector('#board .tile'));for(let i=0;i<20&&!usable();i++)await new Promise(r=>setTimeout(r,50));if(!usable()){fail();return;}
 const images=[...root.querySelectorAll('img')].filter(n=>n.loading!=='lazy'&&(state==='lobby'||readyElement(n)));
 const tasks=images.map(n=>typeof n.decode==='function'?n.decode():Promise.resolve());
 if(state==='ready'){const refs=[...document.querySelectorAll('#fighter-left .avatar svg image,#fighter-right .avatar svg image')].map(n=>n.getAttribute('href')||n.getAttribute('xlink:href')).filter(Boolean);for(const src of refs){const im=new Image();im.src=src;tasks.push(typeof im.decode==='function'?im.decode():Promise.resolve());}}
 // A failed/deferred decorative image must not lock a functional lobby or board.
 const settled=await Promise.race([Promise.allSettled(tasks),new Promise(resolve=>setTimeout(()=>resolve(null),5000))]);
 if(settled===null||settled.some(v=>v.status==='rejected')){document.documentElement.dataset.psrImageWarning='true';console.warn('PSR: image decode incomplete; interface is usable.');}
 if(version!==epoch||failed)return;set(100,'Готово');el.dataset.state='complete';await frame();await new Promise(r=>setTimeout(r,Math.max(200,650-(performance.now()-started))));if(version!==epoch||failed)return;clearTimeout(timer);el.hidden=true;el.dataset.state='hidden';window.dispatchEvent(new Event('resize'));
 }
 function navigate(search,label){begin(label);const version=epoch;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(version===epoch&&!failed)location.search=search;}));}
 document.getElementById('psr-loading-retry').onclick=()=>location.reload();
 document.getElementById('psr-loading-home').onclick=()=>{if(location.search)location.search='';else location.reload();};
 window.PSRLoading={set,navigate};begin(new URLSearchParams(location.search).has('mode')?'Подготовка арены…':'Загрузка игры…');
 window.addEventListener('wip-game-ready',finish,{once:true});
})();