// The built parts of Seattle's parks that are more than a lawn: the Overlook Walk, the piers' play tower and floats, the Z path's bridges,
// Freeway Park, the pergola, falling water (rows as in seattleLandmarks.js). Units: .2 u a metre.
import { Skin, METAL, SHINY, GLOW, F, PLANT, blades, fern, hash, ringOf, rect, shrub } from './seattleParkKit.js';

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
const PALE = 0xe6e2d6, PAVE = 0xd2cdc0, WHITE = 0xf1efe8, RAIL = METAL + 0x9aa3a8, CEDAR = 'cedar', SEAT = 0xa98a62, SOIL = 0x4a3a2a, CORTEN = 0x7a4028, STEEL = METAL + 0xb4bbc0;
/** Rows laid out in a turned frame: its origin and heading, then local x, z. */
const frame = (X, Z, r) => (id, name, [x, z, w, d], h, make, o = {}) => ({ id, name, x: X + x * cos(r) + z * sin(r), z: Z - x * sin(r) + z * cos(r), rot: r + (o.turn || 0), w, d, h, make, fixed: true, map: false, hp: Math.round(30 + h * 14), tint: 0xd2cdc0, ...o });
const row = (id, name, x, z, w, d, h, make, o = {}) => ({ id, name, x, z, w, d, h, make, minor: true, fixed: true, map: false, soft: h < 1.7, hp: Math.round(22 + h * 12), tint: 0xb4aea2, ...o });
/** A planted box: walls round a polygon, earth on top, shrubs in it. */
const bed = (a, P, y, h, c = PALE, step = 0.42) => { a.prism(c, P, y, h, SOIL); let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const st = a.lite ? step * 2 : step, inP = (x, z) => { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) o = !o; return o; }; for (let x = x0 + st / 2; x < x1; x += st) for (let z = z0 + st / 2; z < z1; z += st) { const X = x + (hash(x, z) - 0.5) * st * 0.6, Z = z + (hash(z, x) - 0.5) * st * 0.6; if (inP(X, Z)) PLANT.shore(a, X, Z, hash(X * 3, Z), y + h); } return a; };
/** A young tree in a bed: trunk and a few heaps of leaves. */
export const sapling = (a, x, z, y, h = 1.5, c = 'bush') => { a.limb(0x6b5a48, [x, y, z], [x + 0.04, y + h * 0.5, z], 0.035, 0.022, 5); for (let i = 0; i < 4; i++) { const q = i * 1.7 + x; a.heap(i % 2 ? c : 'bushL', x + cos(q) * h * 0.12, y + h * (0.36 + i * 0.13), z + sin(q) * h * 0.12, h * (0.26 - i * 0.03), h * 0.34, 6, undefined, undefined); } return a; };

// ---- the Overlook Walk: from the promenade up over Alaskan Way to the Market ----
const OV = frame(-5.1, 8.6, 0.5585), TOP = 2.5;
function salishSteps(a) { // (local x from -5.3, the foot by the water, to +5.3, the bridge's end; z -2.05 the road's side, +2.05 the pavilion's)
  const zN = (x) => (x < -0.6 ? -2.05 + (x + 5.3) * 0.34 : -0.45 + (x + 0.6) * 0.06), zS = 2.02, body = (x0, x1, y0, y1, c, top) => { a.quad(top, [x0, y1, zS], [x1, y1, zS], [x1, y1, zN(x1)], [x0, y1, zN(x0)]).quad(c, [x0, y0, zN(x0)], [x0, y0, zS], [x0, y1, zS], [x0, y1, zN(x0)]).quad(WHITE, [x1, 0, zN(x1)], [x0, 0, zN(x0)], [x0, y1, zN(x0)], [x1, y1, zN(x1)]).quad(WHITE, [x0, 0, zS], [x1, 0, zS], [x1, y1, zS], [x0, y1, zS]); };
  // the wide lower steps, timber seats between flights, to the plaza at half height; then a narrower flight to the bridge
  const n = a.lite ? 5 : 10; for (let i = 0; i < n; i++) body(-5.3 + i * 0.34 * 10 / n, -5.3 + (i + 1) * 0.34 * 10 / n, i * 1.3 / n, (i + 1) * 1.3 / n, i % 2 ? PAVE : 0xbfb9ab, PAVE);
  body(-1.9, 1.7, 1.3, 1.32, PAVE, PALE); const m = a.lite ? 4 : 8; for (let i = 0; i < m; i++) body(1.7 + i * 2.4 / m, 1.7 + (i + 1) * 2.4 / m, 1.32 + i * 1.18 / m, 1.32 + (i + 1) * 1.18 / m, PAVE, PAVE); body(4.1, 5.32, 2.5, 2.52, PAVE, PALE);
  a.quad(WHITE, [5.3, 0, zS], [5.3, 0, zN(5.3)], [5.3, 2.52, zN(5.3)], [5.3, 2.52, zS]);
  if (a.lite) return;
  for (let i = 0; i < 5; i++) { const x = -5.0 + i * 0.68, y = (i * 2 + 1) * 0.13; a.box(SEAT, 0.3, 0.13, 1.5, x + 0.1, y + 0.02, 0.35).box(SEAT, 0.3, 0.13, 0.9, x + 0.1, y + 0.02, -0.3 + (i % 2) * 0.1 - 0.62 * (i < 3 ? 1 : 0)); }
  a.box(SEAT, 0.7, 0.14, 0.2, -0.9, 1.32, 0.4).box(SEAT, 0.2, 0.14, 0.7, 0.4, 1.32, 1.2); a.rail(RAIL, [[-1.6, zN(-1.6) + 0.1], [1.7, zN(1.7) + 0.1]], 1.32, 0.3, 0.5, 0.012).rail(RAIL, [[4.2, zN(4.2) + 0.1], [5.3, zN(5.3) + 0.1]], 2.52, 0.3, 0.5, 0.012);
  a.disc(0x8a5f48, 0.5, 0.6, 1.335, 0.7, 0, 16, -PI / 2).disc(0xd8c8a8, 0.3, 0.6, 1.34, 0.7, 0, 14, -PI / 2); // (a ring of welcome in the paving)
  bed(a, [[-1.8, 1.5], [4.0, 1.5], [4.0, 1.98], [-1.8, 1.98]], 1.32, 0.16); a.at(0, 0, 0, 0, () => { for (const [x, y] of [[-3.6, 0.82], [-2.2, 1.32]]) a.limb(RAIL, [x, y, 1.9], [x, y + 0.34, 1.9], 0.012, 0.012, 4); });
}
function overBridge(a) { // (local x -4.0 .. 4.0 over the road, z -2.2 .. 2.2; narrow in the middle, planted along both edges, white and rounded below)
  const w = (t) => 1.55 + 0.75 * Math.abs(t * 2 - 1) ** 2, Y = (t) => 1.98 + 0.22 * sin(t * PI), n = a.lite ? 4 : 10, X = (t) => (t - 0.5) * 8.1;
  for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, x0 = X(t), x1 = X(u), p = w(t), q = w(u); a.quad(PALE, [x0, TOP, p], [x1, TOP, q], [x1, TOP, -q], [x0, TOP, -p]); a.quad(WHITE, [x0, Y(t), -p * 0.72], [x1, Y(u), -q * 0.72], [x1, Y(u), q * 0.72], [x0, Y(t), p * 0.72]);
    for (const s of [-1, 1]) { const A = [x0, Y(t), s * p * 0.72], B = [x1, Y(u), s * q * 0.72], C = [x1, TOP + 0.16, s * q], D = [x0, TOP + 0.16, s * p]; a.both(WHITE, ...(s > 0 ? [A, B, C, D] : [B, A, D, C])); const e = 0.4; bed(a, s > 0 ? [[x0, p - e], [x1, q - e], [x1, q - 0.03], [x0, p - 0.03]] : [[x0, -p + 0.03], [x1, -q + 0.03], [x1, -q + e], [x0, -p + e]], TOP, 0.15, PALE, 0.36); } }
  for (const x of [-3.7, 3.7]) for (const z of [-1.1, 1.1]) a.lathe(WHITE, [[0.12, 0], [0.13, 1.2], [0.3, 2.04]], 8, x, 0, z);
  a.quad(WHITE, [-4.05, 2, -1.6], [-4.05, 2, 1.6], [-4.05, TOP, 2.2], [-4.05, TOP, -2.2]).quad(WHITE, [4.05, 2, 1.6], [4.05, 2, -1.6], [4.05, TOP, -2.2], [4.05, TOP, 2.2]);
  if (!a.lite) for (const s of [-1, 1]) a.rail(RAIL, Array.from({ length: 7 }, (_, i) => [X(i / 6), s * (w(i / 6) - 0.44)]), TOP, 0.28, 0.6, 0.01);
}
function overCafe(a) { // (local x -.72 .. .72, z -7 .. 7: the terrace along the Market's garage, a glass cafe under a curved roof, the children's bluff at its north end)
  a.box(WHITE, 1.44, 0.3, 14, 0, TOP - 0.3, 0, 0, PALE); for (let i = 0; i < 6; i++) a.lathe(WHITE, [[0.1, 0], [0.11, 1.5], [0.22, TOP - 0.3]], 7, 0.3, 0, -6.2 + i * 2.45);
  a.wall(CEDAR, 14, TOP - 0.3, 0.7, 0, 0, -PI / 2);
  a.at(0.12, TOP, 1.3, 0, () => { const W = 1.05, D = 5.2; a.pane('shop', D, 0.6, -W / 2, 0, 0, -PI / 2).pane('shop', W, 0.6, 0, 0, D / 2, 0).pane('shop', W, 0.6, 0, 0, -D / 2, PI).wall(WHITE, D, 0.6, W / 2, 0, 0, PI / 2); const N = a.lite ? 4 : 9; for (let i = 0; i < N; i++) { const t = i / N, u = (i + 1) / N, Y = (q) => 0.62 + 0.2 * sin(q * PI), Z = (q) => (q - 0.5) * (D + 0.8); a.both(WHITE, [-W / 2 - 0.3, Y(t) + 0.08, Z(t)], [W / 2 + 0.05, Y(t), Z(t)], [W / 2 + 0.05, Y(u), Z(u)], [-W / 2 - 0.3, Y(u) + 0.08, Z(u)]); } });
  if (a.lite) return; a.rail(RAIL, [[-0.68, -6.9], [-0.68, -1.6]], TOP, 0.3, 0.6, 0.012).rail(RAIL, [[-0.68, 2.9], [-0.68, 6.9], [0.68, 6.9]], TOP, 0.3, 0.6, 0.012);
  a.surf(0xe2622a, (s, t) => { const x = -0.62 + s * 1.2, z = -6.6 + t * 2.6; return [x, TOP + 0.02 + 0.62 * Math.max(0, sin(s * PI * 0.9 + 0.25)) * sin(t * PI) ** 0.8, z]; }, 7, 9);
  a.bar(SHINY + 0xc8d0d4, [0.12, TOP + 0.62, -5.4], [-0.62, TOP + 0.08, -5.1], 0.2, 0.03); for (const s of [-1, 1]) a.bar(STEEL, [0.12, TOP + 0.68, -5.4 + s * 0.11], [-0.62, TOP + 0.14, -5.1 + s * 0.11], 0.02, 0.05);
  bed(a, [[0.1, -4.0], [0.66, -4.0], [0.66, -1.6], [0.1, -1.6]], TOP, 0.16); bed(a, [[0.2, 4.2], [0.66, 4.2], [0.66, 6.7], [0.2, 6.7]], TOP, 0.16); sapling(a, 0.4, -2.8, TOP + 0.14, 1.1); sapling(a, 0.4, 5.6, TOP + 0.14, 1.2, 'bushL');
  for (const z of [4.6, 5.9]) a.at(-0.3, TOP, z, z, () => F.table(a, 0xd9d2c0)); for (const [z, r] of [[-3.3, 0], [-2.2, 0]]) a.box(SEAT, 0.2, 0.14, 0.8, -0.35, TOP, z, r);
}
const overStairs = (a) => { a.at(0, 0, 0, 0, () => { const n = a.lite ? 6 : 14; for (let i = 0; i < n; i++) a.box(PAVE, 0.95, TOP / n + 0.02, 2.9 / n, 0, TOP * (1 - (i + 1) / n), -1.45 + (i + 0.5) * 2.9 / n, 0); for (const s of [-1, 1]) a.both(WHITE, [s * 0.5, TOP - 0.3, -1.45], [s * 0.5, 0, 1.2], [s * 0.5, 0.3, 1.45], [s * 0.5, TOP + 0.1, -1.45]); }); };

// ---- Pier 58: the jellyfish, the cubes ----
const DK = 0.84;
function jellyfish(a) { // (a climbing tower 25 ft high: the bell on four legs, tentacles of net down to the blue, a slide)
  a.at(0, DK, 0, 0, () => {
    const c = 0xd9572e, c2 = 0xf0a03a, h = 1.3; for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; a.pipe(c2, [[cos(q) * 0.62, 0, sin(q) * 0.62], [cos(q + 0.2) * 0.44, 0.55, sin(q + 0.2) * 0.44], [cos(q) * 0.5, h, sin(q) * 0.5]], 0.034, 6); }
    a.lathe(c, [[0.62, h - 0.12], [0.72, h - 0.02], [0.68, h + 0.2], [0.5, h + 0.42], [0.22, h + 0.56], [0.001, h + 0.6]], 14).lathe(0x9c2f3c, [[0.001, h + 0.3], [0.4, h + 0.2], [0.62, h - 0.1]], 12); for (let i = 0; i < 10; i++) { const q = i / 10 * TAU; a.limb(c2, [cos(q) * 0.7, h, sin(q) * 0.7], [cos(q) * 0.3, h + 0.53, sin(q) * 0.3], 0.02, 0.012, 4); }
    a.cap(0xc9a26a, ringOf(0.5, 10), h * 0.52).cap(0x8f6f48, ringOf(0.5, 10), h * 0.52 - 0.03, [], true); if (a.lite) return;
    for (let i = 0; i < 9; i++) { const q = i / 9 * TAU + 0.2, X = cos(q), Z = sin(q), P = (t, k) => [X * (0.62 + 0.75 * t * t) - Z * k * (0.07 + 0.1 * t), h * (1 - t) * (1 - 0.3 * t), Z * (0.62 + 0.75 * t * t) + X * k * (0.07 + 0.1 * t)]; for (const k of [-1, 1]) a.pipe(0x2f4f7a, [P(0, k), P(0.35, k), P(0.7, k), P(1, k)], 0.012, 3); for (let j = 1; j < 7; j++) a.limb(0x5f86b0, P(j / 7, -1), P(j / 7, 1), 0.007, 0.007, 3); }
    a.surf(SHINY + 0xc9d2d6, (s, t) => { const q = (s - 0.5) * 2.6, g = t * 1.9; return [0.4 + g * 0.72 + sin(q) * 0.0, h * 0.54 * (1 - t) ** 1.3 + 0.07 - cos(q) * 0.09 + 0.09, 0.42 + sin(g * 1.4) * 0.3 + sin(q) * 0.14]; }, 6, 10, 1, 1, true).surf(METAL + 0x8f999e, (s, t) => { const q = (0.5 - s) * 2.6, g = t * 1.9; return [0.4 + g * 0.72, h * 0.54 * (1 - t) ** 1.3 + 0.06 - cos(q) * 0.09 + 0.09, 0.42 + sin(g * 1.4) * 0.3 + sin(q) * 0.14]; }, 6, 10);
  });
}
function kelp(a) { a.at(0, DK, 0, 0, () => { for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.2 + 0.1 * hash(i), z = (hash(i, 2) - 0.5) * 0.5, h = 0.7 + 0.5 * hash(3, i); a.pipe(0x5f7a3a, [[x, 0, z], [x + 0.06, h * 0.5, z + 0.04], [x - 0.05, h, z]], 0.022, 5); for (let j = 1; j < 4; j++) a.both(0x86a04a, [x, h * j / 4, z], [x + 0.2 * (j % 2 ? 1 : -1), h * j / 4 + 0.1, z + 0.05], [x + 0.22 * (j % 2 ? 1 : -1), h * j / 4 + 0.16, z + 0.05], [x, h * j / 4 + 0.06, z]); } a.at(0.9, 0, 0.3, 0.6, () => { a.heap(0xd8562c, 0, 0.1, 0, 0.26, 0.2, 9, [[0.7, 0], [1, 0.4], [0.7, 0.85], [0, 1]], () => 1, 1.2, 0.8); for (const s of [-1, 1]) { a.pipe(0xd8562c, [[s * 0.24, 0.16, 0.08], [s * 0.4, 0.2, 0.22], [s * 0.3, 0.2, 0.36]], 0.04, 5).ball(0xc8482a, 0.08, s * 0.28, 0.2, 0.38, 6); for (let j = 0; j < 3; j++) a.pipe(0xd8562c, [[s * 0.22, 0.16, -0.08 + j * 0.06], [s * 0.4, 0.2, -0.16 + j * 0.1], [s * 0.46, 0, -0.18 + j * 0.12]], 0.018, 4); } }); }); }
function cubes(a) { // (the Waterfront Fountain of 1974: open cubes of bronze, stacked askew, water falling from their mouths)
  const B = METAL + 0x6a5638, D = METAL + 0x453a28; a.rim('gran', rect(1.9, 1.5), DK, 0.12, 0.1).quad(SHINY + 0x2a4f58, [-0.86, DK + 0.08, 0.66], [0.86, DK + 0.08, 0.66], [0.86, DK + 0.08, -0.66], [-0.86, DK + 0.08, -0.66]);
  const C = [[-0.42, 0, 0, 0.44, 0.1], [0.12, 0, 0.18, 0.4, -0.2], [0.46, 0.06, -0.2, 0.36, 0.3], [-0.26, 0.42, 0.05, 0.4, -0.15], [0.26, 0.42, -0.02, 0.38, 0.2], [-0.05, 0.8, 0.04, 0.36, 0.05], [0.5, 0.42, 0.26, 0.24, 0.5], [-0.62, 0.4, -0.2, 0.26, 0.4]];
  for (const [x, y, z, s, r] of C) a.at(x, DK + 0.06 + y, z, r, () => { const t = s * 0.18; for (const [X, Z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) a.box(B, t, s, t, X * (s - t) / 2, 0, Z * (s - t) / 2); for (const Y of [0, s - t]) for (const q of [-1, 1]) a.box(B, s, t, t, 0, Y, q * (s - t) / 2).box(B, t, t, s, q * (s - t) / 2, Y, 0); a.box(D, s * 0.55, s * 0.55, s * 0.55, 0, s * 0.2, 0); });
}
const cubeWater = (b, c) => { const J = []; for (const [x, z, h] of [[-0.42, 0.24, 0.5], [0.1, 0.42, 0.44], [0.5, -0.05, 0.42], [-0.05, 0.26, 0.9], [-0.28, -0.24, 0.8]]) J.push({ x: b.x + x, y: DK + h, z: b.z + z, dx: x * 0.4, dz: z * 0.9, h: 0.06, r: 0.05, drop: -h + 0.1 }); c.waters.add({ x: b.x, z: b.z, jets: J, on: () => !b.destroyed }); };
function float62(a) { // (the public float south of Pier 62, its guide piles and the bridge down to it)
  a.box(0xb9b4a6, 17.6, 0.3, 1.0, 0, 0.1, 0, 0, 0x9d8a6c); for (let i = 0; i < 9; i++) a.box(METAL + 0x5b6368, 0.14, 0.05, 0.05, -8 + i * 2, 0.4, -0.44).box(METAL + 0x5b6368, 0.14, 0.05, 0.05, -8 + i * 2, 0.4, 0.44); for (const x of [-7.6, -2.6, 2.4, 7.4]) a.cyl(METAL + 0x4a5054, 0.11, 0.11, 1.5, 8, x, 0, 0.62).cap(0xe8e4da, ringOf(0.115, 8, x, 0.62), 1.505);
  a.bar(METAL + 0xaab2b6, [2.0, DK + 0.02, -0.72], [7.0, 0.44, -0.1], 0.4, 0.05); for (const s of [-0.2, 0.2]) a.bar(METAL + 0xaab2b6, [2.0, DK + 0.3, -0.72 + s], [7.0, 0.72, -0.1 + s], 0.02, 0.02); a.box(0xf0ece0, 0.5, 0.3, 0.3, -5.2, 0.4, 0.2).box(0xc83a2a, 0.12, 0.26, 0.12, 0.6, 0.4, 0.3);
}
const truck = (c) => (a) => a.at(0, DK, 0, 0, () => { for (const x of [-0.34, 0.36]) for (const z of [-0.2, 0.2]) a.at(x, 0.09, z, z > 0 ? 0 : PI, () => a.disc(0x1c1d1f, 0.09, 0, 0, 0.03, 0, 9)); a.box(c, 0.95, 0.5, 0.42, -0.08, 0.09, 0, 0, 0xe8e6df).box(c, 0.24, 0.3, 0.4, 0.5, 0.09, 0).pane('shop', 0.3, 0.14, 0.63, 0.24, 0, PI / 2).box(0x2a2c2e, 0.56, 0.2, 0.02, -0.12, 0.3, 0.215).bar(0xd23a2a, [-0.12, 0.6, 0.22], [-0.12, 0.52, 0.4], 0.62, 0.02).box(0xdedacf, 0.56, 0.02, 0.1, -0.12, 0.28, 0.26); });

export const WATERFRONT_WORKS = [
  OV('overlook_walk', 'Overlook Walk', [-2.4, -8.9, 10.6, 4.1], 2.6, salishSteps, { map: true, hp: 120, tint: 0xe6e2d6, high: false }),
  OV('overlook_bridge', 'Overlook Walk', [6.95, -7.6, 8.1, 4.6], 2.8, overBridge, { is: 'overlook_walk', bridge: true, high: true, hp: 90, tint: 0xf1efe8 }),
  OV('overlook_cafe', 'Overlook Walk', [10.86, -9.3, 1.44, 14], 3.3, overCafe, { is: 'overlook_walk', bridge: true, high: true, hp: 80, tint: 0xf1efe8 }), OV('overlook_stairs', null, [10.95, -0.8, 1.05, 2.95], 2.5, overStairs, { is: 'overlook_walk', minor: true, bridge: true, hp: 40 }),
  row('pier58_jellyfish', 'Pier 58 Playground', 9.7, 34.4, 1.7, 1.7, DK + 1.95, jellyfish, { tint: 0xd9572e, metal: true, hp: 50, wet: true, pull: { label: 'Jellyfish tower', power: 1.2 } }), row('pier58_kelp', null, 11.9, 36.0, 1.9, 0.9, DK + 1.1, kelp, { tint: 0x5f7a3a, wet: true, rot: -0.9 }),
  row('waterfront_fountain', 'Waterfront Fountain', 19.4, 46.6, 1.9, 1.5, DK + 1.25, cubes, { tint: 0x6a5638, metal: true, hp: 60, wet: true, run: cubeWater, pull: { label: 'Waterfront Fountain', power: 1.3 } }),
  row('pier62_float', null, -33.1, 3.35, 17.8, 1.6, 1.5, float62, { instead: ['pier_62'], wet: true, rot: -0.02 }), row('pier62_truck_1', null, -40.6, -2.8, 1.3, 0.6, DK + 0.65, truck(0x3f8f8a), { wet: true, metal: true }), row('pier62_truck_2', null, -38.2, -2.8, 1.3, 0.6, DK + 0.65, truck(0xd9a03a), { wet: true, metal: true }),
];

// ---- the Olympic Sculpture Park: one path in a Z over the avenue and the railway ----
/** A stretch of it from a to b ([x, y, z] of the path's top), w wide. solid: a bank between leaning slabs of concrete; else a deck on beams with a fence of steel mesh. */
const stretch = (id, a, b, w, solid, o = {}) => {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), r = Math.atan2(-dz, dx), h = Math.max(a[1], b[1]);
  return row(id, 'Olympic Sculpture Park', (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, l, w, h + (solid ? 0.1 : 0.35), (s) => {
    const Y = (t) => a[1] + (b[1] - a[1]) * t, X = (t) => (t - 0.5) * l, n = s.lite ? 1 : 4, W = w / 2;
    for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n; s.quad('gravel', [X(t), Y(t), W * 0.55], [X(u), Y(u), W * 0.55], [X(u), Y(u), -W * 0.3], [X(t), Y(t), -W * 0.3]).quad(0x7f9a4c, [X(t), Y(t), W], [X(u), Y(u), W], [X(u), Y(u), W * 0.55], [X(t), Y(t), W * 0.55]).quad(0x7f9a4c, [X(t), Y(t), -W * 0.3], [X(u), Y(u), -W * 0.3], [X(u), Y(u), -W], [X(t), Y(t), -W]); }
    if (solid) { // (slabs that overlap like scales, each leaning out at the top)
      const m = Math.max(2, Math.round(l / 1.5)); for (const g of [-1, 1]) for (let i = 0; i < m; i++) { const t = i / m, u = Math.min(1, (i + 1.12) / m), k = i % 2 ? 0.05 : 0, z0 = g * (W - 0.1 + k), z1 = g * (W + 0.1 + k), P = [[X(t), 0, z0], [X(u), 0, z0], [X(u), Y(u) + 0.12, z1], [X(t), Y(t) + 0.12, z1]]; s.both(i % 2 ? 0xc6c1b5 : 0xb7b2a6, ...(g > 0 ? P : [P[1], P[0], P[3], P[2]])); s.quad(0xd2cdc2, [X(t), Y(t) + 0.12, g > 0 ? z1 : z1], [X(u), Y(u) + 0.12, z1], [X(u), Y(u) + 0.12, z1 - g * 0.09 * g * g], [X(t), Y(t) + 0.12, z1 - 0.09]); }
      s.quad(0xb7b2a6, [X(0), 0, -W], [X(0), 0, W], [X(0), Y(0), W], [X(0), Y(0), -W]).quad(0xb7b2a6, [X(1), 0, W], [X(1), 0, -W], [X(1), Y(1), -W], [X(1), Y(1), W]);
    } else {
      const g = 0.32; s.both(0xc6c1b5, [X(0), Y(0) - g, W], [X(1), Y(1) - g, W], [X(1), Y(1) + 0.04, W + 0.06], [X(0), Y(0) + 0.04, W + 0.06]).both(0xc6c1b5, [X(1), Y(1) - g, -W], [X(0), Y(0) - g, -W], [X(0), Y(0) + 0.04, -W - 0.06], [X(1), Y(1) + 0.04, -W - 0.06]).quad(0x8f8b82, [X(0), Y(0) - g, -W], [X(1), Y(1) - g, -W], [X(1), Y(1) - g, W], [X(0), Y(0) - g, W]);
      for (const t of o.legs || []) for (const z of [-W * 0.6, W * 0.6]) s.limb(0xa9a498, [X(t), 0, z], [X(t), Y(t) - g, z], 0.1, 0.1, 7);
      if (!s.lite) for (const z of [-W, W]) { const k = Math.round(l / 0.8); for (let i = 0; i <= k; i++) { const t = i / k; s.limb(STEEL, [X(t), Y(t), z], [X(t), Y(t) + 0.34, z * 1.05], 0.012, 0.012, 4); } for (const y of [0.12, 0.23, 0.34]) s.bar(STEEL, [X(0), Y(0) + y, z], [X(1), Y(1) + y, z], 0.014, 0.014); }
      if (o.glass && !s.lite) for (let i = 0; i < 14; i++) { const t = 0.12 + i * 0.054, u = t + 0.05, c = [0x3f7fc0, 0x5fa8d8, 0xe08a4a, 0xe8c05a, 0x8f6ac0, 0xd8607a, 0x6fc0a8][i % 7]; s.both(SHINY + c, [X(t), Y(t) + 0.02, W + 0.02], [X(u), Y(u) + 0.02, W + 0.02], [X(u), Y(u) + 0.62, W + 0.05], [X(t), Y(t) + 0.62, W + 0.05]); }
    }
  }, { rot: r, tint: 0xc6c1b5, hp: Math.round(26 + l * 1.6), is: 'olympic_sculpture_park', ...(solid ? {} : { bridge: true, high: true }), ...o });
};
export const SCULPTURE_WORKS = [
  stretch('sp_ramp_east', [-185.6, 0.12, -178.9], [-195.4, 2.2, -184.1], 2.0, true), stretch('sp_bridge_elliott', [-195.4, 2.2, -184.1], [-211.2, 2.2, -185.1], 2.2, false, { legs: [0.03, 0.97], hp: 60 }),
  stretch('sp_bank_1', [-211.4, 2.2, -185.0], [-205.5, 2.05, -175.6], 2.2, true), stretch('sp_bank_2', [-205.5, 2.05, -175.6], [-199.6, 1.9, -166.2], 2.2, true),
  stretch('sp_bridge_rail', [-199.6, 1.9, -166.2], [-195.6, 1.9, -156.4], 2.0, false, { legs: [0.02, 0.98], glass: true, hp: 55 }), stretch('sp_ramp_shore', [-195.6, 1.9, -156.4], [-192.6, 0.1, -148.9], 2.0, true),
];

// ---- a freight train waiting on the line below ----
const car = (k) => (a) => { const D = 0x2a2c2e; for (const x of [-1.2, 1.2]) { a.box(D, 0.5, 0.12, 0.34, x, 0.1, 0); for (const z of [-0.144, 0.144]) for (const q of [-0.14, 0.14]) a.at(x + q, 0.16, z, z > 0 ? 0 : PI, () => a.disc(0x4a4c4e, 0.085, 0, 0, 0.04, 0, 8)); }
  if (k === 0) { a.box(0x2f5f4a, 3.5, 0.14, 0.56, 0, 0.2, 0).box(0xd98a2e, 2.3, 0.56, 0.4, -0.35, 0.34, 0, 0, 0x3a3c3e).box(0x2f5f4a, 2.3, 0.14, 0.405, -0.35, 0.44, 0).box(0xd98a2e, 0.62, 0.68, 0.54, 1.12, 0.34, 0, 0, 0x3a3c3e).box(0xd98a2e, 0.3, 0.4, 0.4, 1.56, 0.34, 0).pane('shop', 0.44, 0.18, 1.435, 0.8, 0, PI / 2).pane('shop', 0.4, 0.18, 1.12, 0.78, 0.275, 0).pane('shop', 0.4, 0.18, 1.12, 0.78, -0.275, PI).cap(GLOW + 0xfff2cc, ringOf(0.04, 6, 1.5, 0), 0.746); a.rail(METAL + 0xc8ccce, [[-1.7, 0.26], [1.7, 0.26]], 0.34, 0.16, 0.5, 0.008); return; }
  a.box(D, 3.2, 0.1, 0.5, 0, 0.18, 0); const c = [0x8a3a2a, 0x2f5f8f, 0xb8b4a8, 0x3f6a4a, 0xc0762e, 0x7a7f84][(k * 7) % 6], c2 = [0x3f6a8a, 0xa8432e, 0x6a6f74, 0xc9a23a][(k * 5) % 4]; if (k % 4 === 3) { a.surf(0x3a3c3e, (s, t) => { const q = s * TAU; return [(t - 0.5) * 3.0, 0.62 + cos(q) * 0.3, sin(q) * 0.3]; }, 10, 1).disc(0x3a3c3e, 0.3, 1.5, 0.62, 0, PI / 2, 10).disc(0x3a3c3e, 0.3, -1.5, 0.62, 0, -PI / 2, 10).cyl(0x3a3c3e, 0.1, 0.1, 0.1, 7, 0, 0.9, 0); return; }
  a.box(c, 2.6, 0.55, 0.5, 0, 0.26, 0); if (k % 2) a.box(c2, 2.7, 0.55, 0.5, 0, 0.82, 0); if (!a.lite) for (let i = 0; i < 12; i++) for (const z of [-0.252, 0.252]) a.box(0x000000 + ((c >> 1) & 0x7f7f7f), 0.04, 0.5, 0.008, -1.2 + i * 0.218, 0.28, z); };
export const FREIGHT = Array.from({ length: 11 }, (_, k) => { // (its nose just north of the footbridge; along the middle track)
  const P = [[-199.4, -162.45], [-217.7, -181.4], [-228.2, -192.8], [-253.6, -221.4], [-296, -268.8]]; let s = 5.2 + k * 3.62, i = 0; for (; i < 3; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if (s < l) break; s -= l; } const [p, q] = [P[i], P[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l;
  return row('freight_' + k, null, p[0] + dx * s, p[1] + dz * s, 3.5, 0.6, k % 2 && k % 4 !== 3 ? 1.4 : 1.05, car(k), { rot: Math.atan2(dz, -dx), metal: true, soft: true, hp: 40, tint: 0x6a5a4e });
});

// ---- Lake Union Park: the footbridge over the cove, the line of jets ----
const lakeBridge = (a) => { const Y = (x) => 0.55 + 0.5 * (1 - (x / 5.6) ** 2), n = a.lite ? 4 : 10; for (let i = 0; i < n; i++) { const x0 = -5.6 + i * 11.2 / n, x1 = x0 + 11.2 / n; for (const [y, c] of [[0, 'deck']]) a.quad(c, [x0, Y(x0) + y, 0.45], [x1, Y(x1) + y, 0.45], [x1, Y(x1) + y, -0.45], [x0, Y(x0) + y, -0.45]); for (const s of [-1, 1]) { a.both(CORTEN, [x0, Y(x0) - 0.22, s * 0.47], [x1, Y(x1) - 0.22, s * 0.47], [x1, Y(x1) + 0.03, s * 0.47], [x0, Y(x0) + 0.03, s * 0.47]); if (!a.lite) { a.limb(STEEL, [x0, Y(x0), s * 0.46], [x0, Y(x0) + 0.3, s * 0.48], 0.01, 0.01, 4); for (const h of [0.15, 0.3]) a.bar(STEEL, [x0, Y(x0) + h, s * 0.47], [x1, Y(x1) + h, s * 0.47], 0.014, 0.014); } } a.quad(0x5a4a3c, [x0, Y(x0) - 0.22, -0.45], [x1, Y(x1) - 0.22, -0.45], [x1, Y(x1) - 0.22, 0.45], [x0, Y(x0) - 0.22, 0.45]); } for (const x of [-3.4, 0, 3.4]) for (const s of [-0.34, 0.34]) a.cyl(METAL + 0x4a5054, 0.07, 0.07, Y(x) - 0.2, 7, x, 0, s); for (const s of [-1, 1]) a.bar(PAVE, [s * 5.6, 0.55, 0], [s * 6.5, 0.05, 0], 0.9, 0.1); };
const jetLine = (n, l) => (a) => { a.box(0x8d8a82, l, 0.09, 0.3, 0, 0.03, 0, 0, 0x6f6c66); for (let i = 0; i < n; i++) a.cyl(METAL + 0xb4babd, 0.03, 0.035, 0.03, 6, (i / (n - 1) - 0.5) * (l - 0.4), 0.12, 0); };
export const LAKE_WORKS = [
  row('lake_union_footbridge', 'Lake Union Park footbridge', 61.9, -413.5, 13, 1, 1.4, lakeBridge, { wet: true, bridge: true, high: true, hp: 45, tint: CORTEN }),
  row('lake_union_jets', null, 80.7, -407.6, 9.6, 0.3, 0.16, jetLine(24, 9.6), { rot: PI / 2, run: (b, c) => { const J = []; for (let i = 0; i < 24; i++) J.push({ x: b.x, y: 0.12, z: b.z + (i / 23 - 0.5) * 9.2, dx: 0, dz: 0, h: 1.15, r: 0.05 }); c.waters.add({ x: b.x, z: b.z, jets: J, play: (t, i) => 0.15 + 0.85 * Math.max(0, sin(t * 1.1 - i * 0.42)), on: () => !b.destroyed }); } }),
  row('mill_wheel', null, 81.8, -426.2, 0.6, 0.6, 0.4, (a) => a.cyl('gran', 0.28, 0.28, 0.2, 14, 0, 0.03, 0).cyl(0x3a3c3e, 0.05, 0.05, 0.1, 6, 0, 0.23, 0)), row('park_bell', null, 81.8, -422.5, 0.5, 0.5, 0.8, (a) => { for (const x of [-0.18, 0.18]) a.box('gran', 0.08, 0.6, 0.12, x, 0, 0); a.box('gran', 0.44, 0.08, 0.14, 0, 0.6, 0).lathe(METAL + 0x8a6a3a, [[0.13, 0.28], [0.12, 0.34], [0.08, 0.46], [0.03, 0.56]], 9); }, { metal: true }),
];
