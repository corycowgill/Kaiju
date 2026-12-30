// Seattle Center and its edge: the Space Needle on its glass foot, the Museum of Pop Culture in its five skins of shingle with the
// Monorail through it, the Monorail's station. From OpenStreetMap's outlines (OpenStreetMap contributors, ODbL 1.0), the aerial
// photograph of 2025 and photographs. How the rows are read: seattleLandmarks.js.
import { METAL, SHINY, GLOW, ringOf, rect, grow } from './seattleKit.js';

const WHITE = 0xe9e7e0, CREAM = 0xd9d3c4, STEEL = METAL + 0xb9bfc4, DARK = 0x2a2e31, GOLD = METAL + 0xd09a34, CONC = 0xb5b2a9, LEAD = 0x55595c;

// ---- the Space Needle: 184.4 m. Three pairs of legs, narrowest at 114 m, the top house at 150 to 167 m, all of it white again since 2022 ----
const LEG = [[0, 3.1], [3, 2.75], [6.1, 2.4], [9, 2.07], [12.2, 1.73], [15, 1.46], [17.6, 1.26], [20, 1.1], [22.7, 1.0], [24.6, 1.04], [26.4, 1.24], [28, 1.6], [29.3, 2.12], [30.3, 2.7]];
function needle(a, { lite }) {
  const V = (r, t, y, u = 0) => [Math.sin(t) * r + Math.cos(t) * u, y, Math.cos(t) * r - Math.sin(t) * u], N = lite ? 24 : 48;
  for (let k = 0; k < 3; k++) {
    const t = k * 2.0944, sep = (y) => 0.36 - 0.13 * Math.min(1, y / 20) + Math.max(0, y - 25) * 0.055, sz = (y) => 0.3 - 0.1 * Math.min(1, y / 22);
    for (let i = 0; i + 1 < LEG.length; i++) {
      const [y0, r0] = LEG[i], [y1, r1] = LEG[i + 1];
      for (const s of [-1, 1]) for (const [w, d, c] of [[sz(y0), sz(y0) * 1.45, WHITE]]) { // (a box girder, deeper than wide)
        const u0 = s * sep(y0), u1 = s * sep(y1), w1 = sz(y1), d1 = w1 * 1.45, F = (r, y, u, p, q, W1, D1) => V(r + q * D1 / 2, t, y, u + p * W1 / 2);
        for (const [p0, q0, p1, q1] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) a.quad(c, F(r0, y0, u0, p0, q0, w, d), F(r0, y0, u0, p1, q1, w, d), F(r1, y1, u1, p1, q1, w1, d1), F(r1, y1, u1, p0, q0, w1, d1));
      }
    }
    const at = (y) => { let i = 0; while (i + 2 < LEG.length && LEG[i + 1][0] < y) i++; const [p, q] = [LEG[i], LEG[i + 1]]; return p[1] + (q[1] - p[1]) * (y - p[0]) / (q[0] - p[0]); };
    for (let y = 1.6; y < 29; y += y < 20 ? 1.95 : 1.4) a.bar(WHITE, V(at(y), t, y, -sep(y)), V(at(y), t, y, sep(y)), 0.17, 0.24); // (the plates between the two)
    for (const y of [3.4, 12.5, 17.6, 22.7, 26.4]) a.bar(WHITE, V(at(y), t, y), V(0.5, t, y), 0.12, 0.16); // (ties to the core)
  }
  // the core: lifts and stairs in a dark lattice
  a.prism(DARK, ringOf(0.52, 6), 0, 29.6, null);
  for (let i = 0; i < 6; i++) {
    const t = i * 1.0472; a.bar(LEAD, [Math.cos(t) * 0.6, 0, Math.sin(t) * 0.6], [Math.cos(t) * 0.6, 29.6, Math.sin(t) * 0.6], 0.07);
    if (!lite || i % 2) for (let y = 1.4, k = 0; y < 29; y += lite ? 2.2 : 1.1, k++) { const h = lite ? 2.2 : 1.1, p = [Math.cos(t) * 0.6, Math.sin(t) * 0.6], q = [Math.cos(t + 1.0472) * 0.6, Math.sin(t + 1.0472) * 0.6]; a.quad(0x8b9094, [q[0], y - 0.035, q[1]], [p[0], y - 0.035, p[1]], [p[0], y + 0.035, p[1]], [q[0], y + 0.035, q[1]]); const [A, B] = k % 2 ? [p, q] : [q, p]; a.both(0x8b9094, [A[0], y, A[1]], [B[0], y + h, B[1]], [B[0], y + h - 0.09, B[1]], [A[0], y - 0.09, A[1]]); }
  }
  for (const [i, y] of [[0, 8.2], [1, 19.5], [2, 26.2]]) { const t = 1.0472 + i * 2.0944; a.at(Math.sin(t) * 0.78, y, Math.cos(t) * 0.78, t, () => a.cyl(GOLD, 0.24, 0.24, 0.62, 10).cyl(GOLD, 0.05, 0.24, 0.16, 10, 0, 0.62, 0).lathe(METAL + 0x3a3f44, [[0.25, 0.2], [0.25, 0.46]], 10)); }
  // the platform at 30 m: three wings between the legs, their undersides ribbed; the small one at 61 m
  for (let k = 0; k < 3; k++) a.at(0, 0, 0, k * 2.0944 + Math.PI, () => {
    const z0 = 0.5, z1 = 2.95, w = 1.68;
    a.quad(0xcfccc3, [-w * 0.7, 5.1, z0], [w * 0.7, 5.1, z0], [w, 6.15, z1], [-w, 6.15, z1]).quad(0xcfccc3, [-w, 6.15, z1], [-w * 0.7, 5.1, z0], [-w * 0.7, 6.2, z0], [-w, 6.2, z1]);
    for (let i = 0; i < 5; i++) { const u = (i - 2) / 2; a.bar(WHITE, [u * w * 0.7, 5.08, z0], [u * w * 0.98, 6.1, z1 - 0.03], 0.09, 0.14); }
    a.prism(WHITE, [[-w, -0.2], [w, -0.2], [w, z1 + 0.03], [-w, z1 + 0.03]], 6.15, 0.2, 0xb9b6ad);
    for (const [p, q] of [[[-w, z1], [w, z1]], [[w, z1], [w, 0.4]], [[-w, 0.4], [-w, z1]]]) { const o = 0.13, nx = (q[1] - p[1]) ? Math.sign(p[0]) : 0, nz = (q[1] - p[1]) ? 0 : 1; a.quad('cwD', [p[0], 6.35, p[1]], [q[0], 6.35, q[1]], [q[0] + nx * o, 6.95, q[1] + nz * o], [p[0] + nx * o, 6.95, p[1] + nz * o]); }
    a.slab(WHITE, [[-w - 0.2, -0.2], [w + 0.2, -0.2], [w + 0.2, z1 + 0.24], [-w - 0.2, z1 + 0.24]], 6.95, 0.18);
  });
  a.slab(WHITE, ringOf(1.55, 6, 0, 0, Math.PI / 6), 12.2, 0.16); a.lathe('cwD', [[1.25, 12.36], [1.32, 12.72]], 6); a.slab(WHITE, ringOf(1.42, 6, 0, 0, Math.PI / 6), 12.72, 0.1);
  // the top house: the white ribs under it, the halo, the restaurant, the deck behind its leaning glass, the roof
  a.lathe(0x44484b, [[0.7, 29.0], [2.4, 29.95], [3.5, 30.3]], N); a.lathe(WHITE, [[0.5, 28.8], [0.95, 29.05], [1.05, 29.3], [0.7, 29.3]], lite ? 12 : 24);
  for (let i = 0, n = lite ? 16 : 32; i < n; i++) { const t = i / n * 6.28318; a.bar(WHITE, V(0.95, t, 29.15), V(2.5, t, 29.95), 0.09, 0.15).bar(WHITE, V(2.5, t, 29.95), V(4.14, t, 30.42), 0.075, 0.13); if (!lite) a.bar(WHITE, V(3.45, t + 0.098, 30.36), V(4.14, t + 0.098, 30.46), 0.045, 0.07); }
  a.lathe(WHITE, [[3.98, 30.36], [4.2, 30.38], [4.22, 30.62], [4.0, 30.64], [3.98, 30.36]], N); a.lathe(WHITE, [[3.66, 30.34], [3.76, 30.34], [3.76, 30.46], [3.66, 30.46], [3.66, 30.34]], N);
  a.lathe(WHITE, [[3.4, 30.24], [3.44, 30.24], [3.44, 30.56], [2.95, 30.6]], N); a.lathe(METAL + 0x3b4d5a, [[2.98, 30.58], [3.24, 31.2]], N);
  for (let i = 0, n = lite ? 16 : 48; i < n; i++) { const t = i / n * 6.28318; a.bar(0xd4d6d4, V(3.0, t, 30.58), V(3.26, t, 31.2), 0.035, 0.04); }
  a.lathe(WHITE, [[3.24, 31.18], [3.5, 31.22], [3.52, 31.42], [2.4, 31.44]], N); a.lathe(METAL + 0x34434d, [[2.55, 31.42], [2.55, 32.16]], N); for (let i = 0; i < 24; i++) { const t = i / 24 * 6.28318; a.bar(WHITE, V(2.56, t, 31.42), V(2.56, t, 32.16), 0.04); if (!lite) a.bar(STEEL, V(3.44, t, 31.42), V(3.62, t, 31.98), 0.022, 0.022); }
  a.clear(() => a.lathe(0, [[3.45, 31.42], [3.63, 32.0]], N));
  a.lathe(WHITE, [[2.5, 32.12], [3.1, 32.13], [3.13, 32.25], [2.75, 32.36], [2.2, 32.58], [1.7, 32.8], [1.32, 33.02]], N); for (let i = 0; i < 24; i++) { const t = i / 24 * 6.28318; a.bar(0xf4f3ee, V(3.08, t, 32.27), V(2.2, t, 32.6), 0.035, 0.03).bar(0xf4f3ee, V(2.2, t, 32.6), V(1.32, t, 33.04), 0.03, 0.03); }
  a.lathe(METAL + 0x3b4d5a, [[1.12, 33.0], [1.18, 33.2]], 24).lathe(WHITE, [[1.1, 33.18], [1.42, 33.22], [1.42, 33.32], [0.9, 33.42], [0.42, 33.6], [0.3, 33.8]], 24);
  for (let k = 0; k < 3; k++) { const t = k * 2.0944, p = (y) => V(0.26 * (1 - (y - 33.7) / 3.3) + 0.015, t, y), q = (y) => V(0.26 * (1 - (y - 33.7) / 3.3) + 0.015, t + 2.0944, y); a.limb(WHITE, p(33.7), p(36.7), 0.03, 0.018, 4); for (let y = 33.9; y < 36.2; y += 0.32) a.limb(WHITE, p(y), q(y + 0.32), 0.012, 0.012, 3); }
  a.limb(WHITE, [0, 36.4, 0], [0, 36.95, 0], 0.03, 0.01, 4).ball(SHINY + 0xd8352a, 0.07, 0, 36.7, 0, 6); if (!lite) needleRooms(a);
}
/** What is inside the top house, seen where its glass is broken (the lattice under it has no rooms of the game's own): the restaurant on its ring
 *  of glass that goes round, the deck over it with its benches and telescopes, the lifts in the middle. */
function needleRooms(a) {
  const V = (r, t, y) => [Math.sin(t) * r, y, Math.cos(t) * r], SEAT = 0x2a5a78, ring = (c, r0, r1, y, n, up = 1) => { for (let i = 0; i < n; i++) { const p = i / n * 6.28318, q = (i + 1) / n * 6.28318, [u, v] = up > 0 ? [r1, r0] : [r0, r1]; a.quad(c, V(u, p, y), V(u, q, y), V(v, q, y), V(v, p, y)); } }, drum = (c, r, y0, y1, n, out = 1) => { for (let i = 0; i < n; i++) { const p = i / n * 6.28318, q = (i + 1) / n * 6.28318, [s, t] = out > 0 ? [p, q] : [q, p]; a.quad(c, V(r, s, y0), V(r, t, y0), V(r, t, y1), V(r, s, y1)); } };
  // the restaurant
  ring(0x6a4a34, 1.0, 1.95, 30.63, 24); ring(GLOW + 0x9fc4d4, 1.95, 2.92, 30.64, 32); ring(0xe6e4de, 1.0, 3.1, 31.15, 32, -1); drum(0xb98a5c, 1.02, 30.6, 31.16, 18); drum(0x8fb0c4, 2.94, 30.66, 31.14, 32, -1); drum(0xe8e6e0, 2.9, 30.64, 30.74, 32, -1);
  for (let i = 0; i < 16; i++) { const t = (i + 0.5) / 16 * 6.28318; a.at(...V(2.45, t, 30.64), t, () => { a.box(0xf4f2ec, 0.24, 0.02, 0.3, 0, 0.14, 0).box(METAL + 0x8a9298, 0.03, 0.14, 0.03); for (const s of [-1, 1]) a.box(SEAT, 0.24, 0.1, 0.1, 0, 0, s * 0.26).box(SEAT, 0.24, 0.13, 0.03, 0, 0.1, s * 0.3); a.box(GLOW + 0xffd890, 0.03, 0.05, 0.03, 0, 0.16, 0); }); }
  for (let i = 0; i < 12; i++) { const t = i / 12 * 6.28318, [x, , z] = V(1.7, t, 0); a.box(GLOW + 0xfff0c8, 0.09, 0.02, 0.09, x, 31.11, z); }
  // the deck
  ring(0xc9ccce, 0.9, 2.52, 31.46, 24); ring(0xeceae4, 0.9, 2.52, 32.1, 24, -1); drum(0xd8a84a, 0.95, 31.45, 32.11, 18); drum(0x9fb8c8, 2.53, 31.6, 32.08, 32, -1); drum(0xe8e6e0, 2.52, 31.46, 31.6, 32, -1);
  for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12 * 6.28318; a.at(...V(i % 2 ? 2.2 : 1.7, t, 31.46), t, () => { if (i % 2) a.limb(METAL + 0x8a9298, [0, 0, 0], [0, 0.24, 0], 0.03, 0.012, 5).limb(METAL + 0x5f7f94, [0, 0.29, -0.09], [0, 0.25, 0.11], 0.024, 0.036, 6); else a.box(0xf0efe9, 0.46, 0.09, 0.12).box(GLOW + 0xfff0c8, 0.3, 0.02, 0.05, 0, 0.6, 0); }); }
}
/** Its foot: two storeys of glass in the round, the ramp winding up about them, the canopy over the doors to the south. */
function needleFoot(a, { lite }) {
  const N = lite ? 28 : 56, V = (r, t, y) => [Math.sin(t) * r, y, Math.cos(t) * r];
  a.cyl('pave', 5.05, 5.15, 0.1, N); a.lathe('cwG', [[4.62, 0.1], [4.62, 1.02]], N); a.lathe(WHITE, [[4.6, 0.98], [4.95, 0.98], [4.95, 1.2], [4.8, 1.2]], N); a.cap('pave', ringOf(4.82, N), 1.12);
  a.lathe('cwC', [[3.5, 1.12], [3.58, 1.95]], N); a.lathe(WHITE, [[3.4, 1.93], [3.86, 1.95], [3.88, 2.07], [3.7, 2.12]], N); a.cap('seamW', ringOf(3.72, N), 2.11); a.rail(STEEL, ringOf(4.86, lite ? 14 : 40).concat([[4.86, 0]]), 1.18, 0.22, 0.8, 0.009);
  // (mullions out of the glass)
  for (let i = 0; i < N; i++) { const t = i / N * 6.28318; if (!lite || i % 2) a.bar(WHITE, V(4.66, t, 0.1), V(4.66, t, 1.0), 0.05, 0.04); }
  const A = 3.6, B = 5.9, n = lite ? 14 : 30; // the ramp, from the west round by the north and up to the east
  for (let i = 0; i < n; i++) { const t0 = A + (B - A) * i / n, t1 = A + (B - A) * (i + 1) / n, y0 = 0.08 + 1.05 * i / n, y1 = 0.08 + 1.05 * (i + 1) / n; a.quad('pave', V(5.6, t0, y0), V(5.6, t1, y1), V(4.94, t1, y1), V(4.94, t0, y0)).quad(WHITE, V(5.64, t0, 0), V(5.64, t1, 0), V(5.64, t1, y1 + 0.18), V(5.64, t0, y0 + 0.18)).quad(WHITE, V(5.58, t1, y1), V(5.58, t0, y0), V(5.58, t0, y0 + 0.18), V(5.58, t1, y1 + 0.18)).quad(WHITE, V(5.64, t0, y0 + 0.18), V(5.64, t1, y1 + 0.18), V(5.58, t1, y1 + 0.18), V(5.58, t0, y0 + 0.18)); }
  a.box(DARK, 1.5, 0.84, 0.1, 0, 0.1, 4.6); a.pane('door', 0.62, 0.78, -0.34, 0.1, 4.67).pane('door', 0.62, 0.78, 0.34, 0.1, 4.67);
  a.clear(() => { for (let i = 0; i < 8; i++) { const t0 = -0.55 + i * 0.1375, t1 = t0 + 0.1375; a.both(0, V(6.5, t0, 1.16), V(6.5, t1, 1.16), V(4.9, t1, 0.98), V(4.9, t0, 0.98)); } });
  for (let i = 0; i <= 8; i++) { const t = -0.55 + i * 0.1375; a.bar(WHITE, V(4.8, t, 0.96), V(6.52, t, 1.15), 0.05, 0.07); if (i % 2 === 0) a.limb(WHITE, V(6.1, t, 0), V(6.1, t, 1.08), 0.04, 0.04, 6); }
  a.text('SPACE NEEDLE', 0.3, 0, 1.24, 4.9, 0, SHINY + 0xd8352a, { deep: 0.06 });
}

// ---- the Museum of Pop Culture (Frank Gehry, 2000): six shells of stainless steel and painted aluminium shingles ----
const M0 = [-86.4, -289.0]; // (its middle)
const PATH = [[-94, -284.35], [-92.5, -284.3], [-91.1, -284.05], [-89.7, -283.7], [-88.3, -283.2], [-87, -282.65], [-85.75, -281.9], [-84.55, -281.1], [-83.45, -280.15], [-82.6, -279.3], [-81.6, -278], [-80.9, -276.9]].map(([x, z]) => [x - M0[0], z - M0[1]]); // (the Monorail's way through it)
/** A shell on the plan R (closed, smoothed): h high; e0, e1: how square its shoulder; fold: how deep it creases, n creases; lift(x, z): how high its hem hangs. */
function shell(a, c, R, o, lite) {
  const P = R.map(([x, z]) => [x - M0[0], z - M0[1]]), n = P.length, cx = P.reduce((s, p) => s + p[0], 0) / n, cz = P.reduce((s, p) => s + p[1], 0) / n;
  let A = 0; for (let i = 0; i < n; i++) A += P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1]; if (A > 0) P.reverse(); // (round by the left, so that its outside is out)
  const cum = [0]; for (let i = 0; i < n; i++) cum.push(cum[i] + Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1])); const len = cum[n];
  const on = (s) => { s = (s % 1 + 1) % 1 * len; let i = 0; while (i < n - 1 && cum[i + 1] < s) i++; const f = (s - cum[i]) / (cum[i + 1] - cum[i] || 1), q = (k) => P[(i + k + n) % n], [p0, p1, p2, p3] = [q(-1), q(0), q(1), q(2)], m = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f * f * f); return [m(0), m(1)]; };
  const { h, e0 = 0.42, e1 = 0.7, fold = 0.16, creases = 7, ph = 0, twist = 1.4, wave = 0.1, lift = null, swell = 0.02, skirt = 0.14 } = o;
  const prof = (q) => [Math.pow(Math.max(0, Math.cos(q * 1.5708)), e0), Math.pow(Math.sin(q * 1.5708), e1)], T = [0], K = 40; let L = 0; for (let i = 1; i <= K; i++) { const p = prof((i - 1) / K), q = prof(i / K); L += Math.hypot((q[0] - p[0]) * len / 6.3, (q[1] - p[1]) * h); T.push(L); }
  const inv = (t) => { const g = t * L; let i = 0; while (i < K - 1 && T[i + 1] < g) i++; return (i + (g - T[i]) / (T[i + 1] - T[i] || 1)) / K; };
  const f = (s, t) => {
    const [r, v] = prof(inv(t)), [px, pz] = on(s), w = s * 6.28318, l = Math.hypot(px - cx, pz - cz) || 1, ux = (px - cx) / l, uz = (pz - cz) / l;
    // (hung like a cloth: broad billows with a crease between them, drawn askew as they rise, and a hem that stands out)
    const wv = (q) => { const g = q / 6.28318, b = g - Math.floor(g); return 1 - 2 * Math.abs(2 * b - 1) ** 2.2; }, cr = wv(w * creases + ph + v * twist) * 0.62 + wv(w * (creases + 2) - ph * 2 - v * twist * 1.6) * 0.3 + Math.sin(w * 2 + ph + v * 1.2) * 0.42;
    const k = (cr * fold * (0.55 + 0.6 * v) + swell * l * Math.sin(v * 2.6) + skirt * (1 - v) ** 3) * Math.min(1, r * 1.4);
    const H = h * (1 + wave * r * (Math.sin(w * 2 + ph) * 0.6 + Math.sin(w * 3 - ph) * 0.4)); let foot = lift ? lift(px, pz) * r : 0;
    let x = cx + (px - cx) * r + ux * k, z = cz + (pz - cz) * r + uz * k; const y = foot + (H - foot) * v;
    // (clear of the trains, up to over their roofs)
    const c1 = Math.min(1, Math.max(0, (2.75 - y) / 0.4));
    if (c1 > 0) { let best = 9, bx = 0, bz = 0, nx = 0, nz = 0; for (let i = 0; i + 1 < PATH.length; i++) { const p = PATH[i], q = PATH[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], g = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz))), X = p[0] + dx * g, Z = p[1] + dz * g, d = Math.hypot(x - X, z - Z); if (d < best) { best = d; bx = X; bz = Z; const m = Math.hypot(dx, dz); nx = -dz / m; nz = dx / m; } } const sd = Math.sign((cx - bx) * nx + (cz - bz) * nz) || 1, d = ((x - bx) * nx + (z - bz) * nz) * sd; if (d < 1.05 && best < 3) { x += nx * sd * (1.05 - d) * c1; z += nz * sd * (1.05 - d) * c1; } }
    return [x, y, z];
  };
  a.surf(c, f, lite ? 30 : Math.max(48, Math.round(len * 3)), lite ? 10 : 26, len, L);
}
function mopop(a, { lite }) {
  const S1 = [[-86.6, -296.2], [-86.2, -294.3], [-87.4, -292.2], [-88.9, -291.7], [-90.1, -291.7], [-91.4, -291.5], [-92.7, -291.5], [-93.4, -292.8], [-93.4, -294.2], [-92.9, -295.4], [-92.2, -296.7], [-90.1, -297.2], [-88.0, -296.7]], S2 = [[-86.6, -296.2], [-86.1, -297.6], [-84.7, -298.4], [-83.0, -299.1], [-80.8, -298.8], [-79.8, -297.4], [-79.8, -296.2], [-81.8, -295], [-83.0, -293.6], [-84.4, -294], [-86.0, -294.2]];
  const PU = [[-88.9, -292], [-87.3, -291.6], [-87.1, -288.6], [-87.5, -285.8], [-88.8, -285.4], [-90.4, -285.5], [-91.8, -285.8], [-92.3, -287], [-92.5, -288.3], [-92.3, -289.8], [-91.6, -291.4], [-90.1, -292]], BL = [[-90.4, -285], [-92.4, -285], [-92.6, -283.3], [-92.6, -281], [-92, -279.4], [-90.6, -278.4], [-88, -278.2], [-85.7, -278.4], [-84.8, -279.6], [-86, -281], [-87.4, -282.2], [-88.4, -283.8]];
  const RE = [[-87.0, -290], [-86.4, -292.4], [-85.4, -294.0], [-83.6, -294.1], [-82.3, -294], [-81.2, -295], [-79.4, -295.2], [-79.2, -293.2], [-79.8, -291], [-79.6, -288], [-82, -286.9], [-85, -286.9]], GO = [[-79.8, -287.6], [-82.7, -286.8], [-85, -287.2], [-87.0, -286.1], [-88.4, -284.9], [-87.6, -283.2], [-86.2, -281.7], [-84.8, -280.4], [-84.6, -278.7], [-83.4, -278.2], [-82, -279], [-81, -280.8], [-80.8, -283], [-80.2, -285]];
  a.prism(LEAD, [[-5.6, -7.2], [4.8, -8.4], [5.6, -4], [5.4, 2.2], [1.4, 2.6], [-4.6, 3]], 0, 3.0, 0x6d7073); a.slab(LEAD, [[-4.6, 2.5], [5.2, 1.5], [4.6, 8.6], [-3, 9.4], [-5, 5.4]], 2.8, 0.45);
  shell(a, 'shSilver', S1, { h: 4.0, fold: 0.3, creases: 4, ph: 1, wave: 0.1, e0: 0.2, e1: 0.62 }, lite); shell(a, 'shSilver', S2, { h: 4.1, fold: 0.4, creases: 4, ph: 2.4, wave: 0.14, e0: 0.26, e1: 0.66, twist: 2 }, lite);
  shell(a, 'shPurple', PU, { h: 4.45, fold: 0.06, creases: 3, ph: 0.4, wave: 0.03, e0: 0.13, e1: 0.5, swell: 0.07, skirt: 0.05 }, lite); shell(a, 'shBlue', BL, { h: 3.9, fold: 0.2, creases: 4, ph: 4, wave: 0.07, e0: 0.17, e1: 0.55 }, lite);
  // (its hem hangs over the glass of the doors on Fifth Avenue like an awning)
  shell(a, 'shRed', RE, { h: 3.8, fold: 0.32, creases: 5, ph: 3, wave: 0.15, e0: 0.3, e1: 0.66, lift: (x, z) => Math.max(0, Math.min(1, (x - 4.6) / 1.2)) * 1.25 }, lite); shell(a, 'shGold', GO, { h: 4.05, fold: 0.52, creases: 5, ph: 5, wave: 0.18, e0: 0.3, e1: 0.7, twist: 3.2, skirt: 0.25 }, lite);
  a.quad('cwD', [6.55, 0, 1.2], [6.35, 0, -5.6], [6.35, 1.6, -5.6], [6.55, 1.6, 1.2]); a.pane('door', 0.62, 0.8, 6.55, 0, -2.4, Math.PI / 2 + 0.03).pane('door', 0.62, 0.8, 6.57, 0, -1.7, Math.PI / 2 + 0.03);
  a.text('MOPOP', 0.62, 6.58, 0.35, 0.1, Math.PI / 2 + 0.03, 0xf2f2ee, { deep: 0.04 }); a.text('MUSEUM OF POP CULTURE', 0.17, 6.5, 1.12, -3.6, Math.PI / 2 + 0.03, 0xf2f2ee, { deep: 0.03, thin: 1 });
  // the green glass ribbons over the red and the gold, like the strings of a broken guitar
  for (let i = 0, n = lite ? 3 : 6; i < n; i++) {
    const x0 = -1.2 + i * 0.75, z0 = 6.6 - i * 0.9, x1 = 3 + i * 0.6, z1 = -5.6 + i * 0.7, m = 9;
    for (let k = 0; k < m; k++) { const g = (t) => [x0 + (x1 - x0) * t + Math.sin(t * 3.1 + i) * 0.5, 4.2 + Math.sin(t * 3.14) * 0.42 + Math.sin(i * 2.1 + t * 5) * 0.12, z0 + (z1 - z0) * t], p = g(k / m), q = g((k + 1) / m), w = 0.2, l = Math.hypot(q[0] - p[0], q[2] - p[2]), sx = (q[2] - p[2]) / l * w, sz = -(q[0] - p[0]) / l * w; a.both('cwG', [p[0] - sx, p[1], p[2] - sz], [q[0] - sx, q[1], q[2] - sz], [q[0] + sx, q[1] + 0.12, q[2] + sz], [p[0] + sx, p[1] + 0.12, p[2] + sz]); if (k % 3 === 1) a.limb(STEEL, [p[0], p[1] - 0.7, p[2]], p, 0.025, 0.025, 4); }
  }
}

// ---- the Monorail's station (Victor Steinbrueck's hands were in its plan, 1962): platforms at the beams' height under a white roof ----
function monorailStation(a, { lite }) {
  const T = 0x3f8f8c, Y = 1.18, x0 = -5.1, x1 = 5.1;
  for (const [z, w] of [[-2.0, 0.95], [-0.05, 0.62], [1.9, 0.9]]) { a.slab(CONC, rect(10.2, w, 0, z), Y - 0.2, 0.2); for (let i = 0; i < 6; i++) a.box(CONC, 0.24, Y - 0.2, 0.24, x0 + 0.5 + i * 1.84, 0, z); }
  for (const z of [-2.46, 2.36]) { a.box(T, 10.2, 0.3, 0.05, 0, Y, z); a.box(0xe8e5da, 10.2, 0.05, 0.09, 0, Y + 0.3, z); }
  a.box(T, 0.06, 0.9, 4.6, x0 - 0.2, Y, 0); a.quad('cwC', [x0 - 0.24, 0, -2.4], [x0 - 0.24, 0, 2.3], [x0 - 0.24, Y + 0.9, 2.3], [x0 - 0.24, Y + 0.9, -2.4]);
  // the roof: two long folds with skylights let in, on white posts, its eaves out over the platforms
  for (const s of [-1, 1]) { a.quad('seamW', [x0 - 0.5, 2.5, s > 0 ? 2.7 : 0], [x1 + 0.3, 2.5, s > 0 ? 2.7 : 0], [x1 + 0.3, 2.78 - (s < 0 ? 0.28 : 0), s > 0 ? 0 : -2.8], [x0 - 0.5, 2.78 - (s < 0 ? 0.28 : 0), s > 0 ? 0 : -2.8]); }
  a.quad('seamW', [x0 - 0.5, 2.78, 0], [x1 + 0.3, 2.78, 0], [x1 + 0.3, 2.5, -2.8], [x0 - 0.5, 2.5, -2.8]); a.quad(0xb9a888, [x0 - 0.5, 2.44, -2.8], [x1 + 0.3, 2.44, -2.8], [x1 + 0.3, 2.44, 2.7], [x0 - 0.5, 2.44, 2.7]);
  for (const z of [-2.8, 2.7]) a.box(WHITE, 10.85, 0.12, 0.06, -0.1, 2.41, z); for (const x of [x0 - 0.5, x1 + 0.3]) { a.tri(WHITE, [x, 2.44, x > 0 ? 2.7 : -2.8], [x, 2.44, x > 0 ? -2.8 : 2.7], [x, 2.78, 0]); }
  for (const z of [-1.2, 1.2]) a.at(0, 0, 0, 0, () => a.box(METAL + 0x9fc0c8, 7.6, 0.05, 0.42, 0, 2.63, z)); 
  for (let i = 0; i < 6; i++) for (const z of [-2.2, -0.05, 2.1]) a.box(WHITE, 0.1, 2.44 - Y, 0.1, x0 + 0.5 + i * 1.84, Y, z);
  for (let i = 0; i < 5; i++) a.ball(0xfff2cc, 0.1, x0 + 1.4 + i * 1.84, 2.24, 1.5, 6).limb(DARK, [x0 + 1.4 + i * 1.84, 2.3, 1.5], [x0 + 1.4 + i * 1.84, 2.44, 1.5], 0.012, 0.012, 3);
  // ticket hall under the platforms, the ramp down to the Harrison Street walk
  a.box('cwC', 4.4, Y - 0.2, 3.4, -2.6, 0, 0); a.pane('door', 0.6, 0.72, -1.2, 0, 1.72).pane('door', 0.6, 0.72, -2, 0, 1.72);
  const n = lite ? 1 : 3; for (let i = 0; i < n; i++) { const u0 = -4.6 + i * 9.2 / n, u1 = u0 + 9.2 / n; a.quad(CONC, [u0, Y * i / n, 3.3], [u1, Y * (i + 1) / n, 3.3], [u1, Y * (i + 1) / n, 2.42], [u0, Y * i / n, 2.42]).quad(0xd8d4c8, [u0, 0, 3.3], [u1, 0, 3.3], [u1, Y * (i + 1) / n + 0.22, 3.3], [u0, Y * i / n + 0.22, 3.3]).quad(T, [u1, Y * (i + 1) / n, 3.27], [u0, Y * i / n, 3.27], [u0, Y * i / n + 0.22, 3.27], [u1, Y * (i + 1) / n + 0.22, 3.27]); }
  a.quad(CONC, [4.6, Y, 3.3], [5.1, Y, 3.3], [5.1, Y, 2.3], [4.6, Y, 2.3]).box(CONC, 0.5, Y, 0.9, 4.85, 0, 2.85);
  a.text('SEATTLE CENTER MONORAIL', 0.26, 0, 2.52, 2.74, 0, T, { deep: 0.05 });
}

const DRIVE = [-102.07, -257.45];
/** The Howard S. Wright fountain in the middle of the drive. */
function needleFountain(a, { lite }) {
  a.lathe(0x7d7a74, [[1.12, 0], [1.12, 0.2], [0.94, 0.2], [0.92, 0.1]], 24, 0, 0.1, 0); a.cap(SHINY + 0x23404a, ringOf(0.94, 24, 0, 0), 0.24);
  for (let i = 0; i < (lite ? 5 : 11); i++) { const t = i / (lite ? 5 : 11) * 6.283, r = i ? 0.6 : 0, h = i ? 0.42 : 0.8; a.limb(0xe4eef0, [Math.sin(t) * r, 0.24, Math.cos(t) * r], [Math.sin(t) * r * 0.8, 0.24 + h, Math.cos(t) * r * 0.8], 0.02, 0.045, 5); a.ball(0xf2f7f8, 0.07, Math.sin(t) * r * 0.8, 0.24 + h, Math.cos(t) * r * 0.8, 5); }
}
/** The glass roof round the head of the drive, before the doors, on a row of white posts. */
function needleCanopy(a, { lite }) {
  const n = lite ? 8 : 16, V = (r, t, y) => [Math.sin(t) * r, y, Math.cos(t) * r];
  for (let i = 0; i < n; i++) { const [p, q] = [i, i + 1].map((k) => 1.75 + k / n * 2.8); a.both('cwG', V(2.95, p, 1.0), V(4.1, p, 0.86), V(4.1, q, 0.86), V(2.95, q, 1.0)); a.bar(METAL + 0xe4e6e4, V(4.1, p, 0.85), V(4.1, q, 0.85), 0.06).bar(METAL + 0xe4e6e4, V(2.95, p, 0.99), V(2.95, q, 0.99), 0.06); if (i % 2 === 0) a.limb(METAL + 0xe4e6e4, V(3.6, p, 0), V(3.6, p, 0.9), 0.035, 0.035, 5).bar(METAL + 0xe4e6e4, V(2.95, p, 0.97), V(4.1, p, 0.83), 0.05); }
}

export const CENTER = [
  { id: 'space_needle', name: 'Space Needle', fixed: true, x: -102.3, z: -267.05, w: 7.2, d: 7.2, h: 36.9, hp: 620, make: needle, tint: 0xd9d7cf },
  { id: 'space_needle_pavilion', name: 'Space Needle', fixed: true, x: -102.3, z: -267.05, w: 10.6, d: 11.2, h: 2.1, make: needleFoot, soft: true, map: false, tint: 0xc3ccca },
  { id: 'needle_fountain', fixed: true, x: DRIVE[0], z: DRIVE[1], w: 2.2, d: 2.2, h: 0.9, hp: 12, make: needleFountain, minor: true, soft: true, map: false, tint: 0x8f867b },
  { id: 'needle_canopy', fixed: true, x: DRIVE[0], z: DRIVE[1], w: 7.6, d: 6.0, h: 1.05, hp: 14, make: needleCanopy, minor: true, soft: true, map: false, tint: 0xa9c4c0, lots: ['b633'] },
  { id: 'mopop', name: 'Museum of Pop Culture', fixed: true, x: M0[0], z: M0[1], w: 14.2, d: 22, h: 4.7, hp: 300, make: mopop, tint: 0x9a7b86 },
  { id: 'monorail_seattle_center', name: 'Seattle Center Monorail Station', fixed: true, x: -107.0, z: -283.6, rot: 0.03, w: 10.9, d: 6.2, h: 2.8, make: monorailStation, minor: true, tint: 0xc3c0b6 },
];
/** What is paved before them. */
export function CENTER_GROUND(a) {
  const Y = 0.056, P = (R, c = 'pave', y = Y) => a.cap(c, R, y);
  P(ringOf(6.4, 40, -102.3, -267.05)); P([[-99.6, -254.2], [-97.0, -250.0], [-94.6, -252.6], [-98.2, -256.0]], 0x8b8983, Y + 0.012); // the drive goes round the fountain, in rings of brick
  for (const [r, c, k] of [[4.15, 0xa39a8e, 2], [3.5, 0x8f867b, 3], [2.4, 0xa39a8e, 4], [1.7, 0x8f867b, 5]]) P(ringOf(r, 36, ...DRIVE), c, Y + 0.012 * k);
}
