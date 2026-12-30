// More houses of New York that everybody knows by their shape and that the map had as plain blocks: the two towers whose fronts sweep out
// to the pavement, Hampshire House, the old McGraw-Hill Building, the Beekman Tower, the Knickerbocker, Bloomingdale's, the Park Avenue
// Armory, Saint Paul the Apostle, City Center, the Ford Foundation's garden, the glass sails of the IAC Building, the museum on Columbus
// Circle. Outlines and heights: OpenStreetMap contributors, ODbL 1.0; the rest from photographs.
import { quads } from './museumCampus.js';
import { Skin, parkQuarter } from './nycKit.js';
import { ownAt } from './nycOwn.js';
import { win, cornice, balus } from './nycTheatres.js';
import { E, W, N, S, face, spike } from './nycAvenue.js';

/** A tower between two fronts (north and south) that curve out to the street: w long, zt half as deep above hc, zb at the foot. */
function sweep(q, o) {
  const { w, zt, zb, hc, H, t, n, rise = 2.9, end, x = w / 2 } = o, P = (y) => zt + (zb - zt) * (1 - Math.min(1, y / hc)) ** 2.2, k = Math.round(hc / rise), ys = [...Array.from({ length: k + 1 }, (_, i) => i * hc / k), H];
  for (let i = 0; i < ys.length - 1; i++) {
    const a = ys[i], b = ys[i + 1], za = P(a), zb1 = P(b), m = Math.max(1, Math.round((b - a) / rise));
    q.panel(t, [-x, a, za], [x, a, za], [x, b, zb1], [-x, b, zb1], n, m); q.panel(t, [x, a, -za], [-x, a, -za], [-x, b, -zb1], [x, b, -zb1], n, m);
    q.add(end, quads([[[x, a, za], [x, a, -za], [x, b, -zb1], [x, b, zb1]], [[-x, a, -za], [-x, a, za], [-x, b, zb1], [-x, b, -zb1]]]));
    for (const u of o.ribs || []) for (const e of [-1, 1]) q.limb(o.rc, [u, a, e * (za + 0.03)], [u, b, e * (zb1 + 0.03)], o.rw || 0.07, o.rw || 0.07, 4);
    for (const s of [-1, 1]) for (const e of [-1, 1]) q.limb(end, [s * x, a, e * (za + 0.02)], [s * x, b, e * (zb1 + 0.02)], 0.16, 0.16, 4);
  }
  q.box(end, 2 * x + 0.2, 0.5, 2 * zt + 0.2, 0, H, 0); q.floor('roof', 2 * x - 0.3, 2 * zt - 0.3, 0, H + 0.51, 0); q.bar('louver', -x * 0.6, x * 0.6, -zt * 0.55, zt * 0.55, H + 0.5, H + 1.2, { top: 'roof' });
  return P;
}
/** 9 West 57th Street (Gordon Bunshaft, 1974): dark glass that slides down to the pavement, travertine ends with the steel's crosses showing. */
function solow() {
  const q = new Skin(), C = 0xd9d2c4, zt = 2.75, H = 39.8, x = 7.55, P = sweep(q, { w: 2 * x, zt, zb: 4.9, hc: 17.4, H, t: 'curtaindk', n: 5, end: C, ribs: [-5.6, -3.7, -1.9, 0, 1.9, 3.7, 5.6], rc: 0x2a3036, rw: 0.035 });
  for (const s of [-1, 1]) { q.box('dark', 0.05, H - 1.4, 2.5, s * (x + 0.02), 0.9, 0); for (let i = 0; i < 8; i++) { const y = 1 + i * 4.75, y1 = y + 4.6; for (const e of [-1, 1]) q.limb('iron', [s * (x + 0.06), y, -e * 1.15], [s * (x + 0.06), y1, e * 1.15], 0.09, 0.09, 4); q.box('iron', 0.1, 0.16, 2.5, s * (x + 0.05), y1, 0); } }
  for (const [ry, z] of [[S, P(0.45)], [N, P(0.45)]]) face(q, ry, (s) => { s.wall('doors', 2.4, 0.86, 0, 0.03, z + 0.16, 0, { n: 6 }); s.box(C, 3, 0.12, 0.5, 0, 0.92, z + 0.12); for (const e of [-1, 1]) s.wall('lobby', 4.6, 0.9, e * 4.1, 0.04, z + 0.16, 0, { n: 5 }); });
  return q;
}
/** The Grace Building (Gordon Bunshaft, 1974): the same sweep in white travertine, over Bryant Park. */
function grace() {
  const q = new Skin(), C = 0xe4dfd2, x = 7.05; const R = []; for (let i = 0; i <= 16; i++) R.push(-x + i * 2 * x / 16);
  const P = sweep(q, { w: 2 * x, zt: 3.7, zb: 5.5, hc: 14.5, H: 37.2, t: 'curtaindk', n: 5, end: C, ribs: R, rc: C, rw: 0.13 });
  for (let i = 0; i < 50; i++) { const y = 1.4 + i * 0.725, z = P(y); if (y < 37) for (const e of [-1, 1]) q.box(C, 2 * x, 0.2, 0.07, 0, y, e * (z + 0.01)); }
  for (const ry of [S, N]) face(q, ry, (s) => { const z = P(0.4) + 0.15; s.wall('lobby', 9, 0.95, 0, 0.04, z, 0, { n: 8 }); s.wall('doors', 2, 0.86, 0, 0.04, z + 0.02, 0, { n: 5 }); s.box(C, 13.8, 0.16, 0.3, 0, 1.02, z); });
  return q;
}
/** Hampshire House (Caughey and Evans, 1937): white brick under a copper roof as steep as a chateau's, a tall chimney at either end. */
function hampshire() {
  const q = new Skin(), X = 3.1, Z = 3.65, C = 0xd8d4c8, G = 'verdigris'; // (-z: Central Park South)
  q.bar('whitewin', -X, X, -Z, Z, 0, 16.6, { m: 22, top: 'roof', rim: 0.18, rimc: C }); q.bar('ashlar', -X - 0.04, X + 0.04, -Z - 0.04, Z + 0.04, 0, 1.5, { top: C });
  q.bar('whitewin', -X + 0.35, X - 0.35, -Z + 0.8, Z - 0.6, 16.6, 19, { m: 3, top: 'roof', rim: 0.16, rimc: C }); q.bar('whitewin', -X + 0.6, X - 0.6, -Z + 1.5, Z - 1.1, 19, 21.2, { m: 3, top: C });
  const x = X - 0.5, z0 = -Z + 1.4, z1 = Z - 1, y = 21.2, h = 3.9, m = (z0 + z1) / 2, r = x - 0.75;
  q.panel('copper', [x, y, z0], [-x, y, z0], [-r, y + h, m], [r, y + h, m], 3, 2); q.panel('copper', [-x, y, z1], [x, y, z1], [r, y + h, m], [-r, y + h, m], 3, 2); q.add(0x5f8f7c, quads([[[x, y, z1], [x, y, z0], [r, y + h, m]], [[-x, y, z0], [-x, y, z1], [-r, y + h, m]]])); q.box(G, 2 * r, 0.16, 0.2, 0, y + h - 0.06, m);
  for (const [ry, f] of [[N, -z0], [S, z1]]) face(q, ry, (s) => { for (let i = 0; i < 4; i++) { const u = -1.65 + i * 1.1; s.box(C, 0.52, 1, 0.5, u, y - 0.1, f - 0.28); s.box('glass', 0.3, 0.6, 0.02, u, y + 0.1, f - 0.02); s.cyl(G, 0, 0.42, 0.55, 4, u, y + 0.9, f - 0.28); if (i < 3) { s.box(G, 0.34, 0.5, 0.5, u + 0.55, y + 1.5, f - 0.95); s.box('dark', 0.2, 0.3, 0.02, u + 0.55, y + 1.6, f - 0.69); } } });
  for (const e of [-1, 1]) { q.box(C, 0.5, 8, 0.85, e * (x - 0.05), 18.6, m); q.box(0xbab4a6, 0.62, 0.16, 0.97, e * (x - 0.05), 26.5, m); for (const v of [-0.22, 0.22]) q.cyl(0x9a5a40, 0.08, 0.1, 0.5, 6, e * (x - 0.05), 26.65, m + v); }
  face(q, N, (s) => { for (let i = 0; i < 5; i++) s.wall(i === 2 ? 'doors' : 'lobby', 0.86, i === 2 ? 0.86 : 0.98, -2.3 + i * 1.15, 0.04, Z + 0.055, 0, { n: i === 2 ? 2 : 1 }); s.box(G, 1.3, 0.08, 1.1, 0, 1, Z + 0.55); s.sign('HAMPSHIRE HOUSE', 'gold', 0.13, 0, 1.08, Z + 1.1, 0, { w: 1.4 }); for (const e of [-0.55, 0.55]) s.cyl('brass', 0.02, 0.02, 1, 5, e, 0, Z + 1.02); cornice(s, Z, 2 * X, 1.52, C, 0.16); for (const y1 of [6.2, 11.4]) for (const e of [-1, 1]) { s.box(C, 1.6, 0.07, 0.24, e * 1.4, y1, Z + 0.12); s.rail('iron', [e * 1.4 - 0.75, Z + 0.22], [e * 1.4 + 0.75, Z + 0.22], y1 + 0.07, 0.2, 0.14, { t: 0.016 }); } });
  return q;
}
/** The McGraw-Hill Building (Raymond Hood, 1931): bands of blue-green tile and metal windows, step on step, its name in the fins of the crown. */
function mcgraw() {
  const q = new Skin(), T = 0x64908a, L = 0x86b8ae, Z = 5.85; // (-z: 42nd Street)
  const mass = (x0, x1, z0, z1, y0, y1) => { q.bar('darkgrid', x0, x1, z0, z1, y0, y1, { top: 'roof' }); const n = Math.round((y1 - y0) / 0.72); for (let i = 0; i <= n; i++) q.box(i % 2 ? T : 0x5c8883, x1 - x0 + 0.1, 0.32, z1 - z0 + 0.1, (x0 + x1) / 2, y0 + i * (y1 - y0) / n - (i === n ? 0.32 : 0), (z0 + z1) / 2); for (const x of [x0, x1]) for (const z of [z0, z1]) q.box(T, 0.4, y1 - y0, 0.4, x + (x === x0 ? 0.16 : -0.16), y0, z + (z === z0 ? 0.16 : -0.16)); };
  mass(-4.6, 4.6, -Z, Z, 1.5, 6.6); mass(-3.9, 3.9, -Z + 0.35, Z - 0.35, 6.6, 9.6); mass(-3.2, 3.2, -Z + 0.6, Z - 0.6, 9.6, 12.4); mass(-2.5, 2.5, -Z + 0.85, Z - 0.85, 12.4, 26); mass(-2.1, 2.1, -Z + 1.6, Z - 1.6, 26, 27.6);
  // the foot in dark blue and green enamel, the crown in fins
  q.box(0x16323a, 9.25, 1.5, 2 * Z + 0.05, 0, 0, 0); for (let i = 0; i < 5; i++) q.box(i % 2 ? L : 'gold', 9.32, 0.05, 2 * Z + 0.12, 0, 0.95 + i * 0.12, 0); for (const ry of [N, S]) face(q, ry, (s) => { for (let i = 0; i < 5; i++) s.wall(i === 2 ? 'doors' : 'shops', 1.5, 0.84, -3.6 + i * 1.8, 0.04, Z + 0.06, 0, { n: i === 2 ? 4 : 2 }); });
  for (let i = 0; i < 6; i++) q.box(L, 5.1 - i * 0.12, 0.13, 8.9 - i * 0.1, 0, 26.15 + i * 0.3, 0); for (const ry of [N, S]) face(q, ry, (s) => { s.sign('MCGRAW-HILL', 'dark', 0.78, 0, 26.35, 4.55, 0, { w: 4.6, back: 0x16323a, board: 0.05 }); }); q.box(T, 3.4, 1, 5.8, 0, 27.6, 0); q.box(L, 3.6, 0.12, 6, 0, 28.6, 0); q.box(T, 1.8, 0.7, 3.6, 0, 28.7, 0);
  return q;
}
/** The Beekman Tower (John Mead Howells, 1928): tan brick with its corners cut deep, ribs from the pavement to the crown. */
function beekman() {
  const q = new Skin(), C = 0xb0946c, D = 0x8a7252, A = 0xd9b98a; // (-x: First Avenue, -z: Mitchell Place)
  q.bar('buffwin', 0.2, 3.7, -1.9, 2.3, 0, 5.6, { top: 'roof', rim: 0.2, rimc: C }); q.bar('buff', -3.75, 1, -2.35, 2.35, 0, 1.9, { top: C, rim: 0.16, rimc: A });
  const oct = (w, d, c) => [[-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c], [w - c, d], [-w + c, d], [-w, d - c], [-w, -d + c]].map(([x, z]) => [x - 1.3, z]);
  for (const [w, d, c, y0, y1] of [[2.35, 2.2, 0.7, 0, 13.4], [2.05, 1.9, 0.65, 13.4, 15.2], [1.65, 1.5, 0.55, 15.2, 16.6]]) {
    const P = oct(w, d, c); q.ring('buffwin', P, y0, y1, { m: Math.round((y1 - y0) / 0.66), top: C });
    P.forEach((p, i) => { const r = P[(i + 1) % 8], l = Math.hypot(r[0] - p[0], r[1] - p[1]), n = Math.max(1, Math.round(l / 0.72)), ry = Math.atan2(-(r[1] - p[1]), r[0] - p[0]); for (let j = 0; j < n; j++) { const t = j / n, h = y1 - y0 + (j ? 0.18 : 0.5); q.box(j ? D : C, j ? 0.12 : 0.34, h, j ? 0.14 : 0.34, p[0] + (r[0] - p[0]) * t, y0, p[1] + (r[1] - p[1]) * t, ry); q.box(A, j ? 0.14 : 0.36, 0.12, j ? 0.16 : 0.36, p[0] + (r[0] - p[0]) * t, y0 + h, p[1] + (r[1] - p[1]) * t, ry); } });
  }
  q.box(D, 1.6, 0.9, 1.4, -1.3, 16.6, 0); for (let i = 0; i < 4; i++) q.box(A, 1.7, 0.06, 1.5, -1.3, 16.75 + i * 0.2, 0);
  for (const [ry, f, n] of [[W, 3.75, 3], [N, 2.35, 3], [S, 2.35, 3]]) face(q, ry, (s) => { for (let i = 0; i < n; i++) { const x = (i - 1) * 1.3 + (ry === N ? 1.3 : ry === S ? -1.3 : 0); s.arch(A, 0.55, 1.25, x, 0.05, f, 0, i === 1 && ry !== S ? 'grille' : 'warm', { frame: 0.09, d: 0.06, n: 7 }); } });
  return q;
}
/** The Knickerbocker (Marvin and Davis, 1906): red brick and terracotta, green mansards over a deep cornice; the hotel of Forty-second Street and Broadway. */
function knickerbocker() {
  const q = new Skin(), C = 0xc9b99c, G = 'verdigris', H = 9.9, x0 = -6.2, x1 = 6.2, z0 = -5.75, z1 = 1.2; // (-z: 42nd Street, -x: Broadway)
  q.bar('brickwin', x0, x1, z0, z1, 0, H, { m: 13, top: null }); q.bar('brickwin', 1.6, x1, z1, 5.75, 0, H, { m: 13, top: 'roof', rim: 0.2, rimc: C }); q.bar('limewin', -4.5, 1.6, z1, 5.75, 0, 6.4, { top: 'roof', rim: 0.18, rimc: C });
  // the mansard: its slopes, two rows of dormers
  const i = 1.05, y = H + 2.3, A = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], B = [[x0 + i, z0 + i], [x1 - i, z0 + i], [x1 - i, z1 - i], [x0 + i, z1 - i]]; A.forEach((p, j) => { const k = (j + 1) % 4; q.panel('copper', [A[k][0], H, A[k][1]], [p[0], H, p[1]], [B[j][0], y, B[j][1]], [B[k][0], y, B[k][1]], Math.round(Math.hypot(A[k][0] - p[0], A[k][1] - p[1]) / 1.4), 1); }); q.flat(0x5c6a64, B, y);
  for (const [ry, hw, f, ox, oz] of [[N, 6.2, -z0, 0, 0], [W, (z1 - z0) / 2, -x0, 0, (z0 + z1) / 2], [S, 6.2, z1, 0, 0]]) face(q, ry, (s) => {
    s.rail(G, [-hw + i, f - i], [hw - i, f - i], y, 0.3, 0.2, { t: 0.03 }); const n = Math.round(hw * 1.1); for (let j = 0; j < n; j++) { const x = -hw + 0.7 + j * (2 * hw - 1.4) / (n - 1); s.box(G, 0.52, 0.95, 0.7, x, H + 0.15, f - 0.5); s.box('glass', 0.32, 0.6, 0.02, x, H + 0.3, f - 0.14); s.cyl(G, 0, 0.42, 0.45, 4, x, H + 1.08, f - 0.5); if (j % 2) { s.cyl(G, 0.18, 0.18, 0.4, 8, x, H + 1.5, f - 0.72); } }
    if (ry === S) return; for (const [yy, d] of [[1.55, 0.2], [2.9, 0.1], [7.8, 0.14]]) s.box(C, 2 * hw + 0.1, 0.14, d, 0, yy, f + d / 2); cornice(s, f, 2 * hw + 0.3, H - 0.1, G, 0.5); const k = Math.round(hw * 1.2); for (let j = 0; j <= k; j++) s.box(C, 0.16, 5, 0.07, -hw + 0.08 + j * (2 * hw - 0.16) / k, 2.95, f + 0.03);
    for (const e of [-1, 0, 1]) { const x = e * hw * 0.62; for (const yy of [3.8, 5.3, 6.8]) { s.box(C, 0.8, 0.08, 0.3, x, yy, f + 0.14); s.rail('iron', [x - 0.38, f + 0.27], [x + 0.38, f + 0.27], yy + 0.08, 0.2, 0.13, { t: 0.016 }); } } s.box(0x2a2724, 2 * hw, 1.45, 0.05, 0, 0, f + 0.02); const m = Math.round(hw * 0.9); for (let j = 0; j < m; j++) { const x = -hw + (j + 0.5) * 2 * hw / m; if (ry === N && j === m >> 1) { s.wall('doors', 1.2, 0.86, x, 0.03, f + 0.06, 0, { n: 3 }); s.box(G, 1.6, 0.1, 0.8, x, 1, f + 0.4); s.sign('THE KNICKERBOCKER', 'gold', 0.14, x, 1.1, f + 0.8, 0, { w: 1.7, board: 0.02, thick: 0.03 }); } else s.wall('shops', 2 * hw / m - 0.3, 1.1, x, 0.05, f + 0.06, 0, { n: 1 }); }
  }, ox, oz);
  return q;
}
/** Bloomingdale's: a block of houses grown into one store from Lexington to Third, its Lexington front of 1931 in black glass and pale stone. */
function bloomingdales() {
  const q = new Skin(), X = 12.6, Z = 6, C = 0xb9b2a4, K = 0x17181a, xa = -3.9, xb = 4.6, B = 0x8a4c3c; // (-x: Lexington Avenue, +x: Third Avenue)
  // Lexington Avenue, 1931: eleven storeys of pale stone, stepped back twice; two older houses; Third Avenue's end with a floor set back over it
  q.bar('ribwin', -X, xa, -Z, Z, 0, 8.6, { m: 10, top: 'roof', rim: 0.25, rimc: C }); q.bar('ribwin', -X + 1, xa - 0.6, -Z + 1, Z - 1, 8.6, 10.1, { m: 2, top: 'roof', rim: 0.2, rimc: C }); q.bar('ribwin', -X + 2.2, xa - 1.6, -Z + 2.2, Z - 2.2, 10.1, 11.5, { m: 2, top: 'roof', rim: 0.2, rimc: C });
  q.bar('brickwin', xa, xb, -Z, 0.6, 0, 6.6, { m: 8, top: 'roof', rim: 0.2, rimc: B }); q.bar('buffwin', xa, xb, 0.6, Z, 0, 7.5, { m: 8, top: 'roof', rim: 0.2, rimc: C }); q.bar('limewin', xb, X, -Z, Z, 0, 7.9, { m: 8, top: 'roof', rim: 0.24, rimc: C }); q.bar('curtaindk', xb + 1, X - 1.2, -Z + 1.2, Z - 1.2, 7.9, 8.9, { m: 1, top: 'roof', rim: 0.12, rimc: 0x6c706e });
  for (const [x, z, w, d, y] of [[-0.5, -2.4, 3, 2.4, 6.6], [2.8, -4, 1.6, 1.6, 6.6], [0.4, 3.4, 3.4, 2.4, 7.5], [8.4, 1.5, 3, 2.4, 8.9]]) { q.box(0x7f7a70, w, 0.9, d, x, y, z); q.box('steel', w * 0.5, 0.24, d * 0.5, x, y + 0.9, z); } q.cyl(0x6a4a34, 0.6, 0.65, 1.1, 10, 3.2, 8.1, 4.4); q.cyl(0x55504a, 0, 0.7, 0.4, 10, 3.2, 9.2, 4.4); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.box('iron', 0.06, 0.6, 0.06, 3.2 + a * 0.4, 7.5, 4.4 + b * 0.4);
  /** Piers up a wall of the 1931 house: over each parapet they end in a pale cap. */
  const piers = (s, f, x0, x1, n, y0, y1) => { for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, e = i === 0 || i === n; s.box(C, e ? 0.7 : 0.42, y1 - y0 + 0.3, 0.2, x, y0, f + 0.08); s.box('chrome', 0.07, y1 - y0 - 0.2, 0.05, x, y0 + 0.1, f + 0.2); s.box(0xd2ccbf, e ? 0.8 : 0.52, 0.34, 0.3, x, y1 + 0.2, f + 0.05); } };
  for (const [ry, hw, f] of [[W, Z, X], [E, Z, X], [N, X, Z], [S, X, Z]]) face(q, ry, (s) => {
    s.box(K, 2 * hw + 0.04, 1.6, 0.05, 0, 0, f + 0.02); const n = Math.round(hw * 0.95); for (let i = 0; i < n; i++) { const b = 2 * hw / n, x = -hw + (i + 0.5) * b, d = i === n >> 1 || (hw > 9 && (i === 2 || i === n - 3)); s.wall(d ? 'doors' : 'shops', b - 0.3, d ? 0.86 : 1, x, 0.05, f + 0.055, 0, { n: d ? 4 : 2 }); }
    s.box('chrome', 2 * hw + 0.1, 0.05, 0.08, 0, 1.12, f + 0.04); s.box('chrome', 2 * hw + 0.1, 0.05, 0.08, 0, 1.58, f + 0.04);
    if (ry === W) { s.box(K, 5, 0.34, 1, 0, 1.14, f + 0.5); s.box('cream', 4.9, 0.02, 0.9, 0, 1.12, f + 0.5); s.sign("BLOOMINGDALE'S", 'dark', 0.26, 0, 1.18, f + 1.02, 0, { w: 4.4 }); for (let i = 0; i < 7; i++) { const x = -4.5 + i * 1.5; s.limb('steel', [x, 1.9, f + 0.05], [x, 2.9, f + 0.75], 0.018, 0.012, 4); s.box([0xb22234, 0xf4f0ea, 0x24407c][i % 3], 0.02, 0.62, 0.36, x, 2, f + 0.55); } piers(s, f, -Z + 0.35, Z - 0.35, 5, 1.6, 8.6); piers(s, f - 1, -Z + 1.35, Z - 1.35, 4, 8.8, 10.1); piers(s, f - 2.2, -Z + 2.5, Z - 2.5, 3, 10.3, 11.5); return; }
    if (ry === E) { s.box(K, 4.4, 0.3, 0.8, 0, 1.14, f + 0.4); s.sign("BLOOMINGDALE'S", 'dark', 0.24, 0, 1.18, f + 0.82, 0, { w: 3.8 }); for (let i = 0; i <= 5; i++) s.box(0xd6d0c2, 0.36, 6.3, 0.14, -Z + 0.18 + i * (2 * Z - 0.36) / 5, 1.6, f + 0.06); s.box(0xd6d0c2, 2 * Z, 0.3, 0.2, 0, 7.6, f + 0.08); return; }
    const e = ry === N ? -1 : 1, side = (a, b) => (e > 0 ? [a, b] : [-b, -a]); s.sign("BLOOMINGDALE'S", 'dark', 0.24, 0, 1.22, f + 0.08, 0, { w: 3.6 }); piers(s, f, ...side(-X + 0.35, xa - 0.25), 5, 1.6, 8.6); piers(s, f - 1, ...side(-X + 1.4, xa - 0.9), 4, 8.8, 10.1);
    { const [a, b] = side(xa, xb), m = (a + b) / 2, y = ry === N ? 6.3 : 7.2, c1 = ry === N ? 0xb98a72 : 0xd2c3a0; s.box(c1, b - a, 0.16, 0.36, m, y, f + 0.14); s.box(c1, b - a, 0.1, 0.16, m, y - 1.05, f + 0.05); for (let i = 0; i < 11; i++) s.box(c1, 0.12, 0.2, 0.26, a + 0.3 + i * (b - a - 0.6) / 10, y - 0.2, f + 0.1); s.box(c1, b - a, 0.1, 0.14, m, 2.3, f + 0.04); }
    { const [a, b] = side(xb, X); for (let i = 0; i <= 4; i++) s.box(0xd6d0c2, 0.36, 6.3, 0.14, a + 0.18 + i * (b - a - 0.36) / 4, 1.6, f + 0.06); s.box(0xd6d0c2, b - a, 0.3, 0.2, (a + b) / 2, 7.6, f + 0.08); }
  });
  return q;
}
/** The Seventh Regiment's armory (Charles W. Clinton, 1880): red brick banded with granite, battlements and square towers on Park Avenue, the drill hall's great iron vault behind. */
function armory() {
  const q = new Skin(), X = 11.9, Z = 5.4, C = 0xbfb5a4, B = 0x80493b, H = 4.6, xb = -5.6; // (-x: Park Avenue)
  q.bar('brick', -X, xb, -Z, Z, 0, H, { top: 'roof' }); q.bar('brick', xb, X, -Z + 0.1, Z - 0.1, 0, 3.4, { top: null }); q.box(C, 2 * X + 0.12, 0.5, 2 * Z + 0.12, 0, 0, 0);
  // the vault: ten flats of tin on iron ribs, a lantern along its top, the ends of brick and glass
  const n = 10, R = Z - 0.15, at = (i) => { const a = Math.PI * i / n; return [3.4 + Math.sin(a) * 3.4, -Math.cos(a) * R]; }; for (let i = 0; i < n; i++) { const [y0, z0] = at(i), [y1, z1] = at(i + 1); q.panel('steelsheet', [X, y0, z0], [xb, y0, z0], [xb, y1, z1], [X, y1, z1], 7, 1); q.add(B, quads([[[X, 3.4, 0], [X, y0, z0], [X, y1, z1]], [[xb, 3.4, 0], [xb, y1, z1], [xb, y0, z0]]])); }
  q.bar('panes', xb + 0.8, X - 0.8, -0.9, 0.9, 6.5, 7.15, { top: 'slate' }); for (let i = 0; i < 8; i++) for (let j = 0; j < n; j++) { const x = xb + 1.1 + i * 2.25, [y0, z0] = at(j), [y1, z1] = at(j + 1); q.limb(0x59605f, [x, y0 + 0.03, z0], [x, y1 + 0.03, z1], 0.05, 0.05, 4); }
  const merlon = (s, w, f, y, x = 0) => { s.box(B, w, 0.3, 0.2, x, y, f - 0.08); s.box(C, w + 0.1, 0.1, 0.3, x, y - 0.1, f - 0.04); const k = Math.max(3, Math.round(w / 0.5)); for (let i = 0; i < k; i++) { s.box(B, w / k * 0.58, 0.24, 0.2, x - w / 2 + (i + 0.5) * w / k, y + 0.3, f - 0.08); s.box(C, w / k * 0.64, 0.05, 0.26, x - w / 2 + (i + 0.5) * w / k, y + 0.54, f - 0.08); } };
  const wall = (s, hw, f, k, h, ox = 0) => { for (const y of [1.25, 1.55, 2.75, 3.05, 4.1]) if (y < h) s.box(C, 2 * hw, 0.09, 0.05, ox, y, f + 0.02); for (let i = 0; i < k; i++) { const x = ox - hw + (i + 0.5) * 2 * hw / k; win(s, f, x, 0.62, 0.38, 0.6, C, { head: 1 }); s.arch(C, 0.5, 0.85, x, 1.75, f, 0, 'glass', { frame: 0.1, d: 0.06, n: 6 }); if (h > 4) win(s, f, x, 3.2, 0.42, 0.62, C, { head: 1 }); } };
  face(q, W, (s) => { wall(s, 1.7, X, 3, H, -2.95); wall(s, 1.7, X, 3, H, 2.95); for (const e of [-1, 1]) merlon(s, 3.4, X, H, e * 2.95); });
  for (const ry of [N, S]) face(q, ry, (s) => { const e = ry === N ? 1 : -1; wall(s, (X + xb) / 2, Z, 5, H, e * (X - (X + xb) / 2)); merlon(s, X + xb, Z, H, e * (X - (X + xb) / 2)); for (let i = 0; i < 9; i++) { const x = e * (4.6 - i * 1.95); s.box(B, 0.4, 3.5, 0.3, x - e * 0.95, 0, Z); s.box(C, 0.5, 0.1, 0.4, x - e * 0.95, 3.5, Z); s.arch(C, 0.6, 1.3, x, 1.2, Z - 0.1, 0, 'glass', { frame: 0.1, d: 0.06, n: 6 }); } });
  // the towers: one over the door, one at each corner
  const tower = (z, w, h) => { const x = -X + w / 2 - 0.35; q.box(B, w, h, w, x, 0, z); for (const y of [1.25, 2.9, h - 1.1]) q.box(C, w + 0.08, 0.1, w + 0.08, x, y, z); for (const ry of [W, E, N, S]) face(q, ry, (s) => { merlon(s, w + 0.16, w / 2 + 0.1, h - 0.1); s.arch(C, 0.44, 0.9, 0, h - 1.9, w / 2, 0, 'dark', { frame: 0.09, d: 0.06, n: 6 }); for (const e of [-1, 1]) for (let i = 0; i < 9; i++) s.box(C, i % 2 ? 0.26 : 0.16, 0.16, 0.05, e * (w / 2 - 0.1), 0.6 + i * (h - 1) / 9, w / 2 + 0.02); }, x, z); };
  tower(-Z + 0.75, 1.9, 6); tower(Z - 0.75, 1.9, 6); tower(0, 2.5, 7.1); face(q, W, (s) => { const f = X + 0.36; s.arch(C, 1.1, 1.7, 0, 0.1, f, 0, 'grille', { frame: 0.22, d: 0.16, n: 9 }); s.steps(C, 2, 0.14, 0.3, 2, 0, f + 0.02); for (const e of [-0.45, 0.45]) win(s, f, e, 2.2, 0.34, 0.7, C, { head: 1 }); for (const e of [-1, 1]) { s.cyl('bronze', 0.03, 0.05, 1.1, 6, e * 1.15, 0, f + 0.35); s.ball('cream', 0.11, e * 1.15, 1.2, f + 0.35); } });
  q.flag([0x3c3b6e, 0xb22234, 0xf4f0ea], -X + 0.9, 7.5, 0, 1.9, 0.4, { l: 0.9 });
  return q;
}
/** Saint Paul the Apostle (Jeremiah O'Rourke, 1884): a fortress of grey stone from the old aqueduct, two square towers without spires. */
function paul() {
  const q = new Skin(), C = 0x8f8c86, D = 0x757169, z = 3.0, x0 = -8.8, F = 8.3; // (+x: Columbus Avenue)
  q.bar('greystone', x0, F - 1, -z - 1, z + 1, 0, 3, { top: 'slate' }); q.bar('greystone', x0, F - 0.3, -z + 0.7, z - 0.7, 0, 5.3, { top: null }); const w = z - 0.6; q.panel('slate', [x0, 5.3, w], [F - 0.4, 5.3, w], [F - 0.4, 6.35, 0], [x0, 6.35, 0], 12, 1); q.panel('slate', [F - 0.4, 5.3, -w], [x0, 5.3, -w], [x0, 6.35, 0], [F - 0.4, 6.35, 0], 12, 1); q.add(C, quads([[[x0, 5.3, -w], [x0, 5.3, w], [x0, 6.35, 0]]]));
  for (const [ry, e] of [[S, 1], [N, -1]]) face(q, ry, (s) => { for (let i = 0; i < 8; i++) { const x = e * (-7.7 + i * 1.75); s.box(C, 0.34, 3.2, 0.3, x - e * 0.88, 0, z + 1); s.arch(D, 0.56, 1.3, x, 1.1, z + 1, 0, 0x2c3442, { frame: 0.11, d: 0.08, n: 6 }); s.arch(D, 0.5, 1.2, x, 3.7, z - 0.7, 0, 0x2c3442, { frame: 0.1, d: 0.07, n: 6 }); s.box(D, 1.7, 0.09, 0.09, x, 5.2, z - 0.68); } });
  // the towers and the front between them: three doors, a blue relief over them, a round window
  for (const e of [-1, 1]) { const tz = e * (z - 0.15), tx = F - 1.05; q.bar('greystone', tx - 1.15, tx + 1.15, tz - 1.15, tz + 1.15, 0, 6.8, { top: 'roof' }); for (const y of [2.6, 4.6, 6.7]) q.box(D, 2.42, 0.13, 2.42, tx, y, tz); for (const a of [-1, 1]) for (const b of [-1, 1]) { q.box(C, 0.42, 7, 0.42, tx + a * 1.05, 0, tz + b * 1.05); q.box(D, 0.5, 0.14, 0.5, tx + a * 1.05, 7, tz + b * 1.05); } for (const ry of [E, W, N, S]) face(q, ry, (s) => { for (const u of [-0.38, 0.38]) s.arch(D, 0.42, 1.4, u, 5, 1.15, 0, 'louver', { frame: 0.08, d: 0.08, n: 6 }); s.arch(D, 0.4, 1, 0, 3.1, 1.15, 0, 'dark', { frame: 0.08, d: 0.06, n: 6 }); for (let i = 0; i < 6; i++) s.box(C, 0.2, 0.18, 0.2, -0.85 + i * 0.34, 6.8, 1.05); }, tx, tz); }
  face(q, E, (s) => { const f = F - 0.2; s.wall('greystone', 3.6, 5.9, 0, 0, f); s.add(C, quads([[[-1.8, 0, 0], [1.8, 0, 0], [0, 0.8, 0]]]), 0, 5.9, f); for (const x of [-1.15, 0, 1.15]) s.arch(D, x ? 0.62 : 0.85, x ? 1.3 : 1.6, x, 0.24, f, 0, 'grille', { frame: 0.13, d: 0.14, n: 7 }); s.box(0x3a5478, 2.9, 1.1, 0.04, 0, 2.25, f + 0.02); s.box(C, 3.1, 0.12, 0.14, 0, 3.36, f + 0.04); s.box(C, 3.1, 0.1, 0.12, 0, 2.15, f + 0.04); for (const [x, r] of [[0, 0.34], [-0.95, 0.22], [0.95, 0.22]]) s.arch(0xcfcabd, r * 1.3, r * 2.4, x, 2.36, f + 0.045, 0, 0x4e6a90, { frame: 0.05, d: 0.03, n: 8 }); s.arch(D, 1.5, 1.7, 0, 3.7, f, 0, 0x2c3442, { frame: 0.14, d: 0.1, n: 10 }); for (const e of [-0.37, 0, 0.37]) s.box(D, 0.05, 1.5, 0.05, e, 3.7, f + 0.03); s.steps(0x9a968e, 4.4, 0.24, 0.6, 4, 0, f); });
  return q;
}
/** New York City Center (Harry P. Knowles, 1923): the Shriners' mosque turned theatre: tile, horseshoe arches, a dome of red tiles. */
function cityCenter() {
  const q = new Skin(), X = 4.5, Z = 6.05, C = 0xcbb287, D = 0xb0935f; // (+z: 55th Street)
  q.bar('buff', -X, X, -Z, 1, 0, 6.6, { top: 'roof', rim: 0.2, rimc: C }); q.bar('buff', -X + 0.6, X - 0.6, -Z, -2.6, 6.6, 8.3, { top: 'roof', rim: 0.18, rimc: C }); q.bar('ashlar', -X, X, 1, Z, 0, 5.6, { top: 'roof' });
  q.cyl(C, 2.85, 2.9, 0.7, 24, 0, 5.9, 1.6); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; q.box('dark', 0.26, 0.4, 0.04, Math.sin(a) * 2.88, 6.05, 1.6 + Math.cos(a) * 2.88, a); } q.ball(0xa4553a, 2.8, 0, 6.6, 1.6, 1, 0.72, 1, 20); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; for (let j = 0; j < 5; j++) { const u = j * 0.3, v = u + 0.3, P = (t) => [Math.sin(a) * Math.cos(t) * 2.82, 6.6 + Math.sin(t) * 2.03, 1.6 + Math.cos(a) * Math.cos(t) * 2.82]; q.limb(0x8a4230, P(u), P(v), 0.04, 0.04, 4); } } q.cyl('gold', 0.05, 0.18, 0.4, 8, 0, 8.58, 1.6); q.ball('gold', 0.12, 0, 9.05, 1.6); q.cyl('gold', 0.01, 0.03, 0.5, 4, 0, 9.1, 1.6);
  face(q, S, (s) => {
    const f = Z; s.box(D, 2 * X, 0.4, 0.06, 0, 0, f + 0.02); s.arch(C, 5.4, 5, 0, 0.1, f, 0, 'moorish', { frame: 0.34, d: 0.2, n: 18 }); s.arch(D, 4.9, 4.7, 0, 0.1, f + 0.01, 0, 'moorish', { frame: 0.14, d: 0.1, n: 18 });
    for (let i = 0; i < 9; i++) { const x = -1.92 + i * 0.48; s.arch('gold', 0.3, 0.95, x, 2.05, f + 0.05, 0, 'warm', { frame: 0.06, d: 0.05, n: 7 }); s.cyl(C, 0.04, 0.04, 0.7, 6, x + 0.24, 1.98, f + 0.12); } for (let i = 0; i < 5; i++) s.arch('gold', 0.3, 0.7, -0.96 + i * 0.48, 3.3, f + 0.05, 0, 'dark', { frame: 0.06, d: 0.05, n: 7 });
    s.wall('doors', 4.2, 0.86, 0, 0.03, f + 0.08, 0, { n: 12 }); s.box(0x1c1a1b, 5.8, 0.36, 1, 0, 1.1, f + 0.55); s.box('cream', 5.7, 0.02, 0.92, 0, 1.085, f + 0.55); s.sign('NEW YORK CITY CENTER', 'lit', 0.25, 0, 1.16, f + 1.07, 0, { w: 5.4 }); for (let i = 0; i < 6; i++) s.limb('iron', [-2.6 + i * 1.04, 1.46, f + 0.98], [-2.6 + i * 1.04, 2.1, f + 0.05], 0.014, 0.014, 4);
    for (const e of [-1, 1]) { for (const y of [1.2, 2.5, 3.8]) s.arch(D, 0.3, 0.75, e * 3.75, y, f, 0, 'glass', { frame: 0.07, d: 0.06, n: 6 }); s.wall('posters', 0.7, 0.6, e * 3.7, 0.2, f + 0.055, 0, { n: 1 }); } for (let i = 0; i < 15; i++) { s.box(C, 0.3, 0.3, 0.2, -4.2 + i * 0.6, 5.6, f - 0.1); s.arch(D, 0.34, 0.3, -4.2 + i * 0.6, 5.2, f, 0, C, { frame: 0.05, d: 0.08, n: 5 }); }
  });
  return q;
}
/** The Ford Foundation (Roche and Dinkeloo, 1967): offices on two sides of a garden twelve storeys high, piers of brown granite, beams of rusted steel. */
function ford() {
  const q = new Skin(), X = 5.25, Z = 5.05, C = 0x8c7a6c, R = 0x5e3a28, H = 9.2; // (the garden looks south and east; +z: 42nd Street)
  q.bar('curtaindk', -X + 0.1, X - 0.2, -Z + 0.1, -1.6, 0, H, { m: 12, top: 'roof' }); q.bar('curtaindk', -X + 0.1, -1.9, -1.6, Z - 0.2, 0, H, { m: 12, top: 'roof' });
  for (let i = 1; i <= 12; i++) { const y = i * H / 12 - 0.08; q.box(R, 2 * X, 0.1, 0.12, 0, y, -Z + 0.06); q.box(R, 0.12, 0.1, 2 * Z - 0.4, -X + 0.06, y, 0); if (i > 9) { q.box(R, 7, 0.1, 0.12, 1.7, y, Z - 0.1); q.box(R, 0.12, 0.1, 6.6, X - 0.1, y, 1.7); } }
  for (const [x, z, w, d] of [[-X + 0.3, Z - 0.4, 0.8, 0.8], [-X + 0.3, -Z + 0.4, 0.8, 0.8], [X - 0.3, -Z + 0.4, 0.7, 0.9], [X - 0.3, -1.6, 0.6, 1.1], [X - 0.35, Z - 0.4, 0.8, 0.7], [-1.9, Z - 0.3, 1.1, 0.6], [1.7, Z - 0.3, 0.5, 0.6], [-X + 0.2, 0, 0.5, 0.9], [-1.4, -Z + 0.2, 1.2, 0.5], [1.8, -Z + 0.2, 1.2, 0.5]]) q.box(C, w, H + 0.1, d, x, 0, z);
  // the glass over the garden: only its bars, so that the trees show; two storeys of offices bridge it at the top, a roof of glass lies within them
  for (let i = 0; i <= 8; i++) { const u = -1.8 + i * 0.86; q.box(R, 0.06, 7.4, 0.06, u, 0, Z - 0.15); q.box(R, 0.06, 7.4, 0.06, X - 0.15, 0, -1.5 + i * 0.8); } for (let j = 1; j <= 8; j++) { q.box(R, 6.9, 0.05, 0.06, 1.7, j * 0.92, Z - 0.15); q.box(R, 0.06, 0.05, 6.5, X - 0.15, j * 0.92, 1.7); }
  q.bar('curtaindk', -1.9, X - 0.2, Z - 1.3, Z - 0.16, 7.4, H, { m: 2, top: 'roof' }); q.bar('curtaindk', X - 1.3, X - 0.16, -1.6, Z - 1.3, 7.4, H, { m: 2, top: 'roof' }); for (let i = 0; i < 7; i++) q.box('glass', 5.8, 0.05, 0.62, 1, 8.7 + (i % 2) * 0.05, -1.25 + i * 0.75); q.wall('lobby', 6.8, 7.2, 1.6, 0.1, -1.58, S, { n: 8, m: 8 }); q.wall('lobby', 6.4, 7.2, -1.88, 0.1, 1.6, E, { n: 7, m: 8 });
  q.floor('bed', 6.8, 6.4, 1.6, 0.12, 1.7); q.floor('paving', 1.1, 6.4, -0.9, 0.14, 1.7); q.box('water', 1.2, 0.05, 1.2, 1.4, 0.13, 1.4); [[0.4, -0.6, 4.6], [2.9, 0.1, 5.4], [4.1, 2.4, 4.4], [2.2, 3.4, 5], [0.2, 3.1, 3.8], [3.6, 4.1, 3.2]].forEach(([x, z, h], i) => { q.limb(0x5a4632, [x, 0.1, z], [x + 0.1, h * 0.62, z - 0.05], 0.09, 0.05, 6); for (let k = 0; k < 5; k++) q.ball([0x46663a, 0x557a44, 0x3a5730][(i + k) % 3], 0.62 + (k % 3) * 0.13, x + Math.cos(k * 2.3) * 0.45, h * (0.58 + k * 0.09), z + Math.sin(k * 2.3) * 0.45, 1, 0.8, 1, 7); });
  face(q, N, (s) => { s.wall('doors', 1.8, 0.86, 0, 0.03, Z - 0.02, 0, { n: 5 }); s.box(R, 2.4, 0.1, 0.8, 0, 0.95, Z + 0.2); s.sign('FORD FOUNDATION', 'dark', 0.16, 0, 1.06, Z + 0.55, 0, { w: 2.2 }); });
  return q;
}
/** The IAC Building (Frank Gehry, 2007): milk-white glass in sails, five below and fewer above, each storey leaning a little off the last. */
function sails() {
  const q = new Skin(), H = 9, F = 9;
  const ring = (y) => { // the outline at height y: bulges between creases, the upper part set back
    const up = y > 5, k = up ? 0.8 : 1, hz = up ? 3.85 : 4.7, hx = up ? 2.9 : 3.9, lean = (up ? y - 5 : y) * 0.055, P = [], side = (x0, z0, x1, z1, n, b) => { const l = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l; for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const t = (i + j / 5) / n, c = Math.sin(Math.PI * j / 5) ** 0.8 * b * (0.75 + 0.5 * ((i * 7 + 3) % 4) / 4) * k, w = Math.sin(y * 0.45 + i * 1.9) * 0.1; P.push([x0 + (x1 - x0) * t + nx * (c + w), z0 + (z1 - z0) * t + nz * (c + w)]); } };
    const a = hx - lean, b = hz - lean, s = up ? 0.35 : 0; side(-a + s, -b, -a + s, b, up ? 3 : 5, -0.42); side(-a + s, b, a + s, b, up ? 1 : 2, -0.4); side(a + s, b, a + s, -b, up ? 3 : 4, -0.36); side(a + s, -b, -a + s, -b, up ? 1 : 2, -0.4); return P; };
  const loft = (c, A, B, y0, y1) => { const l = [], n = A.length; for (let i = 0; i < n; i++) { const k = (i + 1) % n; l.push([[A[i][0], y0, A[i][1]], [A[k][0], y0, A[k][1]], [B[k][0], y1, B[k][1]], [B[i][0], y1, B[i][1]]]); } q.add(c, quads(l)); };
  for (let i = 0; i < F; i++) { const y0 = i * H / F, h = H / F, y1 = y0 + h, e = 0.001, A = ring(y0 + e), B = ring(y1 - e), mid = (t) => A.map((p, j) => [p[0] + (B[j][0] - p[0]) * t, p[1] + (B[j][1] - p[1]) * t]); for (const [t0, t1, c] of i ? [[0, 0.34, 'frit'], [0.34, 0.46, 'fritmid'], [0.46, 0.7, 'glasslt'], [0.7, 0.82, 'fritmid'], [0.82, 1, 'frit']] : [[0, 0.8, 'glasslt'], [0.8, 1, 'frit']]) loft(c, mid(t0), mid(t1), y0 + h * t0, y0 + h * t1); if (i === 4) q.flat(0xc4c8c8, B, y1); }
  const T = ring(H); q.flat(0xb9bebe, T, H); q.bar('curtainlt', -1.3, 1.9, -2.6, 2.6, H, H + 0.6, { top: 0xb9bebe }); for (let i = 1; i < F; i++) { const A = ring(i * H / F + 0.001); A.forEach((p, j) => { if (j % 5 === 0) { const B = ring((i + 1) * H / F - 0.001); q.limb(0xe9eef0, [p[0], i * H / F, p[1]], [B[j][0], (i + 1) * H / F, B[j][1]], 0.025, 0.025, 4); } }); }
  face(q, N, (s) => { s.wall('doors', 1.4, 0.8, 0, 0.03, 5.05, 0, { n: 4 }); s.box('steel', 1.8, 0.07, 0.6, 0, 0.86, 5.2); });
  return q;
}
/** The Museum of Arts and Design, 2 Columbus Circle (Edward Durell Stone, 1964; new skin by Brad Cloepfil, 2008): pale glazed tile bent round the circle, cut by one long ribbon of glass. */
function arts() {
  const q = new Skin(), C = 0xd3d2cc, H = 8.8, P = [[-2.05, -1.7], [-1, -1.42], [0, -1.32], [1, -1.42], [2.65, -1.7], [2.65, 1.75], [-2.6, -0.1]]; // (-z: the circle, its front hollowed to it)
  q.ring('panel', P, 1.25, H, { top: 0x8a867e }); q.ring('panes', P.map(([x, z]) => [x * 0.94, z * 0.94]), 0, 1.25, { m: 1, top: null }); q.flat(C, P, 1.25); q.ring('panes', P.map(([x, z]) => [x * 1.004, z * 1.004]), 7.35, 7.95, { top: null });
  P.forEach((p, i) => { // the old building's lollipop columns, and the ribbons cut in the tile
    const r = P[(i + 1) % P.length], l = Math.hypot(r[0] - p[0], r[1] - p[1]), ry = Math.atan2(-(r[1] - p[1]), r[0] - p[0]) + Math.PI, s = new Skin(), n = Math.max(1, Math.round(l / 0.8));
    for (let j = 0; j < n; j++) { const x = -l / 2 + (j + 0.5) * l / n; s.cyl(C, 0.07, 0.09, 0.8, 8, x, 0, -0.03); s.cyl(C, 0.3, 0.3, 0.12, 14, x, 0, 0); const g = s.list[s.list.length - 1]; g.rotateX(Math.PI / 2); g.translate(0, 0.98, -0.06); }
    for (let j = 0; j < n + 1; j++) { const x = Math.max(-l / 2 + 0.12, Math.min(l / 2 - 0.12, -l / 2 + (j + 0.3) * l / (n + 0.6))), y0 = 1.6 + ((i * 5 + j * 3) % 7) * 0.62, h = 1.2 + ((i * 3 + j * 5) % 5) * 0.42, y1 = Math.min(7.1, y0 + h); s.box('glass', 0.1, y1 - y0, 0.03, x, y0, 0.012); if (j < n) s.box('glass', Math.min(l / n, l / 2 - x) * 0.9, 0.1, 0.03, x + l / n * 0.42, j % 2 ? y1 - 0.1 : y0, 0.012); }
    q.take(s, ry, (p[0] + r[0]) / 2, 0, (p[1] + r[1]) / 2);
  });
  face(q, N, (s) => { s.wall('doors', 1.1, 0.86, 0, 0.03, 1.37, 0, { n: 3 }); s.sign('MUSEUM OF ARTS AND DESIGN', 'dark', 0.14, 0, 1.28, 1.44, 0, { w: 2 }); });
  return q;
}

export function buildBlocks(c) {
  const Q = parkQuarter(c, 'cityQ'), put = (id, paint, hp, tint) => { const p = ownAt(id); return Q.put(id, p.x, p.z, p.rot, [p.w, p.d, p.height], paint, { name: p.name, hp, tint }); };
  put('solow_building', solow(), 260, 0x3a424a);
  put('w_r_grace_building', grace(), 250, 0xe4dfd2);
  put('hampshire_house', hampshire(), 180, 0xd8d4c8);
  put('mcgraw_hill_building', mcgraw(), 220, 0x2f8076);
  put('beekman_tower', beekman(), 130, 0xb0946c);
  put('the_knickerbocker_hotel', knickerbocker(), 190, 0x8a4c3c);
  put('bloomingdales', bloomingdales(), 250, 0xb9b2a4);
  put('park_avenue_armory', armory(), 220, 0x8a4636);
  put('church_of_saint_paul_the_apostle', paul(), 210, 0x8f8c86);
  put('new_york_city_center', cityCenter(), 150, 0xcbb287);
  put('ford_foundation_center_for_social_justic', ford(), 170, 0x8c7a6c);
  put('iac_building', sails(), 150, 0xdfe6e8);
  put('museum_of_arts_and_design', arts(), 100, 0xd3d2cc);
  return Q.done();
}
