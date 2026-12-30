// The signs by which Seattle's streets are known, each on the wall it hangs from and down when that goes: the cinema's and the clubs'
// marquees, hotels' names, the pink elephant of the car wash, a drive-in's, a television station's dishes; the entrances of the light
// rail's stations on the walks above it; food trucks and tents where they stand.
// Places from OpenStreetMap contributors, ODbL 1.0. Units: .2 u a metre (what people use is larger: scale.js). +X east, -Z north.
import { Beds, METAL, GLOW, SHINY } from './seattleParkKit.js';

const PI = Math.PI, BLACK = 0x1c1e20;
// ---- on a wall (facing +z, the wall at z 0, y 0 the ground; h: that wall's height) ----
/** Letters out from the front, one under the other. */
const blade = (word, c, board, y = 1.3, s0 = 0.2, glow = true) => (a, h) => { const s = Math.max(0.12, Math.min(s0, (h - 0.7) / word.length / 1.12)), l = word.length * s * 1.12, y0 = Math.min(y, Math.max(1.1, h - l - 0.1)); a.box(board, 0.07, l + 0.14, s * 1.6, 0, y0, s * 1.05).box(METAL + 0x4a5054, 0.03, 0.03, 0.2, 0, y0 + 0.1, 0.05).box(METAL + 0x4a5054, 0.03, 0.03, 0.2, 0, y0 + l, 0.05); for (const e of [-1, 1]) for (let i = 0; i < word.length; i++) if (word[i] !== ' ') a.text(word[i], s, e * 0.037, y0 + l - (i + 1) * s * 1.12 + 0.08, s * 1.05, e * PI / 2, (glow ? GLOW : 0) + c, { deep: 0.006, bold: 0.03 }); };
/** Letters along the front. */
const letters = (word, c, y, s, o = {}) => (a, h) => { const Y = Math.min(y, h - s - 0.06); if (o.board != null) a.box(o.board, word.length * s * 0.74 + 0.14, s + 0.12, 0.05, 0, Y - 0.06, 0.03); a.text(word, s, 0, Y, 0.065, 0, (o.glow ? GLOW : 0) + c, { deep: 0.015, bold: o.bold ?? 0.05 }); };
/** A cinema's canopy with its lit boards, the name above it. */
const marquee = (word, lines, c, w = 2.2, over = null) => (a, h) => {
  a.box(c, w, 0.09, 0.95, 0, 1.12, 0.5).box(c, w, 0.09, 0.95, 0, 1.6, 0.5).box(0xf4f0e2, w - 0.04, 0.4, 0.9, 0, 1.2, 0.5); for (let i = 0; i < 9; i++) a.box(GLOW + 0xffe6a0, 0.035, 0.012, 0.6, (i / 8 - 0.5) * (w - 0.3), 1.108, 0.52);
  lines.forEach((t, i) => { a.text(t, 0.13, 0, 1.4 - i * 0.17, 0.965, 0, 0xa02018, { deep: 0.004, bold: 0.035 }); for (const e of [-1, 1]) a.text(t.slice(0, 9), 0.1, e * (w / 2 - 0.012), 1.4 - i * 0.17, 0.5, e * PI / 2, BLACK, { deep: 0.004, bold: 0.03 }); });
  if (over) blade(word, over, c, 1.75, 0.24)(a, 9); else a.text(word, 0.24, 0, 1.74, 0.9, 0, GLOW + 0xff5a3c, { deep: 0.03, bold: 0.05 });
};
const canopyShop = (word, c, board) => (a) => { a.box(board, 2.3, 0.95, 0.06, 0, 0, 0.03).box(0xd8b878, 2.3, 0.03, 0.09, 0, 0.92, 0.04); for (const x of [-0.72, 0.72]) a.box(SHINY + 0x3a4a50, 0.62, 0.56, 0.02, x, 0.2, 0.065); a.box(SHINY + 0x2a3438, 0.34, 0.7, 0.02, 0, 0.04, 0.065).text(word, 0.095, 0, 0.81, 0.075, 0, 0xf4ead0, { deep: 0.006, bold: 0.028, wide: 0.05 }); };

// [x, z of the house or its door, what hangs there]
const WALL = [
  [-219.2, -334.2, marquee('UPTOWN', ['SIFF CINEMA', 'NOW SHOWING'], 0x1f4a6a, 2.4, 0xff6a4a)], [45.5, -0.3, marquee('SHOWBOX', ['AT THE MARKET', 'LIVE TONIGHT'], 0x7a1c22, 2.4)], [-53.9, -133.6, letters('GLASSBLOWING STUDIO', 0xf0c84a, 1.25, 0.17, { board: 0x22262a })],
  [-236, -385.4, letters('ON THE BOARDS', 0xf4f0e6, 1.5, 0.26, { board: 0x7a2420 })], [-208, -367.6, blade('MARQUEEN HOTEL', 0xf6e6b4, 0x5a1f1c, 1.2, 0.17)], [36.7, -110, blade('HOTEL ANDRA', 0xf4ead0, 0x2a2624, 1.4, 0.19)], [256.3, 213.4, blade('BUSH HOTEL', 0xffd27a, 0x7a1c18, 1.3, 0.2)],
  [248.0, 190.7, blade('PANAMA HOTEL', 0xf0dca0, 0x2f4a3a, 1.2, 0.17)], [257.8, 167.1, letters('NIPPON KAN THEATRE', 0xf0e6d0, 1.35, 0.15, { board: 0x3a2a22 })], [132.5, 351.2, letters('SILVER CLOUD HOTEL', 0xf4f6f8, 3.2, 0.3)], [116.2, 366.7, letters('HATBACK BAR & GRILLE', 0xf6d070, 1.25, 0.17, { board: 0x1f2f45 })],
  [65.0, -218.3, letters('WHOLE FOODS MARKET', 0x1f6a45, 1.7, 0.26)], [-121.8, -201.6, letters('KIRO', 0xf2f4f6, 3, 0.55, { bold: 0.09 })], [42.2, -140.4, blade('JAZZ ALLEY', 0x7ad0ff, 0x1c2430, 1.2, 0.19)], [72.4, -3.2, letters('THE TRIPLE DOOR', 0xff9a5a, 1.25, 0.18, { board: 0x241c1c, glow: true })],
  [-1.2, -33.5, canopyShop('STARBUCKS COFFEE TEA SPICES', 0xf4ead0, 0x4a2f20)],
];
// ---- on their own feet ----
const POLE = [
  [-208.8, -332.8, (a) => { a.limb(METAL + 0x5b6368, [0, 0, 0], [0, 1.5, 0], 0.05, 0.05, 6).box(0xe06a1f, 1.5, 0.55, 0.14, 0, 1.45, 0).box(0xf4f0e2, 1.1, 0.2, 0.12, 0, 1.2, 0); for (const e of [0, PI]) a.at(0, 0, 0, e, () => a.text("DICK'S", 0.36, 0, 1.55, 0.075, 0, GLOW + 0xfff2dc, { deep: 0.01, bold: 0.06 }).text('DRIVE-IN', 0.15, 0, 1.23, 0.065, 0, 0xb03018, { deep: 0.006, bold: 0.04 })); }],
  // (the car wash's pink elephant, 1956; since 2022 at Seventh and Blanchard)
  [36.7, -183.9, (a) => { const P = GLOW + 0xf06aa8, k = 0xd8508c; a.limb(METAL + 0x5b6368, [0, 0, 0], [0, 1.1, 0], 0.05, 0.05, 6).box(0x7a2f8a, 1.5, 0.34, 0.12, 0, 1.02, 0); a.ball(P, 0.36, 0, 1.72, 0, 12, 0.8, 1.25); a.ball(P, 0.23, 0.5, 1.92, 0, 10); a.pipe(P, [[0.66, 1.9, 0], [0.84, 1.78, 0], [0.88, 1.98, 0], [0.78, 2.16, 0], [0.62, 2.28, 0]], 0.055, 6); for (const x of [-0.3, -0.14, 0.14, 0.3]) a.limb(P, [x, 1.55, 0], [x, 1.32, 0], 0.075, 0.08, 6); for (const e of [-1, 1]) a.ball(k, 0.17, 0.4, 1.93, e * 0.19, 8, 1.1).ball(0xffffff, 0.035, 0.62, 2.0, e * 0.13, 5); a.pipe(k, [[-0.42, 1.8, 0], [-0.54, 1.72, 0], [-0.56, 1.58, 0]], 0.018, 4); for (let i = 0; i < 7; i++) a.ball(GLOW + 0x8ad8ff, 0.028, 0.5 - i * 0.16, 2.3 - (i - 2.5) ** 2 * 0.012, 0, 4); for (const e of [0, PI]) a.at(0, 0, 0, e, () => a.text('ELEPHANT CAR WASH', 0.13, 0, 1.13, 0.065, 0, GLOW + 0xffe680, { deep: 0.006, bold: 0.035 })); }],
];
const DISH = (r) => (a) => { a.cyl(0x9a9c98, 0.16, 0.2, 0.1, 8).limb(METAL + 0x70777c, [0, 0.1, 0], [0, r * 0.9, 0], 0.04, 0.035, 6); const q = 0.75, C = Math.cos(q), S = Math.sin(q), n = 12, at = (t, k) => { const x = Math.cos(t) * r * k, y = Math.sin(t) * r * k, z = r * 0.32 * k * k; return [x, r * 1.05 + y * C + z * S, z * C - y * S]; }; for (const [k, m] of [[0.02, 0.55], [0.55, 1]]) for (let i = 0; i < n; i++) { const p = i / n * 2 * PI, s = (i + 1) / n * 2 * PI; a.both(0xe9ebe8, at(p, k), at(s, k), at(s, m), at(p, m)); } const f = [0, r * 1.05 + r * 0.75 * S, r * 0.75 * C]; for (const t of [0.5, 2.6, 4.7]) a.limb(METAL + 0x70777c, at(t, 0.9), f, 0.01, 0.01, 3); a.ball(0x5b6368, 0.045, ...f, 5); };

// ---- the way down to the trains ----
const STATIONS = [['PIONEER SQUARE', [[162.3, 115.1], [166.3, 122.2], [158.8, 130.1], [170.2, 147.3]]], ['SYMPHONY', [[99.8, 12.7], [104, 30.9], [84.1, 19.4]]], ['WESTLAKE', [[61.9, -55.8], [65.4, -52], [99.1, -79.2], [85.1, -75.2]]], ['CAPITOL HILL', []]];
const entrance = (name) => (a) => {
  const G = 'gran', c = METAL + 0x3f5f6a; a.quad(0x15181a, [-0.95, 0.012, -0.3], [-0.95, 0.012, 0.3], [0.95, 0.012, 0.3], [0.95, 0.012, -0.3]); for (let i = 0; i < 9; i++) a.box(0x8f8c84, 0.1, 0.008 + (8 - i) * 0.002, 0.58, 0.9 - i * 0.12, 0.012, 0, 0, [0xa8a49a, 0x8a877f, 0x716e68, 0x5a5854, 0x464542, 0x363533, 0x292928, 0x1f2020, 0x191a1a][i]);
  for (const z of [-0.36, 0.36]) a.box(G, 2.1, 0.3, 0.1, 0, 0, z).bar(METAL + 0xb8bcbe, [-1.0, 0.38, z], [1.0, 0.38, z], 0.025); a.box(G, 0.1, 0.3, 0.82, -1.0, 0, 0);
  for (const x of [-0.9, 0.9]) for (const z of [-0.36, 0.36]) a.limb(c, [x, 0.3, z], [x, 1.02 + (x > 0 ? 0.1 : 0), z], 0.022, 0.022, 5); a.both(SHINY + 0x8fb4bc, [-1.1, 1.0, 0.5], [1.15, 1.13, 0.5], [1.15, 1.13, -0.5], [-1.1, 1.0, -0.5]); for (const z of [-0.5, 0.5]) a.bar(c, [-1.1, 0.99, z], [1.15, 1.12, z], 0.035);
  a.box(0x1f4f8f, 0.05, 0.16, 0.94, 1.14, 0.92, 0).text(name, 0.085, 1.168, 0.965, 0, PI / 2, 0xffffff, { deep: 0.004, bold: 0.03 }); a.limb(METAL + 0x5b6368, [1.2, 0, 0.5], [1.2, 1.55, 0.5], 0.022, 0.022, 5).disc(0x1f4f8f, 0.17, 1.22, 1.62, 0.5, PI / 2, 14).disc(0x1f4f8f, 0.17, 1.18, 1.62, 0.5, -PI / 2, 14); for (const e of [-1, 1]) a.text('T', 0.2, 1.2 + e * 0.025, 1.52, 0.5, e * PI / 2, 0xffffff, { deep: 0.004, bold: 0.05 });
};

/** c: { scene, world, lite, animators, edgeAt, walls(x, z) (a house there?), houseAt(x, z), ok(x, z), free(x, z), park(x, z, ry, only), people } */
export function hangSigns({ scene, world, lite, animators, edgeAt, walls, houseAt, ok, free, park, people }) {
  const hooks = [], own = { fellHooks: { push: (f) => hooks.push(f) } }, beds = new Beds(lite), hung = [], miss = [], count = { signs: 0, entrances: 0, trucks: 0 };
  for (const [i, [x, z, fn]] of WALL.entries()) {
    const e = edgeAt(x, z, 9); let put = null; if (e) { const s = (x - e[0]) * e[2] + (z - e[1]) * e[3] >= 0 ? 1 : -1, nx = e[2] * s, nz = e[3] * s; for (const d of [0, 0.7, -0.7, 1.6, -1.6, 2.8, -2.8]) { for (let o = e[6]; o < e[6] + 7; o += 0.05) { const X = e[0] + e[4] * d + nx * o, Z = e[1] + e[5] * d + nz * o; if (walls(X, Z)) { put = [X - nx * 0.1, Z - nz * 0.1, Math.atan2(-nx, -nz), houseAt(X, Z)]; break; } } if (put) break; } } // (wallsOf keeps .12 off)
    if (!put || !put[3] || !ok(put[0], put[1])) { miss.push(i); continue; } const [X, Z, ry, b] = put; beds.piece(X, Z, 0.4, (a) => a.at(X + Math.sin(ry) * -0.02, 0, Z - Math.cos(ry) * 0.02, ry, () => fn(a, b.h))); hung.push([X, Z, b]); count.signs++;
  }
  const kerbside = (x, z, fn, o, half, turn) => { const e = edgeAt(x, z, 3.5); if (!e) return false; const s0 = (x - e[0]) * e[2] + (z - e[1]) * e[3] >= 0 ? 1 : -1; for (const s of [s0, -s0]) for (const d of [0, 1.2, -1.2, 2.4, -2.4, 3.8, -3.8, 5, -5]) { const at = (q) => [e[0] + e[2] * s * (e[6] + o) + e[4] * (d + q), e[1] + e[3] * s * (e[6] + o) + e[5] * (d + q)], p = at(0); if (![-half, 0, half].every((q) => free(...at(q)))) continue; const ry = Math.atan2(-e[5], e[4]) + (turn ? (s > 0 ? 0 : PI) : 0); beds.piece(p[0], p[1], 0.6, (a) => a.at(p[0], 0.045, p[1], ry, () => fn(a))); return true; } return false; };
  for (const [x, z, fn] of POLE) if (kerbside(x, z, fn, 0.7, 0.4, true)) count.signs++;
  for (const [name, P] of STATIONS) for (const [x, z] of P) if (kerbside(x, z, entrance(name), 0.6, 1.1, false)) count.entrances++;
  for (const [x, z, r] of [[-124.5, -205.2, 0.9], [-126.4, -203.4, 0.65], [-122.6, -207, 0.65]]) if (free(x, z)) beds.piece(x, z, 0.6, (a) => a.at(x, 0.03, z, 2.4, () => DISH(r)(a)));
  // (tents of the sellers by the stadiums, people before them; food trucks)
  for (const [x, z, ry, n, c] of [[128.8, 340, PI / 2, 5, 0x24507a], [128.8, 318, PI / 2, 4, 0x2f7a4a], [142.8, 296, -PI / 2, 5, 0x24507a], [186, 296, 0, 4, 0x2f7a4a]]) for (let i = 0; i < n; i++) { const X = x + Math.cos(ry) * i * 1.6, Z = z - Math.sin(ry) * i * 1.6, k = i % 2 ? 0xf0eee6 : c; if (!free(X, Z)) continue;
    beds.piece(X, Z, 0.6, (a) => a.at(X, 0.03, Z, ry, () => { for (const u of [-0.55, 0.55]) for (const v of [-0.45, 0.45]) a.limb(METAL + 0xb9bec0, [u, 0, v], [u, 0.95, v], 0.014, 0.014, 4); a.hip(k, 1.24, 1.04, 0.32, 0, 0.93, 0, 0, 0.02).box(k, 1.0, 0.27, 0.3, 0, 0, 0.3); for (let q = 0; q < 6; q++) a.box([0xc83a2a, 0x24507a, 0x2f7a4a, 0xf0eee6][(q + i) % 4], 0.12, 0.05, 0.14, -0.4 + q * 0.16, 0.27, 0.3); })); people.add(X - Math.sin(ry) * 0.05, Z - Math.cos(ry) * 0.05, ry, 'stand'); if (i % 2) people.knot(X + Math.sin(ry) * 0.9, Z + Math.cos(ry) * 0.9, 2); }
  for (let [x, z, ry] of lite ? [] : [[160, 172, 0.3], [130, 356, 0], [130, 288, 0], [82, -58, 0.8], [70, -402, 0.5], [-118, -272, 1.2], [-96, -296, 0.4], [30, -262, 0], [100, -306, 0]]) { const c = Math.cos(ry), s = Math.sin(ry), spot = (X, Z) => [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.3], [1.1, 1.3], [-1.1, 1.2]].every(([f, o]) => free(X + s * f + c * o, Z + c * f - s * o)); let p = null; for (let i = 0; i < 90 && !p; i++) { const r = Math.sqrt(i) * 0.9, t = i * 2.4, X = x + Math.cos(t) * r, Z = z + Math.sin(t) * r; if (spot(X, Z)) p = [X, Z]; } if (p && ([x, z] = p) && park(x, z, ry, /taco_truck|ice_cream/)) { count.trucks++; (count.at ||= []).push([+x.toFixed(1), +z.toFixed(1)]); for (let i = 0; i < 4; i++) people.add(x + Math.cos(ry) * (0.95 + (i > 1 ? 0.25 : 0)) + Math.sin(ry) * (i * 0.34 - 0.5), z - Math.sin(ry) * (0.95 + (i > 1 ? 0.25 : 0)) + Math.cos(ry) * (i * 0.34 - 0.5), ry - PI / 2 + (i % 2) * 0.5, 'stand'); } }
  beds.build(scene, own, 'signs'); const fell = (x, z, r) => { for (const f of hooks) f(x, z, r); }; world.fellHooks?.push(fell);
  let turn = 0; animators.push({ update() { if (!hung.length) return; const i = turn = (turn + 1) % hung.length, h = hung[i]; if (h[2].destroyed) { fell(h[0], h[1], 0.02); hung.splice(i, 1); } } }); // (down with its house)
  return { ...count, miss };
}
