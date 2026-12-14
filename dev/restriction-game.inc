// Effects can survive enemy moves; check the final board before accepting input.
function protectRestrictedTurn(side) {
  const hidden = side === 'left' ? veiled : foeVeiled;
  const cols = locks.forSide === side ? [...locks.cols] : [];
  if ((!hidden.size && !cols.length) || grid.length !== N || grid.some(row => row.length !== N)) return;
  const tiles = grid.flat(), covered = [];
  for (let i = 0; i < tiles.length; i++) if (hidden.has(tiles[i])) covered.push(i);
  const repair = Engine.restrictionRepair(typOf(), cols, covered);
  if (repair.clearLock) clearLocks(side);
  for (const i of repair.reveal) {
    const t = tiles[i];
    if (t) { hidden.delete(t); t.el.classList.remove('veiled'); }
  }
}
