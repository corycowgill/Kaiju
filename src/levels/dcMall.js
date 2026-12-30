// The Mall and the President's end of town: the temples of Lincoln and Jefferson, the White House and its west wing, the Treasury, the
// National Archives, the two halves of the National Gallery, Natural History, the Castle, Agriculture, the Holocaust Museum, the Bureau of
// Engraving, the State Department and the Kennedy Center. As in dcHill.js: about the middle of each, +x east, +z south, .2 u a metre.
import { figure } from './dcStatues.js';
import { portico, base, palace, dome, tower, fl, grow, rect, tidy, turn, flags, along } from './dcOrders.js';

const PI = Math.PI, N = PI, E = PI / 2, W = -PI / 2;
const court = (...q) => turn(rect(...q), true);
/** The man in his chair, k to each of its metres: its arms are bundles of rods, a flag is thrown over them (that is of a piece with him: dcStatues.js). */
function seatOfLincoln(m, k) {
  const st = 'sMarble', b = (w, h, d, x, y, z) => m.box(st, w * k, h * k, d * k, x * k, y * k, z * k); if (figure(m, 'lincoln', 'marble', k), !m.far) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = PI * (i / 8 - 0.0); m.cyl(st, 0.02 * k, 0.02 * k, 0.84 * k, 5, (s * 0.52 + Math.cos(a) * 0.082) * k, 0, (0.24 + Math.sin(a) * 0.082) * k); }
  for (const s of [-1, 1]) { b(0.19, 0.86, 0.62, s * 0.52, 0, -0.05); m.cyl(st, 0.085 * k, 0.085 * k, 0.865 * k, 10, s * 0.52 * k, 0, 0.24 * k); } b(0.9, 0.47, 0.62, 0, 0, -0.05); b(1.2, 1.0, 0.1, 0, 0, -0.41);
}
/** The Lincoln Memorial. Thirty-six Doric columns round a cella, the attic with its festoons over them; the terrace it stands on. He sits in the chamber, looking east. */
function lincoln(m) {
  const st = 'marble', T = 0.86, B = 1.46, h = 2.56, Y = B + h; // terrace, floor, columns
  const R = rect(-5.7, -7.85, 5.7, 7.85); m.walls('granite', [R], 0, T); m.band('granite', [R], T - 0.1, 0.12, 0.07); m.cap(0xd6d2c8, [R], T); m.cap(0x587a3a, [grow(R, -0.32)], T + 0.02);
  for (const [k, y0, y1] of [[0.5, T, 1.06], [0.25, 1.06, 1.26], [0, 1.26, B]]) { const q = grow(rect(-3.7, -5.75, 3.7, 5.75), k); m.walls(st, [q], y0, y1); m.cap(st, [q], y1); }
  const cx = 3.42, cz = 5.47; m.row(st, [cx, -cz], [cx, cz], 12, B, h, 0.19, 'doric').row(st, [-cx, -cz], [-cx, cz], 12, B, h, 0.19, 'doric'); for (const s of [-1, 1]) m.row(st, [-cx + 2 * cx / 7, s * cz], [cx - 2 * cx / 7, s * cz], 6, B, h, 0.19, 'doric');
  const O = rect(-3.62, -5.67, 3.62, 5.67); m.entablature(st, [O], Y, 0.82, 0.24); m.cap(st, [O], Y + 0.002, true); m.cap(st, [O], Y + 0.82);
  const A = rect(-2.72, -4.36, 2.72, 4.36), a0 = Y + 0.82; m.walls(st, [A], a0, 6.02); m.band(st, [A], a0, 0.12, 0.09); m.band(st, [A], 5.86, 0.16, 0.09); m.cap(0xd9d7d0, [A], 6.02); m.box('pale', 3.6, 0.12, 7, 0, 6.02, 0, 'b', 0xb8c4c2);
  if (!m.far) A.forEach((a, k) => along(m, a, A[(k + 1) % 4], (L) => { const n = L > 6 ? 12 : 8; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * L - L / 2, p = (j) => [x + (-0.5 + j / 5) * 0.52, 5.62 - Math.sin(j / 5 * PI) * 0.17]; for (let j = 0; j < 5; j++) { const [u, v] = p(j), [u2, v2] = p(j + 1); m.quad(0xc2bcad, [u, v - 0.08, 0.03], [u2, v2 - 0.08, 0.03], [u2, v2, 0.05], [u, v, 0.05]); } } }));
  // the cella: walls with the great opening east, two Ionic screens within, the pedestal at its west end
  const c = rect(-2.4, -4.05, 2.4, 4.05), out = [[2.4, 1.3], [2.4, 4.05], [-2.4, 4.05], [-2.4, -4.05], [2.4, -4.05], [2.4, -1.3]], inn = [[2.2, 1.3], [2.2, 3.85], [-2.2, 3.85], [-2.2, -3.85], [2.2, -3.85], [2.2, -1.3]];
  for (let i = 0; i < 5; i++) { m.wall(st, out[i + 1], out[i], B, Y); m.wall(st, inn[i], inn[i + 1], B, Y); } m.wall(st, out[0], inn[0], B, Y); m.wall(st, inn[5], out[5], B, Y); m.cap(0xb9b2a4, [c], B + 0.004); m.cap(0xcfc8b8, [c], Y - 0.002, true);
  for (const x of [-1.2, 0, 1.2]) for (const z of [-1.55, 1.55]) m.column(st, x, B, z, h, 0.13, 'ionic'); m.box(st, 1.0, 0.62, 1.05, -1.35, B, 0); m.box(st, 1.25, 0.12, 1.3, -1.35, B + 0.62, 0); m.at(-1.47, 0, E, () => seatOfLincoln(m, 0.95), B + 0.74); m.row(st, [2.3, -0.62], [2.3, 0.62], 2, B, h, 0.17, 'doric');
  // the stairs: the short flight from the terrace, the long one between its cheek walls with the two urns' blocks
  m.at(3.7, 0, E, () => m.steps(st, 4.6, B, 1.4, 7, 0, 0.45, 0.3, T)); m.at(5.7, 0, E, () => { m.steps('granite', 4.8, T, 1.8, 9, 0, 0, 0.55); for (const s of [-1, 1]) { m.box('granite', 0.85, 0.55, 0.85, s * 2.7, 0, 2.3); m.cyl(st, 0.2, 0.32, 0.28, 10, s * 2.7, 0.55, 2.3); } });
}

/** The Jefferson Memorial: a ring of Ionic columns, open walls and a shallow dome; the portico toward the Tidal Basin and its stair. He stands under the dome on black granite. */
function jefferson(m) {
  const st = 'marble', sg = m.far ? 20 : 44, B = 0.8, h = 2.5, Y = B + h, Z = 0.6;
  for (const [r, y0, y1] of [[8.2, 0, 0.32], [5.9, 0.32, 0.56], [5.6, 0.56, 0.68], [5.3, 0.68, B]]) { m.lathe(y0 ? st : 'granite', [[r, y0], [r, y1]], sg, 0, Z); m.disc(y0 ? 0xdad6cc : 0x5f8340, r, sg, 0, y1, Z); }
  const n = 26; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 2 * PI, x = Math.cos(a) * 4.42, z = Z - Math.sin(a) * 4.42; if (Math.abs(x) < 2.0 && z < 0) continue; m.column(st, x, B, z, h, 0.16, 'ionic'); }
  m.lathe(st, [[4.62, Y], [4.62, Y + 0.42], [4.8, Y + 0.44], [4.86, Y + 0.6], [4.62, Y + 0.6], [4.62, Y + 0.85], [3.5, Y + 0.85]], sg, 0, Z); m.lathe(st, [[3.0, Y], [4.62, Y - 0.001]], sg, 0, Z);
  // four walls between the openings, inside and out; the drum they carry
  const ga = 0.36; for (let k = 0; k < 4; k++) { const a0 = k * PI / 2 + ga, a1 = (k + 1) * PI / 2 - ga, p = (a, r) => [Math.cos(a) * r, Z - Math.sin(a) * r]; m.lathe(st, [[3.4, B], [3.4, Y]], m.far ? 4 : 8, 0, Z, { a0, a1 }); m.lathe(st, [[3.05, Y], [3.05, B]], m.far ? 4 : 8, 0, Z, { a0, a1 }); m.wall(st, p(a0, 3.05), p(a0, 3.4), B, Y); m.wall(st, p(a1, 3.4), p(a1, 3.05), B, Y); for (const s of [-1, 1]) m.column(st, Math.cos(k * PI / 2 + s * 0.16) * 3.22, B, Z - Math.sin(k * PI / 2 + s * 0.16) * 3.22, h, 0.14, 'ionic'); }
  m.lathe(st, [[3.5, Y + 0.5], [3.5, 5.0], [3.62, 5.02], [3.62, 5.16], [3.4, 5.16]], sg, 0, Z); const sh = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI / 2; sh.push([3.44 * Math.cos(a), 5.16 + 2.05 * Math.sin(a)]); } if (!m.far) for (let i = 0; i < 4; i++) m.lathe(st, [[3.5 - i * 0.12, 5.16 + i * 0.13], [3.5 - i * 0.12, 5.29 + i * 0.13], [3.3 - i * 0.12, 5.29 + i * 0.13]], sg, 0, Z); m.lathe(st, m.far ? sh.filter((_, i) => i % 2 === 0) : sh, sg, 0, Z); m.cyl(st, 0.5, 0.42, 0.08, 16, 0, 7.18, Z);
  m.lathe(0xc9c2b2, [...sh].map(([r, y]) => [r * 0.93, y - 0.16]).reverse().filter((_, i) => i % 2 === 0), m.far ? 10 : 20, 0, Z); m.lathe(st, [[3.05, 5.0], [3.05, Y]], m.far ? 10 : 24, 0, Z); // (within)
  m.cyl(0x2b2b2c, 0.42, 0.42, 0.36, 12, 0, B, Z); m.cyl(0x232324, 0.32, 0.32, 0.1, 12, 0, B + 0.36, Z); figure(m, 'jefferson', 'bronze', 0.75, 0, B + 0.46, Z, N);
  m.at(0, -2.9, N, () => portico(m, { m: st, w: 5.9, d: 2.45, n: 8, y: B, h, r: 0.16, order: 'ionic', ent: 0.6, ped: 0.95, back: 1.4, rows: 2, thin: 1 })); // eight across, two ranks, the pediment
  m.at(0, -5.35, N, () => { m.steps(st, 6.2, B, 1.5, 8, 0, 0, 0.3); m.box('granite', 12.6, 0.3, 1.0, 0, 0, 2, 'n'); m.steps('granite', 7, 0.3, 1.2, 4, 0, 2.5); });
}

/** The White House. The residence with both its porticoes; the ground here is level, so the south front stands on its ground floor and the north door is reached up the drive's slope. */
function whiteHouse(m) {
  const st = 'white', R = rect(-5.2, -3.3, 5.2, 1.9), G = 0.78, F = [fl(G, 'small', { w: 0.34, y: 0.3, t: 0.84 }), fl(1.08, 'ped', { w: 0.34, y: 0.14, t: 0.74 }), fl(0.86, 'framed', { w: 0.34, y: 0.16, t: 0.76 })], T = 2.72;
  m.faces([R], 0, (i) => ({ m: st, n: i % 2 ? 5 : 11, floors: F, pier: { y: G, t: T, w: 0.13, d: 0.06, ends: true } })); m.band(st, [R], G - 0.06, 0.08, 0.05); m.entablature(st, [R], T, 0.4, 0.2); m.cap(0xb9bab6, [R], 3.12); m.railRing(st, grow(R, -0.02), 3.12, 0.25, 0.95);
  m.box(st, 8.8, 0.42, 3.9, 0, 3.12, -0.7, 'b'); m.hip('lead', 8.8, 3.9, 3.54, 0.42, 0, -0.7, 0.1); for (const x of [-2.5, -1.1, 1.1, 2.5]) for (const z of [-2.35, 0.75]) m.box(st, 0.4, 1.1, 0.5, x, 3.2, z, 'b'); if (!m.far) for (const x of [-3.4, -1.8, 0, 1.8, 3.4]) for (const [z, r] of [[-2.66, N], [1.26, 0]]) m.at(x, z, r, () => m.pic('sash2', [-0.16, 0], [0.16, 0], 3.2, 3.48)); m.flag(0, 3.9, -0.7, 1.7);
  m.at(0, -3.3, N, () => { // north: four columns and one more behind each corner, the pediment, the lantern, the drive that climbs to the door
    portico(m, { m: st, w: 3.4, d: 2.5, n: 4, y: G, h: 1.94, r: 0.13, order: 'ionic', ent: 0.4, ped: 0.62, back: 1.6, side: 2, roof: 'lead' });
    m.arch('door', 0.62, 1.05, 0, G, 0.05); m.box(st, 0.9, 0.06, 0.2, 0, G + 1.1, 0.1, 'n'); if (!m.far) { m.box(0x2c2a26, 0.02, 0.6, 0.02, 0, G + 1.34, 1.3); m.lathe(0xf4dfa0, [[0.001, G + 1.0], [0.13, G + 1.08], [0.13, G + 1.28], [0.001, G + 1.38]], 6, 0, 1.3); }
    m.steps(st, 2.3, G, 1.1, 7, 0, 2.5, 0.2); for (const s of [-1, 1]) { const x0 = s * 1.7, x1 = s * 4.6, q = (a, b, c, d) => (s > 0 ? m.quad('granite', a, b, c, d) : m.quad('granite', b, a, d, c)); q([x0, G, 2.4], [x1, 0.02, 3.4], [x1, 0.02, 1.9], [x0, G, 0.5]); q([x0, 0, 2.4], [x1, 0, 3.4], [x1, 0.02, 3.4], [x0, G, 2.4]); }
  });
  m.at(0, 1.9, 0, () => { // south: the bow with its six columns, the balcony halfway up, the two curved stairs
    const hs = m.far ? 8 : 16, half = { a0: PI, a1: 2 * PI }, zc = -0.35, L = (p) => m.lathe(st, p, hs, 0, zc, half);
    L([[1.72, 0], [1.72, T]]); for (let i = 0; i < 5; i++) { const a = PI * (0.16 + 0.17 * i); m.at(Math.cos(a) * 1.72, zc + Math.sin(a) * 1.72, PI / 2 - a, () => { m.pic('sash', [-0.17, 0.03], [0.17, 0.03], G + 0.1, G + 0.92); m.pic('sash', [-0.17, 0.03], [0.17, 0.03], G + 1.22, G + 1.8); }); }
    L([[2.25, 0], [2.25, G], [1.6, G]]); for (let i = 0; i < 6; i++) { const a = PI * (0.07 + 0.172 * i); m.column(st, Math.cos(a) * 2.08, G, zc + Math.sin(a) * 2.08, 1.94, 0.115, 'ionic'); if (i < 5) m.at(Math.cos(a + 0.27) * 2.27, zc + Math.sin(a + 0.27) * 2.27, PI / 2 - a - 0.27, () => m.arch('sashDark', 0.4, 0.6, 0, 0.04, 0)); }
    L([[1.7, G + 0.98], [2.2, G + 0.98], [2.2, G + 1.06], [1.7, G + 1.06]]); if (!m.far) for (let i = 0; i < 26; i++) { const a = PI * (i + 0.5) / 26; m.box(0x3a3c3c, 0.02, 0.2, 0.02, Math.cos(a) * 2.16, G + 1.06, zc + Math.sin(a) * 2.16); }
    L([[1.7, T], [2.2, T], [2.2, T + 0.26], [2.34, T + 0.28], [2.38, T + 0.4], [1.6, T + 0.4]]); L([[2.2, T + 0.4], [2.2, T + 0.64], [2.1, T + 0.64], [2.1, T + 0.4]]);
    for (const s of [-1, 1]) m.at(s * 2.1, 1.35, s * 0.95, () => m.steps(st, 0.6, G, 1.5, 8, 0, 0, 0.09));
  });
}
/** The West Wing: white, low, the Oval Office bowed out at its south-east corner, the awning on its north door; and the colonnade to the residence. */
function westWing(m) {
  const st = 'white', R = rect(-4.1, -2.5, 1.9, 3.5), C = rect(1.9, -1.9, 4.4, 2.0); for (const r of [R, C]) { m.faces([r], 0, { m: st, bay: 0.86, floors: [fl(0.4, 'small', { y: 0.3, t: 0.86 }), fl(0.95, 'sash', { frame: 0.03 })] }); m.entablature(st, [r], 1.35, 0.22, 0.12); m.cap(0xc6c6c0, [r], 1.57); m.railRing(st, grow(r, -0.03), 1.57, 0.2, 0.9); }
  const U = rect(-3.3, -1.7, 1.1, 2.7); m.faces([U], 1.57, { m: st, bay: 0.86, floors: [fl(0.62, 'small')] }); m.band(st, [U], 2.13, 0.08, 0.06); m.hip('lead', 4.4, 4.4, 2.21, 0.3, -1.1, 0.5, 0.06);
  m.lathe(st, [[1.0, 0], [1.0, 1.35], [1.1, 1.38], [1.14, 1.57], [0.98, 1.57], [0.98, 1.72]], m.far ? 10 : 20, 2.75, 2.55); m.lathe('lead', [[0.98, 1.72], [0.001, 1.96]], m.far ? 10 : 20, 2.75, 2.55, { lay: true }); for (const a of [-2.35, -1.95, -1.57, -1.18, -0.78, -0.3]) m.at(2.75 + Math.cos(a) * 1.0, 2.55 - Math.sin(a) * 1.0, a + PI / 2, () => m.pic('sash', [-0.13, 0.02], [0.13, 0.02], 0.36, 1.14));
  m.at(-1.1, -2.5, N, () => { portico(m, { m: st, w: 1.9, d: 0.8, n: 4, y: 0.12, h: 1.2, r: 0.07, order: 'doric', ent: 0.24, ped: 0.32, back: 0.5 }); m.pic('door', [-0.2, 0.02], [0.2, 0.02], 0.12, 0.95); m.box(st, 0.62, 0.04, 1.6, 0, 1.0, 1.5); for (const x of [-0.3, 0.3]) m.box(0xc9cbc8, 0.03, 1.0, 0.03, x, 0, 2.25); }); m.flag(-1.1, 2.4, 0.5, 1.3);
}
function westColonnade(m) {
  const st = 'white', R = rect(-3.8, -1.1, 3.8, 1.2); m.faces([R], 0, (i) => (i === 0 ? { m: st, bay: 0.62, floors: [fl(0.95, 'sash', { y: 0.05, t: 0.86, w: 0.44 })] } : { m: st, bay: 0.9, floors: [fl(0.95, 'sash')] })); m.at(0, 1.2, 0, () => { m.row(st, [-3.7, 0.55], [3.7, 0.55], 12, 0, 0.95, 0.07, 'doric'); m.box(st, 7.6, 0.16, 0.7, 0, 0.95, 0.35, 'n'); }); m.box(st, 7.6, 0.16, 2.3, 0, 0.95, 0.05, 'b', 0x8c8c86); m.railRing(st, rect(-3.75, -1.05, 3.75, 1.8), 1.11, 0.18, 1.0);
}
/** Where the East Wing stood: a site behind a plain fence, a low frame begun on it. Nothing is written on it. */
function eastSite(m) {
  const w = 9.4, d = 9.6, c = 0x7f8a80; rect(-w / 2, -d / 2, w / 2, d / 2).forEach((p, i, r) => along(m, p, r[(i + 1) % 4], (L) => { m.box(c, L, 0.5, 0.05, 0, 0, 0, 'b'); if (!m.far) for (let x = 0; x <= L; x += 1.2) m.box(0x5d6660, 0.06, 0.54, 0.1, -L / 2 + x, 0, 0, 'b'); }));
  m.box(0xb8b3a6, 7.4, 0.12, 7.6, 0, 0, 0, 'b'); for (const x of [-3, -1, 1, 3]) for (const z of [-3.1, -1, 1, 3.1]) { m.box('concrete', 0.18, 1.0, 0.18, x, 0.12, z, 'tb'); if (z < 2 && !m.far) for (let k = 0; k < 4; k++) m.box(0x7a4a34, 0.02, 0.24, 0.02, x + (k % 2 ? 0.05 : -0.05), 1.28, z + (k > 1 ? 0.05 : -0.05), 'b'); }
  m.box('concrete', 6.6, 0.16, 4.7, 0, 1.12, -1.05); m.box(0xc7a24a, 0.9, 0.3, 0.5, 2.2, 0.12, 3.9).box(0x8a8f92, 1.2, 0.5, 0.6, -2.6, 0.12, 3.9);
}

/** The Treasury: grey granite; thirty Ionic columns of one stone each along 15th Street, a portico on each of the other fronts, two courts. */
function treasury(m) {
  const st = 'granite', G = 0.95, O = 2.35, T = G + O, ent = 0.62, F = [fl(G, 'small', { w: 0.4, y: 0.2, t: 0.84, pic: 'sashDark' }), fl(0.92, 'framed', { w: 0.34 }), fl(0.78, 'framed', { w: 0.34, hood: 0 }), fl(0.65, 'small')], R = [[-7.3, 14], [8.7, 14], [8.7, 10.3], [7.6, 10.3], [7.6, -10.5], [8.7, -10.5], [8.7, -14.1], [-7.3, -14.1]];
  palace(m, [R, court(-3, -9.8, 4, -1.8), court(-2.9, 2.2, 4, 10)], { m: st, bay: 0.98, plinth: 0.25, floors: F, lines: [G - 0.1], pier: { y: G, t: T, w: 0.17, d: 0.09 }, ent, ek: 0.28, rail: 0.25, roof: { m: 'lead', inset: 1.4, rise: 0.45, flat: 0xc3c7c6, over: -0.1 } });
  m.at(7.6, -0.1, E, () => { base(m, st, 20.6, G, 1.0, 19, 'small', { w: 0.4, y: 0.2, t: 0.84, pic: 'sashDark' }); m.at(0, 0, 0, () => portico(m, { m: st, w: 20.6, d: 1.05, n: 30, y: 0, h: O, r: 0.15, order: 'ionic', ent, side: 0 }), G); });
  const p = (x, z, ry, w, n, steps) => m.at(x, z, ry, () => { const o = { m: st, w, n, h: O, r: 0.155, order: 'ionic', ent, ped: 0.85, back: 1.6, side: 1, roof: 'lead' }; if (steps) portico(m, { ...o, d: 1.7, y: G, steps }); else { base(m, st, w, G, 1.5, n - 1, 'arch', { w: 0.5, pic: 'sashDark' }); m.at(0, 0, 0, () => portico(m, { ...o, d: 1.55, y: 0 }), G); } });
  p(0.7, 14, 0, 5.4, 8, { w: 4.6, run: 1.9, n: 10, cheek: 0.4 }); p(0.7, -14.1, N, 5.4, 8, { w: 4.6, run: 1.2, n: 9, cheek: 0.4 }); p(-7.3, 0, W, 5.6, 8, null);
  for (const s of [-1, 1]) m.at(8.7, s * 12.3, E, () => { base(m, st, 3.2, G, 0.5, 3, 'small', { w: 0.4, y: 0.2, t: 0.84, pic: 'sashDark' }); m.at(0, 0, 0, () => portico(m, { m: st, w: 3.2, d: 0.5, n: 4, y: 0, h: O, r: 0.13, order: 'square', ent, ped: 0.6, side: 0, roof: 'lead' }), G); });
  m.flag(0.5, 4.4, 12.6, 2.2); m.flag(0.5, 4.4, -12.6, 2.2);
}

/** The National Archives: seventy-two Corinthian columns round a windowless limestone body, a pediment to the Avenue and one to the Mall, the plain attic set back over them. */
function archives(m) {
  const st = 'lime', B = 0.62, h = 3.2, T = B + h, ent = 0.78, R = rect(-10.2, -6.4, 10.2, 5.6), c = 0.17;
  m.box(st, 21.6, B, 13.2, 0, 0, -0.4, 'b'); m.band(st, [rect(-10.8, -7, 10.8, 6.2)], 0, 0.3, 0.1);
  m.faces([rect(-9.3, -5.7, 9.3, 4.9)], B, { m: st, bay: 1.02, floors: [fl(h, { w: 0.46, y: 0.1, t: 0.86, pic: 'grid', deep: 0.12 })] }); m.entablature(st, [grow(R, -0.02)], T, ent, 0.36); m.cap(st, [R], T + 0.002, true); m.cap(0xc4beb0, [grow(R, 0.2)], T + ent);
  for (const s of [-1, 1]) { const z = s > 0 ? 5.35 : -6.15, x = s * 9.95; m.row(st, [-9.95, z], [-3.9, z], 7, B, h, c, 'corinthian').row(st, [3.9, z], [9.95, z], 7, B, h, c, 'corinthian').row(st, [x, -5.1], [x, 4.3], 10, B, h, c, 'corinthian'); }
  for (const [z, ry, run] of [[5.6, 0, 1.9], [-6.4, N, 1.0]]) m.at(0, z, ry, () => { portico(m, { m: st, w: 7.2, d: 1.55, n: 8, y: B, h, r: 0.19, order: 'corinthian', ent, ped: 1.0, back: 2.4, rows: 2, roof: st }); m.steps('granite', 6.4, B, run, 9, 0, 1.6, 0.5); if (ry === 0) { m.pic('bronzeDoor', [-0.75, -0.68], [0.75, -0.68], B, B + 2.35); m.text('archives', 0.24, 0, T + 0.27, 1.5); } else m.pic('bronzeDoor', [-0.5, -0.68], [0.5, -0.68], B, B + 1.7); for (const s of [-1, 1]) { m.box(st, 0.9, 0.95, 0.9, s * 3.75, 0, 1.9 + run * 0.4); figure(m, s * (ry ? -1 : 1) > 0 ? 'robed_man' : 'robed_woman', 'stone', 0.66, s * 3.75, 0.95, 1.8 + run * 0.4); } });
  // the attic: a plain storey, then the block of the stacks
  palace(m, [rect(-8.2, -5, 8.2, 4.2)], { m: st, y0: T + ent, bay: 1.2, floors: [{ h: 1.35 }], ent: 0.28, ek: 0.1 }); palace(m, [rect(-7.3, -4.3, 7.3, 3.5)], { m: st, y0: T + ent + 1.63, bay: 1.1, floors: [{ h: 0.4 }, fl(1.55, { w: 0.3, y: 0.06, t: 0.94, pic: 'louvre', deep: 0.08 }), { h: 0.35 }], ent: 0.3, ek: 0.12 }); m.box(0xb7b1a4, 5, 0.5, 3, 0, 8.83, -0.4, 'b');
  m.flag(0, 6.3, 5.2, 2.2); m.flag(0, 6.3, -6, 2.2);
}

const PINK2 = 0xcdb9ac;
/** The National Gallery, west building: pink Tennessee marble, its long walls without windows, skylights over the galleries, the rotunda's low dome between two Ionic porticoes. */
function galleryWest(m) {
  const st = 'pink', R = [[-24, 5.2], [-19.9, 5.2], [-19.9, 9.1], [-11, 9.1], [-11, 5.2], [11, 5.2], [11, 9.1], [19.9, 9.1], [19.9, 5.2], [24, 5.2], [24, -5], [19.9, -5], [19.9, -9.1], [11, -9.1], [11, -5], [-11, -5], [-11, -9.1], [-19.9, -9.1], [-19.9, -5], [-24, -5]];
  const T = 3.0; m.faces([R], 0, { m: st, bay: 1.75, edge: 0.3, floors: [fl(0.85, 'small', { w: 0.2, y: 0.36, t: 0.84, deep: 0.1 }), fl(T - 0.85, { w: 0.5, y: 0.12, t: 0.84, pic: PINK2, deep: 0.06, frame: 0.05 })] }); m.band(st, [R], 0, 0.22, 0.1); m.band(st, [R], 0.8, 0.09, 0.07); m.entablature(st, [R], T, 0.5, 0.2); m.walls(st, [R], 3.5, 3.74); m.cap(0xb8b2a8, [R], 3.5); m.skirt('copper', [grow(R, -0.45)], 3.5, 0.9, 0.55, 0x9fb0a6);
  for (const s of [-1, 1]) { for (const z of [-1.75, 0.15, 2]) m.box('pale', 7.6, 0.16, 1.4, s * 8.8, 4.04, z, 'b', 0xb9cac4); m.box('pale', 3.2, 0.2, 5, s * 15.4, 4.04, 0, 'b', 0xb9cac4); for (const z of [-7, 7]) m.box('pale', 6.4, 0.16, 1.6, s * 15.4, 4.04, z, 'b', 0xb9cac4); m.at(s * 24, 0, s * E, () => { m.box(st, 3.4, 2.4, 0.35, 0, 0, 0.17, 'n'); m.pic('bronzeDoor', [-0.5, 0.36], [0.5, 0.36], 0.1, 1.6); m.steps(st, 2, 0.1, 0.4, 2, 0, 0.35); }); }
  m.box(st, 7.4, 4.3, 10.6, 0, 0, 0.1, 'b'); m.band(st, [rect(-3.7, -5.2, 3.7, 5.4)], 4.16, 0.16, 0.12); m.box(st, 6.7, 0.5, 6.7, 0, 4.3, 0, 'b'); dome(m, 0, 0, { r: 3.05, y: 4.8, drum: 0.75, m: st, win: 0, rise: 1.75, k: 0.93, stepped: 4 }); m.cyl('pale', 0.6, 0.55, 0.12, 16, 0, 7.26, 0);
  for (const [z, ry] of [[5.4, 0], [-5.2, N]]) m.at(0, z, ry, () => { portico(m, { m: st, w: 6.6, d: 2.6, n: 8, y: 0.95, h: 2.05, r: 0.155, order: 'ionic', ent: 0.5, ped: 0.95, back: 0.6, rows: 2, thin: 1, steps: { w: 5.6, run: 2.4, n: 13, cheek: 0.6 } }); m.pic('bronzeDoor', [-0.5, 0.02], [0.5, 0.02], 0.95, 2.5); });
}
/** The east building: triangles of the same pink marble, knife edges, the atrium's glass between them. */
function galleryEast(m) {
  const st = 'pink', V = (r, h) => { const g = turn(r); m.walls(st, [g], 0, h); m.cap(0xb0a79b, [g], h - 0.12); m.walls(st, [turn(grow(g, -0.12), true)], h - 0.12, h); };
  V([[-11.8, -8.25], [-6.9, -6.5], [-6.9, -2.75], [-11.8, -2.2]], 6.5); V([[-11.7, 2.55], [-6.7, 0.85], [-6.7, 4.55], [-11.7, 6.35]], 6.5); V([[-1.4, -1.25], [3.5, -3.05], [8.5, -1.35], [4.2, 0.5]], 6.5); V([[-11.5, 8.25], [11.6, -0.5], [11.7, 8.1], [7.5, 6.6], [7.5, 8.2]], 6.1); V([[-6.9, -6.5], [3.5, -3.05], [-1.4, -1.25], [-6.8, -2.75]], 4.1);
  m.box(st, 4.6, 2.5, 5.4, -9.3, 2.4, 0.2, ''); m.at(-11.6, 0.15, W, () => { m.strip('dark', [-2.3, -1.6], [2.3, -1.6], 0, 2.4); m.pic('glassDoor', [-0.7, -1.58], [0.7, -1.58], 0, 0.9); }); m.box(0xb0a79b, 4.4, 0.05, 5, -9.3, 0, 0.2); // the great doorway under its slab, the glass set far back in it
  const A = turn([[-6.7, -2.7], [-1.4, -1.25], [4.2, 0.5], [-6.6, 6.2]]); m.walls('blue', [A], 0, 4.5); m.cap(0xa9bcc2, [A], 4.5); if (!m.far) for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) { const x = -6 + i * 1.1, z = -2 + k * 1.3 + (i % 2) * 0.6; if (z < -2.1 + (x + 6.7) * 0.29 || z > 5.6 - (x + 6.6) * 0.53) continue; m.lathe('pale', [[0.62, 4.5], [0.001, 4.85]], 4, x, z, { a0: PI / 4, a1: 2.25 * PI }); }
  for (const [x, z] of [[-9.6, -5.2], [-9.8, 3.8], [3.6, -1.3]]) m.lathe('pale', [[1.35, 6.38], [0.3, 6.85]], 6, x, z);
}

/** Natural History: granite, the great rotunda behind eight Corinthian columns, half-round windows in the drum's four faces, copper-green roofs; the plain wings of the sixties. */
function naturalHistory(m) {
  const st = 'granite', R = [[-17, 9.8], [17.1, 9.8], [17.1, 2.9], [15.1, 2.9], [15.1, -9.5], [-15.3, -9.5], [-15.3, 3.2], [-17, 3.2]], F = [fl(0.9, 'small', { w: 0.42, y: 0.24, t: 0.84, pic: 'sashDark' }), fl(1.25, 'tall', { w: 0.46, y: 0.08, t: 0.94, pic: 'grid' }), fl(1.0, 'tall', { w: 0.46, y: 0.06, t: 0.9, pic: 'grid' }), fl(0.72, 'small', { w: 0.44, y: 0.18, t: 0.74 })];
  palace(m, [R, court(-11.8, -5.6, -3.9, 2.4), court(3.9, -5.6, 11.6, 2.4)], { m: st, bay: 1.12, plinth: 0.3, floors: F, lines: [0.84, 3.12], pier: { y: 0.9, t: 3.15, w: 0.17, d: 0.08 }, ent: 0.5, ek: 0.24, rail: 0.22, roof: { m: 'copper', inset: 1.5, rise: 0.75, flat: 0x8a9a94 } }); for (const s of [-1, 1]) { m.box(0xd9d7d0, 7.6, 2.2, 7.8, s * 7.75, 0, -1.6, 'b'); m.box('pale', 6.6, 0.18, 1.7, s * 9, 5.12, 5.9, 'b', 0xb8c8c4); }
  for (const [x0, x1, z0, z1] of [[15.1, 27.2, -7.7, 3.2], [-27.3, -15.3, -7, 4.1]]) { const r = rect(x0, z0, x1, z1), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; m.faces([r], 0, { m: st, bay: 1.3, floors: [fl(0.9, 'small', { w: 0.5, pic: 'office' }), fl(3.0, 'tall', { w: 0.34, y: 0.03, t: 0.97, pic: 'office', deep: 0.12 }), { h: 0.55 }] }); m.band(st, [r], 4.3, 0.16, 0.06); m.cap(0xd6d5cf, [r], 4.45); m.box(0xc7c6c0, (x1 - x0) * 0.6, 0.6, (z1 - z0) * 0.5, cx, 4.45, cz, 'b'); if (!m.far) for (let i = 0; i < 5; i++) m.cyl(0x8a8d8b, 0.34, 0.34, 0.16, 10, cx - 2.4 + i * 1.2, 5.05, cz); }
  // the rotunda: a square block, a gable with a half-round window to each side, the drum and the dome
  const X = 0, Z = 5.5; m.box(st, 7.6, 5.9, 7.6, X, 0, Z, 'b'); for (let k = 0; k < 4; k++) m.at(X, Z, k * E, () => { m.pediment(st, 5.2, 1.1, 2, 0, 5.9, 3.7, 'copper'); m.arch('grid', 3.2, 1.6, 0, 4.4, 3.83); if (!m.far) for (const x of [-0.55, 0.55]) m.box(st, 0.16, 1.5, 0.1, x, 4.4, 3.86, 'nb'); }); m.band(st, [rect(X - 3.8, Z - 3.8, X + 3.8, Z + 3.8)], 5.74, 0.2, 0.14);
  dome(m, X, Z, { r: 3.25, y: 5.9, drum: 1.35, n: 0, win: 16, m: st, shell: 0xb7a98a, rise: 2.35, stepped: 3, k: 0.95 }); m.cyl(0x9c8f72, 0.5, 0.35, 0.3, 12, X, 9.55, Z);
  m.at(0, 9.8, 0, () => { m.box(st, 7.6, 1.1, 0.9, 0, 0, 0.45, 'n'); portico(m, { m: st, w: 6, d: 1.9, n: 8, y: 1.1, h: 2.75, r: 0.16, order: 'corinthian', ent: 0.56, side: 1, steps: { w: 5.4, run: 2.2, n: 14, cheek: 0.55 } }); m.box(st, 5.8, 0.54, 1.8, 0, 4.41, 0.9, 'b'); for (const x of [-1.5, 0, 1.5]) m.pic('bronzeDoor', [x - 0.38, 0.03], [x + 0.38, 0.03], 1.1, 2.6); });
  m.at(0, -9.5, N, () => { m.box(st, 7.4, 4.3, 1.2, 0, 0, 0.6, 'ns', 0x8a9a94); m.at(0, 1.2, 0, () => m.storey(st, -3.7, 3.7, 0, 4.3, [-2.4, -1.2, 0, 1.2, 2.4].map((x) => ({ x, w: 0.7, y: 0.9, t: 3.4, pic: 'grid', deep: 0.18 })))); m.band(st, [rect(-3.7, 0, 3.7, 1.2)], 4.1, 0.22, 0.15); m.steps(st, 5, 0.3, 0.8, 4, 0, 1.2); }); flags(m, [[-3.4, 9.2], [3.4, 9.2]], 4.4, 2.2);
}

/** The Castle: Seneca sandstone of a dull red, no two towers alike. */
function castle(m) {
  const st = 'sand', tr = 'brown', rf = 'slate', arc = { w: 0.42, y: 0.12, t: 0.88, arch: 1, pic: 'tall', deep: 0.12, frame: 0.05 }, o8 = { a0: PI / 8, a1: 2.125 * PI };
  const hall = (r, F, bay = 0.98) => { m.faces([r], 0, { m: st, bay, floors: F }); m.band(tr, [r], F.reduce((s, f) => s + f.h, 0) - 0.12, 0.12, 0.07); };
  const btl = (x0, z0, x1, z1, y) => { if (m.far) return; const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.36); for (let i = 0; i < n; i++) m.box(st, z0 === z1 ? 0.2 : 0.12, 0.2, z0 === z1 ? 0.12 : 0.2, x0 + (x1 - x0) * (i + 0.5) / n, y, z0 + (z1 - z0) * (i + 0.5) / n, 'b'); };
  hall(rect(-6.9, -1.25, 5.6, 2.1), [fl(1.75, arc), fl(1.2, arc, { w: 0.34 })]); m.at(-0.65, 0.42, E, () => m.gable(rf, 3.35, 1.1, 12.5, 0, 2.95, 0, st, 0.05)); for (const z of [-1.25, 2.1]) btl(-6.9, z, 5.6, z, 2.95);
  hall(rect(-10.4, -0.95, -6.9, 1.9), [fl(1.5, arc)]); m.at(-8.65, 0.47, E, () => m.gable(rf, 2.85, 0.8, 3.5, 0, 1.5, 0, null, 0.02)); hall(rect(-12.95, -1.7, -10.4, 2.8), [fl(2.1, arc, { w: 0.36, pic: 'stained' })]); m.gable(rf, 2.55, 1.3, 4.5, -11.67, 2.1, 0.55, st, 0.04); for (const s of [-1, 1]) m.at(-11.67, s > 0 ? 2.8 : -1.7, s > 0 ? 0 : N, () => { m.arch('stained', 1.0, 1.5, 0, 0.7, 0.02); m.arch('door', 0.5, 0.8, 0, 0, 0.03); });
  hall(rect(5.6, -1.2, 9.4, 1.9), [fl(0.95, arc), fl(0.9, arc, { w: 0.32 }), fl(0.75, 'small', { w: 0.28 })]); m.hip(rf, 3.8, 3.1, 2.6, 0.8, 7.5, 0.35, 0.05); m.box('copper', 1.6, 0.14, 0.5, 7.6, 3.3, 0.45); hall(rect(9.4, -2, 13.1, 3), [fl(0.95, arc), fl(0.95, arc, { w: 0.32 }), fl(0.9, 'small', { w: 0.28 })]); m.gable(rf, 3.7, 1.25, 5, 11.25, 2.8, 0.5, st, 0.05); m.at(11.25, 0.5, E, () => m.gable(rf, 2.4, 0.9, 3.9, 0, 2.8, 0, st, 0.05));
  const T = (x, z, w, F, o = {}) => tower(m, x, z, { m: st, trim: tr, w, n: 1, floors: F.map((h, i) => fl(h, arc, { w: 0.44, y: 0.2, t: 0.84, pic: i === F.length - 1 ? 'louvre' : 'tall' })), cap: 'battlement', ...o });
  const spire = (x, z, r, y, top) => { m.lathe(st, [[r, 0], [r, y], [r + 0.06, y + 0.05], [r + 0.06, y + 0.2]], 8, x, z, o8); m.lathe(rf, [[r + 0.06, y + 0.2], [0.01, top]], 8, x, z, { ...o8, lay: true }); };
  // north: the tall octagon with its spire, the square one with the clock beside it, the carriage porch between them and the drive
  m.lathe(st, [[0.95, 0], [0.95, 5.6], [1.05, 5.65], [1.05, 5.85], [0.82, 5.9], [0.82, 6.9], [0.9, 6.95], [0.9, 7.05]], 8, -1.75, -2.55, o8); m.lathe(rf, [[0.88, 7.05], [0.02, 8.8]], 8, -1.75, -2.55, { ...o8, lay: true }); for (let i = 0; i < 8; i++) m.at(-1.75, -2.55, i * PI / 4, () => { const a = 0.95 * Math.cos(PI / 8); for (const [y, h] of [[1.1, 1.0], [2.7, 0.9], [4.2, 1.0]]) m.arch('tall', 0.28, h, 0, y, a + 0.012, 5); m.arch('louvre', 0.32, 0.75, 0, 6.02, 0.82 * Math.cos(PI / 8) + 0.012, 5); }); m.lathe(0xb9964a, [[0.03, 8.75], [0.06, 8.85], [0.005, 9.1]], 6, -1.75, -2.55);
  T(0.75, -2.55, 1.6, [1.5, 1.3, 1.2, 1.35]); for (let k = 0; k < 4; k++) m.at(0.75, -2.55, k * E, () => { const y = 4.0, n = 12, P = (a, r) => [Math.cos(a) * r, y + Math.sin(a) * r, 0.83]; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; m.quad(tr, P(a, 0.3), P(a, 0.38), P(b, 0.38), P(b, 0.3)); } m.pic('clock', [-0.3, 0.826], [0.3, 0.826], y - 0.3, y + 0.3); });
  m.at(-0.5, -3.35, N, () => { m.box(st, 2.6, 1.25, 1.2, 0, 0, 0.6, 'ns', 0x6d6a62); m.at(0, 1.2, 0, () => m.storey(st, -1.3, 1.3, 0, 1.25, [{ x: 0, w: 1.1, y: 0, t: 1.0, pic: 'shade', arch: 1, deep: 0.5, frame: 0.08 }])); btl(-1.3, 1.15, 1.3, 1.15, 1.25); });
  // south: the square keep over the garden door; the campanile at the north-west, the small turrets
  T(-0.7, 3.35, 2.0, [1.5, 1.3, 1.25, 1.1]); spire(-1.85, 3.4, 0.32, 5.6, 6.5); m.at(-0.7, 4.36, 0, () => m.arch('door', 0.8, 1.15, 0, 0, 0.012));
  T(-6.85, -1.5, 0.75, [2.4, 1.3, 1.2, 1.1], { cap: 'pyramid', rise: 1.2 }); spire(-6.4, 2.35, 0.42, 3.6, 4.7); T(-12.2, -1.95, 0.7, [1.8, 1.4, 1.0], { cap: 'pyramid', rise: 1.0 }); T(6.1, -1.55, 0.95, [1.3, 1.2, 1.2, 0.8]); spire(6.05, 2.15, 0.4, 3.9, 4.95); T(12.75, -1.75, 0.8, [1.4, 1.3, 1.1]); m.at(13.1, 0.5, E, () => { m.box(st, 1.9, 1.4, 0.7, 0, 0, 0.35, 'n', 0x6d6a62); m.arch('door', 0.7, 1.0, 0, 0, 0.72); });
}

/** Agriculture's Whitten building: white marble under red tile, the middle with its Corinthian front; the south building across the avenue, seven storeys of it round its courts, and the two bridges between. */
function whitten(m) {
  const st = 'marble', F = [fl(0.75, 'small', { w: 0.42, y: 0.24, t: 0.84 }), fl(0.95, 'framed'), fl(0.85, 'sash'), fl(0.75, 'sash')], wing = (r) => palace(m, [r], { m: st, bay: 0.94, plinth: 0.22, floors: F, lines: [0.7], ent: 0.42, ek: 0.24, rail: 0.2, roof: { m: 'tile', inset: 1.5, rise: 0.85, flat: 0x9c5348 } });
  wing(rect(-20, -3.8, -5.3, 0.1)); wing(rect(5.6, -4, 20, 0)); wing(rect(-23.4, -4, -19.6, 6.3)); wing(rect(19.6, -4.4, 23.5, 5.8)); palace(m, [rect(-5.4, -5.7, 5.7, 4.7)], { m: st, bay: 1.0, plinth: 0.24, floors: [fl(0.85, 'arch', { pic: 'sashDark' }), fl(1.15, 'framed'), fl(0.95, 'sash'), fl(0.9, 'sash')], pier: { y: 0.85, t: 3.85, w: 0.16, d: 0.08 }, lines: [0.8], ent: 0.52, rail: 0.24, attic: { h: 0.75, in: 0.5 }, roof: { m: 'tile', inset: 2.4, rise: 1.0, flat: 0x9c5348 } });
  for (const [z, ry] of [[-5.7, N], [4.7, 0]]) m.at(0.15, z, ry, () => { base(m, st, 7.4, 0.85, 0.9, 5, 'arch', { w: 0.5, pic: 'bronzeDoor', y: 0.04 }); m.at(0, 0, 0, () => portico(m, { m: st, w: 7.2, d: 0.9, n: 8, y: 0, h: 3.0, r: 0.15, order: 'corinthian', ent: 0.52, side: 0 }), 0.85); m.steps('granite', 7, 0.16, 0.6, 4, 0, 0.9); }); m.flag(0, 5.6, -4.5, 2.2);
}
function agricultureSouth(m) {
  const st = 'lime', O = [[-28.8, 13.9], [28.7, 13.9], [28.7, -12.4], [23, -12.4], [23, -13.9], [-28.8, -13.9]], xs = [[-26, -20.6], [-18.5, -10.8], [-8.8, -1.9], [0.1, 6.8], [8.8, 15.9], [18, 24.3]], ct = xs.map(([a, b]) => court(a, -9.9, b, 10.3));
  const tb = { m: 'tanbrick' }, F = [fl(0.9, 'small', { w: 0.46, y: 0.2, t: 0.84, pic: 'office' }), fl(0.72, 'sash', { w: 0.4 }), fl(0.72, 'sash', { w: 0.4 }, tb), fl(0.72, 'sash', { w: 0.4 }, tb), fl(0.72, 'sash', { w: 0.4 }, tb), fl(0.72, 'sash', { w: 0.4 }, tb)]; palace(m, [O, ...ct], { m: st, bay: 1.0, plinth: 0.25, floors: F, lines: [0.86, 3.74], pier: { y: 0.9, t: 4.45, w: 0.2, d: 0.08 }, ent: 0.42, ek: 0.18, roof: { m: 'lead', inset: 0.95, rise: 0.35, flat: 0xa8a49a } });
  for (const x of [-19.5, -9.7, -0.9, 7.8, 17]) m.box('tanbrick', 1.9, 0.75, 2.4, x, 5.2, -11.6, 'b').box('tanbrick', 1.9, 0.75, 2.0, x, 5.2, 12, 'b'); for (const x of [-14.5, 14.5]) m.at(x, -13.9, N, () => { m.box(st, 5, 4.9, 0.4, 0, 0, 0.2, 'n'); for (let i = 0; i < 4; i++) m.pic('grid', [-1.9 + i * 1.02, 0.42], [-1.2 + i * 1.02, 0.42], 1.4, 4.2); for (const q of [-1, 1]) m.pic('bronzeDoor', [q * 0.9 - 0.3, 0.42], [q * 0.9 + 0.3, 0.42], 0, 1.05); });
}
/** One of the two arched bridges over Independence Avenue between Agriculture's buildings: a storey of windows over an open arch, L long (north to south). */
function avenueBridge(m, _r, e) {
  const st = 'lime', L = e.span || 6.6, w = 1.5, n = m.far ? 6 : 14, r = L / 2 - 0.35, p = (k) => { const a = PI * k / n; return [Math.cos(a) * r, 1.06 + Math.sin(a) * 1.16]; }; // (it hangs between the two walls: nothing of it stands in the avenue)
  for (const s of [-1, 1]) m.at(s * w / 2, 0, s * E, () => { for (let k = 0; k < n; k++) { const A = p(k), B = p(k + 1); m.quad(st, [B[0], B[1], 0], [A[0], A[1], 0], [A[0], 2.4, 0], [B[0], 2.4, 0]); } for (const q of [-1, 1]) m.wall(st, [q > 0 ? r : -L / 2, 0], [q > 0 ? L / 2 : -r, 0], 1.06, 2.4); m.storey(st, -L / 2, L / 2, 2.4, 3.3, Array.from({ length: 6 }, (_, i) => ({ x: (i - 2.5) * L / 6.6, w: 0.42, y: 2.58, t: 3.12, pic: 'sash', deep: 0.08 }))); });
  for (let k = 0; k < n; k++) { const A = p(k), B = p(k + 1); m.quad(st, [-w / 2, B[1], B[0]], [w / 2, B[1], B[0]], [w / 2, A[1], A[0]], [-w / 2, A[1], A[0]]); } m.band(st, [rect(-w / 2, -L / 2, w / 2, L / 2)], 3.3, 0.1, 0.07); m.gable('tile', w, 0.28, L, 0, 3.4, 0, st, 0.05);
}

/** The United States Holocaust Memorial Museum. Exact and plain: the curved limestone screen on 14th Street, the brick towers along the north side, the limestone hexagon of the Hall of Remembrance to the west. */
function holocaust(m) {
  const st = 'lime', br = 'brick', c = [-4.7, -0.6], Rr = 14.2, half = 0.36, n = m.far ? 7 : 14, H = 3.5, at = (a, r) => [c[0] + Math.cos(a) * r, c[1] - Math.sin(a) * r], pts = (r) => Array.from({ length: n + 1 }, (_, i) => at(-half + 2 * half * i / n, r)), O = pts(Rr), I = pts(Rr - 0.35); let u = 0;
  for (let i = 0; i < n; i++) { // (tall square portals toward each end, the grid of openings above and between)
    const a = O[i], b = O[i + 1]; along(m, a, b, (L) => { const door = i === 1 || i === 2 || i === n - 2 || i === n - 3, e = L / 2; m.storey(st, -e, e, 0, 1.75, [door ? { x: 0, w: L * 0.74, y: 0, t: 1.45, pic: 'shade', deep: 0.32 } : { x: 0, w: L * 0.3, y: 0.6, t: 1.3, pic: 'shade', deep: 0.3 }], u); m.storey(st, -e, e, 1.75, 2.6, [{ x: 0, w: L * 0.42, y: 1.95, t: 2.4, pic: 'pane', deep: 0.3 }], u); m.storey(st, -e, e, 2.6, H, [{ x: 0, w: L * 0.42, y: 2.72, t: 3.17, pic: 'pane', deep: 0.3 }], u); u += L; });
    m.wall(st, I[i + 1], I[i], 0, H); m.quad(st, [a[0], H, a[1]], [b[0], H, b[1]], [I[i + 1][0], H, I[i + 1][1]], [I[i][0], H, I[i][1]]);
  }
  m.wall(st, I[0], O[0], 0, H); m.wall(st, O[n], I[n], 0, H);
  // the body: limestone along the south, brick with steel-framed glass behind; four towers of brick to the north with their pitched caps
  const B = rect(-5, -4.7, 8, 2.6); m.faces([B], 0, (i) => (i === 1 ? { m: st, n: 5, floors: [fl(1.5, { w: 0.6, y: 0.1, t: 0.86, pic: 'steel', deep: 0.1 }), fl(1.4, { w: 0.6, y: 0.1, t: 0.86, pic: 'steel', deep: 0.1 }), { h: 1.0 }] } : { m: br, bay: 1.3, floors: [fl(1.4, { w: 0.5, y: 0.3, t: 0.8, pic: 'steel', deep: 0.1 }), { h: 2.5 }] })); m.cap(0x8f8a80, [B], 3.9); m.box(st, 15, 3.3, 1.7, 0.6, 0, 3.4, 'b'); m.band(st, [rect(-6.9, 2.55, 8.1, 4.25)], 3.2, 0.14, 0.06); if (!m.far) for (let i = 0; i < 8; i++) m.pic('pane', [-5.6 + i * 1.75, 4.262], [-5.1 + i * 1.75, 4.262], 1.9, 2.4);
  for (let i = 0; i < 4; i++) { const x = -3.6 + i * 2.75; m.box(br, 1.65, 4.9, 1.5, x, 0, -4.85, 'b'); m.band(st, [rect(x - 0.825, -5.6, x + 0.825, -4.1)], 3.85, 0.1, 0.03); m.gable('lead', 1.65, 0.62, 1.5, x, 4.9, -4.85, br, 0.04); m.at(x, -5.6, N, () => m.pic('steel', [-0.3, 0.012], [0.3, 0.012], 1.2, 3.4)); if (i < 3) m.box('blue', 1.0, 4.2, 1.1, x + 1.38, 0, -4.6, 'b', 0x9fb4bb); for (const z of [-2.7, 0.6]) m.hip('pale', 1.9, 2.6, 3.9, 0.7, x, z); } m.box(br, 12.8, 0.5, 0.4, 1.5, 3.9, -1.05, 'b');
  // the hexagon: walls without windows but for the slits at its corners, a skylight
  const X = -8, Z = 0.75, hx = { a0: PI / 6, a1: 2 * PI + PI / 6 }; m.lathe(st, [[2.45, 0], [2.45, 3.1], [2.5, 3.14], [2.5, 3.26], [2.3, 3.26], [2.3, 3.9], [2.36, 3.94], [2.36, 4.06], [2.1, 4.06]], 6, X, Z, hx); m.lathe('pale', [[2.15, 4.05], [0.35, 4.75], [0.001, 4.76]], 6, X, Z, hx);
  for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6; m.at(X + Math.cos(a) * 2.44, Z - Math.sin(a) * 2.44, a + E, () => m.box(0x3c3a36, 0.1, 2.5, 0.05, 0, 0.3, 0, 'b')); } m.box(st, 1.8, 2.6, 2.4, -5.6, 0, 1.2, 'b');
}

/** The Bureau of Engraving and Printing: limestone, a long Doric front to the west, four wings behind it to 14th Street. */
function engraving(m, r) {
  const st = 'lime', O = tidy(r, 1.1), F = [fl(0.95, 'small', { w: 0.46, y: 0.18, t: 0.84, pic: 'steel' }), fl(0.98, 'tall', { w: 0.56, y: 0.06, t: 0.94, pic: 'steel' }), fl(0.98, 'tall', { w: 0.56, y: 0.06, t: 0.94, pic: 'steel' }), fl(0.8, 'tall', { w: 0.56, y: 0.06, t: 0.86, pic: 'steel' })];
  palace(m, [O], { m: st, bay: 1.02, plinth: 0.3, floors: F, lines: [0.88], pier: { y: 0.95, t: 3.71, w: 0.2, d: 0.08 }, ent: 0.52, ek: 0.26, rail: 0.18, roof: { m: 'lead', inset: 1.3, rise: 0.55, flat: 0xd3d2cc, over: -0.1 } });
  m.at(-9.95, 0, W, () => { base(m, st, 22, 0.95, 0.85, 20, 'small', { w: 0.46, y: 0.2, t: 0.84, pic: 'steel' }); m.at(0, 0, 0, () => portico(m, { m: st, w: 22, d: 0.85, n: 24, y: 0, h: 2.76, r: 0.165, order: 'doric', ent: 0.52, side: 0 }), 0.95); for (const s of [-1, 1]) { m.box(st, 3.6, 4.3, 0.9, s * 12.9, 0, 0.45, 'n'); m.band(st, [rect(s * 12.9 - 1.8, 0, s * 12.9 + 1.8, 0.9)], 4.0, 0.28, 0.16); for (const q of [-0.8, 0.8]) m.pic('steel', [s * 12.9 + q - 0.32, 0.91], [s * 12.9 + q + 0.32, 0.91], 1.3, 3.4); } }); flags(m, [[-9.6, -6], [-9.6, 6]], 4.3, 2.2);
  for (const z of [-13.25, 13.35]) m.at(8.1, z, E, () => { m.box(st, 3.6, 4.0, 0.4, 0, 0, 0.2, 'n'); m.pediment(st, 3.6, 0.6, 0.5, 0, 4.0, 0.42); m.pic('steel', [-0.9, 0.41], [0.9, 0.41], 1.4, 3.5); m.pic('door', [-0.35, 0.41], [0.35, 0.41], 0, 0.95); });
}

/** The State Department: 1957, pale limestone, eight storeys of window strips round its courts; the doors on C Street under their canopy, the staffs for other countries' flags. */
function stateDept(m) {
  const st = 'lime', O = [[-24.7, 16.5], [-17, 16.5], [-17, 15.2], [2.6, 15.2], [2.6, 16.5], [25.5, 16.5], [25.5, 5.9], [26.8, 5.9], [26.8, 2], [25.6, 2], [25.6, -1.1], [21.5, -1.1], [21.5, -9.8], [26.1, -9.8], [26.1, -16.4], [17.4, -16.4], [17.4, -15.2], [11.4, -15.2], [11.4, -16.4], [4.3, -16.4], [4.3, -15.6], [-24.8, -15.6], [-24.8, -10.7], [-23.7, -10.7], [-23.7, 9], [-24.7, 9]];
  const ct = [[-12.6, -11.6, -2.2, -5], [-12.5, 2, -2.2, 9.6], [3, -12.4, 8.6, -8.6], [3, -5, 8.6, -1.4], [4, 2.2, 17, 9.4], [-20.6, -9.6, -17.4, 8]].map((q) => court(...q));
  const F = [fl(0.9, 'small', { w: 0.62, y: 0.2, t: 0.86, pic: 'office' }), ...Array.from({ length: 7 }, () => fl(0.68, 'office', { w: 0.6, y: 0.22, t: 0.8 }))]; palace(m, [O, ...ct], { m: st, bay: 0.96, plinth: 0.2, floors: F, lines: [0.84], pier: { y: 0.9, t: 5.66, w: 0.16, d: 0.07, cap: false }, ent: 0.4, ek: 0.12, flat: 0xc9c5ba });
  m.box(st, 16, 1.0, 3.4, -4, 6.0, 12.4, 'b').box(st, 12, 1.0, 3, 10, 6.0, 12.6, 'b').box('lead', 6, 0.8, 5, -7, 6.06, -1.5, 'b').box('pale', 5.4, 0.6, 5.4, 23.4, 6.06, -13, 'b', 0xb5c6c8);
  m.faces([rect(21.4, -9.75, 26.4, -3.8)], 0, { m: 'white', bay: 1, floors: [{ h: 1.6, glass: 'pale' }, { h: 0.2 }] }); m.cap(0xb9bbb5, [rect(21.4, -9.75, 26.4, -3.8)], 1.8); // (the diplomacy museum's glass pavilion)
  m.at(-7.2, 15.2, 0, () => { m.box('granite', 9.6, 2.6, 1.2, 0, 0, 0.6, 'ns', 0xbdb9ae); m.at(0, 1.2, 0, () => m.storey('granite', -4.8, 4.8, 0, 2.6, Array.from({ length: 7 }, (_, i) => ({ x: (i - 3) * 1.3, w: 1.0, y: 0.04, t: 2.1, glass: 'dark', deep: 0.4 })))); m.box('white', 8.4, 0.16, 1.6, 0, 1.6, 2.0, 'n'); m.text('state', 0.3, 0, 2.2, 1.24); for (let i = 0; i < 8; i++) m.flag(-5.6 + i * 1.6, 0, 3.3, 2.6, ['flag', 'flagRed', 'flagGreen', 'dcflag', 'flag', 'flagRed', 'flagGreen', 'flag'][i]); });
}

/** The Kennedy Center: a white marble box under a thin overhanging roof, slender white columns all round, the tall glass of the Grand Foyer; the terrace over the parkway. */
function kennedy(m) {
  const st = 'marble', w = 25, d = 42, H = 5.4, R = rect(-8.4, -19, 10.4, 19), K = rect(-8.4, -21, 12.4, 21), F = 1.5; m.cap(0xd9d5ca, [K], 0.22); m.walls(st, [K], 0, 0.22); // (the parkway runs under the river side: from F up)
  // west: the foyer's glass from end to end; east: marble with the two halls' glass sixty feet high and the doors under them
  along(m, [-10.4, -19], [-10.4, 19], (L) => { m.strip('dark', [-L / 2, 0], [L / 2, 0], F, 3.4); m.strip('dark', [-L / 2, 0], [L / 2, 0], 3.4, H); if (!m.far) for (let i = 0; i <= 30; i++) m.box('white', 0.06, H - F, 0.09, L * i / 30 - L / 2, F, 0.045, 'nb'); }); m.wall(st, [-10.4, 19], [-8.4, 19], F, H); m.wall(st, [-8.4, -19], [-10.4, -19], F, H); m.faces([R], 0, (i) => (i === 3 ? { m: 'concrete', n: 1, floors: [{ h: F - 0.3 }] } : { m: st, n: 1, floors: [{ h: H }] })); for (const z of [-6.5, 6.5]) m.at(10.4, z, E, () => { m.strip('dark', [-1.7, 0.03], [1.7, 0.03], 0.22, 2.8); m.strip('dark', [-1.7, 0.03], [1.7, 0.03], 2.8, H - 0.1); for (const x of [-1.05, -0.35, 0.35, 1.05]) m.pic('glassDoor', [x - 0.3, 0.05], [x + 0.3, 0.05], 0.22, 0.9); m.box('white', 4.4, 0.12, 2.1, 0, 1.0, 1.05, 'n'); }); m.at(10.4, 0, E, () => m.text('kennedy', 0.4, 0, 1.9, 0.03)); if (!m.far) for (const z of [-15, -11, 0, 11, 15]) m.at(10.4, z, E, () => m.box(0xcfc9bb, 0.05, H - 0.3, 0.03, 0, 0.22, 0.01, 'nb'));
  m.row('white', [11.9, -20.4], [11.9, 20.4], 21, 0.22, H - 0.22, 0.085, 'square').row('white', [-11.9, -20.4], [-11.9, 20.4], 21, F, H - F, 0.085, 'square'); for (const s of [-1, 1]) { m.row('white', [-7.8, s * 20.4], [9.8, s * 20.4], 9, 0.22, H - 0.22, 0.085, 'square'); m.column('white', -9.8, F, s * 20.4, H - F, 0.085, 'square'); }
  m.box(st, w + 0.6, 0.55, d + 0.6, 0, H, 0, '', 0xc8b58f); m.band('white', [rect(-w / 2 - 0.3, -d / 2 - 0.3, w / 2 + 0.3, d / 2 + 0.3)], H + 0.12, 0.05, 0.03); m.faces([rect(-8.6, -16.6, 8.6, 16.6)], H + 0.55, { m: st, bay: 1.6, floors: [fl(1.15, { w: 0.86, y: 0.08, t: 0.8, pic: 'office', deep: 0.12 })] }); m.box(st, 18.6, 0.24, 34.6, 0, H + 1.7, 0, '', 0xbfae8c); for (const z of [-10, 0, 10]) m.box(0xd8d4c8, 8, 0.7, 6, 1, H + 1.94, z, 'b', 0xb7ad97);
  // the river terrace, held out over the parkway; the entrance drive's flags
  m.box(st, 6.7, 0.3, 42, -11.75, F - 0.3, 0, 'e', 0xd9d5ca); m.rail(st, [-15.05, -20.9], [-15.05, 20.9], F, 0.26, 2.2); if (!m.far) for (let i = 0; i < 9; i++) m.box(0x5a7a42, 0.6, 0.35, 2.4, -14.3, F, -17.6 + i * 4.4, 'b'); flags(m, [[13.6, -9.6], [13.6, -3.4], [13.6, 3.4], [13.6, 9.6]], 0, 3.2);
}
/** The Freer Gallery: a low palace of pale pink granite, rusticated, three arches to the Mall, a court. */
function freer(m) {
  const st = 'pink', O = [[-6.95, 6.1], [6.95, 6.1], [6.95, -5.6], [-6.95, -5.6]]; palace(m, [O, court(-1.9, -1.9, 1.9, 1.9)], { m: st, bay: 1.3, plinth: 0.35, floors: [fl(0.75, 'small', { w: 0.24, y: 0.4, t: 0.84 }), { h: 1.55 }], ent: 0.36, rail: 0.22, roof: { m: 'lead', inset: 1.7, rise: 0.5, flat: 0xbfc4c0 } }); if (!m.far) for (let y = 0.35; y < 2.2; y += 0.3) m.band(0xbfae9f, [O], y, 0.025, 0.012);
  for (const [z, ry, n] of [[-5.6, N, 3], [6.1, 0, 1]]) m.at(0, z, ry, () => { m.box(st, 4.6, 2.95, 0.6, 0, 0, 0.3, 'ns'); m.at(0, 0.6, 0, () => m.storey(st, -2.3, 2.3, 0, 2.95, (n === 3 ? [-1.35, 0, 1.35] : [0]).map((x) => ({ x, w: 0.95, y: 0.3, t: 2.0, pic: 'bronzeDoor', arch: 1, deep: 0.4, frame: 0.09 })))); m.band(st, [rect(-2.3, 0, 2.3, 0.6)], 2.66, 0.12, 0.1); m.rail(st, [-2.3, 0.55], [2.3, 0.55], 2.95, 0.22, 1.1); m.steps(st, 4, 0.3, 0.9, 5, 0, 0.6); });
}
export const MALL = [
  { id: 'lincoln_memorial', of: 'b19', make: lincoln, phone: 1 }, { id: 'jefferson_memorial', of: 'b9', make: jefferson, phone: 1 }, { id: 'white_house', of: 'b45', takes: ['b1889'], make: whiteHouse, phone: 1 }, { id: 'the_west_wing', name: 'The West Wing', of: 'b1570', make: westWing, phone: 1 }, { id: 'west_colonnade', name: 'West Colonnade', of: 'b1869', make: westColonnade, phone: 1 },
  { id: 'treasury_building', of: 'b37', make: treasury, phone: 1 }, { id: 'national_archives', of: 'b5', make: archives, phone: 1 }, { id: 'national_gallery_west', of: 'b8', make: galleryWest, phone: 1 }, { id: 'national_gallery_east', of: 'b13', make: galleryEast, phone: 1 }, { id: 'natural_history_museum', of: 'b11', make: naturalHistory, phone: 1 },
  { id: 'smithsonian_castle', of: 'b6', make: castle, phone: 1, stone: 0x7d5145 }, { id: 'usda_whitten', of: 'b49', make: whitten, phone: 1 }, { id: 'usda_bridge_west', name: 'Knapp Memorial Arch', x: -21.7, z: 9.7, w: 1.6, d: 7.6, h: 3.7, span: 7.6, make: avenueBridge }, { id: 'usda_bridge_east', name: 'Wilson Memorial Arch', x: 21.4, z: 9.55, w: 1.6, d: 7.8, h: 3.7, span: 7.8, make: avenueBridge },
  { id: 'white_house_east_site', name: 'White House East Site', x: -101.1, z: -212.7, w: 9.4, d: 9.6, h: 1.6, make: eastSite }, { id: 'usda_south', of: 'b41', make: agricultureSouth, phone: 1 }, { id: 'holocaust_museum', of: 'b36', make: holocaust, phone: 1 }, { id: 'bep_main', of: 'b26', make: engraving, phone: 1 }, { id: 'state_dept', of: 'b17', takes: ['b1722'], make: stateDept, phone: 1 }, { id: 'kennedy_center', of: 'b14', make: kennedy, phone: 1 }, { id: 'freer', of: 'b50', make: freer, phone: 1 },
];
