  // Preserve at least one visible matching triple, revealing as few tiles as possible.
  // Map post-swap line cells back to their original positions.
  function restrictionRepair(typ, cols = [], covered = []) {
    const hidden = new Set(covered), locked = new Set(cols);
    const moves = legalMoves(typ.slice());
    if (!moves.length) return { clearLock: false, reveal: [] };
    const available = moves.filter(({a,b}) => !locked.has(a % N) && !locked.has(b % N));
    const clearLock = !available.length;
    let best = null;
    for (const {a,b} of clearLock ? moves : available) {
      const before = i => i === a ? b : i === b ? a : i;
      const kind = i => typ[before(i)];
      for (const i of [a,b]) {
        const r = Math.floor(i / N), c = i % N, t = kind(i);
        if (t < 0) continue;
        for (const [dr,dc] of [[0,1],[1,0]]) for (let offset = -2; offset <= 0; offset++) {
          const line = [];
          for (let j = 0; j < 3; j++) {
            const rr = r + (offset+j)*dr, cc = c + (offset+j)*dc;
            if (rr < 0 || rr >= N || cc < 0 || cc >= N) break;
            line.push(rr*N+cc);
          }
          if (line.length !== 3 || !line.every(k => kind(k) === t)) continue;
          const reveal = [...new Set([a,b,...line.map(before)])].filter(k => hidden.has(k));
          if (!reveal.length) return { clearLock, reveal };
          if (!best || reveal.length < best.length) best = reveal;
        }
      }
    }
    return best ? { clearLock, reveal: best } : { clearLock: false, reveal: [] };
  }

