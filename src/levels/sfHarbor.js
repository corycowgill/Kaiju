// What floats on San Francisco Bay: the marinas at South Beach, Pier 39 and the Wharf with their docks and boats, the fishing fleet in the
// lagoon, the sea lions on K-Dock, the houseboats of Mission Creek, the old ships at Hyde Street Pier, and what is under way out on the
// water. The docks and berths come from the survey (sf_parks.json harbor, tools/build_sf_harbor.py); the boats are drawn here with sfPaint.
//
// The moored boats: one instanced draw a kind and a harbour. A kaiju that wades into one, or a blast, rolls it over and it goes down.
// Units: .2 u a metre. A boat is drawn about its own middle, bow +x, y 0 its waterline; the water lies at .2.
import * as THREE from 'three';
import { Q_LOW } from '../quality.js';
import { Paint, sfStone, smooth, rect } from './sfPaint.js';
import { kayak } from './sfPlaces.js';
import { hash } from './grantPark.js';

const SEA = 0.2, WHITE = smooth(0xe4e3dc), GLASS = smooth(0x1b262c), DECK = smooth(0xc9c5b8), TEAK = smooth(0x9a7650), SPAR = smooth(0xb9bdbd), DARK = smooth(0x22272a);

/** A hull with a sheer, a raked bow and a flat stern; returns its half breadth and the height of its deck at x. */
export function hull(a, c, L, B, H, o = {}) {
  const N = o.n || 7, full = o.full ?? 0.5, stern = o.stern ?? 0.78, rake = o.rake ?? 0.1, sheer = o.sheer ?? 0.3, boot = o.boot ?? smooth(0x7a2f28), y0 = -0.07, yb = o.bootH ?? 0.03;
  const half = (t) => B / 2 * (t < full ? stern + (1 - stern) * Math.sin(t / full * Math.PI / 2) : Math.max(0.012, Math.cos((t - full) / (1 - full) * Math.PI / 2) ** (o.blunt ?? 0.72))), top = (t) => H * (1 + sheer * Math.max(0, (t - 0.3) / 0.7) ** 2 + (o.aft ?? 0.08) * Math.max(0, (0.3 - t) / 0.3) ** 2);
  const st = (t, h) => { const s = Math.max(0, (t - full) / (1 - full)), e = 1 - Math.max(0, Math.min(1, (h - y0) / (top(t) - y0))); return [-L / 2 + L * t - rake * L * s * s * e, h, half(t) * (1 - e * (0.12 + 0.22 * s))]; };
  const row = (h0, h1, col) => { for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, p = st(t0, h0(t0)), q = st(t1, h0(t1)), r = st(t1, h1(t1)), s = st(t0, h1(t0)), m = ([x, y, z]) => [x, y, -z]; a.face(col, p, q, r, s).face(col, m(q), m(p), m(s), m(r)); } const p = st(0, h0(0)), s = st(0, h1(0)); a.face(col, [p[0], p[1], -p[2]], p, s, [s[0], s[1], -s[2]]); };
  row(() => y0, () => yb, boot); if (o.band) { const k = o.bandAt ?? 0.72; row(() => yb, (t) => top(t) * k, c); row((t) => top(t) * k, top, o.band); } else row(() => yb, top, c);
  const d = o.bulwark || 0; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, x0 = -L / 2 + L * t0, x1 = -L / 2 + L * t1, y = top(t0) - d, z = top(t1) - d, b0 = half(t0) - (d ? 0.02 : 0), b1 = Math.max(0.005, half(t1) - (d ? 0.02 : 0)); a.face(o.deck ?? DECK, [x0, y, b0], [x1, z, b1], [x1, z, -b1], [x0, y, -b0]); }
  const at = (x) => Math.max(0, Math.min(1, (x + L / 2) / L)); return { half: (x) => half(at(x)), top: (x) => top(at(x)) - d };
}
/** A cabin: a plan w by d, narrower at its top, a band of windows round it. */
const cabin = (a, c, w, d, h, x, y, o = {}) => { const k = o.in ?? 0.08, R = rect(w, d, x), U = rect(w - k * (o.rake ?? 1.6), d - k, x - k * (o.back ?? 0.3)); a.prism(c, R, y, h, { up: U, top: o.top ?? c }); if (o.win !== 0) { const e = o.win ?? 0.45, s = 1 - (o.lift ?? 0.62), g = (q) => R.map((p, i) => [p[0] + (U[i][0] - p[0]) * q, p[1] + (U[i][1] - p[1]) * q]), out = (l, m) => l.map(([u, v]) => [u + Math.sign(u - x) * m, v + Math.sign(v) * m]); a.prism(o.glass ?? GLASS, out(g(1 - e * 0.5 - s * 0.6), 0.004).map(([u, v]) => [x + (u - x) * 1, v]), y + h * (1 - e - s * 0.5), h * e, { up: out(g(1 - s * 0.5), 0.004) }); } return a; };
const rail = (a, H, x0, x1, h, inn = 0.03, n = 5) => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const p = x0 + (x1 - x0) * i / n, q = x0 + (x1 - x0) * (i + 1) / n; a.limb(SPAR, [p, H.top(p) + h, s * (H.half(p) - inn)], [q, H.top(q) + h, s * (H.half(q) - inn)], 0.005, 0.005, 3).limb(SPAR, [p, H.top(p), s * (H.half(p) - inn)], [p, H.top(p) + h, s * (H.half(p) - inn)], 0.005, 0.005, 3); } };
const sail = (a, c, p, q, r) => a.face(c, p, q, r).face(c, r, q, p);

const L0 = 2.4; // (the length the moored kinds are drawn at)
const KINDS = {
  // a cruising sloop: cabin trunk, cockpit, mast and boom under a cover, the jib rolled up on its stay
  sloop: (a, lite, up = false, cc = 0x2c5a94, hc = 0xe4e3dc, band = 0x2a4a7a) => {
    const H = hull(a, smooth(hc), L0, 0.74, 0.2, { stern: 0.62, full: 0.46, rake: 0.09, boot: smooth(0x3a4a5a), band: smooth(band), bandAt: 0.8, n: lite ? 5 : 7 }), C = smooth(cc);
    cabin(a, WHITE, 0.98, 0.42, 0.1, 0.12, 0.2, { win: 0.42, in: 0.07 }); a.slab(TEAK, 0.01, 0.01, 0, 0).face(smooth(0x8a8478), [-1.02, 0.206, 0.2], [-0.4, 0.206, 0.22], [-0.4, 0.206, -0.22], [-1.02, 0.206, -0.2]);
    if (!lite) { a.box(WHITE, 0.62, 0.05, 0.05, -0.71, 0.2, 0.24).box(WHITE, 0.62, 0.05, 0.05, -0.71, 0.2, -0.24).box(C, 0.18, 0.13, 0.42, -0.42, 0.24); rail(a, H, -1.1, 1.05, 0.09, 0.02, 4); }
    a.limb(SPAR, [0.2, 0.2, 0], [0.2, 3.15, 0], 0.02, 0.013, 5).limb(SPAR, [0.2, 0.5, 0], [-0.86, 0.5, 0], 0.014, 0.012, 4); if (!lite) a.limb(SPAR, [0.2, 1.75, -0.2], [0.2, 1.75, 0.2], 0.008, 0.008, 3).limb(DARK, [-1.16, 0.24, 0], [0.2, 3.13, 0], 0.004, 0.004, 3); for (const s of [-1, 1]) if (!lite) a.limb(DARK, [0.16, 0.22, s * 0.33], [0.2, 1.75, s * 0.2], 0.004, 0.004, 3).limb(DARK, [0.2, 1.75, s * 0.2], [0.2, 3.1, 0], 0.004, 0.004, 3);
    if (up) { const S = smooth(0xecebe4), n = 5; for (let i = 0; i < n; i++) { const y = (t) => 0.55 + 2.5 * t, l = (t) => 1.02 * (1 - t) ** 0.85, b = (t) => 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.15)), p = i / n, q = (i + 1) / n; for (const [c, k] of [[S, 0], [S, 1]]) { const Q = [[0.18, y(p), 0], [0.18 - l(p) * 0.5, y(p), b(p)], [0.18 - l(q) * 0.5, y(q), b(q)], [0.18, y(q), 0]], W = [[0.18 - l(p) * 0.5, y(p), b(p)], [0.18 - l(p), y(p), b(p) * 0.7], [0.18 - l(q), y(q), b(q) * 0.7], [0.18 - l(q) * 0.5, y(q), b(q)]]; a.face(c, ...(k ? Q : [...Q].reverse())).face(c, ...(k ? W : [...W].reverse())); } } sail(a, S, [1.14, 0.3, 0], [0.24, 2.85, 0], [0.1, 0.42, 0.24]); }
    else a.limb(C, [0.16, 0.56, 0], [-0.84, 0.54, 0], 0.045, 0.028, 5).limb(cc === 0x2c5a94 ? C : WHITE, [1.12, 0.3, 0], [0.24, 2.9, 0], 0.02, 0.01, 4);
  },
  sloop2: (a, lite, up = false) => KINDS.sloop(a, lite, up, 0x2f6a4a, 0x22365a, 0xd8d6cc),
  // a motor yacht: house, flying bridge, a mast for the radar
  yacht: (a, lite) => {
    const H = hull(a, WHITE, L0, 0.78, 0.27, { stern: 0.86, full: 0.52, rake: 0.13, sheer: 0.42, boot: smooth(0x24344a), n: lite ? 5 : 8 });
    cabin(a, WHITE, 1.24, 0.58, 0.22, -0.06, 0.27, { rake: 4.4, back: 1.4, win: 0.46 }).box(WHITE, 0.92, 0.02, 0.62, -0.28, 0.49); if (!lite) { cabin(a, WHITE, 0.56, 0.46, 0.09, -0.12, 0.51, { win: 0, rake: 2 }); a.face(GLASS, [0.14, 0.58, 0.2], [0.05, 0.68, 0.18], [0.05, 0.68, -0.18], [0.14, 0.58, -0.2]).face(GLASS, [0.14, 0.58, -0.2], [0.05, 0.68, -0.18], [0.05, 0.68, 0.18], [0.14, 0.58, 0.2]).box(smooth(0x35506e), 0.5, 0.015, 0.5, -0.28, 0.82); for (const s of [-1, 1]) a.limb(SPAR, [-0.5, 0.5, s * 0.24], [-0.46, 0.82, s * 0.22], 0.01, 0.01, 4).limb(SPAR, [-0.08, 0.58, s * 0.22], [-0.08, 0.82, s * 0.22], 0.008, 0.008, 4); a.limb(SPAR, [-0.42, 0.83, 0], [-0.44, 1.12, 0], 0.012, 0.008, 4).box(WHITE, 0.05, 0.03, 0.22, -0.42, 0.95).box(TEAK, 0.3, 0.012, 0.6, -1.02, 0.275); rail(a, H, 0.1, 1.12, 0.1, 0.02, 4); }
  },
  // a small open motorboat
  runabout: (a, lite) => { hull(a, WHITE, L0, 0.82, 0.24, { stern: 0.9, full: 0.5, rake: 0.14, sheer: 0.3, boot: smooth(0x30404a), band: smooth(0xa83a30), n: lite ? 5 : 7, deck: smooth(0xd6d2c6) }); a.face(smooth(0x6e6a60), [-1.0, 0.262, 0.3], [0.2, 0.262, 0.3], [0.2, 0.262, -0.3], [-1.0, 0.262, -0.3]).face(GLASS, [0.36, 0.26, 0.28], [0.2, 0.42, 0.24], [0.2, 0.42, -0.24], [0.36, 0.26, -0.28]).face(GLASS, [0.36, 0.26, -0.28], [0.2, 0.42, -0.24], [0.2, 0.42, 0.24], [0.36, 0.26, 0.28]).box(smooth(0xb9b4a4), 0.16, 0.14, 0.5, -0.12, 0.26).box(smooth(0xb9b4a4), 0.14, 0.14, 0.62, -0.72, 0.26).box(DARK, 0.18, 0.26, 0.2, -1.2, 0.22); },
  // a boat of the crab fleet: high bow, wheelhouse forward of a hatch, mast and boom, poles for the salmon lines
  fish: (a, lite, trim = 0x2f6a86) => {
    const T = smooth(trim), H = hull(a, WHITE, L0, 0.82, 0.27, { stern: 0.7, full: 0.48, rake: 0.05, sheer: 0.62, aft: 0.12, boot: smooth(0x8a3a2c), band: T, bandAt: 0.86, bulwark: 0.07, blunt: 0.6, deck: smooth(0xa88f68), n: lite ? 5 : 8 });
    cabin(a, WHITE, 0.52, 0.44, 0.4, 0.34, 0.24, { win: 0.3, lift: 0.78, in: 0.04, rake: 1, top: T }).box(T, 0.6, 0.025, 0.52, 0.32, 0.63); a.box(smooth(0x8f8876), 0.38, 0.09, 0.34, -0.34, 0.22).limb(TEAK, [0.0, 0.25, 0], [0.0, 1.35, 0], 0.022, 0.014, 5).limb(TEAK, [0, 0.5, 0], [-0.86, 0.78, 0], 0.015, 0.011, 4);
    if (!lite) { for (const s of [-1, 1]) a.limb(TEAK, [0.06, 0.4, s * 0.34], [-0.12, 1.75, s * 0.52], 0.012, 0.007, 4); a.limb(DARK, [0, 1.33, 0], [1.1, 0.5, 0], 0.004, 0.004, 3).limb(DARK, [0, 1.33, 0], [-1.12, 0.32, 0], 0.004, 0.004, 3).box(smooth(0xc8622c), 0.14, 0.1, 0.14, -0.78, 0.22, 0.16).box(smooth(0xc8622c), 0.14, 0.1, 0.14, -0.78, 0.22, -0.06).box(smooth(0x4a4f50), 0.12, 0.12, 0.12, -0.02, 0.22, 0.24); }
  },
  fish2: (a, lite) => KINDS.fish(a, lite, 0x3a7a4a),
  kayak: (a) => kayak(a, 0xe0a81e, L0), kayak2: (a) => kayak(a, 0xc8322a, L0), kayak3: (a) => kayak(a, 0x2f7fb8, L0),
};

// ---- larger craft, at their own size ----
/** A three-deck boat of the Alcatraz run. */
function cruiser(a) {
  hull(a, WHITE, 6.6, 1.86, 0.5, { stern: 0.9, full: 0.6, rake: 0.06, sheer: 0.25, band: smooth(0x24507e), bandAt: 0.62, boot: smooth(0x22344a), n: 9 });
  const B = smooth(0x24507e); cabin(a, WHITE, 4.8, 1.62, 0.5, -0.4, 0.5, { in: 0.06, win: 0.46, rake: 3 }).box(WHITE, 5.1, 0.05, 1.8, -0.5, 1.0); cabin(a, WHITE, 3.7, 1.44, 0.46, -0.5, 1.05, { in: 0.06, win: 0.46, rake: 4 }).box(WHITE, 4.0, 0.04, 1.6, -0.55, 1.51); cabin(a, WHITE, 0.8, 1.0, 0.36, 0.86, 1.55, { in: 0.08, win: 0.5, rake: 2 });
  for (const s of [-1, 1]) { a.box(B, 4.0, 0.03, 0.02, -0.55, 1.78, s * 0.76); for (let i = 0; i < 9; i++) a.box(WHITE, 0.02, 0.24, 0.02, -2.5 + i * 0.36, 1.55, s * 0.76); } a.box(B, 1.7, 0.03, 1.4, -1.5, 2.12).limb(SPAR, [0.7, 1.9, 0], [0.6, 2.6, 0], 0.03, 0.02, 5); for (const x of [-2.2, -0.8]) for (const s of [-1, 1]) a.box(WHITE, 0.03, 0.6, 0.03, x, 1.53, s * 0.64); a.box(DARK, 0.3, 0.42, 0.3, -2.4, 1.55);
}
function tug(a, hc = 0x20262a, house = 0xe0dccf, stack = 0xb8873a) {
  const H = hull(a, smooth(hc), 5.2, 1.7, 0.46, { stern: 0.82, full: 0.55, rake: 0.03, sheer: 0.7, blunt: 0.5, aft: 0.05, bulwark: 0.09, deck: smooth(0x6b5a48), n: 9 }), W = smooth(house); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = -2 + i * 0.68; a.ball(DARK, 0.09, x, 0.36, s * (H.half(x) + 0.02), 1, 1, 0.5, 6); }
  cabin(a, W, 2.2, 0.96, 0.52, -0.05, 0.42, { in: 0.04, win: 0.24, lift: 0.8, rake: 1 }).box(smooth(0xb9b3a2), 2.4, 0.03, 1.1, -0.05, 0.94); cabin(a, W, 0.8, 0.8, 0.5, 0.62, 0.97, { in: 0.05, win: 0.42, lift: 0.8 }).box(smooth(0xb9b3a2), 0.95, 0.03, 0.94, 0.6, 1.47); a.cyl(smooth(stack), 0.17, 0.2, 0.9, 10, -0.42, 0.97).cyl(DARK, 0.175, 0.172, 0.14, 10, -0.42, 1.74).limb(SPAR, [0.12, 1.0, 0], [0.08, 2.5, 0], 0.03, 0.018, 5).limb(SPAR, [0.1, 1.9, -0.25], [0.1, 1.9, 0.25], 0.012, 0.012, 4).box(DARK, 0.3, 0.18, 0.4, -1.6, 0.42).cyl(DARK, 0.13, 0.13, 0.3, 8, 2.0, 0.6);
}
function fireboat(a) {
  const R = smooth(0xa8251f); hull(a, R, 5.4, 1.5, 0.44, { stern: 0.86, full: 0.52, rake: 0.1, sheer: 0.5, band: WHITE, bandAt: 0.86, boot: DARK, n: 9 }); cabin(a, WHITE, 2.4, 1.1, 0.46, -0.2, 0.46, { in: 0.06, win: 0.36, lift: 0.72 }).box(WHITE, 2.6, 0.03, 1.24, -0.2, 0.92); cabin(a, WHITE, 1.0, 0.94, 0.42, 0.4, 0.95, { in: 0.08, win: 0.5 }).box(R, 1.1, 0.03, 1.04, 0.38, 1.37);
  for (const [x, y] of [[1.9, 0.62], [0.36, 1.4], [-0.9, 0.95], [-2.0, 0.46]]) a.cyl(R, 0.06, 0.08, 0.14, 8, x, y).limb(R, [x, y + 0.16, 0], [x + 0.36, y + 0.32, 0], 0.035, 0.028, 6); a.limb(SPAR, [-0.2, 0.95, 0], [-0.3, 2.3, 0], 0.03, 0.02, 5).limb(SPAR, [-0.26, 1.8, -0.28], [-0.26, 1.8, 0.28], 0.014, 0.014, 4).text(0xa8251f, 'SFFD', 0.13, -0.5, 0.56, 0.56);
}
function containerShip(a) {
  const L = 58, B = 8.4, H = 2.9, N = smooth(0x23384e); hull(a, N, L, B, H, { stern: 0.88, full: 0.7, rake: 0.05, sheer: 0.22, blunt: 0.6, boot: smooth(0x7a2f28), bootH: 0.4, n: 10, deck: smooth(0x7a5148) });
  const C = [0xa84a34, 0x2f5f8a, 0x3f7a5a, 0xc8c4b6, 0xc88a34, 0x6a6e72, 0x8a2f3a].map(smooth);
  for (let i = 0; i < 15; i++) { const x = -L * 0.33 + i * 3.02 + (i > 2 ? 3.4 : 0); if (x > L * 0.42) break; for (let j = 0; j < 5; j++) for (let k = 0, n = 3 + Math.floor(hash(i, j) * 3.2) - (i > 13 ? 2 : 0); k < n; k++) a.box(C[Math.floor(hash(i * 5 + j, k) * 7)], 2.7, 0.52, 1.5, x, H + 0.05 + k * 0.54, (j - 2) * 1.54); }
  a.box(WHITE, 2.4, 6.4, 7.4, -L * 0.33 + 9.9, H).box(GLASS, 2.44, 0.5, 7.3, -L * 0.33 + 9.9, H + 5.4).box(WHITE, 1.4, 0.3, 8.8, -L * 0.33 + 9.9, H + 6.2).box(N, 1.8, 3.2, 2.4, -L * 0.33 - 3.4, H).cyl(DARK, 0.5, 0.6, 1.2, 8, -L * 0.33 - 3.4, H + 3.2).limb(SPAR, [-L * 0.33 + 9.9, H + 6.5, 0], [-L * 0.33 + 9.9, H + 9, 0], 0.1, 0.06, 5);
}
/** A mast with its shrouds and, for a schooner, its gaff and boom with the sail stowed. */
function mast(a, x, y, h, r, B, o = {}) {
  const T = smooth(0xb58a55), S = smooth(0xd8d0ba), top = h * 0.68; a.limb(T, [x, y, 0], [x - h * 0.02, y + top, 0], r, r * 0.8, 6).limb(T, [x + r, y + top * 0.92, 0], [x - h * 0.03, y + h, 0], r * 0.6, r * 0.35, 5);
  for (const s of [-1, 1]) for (const e of o.few ? [0] : [-0.16, 0, 0.16]) a.limb(DARK, [x + e * B - 0.03, y, s * B / 2], [x - h * 0.02, y + top * 0.9, 0], 0.008, 0.006, 3);
  if (o.boom) a.limb(T, [x - r, y + h * 0.1, 0], [x - o.boom, y + h * 0.13, 0], r * 0.6, r * 0.45, 5).limb(T, [x - r, y + h * 0.2, 0], [x - o.boom * 0.85, y + h * 0.24, 0], r * 0.5, r * 0.35, 5).limb(S, [x - r, y + h * 0.155, 0], [x - o.boom * 0.9, y + h * 0.19, 0], r * 1.5, r * 0.9, 6);
}
const stay = (a, p, q) => a.limb(DARK, p, q, 0.007, 0.007, 3);
function thayer(a) { // (the lumber schooner, 1895: three masts alike)
  const K = smooth(0x2a2c2b), H = hull(a, K, 9.6, 2.1, 0.62, { stern: 0.74, full: 0.55, rake: 0.05, sheer: 0.62, aft: 0.35, blunt: 0.5, bulwark: 0.12, band: smooth(0xc9c2ae), bandAt: 0.86, deck: TEAK, n: 10 });
  for (const x of [2.7, 0.1, -2.5]) mast(a, x, H.top(x), 6.1, 0.065, 1.9, { boom: 2.3 }); a.limb(smooth(0xb58a55), [4.2, H.top(4.4) + 0.1, 0], [6.9, 1.55, 0], 0.07, 0.035, 6); stay(a, [6.8, 1.55, 0], [2.6, 6.6, 0]); stay(a, [5.6, 1.3, 0], [2.6, 4.7, 0]); stay(a, [2.6, 6.6, 0], [0, 6.5, 0]); stay(a, [0, 6.5, 0], [-2.6, 6.5, 0]); stay(a, [-2.6, 6.5, 0], [-4.7, 0.9, 0]);
  cabin(a, WHITE, 1.4, 1.2, 0.3, -3.5, H.top(-3.5), { win: 0.4 }); cabin(a, WHITE, 0.9, 0.9, 0.3, 1.4, H.top(1.4), { win: 0.3 }); a.box(smooth(0x8a6f4a), 1.3, 0.16, 0.9, -1.2, H.top(-1.2));
}
function eureka(a) { // (the side-wheel ferry, 1890: two decks of cabins, a wheelhouse at either end, the walking beam)
  const G = smooth(0xb9b5a6); a.at(0, 0, 0, 0, (b) => { const R = [[-9, 0.7], [-7.4, 1.9], [-4, 2.35], [4, 2.35], [7.4, 1.9], [9, 0.7], [9, -0.7], [7.4, -1.9], [4, -2.35], [-4, -2.35], [-7.4, -1.9], [-9, -0.7]], S = (f, g = f) => R.map(([x, z]) => [x * f, z * g]); b.prism(smooth(0x26302e), S(0.96, 0.82), -0.07, 0.45, { up: S(1, 0.98) }).prism(WHITE, S(1), 0.38, 0.14, { top: G });
    b.prism(WHITE, S(0.9, 0.93), 0.52, 0.82, {}).prism(G, S(0.97), 1.34, 0.05, { top: G }); b.prism(WHITE, S(0.82, 0.8), 1.39, 0.72, {}).prism(G, S(0.9, 0.92), 2.11, 0.05, { top: smooth(0x9a978c) });
    for (const s of [-1, 1]) b.at(0, 0, 0, s > 0 ? 0 : Math.PI, (c) => { for (let i = 0; i < 22; i++) c.pane(GLASS, 0.2, 0.3, -3.4 + i * 0.32, 0.86, 2.2).pane(GLASS, 0.2, 0.32, -3.1 + i * 0.295, 1.6, 1.892); for (let i = 0; i < 16; i++) c.box(WHITE, 0.03, 0.72, 0.03, -3.8 + i * 0.5, 1.39, 2.12); c.box(WHITE, 7.6, 0.03, 0.03, 0, 1.6, 2.13).add(WHITE, new THREE.CylinderGeometry(1.25, 1.25, 0.1, 18, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0, 0.5, 2.34).text(0x3a3a34, 'EUREKA', 0.3, 0, 0.85, 2.42); });
    for (const e of [-1, 1]) b.at(e * 6.3, 2.16, 0, e > 0 ? 0 : Math.PI, (c) => { cabin(c, WHITE, 0.9, 1.1, 0.6, 0, 0, { win: 0.42, lift: 0.8, in: 0.05 }).box(G, 1.1, 0.04, 1.3, 0, 0.6).limb(SPAR, [0.4, 0.6, 0], [0.4, 1.9, 0], 0.03, 0.02, 5); }); b.cyl(smooth(0x24272a), 0.36, 0.38, 2.5, 14, -1.1, 2.1).cyl(smooth(0x3a3e40), 0.4, 0.4, 0.08, 14, -1.1, 4.3);
    b.box(WHITE, 5.4, 0.42, 1.3, 0.2, 2.13); for (const s of [-1, 1]) b.limb(smooth(0x4a3a2c), [0.6, 2.4, s * 0.3], [1.2, 3.5, 0], 0.06, 0.05, 5).limb(smooth(0x4a3a2c), [1.8, 2.4, s * 0.3], [1.2, 3.5, 0], 0.06, 0.05, 5); b.limb(DARK, [0.0, 3.3, 0], [1.2, 3.62, 0], 0.03, 0.13, 6).limb(DARK, [1.2, 3.62, 0], [2.4, 3.86, 0], 0.13, 0.03, 6); });
}
function alma(a) { // (the hay scow, 1891: flat, square at both ends)
  const G = smooth(0x4d6a58); a.prism(G, rect(3.6, 1.36), -0.07, 0.36, { up: rect(3.8, 1.4) }).box(WHITE, 3.8, 0.05, 1.42, 0, 0.27).box(TEAK, 3.7, 0.015, 1.3, 0, 0.32); cabin(a, WHITE, 0.9, 0.8, 0.26, -1.2, 0.33, { win: 0.4 }); mast(a, 0.95, 0.32, 3.0, 0.045, 1.2, { boom: 1.5, few: 1 }); mast(a, -0.75, 0.32, 3.1, 0.045, 1.2, { boom: 1.4, few: 1 }); a.limb(TEAK, [1.7, 0.4, 0], [2.9, 0.75, 0], 0.035, 0.02, 5); stay(a, [2.85, 0.75, 0], [0.9, 3.3, 0]); stay(a, [0.9, 3.3, 0], [-0.8, 3.4, 0]);
}
function hercules(a) { const H = hull(a, smooth(0x1f2325), 8.5, 1.75, 0.6, { stern: 0.72, full: 0.55, rake: 0.02, sheer: 0.66, aft: 0.2, blunt: 0.5, bulwark: 0.1, band: smooth(0xc9c2ae), bandAt: 0.9, deck: TEAK, n: 10 }), W = smooth(0xd9d2bf); cabin(a, W, 4.4, 1.0, 0.44, -0.3, H.top(0), { in: 0.02, win: 0.24, lift: 0.75 }).box(smooth(0x8f8672), 4.7, 0.03, 1.2, -0.3, H.top(0) + 0.44); cabin(a, W, 0.9, 0.86, 0.5, 1.5, H.top(0) + 0.47, { win: 0.42, lift: 0.8 }).box(smooth(0x8f8672), 1.05, 0.03, 1.0, 1.5, H.top(0) + 0.97); a.cyl(smooth(0x24272a), 0.26, 0.28, 1.7, 12, -0.1, 1.05).cyl(WHITE, 0.27, 0.27, 0.16, 12, -0.1, 2.2); mast(a, 2.4, H.top(2.4), 3.4, 0.05, 1.2, { few: 1 }); mast(a, -2.4, H.top(-2.4), 2.8, 0.045, 1.2, { few: 1 }); }
function eppleton(a) { const H = hull(a, smooth(0x23282a), 6.1, 1.15, 0.46, { stern: 0.8, full: 0.55, rake: 0.02, sheer: 0.4, blunt: 0.55, bulwark: 0.08, band: smooth(0x9a3a2c), bandAt: 0.88, deck: TEAK, n: 8 }); for (const s of [-1, 1]) a.at(-0.1, 0, 0, s > 0 ? 0 : Math.PI, (b) => b.box(smooth(0x23282a), 1.5, 0.22, 0.42, 0, 0.2, 0.74).add(smooth(0x23282a), new THREE.CylinderGeometry(0.66, 0.66, 0.42, 16, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0, 0.4, 0.74).add(smooth(0x9a3a2c), new THREE.TorusGeometry(0.5, 0.02, 4, 14, Math.PI), 0, 0.44, 0.96)); cabin(a, smooth(0xb09468), 1.0, 0.7, 0.34, -1.3, H.top(-1.3), { win: 0.3 }); a.cyl(smooth(0x24272a), 0.17, 0.18, 2.1, 10, 0.55, 0.4).cyl(smooth(0x9a3a2c), 0.176, 0.176, 0.16, 10, 0.55, 1.9).box(TEAK, 0.5, 0.04, 1.5, -0.35, 0.96); mast(a, 1.9, H.top(1.9), 2.6, 0.04, 0.8, { few: 1 }); }

/** A houseboat of Mission Creek, its front to the dock (+x). */
function houseboat(a, n) {
  const q = hash(n, 5), W = smooth([0x8a4a3a, 0x4a6a7a, 0xa8926a, 0x5f7356, 0xc9c3b2, 0x3f5a6e, 0x9a6f4a][n % 7]), T = smooth(0xd8d4c6), R = smooth(q < 0.5 ? 0x5a5f60 : 0x6a4a3c), l = 1.7 + q * 0.7, d = 0.92; a.box(smooth(0x6d6a60), l + 0.7, 0.22, d + 0.14, 0, -0.06).box(TEAK, l + 0.68, 0.012, d + 0.12, 0, 0.16);
  const two = hash(n, 9) < 0.5, h = 0.52; a.box(W, l, h, d, -0.1, 0.17); for (const s of [-1, 1]) a.at(-0.1, 0, 0, s > 0 ? 0 : Math.PI, (b) => { for (let i = 0; i < 3; i++) b.pane(T, 0.26, 0.24, -l / 2 + l * (i + 0.5) / 3, 0.34, d / 2 + 0.008).pane(GLASS, 0.2, 0.18, -l / 2 + l * (i + 0.5) / 3, 0.37, d / 2 + 0.014); }); a.at(l / 2 - 0.1, 0, 0, Math.PI / 2, (b) => b.pane(smooth(0x9a3a2c), 0.2, 0.4, -0.18, 0.18, 0.012).pane(GLASS, 0.24, 0.2, 0.2, 0.34, 0.012));
  if (two) { a.box(T, l + 0.08, 0.03, d + 0.08, -0.1, 0.69).box(W, l * 0.6, 0.46, d * 0.86, -0.1 - l * 0.16, 0.72); for (const s of [-1, 1]) a.at(-0.1 - l * 0.16, 0, 0, s > 0 ? 0 : Math.PI, (b) => { for (const x of [-0.24, 0.24]) b.pane(GLASS, 0.24, 0.2, x, 0.86, d * 0.43 + 0.012); }); a.gable(R, l * 0.6, 0.24, d * 0.86, -0.1 - l * 0.16, 1.18, 0, 0, W, 0.06); for (let i = 0; i < 4; i++) a.box(SPAR, 0.015, 0.16, 0.015, l / 2 - 0.12, 0.72, -d / 2 + d * i / 3); a.box(SPAR, 0.015, 0.015, d, l / 2 - 0.12, 0.88); } else a.gable(R, l, 0.28, d, -0.1, 0.69, 0, 0, W, 0.07);
  a.cyl(DARK, 0.03, 0.03, 0.4, 6, -l * 0.36, two ? 1.25 : 0.8, d * 0.24).box(smooth(0x4a7a3a), 0.14, 0.12, 0.5, l / 2 + 0.24, 0.17, 0.1);
}
/** A sea lion, h how high it holds its head (0: asleep on its side). */
function seaLion(a, x, y, z, ry, c, up) {
  a.at(x, y, z, ry, (b) => { b.limb(c, [-0.2, 0.05, 0], [0.02, 0.075, 0], 0.03, 0.078, 6); if (up) b.limb(c, [0.02, 0.075, 0], [0.13, 0.17, 0], 0.078, 0.05, 6).limb(c, [0.13, 0.17, 0], [0.16, 0.25, 0], 0.05, 0.036, 6).limb(c, [0.15, 0.25, 0], [0.235, 0.27, 0], 0.036, 0.014, 5); else b.limb(c, [0.02, 0.075, 0], [0.16, 0.05, 0.02], 0.078, 0.042, 6).limb(c, [0.16, 0.05, 0.02], [0.25, 0.035, 0.05], 0.04, 0.014, 5); for (const s of [-1, 1]) b.face(DARK, [0.05, 0.03, s * 0.05], [0.09, 0.012, s * 0.17], [0.02, 0.012, s * 0.15]).face(DARK, [0.02, 0.012, s * 0.15], [0.09, 0.012, s * 0.17], [0.05, 0.03, s * 0.05]); });
}

/** Everything afloat. k: buildSfParks' kit; k.J.harbor: the survey's docks and berths. */
export function harbor(k) {
  const { scene, world, lite, hard, animators, splash, J, piers } = k, H = J.harbor; if (!H) return;

  // ---- the docks: concrete floats, planks on K-Dock; their piles with white caps ----
  const mid = (R) => R.reduce((s, p) => [s[0] + p[0] / R.length, s[1] + p[1] / R.length], [0, 0]);
  for (const [m, h, R] of H.floats) { const [x, z] = mid(R), q = R.map((p) => [p[0] - x, p[1] - z]); hard.piece(x, z, 1.6, 0, (a) => a.prism(smooth(m ? 0x57493a : 0x6b675c), q, 0.12, h - 0.12, { top: smooth(m ? 0x8a765c : 0xaaa599) })); }
  if (!lite) for (const [x, z] of H.piles) hard.piece(x, z, 0.1, 0, (a) => a.cyl(smooth(0x4d4237), 0.075, 0.08, 1.0, 6).cyl(WHITE, 0.01, 0.09, 0.1, 6, 0, 1.0)); // (their feet in the water)
  // K-Dock: they lie as they please; let something big come near and they slide off, dive, and look back from the water
  const herd = [], C = [0x6a5240, 0x80654a, 0x4a3a2e].map(smooth), KIN = [[0, true], [1, false], [2, false]];
  for (const [, h, R] of H.floats.filter((f) => f[0] === 1)) {
    const [x, z] = mid(R), xs = R.map((p) => p[0]), zs = R.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs);
    for (let i = 0, n = Math.round(w * d * (lite ? 1.6 : 4.2)); i < n; i++) {
      const px = Math.min(...xs) + hash(x + i, z) * w, pz = Math.min(...zs) + hash(z, x + i) * d, c = Math.floor(hash(pz, px) * 3), [q, up] = KIN[c]; if (!k.pointInPoly(px, pz, R)) continue;
      if (lite) { hard.piece(px, pz, 0.25, hash(px, pz) * 6.28, (a) => seaLion(a, 0, 0, 0, 0, C[q], up), h); continue; }
      const t = Math.atan2((pz - z) / d, (px - x) / w) + hash(i, px) - 0.5, far = w + d + 1; let r = 0; while (r < far && k.pointInPoly(px + Math.cos(t) * r, pz + Math.sin(t) * r, R)) r += 0.15; // (the nearest way off, more or less)
      herd.push({ x: px, z: pz, y: h, ry: hash(px, pz) * 6.28, kin: c, off: r + 0.35, t });
    }
  }
  if (herd.length) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), awake = []; let look = 0;
    const ims = KIN.map(([c, up], n) => { const l = herd.filter((s) => s.kin === n), im = new THREE.InstancedMesh(k.protoOf((a) => seaLion(a, 0, 0, 0, 0, C[c], up)), sfStone(), Math.max(1, l.length)); im.name = 'sea lions'; im.receiveShadow = true; l.forEach((s, i) => { s.i = i; s.im = im; }); im.count = l.length; scene.add(im); return im; });
    const set = (s, x, y, z, ry, pitch) => s.im.setMatrixAt(s.i, M.compose(p.set(x, y, z), q.setFromEuler(e.set(0, ry, pitch, 'YZX')), one));
    for (const s of herd) set(s, s.x, s.y, s.z, s.ry, 0); for (const im of ims) { im.computeBoundingSphere(); im.boundingSphere.radius += 4; }
    const at = ims[0].boundingSphere.center, R = ims[0].boundingSphere.radius, wake = (x, z, r) => { if (Math.hypot(x - at.x, z - at.z) < R + r) for (const s of herd) if (!s.up && Math.hypot(s.x - x, s.z - z) < r) { s.go = -hash(s.i, s.kin) * 0.8; s.up = true; awake.push(s); } }; // (go: the seconds since it woke, the first of them negative: not all at once)
    world?.fellHooks?.push((x, z, r) => wake(x, z, r + 5));
    animators.push({ update(dt) {
      if ((look += dt) > 0.25) { look = 0; const kp = world?.kaijuPos; if (kp && awake.length < herd.length) wake(kp.x, kp.z, 9); }
      for (let i = awake.length - 1; i >= 0; i--) {
        const s = awake[i], t = s.go += dt; if (t < 0) continue;
        const u = Math.min(1, t / 0.9), out = s.off * u + Math.max(0, Math.min(1.6, t - 0.9)) * 1.5, dive = Math.max(0, t - 0.6), y = t < 2.6 ? Math.max(-0.3, s.y + Math.sin(Math.min(1, u * 1.2) * Math.PI) * 0.08 - dive * 1.1) : SEA - 0.08, ry = s.ry + Math.atan2(Math.sin(-s.t - s.ry), Math.cos(-s.t - s.ry)) * Math.min(1, t * 2.4);
        set(s, s.x + Math.cos(s.t) * out, y, s.z + Math.sin(s.t) * out, t < 2.6 ? ry : ry + Math.PI, t < 2.6 ? -Math.min(0.7, dive * 1.4) : 0.75); s.im.instanceMatrix.needsUpdate = true;
        if (!s.wet && dive > 0.25) { s.wet = true; if (i % 3 === 0) splash?.burst(s.x + Math.cos(s.t) * out, s.z + Math.sin(s.t) * out, 5, 0.4); }
        if (t > 2.7) awake.splice(i, 1); // (its head out, looking back)
      }
    } });
  }

  // ---- the moored boats ----
  const G = {}, geo = (kind) => (G[kind] ||= k.protoOf((a) => KINDS[kind](a, lite || Q_LOW))), groups = new Map(), all = [];
  const add = (x, z, ry, l, kind) => { const v = lite ? kind : kind === 'sloop' && hash(x, z) < 0.24 ? 'sloop2' : kind === 'fish' && hash(x, z) < 0.45 ? 'fish2' : kind, key = lite ? v : v + (x > 200 ? 'e' : x > -160 && x < -40 ? 'n' : 'w'); let g = groups.get(key); if (!g) groups.set(key, g = { kind: v, list: [] }); g.list.push({ x, z, ry, s: l / L0, r: l / 2, t: -1, up: true }); };
  H.boats.forEach(([x, z, ry, l, kind], i) => { if (!lite || i % 3 === 0) add(x, z, ry, l, kind); });
  // (at anchor in McCovey Cove and along the dock on Mission Creek)
  for (const [x, z, ry, l, kind] of [[318, 344, 0.4, 2.2, 'sloop'], [309, 339, 0.6, 1.6, 'runabout'], [326, 336, 0.5, 2.4, 'yacht'], [298, 348, 0.3, 1.5, 'runabout'], [334, 350, 0.45, 2.3, 'sloop'], [211.9, 401.5, 2.35, 2.2, 'sloop'], [209.6, 403.9, 2.35, 2.0, 'sloop'], [207.2, 406.2, 2.35, 1.9, 'yacht'], [212.2, 408.0, -0.78, 1.7, 'runabout']]) if (k.isWater(x, z)) add(x, z, ry, l, kind);
  // (the outer lagoon, before Scoma's: the crab boats side by side along Pier 47, a few across the water at Pier 45's foot)
  for (let i = 0; i < (lite ? 6 : 13); i++) { const x = -269.4 + i * (lite ? 3.8 : 1.78), z = -359.3 - hash(i, 41) * 0.35; if (k.isWater(x, z) && !k.piers?.on(x, z)) add(x, z, (hash(i, 43) < 0.7 ? 1 : -1) * Math.PI / 2 + (hash(i, 47) - 0.5) * 0.12, 1.9 + hash(i, 53) * 0.6, 'fish'); }
  for (let i = 0; i < (lite ? 0 : 5); i++) { const x = -236.4 - i * 2.5, z = -371.2 - i * 2.05; if (k.isWater(x, z) && !k.piers?.on(x, z)) add(x, z, 2.46 + (hash(i, 61) - 0.5) * 0.1, 2.0 + hash(i, 67) * 0.5, 'fish'); }
  // (and in the cove, off the wall of right field, the kayaks that wait for a ball over it: a loose crowd of them, nobody aboard)
  for (let i = 0; i < (lite ? 9 : 30); i++) { const t = (i + 0.5) / (lite ? 9 : 30), o = 1.2 + hash(i, 5) * 5.2, x = 266.5 + 21 * t + 0.42 * o, z = 347 - 10.5 * t + 0.9 * o; if (k.isWater(x, z)) add(x, z, 0.45 + (hash(i, 9) - 0.5) * 2.4 + (i % 2) * Math.PI, 1.02 + hash(i, 3) * 0.2, lite ? 'kayak' : ['kayak', 'kayak2', 'kayak3'][Math.floor(hash(i, 7) * 2.99)]); }
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
  const pose = (im, i, x, y, z, ry, s, roll = 0, pitch = 0) => im.setMatrixAt(i, M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(roll, ry, pitch, 'YZX')), S3.setScalar(s)));
  for (const g of groups.values()) {
    const im = g.im = new THREE.InstancedMesh(geo(g.kind), sfStone(), g.list.length); im.name = 'moored ' + g.kind; im.receiveShadow = true; im.castShadow = false;
    g.list.forEach((b, i) => { b.i = i; b.im = im; pose(im, i, b.x, SEA, b.z, b.ry, b.s); all.push(b); }); im.computeBoundingSphere(); im.boundingSphere.radius += 3; scene.add(im);
  }
  const down = []; // (those that are sinking)
  const sink = (b) => { b.up = false; b.t = 0; down.push(b); splash?.burst(b.x, b.z, lite ? 10 : 22, 0.9); world?.onCarDestroyed?.(); world?.onBoatSunk?.(b.x, b.z); };
  const near = (x, z, rad) => { for (const b of all) if (b.up && Math.abs(b.x - x) < rad + 3 && Math.hypot(b.x - x, b.z - z) < rad + b.r * 0.6) sink(b); };
  world?.fellHooks?.push(near);

  // ---- under way: round their courses, the working boats from berth to berth ----
  const way = [], under = (kind, draw, list) => { // ({ p: the course, loop, v: how fast, wait at its ends, heel, s })
    const im = new THREE.InstancedMesh(k.protoOf(draw), sfStone(), list.length); im.name = kind; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
    list.forEach((o, i) => { const P = o.loop ? [...o.p, o.p[0]] : o.p, cum = [0]; for (let j = 1; j < P.length; j++) cum.push(cum[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1])); way.push({ ...o, P, cum, T: cum[cum.length - 1], d: (o.at || 0) * cum[cum.length - 1], dir: 1, w: 0, im, i, ry: null, x: P[0][0], z: P[0][1], t: -1, up: true }); });
  };
  const loop = (cx, cz, rx, rz, turn = 0, n = 14) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, u = Math.cos(t) * rx, v = Math.sin(t) * rz * (1 + 0.25 * Math.sin(t * 2)); return [cx + u * Math.cos(turn) - v * Math.sin(turn), cz + u * Math.sin(turn) + v * Math.cos(turn)]; });
  const sails = [[-60, -470, 70, 26, 0.1], [-190, -520, 60, 40, 0.5], [120, -400, 60, 30, -0.8], [250, -190, 46, 24, -1.0], [30, -560, 80, 30, 0.2], [300, -60, 24, 50, 0.2], [190, -300, 50, 24, -0.9], [-250, -470, 40, 22, 0.1]].slice(0, lite ? 4 : 8);
  under('sails', (a) => KINDS.sloop(a, lite, true), sails.map(([x, z, rx, rz, t], i) => ({ p: i % 2 ? loop(x, z, rx, rz, t).reverse() : loop(x, z, rx, rz, t), loop: true, v: 1.3 + hash(i, 2) * 0.6, at: hash(i, 7), heel: 0.2, s: 1 + hash(i, 4) * 0.35, r: 1.3 })));
  under('alcatraz boat', cruiser, [{ p: [[14, -318], [24, -350], [16, -430], [-14, -560], [-30, -660], [-36, -684]], v: 3, wait: 22, at: 0.35, r: 3.2, name: 'Alcatraz boat' }, ...(lite ? [] : [{ p: [[-150, -372], [-168, -400], [-190, -470], [-150, -600], [-60, -660], [40, -600], [60, -480], [-40, -420], [-120, -400]], v: 2.6, loop: true, at: 0.5, r: 3.2 }])]);
  if (!lite) under('tug', (a) => tug(a), [{ p: loop(220, -250, 120, 40, -0.9), loop: true, v: 1.8, at: 0.1, r: 2.6 }]);
  under('container ship', containerShip, [{ p: [[-1150, -640], [-640, -590], [-260, -590], [60, -520], [330, -360], [520, -120], [640, 160], [760, 520], [900, 900]], v: 3.4, wait: 40, at: 0.36, r: 16, hw: 5, deep: 9 }]);
  const step = (b, dt) => {
    if (b.w > 0) { b.w -= dt; if (b.ry !== null) return; } else { b.d += b.v * b.dir * dt; if (b.loop) b.d = (b.d + b.T) % b.T; else if (b.d >= b.T || b.d <= 0) { b.d = Math.max(0, Math.min(b.T, b.d)); b.dir = b.d > 0 ? -1 : 1; b.w = b.wait || 10; } }
    let j = 1; while (j < b.cum.length - 1 && b.cum[j] < b.d) j++; const [ax, az] = b.P[j - 1], [bx, bz] = b.P[j], f = (b.d - b.cum[j - 1]) / Math.max(1e-6, b.cum[j] - b.cum[j - 1]), want = Math.atan2(-(bz - az) * b.dir, (bx - ax) * b.dir);
    b.x = ax + (bx - ax) * f; b.z = az + (bz - az) * f; if (b.ry === null) b.ry = want; b.ry += Math.atan2(Math.sin(want - b.ry), Math.cos(want - b.ry)) * Math.min(1, dt * (b.r > 10 ? 0.12 : 0.5));
  };
  let clock = 0, look = 0; for (const b of way) { step(b, 0); pose(b.im, b.i, b.x, SEA, b.z, b.ry, b.s || 1); }
  animators.push({ update(dt) {
    clock += dt; look += dt; const kp = world?.kaijuPos;
    for (const b of way) if (b.up) { step(b, dt); pose(b.im, b.i, b.x, SEA, b.z, b.ry, b.s || 1, (b.heel || 0) * (0.85 + 0.15 * Math.sin(clock * 0.8 + b.i)), 0.012 * Math.sin(clock * 0.9 + b.i * 2)); b.im.instanceMatrix.needsUpdate = true; }
    if (look > 0.1) { look = 0; if (kp && kp.y < 3) { const reach = 2.4 * (world.tread ?? 1); near(kp.x, kp.z, reach); for (const b of way) if (b.up) { const dx = kp.x - b.x, dz = kp.z - b.z, c = Math.cos(b.ry), s = Math.sin(b.ry); if (Math.abs(dx * c - dz * s) < (b.hw ? 29 : b.r) + reach && Math.abs(dx * s + dz * c) < (b.hw || b.r * 0.35) + reach) { b.s = b.s || 1; sink(b); } } } }
    for (let i = down.length - 1; i >= 0; i--) { // (over on its side, then under)
      const b = down[i], slow = b.deep ? 3 : 1; b.t += dt / slow; const r = Math.min(1, b.t / 1.2), g = Math.max(0, (b.t - 1.2) / 2);
      pose(b.im, b.i, b.x, SEA - Math.min(1, g) ** 1.5 * (b.deep || 3.4 * Math.max(1, b.r / 3)), b.z, b.ry, b.s, (1 - (1 - r) ** 2) * (b.deep ? 0.5 : 1.35), Math.min(1, g) * 0.25); b.im.instanceMatrix.needsUpdate = true;
      if (b.t > 3.2) { down.splice(i, 1); M4.makeScale(0, 0, 0); b.im.setMatrixAt(b.i, M4); }
    }
  } });
  // (a blast out on the water)
  world?.fellHooks?.push((x, z, rad) => { for (const b of way) if (b.up && Math.hypot(b.x - x, b.z - z) < rad + b.r * 0.5) { b.s = b.s || 1; sink(b); } });

  // ---- what lies at a berth of its own: the fireboat, the old ships of Hyde Street Pier, the houseboats ----
  const ship = (id, x, z, ry, [l, w, h], draw, name, hp, tint = 0x5a5f60) => k.placeWet(id, x, z, ry, [l, w, h], (a) => a.at(0, SEA, 0, 0, draw), { name, hp, tint, y0: 0, onWater: true, soft: false });
  ship('fireboat', 287.4, 66.4, 0.72, [5.4, 1.5, 1.7], fireboat, 'Fireboat', 90, 0xa8251f);
  { const D = [-0.69, -0.724], N = [0.724, -0.69], at = (t, o) => [-299 + D[0] * t + N[0] * o, -360 + D[1] * t + N[1] * o], out = Math.atan2(-D[1], D[0]);
    ship('eureka', ...at(13.5, 3.6), out, [18, 4.7, 2.6], eureka, 'Eureka', 220, 0xd8d6cc); ship('ca_thayer', ...at(3.9, -2.4), out, [9.6, 2.1, 2.2], thayer, 'C.A. Thayer', 110, 0x4a4238); ship('hercules', ...at(28.4, 3.9), out, [8.5, 1.8, 1.7], hercules, 'Hercules', 100, 0x33383a);
    ship('eppleton_hall', ...at(28, 6.0), out, [6.1, 2, 1.4], eppleton, 'Eppleton Hall', 80, 0x33383a); ship('alma', ...at(37.2, 1.8), out + 0.9, [3.8, 1.4, 1.2], alma, 'Alma', 50, 0x4d6a58); }
  { const D = [-0.6997, 0.7144], N = [-0.7144, -0.6997]; for (let i = 0; i < 13; i++) { const t = 6.5 + i * 2.05, x = 216.2 + D[0] * t, z = 406.3 + D[1] * t; if (i % 3 === 0) hard.piece(x + N[0] * 0.75 + D[0] * 2, z + N[1] * 0.75 + D[1] * 2, 3, Math.atan2(-D[1], D[0]), (a) => a.box(smooth(0x8f8a7c), 6.2, 0.16, 0.5, 0, 0.15)); const o = 2.45; if (k.isWater(x + N[0] * o, z + N[1] * o) && !piers?.on(x + N[0] * o, z + N[1] * o)) k.placeWet('houseboat_' + i, x + N[0] * o, z + N[1] * o, Math.atan2(N[1], -N[0]), [2.7, 1.05, 1.5], (a) => a.at(0, SEA, 0, 0, (b) => houseboat(b, i)), { name: 'Mission Creek Houseboats', hp: 35, soft: true, y0: 0, onWater: true, tint: 0x8a6f58 }); } }
}
