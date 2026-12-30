// The Federal Triangle under its one cornice (Commerce, the Clinton buildings with the hemicycle and the Mellon Auditorium, Internal Revenue,
// Justice, Trade), the District's own hall beside it; and the end of the Mall's other avenue: Union Station, the old City Post Office, the
// Government Printing Office. As in dcHill.js: about the middle of each, +x east, +z south, .2 u a metre.
import { portico, base, palace, fl, grow, rect, turn, tidy, flags } from './dcOrders.js';

const PI = Math.PI, N = PI, E = PI / 2, W = -PI / 2;
const court = (...q) => turn(rect(...q), true), yard = (r) => turn(r, true);
const along = (m, a, b, f) => m.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => f(Math.hypot(b[0] - a[0], b[1] - a[1])));
/** Points of an arc about (x, z), from angle a to b (degrees, +z a quarter turn from +x). */
const arc = (x, z, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * PI / 180; return [x + Math.cos(t) * r, z + Math.sin(t) * r]; });

/** The Triangle's common measure: two storeys of rusticated base, three between the columns, the cornice at 29 m, an attic to 34 and the dark red tiles. */
const TB = 1.85, TH = 3.25, TE = 0.5, TT = TB + TH + TE;
function triangle(m, rings, o = {}) {
  const st = 'lime', F = [fl(1.0, 'small', { w: 0.36, y: 0.24, t: 0.86, pic: 'sashDark' }), fl(0.85, 'small', { w: 0.34 }), fl(1.15, 'framed', { w: 0.32 }), fl(1.1, 'sash', { w: 0.32 }), fl(1.0, 'sash', { w: 0.32 })];
  palace(m, rings, { m: st, bay: o.bay || 1.04, plinth: 0.3, floors: F, lines: [TB - 0.09], ent: TE, ek: 0.26, attic: { h: 0.85, in: 0.22 }, roof: { m: 'tile', inset: 1.4, rise: 1.0, flat: 0x6c4640, over: 0.1, ...o.roof }, only: o.only, pier: o.pier });
  if (!m.far) for (let y = 0.45; y < TB - 0.12; y += 0.3) m.band(0xa9a294, rings.slice(0, 1), y, 0.024, 0.012);
}
/** A colonnade w wide with n columns before the wall at (x, z), over a ground storey of arches; ped: its pediment's height. */
function giant(m, x, z, ry, w, n, order = 'doric', o = {}) {
  const st = o.m || 'lime', d = o.d || 0.62; m.at(x, z, ry, () => { base(m, st, w, TB, d, Math.max(1, n - 1), o.win || 'arch', { w: 0.46, pic: 'sashDark' }); m.at(0, 0, 0, () => portico(m, { m: st, w, d, n, y: 0, h: o.h || TH, r: o.r || 0.175, order, ent: TE, ped: o.ped || 0, back: o.ped ? 0.5 : 0, side: 0, roof: 'tile', field: 0xbdb5a5 }), TB); if (o.more) o.more(); });
}

/** Commerce, a thousand feet of it from the Avenue to Constitution: four pedimented fronts to 15th Street, the long colonnade to 14th, six courts. */
function commerce(m) {
  const O = [[-9.6, 31.9], [10.3, 31.9], [10.3, 17.8], [8, 17.8], [8, 11.8], [9.1, 11.8], [9.1, -11.9], [8, -11.9], [8, -17.8], [10.4, -17.8], [10.4, -31.8], [-9.6, -31.8]];
  triangle(m, [O, ...[[-5.8, -28.8, 6.8, -21.2], [-5.8, -18, 4.6, -11.8], [-5.8, -8.4, 4.6, -1.6], [-5.8, 1.6, 4.6, 8.4], [-5.8, 11.8, 4.6, 17.8], [-5.8, 21.2, 6.8, 28.5]].map((q) => court(...q))]);
  for (const z of [-19.7, -10.1, 10.1, 19.7]) giant(m, -9.6, z, W, 3.8, 4, 'doric', { ped: 0.75 }); giant(m, 9.1, 0, E, 19, 20); for (const [z, ry] of [[31.9, 0], [-31.8, N]]) giant(m, 0.4, z, ry, 12.6, 14);
  m.at(9.72, 0, E, () => { for (const x of [-3, 0, 3]) m.pic('bronzeDoor', [x - 0.3, 0.02], [x + 0.3, 0.02], 0, 1.15); }); flags(m, [[9.3, 9.2], [9.3, -9.2]], TT, 2.2);
}

/** The Clinton buildings: the hemicycle's arcade and pedimented centre on 12th Street under a slate mansard, the round court to the plaza west of it; the Mellon Auditorium's great portico on Constitution Avenue. */
function epa(m) {
  const st = 'lime', C = [31.3, -2.6], R = 10.82, P = [7.6, -2.6], n = m.far ? 8 : 14, on = (p, c, r) => Math.abs(Math.hypot(p[0] - c[0], p[1] - c[1]) - r) < 0.03;
  const O = turn([[8.5, 15.2], [-29.8, 15.2], [-29.8, 29.1], [26.8, 29.1], [26.8, 13], [29.7, 13], ...arc(...C, R, 98.4, 261.6, n), [29.7, -18.3], [26.6, -18.3], [26.6, -25.2], [9.4, -30.5], [8.5, -28.3], [8.5, -14.4], [7.3, -14.4], ...arc(...P, 7.2, -92.4, 92.4, n), [7.3, 9.1], [8.5, 9.1]]);
  const ct = [court(-26, 18.6, -11.9, 25.4), court(-8.6, 18.6, -5.3, 25.4), court(2.7, 18.6, 6, 25.4), court(9.6, 18.6, 22.9, 25.4), yard([[13.2, 14.6], [22.8, 14.6], [22.8, 9.4], [17.7, 5.6], [13.2, 8.2]]), yard([[12.5, -24.6], [22.6, -21.6], [22.6, -14.6], [17.4, -11], [12.5, -13.6]])];
  const AR = [fl(TB, { w: 0.5, y: 0.03, t: 0.86, arch: 1, pic: 'shade', deep: 0.34, frame: 0.06 }), fl(1.15, 'ped', { w: 0.32 }), fl(1.1, 'sash', { w: 0.32 }), fl(1.0, 'sash', { w: 0.32 })];
  triangle(m, [O, ...ct], { only: (i, a, b, L, k) => (k === 0 && ((on(a, C, R) && on(b, C, R)) || (on(a, P, 7.2) && on(b, P, 7.2))) ? { floors: AR, bay: 1.1 } : {}) });
  // the mansard of the hemicycle, its dormers; the portico at its middle
  const y = TT + 0.85, h = { a0: E + 0.12, a1: 3 * E - 0.12 }, sg = m.far ? 8 : 24; m.lathe('slate', [[R + 1.75, y + 1.2], [R + 0.62, y + 1.2], [R + 0.24, y + 0.02]], sg, ...C, { ...h, lay: true }); for (const s of [0, 1]) { const a = s ? h.a1 : h.a0, p = (r, q) => [C[0] + Math.cos(a) * r, q, C[1] - Math.sin(a) * r], A = [p(R + 0.24, y), p(R + 1.75, y), p(R + 1.75, y + 1.2), p(R + 0.62, y + 1.2)]; m.quad(st, ...(s ? A : [A[1], A[0], A[3], A[2]])); } if (!m.far) for (let i = 0; i < 22; i++) { const a = E + 0.24 + (PI - 0.48) * (i + 0.5) / 22; if (Math.abs(a - PI) < 0.26) continue; m.at(C[0] + Math.cos(a) * (R + 0.42), C[1] - Math.sin(a) * (R + 0.42), a - E, () => { m.box('lead', 0.5, 0.62, 0.5, 0, y + 0.16, -0.1, 'nb'); m.pic('sash2', [-0.17, 0.152], [0.17, 0.152], y + 0.22, y + 0.7); }); }
  giant(m, C[0] - R - 0.05, -2.6, E, 5.4, 6, 'ionic', { ped: 0.95, d: 0.8 }); giant(m, P[0] + 7.25, -2.6, W, 4.4, 4, 'ionic', { ped: 0.8 }); for (const z of [10.5, -15.8]) giant(m, 29.7, z, E, 4.2, 4, 'ionic', { ped: 0.75 });
  for (const x of [-19, 16.4]) giant(m, x, 29.1, 0, 12, 12);
  // the auditorium: taller than its neighbours, six great Doric columns under a carved pediment, three doors; the arches into the courts beside it
  m.box(st, 7.4, 6.4, 6.6, -1.35, 0, 26, 'b', 0x6c4640); m.at(-1.35, 26, 0, () => m.gable('tile', 7.4, 1.0, 6.6, 0, 6.4, 0, st, 0.05));
  m.at(-1.35, 29.3, 0, () => { base(m, st, 7.0, TB, 1.3, 3, { w: 0.24, y: 0.06, t: 0.72, pic: 'bronzeDoor', deep: 0.2, frame: 0.05 }); if (!m.far) for (let q = 0.4; q < TB - 0.1; q += 0.28) m.box(0xa9a294, 7.02, 0.022, 0.01, 0, q, 1.3, 'nb'); m.at(0, 0, 0, () => portico(m, { m: st, w: 7.0, d: 1.3, n: 6, y: 0, h: 3.85, r: 0.27, order: 'doric', ent: 0.75, ped: 1.15, back: 2, side: 0, roof: 'tile', field: 0xb7ae9c }), TB); m.steps('granite', 5.2, 0.24, 0.7, 4, 0, 1.3); });
  for (const x of [-6.6, 3.9]) m.at(x, 29.12, 0, () => m.arch('shade', 1.15, 1.55, 0, 0, 0.02)); for (const x of [-5.6, 3]) m.flag(x, 0, 32.1, 4.2);
}

/** The Ronald Reagan Building: the Triangle's last side, of 1998, in the same limestone; the cone of glass over its atrium, the round tower toward the Avenue. */
function reagan(m, r) {
  const st = 'lime', O = tidy(r, 0.9); triangle(m, [O], { bay: 1.12, roof: { inset: 0.75, rise: 0.4, flat: 0xb3a68e } }); const y = TT + 1.25, sg = m.far ? 10 : 24;
  m.lathe(st, [[4.7, y], [4.7, y + 0.5], [4.4, y + 0.5]], sg, -5.3, 8.3); m.lathe('blue', [[4.4, y + 0.5], [1.4, y + 1.7]], sg, -5.3, 8.3, { lay: true }); m.disc('pale', 1.4, sg, -5.3, y + 1.7, 8.3); m.box(0x9c9a92, 4, 0.7, 6, 5.4, y, -13, 'b');
  m.lathe(st, [[3.5, 0], [3.5, TT + 0.85], [3.62, TT + 0.9], [3.62, TT + 1.3], [2.7, TT + 1.3], [2.7, TT + 2.0], [2.85, TT + 2.05]], sg, 11.3, -19); m.lathe(0xb3a68e, [[2.85, TT + 2.05], [0.001, TT + 2.75]], sg, 11.3, -19); for (let i = 0; i < 10; i++) { const a = -1.4 + i * 0.36; m.column(st, 11.3 + Math.cos(a) * 3.78, TB, -19 - Math.sin(a) * 3.78, TH, 0.16, 'doric'); } m.lathe(st, [[3.4, TB], [4.02, TB], [4.02, 0]].reverse(), sg, 11.3, -19, { a0: -1.5, a1: 2 }); m.lathe(st, [[3.4, TT - TE], [3.98, TT - TE], [3.98, TT - 0.2], [4.1, TT - 0.1], [4.1, TT], [3.4, TT]], sg, 11.3, -19, { a0: -1.5, a1: 2 });
  giant(m, -14.3, 5.2, W, 7, 8, 'doric'); m.flag(-15, TT, 5.2, 2.2);
}

/** Internal Revenue: the columns to Constitution Avenue, four courts, the end of the unbuilt circle to 12th Street. */
function irs(m) {
  const O = turn([[-13, 6.2], [-13, 22.3], [15.3, 22.3], [15.3, -18], [3.2, -22.4], [2, -22.1], [2, -16.2], [10.8, -16.2], [10.8, -2.7], [-6.4, -2.7], [-8.3, -3.4], [-10, -1.5], [-12.9, 0.3], [-15.4, 0.8], [-15.4, 6.2]]);
  triangle(m, [O, court(-8.9, 1.3, -1.6, 7.2), court(2.6, 1.3, 10.7, 7.2), court(-8.9, 11.2, -1.6, 18), court(2.6, 11.2, 10.7, 18)], { roof: { inset: 1.3 } });
  giant(m, 1.1, 22.3, 0, 15, 16, 'doric', { more: () => { for (const x of [-1, 0, 1]) m.pic('bronzeDoor', [x - 0.3, 0.64], [x + 0.3, 0.64], 0, 1.2); m.steps('granite', 4, 0.12, 0.4, 2, 0, 0.62); } }); giant(m, 15.3, 4, E, 13, 14); m.box('lead', 2.6, 0.9, 1.6, 0.4, TT + 1.85, 9.2, 'b'); m.flag(1.1, TT, 22.4, 2.2);
}

/** Justice: Ionic colonnades to both avenues, pedimented corners, the tall doors of aluminium, the great court. */
function justice(m) {
  const a = [-10, -18.2], b = [11.3, -10.6], O = turn([a, [-12.6, -16.5], [-12.6, 17.7], [12.9, 17.7], [12.9, -8.2], b]), al = (w = 0.9) => () => { m.box('lime', w * 1.5, 1.6, 0.12, 0, 0, 0.68, 'n'); m.pic('aluDoor', [-w / 2, 0.75], [w / 2, 0.75], 0, 1.42); };
  triangle(m, [O, yard([[-7.4, -6], [7.8, -6], [8.9, -4.8], [8.9, 2.6], [7.8, 3.8], [-7.4, 3.8], [-8.6, 2.6], [-8.6, -4.8]]), court(-8.6, 8, -1.9, 13.8), court(2.6, 8, 9, 13.8), yard([[-8.6, -9.6], [-1.8, -9.6], [-1.8, -12], [-7.6, -14.2], [-8.6, -13.8]])]);
  giant(m, 0.15, 17.7, 0, 16, 18, 'ionic'); along(m, b, a, () => giant(m, 0, 0, 0, 13, 14, 'ionic', { more: al() })); for (const [x, z, ry] of [[-12.6, 13.4, W], [-12.6, -11.6, W], [12.9, 13.4, E], [12.9, -4, E]]) giant(m, x, z, ry, 3.6, 4, 'ionic', { ped: 0.72, more: al(0.8) });
  for (const [x, z] of [[-9.6, 4.9], [9.8, 4.9], [-9.6, -7], [9.8, -7]]) m.box('lead', 1.6, 0.7, 1.4, x, TT + 1.85, z, 'b'); m.flag(0, TT, 17.9, 2.2);
}

/** The Federal Trade Commission: the Triangle's point, its round end with a colonnade in two ranks. */
function trade(m) {
  const O = turn([[-9.8, 5.7], ...arc(7, 2.7, 3, 90, -70, m.far ? 5 : 10), [-8, -5.8], [-9.8, -4.2]]); triangle(m, [O, yard([[-1.1, -1.5], [5, 0.55], [5, 3.2], [-1.1, 3.2]])], { roof: { inset: 0.72, rise: 0.55 } });
  const n = m.far ? 6 : 9; m.lathe('lime', [[3.0, TB], [3.62, TB], [3.62, 0]].reverse(), m.far ? 8 : 18, 7, 2.7, { a0: -E, a1: 1.2 }); for (let i = 0; i < n; i++) { const t = (-84 + 148 * i / (n - 1)) * PI / 180, x = 7 + Math.cos(t) * 3.36, z = 2.7 - Math.sin(t) * 3.36; m.column('lime', x, TB, z, TH, 0.17, 'ionic'); if (i < n - 1) { const q = t + 74 / (n - 1) * PI / 180; m.at(7 + Math.cos(q) * 3.64, 2.7 - Math.sin(q) * 3.64, q + E, () => m.pic('sashDark', [-0.2, 0], [0.2, 0], 0.3, 1.4)); } }
  m.lathe('lime', [[3.0, TT - TE], [3.5, TT - TE], [3.5, TT - 0.2], [3.72, TT - 0.12], [3.72, TT], [2.9, TT]], m.far ? 8 : 18, 7, 2.7, { a0: -E, a1: 1.2 });
  giant(m, -1.3, 5.7, 0, 9, 10); along(m, [6.4, -0.72], [-6.4, -5.23], () => giant(m, 0, 0, 0, 9, 10)); m.flag(6.6, TT, 2.7, 2.6);
}

/** The John A. Wilson Building: the District's city hall, white marble on granite, Corinthian columns through three storeys; its south court filled with a bay of glass. */
function wilson(m) {
  const st = 'white', O = turn([[-7.4, -5.9], [-7.4, 5.9], [-3, 5.9], [-3, 1.6], [3, 1.6], [3, 5.9], [7.5, 5.9], [7.5, -5.9]]), G = 1.15, B = 2.1, h = 3.0, T = B + h;
  palace(m, [O], { m: st, bay: 1.05, plinth: 0.3, floors: [fl(G, 'arch', { w: 0.46, pic: 'sashDark' }, { m: 'granite' }), fl(B - G, 'small', { w: 0.36 }, { m: 'granite' }), fl(1.1, 'ped', { w: 0.34 }), fl(1.0, 'framed', { w: 0.34 }), fl(0.9, 'sash', { w: 0.34 })], lines: [G - 0.05, B - 0.09], pier: { y: B, t: T, w: 0.19, d: 0.1 }, ent: 0.52, ek: 0.3, attic: { h: 0.95, in: 0.12 }, roof: { m: 'copper', inset: 1.5, rise: 0.85, flat: 0xc6cbc6, over: 0.1 } }); const C = (x, z, ry, w, n) => m.at(x, z, ry, () => { base(m, 'granite', w, B, 0.5, n - 1, 'arch', { w: 0.44, pic: 'sashDark' }); m.at(0, 0, 0, () => portico(m, { m: st, w, d: 0.5, n, y: 0, h, r: 0.17, order: 'corinthian', ent: 0.52, side: 0 }), B); if (!m.far) for (let i = 0; i < n; i++) m.box(st, 0.3, 0.42, 0.26, -w / 2 + 0.23 + i * (w - 0.46) / (n - 1), T + 0.52, 0.28, 'b'); });
  C(0.05, -5.9, N, 6.4, 7); for (const s of [-1, 1]) { C(s * 7.45, 0, s * E, 6.2, 7); C(s * 5.2 + 0.03, 5.9, 0, 2.3, 3); } m.at(0.05, -6.4, N, () => { m.steps('granite', 3.6, 0.3, 0.9, 5, 0, 0, 0.3); for (const x of [-1.05, 0, 1.05]) m.pic('bronzeDoor', [x - 0.24, 0.012], [x + 0.24, 0.012], 0.3, 1.2); });
  m.box('granite', 6, 1.9, 1.2, 0, 0, 5.2, 'b', st); for (let i = 0; i < 5; i++) m.pic('sashDark', [-2.4 + i * 1.2 - 0.24, 5.812], [-2.4 + i * 1.2 + 0.24, 5.812], 0.4, 1.5); for (let k = 0; k < 5; k++) m.lathe('blue', [[5.4, 1.4 + k * 0.92], [5.4, 2.32 + k * 0.92]], m.far ? 4 : 8, 0, 0.1, { a0: PI + 0.99, a1: 2 * PI - 0.99, lay: true }); m.disc(0xb9c6c8, 5.35, m.far ? 8 : 16, 0, 5.98, -1.9);
  for (const [x, z] of [[-6.8, -5.3], [6.9, -5.3], [-6.8, 5.3], [6.9, 5.3]]) m.box(st, 0.5, 0.55, 0.5, x, T + 1.47, z, 'b'); m.flag(0, T + 1.4, -5.6, 2.2); for (const x of [-2.4, 2.5]) m.flag(x, 0, -8, 2.6, 'dcflag');
}

/** A barrel roof along x: L long from x0, over z = zc -+ r, springing at y; its two ends closed by win (a picture under the arch) in stone. */
function barrel(m, x0, x1, zc, r, y, rise, o = {}) {
  const n = m.far ? 6 : 14, st = o.m || 'granite', p = (k) => { const a = PI * k / n; return [zc + Math.cos(a) * r, y + Math.sin(a) * rise]; };
  for (let k = 0; k < n; k++) { const [z0, y0] = p(k), [z1, y1] = p(k + 1), mat = o.sky && o.sky.includes(k) && !m.far ? 'pale' : o.roof || 'lead'; m.quad(mat, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], true); if (!m.far && o.ribs) for (let i = 0; i <= o.ribs; i++) { const x = x0 + (x1 - x0) * i / o.ribs; m.quad(st, [x - 0.06, y0 + 0.03, z0], [x + 0.06, y0 + 0.03, z0], [x + 0.06, y1 + 0.03, z1], [x - 0.06, y1 + 0.03, z1]); } }
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const [z0, y0] = p(k), [z1, y1] = p(k + 1), X = s > 0 ? x1 : x0; if (s > 0) m.quad(st, [X, y, z0], [X, y, z1], [X, y1, z1], [X, y0, z0]); else m.quad(st, [X, y, z1], [X, y, z0], [X, y0, z0], [X, y1, z1]); }
  if (o.win) for (const s of [-1, 1]) m.at(s > 0 ? x1 : x0, zc, s * E, () => m.arch(o.win, r * 1.5, rise * 0.86, 0, y, 0.03, m.far ? 5 : 12));
}

/** Union Station: Burnham's triumphal arches in pale granite, six great Ionic columns before them, arcades to the pavilions at either end; the vault of the Main Hall over it, the long concourse behind. */
function unionStation(m) {
  const st = 'granite', cx = 0.6, F = 12.2, h = 3.15, B = 0.3, T = B + h; const ring = (...q) => [rect(...q)], flat = 0xc9c7bf;
  // the ends, the wings with their seven arches each, the body behind them
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 6.4 : -14.4, x1 = s > 0 ? 15.4 : -5.2, px = s > 0 ? 17.6 : -16.6, r = ring(x0 - 0.05, -0.9, x1 + 0.05, 11);
    m.faces(r, 0, (i) => (i === 0 ? { m: st, n: 7, floors: [fl(1.72, { w: 0.6, y: 0.02, t: 0.93, arch: 1, pic: 'grid', deep: 0.3, frame: 0.05 }), fl(0.72, 'small', { w: 0.36, y: 0.2, t: 0.8 })], pier: { y: 0.12, t: 2.44, w: 0.2, d: 0.1 } } : null)); m.entablature(st, r, 2.44, 0.42, 0.24); m.cap(flat, r, 2.86); m.railRing(st, grow(r[0], -0.05), 2.86, 0.24, 1.2); if (!m.far) { m.box('pale', 5.6, 0.2, 1.6, (x0 + x1) / 2, 2.86, 8.6, 'b'); for (let i = 0; i < 5; i++) m.box(0xa9aca8, 0.7, 0.4, 0.9, x0 + 1.2 + i * 1.6, 2.86, 5.2, 'b'); }
    const p = ring(px - 2.25, 1.6, px + 2.25, 11.9); m.faces(p, 0, (i) => (i === 0 ? { m: st, n: 1, floors: [fl(3.2, { w: 0.46, y: 0.02, t: 0.86, arch: 1, pic: 'grid', deep: 0.4, frame: 0.1 })] } : { m: st, bay: 1.7, floors: [fl(1.9, 'arch', { w: 0.46, pic: 'grid' }), fl(1.3, 'small', { w: 0.3 })] })); m.entablature(st, p, 3.2, 0.5, 0.3); const q = ring(px - 2.1, 1.75, px + 2.1, 11.75); m.walls(st, q, 3.7, 4.3); m.band(st, q, 4.2, 0.12, 0.08); m.cap(flat, q, 4.32); m.box(st, 3, 0.26, 8.6, px, 4.32, 6.75, 'b', flat); for (const a of [-1.62, 1.62]) m.at(px, 11.9, 0, () => m.column(st, a, 0.12, 0.26, 3.02, 0.2, 'ionic'));
  }
  // the middle: three arches fifty feet high, six columns standing clear of the piers, each with its own length of cornice and a plinth on it
  const c = ring(cx - 5.8, 6, cx + 5.8, F - 0.5); m.faces(c, 0, (i) => (i === 0 ? { m: st, n: 1, floors: [{ h: 0.01 }] } : i === 2 ? null : { m: st, n: 1, floors: [{ h: T + 0.55 }] })); m.at(cx, F - 0.5, 0, () => { m.storey(st, -5.8, 5.8, 0, T, [-3.1, 0, 3.1].map((x) => ({ x, w: 2.0, y: 0.02, t: 3.02, arch: 1, pic: 'grid', deep: 0.7, frame: 0.12 }))); });
  m.entablature(st, c, T, 0.55, 0.3); const at = ring(cx - 5.6, 6, cx + 5.6, F - 0.7); m.walls(st, at, T + 0.55, 5.3); m.band(st, at, 5.14, 0.18, 0.12); m.cap(flat, at, 5.32); for (const s of [-1, 1]) { m.box(st, 1.7, 0.5, 3.2, cx + s * 4.65, 5.32, F - 2.3, 'b', flat); m.box(st, 1.2, 0.2, 2.6, cx + s * 4.65, 5.82, F - 2.3, 'b', flat); }
  for (const x of [-5.15, -4.4, -1.55, 1.55, 4.4, 5.15]) { m.at(cx + x, F, 0, () => { m.box(st, 0.72, 0.5, 0.62, 0, 0, 0, 'b'); m.column(st, 0, 0.5, 0.02, h - 0.2, 0.225, 'ionic'); m.box(st, 0.66, 0.5, 0.66, 0, T, 0); m.box(st, 0.78, 0.08, 0.78, 0, T + 0.5, 0); if (Math.abs(x) < 5) m.box(st, 0.5, 0.42, 0.42, 0, T + 0.58, 0, 'b'); }); }
  m.text('union', 0.3, cx, 4.45, F - 0.68, 3); m.steps(st, 11, 0.16, 0.5, 3, cx, F + 0.35); m.at(cx, F - 0.5, 0, () => { for (const x of [-3.1, 0, 3.1]) for (const d of [-0.55, 0, 0.55]) m.pic('door', [x + d - 0.2, -0.66], [x + d + 0.2, -0.66], 0.02, 0.62); });
  // the Main Hall's vault, its half-round windows to east and west; the concourse
  const H = ring(cx - 7, -0.9, cx + 7.4, 8.7); m.walls(st, H, 0, 3.8); m.band(st, H, 3.6, 0.2, 0.14); m.cap(flat, H, 3.8); barrel(m, cx - 6.6, cx + 7, 3.9, 4.3, 3.8, 3.4, { win: 'grid', ribs: 7, roof: 'lead' });
  const K = ring(-17.6, -9.2, 19.4, -0.8); m.faces(K, 0, { m: st, bay: 1.7, floors: [fl(1.8, 'arch', { w: 0.5, pic: 'grid' }), fl(0.8, 'small')] }); m.band(st, K, 2.48, 0.16, 0.12); m.cap(flat, K, 2.6); barrel(m, -17.4, 19.2, -5, 3.9, 2.6, 1.85, { win: 'grid', sky: [6, 7], roof: 'lead' });
  const Z = ring(-17.6, -12.7, 19.2, -9.2); m.faces(Z, 0, { m: st, bay: 1.8, floors: [fl(2.2, 'shop', { w: 0.6 })] }); m.cap(flat, Z, 2.2); m.box('pale', 30, 0.3, 1.4, 0.8, 2.2, -10.9, 'b');
  for (const x of [-5, 0, 5]) m.at(cx + x, 15.0, 0, () => { m.cyl(st, 0.3, 0.24, 0.5, 8, 0, 0, 0); m.flag(0, 0.5, 0, 5.4); });
}

/** The old City Post Office, now the Postal Museum: white granite, an Ionic colonnade along Massachusetts Avenue between two pavilions, green copper round a flat roof. */
function postal(m) {
  const st = 'white', p0 = [-12.8, 8.6], p1 = [1.8, 16.1], O = turn([[12.7, -15.8], [-12.7, -15.8], p0, p1, [4.6, 14]]), B = 0.95, h = 2.7, T = B + h;
  palace(m, [O], { m: st, bay: 1.25, plinth: 0.3, floors: [fl(B, 'small', { w: 0.42, pic: 'sashDark' }), fl(1.5, 'arch', { w: 0.44, pic: 'grid' }), fl(1.2, 'framed', { w: 0.34 })], lines: [B - 0.09], pier: { y: B, t: T, w: 0.19, d: 0.09 }, ent: 0.5, ek: 0.28, attic: { h: 0.6, in: 0.12 }, rail: 0.22, roof: { m: 'copper', inset: 1.5, rise: 0.8, flat: 0xdfe0dc } });
  along(m, p0, p1, (L) => { base(m, st, 10.6, B, 1.0, 11, 'small', { w: 0.42, pic: 'sashDark' }); m.at(0, 0, 0, () => portico(m, { m: st, w: 10.6, d: 1.0, n: 14, y: 0, h, r: 0.16, order: 'ionic', ent: 0.5, side: 0 }), B); for (const s of [-1, 1]) m.at(s * (L / 2 - 1.25), 0, 0, () => { m.box(st, 2.3, T + 0.5, 1.3, 0, 0, 0.65, 'n'); m.arch('grid', 1.0, 1.9, 0, 1.0, 1.31); m.pic('bronzeDoor', [-0.3, 1.32], [0.3, 1.32], 0, 0.9); m.box(st, 2.5, 0.14, 1.5, 0, T + 0.5, 0.72); m.box(st, 2.1, 0.5, 1.2, 0, T + 0.64, 0.6, 'b'); }); m.text('postal', 0.22, 0, T + 0.16, 1.1, 6); });
  m.box('pale', 6.6, 0.4, 3.2, -1.3, T + 1.9, -1, 'b', 0x7f9296); m.box(0xd4d5d0, 4.6, 0.9, 3, -3.2, T + 1.9, -9.6, 'b'); m.flag(-4, T + 1.1, 11.6, 2.4);
}

/** The Government Printing Office on North Capitol Street: red brick of 1903, arches four storeys high, terracotta cornice. */
function printing(m) {
  const st = 'brick', tr = 'buff', O = turn([[-14.6, 11.7], [14.5, 11.7], [14.5, -11.8], [-9.1, -11.8], [-9.1, 0.4], [-14.6, 0.4]]), F = [fl(1.1, 'arch', { w: 0.6, pic: 'storefront', trim: tr }, { m: tr }), ...Array.from({ length: 4 }, () => fl(0.95, 'tall', { w: 0.54, y: 0.02, t: 0.93, pic: 'steel', deep: 0.16 })), fl(1.0, { w: 0.54, y: 0, t: 0.72, arch: 1, pic: 'steel', deep: 0.16, frame: 0.06, trim: tr }), fl(0.9, 'arch', { w: 0.5, y: 0.14, t: 0.8, pic: 'sashDark' }), fl(0.7, 'small', { w: 0.42 })], H = F.reduce((s, f) => s + f.h, 0);
  palace(m, [O, court(-4.6, -7, 9.8, 6)], { m: st, bay: 1.35, plinth: 0.35, floors: F, lines: [1.02, 5.8, 6.7], pier: { y: 1.1, t: 5.8, w: 0.26, d: 0.12, cap: false }, ent: 0.5, ek: 0.34, flat: 0x8d8a84 }); m.railRing(tr, grow(O, -0.05), H + 0.5, 0.26, 1.3);
  for (const [x, z] of [[13, 10.2], [-13, 10.2], [13, -10.3]]) { m.box(st, 2.8, 1.1, 2.8, x, H + 0.5, z, 'b'); m.hip('slate', 2.8, 2.8, H + 1.6, 0.9, x, z, 0.15); } m.box(st, 3, 1.2, 4, -7, H + 0.5, 3, 'b'); m.at(14.5, 0, E, () => { m.box(tr, 2.8, 1.5, 0.3, 0, 0, 0.15, 'n'); m.arch('door', 1.1, 1.3, 0, 0, 0.32); }); m.flag(14, H + 0.5, 0, 2.2);
}

export const FEDERAL = [
  { id: 'commerce_hchb', of: 'b32', make: commerce, phone: 1 }, { id: 'epa_federal_triangle', of: 'b21', make: epa, phone: 1 }, { id: 'reagan_building', of: 'b12', make: reagan, phone: 1 }, { id: 'irs_building', of: 'b31', make: irs, phone: 1 }, { id: 'doj_rfk', of: 'b30', make: justice, phone: 1 }, { id: 'federal_trade_commission', of: 'b525', make: trade, phone: 1 },
  { id: 'wilson_building', of: 'b620', make: wilson, phone: 1 }, { id: 'union_station', of: 'b22', rot: -0.272, make: unionStation, phone: 1 }, { id: 'postal_museum', of: 'b582', make: postal, phone: 1 }, { id: 'printing_office', of: 'b395', make: printing, phone: 1 },
];
