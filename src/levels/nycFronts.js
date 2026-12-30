// Still more houses of New York known by their fronts or their tops, where the map had plain blocks: Tiffany's, the Crown Building, the
// Frick house behind its lawn, Saint Vartan's golden cone, the Starrett-Lehigh Building's miles of windows, the Dorilton, Gilsey House,
// Alwyn Court, the power house at the end of 59th Street, the Carlyle, the Fuller Building, Bush Tower. Outlines and heights:
// OpenStreetMap contributors, ODbL 1.0; the rest from photographs.
import { quads } from './museumCampus.js';
import { Skin, parkQuarter } from './nycKit.js';
import { ownAt } from './nycOwn.js';
import { win, cornice, balus } from './nycTheatres.js';
import { clock } from './nycCorners.js';
import { E, W, N, S, face, lancet, spike } from './nycAvenue.js';
import { cut, slope } from './nycSpires.js';

/** A water tank of cedar on its iron legs. */
const tank = (q, x, y, z, r = 0.5) => { for (const a of [-1, 1]) for (const b of [-1, 1]) q.box('iron', 0.05, r, 0.05, x + a * r * 0.6, y, z + b * r * 0.6); q.cyl(0x6a4a34, r * 0.95, r, r * 1.7, 12, x, y + r, z); q.cyl(0x55504a, 0, r * 1.08, r * 0.6, 12, x, y + r * 2.7, z); };
/** Every side of a ring [x, z] as a face to paint, its middle at x = 0 and its wall at z = 0: paint(skin, length, which). */
const sides = (q, P, paint) => P.forEach((p, i) => { const r = P[(i + 1) % P.length], l = Math.hypot(r[0] - p[0], r[1] - p[1]), s = new Skin(); paint(s, l, i); q.take(s, Math.atan2(-(r[1] - p[1]), r[0] - p[0]) + Math.PI, (p[0] + r[0]) / 2, 0, (p[1] + r[1]) / 2); });

/** Tiffany's (Cross and Cross, 1940; its glass top by Shohei Shigematsu, 2023): a plain box of limestone, small show windows, one great door with a clock over it. */
function tiffany() {
  const q = new Skin(), X = 3.65, Z = 2.5, C = 0xd8d1c0, G = 0xb6a596, H = 7.9; // (-x: Fifth Avenue, -z: 57th Street)
  q.bar('limewin', -X, X, -Z, Z, 2.35, H, { m: 6, top: 'roof', rim: 0.18, rimc: C }); q.bar('ashlar', -X - 0.05, X + 0.05, -Z - 0.05, Z + 0.05, 0, 2.35, { top: C }); q.box(G, 2 * X + 0.14, 0.4, 2 * Z + 0.14, 0, 0, 0);
  for (const [ry, hw, f, n] of [[W, Z, X, 5], [N, X, Z, 7]]) face(q, ry, (s) => {
    for (let i = 0; i <= n; i++) s.box(C, 0.3, H - 2.45, 0.1, -hw + 0.15 + i * (2 * hw - 0.3) / n, 2.35, f + 0.05); s.box(C, 2 * hw + 0.2, 0.12, 0.2, 0, 2.3, f + 0.1); cornice(s, f, 2 * hw + 0.2, H - 0.05, C, 0.26);
    for (let i = 0; i < n; i++) { const x = -hw + (i + 0.5) * 2 * hw / n; if (ry === W && i === 2) continue; s.box(G, 0.72, 0.72, 0.09, x, 0.42, f + 0.05); s.box('steel', 0.56, 0.56, 0.04, x, 0.5, f + 0.09); s.box('warm', 0.48, 0.48, 0.03, x, 0.54, f + 0.105); s.box(0x3aa89c, 0.13, 0.13, 0.05, x, 0.54, f + 0.12); win(s, f + 0.05, x, 1.5, 0.42, 0.5, C, { head: 1 }); }
    if (ry === W) { s.box(G, 1.15, 1.75, 0.16, 0, 0, f + 0.08); s.box('steel', 0.86, 1.55, 0.05, 0, 0, f + 0.16); s.wall('doors', 0.74, 0.7, 0, 0.02, f + 0.19, 0, { n: 2 }); s.wall('grille', 0.74, 0.72, 0, 0.76, f + 0.19, 0, { n: 2, m: 1 }); s.box('bronze', 0.4, 0.14, 0.3, 0, 1.78, f + 0.2); s.take(clock(0.27), 0, 0, 2.62, f + 0.3); s.cyl('verdigris', 0.03, 0.05, 0.44, 6, 0, 1.92, f + 0.22); s.sign('TIFFANY & CO.', 'dark', 0.17, 0, 1.55, f + 0.2, 0, { w: 1.1, board: 0.02, thick: 0.03 }); for (const e of [-1, 1]) s.flag([0x3c3b6e, 0xb22234, 0xf4f0ea], e * 1.5, 2.6, f + 0.35, 1.2, 0.3, { l: 0.6 }); }
  });
  // the glass on the roof: two storeys behind folded panes
  q.bar('curtainlt', -X + 0.5, X - 0.4, -Z + 0.45, Z - 0.3, H, H + 0.8, { top: 'roof' }); const n = 14; for (const [ry, hw, f] of [[W, Z - 0.35, X - 0.35], [N, X - 0.35, Z - 0.3], [E, Z - 0.35, X - 0.3], [S, X - 0.35, Z - 0.2]]) face(q, ry, (s) => { const k = Math.round(n * hw / X); for (let i = 0; i < k; i++) { const b = 2 * hw / k, x = -hw + i * b, y = H + 0.8, t = y + 1.5; s.add(i % 2 ? 'glasslt' : 'fritmid', quads([[[x, y, 0], [x + b / 2, y, 0.12], [x + b / 2, t, 0.12], [x, t, 0]], [[x + b / 2, y, 0.12], [x + b, y, 0], [x + b, t, 0], [x + b / 2, t, 0.12]]]), 0, 0, f - 0.1); } });
  q.box('steel', 2 * X - 0.5, 0.08, 2 * Z - 0.4, 0, H + 2.3, 0); q.floor('roof', 2 * X - 0.8, 2 * Z - 0.7, 0, H + 2.39, 0); q.box('steel', 2 * X - 0.5, 0.06, 2 * Z - 0.4, 0, H + 0.78, 0);
  return q;
}
/** The Crown Building (Warren and Wetmore, 1921): white stone, gilded bands at every step, and a top like a chateau's in green copper and gold. */
function crown() {
  const q = new Skin(), C = 0xe2dbcb, G = 'gold', x0 = -2.8, x1 = 6.7, z0 = -5.8, z1 = 0.1, mx = 3, mz = -2.85; // (+x: Fifth Avenue, -z: 57th Street)
  q.bar('whitewin', -6.6, -0.7, z1, 6, 0, 9.4, { m: 12, top: 'roof', rim: 0.18, rimc: C });
  const step = (w, d, y0, y1, ox = mx, oz = mz) => { const P = cut(w, d, 0.55, ox, oz); q.ring('whitewin', P, y0, y1, { m: Math.max(1, Math.round((y1 - y0) / 0.78)), top: C }); const R = cut(w + 0.16, d + 0.16, 0.6, ox, oz); q.ring('ashlar', R, y1 - 0.75, y1 - 0.62, { top: null }); sides(q, cut(w, d, 0.55, ox, oz), (s, l) => { s.box(G, l, 0.36, 0.05, 0, y1 - 0.52, 0.02); s.box(C, l + 0.1, 0.12, 0.24, 0, y1 - 0.12, 0.1); balus(s, 0.1, l, y1, C); const n = Math.round(l / 0.5); for (let i = 0; i < n; i++) s.ball(G, 0.07, -l / 2 + (i + 0.5) * l / n, y1 - 0.34, 0.06); }); };
  step(x1 - x0, z1 - z0, 0, 10.4, (x0 + x1) / 2, (z0 + z1) / 2); step(7, 5.2, 10.4, 13.2, 2.9); step(5.4, 4.6, 13.2, 15.8);
  const P = cut(3.9, 3.9, 0.5, mx, mz); q.ring('whitewin', P, 15.8, 21, { m: 7, top: C }); P.forEach(([x, z]) => { q.box(C, 0.2, 5.4, 0.2, x, 15.8, z); spike(q, G, x, 21.2, z, 0.12, 0.9); });
  sides(q, P, (s, l) => { s.box(G, l, 0.9, 0.06, 0, 20.1, 0.03); s.box(C, l + 0.2, 0.14, 0.3, 0, 21, 0.12); if (l > 1) { for (const e of [-0.85, 0, 0.85]) { s.arch(C, 0.44, 0.8, e, 20.14, 0.06, 0, 'dark', { frame: 0.08, d: 0.06, n: 6 }); } s.box(C, 1, 1.1, 0.5, 0, 21.1, -0.25); s.arch(G, 0.4, 0.75, 0, 21.2, 0.01, 0, 'dark', { frame: 0.09, d: 0.06, n: 6 }); s.cyl(G, 0, 0.55, 0.5, 4, 0, 22.2, -0.2); } });
  slope(q, 'copper', cut(3.7, 3.7, 0.45, mx, mz), cut(1.5, 1.5, 0.3, mx, mz), 21.15, 24, 2, 2); for (let i = 0; i < 8; i++) { const a = cut(3.72, 3.72, 0.45, mx, mz)[i], b = cut(1.54, 1.54, 0.3, mx, mz)[i]; q.limb(G, [a[0], 21.2, a[1]], [b[0], 24.02, b[1]], 0.05, 0.05, 4); }
  q.cyl(G, 0.8, 0.85, 0.16, 8, mx, 24, mz); for (let i = 0; i < 8; i++) q.cyl(G, 0.05, 0.05, 0.6, 5, mx + Math.cos(i * 0.785) * 0.6, 24.15, mz + Math.sin(i * 0.785) * 0.6); q.cyl(G, 0.05, 0.75, 0.75, 8, mx, 24.72, mz); q.cyl(G, 0.01, 0.03, 0.6, 4, mx, 25.4, mz);
  // the foot: shops two storeys high in bronze
  for (const [ry, hw, f, ox, oz] of [[E, 2.95, x1, 0, mz], [N, 4.75, -z0, 1.95, 0]]) face(q, ry, (s) => { s.box(C, 2 * hw - 1.1, 2.1, 0.06, 0, 0, f + 0.02); const n = ry === E ? 4 : 7, b = (2 * hw - 1.3) / n; for (let i = 0; i < n; i++) { const x = -hw + 0.65 + (i + 0.5) * b, d = i === n >> 1; s.box('bronze', b - 0.18, 1.85, 0.05, x, 0, f + 0.05); s.wall(d ? 'doors' : 'shops', b - 0.3, d ? 0.86 : 0.95, x, 0.04, f + 0.085, 0, { n: d ? 3 : 1 }); s.wall('lobby', b - 0.3, 0.75, x, 1.02, f + 0.085, 0, { n: 1 }); } s.box(G, 2 * hw - 1.1, 0.14, 0.08, 0, 2.02, f + 0.05); cornice(s, f, 2 * hw - 1, 2.24, C, 0.24); if (ry === E) s.sign('CROWN BUILDING', 'gold', 0.15, 0, 1.86, f + 0.1, 0, { w: 1.6, board: 0.02, thick: 0.03 }); }, ox, oz);
  return q;
}
/** Henry Clay Frick's house (Carrere and Hastings, 1914; a museum since 1935): low and long in limestone behind a lawn on Fifth Avenue, a picture gallery with a portico to the north. */
function frick() {
  const q = new Skin(), C = 0xd9d2c1, D = 0xc6beab; // (-x: Fifth Avenue, +z: 70th Street)
  const mass = (x0, x1, z0, z1, h, t = 'ashlar') => { q.bar(t, x0, x1, z0, z1, 0, h, { top: 'roof' }); q.box(D, x1 - x0 + 0.1, 0.22, z1 - z0 + 0.1, (x0 + x1) / 2, 0, (z0 + z1) / 2); for (const [ry, l, f] of [[E, z1 - z0, 0], [W, z1 - z0, 0], [N, x1 - x0, 0], [S, x1 - x0, 0]]) face(q, ry, (s) => { cornice(s, f, l + 0.1, h - 0.06, C, 0.2); balus(s, f, l, h + 0.05, C); }, ry === E ? x1 : ry === W ? x0 : (x0 + x1) / 2, ry === N ? z0 : ry === S ? z1 : (z0 + z1) / 2); };
  mass(-3.5, 2.2, -2.5, 5.5, 2.35); mass(-7.9, 5.4, -5.45, -2.7, 1.75); mass(2.2, 5.4, -2.7, 2.6, 2); q.bar('ashlar', 2.2, 4.4, 2.6, 5.4, 0, 1.5, { top: 'roof', rim: 0.14, rimc: C }); q.bar('ashlar', -3, 0.8, -0.3, 3.4, 2.35, 3, { top: 'roof', rim: 0.2, rimc: C });
  // glass over the garden court and the long gallery
  q.panel('panes', [4.7, 2, 1.6], [2.8, 2, 1.6], [2.8, 2.45, -0.2], [4.7, 2.45, -0.2], 3, 2); q.panel('panes', [2.8, 2, -1.9], [4.7, 2, -1.9], [4.7, 2.45, -0.2], [2.8, 2.45, -0.2], 3, 2); q.panel('panes', [4, 1.75, -3.3], [-6, 1.75, -3.3], [-6, 2.1, -4.08], [4, 2.1, -4.08], 10, 1); q.panel('panes', [-6, 1.75, -4.86], [4, 1.75, -4.86], [4, 2.1, -4.08], [-6, 2.1, -4.08], 10, 1);
  // the front to the lawn: seven bays, the middle ones with pilasters; tall windows below, small ones above
  face(q, W, (s) => { const f = 3.5; for (let i = 0; i < 7; i++) { const x = -5.1 + i * 1.2, m = i > 1 && i < 5; win(s, f, x, 0.3, 0.46, 0.92, C, { head: m ? 2 : 1 }); win(s, f, x, 1.62, 0.36, 0.34, C); if (m || i === 5) for (const e of m ? [-0.6] : [-0.6]) { s.box(C, 0.17, 1.95, 0.1, x + e, 0.26, f + 0.05); s.box(D, 0.24, 0.12, 0.14, x + e, 2.1, f + 0.06); } } s.box(C, 7.9, 0.08, 0.1, -1.5, 1.45, f + 0.04); s.steps(0xbdb6a6, 2.6, 0.2, 0.4, 3, -1.5, f); });
  face(q, S, (s) => { for (let i = 0; i < 5; i++) { const x = -2.95 + i * 1.15; if (i === 2) { s.arch(C, 0.6, 1.05, x, 0.05, 5.5, 0, 'grille', { frame: 0.13, d: 0.12, n: 8 }); s.sign('THE FRICK COLLECTION', 'dark', 0.12, x, 1.28, 5.56, 0, { w: 1.3, board: 0.02, thick: 0.02 }); } else win(s, 5.5, x, 0.35, 0.44, 0.8, C, { head: 1 }); win(s, 5.5, x, 1.62, 0.34, 0.34, C); } });
  face(q, N, (s) => { for (let i = 0; i < 11; i++) { const x = -5 + i * 1.2; s.box(C, 0.16, 1.4, 0.07, x, 0.2, 5.48); s.box(D, 0.66, 0.8, 0.03, x + 0.6, 0.5, 5.46); } });
  // the gallery's portico, the walls round the lawn, three magnolias
  for (const x of [-7.75, -6.95, -6.15, -5.35, -4.55]) q.column(C, x, -2.35, 0.1, 1.35, 0.1, 'doric', 8); q.box(C, 3.9, 0.22, 0.6, -6.1, 1.45, -2.4); q.box(D, 3.9, 0.1, 0.7, -6.1, 0, -2.35); for (const [x, z] of [[-8, -4.7], [-8, -3.5]]) q.column(C, x, z, 0.1, 1.35, 0.1, 'doric', 8); q.box(C, 0.4, 0.22, 2.4, -7.95, 1.45, -4.1);
  q.floor('hedge', 4.2, 7.4, -5.9, 0.06, 1.8); q.floor('paving', 0.7, 7.4, -3.85, 0.09, 1.8); q.box(D, 0.24, 0.32, 7.8, -8.1, 0, 1.75); q.rail('iron', [-8.1, -2.1], [-8.1, 5.6], 0.32, 0.4, 0.14, { t: 0.02 }); q.box(D, 4.6, 0.32, 0.24, -5.85, 0, 5.6); q.rail('iron', [-8.1, 5.6], [-3.6, 5.6], 0.32, 0.4, 0.14, { t: 0.02 });
  for (const z of [-0.4, 1.9, 4.1]) { for (const a of [-0.3, 0.1, 0.35]) q.limb(0x6a5a4a, [-5.9, 0.05, z], [-5.9 + a, 0.8, z + a * 0.7], 0.05, 0.03, 5); for (let k = 0; k < 5; k++) q.ball([0x6f8a4c, 0x7c9656, 0x64803f][k % 3], 0.5, -5.9 + Math.cos(k * 1.26) * 0.42, 1.15 + (k % 2) * 0.2, z + Math.sin(k * 1.26) * 0.42, 1, 0.75, 1, 7); }
  return q;
}
/** Saint Vartan, the Armenian cathedral (Edouard Utudjian and Walker O. Cain, 1968): limestone walls folded as at Etchmiadzin, a drum, a golden cone. */
function vartan() {
  const q = new Skin(), C = 0xddd6c6, D = 0xbdb5a4; // (-x: Second Avenue)
  q.box(0xb3aca0, 6.6, 0.18, 5.2, 0, 0, 0); q.bar('ashlar', -2.9, 2.6, -2.1, 2.1, 0.18, 2.1, { top: C });
  const arm = (x0, x1, z0, z1, h, r, along) => { q.bar('ashlar', x0, x1, z0, z1, 0.18, h, { top: null }); const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y = h, t = h + r, o = 0.1; if (along === 'x') { q.panel('ashlar', [x0 - o, y, z1 + o], [x1 + o, y, z1 + o], [x1 + o, t, mz], [x0 - o, t, mz], 4, 1); q.panel('ashlar', [x1 + o, y, z0 - o], [x0 - o, y, z0 - o], [x0 - o, t, mz], [x1 + o, t, mz], 4, 1); q.add(C, quads([[[x0, y, z0], [x0, y, z1], [x0, t, mz]], [[x1, y, z1], [x1, y, z0], [x1, t, mz]]])); } else { q.panel('ashlar', [x1 + o, y, z1 + o], [x1 + o, y, z0 - o], [mx, t, z0 - o], [mx, t, z1 + o], 4, 1); q.panel('ashlar', [x0 - o, y, z0 - o], [x0 - o, y, z1 + o], [mx, t, z1 + o], [mx, t, z0 - o], 4, 1); q.add(C, quads([[[x1, y, z0], [x0, y, z0], [mx, t, z0]], [[x0, y, z1], [x1, y, z1], [mx, t, z1]]])); } };
  arm(-3.1, 2.8, -1.15, 1.15, 3, 0.75, 'x'); arm(-1.3, 1, -2.35, 2.35, 3, 0.75, 'z'); q.cyl(C, 0.95, 0.95, 2.2, 14, 2.75, 0.18, 0); q.cyl(D, 0.02, 1.05, 0.5, 14, 2.75, 2.38, 0);
  // the drum, its lancets, the cone
  const cx = -0.15; q.cyl(C, 1.42, 1.42, 1.5, 16, cx, 3.5, 0); q.cyl(D, 1.55, 1.5, 0.14, 16, cx, 3.45, 0); q.cyl(D, 1.6, 1.46, 0.18, 16, cx, 4.94, 0); for (let i = 0; i < 16; i++) { const a = (i + 0.5) * Math.PI / 8, x = cx + Math.sin(a) * 1.4, z = Math.cos(a) * 1.4; q.box(i % 2 ? 0x33485c : 'warm', 0.16, 0.8, 0.04, x, 3.82, z, a); q.box(D, 0.24, 0.05, 0.06, x, 4.64, z, a); const b = i * Math.PI / 8; q.cyl(D, 0.05, 0.05, 1.3, 5, cx + Math.sin(b) * 1.43, 3.6, Math.cos(b) * 1.43); }
  q.cyl('gold', 0.03, 1.62, 1.75, 16, cx, 5.1, 0); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; q.limb(0xb88a30, [cx + Math.sin(a) * 1.62, 5.12, Math.cos(a) * 1.62], [cx, 6.86, 0], 0.03, 0.02, 4); } q.box('gold', 0.05, 0.6, 0.05, cx, 6.82, 0); q.box('gold', 0.05, 0.05, 0.34, cx, 7.18, 0);
  // the folds in the walls, the door of bronze, the slots of glass
  for (const [ry, f, xs] of [[S, 2.35, [-0.15]], [N, 2.35, [0.15]]]) face(q, ry, (s) => { for (const x of xs) { for (const e of [-1, 1]) s.box('dark', 0.22, 2.4, 0.05, x + e * 0.62, 0.25, f + 0.01); s.box(0x33485c, 0.26, 1.9, 0.04, x, 0.9, f + 0.01); s.box(D, 0.4, 0.07, 0.08, x, 2.82, f + 0.02); } for (const x of [-2.2, 2]) s.box('dark', 0.1, 1.2, 0.04, x, 0.6, 2.11); });
  face(q, W, (s) => { const f = 3.1; s.box(D, 0.9, 1.35, 0.1, 0, 0.18, f + 0.04); s.box('bronze', 0.66, 1.18, 0.05, 0, 0.18, f + 0.09); s.box('gold', 0.05, 0.5, 0.03, 0, 0.6, f + 0.12); s.box('gold', 0.26, 0.05, 0.03, 0, 0.88, f + 0.12); s.box(D, 0.62, 0.8, 0.04, 0, 1.85, f + 0.01); s.box('gold', 0.04, 0.5, 0.04, 0, 2.9, f + 0.02); s.box('gold', 0.24, 0.04, 0.04, 0, 3.2, f + 0.02); for (const e of [-1, 1]) { s.box('dark', 0.16, 2.2, 0.05, e * 0.85, 0.25, f + 0.01); s.box('iron', 0.08, 0.3, 0.08, e * 0.62, 0.7, f + 0.08); } s.steps(0xb3aca0, 1.8, 0.18, 0.4, 3, 0, f + 0.1); });
  return q;
}
/** The Starrett-Lehigh Building (Cory and Cory with Yasuo Matsui, 1931): a whole block of factory lofts, brick, concrete and glass in bands that run round its corners. */
function starrett() {
  const q = new Skin(), B = 0x9a6a50, C = 0xc8c0b0, F = 0.93; // (-x: the river)
  const lofts = (w, d, x, z, y, n, c = 1.1) => { const P = cut(w, d, c, x, z), R = cut(w - 0.14, d - 0.14, c, x, z); for (let i = 0; i < n; i++) { const a = y + i * F; q.ring('panes', R, a + 0.34, a + F, { m: 1, top: null }); q.ring('brick', P, a + 0.1, a + 0.36, { m: 1, top: null }); q.ring('ashlar', cut(w + 0.06, d + 0.06, c, x, z), a, a + 0.12, { m: 1, top: null }); } const t = y + n * F; q.ring('ashlar', cut(w + 0.06, d + 0.06, c, x, z), t, t + 0.3, { m: 1, top: null }); q.flat(0x8a867e, P, t + 0.12); return t; };
  let y = lofts(38.6, 11, 0, 0, 0.9, 8); q.ring('ashlar', cut(38.4, 10.8, 1.1), 0, 0.9, { m: 1, top: null }); lofts(27, 9.6, 1.6, 0, y, 3); y += 3 * F; lofts(20.5, 8.6, 1.4, 0, y, 3); const y2 = y + 3 * F; lofts(12.5, 7.6, 1.2, 0, y2, 2); const top = y2 + 2 * F;
  // the middle in upright brick from the street to the roof, with its lifts and stairs; tanks and a mast on top
  q.bar('brickwin', -2.6, 5, -5.66, 5.66, 0, y2 + 0.8, { m: 17, top: 'roof', rim: 0.24, rimc: C, ribs: 1.27, rc: B, rd: 0.12, rw: 0.3, rs: 'ns' }); q.bar('brickwin', -1.4, 3.8, -3.6, 3.6, top - 1.2, top + 1.3, { m: 3, top: 'roof', rim: 0.2, rimc: C }); for (const [x, z] of [[-0.4, -1.6], [2.6, -1.4], [1.2, 1.7]]) tank(q, x, top + 1.3, z, 0.55); q.cyl('steel', 0.02, 0.05, 1.9, 5, 3.2, top + 1.3, 1.6);
  for (const [ry, f] of [[N, 5.5], [S, 5.5]]) face(q, ry, (s) => { const e = ry === N ? -1 : 1; for (let i = 0; i < 14; i++) { const x = -17 + i * 2.6; if (Math.abs(x - e * 1.2) < 4.2) continue; s.wall(i % 4 === 1 ? 'shops' : 'shed', 2.1, 0.76, x, 0.03, f + 0.05, 0, { n: 1, m: 1 }); } s.wall('doors', 2, 0.86, e * 1.2, 0.03, 5.84, 0, { n: 4 }); s.box(C, 3.2, 0.14, 0.7, e * 1.2, 0.95, 5.9); s.sign('STARRETT LEHIGH BUILDING', 'dark', 0.22, e * 1.2, 1.12, 6.2, 0, { w: 3.1, board: 0.03, thick: 0.04 }); });
  return q;
}
/** The Dorilton (Janes and Leo, 1902): brick and limestone, French to excess: a deep court entered under an arch nine storeys up, slate mansards with copper crests. */
function dorilton() {
  const q = new Skin(), C = 0xd6cbb4, X = 3.55, Z = 2.95, H = 7.3, w = 1.05; // (-x: Broadway, +z: 71st Street, on which the court opens)
  const slab = (x0, x1, z0, z1) => { q.bar('brickwin', x0, x1, z0, z1, 1.9, H, { m: 7, top: null }); q.bar('ashlar', x0 - 0.04, x1 + 0.04, z0 - 0.04, z1 + 0.04, 0, 1.9, { m: 2, top: null }); const o = 0.5, y = H + 1.5, A = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], B = [[x0 + o, z0 + o], [x1 - o, z0 + o], [x1 - o, z1 - o], [x0 + o, z1 - o]]; slope(q, 'slate', A, B, H, y, 3, 1); q.flat(0x5c6a64, B, y); for (let j = 0; j < 4; j++) { const a = B[j], b = B[(j + 1) % 4]; q.rail('verdigris', a, b, y, 0.24, 0.14, { t: 0.03 }); q.limb('verdigris', [A[j][0], H + 0.05, A[j][1]], [a[0], y, a[1]], 0.07, 0.06, 5); q.cyl('verdigris', 0, 0.09, 0.45, 5, a[0], y, a[1]); } };
  slab(-X, X, -Z, -0.5); slab(-X, -w, -0.9, Z); slab(w, X, -0.9, Z);
  const front = (s, hw, f, n, x = 0) => { for (const y of [0.95, 1.86, 5.5]) s.box(C, 2 * hw + 0.1, 0.12, 0.16, x, y, f + 0.06); cornice(s, f, 2 * hw + 0.16, H - 0.02, C, 0.32, x); for (const e of [-1, 1]) for (let i = 0; i < 14; i++) s.box(C, i % 2 ? 0.34 : 0.22, 0.19, 0.06, x + e * (hw - (i % 2 ? 0.17 : 0.11)), 1.95 + i * 0.38, f + 0.02); for (let i = 0; i < n; i++) { const u = x - hw + 0.4 + (i + 0.5) * (2 * hw - 0.8) / n; s.arch(C, 0.4, 0.7, u, 0.1, f + 0.04, 0, 'warm', { frame: 0.08, d: 0.06, n: 6 }); for (const y of [2.15, 3.7]) { s.box(C, 0.52, 0.07, 0.24, u, y - 0.08, f + 0.12); s.rail('iron', [u - 0.24, f + 0.22], [u + 0.24, f + 0.22], y, 0.18, 0.12, { t: 0.016 }); } s.box(C, 0.6, 0.95, 0.4, u, H + 0.1, f - 0.3); s.box('glass', 0.34, 0.6, 0.02, u, H + 0.25, f - 0.09); s.cyl('verdigris', 0, 0.42, 0.4, 4, u, H + 1.05, f - 0.3); } };
  face(q, W, (s) => front(s, Z, X, 5)); face(q, E, (s) => front(s, Z, X, 5)); face(q, N, (s) => front(s, X, Z, 6)); face(q, S, (s) => { front(s, (X - w) / 2, Z, 2, -(X + w) / 2); front(s, (X - w) / 2, Z, 2, (X + w) / 2); });
  // the arch across the court, the gate under it
  for (const z of [Z - 0.12, Z - 0.75]) for (let i = 0; i < 12; i++) { const a = Math.PI * i / 12, b = Math.PI * (i + 1) / 12, P = (t) => [-Math.cos(t) * w, 5.7 + Math.sin(t) * w, z]; q.limb(C, P(a), P(b), 0.17, 0.17, 5); } for (let i = 0; i < 8; i++) { const x = -w + (i + 0.5) * w / 4, y = 5.75 + Math.sqrt(Math.max(0, w * w - x * x)); q.box(C, w / 4, 7.5 - y, 0.75, x, y, Z - 0.42); } q.box('verdigris', 2 * w, 0.12, 0.8, 0, 7.5, Z - 0.42); q.rail('iron', [-w, Z - 0.1], [w, Z - 0.1], 0, 1, 0.12, { t: 0.025 }); for (const e of [-1, 1]) { q.box(C, 0.34, 1.5, 0.34, e * 0.55, 0, Z - 0.1); q.ball(C, 0.18, e * 0.55, 1.65, Z - 0.1); }
  return q;
}
/** Gilsey House (Stephen Decatur Hatch, 1871): a hotel of cast iron painted white, columns on every storey, mansards and a clock over the corner. */
function gilsey() {
  const q = new Skin(), C = 0xe6e1d3, D = 0xcfc9ba, F = 0.92, H = 1.05 + 4 * F; // (-x: Broadway, +z: 29th Street, the corner between them cut)
  const P = [[-6.6, -2.4], [5, -2.4], [5, 2.45], [-3.6, 2.45], [-4.8, 1.3], [-6.6, -1.2]], R = P.map(([x, z]) => [x > 0 ? x - 0.5 : x + 0.75, z > 0 ? z - 0.6 : z + 0.5]);
  q.ring(D, P.map(([x, z]) => [x * 0.99, z * 0.98]), 0, H, { each: () => 'shops', m: 5, top: C }); slope(q, 'slate', P, R, H + 0.12, H + 1.85, 4, 2); q.flat(0x55504a, R, H + 1.85);
  sides(q, P, (s, l, i) => {
    s.wall('whitewin', l, H - 1.05, 0, 1.05, 0.004, 0, { m: 4, n: Math.max(1, Math.round(l / 2.4)) }); s.wall('shops', l - 0.1, 0.85, 0, 0.03, 0.01, 0, { n: Math.max(1, Math.round(l / 1.6)) }); const n = Math.max(2, Math.round(l / 0.62)), b = l / n;
    for (let k = 0; k < 5; k++) { const y = k ? 1.05 + (k - 1) * F : 0, h = k ? F : 1.05; s.box(C, l + 0.12, 0.12, 0.2, 0, y + h - 0.06, 0.08); for (let j = 0; j <= n; j++) s.cyl(C, 0.05, 0.06, h - 0.1, 6, -l / 2 + j * b, y, 0.07); if (k) for (let j = 0; j < n; j++) s.box('glass', b - 0.2, h * 0.62, 0.02, -l / 2 + (j + 0.5) * b, y + 0.14, 0.02); }
    cornice(s, 0.02, l + 0.1, H + 0.04, C, 0.34); const m = Math.max(1, Math.round(l / 1.3)); for (let j = 0; j < m; j++) { const x = -l / 2 + (j + 0.5) * l / m; s.box(C, 0.56, 0.8, 0.5, x, H + 0.16, -0.24); s.box('glass', 0.34, 0.52, 0.02, x, H + 0.26, 0.02); s.cyl(C, 0.3, 0.3, 0.5, 10, x, H + 0.72, -0.24); s.box(C, 0.3, 0.42, 0.3, x, H + 1.2, -0.52); s.box('dark', 0.18, 0.26, 0.02, x, H + 1.28, -0.36); }
    if (i === 3 || i === 4) return; s.rail('iron', [-l / 2 + 0.6, -0.72], [l / 2 - 0.6, -0.72], H + 1.85, 0.22, 0.14, { t: 0.02 });
  });
  // the pavilion on the corner: a storey more, the clock, a crest of iron and a mast
  const kx = -4.25, kz = 1.05, c = cut(2.1, 2.1, 0.45, kx, kz); slope(q, 'slate', c, cut(1.1, 1.1, 0.2, kx, kz), H + 0.5, H + 2.5, 1, 2); q.flat(0x55504a, cut(1.1, 1.1, 0.2, kx, kz), H + 2.5); for (let i = 0; i < 4; i++) face(q, i * E, (s) => { s.rail('iron', [-0.5, 0.5], [0.5, 0.5], H + 2.5, 0.28, 0.12, { t: 0.02 }); }, kx, kz); q.cyl('iron', 0.015, 0.05, 1.1, 5, kx, H + 2.5, kz); q.ball('gold', 0.07, kx, H + 3.55, kz);
  face(q, -Math.PI / 4, (s) => { s.box(C, 0.95, 1.35, 0.3, 0, H + 0.6, 0.95); s.cyl(C, 0.48, 0.48, 0.3, 12, 0, H + 1.7, 0.95); s.take(clock(0.34), 0, 0, H + 1.55, 1.12); s.cyl('dark', 0, 0.62, 0.4, 4, 0, H + 2.05, 0.9); s.box('iron', 1.3, 0.07, 0.7, 0, 0.98, 1.35); }, kx, kz);
  return q;
}
/** Alwyn Court (Harde and Short, 1909): every hand's breadth of it carved terracotta, and a round corner like a tower. */
function alwyn() {
  const q = new Skin(), C = 0xb2aa9c, D = 0x958d80, L = 0xc8c0b1, X = 3.2, Z = 2.9, F = 0.76, H = 1.2 + 11 * F; // (-x: Seventh Avenue, -z: 58th Street)
  const P = [[X, -Z], [X, Z], [-X, Z]], r = 1.15; for (let i = 0; i <= 4; i++) { const a = i * Math.PI / 8; P.push([-X + r - Math.cos(a) * r, -Z + r - Math.sin(a) * r]); } P.reverse(); P.push(P.shift());
  const K = [...P].reverse(); q.ring('limewin', K, 1.2, H, { m: 11, top: null }); q.ring('ashlar', K, 0, 1.2, { top: null }); q.flat(0x7f7c76, K, H + 0.5); q.box(C, 2 * X - 1.6, 0.6, 2 * Z - 1.6, 0.3, H + 0.1, 0.3); q.floor('roof', 2 * X - 1.7, 2 * Z - 1.7, 0.3, H + 0.71, 0.3);
  sides(q, K, (s, l) => {
    const n = Math.max(1, Math.round(l / 0.9)), b = l / n;
    for (let j = 0; j <= n; j++) { const x = -l / 2 + j * b, u = Math.max(-l / 2 + 0.08, Math.min(l / 2 - 0.08, x)); s.box(C, 0.2, H - 0.3, 0.12, u, 0.1, 0.05); for (let k = 0; k < 11; k++) { const y = 1.2 + k * F; s.box(L, 0.14, 0.3, 0.06, u, y + 0.1, 0.12); s.ball(D, 0.06, u, y + 0.52, 0.13, 1, 1, 1, 5); } }
    for (let k = 0; k <= 11; k++) { const y = 1.2 + k * F, big = k === 0 || k === 4 || k === 8; s.box(big ? L : C, l + 0.06, big ? 0.16 : 0.1, big ? 0.3 : 0.16, 0, y - 0.05, big ? 0.12 : 0.06); if (k < 11) for (let j = 0; j < n; j++) { const x = -l / 2 + (j + 0.5) * b, w = b - 0.3; s.box('glass', w, 0.44, 0.02, x, y + 0.17, 0.03); s.box(L, 0.03, 0.44, 0.04, x, y + 0.17, 0.035); s.box(L, w, 0.025, 0.04, x, y + 0.42, 0.035); s.box(L, w + 0.08, 0.07, 0.1, x, y + 0.63, 0.06); if (big && l > 1) s.cyl(D, 0, 0.12, 0.16, 4, x, y + 0.68, 0.08); } }
    cornice(s, 0.02, l + 0.12, H, L, 0.42); s.box(C, l, 0.4, 0.12, 0, H + 0.1, -0.05); for (let j = 0; j < n; j++) { const x = -l / 2 + (j + 0.5) * b; s.arch(L, Math.min(0.46, b - 0.3), 0.78, x, 0.08, 0.03, 0, l < 1 ? 'grille' : 'warm', { frame: 0.09, d: 0.08, n: 6 }); }
  });
  return q;
}
/** The power house of 59th Street (its fronts by Stanford White, 1904): a shed for boilers and dynamos a block long, dressed as a palace in buff brick and terracotta. */
function powerhouse() {
  const q = new Skin(), X = 24, Z = 5.75, C = 0xd8c9aa, B = 0xb79e7c, H = 5; // (+x: Eleventh Avenue, -z: 59th Street)
  q.bar('buff', -X, X, -Z, Z, 0, H, { top: 'roof' }); q.box(0xc3bcb0, 2 * X + 0.16, 0.55, 2 * Z + 0.16, 0, 0, 0); q.box(C, 2 * X, 0.75, 2 * Z, 0, H, 0); q.floor('roof', 2 * X - 0.3, 2 * Z - 0.3, 0, H + 0.76, 0);
  for (const [ry, hw, f, n] of [[N, X, Z, 20], [S, X, Z, 20], [E, Z, X, 5], [W, Z, X, 5]]) face(q, ry, (s) => {
    const b = 2 * hw / n; for (let i = 0; i < n; i++) { const x = -hw + (i + 0.5) * b, d = (ry === E && i === 2) || (n > 9 && (i === 4 || i === 15)); s.arch(C, b * 0.56, 3.15, x, 0.55, f, 0, 'panes', { frame: 0.2, d: 0.14, n: 10 }); s.box(C, 0.24, 0.42, 0.2, x, 3.72, f + 0.1); for (const e of [-0.17, 0.17]) s.box(C, 0.06, 2.6, 0.05, x + e * b, 0.6, f + 0.03); s.box(C, b * 0.6, 0.12, 0.08, x, 1.9, f + 0.04); if (d) { s.box('bronze', b * 0.5, 0.95, 0.07, x, 0, f + 0.09); s.box(C, b * 0.62, 0.12, 0.2, x, 0.95, f + 0.1); } s.arch(C, 0.44, 0.5, x - b * 0.17, H + 0.08, f, 0, 'dark', { frame: 0.06, d: 0.05, n: 5 }); s.arch(C, 0.44, 0.5, x + b * 0.17, H + 0.08, f, 0, 'dark', { frame: 0.06, d: 0.05, n: 5 }); }
    for (let i = 0; i <= n; i++) { const x = Math.max(-hw + 0.22, Math.min(hw - 0.22, -hw + i * b)); s.box(B, 0.44, H - 0.55, 0.16, x, 0.55, f + 0.08); s.box(C, 0.54, 0.22, 0.24, x, H - 0.5, f + 0.1); s.box(C, 0.54, 0.16, 0.24, x, 0.55, f + 0.1); s.ball(C, 0.2, x, 4.1, f + 0.16, 1, 1, 0.3, 8); }
    cornice(s, f, 2 * hw + 0.2, H, C, 0.4); cornice(s, f, 2 * hw + 0.2, H + 0.75, C, 0.3);
  });
  // the roof: a long monitor of glass, vents, the stack that is left and the stumps of the rest
  q.bar('panes', -X + 2.5, X - 3, -3.6, -1.2, H + 0.75, H + 1.6, { m: 1, top: 'slate' }); q.bar('steelsheet', -X + 3, X - 6, 0.6, 3.6, H + 0.75, H + 1.9, { top: 'roof' }); for (let i = 0; i < 9; i++) q.cyl('steel', 0.24, 0.24, 0.6, 8, -19 + i * 4.2, H + 1.9, 2.1);
  q.cyl(0xb9ada0, 0.62, 0.86, 5, 16, -10.5, H + 0.75, -0.3); for (const y of [2.6, 4.4, 5.3]) q.cyl(0x8c8278, 0.76 - (y - 1) * 0.03, 0.78 - (y - 1) * 0.03, 0.12, 16, -10.5, H + y, -0.3); for (const x of [-2, 6.5, 14]) { q.cyl(0xa99a88, 0.85, 0.95, 0.7, 14, x, H + 0.75, -0.3); q.cyl(0x55504a, 0.7, 0.7, 0.06, 14, x, H + 1.45, -0.3); }
  return q;
}
/** The Carlyle (Bien and Prince, 1930): a hotel in tan brick, a slim tower set back over it, and a green cap picked out in gold. */
function carlyle() {
  const q = new Skin(), C = 0xd9ccb0, B = 0xb59a72, X = 5.5, Z = 2.8, tx = 0.6; // (-x: Madison Avenue, +z: 76th Street)
  q.bar('buffwin', -X, X, -Z, Z, 0, 8.2, { m: 11, top: 'roof', rim: 0.2, rimc: C }); q.bar('buffwin', -X + 0.9, X - 0.6, -Z + 0.35, Z - 0.35, 8.2, 10.6, { m: 3, top: 'roof', rim: 0.18, rimc: C }); q.bar('buffwin', -2.4, 3.6, -2.1, 2.1, 10.6, 12.8, { m: 3, top: 'roof', rim: 0.18, rimc: C }); q.bar('ashlar', -X - 0.05, X + 0.05, -Z - 0.05, Z + 0.05, 0, 1.5, { top: C });
  const P = cut(3.5, 3.5, 0.45, tx); q.ring('buffwin', P, 12.8, 22, { m: 12, top: C }); P.forEach(([x, z]) => { q.box(B, 0.2, 9.5, 0.2, x, 12.8, z); q.cyl(C, 0, 0.13, 0.5, 5, x, 22.3, z); }); for (const y of [14.9, 21.1, 21.9]) q.ring('ashlar', cut(3.68, 3.68, 0.48, tx), y, y + 0.16, { top: C });
  q.ring('buffwin', cut(2.8, 2.8, 0.45, tx), 22, 23.4, { m: 2, top: C }); for (let i = 0; i < 4; i++) face(q, i * E, (s) => { s.arch(C, 0.6, 1, 0, 22.15, 1.4, 0, 'dark', { frame: 0.12, d: 0.1, n: 8 }); for (const e of [-0.85, 0.85]) s.arch(C, 0.3, 0.8, e, 22.15, 1.4, 0, 'dark', { frame: 0.08, d: 0.08, n: 6 }); s.box('gold', 1.8, 0.09, 0.08, 0, 23.3, 1.42); }, tx);
  slope(q, 'copper', cut(2.7, 2.7, 0.42, tx), cut(1.1, 1.1, 0.2, tx), 23.45, 25, 1, 2); cut(2.72, 2.72, 0.42, tx).forEach((a, i) => { const b = cut(1.14, 1.14, 0.2, tx)[i]; q.limb('gold', [a[0], 23.5, a[1]], [b[0], 25.02, b[1]], 0.045, 0.04, 4); }); q.cyl('gold', 0.56, 0.6, 0.12, 8, tx, 25, 0); q.cyl('verdigris', 0.4, 0.45, 0.4, 8, tx, 25.1, 0); q.cyl('gold', 0.02, 0.42, 0.55, 8, tx, 25.5, 0);
  for (const [ry, hw, f, n] of [[W, Z, X, 5], [S, X, Z, 9], [N, X, Z, 9]]) face(q, ry, (s) => { for (let i = 0; i < n; i++) { const x = -hw + (i + 0.5) * 2 * hw / n, d = (ry === S && i === 5) || (ry === W && i === 2); if (d) { s.arch(C, 0.72, 1.2, x, 0.04, f + 0.05, 0, 'grille', { frame: 0.12, d: 0.1, n: 7 }); s.box('verdigris', 1, 0.08, 1.1, x, 1.02, f + 0.55); for (const e of [-0.42, 0.42]) s.cyl('brass', 0.02, 0.02, 1, 5, x + e, 0, f + 1); s.sign('THE CARLYLE', 'gold', 0.13, x, 1.1, f + 1.1, 0, { w: 1, board: 0.02, thick: 0.03 }); } else { s.wall('lobby', 0.78, 0.95, x, 0.12, f + 0.06, 0, { n: 1 }); s.panel('hedge', [x - 0.42, 0.98, f + 0.42], [x + 0.42, 0.98, f + 0.42], [x + 0.42, 1.24, f + 0.06], [x - 0.42, 1.24, f + 0.06], 1, 1); } } cornice(s, f + 0.04, 2 * hw + 0.1, 1.5, C, 0.2); s.box(C, 2 * hw + 0.1, 0.09, 0.12, 0, 7, f + 0.05); });
  return q;
}
/** The Fuller Building (Walker and Gillette, 1929): six storeys of galleries in black granite and glass, a shaft of pale stone above, black and white geometry at the steps and the top. */
function fuller() {
  const q = new Skin(), C = 0xdcd6c8, K = 0x1b1c20, X = 4.4, Z = 2.45; // (-x: Madison Avenue, +z: 57th Street)
  q.bar('darkgrid', -X, X, -Z, Z, 0, 4.8, { m: 5, top: 'roof' }); for (const [ry, hw, f, n] of [[W, Z, X, 4], [S, X, Z, 7], [N, X, Z, 7], [E, Z, X, 4]]) face(q, ry, (s) => { for (let i = 0; i <= n; i++) s.box(K, 0.2, 4.8, 0.12, -hw + 0.1 + i * (2 * hw - 0.2) / n, 0, f + 0.05); for (let y = 0; y < 6; y++) s.box(y % 5 ? 'bronze' : K, 2 * hw, y % 5 ? 0.14 : 0.24, 0.08, 0, 0.92 + y * 0.76, f + 0.03); if (ry === E || ry === N) return; for (let i = 0; i < n; i++) if (!(ry === S && i === 3)) s.wall('shops', 2 * hw / n - 0.26, 0.82, -hw + (i + 0.5) * 2 * hw / n, 0.05, f + 0.06, 0, { n: 1 }); });
  const step = (x0, x1, z0, z1, y0, y1) => { q.bar('limewin', x0, x1, z0, z1, y0, y1, { m: Math.round((y1 - y0) / 0.76), top: 'roof', ribs: 0.95, rc: C, rd: 0.05, rw: 0.2 }); for (const [ry, hw, f] of [[W, (z1 - z0) / 2, 0], [E, (z1 - z0) / 2, 0], [N, (x1 - x0) / 2, 0], [S, (x1 - x0) / 2, 0]]) face(q, ry, (s) => { s.box(C, 2 * hw + 0.12, 0.44, 0.1, 0, y1 - 0.3, f + 0.03); const n = Math.round(hw * 4); for (let i = 0; i < n; i++) { const x = -hw + (i + 0.5) * 2 * hw / n; s.cyl(K, 0, 0.17, 0.3, 4, x, y1 - 0.24, f + 0.0); } }, ry === W ? x0 : ry === E ? x1 : (x0 + x1) / 2, ry === N ? z0 : ry === S ? z1 : (z0 + z1) / 2); };
  step(-X, X, -Z, Z, 4.8, 10.2); step(-3.9, 3.5, -2.15, 2.15, 10.2, 12.8); step(-3.3, 2.5, -1.9, 1.9, 12.8, 15.4); step(-2.6, 1.4, -1.65, 1.65, 15.4, 27.4); step(-2.2, 1, -1.35, 1.35, 27.4, 28.7); q.bar('ashlar', -1.7, 0.5, -0.95, 0.95, 28.7, 29.6, { top: K }); for (let i = 0; i < 5; i++) q.box(i % 2 ? C : K, 2.26 - i * 0.05, 0.1, 1.96 - i * 0.05, -0.6, 28.85 + i * 0.15, 0); q.box(K, 1.4, 0.4, 1.1, -0.6, 29.6, 0);
  // the door on 57th Street, three storeys of stone with the clock and the skyline carved over it
  face(q, S, (s) => { const f = Z + 0.1; s.box(C, 1.55, 3, 0.14, 0, 0, f + 0.02); s.box(K, 1, 1.35, 0.06, 0, 0, f + 0.09); s.wall('doors', 0.86, 0.84, 0, 0.03, f + 0.125, 0, { n: 3 }); s.wall('grille', 0.86, 0.42, 0, 0.88, f + 0.125, 0, { n: 2, m: 1 }); s.sign('FULLER BUILDING', 'dark', 0.17, 0, 1.42, f + 0.1, 0, { w: 1.4, board: 0.02, thick: 0.03 }); s.take(clock(0.24), 0, 0, 2.1, f + 0.16); [0.3, 0.5, 0.72, 0.42, 0.6, 0.34].forEach((h, i) => s.box(0xb8b0a0, 0.14, h, 0.06, -0.62 + (i > 2 ? i + 2.35 : i) * 0.18, 1.72, f + 0.1)); s.box(K, 1.7, 0.1, 0.24, 0, 2.98, f + 0.05); for (const e of [-1, 1]) s.flag([0x3c3b6e, 0xb22234, 0xf4f0ea], e * 1.6, 3.2, f + 0.3, 1.1, 0.3, { l: 0.6 }); });
  return q;
}
/** Bush Tower (Helmle and Corbett, 1918): fifty feet wide and four hundred and eighty high, Gothic ribs up its front, ribs only painted in brick up its sides. */
function bush() {
  const q = new Skin(), C = 0xcfc0a2, D = 0x9a8260, x0 = 0.1, x1 = 3.05, m = (x0 + x1) / 2, z0 = -5.85, z1 = 5.95; // (-z: 42nd Street)
  q.bar('buff', x0, x1, z0, z1, 0, 21, { top: 'roof', rim: 0.2, rimc: C, skip: 'n' }); face(q, N, (s) => s.wall('buffwin', x1 - x0, 21, 0, 0, -z0 + 0.004, 0, { m: 27, n: 1 }), m); face(q, S, (s) => s.wall('buffwin', x1 - x0, 21, 0, 0, z1 + 0.006, 0, { m: 27, n: 1 }), m);
  for (const x of [x0 - 0.01, x1 + 0.01]) for (let i = 0; i < 9; i++) { const z = z0 + 0.6 + i * 1.33; q.box(C, 0.02, 14, 0.26, x, 6, z); q.box(D, 0.022, 14, 0.12, x, 6, z + 0.19); q.box(C, 0.02, 0.3, 0.8, x, 20, z); }
  for (const [ry, f] of [[N, -z0], [S, z1]]) face(q, ry, (s) => { for (let i = 0; i <= 4; i++) s.box(C, i % 4 ? 0.16 : 0.3, 21.3, i % 4 ? 0.14 : 0.22, -1.47 + 0.12 + i * 0.675, 0, f + 0.06); for (const y of [2.9, 5.4, 18.4]) s.box(C, 3, 0.16, 0.24, 0, y, f + 0.08); for (let i = 0; i < 4; i++) lancet(s, C, 0.42, 1.1, -1.01 + i * 0.675, 19.2, f + 0.02, S, 'dark', { n: 1, frame: 0.07 }); }, m);
  face(q, N, (s) => { const f = -z0; s.wall('ashlar', 2.95, 2.9, 0, 0, f + 0.1); lancet(s, C, 1.05, 2.3, 0, 0.05, f + 0.13, S, 'warm', { n: 3, frame: 0.18 }); s.wall('doors', 0.9, 0.8, 0, 0.03, f + 0.16, 0, { n: 3 }); for (const e of [-1.05, 1.05]) lancet(s, C, 0.45, 1.3, e, 0.05, f + 0.12, S, 'warm', { n: 1, frame: 0.09 }); s.sign('BUSH TOWER', 'gold', 0.18, 0, 2.6, f + 0.16, 0, { w: 1.3, board: 0.02, thick: 0.03 }); }, m);
  // the head: two steps, a hall with tall lancets, a hipped roof of copper
  q.bar('buffwin', x0 + 0.3, x1 - 0.3, z0 + 0.7, z1 - 2.5, 21, 23, { m: 3, top: 'roof', rim: 0.16, rimc: C }); for (const z of [z0 + 0.1, z0 + 0.8]) for (let i = 0; i <= 4; i++) spike(q, C, x0 + 0.1 + i * 0.69, z < z0 + 0.5 ? 21 : 23, z, 0.09, 0.8);
  const a0 = x0 + 0.55, a1 = x1 - 0.55, b0 = z0 + 1.3, b1 = z0 + 5.4; q.bar('buff', a0, a1, b0, b1, 23, 25.1, { top: null }); for (const [ry, l, f, ox, oz] of [[N, a1 - a0, -b0, m, 0], [S, a1 - a0, b1, m, 0], [E, b1 - b0, a1, 0, (b0 + b1) / 2], [W, b1 - b0, -a0, 0, (b0 + b1) / 2]]) face(q, ry, (s) => { const n = Math.round(l / 0.62); for (let i = 0; i < n; i++) lancet(s, C, 0.4, 1.6, -l / 2 + (i + 0.5) * l / n, 23.2, f + 0.02, S, 'dark', { n: 1, frame: 0.08 }); s.box(C, l + 0.2, 0.14, 0.2, 0, 25, f + 0.06); }, ox, oz);
  slope(q, 'copper', [[a0 - 0.1, b0 - 0.1], [a1 + 0.1, b0 - 0.1], [a1 + 0.1, b1 + 0.1], [a0 - 0.1, b1 + 0.1]], [[m - 0.05, b0 + 0.9], [m + 0.05, b0 + 0.9], [m + 0.05, b1 - 0.9], [m - 0.05, b1 - 0.9]], 25.1, 26.3, 3, 1); q.box('verdigris', 0.14, 0.12, b1 - b0 - 1.8, m, 26.25, (b0 + b1) / 2);
  // the low houses beside it, which leave its flank bare
  q.bar('brickwin', -2.95, 0.05, z0, -1.8, 0, 3.6, { m: 4, top: 'roof', rim: 0.18, rimc: C }); q.bar('limewin', -2.95, 0.05, -1.8, z1, 0, 5.4, { m: 7, top: 'roof', rim: 0.18, rimc: C }); face(q, N, (s) => { s.wall('shops', 2.7, 0.9, 0, 0.04, -z0 + 0.02, 0, { n: 2 }); cornice(s, -z0, 3, 3.55, C, 0.2); }, -1.45); tank(q, -1.6, 5.4, 3.4, 0.5);
  return q;
}

export function buildFronts(c) {
  const Q = parkQuarter(c, 'cityQ'), put = (id, paint, hp, tint) => { const p = ownAt(id); return Q.put(id, p.x, p.z, p.rot, [p.w, p.d, p.height], paint, { name: p.name, hp, tint, one: c.lite || undefined }); }; // (on a phone all of these are one draw)
  put('tiffany_and_company', tiffany(), 110, 0xd8d1c0);
  put('the_crown_building', crown(), 200, 0xe2dbcb);
  put('henry_clay_frick_house', frick(), 170, 0xd9d2c1);
  put('st_vartan_cathedral', vartan(), 110, 0xddd6c6);
  put('starrett_lehigh_building', starrett(), 340, 0x9a6a50);
  put('the_dorilton', dorilton(), 130, 0xd6cbb4);
  put('gilsey_house', gilsey(), 110, 0xe6e1d3);
  put('alwyn_court', alwyn(), 130, 0xb2aa9c);
  put('west_59th_street_generating_station', powerhouse(), 300, 0xb79e7c);
  put('the_carlyle', carlyle(), 180, 0xb59a72);
  put('fuller_building', fuller(), 190, 0xdcd6c8);
  put('bush_tower', bush(), 170, 0xcfc0a2);
  return Q.done();
}
