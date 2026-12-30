// Towers of the twenties with crowns of their own, which the map had as plain slabs: the Sherry-Netherland's copper spire, the Pierre's
// mansard, the General Electric Building's crown of lightning, the Fred F. French Building's panels of glazed tile. Outlines and
// heights: OpenStreetMap contributors, ODbL 1.0; the rest from photographs.
import { quads } from './museumCampus.js';
import { Skin, parkQuarter } from './nycKit.js';
import { ownAt } from './nycOwn.js';
import { win, cornice } from './nycTheatres.js';
import { clock } from './nycCorners.js';
import { E, W, N, S, face, lancet, spike } from './nycAvenue.js';

/** A rectangle with its corners cut off by c. */
export const cut = (w, d, c, ox = 0, oz = 0) => { const x = w / 2, z = d / 2; return [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]].map(([a, b]) => [a + ox, b + oz]); };
/** Slopes from one ring of [x, z] at y0 to another of as many points at y1 (both as cut() gives them). */
export const slope = (q, t, A, B, y0, y1, n = 2, m = 2) => A.forEach((p, i) => { const k = (i + 1) % A.length; q.panel(t, [A[k][0], y0, A[k][1]], [p[0], y0, p[1]], [B[i][0], y1, B[i][1]], [B[k][0], y1, B[k][1]], n, m); });
/** Bands round a box: a stone course h high standing d out. */
const belt = (q, c, w, d, y, h = 0.1, o = 0.1, x = 0, z = 0) => q.box(c, w + 2 * o, h, d + 2 * o, x, y, z);

/** The Sherry-Netherland (Schultze and Weaver, 1927): brown brick, step on step to a slim shaft, gargoyles, a steep copper roof with a lantern and a needle. */
function sherry() {
  const q = new Skin(), X = 3.55, Z = 2.75, C = 0xc9bda4, B = 0x9a8262, G = 'verdigris'; // (-x: Fifth Avenue, +z: 59th Street)
  q.bar('buffwin', -X, X, -Z, Z, 0, 12.8, { m: 17, top: 'roof', ribs: 1.18, rc: B, rd: 0.05, rw: 0.14 }); q.bar('ashlar', -X - 0.06, X + 0.06, -Z - 0.06, Z + 0.06, 0, 1.75, { top: C });
  for (const [ry, hw, f, n] of [[W, Z, X, 5], [S, X, Z, 6], [N, X, Z, 6]]) face(q, ry, (s) => {
    for (let i = 0; i < n; i++) { const x = -hw + (2 * i + 1) * hw / n, door = ry === W && i === 2; s.arch(C, 0.68, 1.3, x, 0.05, f + 0.07, S, door ? 'grille' : 'warm', { frame: 0.1, d: 0.07, n: 8 }); if (!door) { s.box('iron', 0.03, 1.2, 0.03, x, 0.05, f + 0.11); s.box('iron', 0.66, 0.03, 0.03, x, 0.6, f + 0.11); } win(s, f, x, 2.12, 0.5, 0.5, C, { head: 1 }); }
    s.box(C, 2 * hw + 0.3, 0.1, 0.16, 0, 1.74, f + 0.08); s.box(C, 2 * hw + 0.2, 0.09, 0.1, 0, 2.85, f + 0.05); s.box(C, 2 * hw + 0.2, 0.1, 0.2, 0, 11.3, f + 0.1);
  });
  q.box('bronze', 1.1, 0.08, 1.2, -X - 0.5, 1.0, 0); for (const z of [-0.5, 0.5]) q.cyl('brass', 0.02, 0.02, 1, 5, -X - 1, 0, z); q.sign('SHERRY-NETHERLAND', 'gold', 0.12, -X - 1.06, 1.0, 0, W, { w: 1.15 });
  // the steps, each with pinnacles along its edge
  const L = [[6.5, 5.1, 12.8, 14.9], [5.6, 4.5, 14.9, 16.7], [4.6, 3.9, 16.7, 18.2]];
  const pins = (w, d, y, n, r, h) => { for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { spike(q, C, -w / 2 + w * i / n, y, e * d / 2, r, h * (i % n ? 0.75 : 1.25)); if (i % n) spike(q, C, e * w / 2, y, -d / 2 + d * i / n, r, h * 0.75); } };
  pins(2 * X, 2 * Z, 12.8, 5, 0.1, 0.6); for (const [w, d, y0, y1] of L) { q.bar('buffwin', -w / 2, w / 2, -d / 2, d / 2, y0, y1, { m: Math.round((y1 - y0) / 0.75), top: 'roof' }); belt(q, C, w, d, y1 - 0.12); pins(w, d, y1, 4, 0.09, 0.55); }
  const a = 3.1, P = cut(a, a, 0.42); q.ring('buffwin', P, 18.2, 27.4, { m: 12, top: C }); for (const [x, z] of P) q.box(B, 0.14, 9.2, 0.14, x, 18.2, z); for (const y of [19.8, 25.9, 27.3]) q.cyl(C, a * 0.55, a * 0.55, 0.12, 8, 0, y, 0);
  // the head: a gallery on brackets, dormers, the roof, the lantern
  q.ring('ashlar', cut(2.9, 2.9, 0.5), 27.4, 29.3, { top: C }); for (let i = 0; i < 4; i++) face(q, i * E, (s) => { lancet(s, C, 0.62, 1.35, 0, 27.65, 1.45, S, 'dark', { n: 2, frame: 0.12 }); for (const e of [-1, 1]) { s.box(C, 0.16, 0.2, 0.55, e * 0.85, 27.15, 1.6); s.limb(B, [e * 1.15, 29.1, 1.3], [e * 1.5, 29.15, 1.75], 0.08, 0.04, 5); } s.rail(C, [-0.95, 1.68], [0.95, 1.68], 27.42, 0.2, 0.16, { t: 0.04 }); s.box(C, 0.7, 1, 0.5, 0, 29.3, 1.02); s.box('dark', 0.36, 0.55, 0.02, 0, 29.45, 1.28); s.cyl(G, 0, 0.5, 0.7, 4, 0, 30.3, 1.02); });
  for (const [x, z] of cut(2.9, 2.9, 0.5)) spike(q, C, x, 29.2, z, 0.11, 0.95);
  slope(q, 'copper', cut(2.75, 2.75, 0.45), cut(0.72, 0.72, 0.16), 29.3, 32, 1, 2); q.cyl(G, 0.42, 0.46, 0.1, 8, 0, 32, 0); for (let i = 0; i < 6; i++) q.cyl(G, 0.03, 0.03, 0.6, 4, Math.cos(i * Math.PI / 3) * 0.3, 32.1, Math.sin(i * Math.PI / 3) * 0.3); q.cyl(G, 0.4, 0.4, 0.07, 8, 0, 32.7, 0); q.cyl(G, 0.02, 0.36, 1.5, 8, 0, 32.77, 0); q.cyl('gold', 0.01, 0.02, 0.5, 4, 0, 34.2, 0);
  // the clock on its post, on the pavement
  q.cyl('iron', 0.05, 0.09, 1.2, 8, -X - 0.55, 0, 2.2); for (const s of [-1, 1]) q.take(clock(0.15), s * E, -X - 0.55 + s * 0.07, 1.36, 2.2); q.cyl('iron', 0.17, 0.17, 0.1, 12, -X - 0.55, 1.5, 2.2);
  return q;
}

/** The Pierre (Schultze and Weaver, 1930): cream brick with cut corners, and on top a chapel from Versailles in limestone and green copper. */
function pierre() {
  const q = new Skin(), X = 8.05, Z = 2.85, C = 0xe0d8c6, tx = -2.7; // (-x: Fifth Avenue, -z: 61st Street)
  q.bar('whitewin', -X, X, -Z, Z, 0, 8.4, { m: 11, top: 'roof', rim: 0.18, rimc: C }); q.bar('ashlar', -X - 0.05, X + 0.05, -Z - 0.05, Z + 0.05, 0, 1.5, { top: C }); q.bar('whitewin', -7, 5.4, -2.7, 2.7, 8.4, 10.6, { m: 3, top: 'roof', rim: 0.16, rimc: C });
  for (const [ry, hw, f, n] of [[W, Z, X, 5], [N, X, Z, 13], [S, X, Z, 13]]) face(q, ry, (s) => {
    for (let i = 0; i < n; i++) { const x = -hw + (2 * i + 1) * hw / n, d = ry === N ? i === 9 : ry === W && i === 2; s.arch(C, 0.62, 1.12, x, 0.05, f + 0.06, S, d ? 'grille' : 'warm', { frame: 0.09, d: 0.06, n: 7 }); s.box('iron', 0.03, 1, 0.03, x, 0.05, f + 0.09); if (d) { s.box('bronze', 0.9, 0.07, 1.0, x, 1.1, f + 0.5); s.sign('THE PIERRE', 'gold', 0.13, x, 1.17, f + 1.0, 0, { w: 0.95, board: 0.02, thick: 0.03 }); s.flag([0x3c3b6e, 0xb22234, 0xf4f0ea], x, 1.5, f + 0.3, 1.1, 0.3, { l: 0.5 }); } }
    cornice(s, f + 0.03, 2 * hw + 0.2, 1.5, C, 0.2); s.box(C, 2 * hw + 0.1, 0.08, 0.1, 0, 2.95, f + 0.04); cornice(s, f, 2 * hw + 0.1, 8.3, C, 0.24);
  });
  // the tower
  const w = 5.9, d = 5.2, P = cut(w, d, 0.75, tx); q.ring('whitewin', P, 8.4, 27.2, { m: 25, top: C }); P.forEach(([x, z]) => q.box(C, 0.22, 18.8, 0.22, x, 8.4, z)); for (const y of [11.4, 24.6, 27.05]) q.ring('ashlar', cut(w + 0.24, d + 0.24, 0.8, tx), y, y + 0.16, { top: C });
  q.ring('ashlar', cut(w - 0.5, d - 0.5, 0.75, tx), 27.2, 29, { top: C });
  for (const [ry, hw, f, n] of [[E, d / 2, w / 2, 3], [W, d / 2, w / 2, 3], [S, w / 2, d / 2, 4], [N, w / 2, d / 2, 4]]) face(q, ry, (s) => {
    const l = 2 * (hw - 0.95); for (let i = 0; i < n; i++) { const x = -l / 2 + (i + 0.5) * l / n; s.arch(C, 0.6, 1.4, x, 27.35, f - 0.25, S, 'dark', { frame: 0.12, d: 0.1, n: 8 }); s.arch(C, 0.34, 0.6, x, 29.35, f - 0.42, S, 'dark', { frame: 0.09, d: 0.3, n: 6 }); }
    s.rail(C, [-l / 2 - 0.1, f - 0.06], [l / 2 + 0.1, f - 0.06], 27.2, 0.26, 0.16, { t: 0.05 }); cornice(s, f - 0.25, l + 0.4, 28.95, C, 0.24); for (let i = 0; i <= n; i++) { const x = -l / 2 + i * l / n; s.cyl(C, 0.09, 0.05, 0.3, 6, x, 29.12, f - 0.2); s.ball(C, 0.08, x, 29.5, f - 0.2); }
  }, tx);
  slope(q, 'copper', cut(w - 0.7, d - 0.7, 0.75, tx), cut(w - 2.3, d - 2.3, 0.4, tx), 29, 31.4, 2, 2); q.flat(0x5f8f7c, cut(w - 2.3, d - 2.3, 0.4, tx), 31.4); q.bar('ashlar', tx - 0.9, tx + 0.9, -0.6, 0.6, 31.4, 31.9, { top: 0x5f8f7c }); for (const [x, z] of cut(w - 2.3, d - 2.3, 0.4, tx)) q.cyl('verdigris', 0.01, 0.07, 0.4, 5, x, 31.4, z);
  return q;
}

/** The General Electric Building (Cross and Cross, 1931): orange brick with a round corner, and a crown of open tracery like flame and radio waves. */
function electric() {
  const q = new Skin(), X = 5.2, Z = 3.2, C = 0xb98a72, D = 0x8e5f4c, G = 0xd8b06a, tx = 1.75; // (+x: Lexington Avenue, -z: 51st Street)
  // the foot, its corner on the crossing cut away under the clock
  const F = [[-X, -Z], [X - 0.8, -Z], [X, -Z + 0.8], [X, Z], [-X, Z]]; q.ring('brickwin', F, 0, 7.2, { m: 10, top: 0x8a867e }); q.ring('granite', F.map(([x, z]) => [x * 1.012, z * 1.018]), 0, 1.35, { top: C });
  for (const [ry, hw, f, n, o] of [[E, Z, X, 5, 0.4], [N, X, Z, 8, 0.4], [S, X, Z, 8, 0]]) face(q, ry, (s) => { const l = 2 * hw - (o ? 0.8 : 0); for (let i = 0; i < n; i++) { const x = (ry === E ? -1 : 1) * o - l / 2 + (i + 0.5) * l / n; lancet(s, C, 0.6, 1.15, x, 0.06, f + 0.07, S, 'warm', { n: 2, frame: 0.1, d: 0.05 }); s.box(D, 0.1, 5.7, 0.1, x + l / n / 2, 1.4, f + 0.04); spike(s, G, x + l / n / 2, 7.1, f, 0.08, 0.6); } s.box(C, l, 0.12, 0.14, (ry === E ? -1 : 1) * o, 1.34, f + 0.08); });
  { const s = new Skin(); s.wall('doors', 0.9, 0.9, 0, 0.03, 0.09, 0, { n: 3 }); s.box('chrome', 1, 0.08, 0.4, 0, 0.98, 0.2); s.take(clock(0.24), 0, 0, 1.95, 0.3); s.box('chrome', 0.1, 0.5, 0.3, 0, 1.7, 0.14); for (const e of [-1, 1]) for (let i = 0; i < 3; i++) s.limb('chrome', [e * 0.05, 2.15, 0.2], [e * (0.2 + i * 0.14), 2.75 - i * 0.12, 0.2], 0.025, 0.01, 4); q.take(s, 3 * Math.PI / 4, X - 0.4, 0, -Z + 0.4); }
  q.bar('brickwin', -4.4, X - 0.1, -Z + 0.25, Z - 0.2, 7.2, 9.6, { m: 3, top: 'roof' }); q.bar('brickwin', -3.4, X - 0.2, -Z + 0.35, Z - 0.3, 9.6, 11.4, { m: 3, top: 'roof' }); for (const [x0, y] of [[-4.4, 9.6], [-3.4, 11.4]]) for (let i = 0; i < 7; i++) for (const e of [-1, 1]) spike(q, G, x0 + 0.1 + i * 0.7, y, e * (Z - 0.32), 0.08, 0.55);
  // the shaft: eight sides, ribs of paler brick running up it
  const w = 6, d = 5.4, P = cut(w, d, 1.15, tx), H = 33.4; q.ring('brickwin', P, 11.4, H, { m: 30, top: C });
  P.forEach((p, i) => { const r = P[(i + 1) % 8], l = Math.hypot(r[0] - p[0], r[1] - p[1]), n = Math.round(l / 0.62), ry = Math.atan2(-(r[1] - p[1]), r[0] - p[0]); for (let j = 0; j < n; j++) { const t = j / n, x = p[0] + (r[0] - p[0]) * t, z = p[1] + (r[1] - p[1]) * t; q.box(j ? D : C, j ? 0.09 : 0.24, H - 11.4 + (j ? 0 : 1), j ? 0.09 : 0.24, x, 11.4, z, ry); spike(q, G, x, H - (j ? 0.1 : -0.9), z, j ? 0.07 : 0.14, j ? 0.55 : 1.3); } });
  // the crown: a drum with tall pointed openings lit from within, rays and forks of gilt over them
  const K = cut(w - 1.3, d - 1.3, 1.05, tx); q.ring('ashlar', cut(w - 0.6, d - 0.6, 1.1, tx), H, H + 0.5, { top: C }); K.forEach((p, i) => {
    const r = K[(i + 1) % 8], l = Math.hypot(r[0] - p[0], r[1] - p[1]), ry = Math.atan2(-(r[1] - p[1]), r[0] - p[0]) + Math.PI, mx = (p[0] + r[0]) / 2, mz = (p[1] + r[1]) / 2, s = new Skin(), n = l > 2 ? 2 : 1;
    s.box(C, l, 3.4, 0.14, 0, H + 0.5, -0.07); for (let j = 0; j < n; j++) { const x = (j - (n - 1) / 2) * l / n; lancet(s, G, l / n - 0.5, 2.9, x, H + 0.75, 0, S, 'cream', { n: 3, frame: 0.12, d: 0.12 }); s.add(C, quads([[[-l / n / 2, 0, 0], [l / n / 2, 0, 0], [0, 1.5, 0]], [[l / n / 2, 0, -0.14], [-l / n / 2, 0, -0.14], [0, 1.5, -0.14]]]), x, H + 3.9, 0); for (let k = -2; k <= 2; k++) s.limb(G, [x, H + 3.8, 0.04], [x + k * 0.22, H + 5.1 - Math.abs(k) * 0.24, 0.04], 0.04, 0.015, 4); }
    q.take(s, ry, mx, 0, mz); q.box(C, 0.3, 4.5, 0.3, p[0], H + 0.3, p[1], ry); spike(q, G, p[0], H + 4.7, p[1], 0.16, 1.5);
  });
  q.cyl(C, 0.7, 1.4, 1.2, 8, tx, H + 3.6, 0); q.cyl('iron', 0.015, 0.03, 1.4, 4, tx, H + 4.6, 0);
  return q;
}

/** The Fred F. French Building (H. Douglas Ives, 1927): russet brick in steps like Babylon, bands of glazed tile, and a rising sun between griffins on its water tank. */
function french() {
  const q = new Skin(), X = 5.9, Z = 2.85, C = 0xc7b79a, T = 0x9c5238, O = 0xd08b2c, G = 0x2f8a5b, K = 0x2a211c; // (-x: Fifth Avenue, +z: 45th Street)
  q.bar('brickwin', -X, X, -Z, Z, 0, 9.6, { m: 13, top: 'roof' }); q.bar('limewin', -X - 0.05, X + 0.05, -Z - 0.05, Z + 0.05, 0, 2.7, { m: 3, top: C });
  // glazed tile along a setback: ochre with green and black teeth
  const tile = (w, d, y, ox = 0) => { q.box(O, w + 0.1, 0.3, d + 0.1, ox, y - 0.3, 0); for (const [ry, hw, f] of [[S, w / 2, d / 2], [N, w / 2, d / 2], [E, d / 2, w / 2], [W, d / 2, w / 2]]) face(q, ry, (s) => { const n = Math.round(hw * 4); for (let i = 0; i < n; i++) s.add(i % 2 ? G : K, quads([[[-hw / n * 0.9, 0, 0], [hw / n * 0.9, 0, 0], [0, 0.22, 0]]]), -hw + (2 * i + 1) * hw / n, y - 0.26, f + 0.056); }, ox); q.box(C, w + 0.14, 0.1, d + 0.14, ox, y, 0); };
  tile(2 * X, 2 * Z, 9.6); tile(2 * X, 2 * Z, 2.75);
  for (const [w, d, y0, y1] of [[10.2, 5.3, 9.6, 12], [8.6, 4.9, 12, 14.4], [7.4, 4.5, 14.4, 16.6]]) { q.bar('brickwin', -w / 2, w / 2, -d / 2, d / 2, y0, y1, { m: Math.round((y1 - y0) / 0.75), top: 'roof' }); tile(w, d, y1); for (const a of [-1, 1]) for (const b of [-1, 1]) q.box(T, 0.5, y1 - y0 + 0.35, 0.5, a * (w / 2 - 0.22), y0, b * (d / 2 - 0.22)); }
  // the slab: tall dark strips of window between piers of brick
  const w = 6.4, d = 4, H = 23.6; q.bar('brickwin', -w / 2, w / 2, -d / 2, d / 2, 16.6, H, { m: 9, top: 'roof' }); for (const e of [-1, 1]) { for (let i = 0; i < 5; i++) { const x = -1.6 + i * 0.8; q.box(K, 0.44, 6.2, 0.05, x, 16.9, e * (d / 2 + 0.01)); for (let j = 0; j < 8; j++) q.box('glass', 0.38, 0.45, 0.02, x, 17.05 + j * 0.76, e * (d / 2 + 0.045)); } for (let i = 0; i < 6; i++) q.box(T, 0.3, 6.8, 0.16, -2 + i * 0.8, 16.7, e * (d / 2 + 0.05)); for (const s of [-1, 1]) q.box(T, 0.7, 7.3, 0.7, s * (w / 2 - 0.3), 16.6, e * (d / 2 - 0.3)); } tile(w, d, H);
  // the tank's house and its panels
  q.box(T, 5.2, 2, 3.2, 0, H, 0); q.box(C, 5.3, 0.14, 3.3, 0, H + 2, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) q.box(C, 0.4, 2.3, 0.4, a * 2.45, H, b * 1.45); q.box(T, 2.4, 0.5, 1.8, 0, H + 2.1, 0);
  for (const [ry, hw, f] of [[S, 1.95, 1.6], [N, 1.95, 1.6], [E, 0.95, 2.6], [W, 0.95, 2.6]]) face(q, ry, (s) => {
    s.box(0xa3301f, 2 * hw + 0.16, 1.5, 0.04, 0, H + 0.3, f + 0.02); s.box(O, 2 * hw + 0.04, 1.38, 0.05, 0, H + 0.36, f + 0.025); s.box(G, 2 * hw - 0.1, 1.22, 0.06, 0, H + 0.44, f + 0.03); const y = H + 0.5, z = f + 0.066, P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0], l = [], g = [];
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 12, b = (i + 1) * Math.PI / 12; l.push([[0, 0, 0], P(a, 0.3), P(b, 0.3)]); if (i % 2) g.push([P(a, 0.38), P(a, 0.74), P(b, 0.74), P(b, 0.38)]); } s.add(0xb5341f, quads(l), 0, y, z + 0.004); s.add(O, quads(g), 0, y, z); s.box(O, 2 * hw - 0.2, 0.06, 0.02, 0, y - 0.05, z);
    if (hw > 1) for (const e of [-1, 1]) { const x = e * 1.25; s.box('gold', 0.62, 0.2, 0.05, x, y + 0.24, z); for (const u of [-0.26, 0.26]) s.box('gold', 0.09, 0.26, 0.05, x + u, y, z); s.box('gold', 0.14, 0.36, 0.05, x - e * 0.3, y + 0.34, z); s.box('gold', 0.2, 0.13, 0.05, x - e * 0.37, y + 0.62, z); s.add('gold', quads([[[-0.2, 0, 0], [0.24, 0, 0], [0.32 * e, 0.42, 0]]]), x, y + 0.42, z + 0.02); } // (griffins, in the flat of the tile)
  });
  // the doors: bronze under an arch, on the avenue and the street
  for (const [ry, hw, f, n] of [[W, Z, X, 3], [S, X, Z, 7]]) face(q, ry, (s) => { for (let i = 0; i < n; i++) { const x = -hw + (2 * i + 1) * hw / n, b = 2 * hw / n - 0.42; if (i === (n - 1) / 2) { s.arch('gold', 1.1, 1.75, x, 0.03, f + 0.07, S, 'grille', { frame: 0.16, d: 0.1, n: 8 }); s.wall('doors', 1, 0.9, x, 0.03, f + 0.1, S, { n: 3 }); } else { s.box('bronze', b + 0.12, 1.2, 0.05, x, 0.05, f + 0.07); s.wall('shops', b, 1.05, x, 0.12, f + 0.1, S, { n: 1 }); } } s.box('gold', 2 * hw, 0.16, 0.06, 0, 1.95, f + 0.07); });
  return q;
}

export function buildSpires(c) {
  const Q = parkQuarter(c, 'cityQ'), put = (id, paint, hp, tint) => { const p = ownAt(id); return Q.put(id, p.x, p.z, p.rot, [p.w, p.d, p.height], paint, { name: p.name, hp, tint }); };
  put('sherry_netherlands', sherry(), 190, 0x9a8262);
  put('the_pierre', pierre(), 240, 0xe0d8c6);
  put('general_electric_building', electric(), 230, 0xa06a54);
  put('fred_f_french_building', french(), 210, 0x9c5238);
  return Q.done();
}
