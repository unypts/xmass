/* PUZZLE DEFINITIONS
 * Positions are grid units (x: -2..2, y: 0 top .. 7 bottom).
 * Rotor shapes: I = straight, L = elbow, T = tee. `rot` = quarter turns clockwise.
 *   diode: side (at rot 0) where the signal is allowed IN. locked: cannot turn.
 * Wires are fixed: ["node.SIDE","node"]; SIDE only matters on rotors.
 * Cords are movable: two plugs, each with a shape; `at` is the jack it starts in (or null).
 * solution: one known answer, used by hints and by tools/solve.js.
 */
(function (root) {
  const rotor = (id, x, y, shape, rot, extra) => Object.assign({ id, type: 'rotor', x, y, shape, rot }, extra);
  const jack = (id, x, y, shape, extra) => Object.assign({ id, type: 'jack', x, y, shape }, extra);
  const bulb = (id, x, y, n) => ({ id, type: 'bulb', x, y, n });
  const src = (y) => ({ id: 'deck', type: 'source', x: 0, y });
  const cord = (id, color, a, b) => ({ id, color, ends: [a, b] });
  const end = (shape, at, rx, ry) => ({ shape, at, rest: [rx, ry] });

  const LEVELS = [
    {
      name: 'The first connection',
      intro: 'Tap the brass switch to turn it. Then drag the loose plug into the empty socket.',
      done: 'One small light. You remember this part.',
      nodes: [src(5.6), rotor('r1', 0, 4.1, 'I', 1), jack('j1', -.5, 2.8, 'round'), jack('j2', .5, 1.6, 'round'), bulb('b1', 0, .3, 0)],
      wires: [['deck', 'r1.S'], ['r1.N', 'j1'], ['j2', 'b1']],
      cords: [cord('c1', 'burgundy', end('round', 'j1', -1.2, 3.6), end('round', null, 1.25, 3.0))],
      solution: { rot: { r1: 0 }, cords: { c1: ['j1', 'j2'] } }
    },
    {
      name: 'The tangle',
      intro: 'A three-way switch splits the signal. One cord is plugged in the wrong place.',
      done: 'The branches are talking to each other again.',
      nodes: [src(6), rotor('t1', 0, 4.6, 'T', 3), rotor('t2', 0, 2.5, 'T', 0), rotor('l1', 1.3, 2.0, 'I', 1),
        jack('j1', 1.15, 4.1, 'round'), jack('j2', 1.55, 3.05, 'round'), jack('j3', -1.35, 3.7, 'round'), jack('jd', -1.55, 4.75, 'round'),
        bulb('b2', -1.45, 1.6, 1), bulb('b3', 0, .5, 2), bulb('b4', 1.45, .75, 3)],
      wires: [['deck', 't1.S'], ['t1.N', 't2.S'], ['t1.E', 'j1'], ['t1.W', 'jd'], ['t2.N', 'b3'], ['t2.W', 'b2'],
        ['j2', 'l1.S'], ['l1.N', 'b4']],
      cords: [cord('c1', 'green', end('round', 'j1', .9, 5.3), end('round', 'j3', -.8, 3.4))],
      solution: { rot: { t1: 0, t2: 2, l1: 0 }, cords: { c1: ['j1', 'j2'] } }
    },
    {
      name: 'The interference',
      intro: 'The arrow only lets the signal in one side. Bolted switches will not turn. Close a loop and it shorts.',
      done: 'Under the hiss, somebody is humming.',
      nodes: [src(6.4), rotor('d1', 0, 5.2, 'T', 3, { diode: 'E' }), rotor('k1', -1.45, 4.3, 'L', 0, { locked: true }),
        rotor('k2', 0, 4.05, 'I', 1, { locked: true }), rotor('r3', -1.45, 2.75, 'L', 0), rotor('r4', 1.45, 2.45, 'L', 1),
        { id: 'h', type: 'hub', x: 0, y: 1.85 },
        jack('jo', 1.45, 4.5, 'round'), jack('jh', .65, 3.05, 'square'), jack('jr', 1.55, 3.55, 'square'),
        bulb('b5', -1.65, 1.15, 4), bulb('b6', -.65, .55, 5), bulb('b7', .65, .55, 6), bulb('b8', 1.65, 1.1, 7)],
      wires: [['deck', 'd1.S'], ['d1.W', 'k1.E'], ['d1.N', 'k2.S'], ['k2.N', 'h'], ['k1.N', 'r3.S'], ['r3.W', 'b5'],
        ['r3.E', 'h'], ['d1.E', 'jo'], ['jh', 'h'], ['jr', 'r4.S'], ['h', 'r4.W'], ['h', 'b6'], ['h', 'b7'], ['r4.N', 'b8']],
      cords: [cord('c1', 'gold', end('round', 'jo', .95, 5.6), end('square', 'jr', .9, 3.8))],
      solution: { rot: { d1: 1, r3: 2, r4: 3 }, cords: { c1: ['jo', 'jh'] } }
    },
    {
      name: 'The final connection',
      intro: 'The whole tree. The star at the top stays capped until every other light is burning.',
      done: 'There it is.',
      finalBulb: 'b14',
      nodes: [src(7.3),
        rotor('a', 0, 6.3, 'T', 3, { diode: 'E' }), rotor('b', -1.45, 5.75, 'L', 1), rotor('c', -1.45, 4.35, 'T', 2, { locked: true }),
        rotor('e', 1.45, 5.75, 'L', 0), rotor('f', 1.45, 4.35, 'T', 2), rotor('k', -.85, 2.15, 'T', 1), rotor('m', .85, 2.15, 'T', 3),
        { id: 'g', type: 'hub', x: 0, y: 3.35 },
        jack('j1', -.8, 3.55, 'round'), jack('j2', .8, 3.55, 'round'), jack('j3', 0, 4.65, 'square'), jack('j4', -1.75, 3.0, 'round'),
        jack('j8', -.65, 5.05, 'round'), jack('j6', .42, 1.25, 'round'), jack('j7', -.42, 1.0, 'square', { capped: true }),
        bulb('b9', -1.9, 1.9, 8), bulb('b10', 1.95, 3.2, 9), bulb('b11', 0, 2.35, 10), bulb('b12', -1.25, .85, 11),
        bulb('b13', 1.35, .95, 12), bulb('b14', 0, 0, 13)],
      wires: [['deck', 'a.S'], ['a.W', 'b.E'], ['a.E', 'e.W'], ['b.N', 'c.S'], ['c.N', 'j1'], ['c.W', 'j8'], ['e.N', 'f.S'],
        ['f.N', 'j2'], ['f.E', 'b10'], ['j3', 'g'], ['j4', 'b9'], ['g', 'b11'], ['g', 'k.S'], ['g', 'm.S'],
        ['k.N', 'b12'], ['k.E', 'm.W'], ['m.E', 'b13'], ['m.N', 'j6'], ['j7', 'b14']],
      cords: [
        cord('c1', 'burgundy', end('round', 'j1', -1.0, 4.9), end('round', 'j2', -1.9, 3.7)),
        cord('c2', 'green', end('round', null, 1.9, 4.9), end('square', null, .8, 5.1)),
        cord('c3', 'gold', end('round', null, 1.0, .25), end('square', null, -1.0, .15))],
      solution: { rot: { a: 1, b: 0, e: 3, f: 0, k: 2, m: 0 }, cords: { c1: ['j1', 'j4'], c2: ['j2', 'j3'], c3: ['j6', 'j7'] } }
    }
  ];
  root.LEVELS = LEVELS;
  if (typeof module !== 'undefined') module.exports = LEVELS;
})(typeof window !== 'undefined' ? window : globalThis);
