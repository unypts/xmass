/* AUDIO MANAGEMENT — music from files, machine noises synthesised live. Nothing plays before unlock(). */
(function () {
  let ctx, master, music, fx, analyser, noise, humGain, whirGain, crackleTimer;
  const buffers = {}, tags = {};
  let current = null, queue = [], token = 0, paused = false, volume = .8, muted = false, onChange = () => {};

  function unlock() {
    if (ctx) { if (!paused) ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.connect(ctx.destination);
    analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.connect(master);
    music = ctx.createGain(); music.connect(analyser);
    fx = ctx.createGain(); fx.gain.value = .7; fx.connect(analyser);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ambience(); apply();
  }
  function apply() {
    if (master) master.gain.value = muted ? 0 : volume;
    Object.values(tags).forEach(t => t.volume = muted ? 0 : volume);
  }
  function noiseSrc(type, freq, q, gain, dest) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = gain;
    s.connect(f).connect(g).connect(dest); return { s, f, g };
  }
  function ambience() {
    const wind = noiseSrc('lowpass', 240, .7, .05, master); wind.s.start();
    const lfo = ctx.createOscillator(), amt = ctx.createGain(); lfo.frequency.value = .07; amt.gain.value = 90;
    lfo.connect(amt).connect(wind.f.frequency); lfo.start();
    const hiss = noiseSrc('highpass', 5200, .5, .006, master); hiss.s.start();
    humGain = ctx.createGain(); humGain.gain.value = 0; humGain.connect(master);
    [[55, 1], [110, .35], [220, .08]].forEach(([f, a]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g).connect(humGain); o.start(); });
    const whir = noiseSrc('bandpass', 900, 3, 0, master); whirGain = whir.g; whir.s.start();
    crackleTimer = setInterval(() => { if (!paused && ctx.state === 'running' && Math.random() < .5) burst(1500 + Math.random() * 3000, .012, .03 + Math.random() * .05, 0); }, 260);
  }
  function burst(freq, dur, gain, delay = 0, type = 'bandpass') {
    if (!ctx) return;
    const t = ctx.currentTime + delay, n = noiseSrc(type, freq, 1.4, 0, fx);
    n.g.gain.setValueAtTime(gain, t); n.g.gain.exponentialRampToValueAtTime(.001, t + dur);
    n.s.start(t, Math.random()); n.s.stop(t + dur + .02);
  }
  function tone(freq, dur, gain, delay = 0, type = 'sine', slide) {
    if (!ctx) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(fx); o.start(t); o.stop(t + dur + .02);
  }
  const sfx = {
    insert() { burst(700, .08, .5); tone(120, .12, .4, 0, 'triangle', 70); burst(2200, .04, .4, .22); tone(90, .1, .3, .22); },
    clunk() { burst(1800, .035, .5); tone(150, .09, .35, .01, 'triangle', 80); },
    rotate() { burst(3200, .022, .35); burst(2400, .03, .4, .09); tone(320, .05, .08, .09, 'square'); },
    plug() { burst(4000, .02, .4); tone(190, .09, .3, .02, 'triangle', 110); },
    unplug() { burst(2600, .03, .3); tone(110, .06, .2, 0, 'triangle', 180); },
    reject() { tone(140, .14, .18, 0, 'square'); tone(104, .2, .18, .1, 'square'); },
    zap() { for (let i = 0; i < 9; i++) burst(2500 + Math.random() * 3000, .03, .45, i * .035, 'highpass'); tone(60, .35, .2, 0, 'sawtooth'); },
    power() { tone(80, .5, .14, 0, 'sine', 240); },
    ignite(i = 0) { const d = i * .14; burst(6000, .05, .12, d); tone([587, 659, 740, 880, 988][i % 5] * 2, .8, .07, d); }
  };

  /* ---- files ---- */
  async function fetchBuffer(url) {
    if (!(url in buffers)) buffers[url] = fetch(url).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).catch(() => null);
    return buffers[url];
  }
  function stop() {
    token++; queue = [];
    if (current) { const c = current; current = null; c(); }
    onChange(false);
  }
  async function next(mine) {
    if (mine !== token) return;
    const url = queue.shift();
    if (!url) { current = null; onChange(false); return; }
    const done = () => { if (mine === token) next(mine); };
    const buf = ctx ? await fetchBuffer(url) : null;
    if (mine !== token) return;
    onChange(true);
    if (buf) {
      const s = ctx.createBufferSource(); s.buffer = buf; s.connect(music); s.onended = done; s.start();
      current = () => { s.onended = null; try { s.stop(); } catch {} };
    } else {                       // opened straight from disk (file://): fetch is blocked, <audio> still works
      const a = tags[url] || (tags[url] = new Audio(url));
      a.currentTime = 0; apply(); a.onended = done; if (!paused) a.play().catch(() => done());
      current = () => { a.onended = null; a.pause(); };
      current.tag = a;
    }
  }
  function play(urls) { stop(); queue = urls.slice(); const mine = token; current = () => {}; next(mine); }
  function enqueue(urls) { if (current) queue.push(...urls); else play(urls); }

  const data = new Uint8Array(512);
  window.Sound = {
    unlock, sfx, play, enqueue, stop,
    onChange(f) { onChange = f; },
    get playing() { return !!current; },
    setVolume(v, m) { volume = v; muted = m; apply(); },
    hum(level) { if (humGain) humGain.gain.setTargetAtTime(level * .025, ctx.currentTime, .3); },
    reels(on) { if (whirGain) whirGain.gain.setTargetAtTime(on ? .012 : 0, ctx.currentTime, .1); },
    level() {
      if (!analyser || paused) return 0;
      if (current?.tag) return muted ? 0 : .25 + Math.random() * .35;
      analyser.getByteTimeDomainData(data);
      let s = 0; for (const v of data) s += (v - 128) ** 2;
      return Math.min(1, Math.sqrt(s / data.length) / 40);
    },
    pause(p) { paused = p; if (ctx) p ? ctx.suspend() : ctx.resume(); if (current?.tag) p ? current.tag.pause() : current.tag.play(); }
  };
})();
