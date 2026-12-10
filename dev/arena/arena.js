'use strict';

const $ = id => document.getElementById(id);
const colors = ['sapphire','ruby','emerald','onyx'];
const chosenMode = new URLSearchParams(location.search).get('mode');
if (['equal','champion'].includes(chosenMode)) $('mode').value = chosenMode;
const names = ['Сапфир','Рубин','Изумруд','Обсидиан'];
let token = sessionStorage.getItem('psr-test-arena-session');
let matchId = sessionStorage.getItem('psr-test-arena-match');
let snapshot, selected, waiting = false, busy = false, deadline = null, connectionLost = false;

function showClock() {
  $('turn-clock').textContent = deadline===null?'':'До конца хода: '+Math.max(0,Math.ceil((deadline-performance.now())/1000))+' с';
}
setInterval(showClock,250);

async function request(url, method='GET', body) {
  const headers = token ? {'X-PSR-Session':token} : {};
  const response = await fetch(url,{method,headers,body:body&&JSON.stringify(body)});
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.reason),{status:response.status});
  return data;
}
function render(view) {
  if (snapshot?.revision !== view.revision) selected = null;
  snapshot = view;
  deadline = !view.result && Number.isFinite(view.deadlineMs) && Number.isFinite(view.serverNowMs)
    ? performance.now()+Math.max(0,view.deadlineMs-view.serverNowMs) : null;
  showClock();
  waiting = false;
  matchId = view.matchId;
  sessionStorage.setItem('psr-test-arena-match',matchId);
  $('lobby').hidden = true;
  $('match').hidden = false;
  $('match-title').textContent = view.mode==='champion'?'Путь чемпиона':'Арена равных';
  $('fighters').textContent = 'Вы: '+view.fighters[view.you].hp+' ХП · Соперник: '+view.fighters[view.you==='left'?'right':'left'].hp+' ХП';
  $('status').textContent = view.result ? (view.result.winner===view.you?'Победа':view.result.winner==='draw'?'Ничья':'Поражение') : view.turn===view.you?'Ваш ход':'Ход соперника';
  $('resign').hidden = !!view.result;
  $('lobby-back').hidden = !view.result;
  const canAct = !view.result && view.turn===view.you;
  $('board').replaceChildren(...view.board.typ.map((type,index)=>{
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.disabled = !canAct;
    cell.setAttribute('aria-pressed',String(index===selected));
    cell.setAttribute('aria-label',(names[type]||'Камень')+' · '+view.board.val[index]+' · клетка '+(index+1));
    if (colors[type]) {
      const art = document.createElement('img');
      art.alt = '';
      art.src = '/gems/'+colors[type]+'.webp';
      cell.append(art);
    }
    cell.onclick = () => {
      if (selected==null || selected===index) { selected = selected===index?null:index; render(view); return; }
      const a = selected;
      selected = null;
      act(()=>command({kind:'swap',a,b:index}));
    };
    return cell;
  }));
  $('items').replaceChildren(...Object.entries(view.fighters[view.you].bag).filter(([,count])=>count>0).map(([key,count])=>{
    const button = document.createElement('button');
    button.textContent = key+' ×'+count;
    button.disabled = !canAct;
    button.onclick = () => act(()=>command({kind:'item',key}));
    return button;
  }));
}
function endpoint() { return '/matches/'+matchId; }
async function command(action) {
  const result = await request(endpoint()+'/commands','POST',{...action,v:1,matchId,requestId:crypto.randomUUID(),revision:snapshot.revision});
  render(result.view);
}
async function act(operation) {
  if (busy) return;
  busy = true;
  try { await operation(); }
  catch (error) {
    const labels = {'invalid-login':'Неверный логин или пароль.','username-taken':'Этот логин занят.','invalid-credentials':'Проверьте формат логина и длину пароля.','auth-busy':'Слишком много попыток. Повторите через минуту.'};
    $('status').textContent = labels[error.message] || 'Действие не выполнено: '+error.message;
  }
  finally { busy = false; }
}
async function poll() {
  if (matchId) {
    const next = await request(endpoint());
    if (connectionLost || snapshot?.revision!==next.revision) render(next);
    connectionLost = false;
    return;
  }
  const active = (await request('/matches')).find(match=>!match.result);
  if (active) { render(active); return; }
  if (waiting) {
    const queue = await request('/queue');
    if (queue.match) { render(queue.match); return; }
    waiting = queue.waiting;
    $('status').textContent = waiting ? 'Поиск соперника…' : 'Поиск завершён. Чтобы повторить, нажмите «Найти бой».';
  }
}
$('invite').onclick = () => act(async()=>{
  const {code} = await request('/invites?mode='+$('mode').value,'POST');
  $('invitation').textContent = code;
});
$('join').onclick = () => act(async()=>render(await request('/invites/'+encodeURIComponent($('code').value.trim()),'POST')));
$('queue').onclick = () => act(async()=>{
  const response = await request('/queue?mode='+$('mode').value,'POST');
  if (response.waiting) { waiting=true; $('status').textContent = 'Поиск соперника…'; }
  else render(response);
});
$('leave').onclick = () => act(async()=>{ await request('/queue','DELETE'); waiting=false; $('status').textContent = 'Очередь покинута.'; });
$('resign').onclick = () => act(async()=>render(await request(endpoint()+'/resign','POST')));
$('lobby-back').onclick = () => {
  matchId = null;
  snapshot = null;
  deadline = null;
  showClock();
  sessionStorage.removeItem('psr-test-arena-match');
  $('match').hidden = true;
  $('lobby').hidden = false;
  $('status').textContent = '';
};
function showAccount() {
  token = null;
  matchId = null;
  snapshot = null;
  deadline = null;
  showClock();
  waiting = false;
  sessionStorage.removeItem('psr-test-arena-session');
  sessionStorage.removeItem('psr-test-arena-match');
  $('match').hidden = true;
  $('lobby').hidden = true;
  $('account').hidden = false;
}
$('account').onsubmit = event => {
  event.preventDefault();
  act(async()=>{
    const mode = event.submitter?.value==='register'?'register':'login';
    const password = $('password').value;
    $('password').value = '';
    ({token} = await request('/'+mode,'POST',{username:$('username').value,password}));
    sessionStorage.setItem('psr-test-arena-session',token);
    $('account').hidden=true;
    $('lobby').hidden=false;
    $('status').textContent='';
    await poll();
  });
};
$('logout').onclick = () => act(async()=>{ await request('/logout','POST'); showAccount(); $('status').textContent=''; });
act(async()=>{
  const config = await request('/arena-config');
  $('main-lobby').hidden = !config.lobby;
  if (!token) { showAccount(); return; }
  try { await poll(); if (!snapshot) $('lobby').hidden=false; }
  catch (error) { if (error.status===401) showAccount(); else throw error; }
});
setInterval(()=>{
  if(token && !snapshot?.result) act(async()=>{
    try { await poll(); }
    catch (error) {
      if (error.status===401) showAccount();
      else {
        connectionLost = true;
        $('status').textContent = 'Связь потеряна. Пробуем восстановить соединение…';
      }
    }
  });
},750);
