/* UI RENDERING — the tree, the circuit and the finale, all SVG. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const CORD = { burgundy: '#8a3540', green: '#3f7355', gold: '#b7913f' };
  let svg, treeSvg, level, pos = {}, view, parts = {}, springs = {}, drag = null, selected = null, raf = 0, lastState;

  function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  /* ---- tree ---- */
  function drawTree(top, bottom) {
    treeSvg.textContent = '';
    const r = seeded(7), h = bottom - top, tiers = 7;
    el('rect', { x: -20, y: bottom - 30, width: 40, height: 90, fill: '#2b170e' }, treeSvg);
    for (let t = tiers - 1; t >= 0; t--) {
      const y0 = top + h * t / (tiers + .8), y1 = top + h * (t + 1.9) / (tiers + .8), half = 70 + 215 * (t + 1) / tiers;
      let d = `M0 ${y0}L${half} ${y1}`;
      const sc = 7;
      for (let i = 1; i <= sc; i++) { const x = half - 2 * half * i / sc; d += `Q${x + half / sc} ${y1 - 30} ${x} ${y1 + (r() - .5) * 14}`; }
      el('path', { d: d + 'Z', fill: t % 2 ? '#132a1e' : '#163022' }, treeSvg);
      let strokes = ['', '', ''];
      for (let i = 0; i < 70 + t * 24; i++) {
        const v = Math.sqrt(r()), y = y0 + (y1 - y0) * v, x = (r() - .5) * 2 * half * v, len = 8 + r() * 12;
        const ang = (x < 0 ? Math.PI * .82 : Math.PI * .18) + (r() - .5);
        const c = (r() * 3) | 0;
        for (let k = -1; k <= 1; k++) strokes[c] += `M${x.toFixed(0)} ${y.toFixed(0)}l${(Math.cos(ang + k * .55) * len).toFixed(1)} ${(Math.sin(ang + k * .55) * len).toFixed(1)}`;
      }
      ['#24503a', '#1d4130', '#35624a'].forEach((c, i) => el('path', { d: strokes[i], stroke: c, 'stroke-width': 1.6, 'stroke-linecap': 'round', fill: 'none' }, treeSvg));
    }
  }

  /* The fourteen little lights down the edges of the tree: one for every memory restored. */
  function treeLights(top, bottom, count) {
    const g = el('g', { class: 'tree-lights' }, svg), h = bottom - top;
    for (let i = 0; i < 14; i++) {
      const k = Math.floor(i / 2), t = .93 - k * .12, side = i % 2 ? 1 : -1;
      const x = side * Math.min(262, 45 + 235 * t), y = top + h * t;
      el('circle', { cx: x, cy: y, r: 13, class: 'halo' + (i < count ? ' on' : '') }, g);
      el('circle', { cx: x, cy: y, r: 4.5, class: 'mini' + (i < count ? ' on' : '') }, g);
    }
  }

  function makeCable(parent, color, thick) {
    const g = el('g', { class: 'cable' + (thick ? ' cord' : '') }, parent);
    const p = ['shadow', 'jacket', 'sheen', 'glow', 'pulse'].map(c => el('path', { class: c, fill: 'none' }, g));
    if (color) p[1].style.stroke = color;
    return { g, set(d) { p.forEach(x => x.setAttribute('d', d)); }, live(info) {
      g.classList.toggle('live', !!info); g.classList.toggle('rev', !!info?.reversed);
      if (info) g.style.setProperty('--d', info.depth * .12 + 's');
    } };
  }

  function bulbArt(g, x, y, scale = 1, star = false) {
    const b = el('g', { class: 'bulb', transform: `translate(${x} ${y}) scale(${scale})` }, g);
    el('circle', { r: 56, fill: 'url(#glow)', class: 'bloom' }, b);
    el('rect', { x: -10, y: 10, width: 20, height: 17, rx: 3, fill: '#6d5a34' }, b);
    el('path', { d: 'M-10 15h20M-10 20h20', stroke: '#3a2f1a', 'stroke-width': 2 }, b);
    el('path', { d: star ? 'M0-32L8-12L29-10L13 4L18 24L0 13L-18 24L-13 4L-29-10L-8-12Z' : 'M-10 12C-22 2-20-18 0-30C20-18 22 2 10 12Z', class: 'glass' }, b);
    el('path', { d: 'M-5 10L-4-4L0-9L4-4L5 10', class: 'filament' }, b);
    return b;
  }

  function mount(boardEl, treeEl) { svg = boardEl; treeSvg = treeEl; }

  function frame(box, ysUnits) {
    const aspect = box.height / Math.max(1, box.width), W = 560;
    const dy = Math.max(80, Math.min(128, (W * aspect - 140) / ysUnits));
    return { W, H: ysUnits * dy + 140, dy };
  }
  function setView(W, top, H) {
    view = { x: -W / 2, y: top, w: W, h: H };
    [svg, treeSvg].forEach(s => s.setAttribute('viewBox', `${-W / 2} ${top} ${W} ${H}`));
  }
  function defs() {
    const d = el('defs', {}, svg);
    const g = el('radialGradient', { id: 'glow' }, d);
    [[0, .85], [.35, .3], [1, 0]].forEach(([o, a]) => el('stop', { offset: o, 'stop-color': '#ffc565', 'stop-opacity': a }, g));
    const br = el('radialGradient', { id: 'brass', cx: .35, cy: .3 }, d);
    [[0, '#e2c684'], [.55, '#a4843f'], [1, '#5d4620']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, br));
  }

  function build(lv, state, box, restoredBefore) {
    level = lv; parts = { rotor: {}, jack: {}, bulb: {}, cord: {}, plug: {}, wire: [] }; springs = {}; drag = null; selected = null;
    svg.textContent = ''; defs();
    const ys = lv.nodes.map(n => n.y), min = Math.min(...ys), max = Math.max(...ys);
    const { W, H, dy } = frame(box, max - min);
    const P = (x, y) => ({ x: x * 122, y: (y - min) * dy });
    pos = {}; lv.nodes.forEach(n => pos[n.id] = P(n.x, n.y));
    lv.restPos = {}; lv.cords.forEach(c => lv.restPos[c.id] = c.ends.map(e => P(...e.rest)));
    setView(W, -70, H);
    const top = -100, bottom = (max - min) * dy + 25;
    drawTree(top, bottom);
    treeLights(top, bottom, restoredBefore);

    const wires = el('g', {}, svg), nodes = el('g', {}, svg), cords = el('g', {}, svg), plugs = el('g', {}, svg);
    const end = ref => { const [id, side] = ref.split('.'); const n = lv.nodes.find(n => n.id === id), p = pos[id];
      if (n.type !== 'rotor' || !side) return { x: p.x, y: p.y + (n.type === 'bulb' ? 24 : 0) };
      const v = { N: [0, -34], E: [34, 0], S: [0, 34], W: [-34, 0] }[side]; return { x: p.x + v[0], y: p.y + v[1], side }; };
    lv.wires.forEach((w, i) => { const c = makeCable(wires); c.set(Anim.wire(end(w[0]), end(w[1]))); parts.wire[i] = c; });
    const s = pos.deck;
    parts.lead = makeCable(wires); parts.lead.set(`M${s.x} ${s.y}C${s.x} ${s.y + 40} ${s.x + 14} ${s.y + 50} ${s.x + 8} ${s.y + 150}`);

    lv.nodes.forEach(n => {
      const p = pos[n.id];
      const g = el('g', { transform: `translate(${p.x} ${p.y})`, class: 'node ' + n.type, 'data-id': n.id }, nodes);
      if (n.type === 'source') {
        el('rect', { x: -30, y: -15, width: 60, height: 30, rx: 5, fill: 'url(#brass)' }, g);
        el('text', { y: 4, class: 'tiny' }, g).textContent = 'from deck';
      } else if (n.type === 'hub') {
        el('circle', { r: 21, fill: 'url(#brass)', stroke: '#2a1a12', 'stroke-width': 3 }, g);
        for (let i = 0; i < 6; i++) el('circle', { cx: 12 * Math.cos(i * 1.047), cy: 12 * Math.sin(i * 1.047), r: 3, class: 'stud' }, g);
      } else if (n.type === 'rotor') {
        el('circle', { r: 37, class: 'plate' + (n.locked ? ' locked' : '') }, g);
        Object.values({ N: [0, -34], E: [34, 0], S: [0, 34], W: [-34, 0] }).forEach(v => el('circle', { cx: v[0], cy: v[1], r: 4.5, class: 'stud' }, g));
        const dial = el('g', { class: 'dial' }, g);
        el('circle', { r: 27, fill: n.locked ? '#4a443c' : 'url(#brass)', stroke: '#2a1a12', 'stroke-width': 2 }, dial);
        const armsPath = Graph.arms(n, 0).map(a => ({ N: 'M0 0V-30', E: 'M0 0H30', S: 'M0 0V30', W: 'M0 0H-30' })[a]).join('');
        el('path', { d: armsPath, class: 'arm-bed' }, dial); el('path', { d: armsPath, class: 'arm' }, dial);
        if (n.diode) el('path', { d: 'M-7 -5L7 -5L0 6Z', class: 'arrow', transform: `rotate(${Graph.SIDES.indexOf(n.diode) * 90}) translate(0 -17)` }, dial);
        if (n.locked) [-1, 1].forEach(k => { el('circle', { cx: 28 * k, cy: -28, r: 6, fill: '#8d8578' }, g); el('path', { d: `M${28 * k - 4} -32l8 8`, stroke: '#2a1a12', 'stroke-width': 2 }, g); });
        else { g.setAttribute('tabindex', 0); g.setAttribute('role', 'button'); g.setAttribute('aria-label', 'Turn switch'); }
        el('circle', { r: 46, class: 'hit' }, g);
        parts.rotor[n.id] = { g, dial };
      } else if (n.type === 'jack') {
        const ring = n.shape === 'round' ? el('circle', { r: 23, class: 'socket round' }, g) : el('rect', { x: -21, y: -21, width: 42, height: 42, rx: 4, class: 'socket square' }, g);
        if (n.shape === 'round') el('circle', { r: 8, fill: '#140c08' }, g); else el('rect', { x: -7, y: -7, width: 14, height: 14, fill: '#140c08' }, g);
        const cap = n.capped ? el('g', { class: 'cap' }, g) : null;
        if (cap) { el('rect', { x: -23, y: -23, width: 46, height: 46, rx: 9, fill: 'url(#brass)', stroke: '#2a1a12', 'stroke-width': 2 }, cap); el('text', { y: 4, class: 'tiny' }, cap).textContent = 'capped'; }
        el('circle', { r: 33, class: 'hit' }, g);
        g.setAttribute('role', 'button'); g.setAttribute('aria-label', `${n.shape} socket`);
        parts.jack[n.id] = { g, ring, cap };
      } else {
        parts.bulb[n.id] = bulbArt(g, 0, 0, 1, n.id === lv.finalBulb);
      }
    });

    lv.cords.forEach(c => {
      parts.cord[c.id] = makeCable(cords, CORD[c.color], true);
      parts.plug[c.id] = c.ends.map((e, i) => {
        const g = el('g', { class: 'plug', 'data-cord': c.id, 'data-end': i, tabindex: 0, role: 'button', 'aria-label': `${e.shape} plug of the ${c.color} cord` }, plugs);
        const art = e.shape === 'round' ? ['circle', { r: 17 }] : ['rect', { x: -15, y: -15, width: 30, height: 30, rx: 3 }];
        el(art[0], { ...art[1], class: 'body', style: `fill:${CORD[c.color]}` }, g);
        el(e.shape === 'round' ? 'circle' : 'rect', e.shape === 'round' ? { r: 7, class: 'tip' } : { x: -6, y: -6, width: 12, height: 12, class: 'tip' }, g);
        el('circle', { r: 31, class: 'hit' }, g);
        return g;
      });
    });
    lastState = state;
    lv.cords.forEach(c => { const [a, b] = [0, 1].map(i => plugPos(c, i)); springs[c.id] = new Anim.Spring(Anim.hang(a, b)); });
    moveCords();
  }

  function plugPos(c, i) {
    if (drag && drag.cord === c.id && drag.end === i) return drag.p;
    const j = lastState.cords[c.id][i];
    return j ? pos[j] : level.restPos[c.id][i];
  }
  function moveCords() {
    cancelAnimationFrame(raf);
    let again = false;
    level.cords.forEach(c => {
      const a = plugPos(c, 0), b = plugPos(c, 1), s = springs[c.id];
      const target = Anim.hang(a, b);
      if (Anim.reduced) { s.x = target.x; s.y = target.y; } else again = s.step(target) || again;
      parts.cord[c.id].set(Anim.cordPath(a, b, s));
      [a, b].forEach((p, i) => { parts.plug[c.id][i].setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`); parts.plug[c.id][i].classList.toggle('loose', !lastState.cords[c.id][i]); });
    });
    if (again || drag) raf = requestAnimationFrame(moveCords);
  }

  function update(state, result, capOpen) {
    lastState = state;
    level.wires.forEach((w, i) => parts.wire[i].live(result.live.get('w' + i)));
    level.cords.forEach(c => parts.cord[c.id].live(result.live.get(c.id)));
    parts.lead.live('deck' in result.depth ? { depth: 0, reversed: true } : null);
    for (const id in parts.rotor) {
      const n = level.nodes.find(n => n.id === id);
      parts.rotor[id].dial.style.transform = `rotate(${state.rot[id] * 90}deg)`;
      parts.rotor[id].g.classList.toggle('live', id in result.depth && !result.short);
    }
    for (const id in parts.bulb) {
      const b = parts.bulb[id], on = result.lit.includes(id);
      b.style.setProperty('--d', (result.depth[id] || 0) * .12 + 's'); b.classList.toggle('on', on);
    }
    for (const id in parts.jack) parts.jack[id].cap && parts.jack[id].g.classList.toggle('open', capOpen);
    svg.querySelectorAll('.spark').forEach(s => s.remove());
    if (result.short) {
      const p = pos[result.short];
      el('path', { class: 'spark', d: 'M0-52L7-20L30-38L18-10L50-4L18 7L34 34L5 18L0 50L-9 17L-36 30L-18 4L-49-6L-19-12L-29-40L-7-21Z', transform: `translate(${p.x} ${p.y})` }, svg);
    }
    moveCords();
  }

  /* ---- input helpers ---- */
  function toBoard(ev) { const m = svg.getScreenCTM().inverse(), p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m); return { x: p.x, y: p.y }; }
  function nearestJack(p) {
    let best = null, bd = 44;
    for (const id in parts.jack) { const d = Math.hypot(pos[id].x - p.x, pos[id].y - p.y); if (d < bd) { bd = d; best = id; } }
    return best;
  }
  function setDrag(d) { drag = d; moveCords(); }
  function mark(id, cls) {
    for (const j in parts.jack) parts.jack[j].g.classList.remove('fits', 'wrong');
    if (id) parts.jack[id].g.classList.add(cls);
  }
  function select(sel, fits = []) {
    selected = sel;
    svg.querySelectorAll('.plug').forEach(p => p.classList.toggle('selected', !!sel && p.dataset.cord === sel.cord && +p.dataset.end === sel.end));
    for (const j in parts.jack) { parts.jack[j].g.classList.toggle('offer', fits.includes(j)); parts.jack[j].g.toggleAttribute('tabindex', fits.includes(j)); if (fits.includes(j)) parts.jack[j].g.setAttribute('tabindex', 0); }
  }
  function hint(kind, id, endIndex) {
    const g = kind === 'rotor' ? parts.rotor[id].g : kind === 'jack' ? parts.jack[id].g : parts.plug[id][endIndex];
    g.classList.remove('hinting'); void g.getBoundingClientRect(); g.classList.add('hinting');
    setTimeout(() => g.classList.remove('hinting'), 3200);
  }

  /* ---- finale: the whole restored tree ---- */
  function finale(box, animate) {
    level = null; cancelAnimationFrame(raf); drag = null;
    svg.textContent = ''; defs();
    const { W, H } = frame(box, 6.3), h = H - 140;
    setView(W, -70, H); drawTree(-100, h + 25);
    const pts = [[0, .97]];
    const rows = [[-150, .86], [-5, .9], [155, .84], [95, .72], [-60, .73], [-170, .62], [20, .57], [145, .52], [-95, .45], [65, .39], [-20, .29], [-85, .2], [70, .19], [0, .02]];
    const all = rows.map(([x, t]) => ({ x, y: -20 + h * t }));
    let prev = { x: pts[0][0], y: h + 40 };
    const delay = i => animate ? .5 + i * .3 : 0;
    const wires = el('g', {}, svg), bulbs = el('g', {}, svg);
    all.forEach((p, i) => {
      const c = makeCable(wires); c.set(Anim.wire({ ...prev }, p)); c.live({ depth: 0, reversed: false }); c.g.style.setProperty('--d', delay(i) + 's'); prev = p;
      const b = bulbArt(bulbs, p.x, p.y, i === 13 ? 1.25 : .8, i === 13); b.style.setProperty('--d', delay(i) + 's'); b.classList.add('on', 'gold');
    });
  }

  window.Board = { mount, build, update, finale, toBoard, nearestJack, setDrag, select, mark, hint,
    get selected() { return selected; }, get dragging() { return drag; }, plug: (c, i) => parts.plug[c][i], settle: moveCords };
})();
