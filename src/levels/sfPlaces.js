// Places of San Francisco that came last: the Transit Center with First and Fremont Streets running under it, the gondola up to the park
// on its roof, the station at Stockton and Washington Streets, the Merchants Exchange, the kayaks of McCovey Cove. (sfPaint.js)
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

// ---- Chinatown-Rose Pak station, at Stockton and Washington Streets: a low house of glass and pale metal over the escalators, the big red
// picture of paper-cut dancers behind its front, and a square with trees on its roof. +x looks at Stockton Street, -z at Washington ----
function rosePak(a) {
  const W = 4.6, D = 7.7, H = 1.62, M = smooth(0xc9cccb), G = smooth(0x6a7072), ST = 0xb7b2a6, RED = smooth(0xb3261e), lite = a.lite;
  const front = (b, l, n, door) => {
    b.wall(M, l, 0, H, b.row(n, l, { w: l / n - 0.12, h: H - 0.3, y: 0.08, glass: 'glassD', frame: 0x8d9598, mv: 2, mh: 3, deep: 0.1 }), { deep: 0.1 }); if (lite) return;
    for (let i = 0; i < n; i++) { const x = -l / 2 + l * (i + 0.5) / n; b.pane('lit', l / n - 0.5, 0.05, x, 1.2, -0.085); }
    // (the dancers: figures cut from red metal, hung behind the glass)
    if (door) for (let i = 0; i < 16; i++) { const x = -l * 0.33 + i * l * 0.045, y = 0.52 + 0.16 * Math.sin(i * 0.9); b.pane(RED, 0.13, 0.36, x, y, -0.08).pane(RED, 0.25, 0.05, x, y + 0.22 + 0.05 * Math.sin(i * 2.1), -0.078).pane(RED, 0.09, 0.09, x + 0.02, y + 0.38, -0.078); }
    for (let i = 0; i <= n * 3; i++) b.box(M, 0.03, 0.3, 0.1, -l / 2 + l * i / (n * 3), H - 0.24, 0.04); // (the fins along its edge)
  };
  a.sides(rect(W, D), (b, l, i) => { if (i === 1) front(b, l, 6, true); else if (i === 2) front(b, l, 3, false); else { b.wall(ST, l, 0, H, lite ? [] : b.row(3, l, { w: 0.5, h: 0.42, y: 0.8, glass: 'glassD', frame: 0x8d9598 })); } });
  a.lid(smooth(0xa8a49a), rect(W, D), H).band(M, rect(W, D), H - 0.02, 0.14, 0.16, { in: 0.12 });
  // the way in, at the corner, under its own roof; the name along it
  a.at(W / 2, 0, -D / 2 + 1.35, Math.PI / 2, (b) => { b.box(M, 2.5, 0.1, 0.95, 0, 1.02, 0.42).box(G, 2.3, 0.02, 0.8, 0, 1.0, 0.42); for (const s of [-1, 1]) b.cyl(M, 0.035, 0.035, 1.02, 6, s * 1.1, 0, 0.8); for (const x of [-0.72, -0.24, 0.24, 0.72]) b.pane('glassW', 0.42, 0.78, x, 0.04, 0.02).pane(G, 0.03, 0.82, x + 0.24, 0.04, 0.024); });
  a.at(W / 2 + 0.17, 0, 0.7, Math.PI / 2, (b) => b.text(smooth(0x2a3036), 'CHINATOWN - ROSE PAK', 0.17, 0, 1.63, 0.01, 0.02)); a.at(-0.2, 0, -D / 2 - 0.17, Math.PI, (b) => b.text(smooth(0x2a3036), 'CHINATOWN - ROSE PAK', 0.15, 0, 1.63, 0.01, 0.02));
  // the square on the roof: benches round beds with small trees, the glass over the hall, the lift's house, a rail
  a.box(M, 1.5, 0.8, 1.2, -1.2, H, 3.2).box('glassD', 0.9, 0.55, 0.02, -1.2, H + 0.06, 2.59).box('glassW', 1.5, 0.22, 2.4, 0.9, H, 0.3).box(M, 1.6, 0.04, 0.05, 0.9, H + 0.22, 0.3);
  for (const [x, z, w, d] of [[-1.2, -2.8, 1.5, 0.8], [1.0, -2.9, 1.3, 0.7], [-1.35, 0.1, 0.9, 2.0], [1.0, 3.0, 1.3, 1.1]]) { a.box(ST, w, 0.16, d, x, H, z).box(smooth(0x4f6a3a), w - 0.12, 0.06, d - 0.12, x, H + 0.14, z); a.box(smooth(0x8a6a46), w * 0.8, 0.09, 0.14, x, H, z + d / 2 + 0.14); for (let i = 0; i < (lite ? 1 : 3); i++) { const t = x + (i - 1) * w * 0.3; a.cyl(smooth(0x5a4636), 0.02, 0.028, 0.4, 5, t, H + 0.18, z).ball(smooth([0x5d7f3c, 0x6d8c45, 0x7a3f34][i]), 0.2, t, H + 0.68, z, 1.1, 0.85, 1, lite ? 5 : 8); } }
  a.sides(rect(W - 0.16, D - 0.16), (b, l) => { b.box(M, l, 0.03, 0.03, 0, H + 0.42, 0); if (!lite) for (let i = 0, n = Math.round(l / 0.4); i < n; i++) b.box(M, 0.02, 0.32, 0.02, -l / 2 + l * (i + 0.5) / n, H + 0.11, 0); b.pane('glassW', l, 0.24, 0, H + 0.13, 0.0); });
}

// ---- the Merchants Exchange (1904) and 300 Montgomery Street beside it. -z looks at California Street ----
function merchantsExchange(a) {
  const W = 7.0, D = 8.7, S = 0xc9c6bd, B = 0xc3b08f, T = 0xd2cdc0, w = { glass: 'glassD', frame: 0x3a3d3c }, lite = a.lite;
  const base = (street) => [{ k: 'rect', h: 1.5, w: 0.66, oh: 0.84, oy: 0.03, n: street ? 9 : 10, c: S, ...w, mv: 2, mh: 3, pil: [0.24, 0.07], pc: S }, { k: 'band', h: 0.34, out: 0.12, c: S }, { k: 'rect', h: 0.78, n: street ? 18 : 20, w: 0.62, oh: 0.7, oy: 0.12, c: S, ...w }, { k: 'band', h: 0.12, out: 0.12, c: S }];
  const top = (street) => [...base(street), { k: 'rect', h: 0.74, f: 9, n: street ? 14 : 16, w: 0.52, oh: 0.6, oy: 0.2, c: B, ...w, sill: true }, { k: 'band', h: 0.12, out: 0.1, c: T }, { k: 'arch', h: 1.5, n: street ? 7 : 8, w: 0.6, oh: 0.84, oy: 0.06, c: T, ...w, mv: 2, mh: 4, col: { r: 0.085, kind: 'ionic' } }, { k: 'band', h: 0.34, out: 0.4, c: T, cor: 0.3 }];
  a.block(rect(W, D), top(false), { c: B, para: 0.2, sideOf: (i) => top(i % 2 === 0) });
  a.at(0, 0, -D / 2, Math.PI, (b) => { // the way in: two columns before a deep porch, the name on the beam, flags
    b.pane(0x23211e, 2.3, 1.46, 0, 0.02, 0.09); if (!lite) { for (const x of [-0.72, 0, 0.72]) b.pane('glassD', 0.52, 0.62, x, 0.04, 0.1).pane('glassWarm', 0.52, 0.42, x, 0.8, 0.1); }
    for (const x of [-0.36, 0.36]) b.column(T, 0.13, 1.5, x, 0, 0.2, 'ionic'); for (const x of [-1.25, 1.25]) b.box(S, 0.3, 1.5, 0.2, x, 0, 0.1); b.text(smooth(0x8d8264), 'THE MERCHANTS EXCHANGE', 0.15, 0, 1.6, 0.14, 0.02); for (const [x, k] of [[-1.7, 'us'], [1.7, 'ca']]) b.flag(k, 0.8, x, 1.3, 0.2, 0, 0.8);
  });
  a.box(B, 2.2, 0.5, 1.6, 1.6, a.lite ? 11.2 : 11.2, 1.8).box(smooth(0x8d9294), 1.0, 0.3, 1.0, -1.8, 11.2, 1.0);
}
const M300 = (() => { const c = Math.cos(0.16), s = Math.sin(0.16); return [[33.3, 5.9], [35.8, 21.5], [46.3, 19.8], [45.7, 15.2], [44.2, 13.2], [38.0, 14.2], [36.7, 5.3]].map(([x, z]) => { const X = x - 39.8, Z = z - 13.4; return [X * c - Z * s, X * s + Z * c]; }); })();
function montgomery300(a) {
  const S = 0xc6c2b6, w = { glass: 'glassD', frame: 0x4a4f50 };
  a.block(M300, [{ k: 'plain', h: 0.16 }, { k: 'rect', h: 2.3, pitch: 1.0, w: 0.6, oh: 0.88, oy: 0.03, ...w, mv: 2, mh: 5, col: { r: 0.12, kind: 'doric' } }, { k: 'band', h: 0.3, out: 0.16 }, { k: 'rect', h: 0.78, f: 8, pitch: 0.62, w: 0.5, oh: 0.6, oy: 0.2, ...w, sill: true }, { k: 'band', h: 0.12, out: 0.1 }, { k: 'rect', h: 1.0, pitch: 0.62, w: 0.54, oh: 0.66, oy: 0.14, ...w, pil: [0.12, 0.05] }, { k: 'band', h: 0.26, out: 0.3, cor: 0.26 }], { c: S, para: 0.2 });
}

/** One of the kayaks that wait in McCovey Cove for a ball over the wall, l long along x: a hull of bright plastic, the cockpit, the paddle laid
 *  across it. Nobody is in it. (sfHarbor.js has where they lie) */
export function kayak(a, c0, l) {
  const c = smooth(c0), K = smooth(0x1d2022), P = smooth(0xd6d4cc), L = l / 2, H = l * 0.1, B = l * 0.09, R = (k, y) => [[-L * k, y, 0], [-L * 0.45 * k, y, B * k], [L * 0.45 * k, y, B * k], [L * k, y, 0], [L * 0.45 * k, y, -B * k], [-L * 0.45 * k, y, -B * k]], lo = R(0.86, 0), hi = R(1, H), up = [0, H * 1.25, 0];
  for (let j = 0; j < 6; j++) { const q = (j + 1) % 6; a.face(c, lo[j], lo[q], hi[q], hi[j]).face(c, hi[j], hi[q], up); }
  a.box(K, l * 0.2, l * 0.025, B * 1.1, -l * 0.03, H).box(K, l * 0.035, l * 0.085, B * 1.1, -l * 0.14, H); a.at(l * 0.07, H + l * 0.045, 0, 1.25, (p) => p.box(P, l * 0.55, l * 0.014, l * 0.014).box(c, l * 0.11, l * 0.008, l * 0.05, -l * 0.28).box(c, l * 0.11, l * 0.008, l * 0.05, l * 0.28));
}

// ---- the small houses that the widened streets and alleys left out (tools/build_sf_small.py: J.small), one to seven storeys on a narrow lot ----
const WOOD = [0xd9c9a4, 0xb9c7c9, 0xc9a9a0, 0xa9b8a0, 0xd8d4c8, 0xc7b0c0, 0xe0cf9a, 0x9fb0bf], PLAIN = [0xb58a6e, 0x9a5a45, 0xc9c1ae, 0xa8a49a, 0x8f4f3e, 0xbfb39a, 0xd0cabb];
function smallHouse(a, w, d, h, zone, front, seed) {
  const pick = (l, k) => l[Math.floor(hash(seed, k) * l.length * 0.9999)], wood = /russian|north_beach|telegraph|nob_hill/.test(zone), c0 = pick(wood ? WOOD : PLAIN, 1), c = wood ? smooth(c0) : c0, T = smooth(wood ? 0xf0ece0 : 0xd6d0c0), D = smooth(pick([0x3a3d3c, 0x6a4a34, 0x4a5f66, 0x7a2f28], 2));
  const f = Math.max(1, Math.round(h / 0.66)), s = h / f, win = { glass: hash(seed, 3) < 0.25 ? 'glassWarm' : 'glassD', frame: 0xe4e0d4 };
  a.sides(rect(w, d), (b, l, i) => {
    const n = Math.max(1, Math.round(l / (wood ? 0.72 : 0.95)));
    if (i !== front) { // (the sides and the back: a window here and there above the ground floor)
      b.wall(c, l, 0, h, []); if (!a.lite) for (let j = f > 1 ? 1 : 0; j < f; j++) for (let k = 0; k < n; k++) if (hash(seed + k, i * 7 + j) < 0.5) { const u = l * ((k + 0.5) / n - 0.5); b.pane(T, 0.3, 0.38, u, j * s + s * 0.28, 0.008).pane(win.glass, 0.24, 0.32, u, j * s + s * 0.28 + 0.03, 0.014); } return;
    }
    // (the street: wide doors and a small one below, or a shop's glass; windows above, a cornice)
    if (wood) { const g = Math.min(0.62, l * 0.45); b.wall(c, l, 0, s, [{ u: -l / 2 + g / 2 + 0.1, w: g, h: s * 0.66, y: 0.02, glass: D, frame: T, mv: 2, mh: 4 }, { u: l / 2 - 0.26, w: 0.24, h: s * 0.72, y: 0.04, glass: D, frame: T, mv: 1, mh: 2 }], { deep: 0.06 }); } else b.wall(c, l, 0, s, b.row(n, l, { w: l / n * 0.72, h: s * 0.66, y: 0.05, ...win, mv: 3, mh: 3 }).map((q, k) => (k === (seed % n | 0) ? { ...q, glass: D, mv: 1, mh: 6 } : q)), { deep: 0.07 });
    if (f > 1) b.wall(c, l, s, h - s, [], {}); 
    for (let j = 1; j < f; j++) for (let k = 0; k < n; k++) { const u = l * ((k + 0.5) / n - 0.5), W = Math.min(0.34, l / n * 0.6), y = j * s + s * 0.22;
      if (wood && n > 1 && k === n - 1) { b.lump(c, W * 1.5, s * 0.9, 0.14, u, j * s + s * 0.05).pane(win.glass, W * 1.1, s * 0.5, u, y, 0.146).pane(T, 0.02, s * 0.5, u, y, 0.15); if (!a.lite) b.lump(T, W * 1.6, 0.04, 0.17, u, j * s + s * 0.92); continue; }
      b.pane(T, W + 0.07, s * 0.56, u, y - 0.03, 0.008).pane(win.glass, W, s * 0.5, u, y, 0.014); if (!a.lite) b.pane(T, W, 0.018, u, y + s * 0.25, 0.018); }
    b.lump(T, l + 0.04, 0.06, 0.1, 0, h - 0.05); if (!wood && !a.lite) b.lump(T, l, 0.035, 0.05, 0, s - 0.03);
  });
  a.lid(smooth(pick([0x8f8b82, 0x77736c, 0xa39e93], 4)), rect(w, d), h); if (!a.lite) { a.box(smooth(0x9a958a), 0.26, 0.16, 0.22, w * 0.2, h, -d * 0.2); if (wood) a.box(0x9a5a45, 0.14, 0.3, 0.14, -w * 0.32, h, d * 0.18); }
}
export function smallHouses(k) {
  let n = 0; (k.L.town?.small || []).forEach(([x, z, w, d, rot, h, zone, front], i) => { if (k.place('small_house_' + i, x, z, rot, [w, d, h], (a) => smallHouse(a, w, d, h, zone, front, i + 1), { tint: 0xb8ad98, soft: false })) n++; });
  return n;
}

export const PLACES = {
  rose_pak_station: { draw: rosePak, y0: 0, rotY: 0.157, stone: 0xc9cccb, site: { name: 'Chinatown-Rose Pak Station', x: -68.15, z: -36.29, rot: 0.157, w: 4.6, d: 7.7, h: 1.7 } },
  merchants_exchange: { draw: merchantsExchange, y0: 0, rotY: 0.155, stone: 0xc3b08f, site: { name: 'Merchants Exchange', x: 41.2, z: 8.6, rot: 0.155, w: 7.0, d: 8.7, h: 12.0, gone: ['block_b1662', 'b1662', 'b234', 'b1633'] } },
  montgomery_300: { draw: montgomery300, y0: 0, rotY: 0.16, stone: 0xc6c2b6, site: { name: '300 Montgomery Street', x: 39.8, z: 13.4, rot: 0.16, w: 11.2, d: 16, h: 10.6 } },
  salesforce_transit_center: { draw: transitCenter, y0: 0, h: 4.8, stone: 0xc9cdcd },
};
