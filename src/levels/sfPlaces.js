// Places of San Francisco that came last: the Transit Center with First and Fremont Streets running under it, the gondola up to the park
// on its roof. (sfPaint.js)
import * as THREE from 'three';
import { rect, smooth } from './sfPaint.js';

const hash = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---- the Transit Center: 430 m of it, a park for a roof, a skin of pierced white metal that rises and falls like a blind in the wind,
// its halls on the ground between the streets that run through beneath. +x is north-east, toward Beale Street; -z looks at Mission Street ----
const HU = 43.6, DECK = 4.28, HALLS = [[-41.6, -24.5], [-21.5, -2.5], [5.9, 19.3], [27.7, 41.6]], GAPS = [[-24.5, -21.5], [-2.5, 5.9], [19.3, 27.7]]; // (gaps: Shaw Alley, First Street, Fremont Street)
/** Half its depth at u: bulges, and round ends. */
const depth = (u, s) => (4.95 + 0.42 * Math.sin(u * 0.4 + s * 1.3)) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u) / HU, 14)), 0.5);
function transitCenter(a) {
  const lite = a.lite, W = [0xd6d9d8, 0xc6cbcc, 0xb7bdbf].map(smooth), HOLE = smooth(0x8f979a), SOFF = smooth(0xd3d5d1), RIB = smooth(0xa9adac), COL = smooth(0xb4b8b8), FR = smooth(0x9aa1a3);
  // the skin, all the way round: columns of panels, each a pair of facets, a hole through the middle of each
  const n = lite ? 60 : 190, rows = lite ? 2 : 6, ring = []; // (the points of its plan, against the clock)
  for (let i = 0; i <= n / 2; i++) { const t = i / (n / 2), u = HU * Math.sin((t - 0.5) * Math.PI) * 0.12 + (t * 2 - 1) * HU * 0.88; ring.push([u, 1]); } const m = ring.length; for (let i = m - 2; i > 0; i--) ring.push([ring[i][0], -1]);
  const N = ring.length, base = ring.map(([u, s]) => [u, s * depth(u, s), u, s]), out = base.map((p, i) => { const q = base[(i + 1) % N], o = base[(i + N - 1) % N], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; return [-(q[1] - o[1]) / l * -1, (q[0] - o[0]) / l * -1]; });
  for (const [i, o] of out.entries()) if (o[0] * base[i][0] / 40 + o[1] * base[i][1] < 0) { o[0] *= -1; o[1] *= -1; }
  const P = base.map(([x, z, u, s], i) => { const y0 = 1.72 + 0.24 * Math.sin(u * 0.34 + s) + 0.1 * Math.sin(u * 0.9), y1 = 4.5 + 0.22 * Math.sin(u * 0.23 + s * 2) + 0.08 * Math.sin(u * 0.71), b = 0.42 + 0.2 * Math.sin(u * 0.52 + s * 0.7);
    return Array.from({ length: rows + 1 }, (_, r) => { const t = r / rows, k = Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) * b - t * 0.22 - 0.12; return [x + out[i][0] * k, y0 + (y1 - y0) * t, z + out[i][1] * k]; }); });
  const mid = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);
  for (let i = 0; i < N; i++) { const A = P[i], B = P[(i + 1) % N], o = out[i];
    for (let r = 0; r < rows; r++) {
      const p = A[r], q = B[r], s = B[r + 1], t = A[r + 1], c = (k) => W[Math.floor(hash(i * 2 + k, r) * 2.99)];
      if ((i + r) % 2) a.face(c(0), p, q, s).face(c(1), p, s, t); else a.face(c(0), p, q, t).face(c(1), q, s, t);
      // (its piercings: small, four or so to a panel, no two alike)
      if (!lite) { const e = (x, y) => { const v = mid(mid(p, q, x), mid(t, s, x), y); return [v[0] + o[0] * 0.018, v[1], v[2] + o[1] * 0.018]; }; for (const [k, X, Y] of [[0, 0.24, 0.27], [1, 0.74, 0.2], [2, 0.27, 0.77], [3, 0.77, 0.7]]) { const j = hash(i * 4 + k, r + 9), g = 0.085 + 0.05 * hash(i + k * 13, r), x = X + (j - 0.5) * 0.14, y = Y + (hash(i + k, r * 7) - 0.5) * 0.14; a.face(HOLE, e(x + g * 0.3, y - g), e(x + g, y + g * (0.5 - j)), e(x - g * 0.3, y + g), e(x - g, y - g * (0.5 - j))); } }
    }
    // its edge over the park, and the way in behind it
    const h = A[rows], k = B[rows], n0 = [h[0] - o[0] * 0.14, h[1], h[2] - o[1] * 0.14], o1 = out[(i + 1) % N], n1 = [k[0] - o1[0] * 0.14, k[1], k[2] - o1[1] * 0.14]; a.face(W[1], h, k, n1, n0).face(W[2], n0, n1, [n1[0], DECK - 0.03, n1[2]], [n0[0], DECK - 0.03, n0[2]]);
    a.face(RIB, B[0], A[0], [A[0][0] - o[0] * 0.3, 1.96, A[0][2] - o[1] * 0.3], [B[0][0] - o1[0] * 0.3, 1.96, B[0][2] - o1[1] * 0.3]); // (the skin's own lower edge, turned in)
  }
  const plan = (k) => base.map(([x, z], i) => [x - out[i][0] * k, z - out[i][1] * k]);
  a.lid(smooth(0x9d9b93), plan(0.3), DECK).lid(SOFF, plan(0.3), 1.72, true);
  // the ceiling: ribs of white metal across it, lamps between them, over the streets as over the pavements
  if (!lite) for (let u = -HU + 1.6, i = 0; u < HU - 1; u += 0.92, i++) { const d = Math.min(depth(u, 1), depth(u, -1)) - 0.5; if (d < 1) continue; a.box(RIB, 0.07, 0.05, d * 2, u, 1.68); if (i % 3 === 1) for (const v of [-0.62, 0, 0.62]) a.box('lit', 0.22, 0.02, 0.22, u + 0.46, 1.705, v * d); }
  // the halls
  const T = 1.72;
  HALLS.forEach(([u0, u1], k) => {
    const L = u1 - u0, D = k === 0 || k === 3 ? 6.2 : 6.8, x = (u0 + u1) / 2;
    a.at(x, 0, 0, 0, (h) => h.sides(rect(L, D), (b, l, i) => {
      if (i % 2) { b.wall(0xb9b7ae, l, 0, T, lite ? [] : [{ u: 0, w: l * 0.5, h: 1.05, y: 0.2, glass: 'glassD', frame: 0x8d9496, mv: 6, mh: 2 }]); return; } // (their ends, on the streets: concrete, a shop's window in it)
      b.wall(smooth(0x6a7072), l, 0, T, b.row(Math.max(2, Math.round(l / 2.1)), l, { w: 2.0, h: T - 0.12, y: 0.03, glass: 'glassD', frame: 0x9aa1a3, mv: 4, mh: 3, deep: 0.1 }), { deep: 0.1 });
      if (lite) return;
      // what is seen through the glass: warm walls, the doors, the lit boards; the name over the way in
      for (let j = 0, q = Math.round(l / 2.1); j < q; j++) { const c = hash(j, k * 7 + i), X = -l / 2 + l * (j + 0.5) / q; if (c < 0.36) b.pane(0xa84a2c, 0.86, 0.72, X - 0.4, 0.06, -0.085); else if (c < 0.6) b.pane('lit', 1.5, 0.1, X, 1.3, -0.085); else if (c < 0.72) b.pane(0x2f5f8a, 0.5, 0.5, X + 0.4, 0.3, -0.085); }
      if (k === 2 || (k === 1 && i === 0)) { const w = 4.4; b.box(FR, w, 0.1, 0.5, 0, 0.92, 0.25).text(0xeef0ee, 'TRANSIT CENTER', 0.2, 0, 1.05, 0.46, 0.02); for (const s of [-1, 1]) for (const e of [-1, 1]) { b.box('steel', 0.5, 0.78, 0.05, s * 1.2 + e * 0.27, 0.02, 0.02).pane('glassW', 0.4, 0.62, s * 1.2 + e * 0.27, 0.08, 0.05); } }
      else for (const s of [-1, 1]) b.box('steel', 0.5, 0.78, 0.05, s * 0.27, 0.02, 0.02).pane('glassW', 0.4, 0.62, s * 0.27, 0.08, 0.05);
    }));
  });
  // the columns under its edge, one upright and one leaning each way from its foot, none in the streets
  const free = (u, r) => !GAPS.some(([p, q]) => u + r > p && u - r < q) && Math.abs(u) < HU - 2.4;
  for (let u = -39.6, i = 0; u < 41; u += 3.32, i++) for (const s of [-1, 1]) {
    const z = s * (depth(u, s) - 0.95); if (!free(u, 0.3) || (lite && i % 2)) continue;
    a.limb(COL, [u, 0, z], [u, 1.76, z], 0.15, 0.13, lite ? 5 : 10); if (!lite) for (const e of [-1, 1]) a.limb(COL, [u + e * 0.12, 0.02, z + s * 0.05], [u + e * 1.35, 1.82, z + s * 0.5], 0.085, 0.07, 7).cyl(0x8f918d, 0.2, 0.22, 0.05, 10, u, 0, z);
  }
  // where the buses come in on their bridge, at the end over Natoma Street
  a.box(smooth(0xb9bab4), 3.2, 0.34, 3.0, -HU - 0.4, 2.5).box(smooth(0x4a4d50), 3.1, 0.02, 2.6, -HU - 0.4, 2.84); for (const s of [-1, 1]) a.box(smooth(0xb9bab4), 3.2, 0.5, 0.1, -HU - 0.4, 2.7, s * 1.5);
}

/** The glass cabin that goes up to the park from Mission Square: its two stations and the ropes between them. z: the way it goes, l long. */
export function gondola(a, l) {
  const S = smooth(0xd9dbd9), D = smooth(0x5d6568), G = 'glassW', z0 = -l / 2 + 0.75, z1 = l / 2 - 0.5;
  a.box(smooth(0xb4afa4), 1.7, 0.1, 1.9, 0, 0, z0 + 0.1);
  for (const s of [-1, 1]) {
    a.limb(S, [s * 0.66, 0, z0 - 0.45], [s * 0.66, 1.75, z0 - 0.1], 0.06, 0.05, 6).limb(S, [s * 0.66, 0, z0 + 0.75], [s * 0.66, 1.75, z0 - 0.1], 0.06, 0.05, 6); // the lower frame
    a.limb(S, [s * 0.66, 0, z1 - 0.35], [s * 0.66, 5.9, z1], 0.075, 0.06, 6).limb(S, [s * 0.66, 0, z1 + 0.4], [s * 0.66, 4.2, z1], 0.06, 0.05, 6);       // the mast at the park's edge
    for (const e of [0, 0.12]) a.limb(D, [s * 0.5, 1.66 + e, z0 - 0.1], [s * 0.5, 5.76 + e, z1], 0.014, 0.014, 4);
    a.pane(G, 0.02, 0.02, 0, 0, 0).box(G, 0.03, 0.5, 1.5, s * 0.82, 0.12, z0 + 0.1).box(D, 0.04, 0.03, 1.5, s * 0.82, 0.62, z0 + 0.1);
  }
  for (const [y, z] of [[1.72, z0 - 0.1], [5.86, z1]]) { a.box(S, 1.5, 0.09, 0.12, 0, y, z); for (const s of [-1, 1]) a.at(s * 0.5, y + 0.02, z, Math.PI / 2, (b) => b.add(D, new THREE.CylinderGeometry(0.15, 0.15, 0.05, a.lite ? 7 : 12), 0, 0, 0, 0, Math.PI / 2)); }
  a.box(smooth(0xb4afa4), 1.5, 0.1, 0.95, 0, 4.24, z1 + 0.42); for (const s of [-1, 1]) a.box(G, 0.03, 0.32, 0.95, s * 0.74, 4.34, z1 + 0.42); // the landing
  // the cabin on its way
  const t = 0.52, y = 1.72 + 4.1 * t, z = z0 - 0.1 + (z1 - z0 + 0.1) * t;
  a.at(0, y - 1.02, z, 0, (b) => {
    b.box(S, 0.84, 0.08, 0.98, 0, 0).box(S, 0.84, 0.07, 0.98, 0, 0.78).box(G, 0.8, 0.7, 0.94, 0, 0.08); for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(S, 0.05, 0.72, 0.05, s * 0.4, 0.07, e * 0.47); b.box(D, 0.82, 0.03, 0.96, 0, 0.36);
    for (const s of [-1, 1]) b.limb(S, [s * 0.36, 0.82, 0], [s * 0.5, 1.02, 0], 0.03, 0.03, 5).box(D, 0.07, 0.08, 0.5, s * 0.5, 0.98);
  });
}

export const PLACES = {
  salesforce_transit_center: { draw: transitCenter, y0: 0, h: 4.8, stone: 0xc9cdcd },
};
