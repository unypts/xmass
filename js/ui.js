/* UI — everything that is not the circuit: deck, notes, overlays, snow. */
(function () {
  const $ = id => document.getElementById(id);
  let on = {}, sayTimer, needle = 0, snowBoost = 0, reelAngle = 0, spin = 0;

  const NOTES = {
    note: 'Some things just need\nto be connected again.',
    label: 'Side A, in blue pen:\n"Christmas. Don\'t record over."',
    photo: 'On the back:\n"The year the lights kept going out, and nobody minded."',
    ornament: 'A glass bird, one wing glued back on. Somebody took care doing it.',
    gift: 'A tag, no name yet: "Not until the tree is singing."',
    deck: 'The play key is worn pale. Someone pressed it many, many times.'
  };

  function modal(html, cls) {
    const m = $('modal');
    m.className = 'show ' + (cls || ''); m.querySelector('.sheet').innerHTML = html;
    setTimeout(() => m.querySelector('button')?.focus(), 60);
    return m;
  }
  const close = () => { $('modal').className = ''; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function note(key) {
    modal(`<p class="hand">${esc(NOTES[key]).replace(/\n/g, '<br>')}</p><button class="tag" data-close>Put it back</button>`, 'paper');
  }

  function couponHTML() {
    const c = CONFIG.coupon;
    return `<div class="coupon"><p class="to">For ${esc(CONFIG.recipient)}</p><h2>${esc(c.title)}</h2>
      <p class="lead">This card is redeemable for</p><p class="offer">${esc(c.offer)}</p><p class="valid">${esc(c.valid)}</p>
      ${CONFIG.message ? `<p class="hand msg">${esc(CONFIG.message)}</p>` : ''}${CONFIG.from ? `<p class="hand from">From ${esc(CONFIG.from)}</p>` : ''}</div>`;
  }

  function init(handlers) {
    on = handlers;
    $('start-btn').onclick = () => { $('start').classList.remove('show'); on.begin(); };
    document.querySelectorAll('[data-deck]').forEach(b => b.onclick = () => on.deck(b.dataset.deck));
    $('hint').onclick = () => on.hint();
    $('reset').onclick = () => on.reset();
    $('pause').onclick = () => on.pause(true);
    $('resume').onclick = () => on.pause(false);
    let armed = false;
    $('restart').onclick = e => {                      // two presses, so a stray tap cannot wipe a game
      if (!armed) { armed = true; e.target.textContent = 'Press again to erase progress'; setTimeout(() => { armed = false; e.target.textContent = 'Start over'; }, 3000); return; }
      armed = false; e.target.textContent = 'Start over'; on.restart();
    };
    const vol = $('volume'), mute = $('mute');
    const paint = () => { mute.textContent = Store.data.muted ? 'Sound off' : 'Sound on'; mute.setAttribute('aria-pressed', Store.data.muted); };
    vol.value = Store.data.volume * 100; paint();
    vol.oninput = () => { on.volume(vol.value / 100, false); paint(); };
    mute.onclick = () => { on.volume(Store.data.volume, !Store.data.muted); paint(); };
    document.querySelectorAll('[data-note]').forEach(b => b.onclick = () => note(b.dataset.note));
    $('envelope').onclick = () => on.openCoupon();
    $('modal').addEventListener('click', e => {
      if (e.target.id === 'modal' || e.target.closest('[data-close]')) close();
      if (e.target.closest('#keep')) { close(); on.keep(); }
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') { close(); Board.select(null); } });
    $('again').onclick = () => on.replay();
    $('view').onclick = () => on.openCoupon();
    Sound.onChange(playing => { document.body.classList.toggle('playing', playing); Sound.reels(playing); });
    snow(); meter();
  }

  function meter() {
    const n = $('needle'), reels = document.querySelectorAll('.reel');
    (function tick() {
      needle += (Sound.level() - needle) * .2;
      n.setAttribute('transform', `rotate(${-46 + needle * 92} 50 58)`);
      spin += ((Sound.playing ? 3 : 0) - spin) * .06;
      if (spin > .02 || spin < -.02) { reelAngle += spin; reels.forEach(r => r.style.transform = `rotate(${reelAngle}deg)`); }
      requestAnimationFrame(tick);
    })();
  }
  function snow() {
    const c = $('snow'), x = c.getContext('2d');
    const flakes = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), r: .5 + Math.random() * 1.6, v: .0006 + Math.random() * .0012, p: Math.random() * 7 }));
    (function tick(t = 0) {
      if (c.width !== c.clientWidth) { c.width = c.clientWidth; c.height = c.clientHeight; }
      x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#e9e4d6';
      flakes.slice(0, snowBoost ? 130 : 55).forEach(f => {
        if (!Anim.reduced) f.y = (f.y + f.v * (1 + snowBoost * .4)) % 1;
        x.globalAlpha = .35 + f.r / 4; x.beginPath(); x.arc((f.x + Math.sin(t / 1600 + f.p) * .02) * c.width, f.y * c.height, f.r, 0, 7); x.fill();
      });
      requestAnimationFrame(tick);
    })();
  }

  window.UI = {
    init, note,
    start(resume) {
      $('start').classList.add('show');
      $('start-btn').textContent = resume ? 'Press play to continue' : 'Press play';
    },
    stage(level, i) { $('stage-name').textContent = level.name; $('stage-intro').textContent = level.intro; },
    hush() { $('say').classList.remove('show'); },
    say(text) { const s = $('say'); s.textContent = text; s.classList.add('show'); clearTimeout(sayTimer); sayTimer = setTimeout(() => s.classList.remove('show'), 3600); },
    progress(n) {
      $('count').textContent = `${n} of 14 lights`;
      $('pips').innerHTML = Array.from({ length: 14 }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('');
    },
    deck(state, result, finished) {
      document.body.classList.toggle('ejected', state.ejected);
      const lamp = $('lamp');
      lamp.className = result.short ? 'short' : (finished || result.live.size) && !state.ejected ? 'on' : '';
    },
    rewind() { reelAngle -= 1080; document.querySelectorAll('.reel').forEach(r => { r.style.transition = 'transform .9s ease-in-out'; r.style.transform = `rotate(${reelAngle}deg)`; setTimeout(() => r.style.transition = '', 950); }); },
    card(line, action, then) {
      const m = $('card'); $('card-line').textContent = line; const b = $('card-btn'); b.textContent = action;
      m.classList.add('show'); b.onclick = () => { m.classList.remove('show'); then(); };
    },
    pause(p) { $('paused').classList.toggle('show', p); if (p) $('resume').focus(); },
    finale(animate) {
      snowBoost = 1;
      document.body.classList.add('finale'); if (animate) document.body.classList.add('pulling'); 
      $('stage-name').textContent = 'Connected'; $('stage-intro').textContent = 'Every light is home.';
    },
    envelope() { $('envelope').classList.add('show'); if (Store.data.kept) this.keepsake(); },
    coupon() {
      modal(`${couponHTML()}<button class="tag" id="keep">Keep this memory</button>`, 'gift');
    },
    keepsake() { document.body.classList.add('kept'); $('keepsake').classList.add('show'); },
    clear() {
      snowBoost = 0; close();
      document.body.classList.remove('finale', 'pulling', 'kept', 'playing');
      ['card', 'paused', 'envelope', 'keepsake', 'say', 'start'].forEach(id => $(id).classList.remove('show'));
    }
  };
})();
