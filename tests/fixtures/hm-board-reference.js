// Immutable test-only reference from HM 0fa804358003972b61193e509531a6ed139d83f3
function buildBoard() {
  boardEl.innerHTML = '';
  const bg = document.createElement('div');
  bg.className = 'cell-bg';
  for (let i = 0; i < N * N; i++) bg.appendChild(document.createElement('i'));
  boardEl.appendChild(bg);
  // Неяркое бело-голубоватое свечение, бегущее по швам между плитками (не по самим камням), пока ходит
  // игрок — тонкая полоска света пробегает вдоль каждой линии сетки, N+1 по горизонтали и по вертикали
  // (см. .turn-glow в CSS). Разный animation-delay на каждой линии — чтобы не мигали все разом.
  const glow = document.createElement('div');
  glow.className = 'turn-glow';
  for (let i = 0; i <= N; i++) {
    const h = document.createElement('i');
    h.className = 'seam seam-h';
    h.style.top = (i * 100 / N) + '%';
    h.appendChild(document.createElement('b')).style.animationDelay = (i * 0.22).toFixed(2) + 's';   // 2.3.9: искра — отдельный узел, едет через transform (см. css)
    glow.appendChild(h);
    const v = document.createElement('i');
    v.className = 'seam seam-v';
    v.style.left = (i * 100 / N) + '%';
    v.appendChild(document.createElement('b')).style.animationDelay = (i * 0.22 + 0.5).toFixed(2) + 's';
    glow.appendChild(v);
  }
  boardEl.appendChild(glow);
  const cross = document.createElement('div');
  cross.className = 'cross';
  cross.hidden = true;
  cross.innerHTML = '<i class="row"></i><i class="col"></i><i class="sq"></i>';
  boardEl.appendChild(cross);
  const lk = document.createElement('div');
  lk.className = 'locks';
  boardEl.appendChild(lk);
}

function setPos(tile, r, c) {
  tile.el.style.transform = `translate(${c * 100}%, ${r * 100}%)`;
  // угловые клетки: резной угол рамки закрывает номинал, поэтому значок переезжает на противоположную диагональ
  const last = N - 1;
  tile.el.classList.toggle('corner-br', r === last && c === last);
  tile.el.classList.toggle('corner-tr', r === 0 && c === last);
  tile.el.classList.toggle('corner-bl', r === last && c === 0);
  tile.el.classList.toggle('corner-tl', r === 0 && c === 0);
}

function createTile(data, r, c, fromRow = null) {
  const el = document.createElement('div');
  el.className = 'tile';
  const badge = data.value > 1 ? `<span class="mult x${data.value}">x${data.value}</span>` : '';
  el.innerHTML = `<div class="gem">${GEM_SVG[data.type]}${badge}</div>`;
  const tile = { type: data.type, ti: data.ti, value: data.value, el };
  boardEl.appendChild(el);
  if (fromRow === null) {
    setPos(tile, r, c);
  } else {
    el.classList.add('no-anim');
    setPos(tile, fromRow, c);
    void el.offsetWidth;
    el.classList.remove('no-anim');
    setPos(tile, r, c);
  }
  return tile;
}

function showCross(cell) {
  if (aimKind === 'tide') return hideCross();
  const cross = boardEl.querySelector('.cross');
  if (!cross || !cell) return hideCross();
  const u = 100 / N;
  cross.dataset.mode = aimKind || 'fire';
  if (aimKind === 'growth' || aimKind === 'pierce') {
    cross.querySelector('.sq').style.cssText = `top:${cell.r * u}%;left:${cell.c * u}%;height:${u}%;width:${u}%`;
  } else if (aimKind === 'transmute' || aimKind === 'square' || aimKind === 'bomb' || aimKind === 'chaos') {
    const r0 = Math.max(0, cell.r - 1), r1 = Math.min(N - 1, cell.r + 1);
    const c0 = Math.max(0, cell.c - 1), c1 = Math.min(N - 1, cell.c + 1);
    cross.querySelector('.sq').style.cssText =
      `top:${r0 * u}%;left:${c0 * u}%;height:${(r1 - r0 + 1) * u}%;width:${(c1 - c0 + 1) * u}%`;
  } else if (aimKind === 'temper') {
    const rc0 = Math.max(0, cell.c - 1), rc1 = Math.min(N - 1, cell.c + 1);
    const cr0 = Math.max(0, cell.r - 1), cr1 = Math.min(N - 1, cell.r + 1);
    cross.querySelector('.row').style.cssText = `top:${cell.r * u}%;height:${u}%;left:${rc0 * u}%;width:${(rc1 - rc0 + 1) * u}%`;
    cross.querySelector('.col').style.cssText = `left:${cell.c * u}%;width:${u}%;top:${cr0 * u}%;height:${(cr1 - cr0 + 1) * u}%`;
  } else {
    // Крест ограничен областью 5x5 вокруг клетки — подсветка обрезается границей поля, как и сам эффект.
    const rc0 = Math.max(0, cell.c - FIRE_RADIUS), rc1 = Math.min(N - 1, cell.c + FIRE_RADIUS);
    const cr0 = Math.max(0, cell.r - FIRE_RADIUS), cr1 = Math.min(N - 1, cell.r + FIRE_RADIUS);
    cross.querySelector('.row').style.cssText = `top:${cell.r * u}%;height:${u}%;left:${rc0 * u}%;width:${(rc1 - rc0 + 1) * u}%`;
    cross.querySelector('.col').style.cssText = `left:${cell.c * u}%;width:${u}%;top:${cr0 * u}%;height:${(cr1 - cr0 + 1) * u}%`;
  }
  cross.hidden = false;
}

function hideCross() {
  const cross = boardEl.querySelector('.cross');
  if (cross) cross.hidden = true;
}
