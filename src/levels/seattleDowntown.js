// Downtown's best-known buildings: the shops round Westlake, the Convention Center's halls over Pike Street, the courthouses, the
// theatres, the art museum and the big hotel. From OpenStreetMap's outlines (OpenStreetMap contributors, ODbL 1.0), the aerial
// photograph of 2025 and photographs. How the rows are read: seattleLandmarks.js. In this grid +x is up the hill, +z down the avenues.
import { METAL, SHINY, GLOW, ringOf, rect, grow } from './seattleKit.js';

const R = 0.553, WHITE = 0xe9e7e0, CREAM = 0xddd5c0, STONE = 0xcfc5ae, STEEL = METAL + 0xb9bfc4, DARK = 0x2a2e31, IRON = METAL + 0x33383b, BRONZE = METAL + 0x6b4f33, CONC = 0xb5b2a9;
/** Awnings and flat canopies on a wall: at x, z, facing ry. */
const canopy = (a, c, w, d, x, y, z, ry, t = 0.12) => a.at(x, y, z, ry, () => { a.box(c, w, t, d, 0, 0, d / 2); a.box(0xf3e6c4, w - 0.1, 0.01, d - 0.1, 0, -0.012, d / 2); for (const s of [-1, 1]) a.bar(IRON, [s * (w / 2 - 0.15), t, d - 0.1], [s * (w / 2 - 0.15), t + d * 0.6, 0], 0.03); });
/** A bridge between two buildings over a street: w long, its floor at y. */
export const bridge = (id, x, z, rot, w, d, y, h, glass = 'cwG', wall = STEEL) => ({ id, x, z, rot, w, d, h: y + h + 0.15, minor: true, soft: true, map: false, high: true, bridge: true, tint: 0xa9b4b6,
  make: (a) => { a.slab(wall, rect(w, d), y - 0.16, 0.16); a.prism(glass, rect(w, d - 0.08), y, h, null, (i) => i % 2 === 1); a.slab(wall, rect(w, d + 0.08), y + h, 0.14); for (const s of [-1, 1]) a.bar(wall, [-w / 2, y - 0.2, s * d / 2], [w / 2, y - 0.2, s * d / 2], 0.08, 0.16); } });

// ---- the shops: Frederick & Nelson's store (1918), the Medical Dental Building on its corner (1925), Pacific Place (1998), the Bon Marché (1929) ----
function nordstrom(a) {
  const P = rect(15.2, 15.3);
  a.mass('terra', P, 0, [{ h: 1.25, pane: 'shop', pw: 0.8, ph: 0.62, foot: 0.06, line: STONE, lh: 0.12, lo: 0.16 }, { h: 0.8, pane: 'pair', pw: 0.72, ph: 0.62, line: STONE }, ...Array(7).fill({ h: 0.78, n: 2, pane: 'sash', pw: 0.72, ph: 0.6, sill: STONE }), { h: 0.86, n: 2, pane: 'sash', pw: 0.72, ph: 0.6, sill: STONE, line: STONE }], { bay: 1.7, pier: [0xe4dcc8, 0.2, 0.06, 0], cornice: [CREAM, 0.32, 0.26], parapet: 0.3, foot: ['gran', 0.1] });
  a.mass('terra', rect(8.4, 5.6, -3.0, -4.4), 8.37, [{ h: 0.9, pane: 'office', pw: 0.6 }], { bay: 1.4, parapet: 0.12 }); a.plant(4.4, 8.38, -4.6, 3.2, 2.2, 0.6).plant(4.4, 8.38, 2.6, 2.4, 1.8, 0.5).plant(-3.4, 8.38, 3, 2, 2, 0.4);
  for (const [x, z, ry, w] of [[0, 7.65, 0, 14.6], [7.6, 0, Math.PI / 2, 14.6], [-7.6, 2, -Math.PI / 2, 11]]) canopy(a, 0x6d6a60, w, 0.62, x, 1.0, z, ry, 0.08);
  for (const s of [-1, 1]) { a.box(DARK, 1.5, 0.42, 0.7, s * 6.3, 1.06, 7.95); a.text('NORDSTROM', 0.17, s * 6.3, 1.19, 8.3, 0, GLOW + 0xf4f2ea, { deep: 0.02, thin: 1 }); a.pane('door', 1, 0.8, s * 6.3, 0, 7.7); }
  a.text('NORDSTROM', 0.5, 0, 7.55, 7.66, 0, 0x4a4a48, { deep: 0.05 }).text('NORDSTROM', 0.5, 7.62, 7.55, 0, Math.PI / 2, 0x4a4a48, { deep: 0.05 }); for (const x of [-4.5, 0, 4.5]) a.flag(x, 8.37, 7.3, 1.7, x ? 'wa' : 'us', 0.5);
}
function medicalDental(a) {
  const Q = [[-7.6, 0.2], [-5.9, -3], [7.6, -3], [7.6, 3], [-7.6, 3]], T = [[-7.6, 0.2], [-5.9, -3], [0.4, -3], [0.4, 3], [-7.6, 3]], fl = (n) => Array(n).fill({ h: 0.76, n: 2, pane: 'sash', pw: 0.66, ph: 0.62, sill: STONE });
  a.mass('terra', Q, 0, [{ h: 1.15, pane: 'shop', pw: 0.78, ph: 0.66, foot: 0.05, line: STONE, lh: 0.12, lo: 0.14 }, ...fl(9), { h: 0.8, n: 2, pane: 'sash', pw: 0.66, ph: 0.6, arch: 1, line: STONE }], { bay: 1.25, pier: [0xe6decb, 0.16, 0.08, 0], cornice: [CREAM, 0.2, 0.12], parapet: 0.3 });
  a.mass('terra', T, 8.79, [...fl(4), { h: 0.85, n: 2, pane: 'sash', pw: 0.66, ph: 0.62, arch: 1 }], { bay: 1.25, pier: [0xe6decb, 0.16, 0.08, 0], cornice: [CREAM, 0.24, 0.14], parapet: 0.34 }); a.mass('terra', rect(3.4, 2.6, -3.4, 0.2), 12.7, [{ h: 0.7, pane: 'louver', pw: 0.5 }], { bay: 1.2, parapet: 0.1 });
  for (const p of T) a.cyl(CREAM, 0.01, 0.13, 0.75, 4, p[0], 12.6, p[1]); a.plant(4, 8.8, 0, 3, 1.8, 0.5); a.at(-6.78, 0, -1.42, -2.65, () => a.pane('door', 0.8, 0.9, 0, 0, 0.05).box(BRONZE, 1.3, 0.1, 0.5, 0, 1, 0.25));
}
function pacificPlace(a, { lite }) {
  const P = [[-6.3, 10.9], [-8, 9.2], [-8, -10.9], [8, -10.9], [8, 10.9]], fl = [{ h: 1.3, pane: 'shop', pw: 0.84, ph: 0.64, foot: 0.05, line: CONC, lh: 0.12, lo: 0.12 }, { h: 1.15, pane: 'tall', pw: 0.62, ph: 0.7, line: STONE }, { h: 1.1, pane: 'tall', pw: 0.62, ph: 0.68, line: STONE }, { h: 1.1, pane: 'office', pw: 0.62, ph: 0.5, line: STONE, lh: 0.14, lo: 0.14 }, { h: 1.05 }];
  a.mass('pale', P, 0, fl, { bay: 2.2, pier: [0xc8bda4, 0.3, 0.08, 0], cornice: [CREAM, 0.26, 0.2], parapet: 0.3, roof: 'white', foot: ['gran', 0.14] });
  // (the corner at Sixth and Pine: a drum of glass with the doors in it)
  a.lathe('cwG', [[1.75, 0], [1.75, 5.6]], 20, -6.6, 0, 9.5); a.lathe(CREAM, [[1.95, 5.5], [2.0, 5.9], [1.5, 6.2]], 20, -6.6, 0, 9.5); a.cap('white', ringOf(1.55, 20, -6.6, 9.5), 6.18); for (let i = 0; i < 14; i++) { const t = i / 14 * 6.283; a.bar(WHITE, [-6.6 + Math.sin(t) * 1.78, 0, 9.5 + Math.cos(t) * 1.78], [-6.6 + Math.sin(t) * 1.78, 5.55, 9.5 + Math.cos(t) * 1.78], 0.07); }
  a.text('PACIFIC PLACE', 0.42, 0.6, 5.0, 10.94, 0, 0x5b4a36, { deep: 0.05 }).text('PACIFIC PLACE', 0.36, -8.03, 5.0, 0, -Math.PI / 2, 0x5b4a36, { deep: 0.05 }); canopy(a, BRONZE, 9, 0.6, 1.5, 1.12, 10.92, 0); canopy(a, BRONZE, 12, 0.6, -8.02, 1.12, -1.5, -Math.PI / 2);
  // the glass arc over the court: ribs fanned from the west
  const n = lite ? 8 : 16, V = (r, t, y) => [-1.6 + Math.sin(t) * r, y, 1.1 + Math.cos(t) * r], at = (k, r) => V(r, k / n * 3.14159, 5.72 + 1.5 * Math.sqrt(Math.max(0, 1 - (r / 4.8) ** 2)) * (0.55 + 0.45 * Math.sin(k / n * 3.14159)));
  a.prism(0xd8d5cb, [[-1.8, -3.9], [-1.4, -3.9], [-1.4, 6.1], [-1.8, 6.1]], 5.7, 1.6); a.lathe(0xd8d5cb, [[4.95, 5.7], [4.95, 5.95], [4.7, 5.95]], n, -1.6, 0, 1.1, 0, 3.14159);
  for (let k = 0; k < n; k++) for (const [r0, r1] of [[4.8, 3.6], [3.6, 2.1], [2.1, 0.3]]) { a.quad('cwC', at(k, r0), at(k + 1, r0), at(k + 1, r1), at(k, r1)); if (!lite) a.bar(WHITE, at(k, r0), at(k, r1), 0.05, 0.05); }
  a.plant(-5, 5.7, -7.5, 3, 2.4, 0.6).plant(3.2, 5.7, -7.6, 4, 2.2, 0.6).plant(5.6, 5.7, 8.6, 2.6, 2, 0.5).plant(-5.4, 5.7, -1.5, 1.8, 3, 0.45);
}
function bonMarche(a) {
  const P = [[-7.05, -9.2], [-6.2, -10.2], [6.4, -10.65], [7.05, -10], [7.05, 10], [6.4, 10.65], [-6.4, 10.65], [-7.05, 10]], q = { n: 3, pane: 'sashDk', pw: 0.74, ph: 0.66, foot: 0.12 };
  a.mass('lime', P, 0, [{ h: 1.3, pane: 'shop', pw: 0.84, ph: 0.6, foot: 0.05 }, { h: 1.0, n: 1, pane: 'tall', pw: 0.72, ph: 0.72, foot: 0.12, line: 0xbdb196, lh: 0.2, lo: 0.12 }, ...Array(4).fill({ h: 0.86, ...q }), { h: 0.92, ...q, line: 0xbdb196, lh: 0.12, lo: 0.1 }, { h: 0.95 }], { bay: 2.1, pier: [0xd8cdb6, 0.34, 0.08, 1.3], cornice: [0xc9bda2, 0.2, 0.1], parapet: 0.28, foot: ['gran', 0.2] });
  // the sea in stone over the seventh floor: waves and shells in relief, a panel a bay
  for (const [x, z, ry, w, n] of [[0, 10.67, 0, 12.6, 6], [0, -10.45, Math.PI, 12.4, 6], [7.07, 0, Math.PI / 2, 19.6, 9], [-7.07, 0.4, -Math.PI / 2, 19, 9]]) a.at(x, 6.72, z, ry, () => { for (let i = 0; i < n; i++) { const u = -w / 2 + w / n * (i + 0.5); a.box(0xe0d6c0, w / n * 0.62, 0.62, 0.05, u, 0.1, 0.03); for (let k = 0; k < 3; k++) a.box(0xb9ad92, w / n * 0.5, 0.05, 0.03, u, 0.2 + k * 0.17, 0.07); a.ball(0xe8dfca, 0.13, u, 0.42, 0.06, 6, 1, 1, 0.5); } });
  // the canopy of bronze right round, hung on rods, its lamps lit
  for (const [x, z, ry, w] of [[0, 10.65, 0, 12.8], [7.05, 0, Math.PI / 2, 20], [-7.05, 0.4, -Math.PI / 2, 19.2], [0, -10.4, Math.PI, 12]]) a.at(x, 1.12, z, ry, () => { a.box(BRONZE, w, 0.16, 0.66, 0, 0, 0.33); a.box(0xf5e6bd, w - 0.1, 0.012, 0.5, 0, -0.014, 0.33); const m = Math.round(w / 2.1); for (let i = 0; i <= m; i++) { const u = -w / 2 + 0.2 + i * (w - 0.4) / m; a.bar(IRON, [u, 0.16, 0.6], [u, 0.62, 0], 0.025); } });
  for (const [x, z, ry] of [[-6.72, 10.33, -Math.PI / 4], [6.72, 10.33, Math.PI / 4], [6.72, -10.33, Math.PI * 0.75]]) a.at(x, 0, z, ry, () => { a.pane('door', 0.8, 0.95, 0, 0, 0.03); a.box(BRONZE, 1.1, 0.16, 0.8, 0, 1.12, 0.4); });
  a.mass('lime', rect(5.2, 14, 0.6, 1.5), 7.59, [{ h: 0.75, pane: 'office', pw: 0.5 }], { bay: 1.8, parapet: 0.1 }); a.plant(-4.4, 7.6, 1, 1.8, 6, 0.6).plant(-4.6, 7.6, -5.4, 2, 2.4, 0.5); a.flag(0, 8.34, 8, 1.6, 'us', 0.4);
}
/** A garage: floors one over another with their rims, a round ramp at an end: [x, z, r]. */
export function decks(a, P, n, h, c, ramp, lite) {
  a.prism(0x33363a, grow(P, -0.7), 0, n * h, null);
  for (let i = 0; i <= n; i++) { const y = i * h; if (i) a.slab(c, P, y - 0.1, 0.1); a.rim(c, P, y, 0.26, 0.08); }
  a.cap(0x7c7b76, grow(P, -0.08), n * h + 0.002); if (!ramp) return;
  const [x, z, r] = ramp, m = lite ? 36 : 90, V = (q, t, y) => [x + Math.sin(t) * q, y, z + Math.cos(t) * q]; a.cyl(0x44474a, r * 0.34, r * 0.34, n * h + 0.3, 12, x, 0, z);
  for (let i = 0; i < m; i++) { const [t0, t1, y0, y1] = [i, i + 1].map((k) => k / m * n * 6.283).concat([i, i + 1].map((k) => k / m * n * h + 0.05)); a.quad(0x86857f, V(r, t0, y0), V(r, t1, y1), V(r * 0.34, t1, y1), V(r * 0.34, t0, y0)).both(c, V(r, t0, y0 - 0.12), V(r, t1, y1 - 0.12), V(r, t1, y1 + 0.22), V(r, t0, y0 + 0.22)); }
}
/** Parked cars: [x, z, ry, colour]. */
export const cars = (a, L, y) => { for (const [x, z, ry, c] of L) a.at(x, y, z, ry, () => { a.box(SHINY + c, 0.36, 0.17, 0.9, 0, 0.06, 0); a.box(METAL + 0x2c3438, 0.31, 0.13, 0.46, 0, 0.23, -0.04); }); };
function thirdStewart(a, { lite }) {
  decks(a, [[-3.3, -5.4], [3.35, -5.4], [3.35, 8.7], [-3.3, 8.7]], 9, 0.56, 0xbdb9ad, [0.05, -5.45, 3.2], lite); cars(a, [[-2, 1, 0, 0x9c2f2a], [-1.3, 1, 0, 0xc9ccd0], [0.6, 1, 0, 0x2f4a6a], [1.9, 5, 0, 0x3a3d40], [-1.4, 5.4, 0, 0xd8d4c8], [2.4, -1.6, 0, 0x5d6d5a]], 5.05);
  a.mass('cream', rect(6.6, 1.2, 0, 8.08), 0, [{ h: 1, pane: 'shop', pw: 0.8, ph: 0.66, foot: 0.05 }], { bay: 1.6, parapet: 0 }); a.text('PARKING', 0.34, 0, 4.1, 8.74, 0, SHINY + 0xc23a2c, { deep: 0.06 }); a.box('brown', 1.2, 5.9, 1.2, -2.6, 0, 7.4);
}

// ---- the seat of King County: the courthouse (1916, its upper floors 1931), the offices behind their net of diamonds (1971), the jail (1986) ----
function courthouse(a) {
  const B = rect(14.7, 14.8), H = [[-7.35, -7.4], [-2.3, -7.4], [-2.3, -3.2], [2.3, -3.2], [2.3, -7.4], [7.35, -7.4], [7.35, 7.4], [2.3, 7.4], [2.3, 3.2], [-2.3, 3.2], [-2.3, 7.4], [-7.35, 7.4]], w = { n: 2, pane: 'sash', pw: 0.62, ph: 0.6, sill: STONE };
  a.mass('lime', B, 0, [{ h: 1.15, pane: 'tall', pw: 0.46, ph: 0.6, foot: 0.22, line: STONE, lh: 0.14, lo: 0.12 }, { h: 0.95, pane: 'tall', pw: 0.46, ph: 0.66, arch: 1, hood: STONE }, { h: 0.85, ...w }, { h: 0.85, ...w }, { h: 0.85, ...w, line: STONE, lh: 0.22, lo: 0.24 }], { bay: 1.5, pier: [0xd9cfba, 0.26, 0.07, 1.15], parapet: 0.2, foot: ['gran', 1.15] });
  a.mass('buff', H, 4.65, [...Array(6).fill({ h: 0.8, ...w }), { h: 0.8, ...w, line: STONE, lh: 0.12, lo: 0.12 }, { h: 0.9, n: 2, pane: 'sash', pw: 0.62, ph: 0.6 }], { bay: 1.5, cornice: [0xd2c8b2, 0.36, 0.3], parapet: 0.3 });
  a.mass('buff', rect(4, 5, 0, 0), 11.15, [{ h: 0.8, pane: 'louver', pw: 0.4 }], { bay: 1.3, parapet: 0.1 }); a.plant(-4.8, 11.16, 4, 2.6, 3, 0.5).plant(4.8, 11.16, -4, 2.6, 3, 0.5); a.flag(0, 11.95, 1.5, 2, 'us', 0.4);
  // the great door to the park: columns two storeys high under a lintel, steps
  a.box('gran', 6.2, 0.5, 1.2, 0, 0, 7.9); a.steps(0xa8a49b, 5.4, 0.5, 1.1, 4, 0, 8.5, 0, 0.3); for (let i = 0; i < 4; i++) a.cyl(STONE, 0.17, 0.2, 1.7, 10, -2.1 + i * 1.4, 0.5, 8.1).box(STONE, 0.5, 0.12, 0.5, -2.1 + i * 1.4, 2.2, 8.1); a.box('lime', 5.6, 0.42, 1.3, 0, 2.32, 8.0).box(STONE, 5.9, 0.12, 1.5, 0, 2.74, 8.05);
  for (const u of [-1.4, 0, 1.4]) a.pane('door', 0.8, 1.2, u, 0.5, 7.45); a.text('KING COUNTY COURTHOUSE', 0.22, 0, 2.42, 8.65, 0, 0x5c574c, { deep: 0.02, thin: 1 }); for (const [x, ry] of [[7.38, Math.PI / 2], [-7.38, -Math.PI / 2]]) { a.pane('door', 0.9, 0.95, x, 0, 0, ry); a.at(x, 0, 0, ry, () => a.box(STONE, 1.6, 0.16, 0.4, 0, 1.02, 0.2)); }
}
function kcAdmin(a, { lite }) {
  const P = rect(9.6, 9.6), h = 7.4; a.prism('conc', P, 0, h, 'gravel'); a.rim(0xc6bda9, P, h, 0.22); a.plant(0, h, 0, 4.6, 4, 0.7);
  a.facade(P, 0, 1.6, [{ h: 1.1, pane: 'tall', pw: 0.8, ph: 0.8, foot: 0.02 }], {});
  // each face a net of beige steel on the slant, a six-sided window in every mesh
  for (let f = 0; f < 4; f++) a.at(0, 1.15, 0, f * Math.PI / 2, () => a.at(0, 0, 4.8, 0, () => {
    const n = 8, W = 9.6 / n, m = 7, H = 6.2 / m; // (half a mesh aside in every other row)
    for (let j = 0; j < m; j++) for (let i = 0; i < n - (j % 2); i++) { const x = -4.8 + W * (i + 0.5 + (j % 2) * 0.5), y = H * (j + 0.5), w = W * 0.36, q = H * 0.52, p = [[x - w, y - q * 0.42], [x, y - q], [x + w, y - q * 0.42], [x + w, y + q * 0.42], [x, y + q], [x - w, y + q * 0.42]].map((v) => [...v, 0.03]); a.quad(METAL + 0x32444e, p[0], p[1], p[2], p[3]).quad(METAL + 0x43565f, p[0], p[3], p[4], p[5]); }
    if (!lite) for (const s of [1, -1]) for (let i = -m; i <= n + m; i++) { const at = (y) => -4.8 + W * i + s * (y / H) * W * 0.5; let y0 = 0, y1 = 6.2; const [l, r] = [(-4.8 - at(0)) / (s * W * 0.5 / H), (4.8 - at(0)) / (s * W * 0.5 / H)].sort((p, q) => p - q); y0 = Math.max(y0, l); y1 = Math.min(y1, r); if (y1 - y0 > 0.2) a.bar(0xcfc4ab, [at(y0), y0, 0.05], [at(y1), y1, 0.05], 0.05, 0.11); }
  }));
  a.pane('door', 1, 0.9, 0, 0, 4.85).box(CONC, 2.2, 0.12, 0.8, 0, 1.0, 5.2);
}
function jail(a) {
  const f = (n) => [{ h: 1.4, pane: 'roll', pw: 0.3, ph: 0.5, foot: 0.02 }, ...Array(n).fill({ h: 0.72, n: 2, pane: 'sashDk', pw: 0.3, ph: 0.5 })], o = { bay: 1.3, pier: [0xc4beb0, 0.18, 0.06, 1.4], parapet: 0.25 };
  a.mass('conc', rect(10.8, 8.1, -1.3, 2.65), 0, f(13), o); a.mass('conc', rect(6.75, 5.4, -1.9, -4.1), 0, f(14), o); a.mass('conc', rect(5.4, 5.4, 4.1, -1.3), 0, f(15), o); a.plant(-2, 10.8, 3.4, 3, 3, 0.6).box('conc', 3.6, 0.9, 2.6, 4, 12.2, -1.4); a.pane('door', 0.9, 0.9, -5.0, 0, 6.73).box(CONC, 2, 0.14, 0.9, -5, 1, 7.1);
}

// ---- the Convention Center: the Arch (1988, over the freeway), its glass vault on nine arches over Pike Street; the Summit (2023) ----
const HALL = { bay: 2.4, pier: [0xc9c4b6, 0.3, 0.07, 0], roof: 'white', parapet: 0.3 };
const glassBay = (a, x, z, ry, w = 7.2) => a.at(x, 0, z, ry, () => { a.quad('cwG', [-w / 2, 0, 0.05], [w / 2, 0, 0.05], [w / 2, 5.8, 0.05], [-w / 2, 5.8, 0.05]); a.pane('door', 0.9, 0.9, -0.5, 0, 0.09).pane('door', 0.9, 0.9, 0.5, 0, 0.09).box(STEEL, 3.4, 0.12, 0.7, 0, 1.05, 0.4); });
function archNorth(a) {
  a.mass('conc', rect(35.4, 13.6), 0, [{ h: 1.3, pane: 'shop', pw: 0.8, ph: 0.66, foot: 0.04, line: CONC, lh: 0.14, lo: 0.14 }, { h: 1.3, pane: 'tall', pw: 0.72, ph: 0.72 }, { h: 1.5, line: CONC, lh: 0.14, lo: 0.1 }, { h: 1.6, pane: 'tall', pw: 0.72, ph: 0.6 }, { h: 1.6 }], HALL);
  for (const [x, z, w, d] of [[-7.6, 0, 16, 11], [8.6, 0, 13, 10]]) a.box('white', w, 0.35, d, x, 7.31, z).box(0xdedcd4, w - 0.7, 0.2, d - 0.7, x, 7.66, z); a.plant(16.2, 7.31, -2, 1.8, 4, 0.7);
  a.text('SEATTLE CONVENTION CENTER', 0.42, 8.6, 6.3, 6.84, 0, 0xf4f2ea, { deep: 0.05 }); glassBay(a, -17.73, 0, -Math.PI / 2);
}
/** ...its older corner on Pine Street, a block of offices over the shops. */
function archWing(a) {
  a.mass('conc', rect(15.8, 7.1), 0, [{ h: 1.2, pane: 'shop', pw: 0.8, ph: 0.66, foot: 0.05, line: CONC }, ...Array(7).fill({ h: 0.82, pane: 'office', pw: 0.86, ph: 0.6 })], { bay: 1.6, pier: [0xc9c4b6, 0.2, 0.07, 0], parapet: 0.25 }); a.mass('cwG', rect(6.6, 5.6, -3.9, 0), 6.95, [{ h: 1.2 }], { min: 99, parapet: 0.12, roof: 'white' }); a.plant(4, 6.95, 0, 3, 3, 0.7);
}
/** Planters all along the edges of a terrace, spilling over. */
function terrace(a, P, h, lite) {
  a.prism('conc', P, 0, h, 'gravel'); a.rim(0xbab5a8, P, h, 0.3, 0.12);
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / (lite ? 1.8 : 0.85))); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; a.ball('leaf', 0.42, p[0] + (q[0] - p[0]) * t, h + 0.28, p[1] + (q[1] - p[1]) * t, 6, 1, 0.8, 1); } }
}
function archSouth(a, { lite }) { // (its middle: 4.3 west of the outline's)
  a.mass('conc', [[-20.1, -12.7], [20.1, -12.7], [20.1, -4], [16, 2.6], [11.8, 9], [0.3, 9], [-9.9, 9], [-9.9, 7.5], [-12.9, 7.5], [-12.9, -3.25], [-20.1, -3.25]], 0, [{ h: 1.3, pane: 'shop', pw: 0.8, ph: 0.66, foot: 0.04, line: CONC, lh: 0.14, lo: 0.14 }, { h: 1.4, pane: 'tall', pw: 0.72, ph: 0.72 }, { h: 1.5, pane: 'tall', pw: 0.72, ph: 0.5, line: CONC, lh: 0.14, lo: 0.1 }, { h: 1.5, pane: 'tall', pw: 0.72, ph: 0.6 }, { h: 1.5 }], HALL);
  terrace(a, [[0.3, 9], [11.8, 9], [13.9, 9.2], [10.3, 12], [4.3, 12.6], [0.3, 11]], 3.2, lite); terrace(a, [[16, 2.6], [20.1, -4], [20.1, -0.8], [17.7, 3.4], [13.9, 9.2], [11.8, 9]], 4.6, lite);
  a.mass('cwG', rect(9, 7, -15.3, -8.6), 7.21, [{ h: 1.3 }], { min: 99, parapet: 0.15, roof: 'white' }); a.box('white', 22, 0.4, 13, 6.3, 7.21, -4.6); a.plant(-5.7, 7.21, 5.4, 4, 3, 0.7).plant(4.3, 7.21, 5.4, 3, 2.4, 0.6); glassBay(a, -20.13, -8, -Math.PI / 2);
}
const archTerraces = (a, { lite }) => { terrace(a, [[-3.4, -4.6], [1.2, -4.6], [1.2, 2.4], [-3.4, 4.6]], 5, lite); terrace(a, [[1.2, -4.6], [3.4, -4.6], [3.4, 1.4], [1.2, 2.4]], 3.4, lite); };
/** The vault over the street: arches of white steel 5.5 u wide, 1.8 u apart, green glass between them. */
function pikeVault(a, { lite }) {
  const n = 9, W = 5.6, m = lite ? 8 : 12, y0 = 2.9, P = (k, x) => { const t = k / m * Math.PI; return [x, y0 + Math.sin(t) * 2.7, Math.cos(t) * W / 2]; };
  for (let i = 0; i < n; i++) { const x = -7.4 + i * 1.85; for (let k = 0; k < m; k++) { a.bar(WHITE, P(k, x), P(k + 1, x), 0.16, 0.2); if (i < n - 1) a.both('cwG', P(k, x), P(k, x + 1.85), P(k + 1, x + 1.85), P(k + 1, x)); if (i < n - 1 && !lite && k % 3 === 0) a.bar(WHITE, P(k, x), P(k, x + 1.85), 0.06); } for (const s of [-1, 1]) a.box(WHITE, 0.22, y0, 0.18, x, 0, s * (W / 2 - 0.02)); }
}
function summit(a, { lite }) {
  // four slabs of halls, each pushed out over the one below
  a.mass('cwC', [[-17.2, -10.5], [-16.45, -11], [16.8, -11], [17.2, -10.6], [17.2, 6], [12.4, 10], [-9.3, 10.1], [-9.3, 6.4], [-17.2, 6.6]], 0, [{ h: 1.3 }], { min: 99, parapet: 0 });
  a.mass('cwD', [[-16.4, -11], [16.8, -11], [17, 10.1], [-9.3, 10.1], [-9.3, 7.9], [-16.4, 7.9]], 1.3, [{ h: 3.45 }], { min: 99, parapet: 0 }); a.slab(0x55595c, [[-16.7, -11.2], [17, -11.2], [17.2, 10.3], [-9.4, 10.3], [-9.4, 8.1], [-16.7, 8.1]], 4.75, 0.2);
  a.mass('cwC', [[-16.4, -11], [16.3, -11], [16.3, 9.7], [11, 9.7], [11, 11], [-1.8, 11], [-1.8, 10.1], [-9.3, 10.1], [-9.3, -7.5], [-16.4, -7.5]], 4.95, [{ h: 1.75 }], { min: 99, parapet: 0 });
  const top = [[-17.2, -7.5], [-15.6, -7.5], [-15.6, -11], [16.3, -11], [16.3, 9.7], [11, 9.7], [11, 11], [-1.8, 11], [-1.8, 10.1], [-10.3, 10.1], [-10.3, -3.8], [-17.2, -3.8]]; a.cap(0x55595c, top, 6.7, [], true); a.mass('ribD', top, 6.7, [{ h: 2.3 }, { h: 2.4, pane: 'tall', pw: 0.9, ph: 0.7, foot: 0.15 }], { bay: 3, parapet: 0.3, roof: 'white' });
  a.mass('ribG', rect(26.6, 11.8, 3.0, -1.65), 11.4, [{ h: 2.8, pane: 'louver', pw: 0.5, ph: 0.4, foot: 0.4 }], { bay: 4.4, parapet: 0.25, roof: 'white' });
  // the stair behind glass that climbs over the Pine Street pavement, floor to floor, its ceilings of timber
  for (let i = 0; i < 4; i++) { const x0 = -8.4 + i * 5.2, y = 1.3 + i * 2.35, Z = 11.9, z = 11.02; a.quad('cedar', [x0, y, Z], [x0 + 5.2, y + 2.35, Z], [x0 + 5.2, y + 2.35, z], [x0, y, z]).quad(0x3a3d40, [x0 + 5.2, y + 2.2, Z], [x0, y - 0.15, Z], [x0, y - 0.15, z], [x0 + 5.2, y + 2.2, z]).quad('cwC', [x0, y - 0.1, Z + 0.03], [x0 + 5.2, y + 2.25, Z + 0.03], [x0 + 5.2, y + 4.0, Z + 0.03], [x0, y + 1.7, Z + 0.03]).quad(STEEL, [x0, y + 1.7, Z + 0.03], [x0 + 5.2, y + 4, Z + 0.03], [x0 + 5.2, y + 4, z], [x0, y + 1.7, z]); }
  a.box('cwC', 3.2, 10.6, 1.1, 13.6, 0, 10.8); a.box(WHITE, 3.5, 0.2, 1.4, 13.6, 10.6, 10.8);
  // the garden on the corner of the roof, its paths and glass
  const y = 4.97; a.cap('sedum', [[-16.2, -7.3], [-10.5, -7.3], [-10.5, 7.7], [-16.2, 7.7]], y); a.cap('pave', [[-13.8, -7.3], [-13, -7.3], [-12.4, 7.7], [-13.2, 7.7]], y + 0.02); a.rail(STEEL, [[-10.6, 7.8], [-16.3, 7.8], [-16.3, -7.4]], y, 0.24, lite ? 3 : 0.8, 0.012); for (const [x, z] of [[-15.2, -5], [-11.4, -2], [-15, 1.6], [-11.6, 4.6], [-14.8, 6]]) a.bush(x, y, z, 0.5); a.quad('cwC', [-9.2, 9.12, 7], [-9.2, 9.12, 0], [-6.6, 11.45, 0], [-6.6, 11.45, 7]);
  a.text('SEATTLE CONVENTION CENTER', 0.5, 3.5, 4.75, 10.34, 0, GLOW + 0xf4f2ea, { deep: 0.05 }); a.text('SUMMIT', 1.0, 6, 12.4, 4.3, 0, GLOW + 0xf4f2ea, { deep: 0.06 }); for (let i = 0; i < 5; i++) a.plant(-7 + i * 5, 14.2, -4, 3, 2.2, 0.7);
  for (const u of [-6, -5, 2, 3]) a.pane('door', 0.9, 0.95, u, 0, 10.14);
}

// ---- Westlake Center (1988): the mall behind its glass, the vault of blue glass through it, the tower, the Monorail's platforms on its flank ----
const westlake = (a, c) => a.at(0, 0, -3.5, 0, () => westlakeMall(a, c)), westlakeUp = (a) => a.at(-3.35, 0, 4.7, 0, () => westlakeTower(a)); // (drawn about the block's middle)
function westlakeMall(a, { lite }) {
  const TEAL = 0x3f7f7a, M = [[-7.4, -3.25], [7.42, -3.2], [7.42, 10.1], [5.8, 10.2], [-6.6, 4.03], [-7.35, 4.03]];
  a.mass('terra', M, 0, [{ h: 1.2, pane: 'shop', pw: 0.82, ph: 0.66, foot: 0.04, line: 0x9aa7a4, lh: 0.1, lo: 0.1 }, { h: 1.1, pane: 'tall', pw: 0.7, ph: 0.7, line: 0x9aa7a4 }, { h: 1.05, pane: 'tall', pw: 0.7, ph: 0.66, line: 0x9aa7a4 }, { h: 1.05, pane: 'office', pw: 0.7, ph: 0.5 }], { bay: 1.7, pier: [0xcdc3ae, 0.2, 0.07, 0], cornice: [0xbfc7c2, 0.2, 0.14], parapet: 0.2, roof: 'white' });
  // the front on the square: all glass, a line at every floor, bent out a little in the middle
  a.at(-0.4, 0, 7.12, -0.4636, () => {
    const w = 13.4, n = lite ? 6 : 12, g = (k) => [-w / 2 + w * k / n, 0.22 + 0.5 * Math.sin(k / n * Math.PI)];
    for (let i = 0; i < n; i++) { const [x0, z0] = g(i), [x1, z1] = g(i + 1); a.quad('cwG', [x0, 1.15, z0], [x1, 1.15, z1], [x1, 4.3, z1], [x0, 4.3, z0]).quad('shops', [x0, 0.1, z0 - 0.15], [x1, 0.1, z1 - 0.15], [x1, 1.15, z1 - 0.15], [x0, 1.15, z0 - 0.15]).quad(0xc7ccc8, [x0, 4.3, z0], [x1, 4.3, z1], [x1, 4.3, 0], [x0, 4.3, 0]); a.bar(TEAL, [x0, 0, z0 + 0.03], [x0, 4.55, z0 + 0.03], 0.07); for (const y of [1.15, 2.2, 3.25, 4.3]) a.bar(TEAL, [x0, y, z0 + 0.02], [x1, y, z1 + 0.02], 0.06, 0.1); a.quad(0x9db8b2, [x0, 1.12, z0 + 0.7], [x1, 1.12, z1 + 0.7], [x1, 1.2, z1], [x0, 1.2, z0]); }
    a.text('WESTLAKE CENTER', 0.42, 0, 3.55, 0.78, 0, GLOW + 0xf4f2ea, { deep: 0.05 }); for (const u of [-0.5, 0.5]) a.pane('door', 0.9, 0.95, u, 0, 0.62);
  });
  // the vault runs in from the front to the tower, square to the compass
  a.at(1.9, 4.41, 2.4, -0.557, () => { const L = 9.4, r = 1.35, m = 8; a.surf('cwC', (s, t) => { const g = t * Math.PI; return [Math.cos(g) * r, Math.sin(g) * r * 0.9, L / 2 - s * L]; }, lite ? 6 : 12, m, L, 4); a.arch(METAL + 0x8fb4c4, r * 2, r * 0.92, 0, 0, L / 2 + 0.02, 0, 10); for (let i = 0; i <= 8; i++) for (let k = 0; k < m; k++) { const g = (q) => [Math.cos(q / m * Math.PI) * (r + 0.03), Math.sin(q / m * Math.PI) * (r * 0.9 + 0.03), -L / 2 + i * L / 8]; a.bar(TEAL, g(k), g(k + 1), 0.05); } });
  // the station: the platform at the beams' height, doors, a roof on posts, the name
  a.at(7.42, 0, 1.0, Math.PI / 2, () => { const Y = 1.18, L = 9; a.slab(CONC, rect(L, 0.8, 0, 0.42), Y - 0.2, 0.2); for (let i = 0; i < 5; i++) a.box(CONC, 0.2, Y - 0.2, 0.2, -L / 2 + 0.4 + i * 2.05, 0, 0.66).box(WHITE, 0.07, 1.32, 0.07, -L / 2 + 0.4 + i * 2.05, Y, 0.72); for (const u of [-3, -1, 1, 3]) a.pane('door', 0.9, 0.86, u, Y, 0.03); a.slab(WHITE, rect(L + 0.4, 1.0, 0, 0.5), 2.5, 0.12); for (const s of [-1, 1]) a.rail(STEEL, [[s * L / 2, 0.8], [s * 2.4, 0.8]], Y, 0.22, 0.6, 0.01); a.text('MONORAIL', 0.3, 0, 2.66, 0.95, 0, SHINY + 0xc23a2c, { deep: 0.05 }); });
}
/** Its tower: 25 floors on the mall's north end, square to the compass, under a gable of lead. */
function westlakeTower(a) {
  a.mass('terra', [[-0.72, -9.57], [2.04, -9.59], [5.36, -10.2], [7.42, -9.2], [7.42, -2.9], [-0.79, -2.9]], 0, [{ h: 1.2, pane: 'shop', pw: 0.82, ph: 0.66, foot: 0.04, line: 0x9aa7a4, lh: 0.1, lo: 0.1 }, { h: 1.1, pane: 'tall', pw: 0.7, ph: 0.7, line: 0x9aa7a4 }, { h: 1.05, pane: 'tall', pw: 0.7, ph: 0.66 }, { h: 1.05 }], { bay: 1.7, pier: [0xcdc3ae, 0.2, 0.07, 0], parapet: 0.2 });
  const T = [[7.46, -2.88], [5.82, 0.44], [2.48, 0.82], [0.43, -0.26], [0.37, -6.51], [2.29, -9.88], [5.4, -10.2], [7.44, -9.15]];
  a.mass('cream', T, 4.4, [...Array(16).fill({ h: 0.86, n: 2, pane: 'office', pw: 0.84, ph: 0.62 }), { h: 0.86, n: 2, pane: 'office', pw: 0.84, ph: 0.62, line: 0x9aa7a4 }], { bay: 1.3, pier: [0xd8cfba, 0.16, 0.06, 0], cornice: [0x7fa49c, 0.24, 0.1], parapet: 0.12 }); a.gable('seam', 4.2, 7.4, 1.5, 3.95, 19.03, -4.8, -0.557, 0.05, 'cream');
}
/** The hotel on the same block (1927): brick over a stone foot. */
function mayflower(a) {
  a.mass('brown', rect(6.6, 4.2), 0, [{ h: 1.15, pane: 'shop', pw: 0.8, ph: 0.66, foot: 0.05, line: STONE, lh: 0.1, lo: 0.1 }, { h: 0.8, n: 2, pane: 'sash', pw: 0.6, ph: 0.6, line: STONE }, ...Array(9).fill({ h: 0.7, n: 2, pane: 'sash', pw: 0.6, ph: 0.6, sill: STONE }), { h: 0.8, n: 2, pane: 'sash', pw: 0.6, ph: 0.6, arch: 1 }], { bay: 1.35, cornice: [CREAM, 0.3, 0.2], parapet: 0.25, foot: ['terra', 1.95] });
  a.mass('brown', rect(6.6, 3.2, 2.0, 3.7), 0, [{ h: 1.1, pane: 'shop', pw: 0.8, ph: 0.66, foot: 0.05 }, ...Array(3).fill({ h: 0.75, n: 2, pane: 'sash', pw: 0.6, ph: 0.6 })], { bay: 1.35, cornice: [CREAM, 0.16, 0.12], parapet: 0.2 });
  a.plant(0, 9.05, 0, 2.4, 1.6, 0.6); a.text('MAYFLOWER PARK HOTEL', 0.36, 0, 8.62, 2.12, 0, GLOW + 0xf4e6c0, { deep: 0.05 }); canopy(a, IRON, 1.8, 0.7, -3.3, 1.0, 0, -Math.PI / 2);
}

export const DOWNTOWN = [
  { id: 'nordstrom_flagship', name: 'Nordstrom flagship (Frederick & Nelson)', x: 93.3, z: -84.6, rot: R, w: 15.4, d: 15.5, h: 8.6, make: nordstrom, rooms: 'offices', tint: 0xd8cfba },
  { id: 'medical_dental_building', name: 'Medical Dental Building', x: 87.69, z: -93.85, rot: R, w: 15.2, d: 6, h: 13.4, make: medicalDental, rooms: 'offices', tint: 0xd8cfba },
  { id: 'pacific_place', name: 'Pacific Place', x: 108.49, z: -97.2, rot: R, w: 16.2, d: 22, h: 6.4, make: pacificPlace, rooms: 'halls', tint: 0xcfc5ae },
  bridge('sixth_avenue_skybridge', 102.44, -88.06, R, 4.1, 1.5, 2.5, 0.9),
  { id: 'macys_bon_marche', name: 'Bon Marché Building', x: 58.5, z: -66.31, rot: R, w: 14.2, d: 21.4, h: 8.4, make: bonMarche, rooms: 'offices', tint: 0xc9bfa8 },
  { id: 'third_stewart_garage', name: 'Third and Stewart Garage', x: 45.86, z: -56.27, rot: R, w: 6.7, d: 17.4, h: 5.9, make: thirdStewart, tint: 0xb1aea5 },
  bridge('third_avenue_skybridge', 52.36, -57.41, R, 5.8, 1.1, 2.6, 0.8, 'cwD'),
  { id: 'king_county_courthouse', name: 'King County Courthouse', x: 180.05, z: 130.22, rot: R, w: 14.8, d: 15.0, h: 12.0, make: courthouse, rooms: 'offices', tint: 0xcabd9f },
  { id: 'king_county_admin', name: 'King County Administration Building', x: 196.76, z: 121.11, rot: R, w: 9.76, d: 9.76, h: 8.0, make: kcAdmin, rooms: 'offices', tint: 0xb1aea5 },
  { id: 'king_county_jail', name: 'King County Correctional Facility', x: 214.18, z: 109.6, rot: R, w: 13.6, d: 13.6, h: 12.8, make: jail, rooms: 'offices', tint: 0xb1aea5 },
  bridge('fourth_avenue_skybridge', 189.8, 125.5, R, 6.9, 0.8, 2.6, 0.8, 'cwD', 0xb9b4a6), bridge('fifth_avenue_skybridge', 205.6, 117.4, R, 9.4, 0.8, 2.6, 0.8, 'cwD', 0xb9b4a6),
  { id: 'convention_center_arch_north', name: 'Seattle Convention Center Arch', x: 149.14, z: -87.48, rot: R, w: 35.4, d: 13.7, h: 8.8, make: archNorth, rooms: 'halls', map: false, heroes: ['seattle_convention_center_arch'], tint: 0xb1aea5 },
  { id: 'convention_center_arch_wing', name: 'Seattle Convention Center Arch', x: 135.31, z: -91.22, rot: R, w: 15.8, d: 7.2, h: 8.3, make: archWing, rooms: 'offices', map: false, tint: 0xb1aea5 },
  { id: 'convention_center_arch', name: 'Seattle Convention Center Arch', x: 164.64, z: -67.29, rot: R, w: 40.2, d: 25.4, h: 8.6, make: archSouth, rooms: 'halls', heroes: ['seattle_convention_center_arch'], tint: 0xb1aea5 },
  { id: 'convention_center_terraces', x: 180.38, z: -86.53, rot: R, w: 6.8, d: 9.2, h: 5.3, make: archTerraces, map: false, tint: 0xb1aea5 },
  { id: 'pike_street_vault', name: 'Pike Street arches', x: 146.0, z: -74.1, rot: R, w: 15.2, d: 5.7, h: 5.8, make: pikeVault, minor: true, soft: true, map: false, high: true, bridge: true, tint: 0x9fc0b8 },
  { id: 'convention_center_summit', name: 'Seattle Convention Center Summit', x: 167.22, z: -133.56, rot: R, w: 34.5, d: 22.4, h: 14.9, make: summit, rooms: 'halls', hp: 420, tint: 0x8b9296 },
  { id: 'mayflower_park_hotel', name: 'Mayflower Park Hotel', x: 67.23, z: -82.02, rot: 0.542, w: 6.7, d: 4.4, h: 9.6, make: mayflower, rooms: 'hotel', map: false, tint: 0x7a5546 },
  { id: 'westlake_center', name: 'Westlake Center', x: 77.03, z: -74.07, rot: 0.557, w: 14.9, d: 13.6, h: 5.7, fixed: true, make: westlake, rooms: 'halls', tint: 0xd0c7b2 },
  { id: 'westlake_tower', name: 'Westlake Tower', x: 75.54, z: -82.8, rot: 0.557, w: 8.4, d: 11.2, h: 20.6, make: westlakeUp, rooms: 'offices', tint: 0xd0c7b2 },
];
