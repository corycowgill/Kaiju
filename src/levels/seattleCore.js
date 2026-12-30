// Downtown, the second part: the theatres and their lights, the Spheres, the art museum and the concert hall, the Olympic Hotel, City
// Hall, the churches and clubs up the hill. From OpenStreetMap's outlines (OpenStreetMap contributors, ODbL 1.0), the aerial
// photograph of 2025 and photographs. How the rows are read: seattleLandmarks.js. In this grid +x is up the hill, +z down the avenues.
import * as THREE from 'three';
import { METAL, SHINY, GLOW, ringOf, rect, grow } from './seattleKit.js';

const WHITE = 0xe9e7e0, CREAM = 0xddd5c0, STONE = 0xcfc5ae, STEEL = METAL + 0xb9bfc4, DARK = 0x2a2e31, IRON = METAL + 0x33383b, CONC = 0xb5b2a9, LAMP = GLOW + 0xffe9b0, PI = Math.PI;
const sash = (n, h, k, more) => Array(n).fill({ h, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, sill: k, ...more }), shopFloor = (h, line = STONE) => ({ h, pane: 'shop', pw: 0.82, ph: 0.66, foot: 0.05, line, lh: 0.1, lo: 0.12 });
/** A plain block of the street, for what stood under the same outline as its famous neighbour. */
const plain = (w, d, stuff, n, o = {}) => (a) => { a.mass(stuff, rect(w, d), 0, [shopFloor(o.foot || 1.0), ...sash(n - 1, o.fl || 0.72, STONE, o.win)], { bay: o.bay || 1.3, cornice: [o.trim || CREAM, 0.18, 0.14], parapet: 0.2, pier: o.pier }); const top = (o.foot || 1) + (n - 1) * (o.fl || 0.72); a.plant(w * 0.15, top, -d * 0.12, Math.min(2.4, w * 0.4), Math.min(1.8, d * 0.35), 0.45); a.box(stuff, 1.0, 0.5, 0.9, -w * 0.25, top, d * 0.2); };

// ---- lights over the pavement ----
/** A marquee: w wide, d out, h high, its foot at y; lamps round its edge and all under it, a board with the week's bill. */
function marquee(a, w, d, h, x, y, z, ry, name, c, board = true, lh = 0.3) {
  a.at(x, y, z, ry, () => {
    a.box(c, w, h, d, 0, 0, d / 2); a.box('bulb', w - 0.12, 0.05, d - 0.12, 0, -0.05, d / 2);
    for (const v of [0, h - 0.12]) { a.quad('bulb', [-w / 2, v, d + 0.02], [w / 2, v, d + 0.02], [w / 2, v + 0.12, d + 0.02], [-w / 2, v + 0.12, d + 0.02]); for (const s of [-1, 1]) a.wall('bulb', d, 0.12, s * (w / 2 + 0.02), v, d / 2, s * PI / 2); }
    if (board) { const n = Math.max(1, Math.round((w - 0.3) / 1.1)); for (let i = 0; i < n; i++) a.pane('board', (w - 0.24) / n, h - 0.32, -w / 2 + 0.12 + (w - 0.24) / n * (i + 0.5), 0.15, d + 0.025); for (const s of [-1, 1]) a.pane('board', d - 0.14, h - 0.32, s * (w / 2 + 0.025), 0.15, d / 2, s * PI / 2); }
    if (name) a.text(name, lh, 0, h + 0.04, d - 0.08, 0, LAMP, { deep: 0.06, back: 1 });
  });
}
/** A blade: a tall sign out from the wall at x, z, its name down both faces, lamps along its edges. */
function blade(a, name, h, x, y, z, ry, c, ink = LAMP, o = {}) {
  const n = name.length, lh = (h - 0.3) / n / 1.24 * 0.98, d = o.d || lh * 1.05;
  a.at(x, y, z, ry, () => {
    a.box(c, 0.16, h, d, 0, 0, d / 2 + 0.12); for (const v of [0.15, h * 0.5, h - 0.2]) a.bar(IRON, [0, v, 0], [0, v, 0.14], 0.05);
    for (const s of [-1, 1]) { a.text(name, lh, s * 0.085, h - 0.12 - lh, d / 2 + 0.12, s * PI / 2, ink, { down: 1, deep: 0.03, wide: 0.6, bold: 0.1 }); for (const e of [0.02, d - 0.05]) a.quad(LAMP, [s * 0.09, 0.05, 0.12 + e + (s > 0 ? 0.03 : 0)], [s * 0.09, 0.05, 0.12 + e + (s > 0 ? 0 : 0.03)], [s * 0.09, h - 0.05, 0.12 + e + (s > 0 ? 0 : 0.03)], [s * 0.09, h - 0.05, 0.12 + e + (s > 0 ? 0.03 : 0)]); }
    if (o.head) o.head(d);
  });
}
const lobby = (a, w, x, z, ry) => a.at(x, 0, z, ry, () => { a.box(0x3a2c26, w, 1.0, 0.06, 0, 0, 0); const n = Math.max(2, Math.round(w / 0.62)); for (let i = 0; i < n; i++) a.pane(i === 0 || i === n - 1 ? 'poster' : 'door', w / n * 0.9, 0.84, -w / 2 + w / n * (i + 0.5), 0.04, 0.045); });

// ---- the Skinner Building with the 5th Avenue Theatre in it (1926): sandstone, an arcade of shops, a storey more at its ends, Spanish tiles ----
function skinner(a) {
  const P = rect(7.4, 21.4), f = [{ h: 1.3, pane: 'shop', pw: 0.72, ph: 0.84, foot: 0.02, arch: 1, rise: 0.36, hood: 0xcdb891, line: 0xd8c6a0, lh: 0.12, lo: 0.14 }, ...sash(4, 0.78, 0xd8c6a0), { h: 0.78, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, line: 0xd8c6a0, lh: 0.08 }];
  a.mass('sand', P, 0, f, { bay: 1.45, parapet: 0 });
  for (const s of [-1, 1]) { a.mass('sand', rect(7.4, 4.6, 0, s * 8.4), 5.2, [{ h: 0.8, n: 2, pane: 'sash', pw: 0.6, ph: 0.6, arch: 1 }], { bay: 1.45, parapet: 0 }); a.hip('tile', 7.4, 4.6, 1.0, 0, 6.0, s * 8.4, 0, 0.36, 0.45); a.band(0xc9b48a, rect(7.4, 4.6, 0, s * 8.4), 5.84, 0.16, 0.2); }
  for (const s of [-1, 1]) a.quad('tile', [s * 4.05, 5.12, s * 6.1], [s * 4.05, 5.12, s * -6.1], [s * 2.2, 5.9, s * -6.1], [s * 2.2, 5.9, s * 6.1]); a.band(0xc9b48a, rect(7.4, 12.2), 5.02, 0.12, 0.2); a.box('gravel', 4.4, 0.7, 12.2, 0, 5.19, 0); for (let i = 0; i < 5; i++) a.plant(0, 5.9, -4.6 + i * 2.3, 2, 1.4, 0.4);
  lobby(a, 3.2, -3.74, 4.6, -PI / 2); marquee(a, 3.8, 1.05, 0.72, -3.72, 1.12, 4.6, -PI / 2, '5TH AVENUE', SHINY + 0x8f1f24); blade(a, '5TH AVENUE', 3.6, -3.7, 2.3, 2.3, -PI / 2, SHINY + 0x7a1a20, LAMP, { head: (d) => a.ball(GLOW + 0xffc65a, 0.22, 0, 3.75, d / 2 + 0.12, 8, 0.5, 1, 1) });
}
// ---- the Paramount (1928): eight storeys of brick and terra-cotta before the hall, the great sign on the corner of Pine and Ninth ----
function paramount(a) {
  a.mass('brown', rect(7.3, 4.7, 0, -6.2), 0, [{ h: 1.3, pane: 'shop', pw: 0.8, ph: 0.62, foot: 0.05, line: 0xc79f6a, lh: 0.2, lo: 0.1 }, ...sash(6, 0.82, 0xc79f6a), { h: 0.95, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, arch: 1, hood: 0xc79f6a, line: 0xc79f6a }], { bay: 1.45, cornice: [0xc79f6a, 0.34, 0.24], parapet: 0.24, foot: ['sand', 1.3] });
  a.mass('brown', rect(7.3, 9.2, 0, 0.7), 0, [{ h: 1.3 }], { h: 5.4, min: 99, parapet: 0.2 }); a.gable('seamW', 6.8, 9.0, 0.7, 0, 5.41, 0.7, 0, 0); a.mass('brown', rect(6.3, 3.4, -0.4, 6.95), 0, [{ h: 1.3 }], { h: 7.6, min: 99, parapet: 0.2 });
  for (let i = 0; i < 6; i++) { a.box(0x7a4c39, 0.24, 5.2, 0.12, -3.66, 0, -3.2 + i * 1.6).box(0x7a4c39, 0.24, 5.2, 0.12, 3.66, 0, -3.2 + i * 1.6); if (i < 5) a.arch('sashDk', 0.7, 2.2, -3.68, 1.6, -2.4 + i * 1.6, -PI / 2); }
  for (const u of [-1.2, 0, 1.2]) { a.arch('tall', 0.8, 2.0, u - 1.4, 1.5, -8.59, PI, 8); a.hood(0xc79f6a, 0.8, 2.0, u - 1.4, 1.5, -8.56, PI, 0.1, 0.09); }
  lobby(a, 3, -1.6, -8.58, PI); marquee(a, 3.2, 1.0, 0.86, -1.7, 1.15, -8.55, PI, 'PARAMOUNT', SHINY + 0x2458a0, true, 0.36); blade(a, 'PARAMOUNT', 5.0, -3.35, 2.5, -8.55, PI, SHINY + 0x1f4f98, LAMP, { d: 0.78, head: (d) => { for (const [y, s] of [[5, 1], [0, -1]]) a.at(0, y, d / 2 + 0.12, 0, () => a.both(SHINY + 0xd8a840, [0, 0, -d / 2], [0, 0, d / 2], [0, s * 0.5, 0.05], [0, s * 0.5, -0.05])); } }); a.plant(1.5, 7.23, -6.2, 2.4, 2, 0.5);
}
// ---- the Moore (1907): white brick, the oldest theatre of the city; the New Washington Hotel beside it, the Josephinum now (1908) ----
function moore(a) {
  a.mass('cream', rect(13.0, 6.5), 0, [shopFloor(1.15), ...sash(5, 0.72, WHITE), { h: 0.78, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, arch: 1, hood: WHITE }], { bay: 1.3, pier: [WHITE, 0.14, 0.05, 1.15], cornice: [WHITE, 0.3, 0.26], parapet: 0.3 });
  a.box(0x4a463f, 0.9, 5.2, 0.2, 3.7, 0.4, -3.2); lobby(a, 2.8, -1.4, 3.29, 0); marquee(a, 3.4, 0.95, 0.66, -1.4, 1.05, 3.25, 0, 'MOORE', SHINY + 0x2f2a28); blade(a, 'MOORE', 2.6, 0.7, 2.1, 3.25, 0, SHINY + 0x8f2a24); a.plant(2, 5.53, -1, 2.6, 2, 0.5); a.box('cream', 1.6, 0.8, 1.4, -4, 5.53, -1);
}
function josephinum(a) {
  const P = [[-4.4, 3.25], [-4.4, 0.9], [-2.8, 0.9], [-2.8, -3.25], [4.4, -3.25], [4.4, 3.25]];
  a.mass('terra', P, 0, [{ h: 1.3, pane: 'tall', pw: 0.66, ph: 0.8, foot: 0.05, arch: 1, rise: 0.4, line: CREAM, lh: 0.14, lo: 0.16 }, { h: 0.85, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, line: CREAM }, ...sash(9, 0.72, WHITE), { h: 0.72, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, line: CREAM, lh: 0.14, lo: 0.2 }, { h: 0.8, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, arch: 1, hood: CREAM }], { bay: 1.4, cornice: [CREAM, 0.34, 0.36], parapet: 0.26 }); a.box('terra', 2, 0.9, 1.8, 1, 10.15, -0.6); a.flag(3, 10.15, 2.6, 1.6, 'us');
}
// ---- Cinerama (1963), now SIFF's: a black box whose whole front is a painting, the planets over the pavement ----
function cinerama(a) {
  a.mass('clapD', rect(7.2, 6.5), 0, [{ h: 1 }], { h: 2.75, min: 99, parapet: 0.12 }); const z = 3.27;
  a.at(0, 1.15, z, 0, () => {
    a.box(0x23406f, 7.2, 1.62, 0.05, 0, 0, 0.02); const D = (c, r, x, y, q, n = 18) => a.disc(c, r, x, y, 0.05 + q * 0.012, 0, n);
    for (const [c, r, x, y, q] of [[0xc8372c, 0.74, -1.9, 0.84, 1], [0xe06a4a, 0.5, -2.05, 0.96, 2], [0xf0e6d2, 0.34, 2.7, 1.1, 1], [0x9fc6dc, 0.22, 2.6, 1.14, 2], [0x3f86b4, 0.62, 0.9, 0.55, 1], [0xf0e6d2, 0.44, 0.9, 0.55, 2], [0xc8372c, 0.28, 0.9, 0.55, 3], [0xe8b23c, 0.16, 3.2, 0.4, 1]]) D(c, r, x, y, q);
    a.quad(0xf0e6d2, [-3.35, 0.46, 0.09], [-0.5, 1.14, 0.09], [-0.52, 1.24, 0.09], [-3.4, 0.56, 0.09]); for (let i = 0; i < 16; i++) a.quad(0xf0e6d2, [-3.4 + (i * 2.71) % 6.8, 0.12 + (i * 0.63) % 1.4, 0.055], [-3.35 + (i * 2.71) % 6.8, 0.12 + (i * 0.63) % 1.4, 0.055], [-3.35 + (i * 2.71) % 6.8, 0.17 + (i * 0.63) % 1.4, 0.055], [-3.4 + (i * 2.71) % 6.8, 0.17 + (i * 0.63) % 1.4, 0.055]);
  });
  lobby(a, 6.6, 0, z, 0); a.box(DARK, 7.4, 0.16, 1.1, 0, 1.0, z + 0.5); a.box('bulb', 7.2, 0.03, 0.96, 0, 0.965, z + 0.5); a.text('SIFF CINEMA DOWNTOWN', 0.26, 0, 1.17, z + 0.98, 0, LAMP, { deep: 0.05, back: 1 }); blade(a, 'CINEMA', 1.7, 3.5, 1.2, z, 0, SHINY + 0x1c1c1e, GLOW + 0xf4f2ea); a.plant(0, 2.76, -1, 2.6, 2, 0.5);
}
// ---- the Coliseum (1916), a shop now: white terra-cotta, wreaths and swags, a round corner at Fifth and Pike ----
function coliseum(a) {
  const P = [[-3.8, -3.4], [3.8, -3.4], [3.8, 3.4], [-2.0, 3.4], [-2.35, 2.9], [-2.9, 2.35], [-3.8, 2.0]];
  a.mass('terra', P, 0, [{ h: 1.0, pane: 'shop', pw: 0.8, ph: 0.8, foot: 0.03, line: WHITE }, { h: 0.95, pane: 'tall', pw: 0.62, ph: 0.8, foot: 0.05, arch: 1, hood: WHITE, line: WHITE, lh: 0.14, lo: 0.14 }], { bay: 1.35, pier: [WHITE, 0.24, 0.1, 0], cornice: [WHITE, 0.3, 0.3], parapet: 0.34 });
  for (let i = 0; i < 9; i++) a.ball(0xf1ede2, 0.09, -2.9 + i * 0.8, 1.74, 3.5, 6).ball(0xf1ede2, 0.09, -3.9, 1.74, -3 + i * 0.6, 6); for (let i = 0; i < 6; i++) { a.cyl(WHITE, 0.03, 0.09, 0.34, 6, 3.6 - i * 1.1, 2.3, 3.36); a.cyl(WHITE, 0.03, 0.09, 0.34, 6, -3.74, 2.3, 1.8 - i * 1.0); }
  a.at(-2.85, 0, 2.75, -PI / 4, () => { a.box(DARK, 2.2, 0.36, 1.1, 0, 0.98, 0.35); a.wall('bulb', 2.2, 0.12, 0, 1.0, 0.92).wall('bulb', 2.2, 0.12, 0, 1.22, 0.92); a.text('COLISEUM', 0.26, 0, 2.05, 0.42, 0, 0x5b5344, { deep: 0.05 }); a.pane('door', 1.0, 0.86, 0, 0, 0.08); }); a.gable('gravel', 6, 6, 0.3, 0.6, 1.96, 0, 0, 0);
}

// ---- the Spheres (2018): 620 tonnes of white steel in fives and sixes, clear glass, forty thousand plants ----
const BALLS = [[-0.85, 0.07, 3.98, 5.8], [3.95, 0.46, 3.08, 5.0], [-4.05, 1.5, 2.66, 4.4]]; // (x, z, r, how high)
function spheres(a, { lite }) {
  const V3 = (p) => p.join(), inOther = (k, x, y, z) => BALLS.some(([X, Z, r, h], i) => i !== k && Math.hypot(x - X, y - (h - r), z - Z) < r - 0.05);
  BALLS.forEach(([X, Z, r, h], k) => {
    const cy = h - r, g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, F = [], edges = new Map();
    // the frame: a ring of five or six round every point of the ball, long limbs between their middles
    for (let i = 0; i < p.count; i += 3) { const T = [0, 1, 2].map((q) => [p.getX(i + q), p.getY(i + q), p.getZ(i + q)]), c = [0, 1, 2].map((q) => (T[0][q] + T[1][q] + T[2][q]) / 3), l = Math.hypot(...c); F.push(c.map((v) => v / l)); for (let q = 0; q < 3; q++) { const e = [T[q], T[(q + 1) % 3]].map((v) => v3(v)).sort().join('|'); (edges.get(e) || edges.set(e, []).get(e)).push(F.length - 1); } }
    const at = (v, R) => [X + v[0] * R, cy + v[1] * R, Z + v[2] * R], spin = (v) => { const t = 0.4 + k * 1.1, c = Math.cos(t), s = Math.sin(t); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
    for (const f of edges.values()) { if (f.length < 2) continue; const A = at(spin(F[f[0]]), r * 0.985), B = at(spin(F[f[1]]), r * 0.985); if (Math.max(A[1], B[1]) < 0.05 || (inOther(k, ...A) && inOther(k, ...B))) continue; for (const P of [A, B]) if (P[1] < 0) { const O = P === A ? B : A, t = O[1] / (O[1] - P[1]); P[0] = O[0] + (P[0] - O[0]) * t; P[2] = O[2] + (P[2] - O[2]) * t; P[1] = 0; } a.limb(WHITE, A, B, 0.085, 0.085, lite ? 4 : 6); }
    // the panes: triangles with thin bars, the upper ones frosted
    const q = new THREE.IcosahedronGeometry(1, lite ? 2 : 3), m = q.attributes.position, seen = new Set();
    for (let i = 0; i < m.count; i += 3) {
      const T = [0, 1, 2].map((j) => at(spin([m.getX(i + j), m.getY(i + j), m.getZ(i + j)]), r)); if (T.every((v) => v[1] < 0.02) || T.every((v) => inOther(k, ...v))) continue; for (const v of T) if (v[1] < 0) v[1] = 0;
      const mid = (T[0][1] + T[1][1] + T[2][1]) / 3, frost = mid > h * 0.8 && (i / 3 * 7) % 5 < 3; if (lite) { a.both(METAL + (frost ? 0xcfd8da : 0x86a8a8), T[0], T[1], T[2], T[2]); continue; }
      a.clear(() => { a.tri(0, ...T); if (frost) a.tri(0, T[0], T[2], T[1]); });
      for (let j = 0; j < 3; j++) { const e = [T[j], T[(j + 1) % 3]].map((v) => v3(v.map((w) => w.toFixed(2)))).sort().join('|'); if (seen.has(e)) continue; seen.add(e); a.limb(0xd9dcd8, T[j], T[(j + 1) % 3], 0.018, 0.018, 3); }
    }
    function v3(v) { return typeof v === 'string' ? v : v.map((w) => (typeof w === 'number' ? w.toFixed(3) : w)).join(); } g.dispose(); q.dispose();
    if (lite) return;
    // inside: floors round a wall of green four storeys high, a tree
    const [cx, cz] = [X, Z]; a.cyl('jungle', r * 0.26, r * 0.32, h * 0.72, 12, cx, 0, cz); for (let y = 0.95; y < h * 0.72; y += 0.95) { const R = Math.sqrt(Math.max(0.1, r * r - (y - cy) ** 2)) * (0.86 - y * 0.05); a.cap(CONC, ringOf(R, 18, cx, cz, y), y); a.cap(0x8d8a82, ringOf(R, 18, cx, cz, y), y - 0.1, [], true); a.lathe(WHITE, [[R, y - 0.1], [R, y + 0.02]], 18, cx, 0, cz); for (let i = 0; i < 10; i++) if (i % 3) a.ball(i % 2 ? 'jungle' : 'leaf', 0.24 + (i % 4) * 0.05, cx + Math.cos(i * 0.63 + y) * R * 0.86, y + 0.15, cz + Math.sin(i * 0.63 + y) * R * 0.86, 6); }
  });
  a.limb(0x7a5c3e, [0.6, 0, 2.2], [0.8, 2.9, 1.9], 0.13, 0.08, 6); for (let i = 0; i < 7; i++) a.ball('leaf', 0.42, 0.8 + Math.cos(i) * 0.6, 3 + (i % 3) * 0.25, 1.9 + Math.sin(i) * 0.5, 6, 1, 0.7, 1);
  // the doors on Lenora, the beds round about
  a.box(DARK, 1.9, 1.05, 0.9, -0.9, 0, 4.0).pane('door', 0.8, 0.86, -1.3, 0.04, 4.47).pane('door', 0.8, 0.86, -0.45, 0.04, 4.47); for (let i = 0; i < 26; i++) { const t = i * 0.2417, [X, Z, r] = BALLS[i % 3], x = X + Math.cos(t * 3) * (r + 0.42), z = Z + Math.sin(t * 3) * (r + 0.42); if (BALLS.every(([p, q, s]) => Math.hypot(x - p, z - q) > s + 0.2) && Math.hypot(x + 0.9, z - 4.4) > 1.4) a.ball(i % 2 ? 'leaf' : 'jungle', 0.3, x, 0.14, z, 6, 1, 0.8, 1); }
}

// ---- the Seattle Art Museum: Venturi's house of 1991 with its name in the wall, the tower of steel and glass on Union Street (2007) ----
function sam(a, { lite }) {
  const P = [[-7.2, -3.0], [7.2, -3.0], [7.2, 3.0], [-1.3, 3.0], [-3.5, 2.75], [-4.9, 2.2], [-6.0, 1.3], [-6.7, 0.1], [-7.1, -1.2]];
  a.mass('lime', P, 0, [{ h: 1.0 }], { h: 5.0, min: 99, parapet: 0.24, foot: ['gran', 0.3] }); a.band(0xb7b0a0, P, 4.55, 0.1, 0.04); a.prism('cwG', grow(P, -0.12), 5.0, 0.5, 'white'); // (the glass crown behind its edge)
  const side = (i) => { const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); return { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, ry: Math.atan2(dz, -dx), l }; }; // (the outline goes round with its outside at -z for +x: this one the other way)
  // the flutes: thin ribs up the stone; the arches of terra-cotta and granite in reds and creams at the foot
  for (let i = 2; i < 9; i++) { const p = P[i], q = P[(i + 1) % 9], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), nx = dz / l, nz = -dx / l, ry = Math.atan2(nx, nz), n = Math.round(l / (lite ? 1.2 : 0.42)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; a.at(p[0] + dx * t, 1.62, p[1] + dz * t, ry, () => a.quad(0xe0d8c6, [-0.05, 0, 0.035], [0.05, 0, 0.035], [0.05, 2.9, 0.035], [-0.05, 2.9, 0.035]).quad(0x9d9584, [0.05, 0, 0.035], [0.05, 0, 0.0], [0.05, 2.9, 0], [0.05, 2.9, 0.035])); } const m = Math.max(1, Math.round(l / 1.3)); for (let k = 0; k < m; k++) { const t = (k + 0.5) / m; a.at(p[0] + dx * t, 0, p[1] + dz * t, ry, () => { a.arch('shop', 0.82, 1.2, 0, 0.1, 0.03, 0, 8, 0.4); a.hood(0xa4513c, 0.82, 1.2, 0, 0.1, 0, 0, 0.12, 0.07, 8, 0.4).hood(0xe2cda8, 1.06, 1.36, 0, 0.08, 0, 0, 0.07, 0.05, 8, 0.4).hood(0x5f7f78, 1.2, 1.46, 0, 0.06, 0, 0, 0.05, 0.035, 8, 0.4); }); } }
  a.text('SEATTLE ART MUSEUM', 0.92, 2.9, 3.35, 3.05, 0, 0x8a8272, { deep: 0.05, wide: 0.52, gap: 0.14 }); a.at(-5.45, 0, 1.75, -0.86, () => a.text('SAM', 0.92, 0, 3.35, 0.05, 0, 0x8a8272, { deep: 0.05 }));
  a.at(-5.0, 0, 2.1, -0.75, () => a.pane('door', 1.0, 1.0, 0, 0, 0.06).box(0xa4513c, 1.5, 0.12, 0.5, 0, 1.3, 0.25)); for (let i = 0; i < 4; i++) a.plant(-3 + i * 2.6, 5.5, -0.6, 1.6, 1.3, 0.4);
}
function samUp(a) {
  a.mass('cwC', rect(7.1, 13.3), 0, [{ h: 1.4 }], { h: 13.3, min: 99, parapet: 0.2, roof: 'white' }); const n = 11;
  for (const [x, z, ry, w, m] of [[-3.55, 0, -PI / 2, 13.3, n], [0, -6.65, PI, 7.1, 6]]) a.at(x, 0, z, ry, () => { for (let i = 0; i <= m; i++) a.box(STEEL, 0.06, 13.2, 0.16, -w / 2 + w / m * i, 0, 0.06); for (const [i, y, h] of [[1, 1.6, 2.2], [3, 2.4, 3.0], [4, 1.6, 1.6], [2, 5.2, 2.2], [0, 7.4, 1.6]]) if (i < m) a.box('ribG', w / m * 0.98, h, 0.05, -w / 2 + w / m * (i + 0.5), y, 0.03); a.box(0x3a3f42, w, 0.14, 0.9, 0, 1.25, 0.4); });
  a.text('SEATTLE ART MUSEUM', 0.36, -3.66, 1.42, 0, -PI / 2, GLOW + 0xf4f2ea, { deep: 0.05 }); a.pane('door', 1, 1, -3.62, 0, -0.6, -PI / 2).pane('door', 1, 1, -3.62, 0, 0.6, -PI / 2); a.plant(0, 13.31, 0, 3.4, 5, 0.8);
}
// ---- Benaroya Hall (1998): the hall in its drum of stone, the lobby's bow of glass, the Garden of Remembrance on its steps ----
function benaroya(a, { lite }) {
  const P = [[-2.9, -10.2], [7.1, -10.2], [7.1, 10.3], [0.4, 10.3], [-0.9, 10.0], [-2.1, 9.4], [-3.1, 8.5], [-3.9, 6.9], [-4.1, 5.1], [-4.15, -3.3], [-4.8, -5.3], [-7.1, -5.3], [-7.1, -10.2]];
  a.mass('sand', P, 0, [{ h: 1.1, pane: 'shop', pw: 0.8, ph: 0.7, foot: 0.04, line: STONE }, { h: 1.1, pane: 'pair', pw: 0.66, ph: 0.66, line: STONE }], { bay: 1.7, pier: [0xcdb891, 0.2, 0.07, 0], cornice: [STONE, 0.16, 0.14], parapet: 0.16 });
  a.mass('sand', [[-2.6, -8.6], [6.6, -8.6], [6.6, 6.6], [-2.6, 6.6]], 2.2, [{ h: 2.6 }], { min: 99, parapet: 0.2, roof: 0x6a6152 }); for (let i = 0; i < 6; i++) a.box(0xb79f74, 0.1, 2.5, 0.1, -2.66, 2.2, -7.4 + i * 2.6).box(0xb79f74, 0.1, 2.5, 0.1, 6.66, 2.2, -7.4 + i * 2.6);
  const n = lite ? 8 : 16, V = (r, i) => { const t = PI + i / n * PI / 2 * 1.0; return [1.4 + Math.cos(t) * r, 5.2 - Math.sin(t) * r]; }; // the lobby, round the south-west corner
  for (let i = 0; i < n; i++) { const p = V(5.7, i), q = V(5.7, i + 1); a.quad('cwC', [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], 3.6, q[1]], [p[0], 3.6, p[1]]); a.bar(0xd8d4c8, [p[0], 0, p[1]], [p[0], 3.7, p[1]], 0.07); const u = V(6.0, i), v = V(6.0, i + 1); a.quad(CREAM, [u[0], 3.6, u[1]], [v[0], 3.6, v[1]], [v[0], 3.8, v[1]], [u[0], 3.8, u[1]]).quad('seamW', [u[0], 3.8, u[1]], [v[0], 3.8, v[1]], [1.4, 4.4, 5.2], [1.4, 4.4, 5.2]).quad(0xb9b4a6, [v[0], 3.6, v[1]], [u[0], 3.6, u[1]], [1.4, 3.6, 5.2], [1.4, 3.6, 5.2]); }
  a.at(-2.63, 0, 9.23, -PI / 4, () => { a.box(IRON, 2.6, 0.14, 0.9, 0, 1.1, 0.4); a.text('BENAROYA HALL', 0.28, 0, 1.28, 0.8, 0, SHINY + 0xd0a850, { deep: 0.04 }); for (const u of [-0.8, 0, 0.8]) a.pane('door', 0.74, 1.0, u, 0.02, 0.1); }); a.plant(4.6, 2.21, 8.6, 2, 2, 0.4); a.at(-5.75, 0, 2.6, 0, () => remembrance(a));
}
/** The garden: walls of dark granite with the names of the state's fallen, steps, water, birches in beds. */
function remembrance(a) {
  for (let i = 0; i < 5; i++) a.box('gran', 3.0, 0.2 + i * 0.16, 0.42, 0, 0, 6.6 - i * 0.42); for (const [x, z, d] of [[-0.9, 0.6, 4.6], [0.55, -1.4, 5.4], [-0.9, -5.2, 3]]) a.box(SHINY + 0x33363a, 0.16, 0.7, d, x, 0, z); a.box(0x7d7a72, 0.9, 0.2, 8, -0.2, 0, -2).box(SHINY + 0x54707a, 0.7, 0.03, 7.8, -0.2, 0.2, -2);
  for (let i = 0; i < 6; i++) { const z = -7 + i * 2, x = i % 2 ? 1.15 : -1.35; a.limb(0xd8d4c8, [x, 0, z], [x + 0.05, 1.3, z], 0.05, 0.03, 5).ball('leaf', 0.5, x, 1.6, z, 7, 1, 1.25, 1); a.ball('leaf', 0.3, x, 0.12, z + 0.9, 6, 1, 0.7, 1); }
}
// ---- the Olympic Hotel (1924), the Fairmont now: a palazzo of buff brick on a stone storey of tall arches ----
function olympic(a) {
  const H = [[-7.7, -7.0], [-3.6, -7.0], [-3.6, -2.6], [3.3, -2.6], [3.3, -7.0], [7.7, -7.0], [7.7, 7.0], [4.0, 7.0], [4.0, 2.4], [-4.0, 2.4], [-4.0, 7.0], [-7.7, 7.0]], k = 0xd9cdb2;
  a.mass('terra', [[-7.7, -7.0], [-3.6, -7.0], [-3.6, -4.2], [3.3, -4.2], [3.3, -7.0], [7.7, -7.0], [7.7, 7.0], [4.0, 7.0], [4.0, 6.5], [-4.0, 6.5], [-4.0, 7.0], [-7.7, 7.0]], 0, [{ h: 0.95, pane: 'lattice', pw: 0.26, ph: 0.4, foot: 0.3 }, { h: 1.65, pane: 'tall', pw: 0.62, ph: 0.8, foot: 0.06, arch: 1, hood: k, ht: 0.1, line: k, lh: 0.2, lo: 0.16 }], { bay: 1.75, parapet: 0.26, foot: ['gran', 0.14] });
  a.mass('buff', H, 2.6, [...sash(1, 0.72, k, { line: k }), ...sash(7, 0.7, k), { h: 0.72, n: 2, pane: 'sash', pw: 0.6, ph: 0.62, line: k, lh: 0.16, lo: 0.2 }, { h: 0.8, n: 2, pane: 'sash', pw: 0.6, ph: 0.62, arch: 1, hood: k }], { bay: 1.4, cornice: [k, 0.4, 0.42], parapet: 0.3 });
  // the conservatory over the Seneca Street door, its canopy of iron, the two flags and the name
  a.quad(METAL + 0x8fb8b0, [-3.9, 2.8, 6.3], [3.9, 2.8, 6.3], [3.9, 3.5, 2.45], [-3.9, 3.5, 2.45]); for (let i = 0; i <= 10; i++) a.bar(0xd8e0d8, [-3.9 + i * 0.78, 2.82, 6.3], [-3.9 + i * 0.78, 3.52, 2.45], 0.05);
  a.at(0, 0, 6.5, 0, () => { a.box('terra', 2.4, 3.3, 0.16, 0, 0, 0.06); a.arch('tall', 0.95, 1.36, 0, 1.05, 0.15); a.hood(k, 0.95, 1.36, 0, 1.05, 0.13, 0, 0.12, 0.06); a.box(k, 2.6, 0.12, 0.24, 0, 3.24, 0.08); a.text('THE OLYMPIC', 0.17, 0, 2.86, 0.15, 0, 0x6a604c, { deep: 0.02, thin: 1 }); for (const s of [-1, 1]) a.cyl(k, 0.04, 0.12, 0.3, 8, s * 1.1, 3.36, 0.06).limb(IRON, [s * 0.72, 1.5, 0.2], [s * 0.78, 3.0, 0.9], 0.03, 0.02, 5); a.at(0.78, 1.55, 0.85, 0.4, () => a.flag(0, 0, 0, 1.6, 'wa')); a.at(-0.78, 1.55, 0.85, 0.4, () => a.flag(0, 0, 0, 1.6, 'us')); a.box(IRON, 2.0, 0.16, 1.1, 0, 0.98, 0.65); a.box('bulb', 1.8, 0.02, 0.96, 0, 0.955, 0.65); for (let i = 0; i < 9; i++) a.ball(METAL + 0x9a8048, 0.05, -0.9 + i * 0.225, 1.18, 1.18, 4); a.pane('door', 1.3, 0.9, 0, 0, 0.16); });
  a.box(0x8d8a80, 6.6, 0.12, 2.6, -0.15, 0, -5.7); for (const u of [-2.4, -0.8, 0.8, 2.2]) a.ball('leaf', 0.5, u, 0.5, -6.3, 6, 1, 1, 1); a.box(IRON, 4, 0.14, 1.4, -0.15, 1.05, -4.9); a.pane('door', 1.4, 0.94, -0.15, 0.1, -4.23, PI);
  a.box('buff', 5.4, 1.1, 2.6, 0, 10.2, -0.2); a.plant(-5.6, 10.21, 0, 2.2, 5, 0.6).plant(5.6, 10.21, 0, 2.2, 5, 0.6); for (const s of [-1, 1]) a.flag(s * 5.6, 10.2, 6.2, 1.8, s < 0 ? 'us' : 'wa');
}
// ---- City Hall (2005): seven floors behind blades of glass, the chamber in its shell on a roof of grass, stairs with water running down them ----
function cityHall(a, { lite }) {
  const o = [[-7.2, -7.1], [7.5, -7.1], [7.5, -2.2], [-3.4, -2.2], [-4.6, -3.2], [-7.2, -3.8]]; a.mass('cwC', o, 0, [{ h: 1.2 }], { h: 7.4, min: 99, parapet: 0.1, roof: 'pave' });
  for (let y = 1.2; y < 7.2; y += 0.86) for (const [x, z, ry, w] of [[0.1, -7.12, PI, 14.6], [7.52, -4.6, PI / 2, 4.8], [-7.22, -5.4, -PI / 2, 3.3], [2.1, -2.18, 0, 10.6]]) a.at(x, y, z, ry, () => a.box(METAL + 0xc3d3d2, w, 0.03, 0.3, 0, 0.6, 0.15).box(0xc9c4b6, w, 0.12, 0.05, 0, 0, 0.03));
  a.slab(METAL + 0xa9b9b6, [[-7.9, -7.8], [8.1, -7.8], [8.1, -1.4], [-3.4, -1.4], [-5, -2.6], [-7.9, -3.2]], 7.75, 0.1); for (const [x, z] of [[-7.4, -7.3], [-2.4, -7.5], [2.6, -7.5], [7.6, -7.3], [7.6, -1.9], [2.4, -1.8]]) a.limb(STEEL, [x, 7.4, z], [x, 7.75, z], 0.04, 0.04, 5); a.box('ribG', 5.4, 0.9, 3, 2.6, 7.4, -4.8); a.cyl('pave', 1.15, 1.15, 0.5, 16, -3.9, 7.4, -4.9);
  // the hall and the chamber: glass under a deep roof on thin legs, the lawn on top, the white shell rising through it
  const L = [[-3.3, -2.1], [7.5, -2.1], [7.5, 7.1], [-1.5, 7.1], [-1.5, 2.2]]; a.prism('cwG', L, 0, 2.6, null); a.slab(METAL + 0xa9b9b6, grow(L, 0.5), 2.6, 0.18); a.cap('sedum', grow(L, 0.1), 2.8); for (const [x, z] of [[-1.7, 7.4], [1.4, 7.5], [4.4, 7.5], [7.8, 7.4], [-1.9, 4.8]]) a.limb(STEEL, [x, 0, z], [x, 2.6, z], 0.06, 0.06, 6);
  a.surf('white', (s, t) => { const g = -0.5 + s * 2.3; return [3.9 + Math.cos(g + 2.6) * (2.7 - t * 0.2), 0.02 + t * 4.4, 4.0 + Math.sin(g + 2.6) * (2.2 - t * 0.15)]; }, lite ? 8 : 18, 2, 6, 4.4, true); a.cap('white', Array.from({ length: 15 }, (_, i) => { const g = 2.1 + i / 14 * 2.3; return [3.9 + Math.cos(g) * 2.5, 4.0 + Math.sin(g) * 2.05]; }).concat([[6.2, 5.6], [2.4, 5.9]]), 4.36); a.prism('cwC', [[2.6, 5.7], [6.1, 5.4], [6.1, 3.2]], 2.8, 1.5, 'white');
  a.text('CITY HALL', 0.5, 3, 2.05, 7.18, 0, 0x4a5654, { deep: 0.05 }); for (const u of [1, 2, 3]) a.pane('door', 0.8, 0.95, u, 0, 7.14); a.at(-4.7, 0, 2.6, -PI / 2, () => cityStairs(a));
}
/** The stairs up from Fourth Avenue, 4 m of climb, water in a channel down one side. */
function cityStairs(a) {
  a.steps('gran', 7.6, 0.9, 3.4, 9, 0, -0.4, 0, 0.3); a.box('gran', 8.2, 0.9, 2.2, 0, 0, -1.5, 0, 'pave'); for (let i = 0; i < 9; i++) a.box(SHINY + 0x7fa4ac, 0.8, 0.05, 0.4, 2.9, 0.9 * (8 - i) / 10 + 0.05, -0.2 + i * 0.378); a.rail(STEEL, [[-1.4, -0.4], [-1.4, 2.6]], 0.4, 0.4, 0.8, 0.012); a.box('jungle', 1.4, 0.5, 1.2, -3, 0.9, -1.8); for (const x of [-1.2, 0.8]) a.box(0xc9c4b6, 1.4, 0.24, 0.4, x, 0.9, -2);
}

// ---- churches and clubs ----
/** Saint James Cathedral (1907): buff brick, two towers 51 m high with their white lanterns. */
function saintJames(a) {
  const k = 0xe0d6be, W = { arch: 1, pane: 'glassRed', pw: 0.42, ph: 0.62, foot: 0.24, hood: k };
  a.mass('buff', rect(4.4, 4.5, -3.1, -0.4), 0, [{ h: 3.4, ...W }], { bay: 1.3, parapet: 0 }); a.gable('tile', 4.5, 4.4, 1.3, -3.1, 3.4, -0.4, PI / 2, 0.12, 'buff'); a.mass('buff', rect(2.9, 4.5, 4.0, -0.4), 0, [{ h: 3.2, ...W }], { bay: 1.3, parapet: 0 }); a.gable('tile', 4.5, 2.9, 1.2, 4.0, 3.2, -0.4, PI / 2, 0.1, 'buff');
  a.mass('buff', rect(3.7, 6.2, 0.5, -0.4), 0, [{ h: 4.0, ...W, pw: 0.36 }], { bay: 1.8, cornice: [k, 0.2, 0.16], parapet: 0.2, roof: 'white' }); a.hip('cwC', 1.0, 1.0, 0.45, 0.5, 4.01, -0.4, 0, 0);
  for (const [x, z, a0] of [[0.4, -3.45, PI / 2], [0.4, 2.65, -PI / 2]]) { a.lathe('buff', [[1.3, 0], [1.3, 3.6]], 16, x, 0, z, a0, a0 + PI); a.lathe(k, [[1.42, 3.5], [1.42, 3.7], [1.2, 3.75]], 16, x, 0, z, a0, a0 + PI); a.cap('white', ringOf(1.3, 16, x, z), 3.62); for (let i = 0; i < 3; i++) { const t = a0 + PI * (0.25 + i * 0.25); a.arch('glassRed', 0.42, 1.5, x + Math.sin(t) * 1.33, 1.2, z + Math.cos(t) * 1.33, t); } }
  a.lathe('buff', [[1.75, 0], [1.75, 2.8]], 14, 5.0, 0, -0.45, 0, PI); a.lathe('verd', [[1.9, 2.8], [0.1, 3.5]], 14, 5.0, 0, -0.45, 0, PI);
  a.mass('buff', rect(2.6, 1.4, 3.25, 3.7), 0, [{ h: 1.6, pane: 'sash', pw: 0.4 }], { bay: 1.2, parapet: 0 }); a.gable('tile', 1.4, 2.6, 0.7, 3.25, 1.6, 3.7, PI / 2, 0.1, 'buff');
  for (const z of [-3.3, 2.65]) a.at(-5.85, 0, z, 0, () => {
    a.mass('buff', rect(1.55, 1.4), 0, [{ h: 2.2, pane: 'sash', pw: 0.3, ph: 0.4 }, { h: 1.7, pane: 'sash', pw: 0.3, ph: 0.5, line: k }, { h: 1.7, pane: 'sash', pw: 0.3, ph: 0.5, line: k, lh: 0.12, lo: 0.14 }, { h: 1.5, pane: 'louver', pw: 0.5, ph: 0.76, foot: 0.1, arch: 1, hood: k }], { bay: 1.5, pier: [k, 0.16, 0.05, 2.2], cornice: [k, 0.24, 0.2], parapet: 0.16 });
    a.cyl(k, 0.56, 0.6, 0.35, 8, 0, 7.1, 0); for (let i = 0; i < 8; i++) { const t = i * PI / 4; a.cyl(WHITE, 0.055, 0.06, 1.0, 6, Math.sin(t) * 0.5, 7.45, Math.cos(t) * 0.5); } a.cyl(0x8d8674, 0.3, 0.3, 1.0, 8, 0, 7.45, 0); a.cyl(WHITE, 0.62, 0.62, 0.14, 12, 0, 8.45, 0); a.dome('verd', 0.54, 0.7, 0, 8.59, 0, 12, 4); a.cyl(WHITE, 0.1, 0.12, 0.3, 8, 0, 9.2, 0); a.limb(SHINY + 0xd0a850, [0, 9.5, 0], [0, 10.2, 0], 0.022, 0.022, 4).box(SHINY + 0xd0a850, 0.24, 0.04, 0.04, 0, 9.92, 0);
  });
  a.mass('buff', rect(1.0, 4.5, -5.7, -0.35), 0, [{ h: 1.6 }], { h: 3.6, min: 99, parapet: 0 }); a.gable(k, 4.5, 0.6, 1.2, -5.9, 3.6, -0.35, PI / 2, 0.05, 'buff'); a.at(-6.22, 0, -0.35, -PI / 2, () => { for (const u of [-1.3, 0, 1.3]) { a.arch('wood', 0.78, u ? 1.3 : 1.6, u, 0.24, 0.03); a.hood(k, 0.78, u ? 1.3 : 1.6, u, 0.24, 0, 0, 0.12, 0.08); } a.arch('glassRed', 1.5, 1.5, 0, 2.05, 0.03, 0, 12); a.hood(k, 1.5, 1.5, 0, 2.05, 0, 0, 0.14, 0.08, 12); });
  a.steps(0xa8a49b, 4.6, 0.24, 0.8, 3, -6.6, -0.35, -PI / 2);
}
/** Town Hall (1922), once a church of Christ, Scientist: a temple's front, a low dome of coloured glass. */
function townHall(a) {
  const k = 0xe4dac0; a.mass('terra', rect(6.4, 6.3), 0, [{ h: 0.9, pane: 'sash', pw: 0.42, ph: 0.6, line: k, lh: 0.12, lo: 0.12 }, { h: 2.1, pane: 'tall', pw: 0.42, ph: 0.8, foot: 0.1, arch: 1, hood: k }], { bay: 1.5, cornice: [k, 0.3, 0.26], parapet: 0.3 });
  a.box('terra', 4.4, 0.7, 4.4, 0.3, 3.0, 0); a.lathe(k, [[1.8, 3.7], [1.8, 4.0], [1.6, 4.0]], 20, 0.3, 0, 0); a.dome('verd', 1.65, 0.75, 0.3, 4.0, 0, 20, 5); a.cyl('cwC', 0.4, 0.45, 0.2, 12, 0.3, 4.72, 0);
  a.at(-3.2, 0, 0, -PI / 2, () => { a.box('terra', 5.2, 0.7, 1.2, 0, 0, 0.6); a.steps(0xb9b4a6, 4.8, 0.7, 1.3, 5, 0, 1.2, 0, 0.24); for (let i = 0; i < 6; i++) { const u = -2.25 + i * 0.9; a.cyl(k, 0.17, 0.2, 2.0, 12, u, 0.72, 0.95).box(k, 0.46, 0.1, 0.46, u, 0.68, 0.95).box(k, 0.5, 0.16, 0.4, u, 2.72, 0.95); } a.box(k, 5.4, 0.5, 1.3, 0, 2.86, 0.6); a.box(k, 5.7, 0.12, 1.5, 0, 3.32, 0.62); a.gable('terra', 5.4, 1.3, 0.85, 0, 3.42, 0.6, 0, 0.12, 'terra'); a.text('TOWN HALL SEATTLE', 0.24, 0, 2.98, 1.27, 0, 0x6a604c, { deep: 0.02, thin: 1 }); for (const u of [-1.35, 0, 1.35]) a.pane('wood', 0.7, 1.4, u, 0.7, 0.04); });
}
/** Trinity Parish (1892, 1902): rubble stone, steep roofs, the spire at Eighth and James. */
function trinity(a) {
  const k = 0xa39d8e, W = { pane: 'glassRed', pw: 0.3, ph: 0.6, foot: 0.24, arch: 1, rise: 0.8, hood: k };
  a.mass('gran', rect(3.6, 7.0, 0.4, 1.3), 0, [{ h: 1.7, ...W }], { bay: 1.1, parapet: 0, foot: ['gran', 0.3] }); a.gable('slate', 3.6, 7.0, 2.4, 0.4, 1.7, 1.3, 0, 0.16, 'gran'); a.mass('gran', rect(7.0, 2.8, 0, 2.6), 0, [{ h: 1.7, ...W }], { bay: 1.2, parapet: 0 }); a.gable('slate', 2.8, 7.0, 1.9, 0, 1.7, 2.6, PI / 2, 0.14, 'gran');
  a.mass('buff', rect(7.2, 3.2, 0, -3.7), 0, sash(2, 0.8, k), { bay: 1.2, parapet: 0 }); a.gable('slate', 3.2, 7.2, 1.3, 0, 1.6, -3.7, PI / 2, 0.12, 'buff');
  a.at(-2.7, 0, 4.2, 0, () => { a.mass('gran', rect(1.6, 1.6), 0, [{ h: 1.8, pane: 'glassRed', pw: 0.24, ph: 0.4, arch: 1, rise: 0.8 }, { h: 1.6, line: k }, { h: 1.3, n: 2, pane: 'louver', pw: 0.5, ph: 0.8, foot: 0.1, arch: 1, rise: 0.8 }], { bay: 1.6, pier: [k, 0.22, 0.08, 0], cornice: [k, 0.16, 0.12], parapet: 0.1 }); a.surf('slate', (s, t) => { const g = s * 6.28318, r = 0.86 * (1 - t) + 0.01, q = 1 - 0.1 * (1 - t) * Math.cos(g * 4 + PI); return [Math.sin(g + PI / 8) * r * q, 4.75 + t * 4.4, Math.cos(g + PI / 8) * r * q]; }, 16, 6, 5, 4.4); for (const s of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) a.cyl(k, 0.01, 0.16, 0.9, 6, s[0] * 0.72, 4.8, s[1] * 0.72); a.limb(SHINY + 0xd0a850, [0, 9.1, 0], [0, 9.7, 0], 0.02, 0.02, 4).box(SHINY + 0xd0a850, 0.24, 0.04, 0.04, 0, 9.44, 0); });
  a.arch('glassRed', 1.4, 2.0, 0.4, 1.0, 4.84, 0, 10, 0.8); a.hood(k, 1.4, 2.0, 0.4, 1.0, 4.8, 0, 0.14, 0.08, 10, 0.8); a.arch('wood', 0.8, 1.3, -2.7, 0, 5.03, 0, 8, 0.8);
}
/** Plymouth Church (1967): an oval of white concrete ribs, a chapel wing, a round bell tower on Sixth. */
function plymouth(a, { lite }) {
  a.mass('white', rect(5.2, 9.2, 0.3, 2.4), 0, [{ h: 1.0, pane: 'tall', pw: 0.5, ph: 0.7, line: CONC }, { h: 1.0, pane: 'office', pw: 0.6, ph: 0.5 }], { bay: 1.3, pier: [WHITE, 0.14, 0.08, 0], parapet: 0.16 }); const C = Array.from({ length: 28 }, (_, i) => { const t = i / 28 * 6.28318, s = Math.cos(t); return [Math.sign(s) * Math.abs(s) ** 0.7 * 3.5, -4.7 + Math.sin(t) * 2.5]; });
  a.prism('white', C, 0, 3.3, 'white'); for (let i = 0; i < 28; i++) { const [x, z] = C[i], t = Math.atan2(x, z + 4.7); a.box(WHITE, 0.14, 3.5, 0.24, x, 0, z, t); if (i % 2) a.box(METAL + 0x4a6478, 0.3, 2.4, 0.04, x + Math.sin(t) * 0.02, 0.5, z + Math.cos(t) * 0.02, t); } a.slab(WHITE, grow(C, 0.2), 3.4, 0.16);
  a.cyl('white', 0.72, 0.72, 5.2, 16, 2.75, 0, 6.6); for (let i = 0; i < 8; i++) { const t = i * PI / 4; a.box(DARK, 0.2, 0.9, 0.05, 2.75 + Math.sin(t) * 0.71, 4.1, 6.6 + Math.cos(t) * 0.71, t); } a.lathe(WHITE, [[0.8, 5.1], [0.8, 5.3], [0.1, 5.5]], 16, 2.75, 0, 6.6); a.limb(SHINY + 0xd0a850, [2.75, 5.4, 6.6], [2.75, 6.5, 6.6], 0.03, 0.03, 4).box(SHINY + 0xd0a850, 0.4, 0.05, 0.05, 2.75, 6.1, 6.6); a.pane('door', 0.9, 0.9, 0.2, 0, 7.02); a.text('PLYMOUTH CHURCH', 0.24, -0.6, 1.62, 7.03, 0, 0x55524a, { deep: 0.03 });
}
/** First Methodist (1910), a recital hall now: white terra-cotta, a brown dome over its drum. */
function methodist(a) {
  const k = 0xe6dcc4; a.mass('terra', rect(6.6, 6.0), 0, [{ h: 0.9, pane: 'sash', pw: 0.42, ph: 0.6, line: k, lh: 0.12, lo: 0.12 }, { h: 1.9, pane: 'glassRed', pw: 0.5, ph: 0.8, foot: 0.08, arch: 1, hood: k, ht: 0.1 }], { bay: 1.65, pier: [k, 0.2, 0.08, 0.9], cornice: [k, 0.24, 0.24], parapet: 0.26 });
  a.lathe('terra', [[2.0, 2.8], [2.0, 3.5]], 24, 0.25, 0, -0.1); for (let i = 0; i < 16; i++) { const t = i / 16 * 6.283; a.pane('sash', 0.4, 0.5, 0.25 + Math.sin(t) * 2.03, 2.9, -0.1 + Math.cos(t) * 2.03, t); } a.lathe(k, [[2.15, 3.44], [2.15, 3.6], [1.8, 3.62]], 24, 0.25, 0, -0.1); a.dome('tile', 1.85, 1.15, 0.25, 3.6, -0.1, 24, 6); a.cyl(k, 0.24, 0.28, 0.32, 10, 0.25, 4.7, -0.1); a.dome('verd', 0.28, 0.2, 0.25, 5.02, -0.1, 10, 3);
  a.at(0, 0, -3.0, PI, () => { a.box(k, 3.4, 0.3, 0.5, 0, 0, 0.25); for (const u of [-1.2, -0.4, 0.4, 1.2]) a.cyl(k, 0.13, 0.15, 1.9, 10, u, 0.3, 0.4); a.box(k, 3.4, 0.3, 0.6, 0, 2.2, 0.3); a.gable(k, 3.4, 0.6, 0.6, 0, 2.5, 0.3, 0, 0.08, k); for (const u of [-0.8, 0, 0.8]) a.arch('wood', 0.6, 1.3, u, 0.3, 0.04); });
}
/** The Rainier Club (1904): clinker brick, a row of curved Jacobean gables. */
function rainierClub(a) {
  const k = 0xcfc3a6; a.mass('brown', rect(5.3, 10), 0, [{ h: 1.0, pane: 'tall', pw: 0.5, ph: 0.7, line: k }, ...sash(2, 0.8, k)], { bay: 1.4, parapet: 0.16, cornice: [k, 0.12, 0.1] }); a.gable('slate', 5.3, 10, 1.4, 0, 2.6, 0, 0, 0.1, 'brown');
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) a.at(s * 2.67, 2.5, -3.75 + i * 2.5, s * PI / 2, () => { const O = [[-0.9, 0], [0.9, 0], [0.86, 0.4], [0.6, 0.6], [0.56, 0.95], [0.3, 1.15], [0, 1.5], [-0.3, 1.15], [-0.56, 0.95], [-0.6, 0.6], [-0.86, 0.4]]; for (let q = 1; q < 6; q++) a.quad('brown', [...O[(12 - q) % 11], 0.03], [...O[q], 0.03], [...O[q + 1 > 6 ? 6 : q + 1], 0.03], [...O[11 - q], 0.03]); for (let q = 1; q < 11; q++) a.bar(k, [...O[q], 0.05], [...O[(q + 1) % 11], 0.05], 0.08); a.pane('sash', 0.5, 0.6, 0, 0.15, 0.05); });
  a.at(-2.66, 0, 1.6, -PI / 2, () => { a.box(k, 1.4, 1.3, 0.5, 0, 0, 0.25); a.pane('wood', 0.8, 0.95, 0, 0.1, 0.51); }); a.box('brown', 0.8, 0.9, 0.5, 0, 3.6, 3.4).box('brown', 0.8, 0.9, 0.5, 0, 3.6, -3.4);
}
/** The Arctic Building (1916): cream and blue terra-cotta, a row of walruses at the third floor. */
function arctic(a) {
  const k = 0xe9dfc6, P = rect(7.1, 7.6); a.mass('terra', P, 0, [shopFloor(1.15, k), { h: 0.85, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, line: 0x8fa9ad, lh: 0.16, lo: 0.14 }, ...sash(5, 0.76, k), { h: 0.8, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, line: k }, { h: 0.85, n: 2, pane: 'sash', pw: 0.62, ph: 0.62, arch: 1, hood: 0x8fa9ad }], { bay: 1.42, pier: [k, 0.2, 0.07, 1.15], cornice: [k, 0.36, 0.34], parapet: 0.26 });
  for (let f = 0; f < 4; f++) { const w = f % 2 ? 7.6 : 7.1, d = f % 2 ? 3.55 : 3.8; a.at(0, 2.36, 0, f * PI / 2, () => { for (let i = 0; i < 6; i++) { const u = -w / 2 + (w / 5) * i; if (i === 5) continue; a.ball(0xc9b48e, 0.17, u + 0.1, 0, d + 0.12, 8, 0.9, 1, 1).ball(0xd8c6a2, 0.1, u + 0.1, -0.06, d + 0.27, 6, 1.3, 0.8, 0.8); for (const s of [-1, 1]) a.limb(0xf6f2e8, [u + 0.1 + s * 0.05, -0.08, d + 0.3], [u + 0.1 + s * 0.06, -0.32, d + 0.27], 0.022, 0.008, 4); } }); }
  a.dome('verd', 1.7, 0.7, 0, 7.45, 0, 16, 4); a.at(-3.57, 0, 0, -PI / 2, () => { a.pane('door', 0.9, 0.9, 0, 0, 0.04); a.box(0x8fa9ad, 1.6, 0.14, 0.6, 0, 1.0, 0.3); a.text('ARCTIC BUILDING', 0.2, 0, 1.2, 0.1, 0, 0x5b5344, { deep: 0.03 }); });
}
function pacificTower(a) { a.mass('terra', rect(4.6, 6.9, -1.1, 0), 0, [shopFloor(1.2), ...Array(21).fill({ h: 0.72, n: 2, pane: 'office', pw: 0.8, ph: 0.6 })], { bay: 1.15, pier: [0xd6cfba, 0.16, 0.08, 0], parapet: 0.3 }); a.mass('terra', rect(2.2, 6.9, 2.3, 0), 0, [shopFloor(1.2), ...Array(5).fill({ h: 0.72, pane: 'office', pw: 0.8, ph: 0.6 })], { bay: 1.15, parapet: 0.2 }); a.plant(-1.1, 16.33, 0, 2.6, 3.4, 0.9); }

const D1 = 0.554, D2 = -0.716;
export const CORE = [
  { id: 'fifth_avenue_theatre', name: '5th Avenue Theatre', x: 129.37, z: -18.39, rot: D1, w: 7.5, d: 21.5, h: 7.2, make: skinner, rooms: 'offices', heroes: ['skinner_building'], tint: 0xc6ae88 },
  { id: 'paramount_theatre', name: 'Paramount Theatre', x: 167.75, z: -105.57, rot: 0.556, w: 7.4, d: 17.3, h: 8.0, make: paramount, tint: 0x7a5546 },
  { id: 'moore_theatre', name: 'Moore Theatre', x: 21.68, z: -70.78, rot: -0.718, w: 13.1, d: 6.6, h: 5.9, make: moore, tint: 0xd8cbab },
  { id: 'josephinum', name: 'Josephinum', x: 29.91, z: -63.55, rot: -0.717, w: 8.9, d: 6.55, h: 10.6, make: josephinum, rooms: 'hotel', map: false, tint: 0xe2dccb },
  { id: 'cinerama', name: 'Cinerama', x: 17.28, z: -126.78, rot: -0.714, w: 7.3, d: 6.5, h: 2.95, make: cinerama, minor: true, tint: 0x3c4148 },
  { id: 'coliseum_theater', name: 'Coliseum Theater', x: 105.66, z: -56.46, rot: 0.563, w: 7.65, d: 6.9, h: 2.6, make: coliseum, minor: true, lots: ['b743'], tint: 0xe2dccb },
  { id: 'fifth_avenue_shops_a', x: 102.2, z: -62.3, rot: D1, w: 7.3, d: 5.4, h: 3.4, make: plain(7.3, 5.4, 'cream', 4), minor: true, map: false, tint: 0xd8cbab }, { id: 'fifth_avenue_shops_b', x: 98.4, z: -68.7, rot: D1, w: 7.3, d: 6.9, h: 3.5, make: plain(7.3, 6.9, 'terra', 4, { bay: 1.8 }), minor: true, map: false, tint: 0xe2dccb },
  { id: 'amazon_spheres', name: 'The Spheres', x: 45.41, z: -159.54, rot: 0.759, w: 13.3, d: 8.1, h: 5.85, make: spheres, metal: true, tint: 0xbfd0ce },
  { id: 'seattle_art_museum', name: 'Seattle Art Museum', x: 69.42, z: 25.9, rot: 0.547, w: 14.4, d: 6.1, h: 5.5, make: sam, lots: ['b190'], tint: 0xd0c6b0 },
  { id: 'seattle_art_museum_expansion', name: 'Seattle Art Museum', x: 60.8, z: 18.95, rot: 0.547, w: 7.1, d: 13.3, h: 14.1, make: samUp, rooms: 'offices', map: false, tint: 0xb0b8ba },
  { id: 'benaroya_hall', name: 'Benaroya Hall', x: 82.49, z: 9.85, rot: 0.549, w: 14.3, d: 20.7, h: 5.0, make: benaroya, tint: 0xc6ae88 },
  { id: 'fairmont_olympic', name: 'Fairmont Olympic Hotel', x: 128.42, z: 8.96, rot: 0.55, w: 15.5, d: 14.1, h: 11.3, make: olympic, rooms: 'hotel', tint: 0xbd9d72 },
  { id: 'seattle_city_hall', name: 'Seattle City Hall', x: 187.13, z: 103.76, rot: 0.552, w: 15.1, d: 14.4, h: 7.9, make: cityHall, rooms: 'offices', heroes: ['block_b224'], tint: 0xb9c4c2 },
  { id: 'saint_james_cathedral', name: 'Saint James Cathedral', x: 250.43, z: 18.46, rot: 0.545, w: 13.3, d: 9.0, h: 10.2, make: saintJames, lots: ['b538'], tint: 0xbd9d72 },
  { id: 'town_hall_seattle', name: 'Town Hall Seattle', x: 188.86, z: -11.62, rot: 0.537, w: 6.6, d: 6.9, h: 5.0, make: townHall, heroes: ['town_hall_seattle'], tint: 0xe2dccb },
  { id: 'trinity_parish', name: 'Trinity Parish Church', x: 241.06, z: 72.65, rot: 0.555, w: 7.8, d: 10.8, h: 9.7, make: trinity, lots: ['b354'], tint: 0x96928b },
  { id: 'plymouth_church', name: 'Plymouth Church', x: 148.2, z: -3.84, rot: 0.57, w: 7.2, d: 14.6, h: 6.5, make: plymouth, lots: ['b997'], tint: 0xe9e8e2 },
  { id: 'first_methodist', name: 'Daniels Recital Hall', x: 168.33, z: 67.2, rot: 0.552, w: 6.7, d: 6.3, h: 5.3, make: methodist, tint: 0xe2dccb }, { id: 'rainier_club', name: 'Rainier Club', x: 163.72, z: 71.81, rot: 0.55, w: 5.4, d: 10, h: 4.4, make: rainierClub, minor: true, tint: 0x643f30 },
  { id: 'arctic_building', name: 'Arctic Building', x: 158.81, z: 103.57, rot: 0.553, w: 7.2, d: 7.6, h: 7.7, make: arctic, rooms: 'offices', tint: 0xe2dccb },
  { id: 'pacific_building', name: 'Pacific Building', x: 155.07, z: 97.27, rot: D1, w: 6.9, d: 7.0, h: 17.2, make: pacificTower, rooms: 'offices', map: false, tint: 0xd6cfba }, { id: 'grand_central_garage', x: 161.23, z: 93.47, rot: D1, w: 7.4, d: 6.9, h: 4.0, make: plain(7.4, 6.9, 'brick', 5, { win: { n: 1, pane: 'factory', pw: 0.8, ph: 0.7 } }), minor: true, map: false, tint: 0x8c4633 },
];
/** Models of the map that stand on their neighbours: put right. */
export const MOVED = { f5_tower: { x: 171.95, z: 73.11, rot: 0.545, w: 8.0, d: 7.7 } };
