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
  </style><h2>Дружеская арена</h2><p role="status">Проверяем вход…</p>
  <section hidden><button data-action="create">Создать приглашение</button>
  <label>Есть код друга?<input maxlength="36" autocomplete="off" placeholder="Вставьте код"></label>
  <button data-action="accept">Присоединиться</button></section>
  <section hidden><input readonly aria-label="Код приглашения"><button data-action="copy">Скопировать код</button>
  <button class="secondary" data-action="cancel">Отменить приглашение</button></section>
  <button hidden data-action="leave">Выйти из комнаты</button>
  <button class="secondary" data-action="close">Закрыть</button>`;
  const [idle,waiting]=box.querySelectorAll('section'),[input,code]=box.querySelectorAll('input');
  const note=box.querySelector('p'),leave=box.querySelector('[data-action=leave]');
  let timer,busy=false,id,last;
  document.body.append(box);
  box.onclose=()=>{clearTimeout(timer);box.remove()};
  box.showModal();
  async function run(action){
    if(busy||!box.open)return;
    clearTimeout(timer);
    busy=true;
    try{
      const r=await fetch('/api/v1/arena',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,id,code:action==='accept'?input.value.trim():code.value}),
        signal:AbortSignal.timeout(9000)});
      if(!box.open)return;
      if(r.status===409){
        note.textContent='Код недействителен или уже использован. Проверьте, что это приглашение другого игрока.';
        if(last!=='idle')timer=setTimeout(()=>run('status'),1800);
        return;
      }
      if(!r.ok)throw Error(r.status===401?'login':'offline');
      const data=await r.json();
      if(!['waiting','idle','paired'].includes(data.state))throw Error();
      idle.hidden=data.state!=='idle';
      waiting.hidden=data.state!=='waiting';
      leave.hidden=data.state!=='paired';
      id=data.id;
      if(data.state==='waiting'){
        code.value=data.code;
        note.textContent='Передайте код другу. Осталось '+data.seconds+' с.';
      }else if(data.state==='paired'){
        note.textContent='Оба игрока в комнате. Ваше место — '+(data.seat+1)+'. Бой пока недоступен.';
      }else{
        input.value=code.value='';
        note.textContent=last==='paired'?'Комната закрыта.':last==='waiting'?'Приглашение больше не действует.':'Код действует пять минут.';
      }
      last=data.state;
      if(idle.hidden)timer=setTimeout(()=>run('status'),3000);
    }catch(e){
      idle.hidden=waiting.hidden=leave.hidden=true;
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
