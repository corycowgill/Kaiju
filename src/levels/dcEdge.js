// The first row beyond the map's north, east and south edges (assets/levels/dc_edge.json, made by tools/build_dc_edge.py): the streets run on
// to I Street, to Third Street and to P Street, and the other halves of the blocks stand there as houses, offices downtown, terraces on the
// Hill and, in the south, what is there: the walk-ups of Southwest, the ballpark, the Navy Yard's flats; by the hands that built those inside. No one can walk
// there, but a kaiju at the edge reaches the nearest of them with its arms and its fire: those are houses like any other, that are hurt and fall. The rest is to look at. +X east, -Z north.
import { Q_LOW } from '../quality.js';
import { Mason, material, turn, rect, grow } from './dcMason.js';
import { STYLES } from './dcBlocks.js';
import { terrace } from './dcTown.js';

const LOOKS = [['old', { m: 'cream' }], ['grid', { m: 'buff', w: 0.66 }], ['ribbon', { m: 'pale' }], ['old', { m: 'brick', trim: 'lime' }], ['curtain', {}], ['grid', { m: 'cream', w: 0.6 }], ['flats', { m: 'tanbrick' }], ['ribbon', { m: 'concrete' }]];

/** The streets of the row, as the layout's others, before they are laid. */
export function edgeRoads(L) { for (const r of L.edge.roads) L.roads.push({ ...r, beyond: true }); }

/** The ballpark by the Anacostia (Nationals Park): its bowl round the field, open to the north, home plate in the southwest. ring, field: about (x, z) = C. */
function ballpark(m, ring, field) {
  const N = 44, C = [0, 0], ray = (R, a) => { const c = Math.cos(a), s = -Math.sin(a); let best = 0; R.forEach((p, i) => { const q = R[(i + 1) % R.length], ex = q[0] - p[0], ez = q[1] - p[1], d = c * ez - s * ex; if (Math.abs(d) < 1e-9) return; const t = (p[0] * ez - p[1] * ex) / d, u = (p[0] * s - p[1] * c) / d; if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t); }); return best; };
  const at = [], NAVY = 0x2b3f66, SEAT = 0x345083, WHITE = 0xe6e6e2;
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, r0 = ray(field, a), r1 = Math.min(Math.max(ray(ring, a), r0 + 4.5), 26), north = Math.max(0, Math.min(1, (Math.sin(a) - 0.35) / 0.3)); // (low where the outfield looks out to the Capitol)
    at.push({ c: Math.cos(a), s: -Math.sin(a), r0, r1: r1 - north * Math.min(3, (r1 - r0) * 0.3), h: 5.4 - north * 3.3 });
  }
  const P = (o, r, y) => [o.c * r, y, o.s * r], up = (k, A, B, r0, y0, r1, y1) => m.quad(k, P(A, r0(A), y0(A)), P(A, r1(A), y1(A)), P(B, r1(B), y1(B)), P(B, r0(B), y0(B))), inw = (k, A, B, r, y0, y1) => m.quad(k, P(B, r(B), y0(B)), P(A, r(A), y0(A)), P(A, r(A), y1(A)), P(B, r(B), y1(B)));
  const w = (k) => (o) => o.r0 + (o.r1 - o.r0) * k, y = (k) => (o) => k * o.h, K = (v) => () => v;
  for (let i = 0; i < N; i++) {
    const A = at[i], B = at[i + 1];
    inw(0x24442f, A, B, w(0), K(0), K(0.42)); up(SEAT, A, B, w(0), K(0.42), w(0.42), y(0.32)); inw(WHITE, A, B, w(0.42), y(0.32), y(0.4)); inw('dark', A, B, w(0.42), y(0.4), y(0.52));
    up(NAVY, A, B, w(0.36), y(0.54), w(0.74), y(0.86)); inw(WHITE, A, B, w(0.36), y(0.48), y(0.56)); inw(NAVY, A, B, w(0.74), y(0.86), y(0.93)); up(WHITE, A, B, w(0.62), y(0.96), w(1), y(1)); inw(WHITE, A, B, w(0.62), y(0.93), y(0.96));
    const a = [A.c * A.r1, A.s * A.r1], b = [B.c * B.r1, B.s * B.r1], h = Math.min(A.h, B.h); m.wall('lime', a, b, 0, h * 0.24); m.strip('blue', a, b, h * 0.24, h * 0.52); m.wall('lime', a, b, h * 0.52, h * 0.6); m.strip('pale', a, b, h * 0.6, h * 0.86); m.quad(WHITE, [a[0], h * 0.86, a[1]], [b[0], h * 0.86, b[1]], [b[0], B.h, b[1]], [a[0], A.h, a[1]]);
  }
  const F = turn(field), home = [-7.7, 10.9], dir = [0.536, -0.844], arc = (x, z, r, n, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (a1 - a0 > 6 ? n : n - 1); return [x + Math.cos(a) * r, z - Math.sin(a) * r]; });
  m.cap(0x8d5f42, [F], 0.05); m.cap(0x4d8a3c, [grow(F, -0.75)], 0.07); const q = (f, s) => [home[0] + dir[0] * f - dir[1] * s, home[1] + dir[1] * f + dir[0] * s];
  for (let k = 0; k < 5; k++) { const t = 9.5 + k * 3; m.quad(0x5a9846, ...[[t, 6.5], [t, -6.5], [t + 1.5, -6.5], [t + 1.5, 6.5]].map(([f, s]) => { const [x, z] = q(f, s); return [x, 0.075, z]; }).reverse()); } // (mown in bands)
  m.cap(0xa56a45, [turn(arc(...q(4.2, 0), 4.6, 16))], 0.085); m.cap(0x4d8a3c, [turn([q(1.3, 0), q(3.95, 2.65), q(6.6, 0), q(3.95, -2.65)])], 0.1); m.disc(0xa56a45, 0.55, 8, ...((c) => [c[0], 0.11, c[1]])(q(3.7, 0)));
  m.at(...((c) => [c[0], c[1]])(q(26.5, -5)), Math.atan2(-dir[0], -dir[1]), () => { for (const s of [-2.6, 2.6]) m.box(0x9da2a6, 0.3, 2.2, 0.3, s, 0, 0, 'tb'); m.box(0x23272d, 7.6, 2.9, 0.5, 0, 2.2, 0); m.wall(0x3f6f9f, [-3.4, 0.27], [3.4, 0.27], 2.6, 4.7); m.wall(0xdfe3e2, [-3.4, 0.28], [3.4, 0.28], 4.76, 4.94); });
  for (const a of [2.85, 3.5, 4.15, 4.85, 5.5, 6.15]) { const o = at[Math.round(a / (Math.PI * 2) * N)], r = o.r0 + (o.r1 - o.r0) * 0.8; m.at(o.c * r, o.s * r, Math.atan2(-o.c, -o.s), () => { m.box(0xc9ccce, 0.22, 2.4, 0.22, 0, o.h, 0, 'b'); m.box(0xeef0ec, 2.6, 1.0, 0.16, 0, o.h + 2.2, 0.1); }); }
}

/** c: { scene, tree(x, z, scale, kind), lawn(ring, y), lite, K: LEVEL_KIT, Building, grid, bounds }; J: dc_edge.json. */
export function buildEdge({ scene, tree, lawn, lite, K, Building, grid, bounds }, J) {
  // (one draw for each part of the edge; REACH: how far out from the map's edge a house still counts as one)
  const cells = new Map(), REACH = 20, put = (x, z, g, own) => { const k = Math.floor((x + 480) / 190) * 16 + Math.floor((z + 310) / 190); let l = cells.get(k); if (!l) cells.set(k, l = new K.OneMesh(material())); l.add(own, g, x, z, own?.obb ? Math.atan2(own.obb.s, own.obb.c) : 0); };
  let n = 0;
  const make = (x, z, ry, H, far, f, stone = 0xb9ab8f) => {
    const m = new Mason(H, far); m.at(0, 0, 0, () => f(m)); const g = m.geometry(), b = g.boundingBox || (g.computeBoundingBox(), g.boundingBox), hw = Math.max(-b.min.x, b.max.x), hd = Math.max(-b.min.z, b.max.z), c = Math.cos(ry), s = Math.sin(ry), aw = 2 * (hw * Math.abs(c) + hd * Math.abs(s)), ad = 2 * (hw * Math.abs(s) + hd * Math.abs(c));
    let own = null; if (grid && Math.max(Math.abs(x) - aw / 2 - bounds.maxX, Math.abs(z) - ad / 2 - bounds.maxZ) < REACH && aw < 30) {
      own = new Building(x, z, aw, ad, Math.min(H, b.max.y), { skipWindows: true }); own._skipBodyIM = true; own.landmarkId = 'block_edge_' + n++; own.pendingGLB = own.landmarkId + ' (procedural)'; own.debrisTint = stone; own.obb = { hw, hd, c, s };
      own.group.matrixAutoUpdate = false; own.group.updateMatrix(); grid.add(own); // (in the grid, where blows find it; not in the city's list, which is of what stands inside the bounds: it is nobody's target)
    }
    if (!own && ry) { const p = g.attributes.position.array, q = g.attributes.normal.array; for (const a of [p, q]) for (let i = 0; i < a.length; i += 3) { const u = a[i], v = a[i + 2]; a[i] = u * c + v * s; a[i + 2] = -u * s + v * c; } }
    put(x, z, g, own);
  };
  // (their windows cut deep only in the walls of brick and stone that one comes close to)
  for (const [X, Z, ring, top, k] of J.houses) { const x = X / 100, z = Z / 100, H = top / 100, [style, o] = LOOKS[k], r = turn(ring.map(([a, b]) => [a / 100, b / 100])); make(x, z, 0, H, lite || Q_LOW || (k !== 0 && k !== 3) || H > 8.8, (m) => STYLES[style](m, r, H, { doors: 0, ...o })); }
  J.rows.forEach(([X, Z, ry, W, D, hm], i) => { const w = W / 100, d = D / 100; make(X / 100, Z / 100, ry / 1, 2.1, true, (m) => terrace(m, rect(-w / 2, -d / 2, w / 2, d / 2), { w, d, hm, room: 0, seed: 4001 + i * 977 }), 0x8b4a3b); });
  for (const [X, Z, ring, top, k] of J.southHouses || []) { const x = X / 100, z = Z / 100, H = top / 100, [style, o] = LOOKS[k], r = turn(ring.map(([a, b]) => [a / 100, b / 100])); make(x, z, 0, H, true, (m) => STYLES[style](m, r, H, { doors: 0, ...o })); }
  if (J.park?.ring) { const [cx, cz] = [393, 331], f = (R) => turn(R.map(([a, b]) => [a / 100 - cx, b / 100 - cz])); make(cx, cz, 0, 5.4, true, (m) => ballpark(m, f(J.park.ring), f(J.park.field))); }
  for (const r of J.southLawns || []) lawn(r.map(([a, b]) => [a / 100, b / 100]), 0.03);
  for (const l of cells.values()) { const o = l.build(scene); if (o) { o.name = 'dc edge'; o.castShadow = false; } }
  [...J.trees, ...(J.southTrees || [])].forEach(([x, z, k], i) => { if (!(lite || Q_LOW) || i % 3 === 0) tree(x / 100, z / 100, 0.72 + (i % 7) * 0.035, k ? 'linden' : 'oak'); });
}
