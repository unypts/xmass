/* GAME STATE + PERSISTENCE */
(function () {
  const KEY = 'cassette-tree-v1';
  const fresh = () => ({ v: 1, started: false, stage: 0, board: Graph.initialState(LEVELS[0]), solved: false,
    ended: false, kept: false, ejected: false, heard: [], volume: .8, muted: false });

  /* A save that does not match the current puzzles is discarded piece by piece, never trusted. */
  function sanitize(s) {
    const f = fresh();
    if (!s || s.v !== 1 || !Number.isInteger(s.stage) || !LEVELS[s.stage]) return f;
    const lv = LEVELS[s.stage], base = Graph.initialState(lv), used = new Set();
    for (const id in base.rot) {
      const r = s.board?.rot?.[id], node = lv.nodes.find(n => n.id === id);
      if (Number.isInteger(r) && r >= 0 && !node.locked) base.rot[id] = r;
    }
    lv.cords.forEach(c => c.ends.forEach((e, i) => {
      const j = s.board?.cords?.[c.id]?.[i];
      if (j === undefined) return;
      const ok = j === null || (!used.has(j) && lv.nodes.some(n => n.id === j && n.type === 'jack' && n.shape === e.shape));
      base.cords[c.id][i] = ok ? j : null;
      if (ok && j) used.add(j);
    }));
    const out = Object.assign(f, s, { board: base });
    out.heard = Array.isArray(s.heard) ? s.heard.filter(n => Number.isInteger(n) && n >= 0 && n < 14) : [];
    out.volume = Number.isFinite(s.volume) ? Math.min(1, Math.max(0, s.volume)) : .8;
    out.ejected = !!s.ejected;
    out.solved = Graph.evaluate(lv, base).solved && !!s.solved;
    out.ended = !!s.ended && s.stage === LEVELS.length - 1 && out.solved;
    return out;
  }
  function load() { try { return sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); } }
  window.Store = {
    data: load(),
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* private mode: play on without saving */ } },
    reset() { const { volume, muted } = this.data; this.data = Object.assign(fresh(), { volume, muted }); this.save(); }
  };
})();
