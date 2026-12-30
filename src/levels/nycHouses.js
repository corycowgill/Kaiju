// More of New York's named houses that the map had as plain blocks or not at all: the American Radiator Building in black and gold,
// the Greenwich Savings Bank's colonnades, the Little Church Around the Corner in its garden, 20 Times Square behind its bent
// screen, and the pleated glass boxes at 665 Fifth Avenue. Outlines and heights: OpenStreetMap contributors, ODbL 1.0; the rest from photographs.
import { quads } from './museumCampus.js';
import { Skin, Quarter, GRID } from './nycKit.js';
import { ownAt } from './nycOwn.js';
import { win, cornice } from './nycTheatres.js';
import { lamp } from './nycCivic.js';

/** A rectangle with its corners cut off by c. */
const cut = (w, d, c, ox = 0, oz = 0) => { const x = w / 2, z = d / 2; return [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]].map(([a, b]) => [a + ox, b + oz]); };
/** The same face, looked at from below. */
const under = (g) => { const a = g.index.array; for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]]; const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setY(i, -n.getY(i)); return g; };
/** A pitched roof over [x0, x1] by [z0, z1], its ridge along x ('x') or z, h high over y; the ends closed in the wall's colour. */
function pitched(q, x0, x1, z0, z1, y, h, ridge, end, t = 'slate', over = 0.1) {
  const o = over, along = ridge === 'x', P = (u, yy, v) => (along ? [u, yy, v] : [v, yy, -u]), [u0, u1, v0, v1] = along ? [x0, x1, z0, z1] : [-z1, -z0, x0, x1], m = (v0 + v1) / 2, drop = o * h / ((v1 - v0) / 2), n = Math.max(1, Math.round((u1 - u0) / 1));
  q.panel(t, P(u0 - o, y - drop, v1 + o), P(u1 + o, y - drop, v1 + o), P(u1 + o, y + h, m), P(u0 - o, y + h, m), n, 1);
  q.panel(t, P(u1 + o, y - drop, v0 - o), P(u0 - o, y - drop, v0 - o), P(u0 - o, y + h, m), P(u1 + o, y + h, m), n, 1);
  q.add(end, quads([[P(u1, y, v1), P(u1, y, v0), P(u1, y + h - 0.03, m)], [P(u0, y, v0), P(u0, y, v1), P(u0, y + h - 0.03, m)]]));
}

/** The American Radiator Building (Raymond Hood, 1924), now the Bryant Park Hotel: black brick like coal, its setbacks and its crown tipped in gold. */
function radiator() {
  const q = new Skin(), G = 0xc79c45, K = 0x211e1c; // (+z: 40th Street and the park)
  // gilded stone along the edge of a setback: a band, and pinnacles on it, taller at the corners
  const gilt = (pts, y, k = 1) => pts.forEach((p, i) => {
    const r = pts[(i + 1) % pts.length], dx = r[0] - p[0], dz = r[1] - p[1], l = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), n = Math.max(1, Math.round(l / 0.75));
    q.box(G, l + 0.06, 0.16 * k, 0.16, (p[0] + r[0]) / 2, y - 0.1, (p[1] + r[1]) / 2, ry);
    for (let j = 0; j < n; j++) { const t = j / n, x = p[0] + dx * t, z = p[1] + dz * t, h = (j ? 0.34 : 0.56) * k; q.box(G, 0.2 * k, h, 0.2 * k, x, y, z, ry); q.cyl(G, 0, 0.13 * k, 0.26 * k, 4, x, y + h, z); }
  });
  // the foot: polished black granite, bronze, a gilt cornice with figures under it, a row of lights over the door
  q.block('blackwin', 8.7, 3.2, 6, 0, 0, 0, 0, { m: 4 }); q.box(K, 8.76, 1.2, 0.1, 0, 0, 3.0); const f = 3.05;
  q.wall('doors', 1.7, 0.86, 0, 0.03, f + 0.012); for (const s of [-1, 1]) q.wall('shops', 2.5, 0.84, s * 2.5, 0.04, f + 0.012); q.box(K, 4.6, 0.12, 0.7, 0, 0.92, f + 0.3); q.sign('THE BRYANT PARK HOTEL', 'gold', 0.18, 0, 0.98, f + 0.66, 0, { w: 4, board: 0.05 });
  for (const s of [-1, 1]) lamp(q, s * 3.9, f + 0.2, 0.75, { n: 1, c: 'verdigris', r: 0.12 });
  for (let i = 0; i < 5; i++) { const x = -3 + i * 1.5; win(q, f - 0.03, x, 1.35, 0.8, 0.55, 0x3c352c); win(q, f - 0.03, x, 2.34, 0.8, 0.62, G); q.box('verdigris', 1, 0.16, 0.12, x, 2.18, f + 0.02); } for (let i = 0; i <= 10; i++) { const x = -3.9 + i * 0.78; q.box(G, 0.1, 0.8, 0.1, x, 2.3, f); q.box(G, 0.2, 0.2, 0.2, x, 1.98, f + 0.03); }
  cornice(q, f - 0.05, 8.7, 2.12, G, 0.26); cornice(q, f - 0.05, 8.7, 3.14, G, 0.3);
  // the shaft, cut back five times
  const L = [[8, 5.6, 0.9, 3.2, 12.6], [6.9, 5, 1.1, 12.6, 15.2], [5.6, 4.4, 0.9, 15.2, 17.4], [4.4, 3.6, 0.8, 17.4, 19.1], [3.1, 2.6, 0.6, 19.1, 20.1]];
  for (const [w, d, c, y0, y1] of L) {
    const P = cut(w, d, c); q.ring('blackwin', P, y0, y1, { m: Math.round((y1 - y0) / 0.72), top: K }); gilt(P, y1, y1 > 17 ? 0.85 : 1);
    P.forEach((p, i) => { const r = P[(i + 1) % 8], l = Math.hypot(r[0] - p[0], r[1] - p[1]), n = Math.max(1, Math.round(l / 0.62)), ry = Math.atan2(-(r[1] - p[1]), r[0] - p[0]); for (let j = 0; j < n; j++) { const t = j / n; q.box(j ? 0x2b2623 : K, 0.12, y1 - y0, 0.12, p[0] + (r[0] - p[0]) * t, y0, p[1] + (r[1] - p[1]) * t, ry); } });
  }
  // the middle of the front stands up through the steps, gilt arches near its top; the crown, all gold
  q.bar('blackwin', -1.35, 1.35, 1.2, 2.72, 12.6, 16.4, { m: 5, top: K }); gilt([[-1.35, 1.9], [1.35, 1.9], [1.35, 2.72], [-1.35, 2.72]].reverse(), 16.4); for (let i = -1; i <= 1; i++) for (const y of [13.6, 15.5]) q.arch(G, 0.5, 0.62, i * 0.8, y, 2.73, 0, 'glass', { frame: 0.08, d: 0.05 });
  for (let i = 0; i < 4; i++) for (const u of [-0.7, 0, 0.7]) { const a = i * Math.PI / 2, d = i % 2 ? 1.56 : 1.31; q.arch(G, 0.42, 0.72, u * Math.cos(a) + Math.sin(a) * d, 19.25, -u * Math.sin(a) + Math.cos(a) * d, a, 'cream', { frame: 0.09, d: 0.06 }); }
  q.cyl(G, 0.55, 1.05, 0.45, 8, 0, 20.1, 0); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; q.box(G, 0.14, 0.7, 0.14, Math.cos(a) * 0.72, 20.2, Math.sin(a) * 0.72, a); q.cyl(G, 0, 0.1, 0.24, 4, Math.cos(a) * 0.72, 20.9, Math.sin(a) * 0.72); } q.box(G, 0.7, 0.62, 0.7, 0, 20.4, 0, 0.4); q.cyl('iron', 0.015, 0.02, 1.2, 4, 0, 21, 0);
  return q;
}

/** The Greenwich Savings Bank (York and Sawyer, 1924): Corinthian columns round three sides on a rusticated foot, a dome of glass in the roof. */
function greenwich() {
  const q = new Skin(), X = 4.95, Z = 1.95, C = 0xcabfaa, D = 0xb9ad97; // (-x: Broadway, +x: Sixth Avenue, +z: 36th Street)
  q.block('ashlar', 2 * X, 1.55, 2 * Z, 0, 0, 0, 0, { top: C }); q.box(0x9d8f80, 2 * X + 0.08, 0.3, 2 * Z + 0.08, 0, 0, 0); q.box(C, 2 * X + 0.12, 0.12, 2 * Z + 0.12, 0, 1.5, 0);
  q.block('ashlar', 2 * X - 0.9, 3.1, 2 * Z - 0.45, 0, 1.6, -0.22, 0, { top: null });
  const n = 10, col = (x, z) => q.column(C, x, z, 1.62, 3.0, 0.17, 'cor', 10);
  for (let i = 0; i < n; i++) { const x = -X + 0.28 + i * (2 * X - 0.56) / (n - 1); col(x, Z - 0.24); if (i < n - 1) { const u = x + (X - 0.28) / (n - 1); if (i) q.wall('panes', 0.5, 1.9, u, 2.3, Z - 0.44, 0, { n: 1, m: 2 }); q.wall('grille', 0.34, 0.55, u, 0.62, Z + 0.012); q.box(C, 0.5, 0.07, 0.1, u, 1.2, Z + 0.03); } }
  for (const s of [-1, 1]) {
    for (const v of [-1.05, -0.35, 0.35, 1.05]) col(s * (X - 0.24), v - 0.05); const r = s * Math.PI / 2, x = s * (X + 0.012);
    q.arch(C, 0.95, 1.4, x, 0.02, 0, r, 'grille', { frame: 0.18, d: 0.1 }); q.box(C, 0.3, 0.1, 1.5, s * (X + 0.1), 1.44, 0); q.wall('panes', 0.9, 2, s * (X - 0.44), 2.2, 0, r, { n: 2, m: 2 });
    q.box(0x5a1c28, 0.8, 0.07, 0.9, s * (X + 0.4), 0.98, 0); q.box(0x5a1c28, 0.03, 0.22, 0.9, s * (X + 0.8), 0.82, 0); q.sign('GOTHAM HALL', 'red', 0.13, s * (X + 0.82), 0.86, 0, r, { w: 0.86 }); for (const v of [-0.4, 0.4]) q.cyl('brass', 0.015, 0.015, 0.9, 5, s * (X + 0.76), 0, v);
    for (const v of [-1.25, 1.25]) { q.wall('grille', 0.34, 0.55, x, 0.62, v, r); q.flag([0xb22234, 0xf4f0ea, 0xb22234], s * (X - 0.1), 4.9, v * 1.2, 1.5, r, { l: 0.6, hh: 0.36 }); }
  }
  // entablature, attic with the name cut in it, the skylight
  q.box(C, 2 * X, 0.3, 2 * Z, 0, 4.62, 0); q.box(D, 2 * X - 0.06, 0.24, 2 * Z - 0.06, 0, 4.9, 0); q.box(C, 2 * X + 0.34, 0.1, 2 * Z + 0.34, 0, 5.12, 0); for (let i = 0; i < 48; i++) q.box(C, 0.08, 0.08, 2 * Z + 0.24, -X + 0.1 + i * (2 * X - 0.2) / 47, 5.04, 0);
  q.block('ashlar', 2 * X - 0.3, 0.72, 2 * Z - 0.3, 0, 5.2, 0, 0, { top: 'roof', rim: 0.12, rimc: C }); q.sign('THE GREENWICH SAVINGS BANK', 'stone', 0.36, 0, 5.36, Z - 0.13, 0, { w: 6.6 }); for (const s of [-1, 1]) q.sign('GREENWICH SAVINGS BANK', 'stone', 0.22, s * (X - 0.13), 5.42, 0, s * Math.PI / 2, { w: 3 });
  q.cyl(C, 1, 1, 0.3, 20, 0, 5.92, 0); q.list[q.list.length - 1].scale(2.2, 1, 1.2); q.add('glass', dome(20, 5), 0, 6.2, 0, 0, 0, 0, 2.05, 0.5, 1.1); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; q.limb('steel', [Math.cos(a) * 2.06, 6.2, Math.sin(a) * 1.11], [Math.cos(a) * 1.45, 6.56, Math.sin(a) * 0.78], 0.02, 0.02, 4); q.limb('steel', [Math.cos(a) * 1.45, 6.56, Math.sin(a) * 0.78], [0, 6.72, 0], 0.02, 0.02, 4); }
  return q;
}
/** Half a ball of flat panes, 1 across from its middle. */
function dome(n, m) {
  const l = [], P = (i, j) => { const a = i * 2 * Math.PI / n, b = j * Math.PI / 2 / m; return [Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) l.push(j === m - 1 ? [P(i, j), P(i + 1, j), [0, 1, 0]] : [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]);
  return quads(l);
}

/** The Church of the Transfiguration, the Little Church Around the Corner (1849 and after): low brick gables, a stub of a tower, a garden and a lychgate. */
function transfiguration() {
  const q = new Skin(), W = 0x7a4a3a, S = 0xb9a688; // (+z: 29th Street)
  const lancet = (x, y, z, ry, w = 0.26, h = 0.62) => q.arch(S, w, h, x, y, z, ry, 'panes', { frame: 0.06, d: 0.04 });
  q.bar('brick', -3.6, 2.6, -2.8, -0.9, 0, 1.05, { top: null }); pitched(q, -3.6, 2.6, -2.8, -0.9, 1.05, 1.15, 'x', W); // the nave
  q.bar('brick', -1.5, -0.2, -0.92, 0.35, 0, 1.0, { top: null, skip: 'n' }); pitched(q, -1.5, -0.2, -1.2, 0.35, 1.0, 0.85, 'z', W); // a gable toward the garden
  q.bar('brick', 2.3, 3.6, -2.5, 0.9, 0, 1.0, { top: null }); pitched(q, 2.3, 3.6, -2.5, 0.9, 1.0, 0.95, 'z', W); // the chapel, end on to the street
  q.bar('brick', 0.75, 1.75, -1, 0, 0, 2.05, { top: null }); q.box(S, 1.12, 0.09, 1.12, 1.25, 2.02, -0.5); { const r = [[0.65, 0.1], [1.85, 0.1], [1.85, -1.1], [0.65, -1.1]], t = [1.25, 3.05, -0.5]; q.add('verdigris', quads(r.map((a, k) => { const b = r[(k + 1) % 4]; return [[a[0], 2.1, a[1]], [b[0], 2.1, b[1]], t]; }))); } q.box('gold', 0.03, 0.3, 0.03, 1.25, 3, -0.5); q.box('gold', 0.16, 0.03, 0.03, 1.25, 3.18, -0.5);
  for (let i = 0; i < 3; i++) lancet(-3.2 + i * 0.6, 0.35, -0.89, 0); lancet(0.25, 0.35, -0.89, 0); q.arch(S, 0.7, 0.95, -0.85, 0.35, 0.36, 0, 'panes', { frame: 0.08, d: 0.05 }); q.arch(S, 0.66, 1.05, 2.95, 0.3, 0.91, 0, 'panes', { frame: 0.08, d: 0.05 }); lancet(1.25, 1.35, 0.01, 0, 0.3, 0.5); q.arch(S, 0.42, 0.8, 1.25, 0.05, 0.01, 0, 0x6a2a20, { frame: 0.07, d: 0.05 }); for (let i = 0; i < 6; i++) lancet(-3.1 + i, 0.35, -2.81, Math.PI);
  for (let i = 0; i < 4; i++) q.box(S, 0.12, 0.8, 0.16, -3.5 + i * 0.6, 0, -0.84); q.cyl('verdigris', 0, 0.16, 0.5, 6, -2.6, 2.2, -1.85);
  // the garden: beds, a path, two trees, the fence, the lychgate with its copper roofs
  q.lid('bed', 5.6, 3, -0.9, 0.03, 1.15); q.lid('paving', 0.6, 3.1, -2.2, 0.045, 1.3); q.lid('paving', 3.6, 0.4, -0.5, 0.05, 0.55); for (const [x, z, h] of [[-3.1, 1.2, 1.3], [0.4, 1.6, 1.6]]) { q.limb(0x5a4a3a, [x, 0, z], [x + 0.05, h, z], 0.06, 0.04, 5); q.ball(0x4c7034, 0.55, x, h + 0.25, z, 1.1, 0.85, 1, 7); q.ball(0x5d8a3c, 0.4, x + 0.3, h + 0.5, z + 0.15, 1, 0.8, 1, 6); }
  q.box(0x8a7a66, 6.9, 0.14, 0.14, -0.15, 0, 2.75); q.rail('iron', [-3.6, 2.75], [-2.75, 2.75], 0.14, 0.4, 0.12, { t: 0.018 }); q.rail('iron', [-1.65, 2.75], [3.3, 2.75], 0.14, 0.4, 0.12, { t: 0.018 });
  for (const x of [-2.65, -1.75]) for (const z of [2.45, 2.85]) q.box(0x6a5544, 0.1, 0.95, 0.1, x, 0, z); pitched(q, -2.75, -1.65, 2.35, 2.9, 0.95, 0.42, 'x', 0x6a5544, 'copper', 0.12); q.box('verdigris', 0.5, 0.2, 0.3, -2.2, 1.3, 2.62); pitched(q, -2.48, -1.92, 2.45, 2.8, 1.5, 0.25, 'x', 0x6a5544, 'copper', 0.06); q.sign('THE LITTLE CHURCH AROUND THE CORNER', 'gold', 0.1, 1, 0.62, 2.8, 0, { w: 2.2, board: 0.05, thick: 0.03 });
  return q;
}

/** 20 Times Square (2018): shops, over them one screen bent round the corner of 47th Street, a terrace, and a slim glass hotel with a dark seam. */
function twenty() {
  const q = new Skin(), X = 4.6, Z = 2.8, R = 1.5, N = 8; // (-x: Seventh Avenue, +z: 47th Street)
  const round = (o) => { const x = X + o, z = Z + o, P = [[-x, -z], [x, -z], [x, z]]; for (let i = 0; i <= N; i++) { const a = Math.PI / 2 + i * Math.PI / 2 / N; P.push([-X + R + Math.cos(a) * (R + o), Z - R + Math.sin(a) * (R + o)]); } return P; };
  q.ring('shops', round(-0.35), 0, 0.98, { m: 1, top: null, each: (i, l) => (l < 1 ? 'curtaindk' : 'shops') }); for (const [x, z] of [[-X + 0.2, -Z + 0.3], [-X + 0.2, 0.2], [0.2, Z - 0.2], [X - 0.3, Z - 0.2]]) q.box('steel', 0.2, 0.98, 0.2, x, 0, z);
  q.ring('curtaindk', round(0), 1, 7.2, { m: 7, top: 'paving' }); q.flat('cream', round(-0.02), 0.99); q.list.push(under(q.list.pop()));
  // the screen: from a red strip on the avenue round to a red strip on the street
  const o = 0.12, P = [[-X - o, -Z + 0.75]]; for (let i = N; i >= 0; i--) P.push(round(o)[3 + i]); P.push([X - 1.5, Z + o]); const y0 = 1.65, y1 = 6.9;
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], s = (c, u0, u1, d) => { const dx = (b[1] - a[1]), dz = -(b[0] - a[0]), l = Math.hypot(dx, dz), n = [-dx / l * d, -dz / l * d]; q.add(c, quads([[[a[0] + n[0], u0, a[1] + n[1]], [b[0] + n[0], u0, b[1] + n[1]], [b[0] + n[0], u1, b[1] + n[1]], [a[0] + n[0], u1, a[1] + n[1]]]])); };
    s(0x1a1c1e, y0 - 0.1, y1 + 0.1, 0); s('screenblue', y0, y1, 0.02); if (i) { s('cream', 2.1, 2.9, 0.035); s('cream', 3.75, 4.55, 0.035); s('cream', 5.4, 6.2, 0.035); } }
  const W = -Math.PI / 2; const say = (t, h, x, y, z, ry) => q.letters(t, 'cream', h, x, y, z, ry, { d: 0.02, th: 1.1 }); say('HELLO', 0.5, -X - 0.16, 5.75, -0.55, W); say('NEW', 0.5, -X - 0.16, 4.85, -0.55, W); say('YORK', 0.5, -X - 0.16, 3.95, -0.55, W); say('YOU ARE HERE', 0.46, 0.5, 4.9, Z + 0.17, 0); say('LOOK UP', 0.46, 0.5, 3.12, Z + 0.17, 0);
  q.box(0xa3161c, 0.12, y1 - y0 + 0.2, 0.6, -X - 0.08, y0 - 0.1, -Z + 0.42); q.blade('TIMES SQUARE', 'red', 0.36, -X - 0.12, y1 - 0.1, -Z + 0.42, W, { step: 1.02, thick: 0.05 }); q.box(0xa3161c, 0.6, y1 - y0 + 0.2, 0.12, X - 1.15, y0 - 0.1, Z + 0.08); q.blade('TIMES SQUARE', 'red', 0.36, X - 1.15, y1 - 0.1, Z + 0.12, 0, { step: 1.02, thick: 0.05 });
  // the terrace with its trees, the jutting lounge, the tower
  for (let i = 0; i < 7; i++) { q.box(0x3d5a2c, 0.5, 0.22, 0.3, -2.4 + i * 1.05, 7.22, Z - 0.35); if (i % 2) q.ball(0x4c7034, 0.3, -2.4 + i * 1.05, 7.7, Z - 0.35, 1, 1, 1, 6); }
  q.bar('curtaindk', -2.6, 3.6, -2.6, 1.7, 7.2, 8.1, { m: 1, top: null }); q.bar('curtaindk', -3.4, 4.1, -2.7, 2.2, 8.1, 9, { m: 1, top: 'paving' }); q.box(0x2a2d30, 7.5, 0.06, 4.9, 0.35, 8.05, -0.25);
  q.ring('curtain', [[-2.6, -2.6], [3.6, -2.6], [3.6, 1.7], [-1.7, 1.7], [-1.7, 0.9], [-2.6, 0.9]], 9, 30.7, { m: 32, top: 'roof' });
  for (let i = 0; i < 32; i++) { const y = 9.05 + i * 0.675; q.box(0x2e3235, 0.86, 0.06, 0.76, -2.15, y, 1.3); q.box('glass', 0.86, 0.22, 0.02, -2.15, y + 0.06, 1.67); q.box('glass', 0.02, 0.22, 0.76, -2.57, y + 0.06, 1.3); }
  for (const x of [-2.62, 3.62]) for (const z of [-2.6, x < 0 ? 0.9 : 1.7]) q.box(0xb9c4ca, 0.08, 21.7, 0.08, x, 9, z); q.bar('louver', -2.4, 3.4, -2.4, 1.4, 30.7, 31.4, {}); q.sign('20 TIMES SQUARE', 'lit', 0.44, 1, 30.8, 1.73, 0, { w: 4.6 }); q.sign('20 TIMES SQUARE', 'lit', 0.4, -2.63, 30.8, -0.9, W, { w: 3.2 });
  return q;
}

/** 665 Fifth Avenue (David Chipperfield, 2020s): five boxes of pleated glass, each a little smaller than the one it stands on, a garden on every step. */
function pleats() {
  const q = new Skin(), side = (x, z, dx, dz, len, P) => { const n = Math.max(2, Math.round(len / 0.44)), nx = dz, nz = -dx; for (let i = 0; i < n; i++) { const a = len * i / n, b = len * (i + 0.5) / n; P.push([x + dx * a, z + dz * a], [x + dx * b - nx * 0.11, z + dz * b - nz * 0.11]); } };
  const plan = (w, d, ox, oz) => { const X = w / 2, Z = d / 2, P = []; side(ox - X, oz - Z, 1, 0, w, P); side(ox + X, oz - Z, 0, 1, d, P); side(ox + X, oz + Z, -1, 0, w, P); side(ox - X, oz + Z, 0, -1, d, P); return P; };
  const B = [[7.4, 3.7, 0, 0, 0.98, 5.4], [7, 3.5, 0.1, 0, 5.6, 11.2], [6.2, 3.3, 0.35, 0.05, 11.4, 16.6], [5.3, 3, 0.7, 0.1, 16.8, 21.4], [4.4, 2.8, 1.1, 0.1, 21.6, 25.4]];
  q.bar('curtainlt', -3.5, 3.5, -1.7, 1.7, 0, 0.98, { m: 1, top: null }); q.wall('doors', 1.2, 0.86, -3.52, 0.03, 0, -Math.PI / 2); q.wall('shops', 5.4, 0.9, 0.3, 0.03, 1.72, 0);
  for (const [w, d, x, z, y0, y1] of B) { const P = plan(w, d, x, z); q.ring('curtainlt', P, y0, y1, { m: Math.round((y1 - y0) / 0.72), top: 0xb0aea6 }); q.flat(0x9aa0a2, P, y0); q.list.push(under(q.list.pop())); q.box(0xd9dcdc, w - 0.4, 0.22, d - 0.4, x, y0 - 0.21, z); q.box(0xd9dcdc, w + 0.02, 0.05, d + 0.02, x, y1 - 0.03, z); for (let i = 0; i < 5; i++) if (y1 < 25) q.box([0x3d5a2c, 0x55752f][i % 2], 0.5, 0.2 + 0.1 * (i % 3), 0.24, x - w / 2 + 0.4, y1, z - d / 2 + 0.35 + i * (d - 0.7) / 4, Math.PI / 2); }
  q.bar('louver', -0.6, 2.8, -0.9, 1, 25.4, 25.9, {});
  return q;
}

export function buildHouses(c) {
  const Q = new Quarter(c), put = (id, paint, o = {}) => { const p = ownAt(id); return Q.put(id, p.x, p.z, p.rot + (o.turn || 0), [p.w, p.d, p.height], paint, { name: p.name, ...o }); };
  put('american_radiator_building', radiator(), { hp: 420, tint: 0x3a332e, turn: Math.PI }); put('greenwich_savings_bank', greenwich(), { hp: 190, tint: 0xcabfaa }); put('church_of_the_transfiguration', transfiguration(), { hp: 70, tint: 0x7a4a3a });
  put('times_square_20', twenty(), { hp: 460, tint: 0x5a7486 }); put('fifth_avenue_665', pleats(), { hp: 400, tint: 0x93a9b4 });
  return Q.done();
}
