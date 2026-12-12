(function(){
 const root=document.documentElement;
 const touch=matchMedia('(pointer:coarse)');
 const portrait=matchMedia('(orientation:portrait)');
 function adapt(){
  const physicalWidth=Math.min(screen.width,screen.height);
  const factor=innerWidth/physicalWidth;
  const widePhone=touch.matches&&portrait.matches&&physicalWidth>=280&&physicalWidth<=600&&factor>1.3;
  root.classList.toggle('psr-wide-phone',widePhone);
  if(widePhone){
   root.style.zoom=String(factor);
   root.style.setProperty('--psr-fit-width',physicalWidth+'px');
   root.style.setProperty('--psr-fit-height',innerHeight/factor+'px');
  }else{
   root.style.removeProperty('zoom');
   root.style.removeProperty('--psr-fit-width');
   root.style.removeProperty('--psr-fit-height');
  }
 }
 adapt();
 window.addEventListener('resize',adapt);
})();
