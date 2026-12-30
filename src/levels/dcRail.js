// Washington's railway: the main line from the Long Bridge across Southwest on its bank and girders, L'Enfant station's platform, the branch
// to the First Street Tunnel, the Yellow Line's bridge over the river, the tracks behind Union Station. (The trains: dcTrains.js.)
// Where it runs: assets/levels/dc_rail.json (tools/build_dc_rail.py). Units: .2 u a metre along the ground; the way itself .27, as wide as the
// bed allows beside the city's cars. +X east, -Z north.
import { words } from './dcMason.js';
import { tube, IRON } from './dcSites.js';
import { trains } from './dcTrains.js';

/** What the map's kit had put on the beds. */
export const OFF_THE_LINE = new Set(['fill_b41', 'fill_b77', 'fill_b78', 'fill_b79', 'fill_b108', 'fill_b30', 'fill_b37', 'fill_b38', 'block_b378', 'block_b492', 'block_b493', 'block_b497', 'b1703', 'b1671']);
// (the lanes beside the line, as narrow as they are: at the game's least width for a street they ran under it)
const BESIDE = { road_1549: [3, 0.9], road_1829: [3, 0.9], road_1601: [3, 0.9], road_1509: [3, 0.9], road_1607: [3, 0.5], road_1599: [3, -0.2] };
export function clearTheLine(layout) {
  layout.landmarks = layout.landmarks.filter((l) => !OFF_THE_LINE.has(l.id)); layout.buildings = layout.buildings.filter((l) => !OFF_THE_LINE.has(l.id));
  for (const r of layout.roads) if (BESIDE[r.id]) { const [w, dz] = BESIDE[r.id]; r.width = w; r.points = r.points.map(([x, z], i) => (i === 0 || i === r.points.length - 1 ? [x, z + dz * 0.8] : [x, z + dz])); }
}
/** Is (x, z) in the yard behind Union Station? */
export const inYard = (x, z, pad = 0) => { const t = (x - 416.4) * 0.959 + (z + 230.4) * 0.284; return z < -223 + pad && t > -0.4 - pad && t < 15 + pad + (z < -254 ? 3.6 : 0) && (x - 416.4) * 0.284 - (z + 230.4) * 0.959 > -0.4 - pad; };

export const TOP = 0.18, GAUGE = 0.195; // (the rails over the bed; half their distance)
const TIE = 0x3d342c, RUSTY = 0x5b4b40, SHINE = 0xb4b8ba, GIRDER = 0x3c3f40, OXIDE = 0x5a413b, STONE = 'granite', CONC = 'concrete';

/** What runs along a line of points with their right-hand normals: quads from point i to the next. */
class Along {
  constructor(P, R) { this.P = P; this.R = R; }
  at(i, o, y) { const p = this.P[i], r = this.R[i]; return [p[0] + r[0] * o, p[2] + y, p[1] + r[1] * o]; }
  /** Upright, facing right (e 1) or left (-1), at o from the middle, y0 to y1 over the bed (y0 null: from the ground). */
  side(m, mat, i, j, e, o, y0, y1, u = 0) {
    const lo = (k) => (y0 === null ? -this.P[k][2] : y0), a = this.at(i, o, lo(i)), b = this.at(j, o, lo(j)), c = this.at(j, o, y1), d = this.at(i, o, y1);
    if (e > 0) m.quad(mat, a, b, c, d, false, u); else m.quad(mat, b, a, d, c, false, u); return this;
  }
  flat(m, mat, i, j, o0, o1, y, down = false) { const a = this.at(i, o0, y), b = this.at(i, o1, y), c = this.at(j, o1, y), d = this.at(j, o0, y); if (down) m.quad(mat, d, c, b, a); else m.quad(mat, a, b, c, d); return this; }
  pic(m, name, i, j, o0, o1, y) { m.panel(name, this.at(i, o0, y), this.at(i, o1, y), this.at(j, o1, y), this.at(j, o0, y)); return this; }
  /** A bar w wide about o, from y0 to y1. */
  bar(m, mat, i, j, o, w, y0, y1, under = false) {
    this.side(m, mat, i, j, 1, o + w / 2, y0, y1).side(m, mat, i, j, -1, o - w / 2, y0, y1).flat(m, mat, i, j, o - w / 2, o + w / 2, y1); if (under) this.flat(m, mat, i, j, o - w / 2, o + w / 2, y0, true); return this;
  }
  /** f about point i (and t of the way to the next), x along the line and z to its right. */
  put(m, i, t, f, y = 0) {
    const last = i >= this.P.length - 1, k = last ? i - 1 : i, a = this.P[k], b = this.P[k + 1], q = last ? 1 : t;
    m.at(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), f, a[2] + (b[2] - a[2]) * q + y); return this;
  }
}
const normals = (P) => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
/** The way: ballast, sleepers and two rails, for a track at o from the middle. */
function track(A, m, i, j, o, bare = false) {
  const { P } = A, l = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]);
  if (!bare) A.pic(m, 'ballast', i, j, o - 0.6, o + 0.6, 0.1);
  if (m.far) A.flat(m, TIE, i, j, o - 0.3, o + 0.3, 0.12); else for (let k = 0, n = Math.max(1, Math.round(l / 0.3)); k < n; k++) A.put(m, i, (k + 0.5) / n, () => m.box(TIE, 0.09, 0.035, 0.68, 0, 0.098, o, 'nsb'));
  for (const s of [-1, 1]) { if (m.far) A.flat(m, SHINE, i, j, o + s * GAUGE - 0.03, o + s * GAUGE + 0.03, 0.15); else A.bar(m, RUSTY, i, j, o + s * GAUGE, 0.05, 0.12, TOP - 0.012).flat(m, SHINE, i, j, o + s * GAUGE - 0.017, o + s * GAUGE + 0.017, TOP); }
}
const rod = (m, a, b, r = 0.012, c = IRON) => tube(m, c, [a, b], r, 3);

/** Builds it all. S: dcSites.js; J: dc_rail.json. */
export function buildRail(S, J) {
  const { c } = S, lite = !!S.lite, B = c.L?.bounds || { minX: -476.6, maxX: 476.6, minZ: -276.4, maxZ: 276.4 }, on = c.onStreet || (() => false), beds = {};
  const inside = (x, z) => x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ, keyOf = (x, z) => (lite ? 'rail' : 'rail' + Math.floor((x + 480) / 240) + (z > 240 ? 's' : z < -200 ? 'n' : ''));
  /** A length of line from point i to j (of D's), as a structure: a kaiju wades through it, and the trains go down with it. */
  const length = (D, i, j, id, name, h, make, o = {}) => {
    const { A } = D, a = D.P[i], b = D.P[j], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), w = D.hw * 2 + 0.3;
    const f = (m) => m.at(0, 0, -ry, () => m.at(-x, -z, 0, () => make(m, A, i, j)));
    if (!inside(x, z)) { S.still(keyOf(x, z), x, z, ry, 2.6, f); return; }
    const q = S.put(id, name, x, z, [l, w, h], f, { ry, hp: o.hp || 3, tile: keyOf(x, z), H: 2.6, tint: o.tint || 0xa49a8c, phone: true }); if (!q) return;
    q.isBridge = true; q.obb = { hw: l / 2, hd: w / 2, c: Math.cos(ry), s: Math.sin(ry) }; q.onWater = !!c.isWater?.(x, z); for (let k = i; k < j; k++) D.of[k] = q;
  };
  const parts = (n, most) => { const k = Math.max(1, Math.round(n / most)); return Array.from({ length: k }, (_, i) => [Math.round(n * i / k), Math.round(n * (i + 1) / k)]); };
  for (const d of J.decks) {
    const P = d.p, D = beds[d.id] = { ...d, P, A: new Along(P, normals(P)), of: new Array(P.length).fill(null), s: [0] }; for (let i = 1; i < P.length; i++) D.s.push(D.s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const runs = []; for (let i = d.join ? d.join - 1 : 0; i < P.length - 1; i++) { const k = d.k[i]; if (runs.length && runs.at(-1)[0] === k) runs.at(-1)[2] = i + 1; else runs.push([k, i, i + 1]); }
    runs.forEach(([k, i0, i1], q) => {
      const metro = d.id === 'yellow', prev = runs[q - 1]?.[0], next = runs[q + 1]?.[0], high = (u) => P[i0 + u][2] + 0.4;
      if (k === 't') return;
      if (k === 'b') for (const [u, v] of parts(i1 - i0, 6)) length(D, i0 + u, i0 + v, 'block_railway', null, high(u), (m, A, i, j) => bank(m, A, i, j, D, metro, { from: i === i0 && prev === 's', to: j === i1 && next === 's' }), { tint: 0xa8a298 });
      if (k === 's') for (const [u, v] of parts(i1 - i0, 7)) length(D, i0 + u, i0 + v, 'block_railway', null, high(u), (m, A, i, j) => span(m, A, i, j, D, metro, on, i > i0), { tint: 0x4a4a48 });
      if (k === 'w') for (const [u, v] of parts(i1 - i0, metro ? 8 : 5)) length(D, i0 + u, i0 + v, metro ? 'yellow_line_bridge' : 'long_bridge', metro ? 'Yellow Line Bridge' : 'Long Bridge', high(u), (m, A, i, j) => (metro ? box : river)(m, A, i, j, D), { tint: metro ? 0xc0bbb0 : OXIDE, hp: 6 });
      if (next === 't') mouth(S, D, i1, 1, keyOf); if (prev === 't') mouth(S, D, i0, -1, keyOf);
    });
    if (d.id === 'main') mouth(S, D, P.length - 1, 1, keyOf, 'virginia_avenue_tunnel', 'Virginia Avenue Tunnel');
    if (d.id === 'branch') mouth(S, D, P.length - 1, 1, keyOf, 'first_street_tunnel', 'First Street Tunnel');
    if (d.id === 'yellow') mouth(S, D, P.length - 1, 1, keyOf);
  }
  station(S, beds.main, keyOf); yard(S, J.yard);
  if (!S.dry) S.later.push(() => trains(S, beds, J.yard));
  return beds;
}
/** On a bank between walls: concrete, a granite coping, a fence. */
function bank(m, A, i0, i1, D, metro, end) {
  const { hw } = D, { P } = A, H = P[i0][2];
  for (let i = i0; i < i1; i++) {
    const j = i + 1;
    if (metro) A.flat(m, CONC, i, j, -hw, hw, 0.08); for (const o of D.tracks) track(A, m, i, j, o, metro);
    for (const e of [-1, 1]) {
      A.side(m, CONC, i, j, e, e * hw, null, 0.12, i * 1.5).bar(m, STONE, i, j, e * (hw - 0.02), 0.17, 0.1, 0.2);
      if (m.far || H < 0.7) continue;
      A.put(m, i, 0.5, () => m.box(CONC, 0.16, H + 0.1, 0.08, 0, -H, e * hw, 'tb')).bar(m, IRON, i, j, e * (hw - 0.02), 0.02, 0.44, 0.46).bar(m, IRON, i, j, e * (hw - 0.02), 0.016, 0.31, 0.326).put(m, i, 0, () => m.box(IRON, 0.03, 0.28, 0.03, 0, 0.19, e * (hw - 0.02), 'b'));
    }
  }
  for (const [f, i, s] of [[end.from, i0, -1], [end.to, i1, 1]]) if (f && H > 0.7) A.put(m, i, 0, () => { // (an abutment)
    m.box(STONE, 0.5, H - 0.42, hw * 2 + 0.36, -s * 0.12, -H, 0, 't').box(STONE, 0.62, 0.12, hw * 2 + 0.5, -s * 0.12, -0.44, 0);
    for (const e of [-1, 1]) m.box(STONE, 0.42, H + 0.42, 0.42, -s * 0.3, -H, e * (hw + 0.02)).box(STONE, 0.52, 0.08, 0.52, -s * 0.3, 0.42, e * (hw + 0.02));
  });
}
/** Over a street: two plate girders, the way on a floor between them, a steel bent where there is room for one. */
function span(m, A, i0, i1, D, metro, on, bent) {
  const { hw } = D, { P } = A, col = metro ? CONC : GIRDER;
  for (let i = i0; i < i1; i++) {
    const j = i + 1; for (const t of D.tracks) track(A, m, i, j, t);
    A.flat(m, 0x2a2a29, i, j, -hw, hw, -0.3, true);
    for (const e of [-1, 1]) {
      A.bar(m, col, i, j, e * hw, 0.05, -0.42, 0.34, true).bar(m, col, i, j, e * hw, 0.17, 0.33, 0.365, true).bar(m, col, i, j, e * hw, 0.17, -0.45, -0.415, true);
      if (!m.far) for (let k = 0; k < 3; k++) A.put(m, i, (k + 0.5) / 3, () => m.box(col, 0.025, 0.74, 0.055, 0, -0.41, e * (hw + 0.05), 'tb'));
    }
    if (!m.far) for (const k of [0.25, 0.75]) A.put(m, i, k, () => m.box(0x323433, 0.06, 0.14, hw * 2, 0, -0.44, 0, 'ns'));
  }
  if (bent) for (const t of [0, 1, -1, 2, -2, 3]) {
    const i = i0 + t; if (i < 1 || i > P.length - 2 || [-1, 1].some((e) => { const q = A.at(i, e * (hw - 0.12), 0); return on(q[0], q[2], 0.1); })) continue;
    const H = P[i][2]; A.put(m, i, 0, () => {
      for (const e of [-1, 1]) { m.box(col, 0.2, H - 0.62, 0.2, 0, -H, e * (hw - 0.12), 'tb').box(STONE, 0.42, 0.16, 0.42, 0, -H, e * (hw - 0.12)); if (!m.far) rod(m, [0, 0.25 - H, e * (hw - 0.12)], [0, -0.75, -e * (hw - 0.12)], 0.022); }
      m.box(col, 0.24, 0.2, hw * 2 + 0.1, 0, -0.62, 0);
    });
    break;
  }
}
/** The Long Bridge: rusty plate girders on granite piers with cutwaters, and the old swing span's trusses. */
const SWING = [-165.5, 320, 9.2];
function river(m, A, i0, i1, D) {
  const { hw } = D, { P } = A, off = (k) => Math.hypot(P[k][0] - SWING[0], P[k][1] - SWING[1]);
  for (let i = i0; i < i1; i++) {
    const j = i + 1, near = off(i) < SWING[2]; for (const t of D.tracks) track(A, m, i, j, t); A.flat(m, 0x2c2624, i, j, -hw, hw, -0.3, true);
    for (const e of [-1, 1]) {
      A.bar(m, OXIDE, i, j, e * hw, 0.06, near ? -0.3 : -0.52, near ? 0.1 : 0.4, true).bar(m, OXIDE, i, j, e * hw, 0.2, near ? 0.09 : 0.39, near ? 0.13 : 0.43, true);
      if (!m.far) for (let k = 0; k < 3; k++) A.put(m, i, (k + 0.5) / 3, () => m.box(OXIDE, 0.028, near ? 0.38 : 0.9, 0.06, 0, near ? -0.29 : -0.51, e * (hw + 0.05), 'tb'));
      if (!near) continue;
      const up = (q, k) => [q[0], q[1] + 1.75 + 0.5 * Math.max(0, 1 - off(k) / 5), q[2]], a = A.at(i, e * hw, 0.1), b = A.at(j, e * hw, 0.1), t0 = up(a, i), t1 = up(b, j);
      for (const [p, q, r] of [[a, t0, 0.055], [t0, t1, 0.075], i % 2 ? [a, t1, 0.05] : [t0, b, 0.05]]) tube(m, OXIDE, [p, q], r, 4);
      if (e > 0) { const f = up(A.at(i, -hw, 0.1), i); tube(m, OXIDE, [t0, f], 0.04, 4); if (!m.far) tube(m, OXIDE, [t1, f], 0.025, 3); }
    }
  }
  const H = P[i0][2], w = 0.95, k = hw + 0.35; A.put(m, i0, 0, () => {
    m.box(STONE, w * 1.25, 0.5, k * 2, 0, -H - 0.1, 0, 'b').box(STONE, w, H - 0.92, k * 2, 0, 0.3 - H, 0, 'b').box(STONE, w * 1.2, 0.14, k * 2 + 0.3, 0, -0.64, 0);
    for (const e of [-1, 1]) m.lathe(STONE, [[w * 0.62, -H - 0.1], [w * 0.6, 0.4 - H], [w * 0.5, 0.42 - H], [w * 0.48, -0.6], [0.001, -0.55]], m.far ? 5 : 8, 0, e * k);
  });
}
/** The Yellow Line's bridge: a pale concrete girder with a parapet, one round-ended pier to a span. */
function box(m, A, i0, i1, D) {
  const { hw } = D, { P } = A, C = CONC;
  for (let i = i0; i < i1; i++) {
    const j = i + 1; A.flat(m, C, i, j, -hw, hw, 0.08).flat(m, C, i, j, -0.72, 0.72, -0.62, true); for (const t of D.tracks) track(A, m, i, j, t, true);
    for (const e of [-1, 1]) {
      A.side(m, C, i, j, e, e * hw, -0.12, 0.3, i * 1.5).side(m, C, i, j, -e, e * (hw - 0.09), 0.08, 0.3).flat(m, C, i, j, e > 0 ? hw - 0.09 : -hw, e > 0 ? hw : 0.09 - hw, 0.3).side(m, C, i, j, e, e * 0.72, -0.62, -0.12, i * 1.5).flat(m, C, i, j, e > 0 ? 0.72 : -hw, e > 0 ? hw : -0.72, -0.12, true).bar(m, 0xd9d2b8, i, j, e * 1.02, 0.06, 0.12, 0.2);
      if (!m.far) A.bar(m, 0x8f9496, i, j, e * (hw - 0.045), 0.016, 0.42, 0.436).put(m, i, 0, () => m.box(0x8f9496, 0.02, 0.13, 0.02, 0, 0.3, e * (hw - 0.045), 'b'));
    }
  }
  const H = P[i0][2]; if (H > 1.2) A.put(m, i0, 0, () => { m.box(C, 0.5, H - 0.7, 1.0, 0, -H - 0.1, 0, 'tb').box(C, 0.62, 0.14, 1.7, 0, -0.78, 0); for (const e of [-1, 1]) m.lathe(C, [[0.25, -H - 0.1], [0.25, -0.76]], 7, 0, e * 0.5); });
}
/** A tunnel's mouth, across the line's end at point i (dir 1: the line goes on into it that way). */
function mouth(S, D, i, dir, keyOf, id = 'block_portal', name = null) {
  const p = D.P[i], q = D.P[i - dir], l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], h = p[2], deep = 2.6, metro = D.id === 'yellow', W = D.hw * 2 + 1.5, T = h + 2.05;
  const x = p[0] - d[0] * deep / 2, z = p[1] - d[1] * deep / 2;
  S.put(id, name, x, z, [deep, W, T], (m) => { // (its front to +x)
    const f = deep / 2, w = D.hw + 0.12, mat = metro ? CONC : STONE, DIM = 0x15171a;
    m.box(mat, deep, T, 0.62, 0, 0, w + 0.31, 't').box(mat, deep, T, 0.62, 0, 0, -w - 0.31, 't').box(mat, deep, T - h - 1.62, w * 2, 0, h + 1.62, 0, 'tns').box(mat, 0.14, 0.18, W + 0.2, f + 0.03, T - 0.2, 0).box(mat, deep + 0.12, 0.13, W + 0.12, 0, T, 0).box(mat, 0.3, T, w * 2, -f + 0.15, 0, 0, 'ns');
    if (h > 0.3) m.box(CONC, deep - 0.3, h + 0.1, w * 2, 0.15, 0, 0, 'nsw');
    m.wall(0x0b0c0d, [-f + 0.32, w], [-f + 0.32, -w], h, h + 1.62).wall(DIM, [-f, -w + 0.01], [f - 0.35, -w + 0.01], h, h + 1.6).wall(DIM, [f - 0.35, w - 0.01], [-f, w - 0.01], h, h + 1.6).quad(DIM, [-f, h + 1.6, -w], [f - 0.3, h + 1.6, -w], [f - 0.3, h + 1.6, w], [-f, h + 1.6, w]).quad(DIM, [-f, h + 0.12, w], [f, h + 0.12, w], [f, h + 0.12, -w], [-f, h + 0.12, -w]);
    if (!m.far && !metro) { m.box(0x2d3032, 0.03, 0.03, W, f - 0.1, T + 0.42, 0); for (let k = -4; k <= 4; k++) m.box(0x2d3032, 0.03, 0.3, 0.03, f - 0.1, T + 0.13, k * W / 9); m.box(mat, 0.1, 0.32, 1.5, f + 0.03, T - 0.62, 0); }
    if (name) m.pic(words(name.toUpperCase(), '#5a564e', '#c6c4be', { font: '600 %px Georgia, serif' }), [f + 0.085, 0.72], [f + 0.085, -0.72], T - 0.58, T - 0.36);
  }, { ry: Math.atan2(-d[1], d[0]), hp: 60, whole: true, tile: keyOf(x, z), H: 4, tint: 0xb6b0a4, phone: true });
}
/** L'Enfant station: one platform on the bank's north side, a gabled roof of dark green steel, white globes, red panels. */
const GREEN = 0x2c3a34, RED = 0x8f2430;
function station(S, D, keyOf) {
  const { P, A, hw } = D, i0 = P.findIndex((p) => p[0] > 146.4 && p[1] < 80), i1 = P.findIndex((p) => p[0] > 170.4 && p[1] < 80), n = 5, W = 1.25; D.stops = [(D.s[i0] + D.s[i1]) / 2];
  for (let k = 0; k < n; k++) {
    const a = A.at(Math.round(i0 + (i1 - i0) * k / n), -hw - W / 2 - 0.02, 0), b = A.at(Math.round(i0 + (i1 - i0) * (k + 1) / n), -hw - W / 2 - 0.02, 0), h = P[i0][2], x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2, L = Math.hypot(b[0] - a[0], b[2] - a[2]), roof = k > 0 && k < n - 1;
    S.put('lenfant_station', "L'Enfant Station", x, z, [L, W, h + 1.75], (m) => {
      m.box(CONC, L, h + 0.22, W, 0, 0, 0).box(0xd8b53a, L, 0.012, 0.13, 0, h + 0.22, W / 2 - 0.08, 'b');
      m.at(0, 0, 0, () => {
        for (const y of [0.16, 0.42]) m.box(IRON, L, 0.025, 0.025, 0, y, -W / 2 + 0.05); if (!m.far) for (let q = 0; q < L / 0.14; q++) m.box(q % 9 > 5 ? RED : IRON, 0.016, 0.28, 0.016, -L / 2 + 0.07 + q * 0.14, 0.15, -W / 2 + 0.05, 'tb');
        if (!roof) { for (const u of [-L / 4, L / 4]) m.lathe(GREEN, [[0.05, 0], [0.024, 0.1], [0.018, 0.86]], 6, u, -0.35).lathe(0xf0ead8, [[0.03, 0.86], [0.085, 0.95], [0.07, 1.04], [0.001, 1.09]], 8, u, -0.35); return; }
        for (const u of [-L / 3, 0, L / 3]) {
          m.box(GREEN, 0.07, 1.18, 0.07, u, 0, -0.12, 'tb').box(GREEN, 0.05, 0.05, W + 0.1, u, 1.14, 0); for (const e of [-1, 1]) rod(m, [u, 0.82, -0.12], [u, 1.12, -0.12 + e * 0.42], 0.018, GREEN);
          if (!m.far) for (const e of [-1, 1]) rod(m, [u, 1.18, e * W / 2], [u, 1.52, 0], 0.018, GREEN);
          m.lathe(0xf4eeda, [[0.001, 0.86], [0.075, 0.92], [0.075, 0.99], [0.001, 1.06]], m.far ? 5 : 9, u + 0.6, 0.12); rod(m, [u + 0.6, 1.05, 0.12], [u + 0.6, 1.16, 0.12], 0.01);
        }
        for (const e of [0, Math.PI]) m.at(0, 0, e, () => { // (one slope of the roof and its underside, the other)
          const o = W / 2 + 0.14; m.quad(0x5d655f, [-L / 2, 1.18, o], [L / 2, 1.18, o], [L / 2, 1.56, 0], [-L / 2, 1.56, 0]).quad(0xc9c7be, [-L / 2, 1.53, 0], [L / 2, 1.53, 0], [L / 2, 1.15, o], [-L / 2, 1.15, o]).box(GREEN, L, 0.06, 0.04, 0, 1.14, o);
        });
        const s = words("L'Enfant", '#22262a', '#f0eee6', { font: '600 %px Georgia, serif', edge: '#8f2430' }); m.box(RED, 0.34, 0.5, 0.08, -L / 3, 0.02, -0.12); for (const f of [0, Math.PI]) m.at(-L / 3, -0.12, f, () => m.pic(s, [-0.27, 0.05], [0.27, 0.05], 0.72, 0.92));
        m.box(0x5a4a3a, 0.62, 0.03, 0.18, 0.6, 0.16, -0.3).box(IRON, 0.03, 0.16, 0.14, 0.36, 0, -0.3).box(IRON, 0.03, 0.16, 0.14, 0.84, 0, -0.3).lathe(0x2f5fa8, [[0.07, 0], [0.075, 0.26], [0.001, 0.29]], 8, 1.5, -0.3);
      }, h + 0.22);
    }, { ry: Math.atan2(-(b[2] - a[2]), b[0] - a[0]), hp: 40, whole: true, tile: keyOf(x, z), H: 3, tint: 0x8c918c, phone: true });
  }
}
/** Behind Union Station: seven tracks at the city's own height, their platforms' long white roofs, portals with the wires. */
function yard(S, Y) {
  const key = S.lite ? 'rail' : 'rail3n', u = Y.u, ry = Math.atan2(-u[1], u[0]), T0 = Y.tracks[0], at = (t, s) => [T0.a[0] + 0.959 * (t - T0.t) + u[0] * (s - 1.2), T0.a[1] + 0.284 * (t - T0.t) + u[1] * (s - 1.2)], [ox, oz] = at(7, 60);
  if (!S.dry) S.still(key, ox, oz, ry, 2.6, (m) => { // (x along the tracks from -60, z to the right of the way out)
    const bed = (s0, s1, t0, t1) => { const n = Math.round((t1 - t0) / 1.9), w = (t1 - t0) / n; for (let s = s0; s < s1; s += 3) for (let i = 0; i < n; i++) { const t = t0 + i * w - 7, e = Math.min(s1, s + 3) - 60; m.panel('ballast', [s - 60, 0.048, t + w], [e, 0.048, t + w], [e, 0.048, t], [s - 60, 0.048, t]); } };
    bed(0, 24, -0.2, 14.6); bed(24, 120, -0.2, 18.4);
    for (const T of Y.tracks) {
      const z = T.t - 7; if (!m.far) for (let s = 1.3; s < 62; s += 0.32) m.box(TIE, 0.09, 0.03, 0.68, s - 60, 0.045, z, 'nsb'); for (const e of [-1, 1]) m.box(RUSTY, 118, 0.06, 0.05, 0, 0.05, z + e * GAUGE, 'b', SHINE);
      m.box(0x9a2a24, 0.3, 0.32, 0.6, -58.9, 0.05, z, 'b').box(0xe8e4da, 0.32, 0.1, 0.62, -58.9, 0.2, z, 'b');
    }
    for (const t of [15.6, 16.9]) for (const e of [-1, 1]) m.box(RUSTY, 84, 0.06, 0.05, 18, 0.05, t - 7 + e * GAUGE, 'b', SHINE);
  });
  for (const p of Y.platforms) for (let k = 0; k < 6; k++) {
    const L = 6, s = k * L + L / 2, x = p.a[0] + u[0] * s, z = p.a[1] + u[1] * s, o = p.w / 2 + 0.06;
    S.put('union_station_platforms', 'Union Station', x, z, [L, p.w, 1.6], (m) => {
      m.box(CONC, L, 0.3, p.w, 0, 0, 0); for (const e of [-1, 1]) m.box(0xd8b53a, L, 0.012, 0.12, 0, 0.3, e * (p.w / 2 - 0.07), 'b');
      for (const q of [-L / 3, 0, L / 3]) { m.box(0x55595a, 0.09, 1.14, 0.09, q, 0.3, 0, 'tb'); for (const e of [-1, 1]) rod(m, [q, 1.16, 0], [q, 1.42, e * 0.5], 0.02); if (!m.far) m.box(0xf4f0e2, 0.6, 0.03, 0.08, q + 0.7, 1.36, 0); }
      for (const e of [0, Math.PI]) m.at(0, 0, e, () => m.quad(0xdcdcd6, [-L / 2, 1.52, o], [L / 2, 1.52, o], [L / 2, 1.44, 0], [-L / 2, 1.44, 0]).quad(0xb9bab4, [-L / 2, 1.42, 0], [L / 2, 1.42, 0], [L / 2, 1.46, o], [-L / 2, 1.46, o]).box(0xcfcfc8, L, 0.09, 0.03, 0, 1.43, o));
      if (k % 2) m.box(0x5a4a3a, 0.7, 0.03, 0.18, 1.0, 0.46, 0).box(IRON, 0.5, 0.16, 0.05, 1.0, 0.3, 0, 'tb'); else { const g = words('TRACKS', '#f2f2ee', '#1f3a63'); m.box(0x1f3a63, 0.62, 0.15, 0.05, -1.1, 1.1, 0); for (const f of [0, Math.PI]) m.at(-1.1, 0, f, () => m.pic(g, [-0.3, 0.03], [0.3, 0.03], 1.11, 1.24)); }
    }, { ry, hp: 12, tile: key, H: 2, tint: 0xd0d0c8, phone: true });
  }
  for (const s of [9, 22, 34]) { const [x, z] = at(7, s); S.put('block_catenary', null, x, z, [0.4, 14.8, 2.3], (m) => {
    const C = 0x4b4f50; for (const e of [-1, 1]) m.box(C, 0.13, 2.3, 0.13, 0, 0, e * 7.2, 'b'); for (const y of [2.0, 2.24]) m.box(C, 0.05, 0.05, 14.4, 0, y, 0); if (!m.far) for (let k = 0; k < 24; k++) rod(m, [0, k % 2 ? 2.24 : 2.02, -7.2 + k * 0.6], [0, k % 2 ? 2.02 : 2.24, -6.6 + k * 0.6], 0.014, C);
    for (const T of Y.tracks) { m.box(C, 0.03, 0.34, 0.03, 0, 1.68, T.t - 7); if (!m.far) rod(m, [-6.3, 1.68, T.t - 7], [6.3, 1.68, T.t - 7], 0.01); }
  }, { ry, hp: 6, soft: true, tile: key, H: 3, tint: 0x4b4f50 }); }
}
