'use strict';

const $ = id => document.getElementById(id);
const colors = ['sapphire','ruby','emerald','onyx'];
const names = ['Сапфир','Рубин','Изумруд','Обсидиан'];
let token = sessionStorage.getItem('psr-test-arena-session');
let matchId = sessionStorage.getItem('psr-test-arena-match');
let snapshot, selected, busy = false;

async function request(url, method='GET', body) {
  const headers = token ? {authorization:'Bearer '+token} : {};
  const response = await fetch(url,{method,headers,body:body&&JSON.stringify(body)});
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.reason),{status:response.status});
  return data;
}
function render(view) {
  if (snapshot?.revision !== view.revision) selected = null;
  snapshot = view;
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
  catch (error) { $('status').textContent = 'Действие не выполнено: '+error.message; }
  finally { busy = false; }
}
async function poll() {
  if (matchId) {
    const next = await request(endpoint());
    if (snapshot?.revision!==next.revision) render(next);
    return;
  }
  const active = (await request('/matches')).find(match=>!match.result);
  if (active) render(active);
}
$('invite').onclick = () => act(async()=>{
  const {code} = await request('/invites?mode='+$('mode').value,'POST');
  $('invitation').textContent = code;
});
$('join').onclick = () => act(async()=>render(await request('/invites/'+encodeURIComponent($('code').value.trim()),'POST')));
$('queue').onclick = () => act(async()=>{
  const response = await request('/queue','POST');
  if (response.waiting) $('status').textContent = 'Ожидание соперника…';
  else render(response);
});
$('leave').onclick = () => act(async()=>{ await request('/queue','DELETE'); $('status').textContent = 'Очередь покинута.'; });
$('resign').onclick = () => act(async()=>render(await request(endpoint()+'/resign','POST')));
$('lobby-back').onclick = () => {
  matchId = null;
  snapshot = null;
  sessionStorage.removeItem('psr-test-arena-match');
  $('match').hidden = true;
  $('lobby').hidden = false;
  $('status').textContent = '';
};
act(async()=>{
  if (token) {
    try { await poll(); }
    catch (error) {
      if (error.status!==401) throw error;
      token = null;
      matchId = null;
      sessionStorage.removeItem('psr-test-arena-match');
    }
  }
  if (!token) {
    ({token}=await request('/sessions','POST'));
    sessionStorage.setItem('psr-test-arena-session',token);
  }
});
setInterval(()=>{if(token && (!snapshot?.result || !$('lobby').hidden)) act(poll);},750);
