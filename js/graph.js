/* CONNECTION GRAPH + VALIDATION — pure functions, no DOM. */
(function (root) {
  const SIDES = ['N', 'E', 'S', 'W'];
  const SHAPES = { I: 'NS', L: 'NE', T: 'NES' };
  const turn = (side, rot) => SIDES[(SIDES.indexOf(side) + rot) % 4];
  const arms = (node, rot) => SHAPES[node.shape].split('').map(s => turn(s, rot));

  function initialState(level) {
    const rot = {}, cords = {};
    level.nodes.forEach(n => { if (n.type === 'rotor') rot[n.id] = n.rot; });
    level.cords.forEach(c => { cords[c.id] = c.ends.map(e => e.at); });
    return { rot, cords };
  }

  function edges(level, state) {
    const split = ref => { const [id, side] = ref.split('.'); return { id, side }; };
    const list = level.wires.map((w, i) => ({ key: 'w' + i, a: split(w[0]), b: split(w[1]) }));
    level.cords.forEach(c => {
      const [p, q] = state.cords[c.id];
      if (p && q) list.push({ key: c.id, a: { id: p }, b: { id: q } });
    });
    return list;
  }

  /* Breadth-first walk out from the deck. A rotor passes signal only between sides its arms
   * currently touch; bulbs are dead ends; reaching a node twice means a closed loop (short). */
  function evaluate(level, state, powerOn = true) {
    const nodes = Object.fromEntries(level.nodes.map(n => [n.id, n]));
    const all = edges(level, state);
    const adj = {};
    all.forEach(e => {
      (adj[e.a.id] = adj[e.a.id] || []).push({ e, from: e.a, to: e.b });
      (adj[e.b.id] = adj[e.b.id] || []).push({ e, from: e.b, to: e.a });
    });
    const live = new Map();   // edge key -> {depth, reversed}
    const depth = {};
    let short = null;
    if (powerOn) {
      depth.deck = 0;
      const queue = [{ id: 'deck', via: null }];
      while (queue.length) {
        const { id, via } = queue.shift();
        const node = nodes[id];
        if (node.type === 'bulb') continue;
        for (const { e, from, to } of adj[id] || []) {
          if (e === via) continue;
          if (node.type === 'rotor' && !arms(node, state.rot[id]).includes(from.side)) continue;
          const next = nodes[to.id];
          if (next.type === 'rotor') {
            if (!arms(next, state.rot[to.id]).includes(to.side)) continue;
            if (next.diode && to.side !== turn(next.diode, state.rot[to.id])) continue;
          }
          if (to.id in depth) { if (!live.has(e.key)) short = to.id; continue; }
          depth[to.id] = depth[id] + 1;
          live.set(e.key, { depth: depth[id], reversed: from !== e.a });
          queue.push({ id: to.id, via: e });
        }
      }
    }
    const bulbs = level.nodes.filter(n => n.type === 'bulb').map(n => n.id);
    const lit = short ? [] : bulbs.filter(id => id in depth);
    return { live, depth, short, lit, total: bulbs.length, solved: lit.length === bulbs.length };
  }

  /* May this plug go into this jack right now? */
  function canPlug(level, state, cordId, endIndex, jackId) {
    const jack = level.nodes.find(n => n.id === jackId && n.type === 'jack');
    const cord = level.cords.find(c => c.id === cordId);
    if (!jack || !cord) return { ok: false, why: 'That is not a socket.' };
    if (jack.shape !== cord.ends[endIndex].shape)
      return { ok: false, why: `A ${cord.ends[endIndex].shape} plug will not fit a ${jack.shape} socket.` };
    for (const c of level.cords)
      for (let i = 0; i < 2; i++)
        if (state.cords[c.id][i] === jackId && !(c.id === cordId && i === endIndex))
          return { ok: false, why: 'That socket is taken. Pull the other plug first.' };
    if (jack.capped && !capOpen(level, state)) return { ok: false, why: 'Still capped. Light every other bulb first.' };
    return { ok: true };
  }

  function capOpen(level, state) {
    const lit = evaluate(level, state).lit;
    return level.nodes.filter(n => n.type === 'bulb' && n.id !== level.finalBulb).every(n => lit.includes(n.id));
  }

  const api = { SIDES, turn, arms, initialState, edges, evaluate, canPlug, capOpen };
  root.Graph = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
