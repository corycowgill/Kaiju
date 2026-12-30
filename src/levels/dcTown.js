// The Washington Monument and its lodge, the banks across from the Treasury, Wah Luck House, CityCenter, the Acacia Building, and the
// terraces of Capitol Hill and Foggy Bottom: brick and painted houses a wall apart, with bays, turrets, iron stairs and bracketed cornices.
// As in dcHill.js: about the middle of each, +x east, +z south, .2 u a metre.
import { along, beam, box, canopy, fl, grow, loft, mansard, office, palace, rect, turn } from './dcOrders.js';

const PI = Math.PI, N = PI, E = PI / 2, W = -PI / 2;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const court = (r) => turn(r, true);

/** The Monument: 169 m of marble, 16.8 m wide at its foot and 10.5 where the point begins. The stone of the years after the war (from 46 m
 *  up) is of another quarry and a shade darker. Eight windows and eight red lamps by the top, a tip of aluminium. */
function monument(m) {
  const H = 33.86, S = 30.48, w = (y) => (y < S ? 1.68 - 0.63 * y / S : 1.05 * (H - 0.06 - y) / (H - S)), sq = (y, o = 0) => { const k = w(y) + o; return rect(-k, -k, k, k); };
  const cut = m.far ? [0, 9.2, S] : [0, 1.6, 3.2, 5.2, 7.2, 9.2, 12, 15, 18, 21, 24, 27.2, S]; cut.forEach((y, i) => { if (i) loft(m, y <= 9.2 ? 'marble' : 'pink', sq(cut[i - 1]), cut[i - 1], sq(y), y); }); loft(m, 'pink', sq(S), S, sq(H - 0.36), H - 0.36);
  loft(m, 0xb9bcbe, sq(H - 0.36), H - 0.36, sq(H - 0.061), H - 0.061); if (m.far) return;
  const line = (y, c, h = 0.02) => loft(m, c, sq(y, 0.012), y, sq(y + h, 0.012), y + h); for (let y = 0.36; y < 9; y += 0.36) line(y, 0xd6d1c6); for (let y = 9.2; y < S - 0.2; y += 0.72) line(y, 0xb9b1a2, 0.024); line(9.18, 0xa9a091, 0.03); line(S, 0xa9a091, 0.03);
  const y0 = S + 0.22, k = w(y0) + 0.004, lean = 1.05 / (H - 0.06 - S); for (const r of [0, E, PI, W]) m.at(0, 0, r, () => { for (const s of [-1, 1]) { const x = s * 0.3, z = (y) => w(y) + 0.014, P = (a, y) => [x + a, y, z(y)]; m.quad(0x14171a, P(-0.1, y0), P(0.1, y0), P(0.1, y0 + 0.16), P(-0.1, y0 + 0.16)); m.box(0xd22a22, 0.07, 0.07, 0.07, x, y0 + 0.42, w(y0 + 0.42) + 0.02, 'n'); } m.box(0xc9c4b8, 0.95, 0.03, 0.06, 0, y0 - 0.05, k - 0.05 * lean, 'nb'); });
}
/** The glass house of 2019 at its foot where the lift's queue is searched: a frame of bronze, fins, a flat dark roof, a passage to the door. */
function screening(m) {
  const st = 0x4a4238, y = 0.92; m.box(st, 1.72, 0.09, 2.6, 0.22, y, 0, '', 0x3c4246); m.box(st, 0.62, 0.07, 1.0, -0.92, 0.74, 0, '', 0x3c4246); m.box(0x9b9a94, 1.72, 0.05, 2.6, 0.22, 0, 0, 'b');
  const R = rect(-0.6, -1.26, 1.04, 1.26); R.forEach((a, i) => along(m, a, R[(i + 1) % 4], (L) => { const n = Math.round(L / 0.42), d = L / n; for (let k = 0; k < n; k++) m.pic(i === 1 && Math.abs(k - (n - 1) / 2) < 1 ? 'glassDoor' : 'storefront', [-L / 2 + k * d, 0], [-L / 2 + (k + 1) * d, 0], 0.05, y); if (!m.far) for (let k = 0; k <= n; k++) m.box(st, 0.03, y, 0.09, -L / 2 + k * d, 0, 0.03, 'tb'); }));
  for (const s of [-1, 1]) m.at(-0.92, s * 0.46, s > 0 ? 0 : PI, () => m.pic('storefront', [-0.31, 0], [0.31, 0], 0, 0.74));
}
/** The Survey Lodge of 1886, from stone the Monument left over: two gabled houses side by side, low, with a chimney. */
function lodge(m) {
  const st = 'granite', t = 0xb9b2a4; for (const [z, d, x0, x1, rf] of [[-1.02, 1.62, -1.3, 1.2, 'tile'], [0.98, 1.7, -1.35, 1.35, 'slate']]) {
    const R = rect(x0, z - d / 2, x1, z + d / 2), F = [{ ...fl(0.78, 'sash', { w: 0.3, y: 0.3, t: 0.86, frame: 0.04, trim: t, sill: 1 }) }]; m.faces([R], 0, { m: st, bay: 0.85, least: 0.7, floors: F }); m.band(t, [R], 0, 0.1, 0.03);
    m.at((x0 + x1) / 2, z, E, () => m.gable(rf, d, 0.62, x1 - x0, 0, 0.78, 0, st, 0.1)); }
  m.box(st, 0.5, 0.74, 0.5, 0, 0, -0.05, 'nsb'); m.box('brick', 0.26, 0.62, 0.26, 0.5, 1.0, -0.16, 'b', 0x3a3230); m.at(1.35, 0.98, E, () => { m.arch('door', 0.36, 0.62, 0, 0.02, 0.03); m.box(t, 0.6, 0.05, 0.3, 0, 0, 0.15, 'nb'); });
}

/** The Park Police's stables on the Mall, 2023: a long low house of pale boards with the sun's panels on its roof, stall doors along it, three wings to the yard, a glazed way in between the two paddocks. */
function stables(m) {
  const st = 'white', y = 0.84, wd = 0x9a7a55, bar = [[-6.7, -2.2, 6.8, 1.0], [-6.6, 1.0, -4.0, 3.2], [-1.4, 1.0, 1.2, 3.4], [4.2, 1.0, 6.6, 2.9], [-0.8, -7.9, 1.2, -2.2]];
  for (const q of bar) m.faces([rect(...q)], 0, { m: st, bay: 0.95, edge: 0.3, least: 0.6, plinth: 0.1, floors: [fl(y, 'small', { w: 0.42, y: 0.34, t: 0.82, pic: 'office' })] });
  m.at(0.05, -0.6, E, () => m.gable('lead', 3.2, 0.66, 13.5, 0, y, 0, st, 0.16)); for (const [x0, z0, x1, z1] of bar.slice(1)) m.gable('lead', x1 - x0, 0.42, z1 - z0 + 0.3, (x0 + x1) / 2, y, (z0 + z1) / 2, st, 0.1);
  const lie = (z) => y + 0.72 - Math.abs(z + 0.6) * 0.66 / 1.6; for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const a = -6.3 + i * 1.06, b = a + 1.0, p = -0.6 + s * 0.22, q = -0.6 + s * 1.5; if (s > 0) m.quad(0x1c2733, [a, lie(q), q], [b, lie(q), q], [b, lie(p), p], [a, lie(p), p]); else m.quad(0x1c2733, [b, lie(q), q], [a, lie(q), q], [a, lie(p), p], [b, lie(p), p]); }
  m.at(0.2, -7.9, N, () => { m.box(wd, 2.2, 0.08, 0.7, 0, y - 0.06, 0.3); for (const s of [-1, 1]) m.box(wd, 0.08, y, 0.08, s * 0.95, 0, 0.58, 'b'); m.pic('glassDoor', [-0.5, 0.02], [0.5, 0.02], 0, 0.72); });
  if (!m.far) m.at(0, -2.2, N, () => { for (const x of [-6, -5, -4, -3, 1.9, 2.9, 3.9, 4.9, 5.9]) { m.box(wd, 0.5, 0.66, 0.05, x, 0, 0.03, 'nb'); m.box(0x23282a, 0.44, 0.22, 0.02, x, 0.38, 0.055, 'nb'); } });
}

// ---------------------------------------------------------------- 15th Street and Pennsylvania Avenue
/** A wall facing +z from x0 to x1 with a bay in it, xa to xb and ya to yb, d deep: n columns in the opening, windows on its back wall. */
function antis(m, st, x0, x1, y0, y1, xa, xb, ya, yb, d, n, r, win, order = 'ionic') {
  const q = (...p) => m.quad(st, ...p), w = (a, b, c, e) => { if (b - a > 1e-3 && e - c > 1e-3) m.wall(st, [a, 0], [b, 0], c, e, a); }; w(x0, xa, y0, y1); w(xb, x1, y0, y1); w(xa, xb, y0, ya); w(xa, xb, yb, y1);
  q([xa, ya, 0], [xa, ya, -d], [xa, yb, -d], [xa, yb, 0]); q([xb, ya, -d], [xb, ya, 0], [xb, yb, 0], [xb, yb, -d]); q([xa, ya, 0], [xb, ya, 0], [xb, ya, -d], [xa, ya, -d]); q([xa, yb, -d], [xb, yb, -d], [xb, yb, 0], [xa, yb, 0]);
  m.face([xa, -d], [xb, -d], ya, { m: st, n: n + 1, least: 0.1, floors: [{ h: yb - ya, win }] }); for (let i = 1; i <= n; i++) m.column(st, xa + (xb - xa) * i / (n + 1), ya, -r * 1.35, yb - ya, r, order);
}
/** Joints of ashlar: thin lines on a wall facing +z. */
const joints = (m, x0, x1, y0, y1, h, c = 0xc6c1b4) => { if (!m.far) for (let y = y0; y < y1; y += h) m.wall(c, [x0, 0.012], [x1, 0.012], y, y + 0.018); };
/** The Riggs Bank, 1899: white granite, one storey as high as three, two Ionic columns under a pediment, a skylight over the hall. */
function riggs(m) {
  const st = 'granite', R = rect(-2.5, -3.9, 2.5, 3.9), Y = 2.78, tall = { w: 0.6, y: 0.24, t: 0.86, pic: 'tall', deep: 0.14, frame: 0.07 };
  m.at(0, 3.9, 0, () => { m.storey(st, -2.5, -0.62, 0, Y, [{ x: -1.52, w: 0.72, y: 0.72, t: 2.3, pic: 'tall', deep: 0.16, frame: 0.09, hood: 1, sill: 1 }]); joints(m, -2.48, -1.98, 0.3, Y - 0.1, 0.3); joints(m, -1.06, -0.62, 0.3, Y - 0.1, 0.3); antis(m, st, -0.62, 2.5, 0, Y, -0.02, 1.9, 0.16, 2.62, 0.62, 2, 0.17, { w: 0.86, y: 0.36, t: 0.98, pic: 'tall', deep: 0.05 });
    m.at(0.94, -0.6, 0, () => { m.box(st, 0.62, 0.86, 0.1, 0, 0.16, 0.05, 'nb'); m.pic('bronzeDoor', [-0.18, 0.11], [0.18, 0.11], 0.16, 0.82); }); m.steps(st, 1.92, 0.16, 0.3, 3, 0.94, 0.0); for (const x of [-0.32, 2.2]) if (!m.far) { m.box(0x23282a, 0.13, 0.3, 0.13, x, 0, 0.2, 'b'); m.cyl(0x23282a, 0.03, 0.03, 0.4, 6, x, 0.3, 0.2); m.lathe('white', [[0.001, 0.68], [0.07, 0.75], [0.001, 0.84]], 6, x, 0.2); } });
  m.faces([R], 0, (i) => (i === 0 ? null : { m: st, n: i === 3 ? 5 : 4, floors: [{ h: Y, win: i === 2 ? { ...tall, w: 0.3 } : tall }], flat: i !== 3 })); m.entablature(st, [R], Y, 0.44, 0.26); const A = grow(R, -0.16), B = Y + 0.44; m.walls(st, [A], B, B + 0.52); m.band(st, [A], B + 0.42, 0.1, 0.06); m.cap(0x7d7368, [A], B + 0.4);
  m.pediment(st, 3.0, 0.5, 0.5, 0.94, B, 3.72, st, st); m.at(0, -0.6, 0, () => m.hip('dark', 2.0, 5.2, B + 0.4, 0.4)); m.flag(0.94, B + 0.5, 3.4, 1.5); m.flag(-1.9, B + 0.5, 3.4, 1.2, 'dcflag');
}
/** American Security and Trust, 1905: the corner bank; six columns let into the side on 15th Street, a hipped roof of old copper. */
function security(m) {
  const st = 'granite', R = rect(-1.85, -3.9, 1.85, 3.9), Y = 2.78, win = { w: 0.74, y: 0.06, t: 0.94, pic: 'tall', deep: 0.05 };
  m.at(0, 3.9, 0, () => { m.storey(st, -1.85, 1.85, 0, Y, [{ x: 0, w: 0.72, y: 0.92, t: 2.4, pic: 'tall', deep: 0.16, frame: 0.09 }]); joints(m, -1.83, -0.5, 0.3, Y - 0.1, 0.3); joints(m, 0.5, 1.83, 0.3, Y - 0.1, 0.3); m.box(st, 0.8, 0.86, 0.14, 0, 0, 0.07, 'nb'); m.pic('bronzeDoor', [-0.22, 0.15], [0.22, 0.15], 0, 0.7); for (const x of [-0.62, 0.62]) if (!m.far) { m.box(0x23282a, 0.12, 0.3, 0.12, x, 0, 0.2, 'b'); m.cyl(0x23282a, 0.03, 0.03, 0.4, 6, x, 0.3, 0.2); m.lathe('white', [[0.001, 0.68], [0.07, 0.75], [0.001, 0.84]], 6, x, 0.2); } });
  m.at(1.85, 0, E, () => { antis(m, st, -3.9, 3.9, 0, Y, -2.7, 2.7, 0.26, 2.62, 0.5, 6, 0.17, win); for (const s of [-1, 1]) { joints(m, Math.min(s * 3.88, s * 2.72), Math.max(s * 3.88, s * 2.72), 0.3, Y - 0.1, 0.3); m.pic('grille', [s * 3.3 - 0.18, 0.02], [s * 3.3 + 0.18, 0.02], 0.6, 1.2); } });
  m.faces([R], 0, (i) => (i < 2 ? null : { m: st, bay: 1.5, floors: [{ h: Y, win: i === 2 ? { ...win, w: 0.3 } : null }], flat: 1 })); m.entablature(st, [R], Y, 0.44, 0.26); const A = grow(R, -0.16), B = Y + 0.44; m.walls(st, [A], B, B + 0.42); m.cap(st, [A], B + 0.42); m.skirt('copper', [A], B + 0.42, 0.95, 0.42, 0x8fa89a, 0.05); m.flag(0.9, B + 0.4, 3.3, 1.3);
}
/** The office house behind the bank, 1905: pale stone, rounded windows below, a mansard's worth of copper before its top storey. */
function securityOffice(m) {
  const st = 'lime', R = rect(-4.4, -2.5, 4.45, 2.3), Y = palace(m, [R], { m: st, bay: 1.0, plinth: 0.2, floors: [fl(1.0, 'arch', { w: 0.56, pic: 'tall' }), fl(0.8, 'sash', { w: 0.42, hood: 1 }), ...many(4, () => fl(0.7, 'sash', { w: 0.42, sill: 1 })), fl(0.72, 'arch', { w: 0.44 })], lines: [0.96, 1.76, 4.52], ent: 0.34, ek: 0.34, flat: 0xc9c6be, parapet: 1 });
  m.at(4.45, -0.1, E, () => { m.box(st, 1.5, 1.2, 0.16, 0, 0, 0.08, 'nb'); m.pic('bronzeDoor', [-0.3, 0.17], [0.3, 0.17], 0, 0.86); }); m.skirt('copper', [rect(-1.8, 0.2, 2.8, 2.1)], Y - 0.1, 0.3, 0.42, 0x8fa89a); m.box(0xdcdad3, 3.6, 0.7, 1.9, 0.6, Y - 0.12, -1.1, 'b'); if (!m.far) { m.box(0x9b9c98, 1.0, 0.4, 0.8, -3.2, Y - 0.12, -0.8, 'b'); m.flag(4.1, Y, 0, 1.4); }
}
/** The Treasury Annex, 1919 (the Freedman's Bank Building): limestone, a rough ground storey, half columns three storeys high, an attic and a copper roof. */
function annex(m) {
  const st = 'lime', R = [[-5.2, 3.7], [5.2, 3.7], [5.2, -2.5], [0.4, -2.5], [0.4, -3.8], [-5.2, -3.8]], g = 1.0, h = 0.78, T = g + 3 * h;
  const Y = palace(m, [R], { m: st, bay: 1.06, edge: 0.55, plinth: 0.2, floors: [fl(g, 'arch', { w: 0.44, pic: 'tall' }), fl(h, 'sashDark', { w: 0.44, y: 0.1, t: 0.94, pic: 'sashDark', deep: 0.1 }), fl(h, 'sashDark', { w: 0.44, y: 0.16, t: 0.9, pic: 'sashDark', deep: 0.1 }), fl(h, 'sashDark', { w: 0.44, y: 0.2, t: 0.88, pic: 'sashDark', deep: 0.1 })], pier: { y: g, t: T, w: 0.3, half: 1 }, only: (i) => (i === 0 || i === 5 ? {} : { pier: { y: g, t: T, w: 0.22, d: 0.06 } }), lines: [g - 0.05], ent: 0.42, ek: 0.28, attic: { h: 0.62, win: 'small' }, rail: m.far ? 0 : 0.18 });
  m.at(0, 0, 0, () => { const A = rect(-4.2, -2.7, 4.2, 2.7); m.skirt('copper', [A], Y, 1.3, 0.55, 0xd9d8d2); }); joints(m.at(0, 3.7, 0, () => joints(m, -5.1, -4.7, 0.3, g, 0.2)), 0, 0, 1, 0, 1);
  for (const [x, z, r] of [[0, 3.7, 0], [-5.2, 0, W]]) m.at(x, z, r, () => { m.box(st, 1.0, 0.94, 0.12, 0, 0, 0.06, 'nb'); m.pic('bronzeDoor', [-0.26, 0.13], [0.26, 0.13], 0, 0.78); }); if (!m.far) m.flag(0, Y, 3.2, 1.6);
}

// ---------------------------------------------------------------- Chinatown, CityCenter, Louisiana Avenue
/** Wah Luck House, 1982: pale concrete; its ends shut walls (the name down one of them), long galleries with lattice rails between, a brick foot, a white roof that overhangs. */
function wahLuck(m) {
  const st = 'pink', b = 0x7a4a3c, x0 = -1.8, x1 = 2.6, z0 = -6.3, z1 = 6.2, g = 0.86, H = 5.7, n = 8, h = (H - g) / n, e = 0.95, lat = 0x9c4236;
  const slab = (ry, X, L, s0) => m.at(X, 0, ry, () => { // a long side, its wall toward +z
    const a = -L / 2, c = L / 2; m.wall(st, [a, 0], [a + e, 0], g, H); m.wall(st, [c - e, 0], [c, 0], g, H); const u = a + e, v = c - e, k = Math.round((v - u) / 1.05), d = (v - u) / k, D = -0.42; m.quad(st, [u, g, 0], [u, g, D], [u, H, D], [u, H, 0]); m.quad(st, [v, g, D], [v, g, 0], [v, H, 0], [v, H, D]);
    for (let f = 0; f < n; f++) { const y = g + f * h; m.box(st, v - u, 0.24, 0.1, (u + v) / 2, y, -0.03, 'ew'); m.quad(st, [u, y + 0.1, 0], [v, y + 0.1, 0], [v, y + 0.1, D], [u, y + 0.1, D]); if (!m.far) { m.wall(0x8d8574, [u, 0.022], [v, 0.022], y + 0.09, y + 0.13); m.box(0xd6c8bc, v - u, 0.03, 0.05, (u + v) / 2, y + 0.33, -0.02, 'ew'); }
      m.wall(0x5b5348, [u, D], [v, D], y, y + h); for (let i = 0; i < k; i++) { const x = u + d * (i + 0.5); m.pic('office', [x - d * 0.4, D + 0.012], [x + d * 0.06, D + 0.012], y + 0.16, y + h - 0.05); m.wall(lat, [x + d * 0.12, D + 0.012], [x + d * 0.36, D + 0.012], y + 0.16, y + h - 0.05); if (i && !m.far) m.box(st, 0.07, h, -D - 0.02, x - d / 2, y, D / 2, 'tbn'); } }
    m.quad(st, [u, H, D], [v, H, D], [v, H, 0], [u, H, 0]); if (!m.far) for (const [p, q] of [[a, a + e], [c - e, c]]) for (let y = g + 0.6; y < H; y += 0.6) m.wall(0xb9a99c, [p, 0.012], [q, 0.012], y, y + 0.018); if (s0 && !m.far) m.pic('wahluck', [a + e * 0.28, 0.014], [a + e * 0.72, 0.014], 3.3, 5.2);
    m.wall(b, [a, -0.16], [c, -0.16], 0, g); for (let i = 0; i <= 8; i++) m.box(st, 0.18, g, 0.18, a + 0.1 + (L - 0.2) * i / 8, 0, -0.1, 'tb'); if (!m.far) for (let i = 0; i < 8; i++) m.pic(i % 3 === 1 ? 'glassDoor' : 'storefront', [a + (L - 0.2) * (i + 0.3) / 8, -0.145], [a + (L - 0.2) * (i + 0.85) / 8, -0.145], 0.06, g - 0.12); m.quad(st, [a, g, -0.16], [c, g, -0.16], [c, g, 0], [a, g, 0]); });
  slab(E, x1, z1 - z0, 1); slab(W, x0, z1 - z0, 0); for (const [z, r] of [[z1, 0], [z0, N]]) m.at((x0 + x1) / 2, z, r, () => { const w = (x1 - x0) / 2; m.wall(st, [-w, 0], [w, 0], g, H); m.wall(b, [-w, -0.02], [w, -0.02], 0, g); m.box(st, 0.34, H - g + 0.3, 0.2, 0.5, g, 0.1, 'nb'); if (!m.far) { for (let y = g + 0.6; y < H; y += 0.6) m.wall(0xb9a99c, [-w, 0.012], [w, 0.012], y, y + 0.018); m.wall(0xb9a99c, [-0.9, 0.012], [-0.88, 0.012], g, H); } });
  const R = rect(x0 - 0.3, z0 - 0.25, x1 + 0.3, z1 + 0.25); loft(m, 'white', R, H + 0.02, grow(R, 0.06), H + 0.26); m.cap('white', [R], H + 0.02, true); m.cap(0xefeeea, [grow(R, 0.06)], H + 0.26); m.box(st, 1.6, 0.6, 1.8, 0, H + 0.26, -3.4, 'b', 0xc9c6be); m.box(st, 0.8, H - 0.2, 2.8, -2.2, 0, -2.3, 'eb', 0xefeeea);
}
/** CityCenter's offices, 2013: a dark shop front two storeys high, then glass in a net of pale frames that stands off it; the corners cut to the passage between. */
const cityOffice = (m, r, e) => {
  const [x0, z0, x1, z1] = box(r), R = rect(x0, z0, x1, z1), g = 1.5, H = (e.hm || 43) / 5 - 0.35, n = Math.round((H - g) / 0.78), h = (H - g) / n, I = grow(R, -0.16); m.faces([I], 0, { m: 0x23272a, bay: 1.2, floors: [{ h: g, win: { w: 0.9, y: 0.04, t: 0.92, pic: ['shop', 'storefront', 'storefront'], deep: 0.05 } }] }); m.band(0xc9cdcc, [R], g - 0.1, 0.1, 0.02); m.cap(0x8f9594, [R], g - 0.1, true);
  for (let i = 0; i < n; i++) m.walls('dark', [I], g + i * h, g + (i + 1) * h); m.cap(0xb9bab4, [R], H + 0.12); m.box(0x8f9594, (x1 - x0) * 0.6, 0.6, (z1 - z0) * 0.5, 0, H + 0.12, 0, 'b'); if (m.far) return;
  I.forEach((a, i) => along(m, a, I[(i + 1) % 4], (L) => { const k = Math.round(L / 0.72); for (let j = 0; j <= k; j++) m.box(0xb4bab8, 0.05, H - g + 0.12, 0.16, -L / 2 + L * j / k, g, 0.08, 'tbn'); for (let f = 0; f <= n; f++) m.box(0xb4bab8, L + 0.3, 0.06, 0.16, 0, g + f * h - 0.03, 0.08, 'nwe'); }));
};
/** Its flats: long panels of pale stone and darker boards, windows that jump from storey to storey, glazed balconies at the corners, shops under them. */
const cityFlats = (m, r, e) => {
  const R = turn(r), H = (e.hm || 40) / 5, g = 1.3, n = Math.round((H - g) / 0.62), h = (H - g) / n; m.faces([R], 0, { m: 'white', bay: 1.4, floors: [{ h: g, win: { w: 0.84, y: 0.04, t: 0.84, pic: ['shop', 'storefront'], deep: 0.12 } }] }); m.band('white', [R], g - 0.12, 0.14, 0.12);
  m.faces([R], g, (i, a, b, L) => ({ m: i % 3 === 1 ? 'buff' : 'white', bay: 0.95, least: 0.6, floors: many(n, (f) => fl(h, { w: 0.44 + (f % 3) * 0.09, y: 0.1, t: 0.94, pic: f % 3 ? 'office' : 'pane', deep: 0.07 }, {}, { line: 0.05, lm: 0xb9b6ac, lk: 0.03 })) }));
  if (!m.far) R.forEach((a, i) => along(m, a, R[(i + 1) % R.length], (L) => { if (L < 3) return; for (const s of [-1, 1]) for (let f = 1; f < n; f += 1) { const y = g + f * h; m.box(0xc9c6bc, 0.9, 0.06, 0.3, s * (L / 2 - 0.55), y, 0.15, 'n'); m.box('pale', 0.88, 0.22, 0.03, s * (L / 2 - 0.55), y + 0.06, 0.28, 'nb'); } })); m.walls('white', [R], H, H + 0.2); m.cap(0x9aa58e, [R], H + 0.1); const [x0, z0, x1, z1] = box(R); m.box(0x9b9c98, (x1 - x0) * 0.4, 0.55, (z1 - z0) * 0.3, x1 * 0.4, H + 0.1, z0 * 0.2, 'b');
};
/** The Acacia Building, 1936: limestone wings on Louisiana Avenue and New Jersey, the door in the slanted one under a square attic; the new glass hall roofed over what was the court. */
function acacia(m) {
  const st = 'lime', R = [[-8.4, 6.5], [-0.9, 6.7], [-0.9, 5.2], [7.0, -1.9], [8.5, -2.4], [7.1, -6.7], [-8.3, -7]], C = [[-3.9, 3.4], [6.3, -5.2], [5.6, -6.2], [-3.9, -6.2]], g = 0.95, h = 0.76, n = 5, T = g + n * h;
  const Y = palace(m, [R, court(C)], { m: st, bay: 1.0, edge: 0.3, plinth: 0.26, floors: [fl(g, 'dark', { w: 0.42 }), ...many(n, () => fl(h, 'dark', { w: 0.42, y: 0.08, t: 0.94 }))], pier: { y: g, t: T, w: 0.18, d: 0.07 }, lines: [g - 0.05], ent: 0.32, ek: 0.18, attic: { h: 0.55, win: 'small', in: 0.2 }, flat: 0xbdb6a6 });
  m.cap('pale', [turn(C)], T - 0.1); if (!m.far) { const P = turn(C), c = [1.0, -3.4]; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; for (let k = 0; k < 5; k++) { const t = k / 5; beam(m, 0xe2e6e4, [a[0] + (b[0] - a[0]) * t, T - 0.05, a[1] + (b[1] - a[1]) * t], [c[0], T - 0.05, c[1]], 0.05, 0.06); } }); }
  along(m, R[2], R[3], (L) => { m.box(st, 3.3, Y + 0.45, 0.24, 0, 0, 0.12, 'nb'); m.box(st, 3.2, Y + 0.42, 3.0, 0, 0, -1.5, 'sb', 0xbdb6a6); m.box(st, 2.2, 0.5, 2.0, 0, Y + 0.42, -1.5, 'b', 0xa9a396); m.at(0, 0.24, 0, () => { m.box(st, 1.7, 1.7, 0.12, 0, 0, 0.06, 'nb'); for (const x of [-0.42, 0, 0.42]) m.pic('bronzeDoor', [x - 0.17, 0.13], [x + 0.17, 0.13], 0.14, 1.05); m.pic('grille', [-0.6, 0.13], [0.6, 0.13], 1.12, 1.56); for (const x of [-1.2, 0, 1.2]) for (let k = 0; k < 4; k++) m.pic('sashDark', [x - 0.2, 0.012], [x + 0.2, 0.012], 1.86 + k * 0.72, 2.42 + k * 0.72); m.steps(st, 2.4, 0.14, 0.5, 3, 0, 0.12); for (const s of [-1, 1]) m.box(st, 0.5, 0.42, 0.9, s * 1.55, 0, 0.5, 'nb'); }); m.flag(0, Y + 0.9, -0.6, 1.8); });
}

// ---------------------------------------------------------------- the garden behind the Castle, and the house by St John's
/** The doors down to the Sackler and the African Art museums, 1987: two houses of granite in the garden, all else is under the ground. One goes by triangles
 *  (grey, six pyramids for a roof), its twin by circles (pink, six domes). */
function garden(m, round) {
  const st = round ? 'pink' : 'granite', tr = round ? 0x9c6a5c : 0x8d9190, cu = round ? 'lead' : 'copper', X = 2.75, Z = 1.9, Y = 1.32, R = rect(-X, -Z, X, Z);
  R.forEach((a, i) => along(m, a, R[(i + 1) % 4], (L) => {
    const n = i % 2 ? 2 : 3, s = L / n, door = i === 0; m.storey(st, -L / 2, L / 2, 0, Y, many(n, (k) => ({ x: -L / 2 + s * (k + 0.5), w: s * 0.5, y: door && k === 1 ? 0.03 : 0.2, t: 1.06, pic: door && k === 1 ? 'glassDoor' : 'grid', arch: !!round, deep: 0.14, frame: 0.05, trim: tr })));
    if (!m.far) { for (let k = 1; k < n; k++) m.box(st, 0.2, Y, 0.1, -L / 2 + s * k, 0, 0.05, 'nb'); if (!round) for (let k = 0; k < n; k++) { const x = -L / 2 + s * (k + 0.5); m.quad(0x39434a, [x - 0.12, 1.19, 0.02], [x, 1.09, 0.02], [x + 0.12, 1.19, 0.02], [x, 1.29, 0.02]); } } }));
  m.band(tr, [R], 0, 0.1, 0.05); m.band(st, [R], Y - 0.02, 0.12, 0.1); m.cap(0xb9b7b0, [R], Y + 0.08);
  for (let i = 0; i < 3; i++) for (const k of [-1, 1]) { const x = (i - 1) * 1.72, z = k * 0.9; if (round) m.lathe(cu, [[0.74, Y + 0.08], [0.74, Y + 0.2], ...many(5, (q) => { const g = (q + 1) / 5 * PI / 2; return [Math.max(0.001, Math.cos(g) * 0.72), Y + 0.2 + Math.sin(g) * 0.42]; })], m.far ? 8 : 16, x, z); else { m.box(st, 1.5, 0.12, 1.5, x, Y + 0.08, z, 'tb'); m.at(x, z, 0, () => m.hip(cu, 1.56, 1.56, Y + 0.2, 0.56)); m.box(0xdfe4e2, 0.12, 0.05, 0.12, x, Y + 0.72, z, 'b'); } }
}
/** The parish house of St John's (Ashburton House, 1836, the front of 1854): four storeys in buff stucco, heavy hoods, a stone porch, a mansard of slate. */
function ashburton(m) {
  const st = 'buff', t = 0xd9c9a8, R = rect(-2.5, -1.4, 2.35, 1.35), Y = palace(m, [R], { m: st, bay: 0.92, plinth: 0.16, floors: [fl(0.72, 'sash', { w: 0.32, y: 0.24, t: 0.88, frame: 0.05, trim: t, hood: 1, sill: 1 }), fl(0.72, 'sash', { w: 0.32, y: 0.14, t: 0.84, frame: 0.05, trim: t, hood: 'ped', sill: 1 }), fl(0.58, 'sash', { w: 0.32, frame: 0.04, trim: t, hood: 1, sill: 1 })], lines: [0.68], ent: 0.24, ek: 0.24, flat: 0x8f8c86 });
  mansard(m, grow(R, -0.05), Y, { inset: 0.3, rise: 0.5, every: 0.92, trim: 'cream', flat: 0x8a8884 }); for (const x of [-2.0, 1.9]) m.box('brick', 0.2, 0.42, 0.5, x, Y + 0.45, 0, 'b', 0x3a3230);
  m.at(0, 1.35, 0, () => { m.box(t, 1.0, 0.1, 0.42, 0, 0, 0.21, 'nb'); for (const x of [-0.4, 0.4]) m.column('cream', x, 0.1, 0.33, 0.6, 0.05, 'doric'); m.box(t, 1.0, 0.1, 0.44, 0, 0.7, 0.22, 'n'); m.pic('door', [-0.16, 0.02], [0.16, 0.02], 0.1, 0.68); });
}

// ---------------------------------------------------------------- the terraces
const PAINT = [0xe6dfcb, 0x8fa3ad, 0xc9b28a, 0x9fae96, 0xb0604c, 0xe9e7e0, 0x6d7b86, 0xd9c7a0, 0xa9b9bd], BRICK = ['brick', 'brick', 'brick', 'brown', 'tanbrick', 'sand', 'brick'], IRON = 0x2b2d2f;
const rnd = (seed) => { let t = seed; return () => { t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
/** One house from x0 to x1, its front on z = 0, D deep: kind 0 a flat front, 1 a bay of three sides, 2 a round bay with a pointed roof, 3 a bay and a mansard. */
function house(m, x0, x1, D, o) {
  const { st, tr, kind, n, side, base, run } = o, w = x1 - x0, B = 0.3, h = 0.56, T = B + n * h, top = T + 0.2, dw = 0.42, xd = side > 0 ? x1 - dw / 2 - 0.02 : x0 + dw / 2 + 0.02, a = side > 0 ? x0 + 0.05 : x0 + dw + 0.04, b = side > 0 ? x1 - dw - 0.04 : x1 - 0.05, sh = { pic: 'sash', deep: 0.05, frame: 0.025, trim: tr }, bay = kind && !m.far && b - a > 0.4;
  const win = (x, y, W = 0.19) => ({ x, w: W, y: y + 0.1, t: y + 0.1 + 0.37, ...sh, sill: 1 }), full = kind === 3 ? n - 1 : n;
  m.wall(base, [x0, 0], [x1, 0], 0, B); if (!bay) m.pic('office', [(a + b) / 2 - 0.12, 0.02], [(a + b) / 2 + 0.12, 0.02], 0.08, 0.25);
  for (let f = 0; f < n; f++) { if (kind === 3 && f === n - 1) break; const y = B + f * h, q = f ? [win(xd, y)] : [{ x: xd, w: 0.2, y, t: y + 0.47, pic: 'door', deep: 0.07, frame: 0.035, trim: tr, hood: 1 }]; if (!bay) for (const x of b - a > 0.62 ? [a + (b - a) * 0.27, a + (b - a) * 0.76] : [(a + b) / 2]) q.push(win(x, y)); m.storey(st, x0, x1, y, y + h, q.sort((s, t) => s.x - t.x)); }
  if (bay) {
    const Y = B + full * h, fr = kind === 2 ? many(m.far ? 3 : 6, (i) => { const g = PI - PI * i / 5; return [(a + b) / 2 + Math.cos(g) * (b - a) / 2, Math.sin(g) * 0.24]; }) : [[a, 0], [a + 0.13, 0.2], [b - 0.13, 0.2], [b, 0]], F = [{ h: B, m: base }, ...many(full, () => ({ h, win: { w: 0.7, abs: 0.17, y: 0.18, t: 0.85, pic: 'sash', deep: 0.04 } }))];
    for (let i = 1; i < fr.length; i++) { const L = Math.hypot(fr[i][0] - fr[i - 1][0], fr[i][1] - fr[i - 1][1]); m.face(fr[i - 1], fr[i], 0, { m: st, n: L > 0.44 ? 2 : 1, least: 0.13, floors: F.map((s) => (s.win && L < 0.24 ? { ...s, win: { ...s.win, abs: Math.min(0.17, L * 0.66) } } : s)) }); }
    const C = [...fr, [b, -0.02], [a, -0.02]]; for (let i = 1; i < fr.length; i++) for (const y of [B - 0.03, Y - 0.06]) along(m, fr[i - 1], fr[i], (L) => m.box(tr, L + 0.02, 0.06, 0.03, 0, y, 0.015, 'nwe'));
    if (kind === 2) { const c = (a + b) / 2, r = (b - a) / 2 + 0.05; m.lathe(st, [[r - 0.05, Y], [r - 0.05, Y + 0.24]], 8, c, -0.08); m.lathe(o.cap, [[r + 0.03, Y + 0.22], [r * 0.55, Y + 0.5], [0.001, Y + 0.86]], 8, c, -0.08); m.cyl(IRON, 0.012, 0.004, 0.16, 4, c, Y + 0.84, -0.08, false); m.cap(tr, [C], Y); } else m.cap(o.cap, [C], Y);
  }
  if (kind === 3) { const y = B + full * h; m.quad(o.cap, [x0, y, 0.03], [x1, y, 0.03], [x1, top, -0.26], [x0, top, -0.26]); m.box(tr, w, 0.07, 0.1, (x0 + x1) / 2, y - 0.05, 0.05, 'n'); const c = (x0 + x1) / 2; m.box(tr, 0.34, 0.46, 0.24, c, y + 0.04, -0.1, 'nb', o.cap); m.pic('sash', [c - 0.12, 0.032], [c + 0.12, 0.032], y + 0.08, y + 0.44); m.quad(tr, [c - 0.22, y + 0.5, 0.04], [c + 0.22, y + 0.5, 0.04], [c, y + 0.62, 0.04], null); } else {
    m.wall(st, [x0, 0], [x1, 0], T, top); m.box(tr, w, 0.07, 0.13, (x0 + x1) / 2, top - 0.07, 0.065, 'n'); m.box(tr, w, 0.03, 0.05, (x0 + x1) / 2, top - 0.2, 0.025, 'n'); if (!m.far) { const k = Math.max(3, Math.round(w / 0.22)); for (let i = 0; i <= k; i++) m.box(tr, 0.035, 0.12, 0.08, x0 + 0.03 + (w - 0.06) * i / k, top - 0.18, 0.04, 'nt'); } }
  // the back: plain, with a lean-to; the roof: tin, a chimney on the party wall, a hatch
  m.face([x1, -D], [x0, -D], 0, { m: st, n: w > 0.95 ? 2 : 1, flat: 1, floors: [{ h: B }, ...many(n, () => ({ h, win: { w: 0.4, abs: 0.2, y: 0.16, t: 0.82, pic: 'sash2' } })), { h: 0.2 }] }); m.quad(o.roof, [x0, top - 0.06, 0], [x1, top - 0.06, 0], [x1, top - 0.16, -D], [x0, top - 0.16, -D]);
  if (!m.far) { for (const z of [-D * 0.28, -D * 0.72]) m.box(st, 0.12, 0.34, 0.26, x1 - 0.06, top - 0.16, z, 'b', 0x4a3a34); m.box(0x9b9c98, 0.24, 0.14, 0.24, (x0 + x1) / 2, top - 0.14, -D * 0.5, 'b');
    // the stair up to the door: iron, open, a rail each side
    m.steps(o.stone ? tr : IRON, 0.24, B, run, 4, xd, 0.0); for (const s of [-1, 1]) { beam(m, IRON, [xd + s * 0.12, B + 0.17, 0.01], [xd + s * 0.12, 0.17, run], 0.014); m.box(IRON, 0.016, 0.19, 0.016, xd + s * 0.12, 0, run, 'b'); } }
  return top;
}
/** A terrace: its houses in runs of two to four alike. */
export const terrace = (m, r, e) => {
  const { w, d } = e, R = rnd(e.seed), set = 0.32, k = Math.max(1, Math.round(w / 1.12)), step = w / k, Z = d / 2 - set, D = d - set; let left = 0, o = null; const tops = [];
  for (let i = 0; i < k; i++) {
    if (!left) { left = 1 + Math.floor(R() * 3.4); const paint = R() < 0.36; o = { st: paint ? PAINT[Math.floor(R() * PAINT.length)] : BRICK[Math.floor(R() * BRICK.length)], tr: [0xe4dfd0, 0xd8d0bc, 0x33403a, 0xc9b9a0, 0xe9e6dd][Math.floor(R() * 5)], kind: [0, 1, 1, 2, 3, 0, 1][Math.floor(R() * 7)], n: R() < 0.55 && e.hm > 9.6 ? 3 : 2, side: R() < 0.5 ? 1 : -1, cap: ['slate', 'slate', 'copper', 'tile'][Math.floor(R() * 4)], stone: R() < 0.3, run: Math.min(0.62, 0.3 + e.room), base: paint ? 'concrete' : 'brown' }; if (o.kind === 3) o.n = 3; } left--;
    o.roof = [0xdcdad4, 0xe6e5e0, 0xb7b5ae, 0x8f4a40, 0xcfcdc6][Math.floor(R() * 5)]; const x0 = -w / 2 + i * step; let t; m.at(0, Z, 0, () => { t = house(m, x0, x0 + step, D, o); }); tops.push([t, o.st]);
  }
  // the walls between, where a roof stands over its neighbour's, and at the two ends
  for (let i = 0; i <= k; i++) { const a = tops[i - 1], b = tops[i], x = -w / 2 + i * step, T0 = a ? a[0] : 0, T1 = b ? b[0] : 0; if (Math.abs(T0 - T1) < 0.01) continue; if (T0 > T1) m.wall(a[1], [x, Z], [x, Z - D], Math.max(0, T1 - 0.17), T0 - 0.04); else m.wall(b[1], [x, Z - D], [x, Z], Math.max(0, T0 - 0.17), T1 - 0.04); if (!a || !b) { if (!m.far && D > 2) m.at(x, Z - D / 2, a ? E : W, () => { const s = a || b; for (const u of [-D * 0.26, D * 0.2]) for (let y = 0.42; y < s[0] - 0.6; y += 0.56) m.pic('sash2', [u - 0.1, 0.014], [u + 0.1, 0.014], y, y + 0.36); }); } }
};
/** [block, x, z, the way it faces, its front, its depth, room before it for the stairs, metres high] */
const ROWS = [
  ['b888',-408.3,-270.7,0.007,3.6,1.5,0.5,10.5], ['b1101',441.4,49,-3.138,1.6,6.4,0,10.5], ['b1229',463.6,30.3,-1.56,1.5,3.2,0,10.5], ['b1250',464.6,108.6,-3.133,6.3,1.6,0,10.5], ['b1253',467.4,20.4,1.083,5.9,2.1,0.5,10.5], ['b1631',452.8,52.7,-3.133,6.9,2.9,0.5,10],
  ['b1632',453.7,72.7,0.002,6,2.7,0.5,10], ['b1633',430.1,70.8,3.135,4.6,6.9,0,10], ['b1634',472.2,33.9,-1.559,5.7,2.8,0.5,10], ['b1636',396.5,101.9,0.22,6.4,3.1,0,10], ['b1637',402.3,69.5,-2.848,3.5,2.3,0.34,10], ['b1690',453.4,-155.5,3.134,5.1,3.4,0,10],
  ['b1691',468.6,-101.4,2.056,7,2.5,0.5,10], ['b1693',464,-76.8,3.136,5.3,2.4,0.5,10], ['b1694',453.1,-96.2,-0.003,4.2,4.1,0.5,10], ['b1695',463.2,-46.4,-1.572,3.7,3.7,0,10], ['b1698',472.9,-127.6,0,2,3.4,0,10], ['b1699',467.2,-134.8,3.141,4,2.7,0.5,10],
  ['b1703',422,-226.6,-0.278,4,3.7,0,10], ['b1709',391.4,-213.7,-1.897,7.8,1.5,0,10], ['b1732',455,57.9,1.585,2.3,3.2,0,9], ['b1782',427.5,88.5,0.484,3.2,3.2,0.5,9], ['b1790',432.1,79.2,0.005,3,3.2,0.5,9], ['b1796',432,110.4,3.137,4.8,5.2,0,9],
  ['b1797',464.4,125.9,0.334,7.5,3.9,0.5,9], ['b1799',386.1,99.6,-1.571,5.9,2.5,0.5,9], ['b1800',401.9,125.7,1.669,4.9,2.5,0.5,9], ['b1801',392.9,109.3,-3.14,9.8,2.7,0,9], ['b1803',423,68,3.132,5.5,3.8,0,9], 
  ['b1828',470.8,-234.1,-1.573,8,4,0.5,9], ['b1836',469.3,-254.5,-0.001,4.8,1.6,0.5,9], ['b1839',464.7,-169.1,0.006,5.8,3.4,0.5,9], ['b1847',465.7,-141.4,-3.118,8.4,2.2,0,9], ['b1848',470.5,-145.5,-0.29,5.4,3.9,0,9], ['b1849',467.5,-146.1,1.779,4.7,2.5,0.31,9],
  ['b1850',474.8,-136.5,3.137,3.4,2,0.5,9], ['b1851',473.9,-143.3,-2.054,5.8,3.4,0,9], ['b1854',470.5,-227.6,-1.563,4.8,3.2,0.5,9], ['b1856',464.1,-234,-1.571,8.4,4.8,0,9], ['b1857',466,-252,-0.005,8.3,3.6,0.5,9], ['fill_b104',438.5,74.5,3.133,5.5,5.5,0.5,10],
  ['fill_b116',400.5,116.5,1.562,5.5,4.2,0.5,10], ['fill_b128',468.5,117.5,-1.58,4,4,0.5,11], ['b1692',463.68,-57.83,-1.552,9.17,4.27,0,11], ['b1853',464.22,-145.9,0.001,5.47,5.02,0,11], ['b1676',390.69,77.34,1.832,9.09,4.64,0.5,11], ['b1827',475.22,-230.63,-1.571,6.46,2.86,0.5,11],
  ['b1730',422.76,91.48,-0.019,4,3.94,0,11], ['b1448',463.97,-83.04,3.128,4.71,5.1,0,11], ['b1787',431.23,85.79,0.473,3.83,5.12,0.5,11], ['b1673',384.67,68.59,-3.134,4.66,2.72,0,11], ['b1635',465.52,18.39,2.663,4.46,4.1,0,11], ['b1445',468.48,-119.02,0.009,10.87,4.66,0,11],
  ['b1458',472.42,-102.28,-2.628,5.53,5.07,0,11], ['b1416',466.61,-184.07,0,10.41,4.26,0,11], ['b1339',422.99,125.97,-1.568,9.76,4.49,0,11], ['b1411',471.22,-192.67,-1.57,8.18,4.56,0.5,11], ['b1240',463.85,55.3,-1.563,9.3,4.64,0,11], ['b1442',468.18,-69.6,0.019,5.64,4.67,0,11],
  ['b1310',394.13,88.47,-2.976,4.48,6.18,0,11], ['b1277',395.34,95.92,0.275,5.1,2.4,0.5,11], ['b1242',463.52,116.63,-1.625,10.29,4.47,0,11], ['b1094',454.42,112.75,1.571,9.91,4.25,0,11], ['b1155',454.66,126.02,1.561,9.97,3.92,0,11], ['b1719',-353.27,-211.58,-1.558,4.06,3.62,0,11],
  ['b1287',395.26,93.49,-2.866,4.5,2.36,0.5,11], ['b1099',442.53,69.32,-3.142,10.45,4.27,0,11], ['b1178',434.88,69.35,-3.141,4.95,4.3,0,11], ['b1220',473.06,122.55,0.325,6.92,4.93,0.5,11], ['b1342',405.19,79.05,-1.307,10.31,4.61,0.5,11], ['b1279',412.19,69.4,3.137,5.31,4.5,0,11],
  ['b1312',426.65,110.4,-1.571,5,2.2,0.16,11], ['b1475',475.41,-46.9,0.004,2.28,4.2,0.5,11], ['b1100',444.4,47.5,-3.138,2.8,3.71,0,11], ['b1400',463.82,-197.05,-1.568,4.14,4.75,0,11], ['b1209',443.17,79.71,0.481,10.61,5.07,0.5,11], ['b1234',474.35,22.9,2.667,2.56,3.83,0,11],
  ['b1264',407.61,88.38,-1.302,7.51,4.33,0.5,11], ['b1470',463.79,-79.58,-3.132,4.1,2.35,0.5,11], ['b1422',472.47,-175.27,-3.142,5.65,3.85,0,11], ['b1217',463.6,110.57,-3.139,4.3,2.23,0.5,11], ['b1440',462.96,-69.85,-1.608,4.99,3.31,0,11], ['b1139',452.27,90.3,-2.662,10.51,3.77,0.5,11],
  ['b1187',434.46,47.78,3.139,10.38,4.25,0,11], ['b1072',442.17,60.5,0.007,7.25,4.19,0,11], ['b1405',463.1,-255.5,-1.569,2.1,3.4,0,11], ['b1065',376.6,69.09,-3.135,3.6,3.6,0,11], ['b1067',427.53,47.5,-3.142,3.46,3.6,0,11], ['b1319',368.44,71.05,-1.581,7.5,4.04,0.43,11],
  ['b1418',463.5,-188.36,-1.571,4.02,4.31,0,11], ['b1257',463.34,21.3,-1.566,3.5,3.73,0,11], ['b1345',409.89,98.14,0.243,3.55,2.33,0.16,11], ['b1137',445.72,109.76,-3.136,10.05,3.94,0,11], ['b1157',437.71,128.98,0,10.09,3.87,0,11], ['b1335',413.1,86.77,1.569,3.85,3.51,0,11],
  ['b1068',447.32,128.97,0.002,9.06,3.88,0,11], ['b1110',437.7,109.93,-3.129,6,4,0,11], ['b1132',450.23,60.54,-0.034,3.07,4,0,11], ['b1109',448.95,69.2,-3.139,2.3,3.2,0,11], ['b1225',466.78,47,-3.14,2.85,3,0,11], ['b1167',429.17,128.99,0.023,7.12,3.88,0,11],
  ['b1208',450.31,76.61,0.492,4.74,4.2,0.5,11], ['b1260',396.79,98.58,0.292,4.27,3.53,0.5,11], ['b1833',471.23,-201.7,-3.142,10.63,4.21,0,11], ['b1434',468.23,-60.91,-3.135,6.26,3.59,0,11], ['b1435',467.37,-84.48,-1.531,3.7,2.06,0,11], ['b1308',412.73,78.47,1.568,5.76,4.14,0,11],
  ['b1087',454.92,69.35,1.581,4.21,3.3,0,11], ['b1326',413.01,92.41,1.582,4.41,3.6,0,11], ['b1328',422.8,115.22,0,3.8,4.65,0,11], ['b1822',474.8,-245.6,0.005,3.62,3.62,0,11], ['b1095',454.92,99.18,1.577,7.16,3,0,11], ['b1239',468.1,60.56,-0.019,2.99,3.82,0,11],
  ['b1825',472.01,-210.87,-0.003,9.11,3.55,0,11], ['b1838',464.9,-202,-1.566,3.5,2.01,0.5,11], ['b1249',475.35,47.51,-3.127,1.8,3.8,0,11], ['b884',-414.55,-274.6,-1.571,3.6,2.51,0.5,11], ['b1275',412.74,96.93,1.721,3.07,2.21,0.5,11], ['b1143',439.83,96.08,-2.672,4.53,2.69,0.5,11],
  ['b1246',463.4,34.52,-1.566,3.35,2.61,0.09,11], ['b1205',444.36,94.27,-2.664,3.12,3.19,0.5,11], ['b890',-419.11,-274.9,0,5.02,3.01,0.5,11], ['b1465',473.63,-61,-3.135,2.85,3.15,0,11], ['b1754',445.45,116,-0.003,10.81,3.23,0,11], ['b1791',431.93,116.13,0,10.85,2.96,0,11],
  ['b1729',431.9,122.87,-3.142,10.8,3.15,0,11], ['b1743',445.45,122.7,-3.141,10.81,2.81,0,11], ['b1780',438.68,122.7,-3.142,2.76,2.81,0,11], ['b1148',440.25,101.7,-0.002,2.2,2.4,0,11], ['b1752',438.69,116.1,-0.007,2.71,2.92,0,11],
];

export const TOWN = [
  { id: 'washington_monument', of: 'b0', make: monument, stone: 0xdcd6c8, top: 33.9, phone: 1 },
  { id: 'monument_screening', name: 'Washington Monument', x: -88.05, z: -32.75, w: 2.5, d: 2.6, h: 1, make: screening, phone: 1 },
  { id: 'park_police_stables', name: 'U.S. Park Police Horse Stables', x: -261.7, z: 6.2, w: 13.5, d: 8, h: 1.5, make: stables, stone: 0xdad7cc },
  { id: 'survey_lodge', of: 'b1565', name: 'Survey Lodge', rot: 0.553, make: lodge, stone: 0xb9b6ae, h: 1.4, phone: 1 },
  { id: 'riggs_national_bank', of: 'b524', name: 'Riggs National Bank', make: riggs }, { id: 'american_security_and_trust_company_buil', of: 'b1726', name: 'American Security and Trust Company Building', make: security },
  { id: 'american_security_building', of: 'b450', name: 'American Security Building', make: securityOffice, hm: 28.5 }, { id: 'treasury_annex', of: 'b818', name: 'Treasury Annex', make: annex, hm: 23.5 },
  { id: 'wah_luck_house', of: 'b421', name: 'Wah Luck House', make: wahLuck, hm: 29 }, { id: 'two_citycenter', of: 'b161', name: 'Two CityCenter', make: cityOffice, hm: 43.5 }, { id: 'the_residences_at_citycenter', of: 'b199', name: 'The Residences at CityCenter', make: cityFlats, hm: 40, takes: [] },
  { id: 'asian_art_museum', of: 'b1859', make: (m) => garden(m, false), phone: 1 }, { id: 'african_art_museum', of: 'b1858', make: (m) => garden(m, true), stone: 0xc9a89a, phone: 1 },
  { id: 'st_johns_church_parish_house', of: 'b823', name: "St. John's Church Parish House", make: ashburton, stone: 0xc2a988, h: 2.8 },
  { id: 'acacia_building', of: 'b528', name: 'Acacia Building', make: acacia, hm: 27 },
  ...ROWS.map(([of, x, z, rot, w, d, room, hm], i) => ({ id: 'block_' + of, of, x, z, rot, w, d, room, hm, h: 2.2, seed: 977 * (i + 3), row: 1, ring: rect(-w / 2, -d / 2, w / 2, d / 2), make: terrace, stone: 0x8b4a3b })),
];
