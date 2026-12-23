/* ANIMATION — cable geometry and the little springs that make cords swing. */
(function () {
  const V = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
  const f = n => n.toFixed(1);
  /* Fixed wire: leaves a switch straight out of its side, otherwise droops with gravity. */
  function wire(a, b) {
    const d = Math.hypot(b.x - a.x, b.y - a.y), k = Math.min(90, d * .42);
    const ctl = (p, o) => p.side ? [p.x + V[p.side][0] * k, p.y + V[p.side][1] * k] : [p.x + (o.x - p.x) * .25, p.y + (o.y - p.y) * .25 + Math.min(34, d * .16)];
    const c = ctl(a, b), e = ctl(b, a);
    return `M${f(a.x)} ${f(a.y)}C${f(c[0])} ${f(c[1])} ${f(e[0])} ${f(e[1])} ${f(b.x)} ${f(b.y)}`;
  }
  const hang = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + Math.max(24, 95 - Math.hypot(b.x - a.x, b.y - a.y) * .25) });
  const cordPath = (a, b, m) => `M${f(a.x)} ${f(a.y)}C${f(a.x + (m.x - a.x) * .5)} ${f(m.y)} ${f(b.x + (m.x - b.x) * .5)} ${f(m.y)} ${f(b.x)} ${f(b.y)}`;

  class Spring {
    constructor(p) { this.x = p.x; this.y = p.y; this.vx = this.vy = 0; }
    step(t) {
      this.vx = (this.vx + (t.x - this.x) * .09) * .82; this.vy = (this.vy + (t.y - this.y) * .09) * .82;
      this.x += this.vx; this.y += this.vy;
      return Math.abs(this.vx) + Math.abs(this.vy) > .08;
    }
  }
  window.Anim = { wire, hang, cordPath, Spring, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
})();
