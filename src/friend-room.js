'use strict';
window.openFriendRoom=function(){
  if(document.querySelector('#friend-room'))return;
  const box=document.createElement('dialog');
  box.id='friend-room';
  box.innerHTML=`<style>
  #friend-room{width:min(360px,88vw);box-sizing:border-box;padding:20px;border:1px solid #c7a363;border-radius:16px;background:linear-gradient(155deg,#263044,#111824);color:#fff3d5;box-shadow:0 20px 70px #0009;font:16px/1.4 system-ui;text-align:center}
  #friend-room::backdrop{background:#040713bb}
  #friend-room h2{font: bold 24px Georgia;margin:0 0 14px}
  #friend-room :is(input,button){box-sizing:border-box;width:100%;margin:5px 0;padding:11px;border-radius:9px;border:1px solid #b09057;font:inherit}
  #friend-room input{background:#111621;color:white}
  #friend-room button{background:#e7c88c;color:#231906;cursor:pointer;font-weight:bold}
  #friend-room button.secondary{background:transparent;color:#edd6aa}
  #friend-room [hidden]{display:none}
  #friend-room .grid{display:grid;grid-template-columns:repeat(6,1fr);gap:3px}
  #friend-room .grid button{margin:0;padding:0;aspect-ratio:1;background:#111b2c;font-size:24px;border-color:#46516a}
  #friend-room .grid button[aria-pressed=true]{outline:2px solid gold;background:#42506a}
  </style><h2>Дружеская арена</h2><p role="status">Проверяем вход…</p>
  <section hidden><button data-action="create">Создать приглашение</button>
  <label>Есть код друга?<input maxlength="36" autocomplete="off" placeholder="Вставьте код"></label>
  <button data-action="accept">Присоединиться</button></section>
  <section hidden><input readonly aria-label="Код приглашения"><button data-action="copy">Скопировать код</button>
  <button class="secondary" data-action="cancel">Отменить приглашение</button></section>
  <div class="grid" hidden></div><button hidden data-action="leave">Выйти из комнаты</button>
  <button class="secondary" data-action="close">Закрыть</button>`;
  const [idle,waiting]=box.querySelectorAll('section'),[input,code]=box.querySelectorAll('input');
  const note=box.querySelector('p'),leave=box.querySelector('[data-action=leave]');
  const grid=box.querySelector('.grid');
  let retries=0,timer,busy=false,id,last,revision,selected;
  function draw(data){
    const mine=data.seat===0?'left':'right',active=!data.result&&mine===data.turn;
    const outcome=data.result?(data.result.winner===mine?'Победа!':data.result.winner===('left'===mine?'right':'left')?'Поражение':'Ничья'):active?'Ваш ход':'Ход друга';
    note.textContent='Ваше место — '+(data.seat+1)+' · '+outcome+' · Моё здоровье '+data.hp[data.seat]+' · У друга '+data.hp[1-data.seat];
    if(id===data.id&&revision===data.revision)return;
    selected=undefined;
    revision=data.revision;
    grid.dataset.revision=revision;
    grid.replaceChildren(...data.board.map((type,i)=>{
      const cell=document.createElement('button');
      cell.textContent=['◆','●','▲','✦'][type];
      cell.style.color=['#70caff','#ff7369','#70eaa6','#ffce60'][type];
      cell.disabled=!active;
      cell.setAttribute('aria-label',cell.textContent+' '+(i+1));
      cell.onclick=()=>{
        if(busy)return;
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
  }
  document.body.append(box);
  box.onclose=()=>{clearTimeout(timer);box.remove()};
  box.showModal();
  async function run(action,move){
    if(busy||!box.open)return;
    clearTimeout(timer);
    busy=true;
    try{
      const r=await fetch('/api/v1/arena',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,id,...move,code:action==='accept'?input.value.trim():code.value}),
        signal:AbortSignal.timeout(9000)});
      if(!box.open)return;
      if(action==='move'&&[409,422].includes(r.status)){
        note.textContent=r.status===422?'Выберите обмен, который соберёт линию.':'Обновляем поле…';
        timer=setTimeout(()=>run('status'),900);
        return;
      }
      if(r.status===409){
        note.textContent='Код недействителен или уже использован. Проверьте, что это приглашение другого игрока.';
        if(last!=='idle')timer=setTimeout(()=>run('status'),1800);
        return;
      }
      if(!r.ok)throw Error(r.status===401?'login':'offline');
      const data=await r.json();
      if(!['waiting','idle','paired'].includes(data.state))throw Error();
      retries=0;
      idle.hidden=data.state!=='idle';
      waiting.hidden=data.state!=='waiting';
      leave.hidden=data.state!=='paired';
      grid.hidden=leave.hidden;
      if(grid.hidden)revision=undefined;
      if(data.state==='waiting'){
        code.value=data.code;
        note.textContent='Передайте код другу. Осталось '+data.seconds+' с.';
      }else if(data.state==='paired'){
        draw(data);
      }else{
        input.value=code.value='';
        note.textContent=last==='paired'?'Комната закрыта.':last==='waiting'?'Приглашение больше не действует.':'Код действует пять минут.';
      }
      id=data.id;last=data.state;
      if(idle.hidden)timer=setTimeout(()=>run('status'),3000);
    }catch(e){
      grid.hidden=idle.hidden=waiting.hidden=leave.hidden=true;
      if(e.message!=='login'&&box.open&&retries<20){
        note.textContent='Связь прервалась. Проверяем состояние комнаты…';
        // Never replay a mutation after losing the server response.
        timer=setTimeout(()=>run('status'),Math.min(10000,1500*2**retries++));
        return;
      }
      note.textContent=e.message==='login'?'Войдите через личный кабинет и откройте арену снова.':'Нет связи с ареной. Откройте её повторно.';
    }finally{busy=false}
  }
  box.onclick=async e=>{
    const action=e.target.dataset.action;
    if(!action)return;
    if(action==='close')return box.close();
    if(action==='copy'){
      try{await navigator.clipboard.writeText(code.value);note.textContent='Код скопирован'}
      catch{code.select();note.textContent='Скопируйте выделенный код'}
      return;
    }
    if(action==='accept'&&!input.value.trim()){input.focus();return}
    run(action);
  };
  run('status');
};
