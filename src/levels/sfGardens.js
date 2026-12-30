// San Francisco's gardens and plazas south of the Wharf by hand, on the ground sfParks.js lays: Telegraph Hill's stairs and Levi's
// Plaza, the redwoods by the Transamerica, Walton Square, the plazas of the towers, Yerba Buena Gardens with its falls and its
// carousel, the park on the Transit Center's roof, Hallidie Plaza, Willie Mays Plaza. (sfSquares.js: the squares and the Civic Center.)
import * as THREE from 'three';
import { Paint, smooth, rect, oval, grow, ccw } from './sfPaint.js';
import { CENTER } from './sfCenter.js';
import { gondola, smallHouses } from './sfPlaces.js';
import { hash } from './grantPark.js';
import { LEAFS, BLOOMS, pedestal } from './sfParks.js';

const TAU = Math.PI * 2, R = 0.157, POOL = 'pool', GRAN = 0xb3ada0;

export function gardens(k) {
  telegraphHill(k); levis(k); towers(k); yerbaBuena(k); roofPark(k); centerGreens(k); hallidie(k); mays(k); southPark(k); small(k); smallHouses(k);
}

/** A rise in a lawn: a dome of grass r wide and h high. */
function mound(k, x, z, r, h) {
  const n = 18, m = 4, pos = [], uv = [], idx = []; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const e = j / m, t = i / n * TAU, q = r * e, px = x + Math.cos(t) * q, pz = z + Math.sin(t) * q; pos.push(px, 0.046 + h * (0.5 + 0.5 * Math.cos(Math.PI * e)), pz); uv.push(px / 3, pz / 3); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.addBatch(g, k.SF.lawn);
}
/** Rocks along a line of points. */
const rocks = (k, pts, c = 0x8d877a) => pts.forEach(([x, z, r], i) => { if (!k.blocked(x, z)) k.hard.piece(x, z, r, hash(x, z) * TAU, (a) => a.add(smooth(c), new THREE.DodecahedronGeometry(1, 0), 0, r * 0.3, 0, hash(i, x), hash(i, z) * 0.5, 0, r, r * 0.62, r * 0.8)); });

// ---- Telegraph Hill ----
function telegraphHill(k) {
  const { J } = k, side = (pts, d) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * d, p[1] + (b[0] - a[0]) / l * d]; });
  // the rock of the hill where it shows, quarried and planted: crags on the garden slope above Sansome, and at the edges of the woods under the tower
  const crag = (x, z, r, h, ry) => {
    if (k.blocked(x, z) || k.paved(x, z, r * 0.8) || [0, 1, 2, 3, 4, 5, 6, 7].some((i) => k.blocked(x + Math.cos(i * TAU / 8) * r * 1.15, z + Math.sin(i * TAU / 8) * r * 1.15))) return; // (nor against a house)
    k.hard.piece(x, z, r, ry, (a) => { // (rings of points thrown about, flat faces between them: the steep ones rock, in three browns, what lies level grown over)
      const n = 9, H = (i, j) => hash(i * 7.3 + x, j * 5.1 + z), P = [[1, 0], [0.86, 0.5], [0.62, 0.62], [0.34, 1]].map(([s, y], j) => Array.from({ length: n }, (_, i) => { const t = -(i + (H(i, j) - 0.5) * 0.7) / n * TAU, e = r * s * (0.76 + 0.4 * H(i, j + 9)); return [Math.cos(t) * e * 1.35 + r * 0.12 * j, y && h * y * (0.72 + 0.5 * H(i, j + 20)), Math.sin(t) * e]; }));
      const T = (p, q, s) => { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]], ny = u[2] * v[0] - u[0] * v[2], l = Math.hypot(u[1] * v[2] - u[2] * v[1], ny, u[0] * v[1] - u[1] * v[0]) || 1; a.face(smooth(ny / l > 0.82 ? 0x5f7040 : [0x6f6557, 0x5b5247, 0x7a6f60][Math.floor(H(p[0], q[2]) * 3)]), p, q, s); };
      for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const e = (i + 1) % n; T(P[j][i], P[j][e], P[j + 1][e]); T(P[j][i], P[j + 1][e], P[j + 1][i]); }
      const c = [r * 0.36, h * 0.95, 0]; for (let i = 0; i < n; i++) T(P[3][i], P[3][(i + 1) % n], c);
    });
    for (let i = 0; i < 7; i++) { const t = i * 2.4 + x, q = r * (i < 3 ? 0.25 : 0.92); k.bush(x + Math.cos(t) * q * 1.2, z + Math.sin(t) * q, 0.24 + hash(i, x) * 0.14, 0.24 + hash(i, z) * 0.2, i % 3 === 2 ? LEAFS.olive : i % 3 ? LEAFS.mid : LEAFS.dark, { y: i < 3 ? h * 0.7 : 0.05 }); }
  };
  for (const [u, v, r, h] of [[-5.2, -0.9, 1.0, 1.15], [-3.4, -1.6, 0.8, 0.8], [-1.0, -0.7, 1.0, 0.75], [0.8, 0.8, 0.8, 0.6], [1.4, -1.4, 0.75, 0.55], [3.2, 0.1, 0.8, 0.45], [4.6, -1.1, 0.6, 0.35]]) { const [x, z] = k.frame(14.6, -196.1, R).w(u, v); crag(x, z, r, h, hash(u, v) * 0.8 - 0.4); }
  const wood = k.J.sites.find((s) => s[0] === 'Pioneer Park')?.[1] || [];
  for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, q = 9 + hash(i, 5) * 5, x = -25 + Math.cos(t) * q, z = -213.5 + Math.sin(t) * q * 1.25, r = 0.6 + hash(i, 6) * 0.45; if (wood.some((p) => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => k.inside(p, x + a * 1.3, z + b * 1.3)))) crag(x, z, r, 0.5 + hash(i, 7) * 0.7, t); }
  // the flights of the Filbert and Greenwich Steps between their rails: timber below Montgomery, iron above; the gardens close on both sides
  for (const [w, pts] of J.steps) {
    const [x, z] = pts[0]; if (!(x > -42 && x < 22 && z > -225 && z < -190)) continue; const wood = x > 1.5, l = pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
    for (const s of [-1, 1]) { const q = side(pts, s * (w / 2 + 0.05)); if (wood) k.along(q, 0.7, (px, pz, ry, n) => { if (!k.blocked(px, pz)) k.hard.piece(px, pz, n / 2, ry, (a) => a.box(smooth(0x8a7256), n, 0.035, 0.05, 0, 0.19).box(smooth(0x7a644a), n, 0.025, 0.03, 0, 0.1).box(smooth(0x7a644a), 0.05, 0.24, 0.05, -n / 2)); }); else if (l > 0.6) k.railing(q, 0.2, 0x3a4442, { bars: 0, bay: 0.8 });
      if (l > 2) k.along(side(pts, s * (w / 2 + 0.42)), 0.62, (px, pz) => { const e = hash(px, pz); if (k.paved(px, pz, 0.15)) return; if (e < 0.35) k.bloom(px, pz, 0.26, 0.34 + e * 0.5, LEAFS.mid, [BLOOMS.magenta, BLOOMS.violet, BLOOMS.white, BLOOMS.orange][Math.floor(e * 11.4)]); else k.bush(px, pz, 0.24 + e * 0.14, 0.3 + e * 0.4, e > 0.7 ? LEAFS.light : LEAFS.dark); }); }
  }
  // Coit Tower's forecourt: the round of parked cars about its island, broad steps to the door, a parapet round the bluff, the viewers on it, a round bed where Columbus stood
  const C = [-26.8, -219.6], round = (r) => Array.from({ length: 30 }, (_, i) => [C[0] + Math.cos(i / 30 * TAU) * r, C[1] + Math.sin(i / 30 * TAU) * r]); k.paint(smooth(0x4c4e50), [round(4.3), round(1.7).reverse()], 0.056); k.line(smooth(0xc4bdab), [...round(1.72), round(1.72)[0]], 0.1, 0.064); k.line(smooth(0xc4bdab), [...round(4.35), round(4.35)[0]], 0.12, 0.064); for (let i = 0; i < 12; i++) { const t = (0.62 + i * 0.075) * Math.PI; k.line(smooth(0xe6e2d8), [[C[0] + Math.cos(t) * 3.3, C[1] + Math.sin(t) * 3.3], [C[0] + Math.cos(t) * 4.2, C[1] + Math.sin(t) * 4.2]], 0.04, 0.064); }
  k.paint(smooth(0xb7b0a0), [[[-27.0, -215.4], [-23.6, -216.0], [-22.4, -210.2], [-25.6, -209.8]]], 0.055); k.steps(2.6, [[-25.2, -215.3], [-24.7, -213.4]], 0.062); k.steps(2.6, [[-24.6, -212.6], [-24.2, -210.9]], 0.062); for (const [x, z, r] of [[-27.0, -213.4, 1.7], [-22.4, -214.0, -1.4]]) k.bench(x, z, r); k.put(k.PR.flagCA, -27.3, -211.6, 0); k.put(k.PR.flagUS, -21.7, -212.6, 0); k.lamp(-26.9, -215.0); k.lamp(-23.0, -215.7);
  k.wall(Array.from({ length: 19 }, (_, i) => { const t = Math.PI * (0.92 + i / 18 * 1.16); return [C[0] + Math.cos(t) * 5.5, C[1] + Math.sin(t) * 5.5]; }), 0.19, 0.12, 0xc4bdab, 0xcfc8b6);
  for (let i = 0; i < 7; i++) { const t = Math.PI * (1.05 + i / 6 * 0.9), x = C[0] + Math.cos(t) * 5.1, z = C[1] + Math.sin(t) * 5.1; if (!k.blocked(x, z)) k.hard.piece(x, z, 0.12, Math.PI / 2 - t, (a) => a.lathe(smooth(0x3f5a52), [[0.06, 0], [0.025, 0.04], [0.02, 0.22]], 6).add(smooth(0x4d6e64), new THREE.CylinderGeometry(0.05, 0.05, 0.15, 8).rotateX(Math.PI / 2), 0, 0.27, 0)); }
  for (let i = 0; i < 14; i++) { const t = i / 14 * TAU; k.bloom(C[0] + Math.cos(t) * 0.55, C[1] + Math.sin(t) * 0.55, 0.22, 0.22, LEAFS.mid, i % 2 ? BLOOMS.red : BLOOMS.yellow); } k.place('columbus_plinth', ...C, 0.3, [0.7, 0.7, 0.45], (a) => a.box(0xb8b0a0, 0.8, 0.06, 0.8).box(0xb8b0a0, 0.58, 0.4, 0.58, 0, 0.06), { hp: 30, soft: true });
}

// ---- Levi's Plaza (Lawrence Halprin, 1982) ----
function levis(k) {
  const L = k.frame(40.0, -208.0, R), { flow } = k, PALE = smooth(0xc4baa6);
  L.ground(k.P.brick, [[-3.7, -2.6], [3.9, -2.6], [3.9, 7.2], [-3.7, 7.2]], 0.05);
  L.rect(PALE, 0.1, 2.3, 0.5, 9.6, 0.058); for (const v of [1.4, 4.1, 6.8]) L.rect(PALE, 0.1, v, 7.4, 0.3, 0.066); for (const s of [-1, 1]) { L.line(PALE, [[0.1, 1.4], [0.1 + s * 3.6, 6.8]], 0.2, 0.074); L.line(PALE, [[0.1, 6.8], [0.1 + s * 3.6, 1.4]], 0.2, 0.082); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) L.tree(0.1 + s * 2.6, 2.2 + i * 1.5, 0.5 + hash(i, s) * 0.08, 'plane');
  for (const s of [-1, 1]) for (const v of [2.4, 4.4, 6.2]) L.bench(0.1 + s * 1.7, v, s * -Math.PI / 2);
  for (const v of [1.5, 6.6]) for (const s of [-1, 1]) L.lamp(0.1 + s * 3.5, v);
  // the fountain: a boulder of red granite standing in the top pool, the water over three broad sills, cut blocks to cross it by
  const b = L.place('levis_fountain', 0.2, -0.6, 0, [5.2, 3.6, 1.5], (a) => {
    const S = 0x7d6a5c, B = smooth(0x6d4238), G = 0xb4aa98; a.box(S, 5.2, 0.1, 3.6).box(GRAN, 5.2, 0.2, 0.2, 0, 0, 1.72).box(GRAN, 0.2, 0.2, 3.6, -2.55).box(GRAN, 0.2, 0.2, 3.6, 2.55).lid(POOL, rect(4.9, 1.6, 0, 0.82), 0.12);
    a.box(S, 4.9, 0.3, 1.9, 0, 0, -0.85).box(S, 4.6, 0.26, 1.2, 0, 0.3, -1.2).lid(POOL, rect(4.7, 0.6, 0, -0.25), 0.31).lid(POOL, rect(4.4, 1.0, 0, -1.2), 0.57);
    a.add(B, new THREE.BoxGeometry(1.5, 1.15, 0.8, 3, 2, 2).toNonIndexed(), 0.25, 1.05, -1.25, 0.12, 0, 0.06).add(B, new THREE.DodecahedronGeometry(0.55, 0), -0.5, 0.75, -1.2, 0.5, 0.3, 0, 1, 0.9, 0.8); for (const [x, z, w, h, d, r] of [[-1.5, 0.9, 0.5, 0.26, 0.42, 0.3], [-0.6, 1.15, 0.56, 0.2, 0.44, -0.2], [0.4, 0.75, 0.5, 0.3, 0.46, 0.5], [1.4, 1.1, 0.6, 0.22, 0.42, 0.1], [2.0, 0.4, 0.46, 0.34, 0.44, -0.4]]) a.box(G, w, h, d, x, 0.08, z, r);
  }, { name: "Levi's Plaza Fountain", hp: 110, soft: false, tint: 0x6d4238 });
  if (b) { const p = (u, v) => L.w(0.2 + u, -0.6 + v); for (const [v, w, h0, h1] of [[-0.6, 4.5, 0.58, 0.31], [0.1, 4.8, 0.32, 0.12]]) for (let i = 0; i < 3; i++) flow.sheet(b, p(w / 2 - w * i / 3 - 0.04, v), p(w / 2 - w * (i + 1) / 3 + 0.04, v), h0, h1, -0.07); flow.sheet(b, p(0.9, -0.84), p(-0.4, -0.84), 1.62, 0.58, -0.05, 5); }
  // the soft park over the way: the brook among its rocks, down to a pool
  const brook = [[49.6, -223.8], [51.3, -221.6], [51.2, -219.2], [52.6, -216.8], [51.7, -214.6], [52.3, -212.4]], w = (d) => brook.map(([x, z], i) => [x + d * (0.8 + hash(i, 2) * 0.4), z]);
  k.line(smooth(0x5f7a72), brook, 0.75, 0.054); k.line(POOL, brook, 0.5, 0.062); k.paint(POOL, [Array.from({ length: 14 }, (_, i) => { const t = i / 14 * TAU, q = 1.15 + 0.25 * Math.sin(t * 3); return [52.4 + Math.cos(t) * q, -211.9 + Math.sin(t) * q * 0.8]; })], 0.07);
  const along = (l, n) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * (l.length - 1), j = Math.min(l.length - 2, Math.floor(t)), f = t - j; return [l[j][0] + (l[j + 1][0] - l[j][0]) * f, l[j][1] + (l[j + 1][1] - l[j][1]) * f, 0.12 + hash(i, 5) * 0.16]; });
  rocks(k, [...along(w(0.42), 15), ...along(w(-0.42), 15), [51.4, -211.3, 0.34], [53.5, -212.4, 0.3], [52.6, -210.9, 0.24]]); for (const [x, z] of [...along(w(0.85), 12), ...along(w(-0.9), 12)]) k.bush(x, z, 0.24, 0.32, hash(x, z) < 0.5 ? LEAFS.olive : LEAFS.grey);
}

// ---- the plazas of the towers ----
function towers(k) {
  const { flow, J } = k;
  // the Transamerica's half acre of redwoods, its round fountain with frogs
  { const T = k.frame(39.6, -49.4, R), lawn = T.W([[-4.6, -6], [3.4, -6], [4.4, 5.8], [-3.2, 5.8]]), mine = J.trees.filter((t) => Math.hypot(t[0] - 39.6, t[1] + 49.4) < 9); let n = 0;
    k.scatter([[lawn]], k.lite ? 1.9 : 1.15, (x, z, q) => { if (n > 46 || k.paved(x, z, 0.35) || Math.hypot(x - 39.4, z + 45.2) < 1.5 || mine.some((t) => Math.hypot(t[0] - x, t[1] - z) < 0.9)) return; n++; k.tree(x, z, 0.5 + q * 0.32, 'redwood'); });
    const b = k.place('redwood_fountain', 39.35, -45.2, R + 0.6, [1.8, 1.8, 0.7], (a) => { a.lathe(GRAN, [[0.9, 0], [0.9, 0.14], [0.78, 0.14], [0.78, 0.06]], 26).disc(POOL, 0.78, 24, 0, 0.09, 0); const G = smooth(0x5a6a42); for (let i = 0; i < 6; i++) a.at(0, 0, 0, i / 6 * TAU, (e) => { const y = 0.16 + (i % 2) * 0.12; e.cyl(GRAN, 0.07, 0.09, y, 7, 0, 0, 0.46).ball(G, 0.055, 0, y + 0.06, 0.46, 0.9, 0.7, 1.4, 7).ball(G, 0.035, 0, y + 0.09, 0.54, 1, 0.8, 1, 6); for (const s of [-1, 1]) e.limb(G, [s * 0.03, y + 0.05, 0.4], [s * 0.1, y + 0.02, 0.26], 0.018, 0.009, 4).limb(G, [s * 0.04, y + 0.06, 0.52], [s * 0.09, y + 0.1, 0.62], 0.013, 0.007, 4); }); }, { name: 'Transamerica Redwood Park', hp: 45, soft: true });
    if (b) { flow.jet(b, 39.35, 0.09, -45.2, 0.55, 0.03); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + 0.3; flow.arc(b, [39.35 + Math.cos(t) * 0.2, 0.1, -45.2 + Math.sin(t) * 0.2], [39.35 + Math.cos(t) * 0.66, 0.1, -45.2 + Math.sin(t) * 0.66], 0.16, 0.012, 6); } } }
  // 555 California Street: a plaza of the tower's own dark red granite, in squares
  { const C = k.frame(12.4, 12.4, 0.155), D = smooth(0x6d4a44), E = smooth(0x543632); C.rect(D, -0.8, -0.1, 14.6, 7.0, 0.058); for (let u = -7.6; u < 6.2; u += 1.4) C.rect(E, u, -0.1, 0.06, 7.0, 0.066); for (let v = -3.4; v < 3.4; v += 1.4) C.rect(E, -0.8, v, 14.6, 0.06, 0.074); }
  // Sydney Walton Square: the arch of the old produce market, the rises in the lawn
  k.place('colombo_market_arch', 95.8, -93.7, R, [3.4, 0.9, 1.6], (a) => { const B = 0x9a5a48, S = smooth(0xc4b8a0); a.wall(B, 3.4, 0, 1.25, [{ u: 0, w: 1.3, y: 0, h: 0.62, arch: 1 }], { d: 0.5 }); a.at(0, 0, 0, Math.PI, (b) => b.wall(B, 3.4, 0, 1.25, [{ u: 0, w: 1.3, y: 0, h: 0.62, arch: 1 }], { d: 0.5 })); a.box(S, 3.5, 0.07, 0.62, 0, 1.25).box(B, 2.2, 0.2, 0.44, 0, 1.32).box(S, 2.3, 0.06, 0.54, 0, 1.52); for (const s of [-1, 1]) a.box(B, 0.12, 1.25, 0.5, s * 1.7).box(S, 0.3, 0.05, 0.6, s * 1.5, 0.6); a.text(0x3a2a22, 'COLOMBO MARKET', 0.12, 0, 1.36, 0.23); }, { name: 'Colombo Market Arch', hp: 80, soft: false, tint: 0x9a5a48 });
  for (const [x, z, r, h] of [[91.2, -101.6, 2.4, 0.42], [94.6, -106.5, 2.2, 0.34], [103.2, -104.6, 1.7, 0.3], [90.6, -96.2, 1.6, 0.3], [103.5, -95.0, 1.5, 0.26]]) mound(k, x, z, r, h);
  // Mint Plaza: chairs out before the cafes, beds of grasses, a lit arbour of steel
  { const M = k.frame(-58, 221, -0.785); for (let i = 0; i < 6; i++) { M.put(k.PR.cafe, -3.6 + i * 1.4, 0.7 + (i % 2) * 0.35, hash(i, 2) * 3); M.put(k.PR.shade, -3.2 + i * 1.5, -0.8, hash(i, 3) * 3); } for (const u of [-4.4, -1.4, 1.6, 4.4]) { M.hard(u, 0, 0.5, 0, (a) => a.box(0x9a958a, 0.9, 0.12, 0.5)); for (let j = 0; j < 3; j++) M.bush(u - 0.28 + j * 0.28, 0, 0.17, 0.3, LEAFS.olive, { y: 0.1 }); } for (const u of [-2.8, 3]) M.tree(u, 0.1, 0.42, 'plane'); }
  // Empire Park, a pocket park off Commercial Street: a clock on a post, a trellis, a fountain in the wall
  { const E = k.frame(11, -28, R); E.hard(0, -1.1, 0.8, 0, (a) => { const w = smooth(0x7a5f45); for (const x of [-0.8, 0, 0.8]) for (const z of [-0.25, 0.25]) a.box(w, 0.06, 0.5, 0.06, x, 0, z); for (const z of [-0.25, 0.25]) a.box(w, 1.9, 0.05, 0.05, 0, 0.5, z); for (let i = 0; i < 8; i++) a.box(w, 0.035, 0.03, 0.7, -0.8 + i * 0.23, 0.55); }); for (let i = 0; i < 6; i++) E.bush(-0.9 + i * 0.36, -1.1, 0.2, 0.2, LEAFS.mid, { y: 0.52 }); E.put(k.PR.table, -0.6, 0.5, 0.2); E.put(k.PR.table, 0.8, 0.6, -0.1); }
}

// ---- Yerba Buena Gardens ----
/** Horses round a pole, r out: a carousel's turning floor, tiers one over the other. */
function carouselFloor(a, r, tiers, lite) {
  const C = [0xe8e2d2, 0x5a4636, 0xb08a5a, 0x2c2a28, 0xd8c8a8].map(smooth), S = [0xb8302a, 0x2f5a9a, 0x2f7a4a, 0xd8a83a].map(smooth);
  tiers.forEach((y, t) => { const q = r * (t ? 0.8 : 1), n = Math.round(q * (lite ? 6 : 10)); a.cyl(smooth(0x8a5f3a), q, q, 0.05, 24, 0, y); for (let i = 0; i < n; i++) for (const f of lite ? [0.82] : [0.84, 0.58]) { const e = (i + (f < 0.7 ? 0.5 : 0)) / n * TAU, h = 0.12 + 0.05 * Math.sin(i * 2.1); a.at(0, y + 0.05, 0, e, (b) => { const c = C[(i + t * 2) % 5], x = 0, z = q * f; b.limb('gold', [x, 0, z], [x, 0.62, z], 0.008, 0.008, 4).limb(c, [-0.08, h + 0.06, z], [0.08, h + 0.07, z], 0.042, 0.045, 6).limb(c, [0.07, h + 0.09, z], [0.13, h + 0.18, z], 0.032, 0.022, 5).limb(c, [0.12, h + 0.18, z], [0.18, h + 0.14, z], 0.024, 0.014, 4).box(S[i % 4], 0.07, 0.02, 0.1, 0, h + 0.1, z); for (const u of [-0.07, 0.07]) b.limb(c, [u, h + 0.04, z], [u * 1.7, h - 0.06, z], 0.014, 0.009, 4); }); } });
}
export function carousel(k, id, x, z, r, h, tiers, name, o = {}) {
  const TOP = o.top ?? 0xc8403a, W = smooth(0xf0e8d4);
  return k.place(id, x, z, o.ry || 0, [r * 1.9, r * 1.9, h], (a) => {
    a.cyl(smooth(0x9a958a), r * 1.06, r * 1.1, 0.05, 26).cyl('gold', r * 0.16, r * 0.18, h * 0.86, 12, 0, 0.05); const e = h * 0.72, n = 14; if (o.glass) { for (let i = 0; i < 11; i++) { const t = i / 11 * TAU; a.box(smooth(0x4a5254), 0.03, e, 0.03, Math.sin(t) * r * 1.03, 0.05, Math.cos(t) * r * 1.03); } }
    for (let i = 0; i < n; i++) { const t = i / n * TAU, u = t + TAU / n, P = (q, y) => [Math.sin(t) * q, y, Math.cos(t) * q], Q = (q, y) => [Math.sin(u) * q, y, Math.cos(u) * q], c = i % 2 ? W : smooth(TOP); a.face(c, P(r * 1.08, e), Q(r * 1.08, e), Q(0.02, h), P(0.02, h)).face(i % 2 ? smooth(TOP) : W, P(r * 1.09, e - 0.13), Q(r * 1.09, e - 0.13), Q(r * 1.08, e), P(r * 1.08, e)).face(smooth(0x9a7a4a), Q(r * 1.08, e), P(r * 1.08, e), P(0.02, e), Q(0.02, e)); if (!o.glass) a.ball('lit', 0.028, ...P(r * 1.1, e - 0.14), 1, 1, 1, 5); }
    a.ball('gold', 0.06, 0, h + 0.03, 0, 1, 1, 1, 8);
  }, { name, hp: 70, soft: false, tint: TOP, own: (q, b) => {
    const g = k.PR['floor_' + id] ||= k.protoOf((a) => carouselFloor(a, r * 0.94, tiers, k.lite)), m = new THREE.Mesh(g, q.material); m.castShadow = false; m.receiveShadow = true; m.position.y = 0.05; q.add(m); q.matrixAutoUpdate = false; q.updateMatrix(); const y0 = q.position.y; void y0;
    const at = new THREE.Vector3(x, 1, z); k.animators.push({ update(dt) { if (b.destroyed) return; const c = k.world?.kaijuPos; if (c && Math.hypot(c.x - at.x, c.z - at.z) > 120) return; m.rotation.y -= dt * 0.35; } });
  }, ...o.more });
}
function yerbaBuena(k) {
  const { flow } = k;
  // Martin Luther King Jr. Memorial, 1993: water down a long wall of granite under the terrace, a pool at its foot
  { const F = k.frame(42.1, 184.35, Math.atan2(-0.72, -0.69)), W = 9.2, H = 1.36, b = F.place('mlk_memorial', 0, 0, 0, [W + 0.5, 1.7, 1.55], (a) => {
      const G = [0x8f8b82, 0x9a968c, 0x84807a]; a.box(smooth(0x4a4c4a), W + 0.4, H - 0.12, 0.5, 0, 0, -0.6); a.box(0x9a968c, W + 0.6, 0.1, 0.8, 0, H - 0.04, -0.62); const n = 12; for (let i = 0; i <= n; i++) { const x = -W / 2 + W * i / n, w = 0.26 + hash(i, 2) * 0.16, d = 0.16 + hash(i, 5) * 0.2; a.box(G[i % 3], w, H * (0.55 + hash(i, 7) * 0.1), d + 0.1, x, 0, -0.3 + d / 2).box(G[(i + 1) % 3], w * 0.9, H * 0.42, d, x + 0.02, H * 0.56, -0.3 + d / 2); }
      a.box(0x7d7a72, W + 0.4, 0.08, 1.3, 0, 0, 0.42).lid(POOL, rect(W, 1.05, 0, 0.42), 0.1).box(0x9a968c, W + 0.6, 0.15, 0.14, 0, 0, 1.06); for (const s of [-1, 1]) a.box(0x9a968c, 0.16, 0.15, 1.3, s * (W / 2 + 0.24), 0, 0.42);
      for (let i = 0; i < 9; i++) a.add(0x8f8b82, new THREE.DodecahedronGeometry(1, 0), -W / 2 + 0.5 + i * 1.02 + hash(i, 1) * 0.3, 0.12, 0.35 + hash(i, 3) * 0.45, i, 0.3, 0, 0.18 + hash(i, 6) * 0.1, 0.12, 0.16);
    }, { name: 'Martin Luther King Jr. Memorial', hp: 160, soft: false, tint: 0x8f8b82 });
    if (b) for (let i = 0; i < 12; i++) { const u0 = -W / 2 + W * (i + 0.22) / 12, u1 = -W / 2 + W * (i + 0.82) / 12; flow.sheet(b, F.w(u1, -0.2), F.w(u0, -0.2), H + 0.03, 0.1, -0.16 - hash(i, 4) * 0.1, 5); }
    F.rect(smooth(0xb7b1a4), 0, 1.75, W + 1, 1.0, 0.055); }
  // LeRoy King's carousel, 1906, in its glass house; the Esplanade's stage canopy; tables on the terrace
  carousel(k, 'leroy_king_carousel', 41.8, 214.6, 1.85, 1.35, [0.05], 'LeRoy King Carousel', { glass: true, top: 0x7a8a8c });
  k.place('esplanade_stage', 37.3, 177.9, 0.8, [2.4, 2.0, 0.9], (a) => { a.cyl(0xa9a398, 1.2, 1.25, 0.12, 22); for (const s of [-1, 1]) a.limb('steel', [s * 0.95, 0.12, -0.6], [s * 0.8, 0.85, -0.3], 0.03, 0.025, 6); a.face(smooth(0xdcdad0), [-1.1, 0.8, -0.7], [1.1, 0.8, -0.7], [0.9, 0.98, 0.5], [-0.9, 0.98, 0.5]).face(smooth(0xb8b6ac), [-0.9, 0.98, 0.5], [0.9, 0.98, 0.5], [1.1, 0.8, -0.7], [-1.1, 0.8, -0.7]); }, { hp: 45, soft: true });
  // the footbridge over Howard Street
  { const L = 10.4, D = k.frame(45.4, 202.4, Math.atan2(-0.71, 0.71)); D.place('howard_footbridge', 0, 0, 0, [L, 1.0, 1.45], (a) => { a.box(0xb4aea2, L, 0.12, 0.95, 0, 1.1); for (const s of [-1, 1]) { a.box(smooth(0x59605e), L, 0.02, 0.02, 0, 1.42, s * 0.45); for (let i = 0; i <= 26; i++) a.box(smooth(0x59605e), 0.014, 0.2, 0.014, -L / 2 + L * i / 26, 1.22, s * 0.45); a.box(0xa49e92, 0.5, 1.1, 0.8, s * (L / 2 - 0.45)); a.box(0xa49e92, L * 0.98, 0.1, 0.1, 0, 1.02, s * 0.32); } }, { name: 'Yerba Buena Footbridge', hp: 70, soft: true }); }
  // the Ohlone memorial: basalt in a ring of planting
  rocks(k, [[27.0, 181.2, 0.26], [27.9, 181.4, 0.2], [27.3, 182.3, 0.3], [28.1, 182.2, 0.16]], 0x5f5a50); for (let i = 0; i < 7; i++) k.bush(27.5 + Math.cos(i) * 0.9, 181.8 + Math.sin(i) * 0.9, 0.2, 0.26, LEAFS.olive);
}

// ---- the park on the roof of the Transit Center ----
function roofPark(k) {
  const on = k.buildings.find((b) => b.landmarkId === 'salesforce_transit_center'); if (!on) return;
  const { hard, green, lite } = k, Y = roofPark.Y, T = k.frame(134.3, 86.4, 0.781), HU = 41.5, HV = 4.3, G = smooth(0x5f8a48), P = smooth(0xb9b3a4), B = smooth(0x5a4a3a); // (all of it lies in pieces, each coming down with the roof under it)
  const lay = (u, v, r, draw) => { const [x, z] = T.w(u, v); hard.piece(x, z, r, T.r, (a) => a.at(0, Y, 0, 0, draw)); }, bush = (u, v, r, h, tint, o = {}) => { const [x, z] = T.w(u, v); green.bush(x, z, r, h, tint, { y: Y + (o.up || 0), n: lite ? 4 : 7, ...o }); };
  const path = (u) => Math.sin(u * 0.16) * 1.1; // (the middle of the lawns; the walk runs round them)
  for (let u = -HU; u < HU; u += 2) lay(u + 1, 0, 2.2, (a) => { const e = (i, s) => { const q = u + i * 0.5; return [i * 0.5 - 1, path(q) * 0.6 + s * (1.6 + Math.sin(q * 0.4) * 0.35)]; }, K = [0, 1, 2, 3, 4]; a.box(P, 2, 0.03, HV * 2); a.prism(null, [...K.map((i) => e(i, 1)), ...K.map((i) => e(4 - i, -1))], 0, 0.05, { top: G }); for (const s of [-1, 1]) a.box(B, 1.98, 0.09, 0.95, 0, 0, s * (HV - 0.5)).box(smooth(0xa9a598), 2, 0.12, 0.08, 0, 0, s * (HV - 0.98)); });
  for (let i = 0, n = lite ? 90 : 250; i < n; i++) { const u = -HU + hash(i, 1) * HU * 2, s = i % 2 ? 1 : -1, v = s * (HV - 0.12 - hash(i, 2) * 0.8), q = hash(i, 3); bush(u, v, 0.26 + q * 0.2, 0.3 + q * 0.4, [LEAFS.mid, LEAFS.olive, LEAFS.grey, LEAFS.dark, LEAFS.light][Math.floor(hash(i, 4) * 5)]); if (q > 0.72) bush(u, v, 0.24, 0.4 + q * 0.3, [BLOOMS.orange, BLOOMS.violet, BLOOMS.white][i % 3], { flower: 1, card: 0.5 }); }
  for (let i = 0, n = lite ? 34 : 84; i < n; i++) { const u = -HU + 1 + (i + hash(i, 6) * 0.6) * (HU * 2 - 2) / n, s = hash(i, 7) < 0.5 ? -1 : 1, v = s * (1.9 + hash(i, 8) * 1.9), h = 0.7 + hash(i, 9) * 0.7; lay(u, v, 0.3, (a) => a.limb(smooth(0x6a5a48), [0, 0, 0], [0.03, h, 0], 0.035, 0.022, 5)); bush(u, v, 0.55 + h * 0.18, 0.8, hash(i, 5) < 0.3 ? LEAFS.olive : hash(i, 5) < 0.6 ? LEAFS.light : LEAFS.mid, { up: h * 0.75, n: lite ? 6 : 12, card: 0.7 }); }
  // the bus fountain: jets along the north walk that rise with the buses below; the cafe, the glass of the gondola, the amphitheatre, the great skylight
  for (let i = 0; i < (lite ? 12 : 26); i++) { const [x, z] = T.w(4 + i * 0.9, -2.75); k.flow.jet(on, x, Y + 0.03, z, 0.35 + 0.22 * Math.sin(i * 0.7), 0.02); }
  lay(12.6, 0, 1.6, (a) => { a.lathe('glassW', [[1.35, 0.05], [1.2, 0.3], [0.7, 0.5], [0, 0.56]], 16); for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a.limb(smooth(0xd8d8d2), [Math.cos(t) * 1.36, 0.05, Math.sin(t) * 1.36], [Math.cos(t) * 0.7, 0.52, Math.sin(t) * 0.7], 0.022, 0.018, 4); } a.lathe(smooth(0xb4b2a8), [[1.55, 0], [1.55, 0.1], [1.35, 0.1]], 18); });
  lay(24, 0.4, 2.2, (a) => { for (let i = 0; i < 4; i++) a.lathe(smooth(0xb4aea0), [[2.1 - i * 0.38, 0], [2.1 - i * 0.38, 0.28 - i * 0.07], [1.76 - i * 0.38, 0.28 - i * 0.07]], 14, 0, 0.03, 0, { a0: -Math.PI / 2, a1: Math.PI / 2 }); a.box(smooth(0x7a5f45), 1.5, 0.08, 0.6, 0, 0.03, -0.8); });
  lay(-27, 0.2, 2, (a) => { a.box(smooth(0xd8d6cc), 2.8, 0.62, 1.2, 0, 0.03).box('glassWarm', 2.84, 0.34, 1.1, 0, 0.14).box(smooth(0x9a7a54), 3.4, 0.05, 1.9, 0, 0.66); for (const x of [-1.5, 1.5]) a.box(smooth(0x9a7a54), 0.05, 0.63, 0.05, x, 0.03, 0.85); });
  { const C = [[0xd8442f, 0.4], [0x3f8a5a, 0.3], [0xe0a030, 0.34]]; lay(-1.6, 0.6, 1.4, (a) => { a.cyl(smooth(0x9a5a3e), 1.3, 1.3, 0.055, 20, 0, 0.01); C.forEach(([c, h], i) => a.limb(smooth(c), [Math.cos(i * 2.1) * 0.8, 0.05, Math.sin(i * 2.1) * 0.8], [Math.cos(i * 2.1 + 1) * 0.5, h + 0.2, Math.sin(i * 2.1 + 1) * 0.5], 0.04, 0.03, 5)); a.hip(smooth(0x2f6fae), 0.7, 0.7, 0.24, 0, 0.6, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) a.box(smooth(0x5b6266), 0.03, 0.6, 0.03, s * 0.28, 0, t * 0.28); }); }
  if (!lite) for (let i = 0; i < 40; i++) { const u = -HU + 2 + i * 2.03, s = i % 2 ? 1 : -1; lay(u, s * (HV - 1.25), 0.3, (a) => a.box(smooth(0x8a6a46), 0.55, 0.05, 0.16, 0, 0.11).box(smooth(0x5a5f60), 0.05, 0.11, 0.14, -0.2).box(smooth(0x5a5f60), 0.05, 0.11, 0.14, 0.2)); }
  for (let u = -HU; u <= HU; u += 4) k.rides(T.w(u, 0), 'salesforce_transit_center');
  // and the gondola to it from Mission Square
  k.place('transit_center_gondola', ...T.w(17.75, -10.1), T.r, [1.75, 8.6, 5.9], (a) => gondola(a, 8.6), { name: 'Salesforce Park Gondola', hp: 60, soft: true, tint: 0xd9dbd9 });
}
roofPark.Y = 4.32;

// ---- what grows on the terraces of the Embarcadero Center and in Maritime Plaza ----
function centerGreens(k) {
  for (const [id, o] of Object.entries(CENTER)) {
    const on = k.buildings.find((b) => b.landmarkId === id); if (!on) continue;
    const a = new Paint(k.lite), r = on.placedRotY || 0, c = Math.cos(r), s = Math.sin(r), seen = new Set(); a.leafs = []; o.draw(a); // (where the troughs are: sfCenter.js notes them as it draws)
    for (const [x, y, z, R, h, tint] of a.leafs) {
      const X = on.x + x * c + z * s, Z = on.z - x * s + z * c; k.green.bush(X, Z, R, h, tint, { y, roof: true, n: k.lite ? 4 : R > 0.4 ? 12 : 6, card: 0.7 });
      const q = Math.round(X / 4) + ':' + Math.round(Z / 4); if (!seen.has(q)) { seen.add(q); k.rides([X, Z], id); } // (they come down with it)
    }
  }
}

// ---- Hallidie Plaza ----
function hallidie(k) {
  const H = k.frame(-62.5, 190.5, 0.785), G = 0xa8a294, S = smooth(0xb9b2a2); // (its sunken court: the ground of this town is one plane, so the court is drawn as its walls, its stairs and its shade)
  H.rect(smooth(0x9a5a48), 0, 0, 9.6, 4.6, 0.055).rect(smooth(0x6d5f56), 0, 0.2, 8.2, 3.2, 0.063); for (let u = -3.6; u <= 3.6; u += 1.2) H.rect(S, u, 0.2, 0.1, 3.2, 0.071);
  H.wall([[-4.8, -2.3], [4.8, -2.3]], 0.24, 0.12, G, G); H.wall([[4.8, -2.3], [4.8, -0.7]], 0.24, 0.12, G, G); H.wall([[-4.8, -2.3], [-4.8, 0.6]], 0.24, 0.12, G, G); H.wall([[-4.8, 2.3], [2.4, 2.3]], 0.24, 0.12, G, G);
  H.railing([[-4.8, -2.3], [4.8, -2.3]], 0.44, 0x59605e, { bars: 0 }); H.steps(1.5, [[5.9, 0.4], [4.5, 0.4]]); H.steps(1.3, [[-3.6, 3.2], [-3.6, 2.0]]);
  k.place('hallidie_station', ...H.w(1.2, -1.1), 0.785, [2.6, 1.1, 0.72], (a) => { a.box(smooth(0x2f3436), 2.5, 0.52, 0.9, 0, 0, -0.05).box(smooth(0xc9c6bc), 2.8, 0.07, 1.3, 0, 0.56, 0.05).pane(smooth(0x111416), 2.0, 0.44, 0, 0.02, 0.41).box(smooth(0x8d9496), 0.05, 0.56, 0.05, -1.25, 0, 0.6).box(smooth(0x8d9496), 0.05, 0.56, 0.05, 1.25, 0, 0.6).text(0xe9e5da, 'POWELL ST STATION', 0.1, 0, 0.58, 0.71); }, { name: 'Hallidie Plaza', hp: 60, soft: true, tint: 0xa8a294 });
  for (const [u, v] of [[-2.6, 0.9], [-0.8, 1.2], [3.2, 1.3]]) { H.hard(u, v, 0.6, 0, (a) => a.box(G, 1.1, 0.16, 0.5)); for (let i = 0; i < 4; i++) H.bush(u - 0.36 + i * 0.24, v, 0.2, 0.32, LEAFS.dark, { y: 0.12 }); }
  for (const u of [-4.2, -1.8, 0.6, 3.0]) H.tree(u, 2.9, 0.5, 'plane'); for (const [u, v] of [[-4.5, 2.8], [5.4, -1.6], [5.4, 2.4]]) H.lamp(u, v);
}

// ---- Willie Mays Plaza ----
function mays(k) {
  const M = k.frame(233.6, 329.9, 0.785), P = smooth(0xc9bda6), [mx, mz] = [231.1, 332.2]; // (u toward the gates' corner, across King Street's end)
  M.ground(k.P.brick, [[-3.3, -5.4], [4.4, -5.4], [4.4, 5.0], [-3.3, 5.0]], 0.052); for (let u = -2.9; u <= 4.2; u += 1.75) M.rect(P, u, -0.2, 0.12, 10.4, 0.06); for (let v = -4.6; v <= 4.8; v += 2.35) M.rect(P, 0.55, v, 7.7, 0.12, 0.068);
  // twenty-four palms, for the number on his back, in four rows
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const u = -2.7 + i * 1.85 + (i > 1 ? 1.0 : 0), v = -4.7 + j * 1.88, [x, z] = M.w(u, v); if (Math.hypot(x - mx, z - mz) > 1.0) { M.tree(u, v, 0.6 + hash(i, j) * 0.08, 'palm'); M.ring(smooth(0x6a6d68), u, v, 0.22, 0.06, 0.076, 10); } }
  k.place('willie_mays_plinth', mx, mz, 0.785 + Math.PI, [1.05, 0.85, 0.42], (a) => { a.box(0x8f8a80, 1.3, 0.06, 1.1).box(0x5d5a56, 0.95, 0.32, 0.75, 0, 0.06).box(0x6d6a64, 1.02, 0.04, 0.82, 0, 0.38).pane('bronze', 0.6, 0.18, 0, 0.12, 0.385).text(0xe4d9b8, 'WILLIE MAYS', 0.075, 0, 0.31, 0.39); }, { name: 'Willie Mays', hp: 60, soft: true, tint: 0x5d5a56 });
  // the plinths of the other four round the park: McCovey over the cove, Marichal at the Lefty O'Doul gate, Cepeda and Perry on Second Street
  for (const [id, x, z, ry, name] of [['mccovey_plinth', 282.8, 364.9, 2.4, 'Willie McCovey'], ['marichal_plinth', 247.7, 349, 3.6, 'Juan Marichal'], ['cepeda_plinth', 266.8, 294.7, 0.8, 'Orlando Cepeda'], ['perry_plinth', 265.5, 296.1, 0.8, 'Gaylord Perry']]) k.place(id, x, z, ry, [0.8, 0.8, 0.36], (a) => pedestal(a, 0x6a6762, 0.62, 0.34, 0.62, { plate: true }), { name, hp: 45, soft: true, tint: 0x6a6762 });
}

// ---- South Park (1855; laid out again in 2017): the oval between two rows of houses, a lane round it no wider than a car and a parked one ----
export const SOUTH_PARK = { road: 'road_32', loop: [[196.1, 240.5], [194.8, 240.6], [193.1, 241.2], [182.9, 250.9], [173.5, 260.5], [172.9, 262.1], [172.9, 263.7], [173.9, 265.5], [175.7, 265.7], [177.5, 265.3], [180, 263.5], [188.6, 254.8], [196.6, 246.6], [197.8, 244.6], [198, 242.5], [197.4, 241]],
  walk: [[173.6, 263.7], [174.3, 263.5], [174.7, 262.2], [175.9, 260.6], [176.4, 260.1], [177, 259.9], [177.7, 259.9], [179.6, 260.7], [180.1, 260.7], [182.1, 259], [182.4, 258.4], [182.2, 257.4], [182.1, 255.5], [182, 254.8], [182.4, 254.2], [183.1, 253.3], [183.7, 252.9], [184.7, 252.6], [187.8, 253.1], [188.3, 252.8], [188.9, 252.1], [189.9, 251], [190.3, 250.7], [190.5, 249.7], [190.7, 247.7], [190.8, 246.8], [191, 246], [191.5, 245.3], [192.5, 244.1], [194.6, 242.9], [197, 242.7]], play: [[181.3, 256.2], [181, 255.9], [180.8, 255.7], [178.8, 257.2], [178.5, 258.2], [177.3, 258.9], [177.8, 259.5], [179.3, 260.2], [179.5, 260.3], [179.7, 260.4], [179.9, 260.3], [180.1, 260.3], [181.8, 258.9], [182, 258.6], [182, 258.2], [181.9, 257.8], [181.7, 257.3], [181.3, 256.4]],
  beds: [[[175.2, 260.1], [175.6, 260.6], [176.2, 259.7], [177.2, 258.8], [178.2, 258.1], [178.7, 257.1], [180.7, 255.6], [181.6, 255], [182.9, 253.1], [182.6, 252.8]], [[191.8, 243.7], [192.1, 244], [192.5, 243.7], [194.8, 242.3], [196.2, 242.3], [196.7, 242], [196.3, 241.7], [195.8, 241.6], [195.4, 241.6], [194.8, 241.7], [194.2, 241.9], [193.5, 242.2], [192.8, 242.8]], [[196.5, 244.1], [197.1, 243.7], [197, 244.1], [196.9, 244.6], [196.6, 245.2], [196.4, 245.6], [195.3, 246.7], [195.1, 246.1], [195.8, 245.3], [195.9, 245.1], [195.9, 244.8], [195.8, 244.5], [195.5, 244.4], [195.5, 244.3], [194, 243.6], [194.4, 243.4], [194.7, 243.7], [196.2, 244.4]], [[183, 252.4], [183.3, 252.8], [184.4, 252], [184.6, 252], [187.6, 252.4], [187.9, 252.4], [188.1, 252.3], [188.3, 252.2], [188.6, 251.9], [189, 251.4], [189.2, 250.9], [188.9, 251], [188.7, 251], [188.4, 251.2], [188, 251.7], [187.8, 251.8], [187.5, 251.8], [186, 251.6], [185.8, 251.5], [185.6, 251.3], [185.6, 251.1], [185.6, 250.9], [185.8, 250.7], [186.8, 249.5], [186.6, 248.8]], [[193, 248.2], [193.3, 248.7], [188.2, 253.8], [188, 253.6], [189.8, 251.5], [190.6, 250.8], [190.9, 249.9]], [[173.8, 262.7], [174.3, 262.7], [175.4, 260.9], [174.9, 260.4], [174.7, 260.6], [174.2, 261.3], [174, 261.9]], [[177.8, 264], [176.8, 264.6], [176, 264.8], [175.7, 264.5], [175.9, 264.4], [176, 264.4], [177.3, 263.7], [177.4, 263.6]], [[187.8, 254.2], [187.6, 254], [187.3, 254], [186, 254.7], [186.1, 254.7], [186.1, 254.9], [185, 256.3], [185.2, 256.8]], [[182, 260], [181.7, 259.7], [180.6, 260.6], [179.8, 261.6], [179.3, 261.7], [179.4, 261.8], [178.8, 262.4], [179, 262.8], [179, 263]], [[184.6, 257.4], [184.1, 257.3], [183.5, 257.7], [183.4, 257.8], [183.3, 257.7], [183.1, 258.5], [182.5, 258.8], [181.9, 259.4], [182.2, 259.8]], [[189.4, 246.1], [189.9, 246.5], [190.1, 246.3], [190.2, 246.2], [190.4, 246.2], [190.5, 246.2], [190.5, 245.6], [191.9, 244.3], [191.6, 244]]] };
function southPark(k) {
  const { K, scene } = k, R = ccw(SOUTH_PARK.loop), out = grow(R, 1.0), inn = grow(R, -0.55), W = smooth(0xb9b2a4);
  k.addBatch(k.polygonGeom(out, 0.052, 1 / 3, [[...inn].reverse()]), k.SF.asphalt); k.line(W, [...inn, inn[0]], 0.09, 0.066); k.line(W, [...out, out[0]], 0.1, 0.066);
  // cars at the outer kerb, nose to tail but for gaps
  const c = grow(R, 0.62); for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 5) continue; for (let d = 1.2, n = 0; d < l - 1; d += 2.05, n++) { if (hash(i, n) < 0.3) continue; const car = K.makeParkedCar?.(a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l, Math.atan2(b[0] - a[0], b[1] - a[1])); if (car) { car.userData.instanceLight = true; if (!k.lite) car.userData.instanceTile = 480; scene.add(car); } } }
  // the kerbside walk of the houses, then the oval itself: four lawns, the planting round its edge, the play ground, and the concrete walk that winds from end to end between them, all where the map has them
  k.addBatch(k.polygonGeom(grow(R, 2.1), 0.036, 1 / 3, [[...out].reverse()]), k.SF.slab); k.addBatch(k.polygonGeom(inn, 0.058, 1 / 3), k.SF.lawn);
  for (const b of SOUTH_PARK.beds) k.addBatch(k.polygonGeom(b, 0.07, 1 / 3), k.SF.bed); k.addBatch(k.polygonGeom(SOUTH_PARK.play, 0.07, 1 / 3), k.SF.gravel);
  const P = SOUTH_PARK.walk, near = (x, z) => P.reduce((m, p, i) => { if (!i) return m; const a = P[i - 1], u = p[0] - a[0], v = p[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v))); return Math.min(m, Math.hypot(a[0] + u * t - x, a[1] + v * t - z)); }, 9);
  k.line(smooth(0xcfc9ba), P, 0.62, 0.082); k.line(smooth(0xb4ad9d), P, 0.03, 0.093);
  k.scatter(SOUTH_PARK.beds.map((b) => [b]), k.lite ? 0.9 : 0.42, (x, z, q) => { if (near(x, z) < 0.45) return; const e = hash(Math.floor(x / 3), Math.floor(z / 3)); if (q < 0.34) k.bloom(x, z, 0.17 + q * 0.2, 0.18 + q * 0.3, LEAFS.mid, [BLOOMS.violet, BLOOMS.white, BLOOMS.yellow, BLOOMS.magenta][Math.floor(e * 4)]); else k.bush(x, z, 0.19 + q * 0.14, 0.18 + q * 0.26, [LEAFS.grey, LEAFS.light, LEAFS.olive, LEAFS.mid][Math.floor(e * 4)]); });
  // low walls that rise and fall beside it, benches, the play frame of tubes and rope, tables under the planes
  k.along(P, 0.8, (x, z, ry, l) => { const u = x - z; for (const s of [-1, 1]) { const h = 0.06 + 0.1 * Math.max(0, Math.sin(u * 0.4 + s * 1.3)), px = x + Math.sin(ry) * s * 0.42, pz = z + Math.cos(ry) * s * 0.42; if (h > 0.09 && !k.blocked(px, pz)) k.hard.piece(px, pz, l / 2, ry, (a) => a.box(0xc4beb0, l + 0.02, h + 0.05, 0.11)); } });
  const N = k.frame(180.0, 258.2, 0.785); N.hard(0, 0, 1.3, 0.2, (a) => { const T = smooth(0xe8e4d8), r = smooth(0x3a6a8a); for (let i = 0; i < 5; i++) { const x = -1.1 + i * 0.55, n = 8; for (let j = 0; j < n; j++) { const P = (t) => [x, 0.05 + Math.sin(t / n * Math.PI) * (0.55 + 0.12 * Math.sin(i * 1.7)), -0.55 + 1.1 * t / n]; a.limb(T, P(j), P(j + 1), 0.022, 0.022, 5); } } for (let j = 1; j < 8; j++) { const y = 0.05 + Math.sin(j / 8 * Math.PI) * 0.56, z = -0.55 + 1.1 * j / 8; a.limb(r, [-1.1, y, z], [1.1, y, z], 0.009, 0.009, 3); } });
  for (const [x, z] of [[193.6, 246.4], [184.2, 255.6], [177.6, 262.3]]) k.put(k.PR.table, x, z, 0.3); for (const [x, z] of [[190.0, 252.2], [186.9, 253.6], [181.4, 254.9], [178.6, 260.9], [192.4, 243.5]]) if (near(x, z) > 0.45) k.lamp(x, z);
  k.along(P, 3.1, (x, z, ry) => { const s = hash(x, z) < 0.5 ? -1 : 1, px = x + Math.sin(ry) * s * 0.62, pz = z + Math.cos(ry) * s * 0.62; if (near(px, pz) > 0.5) k.bench(px, pz, ry + (s > 0 ? Math.PI : 0)); });
}

// ---- small parks: what the survey's areas do not say ----
function small(k) {
  // Woh Hei Yuen's pavilion: red posts under two roofs of green tile, their corners turned up
  k.place('woh_hei_yuen_pavilion', -100.2, -61.0, R, [1.7, 1.7, 1.55], (a) => {
    const D = smooth(0xa8322a), T = smooth(0x3f7a5a), n = 6, P = (r, y, i) => [Math.sin(i / n * TAU) * r, y, Math.cos(i / n * TAU) * r]; a.prism(0xa9a398, oval(0.95, 0.95, 6), 0, 0.1, { top: 0xb4aea2 });
    for (let i = 0; i < n; i++) { a.limb(D, P(0.72, 0.1, i), P(0.72, 0.72, i), 0.045, 0.045, 6).limb(D, P(0.72, 0.68, i), P(0.72, 0.68, i + 1), 0.03, 0.03, 4).limb(D, P(0.36, 0.95, i), P(0.36, 1.14, i), 0.03, 0.03, 4); }
    for (const [r, r1, y, h] of [[1.08, 0.36, 0.7, 0.3], [0.6, 0.03, 1.1, 0.34]]) { for (let i = 0; i < n; i++) { const m = (p, q, t) => p.map((v, j) => v + (q[j] - v) * t), A = P(r, y + 0.07, i), B = P(r, y + 0.07, i + 1), M = m(A, B, 0.5); M[1] = y; const C = P(r1, y + h, i + 1), E = P(r1, y + h, i), Q = m(C, E, 0.5); a.face(T, A, M, Q, E).face(T, M, B, C, Q).face(smooth(0x6a3a2c), Q, M, A, E).face(smooth(0x6a3a2c), C, B, M, Q).limb(smooth(0xc9a03c), A, E, 0.022, 0.018, 4); } } a.ball('gold', 0.06, 0, 1.48, 0, 1, 1.4, 1, 7);
  }, { name: 'Woh Hei Yuen', hp: 45, soft: false, tint: 0x3f7a5a });
  // the Musee Mecanique, in the end of Pier 45's shed over against the submarine: its board over the doors, three of its penny machines beside them
  k.hard.piece(-197.56, -357.32, 1.9, 0.89, (a) => { const D = smooth(0x7a1c22), Y = smooth(0xe8b92e); a.box(D, 3.7, 0.4, 0.06, 0, 1.72).box(Y, 3.78, 0.035, 0.08, 0, 1.7).box(Y, 3.78, 0.035, 0.08, 0, 2.1).text(Y, 'MUSEE MECANIQUE', 0.24, 0, 1.81, 0.034, 0.02); }, 0);
  for (const [i, d] of [[-1, 0], [0, 0.03], [1, 0]]) k.hard.piece(-197.56 + 0.777 * (0.42 + d) + 0.629 * i * 0.5, -357.32 + 0.629 * (0.42 + d) - 0.777 * i * 0.5, 0.25, 0.89, (a) => { const W = smooth([0x6a4326, 0xa8322a, 0x2f6a4a][i + 1]), Y = smooth(0xd8a93a); a.box(W, 0.3, 0.2, 0.24).box('glassWarm', 0.26, 0.24, 0.2, 0, 0.2).box(W, 0.32, 0.06, 0.26, 0, 0.44).box(Y, 0.2, 0.04, 0.02, 0, 0.45, 0.135).box(Y, 0.05, 0.05, 0.02, 0.07, 0.11, 0.125); for (const x of [-0.13, 0.13]) a.box(W, 0.03, 0.24, 0.03, x, 0.2, 0.105); });
  // 101 California's corner: granite boxes in steps up to the glass, flowers in every one
  { const T = k.frame(108.3, -4.5, R), G = 0xb09c90, C = [BLOOMS.red, BLOOMS.white, BLOOMS.yellow, BLOOMS.pink]; [[0, 0.2, [-1.9, -0.75, 0.4, 1.55]], [0.75, 0.38, [0.1, 1.25]], [1.5, 0.56, [1.45]]].forEach(([v, h, us], i) => us.forEach((u, j) => {
    T.hard(u, v, 0.6, 0, (a) => a.box(G, 0.82, h - 0.05, 0.52).box(G, 0.9, 0.05, 0.6, 0, h - 0.05).box(smooth(0x4a3b2c), 0.78, 0.012, 0.48, 0, h));
    for (let q = 0; q < 6; q++) { const p = u + (q - 2.5) * 0.12, r = v + (q % 2 ? 0.1 : -0.1); T.bush(p, r, 0.14, 0.16, LEAFS.light, { y: h - 0.02, n: 4 }).bush(p, r, 0.14, 0.18, C[(i + j) % 4], { y: h, flower: 1, n: 4, card: 0.55 }); } })); }
  // Fay Park: its two white summerhouses in the loops of the walk, roses below the terrace
  for (const [i, x, z] of [[0, -236.4, -218.4], [1, -234.15, -218.65]]) k.place('fay_gazebo_' + i, x, z, R, [0.8, 0.8, 0.95], (a) => {
    const W = smooth(0xeceae2), n = 8, P = (r, y, j) => [Math.sin((j + 0.5) / n * TAU) * r, y, Math.cos((j + 0.5) / n * TAU) * r]; a.cyl(W, 0.4, 0.42, 0.07, 8).lathe(smooth(0xc9cbc6), [[0.46, 0.64], [0.3, 0.78], [0, 0.88]], 8, 0, 0, 0, { flat: 1 }).lathe(W, [[0, 0.62], [0.46, 0.64]], 8).ball(W, 0.03, 0, 0.9, 0, 1, 1.3, 1, 5);
    for (let j = 0; j < n; j++) { a.limb(W, P(0.38, 0.07, j), P(0.38, 0.64, j), 0.016, 0.016, 4).limb(W, P(0.38, 0.57, j), P(0.38, 0.57, j + 1), 0.018, 0.018, 4); if (j % 4 === 1) continue; a.limb(W, P(0.38, 0.24, j), P(0.38, 0.24, j + 1), 0.012, 0.012, 4).limb(W, P(0.38, 0.08, j), P(0.38, 0.24, j + 1), 0.007, 0.007, 3).limb(W, P(0.38, 0.24, j), P(0.38, 0.08, j + 1), 0.007, 0.007, 3); }
  }, { name: 'Fay Park', hp: 24, soft: true, tint: 0xeceae2 });
  { const T = k.frame(-235.6, -221.9, R); for (let i = 0; i < 24; i++) { const u = -2.2 + (i % 12) * 0.4, v = i < 12 ? 0 : 0.95; k.paved(...T.w(u, v), 0.15) || T.bloom(u, v, 0.15, 0.24, LEAFS.dark, [BLOOMS.pink, BLOOMS.red, BLOOMS.white, BLOOMS.yellow][i % 4], 5); } }
  // the ball field of Victoria Manalo Draves Park, home by its south corner
  k.diamond(k, -18.1, 363.9, 0.785, 6, 6, 0, [-1, 1]);
}
