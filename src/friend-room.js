'use strict';
window.openFriendRoom=function(){
  if(window.PSRNativeBattleEntry){location.assign('/network-battle.html');return;}
  const native=!!window.PSRNativeBattlePage;
  if(document.querySelector('#friend-room'))return;
  const box=document.createElement('dialog');
  box.id='friend-room';
  box.innerHTML=`<style>
  #friend-room{width:min(400px,92vw);box-sizing:border-box;padding:20px;border:2px solid #b89555;border-radius:10px;background:linear-gradient(155deg,#30251c,#111615);color:#fff3d5;box-shadow:0 20px 70px #0009;font:16px/1.35 system-ui;text-align:center}
  #friend-room::backdrop{background:#040713bb}
  #friend-room h2{font:bold 24px Georgia;margin:0 0 10px;color:#f7d995;text-shadow:0 2px 4px #000}
  #friend-room :is(input,button,select){box-sizing:border-box;min-width:0;font:inherit}
  #friend-room :is(input,select){width:100%;padding:10px;border-radius:6px;background:#211b14;color:#fff3d5;border:1px solid #a78348;margin:5px 0}
  #friend-room button{cursor:pointer;color:#ffe9b8;background:linear-gradient(#594125,#251a12);border:1px solid #bd9554;border-radius:6px;padding:9px 12px;font-weight:600}
  #friend-room button:disabled{opacity:.48;cursor:default}
  #friend-room section button{width:100%;margin:4px 0}
  #friend-room button.secondary{background:#181610dd}
  #friend-room [hidden]{display:none!important}
  /* Full viewport battle surface uses the original gold battle artwork.
     No local engine state or selectors with native game IDs are borrowed. */
  #friend-room[data-battle=true]{--field:min(39vw,calc((100dvh - 155px) / 1.393),520px);--framed:calc(var(--field)*1.393);position:fixed;inset:0;margin:0;width:100vw;max-width:none;height:100dvh;max-height:none;border:0;border-radius:0;padding:12px 16px;box-shadow:none;overflow:auto;overscroll-behavior:contain;background:linear-gradient(#10141035,#120e08a0),url('/art/ui/bg-battle.webp') center/cover fixed}
  #friend-room[data-battle=true] h2{font-size:clamp(19px,2.2vw,28px);margin:0 0 3px}
  #friend-room[data-battle=true] > [role=status]{background:url('/art/ui/battle3-turn-plate.webp') center/100% 100% no-repeat;width:min(560px,96%);min-height:34px;padding:6px 22px;margin:0 auto 2px;box-sizing:border-box;font-weight:700;color:#ffdfa0;text-shadow:0 1px 3px #000}
  #friend-room .turn-clock{color:#ffeac5;font-weight:700;text-shadow:0 1px 3px #000;margin:2px 0;font-variant-numeric:tabular-nums}
  #friend-room .turn-clock.low{color:#ff8772}
  #friend-room .turn-clock-meta{font-size:12px;margin-bottom:5px;text-shadow:0 1px 2px #000}
  #friend-room .battle-layout{width:min(1260px,100%);margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) var(--framed) minmax(0,1fr);grid-template-areas:'left field right' 'magic field bag' 'target target target';grid-template-rows:auto 1fr auto;gap:6px 10px;align-items:start;justify-content:center}
  #friend-room .fighter{box-sizing:border-box;display:flex;flex-direction:column;align-items:stretch;min-width:0;max-width:260px;width:100%;justify-self:center;padding:6px 8px;border:22px solid transparent;border-image:url('/art/ui/battle3-card-frame.webp') 110 fill / 22px stretch;background:none;color:#fff2d4;overflow:hidden;gap:5px}
  #friend-room .fighter[data-seat="0"]{grid-area:left}
  #friend-room .fighter[data-seat="1"]{grid-area:right}
  #friend-room .fighter[data-active=true]{filter:drop-shadow(0 0 9px #f7c46b88)}
  #friend-room .portrait{display:block;width:100%;aspect-ratio:1;max-height:clamp(88px,24vh,190px);object-fit:contain;min-height:0}
  #friend-room .fighter .name{display:flex;justify-content:center;align-items:center;min-width:0;margin:0;color:#ffe3a5;font:700 clamp(13px,1.4vw,18px) Georgia;white-space:normal;overflow-wrap:anywhere}
  #friend-room .hpbar{position:relative;height:23px;min-width:0;overflow:hidden;border:1px solid #b38a50;border-radius:4px;background:#190b0b;margin:0}
  #friend-room .hpbar i{display:block;height:100%;background:linear-gradient(#f18b79,#bf3541 55%,#781e2b);transition:width .25s}
  #friend-room .hptext{position:absolute;inset:0;display:grid;place-items:center;font-size:12px;font-weight:800;text-shadow:0 1px 3px #000;white-space:nowrap;font-variant-numeric:tabular-nums}
  #friend-room .counters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin:0}
  #friend-room .counter{display:flex;align-items:center;justify-content:center;gap:4px;min-width:0;padding:3px;border:1px solid #9a78485c;border-radius:4px;background:#22190edb;font-size:12px;font-variant-numeric:tabular-nums}
  #friend-room .counter img{width:20px;height:20px;object-fit:contain}
  #friend-room .delta{min-height:1.2em;font-size:14px;font-weight:bold;color:#ff9c8c}
  #friend-room .delta[data-heal=true]{color:#80e6ac}
  #friend-room .grid{grid-area:field;position:relative;isolation:isolate;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(6,minmax(0,1fr));box-sizing:border-box;width:var(--field);max-width:100%;aspect-ratio:1;justify-self:center;align-self:start;margin:calc(var(--field)*.1965) 0;gap:0;padding:0;border:0;border-radius:0;background:url('/art/gems/board.webp') center/100% 100% no-repeat}
  #friend-room .grid::after{content:'';position:absolute;inset:-19.65%;z-index:3;pointer-events:none;background:url('/art/ui/battle3-board-full.webp') center/100% 100% no-repeat}
  #friend-room .grid button{position:relative;display:grid;place-items:center;min-width:0;min-height:0;padding:0;margin:0;border:1px solid #b2a18c2b;border-radius:0;background:transparent;aspect-ratio:1;overflow:visible;box-shadow:none;z-index:1}
  #friend-room .grid button:disabled{opacity:1}
  #friend-room .grid[data-inactive=true] img{filter:brightness(.66) saturate(.8)}
  #friend-room .grid button[aria-pressed=true]{outline:2px solid #ffdb78;outline-offset:-3px;background:#ead28438;z-index:2}
  #friend-room .grid button:focus-visible{outline:2px solid #fff1a6;outline-offset:-3px}
  #friend-room .grid img{width:91%;height:91%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 2px 3px #0008)}
  #friend-room .grid .value{position:absolute;bottom:3px;right:4px;font:800 clamp(10px,1.5vw,17px) system-ui;color:white;text-shadow:0 1px 3px #000,0 0 4px #000;pointer-events:none}
  #friend-room .grid .rune-mark{position:absolute;top:2px;left:2px;color:#ffdb84;background:#17120edd;border-radius:4px;padding:0 3px;font-size:clamp(11px,2vw,18px);pointer-events:none}
  #friend-room .grid .rune-mark[data-owner=right]{color:#dac0ff}
  #friend-room .grid .rune-mark{display:block;width:30%;height:30%;min-width:12px;min-height:12px;padding:0}
  #friend-room .grid .rune-mark::before{content:'';display:block;width:100%;height:100%;background:currentColor;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%3E%3Cg%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%222.3%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M22%204C7%206%204%2014%207%2022L12%2028M19%208l-7%208%205%206%207-5-5-6-7%205M22%204l4%204-5%202%22%2F%3E%3C%2Fg%3E%3Ccircle%20cx%3D%2225%22%20cy%3D%2222%22%20r%3D%221.6%22%20fill%3D%22white%22%2F%3E%3Ccircle%20cx%3D%2222%22%20cy%3D%2227%22%20r%3D%221.2%22%20fill%3D%22white%22%2F%3E%3C%2Fsvg%3E") center/contain no-repeat}

  #friend-room .statline{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;font-size:11px;min-width:0}
  #friend-room .statline .sc{display:flex;justify-content:space-between;gap:3px;padding:3px 4px;background:#21170dc9;border:1px solid #99764855;border-radius:5px;min-width:0;white-space:normal;overflow-wrap:anywhere}
  #friend-room .statline b{font-variant-numeric:tabular-nums;white-space:nowrap}
  #friend-room .veil-mark{font-size:12px;color:#b5b1ad}
  #friend-room .tactical-effects{display:flex;gap:3px;flex-wrap:wrap;justify-content:center;font-size:11px}
  #friend-room .tactical-effects span{padding:2px 5px;border:1px solid #9f8756;border-radius:4px;background:#241a11b8}
  #friend-room .magic,#friend-room .item-bag{position:relative;z-index:4;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px;padding:5px 8px;border:10px solid transparent;border-image:url('/art/ui/battle3-panel.webp') 70 fill / 10px stretch}
  #friend-room .magic{grid-area:magic;margin-top:0;align-self:start;max-width:100%;min-width:0}
  #friend-room .item-bag{grid-area:bag;font-size:13px;align-self:start;max-width:100%;min-width:0}
  #friend-room .magic button,#friend-room .item-bag button{display:flex;align-items:center;justify-content:center;gap:5px;min-height:42px;min-width:0;padding:6px 10px;border:0;border-radius:0;background:url('/art/ui/battle3-slot-magic.webp') center/100% 100% no-repeat;font-size:12px;color:#fff0cb;white-space:normal}
  #friend-room .magic button img,#friend-room .item-bag button img{width:29px;height:29px;object-fit:contain;flex:none}
  #friend-room .item-bag button{background-image:url('/art/ui/battle3-slot-item.webp')}
  #friend-room .magic button[aria-pressed=true]{outline:2px solid #ffdb78}
  #friend-room .tactical-targets{grid-area:target;display:flex;gap:6px;justify-content:center}
  #friend-room .tactical-targets button{min-width:90px}
  #friend-room .result-panel{margin:8px auto;padding:10px;max-width:580px;border:2px solid #ba9553;background:#211a12ee}
  #friend-room .result-title{font:bold 23px Georgia;color:#f5d59a}
  #friend-room .result-panel button,#friend-room[data-battle=true]>button{margin:3px;min-height:35px}
  #friend-room .grid .changed img{animation:arena-gem-change .34s ease-out}
  #friend-room .grid .cleared{animation:arena-clear .3s ease-out}
  #friend-room .delta.changed{animation:arena-hit .65s ease-out}
  @keyframes arena-gem-change{from{opacity:.4;transform:scale(.82);filter:brightness(1.6)}to{opacity:1;transform:scale(1)}}
  @keyframes arena-clear{from{box-shadow:inset 0 0 16px #ffe7a9aa}to{box-shadow:none}}
  @keyframes arena-hit{from{transform:translateY(5px);opacity:.65}to{transform:translateY(0);opacity:1}}
  #friend-room .changed{animation:arena-change .32s ease-out}
  @keyframes arena-change{from{filter:brightness(1.7)}to{filter:brightness(1)}}
  @media(prefers-reduced-motion:reduce){#friend-room .changed,#friend-room .grid .changed img,#friend-room .grid .cleared,#friend-room .delta.changed{animation:none}#friend-room .hpbar i{transition:none}}
  @media(max-width:700px){
    #friend-room[data-battle=true]{--field:min(calc((100vw - 24px) / 1.393),max(180px,calc((100dvh - 300px) / 1.393)),440px);padding:6px 8px}
    #friend-room .battle-layout{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-areas:'left right' 'field field' 'magic magic' 'bag bag' 'target target';gap:7px}
    #friend-room .fighter{max-width:none;display:grid;grid-template-columns:48px minmax(0,1fr);border-width:13px;border-image-width:13px;padding:0 2px;gap:2px 4px}
    #friend-room .portrait{grid-row:1/3;max-height:56px;align-self:center}
    #friend-room .fighter .name{font-size:13px}
    #friend-room .hpbar{height:18px}
    #friend-room .counters{grid-column:1/-1;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px}
    #friend-room .counter{font-size:11px;padding:1px}
    #friend-room .counter img{width:15px;height:15px}
    #friend-room .delta,#friend-room .statline,#friend-room .tactical-effects{grid-column:1/-1}
    #friend-room .delta:empty{display:none}
    #friend-room .grid{justify-self:center;margin:calc(var(--field)*.1965) 0}
    #friend-room .magic{margin-top:0}
    #friend-room .magic,#friend-room .item-bag{padding:2px;border-width:6px;border-image-width:6px;gap:2px}
    #friend-room .magic button,#friend-room .item-bag button{font-size:10px;padding:4px 6px;min-height:34px;max-width:48%}
    #friend-room .magic button img,#friend-room .item-bag button img{width:23px;height:23px}
    #friend-room[data-battle=true]>button{font-size:12px}
  }
  @media(max-height:540px) and (orientation:landscape){
    #friend-room[data-battle=true]{--field:min(37vw,max(130px,calc((100dvh - 100px) / 1.393)));padding:4px 10px}
    #friend-room .battle-layout{grid-template-columns:minmax(0,1fr) var(--framed) minmax(0,1fr);grid-template-areas:'left field right' 'magic field bag' 'target target target';gap:4px 12px}
    #friend-room .fighter{border-width:10px;border-image-width:10px;padding:2px;display:flex}
    #friend-room .portrait{max-height:75px}
    #friend-room .magic,#friend-room .item-bag{margin:0}
    #friend-room .magic button,#friend-room .item-bag button{font-size:10px;min-height:30px}
  }

  /* Compact original-art battle layout. Only the transparent outer margin of the
     original frame image is clipped; the actual board and stone hitboxes stay intact. */
  #friend-room[data-battle=true]{--field:min(38vw,calc((100dvh - 126px)/1.18),520px);--framed:calc(var(--field)*1.18);padding:6px 10px}
  #friend-room[data-battle=true]>h2{font-size:clamp(18px,2vw,25px);line-height:1.1;margin:0 0 2px}
  #friend-room[data-battle=true]>[role=status]{font-size:clamp(13px,1.3vw,17px);width:min(430px,95%);min-height:32px;padding:5px 22px;line-height:1.2;margin:0 auto}
  #friend-room .turn-clock{display:block;position:static;float:none;margin:1px auto;min-height:0;line-height:1.2}
  #friend-room .turn-clock-meta{margin:0 0 3px;line-height:1.15}
  #friend-room .battle-layout{grid-template-columns:minmax(0,1fr) var(--framed) minmax(0,1fr);grid-template-rows:min-content min-content min-content;gap:4px 8px;max-width:1280px}
  #friend-room .field-frame{grid-area:field;align-self:start;justify-self:center;box-sizing:border-box;width:var(--framed);max-width:100%;padding:calc(var(--field)*.09);overflow:clip;display:grid;place-items:center}
  #friend-room .field-frame .grid{margin:0;max-width:none;touch-action:none;user-select:none}
  #friend-room .fighter{height:auto!important;min-height:0!important;max-height:none;aspect-ratio:auto;position:relative;inset:auto;align-self:start;max-width:260px;margin:0;gap:3px;padding:3px 5px;border-width:16px;border-image-width:16px;background:#17130dd0;box-shadow:none}
  #friend-room .fighter .portrait{width:100%;height:clamp(84px,17vh,145px);max-height:none;aspect-ratio:auto;flex:none;object-fit:contain}
  #friend-room .fighter .name{min-height:0;line-height:1.1;margin:0;display:block;font-size:15px}
  #friend-room .fighter .hpbar{height:20px;min-height:20px}
  #friend-room .fighter .counters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px;min-height:0}
  #friend-room .fighter .counter{padding:1px;gap:2px;font-size:11px;line-height:1.15}
  #friend-room .fighter .counter img{width:15px;height:15px}
  #friend-room .fighter .statline{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px;min-height:0;margin:0;font-size:10px;line-height:1.1}
  #friend-room .fighter .statline .sc{padding:2px 3px;min-height:0}
  #friend-room .fighter .tactical-effects{min-height:0}
  #friend-room .fighter .tactical-effects:empty,#friend-room .fighter .delta:empty{display:none}
  #friend-room .fighter .delta{min-height:0;font-size:12px;line-height:1.1}
  #friend-room .stats-toggle{display:none}
  #friend-room .magic,#friend-room .item-bag{justify-self:center;max-width:260px;width:100%;box-sizing:border-box;padding:3px;border-width:7px;border-image-width:7px;background:#1b140fd9;gap:3px}
  #friend-room .magic{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-content:start}
  #friend-room .magic button{width:100%;height:53px;min-height:0;max-width:none;flex-direction:column;gap:1px;padding:3px;font-size:10px;line-height:1.05;position:relative}
  #friend-room .magic button img{height:29px;width:29px}
  #friend-room .magic button span{max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  #friend-room .magic button .slot-cost{position:absolute;right:5px;bottom:4px;background:#211409e6;border-radius:3px;font-size:10px;padding:1px 3px;color:#ffebad}
  #friend-room .magic button[aria-pressed=true]{filter:brightness(1.3)}
  #friend-room .item-bag{display:flex;max-height:190px;overflow-y:auto}
  #friend-room .item-bag button{min-height:37px;padding:3px 5px}
  #friend-room .item-bag button img{width:24px;height:24px}
  #friend-room .tactical-targets{grid-area:target;flex-wrap:wrap;align-self:center}
  #friend-room [data-action=cancel-aim]{grid-column:1/-1;justify-self:center;padding:5px 12px}
  #friend-room .battle-footer{margin:3px auto 0;display:flex;justify-content:center;gap:5px;flex-wrap:wrap}
  #friend-room .battle-footer button{font-size:12px;min-height:32px;margin:0;padding:5px 10px}
  #friend-room .battle-footer [data-action=fullscreen],#friend-room .battle-footer [data-action=sound]{display:none}
  #friend-room[data-battle=true] .battle-footer [data-action=fullscreen],#friend-room[data-battle=true] .battle-footer [data-action=sound]{display:block}
  @media(max-width:700px) and (orientation:portrait){
    #friend-room[data-battle=true]{--field:min(calc((100vw - 18px)/1.18),max(180px,calc((100dvh - 330px)/1.18)),440px);padding:4px 6px}
    #friend-room .battle-layout{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-areas:'left right' 'field field' 'magic magic' 'bag bag' 'target target';grid-template-rows:repeat(5,min-content);gap:3px}
    #friend-room .fighter{max-width:none;border-width:10px;border-image-width:10px;padding:2px;display:grid;grid-template-columns:42px minmax(0,1fr);gap:2px 3px}
    #friend-room .fighter .portrait{grid-row:1/3;height:47px;max-height:47px}
    #friend-room .fighter .name{font-size:12px}
    #friend-room .fighter .hpbar{height:17px;min-height:17px}
    #friend-room .fighter .counter{font-size:10px;padding:1px}
    #friend-room .fighter .counter img{width:12px;height:12px}
    #friend-room .fighter .statline{display:none;grid-column:1/-1}
    #friend-room .fighter[data-stats=true] .statline{display:grid}
    #friend-room .stats-toggle{display:block;grid-column:1/-1;font-size:10px;line-height:1.1;padding:2px;margin:0;min-height:18px}
    #friend-room .magic,#friend-room .item-bag{max-width:none;border-width:5px;border-image-width:5px;padding:2px}
    #friend-room .magic{grid-template-columns:repeat(6,minmax(0,1fr));gap:2px}
    #friend-room .magic button{height:44px;font-size:9px;padding:2px;max-width:none}
    #friend-room .magic button img{height:26px;width:26px}
    #friend-room .magic button .slot-cost{font-size:9px;bottom:2px;right:2px}
    #friend-room .item-bag{font-size:11px;max-height:100px}
    #friend-room .battle-footer button{font-size:11px;min-height:27px;padding:3px 7px}
  }
  @media(max-height:540px) and (orientation:landscape){
    #friend-room[data-battle=true]{--field:min(37vw,max(120px,calc((100dvh - 80px)/1.18)));padding:3px 7px}
    #friend-room .battle-layout{grid-template-columns:minmax(0,1fr) var(--framed) minmax(0,1fr);grid-template-areas:'left field right' 'magic field bag' 'target target target'}
    #friend-room .fighter{border-width:8px;border-image-width:8px;padding:2px}
    #friend-room .fighter .portrait{height:56px}
    #friend-room .fighter .statline{display:none}
    #friend-room .fighter[data-stats=true] .statline{display:grid}
    #friend-room .stats-toggle{display:block;font-size:10px;padding:2px}
    #friend-room .magic button{height:38px;font-size:9px}
    #friend-room .magic button img{height:21px;width:21px}
  }

  /* Player perspective affects layout only: server seats and board indices never change. */
  #friend-room .fighter[data-own=true]{grid-area:left}
  #friend-room .fighter[data-own=false]{grid-area:right}
  #friend-room .fighter[data-active=true]{filter:drop-shadow(0 0 8px #ffd27c99)}
  #friend-room .magic button{height:62px;padding:3px 3px 4px}
  #friend-room .magic button img{width:27px;height:27px}
  #friend-room .magic button .slot-name{display:block;white-space:normal;overflow:visible;overflow-wrap:normal;text-overflow:clip;line-height:1.08;font-size:10px}
  #friend-room .magic button .slot-cost{position:absolute;top:2px;right:3px;bottom:auto;font-size:9px;line-height:1.15}
  #friend-room .grid[data-playing=true] button{overflow:visible}
  #friend-room .grid[data-playing=true] img{filter:drop-shadow(0 2px 3px #0008)}
  #friend-room .grid[data-playing=true] button:has(img){z-index:2}
  #friend-room .turn-clock-meta:empty{display:none}
  @media(max-width:700px) and (orientation:portrait){
    #friend-room .magic{grid-template-columns:repeat(3,minmax(0,1fr))}
    #friend-room .magic button{height:49px;flex-direction:row;gap:4px;padding:3px 12px 3px 3px}
    #friend-room .magic button .slot-name{font-size:10px;text-align:center}
    #friend-room .magic button img{width:23px;height:23px}
    #friend-room .magic button .slot-cost{font-size:9px;right:3px;top:2px;bottom:auto}
  }
  @media(max-height:540px) and (orientation:landscape){
    #friend-room .magic button{height:44px}
    #friend-room .magic button img{width:19px;height:19px}
    #friend-room .magic button .slot-name{font-size:9px}
  }
  </style><h2>Дружеская арена</h2><p role="status">Проверяем вход…</p>
  <section hidden><label>Народ<select aria-label="Народ"><option value="human">Люди</option><option value="dwarf">Гномы</option><option value="elf">Эльфы</option><option value="lizard">Ящеры</option></select></label><button data-action="search">Найти соперника</button><button data-action="create">Создать приглашение</button>
  <label>Есть код друга?<input maxlength="36" autocomplete="off" placeholder="Вставьте код"></label>
  <button data-action="accept">Присоединиться</button></section>
  <section hidden><input readonly aria-label="Код приглашения"><button data-action="copy">Скопировать код</button>
  <button class="secondary" data-action="cancel">Отменить приглашение</button></section>
  <section hidden class="search-panel"><p>Поиск живого соперника</p><button class="secondary" data-action="cancel-search">Отменить поиск</button></section>
  <div class="turn-timer turn-clock" hidden></div><div class="turn-clock-meta" hidden></div><div class="battle-layout" hidden><div class="fighter" data-seat="0"></div><div class="field-frame"><div class="grid"></div></div><div class="fighter" data-seat="1"></div><div class="magic"></div><div class="item-bag" aria-label="Расходники"></div><div class="tactical-targets" hidden><button data-action="seal">Отметить руны</button><button data-action="cw">↻ 90°</button><button data-action="ccw">↺ 90°</button></div><button class="secondary" data-action="cancel-aim" hidden>Отменить выбор цели</button></div><div class="result-panel" hidden><strong class="result-title"></strong><p class="rematch-status"></p><button data-action="rematch">Предложить реванш</button><button class="secondary" data-action="decline">Отказаться от реванша</button></div><div class="battle-footer"><button class="secondary" hidden data-action="surrender">Сдаться</button><button hidden data-action="leave">В главное меню</button><button class="secondary" data-action="sound">Звук</button><button class="secondary" data-action="fullscreen">Полный экран</button><button class="secondary" data-action="close">Закрыть</button></div>`;
  if(native){
    // The original HM main is extracted at package time. No original game.js,
    // Profile, AI or local combat listeners are loaded in this document.
    const old=box.querySelector('.battle-layout'),main=document.getElementById('psr-native-template').content.firstElementChild.cloneNode(true);
    main.classList.add('battle-layout');main.hidden=true;main.querySelector('h1').textContent='Первый среди равных';
    const legacyStyle=box.querySelector('style');legacyStyle.textContent=legacyStyle.textContent.replaceAll('#friend-room','#friend-room:not([data-native=true])');
    const base=document.createElement('style');base.textContent=`
      #friend-room[data-native=true]{position:fixed;inset:0;margin:0;border:0;border-radius:0;padding:0;max-width:none;max-height:none;width:100vw;height:100dvh;background:transparent;color:var(--text);overflow:auto;box-shadow:none}
      #friend-room[data-native=true]::backdrop{background:transparent}
      #friend-room[data-native=true]>h2{display:none}
      #friend-room[data-native=true] [hidden]{display:none!important}
      #friend-room[data-native=true] .game{margin:0 auto}
      /* Same board skin as Art.applyBoard() in HM, with explicit square sizing
         because the local engine's height fitter is not running. */
      #friend-room[data-native=true] #board{width:var(--board);height:var(--board);aspect-ratio:1;box-sizing:border-box;background-image:url('/art/gems/board.webp');background-size:cover;background-position:center}
      #friend-room[data-native=true] #board .cell-bg i{background:rgba(10,11,14,.34);border-color:rgba(230,220,200,.10);opacity:1}
      #friend-room[data-native=true] .grid{display:block;position:absolute;inset:0;width:auto;height:auto;min-width:0;min-height:0;margin:0;padding:0;touch-action:none;z-index:2}
      #friend-room[data-native=true] .fighter .counter svg{width:16px;height:16px;flex:none}
      #friend-room[data-native=true] .fighter .tactical-effects{grid-area:bd}
      #friend-room[data-native=true] .fighter .delta{position:absolute;left:50%;top:36%;transform:translateX(-50%);pointer-events:none;font-weight:700;text-shadow:0 1px 3px #000}
      #friend-room[data-native=true] .fighter .stats-toggle{display:none!important}
      #friend-room[data-native=true] .turn-clock-meta{display:none}
      #friend-room[data-native=true] .bagbar button.bagitem span{display:none}
      #friend-room[data-native=true] .bagbar button.bagitem b{pointer-events:none}
      #friend-room[data-native=true] .bar .btns .battle-footer [data-action=close]{display:none}
      #friend-room[data-native=true] .fighter.left .hpbar::after{display:none}
      #friend-room[data-native=true] .fighter .avatar>img{object-fit:cover}
      #friend-room[data-native=true] .grid .tile .gem svg{width:100%;height:100%;display:block;pointer-events:none}
      #friend-room[data-native=true] .grid .tile{padding:0;margin:0;border:0;border-radius:0;background:transparent;box-shadow:none;overflow:visible;outline-offset:-3px}
      #friend-room[data-native=true] .grid .tile:disabled{cursor:default;opacity:1}
      #friend-room[data-native=true] .grid .tile[aria-pressed=true] .gem{transform:scale(1.12);filter:brightness(1.25)}
      #friend-room[data-native=true] .grid .gem{display:block;position:relative}
      #friend-room[data-native=true] .grid .gem img{width:100%;height:100%;display:block;object-fit:contain;pointer-events:none}
      #friend-room[data-native=true] .grid .rune-mark{position:absolute;top:0;left:0;z-index:3;color:#ffe1a1;font-size:clamp(12px,2vmin,20px);text-shadow:0 1px 3px black;pointer-events:none}
      #friend-room[data-native=true] .grid .rune-mark[data-owner=right]{color:#d9b2ff}
      #friend-room[data-native=true] .grid .rune-mark{display:block;width:30%;height:30%;min-width:12px;min-height:12px}
  #friend-room[data-native=true] .grid .rune-mark::before{content:'';display:block;width:100%;height:100%;background:currentColor;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%3E%3Cg%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%222.3%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M22%204C7%206%204%2014%207%2022L12%2028M19%208l-7%208%205%206%207-5-5-6-7%205M22%204l4%204-5%202%22%2F%3E%3C%2Fg%3E%3Ccircle%20cx%3D%2225%22%20cy%3D%2222%22%20r%3D%221.6%22%20fill%3D%22white%22%2F%3E%3Ccircle%20cx%3D%2222%22%20cy%3D%2227%22%20r%3D%221.2%22%20fill%3D%22white%22%2F%3E%3C%2Fsvg%3E") center/contain no-repeat}
      #friend-room[data-native=true] .fighter .stats-toggle{display:none}
      #friend-room[data-native=true] .fighter .delta{color:#ff9c8c}
      #friend-room[data-native=true] .fighter .delta[data-heal=true]{color:#80e6ac}
      #friend-room[data-native=true] .fighter .delta:empty,#friend-room[data-native=true] .fighter .tactical-effects:empty{display:none}
      #friend-room[data-native=true] .spellbar .slot-name{display:none}
      #friend-room[data-native=true] .spellbar .slot-cost{position:absolute;right:2px;bottom:2px;font-size:10px;color:#ffebad;text-shadow:0 1px 2px #000}
      #friend-room[data-native=true] .spellbar button[aria-pressed=true]{outline:2px solid #f7d287}
      #friend-room[data-native=true] .tactical-targets,#friend-room[data-native=true] [data-action=cancel-aim]{position:fixed;z-index:30;bottom:8px;left:50%;transform:translateX(-50%);background:#2b1e14;border:1px solid #a98754;padding:5px;border-radius:6px}
      #friend-room[data-native=true] .tactical-targets{display:flex;gap:5px;bottom:48px}
      #friend-room[data-native=true] .battle-footer{display:contents}
      #friend-room[data-native=true] .result-panel{position:fixed;z-index:40;top:50%;left:50%;transform:translate(-50%,-50%);max-width:90vw;width:360px;padding:20px;background:#2a2116;border:2px solid #b69255;border-radius:8px;text-align:center}
      #friend-room[data-native=true] .result-panel button{margin:4px}
      #friend-room[data-native=true] .enemy-col .ec-tile img{width:75%;height:75%;object-fit:contain}
      #friend-room[data-native=true] .bar .btns{display:flex;flex-wrap:wrap;justify-content:center}
      #friend-room[data-native=true] .bagbar .bagitem[data-state=empty]{opacity:.6}
      body.psr-native-network.phone.mode-battle{--dock-actions:32px}
      body.psr-native-network.phone.mode-battle #friend-room[data-native=true] .bar{display:flex!important;min-height:28px;margin:0}
      body.psr-native-network.phone.mode-battle #friend-room[data-native=true] .bar .btns button{min-height:28px;padding:3px 5px;font-size:10px}
      @media(orientation:portrait){body.psr-native-network.phone.mode-battle #friend-room[data-native=true] .bar{position:fixed;left:6px;top:max(2px,env(safe-area-inset-top,0px));bottom:auto;width:auto;height:auto;z-index:40}body.psr-native-network.phone.mode-battle #friend-room[data-native=true] .bar #dock-menu{display:block;width:44px;height:36px}body.psr-native-network.phone.mode-battle:not(.dock-open) #friend-room[data-native=true] .bar .btns{display:none!important}body.psr-native-network.phone.mode-battle.dock-open #friend-room[data-native=true] .bar .btns{display:grid!important;position:absolute;top:40px;left:0;width:min(300px,calc(100vw - 12px));height:auto;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:40px;padding:5px;background:#18100af5;z-index:41}}
      body.psr-native-network.phone.mode-battle #friend-room[data-native=true] .fighter .stats-toggle{display:none}
    `;box.append(base);
    const board=main.querySelector('#board');board.classList.add('field-frame');
    const bg=document.createElement('div');bg.className='cell-bg';for(let i=0;i<36;i++)bg.append(document.createElement('i'));board.append(bg);
    const glow=document.createElement('div');glow.className='turn-glow';for(let i=0;i<=6;i++)for(const axis of ['h','v']){const seam=document.createElement('i');seam.className='seam seam-'+axis;seam.style[axis==='h'?'top':'left']=(i*100/6)+'%';const light=document.createElement('b');light.style.animationDelay=(i*.22+(axis==='v'?.5:0))+'s';seam.append(light);glow.append(seam);}board.append(glow);
    board.append(old.querySelector('.grid'));
    for(const seat of [0,1])main.querySelector(seat===0?'#fighter-left':'#fighter-right').dataset.seat=String(seat);
    // Keep the original native spellbar and bagbar, with network-owned controls.
    main.querySelector('#spellbar').classList.add('magic');
    main.querySelector('#bagbar').classList.add('item-bag');
    main.querySelector('#status').remove();
    const timerNode=box.querySelector('.turn-clock');timerNode.id='turn-timer';main.querySelector('#turn-timer').replaceWith(timerNode);
    main.querySelector('.menu').hidden=true;main.querySelector('.log-wrap').hidden=true;
    const dockMenu=main.querySelector('#dock-menu');dockMenu.dataset.action='dock-toggle';dockMenu.setAttribute('aria-expanded','false');main.querySelector('.bar').replaceChildren(dockMenu);const buttons=document.createElement('span');buttons.className='btns';main.querySelector('.bar').append(buttons);
    main.querySelector('.center').append(old.querySelector('.tactical-targets'),old.querySelector('[data-action=cancel-aim]'));
    old.replaceWith(main);
    const b=document.body;b.classList.add('psr-native-network','ui-columns','ui-modern','bt-gold');
    const art={'bt3-board':'battle3-board-full','bt3-card':'battle3-card-frame','bt3-panel':'battle3-panel','bt3-slot-magic':'battle3-slot-magic','bt3-slot-item':'battle3-slot-item','bt3-turn':'battle3-turn-plate','bt3-crest':'battle3-turn-crest','battle-bg':'bg-battle'};
    for(const [k,v] of Object.entries(art))b.style.setProperty('--'+k,"url('/art/ui/"+v+".webp')");
    const resize=()=>b.classList.toggle('phone',innerWidth<=700||innerHeight<=540&&innerWidth<=1100);resize();window.addEventListener('resize',resize);
  }
  const [idle,waiting,searching]=box.querySelectorAll('section'),[input,code]=box.querySelectorAll('input');
  const note=box.querySelector('p'),leave=box.querySelector('[data-action=leave]');
  const grid=box.querySelector('.grid'),battle=box.querySelector('.battle-layout');
  function nativeMode(on){if(!native||box.dataset.native===String(on))return;box.dataset.native=String(on);document.body.classList.remove('dock-open');battle.querySelector('#dock-menu')?.setAttribute('aria-expanded','false');document.body.classList.toggle('mode-battle',on);document.body.classList.toggle('mode-map',!on);if(on){note.id='status';note.className='status';battle.querySelector('.center').prepend(note);battle.querySelector('.bar .btns').append(box.querySelector('.battle-footer'));}else{note.removeAttribute('id');note.className='';box.insertBefore(note,idle);box.append(box.querySelector('.battle-footer'));}}
  const surrender=box.querySelector('[data-action=surrender]'),resultPanel=box.querySelector('.result-panel'),rematch=box.querySelector('[data-action=rematch]'),decline=box.querySelector('[data-action=decline]');
  const colors=['sapphire','ruby','emerald','onyx'],names=['Сапфир','Рубин','Изумруд','Обсидиан'];
  const img=(path,alt='')=>Object.assign(document.createElement('img'),{src:(window.PSRNetworkOriginalArt?'/art/':'/arena-art/')+path,alt});
  const originalIcon=(path,cls='',inset=0)=>{const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),image=document.createElementNS(ns,'image');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');if(cls)svg.setAttribute('class',cls);else svg.setAttribute('preserveAspectRatio','xMidYMid slice');image.setAttribute('href','/art/'+path);image.setAttribute('x',String(inset));image.setAttribute('y',String(inset));image.setAttribute('width',String(100-2*inset));image.setAttribute('height',String(100-2*inset));image.setAttribute('preserveAspectRatio','xMidYMid meet');svg.append(image);return svg;};
  const gemIcon=(type,alt='')=>native?originalIcon('gems/'+type+'.webp'):img('gems/'+type+'.webp',alt);
  const elem=(tag,cls,txt)=>{const n=document.createElement(tag);n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
  const magic=box.querySelector('.magic'),cancelAim=box.querySelector('[data-action=cancel-aim]'),faction=box.querySelector('select');
  const spellNames={lightning:'Шаровая молния',strike:'Удар',heal:'Целебный дождь',fire:'Огненный крест',square:'Захват',transmute:'Превращение',pierce:'Выпад',temper:'Закалка',chaos:'Хаос',tide:'Прилив',mirror:'Зеркало',sacrifice:'Жертва',fury:'Кулак ярости'};
  const abilities={human:['banner','Боевой стяг'],dwarf:['hammer','Рунный молот'],elf:['growth','Дикий рост'],lizard:['venom','Ядовитый укус']};
  const aimed=new Set(['fire','square','transmute','pierce','temper','chaos']);
  const bag=box.querySelector('.item-bag');
  const itemNames={block:'Блок',ricochet:'Рикошет',stones:'Камни',storm:'Гроза',venom:'Отрава',cunning:'Хитрость',scrollvenom:'Свиток отравы',scroll:'Свиток спешки',health:'Жизнь',leech:'Регенерация',scrollregen:'Свиток регенерации',swap:'Превращение',power:'Сила',fury:'Ярость',defense:'Броня',stoneskin:'Каменная кожа'};
  const tacticalCatalog={"human":{"id":"vow","name":"Клятва возмездия","en":"Vow of Retribution","desc":"Поглощает часть урона от обычных ударов после защиты. Следующий обычный удар героя возвращает накопленный урон с усилением. Яд и прямой урон не накапливаются.","enDesc":"Absorbs part of the damage from ordinary attacks after mitigation. The hero's next ordinary attack returns the stored damage with a bonus. Poison and direct damage are not stored."},"dwarf":{"id":"resonance","name":"Резонанс рун","en":"Rune Resonance","desc":"Отмечает один или два существующих обсидиана. Руны перемещаются вместе с камнями. Соберите отмеченные камни, чтобы нанести дополнительный урон; два в одном каскадном шаге дают резонанс. Соперник может обезвредить руны.","enDesc":"Marks one or two existing obsidian gems. Runes move with their gems. Collect marked gems for bonus damage; collecting both in the same cascade step creates resonance. Your opponent can defuse them."},"elf":{"id":"wind","name":"Лесной ветер","en":"Forest Wind","desc":"Поворачивает выбранный квадрат 2×2 на 90° в любую сторону. Длинная комбинация может дать одно дополнительное действие. Применяется один раз до передачи хода сопернику; не приносит эликсиров и свитков.","enDesc":"Rotates a selected 2×2 square by 90° in either direction. A long match can grant one extra action. Usable once before the opponent's turn; grants no potions or scrolls."},"lizard":{"id":"venom","name":"Ядовитый укус","en":"Venomous Bite","desc":"Отравляет противника: в начале его хода яд наносит урон. До трёх независимых слоёв, каждый действует три хода. Урон растёт с уровнем и Силой.","enDesc":"Poisons the opponent, dealing damage at the start of their turn. Up to three independent layers, each lasting three turns. Damage scales with level and power."}};
  const tacticalNames=Object.fromEntries(Object.entries(tacticalCatalog).map(([f,a])=>[f,a.name]));
  const abilityAsset=(f,t)=>'ability-'+(t?tacticalCatalog[f].id:abilities[f][0]);
  const spellAsset=key=>'spells/'+key+'.webp';
  if(native){const details=document.createElement('details');details.style.cssText='text-align:left;margin:10px 0';const summary=document.createElement('summary');summary.textContent='Новые умения народов';details.append(summary);for(const [f,a] of Object.entries(tacticalCatalog)){const row=document.createElement('p');row.style.cssText='display:flex;gap:8px;align-items:center;font-size:13px';const icon=img(spellAsset(abilityAsset(f,true)));icon.style.cssText='width:44px;height:44px;flex:none';const text=document.createElement('span');text.textContent=a.name+': '+a.desc;row.append(icon,text);details.append(row);}idle.append(details);}
  const targetBar=box.querySelector('.tactical-targets');
  let previous,aim,pending=null;
  const tactical=data=>data?.protocol===2;
  function targetUI(){
    const kind=aim?.target;targetBar.hidden=!kind;
    for(const b of targetBar.querySelectorAll('button')){b.hidden=kind==='runes'?b.dataset.action!=='seal':b.dataset.action==='seal';b.disabled=kind==='runes'?!aim?.cells?.length:aim?.cell===undefined;}
    for(const [i,n] of [...grid.children].entries())n.setAttribute('aria-pressed',String(kind==='runes'?aim.cells.includes(i):kind==='wind'&&aim.cell!==undefined&&[aim.cell,aim.cell+1,aim.cell+6,aim.cell+7].includes(i)));
  }
  function clearAim(){aim=undefined;selected=undefined;cancelAim.hidden=true;targetBar.hidden=true;for(const n of [...grid.children,...magic.children])n.setAttribute('aria-pressed','false');}
  function actions(data,active){
    magic.replaceChildren();bag.replaceChildren();if(!native)bag.append(elem('strong','','Расходники:'));clearAim();
    const stock=data.options?.items||[];
    if(!stock.length&&!native)bag.append(elem('span','','Пусто — соберите 5 камней в ряд'));
    for(const item of stock){const [kind,tier]=item.key.split(':');if(!itemNames[kind])continue;const b=elem('button','');b.type='button';b.dataset.item=item.key;b.disabled=!active||!item.ready;if(native)b.className='bagitem';
      const icons={block:'elx-block',ricochet:'elx-ricochet',stones:'elx-stones',venom:'elx-venom',cunning:'elx-cunning',health:'elx-health',leech:'elx-leech',swap:'elx-swap',power:'elx-power',fury:'elx-fury',defense:'elx-defense',scroll:'scroll',scrollregen:'scrollregen',scrollvenom:'scrollvenom'};
      if(icons[kind]&&(window.PSRNetworkOriginalArt||['health','power','stones'].includes(kind))){const icon=native?originalIcon('items/'+icons[kind]+'.webp','item-icon',4):img('items/'+icons[kind]+'.webp');b.append(icon);}
      if(native){b.title=itemNames[kind]+' '+tier+' · '+item.count;b.setAttribute('aria-label',b.title);b.dataset.state=item.ready?'ready':'wait';b.append(elem('b','',String(item.count)));}else b.append(elem('span','',itemNames[kind]+' '+tier+' · '+item.count));b.onclick=()=>{if(!busy){clearAim();run('item',{key:item.key,revision});}};bag.append(b);
    }
    if(native){for(let i=stock.length;i<10;i++){const empty=elem('button','bagitem');empty.type='button';empty.disabled=true;empty.dataset.state='empty';empty.title='Свободное место в ранце';bag.append(empty);}}
    for(const e of data.options?.effects||[])if(!native)bag.append(elem('span','',itemNames[e.kind]+' · '+e.left+' х.'));

    const card=(key,label,ready,fn)=>{const b=elem('button','');b.type='button';b.dataset.spell=key;if(native){b.className='magic '+(key.startsWith('ability-')?'fac':key);b.classList.toggle('ready',!!ready&&active);b.dataset.kind=key;}b.title=label;b.setAttribute('aria-label',label);if(key==='tide')b.title="Преобразует камни одного цвета в другой, кроме обсидиана. Преобразованные камни участвуют в комбинациях, но не пополняют запас маны. Каскады заклинания не приносят эликсиров и свитков.";b.disabled=!active||!ready;const parts=label.split(' · ');const icon=native?originalIcon(spellAsset(key),'magic-icon',4):img(spellAsset(key));b.append(icon,elem('span','slot-name',parts[0]));if(parts[1])b.append(elem('span','slot-cost',parts[1]));b.onclick=()=>{if(busy)return;clearAim();fn(b)};magic.append(b);return b;};
    const choose=(b,value,hint)=>{aim=value;b.setAttribute('aria-pressed','true');cancelAim.hidden=false;note.textContent=hint;};
    for(const s of data.options?.spells||[]){if(!spellNames[s.spell])continue;card(s.spell,spellNames[s.spell]+' · '+s.cost,s.ready,b=>{
      if(s.spell==='tide')choose(b,{kind:'cast',spell:s.spell,from:null},'Прилив: выберите исходный цвет');
      else if(aimed.has(s.spell))choose(b,{kind:'cast',spell:s.spell},'Выберите цель на поле');
      else run('cast',{spell:s.spell,revision});
    });}
    const f=data.fighters?.[data.seat===0?'left':'right'],a=abilities[f?.faction];
    if(a){const button=card(abilityAsset(f.faction,tactical(data)),(tactical(data)?tacticalNames[f.faction]:a[1])+' · '+f.charge+'/'+data.options?.chargeNeed,data.options?.factionReady,b=>{
      if(tactical(data)&&f.faction==='dwarf'){choose(b,{kind:'faction',target:'runes',cells:[]},'Отметьте один или два свободных обсидиана');targetUI();}
      else if(tactical(data)&&f.faction==='elf'){choose(b,{kind:'faction',target:'wind'},'Выберите квадрат 2×2 и направление');targetUI();}
      else if(a[0]==='growth')choose(b,{kind:'faction'},'Выберите камень для Дикого роста');else run('faction',{revision});
    });if(tactical(data))button.title=tacticalCatalog[f.faction].name+': '+tacticalCatalog[f.faction].desc+' Заряд: '+f.charge+'/'+data.options?.chargeNeed+'. Ход не тратит.';}
    if(native&&a){const fac=magic.querySelector('.fac');if(fac)magic.prepend(fac);[...magic.children].forEach((b,i)=>{if(i<10)b.dataset.key=String((i+1)%10);});}
  }
  function fighter(seat,data){
    const side=seat===0?'left':'right',f=data.fighters?.[side],card=box.querySelector('[data-seat="'+seat+'"]');
    card.dataset.own=String(seat===data.seat);
    if(native){card.classList.toggle('left',seat===data.seat);card.classList.toggle('right',seat!==data.seat);card.classList.toggle('active',!data.result&&data.turn===side);card.classList.toggle('dead',data.hp[seat]<=0);}
    card.dataset.active=String(!data.result&&data.turn===side);
    const faction=['human','dwarf','elf','lizard'].includes(f?.faction)?f.faction:'human';
    const portrait=img('heroes/'+faction+'-m-portrait.webp');portrait.className='portrait';const avatar=elem('div','avatar');avatar.append(portrait);
    const title=elem(native?'div':'strong','name');const playerName=(seat===data.seat?'Вы':'Соперник');if(native){title.append(elem('span','fname',playerName),elem('span','hero-lvl','ур. '+(f?.level||1)));}else title.textContent=playerName+(Number.isFinite(f?.level)&&f.level>0?' · ур. '+f.level:'');
    const bar=elem('div','hpbar'),fill=elem('i','');const max=f?.max||data.hp[seat]||1;
    bar.setAttribute('role','meter');bar.setAttribute('aria-label','Здоровье');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(max));bar.setAttribute('aria-valuenow',String(Math.max(0,data.hp[seat])));
    fill.style.width=Math.max(0,Math.min(100,100*data.hp[seat]/max))+'%';bar.append(fill);
    const hp=elem('span','hptext',data.hp[seat]+' / '+max),counts=elem('div','counters');if(native){const trail=elem('b','trail');trail.style.width=fill.style.width;bar.prepend(trail);}bar.append(hp);
    colors.forEach((color,i)=>{if(native&&i===3)return;const n=elem(native?'div':'span','counter');n.dataset.type=color;n.append(gemIcon(color,names[i]),elem('b','',String(f?.counts?.[color]||0)));counts.append(n)});
    const delta=previous&&previous.id===data.id&&data.revision===previous.revision+1&&!suppressEffects?data.hp[seat]-previous.hp[seat]:0;
    const feedback=elem('div','delta',delta?(delta>0?'+':'')+delta+' ОЗ':'');feedback.dataset.heal=String(delta>0);if(delta)feedback.classList.add('changed');
    const statline=elem('div','statline');
    const labels={power:'Сила',defense:'Броня',initiative:'Инициатива',block:'Блок',ricochet:'Рикошет',fury:'Ярость',cunning:'Хитрость',venom:'Яд',leech:'Вампиризм'};
    for(const [key,label] of Object.entries(labels)){const value=f?.stats?.[key];if(!Number.isFinite(value))continue;const stat=elem('span','sc');stat.title=label;stat.append(elem('span','',label),elem('b','',String(Math.round(value*100)/100)));statline.append(stat);}
    const statsButton=elem('button','stats-toggle',card.dataset.stats==='true'?'Скрыть характеристики':'Характеристики');statsButton.type='button';statsButton.setAttribute('aria-expanded',String(card.dataset.stats==='true'));statsButton.onclick=()=>{const show=card.dataset.stats!=='true';card.dataset.stats=String(show);statsButton.setAttribute('aria-expanded',String(show));statsButton.textContent=show?'Скрыть характеристики':'Характеристики';};
    card.replaceChildren(native?avatar:portrait,title,bar,counts,statsButton,statline,feedback);
    if(tactical(data)){const effects=elem('div',native?'badge tactical-effects':'tactical-effects');
      if(f?.vow)effects.append(elem('span','','Клятва: '+(f.vow.phase==='guard'?'защита':'контратака')+' · '+f.vow.bank+' ОЗ · '+f.vow.turns+' х.'));
      for(const l of f?.poison?.layers||[])effects.append(elem('span','','Яд: '+l.dmg+' ОЗ · '+l.turns+' х.'));
      if(f?.haste)effects.append(elem('span','','Бонусное действие'));
      if(f?.ward>0)effects.append(elem('span','','Защита: '+f.ward));
      if(f?.magic)effects.append(elem('span','','Шаровая молния'));
      for(const [key,e] of Object.entries(f?.elixirs||{}))if(itemNames[key]&&e.left>0)effects.append(elem('span','',itemNames[key]+' · '+e.left+' х.'));
      if(native)for(const e of effects.children)e.className='st-chip';card.append(effects);if(native&&seat!==data.seat){const col=battle.querySelector('#enemy-col');col.replaceChildren();const group=elem('div','ec-group');const badge=elem('div','ec-tile ability');badge.title=tacticalCatalog[faction].name+': '+tacticalCatalog[faction].desc+' Заряд: '+f.charge+'/'+data.options?.chargeNeed;const art=img(spellAsset(abilityAsset(faction,true)));art.className='ec-art';badge.append(art,elem('b','',String(f.charge)));group.append(badge);for(const e of effects.children){const tile=elem('div','ec-tile buff');tile.title=e.textContent;tile.append(elem('i','ec-letter',e.textContent[0]));group.append(tile);}col.append(group);}
    }
  }
  let retries=0,timer,busy=false,id,last,revision,selected;
  const clock=box.querySelector('.turn-clock'),clockMeta=box.querySelector('.turn-clock-meta');
  let clockEnd=null,clockSide='',clockSkips='';
  function paintClock(){
    if(clockEnd===null){clock.hidden=clockMeta.hidden=true;return;}
    const seconds=Math.max(0,Math.ceil((clockEnd-performance.now())/1000));
    // The VPS bundle imports the exact renderer from original js/game.js.
    // Standalone automated browser fixture has no original game scripts.
    if(typeof window.PSRRenderNetworkTurnTimer==='function')window.PSRRenderNetworkTurnTimer(clock,seconds);
    else {
      clock.hidden=false;clock.setAttribute('role','timer');clock.setAttribute('aria-label','Ход истекает через '+seconds+' с');
      const lead=elem('span','tt-lead','Ход истекает через '),n=elem('b','tt-n',seconds+' с');
      lead.setAttribute('aria-hidden','true');n.setAttribute('aria-hidden','true');clock.replaceChildren(lead,n);
      clock.classList.toggle('low',seconds<=10);
    }
    clockMeta.textContent=(clockSkips?clockSkips.replace(/^ · /,''):'')+(seconds===0?' · обновляем…':'');clockMeta.hidden=!clockMeta.textContent;
  }
  function syncClock(data,receivedAt=performance.now()){
    clockEnd=!data.result&&Number.isFinite(data.deadlineMs)&&Number.isFinite(data.serverNowMs)?receivedAt+Math.max(0,data.deadlineMs-data.serverNowMs):null;
    clockSide=data.turn===(data.seat===0?'left':'right')?'Ваш ход':'Ход соперника';
    const n=data.streaks?.[data.seat===0?'left':'right']?.skips;
    clockSkips=Number.isInteger(n)&&n>0?' · пропуски: '+n+'/3':'';
    paintClock();
  }
  const clockInterval=setInterval(paintClock,250);
  function sound(kind,...args){try{if(typeof Sound!=='undefined'&&typeof Sound[kind]==='function')Sound[kind](...args);}catch{}}
  let suppressEffects=false;
  function draw(data,receivedAt){
    syncClock(data,receivedAt);
    const mine=data.seat===0?'left':'right',active=!data.result&&mine===data.turn;
    const outcome=data.result?(data.result.winner===mine?'Победа!':data.result.winner===('left'===mine?'right':'left')?'Поражение':'Ничья'):active?'Ваш ход':'Ход соперника';
    note.textContent='Ваше место — '+(data.seat+1)+' · '+outcome;
    resultPanel.hidden=!data.result;surrender.hidden=!!data.result;leave.hidden=!data.result;
    if(data.result){
      resultPanel.querySelector('.result-title').textContent=outcome+(data.result.reason==='surrender'?' · сдача':data.result.reason==='timeout-limit'?' · время истекло':'');
      const vote=data.rematch||{},closed=vote.mine==='declined'||vote.other==='declined';
      rematch.disabled=closed||vote.mine==='accepted';decline.disabled=closed;
      rematch.textContent=vote.other==='accepted'?'Принять реванш':'Предложить реванш';
      resultPanel.querySelector('.rematch-status').textContent=closed?'Реванш отклонён':vote.mine==='accepted'?'Ожидаем ответа соперника':vote.other==='accepted'?'Соперник предлагает реванш':'Можно сыграть ещё раз';
    }
    if(id===data.id&&revision===data.revision){if(aim)note.textContent=aim.target==='runes'?'Отметьте один или два свободных обсидиана':aim.target==='wind'?'Выберите квадрат 2×2 и направление':aim.spell==='tide'?(aim.from===null?'Прилив: выберите исходный цвет':'Прилив: выберите другой цвет'):'Выберите цель на поле';return;}
    if(!suppressEffects&&previous?.id===data.id&&data.revision===previous.revision+1){
      if(data.result&&!previous.result){if(data.result.winner===mine)sound('win');else if(data.result.winner)sound('lose');}
      else{const loss=previous.hp.reduce((n,v,i)=>n+Math.max(0,v-data.hp[i]),0),gain=data.hp.some((v,i)=>v>previous.hp[i]);if(loss)sound('hit',loss);else if(gain)sound('heal');else if(data.board.some((v,i)=>v!==previous.board[i]))sound('swap');}
    }
    fighter(0,data);fighter(1,data);
    selected=undefined;
    revision=data.revision;
    grid.dataset.revision=revision;grid.dataset.inactive=String(!active);if(native)grid.parentElement.classList.toggle('enemy-turn',!active);
    grid.replaceChildren(...data.board.map((type,i)=>{
      const cell=document.createElement('button');cell.type='button';cell.dataset.index=String(i);if(native){cell.className='tile';cell.style.transform='translate('+((i%6)*100)+'%,'+(Math.floor(i/6)*100)+'%)';const corner={0:'tl',5:'tr',30:'bl',35:'br'}[i];if(corner)cell.classList.add('corner-'+corner);}
      cell.dataset.type=type===null?'':String(type);
      const value=data.values?.[i]||1;
      if(Number.isInteger(type)&&type>=0&&type<4){const gem=gemIcon(colors[type]),wrap=native?elem('div','gem'):cell;wrap.append(gem);if(value>1)wrap.append(elem('span',native?'value mult x'+value:'value','×'+value));if(native)cell.append(wrap);}
      else if(type===-1)cell.dataset.empty='true';else{cell.dataset.hidden='true';cell.append(elem('span','veil-mark','Туман'));}
      if(!suppressEffects&&previous&&previous.id===data.id&&data.revision===previous.revision+1&&(previous.board[i]!==type||previous.values?.[i]!==data.values?.[i])){cell.classList.add('changed');if(type===-1)cell.classList.add('cleared');}
      const rune=tactical(data)&&data.runes?.[i];if(rune){const mark=elem('span','rune-mark');mark.dataset.owner=rune.owner;mark.title='Руна · '+rune.turns+' х.';cell.append(mark);}
      cell.disabled=!active||type===null;
      cell.setAttribute('aria-label',(names[type]?names[type]+' ×'+value:type===-1?'Пустая клетка':'Клетка скрыта')+', клетка '+(i+1));
      cell.onclick=()=>{
        if(busy||performance.now()<suppressClickUntil)return;
        if(aim){
          if(aim.target==='runes'){if(type!==3||data.runes?.[i])return;const at=aim.cells.indexOf(i);if(at>=0)aim.cells.splice(at,1);else if(aim.cells.length<2)aim.cells.push(i);targetUI();return;}
          if(aim.target==='wind'){if(i>=30||i%6===5||[i,i+1,i+6,i+7].some(k=>!Number.isInteger(data.board[k])||data.board[k]<0||data.board[k]>3))return;aim.cell=i;targetUI();return;}
          if(aim.spell==='tide'){
            if(![0,1,2].includes(type))return;
            if(aim.from===null){aim.from=type;note.textContent='Прилив: выберите другой цвет';return;}
            if(type===aim.from)return;
            const from=aim.from;clearAim();return run('cast',{spell:'tide',from,to:type,revision});
          }
          const {kind,spell}=aim;clearAim();return run(kind,{spell,cell:i,revision});
        }
        if(selected!==undefined){
          grid.children[selected].setAttribute('aria-pressed','false');
          const a=selected;
          selected=undefined;
          if(a===i)return;
          if(Math.abs(a-i)===6||Math.abs(a-i)===1&&Math.floor(a/6)===Math.floor(i/6))return run('move',{a,b:i,revision});
        }
        selected=i;
        cell.setAttribute('aria-pressed','true');
      };
      return cell;
    }));
    actions(data,active);previous=data;
  }
  // Replay only one consecutive, authenticated server revision. Never calculate a match or mutate local combat state.
  // Cosmetic only: server-confirmed, consecutive revision; never mutate game state.
  const effectStyle=elem('style','');
  effectStyle.textContent=`
    #friend-room .ability-fx{position:fixed;pointer-events:none;z-index:48;box-sizing:border-box;transform-origin:center;display:grid;place-items:center;isolation:isolate}
    #friend-room .ability-fx img{position:absolute;inset:10%;width:80%;height:80%;object-fit:contain;border-radius:50%;opacity:.8;mix-blend-mode:screen}
    #friend-room .ability-fx[data-kind^=vow]{border:3px solid #c0eaff;border-radius:46% 46% 60% 60%;background:radial-gradient(ellipse,#e8f5ff48,#368dd325 55%,transparent 75%);box-shadow:inset 0 0 18px #9be4ff,0 0 24px #68c6ff}
    #friend-room .ability-fx[data-kind=vow-counter]{border-color:#ffe5a0;box-shadow:inset 0 0 22px #fff4bc,0 0 32px #f0b550}
    #friend-room .ability-fx[data-kind^=rune]{border:2px solid #efd08a;border-radius:16%;background:radial-gradient(ellipse,#f5db9f66,#ba79f127 60%,transparent);box-shadow:inset 0 0 18px #ffe8b4,0 0 22px #c696f8}
    #friend-room .ability-fx[data-kind=rune-resonance]{border:3px double #fff1c9;box-shadow:0 0 30px #e4b3ff,inset 0 0 18px #f6d38a}
    #friend-room .ability-fx[data-kind=wind]{border:4px solid transparent;border-top-color:#d9ffce;border-right-color:#65d9a2;border-radius:50%;background:conic-gradient(from 0deg,transparent,#71ef9f4d,transparent,#b5ffe65e,transparent);box-shadow:0 0 16px #69e3a466}
    #friend-room .ability-fx-label{position:relative;z-index:1;color:#fff3cf;font:bold clamp(11px,1.7vw,18px) Georgia;text-shadow:0 2px 4px #000,0 0 5px #000;text-align:center;padding:2px 5px;background:#100d17a0;border-radius:3px}
  `;box.append(effectStyle);
  function playAbilityFx(data){
    const v=data.abilityFx;if(!tactical(data)||!previous||previous.id!==data.id||data.revision!==previous.revision+1||v?.from!==previous.revision||v.to!==data.revision||!Array.isArray(v.fx)||!v.fx.length||v.fx.length>12)return;
    const labels={'vow-arm':'Клятва возмездия','vow-guard':'Поглощение','vow-counter':'Возмездие','rune-seal':'Резонанс рун','rune-hit':'Руна','rune-resonance':'Резонанс','wind':'Лесной ветер'};
    const valid=v.fx.every(e=>Object.hasOwn(labels,e.kind)&&['left','right'].includes(e.side)&&(!['rune-seal','wind'].includes(e.kind)||(Array.isArray(e.cells)&&e.cells.length>0&&e.cells.length<=(e.kind==='wind'?4:2)&&new Set(e.cells).size===e.cells.length&&e.cells.every(i=>Number.isInteger(i)&&i>=0&&i<36)))&&(e.kind!=='wind'||e.cells.length===4&&[-1,1].includes(e.dir)));
    if(!valid||grid.children.length!==36)return;
    grid.dataset.fxRevision=String(data.revision);grid.dataset.fxKinds=v.fx.map(e=>e.kind).join(',');
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    // One overlay per confirmed event/target; cap visual load. No blocking or timer changes.
    for(const e of v.fx.slice(0,6)){
      const owner=e.side==='left'?0:1,enemy=1-owner;
      const rects=e.cells?e.cells.map(i=>grid.children[i].getBoundingClientRect()):[box.querySelector('[data-seat="'+(['rune-hit','rune-resonance','vow-counter'].includes(e.kind)?enemy:owner)+'"]').getBoundingClientRect()];
      const targets=e.kind==='wind'?[{left:Math.min(...rects.map(r=>r.left)),top:Math.min(...rects.map(r=>r.top)),right:Math.max(...rects.map(r=>r.right)),bottom:Math.max(...rects.map(r=>r.bottom))}]:rects;
      for(const r of targets){
        if(r.right-r.left<1||r.bottom-r.top<1)continue;
        const node=elem('div','ability-fx');node.dataset.kind=e.kind;node.setAttribute('aria-hidden','true');Object.assign(node.style,{left:r.left+'px',top:r.top+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'});
        const id=e.kind.startsWith('vow')?'vow':e.kind.startsWith('rune')?'resonance':'wind';
        if(e.kind!=='wind')node.append(img('spells/ability-'+id+'.webp'));
        if(e.kind!=='rune-seal'&&e.kind!=='wind')node.append(elem('span','ability-fx-label',labels[e.kind]+(Number.isSafeInteger(e.amount)?' · '+e.amount:'')));
        box.append(node);const motion=e.kind==='wind'?[{opacity:0,transform:'scale(.8) rotate(0deg)'},{opacity:.95,offset:.22},{opacity:0,transform:'scale(1.12) rotate('+e.dir*180+'deg)'}]:[{opacity:0,transform:'scale(.76)'},{opacity:.95,transform:'scale(1.02)',offset:.25},{opacity:0,transform:'scale(1.12)'}];
        try{node.animate(motion,{duration:e.kind==='wind'?630:850,easing:'ease-out'}).finished.catch(()=>{}).finally(()=>node.remove());}catch{node.remove();}
      }
    }
  }
  async function playVisual(data){
    const v=data.visual;if(!previous||previous.id!==data.id||data.revision!==previous.revision+1||v?.from!==previous.revision||v.to!==data.revision||!Array.isArray(v.frames)||!v.frames.length||v.frames.length>24||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const valid=v.frames.every(f=>Array.isArray(f.typ)&&f.typ.length===36&&Array.isArray(f.val)&&f.val.length===36&&f.typ.every((t,i)=>Number.isInteger(t)&&t>=-1&&t<=3&&(t===-1?f.val[i]===0:[1,3,5].includes(f.val[i])))&&Array.isArray(f.runes)&&f.runes.length===36&&f.runes.every((owner,i)=>owner===null||(f.typ[i]===3&&['left','right'].includes(owner)))&&Array.isArray(f.moves)&&f.moves.length<=36&&f.moves.every(m=>Array.isArray(m)&&m.length===2&&m.every(i=>Number.isInteger(i)&&i>=0&&i<36)));
    if(!valid||grid.children.length!==36)return;
    const duration=Math.max(25,Math.min(155,Math.floor(1400/v.frames.length)));grid.dataset.playing='true';grid.dataset.visualFrom=String(v.from);grid.dataset.visualTo=String(v.to);
    for(const button of grid.children)button.disabled=true;for(const button of magic.querySelectorAll('button'))button.disabled=true;
    try{for(const f of v.frames){if(!box.open)return;const animations=[];const dest=new Map(f.moves.map(([a,b])=>[b,a]));
      for(let i=0;i<36;i++){const cell=grid.children[i],type=f.typ[i],value=f.val[i],old=cell.dataset.type;cell.replaceChildren();cell.dataset.type=String(type);cell.dataset.phase=f.phase;cell.removeAttribute('aria-pressed');if(type<0){cell.dataset.empty='true';if(old!=='-1')animations.push(cell.animate([{backgroundColor:'#ffda7455'},{backgroundColor:'transparent'}],{duration}).finished.catch(()=>{}));continue;}delete cell.dataset.empty;const gem=gemIcon(colors[type]),wrap=native?elem('div','gem'):cell;wrap.append(gem);if(value>1)wrap.append(elem('span',native?'value mult x'+value:'value','×'+value));if(native)cell.append(wrap);if(f.runes[i]){const mark=elem('span','rune-mark');mark.dataset.owner=f.runes[i];cell.append(mark);}if(dest.has(i)){const a=dest.get(i);animations.push(gem.animate([{transform:'translate('+((a%6-i%6)*110)+'%,'+((Math.floor(a/6)-Math.floor(i/6))*110)+'%)'},{transform:'translate(0,0)'}],{duration,easing:'ease-out'}).finished.catch(()=>{}));}else if(f.phase==='refill'||old!==String(type))animations.push(gem.animate([{opacity:.2,transform:'scale(.7)'},{opacity:1,transform:'scale(1)'}],{duration}).finished.catch(()=>{}));}
      if(f.phase==='clear')sound('match');await Promise.race([Promise.all(animations),new Promise(resolve=>setTimeout(resolve,duration+30))]);
    }}finally{delete grid.dataset.playing;grid.dataset.played=String(data.revision);}
  }
  let drag=null,suppressClickUntil=0;
  grid.addEventListener('pointerdown',e=>{const cell=e.target.closest('button[data-index]');if(!cell||cell.disabled||busy||aim||!e.isPrimary||e.button!==0)return;drag={index:Number(cell.dataset.index),x:e.clientX,y:e.clientY,revision,pointer:e.pointerId};});
  grid.addEventListener('pointercancel',()=>{drag=null;});
  grid.addEventListener('pointerup',e=>{const d=drag;drag=null;if(!d||d.pointer!==e.pointerId||d.revision!==revision||busy||aim||grid.dataset.inactive!=='false')return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.max(Math.abs(dx),Math.abs(dy))<grid.clientWidth/6*.32)return;const horizontal=Math.abs(dx)>Math.abs(dy),step=horizontal?(dx>0?1:-1):(dy>0?6:-6),to=d.index+step;if(to<0||to>35||horizontal&&Math.floor(to/6)!==Math.floor(d.index/6)||grid.children[to]?.disabled)return;clearAim();suppressClickUntil=performance.now()+250;e.preventDefault();run('move',{a:d.index,b:to,revision});});
  document.body.append(box);
  box.onclose=()=>{clearTimeout(timer);clearInterval(clockInterval);if(document.fullscreenElement===box)document.exitFullscreen().catch(()=>{});box.remove();if(native)location.assign('/')};
  box.showModal();
  async function run(action,move){
    if(busy||!box.open)return;
    clearTimeout(timer);
    busy=true;
    const mutation=['move','cast','faction','item'].includes(action)&&tactical(previous);
    if(mutation&&!pending)pending={action,move:{...move,requestId:crypto.randomUUID()},id};
    if(action==='status'&&pending){action=pending.action;move=pending.move;}
    else if(mutation)move=pending.move;
    try{
      const r=await fetch('/api/v1/arena',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,id:pending?.id||id,...move,...(['create','accept','search'].includes(action)?{faction:faction.value}:{}),code:action==='accept'?input.value.trim():code.value}),
        signal:AbortSignal.timeout(9000)});
      if(!box.open)return;
      if(r.status<500)pending=null;
      if(['move','cast','faction','item','surrender','leave','rematch','decline','search','cancel-search'].includes(action)&&[409,422].includes(r.status)){
        clearAim();
        note.textContent=r.status===422?(action==='move'?'Выберите обмен, который соберёт линию.':'Действие недоступно: проверьте цель, камни и заряд.'):'Обновляем поле…';
        timer=setTimeout(()=>run('status'),900);
        return;
      }
      if(r.status===409){
        note.textContent='Код недействителен или уже использован. Проверьте, что это приглашение другого игрока.';
        if(last!=='idle')timer=setTimeout(()=>run('status'),1800);
        return;
      }
      if(!r.ok)throw Error(r.status===401?'login':'offline');
      const data=await r.json(),receivedAt=performance.now();
      if(!['waiting','idle','paired','searching'].includes(data.state))throw Error();
      const reconnected=retries>0;retries=0;
      idle.hidden=data.state!=='idle';
      waiting.hidden=data.state!=='waiting';
      searching.hidden=data.state!=='searching';
      box.querySelector('h2').textContent=data.state==='paired'&&data.mode==='search'?'Арена равных':'Дружеская арена';
      leave.hidden=surrender.hidden=resultPanel.hidden=true;
      battle.hidden=data.state!=='paired';
      box.dataset.battle=String(!battle.hidden);nativeMode(!battle.hidden);
      if(battle.hidden){revision=undefined;previous=undefined;clockEnd=null;paintClock();}
      if(data.state==='waiting'){
        code.value=data.code;
        note.textContent='Передайте код другу. Осталось '+data.seconds+' с.';
      }else if(data.state==='searching'){
        note.textContent='Ищем живого соперника… '+data.seconds+' с.';
      }else if(data.state==='paired'){
        if(!reconnected){playAbilityFx(data);await playVisual(data);}if(!box.open)return;suppressEffects=reconnected;try{draw(data,receivedAt);}finally{suppressEffects=false;}
      }else{
        input.value=code.value='';
        note.textContent=last==='paired'?'Комната закрыта.':last==='waiting'?'Приглашение больше не действует.':last==='searching'?'Поиск завершён. Можно начать новый.':'Код действует пять минут.';
      }
      id=data.id;last=data.state;
      if(idle.hidden)timer=setTimeout(()=>run('status'),3000);
    }catch(e){
      clockEnd=null;paintClock();
      battle.hidden=idle.hidden=waiting.hidden=searching.hidden=leave.hidden=surrender.hidden=resultPanel.hidden=true;nativeMode(false);
      if(e.message!=='login'&&box.open&&retries<20){
        note.textContent='Связь прервалась. Проверяем состояние комнаты…';
        // Legacy commands are never replayed. v2 retains the original request ID in memory.
        timer=setTimeout(()=>run('status'),Math.min(10000,1500*2**retries++));
        return;
      }
      note.textContent=e.message==='login'?'Войдите через личный кабинет и откройте арену снова.':'Нет связи с ареной. Откройте её повторно.';
    }finally{busy=false}
  }
  box.onclick=async e=>{
    const action=e.target.closest('[data-action]')?.dataset.action;
    if(!action)return;
    if(action==='dock-toggle'){const open=document.body.classList.toggle('dock-open');e.target.closest('[data-action]').setAttribute('aria-expanded',String(open));return;}
    if(['seal','cw','ccw'].includes(action)){
      if(busy||!aim)return;
      const payload=action==='seal'&&aim.target==='runes'&&aim.cells.length?{cells:[...aim.cells]}:aim.target==='wind'&&aim.cell!==undefined?{cell:aim.cell,dir:action==='cw'?1:-1}:null;
      if(!payload)return;clearAim();return run('faction',{...payload,revision});
    }
    if(grid.dataset.playing==='true'&&action!=='close'&&action!=='sound'&&action!=='fullscreen')return;
    if(action==='cancel-aim'){clearAim();note.textContent='Ваш ход';return;}
    if(action==='sound'){try{if(typeof Sound!=='undefined'){Sound.setMuted(!Sound.muted);e.target.textContent=Sound.muted?'Звук: выкл':'Звук: вкл';}}catch{}return;}
    if(action==='fullscreen'){try{if(document.fullscreenElement)await document.exitFullscreen();else await box.requestFullscreen();}catch{}return;}
    if(action==='close')return box.close();
    if(action==='copy'){
      try{await navigator.clipboard.writeText(code.value);note.textContent='Код скопирован'}
      catch{code.select();note.textContent='Скопируйте выделенный код'}
      return;
    }
    if(action==='accept'&&!input.value.trim()){input.focus();return}
    if(action==='surrender'&&!window.confirm('Сдаться и засчитать поражение?'))return;
    if(['surrender','leave','rematch','decline'].includes(action))return run(action,{revision});
    run(action);
  };
  run('status');
};
