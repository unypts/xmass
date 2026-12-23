/* PROGRESSION + INPUT. Every change goes: mutate state -> validate graph -> render -> sound -> save. */
(function () {
  const $ = id => document.getElementById(id);
  const S = () => Store.data;
  const level = () => LEVELS[S().stage];
  let prevLit = new Set(), wasShort = false, wasLive = false, paused = false, press = null, timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));

  const evaluate = () => Graph.evaluate(level(), S().board, !S().ejected);
  const restoredBefore = () => LEVELS.slice(0, S().stage).reduce((n, l) => n + l.nodes.filter(x => x.type === 'bulb').length, 0);
  const locked = () => paused || S().solved || S().ended || !S().started;
  const bulbNo = id => level().nodes.find(n => n.id === id).n;

  function loadStage() {
    Board.build(level(), S().board, $('stage').getBoundingClientRect(), restoredBefore());
    const r = evaluate(); prevLit = new Set(r.lit); wasShort = !!r.short;
    Board.update(S().board, r, Graph.capOpen(level(), S().board));
    UI.stage(level(), S().stage); UI.progress(restoredBefore() + r.lit.length); UI.deck(S(), r);
    Sound.hum(r.live.size ? 1 : 0); wasLive = r.live.size > 0;
  }

  function commit() {
    const r = evaluate(), lv = level();
    Board.update(S().board, r, Graph.capOpen(lv, S().board));
    const fresh = r.lit.filter(id => !prevLit.has(id));
    fresh.forEach((id, i) => Sound.sfx.ignite(i));
    const unheard = fresh.map(bulbNo).filter(n => !S().heard.includes(n)).sort((a, b) => a - b);
    if (unheard.length) { S().heard.push(...unheard); later(() => Sound.enqueue(unheard.map(n => CONFIG.audio.fragments[n])), 350); }
    if (r.short && !wasShort) { Sound.sfx.zap(); UI.say('Short circuit. The signal is chasing itself round a loop.'); }
    if (!wasLive && r.live.size) Sound.sfx.power();
    Sound.hum(r.live.size ? 1 + r.lit.length * .25 : 0);
    prevLit = new Set(r.lit); wasShort = !!r.short; wasLive = r.live.size > 0;
    UI.progress(restoredBefore() + r.lit.length); UI.deck(S(), r);
    if (r.solved && !S().solved) solve();
    Store.save();
  }

  function solve() {
    S().solved = true; Board.select(null);
    if (S().stage === LEVELS.length - 1) { S().ended = true; Store.save(); later(() => ending(true), 1700); }
    else later(() => UI.card(level().done, 'Follow the signal', nextStage), 1600);
  }
  function nextStage() {
    Sound.sfx.clunk(); S().stage++; S().board = Graph.initialState(level()); S().solved = false; Store.save(); loadStage();
  }

  function ending(animate) {
    UI.finale(animate);
    Board.finale($('stage').getBoundingClientRect(), animate);
    UI.progress(14); UI.deck(S(), { lit: [], live: new Map(), short: null }, true);
    if (animate) { Sound.sfx.power(); for (let i = 0; i < 14; i++) later(() => Sound.sfx.ignite(i % 5), 500 + i * 300); later(() => Sound.play([CONFIG.audio.song]), 1400); }
    later(() => UI.envelope(), animate ? 6500 : 0);
  }

  /* ---- puzzle actions ---- */
  function rotate(id) {
    if (locked()) return;
    const n = level().nodes.find(n => n.id === id);
    if (n.locked) { Sound.sfx.reject(); UI.say('Bolted down. This one does not turn.'); return; }
    Board.select(null); S().board.rot[id]++; Sound.sfx.rotate(); commit();
  }
  const fitting = (cord, end) => level().nodes.filter(n => n.type === 'jack' && Graph.canPlug(level(), S().board, cord, end, n.id).ok).map(n => n.id);
  function choose(cord, end) {
    Board.select({ cord, end }, fitting(cord, end));
    UI.say(S().board.cords[cord][end] ? 'Tap a glowing socket to move it, or tap the plug again to pull it out.' : 'Tap a glowing socket to plug it in.');
  }
  function plugInto(cord, end, jack) {
    const check = Graph.canPlug(level(), S().board, cord, end, jack);
    if (!check.ok) { Sound.sfx.reject(); UI.say(check.why); Board.settle(); return false; }
    S().board.cords[cord][end] = jack; Sound.sfx.plug(); Board.select(null); UI.hush(); commit(); return true;
  }
  function unplug(cord, end) {
    Board.select(null);
    if (S().board.cords[cord][end]) { S().board.cords[cord][end] = null; Sound.sfx.unplug(); commit(); } else Board.settle();
  }

  function bindBoard() {
    const svg = $('board');
    svg.addEventListener('pointerdown', ev => {
      if (locked() || press) return;
      const plug = ev.target.closest('.plug'), node = ev.target.closest('.node');
      press = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, plug: plug && { cord: plug.dataset.cord, end: +plug.dataset.end }, node: node?.dataset.id, moved: false };
      try { svg.setPointerCapture(ev.pointerId); } catch {}
    });
    svg.addEventListener('pointermove', ev => {
      if (!press || ev.pointerId !== press.id || !press.plug) return;
      if (!press.moved && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) < 8) return;
      if (!press.moved) { press.moved = true; Board.select(press.plug, fitting(press.plug.cord, press.plug.end)); Sound.sfx.unplug(); }
      const p = Board.toBoard(ev), j = Board.nearestJack(p);
      Board.setDrag({ ...press.plug, p });
      Board.mark(j, j && Graph.canPlug(level(), S().board, press.plug.cord, press.plug.end, j).ok ? 'fits' : 'wrong');
    });
    const release = (ev, cancelled) => {
      if (!press || ev.pointerId !== press.id) return;
      const p = press; press = null; Board.mark(null);
      if (p.plug && p.moved) {
        const jack = !cancelled && Board.nearestJack(Board.toBoard(ev));
        Board.setDrag(null); Board.select(null);
        const { cord, end } = p.plug;
        if (cancelled) return Board.settle();
        if (jack) plugInto(cord, end, jack); else unplug(cord, end);
        return;
      }
      if (!cancelled) tap(p);
    };
    svg.addEventListener('pointerup', ev => release(ev, false));
    svg.addEventListener('pointercancel', ev => release(ev, true));
    svg.addEventListener('keydown', ev => {
      if ((ev.key !== 'Enter' && ev.key !== ' ') || locked()) return;
      const plug = ev.target.closest('.plug'), node = ev.target.closest('.node');
      if (!plug && !node) return;
      ev.preventDefault(); tap({ plug: plug && { cord: plug.dataset.cord, end: +plug.dataset.end }, node: node?.dataset.id });
    });
  }
  function tap({ plug, node }) {
    const sel = Board.selected;
    if (plug) {
      if (sel && sel.cord === plug.cord && sel.end === plug.end) return unplug(plug.cord, plug.end);
      const at = S().board.cords[plug.cord][plug.end];
      if (sel && at) { const c = Graph.canPlug(level(), S().board, sel.cord, sel.end, at); if (!c.ok) UI.say(c.why); }
      return choose(plug.cord, plug.end);
    }
    const n = node && level().nodes.find(n => n.id === node);
    if (n?.type === 'rotor') return rotate(n.id);
    if (n?.type === 'jack') {
      if (sel) return void plugInto(sel.cord, sel.end, n.id);
      return UI.say(n.capped && !Graph.capOpen(level(), S().board) ? 'Capped. It opens when every other bulb is burning.' : `An empty ${n.shape} socket. Pick up a ${n.shape} plug first.`);
    }
    if (n?.type === 'bulb') UI.say(evaluate().lit.includes(n.id) ? 'Warm to the touch.' : 'Cold. No signal reaches it yet.');
    Board.select(null);
  }

  function giveHint() {
    if (locked()) return;
    if (S().ejected) return UI.say('The tape is out. Press play to put it back.');
    const lv = level(), b = S().board, sol = lv.solution;
    for (const [id, want] of Object.entries(sol.rot)) {
      const n = lv.nodes.find(n => n.id === id), now = Graph.arms(n, b.rot[id]).sort().join('');
      const ok = typeof want === 'number' ? now === Graph.arms(n, want).sort().join('') : [...want].every(s => now.includes(s));
      if (!ok) { Board.hint('rotor', id); return UI.say('This switch is facing the wrong way.'); }
    }
    for (const [cord, want] of Object.entries(sol.cords)) {
      for (let i = 0; i < 2; i++) {
        if (b.cords[cord][i] === want[i]) continue;
        const target = lv.nodes.find(n => n.id === want[i]);
        const holder = lv.cords.flatMap(c => [0, 1].map(e => ({ c: c.id, e }))).find(h => b.cords[h.c][h.e] === want[i]);
        if (holder) { Board.hint('plug', holder.c, holder.e); return UI.say('This plug is in a socket another cord needs. Pull it out.'); }
        if (target.capped && !Graph.capOpen(lv, b)) continue;
        Board.hint('plug', cord, i); Board.hint('jack', want[i]); return UI.say('This plug belongs in the socket that is flashing.');
      }
    }
    UI.say('Everything looks right. Try turning the last switch you touched.');
  }

  /* ---- deck ---- */
  const memory = () => S().ended ? [CONFIG.audio.song] : [...S().heard].sort((a, b) => a - b).map(n => CONFIG.audio.fragments[n]);
  function deck(button) {
    Sound.unlock(); Sound.sfx.clunk();
    if (button === 'play') {
      if (S().ejected) { S().ejected = false; Sound.sfx.insert(); commit(); }
      if (memory().length) Sound.play(memory()); else UI.say('Nothing on the tape yet. Light a bulb.');
    } else if (button === 'stop') Sound.stop();
    else if (button === 'rew') {
      Sound.stop(); UI.rewind();
      UI.say(memory().length ? 'Rewound. Press play to hear what you have found.' : 'Already at the start.');
    } else if (button === 'eject') {
      Sound.stop();
      if (!S().ejected) { S().ejected = true; commit(); UI.note('label'); }
      else { S().ejected = false; Sound.sfx.insert(); commit(); }
    }
    UI.deck(S(), evaluate(), S().ended); Store.save();
  }

  /* ---- shell ---- */
  function setPaused(p) { paused = p; Sound.pause(p); UI.pause(p); }
  function restart() {
    timers.forEach(clearTimeout); timers = []; Sound.stop(); Sound.pause(false); paused = false;
    Store.reset(); UI.clear(); loadStage(); UI.start(false);
  }
  function begin() {
    Sound.unlock(); Sound.setVolume(S().volume, S().muted); Sound.sfx.insert();
    S().started = true; Store.save(); UI.clear();
    if (S().ended) return ending(false);
    loadStage();
    if (S().solved) later(() => UI.card(level().done, 'Follow the signal', nextStage), 500);
  }

  function init() {
    Board.mount($('board'), $('tree'));
    UI.init({ begin, deck, restart, hint: giveHint, pause: setPaused,
      reset() { if (locked()) return; Sound.sfx.clunk(); S().board = Graph.initialState(level()); Board.build(level(), S().board, $('stage').getBoundingClientRect(), restoredBefore()); commit(); UI.say('Puzzle reset.'); },
      volume(v, m) { S().volume = v; S().muted = m; Sound.setVolume(v, m); Store.save(); },
      openCoupon() { if (!S().ended) return; Sound.sfx.plug(); UI.coupon(); },
      keep() { S().kept = true; Store.save(); UI.keepsake(); },
      replay() { Sound.unlock(); Sound.play([CONFIG.audio.song]); }
    });
    bindBoard();
    loadStage(); UI.start(S().started);
    let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => {
      if (S().ended && S().started) Board.finale($('stage').getBoundingClientRect(), false);
      else { press = null; loadStage(); }
    }, 180); });
  }
  window.Game = { init };
  init();
})();
