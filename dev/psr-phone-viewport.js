(function(){
 const root=document.documentElement;
 const touch=matchMedia('(pointer:coarse)');
 const portrait=matchMedia('(orientation:portrait)');
 function adapt(){
  const physicalWidth=Math.min(screen.width,screen.height);
  const factor=innerWidth/physicalWidth;
  const widePhone=touch.matches&&portrait.matches&&physicalWidth>=280&&physicalWidth<=600&&factor>1.3;
  root.classList.toggle('psr-wide-phone',widePhone);
  const scale=widePhone?factor:1;
  if(widePhone)root.style.zoom=String(scale);
  else root.style.removeProperty('zoom');
  // The Android browser toolbar changes the visible height without changing screen.height.
  // Never compensate for deliberate pinch zoom.
  const vv=window.visualViewport;
  const height=vv&&Math.abs(vv.width-innerWidth)<2?Math.min(innerHeight,vv.height):innerHeight;
  root.style.setProperty('--psr-fit-width',innerWidth/scale+'px');
  root.style.setProperty('--psr-fit-height',height/scale+'px');
 }
 adapt();
 window.addEventListener('resize',adapt);
 window.visualViewport?.addEventListener('resize',adapt);
 window.addEventListener('pageshow',adapt);
})();
