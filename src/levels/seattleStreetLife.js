// The life of Seattle's streets: Pike Place itself, closed to through traffic and laid in brick, with its flower stalls, planters and
// hanging baskets, the wall of gum in Post Alley; and where the town's people are (townPeople.js): thick in the Market, in the squares,
// on the piers and at the stadiums, on benches and at picnic tables, up and down the pavements.
// Places from OpenStreetMap contributors, ODbL 1.0. Units: .2 u a metre. +X east, -Z north.
import { F, along, blades, flowers, shrub, groundOf, hash, within, METAL, GLOW } from './seattleParkKit.js';

const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t;
export const PLACE = [[29.5, -3.9], [10, -21.1], [-13.6, -42.0]], CORNER = [[29.5, -3.9], [35.6, -7.6]];
const off = (P, x, z) => { let b = 1e9; for (let i = 1; i < P.length; i++) { const p = P[i - 1], X = P[i][0] - p[0], Z = P[i][1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * X + (z - p[1]) * Z) / (X * X + Z * Z))); b = Math.min(b, Math.hypot(x - p[0] - X * t, z - p[1] - Z * t)); } return b; };
/** Is this Pike Place's own paving? */
export const onPikePlace = (x, z, by = 2.05) => x > -20 && x < 40 && z > -48 && z < 3 && Math.min(off(PLACE, x, z), off(CORNER, x, z)) < by;
/** Is this stretch of street the Market's? (no traffic along it) */
export const marketStreet = (a, b) => [0, 0.5, 1].every((t) => onPikePlace(lerp(a[0], b[0], t), lerp(a[1], b[1], t), 0.7));

const BLOOM = [0xd84a7a, 0xe8b23a, 0xc23a3a, 0xf0e6e0, 0x8a5ac0, 0xe8803a];
/** A flower seller's table: buckets of bouquets in steps under a white awning. */
const flowerStall = (a, k) => {
  a.box(0x7a5c3c, 1.5, 0.2, 0.5, 0, 0, 0).box(0xe9e6dc, 1.52, 0.03, 0.54, 0, 0.2, 0); for (const x of [-0.72, 0.72]) for (const z of [-0.24, 0.24]) a.limb(METAL + 0xb9bec0, [x, 0, z], [x, 1.02, z], 0.014, 0.014, 4); a.gable([0xf2efe6, 0x2f6b52, 0xf2efe6][k % 3], 0.7, 1.7, 0.2, 0, 1.0, 0, PI / 2, 0.06, 0xf2efe6);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { const x = -0.62 + i * 0.155, z = 0.16 - j * 0.26, y = 0.23 + j * 0.1, c = BLOOM[(i * 2 + j + k) % 6]; a.cyl([0x8f979b, 0x3f6f8a][(i + j) % 2], 0.045, 0.036, 0.1, 5, x, y, z); a.ball(0x55803a, 0.062, x, y + 0.14, z, 5).ball(c, 0.066, x, y + 0.185, z, 5, 0.7); if (!a.lite) for (let q = 0; q < 3; q++) a.ball(c, 0.022, x + Math.cos(q * 2.1 + i) * 0.05, y + 0.22, z + Math.sin(q * 2.1 + i) * 0.05, 4); }
  for (let i = 0; i < 4; i++) a.cyl(0x8f979b, 0.07, 0.055, 0.14, 6, -0.55 + i * 0.36, 0, 0.36).ball(BLOOM[(i + k) % 6], 0.1, -0.55 + i * 0.36, 0.2, 0.36, 6, 0.8);
};
const crates = (a, k) => { for (let i = 0; i < 5; i++) { const x = (i % 3 - 1) * 0.3, y = i > 2 ? 0.17 : 0; a.box(0xb08a58, 0.27, 0.16, 0.22, x + (i > 2 ? 0.14 : 0), y, 0, (hash(i, k) - 0.5) * 0.3, [0xc9442e, 0x6f9a3a, 0xe0952e, 0xb9a040][(i + k) % 4]); } };
const basketPole = (a, k) => { const c = METAL + 0x24352e; a.cyl(c, 0.05, 0.08, 0.14, 7).limb(c, [0, 0.1, 0], [0, 1.3, 0], 0.03, 0.022, 6).ball(GLOW + 0xfff0cc, 0.1, 0, 1.42, 0, 8).cyl(c, 0.05, 0.05, 0.03, 6, 0, 1.3, 0); for (const s of [-1, 1]) { a.bar(c, [0, 1.08, 0], [s * 0.26, 1.08, 0], 0.016); a.ball(0x4f7a3a, 0.13, s * 0.26, 0.92, 0, 7, 0.8); for (let i = 0; i < 6; i++) a.ball(BLOOM[(i + k) % 6], 0.035, s * 0.26 + Math.cos(i * 1.05) * 0.11, 0.93 + (i % 2) * 0.05, Math.sin(i * 1.05) * 0.11, 4); } };
const flowerBox = (a, k) => { a.box(0x5a4634, 0.86, 0.2, 0.34, 0, 0, 0, 0, 0x4a3a2a); for (let i = 0; i < 4; i++) flowers(a, -0.3 + i * 0.2, (i % 2 - 0.5) * 0.1, 0.13, BLOOM[(i + k) % 6], 0.19); };
const board = (a, k) => { for (const s of [-1, 1]) a.quad(0x6b4a30, [-0.12, 0, s * 0.1], [0.12, 0, s * 0.1], [0.12, 0.36, 0], [-0.12, 0.36, 0]).quad(0x26302a, [0.12, 0, s * 0.1], [-0.12, 0, s * 0.1], [-0.12, 0.36, 0], [0.12, 0.36, 0]); };

/** Pike Place: its paving and all that stands on it. ribbon: LEVEL_KIT's; ok(x, z): the Title Match does not stand there. */
export function layMarket({ beds, addBatch, ribbon, lite, ok }) {
  const brick = groundOf('brick'), P = [...CORNER.slice().reverse(), ...PLACE.slice(1)];
  addBatch(ribbon(P, -2.0, 2.0, 0.064, 1), brick); addBatch(ribbon(P, -3.3, 3.3, 0.056, 1), groundOf('conc')); // (their pictures lie by the world's own measure)
  const row = (o, step, from, fn, most = 99) => { let n = 0; along(PLACE, step, (p, q, x, z, l, ry) => { n++; const C = Math.cos(ry), S = Math.sin(ry), X = x + S * o, Z = z + C * o; if (n < from || n > most || !ok(X, Z) || off([[10, -21.1], [11.6, -22.1]], x, z) < 2.6 || off([[5.1, -25.4], [6.4, -27]], x, z) < 2.6) return; beds.piece(X, Z, 0.8, (b) => b.at(X, 0.06, Z, ry + (o > 0 ? PI : 0), () => fn(b, n))); }); };
  // (o > 0: before the arcade; o < 0: the shops' side)
  row(-1.62, 3.9, 2, (b, n) => [flowerStall, flowerBox, crates, flowerStall, flowerBox][n % 5](b, n)); row(1.78, 4.7, 2, (b, n) => (n % 3 ? flowerBox : crates)(b, n), 9); if (!lite) { row(-1.95, 5.6, 1, basketPole); row(-1.2, 7.3, 2, board); row(1.95, 6.1, 1, basketPole); }
  for (const [x, z, dx, dz] of [[34.6, -7.0, 0.52, 0.85], [-12.2, -40.8, 0.66, -0.75]]) for (let i = -2; i <= 2; i++) { const X = x + dx * i * 0.72, Z = z + dz * i * 0.72; if (ok(X, Z)) beds.piece(X, Z, 0.15, (b) => b.at(X, 0.05, Z, 0, () => F.bollard(b, METAL + 0x2f3a35))); }
  // the Gum Wall: the bricks of Post Alley under the Market, thick with chewed gum in every colour
  const A = [30.72, 0.0], B = [34.25, 5.5], l = Math.hypot(B[0] - A[0], B[1] - A[1]), r = Math.atan2(B[0] - A[0], B[1] - A[1]) - PI / 2; beds.piece((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 1.6, (b) => b.at((A[0] + B[0]) / 2, 0.02, (A[1] + B[1]) / 2, r, () => {
    b.box('brick', l * 0.94, 0.86, 0.06, 0, 0, 0); const G = [0xe86aa0, 0xf0a0c0, 0x7ac8a0, 0x5a9ad0, 0xf0e070, 0xf0f0e4, 0xc05ab0, 0xe8803a, 0x9ad05a]; for (let i = 0; i < (lite ? 120 : 520); i++) { const x = (hash(i, 1) - 0.5) * l * 0.92, y = 0.06 + hash(i, 2) ** 0.8 * 0.72, s = 0.012 + hash(i, 3) * 0.026, t = hash(i, 4) * 3, C = Math.cos(t) * s, S = Math.sin(t) * s, z = 0.034 + hash(i, 5) * 0.012; b.quad(G[Math.floor(hash(i, 6) * 9)], [x - C, y - S, z], [x + S, y - C, z], [x + C, y + S, z], [x - S, y + C, z]); }
  }));
}

// How many stand about in the parks' own paving (a share of a square unit), by district
const CROWD = { market: 0.34, retail: 0.4, pioneer: 0.17, waterfront: 0.12, pier58: 0.28, pier62: 0.24, chinatown: 0.13, center: 0.022, lake_union: 0.026, freeway: 0.04, belltown: 0.1, sculpture_park: 0.03, union: 0.05, hills: 0.05, greenway: 0.1 };
const PAVED = { pale: 1, brick: 1, stone: 1, weave: 1, setts: 1, conc: 1, deck: 1, gravel: 0.35, lawn: 0.35, turf: 0.3 };
// Pavements with people going up and down them: [names of streets, box, one in how many units]
const WALKS = [[/^(Pike|Pine|Stewart|1st|2nd|3rd|4th|5th|6th|7th|Union|University|Seneca|Olive|Westlake)/, [-30, -125, 165, 90], 5], [/^(1st Avenue|2nd|Bell|Blanchard|Battery|Wall|Western|Vine)/, [-140, -215, 0, -60], 9], [/^(South|1st Avenue South|Occidental|Yesler|2nd|Cherry|James)/, [100, 135, 200, 262], 7], [/^(South (King|Jackson|Weller|Main)|Maynard|6th|7th|8th)/, [200, 195, 292, 262], 8], [/^(Westlake|Terry|Boren|Harrison|Thomas|Republican|Mercer|Fairview|9th)/, [40, -400, 160, -210], 12], [/^(Queen Anne|1st Avenue N|Mercer|Roy|Thomas|Denny)/, [-240, -400, -160, -225], 11], [/^Alaskan Way/, [-120, -90, 95, 205], 8], [/^(1st Avenue South|Occidental|South (Royal|Edgar)|Edgar|4th Avenue South)/, [100, 262, 210, 445], 8], [/^(Broadway|Pike|Pine|Melrose|Bellevue|Summit|Boylston)/, [205, -200, 293, -90], 10]];

// Those who cross on foot above: [the bridge's id, from, to, how high, how many]
const OVER = [['marion_bridge_1', [70.4, 122.7], [78.6, 117.5], 2.2, 5], ['marion_bridge_2', [78.6, 117.5], [84.4, 113.95], 2.2, 4], ['marion_bridge_3', [84.4, 113.95], [91.8, 109.4], 2.2, 4], ['marion_bridge_4', [91.8, 109.4], [100.4, 104.05], 2.2, 4], ['union_bridge', [33, 27.2], [26.5, 31.1], 2, 3], ['lenora_bridge', [-50.9, -40.8], [-45.6, -46.7], 2.2, 2], ['bell_bridge_1', [-97, -64.7], [-93.4, -68.8], 2.4, 2], ['weller_bridge_1', [199, 242.7], [193.2, 242.7], 0.09, 4], ['weller_bridge_2', [193.2, 242.7], [187.4, 242.7], 0.09, 4]];
/** Everyone. people: TownPeople; zones: the parks' (seattle_parks.json); free(x, z): no house, no lane, no water there. */
export function peopleTown({ people, zones, roads, lite, lean, free, edgeAt, buildings, seats = [] }) {
  const k = lite ? 0.24 : lean ? 0.6 : 1, H = people;
  for (const z of zones) {
    const share = CROWD[z.name]; if (!share) continue; const y = 0.045 + (z.y || 0);
    for (const [g, list] of Object.entries(z.ground)) { if (!PAVED[g]) continue; for (const P of list) { const X = P[0].map((p) => p[0]), Z = P[0].map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), n = (x1 - x0) * (z1 - z0) * share * PAVED[g] * k / 2; for (let i = 0; i < n || H._r() < n - i && i < n + 1; i++) { const x = lerp(x0, x1, H._r()), q = lerp(z0, z1, H._r()); if (within(x, q, P) && free(x, q)) H.knot(x, q, [1, 2, 2, 3, 2, 4][Math.floor(H._r() * 6)], y); } } }
    for (const [name, o, h] of [['bench', 0.02, 0.2], ['picnic', 0.24, 0.17]]) for (const [x, q, ry = 0] of z.things[name] || []) if (H._r() < (lite ? 0.2 : 0.62) && free(x, q)) for (const s of name === 'picnic' ? [-1, 1] : [1]) { const e = (H._r() - 0.5) * 0.3; for (const w of H._r() < 0.5 ? [e] : [-0.17, 0.17]) H.add(x + Math.cos(ry) * w + Math.sin(ry) * o * s, q - Math.sin(ry) * w + Math.cos(ry) * o * s, name === 'picnic' ? ry + (s > 0 ? PI : 0) : ry, 'sit', y + h); }
  }
  // the Market: up and down the bricks, at the stalls, at the sign, at the wall of gum
  H.stroll([[33.5, -6.4], ...PLACE], Math.round(64 * k), 1.15, 0.07); const [a, b] = [[12.5, -15.7], [23.9, -5.6]];
  for (let i = 0; i < 26 * k; i++) { const t = (i + H._r() * 0.7) / (26 * k), o = 0.66 + H._r() * 0.35; H.add(lerp(a[0], b[0], t) + 0.662 * o, lerp(a[1], b[1], t) - 0.753 * o, Math.atan2(-0.662, 0.753) + (H._r() - 0.5) * 0.9, H._r() < 0.6 ? 'stand' : 'hold', 0.05); }
  for (let i = 0; i < 24 * k; i++) { const t = (H._r() - 0.5) * 14, s = i % 3 ? 1 : -1, o = s * (1.25 + H._r() * 0.35); H.add(6.27 + 0.749 * t + 0.663 * o, -20.22 + 0.663 * t - 0.749 * o, 0.846 + PI / 2 * -s + (H._r() - 0.5) * 0.8, H._r() < 0.6 ? 'stand' : 'hold', 0.05); }
  for (let i = 0; i < 30 * k; i++) { const t = H._r(), q = lerp(29.5, -13.6, t), z = q > 10 ? lerp(-3.9, -21.1, (29.5 - q) / 19.5) : lerp(-21.1, -42, (10 - q) / 23.6); H.knot(q + (H._r() - 0.5) * 2, z + (H._r() - 0.5) * 2, 2 + Math.floor(H._r() * 2), 0.07); }
  for (const [x, z, n, X, Z, pose] of [[32.6, -5.4, 9, 26, -1, 'photo'], [30.6, 1.5, 3, 31.6, 1.4, 'photo'], [31.6, 3.2, 3, 32.9, 3.1, 'photo'], [-103, -274, 8, -106, -262, 'photo'], [21, -1.6, 4, 20, -4, 'stand']]) for (let i = 0; i < n * (lite ? 0.4 : 1); i++) { const px = x + (H._r() - 0.5) * 2.2, pz = z + (H._r() - 0.5) * 1.6; H.add(px, pz, Math.atan2(X - px, Z - pz), H._r() < 0.6 ? pose : 'stand'); }
  // the promenade, the piers, the way to the boats, the terraces up to the Market
  // (the water's side of Alaskan Way, however wide the game has made that)
  const shore = (P, n, w) => { let run = []; const cut = () => { if (run.length > 1) H.stroll(run, Math.max(1, Math.round(n * run.length)), w); run = []; }; along(P, 3, (p, q, x, z) => { for (let i = 0; i < 4; i++) { const e = edgeAt?.(x, z, w + 0.5); if (!e) break; const s = -e[2] + e[3] > 0 ? 1 : -1, o = e[6] + w + 0.55; x = e[0] + e[2] * s * o; z = e[1] + e[3] * s * o; } if (edgeAt?.(x, z, 0.1) || !free(x, z)) cut(); else run.push([x, z]); }); cut(); };
  shore([[-48, -26], [-20, -3], [2, 17], [19, 41], [38, 72], [56, 104], [66, 122]], 0.95 * k, 0.6); shore([[-124, -98], [-106, -84], [-76, -58], [-50, -35]], 0.55 * k, 0.35); H.stroll([[-205, -170], [-235, -190], [-262, -205]], Math.round(12 * k), 0.5);
  for (const [id, a, b, y, n] of lite ? [] : OVER) { const on = buildings.find((q) => q.landmarkId === id || q.id === id); if (!on) continue; const from = H.all.length; H.stroll([a, b], n, 0.4, y); for (const q of H.all.slice(from)) q.on = on; }
  for (const [x, z, ry] of lite ? [] : seats) H.add(x, z, ry, 'sit', 0.17); // (at the cafes' tables)
  // the pavements
  for (const r of roads) {
    if (r.expressway || !r.name) continue; const W = WALKS.find(([re, box]) => re.test(r.name) && r.points.some((p) => p[0] > box[0] && p[0] < box[2] && p[1] > box[1] && p[1] < box[3])); if (!W) continue;
    for (let i = 0; i + 1 < r.points.length; i++) { const [p, q] = [r.points[i], r.points[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 5) continue; const X = (q[0] - p[0]) / l, Z = (q[1] - p[1]) / l;
      for (const s of [-1, 1]) { const o = s * (r.width / 2 + 0.72), at = (d) => [p[0] + X * d - Z * o, p[1] + Z * d + X * o]; let d0 = 2.6, d1 = l - 2.6; while (d0 < d1 && !free(...at(d0))) d0 += 0.6; let e = d0; while (e < d1 && free(...at(e + 0.6))) e += 0.6; d1 = Math.min(d1, e); if (d1 - d0 < 2.4) continue; const n = (d1 - d0) / W[2] * (lite ? 0.18 : 1) / 1.2, m = Math.floor(n) + (H._r() < n % 1 ? 1 : 0); if (m) H.stroll([at(d0), at(d1)], m, 0.3); } }
  }
  return H.all.length;
}
