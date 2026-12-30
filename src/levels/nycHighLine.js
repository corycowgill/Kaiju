// The High Line (New York): the old freight viaduct up the West Side as the park it is, from 17th Street round the rail yard to
// 34th, bay by bay: riveted girders on steel bents, concrete planks that comb into the planting, the rails left lying in it,
// benches that peel up out of the walk, the lawn and seats at 23rd Street, the raised flyover between 25th and 27th, the Spur
// over Tenth Avenue, and the plain gravelled walk round the yard with its self-sown plants. Every bay comes down by itself, with
// all that stands on it. Its line: nycOwn.js (OpenStreetMap contributors, ODbL 1.0); the rest from photographs.
import { LEVEL_KIT as LK } from './chicago.js';
import { quads } from './museumCampus.js';
import { Skin, Quarter, rnd } from './nycKit.js';
import { HIGH_LINE, SPUR } from './nycOwn.js';

const DECK = 1.8, IRON = 0x3d4446, IRON2 = 0x2f3537, PATH = 0xb3ada1;
const GRASS = [0x8f9a4c, 0xa9a05c, 0x6d8440, 0xb8a766, 0x587238, 0x7d6a4a], BLOOM = [0xb06a8c, 0xd8b04a, 0x8a6ab0, 0xe0d8d0, 0xc4573c];

export function buildHighLine(c) {
  const { L, lite, buildings, world } = c;
  const inLane = LK.roadIndex(L.roads, 0, 0), at = (x, z) => inLane(x, z, 0.25);
  const run = (line, o) => {
    const n = line.length, side = line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    // (north of the yard it comes down to 34th Street on a ramp)
    const high = (i) => (o.ramp && i > n - 7 ? DECK * Math.max(0.06, (n - 1 - i) / 6) : DECK);
    for (let i = 0; i + 1 < n; i++) {
      const A = line[i], B = line[i + 1], len = Math.hypot(B[0] - A[0], B[1] - A[1]), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, ry = Math.atan2(-(B[1] - A[1]), B[0] - A[0]), cs = Math.cos(ry), sn = Math.sin(ry);
      const toL = (x, z) => [(x - mx) * cs - (z - mz) * sn, (x - mx) * sn + (z - mz) * cs], y0 = high(i), y1 = high(i + 1), q = new Skin(), kind = o.kind(i), hw = Math.max(A[2], B[2]);
      const a0 = toL(A[0] - side[i][0] * A[2], A[1] - side[i][1] * A[2]), a1 = toL(A[0] + side[i][0] * A[2], A[1] + side[i][1] * A[2]), b0 = toL(B[0] - side[i + 1][0] * B[2], B[1] - side[i + 1][1] * B[2]), b1 = toL(B[0] + side[i + 1][0] * B[2], B[1] + side[i + 1][1] * B[2]);
      /** A place on the deck: t along the bay, s across it (-1 .. 1), dy over it. */
      const P = (t, s, dy = 0) => { const k = (s + 1) / 2, x0 = a0[0] + (a1[0] - a0[0]) * k, z0 = a0[1] + (a1[1] - a0[1]) * k, x1 = b0[0] + (b1[0] - b0[0]) * k, z1 = b0[1] + (b1[1] - b0[1]) * k; return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + dy, z0 + (z1 - z0) * t]; };
      const sheet = (t, t0, t1, s0, s1, dy, nn = 1, m = 1) => q.panel(t, P(t0, s1, dy), P(t1, s1, dy), P(t1, s0, dy), P(t0, s0, dy), nn, m);
      // ---- the steel: a girder on either side with its stiffeners, the floor under it, the parapet ----
      const F = 0.36;
      for (const s of [-1, 1]) {
        const p = P(0, s), r = P(1, s), out = s > 0 ? [[p[0], p[1] - F, p[2]], [r[0], r[1] - F, r[2]], [r[0], r[1] + 0.02, r[2]], [p[0], p[1] + 0.02, p[2]]] : [[r[0], r[1] - F, r[2]], [p[0], p[1] - F, p[2]], [p[0], p[1] + 0.02, p[2]], [r[0], r[1] + 0.02, r[2]]];
        q.add(IRON, quads([out]));
        const rail = o.yard?.(i) ? 0.2 : 0.23, top = [P(0, s * 0.97, rail), P(1, s * 0.97, rail)]; q.limb(o.yard?.(i) ? 'steel' : IRON, top[0], top[1], 0.022, 0.022, 4); q.limb(IRON, P(0, s, 0.03), P(1, s, 0.03), 0.03, 0.03, 4); q.limb(IRON2, P(0, s, -F), P(1, s, -F), 0.045, 0.045, 4);
        const m = lite ? 4 : 8; for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, v = P(t, s * 1.012); q.box(IRON2, 0.05, F + 0.02, 0.05, v[0], v[1] - F, v[2]); const u = P(t, s * 0.97); q.box(IRON, 0.026, rail, 0.026, u[0], u[1], u[2]); if (kind === 'street') { q.limb(IRON, P(k / m, s * 0.97, 0.03), P((k + 1) / m, s * 0.97, rail), 0.012, 0.012, 3); q.limb(IRON, P(k / m, s * 0.97, rail), P((k + 1) / m, s * 0.97, 0.03), 0.012, 0.012, 3); } }
      }
      q.add(IRON2, quads([[P(0, -1, -0.2), P(1, -1, -0.2), P(1, 1, -0.2), P(0, 1, -0.2)]]));
      if (!lite) for (let k = 0; k < 3; k++) { const u = P((k + 0.5) / 3, -0.96, -0.33), v = P((k + 0.5) / 3, 0.96, -0.33); q.limb(IRON2, u, v, 0.05, 0.05, 4); }
      // ---- the bent under its near end: two columns, set out past the lanes where there is a street below ----
      if (y0 > 0.7) {
        const bent = [];
        for (const s of [-1, 1]) { let far = 0.86; for (; far < 5; far += 0.15) { const X = A[0] + side[i][0] * A[2] * s * far, Z = A[1] + side[i][1] * A[2] * s * far; if (!at(X, Z)) break; } bent.push(far < 5 && Math.abs(far - 0.86) * A[2] < 3.6 ? far * s : null); }
        const u = (s) => toL(A[0] + side[i][0] * A[2] * s, A[1] + side[i][1] * A[2] * s), top = y0 - F;
        for (const s of bent) if (s !== null) { const [x, z] = u(s); q.box(IRON, 0.2, top, 0.2, x + 0.1, 0, z); q.box(IRON2, 0.32, 0.08, 0.32, x + 0.1, 0, z); q.box(IRON2, 0.26, 0.22, 0.1, x + 0.1, top - 0.22, z); for (const e of [-1, 1]) q.box(IRON2, 0.05, top, 0.24, x + 0.1 + e * 0.09, 0, z); }
        const [s0, s1] = [bent[0] ?? -1, bent[1] ?? 1], g0 = u(s0), g1 = u(s1); q.limb(IRON, [g0[0] + 0.1, top - 0.02, g0[1]], [g1[0] + 0.1, top - 0.02, g1[1]], 0.11, 0.11, 4);
      }
      // ---- the park on it ----
      const seed = (k) => rnd(i * 37.7 + k * 5.3 + (o.salt || 0)), N = lite ? 0.45 : 1;
      const tuft = (t, s, h, col, w = 0.03) => { // (grass: a few blades that lean apart)
        const p = P(t, s, 0.01), l = [], m = lite ? 2 : 4;
        for (let k = 0; k < m; k++) { const a = k * 2.4 + t * 40, r = h * 0.35, x = p[0] + Math.cos(a) * r, z = p[2] + Math.sin(a) * r, u = -Math.sin(a) * w, v = Math.cos(a) * w, y = p[1] + h * (0.8 + 0.4 * seed(k + t * 9)); l.push([[p[0] - u, p[1], p[2] - v], [p[0] + u, p[1], p[2] + v], [x, y, z]], [[p[0] + u, p[1], p[2] + v], [p[0] - u, p[1], p[2] - v], [x, y, z]]); }
        q.add(col, quads(l));
      };
      const clump = (t, s, k) => { const z = seed(k * 3 + 1); tuft(t, s, 0.12 + 0.16 * seed(k + 7), GRASS[Math.floor(seed(k + 3) * 6)]); if (z > 0.6) { const col = BLOOM[Math.floor(seed(k + 2) * 5)]; for (let j = 0; j < 3; j++) { const p = P(Math.min(1, t + (seed(k + j) - 0.5) * 0.06), s, 0.1 + 0.08 * seed(k + j * 5)); q.box(col, 0.035, 0.03, 0.035, p[0], p[1], p[2] + (seed(j + k * 2) - 0.5) * 0.16, j); } } };
      const bush = (t, s, r, col) => { const p = P(t, s, r * 0.6); q.ball(col, r, p[0], p[1], p[2], 1.1, 0.9, 1, 6); };
      const birch = (t, s, h, col = 0x6f8b45, bark = 0xd9d4c6) => { const p = P(t, s, 0); q.limb(bark, p, [p[0] + 0.05, p[1] + h, p[2] + 0.04], 0.028, 0.012, 4); for (let k = 0; k < 4; k++) q.ball(col, h * (0.2 + 0.09 * seed(k + 60)), p[0] + (seed(k + 20) - 0.5) * h * 0.45, p[1] + h * (0.55 + 0.16 * k), p[2] + (seed(k + 30) - 0.5) * h * 0.45, 1, 0.8, 1, 6); };
      if (o.yard?.(i)) { // (round the yard: a walk of bonded gravel between the old rails and what sowed itself there)
        sheet('roof', 0, 1, -1, 1, 0.01, 2, 1); sheet('planks', 0, 1, -0.05, 0.86, 0.022, 2, 1); sheet('bed', 0, 1, -0.95, -0.12, 0.02, 2, 1);
        for (const s of [-0.72, -0.4]) q.limb(0x6b5648, P(0, s, 0.05), P(1, s, 0.05), 0.018, 0.018, 4);
        for (let k = 0; k < 12 * N; k++) clump(seed(k), -0.92 + 0.76 * seed(k + 50), k);
        if (i % 3 === 1) { const p = P(0.5, 0.55, 0.02); q.box('ipe', 0.01, 0.01, 0.01, p[0], p[1], p[2]); q.box(0x8f7354, 0.8, 0.09, 0.18, p[0], p[1], p[2], 0); }
      } else if (kind === 'lawn') {
        sheet('hedge', 0, 1, -0.35, 0.92, 0.03, 2, 1); sheet('planks', 0, 1, -0.95, -0.35, 0.02, 2, 1);
        for (let k = 0; k < 6 * N; k++) clump(seed(k), 0.86 + 0.08 * seed(k + 9), k);
      } else if (kind === 'steps') {
        sheet('planks', 0, 1, -1, 1, 0.02, 2, 1); for (let k = 0; k < 4; k++) { const p = P(0.5, 0.82 - k * 0.28); q.box(0x937453, len * 0.8, 0.1 * (4 - k), hw * 0.27, p[0], p[1], p[2]); }
        clump(0.04, -0.9, 3); clump(0.95, -0.88, 4); birch(0.5, -0.86, 0.7);
      } else if (kind === 'fly') { // (the flyover: a steel walk up among the crowns)
        sheet('bed', 0, 1, -0.97, 0.97, 0.02, 2, 1); const up = o.lift(i), u2 = o.lift(i + 1);
        q.panel('louver', P(0, 0.42, up), P(1, 0.42, u2), P(1, -0.42, u2), P(0, -0.42, up), 3, 1); q.add(IRON, quads([[P(0, -0.42, up - 0.05), P(1, -0.42, u2 - 0.05), P(1, 0.42, u2 - 0.05), P(0, 0.42, up - 0.05)]]));
        for (const s of [-0.44, 0.44]) { q.limb('steel', P(0, s, up), P(1, s, u2), 0.03, 0.03, 4); q.limb('steel', P(0, s, up + 0.22), P(1, s, u2 + 0.22), 0.018, 0.018, 4); for (let k = 0; k < 5; k++) { const a = P(k / 5, s, 0), h = up + (u2 - up) * k / 5; q.box('steel', 0.022, h + 0.22, 0.022, a[0], a[1], a[2]); } }
        for (let k = 0; k < 7 * N; k++) bush(seed(k), (k % 2 ? 1 : -1) * (0.62 + 0.25 * seed(k + 5)), 0.12 + 0.1 * seed(k + 8), [0x3f5c2c, 0x567a38, 0x47662f][k % 3]);
        for (let k = 0; k < 3; k++) birch(0.15 + k * 0.33, (k + i) % 2 ? 0.76 : -0.76, 0.85 + 0.35 * seed(k + 70), 0x58803a, 0x7a6a58);
      } else if (kind === 'plinth') {
        sheet('planks', 0, 1, -1, 1, 0.02, 2, 2); const p = P(0.45, 0); q.box(0xa7a297, 1.5, 0.16, 1.5, p[0], p[1], p[2]); // (the Spur's plinth and what stands on it: a red steel tree of a thing)
        const R = 0xb5303a, h = p[1] + 0.16; q.limb(R, [p[0], h, p[2]], [p[0] + 0.05, h + 0.75, p[2]], 0.13, 0.09, 6); for (const [x, y, z, r] of [[0.55, 1.35, 0.2, 0.05], [-0.5, 1.45, -0.15, 0.05], [0.2, 1.65, -0.4, 0.04], [-0.15, 1.55, 0.45, 0.04], [0.5, 1.1, -0.35, 0.035]]) { q.limb(R, [p[0] + 0.05, h + 0.72, p[2]], [p[0] + x * 0.6, h + y * 0.8, p[2] + z * 0.6], 0.07, r, 5); q.limb(R, [p[0] + x * 0.6, h + y * 0.8, p[2] + z * 0.6], [p[0] + x * 1.1, h + y, p[2] + z * 1.2], r, r * 0.4, 5); q.limb(R, [p[0] + x * 0.6, h + y * 0.8, p[2] + z * 0.6], [p[0] + x * 0.8, h + y * 1.08, p[2] - z * 0.6], r * 0.8, r * 0.3, 4); }
        for (const [t, s] of [[0.05, 0.9], [0.9, 0.9], [0.95, -0.9], [0.08, -0.9]]) bush(t, s, 0.16, 0x4b6b32);
      } else { // (the walk wanders from side to side; its planks run out into the beds in fingers)
        const mid = (t) => 0.34 * Math.sin((i + t) * 0.8 + (o.salt || 0)), w = kind === 'street' ? 0.62 : 0.46;
        sheet('bed', 0, 1, -0.97, 0.97, 0.012, 2, 1);
        q.panel('planks', P(0, mid(0) + w, 0.03), P(1, mid(1) + w, 0.03), P(1, mid(1) - w, 0.03), P(0, mid(0) - w, 0.03), 2, 1);
        for (let k = 0; k < 6; k++) { const t = (k + 0.3) / 6, s = k % 2 ? 1 : -1, m = mid(t) + s * w; q.add(PATH, quads([[P(t, m + (s > 0 ? 0.22 : 0), 0.034), P(t + 0.05, m + (s > 0 ? 0.12 : 0), 0.034), P(t + 0.05, m - (s > 0 ? 0 : 0.22), 0.034), P(t, m - (s > 0 ? 0 : 0.12), 0.034)]])); }
        for (const s of [mid(0.5) > 0 ? -0.78 : 0.78]) for (const e of [-0.09, 0.09]) q.limb(0x6b5648, P(0, s + e, 0.05), P(1, s + e, 0.05), 0.016, 0.016, 4);
        for (let k = 0; k < 20 * N; k++) { const t = seed(k), m = mid(t), s = -0.94 + 1.88 * seed(k + 50); if (Math.abs(s - m) > w + 0.1) clump(t, s, k); }
        for (let k = 0; k < 4 * N; k++) { const t = seed(k + 11), s = k % 2 ? 0.85 : -0.85; if (Math.abs(s - mid(t)) > w + 0.2) bush(t, s, 0.1 + 0.09 * seed(k + 13), [0x47662f, 0x6d8440, 0x3f5c2c, 0x8a7a3e][k % 4]); }
        if (kind === 'wood' || (kind === 'walk' && i % 3 === 0)) for (let k = 0; k < (kind === 'wood' ? 3 : 1); k++) { const t = 0.2 + k * 0.3, s = mid(t) > 0 ? -0.8 : 0.8; birch(t, s, 0.75 + 0.3 * seed(k + 80), [0x7f9a4c, 0x93a254, 0xb09848][k % 3]); }
        if (i % 2) { const p = P(0.55, mid(0.55) + (mid(0.55) > 0 ? w - 0.16 : -w + 0.16), 0.03); q.box(0x8f7354, 0.95, 0.03, 0.17, p[0], p[1] + 0.08, p[2]); q.box(PATH, 0.16, 0.08, 0.17, p[0] - 0.4, p[1], p[2]); q.box(PATH, 0.1, 0.08, 0.15, p[0] + 0.36, p[1], p[2]); }
      }
      // ---- a stair to the street, down along its side ----
      const foot = (s) => { const u = -len * 0.46, z = s * (hw + 0.34); return [[u, z], [u - 0.4, z], [0, z], [len * 0.46, z + s * 0.5]].some(([a, b]) => at(mx + a * cs + b * sn, mz - a * sn + b * cs)); };
      const st = o.stair?.(i, foot); let wide = hw * 2 + 0.2, off = 0;
      if (st) {
        const s = st, z = s * (hw + 0.34), T = 11; for (let k = 0; k < T; k++) q.box(0x8d9294, len * 0.92 / T, 0.05, 0.5, -len * 0.46 + len * 0.92 * (k + 0.5) / T, y0 * (k + 1) / T - 0.05, z);
        for (const e of [-0.27, 0.27]) { q.limb(IRON, [-len * 0.46, 0, z + e], [len * 0.46, y0, z + e], 0.045, 0.045, 4); q.limb('steel', [-len * 0.46, 0.24, z + e], [len * 0.46, y0 + 0.24, z + e], 0.018, 0.018, 4); for (let k = 0; k <= 4; k++) q.box('steel', 0.02, 0.24, 0.02, -len * 0.46 + len * 0.92 * k / 4, y0 * k / 4, z + e); }
        q.block('curtainlt', 0.5, y0 + 0.5, 0.5, len * 0.5 - 0.1, 0, z + s * 0.52, 0, { n: 2, nd: 2, m: 3 }); q.box(IRON, 0.54, 0.05, 0.54, len * 0.5 - 0.1, y0 + 0.5, z + s * 0.52);
        wide += 0.62; off = s * 0.31;
      }
      const b = o.Q(i).put('high_line_' + (o.salt ? 's' : '') + i, mx, mz, ry, [len, wide, Math.max(y0, y1) + 0.5], q, { land: 'high_line', name: 'The High Line', one: true, soft: true, hp: 30, tint: 0x50575a, box: [0, off] });
      if (b) b.overhead = true; // (what walks and drives goes under it)
    }
  };
  // three draws: one is always behind you
  const done = new Set(), Qs = [new Quarter(c), new Quarter(c), new Quarter(c)], part = (i) => Qs[i < 30 ? 0 : i < 58 ? 1 : 2], street = new Set();
  HIGH_LINE.slice(0, -1).forEach((A, i) => { const B = HIGH_LINE[i + 1]; for (let k = 0; k <= 4; k++) if (at(A[0] + (B[0] - A[0]) * k / 4, A[1] + (B[1] - A[1]) * k / 4)) street.add(i); });
  run(HIGH_LINE, {
    Q: part, ramp: true, yard: (i) => i >= 62,
    kind: (i) => (i >= 17 && i <= 18 ? 'lawn' : i === 19 ? 'steps' : i >= 20 && i <= 21 ? 'lawn' : i >= 26 && i <= 32 ? 'fly' : street.has(i) ? 'street' : i < 12 || (i > 43 && i < 50) ? 'wood' : 'walk'),
    lift: (i) => 0.45 * Math.max(0, Math.min(1, (i - 26) / 1.5, (33 - i) / 1.5)),
    // (at 20th, 23rd, 26th, 28th and 30th Street, by the first bay from there whose stair foot is clear of the lanes)
    stair: (i, foot) => { const k = [9, 21, 33, 41, 58].findIndex((a, j) => !done.has(j) && i >= a && i < a + 5); if (k < 0) return 0; const s = !foot(1) ? 1 : !foot(-1) ? -1 : 0; if (s) done.add(k); return s; },
  });
  run(SPUR, { Q: () => Qs[1], salt: 4.4, kind: (i) => (i === 3 ? 'plinth' : i === 0 ? 'wood' : 'street') });
  for (const q of Qs) q.done();
  return { bays: buildings.filter((b) => b.landmarkId === 'high_line').length };
}
