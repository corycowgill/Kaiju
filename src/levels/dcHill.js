// Capitol Hill: the Capitol, the Supreme Court, the Library's three buildings, the offices of the House and the Senate, the Folger, Union
// Station and the post office beside it. Each is built about its middle, +x east and +z south, from the survey's outline (r, a ring) and
// the heights in life (.2 u a metre). dcBuildings.js puts them on the map.
import { figure } from './dcStatues.js';
import { portico, base, palace, dome, tower, office, fl, rect, tidy, turn, flags } from './dcOrders.js';

const PI = Math.PI, N = PI, E = PI / 2, W = -PI / 2; // (a face's turn: a portico is made facing +z, south)

/** The United States Capitol. The ground here is level: the terrace stands on it round three sides, the east front's stairs come down to it. */
function capitol(m) {
  const st = 'marble', G = 1.5, O = 2.1, T = G + O, ent = 0.56, Y = T + ent, cu = 'copper';
  const wing = (z0, z1) => rect(-9.3, z0, 6, z1), S = wing(13.4, 22.1), Nn = wing(-22.1, -13.4);
  const C = [[-3.6, 13.6], [2.6, 13.6], [2.6, 10.6], [3.9, 10.6], [3.9, -10.6], [2.6, -10.6], [2.6, -13.6], [-3.6, -13.6], [-3.6, -10.6], [-5.7, -10.6], [-5.7, -5.2], [-10.1, -5.2], [-10.1, 5.4], [-5.7, 5.4], [-5.7, 10.6], [-3.6, 10.6]];
  const floors = [fl(G, 'small', { w: 0.34, y: 0.3, t: 0.8, sill: 1, arch: 0 }), fl(1.28, 'framed', { w: 0.36, sill: 0 }), fl(O - 1.28, 'small', { w: 0.34, y: 0.16, t: 0.72 })];
  for (const r of [S, Nn, C]) { palace(m, [r], { m: st, bay: 1.14, floors, railEvery: 1.6, pier: { y: G, t: T, w: 0.17, d: 0.08 }, lines: [G - 0.1], ent, ek: 0.24, rail: 0.27 }); if (!m.far) for (const y of [0.32, 0.6, 0.88, 1.14]) m.band(0xb9b6ae, [r], y, 0.025, 0.012); }
  // roofs: low hips in pale green copper on the wings, saucer domes over the two old chambers
  for (const z of [17.75, -17.75]) { m.box(st, 13.4, 0.35, 7, -1.65, Y, z, 'b'); m.hip(cu, 13.4, 7, Y + 0.35, 0.6, -1.65, z, 0.12); m.box('pale', 5, 0.12, 1.6, -1.65, Y + 0.94, z, 'b', 0xb9c6c4); }
  for (const z of [7.7, -7.8]) { m.box(st, 4.6, 0.3, 4.6, -2, Y, z, 'b'); m.lathe(cu, [[2.15, Y + 0.3], [2.05, Y + 0.45], [1.5, Y + 0.85], [0.75, Y + 1.08], [0.55, Y + 1.1]], m.far ? 10 : 24, -2, z, { lay: true }); m.cyl(st, 0.55, 0.55, 0.35, m.far ? 6 : 12, -2, Y + 1.08, z); m.lathe(cu, [[0.6, Y + 1.43], [0.001, Y + 1.68]], m.far ? 6 : 12, -2, z, { lay: true }); }
  // the loggias of the wings: a colonnade on three sides of each, and the east porticoes with their pediments and stairs
  const col = (w, n, d) => portico(m, { m: st, w, d, n, y: 0, h: O, r: 0.115, order: 'corinthian', ent, side: 0 });
  for (const [z, s] of [[17.75, 1], [-17.75, -1]]) {
    m.at(-9.3, z, W, () => { base(m, st, 7, G, 0.72, 9, 'arch', { w: 0.46, pic: 'sashDark' }); m.at(0, 0, 0, () => col(7, 10, 0.72), G); });
    m.at(-1.9, s * 22.1, s > 0 ? 0 : N, () => { base(m, st, 7.4, G, 0.72, 9, 'arch', { w: 0.46, pic: 'sashDark' }); m.at(0, 0, 0, () => col(7.4, 10, 0.72), G); });
    m.at(6, z, E, () => { base(m, st, 7.6, G, 0.85, 9, 'arch', { w: 0.46, pic: 'sashDark' }); m.at(0, 0, 0, () => col(7.6, 11, 0.85), G); m.at(0, 0.8, 0, () => { portico(m, { m: st, w: 5, d: 1.55, n: 8, y: G, h: O, r: 0.115, order: 'corinthian', ent, ped: 0.78, back: 0.9, side: 1, roof: cu, field: 'white', steps: { w: 4.6, run: 2.3, n: 14, cheek: 0.32 } }); m.box(st, 5.6, G * 0.5, 1.2, 0, 0, 1.9, 'n'); }); });
  }
  // the east front's middle: eight columns under the pediment, eight more each side in two ranks, the great stair
  m.at(3.9, 0, E, () => { base(m, st, 10.6, G, 1.0, 12, 'arch', { w: 0.46, pic: 'sashDark' }); for (const s of [-1, 1]) m.at(s * 3.85, 0, 0, () => col(3, 5, 1), G); portico(m, { m: st, w: 4.9, d: 2.5, n: 8, y: G, h: O, r: 0.125, order: 'corinthian', ent, ped: 0.86, back: 1.2, rows: 2, thin: 1, roof: cu, field: 'white', steps: { w: 4.4, run: 2.5, n: 16, cheek: 0.42 } }); for (let i = 0; i < 3; i++) m.arch('bronzeDoor', 0.5, 1.15, (i - 1) * 1.1, G, 0.02); });
  // the west front's middle: its colonnade, and the flag over it
  m.at(-10.1, 0.1, W, () => { base(m, st, 7.6, G, 0.72, 9, 'arch', { w: 0.46, pic: 'sashDark' }); m.at(0, 0, 0, () => col(7.6, 10, 0.72), G); for (const s of [-1, 1]) m.box(st, 1.3, Y, 0.45, s * 4.55, 0, 0.22, 'n'); });
  m.box(st, 6.2, 0.55, 10.2, -7, Y, 0.1, 'b'); m.hip(cu, 6, 10, Y + 0.55, 0.45, -7, 0.1);
  flags(m, [[-9.4, 0.1], [3.1, 0]], Y, 2.6); flags(m, [[-1.6, 17.75], [-1.6, -17.75]], Y + 1, 2.3);
  // ---- the dome: a skirt, thirty-six columns, the upper drum with its tall windows, the attic of consoles, the ribbed shell, the tholos
  const X = -2.1, Z = 0.1, sg = m.far ? 18 : 40, w = 'white', L = (p, s = sg, mm = w, o = {}) => m.lathe(mm, p, s, X, Z, o);
  L([[4.3, 4.2], [4.3, 4.95], [4.42, 4.95], [4.42, 5.05], [4.1, 5.12], [4.02, 5.45], [4.1, 5.5], [4.1, 5.62], [2.9, 5.62]]);
  L([[3.05, 5.6], [3.05, 7.4]]); const n = m.far ? 18 : 36;
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 2 * PI, c = Math.cos(a), s = -Math.sin(a); m.column('marble', X + c * 3.66, 5.62, Z + s * 3.66, 1.66, 0.098, 'corinthian'); if (i % (m.far ? 1 : 1) === 0) m.at(X + c * 3.05, Z + s * 3.05, a + PI / 2 + PI / n, () => m.arch('tall', 0.3, 1.15, 0, 5.8, 0.03, 5)); }
  L([[3.78, 7.28], [3.78, 7.5], [3.92, 7.56], [3.92, 7.68], [3.5, 7.7]]); L([[3.05, 7.29], [3.78, 7.281]], sg);
  if (!m.far) for (let i = 0; i < 72; i++) { const a = i / 72 * 2 * PI; m.at(X, Z, a, () => m.box(w, 0.04, 0.17, 0.1, 3.78, 7.68, 0, 'tb')); } L([[3.84, m.far ? 7.68 : 7.85], [3.84, 7.91], [3.72, 7.91], [3.72, m.far ? 7.68 : 7.85]]);
  L([[3.24, 7.68], [3.24, 9.62], [3.36, 9.66], [3.42, 9.8], [3.42, 9.9], [3.02, 9.9], [3.02, 10.32], [3.12, 10.36], [3.12, 10.46], [2.78, 10.5], [2.72, 10.72]]);
  for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; m.at(X, Z, a + PI / 2, () => { m.arch('tall', 0.27, 1.22, 0, 8.06, 3.26, 5); if (!m.far) { m.box(w, 0.09, 1.7, 0.08, PI * 3.24 / n, 7.9, 3.26, 'nb'); m.box(w, 0.11, 0.42, 0.2, PI * 3.0 / n, 9.92, 3.06, 'nb'); m.pic('sash2', [-0.1, 3.03], [0.1, 3.03], 10.0, 10.24); } }); }
  const sh = []; const k = m.far ? 6 : 12; for (let i = 0; i <= k; i++) { const a = PI / 2 * i / k * 0.86; sh.push([2.7 * Math.cos(a), 10.72 + 2.58 * Math.sin(a)]); } L(sh);
  if (!m.far) for (let i = 0; i < 36; i++) { const a = (i + 0.5) / 36 * 2 * PI; m.at(X, Z, a, () => { for (let j = 0; j < k; j++) { const [r0, y0] = sh[j], [r1, y1] = sh[j + 1], q = 0.055 * (1 - j / k * 0.62); m.quad(w, [r0 + 0.045, y0 + 0.02, q], [r0 + 0.045, y0 + 0.02, -q], [r1 + 0.04, y1 + 0.03, -q], [r1 + 0.04, y1 + 0.03, q]); if (j < 6) for (const s of [1, -1]) m.quad(w, ...(s > 0 ? [[r0 - 0.03, y0, q], [r0 + 0.045, y0 + 0.02, q], [r1 + 0.04, y1 + 0.03, q], [r1 - 0.03, y1, q]] : [[r0 + 0.045, y0 + 0.02, -q], [r0 - 0.03, y0, -q], [r1 - 0.03, y1, -q], [r1 + 0.04, y1 + 0.03, -q]])); } }); if (i % 3 === 0) for (const j of [2, 5, 7]) { const [r0, y0] = sh[j]; m.at(X, Z, a + PI / 36 + PI / 2, () => m.arch('sash2', 0.14, 0.24, 0, y0 + 0.02, r0 + 0.03, 5)); } }
  const [rt, yt] = sh[k]; L([[rt + 0.1, yt - 0.06], [1.02, yt + 0.02], [1.02, yt + 0.16], [0.9, yt + 0.16], [0.9, yt + 0.42], [1.0, yt + 0.44], [1.0, yt + 0.5], [0.56, yt + 0.5], [0.5, yt + 1.5]], m.far ? 8 : 20);
  if (!m.far) for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; m.column(w, X + Math.cos(a) * 0.72, yt + 0.5, Z - Math.sin(a) * 0.72, 0.92, 0.055, 'plain'); m.at(X, Z, a + PI / 12 + PI / 2, () => m.arch('tall', 0.16, 0.7, 0, yt + 0.6, 0.545, 4)); }
  L([[0.8, yt + 1.4], [0.84, yt + 1.56], [0.6, yt + 1.6], [0.6, yt + 1.86], [0.52, yt + 1.92], [0.36, yt + 2.26], [0.2, yt + 2.36], [0.2, yt + 2.5]], m.far ? 8 : 20); L([[0.16, yt + 2.5], [0.24, yt + 2.62], [0.16, yt + 2.76], [0.001, yt + 2.8]], m.far ? 6 : 12, 0x3f4a47); figure(m, 'freedom', 'bronze', 0.64, X, yt + 2.78, Z, E); // (Freedom on her globe, looking east)
  // ---- the terrace: arcaded wall, balustrade, planted beds; the two west stairs and their landing
  const t = 0.98, TR = [[-13.8, 26], [5.6, 26], [5.6, 22.9], [-9.3, 22.9], [-9.3, -22.9], [5.6, -22.9], [5.6, -26], [-13.8, -26], [-13.8, -12], [-15.9, -12], [-15.9, 12], [-13.8, 12]];
  m.faces([TR], 0, (i, a, b, len) => ({ m: st, bay: 1.25, least: 2, floors: [fl(t, 'small', { w: 0.3, y: 0.3, t: 0.74 })] })); m.band(st, [TR], t - 0.1, 0.12, 0.08); m.cap(0xcfcbc0, [TR], t);
  TR.forEach((p, i) => { const q = TR[(i + 1) % TR.length]; if (![1, 2, 3, 4, 5, 9].includes(i)) m.rail(st, p, q, t + 0.02, 0.26, 1.4); });
  for (const z of [-19, 19]) m.box(0x55703c, 1.1, 0.14, 5.5, -11.9, t, z, 'b').box(st, 1.3, 0.09, 5.8, -11.9, t, z, 'b');
  for (const s of [-1, 1]) { m.rail(st, [-15.9, s * 12], [-15.9, s * 7.4], t + 0.02, 0.24, 1.2); m.at(-15.9, s * 6, W, () => { m.steps(st, 2.6, t, 3.6, 12, 0, 0, 0.3); m.box(st, 0.5, 0.36, 0.5, 1.45, t, 0.2).box(st, 0.5, 0.36, 0.5, -1.45, t, 0.2); }); }
  m.rail(st, [-15.9, -4.6], [-15.9, 4.6], t + 0.02, 0.24, 1.2); m.at(-15.9, 0, W, () => { m.lathe(st, [[2.6, 0], [2.6, 0.5], [2.45, 0.5], [2.45, 0.3]], m.far ? 8 : 20, 0, 1.4, { a0: PI, a1: 2 * PI }); m.disc(0x3f6470, 2.45, m.far ? 8 : 20, 0, 0.3, 1.4); m.cyl(st, 0.5, 0.35, 0.7, 10, 0, 0.3, 1.8); m.cyl(st, 0.9, 0.95, 0.1, 12, 0, 1, 1.8); });
}

/** The Supreme Court: a Corinthian temple across lower wings round four courts, on its oval plaza. */
function supremeCourt(m) {
  const st = 'marble', y = 1.0, h = 1.92, ent = 0.5;
  const O = rect(-9, -9.3, 9, 9.3), ct = [[-3.4, -5.4], [5.3, -5.4], [-3.4, 5.4], [5.3, 5.4]].map(([x, z]) => [...rect(x - 1.7, z - 1.75, x + 1.7, z + 1.75)].reverse());
  palace(m, [O, ...ct], { m: st, bay: 1.05, floors: [fl(1.0, 'small', { y: 0.36, t: 0.8 }), fl(1.55, 'framed'), fl(0.75, 'small')], pier: { y: 1, t: 3.3, w: 0.15, d: 0.06 }, lines: [0.9], ent: 0.36, rail: 0.2, roof: { m: 'lead', inset: 0.85, rise: 0.35, flat: 0xd6d4cc } });
  m.box(st, 22.6, 4.34, 6.1, 0, 0, 0, 'b');
  m.at(0, 0, E, () => m.gable('white', 6.3, 1.1, 23.2, 0, 4.34, 0, st, 0.1));
  m.at(-9.6, 0, W, () => { // west front: eight across and a second rank, the pediment, the bronze doors
    portico(m, { m: st, w: 6.6, d: 2.4, n: 8, y, h: 2.7, r: 0.155, order: 'corinthian', ent, ped: 1.08, back: 1.5, rows: 2, roof: 'white', field: 'marble', steps: { w: 5.4, run: 2.6, n: 14, cheek: 0.55 } });
    m.text('justice', 0.19, 0, y + 2.7 + 0.19, 2.4 - 0.05); m.pic('bronzeDoor', [-0.42, 0.02], [0.42, 0.02], y, y + 1.55); if (!m.far) for (const s of [-1, 1]) m.box(st, 0.12, 1.75, 0.14, s * 0.52, y, 0.07).box(st, 0.9, 0.5, 0.9, s * 3.05, y, 3.0).box(st, 1.6, 0.42, 1.6, s * 3.6, 0, 5.2);
  });
  m.at(9.6, 0, E, () => { portico(m, { m: st, w: 6.4, d: 2.3, n: 8, y: 1, h: 2.7, r: 0.15, order: 'doric', ent, ped: 1.05, back: 1.4, roof: 'white', field: 'marble', side: 1, steps: { w: 5, run: 1.4, n: 8, cheek: 0.4 } }); });
  // the plaza: an ellipse of marble a step up, a bench and a basin at each end, two flagstaffs on their bronze feet
  const s = m.far ? 16 : 40, el = (k) => Array.from({ length: s }, (_, i) => { const a = -i / s * 2 * PI; return [-16.1 + Math.cos(a) * 3.2 * k, -Math.sin(-a) * 7.6 * k]; }).reverse(), R = el(1).map((p) => p); m.walls(st, [R], 0, 0.12); m.cap(0xb9b6ac, [R], 0.12);
  // (its paving: squares and rounds of white marble in a field of grey, a border round it)
  if (!m.far) { const C = 0xd9d6cc, D = 0x9c9a92, y = 0.122, g = el(0.93), G = el(0.88); m.cap(D, [g, [...G].reverse()], y); for (let i = -2; i <= 2; i++) for (let j = -6; j <= 6; j++) { const a = -16.1 + i * 1.12, b = j * 1.12; if (((a + 16.1) / 2.7) ** 2 + (b / 6.7) ** 2 > 0.8 || Math.hypot(a + 16.1, Math.abs(b) - 4.7) < 1.4) continue; if ((i + j) % 2) m.quad(C, [a - 0.4, y, b + 0.4], [a + 0.4, y, b + 0.4], [a + 0.4, y, b - 0.4], [a - 0.4, y, b - 0.4]); else { m.quad(D, [a - 0.46, y, b + 0.46], [a + 0.46, y, b + 0.46], [a + 0.46, y, b - 0.46], [a - 0.46, y, b - 0.46]); m.disc(C, 0.38, 14, a, y + 0.002, b); } } }
  for (const z of [-4.7, 4.7]) { m.lathe(st, [[0.95, 0.12], [0.95, 0.3], [0.8, 0.3], [0.8, 0.2]], m.far ? 8 : 20, -16.1, z); m.disc(0x5f97a0, 0.8, m.far ? 8 : 20, -16.1, 0.22, z); m.cyl(0x54482f, 0.32, 0.16, 0.34, 8, -14.4, 0.12, z * 0.72); m.flag(-14.4, 0.4, z * 0.72, 4.2); }
}

/** The Library of Congress, Thomas Jefferson Building: granite, courts in its four corners, the octagon and its lantern in the middle. */
function jeffersonLibrary(m, r) {
  const st = 'granite', cu = 'copper', O = [[-8.1, 13.7], [5.2, 13.7], [5.2, 14.4], [8.7, 14.4], [8.7, 10.5], [8.1, 10.5], [8.1, -10.5], [8.7, -10.5], [8.7, -14.4], [5.2, -14.4], [5.2, -13.7], [-8, -13.7], [-8, -14.4], [-11.6, -14.4], [-11.6, -10.5], [-11.1, -10.5], [-11.1, 10.5], [-11.6, 10.5], [-11.6, 14.4], [-8, 14.4]];
  const ct = [[-8.2, -10.8, -1.6, -4.9], [1.8, -10.8, 4.9, -4.9], [-8.2, 4.9, -1.6, 10.8], [1.8, 4.9, 4.9, 10.8]].map((q) => [...rect(...q)].reverse());
  const floors = [fl(1.35, 'arch', { w: 0.44, y: 0.22, t: 0.86, pic: 'sashDark', frame: 0.05 }), fl(1.7, 'arch', { w: 0.42, y: 0.08, t: 0.8, pic: 'tall', frame: 0.06, sill: 1 }), fl(0.75, 'small', { w: 0.34 })];
  palace(m, [O, ...ct], { m: st, bay: 1.12, plinth: 0.4, floors, lines: [1.3, 3.0], pier: { y: 1.35, t: 3.75, w: 0.18, d: 0.09 }, ent: 0.48, rail: 0.24, roof: { m: cu, inset: 1.25, rise: 0.75, flat: 0x7d9a92 } });
  const Y = 4.28; for (const [x, z] of [[-9.8, -12.4], [-9.8, 12.4], [6.9, -12.4], [6.9, 12.4]]) { m.box(st, 3.3, 0.75, 3.3, x, Y, z, 'b'); m.band(st, [rect(x - 1.65, z - 1.65, x + 1.65, z + 1.65)], Y + 0.65, 0.12, 0.1); m.skirt(cu, [rect(x - 1.65, z - 1.65, x + 1.65, z + 1.65)], Y + 0.77, 0.75, 0.85, null); m.hip(cu, 1.8, 1.8, Y + 1.62, 0.35, x, z); m.cyl(cu, 0.16, 0.05, 0.5, 6, x, Y + 1.9, z); }
  // the pavilion on First Street: three doors under three great windows between paired columns, a crown of figures' plinths
  m.at(-11.1, 0, W, () => {
    m.box(st, 9.2, 4.75, 2.2, 0, 0, 1.1, 'ns'); m.at(0, 2.2, 0, () => {
      m.storey(st, -4.6, 4.6, 0, 1.35, [-2, 0, 2].map((x) => ({ x, w: 0.85, y: 0.02, t: 1.22, pic: 'bronzeDoor', arch: 1, deep: 0.3, frame: 0.1 }))); m.storey(st, -4.6, 4.6, 1.35, 3.4, [-2, 0, 2].map((x) => ({ x, w: 1.05, y: 1.55, t: 3.2, pic: 'tall', arch: 1, deep: 0.28, frame: 0.1 })));
      for (const x of [-3.2, -2.85, -1.17, -0.83, 0.83, 1.17, 2.85, 3.2]) m.column(st, x, 1.45, 0.26, 1.95, 0.105, 'corinthian'); m.box(st, 7, 0.1, 0.5, 0, 1.35, 0.25, 'n'); m.entablature(st, [[[-3.6, 0], [-3.6, 0.4], [3.6, 0.4], [3.6, 0]]], 3.4, 0.46); m.cap(st, [[[-3.6, 0], [-3.6, 0.4], [3.6, 0.4], [3.6, 0]]], 3.86); m.cap(st, [[[-3.6, 0], [-3.6, 0.4], [3.6, 0.4], [3.6, 0]]], 3.4, true);
      m.storey(st, -4.6, 4.6, 3.86, 4.75, [-3, -2, -1, 0, 1, 2, 3].map((x) => ({ x, w: 0.4, y: 4.05, t: 4.55, pic: 'oval', deep: 0.05 }))); for (const s of [-1, 1]) m.box(st, 1.2, 5.1, 0.35, s * 4.05, 0, 0.15, 'n');
    });
    m.band(st, [rect(-4.6, 0, 4.6, 2.2)], 4.65, 0.14, 0.12); m.skirt('slate', [rect(-4.5, 0.1, 4.5, 2.2).map(([x, z]) => [x, z])], 4.79, 0.7, 0.7, 0x6b6e70); flags(m, [[0, 1]], 5.4, 2.2);
    // the double stair, and the basin of Neptune under it
    for (const s of [-1, 1]) m.at(s * 1.9, 4.2, s * PI / 2, () => m.steps(st, 1.5, 1.05, 2.6, 10, 0, 0, 0.16)); m.box(st, 3.9, 1.05, 2.0, 0, 0, 3.4, 'n'); m.box(st, 9.6, 1.05, 1.3, 0, 0, 2.8, 'n'); m.rail(st, [-4.7, 3.42], [-1.95, 3.42], 1.05, 0.22, 0.9); m.rail(st, [1.95, 3.42], [4.7, 3.42], 1.05, 0.22, 0.9); m.rail(st, [-1.9, 4.4], [1.9, 4.4], 1.05, 0.22, 0.95);
    for (const x of [-1.2, 0, 1.2]) { m.arch(0x2c2a25, 0.78, 0.92, x, 0.05, 4.42); if (!m.far) for (let k = 0; k < 7; k++) { const a = PI * k / 6; m.at(x + Math.cos(a) * 0.43, 4.42, 0, () => m.at(0, 0, 0, () => m.box(st, 0.13, 0.13, 0.1, 0, 0, 0.03, 'n'), 0.51 + Math.sin(a) * 0.43)); } } m.lathe(st, [[2.5, 0], [2.5, 0.26], [2.36, 0.26], [2.36, 0.16]], m.far ? 8 : 20, 0, 4.42, { a0: PI, a1: 2 * PI }); m.disc(0x4c7f86, 2.36, m.far ? 8 : 20, 0, 0.18, 4.42); m.lathe(0x6f6a5e, [[0.52, 0.16], [0.44, 0.36], [0.3, 0.42], [0.001, 0.42]], 7, 0, 5.0); figure(m, 'neptune', 'verd', 0.56, 0, 0.34, 5.0);
  });
  m.at(8.1, 0, E, () => { m.box(st, 9, 4.3, 2, 0, 0, 1, 'n'); m.box('white', 4.6, 3.6, 3.2, 0, 0, 3.4, 'n'); m.at(0, 5, 0, () => m.storey('white', -2.3, 2.3, 0, 3.6, [-1.4, 0, 1.4].map((x) => ({ x, w: 0.6, y: 0.4, t: 2.6, pic: 'tall', deep: 0.1 })))); });
  // the arms to the octagon, the octagon, its eight great half-round windows, the collar and the lantern with the torch
  m.box(st, 3.4, 4.6, 9, -5.4, 0, 0, 'b'); m.gable(cu, 9, 1.0, 3.4, -5.4, 4.6, 0, null, 0); m.box(st, 9.2, 4.6, 2.8, 0.6, 0, -8.2, 'b').box(st, 2.6, 4.6, 21, 0, 0, 0, 'b'); m.at(0, 0, 0, () => m.gable(cu, 2.8, 0.7, 21, 0, 4.6, 0, st, 0.05)); m.at(4.4, 0, E, () => m.gable(cu, 6, 0.9, 7.4, 0, 4.5, 0, null, 0)); m.box(st, 7.4, 4.5, 6, 4.4, 0, 0, 'b');
  const o8 = { a0: PI / 8, a1: 2 * PI + PI / 8 }; m.lathe(st, [[4.9, 0], [4.9, 5.5]], 8, 0.4, 0, o8); m.lathe(st, [[4.95, 5.4], [5.1, 5.5], [5.1, 5.65], [4.4, 5.65], [4.4, 7.0], [4.5, 7.05], [4.62, 7.2], [4.62, 7.32], [4.2, 7.34]], 8, 0.4, 0, o8);
  for (let i = 0; i < 8; i++) m.at(0.4, 0, i * PI / 4, () => { m.arch('tall', 2.0, 1.15, 0, 5.75, 4.4 * Math.cos(PI / 8) + 0.02, m.far ? 5 : 12); if (!m.far) for (const x of [-0.5, 0, 0.5]) m.box(st, 0.08, 1.1, 0.06, x, 5.75, 4.4 * Math.cos(PI / 8) + 0.02, 'nb'); });
  m.lathe(cu, [[4.3, 7.32], [3.9, 7.9], [3.2, 8.5], [2.3, 9.0], [1.5, 9.28]], m.far ? 16 : 32, 0.4, 0, { lay: true }); if (!m.far) for (let i = 0; i < 32; i++) m.at(0.4, 0, i * PI / 16, () => { const p = [[4.3, 7.32], [3.9, 7.9], [3.2, 8.5], [2.3, 9.0], [1.5, 9.28]]; for (let j = 0; j < 4; j++) m.quad(0x86a596, [p[j][0] + 0.03, p[j][1] + 0.04, 0.03], [p[j][0] + 0.03, p[j][1] + 0.04, -0.03], [p[j + 1][0] + 0.03, p[j + 1][1] + 0.04, -0.03], [p[j + 1][0] + 0.03, p[j + 1][1] + 0.04, 0.03]); });
  m.lathe(st, [[1.6, 9.2], [1.6, 9.45], [1.15, 9.45], [1.15, 10.5], [1.35, 10.55], [1.35, 10.68]], m.far ? 8 : 16, 0.4, 0); for (let i = 0; i < 8; i++) m.at(0.4, 0, i * PI / 4 + PI / 8, () => { m.arch('tall', 0.42, 0.85, 0, 9.52, 1.13, 4); if (!m.far) m.column(st, 0.42, 9.45, 1.24, 1.05, 0.06, 'plain'); }); m.lathe(cu, [[1.3, 10.66], [1.1, 11.0], [0.6, 11.25], [0.18, 11.35], [0.12, 11.5]], m.far ? 8 : 16, 0.4, 0, { lay: true }); m.lathe(0xc9a03c, [[0.08, 11.5], [0.2, 11.62], [0.12, 11.82], [0.001, 12.05]], 8, 0.4, 0);
}
/** The Adams Building: a white marble block of 1939, its top storeys stepped back; the bronze doors on Second Street. */
function adams(m, r) {
  const st = 'marble', R = rect(-6, -12.3, 6, 12.3); palace(m, [R], { m: st, bay: 0.82, plinth: 0.35, floors: [fl(0.95, 'small', { w: 0.42, y: 0.3, t: 0.86, pic: 'office' }), fl(3.3, 'tall', { w: 0.44, y: 0.03, t: 0.97, pic: 'grid', deep: 0.12 })], ent: 0.4, ek: 0.1 });
  palace(m, [rect(-4.6, -10.4, 4.6, 10.4)], { m: st, bay: 0.82, y0: 4.65, floors: [fl(0.85, 'small')], ent: 0.2, ek: 0.07 }); m.hip('copper', 9.2, 20.8, 5.7, 0.35, 0, 0); m.box(st, 4.6, 1.0, 11, 0, 5.7, 0, 'b'); m.band(st, [rect(-2.3, -5.5, 2.3, 5.5)], 6.6, 0.1, 0.06); m.hip('copper', 4.6, 11, 6.7, 0.35, 0, 0);
  for (const [x, ry] of [[-6, W], [6, E]]) m.at(x, 0, ry, () => { m.box(st, 5.4, 4.4, 0.45, 0, 0, 0.225, 'ns'); m.at(0, 0.45, 0, () => { m.storey(st, -2.7, 2.7, 0, 1.55, [-1.4, 0, 1.4].map((q) => ({ x: q, w: 0.62, y: 0.02, t: 1.32, pic: 'aluDoor', deep: 0.2, frame: 0.07 }))); m.storey(st, -2.7, 2.7, 1.55, 4.4, [-1.8, -0.9, 0, 0.9, 1.8].map((q) => ({ x: q, w: 0.42, y: 1.8, t: 4.1, pic: 'grid', deep: 0.16 }))); m.steps(st, 4.6, 0.3, 0.7, 4, 0, 0); }); });
  flags(m, [[-3.6, 0]], 5.7, 2.2);
}
/** The Madison Building: 1980, a slab of white marble nine storeys high behind a colonnade of square piers. */
function madison(m) {
  const st = 'marble', R = rect(-15, -12.2, 15, 12.2); m.faces([R], 0, (i, a, b, L) => ({ m: st, bay: 1.9, floors: [{ h: 0.25 }, { h: 1.15, glass: 'dark' }, { h: 0.5 }, fl(0.62, { w: 0.94, y: 0.3, t: 0.8, pic: 'office', deep: 0.1 }), { h: 0.55 }, fl(0.62, { w: 0.94, y: 0.3, t: 0.8, pic: 'office', deep: 0.1 }), { h: 1.5 }] }));
  m.band(st, [R], 4.9, 0.28, 0.55); m.cap(0xb8b6ae, [R], 5.19); palace(m, [rect(-13.4, -10.6, 13.4, 10.6)], { m: st, bay: 1.6, y0: 5.19, floors: [{ h: 0.5, glass: 'dark' }, { h: 0.55 }] }); m.box(0x9b9c98, 8, 0.7, 5, -4, 6.2, 0, 'b').box(0x9b9c98, 5, 0.6, 4, 7, 6.2, 1, 'b'); if (!m.far) { m.pic('vent', [-7.5, 2.51], [-5, 2.51], 6.35, 6.8); m.pic('vent', [-3, 2.51], [-0.5, 2.51], 6.35, 6.8); for (const x of [-6, -4, -2]) m.cyl(0x7d807e, 0.5, 0.5, 0.25, 12, x, 6.9, -0.6); }
  m.at(0, -12.2, N, () => { m.row(st, [-14.2, 0.5], [14.2, 0.5], 16, 0.15, 4.75, 0.24, 'square'); m.box(st, 30, 0.15, 1.8, 0, 0, 0.9, 'n'); m.steps(st, 12, 0.15, 0.5, 3, 0, 1.8); for (const x of [-1.4, 0, 1.4]) m.pic('bronzeDoor', [x - 0.5, 0.03], [x + 0.5, 0.03], 0.25, 1.4); m.box(0x7a6a48, 4.2, 1.6, 0.12, 0, 1.9, 0.12, 'n'); });
  m.at(0, 12.2, 0, () => m.row(st, [-14.2, 0.42], [14.2, 0.42], 16, 0, 4.9, 0.22, 'square')); for (const s of [-1, 1]) m.at(s * 15, 0, s * E, () => m.row(st, [-11.4, 0.42], [11.4, 0.42], 13, 0, 4.9, 0.22, 'square')); flags(m, [[-13, 14], [13, 14]].map(([x, z]) => [x, -z]), 0, 3.4);
}

/** The offices of the House and the Senate: rusticated ground storey, giant order over it, courts within. */
function congressOffice(m, r, o) {
  const st = o.m || 'marble', O = tidy(r, 1.2), ct = (o.courts || []).map((q) => turn(typeof q[0] === 'number' ? rect(...q) : q, true)), F = o.floors || [fl(0.62, 'small', { y: 0.3, t: 0.84 }), fl(0.88, 'arch', { w: 0.4, y: 0.14, t: 0.82, pic: 'sash' }), fl(1.0, 'framed'), fl(0.78, 'small', { t: 0.82 }), fl(0.55, 'small', { y: 0.2, t: 0.72 })];
  const g = F[0].h + F[1].h, t = F.reduce((s, f) => s + f.h, 0); if (!m.far && o.rust !== false) for (let y = 0.2; y < g - 0.1; y += 0.24) m.band(0xc3c0b8, [O], y, 0.022, 0.01);
  const Y = palace(m, [O, ...ct], { m: st, bay: o.bay || 0.92, plinth: 0.2, floors: F, lines: [g - 0.1], pier: { y: g, t, w: 0.15, d: 0.08 }, ent: o.ent || 0.45, rail: o.rail ?? 0.22, roof: { m: o.roof || 'copper', inset: 1.15, rise: 0.5, flat: 0xc9c9c2, over: -0.12 } });
  for (const c of o.cols || []) { const [x, z, ry, w, n, d = 0.62] = c; m.at(x, z, ry, () => { base(m, st, w, g, d, n - 1, 'arch', { w: 0.44, y: 0.2, t: 0.84, pic: 'sash' }); m.at(0, 0, 0, () => portico(m, { m: st, w, d, n, y: 0, h: t - g, r: c[6] || 0.125, order: o.ord || 'doric', ent: o.ent || 0.45, side: 0, ped: c[7] || 0 }), g); }); }
  for (const c of o.doors || []) { const [x, z, ry, w = 3.2, dw = 0.6] = c; m.at(x, z, ry, () => { m.box(st, w, g * 0.82, 0.3, 0, 0, 0.15, 'n'); for (const q of [-1, 0, 1]) m.arch('bronzeDoor', dw, g * 0.62, q * w * 0.29, 0.16, 0.32); m.steps(st, w * 0.92, 0.16, 0.5, 4, 0, 0.3); }); }
  for (const f of o.flag || []) m.flag(f[0], Y - 0.1, f[1], 2.2); return Y;
}
const cannon = (m, r) => { congressOffice(m, r, { courts: [[[-8.6, -9.4], [9.6, -9.4], [9.6, 9.3], [-3.6, 9.3]]], cols: [[0.6, -13.9, N, 21, 18, 0.7], [14.1, 2.2, E, 19.5, 17, 0.6]], doors: [[13.7, -13.3, PI * 0.75, 3, 0.55]], flag: [[13, -12.6]] }); m.at(13.2, -12.9, PI * 0.75, () => dome(m, 0, -0.6, { r: 1.5, y: 4.4, drum: 0.7, m: 'marble', shell: 'copper', rise: 0.7, win: 8 })); };
const russell = (m, r) => { congressOffice(m, r, { courts: [[[-4.2, -9.4], [9, -9.4], [9, 9.4], [-9, 9.4]]], cols: [[0, 14, 0, 21, 18, 0.7], [13.6, 0, E, 11, 10, 0.6]], doors: [[-13, 12.4, -PI * 0.22, 3, 0.55]], flag: [[-12, 11.4]] }); m.at(-12.2, 11.6, -PI * 0.22, () => dome(m, 0, -0.9, { r: 1.5, y: 4.4, drum: 0.7, m: 'marble', shell: 'copper', rise: 0.7, win: 8 })); };
const longworth = (m, r) => congressOffice(m, r, { roof: 'copper', courts: [[-3.8, -7.6, -0.4, 7.4]], cols: [[-3.1, -13.6, N, 5.2, 6, 1.1, 0.14, 0.75]], doors: [[-3.1, -14.7, N, 3.4, 0.62], [-0.4, 13.6, 0, 3.4, 0.62]], ord: 'ionic', flag: [[-3, -12]] });
/** Rayburn: white marble of 1965, an H round two broad courts, plain walls with windows in tall slots, a portico on Independence Avenue. */
function rayburn(m, r) {
  const st = 'marble', O = tidy(r, 1.2), ct = [[-7.5, -5, -1.6, 5], [1.6, -5, 7.5, 5]].map((q) => [...rect(...q)].reverse()); const F = [fl(0.9, 'small', { w: 0.4, y: 0.24, t: 0.82, pic: 'office' }), fl(2.65, 'tall', { w: 0.42, y: 0.04, t: 0.95, pic: 'grid', deep: 0.13 }), fl(0.8, 'small', { w: 0.42, pic: 'office' })];
  const Y = palace(m, [O, ...ct], { m: st, bay: 1.05, plinth: 0.3, floors: F, lines: [0.85], ent: 0.5, roof: { m: 'lead', inset: 0.9, rise: 0.45, flat: 0xd8d7d0 } });
  m.at(0, -11.5, N, () => { portico(m, { m: st, w: 7, d: 2.2, n: 8, y: 0.9, h: 2.7, r: 0.15, order: 'square', ent: 0.5, ped: 0.95, back: 1.4, side: 1, field: 'white', steps: { w: 6, run: 1.9, n: 11, cheek: 0.6 } }); for (const x of [-1.5, 0, 1.5]) m.pic('bronzeDoor', [x - 0.35, 0.03], [x + 0.35, 0.03], 0.9, 2.3); }); m.at(0, 13.7, 0, () => { m.box(st, 9, 4.35, 0.5, 0, 0, 0.25, 'n'); for (let i = 0; i < 7; i++) m.pic('grid', [-3.7 + i * 1.12, 0.52], [-3.0 + i * 1.12, 0.52], 1.1, 4.0); m.pic('garage', [-1.2, 0.525], [1.2, 0.525], 0, 0.95); }); flags(m, [[0, -9.5]], Y - 0.2, 2.4);
}
/** Dirksen: a seven storey block of white marble, its windows in tall slots with bronze between; carved over the doors nothing here but the wreaths. */
function dirksen(m, r) {
  const st = 'marble', O = tidy(r, 1.3), F = [fl(1.05, 'small', { w: 0.42, y: 0.26, t: 0.84, pic: 'office' }), fl(3.05, 'tall', { w: 0.4, y: 0.03, t: 0.96, pic: 'grid', deep: 0.14 }), fl(0.6, 'small', { w: 0.4, y: 0.2, t: 0.76 })], ct = [[...rect(-3.4, -8, 3.2, 8)].reverse()];
  const Y = palace(m, [O, ...ct], { m: st, bay: 0.98, plinth: 0.25, floors: F, lines: [1.0], ent: 0.42, ek: 0.16, roof: { m: 'lead', inset: 0.8, rise: 0.3, flat: 0xd2d1ca } });
  m.at(0, 13.7, 0, () => { m.box(st, 6.4, 4.8, 0.5, 0, 0, 0.25, 'ns'); m.at(0, 0.5, 0, () => { m.storey(st, -3.2, 3.2, 0, 4.8, [-2, -1, 0, 1, 2].map((x) => ({ x, w: 0.5, y: x % 2 ? 1.5 : 1.5, t: 4.2, pic: 'grid', deep: 0.16 }))); m.pediment(st, 6.4, 0.8, 0.6, 0, 4.8, 0.06); for (const x of [-1, 0, 1]) m.pic('bronzeDoor', [x - 0.3, 0.02], [x + 0.3, 0.02], 0.12, 1.25); m.steps(st, 4, 0.12, 0.4, 3, 0, 0); }); });
  m.at(-9.1, 0, W, () => { m.box(st, 5, 4.7, 0.4, 0, 0, 0.2, 'n'); for (let i = 0; i < 5; i++) m.pic(i % 2 ? 'grid' : 'grid', [-2.1 + i * 0.9, 0.42], [-1.6 + i * 0.9, 0.42], 1.5, 4.2); m.pic('bronzeDoor', [-0.5, 0.42], [0.5, 0.42], 0, 1.2); }); flags(m, [[0, 12]], Y - 0.1, 2.2);
}
/** Hart: nine storeys of white marble, every window deep in a square cell of the grid; the hall with the tall glass in its middle. */
function hart(m, r) {
  const st = 'marble', O = [[-8.4, 14], [1, 14], [1, 6.7], [6.6, 6.7], [6.6, 2.2], [8.4, 2.2], [8.4, -2.3], [6.6, -2.3], [6.6, -6.7], [1, -6.7], [1, -14], [-8.4, -14]], F = [{ h: 1.0, glass: 'dark' }]; for (let i = 0; i < 8; i++) F.push(fl(0.7, { w: 0.76, y: 0.16, t: 0.9, pic: 'office', deep: 0.26 }));
  m.faces([O], 0, (i, a, b, L) => ({ m: st, bay: 0.92, edge: 0.1, floors: F })); m.row(st, [-8.2, 14.05], [0.9, 14.05], 10, 0, 1, 0.09, 'square').row(st, [-8.2, -14.05], [0.9, -14.05], 10, 0, 1, 0.09, 'square'); const Y = 6.6; m.walls(st, [O], Y, Y + 0.32); m.cap(0xc2c1ba, [O], Y + 0.2); m.box('white', 5.4, 0.8, 18, -3.6, Y + 0.2, 0, 'b'); m.box('pale', 3.6, 0.35, 8, -3.6, Y + 1, 0, 'b', 0xaec2c4);
  for (const s of [-1, 1]) m.at(-3.7, s * 14, s > 0 ? 0 : N, () => { m.strip('dark', [-1.7, 0.03], [1.7, 0.03], 1.0, 6.5); for (const x of [-1.75, 1.75]) m.box(st, 0.25, 6.6, 0.3, x, 0, 0.1, 'b'); }); m.at(8.4, 0, E, () => { m.strip('dark', [-1.6, 0.03], [1.6, 0.03], 1, 6.4); m.pic('glassDoor', [-0.8, 0.03], [0.8, 0.03], 0, 0.95); m.box(st, 3.4, 0.12, 1, 0, 1, 0.5, 'n'); }); m.at(-8.4, 0, W, () => { m.pic('glassDoor', [-0.8, 0.03], [0.8, 0.03], 0, 0.95); m.box(st, 3.4, 0.12, 0.8, 0, 1, 0.4, 'n'); });
}
/** The Folger Shakespeare Library: 1932, white marble; nine tall windows with grilles of aluminium, a low relief under each. */
function folger(m, r) {
  const st = 'marble', R = rect(-6, -3.5, 6, 3.4); const wall = (L, n, a, b) => m.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => { const h = []; for (let i = 0; i < n; i++) h.push({ x: (i - (n - 1) / 2) * L / (n + 1), w: 0.5, y: 0.95, t: 2.15, pic: 'grille', deep: 0.14 }); m.storey(st, -L / 2, L / 2, 0, 2.6, h); if (!m.far) for (const q of h) m.box('white', 0.62, 0.42, 0.05, q.x, 0.42, 0.025, 'n').box(0xc9c5ba, 0.5, 0.3, 0.05, q.x, 0.48, 0.035, 'n'); });
  wall(12, 9, [6, -3.5], [-6, -3.5]); wall(12, 7, [-6, 3.4], [6, 3.4]); wall(6.9, 1, [-6, -3.5], [-6, 3.4]); wall(6.9, 1, [6, 3.4], [6, -3.5]); m.band(st, [R], 0, 0.3, 0.09); m.band(st, [R], 2.36, 0.1, 0.05); m.band(st, [R], 2.6, 0.12, 0.05); m.cap(0xb8b6ae, [R], 2.6); m.box(st, 9, 0.7, 4, 0, 2.6, 0.1, 'b'); m.cap(0xa8a7a0, [rect(-4.5, -1.9, 4.5, 2.1)], 3.302);
  m.at(0, -3.5, N, () => { for (const s of [-1, 1]) { m.box(st, 1.3, 2.75, 0.22, s * 5.0, 0, 0.11, 'n'); m.pic('aluDoor', [s * 5 - 0.32, 0.23], [s * 5 + 0.32, 0.23], 0.12, 1.35); m.box(st, 1.1, 0.12, 0.5, s * 5, 0, 0.45, 'n'); } m.box(0xcfcabd, 11, 0.06, 1.2, 0, 0, 0.9, 'n'); }); m.at(0, -3.5, N, () => m.text('folger', 0.16, 0, 2.4, 0.055, 6.4)); flags(m, [[-5, -1]], 2.7, 1.8);
}
/** Belmont-Paul: a Federal house of 1800 in dark red brick, dormers in its slates. */
function belmont(m) {
  const R = rect(-1.6, -1.4, 1.6, 1.35), st = 'brick'; palace(m, [R], { m: st, bay: 0.62, floors: [fl(0.3, 'small', { y: 0.4, t: 0.85 }), fl(0.72, 'sash', { frame: 0.02, trim: 'white' }), fl(0.62, 'sash')], }); m.band('white', [R], 1.6, 0.08, 0.06); m.hip('slate', 3.2, 2.75, 1.68, 0.72, 0, 0, 0.08); for (const s of [-1, 1]) { m.box(st, 0.24, 1.2, 0.4, s * 1.25, 1.5, 0, 'b'); }
  m.at(0, 1.35, 0, () => { m.steps('sand', 0.7, 0.3, 0.4, 5, 0, 0.12); m.box('sand', 0.8, 0.3, 0.14, 0, 0, 0.07, 'n'); m.box('white', 0.62, 0.98, 0.08, 0, 0.3, 0.04, 'n'); m.arch('door', 0.4, 0.86, 0, 0.3, 0.09); if (!m.far) for (const x of [-0.85, 0, 0.85]) { m.box('white', 0.3, 0.36, 0.3, x, 1.78, -0.32); m.pic('sash', [x - 0.1, -0.165], [x + 0.1, -0.165], 1.83, 2.08); m.gable('slate', 0.36, 0.14, 0.34, x, 2.14, -0.32, 'white'); } });
}
export const HILL = [
  { id: 'us_capitol', of: 'b2', make: capitol, phone: 1, hp: 1 }, { id: 'supreme_court', of: 'b24', make: supremeCourt, phone: 1 }, { id: 'library_of_congress', of: 'b3', make: jeffersonLibrary, phone: 1 }, { id: 'loc_adams', of: 'b42', make: adams, phone: 1 }, { id: 'loc_madison', of: 'b18', make: madison, phone: 1 },
  { id: 'cannon_house', of: 'b38', make: cannon, phone: 1 }, { id: 'longworth_house', of: 'b43', make: longworth, phone: 1 }, { id: 'rayburn_house', of: 'b28', make: rayburn, phone: 1 }, { id: 'russell_senate', of: 'b39', make: russell, phone: 1 }, { id: 'dirksen_hart', of: 'b40', make: dirksen, phone: 1 },
  { id: 'hart_senate_office_building', name: 'Hart Senate Office Building', of: 'b674', make: hart }, { id: 'folger_shakespeare_library', name: 'Folger Shakespeare Library', of: 'b869', make: folger }, { id: 'belmont_paul', name: "Belmont-Paul Women's Equality National Monument", of: 'b1696', make: belmont, stone: 0x8b4a3b },
];
