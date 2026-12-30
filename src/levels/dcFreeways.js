// Washington's freeways in the air: the Southwest and Southeast Freeways from the Case Bridge to the Navy Yard, the 14th Street bridges, the
// Roosevelt Bridge and the knot of ramps by the Kennedy Center. The decks, piers, traffic and their fall are freeway.js's; how high each
// lies was worked out beforehand (tools/build_dc_freeways.py -> assets/levels/dc_freeways.json). Here: their lamps, the green signs over them,
// and the mouths of the tunnels under the Mall. +X east, -Z north.
import { raiseFreeways } from './freeway.js';
import { corners, smooth, words } from './dcMason.js';
import { LEVEL_KIT as LK } from './chicago.js';

// where a sign's gantry stands, which way the traffic under it goes ([dx, dz]), and what it says: the exits as they are
const GREEN = '#0f5b38', PALE = '#f2f4ee';
const SIGNS = [
  [86, 119, [1, 0], ['7th Street Southwest\nWaterfront', 'East 395\nThe Capitol']], [150, 121, [1, 0], ['South 695\nNavy Yard', 'North 395\nMassachusetts Avenue']], [250, 122, [1, 0], ['C Street Southwest\nThe Capitol', 'To East 695\nAnacostia']],
  [205, 119, [-1, 0], ['12th Street\nDowntown', 'South 395\nRichmond']], [120, 117, [-1, 0], ['Maine Avenue\nPotomac Park', '14th Street Bridge\nRichmond']], [420, 156, [-1, 0], ['South Capitol Street\nNationals Park', 'North 395\nDowntown']],
  [380, 150, [1, 0], ['8th Street Southeast\nBarracks Row', 'East 695\nAnnapolis']], [10, 146, [0.7, -0.7], ['Maine Avenue\nThe Wharf', '12th Street\nDowntown']], [-110, 203, [1, -0.3], ['14th Street\nWhite House', 'East 395\nThe Capitol']], [-60, 206, [-1, 0], ['Potomac Park\nJefferson Memorial', 'South 1\nNational Airport']],
  [-420, -114, [1, 0], ['Constitution Avenue\nLincoln Memorial', 'E Street Northwest\nWhite House']], [-395, -150, [0, -1], ['Virginia Avenue\nKennedy Center', 'Whitehurst Freeway\nGeorgetown']],
];
// the tunnels' mouths: [x, z, which way they look (radians, 0: +x, on toward -z), width, openings, name, depth]
const MOUTHS = [[103.6, 100, -Math.PI / 2, 9, 2, '9TH STREET TUNNEL', 1.7], [296.4, 56, -Math.PI / 2 - 0.2, 15, 3, '3RD STREET TUNNEL', 3]];

/** c: { K, scene, world, buildings, grid, animators, roads, isWater, splash, bounds, lite, wetFar, mats }; J: dc_freeways.json. */
export function buildFreeways(c, J) {
  const signs = SIGNS.map(([x, z, d, t]) => ({ x, z, d, t, done: false })), found = new Map();
  /** Which of the signs stand on deck D, at which of its points. */
  const on = (D) => {
    let l = found.get(D); if (l) return l; found.set(D, l = new Map()); if (c.lite) return l;
    for (const s of signs) { if (s.done || D.hw < 1.5) continue; let b = -1, best = 3.2; for (let i = 3; i < D.P.length - 3; i++) { const p = D.P[i], q = D.P[i + 1], d = Math.hypot(p[0] - s.x, p[1] - s.z); if (d < best && (q[0] - p[0]) * s.d[0] + (q[1] - p[1]) * s.d[1] > 0.7) { best = d; b = i; } } if (b >= 0) { s.done = true; l.set(b, s); } }
    return l;
  };
  const board = (G, name, p, q, y0, y1) => { const g = G.sign, v = g.pos.length / 3, l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, nx = -(q[2] - p[2]) / l, nz = (q[0] - p[0]) / l, uv = corners(name); [[p, y0], [q, y0], [q, y1], [p, y1]].forEach(([a, y], k) => { g.pos.push(a[0], y, a[2]); g.nor.push(nx, 0, nz); g.uv.push(uv[k][0], uv[k][1]); }); g.idx.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  const dress = ({ D, i, at, box, G, side }) => {
    const y = D.h[i], p = D.P[i], q = D.P[Math.min(D.P.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, cx = -(q[1] - p[1]) / l, cz = (q[0] - p[0]) / l, stand = (o, w, y0, h, d) => { const a = at(i, o, 0); box(G.concrete, a[0], y0, a[2], w, h, d, cx, cz); };
    // a tall lamp on the parapet, its arm out over the lanes
    if (!c.lite && y > 0.9 && i % 9 === 4) { const e = side[1][i] ? 1 : side[0][i] ? -1 : 0; if (e) { stand(e * (D.hw + 0.06), 0.07, y, 2.5, 0.07); const a = at(i, e * (D.hw - 0.42), 0); box(G.concrete, a[0], y + 2.46, a[2], 1.0, 0.045, 0.05, cx, cz); const b = at(i, e * (D.hw - 0.95), 0); box(G.white, b[0], y + 2.41, b[2], 0.3, 0.05, 0.13, cx, cz); } }
    const s = on(D).get(i); if (!s) return;
    // the green signs on their gantry
    const O = D.hw + 0.12, Y = y + 1.72; for (const e of [-1, 1]) stand(e * O, 0.12, y, 2.75, 0.12); for (const k of [2.0, 2.66]) stand(0, O * 2, y + k, 0.06, 0.06); for (let k = -3; k <= 3; k++) stand(k * O / 3.5, 0.04, y + 2.0, 0.66, 0.04);
    s.t.forEach((t, k) => {
      const w = Math.min(2.5, O * 0.94), o = (k ? 1 : -1) * O * 0.49, name = words(t, PALE, GREEN, { h: 64, edge: PALE, font: '500 %px "Helvetica Neue", Arial, sans-serif', size: 0.72, w: 160 }), f = (u) => { const a = at(i, u, 0); return [a[0] - cz * 0.08, 0, a[2] + cx * 0.08]; };
      board(G, name, f(o - w / 2), f(o + w / 2), Y, Y + 0.98);
      const g = (u) => { const a = at(i, u, 0); return [a[0] - cz * 0.05, 0, a[2] + cx * 0.05]; }; board(G, words('', PALE, '#8f9496', { key: 'back' }), g(o + w / 2), g(o - w / 2), Y, Y + 0.98);
    });
  };
  const fw = raiseFreeways({ ...c, ways: [], streets: c.roads, dress, most: 150, mats: { ...c.mats, sign: smooth() },
    lines: J.ways.map((w) => ({ pts: w.p, h: w.p.map((p) => p[2]), hw: w.hw, own: false })) });
  // (the ground under them: gravel and asphalt, not the city's paving)
  for (const D of fw.decks) { let run = []; const lay = () => { if (run.length > 1) c.addBatch(LK.ribbon(run, -D.hw, D.hw, 0.033), c.mats.under); run = []; }; D.P.forEach((p, i) => { if (D.h[i] > 0.12 && p[0] > c.bounds.minX && p[0] < c.bounds.maxX && p[1] > c.bounds.minZ && p[1] < c.bounds.maxZ && !c.isWater(p[0], p[1])) run.push(p); else lay(); }); lay(); }
  return fw;
}
/** The tunnels' mouths, as structures: a long low head wall of concrete, its openings dark. */
export function tunnelMouths(S) {
  for (const [x, z, ry, W, n, name, T] of MOUTHS) S.put('tunnel_mouth_' + name.slice(0, 3).toLowerCase(), name.replace(/\w+/g, (w) => w[0] + w.slice(1).toLowerCase()), x, z, [T, W, 2.25], (m) => { // (its front to +x)
    const f = T / 2, C = 'concrete', w = (W - 0.5) / n, H = 1.62; m.box(C, T, 2.1 - H, W, 0, H, 0, 'nsw').box(C, 0.4, 2.1, W, -f + 0.2, 0, 0, 't').box('granite', T + 0.1, 0.13, W + 0.12, 0, 2.1, 0);
    for (let k = 0; k <= n; k++) m.box(C, T - 0.4, H, 0.5, 0.2, 0, -W / 2 + 0.25 + k * w, 't');
    for (let k = 0; k < n; k++) { const a = -W / 2 + 0.5 + k * w, b = a + w - 0.5; m.wall(0x0a0b0c, [-f + 0.42, b], [-f + 0.42, a], 0, H).quad(0x101214, [-f, H - 0.01, a], [f - 0.2, H - 0.01, a], [f - 0.2, H - 0.01, b], [-f, H - 0.01, b]).box(0xf2d79a, T * 0.5, 0.02, 0.1, 0.2, H - 0.06, (a + b) / 2); m.pic('hazard', [f + 0.004, a + 0.02], [f + 0.004, a - 0.2], 0.1, 0.7); }
    m.pic(words(name, '#4a4843', '#aaa498', { font: '600 %px Georgia, serif' }), [f + 0.01, W * 0.2], [f + 0.01, -W * 0.2], 1.68, 2.04); if (!m.far) { m.box(0x4b4f50, 0.04, 0.04, W, f - 0.1, 2.62, 0); for (let k = 0; k <= W; k++) m.box(0x4b4f50, 0.04, 0.42, 0.04, f - 0.1, 2.22, -W / 2 + k * (W - 0.1) / Math.floor(W)); }
  }, { ry, hp: 30, tile: S.lite ? 'rail' : 'rail' + Math.floor((x + 480) / 240), H: 3, tint: 0xaaa498, phone: true });
}
