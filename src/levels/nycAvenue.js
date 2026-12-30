// The old houses along Fifth Avenue and beside it that the map had as plain blocks: Saint Thomas Church, Temple Emanu-El, the Fifth
// Avenue Presbyterian Church, the Dakota, the Metropolitan Club, the Racquet and Tennis Club, Cartier's mansion, Saks, and the
// Villard Houses before the Palace. Outlines and heights: OpenStreetMap contributors, ODbL 1.0; the rest from photographs.
import { quads } from './museumCampus.js';
import { Skin, parkQuarter } from './nycKit.js';
import { ownAt } from './nycOwn.js';
import { win, cornice, pilaster, balus } from './nycTheatres.js';
import { lamp } from './nycCivic.js';
import { clock } from './nycCorners.js';

export const E = Math.PI / 2, W = -E, N = Math.PI, S = 0;
/** One side of a house, painted looking straight at it: x to the right, +z out of the wall; then turned by ry and set down at (x, z). */
export const face = (q, ry, paint, x = 0, z = 0) => { const s = new Skin(); paint(s); return q.take(s, ry, x, 0, z); };
/** A pointed opening in its frame, facing +z before the turn: w wide, h to the point. o.n: lights between mullions; o.frame, o.d: the frame's breadth and depth. */
export function lancet(q, c, w, h, x, y, z, ry = 0, fill = 'dark', o = {}) {
  const f = o.frame ?? w * 0.16, d = o.d ?? 0.07, s = h - w * 0.866, m = o.k || 5, R = w + f, A = Math.PI / 3, B = Math.acos(w / 2 / R), l = [], b = [], g = new Skin();
  const I = (t) => [-w / 2 + Math.cos(A * t) * w, s + Math.sin(A * t) * w], O = (t) => [-w / 2 + Math.cos(B * t) * R, s + Math.sin(B * t) * R], both = (L, p) => L.push(p, p.map(([a, e, v]) => [-a, e, v]).reverse());
  for (let i = 0; i < m; i++) {
    const p = I(i / m), r = I((i + 1) / m), P = O(i / m), Q = O((i + 1) / m);
    both(l, [[...p, d], [...P, d], [...Q, d], [...r, d]]); both(l, [[...P, d], [...P, 0], [...Q, 0], [...Q, d]]); both(l, [[...p, d], [...r, d], [...r, 0], [...p, 0]]); both(b, [[0, s, 0.014], [...p, 0.014], [...r, 0.014]]);
  }
  if (fill !== null) g.add(fill, quads([...b, [[-w / 2, 0, 0.014], [w / 2, 0, 0.014], [w / 2, s, 0.014], [-w / 2, s, 0.014]]]));
  g.add(c, quads(l)); for (const e of [-1, 1]) g.box(c, f, s, d, e * (w + f) / 2, 0, d / 2);
  const n = o.n || 0, t = 0.035; // (mullions that lean together under the point)
  for (let i = 1; i < n; i++) { const u = -w / 2 + w * i / n; g.box(c, t, s, 0.04, u, 0, 0.03); for (const e of [-1, 1]) g.limb(c, [u, s, 0.03], [u + e * w / n / 2, s + w / n * 0.8, 0.03], t / 2, t / 2, 4); }
  if (n > 1) { const r = w * 0.17; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, e = a + Math.PI / 4; g.limb(c, [Math.cos(a) * r, h - w * 0.42 + Math.sin(a) * r, 0.03], [Math.cos(e) * r, h - w * 0.42 + Math.sin(e) * r, 0.03], 0.016, 0.016, 4); } }
  return q.take(g, ry, x, y, z);
}
export const spike = (q, c, x, y, z, r, h) => { q.box(c, r * 1.5, h * 0.34, r * 1.5, x, y, z); q.cyl(c, 0, r, h * 0.66, 4, x, y + h * 0.34, z); };
const disc = (r, n) => quads(Array.from({ length: n }, (_, i) => [[0, 0, 0], [Math.cos(i * 2 * Math.PI / n) * r, Math.sin(i * 2 * Math.PI / n) * r, 0], [Math.cos((i + 1) * 2 * Math.PI / n) * r, Math.sin((i + 1) * 2 * Math.PI / n) * r, 0]]));
/** A wheel window of n spokes, facing +z before the turn. */
function wheel(q, c, r, x, y, z, ry, n = 12, glass = 0x2c3f78) {
  const g = new Skin(), P = (t, R, d) => [Math.cos(t) * R, Math.sin(t) * R, d]; g.add(glass, disc(r, 24), 0, 0, 0.02);
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, b = a + Math.PI / 12; g.add(c, quads([[P(a, r, 0.1), P(a, r * 1.16, 0.1), P(b, r * 1.16, 0.1), P(b, r, 0.1)], [P(a, r * 1.16, 0.1), P(a, r * 1.16, 0), P(b, r * 1.16, 0), P(b, r * 1.16, 0.1)]])); }
  for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; g.limb(c, P(a, r * 0.24, 0.05), P(a, r, 0.05), 0.022, 0.022, 4); g.add([0x8c2b33, 0xc79a3c][i % 2], disc(r * 0.13, 8), Math.cos(a + Math.PI / n) * r * 0.78, Math.sin(a + Math.PI / n) * r * 0.78, 0.035); }
  for (let i = 0; i < 12; i++) g.limb(c, P(i * Math.PI / 6, r * 0.24, 0.05), P((i + 1) * Math.PI / 6, r * 0.24, 0.05), 0.03, 0.03, 4);
  return q.take(g, ry, x, y, z);
}
/** A roof with two slopes over [x0, x1] by [z0, z1], its ridge along x, h over y. */
function ridge(q, t, x0, x1, z0, z1, y, h, end, o = 0.08) {
  const m = (z0 + z1) / 2, dr = o * h / ((z1 - z0) / 2), n = Math.max(1, Math.round((x1 - x0) / 1.1)), P = (x, z, yy) => [x, yy, z];
  q.panel(t, P(x0, z1 + o, y - dr), P(x1, z1 + o, y - dr), P(x1, m, y + h), P(x0, m, y + h), n, 1); q.panel(t, P(x1, z0 - o, y - dr), P(x0, z0 - o, y - dr), P(x0, m, y + h), P(x1, m, y + h), n, 1);
  q.add(end, quads([[P(x1, z1, y), P(x1, z0, y), P(x1, m, y + h - 0.02)], [P(x0, z0, y), P(x0, z1, y), P(x0, m, y + h - 0.02)]]));
}
/** A gable's triangle, w wide and h high, seen from the front (and from behind, t thick). */
const tri = (w, h, t = 0) => quads([[[-w / 2, 0, 0], [w / 2, 0, 0], [0, h, 0]], ...(t ? [[[w / 2, 0, -t], [-w / 2, 0, -t], [0, h, -t]], [[w / 2, 0, 0], [w / 2, 0, -t], [0, h, -t], [0, h, 0]], [[-w / 2, 0, -t], [-w / 2, 0, 0], [0, h, 0], [0, h, -t]]] : [])]);

/** Saint Thomas Church (Cram, Goodhue and Ferguson, 1914): limestone, one tower at the corner of 53rd Street, a deep porch and a wheel window on Fifth. */
function thomas() {
  const q = new Skin(), C = 0xc9bfac, D = 0xb3a893, F = 7.02; // (+x: Fifth Avenue, +z: 53rd Street)
  // the nave, its aisle along the street with a buttress between every two windows
  q.bar('ashlar', -7.5, 4.9, 0.85, 2.35, 0, 2.35, { top: 'slate' }); q.bar('ashlar', -7.5, 6.8, -2.35, 0.9, 0, 5.3, { top: null }); ridge(q, 'copper', -7.5, 6.8, -2.35, 0.9, 5.3, 1.05, C);
  q.box(C, 12.4, 0.1, 0.12, -1.3, 2.35, 2.32); q.box(C, 14.2, 0.24, 0.1, -0.4, 5.22, 0.93); q.box(D, 12.4, 0.16, 0.08, -1.3, 0.3, 2.37);
  for (let i = 0; i < 8; i++) {
    const x = -7.35 + i * 1.6; q.box(C, 0.3, 2.5, 0.5, x, 0, 2.55); q.box(D, 0.36, 0.12, 0.56, x, 1.5, 2.55); spike(q, C, x, 2.5, 2.5, 0.17, 0.95); q.limb(C, [x, 2.9, 2.4], [x, 4.4, 0.95], 0.08, 0.08, 4); q.box(C, 0.24, 2.6, 0.2, x, 2.9, 0.98); spike(q, C, x, 5.45, 0.95, 0.1, 0.6);
    if (i < 7) { lancet(q, C, 0.72, 1.25, x + 0.8, 0.72, 2.36, S, 0x2f3f62, { n: 2 }); lancet(q, C, 0.9, 1.75, x + 0.8, 3.15, 0.91, S, 0x34466c, { n: 3 }); }
  }
  // the front: the porch in its orders, the wheel over it, the gallery and the gable's lace; a turret at its north end
  q.bar('ashlar', 6.2, F, -2.6, 0.55, 0, 6.3, { top: C });
  face(q, E, (s) => {
    const X = 0.94, f = F; for (const [k, w, h, d] of [[0, 2.05, 3.2, 0.32], [1, 1.75, 2.95, 0.22], [2, 1.45, 2.7, 0.12]]) lancet(s, k % 2 ? D : C, w, h, X, 0.02, f, S, k === 2 ? D : null, { frame: 0.16, d });
    for (const e of [-1, 1]) lancet(s, C, 0.5, 1.35, X + e * 0.36, 0.02, f + 0.015, S, 0x7a2024, { frame: 0.05, d: 0.05 }); for (let i = 0; i < 5; i++) s.box(C, 0.11, 0.4, 0.09, X - 0.42 + i * 0.21, 1.62, f + 0.05);
    s.add(C, tri(2.9, 1.7), X, 2.55, f + 0.012); s.box(C, 2.9, 0.09, 0.2, X, 3.42, f + 0.05); wheel(s, C, 0.72, X, 4.52, f + 0.02, S); for (let i = 0; i < 9; i++) { const x = X - 1.3 + i * 0.325; lancet(s, C, 0.2, 0.55, x, 5.55, f, S, 'dark', { frame: 0.04, d: 0.05, k: 3 }); s.box(C, 0.05, 0.5, 0.05, x + 0.16, 6.3, f - 0.1); }
    s.box(C, 2.9, 0.07, 0.12, X, 6.75, f - 0.1); s.add(C, tri(1.8, 1.1, 0.1), X, 6.8, f - 0.12); spike(s, C, X, 7.8, f - 0.17, 0.1, 0.7);
    s.flag([0x3c3b6e, 0xb22234, 0xf4f0ea], X - 1.35, 2.6, f + 0.1, 1.1, 0.5, { l: 0.55 });
  });
  q.cyl(C, 0.33, 0.36, 7, 8, F - 0.32, 0, -2.5); for (const y of [2.4, 4.6, 6.2]) q.cyl(D, 0.4, 0.4, 0.1, 8, F - 0.32, y, -2.5); q.cyl(C, 0, 0.36, 1.2, 8, F - 0.32, 7, -2.5); for (let i = 0; i < 4; i++) { const a = i * E; spike(q, C, F - 0.32 + Math.cos(a) * 0.33, 6.8, -2.5 + Math.sin(a) * 0.33, 0.07, 0.6); }
  // the tower: buttressed corners that grow into pinnacles, two tall louvred bell windows a side
  const tx = 5.78, tz = 1.52, r = 1.22, H = 8.35; q.bar('ashlar', tx - r, tx + r, tz - r, tz + r, 0, H, { top: 'roof' });
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = tx + a * r, z = tz + b * r; q.box(C, 0.62, 2.6, 0.62, x - a * 0.05, 0, z - b * 0.05); q.box(C, 0.5, 5.2, 0.5, x - a * 0.05, 0, z - b * 0.05); q.cyl(C, 0.24, 0.28, H - 4.75, 8, x - a * 0.08, 5.2, z - b * 0.08); for (const y of [2.6, 5.2, 7]) q.box(D, 0.62 - y * 0.012, 0.1, 0.62 - y * 0.012, x - a * 0.05, y, z - b * 0.05);
    for (let i = 0; i < 4; i++) { const t = i * E + E / 2; spike(q, C, x - a * 0.08 + Math.cos(t) * 0.2, H + 0.3, z - b * 0.08 + Math.sin(t) * 0.2, 0.07, 0.62); } q.cyl(C, 0, 0.2, 0.95, 8, x - a * 0.08, H + 0.45, z - b * 0.08);
  }
  for (const ry of [E, S, N, W]) face(q, ry, (s) => {
    for (const e of [-1, 1]) { lancet(s, C, 0.52, 2.3, e * 0.46, 5.55, r, S, 'louver', { n: 2, d: 0.1 }); lancet(s, C, 0.36, 1.1, e * 0.42, 3.75, r, S, 'dark', { d: 0.06 }); }
    for (const y of [2.6, 3.55, 5.3, H - 0.12]) s.box(D, 2 * r - 0.3, 0.09, 0.1, 0, y, r + 0.03); for (let i = 0; i < 7; i++) s.box(C, 0.14, 0.32, 0.1, -0.78 + i * 0.26, H, r - 0.02); s.box(C, 1.9, 0.06, 0.12, 0, H + 0.32, r - 0.02); lancet(s, C, 0.5, 1.2, 0, 1.1, r, S, 'dark', { d: 0.06 });
  }, tx, tz);
  // the parish house behind, and steps along the front
  q.bar('limewin', -7.55, -6.2, -2.7, 2.5, 0, 3.6, { top: 'roof', rim: 0.14, rimc: C }); q.steps(C, 2.6, 0.14, 0.24, 2, F + 0.02, -0.9, E);
  return q;
}

/** Temple Emanu-El (Kohn, Butler and Stein, 1929): one great arch on Fifth with a wheel of glass in it, buttressed walls, the chapel's two low domes beside it. */
function emanuel() {
  const q = new Skin(), C = 0xcfc3aa, D = 0xb8aa8e, G = 0x2e3e63, x0 = -7.3, x1 = 7.3, z0 = -1.7, z1 = 4, m = (z0 + z1) / 2, H = 6.9; // (-x: Fifth Avenue, +z: 65th Street)
  q.bar('travertine', x0 + 0.7, x1, z0, z1, 0, H - 0.5, { top: null }); ridge(q, 'terra', x0 + 0.7, x1, z0, z1, H - 0.5, 1.45, C);
  for (const [z, ry, e] of [[z1, S, 1], [z0, N, -1]]) for (let i = 0; i < 6; i++) {
    const x = x0 + 1.9 + i * 2.25; q.box(C, 0.5, H - 0.7, 0.34, x, 0, z + e * 0.14); q.box(D, 0.56, 0.14, 0.4, x, H - 0.75, z + e * 0.14); if (i === 5) continue;
    q.arch(C, 1.1, 3.1, x + 1.12, 2.7, z, ry, G, { frame: 0.16, d: 0.12, n: 8 }); for (const u of [-0.28, 0, 0.28]) q.box(C, 0.05, 2.7, 0.06, x + 1.12 + u, 2.7, z + e * 0.03);
    for (const u of [-0.35, 0.35]) q.arch(C, 0.36, 0.95, x + 1.12 + u, 0.9, z, ry, 'dark', { frame: 0.07, d: 0.06, n: 5 }); for (let k = 0; k < 7; k++) q.box(C, 0.13, 0.13, 0.1, x + 0.36 + k * 0.26, H - 0.72, z + e * 0.04);
  }
  q.box(D, x1 - x0 - 0.7, 0.14, z1 - z0 + 0.2, 0.35, H - 0.6, m); q.box(D, x1 - x0 - 0.7, 0.5, z1 - z0 + 0.16, 0.35, 0, m);
  face(q, W, (s) => { // the front (from here x runs down town: +z)
    const f = -x0, P = 5.7; s.box(C, P - 0.1, H, 1, m, 0, f - 0.5);
    for (const e of [-1, 1]) { const u = m + e * (P / 2 - 0.3); s.box(C, 0.85, H + 0.75, 1.2, u, 0, f - 0.5); s.box(D, 0.95, 0.12, 1.3, u, H + 0.68, f - 0.5); s.cyl(C, 0.1, 0.62, 0.5, 4, u, H + 0.8, f - 0.5); for (let k = 0; k < 3; k++) s.arch(D, 0.3, 0.8, u, 2.2 + k * 1.7, f + 0.1, S, 'dark', { frame: 0.06, d: 0.05, n: 5 }); }
    s.add(C, tri(4.9, 1.75, 0.9), m, H, f - 0.05); for (let k = 0; k < 9; k++) for (const e of [-1, 1]) if (k || e > 0) s.box(D, 0.16, 0.2, 0.09, m + e * k * 0.26, H + 1.3 - k * 0.186, f - 0.02);
    for (const [k, w, h, d] of [[0, 3.9, 6.35, 0.36], [1, 3.5, 6.1, 0.26], [2, 3.1, 5.85, 0.16]]) s.arch([C, D, C][k], w, h, m, 0.02, f, S, 0xa0947c, { frame: 0.2, d, n: 14 });
    wheel(s, C, 1.02, m, 4.15, f + 0.03, S, 16); for (let k = 0; k < 7; k++) s.arch(C, 0.26, 0.95, m - 1.08 + k * 0.36, 1.95, f + 0.03, S, G, { frame: 0.05, d: 0.06, n: 5 }); s.box(C, 3, 0.1, 0.16, m, 1.8, f + 0.08);
    for (const e of [-1, 0, 1]) s.arch(C, 0.58, 1.3, m + e * 0.96, 0.12, f + 0.03, S, 'grille', { frame: 0.12, d: 0.12, n: 6 }); s.steps(C, 3.9, 0.12, 0.3, 2, m, f + 0.05);
    // the Beth-El Chapel
    const cx = -2.95, cw = 2.5; s.box(C, cw, 3.1, 0.3, cx, 0, f - 0.45); s.arch(C, 1.15, 1.9, cx, 0.1, f - 0.3, S, 'grille', { frame: 0.16, d: 0.12 }); for (const e of [-0.75, 0, 0.75]) s.arch(C, 0.3, 0.6, cx + e, 2.3, f - 0.3, S, G, { frame: 0.05, d: 0.05, n: 5 }); s.box(D, cw + 0.1, 0.12, 0.4, cx, 3.06, f - 0.45);
  });
  q.bar('travertine', x0 + 0.55, x0 + 5.6, -4.15, z0, 0, 3, { top: C });
  for (const x of [x0 + 1.8, x0 + 4.2]) { q.cyl(C, 0.98, 1.02, 0.4, 12, x, 3, -2.9); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; q.box('dark', 0.16, 0.22, 0.03, x + Math.sin(a), 3.08, -2.9 + Math.cos(a), a); } q.ball(0xb79a63, 1.0, x, 3.38, -2.9, 1, 0.55, 1, 14); q.cyl('gold', 0.02, 0.05, 0.3, 5, x, 3.9, -2.9); }
  for (let i = 0; i < 3; i++) q.arch(C, 0.5, 1.5, x0 + 1.5 + i * 1.6, 0.9, -4.16, N, G, { frame: 0.08, d: 0.06, n: 6 });
  return q;
}

/** The Fifth Avenue Presbyterian Church (Carl Pfeiffer, 1875): brown sandstone, its spire at the corner of 55th Street the tallest thing on the avenue when it rose. */
function presbyterian() {
  const q = new Skin(), C = 0x6b5146, D = 0x826659, L = 0x584239, B = 0x33405c, z0 = -2.75, z1 = 2.05, m = (z0 + z1) / 2, F = 5.35; // (+x: Fifth Avenue, +z: 55th Street)
  q.box(C, 11.1, 4.3, z1 - z0, -0.2, 0, m); ridge(q, 'copper', -5.75, F - 0.1, z0, z1, 4.3, 2.3, C); q.box(L, 11.2, 0.4, z1 - z0 + 0.12, -0.2, 0, m); q.box(D, 11.2, 0.1, z1 - z0 + 0.1, -0.2, 2.2, m);
  for (let i = 0; i < 6; i++) for (const e of [1, -1]) {
    const x = -5.6 + i * 1.5, z = e > 0 ? z1 : z0, ry = e > 0 ? S : N; q.box(C, 0.26, 3.6, 0.3, x, 0, z + e * 0.12); q.box(D, 0.32, 0.1, 0.36, x, 3.55, z + e * 0.12); q.cyl(C, 0, 0.16, 0.4, 4, x, 3.6, z + e * 0.1);
    if (i < 5) { lancet(q, D, 0.5, 1.7, x + 0.75, 2.4, z + e * 0.005, ry, B, { n: 2 }); lancet(q, D, 0.34, 0.85, x + 0.75, 0.85, z + e * 0.005, ry, 'dark', {}); }
  }
  // the gable on the avenue
  q.box(C, 0.5, 4.5, z1 - z0 - 0.5, F - 0.2, 0, m);
  face(q, E, (s) => {
    const f = F + 0.05, X = -m; s.add(C, tri(4.3, 2.75, 0.4), X, 4.5, f); for (const e of [-1, 1]) s.limb(D, [X + e * 2.2, 4.45, f], [X, 7.3, f], 0.09, 0.09, 4); spike(s, D, X, 7.15, f - 0.1, 0.12, 0.8);
    lancet(s, D, 1.45, 2.9, X, 2.5, f, S, B, { n: 3, frame: 0.18, d: 0.14 }); wheel(s, D, 0.34, X, 5.95, f, S, 8); for (const e of [-1, 1]) lancet(s, D, 0.42, 1.5, X + e * 1.45, 2.7, f, S, B, { n: 2 });
    lancet(s, D, 1, 1.9, X, 0.05, f, S, 'dark', { frame: 0.16, d: 0.24 }); s.wall('doors', 0.94, 0.95, X, 0.05, f + 0.03, S, { n: 2 }); s.add(D, tri(1.7, 1.15), X, 1.45, f + 0.008); for (const e of [-1, 1]) { lancet(s, D, 0.55, 1.25, X + e * 1.4, 0.05, f, S, 0x4a2a1c, { frame: 0.09, d: 0.12 }); s.box(0xc79c2e, 0.22, 1.1, 0.02, X + e * 0.76, 0.9, f + 0.26); } s.box(D, 4.2, 0.09, 0.12, X, 2.3, f);
  });
  q.box(C, 0.7, 5.6, 0.7, F - 0.15, 0, z0 + 0.25); q.cyl('verdigris', 0.3, 0.32, 0.6, 8, F - 0.15, 5.6, z0 + 0.25); q.cyl('verdigris', 0, 0.4, 1.5, 8, F - 0.15, 6.2, z0 + 0.25); // (the north turret, copper on top)
  // the great tower
  const tx = 4.62, tz = 1.68, r = 0.98; q.box(C, 2 * r, 8.6, 2 * r, tx, 0, tz); q.box(L, 2 * r + 0.3, 0.5, 2 * r + 0.3, tx, 0, tz);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = tx + a * r, z = tz + b * r; q.box(C, 0.5, 3.4, 0.5, x, 0, z); q.box(C, 0.42, 6.4, 0.42, x - a * 0.03, 0, z - b * 0.03); q.box(C, 0.32, 9, 0.32, x - a * 0.06, 0, z - b * 0.06); for (const y of [3.4, 6.4]) q.box(D, 0.54, 0.1, 0.54, x, y, z); q.cyl(D, 0, 0.26, 1.35, 4, x - a * 0.06, 9, z - b * 0.06); }
  for (const ry of [E, S, N, W]) face(q, ry, (s) => {
    lancet(s, D, 0.62, 1.7, 0, 2.15, r, S, B, { n: 2, d: 0.12 }); lancet(s, D, 0.4, 1, 0, 0.7, r, S, 'dark'); for (let i = 0; i < 4; i++) lancet(s, D, 0.22, 0.7, -0.51 + i * 0.34, 4.5, r, S, 'dark', { frame: 0.05, k: 3 });
    s.add(D, tri(1.6, 1.3), 0, 5.3, r + 0.02); s.take(clock(0.27), 0, 0, 5.75, r + 0.06); for (const e of [-1, 1]) lancet(s, D, 0.46, 1.6, e * 0.38, 6.75, r, S, 'louver', { d: 0.1 }); for (const y of [2, 4.3, 5.25, 6.6, 8.5]) s.box(D, 2 * r, 0.09, 0.12, 0, y, r + 0.02);
  }, tx, tz);
  q.cyl(C, 0.06, 1, 8.2, 8, tx, 8.6, tz); for (let i = 0; i < 4; i++) face(q, i * E, (g) => { g.box(C, 0.46, 0.7, 0.4, 0, 9.1, 0.78); lancet(g, D, 0.24, 0.6, 0, 9.15, 0.98, S, 'dark', { frame: 0.05, k: 3 }); g.add(D, tri(0.56, 0.7, 0.45), 0, 9.8, 1); }, tx, tz);
  for (const [y, k] of [[11, 0.74], [12.8, 0.53], [14.4, 0.34]]) q.cyl(D, k, k + 0.03, 0.1, 8, tx, y, tz); q.ball(D, 0.1, tx, 16.85, tz); q.box('gold', 0.03, 0.5, 0.03, tx, 16.9, tz); q.box('gold', 0.03, 0.03, 0.24, tx, 17.18, tz);
  q.steps(D, 3.6, 0.12, 0.25, 2, F + 0.06, m, E); q.rail('iron', [-5.7, z1 + 0.42], [3.4, z1 + 0.42], 0, 0.3, 0.16, { t: 0.02 });
  return q;
}

/** The Dakota (Henry J. Hardenbergh, 1884): buff brick round a court, a bay up its park side, gables, dormers and tall chimneys on a steep dark roof. */
function dakota() {
  const q = new Skin(), X = 5.95, Z = 6.1, T = 0x7a5a3e, R = 3.85, H = 6.1, M = 0xb48c56, K = 0x4a4f52; // (+x: Central Park West, +z: 72nd Street and the gate)
  for (const e of [-1, 1]) { q.bar('buffwin', -X, X, e > 0 ? Z - R : -Z, e > 0 ? Z : -Z + R, 0, H, { m: 8, top: null }); q.bar('buffwin', e > 0 ? X - R : -X, e > 0 ? X : -X + R, -Z + R, Z - R, 0, H, { m: 8, top: null, skip: 'ns' }); q.cyl(0x6b7a70, 0.5, 0.55, 0.16, 10, 0, 0.03, e); q.cyl('bronze', 0.05, 0.08, 0.5, 6, 0, 0.18, e); }
  q.floor('paving', 2 * (X - R), 2 * (Z - R), 0, 0.03, 0);
  // the roof: steep slopes out and in, a flat between them
  const y1 = H + 2.1, P4 = (a, b) => [[-a, -b], [a, -b], [a, b], [-a, b]], O = P4(X, Z), O1 = P4(X - 0.95, Z - 0.95), J1 = P4(X - R + 0.6, Z - R + 0.6), J = P4(X - R, Z - R), V = ([x, z], y) => [x, y, z];
  for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; q.panel('slate', V(O[k], H), V(O[i], H), V(O1[i], y1), V(O1[k], y1), 9, 2); q.panel('slate', V(J[i], H), V(J[k], H), V(J1[k], y1), V(J1[i], y1), 5, 2); q.add(K, quads([[V(O1[k], y1), V(O1[i], y1), V(J1[i], y1), V(J1[k], y1)]])); }
  // each street front: belts, the balcony's iron rail, quoins, gables, dormers
  const front = (s, hw, f, k) => {
    s.wall('ashlar', 2 * hw, 0.4, 0, 0, f + 0.01); for (const [y, h, d] of [[1.55, 0.12, 0.12], [1.72, 0.06, 0.08], [3.05, 0.07, 0.07], [H - 0.2, 0.2, 0.26]]) s.box(T, 2 * hw + 0.1, h, d, 0, y, f + d / 2); for (let i = 0, n = Math.round(hw * 4); i < n; i++) s.box(T, 0.12, 0.16, 0.2, -hw + 0.2 + i * (2 * hw - 0.4) / (n - 1), H - 0.36, f + 0.08);
    s.rail('iron', [-hw, f + 0.24], [hw, f + 0.24], H, 0.22, 0.17, { t: 0.02, foot: 1 }); for (const e of [-1, 1]) for (let j = 0; j < 14; j++) s.box(T, j % 2 ? 0.3 : 0.18, H / 14 - 0.02, 0.05, e * (hw - 0.12), j * H / 14, f + 0.02);
    const gable = (x, w, h) => {
      s.box(M, w, 0.5, 0.06, x, H, f); s.add(M, tri(w, h - 0.5), x, H + 0.5, f + 0.03); for (const e of [-1, 1]) { s.limb(T, [x + e * (w / 2 + 0.05), H + 0.48, f], [x, H + h + 0.05, f], 0.07, 0.07, 4); spike(s, T, x + e * w / 2, H + 0.45, f, 0.1, 0.6); }
      s.add(K, quads([[[w / 2, 0.5, 0], [w / 2, 0.5, -1.2], [0, h, -1.2], [0, h, 0]], [[-w / 2, 0.5, -1.2], [-w / 2, 0.5, 0], [0, h, 0], [0, h, -1.2]]]), x, H, f); spike(s, T, x, H + h, f, 0.1, 0.55);
      const n = w > 2.6 ? 3 : 1; for (let i = 0; i < n; i++) win(s, f + 0.02, x + (i - (n - 1) / 2) * 0.62, H + 0.32, 0.36, 0.56, T, { head: 1 }); if (n > 1) win(s, f + 0.02, x, H + 1.2, 0.36, 0.5, T, { head: 1 }); s.arch(T, 0.24, 0.34, x, H + h - (n > 1 ? 0.95 : 0.8), f + 0.02, S, 'dark', { frame: 0.06, d: 0.05, n: 6 });
    };
    const dorm = (x) => { s.box(T, 0.5, 0.85, 0.7, x, H + 0.1, f - 0.42); s.box('glass', 0.3, 0.5, 0.02, x, H + 0.28, f - 0.06); s.cyl(T, 0, 0.4, 0.5, 4, x, H + 0.95, f - 0.42); };
    const round = (x, y, z, r, h, w) => { for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.62; s.box(M, 0.11, h, 0.08, x + Math.sin(a) * r, y, z + Math.cos(a) * r, a); if (w && i < 4) { const b = a + 0.31; s.box('glass', w, h * 0.9, 0.03, x + Math.sin(b) * r, y, z + Math.cos(b) * r, b); } } };
    if (k === 'gate') {
      gable(0, 3.6, 3.1); gable(-4.6, 1.9, 2.2); gable(4.6, 1.9, 2.2); for (const x of [-3.2, -2.4, 2.4, 3.2]) dorm(x);
      s.arch(T, 1.5, 1.95, 0, 0, f, S, 0x1c1917, { frame: 0.3, d: 0.2, n: 10 }); s.arch(T, 1.1, 1.65, 0, 0, f + 0.02, S, 'grille', { frame: 0.08, d: 0.06, n: 8 });
      for (let j = 0; j < 3; j++) { s.box(T, 1.5, 0.1, 0.24, 0, 2.6 + j * 1.05, f + 0.12); s.box(M, 1.3, 0.9, 0.16, 0, 2.7 + j * 1.05, f + 0.08); for (const x of [-0.4, 0, 0.4]) s.box('glass', 0.28, 0.62, 0.03, x, 2.86 + j * 1.05, f + 0.17); } for (const e of [-1, 1]) lamp(s, e * 1.25, f + 0.35, 0.85, { n: 1, c: 'iron', r: 0.1 });
    } else if (k === 'park') {
      for (let j = 0; j < 5; j++) { const y = 1.0 + j * 1.02; s.cyl(M, 0.52, 0.52, 0.34, 10, 0, y, f + 0.05); s.cyl(T, 0.47, 0.47, 0.6, 10, 0, y + 0.34, f + 0.05); round(0, y + 0.34, f + 0.05, 0.5, 0.6, 0.24); s.cyl(T, 0.58, 0.55, 0.09, 10, 0, y + 0.94, f + 0.05); }
      s.cyl(T, 0.52, 0.12, 0.42, 10, 0, 0.6, f + 0.05); s.cyl(M, 0.6, 0.6, 1.1, 10, 0, H, f - 0.05); round(0, H + 0.3, f - 0.05, 0.6, 0.6, 0.26); s.cyl(K, 0.08, 0.74, 1.25, 10, 0, H + 1.1, f - 0.05); spike(s, 'verdigris', 0, H + 2.3, f - 0.05, 0.07, 0.5);
      for (const e of [-1, 1]) { gable(e * 3.9, 3.1, 2.8); dorm(e * 1.5); dorm(e * 2.1); for (let j = 0; j < 3; j++) { s.box(T, 1.3, 0.08, 0.3, e * 3.9, 1.9 + j * 1.3, f + 0.14); s.rail('iron', [e * 3.9 - 0.62, f + 0.28], [e * 3.9 + 0.62, f + 0.28], 1.98 + j * 1.3, 0.2, 0.14, { t: 0.016 }); } }
    } else { gable(0, 3, 2.7); for (const x of [-4.4, -3.4, -2.3, 2.3, 3.4, 4.4]) dorm(x); }
    for (let i = 0, n = Math.round(hw * 1.35); i < n; i++) { const x = -hw + 0.8 + i * (2 * hw - 1.6) / (n - 1); if (Math.abs(x) > 1) s.arch(T, 0.44, 0.85, x, 0.55, f + 0.005, S, 'glass', { frame: 0.09, d: 0.07, n: 6 }); }
    if (k === 'gate') for (const e of [-1, 1]) s.rail('iron', [e * 1.1, f + 0.4], [e * hw, f + 0.4], 0, 0.28, 0.2, { t: 0.02 }); else if (k) s.rail('iron', [-hw, f + 0.4], [hw, f + 0.4], 0, 0.28, 0.2, { t: 0.02 });
  };
  face(q, S, (s) => front(s, X, Z, 'gate')); face(q, E, (s) => front(s, Z, X, 'park')); face(q, N, (s) => front(s, X, Z, '')); face(q, W, (s) => front(s, Z, X, ''));
  for (const [x, z] of [[-3.6, 4.6], [3.6, 4.6], [-3.6, -4.6], [3.6, -4.6], [4.5, 1.6], [4.5, -1.6], [-4.5, 1.6], [-4.5, -1.6]]) { q.box(M, 0.6, 2.4, 0.3, x, H + 1.2, z); q.box(T, 0.7, 0.12, 0.4, x, H + 3.55, z); for (const e of [-0.18, 0, 0.18]) q.cyl(T, 0.05, 0.06, 0.22, 6, x + e, H + 3.67, z); }
  return q;
}

/** The Metropolitan Club (McKim, Mead and White, 1894): a white marble palazzo under a deep cornice, its court behind columns on 60th Street. */
function metropolitan() {
  const q = new Skin(), C = 0xe2dccf, D = 0xcfc7b7, x0 = -6.7, x1 = 1.7, z0 = -2.75, z1 = 2.75, H = 5.1, m = (x0 + x1) / 2, G = 0x6f9585; // (-x: Fifth Avenue, +z: 60th Street)
  q.bar('travertine', x0, x1, z0, z1, 0, H, { top: 'roof' }); q.bar('travertine', 4.9, 6.7, z0, z1, 0, 3.3, { top: 'roof', rim: 0.14, rimc: C }); q.bar('travertine', x1, 4.9, z0, -1, 0, 3.3, { top: 'roof', rim: 0.14, rimc: C });
  const side = (s, hw, f, n) => {
    for (let i = 0; i < 6; i++) s.box(i % 2 ? C : D, 2 * hw + 0.05, 0.22, 0.05, 0, 0.06 + i * 0.245, f + 0.02); for (const [y, h, d] of [[1.52, 0.1, 0.12], [3.05, 0.08, 0.09], [3.72, 0.07, 0.08]]) s.box(C, 2 * hw + 0.05, h, d, 0, y, f + d / 2);
    for (let i = 0; i < n; i++) { const x = -hw + hw * (2 * i + 1) / n; win(s, f + 0.03, x, 0.5, 0.46, 0.72, C); win(s, f, x, 1.8, 0.52, 0.95, C, { head: i % 2 ? 2 : 1 }); s.rail(C, [x - 0.3, f + 0.12], [x + 0.3, f + 0.12], 1.62, 0.16, 0.12, { t: 0.035 }); win(s, f, x, 3.2, 0.4, 0.36, C); win(s, f, x, 3.9, 0.42, 0.62, C, { head: 1 }); }
    for (const e of [-1, 1]) for (let i = 0; i < 14; i++) s.box(C, i % 2 ? 0.34 : 0.24, 0.23, 0.05, e * (hw - 0.14), 1.62 + i * 0.235, f + 0.02);
    s.box(D, 2 * hw, 0.3, 0.05, 0, H - 0.42, f + 0.02); for (let i = 0, k = Math.round(hw * 7); i < k; i++) s.box(C, 0.13, 0.16, 0.36, -hw + (i + 0.5) * 2 * hw / k, H - 0.14, f + 0.18); s.box(C, 2 * hw + 0.8, 0.09, 0.44, 0, H + 0.02, f + 0.22); s.box(C, 2 * hw + 0.9, 0.09, 0.52, 0, H + 0.11, f + 0.26);
  };
  face(q, S, (s) => side(s, (x1 - x0) / 2, z1, 7), m); face(q, W, (s) => side(s, z1, -x0, 5)); face(q, N, (s) => side(s, (x1 - x0) / 2, -z0, 7), m);
  const a = x0 + 2, b = x1 - 2; q.box(G, x1 - x0 + 0.5, 0.12, z1 - z0 + 0.5, m, H + 0.2, 0); q.add(G, quads([[[x0, 0, z1], [x1, 0, z1], [b, 0.55, 0.3], [a, 0.55, 0.3]], [[x1, 0, z0], [x0, 0, z0], [a, 0.55, -0.3], [b, 0.55, -0.3]], [[x1, 0, z1], [x1, 0, z0], [b, 0.55, -0.3], [b, 0.55, 0.3]], [[x0, 0, z0], [x0, 0, z1], [a, 0.55, 0.3], [a, 0.55, -0.3]], [[a, 0.55, 0.3], [b, 0.55, 0.3], [b, 0.55, -0.3], [a, 0.55, -0.3]]]), 0, H + 0.32, 0);
  // the court: twin columns with a gate between them, a door at the side
  q.floor('paving', 3.2, 3.7, 3.3, 0.04, 0.85); for (const x of [1.95, 2.25, 4.35, 4.65]) q.column(C, x, 2.55, 0, 1.55, 0.1, 'cor', 8); q.box(C, 3.2, 0.3, 0.36, 3.3, 1.55, 2.55); q.box(C, 3.3, 0.07, 0.46, 3.3, 1.85, 2.55); balus(q, 2.6, 3.1, 1.9, C, 3.3); q.rail('iron', [2.4, 2.55], [4.2, 2.55], 0, 1.05, 0.12, { t: 0.02 }); q.arch(C, 0.75, 1.35, x1 + 0.005, 0.05, 0.6, E, 'grille', { frame: 0.13, d: 0.1 });
  for (const y of [0.5, 1.8]) { for (let i = -1; i < 2; i++) win(q, -1, 3.3 + i, y, 0.42, 0.8, C, { head: 1 }); for (const e of [-0.4, 0.4]) win(q, z1, 5.8 + e, y, 0.36, 0.78, C, { head: 1 }); } cornice(q, z1, 1.8, 3.25, C, 0.26, 5.8);
  return q;
}

/** The Racquet and Tennis Club (McKim, Mead and White, 1918): a Florentine front on Park Avenue, a loggia of three arches, blind arches where the courts are. */
function racquet() {
  const q = new Skin(), X = 2.95, Z = 6.1, C = 0xcabfa8, H = 6.9; // (+x: Park Avenue)
  q.bar('buff', -X, X, -Z, Z, 0, H, { top: 'roof' }); q.bar('ashlar', -X - 0.05, X + 0.05, -Z - 0.05, Z + 0.05, 0, 1.95, { top: C });
  const side = (s, hw, f, n, park) => {
    for (let i = 1; i < 8; i++) s.box(0xb0a48d, 2 * hw + 0.1, 0.025, 0.03, 0, i * 0.245, f + 0.05); s.box(C, 2 * hw + 0.2, 0.13, 0.2, 0, 1.92, f + 0.08); s.box(C, 2 * hw + 0.1, 0.09, 0.12, 0, 4.42, f + 0.05);
    const b = 2 * hw / n; for (let i = 0; i < n; i++) {
      const x = -hw + (i + 0.5) * b, mid = park && Math.abs(i - (n - 1) / 2) < 1.5;
      s.arch(C, 0.72, 1.45, x, 0.05, f + 0.05, S, mid && i === (n - 1) / 2 ? 'grille' : 'glass', { frame: 0.16, d: 0.08, n: 8 });
      if (mid) { s.arch(C, b - 0.42, 2.0, x, 2.12, f, S, 0x3a332b, { frame: 0.2, d: 0.16, n: 10 }); for (const e of [-1, 1]) s.column(C, x + e * (b / 2 - 0.05), f + 0.16, 2.12, 1.15, 0.085, 'cor', 8); s.wall('panes', b - 0.6, 0.9, x, 2.16, f + 0.035, S, { n: 2, m: 1 }); balus(s, f + 0.3, b - 0.1, 2.04, C, x); }
      else { win(s, f, x, 2.25, 0.5, 1.02, C, { head: 1 }); win(s, f, x, 3.72, 0.4, 0.42, C); }
      s.arch(C, b - 0.5, 1.75, x, 4.62, f, S, 'buff', { frame: 0.1, d: 0.06, n: 8 });
    }
    for (const e of [-1, 1]) for (let i = 0; i < 20; i++) s.box(C, i % 2 ? 0.36 : 0.24, 0.235, 0.05, e * (hw - 0.14), 2.08 + i * 0.24, f + 0.02);
    for (let i = 0, k = Math.round(hw * 6); i < k; i++) s.box(C, 0.14, 0.15, 0.34, -hw + (i + 0.5) * 2 * hw / k, H - 0.16, f + 0.17); s.box(C, 2 * hw + 0.8, 0.12, 0.46, 0, H, f + 0.21); balus(s, f + 0.1, 2 * hw + 0.1, H + 0.12, C);
  };
  face(q, E, (s) => side(s, Z, X, 7, 1)); face(q, S, (s) => side(s, X, Z, 3)); face(q, N, (s) => side(s, X, Z, 3)); face(q, W, (s) => { for (let i = 0; i < 7; i++) win(s, X, -5.1 + i * 1.7, 2.6, 0.5, 0.8, C); });
  face(q, E, (s) => { for (const e of [-1, 1]) s.flag(e > 0 ? [0xb22234, 0xf4f0ea, 0x3c3b6e] : [0x1c2f5c, 0x9c2430], e * 1.4, 4.3, X + 0.35, 1.6, 0.3, { l: 0.75 }); });
  return q;
}

/** Cartier's mansion (Robert W. Gibson, 1905): the town house said to have been had for a string of pearls, red awnings at every window. */
function cartier() {
  const q = new Skin(), X = 3.85, Z = 2.55, C = 0xbdb19c, D = 0xa99d88, R = 0x9c1c28, H = 5.75; // (-x: Fifth Avenue, -z: 52nd Street)
  q.bar('ashlar', -X, X, -Z, Z, 0, H, { top: 'roof' });
  const awn = (s, f, x, y, w, d = 0.26, h = 0.24) => { const r = f + d, p = [[x - w / 2, y, r], [x + w / 2, y, r], [x + w / 2, y + h, f + 0.02], [x - w / 2, y + h, f + 0.02]]; s.add(R, quads([p, [p[1], p[0], p[3], p[2]], [[p[0][0], y - 0.08, r], [p[1][0], y - 0.08, r], p[1], p[0]], [p[0], p[3], [p[0][0], y, f + 0.02]], [p[2], p[1], [p[1][0], y, f + 0.02]]])); };
  const side = (s, hw, f, n, main) => {
    const b = 2 * hw / n; s.box(D, 2 * hw + 0.04, 0.25, 0.05, 0, 0, f + 0.02); s.box(C, 2 * hw + 0.15, 0.12, 0.18, 0, 1.36, f + 0.08); s.rail('iron', [-hw + 0.1, f + 0.16], [hw - 0.1, f + 0.16], 1.5, 0.24, 0.1, { t: 0.018, foot: 1 });
    for (let i = 0; i < n; i++) {
      const x = -hw + (i + 0.5) * b, mid = main && i === (n - 1) / 2, w = Math.min(b - 0.4, 1.05);
      if (mid) { s.wall('doors', w, 0.92, x, 0.03, f + 0.055, S, { n: 2 }); awn(s, f, x, 0.98, w + 0.24, 0.42, 0.32); } else { s.box('gold', w + 0.08, 0.92, 0.03, x, 0.16, f + 0.05); s.wall('shops', w, 0.84, x, 0.2, f + 0.075, S, { n: 1 }); awn(s, f, x, 0.98, w + 0.1, 0.3); }
      win(s, f, x, 1.62, 0.5, 0.86, C, { head: 2, g: 'warm' }); awn(s, f + 0.03, x, 2.28, 0.5, 0.2, 0.2); win(s, f, x, 2.98, 0.48, 0.7, C, { head: 1, g: 'warm' }); awn(s, f + 0.03, x, 3.48, 0.48, 0.18, 0.18); win(s, f, x, 4.02, 0.42, 0.46, C); win(s, f, x, 4.88, 0.38, 0.34, C);
      s.rail(C, [x - 0.28, f + 0.12], [x + 0.28, f + 0.12], 2.84, 0.13, 0.1, { t: 0.03 });
    }
    for (let i = 0; i <= n; i++) pilaster(s, f, Math.max(-hw + 0.12, Math.min(hw - 0.12, -hw + i * b)), 1.52, 3.05, 0.17, C); s.box(C, 2 * hw + 0.1, 0.18, 0.14, 0, 4.58, f + 0.06); cornice(s, f, 2 * hw + 0.2, H - 0.35, C, 0.4); balus(s, f + 0.05, 2 * hw, H - 0.18, C);
    if (main) { s.take(clock(0.17), 0, 0, 2.72, f + 0.16); [[0x3c3b6e, 0xb22234, 0xf4f0ea], [0x1a3a8a, 0xf4f0ea, 0xc8202a], [0x24407c, 0xf4f0ea, 0xb22234]].forEach((F, i) => { const x = -1.6 + i * 1.6; s.limb('steel', [x, 1.5, f + 0.12], [x, 2.35, f + 0.75], 0.015, 0.012, 4); F.forEach((c, j) => s.box(c, 0.02, 0.62, 0.15, x, 1.62 + j * 0.06, f + 0.38 + j * 0.145)); }); }
  };
  face(q, W, (s) => side(s, Z, X, 3, 1)); face(q, N, (s) => side(s, X, Z, 5, 0)); face(q, S, (s) => cornice(s, Z, 2 * X, H - 0.35, C, 0.2));
  q.box(D, 3.6, 0.7, 2.4, 0.6, H, 0); q.wall('limewin', 3.4, 0.6, 0.6, H + 0.05, -1.21, N);
  return q;
}

/** Saks Fifth Avenue (Starrett and van Vleck, 1924): limestone over a granite foot, fluted pilasters, setbacks, a row of flags over the avenue. */
function saks() {
  const q = new Skin(), X = 6.1, Z = 6, C = 0xc6bca9, H = 7.6; // (-x: Fifth Avenue, +z: 49th Street)
  q.bar('limewin', -X, X, -Z, Z, 0, H, { top: 'roof', rim: 0.18, rimc: C, m: 10 }); q.bar('limewin', -X + 1.1, X - 0.6, -Z + 0.7, Z - 0.7, H, 9.2, { top: 'roof', rim: 0.16, rimc: C, m: 2 }); q.bar('limewin', -X + 2.3, X - 1.2, -Z + 1.5, Z - 1.5, 9.2, 10.7, { top: 'roof', rim: 0.14, rimc: C, m: 2 }); q.box(0x8d8a82, 2.6, 0.7, 1.8, 0.6, 10.7, 0);
  const side = (s, hw, f, n, main) => {
    const b = (2 * hw - 0.5) / n; s.wall('granite', 2 * hw, 1.5, 0, 0, f + 0.012); s.box(C, 2 * hw + 0.1, 0.13, 0.2, 0, 1.46, f + 0.08); s.wall('ashlar', 2 * hw, 0.7, 0, 1.58, f + 0.012); s.box(C, 2 * hw + 0.1, 0.09, 0.14, 0, 2.26, f + 0.06);
    for (let i = 0; i < n; i++) {
      const x = -hw + 0.25 + (i + 0.5) * b, door = main ? i === 2 || i === n - 3 : i === (n - 1) / 2; s.box('bronze', b - 0.3, 1.08, 0.05, x, 0.06, f + 0.03); s.wall(door ? 'doors' : 'shops', b - 0.42, door ? 0.86 : 0.98, x, 0.08, f + 0.065, S, { n: door ? 3 : 1 }); if (door) s.box('bronze', b - 0.1, 0.1, 0.5, x, 1.05, f + 0.27);
      win(s, f + 0.01, x, 1.72, 0.5, 0.36, C); s.box('dark', b - 0.5, 3.2, 0.02, x, 2.42, f + 0.02); for (const y of [3.35, 4.45]) s.box('bronze', b - 0.5, 0.34, 0.06, x, y, f + 0.03); s.box(C, 0.06, 3.2, 0.06, x, 2.42, f + 0.03);
    }
    for (let i = 0; i <= n; i++) { const x = -hw + 0.25 + i * b; s.box(C, 0.36, 3.25, 0.1, x, 2.36, f + 0.05); for (const e of [-0.1, 0, 0.1]) s.box(0xa89e8a, 0.03, 2.8, 0.02, x + e, 2.55, f + 0.105); s.box(C, 0.46, 0.2, 0.16, x, 5.5, f + 0.07); }
    s.box(C, 2 * hw + 0.1, 0.24, 0.14, 0, 5.68, f + 0.06); cornice(s, f, 2 * hw + 0.1, 5.98, C, 0.32); cornice(s, f, 2 * hw + 0.1, H - 0.02, C, 0.24);
    if (main) { s.sign('SAKS FIFTH AVENUE', 'dark', 0.2, 0, 1.18, f + 0.13, 0, { w: 3, board: 0.04, thick: 0.05 }); for (let i = 0; i < 8; i++) { const x = -4.9 + i * 1.4; s.limb('steel', [x, 1.75, f + 0.1], [x, 2.75, f + 0.85], 0.018, 0.012, 4); s.box(i % 2 ? 0xf4f0ea : 0x22252a, 0.02, 0.66, 0.4, x, 1.86, f + 0.6); } }
  };
  face(q, W, (s) => side(s, Z, X, 9, 1)); face(q, S, (s) => side(s, X, Z, 9)); face(q, N, (s) => side(s, X, Z, 9)); face(q, E, (s) => side(s, Z, X, 9));
  return q;
}

/** The Villard Houses (McKim, Mead and White, 1884), brownstone round a court on Madison Avenue, and the dark tower of the Palace that stands behind them. */
function palace() {
  const q = new Skin(), X = 5.85, Z = 5.85, C = 0x705a4e, D = 0x8a7264, L = 0x5a483f, H = 4.05, xi = -1.75; // (-x: Madison Avenue, +z: 50th Street)
  // the tower: bronze glass, a bay standing out up its middle, its top cut back
  q.bar('curtaindk', 0.35, X, -Z + 0.1, Z - 0.1, 0, 5.2, { top: 'roof', rim: 0.2, rimc: 0x3a322b }); q.bar('curtaindk', 0.7, X - 0.2, -Z + 0.7, Z - 0.7, 5.2, 32.6, { top: 'roof', ribs: 0.74, rc: 0x5a4a3c, rd: 0.1, rw: 0.13 }); q.bar('curtaindk', 0.45, X, -2.6, 2.6, 5.2, 31.4, { top: 'roof', ribs: 0.74, rc: 0x4b3e33, rd: 0.1, rw: 0.13 }); q.bar('louver', 1.4, X - 0.9, -3.4, 3.4, 32.6, 33.9, { top: 'roof' });
  // the houses: two wings and the block between them
  q.bar('greystone', -X, xi, -Z, -2.35, 0, H, { top: L }); q.bar('greystone', -X, xi, 2.35, Z, 0, H, { top: L }); q.bar('greystone', xi, 0.35, -Z, Z, 0, H, { top: L });
  const side = (s, x0, x1, f, n, arc) => {
    const w = x1 - x0, b = w / n, m = (x0 + x1) / 2; s.box(C, w, H, 0.03, m, 0, f + 0.005); for (let i = 1; i < 5; i++) s.box(L, w, 0.03, 0.03, m, i * 0.27, f + 0.015); for (const [y, d] of [[1.4, 0.12], [2.66, 0.09]]) s.box(D, w + 0.06, 0.1, d, m, y, f + d / 2);
    for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * b; if (arc) { s.arch(D, b - 0.24, 1.25, x, 0.04, f + 0.02, S, 'warm', { frame: 0.1, d: 0.14, n: 8 }); s.wall('doors', b - 0.3, 0.8, x, 0.04, f + 0.05, S, { n: 1 }); } else win(s, f + 0.02, x, 0.42, 0.36, 0.66, D); win(s, f + 0.02, x, 1.68, 0.38, 0.76, D, { head: 1 }); s.arch(D, 0.36, 0.66, x, 2.84, f + 0.02, S, 'glass', { frame: 0.08, d: 0.05, n: 6 }); win(s, f + 0.02, x, 3.62, 0.3, 0.18, D); }
    for (let i = 0, k = Math.round(w * 4); i < k; i++) s.box(D, 0.11, 0.12, 0.24, x0 + (i + 0.5) * w / k, H - 0.08, f + 0.12); s.box(D, w + 0.4, 0.1, 0.36, m, H + 0.03, f + 0.16);
  };
  face(q, W, (s) => { side(s, -Z, -2.35, X, 3); side(s, 2.35, Z, X, 3); side(s, -2.35, 2.35, -xi, 5, 1); }); face(q, S, (s) => { side(s, -X, 0.35, Z, 6); side(s, -X, xi, -2.35, 4); }); face(q, N, (s) => { side(s, -0.35, X, Z, 6); side(s, -xi, X, -2.35, 4); });
  q.floor('paving', X + xi, 4.6, (-X + xi) / 2, 0.04, 0); q.cyl(0x8d8a82, 0.4, 0.45, 0.24, 10, -3.8, 0.04, 0); q.cyl('verdigris', 0.06, 0.1, 0.5, 6, -3.8, 0.28, 0); for (const z of [-1.9, 1.9]) { q.box(C, 0.3, 0.8, 0.3, -X + 0.2, 0, z); lamp(q, -X + 0.2, z, 1.5, { n: 1, c: 'iron', r: 0.13 }); q.rail('iron', [-X + 0.2, z], [-X + 0.2, z * 0.42], 0, 0.62, 0.11, { t: 0.02 }); }
  q.wall('doors', 1.7, 0.86, 3.1, 0.03, Z - 0.08, S, { n: 5 }); q.box('bronze', 2.2, 0.1, 0.7, 3.1, 0.92, Z + 0.2); q.sign('THE PALACE', 'gold', 0.18, 3.1, 1.02, Z + 0.52, 0, { board: 0.03, thick: 0.04 });
  return q;
}

export function buildAvenue(c) {
  const Q = parkQuarter(c, 'cityQ'), put = (id, paint, hp, tint) => { const p = ownAt(id); return Q.put(id, p.x, p.z, p.rot, [p.w, p.d, p.height], paint, { name: p.name, hp, tint }); };
  put('saint_thomas_episcopal_church', thomas(), 210, 0xc9bfac);
  put('temple_emanu_el', emanuel(), 230, 0xcfc3aa);
  put('fifth_avenue_presbyterian_church', presbyterian(), 180, 0x73503f);
  put('the_dakota', dakota(), 240, 0xb48c56);
  put('metropolitan_club', metropolitan(), 130, 0xe2dccf);
  put('racquet_and_tennis_club', racquet(), 150, 0xcabfa8);
  put('cartier', cartier(), 90, 0xbdb19c);
  put('saks_fifth_avenue', saks(), 220, 0xc6bca9);
  put('lotte_new_york_palace', palace(), 260, 0x5a4a3c);
  return Q.done();
}
