// Tall and strange houses the map of New York lacked, or had off their place: VIA 57 West's steel sail round its court, the Shed
// in its quilted coat beside 15 Hudson Yards' four lobes, 55 Hudson Yards' cast frame, Sky's two shifted slabs, Sutton Tower's
// thin stone cage. Outlines and heights: OpenStreetMap contributors, ODbL 1.0; the rest from photographs.
import { quads } from './museumCampus.js';
import { Skin, Quarter, GRID, rnd } from './nycKit.js';
import { ownAt } from './nycOwn.js';

/** VIA 57 West (BIG, 2016): a city block's ring of flats pulled up at its north-east corner to 142 m, so its roof is one warped
 *  sheet of steel with every window a slot in it, and a green court cut down through the middle. */
function via57() {
  const q = new Skin(), W = 29.2, D = 10.8, x1 = W / 2, z1 = D / 2, LOW = 2.2, TOP = 28.2, NU = 24, NV = 10, cu = [6, 19], cv = [3, 7]; // (the court, in cells)
  const X = (i) => -x1 + W * i / NU, Z = (j) => -z1 + D * j / NV, H = (i, j) => LOW + (TOP - LOW) * (i / NU) * (1 - j / NV), hole = (i, j) => i >= cu[0] && i < cu[1] && j >= cv[0] && j < cv[1];
  const cell = (t, a, b, c, d) => q.panel(t, a, b, c, d, 1, 1);
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) if (!hole(i, j)) cell('sail', [X(i), H(i, j + 1), Z(j + 1)], [X(i + 1), H(i + 1, j + 1), Z(j + 1)], [X(i + 1), H(i + 1, j), Z(j)], [X(i), H(i, j), Z(j)]);
  // upright walls: storeys that run level, and what the slope leaves over them. (from p to q with the outside on the right hand)
  const wall = (t, p, r, y0, ha, hb, ry) => { const w = Math.hypot(r[0] - p[0], r[1] - p[1]), lo = Math.min(ha, hb), hi = Math.max(ha, hb); if (hi - y0 < 0.05) return; if (lo - y0 > 0.3) q.wall(t, w, lo - y0, (p[0] + r[0]) / 2, y0, (p[1] + r[1]) / 2, ry, { n: Math.max(1, Math.round(w / 0.42)), m: Math.max(1, Math.round((lo - y0) / 0.68)) }); const b = Math.max(y0, lo); q.panel(t, [p[0], b, p[1]], [r[0], b, r[1]], [r[0], Math.max(b, hb), r[1]], [p[0], Math.max(b, ha), p[1]], 1, 1); };
  for (let i = 0; i < NU; i++) { wall('curtain', [X(i + 1), -z1], [X(i), -z1], 0, H(i + 1, 0), H(i, 0), Math.PI); wall(i % 4 ? 'shops' : 'doors', [X(i), z1], [X(i + 1), z1], 0, 0.86, 0.86, 0); wall('sail', [X(i), z1 + 0.005], [X(i + 1), z1 + 0.005], 0.86, H(i, NV), H(i + 1, NV), 0); }
  for (let j = 0; j < NV; j++) { wall('curtain', [x1, Z(j + 1)], [x1, Z(j)], 0, H(NU, j + 1), H(NU, j), Math.PI / 2); wall('sail', [-x1, Z(j)], [-x1, Z(j + 1)], 0, H(0, j), H(0, j + 1), -Math.PI / 2); }
  // the court's walls, white and all balconies, and its garden
  const y = 1.5, [a, b] = cu, [c, d] = cv;
  for (let i = a; i < b; i++) { wall('whitewin', [X(i), Z(c)], [X(i + 1), Z(c)], y, H(i, c), H(i + 1, c), 0); wall('whitewin', [X(i + 1), Z(d)], [X(i), Z(d)], y, H(i + 1, d), H(i, d), Math.PI); }
  for (let j = c; j < d; j++) { wall('whitewin', [X(b), Z(j)], [X(b), Z(j + 1)], y, H(b, j), H(b, j + 1), -Math.PI / 2); wall('whitewin', [X(a), Z(j + 1)], [X(a), Z(j)], y, H(a, j + 1), H(a, j), Math.PI / 2); }
  for (let i = a; i < b; i++) for (let k = 0; k < 14; k++) { const yy = y + 0.5 + k * 0.68, h0 = H(i, c); if (yy > h0 - 0.4) break; if ((i + k) % 2) q.box(0xdfe5e6, 0.5, 0.2, 0.26, X(i) + 0.62, yy, Z(c) + 0.13); }
  q.floor('bed', X(b) - X(a), Z(d) - Z(c), (X(a) + X(b)) / 2, y, (Z(c) + Z(d)) / 2); q.lid('paving', 14, 0.7, (X(a) + X(b)) / 2, y + 0.02, 0.2); for (let i = 0; i < 9; i++) { const u = X(a) + 1.2 + i * 1.75, v = Z(c) + 1 + 2.4 * rnd(i); q.limb(0x6a5a48, [u, y, v], [u, y + 0.6, v], 0.04, 0.03, 4); q.ball([0x4c7034, 0x567a38, 0x6b8a3a][i % 3], 0.5, u, y + 0.9, v, 1, 0.9, 1, 7); }
  // the ridge lines, bright, and the plinth
  q.limb('steel', [X(0), H(0, 0), Z(0)], [X(NU), H(NU, 0), Z(0)], 0.09, 0.09, 4); q.limb('steel', [X(NU), H(NU, 0), Z(0)], [X(NU), H(NU, NV), Z(NV)], 0.09, 0.09, 4);
  for (const [i0, j0, i1, j1] of [[a, c, b, c], [b, c, b, d], [b, d, a, d], [a, d, a, c]]) q.limb('white', [X(i0), H(i0, j0), Z(j0)], [X(i1), H(i1, j1), Z(j1)], 0.08, 0.08, 4);
  q.box('steel', W + 0.1, 0.1, 0.5, 0, 0.88, z1 + 0.2);
  return q;
}
/** The Shed (Diller Scofidio + Renfro, 2019): its fixed house, and the coat of air cushions rolled out over the plaza on its wheels. */
function shed() {
  const q = new Skin(), x0 = -7.5, x1 = 7.5, z1 = 4.25, xs = -0.6, H = 7.7;
  q.bar('curtaindk', x0, xs + 1, -z1 + 0.7, z1 - 0.7, 0, 6.3, { m: 8, top: 'roof' }); q.bar('steelsheet', x0 + 0.5, xs - 0.6, -z1 + 1.2, z1 - 1.2, 6.3, 7.1, {});
  // the coat: a stiff arch in section, quilted in diamonds, open in glass along its foot
  const S = [[z1, 1.5], [z1 + 0.08, 4.6], [z1 - 0.5, 6.4], [z1 - 1.9, H], [-z1 + 1.9, H], [-z1 + 0.5, 6.4], [-z1 - 0.08, 4.6], [-z1, 1.5]], n = 5, X = (i) => xs + (x1 - xs) * i / n;
  for (let i = 0; i < n; i++) for (let k = 0; k + 1 < S.length; k++) { const [za, ya] = S[k], [zb, yb] = S[k + 1], bulge = 0.16, m = (a, b) => (a + b) / 2, len = Math.hypot(zb - za, yb - ya), nz = (yb - ya) / len, ny = -(zb - za) / len, P = [m(X(i), X(i + 1)), m(ya, yb) + ny * bulge, m(za, zb) + nz * bulge], A = [X(i), ya, za], B = [X(i + 1), ya, za], C = [X(i + 1), yb, zb], D = [X(i), yb, zb]; const k0 = (i + k) % 2; q.add(k0 ? 0xdfe3e2 : 0xd3d8d8, quads([[A, B, P], [C, D, P]])); q.add(k0 ? 0xeceeec : 0xc6cccd, quads([[B, C, P], [D, A, P]])); }
  for (const [x, s] of [[x1, 1], [xs, -1]]) { // its two ends, folded into facets
    const c = [x + 0.25 * s, 3.9, 0], ring = [...S, [-z1, 1.5]].slice(0, 8); for (let k = 0; k < 8; k++) { const a = ring[k], b = ring[(k + 1) % 8], T = [[x, a[1], a[0]], [x, b[1], b[0]], c]; q.add([0xd8dcdb, 0xe8ebea, 0xcbd1d2][k % 3], quads([s < 0 ? T : [T[1], T[0], T[2]]])); }
  }
  for (let i = 0; i <= n; i++) for (let k = 0; k + 1 < S.length; k++) q.limb(0xa9b2b6, [X(i), S[k][1], S[k][0]], [X(i), S[k + 1][1], S[k + 1][0]], 0.07, 0.07, 4);
  for (const s of [-1, 1]) { q.wall('curtainlt', x1 - xs - 0.2, 1.45, (xs + x1) / 2, 0.06, s * (z1 - 0.04), s > 0 ? 0 : Math.PI, { m: 1 }); q.box('steel', x1 - xs + 0.3, 0.14, 0.2, (xs + x1) / 2, 1.42, s * z1); q.box(0x5a6064, x1 - xs + 2, 0.03, 0.12, (xs + x1) / 2 - 0.8, 0.03, s * (z1 + 0.02)); for (const x of [xs + 0.7, 2.6, x1 - 0.7]) { q.box('steel', 0.7, 0.34, 0.3, x, 0.05, s * (z1 + 0.02)); q.add(0x2b3134, quads(wheel(0.26)), x, 0.27, s * (z1 + 0.18), s > 0 ? 0 : Math.PI); } }
  q.wall('curtainlt', z1 * 2 - 0.2, 1.45, x1 - 0.02, 0.06, 0, Math.PI / 2, { m: 1, n: 14 }); q.sign('THE SHED', 'dark', 0.42, x1 + 0.1, 1.56, 2, Math.PI / 2, { board: 0.06 }); q.wall('doors', 3, 0.8, x0 - 0.012, 0.03, 0, -Math.PI / 2);
  return q;
}
const wheel = (r) => Array.from({ length: 10 }, (_, i) => [[0, 0, 0], [Math.cos(i * Math.PI / 5) * r, Math.sin(i * Math.PI / 5) * r, 0], [Math.cos((i + 1) * Math.PI / 5) * r, Math.sin((i + 1) * Math.PI / 5) * r, 0]]);

/** 15 Hudson Yards (Diller Scofidio + Rockwell, 2019): square at its foot, and halfway up drawn in at the waist of each side till
 *  it is four round lobes at the top. */
function hy15() {
  const q = new Skin(), W = 5.6, D = 8.8, H = 55.2, n = 48, base = 6.4, S = (y) => { // the plan at a height
    const t = Math.max(0, Math.min(1, (y - 14) / 30)), e = t * t * (3 - 2 * t), P = [];
    for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s)), lobe = 0.86 + 0.3 * Math.abs(Math.sin(2 * a)), r = k * (1 - e) + lobe * e; P.push([c * r * W / 2 * (1 - 0.04 * e), s * r * D / 2 * (1 - 0.04 * e)]); }
    return P;
  };
  q.bar('greystone', -W / 2, W / 2, -D / 2, D / 2, 0, 1.2, { top: null }); q.wall('doors', 3, 0.9, 0, 0.03, D / 2 + 0.02);
  const ys = [1.2, base, 14]; for (let y = 19; y < H; y += 5) ys.push(y); ys.push(H);
  for (let j = 0; j + 1 < ys.length; j++) { const A = S(ys[j]), B = S(ys[j + 1]), m = Math.max(1, Math.round((ys[j + 1] - ys[j]) / 3.2)); for (let i = 0; i < n; i++) { const k = (i + 1) % n; q.panel(j === 3 || j === 7 ? 'curtaindk' : 'curtain', [A[k][0], ys[j], A[k][1]], [A[i][0], ys[j], A[i][1]], [B[i][0], ys[j + 1], B[i][1]], [B[k][0], ys[j + 1], B[k][1]], 1, m); } }
  const T = S(H); q.flat(0x8b8880, T, H - 0.7); for (let i = 0; i < n; i++) { const k = (i + 1) % n; q.add('steel', quads([[[T[i][0], H - 0.8, T[i][1]], [T[k][0], H - 0.8, T[k][1]], [T[k][0], H + 0.35, T[k][1]], [T[i][0], H + 0.35, T[i][1]]], [[T[k][0], H - 0.8, T[k][1]], [T[i][0], H - 0.8, T[i][1]], [T[i][0], H + 0.35, T[i][1]], [T[k][0], H + 0.35, T[k][1]]]])); }
  q.box('steel', 1.6, 0.8, 2.6, 0, H - 0.7, 0);
  return q;
}
/** 55 Hudson Yards (Kohn Pedersen Fox and Kevin Roche, 2018): dark cast frames, every window rounded into its own; a base of ten storeys, terraces bitten out of the shaft. */
function hy55() {
  const q = new Skin(), W = 11.8, D = 10.8, x = W / 2, z = D / 2;
  q.bar('curtaindk', -x + 0.7, x - 0.7, -z + 0.7, z - 0.7, 0, 1.7, { m: 1 }); for (let i = 0; i <= 7; i++) for (const s of [-1, 1]) q.box(0x4a5052, 0.4, 1.7, 0.4, -x + 0.25 + i * (W - 0.5) / 7, 0, s * (z - 0.25)); for (let i = 1; i < 7; i++) for (const s of [-1, 1]) q.box(0x4a5052, 0.4, 1.7, 0.4, s * (x - 0.25), 0, -z + 0.25 + i * (D - 0.5) / 7);
  q.bar('darkgrid', -x, x, -z, z, 1.7, 9.3, { m: 9, rim: 0.2, rimc: 0x3c4244 }); q.flat(0x3c4244, [[-x, -z], [x, -z], [x, z], [-x, z]].reverse(), 1.69); for (let i = 0; i < 10; i++) q.ball(0x4c7034, 0.22, -x + 0.5 + i * 1.24, 9.5, z - 0.4, 1, 1, 1, 6);
  const a = [-x + 0.9, x - 0.9, -z + 0.9, z - 0.9]; let y = 9.3; for (const [h, cut] of [[8.8, 0], [1.6, 1], [12, 0], [1.6, 2], [11.2, 0]]) { q.bar('darkgrid', cut === 1 ? a[0] + 2.6 : a[0], cut === 2 ? a[1] - 2.6 : a[1], a[2], a[3], y, y + h, { m: Math.round(h / 0.84), top: h < 2 ? null : 'paving' }); if (cut) { const s = cut === 1 ? -1 : 1, u = s < 0 ? a[0] + 1.3 : a[1] - 1.3; q.lid(0x3c4244, 2.6, a[3] - a[2], u, y + h - 0.01, 0); q.add(0x3c4244, quads([[[u - 1.3, y + h, a[2]], [u + 1.3, y + h, a[2]], [u + 1.3, y + h, a[3]], [u - 1.3, y + h, a[3]]]])); for (const v of [a[2] + 0.2, a[3] - 0.2]) q.box(0x43484a, 0.3, h, 0.3, s < 0 ? a[0] + 0.2 : a[1] - 0.2, y, v); for (let i = 0; i < 4; i++) q.ball(0x567a38, 0.3, u, y + 0.3, a[2] + 1.2 + i * 2.2, 1, 1.1, 1, 6); } y += h; }
  q.bar('louver', a[0], a[1], a[2], a[3], y, y + 1.6, { rim: 0.2, rimc: 0x3c4244 }); q.box('steel', 3, 0.9, 2.4, -1, y + 1.6, 0); q.box(0x3c4244, W - 1.7, 0.12, D - 1.7, 0, y - 0.05, 0);
  return q;
}
/** Sky (Hill West, 2015): a green podium with its pool, and two slabs of glass slid past one another. */
function sky() {
  const q = new Skin(), x = 13.1, z = 5.65;
  q.bar('curtaindk', -x, x, -z, z, 0, 4.6, { m: 6, rim: 0.25, top: 'paving' }); q.wall('shops', 22, 0.86, 0, 0.03, z + 0.02); q.wall('doors', 3, 0.86, 5, 0.03, z + 0.035); q.lid('water', 5, 1.6, -9.4, 4.68, 2.9); q.box(0xcfd2d0, 5.4, 0.05, 2, -9.4, 4.6, 2.9); q.floor('bed', 5, 3, 9.6, 4.63, -3.6);
  q.bar('curtain', -10, 4.2, -0.9, 3.6, 4.6, 40.4, { m: 60, ribs: 2.84, rc: 0xb9c4ca, rd: 0.12, rw: 0.16 }); q.bar('curtain', -2.6, 10.8, -4.3, 0, 4.6, 38.2, { m: 56, ribs: 2.68, rc: 0xb9c4ca, rd: 0.12, rw: 0.16 });
  for (let i = 0; i < 26; i++) { const y = 6.2 + i * 1.28, s = i % 4 < 2; q.box(0xdfe5e8, 2.4, 0.07, 0.3, s ? -8 : -3, y, 3.72); q.box(0xdfe5e8, 2.4, 0.07, 0.3, s ? 8 : 3.4, y, -4.42); }
  q.bar('louver', -7, 1.4, -0.2, 2.9, 40.4, 41.2, {}); q.bar('louver', 0.6, 8.4, -3.6, -0.8, 38.2, 39.4, {}); q.sign('SKY', 'neon', 0.9, 6, 3.2, z + 0.06, 0, { board: 0.1 });
  return q;
}
/** Sutton Tower (Thomas Juul-Hansen, 2022): sixty-odd storeys on a house lot, a cage of pale stone with windows three floors tall. */
function sutton() {
  const q = new Skin(), a = 2.2, H = 50, C = 0xcfc3ac;
  q.bar('travertine', -2.4, 2.4, -2.4, 2.4, 0, 6.6, { top: 'paving' }); for (const [ry, d] of [[0, 1], [Math.PI, 1], [Math.PI / 2, 1], [-Math.PI / 2, 1]]) for (const u of [-1.15, 1.15]) { const s = Math.sin(ry), c = Math.cos(ry); q.wall('curtaindk', 1.4, 4.6, u * c + s * 2.42, 1.3, -u * s + c * 2.42, ry, { n: 3, m: 6 }); q.wall('shops', 1.5, 0.86, u * c + s * 2.42, 0.03, -u * s + c * 2.42, ry, { n: 1 }); }
  q.bar('curtain', -a, a, -a, a, 6.6, H, { m: 66, n: 8, nd: 8, top: 0x8b8880, ribs: 1.1, rc: C, rd: 0.12, rw: 0.26, rt: 1.6 });
  for (let i = 0; i <= 20; i++) q.box(C, a * 2 + 0.2, 0.2, a * 2 + 0.2, 0, 6.6 + i * (H - 6.8) / 20, 0); for (const s of [-1, 1]) { q.box(C, a * 2 + 0.24, 0.24, 0.12, 0, H + 1.36, s * (a + 0.06)); q.box(C, 0.12, 0.24, a * 2 + 0.24, s * (a + 0.06), H + 1.36, 0); } q.box('steel', 2, 0.9, 2, 0, H, 0);
  return q;
}

export function buildTowers(c) {
  const Q = new Quarter(c), put = (id, paint, o) => { const p = ownAt(id); return Q.put(id, p.x, p.z, GRID, [p.w, p.d, p.height], paint, { name: p.name, ...o }); };
  put('via_57_west', via57(), { hp: 560, tint: 0xb7bdc0 }); put('the_shed', shed(), { hp: 260, tint: 0xdfe3e2 }); put('hudson_yards_15', hy15(), { hp: 520, tint: 0x8fa6b2 }); put('hudson_yards_55', hy55(), { hp: 640, tint: 0x4a5052 }); put('sky_42', sky(), { hp: 620, tint: 0x8fa6b2 }); put('sutton_tower', sutton(), { hp: 320, tint: 0xcfc3ac });
  return Q.done();
}
