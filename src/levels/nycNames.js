// Houses of New York with a name that the map had as plain blocks, or not at all: three more playhouses, the Lincoln Tunnel's fan house, the
// Bowery Savings Bank and Pershing Square, the De Lamar mansion, the Bryant Park Studios, the Paley Center, the Peninsula and the University
// Club, Bergdorf Goodman, the Graybar, the Barclay, River House, the Film Center, the Asia Society, Hunter College, the Hyatt in its mirrors.
// Outlines and heights: OpenStreetMap contributors, ODbL 1.0; the rest from photographs. The shows are invented.
import { quads } from './museumCampus.js';
import { Skin, GRID, parkQuarter } from './nycKit.js';
import { ownAt } from './nycOwn.js';
import { onGrid } from './nycCuts.js';
import { marquee, vane, win, cornice, pilaster, balus } from './nycTheatres.js';
import { E, W, N, S, face } from './nycAvenue.js';

const MARBLE = 0xdedad0, BROWN = 0x7c4a3a, US = [0xb22234, 0xf4f0ea, 0x24407c];
/** Courses cut deep, as in a wall of rough stone: lines of shadow round a block. */
const courses = (q, x0, x1, z0, z1, y0, y1, step, c) => { for (let y = y0 + step; y < y1 - 0.02; y += step) q.box(c, x1 - x0 + 0.012, 0.022, z1 - z0 + 0.012, (x0 + x1) / 2, y, (z0 + z1) / 2); };
/** Roof clutter: a tank on its legs, a lift house, a fan. */
const roofs = (q, x, z, y, s = 1) => { q.box(0x8a7f70, 1.1 * s, 0.6 * s, 0.9 * s, x, y, z); q.box('steel', 0.5, 0.3, 0.5, x + 1.1 * s, y, z + 0.5); for (const a of [-1, 1]) for (const b of [-1, 1]) q.box('iron', 0.04, 0.6, 0.04, x - 1.2 * s + a * 0.2, y, z + b * 0.2); q.cyl(0x6e5540, 0.28, 0.28, 0.5, 9, x - 1.2 * s, y + 0.6, z); q.cyl(0x55524c, 0.02, 0.32, 0.18, 9, x - 1.2 * s, y + 1.1, z); };
const slab = (q, h, x0, x1, z0, z1, y, c) => q.box(c, x1 - x0, h, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2);
/** A canopy over a door on two rods, the house's name along its edge. */
const canopy = (q, f, x, w, d, y, c, name, ink = 'gold', h = 0.16) => { q.box(c, w, 0.12, d, x, y, f + d / 2); q.box('warm', w - 0.1, 0.02, d - 0.1, x, y - 0.012, f + d / 2); if (name) q.sign(name, ink, h, x, y + 0.13, f + d - 0.03, 0, { w: w + 0.4, board: 0.02, thick: 0.03 }); for (const s of [-1, 1]) q.limb('bronze', [x + s * w * 0.44, y + 0.1, f + d * 0.85], [x + s * w * 0.44, y + 0.75, f + 0.02], 0.014, 0.014, 4); };
const doors = (q, f, x, w) => q.wall('doors', w, 0.8, x, 0.03, f + 0.02, 0, { n: Math.max(2, Math.round(w / 0.38)) });
/** A hipped roof on a rectangle, flat on top. */
const hip = (q, t, lid, x0, x1, z0, z1, y0, y1, k, edge) => {
  const a = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], b = [[x0 + k, z1 - k], [x1 - k, z1 - k], [x1 - k, z0 + k], [x0 + k, z0 + k]];
  a.forEach((p, i) => { const j = (i + 1) % 4; q.panel(t, [p[0], y0, p[1]], [a[j][0], y0, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]], 2, 1); if (edge) { q.limb(edge, [p[0], y0, p[1]], [b[i][0], y1, b[i][1]], 0.05, 0.05, 4); q.rail(edge, b[i], b[j], y1, 0.2, 0.13, { t: 0.035 }); q.cyl(edge, 0.02, 0.07, 0.42, 5, b[i][0], y1, b[i][1]); } });
  q.lid(lid, x1 - x0 - 2 * k, z1 - z0 - 2 * k, (x0 + x1) / 2, y1, (z0 + z1) / 2);
};

/** The Lincoln Tunnel's fan house on Eleventh Avenue (1937): buff brick, tall louvres between piers, the shafts out of its roof. (+x: the avenue) */
function fans() {
  const q = new Skin(), X = 4, Z = 1.5, H = 4.9, C = 0xc9b48e, D = 0x8f7a58;
  q.bar('buff', -X, X, -Z, Z, 0, H, { top: 'roof', rim: 0.22, rimc: C }); q.bar('granite', -X - 0.04, X + 0.04, -Z - 0.04, Z + 0.04, 0, 0.75, { top: C });
  for (const x of [-2.6, 0, 2.6]) { q.bar('buff', x - 0.95, x + 0.95, -1.05, 1.05, H, 5.9, { top: 'dark' }); q.box(C, 2, 0.12, 2.2, x, 5.9, 0); for (const ry of [N, S]) face(q, ry, (s) => s.wall('louver', 1.6, 0.62, ry === N ? -x : x, H + 0.2, 1.06)); }
  for (const ry of [N, S]) face(q, ry, (s) => { for (let i = 0; i < 6; i++) { const x = -3.25 + i * 1.3; s.wall('louver', 0.82, 2.9, x, 1.25, Z + 0.02); s.box(D, 0.96, 0.08, 0.12, x, 1.17, Z + 0.04); s.box(C, 0.96, 0.12, 0.1, x, 4.15, Z + 0.04); } for (let i = 0; i <= 6; i++) s.box(C, 0.26, 3.7, 0.14, -3.9 + i * 1.3, 0.75, Z + 0.06); });
  for (const ry of [E, W]) face(q, ry, (s) => { for (const x of [-0.72, 0.72]) { s.wall('louver', 0.8, 2.6, x, 1.55, X + 0.02); s.box(C, 0.94, 0.12, 0.1, x, 4.15, X + 0.04); } for (const x of [-1.36, 0, 1.36]) s.box(C, 0.26, 3.7, 0.14, x, 0.75, X + 0.06); if (ry === E) { s.box(0x3c4a44, 1.3, 0.9, 0.04, 0, 0.02, X + 0.06); s.sign('LINCOLN TUNNEL', 'stone', 0.2, 0, 1.12, X + 0.13, 0, { w: 2.2, board: 0.04, thick: 0.05 }); } });
  return q;
}

/** The Walter Kerr (Herbert Krapp, 1921, as the Ritz): tan brick laid in patterns, two iron galleries the width of the house, bulbs under and round everything. (+z: 48th Street) */
function kerr() {
  const q = new Skin(), w = 4.7, d = 6, h = 3.35, f = d / 2, T = 0xc7a878, B = 0x9a835c;
  q.block('buff', w, h, d, 0, 0, 0, 0, { rim: 0.14, rimc: B, s: 'moorish' }); q.block('buff', w - 0.4, 0.95, 2.1, 0, h, -f + 1.2, 0, { rim: 0.1, rimc: B }); q.block('buff', 1.5, 0.45, 1.8, -1.5, h, f - 1, 0, { rim: 0.1, rimc: B });
  q.box(T, w, 0.16, 0.1, 0, 2.95, f + 0.04); q.box(B, w, 0.08, 0.2, 0, h - 0.02, f + 0.04); for (let i = 0; i < 16; i++) q.box(T, 0.17, 0.17, 0.07, -w / 2 + (i + 0.5) * w / 16, 2.7, f + 0.03);
  for (const y of [1.55, 2.2]) { q.box('iron', 3.9, 0.04, 0.42, 0.05, y, f + 0.22); q.rail(0x4a4036, [-1.9, f + 0.42], [2, f + 0.42], y + 0.04, 0.24, 0.1, { t: 0.02 }); for (let i = 0; i < 6; i++) q.limb('iron', [-1.85 + i * 0.76, y - 0.3, f + 0.03], [-1.85 + i * 0.76, y, f + 0.4], 0.018, 0.018, 4); } q.limb('iron', [-1.7, 1.6, f + 0.3], [-0.9, 2.2, f + 0.3], 0.05, 0.05, 4);
  for (let i = 0; i < 4; i++) { win(q, f, -1.45 + i * 0.95, 1.68, 0.26, 0.4, 0x8a7550); q.box('warm', 0.07, 0.11, 0.08, -1.03 + i * 0.95, 2.45, f + 0.08); }
  doors(q, f, 0, 2.5); q.wall('posters', 0.8, 0.66, -1.85, 0.08, f + 0.02, 0, { n: 2 }); q.wall('posters', 0.6, 0.66, 1.75, 0.08, f + 0.02, 0, { n: 1 });
  marquee(q, f, { x: -0.1, w: 3.8, h: 0.2, y: 0.95, d: 0.8, title: 'THE NORTHBOUND TRAIN', ink: 'gold' });
  // (its great sign, on both faces: the name in a frame of coloured bulbs, the show's bill under it)
  const x = w / 2 - 0.12, z = f + 0.62, dot = (i) => ['bulb', 'neon', 'neonblue'][i % 3]; q.box(0x14100e, 0.16, 2.5, 1.05, x, 1.5, z); for (const s of [-1, 1]) { [['THE', 0.13, 'blue'], ['WALTER', 0.24, 'gold'], ['KERR', 0.24, 'gold'], ['THEATRE', 0.17, 'blue']].reduce((y, [t, k, ink]) => (q.sign(t, ink, k, x + s * 0.1, y - k, z, s * E, { w: 0.86, back: 0x14100e }), y - k - 0.05), 3.92); q.wall('posters', 0.8, 1.3, x + s * 0.095, 1.62, z, s * E, { n: 1 }); }
  for (let i = 0; i < 12; i++) for (const v of [-0.53, 0.53]) q.box(dot(i), 0.2, 0.09, 0.07, x, 1.56 + i * 0.21, z + v); for (let i = 0; i < 6; i++) for (const y of [1.5, 3.98]) q.box(dot(i), 0.2, 0.07, 0.09, x, y, z - 0.43 + i * 0.172);
  return q;
}
/** The Broadway Theatre (Eugene De Rosa, 1924), refaced in polished granite with the tower behind it: a corner of lights on 53rd Street. (+x: Broadway, -z: 53rd) */
function broadway() {
  const q = new Skin(), X = 5.45, Z = 1.68, H = 3.35, G = 0x5d4a45;
  q.bar('buff', -X, X, -Z, Z, 0, H - 0.3, { top: 'roof', rim: 0.14 }); q.bar('granite', 2.2, X + 0.02, -Z - 0.02, Z + 0.02, 0, H, { top: 'roof', rim: 0.12, rimc: G }); q.block('buff', 2.6, 0.9, 2.9, -3.8, H - 0.3, 0, 0, { rim: 0.1 });
  face(q, E, (s) => { doors(s, X + 0.02, 0, 2.4); s.box('glass', 2.4, 1.2, 0.03, 0, 1.55, X + 0.03); for (let i = 0; i <= 4; i++) s.box('chrome', 0.03, 1.2, 0.05, -1.2 + i * 0.6, 1.55, X + 0.04); marquee(s, X, { w: 3.1, title: 'MIDNIGHT FERRY', name: 'BROADWAY', ink: 'red', nh: 0.36, d: 1 }); vane(s, X, 1.1, 5.7, 'BROADWAY', 'gold', 0.42); });
  face(q, N, (s) => { for (let i = 0; i < 6; i++) { s.wall('posters', 1, 0.7, 4.1 - i * 1.25, 0.1, Z + 0.02, 0, { n: 2 }); s.box(0x9a835c, 0.1, 2.6, 0.06, 4.7 - i * 1.25, 0.1, Z + 0.02); } for (let i = 0; i < 7; i++) s.arch(0xc7b48e, 0.5, 1.1, 4.3 - i * 0.95, 1.3, Z, 0, 'buff', { frame: 0.08, d: 0.05, n: 6 }); s.sign('BROADWAY', 'lit', 0.34, -3.9, 2.2, Z + 0.12, 0, { w: 2.6, board: 0.06, thick: 0.08 }); doors(s, Z + 0.03, -3.9, 1.4); canopy(s, Z, -3.9, 2.4, 0.6, 0.95, 0x2a2624); });
  return q;
}
/** The Gershwin (Ralph Alswang, 1972), the biggest house on Broadway, folded into the foot of a tower: ribbed concrete over two storeys of glass. (-z: 51st Street, +z: 50th) */
function gershwin() {
  const q = new Skin(), X = 3.25, Z = 6, H = 6.9, C = 0xa29c90, D = 0x7c776c;
  q.bar('panel', -X, X, -Z + 0.5, Z, 0, H, { top: 'roof', rim: 0.16, rimc: C }); q.bar('panel', -X, X, -Z, -Z + 0.5, 2.1, H, { top: null }); q.box(D, 2 * X, 0.12, 0.6, 0, 2.02, -Z + 0.28);
  for (const ry of [N, S]) face(q, ry, (s) => { for (let i = 0; i <= 13; i++) s.box(i % 2 ? C : 0xb5afa2, 0.2, H - 2.3, 0.14, -X + 0.1 + i * (2 * X - 0.2) / 13, 2.2, Z + 0.06); s.box(D, 2 * X, 0.2, 0.2, 0, H - 0.1, Z + 0.06); });
  face(q, N, (s) => { const f = Z - 0.5; s.wall('lobby', 6.3, 1.05, 0, 0.95, f + 0.02, 0, { n: 5 }); s.wall('doors', 3.4, 0.84, 0, 0.03, f + 0.03, 0, { n: 9 }); for (const e of [-1, 1]) { s.wall('posters', 1.2, 0.74, e * 2.45, 0.08, f + 0.03, 0, { n: 3 }); s.box(C, 0.34, 2.1, 0.34, e * (X - 0.17), 0, Z - 0.2); }
    marquee(s, Z - 0.1, { w: 5.6, title: 'THE TIN CROWN', name: 'GERSHWIN THEATRE', ink: 'lit', nameInk: 'gold', nh: 0.26, y: 1.05, h: 0.42, d: 0.95 }); s.box(0x123a2a, 2.2, 3.1, 0.08, 0, 2.7, Z + 0.17); s.wall('posters', 2.05, 2.7, 0, 2.95, Z + 0.225, 0, { n: 1 }); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) s.box('bulb', 0.06, 0.06, 0.06, e * 1.1, 2.8 + i * 0.36, Z + 0.23); });
  face(q, S, (s) => { s.box('dark', 3, 0.9, 0.03, -1, 0.02, Z + 0.02); s.sign('STAGE DOOR', 'lit', 0.13, 1.9, 1, Z + 0.16, 0, { board: 0.03, w: 1 }); s.box(0x3c4a44, 0.4, 0.75, 0.04, 1.9, 0.02, Z + 0.03); });
  roofs(q, 0.4, 1.5, H, 1.2); return q;
}

/** The Paley Center (Philip Johnson, 1991): one thin grey front of granite, a slit of windows up its middle, a tall arch for a door. (+z: 52nd Street) */
function paley() {
  const q = new Skin(), X = 1.75, Z = 2.85, C = 0xbdb9ae, D = 0x9d998e;
  q.bar('ashlar', -X, X, -Z, Z - 0.3, 0, 5.2, { top: 'roof', rim: 0.12, rimc: C }); q.bar('panel', -X, X, Z - 0.6, Z, 0, 5.7, { top: C }); q.bar('panel', -X + 0.35, X - 0.35, Z - 1.5, Z - 0.05, 5.7, 6.2, { top: C });
  face(q, S, (s) => { const f = Z; s.arch(C, 1.2, 1.6, 0, 0.05, f, 0, 'dark', { frame: 0.2, d: 0.14, n: 12 }); s.wall('doors', 0.9, 0.8, 0, 0.05, f + 0.03, 0, { n: 3 }); s.sign('THE PALEY CENTER FOR MEDIA', 'stone', 0.13, 0, 1.84, f + 0.03, 0, { w: 2.6, back: C });
    for (const x of [-1.2, 1.2]) s.wall('lobby', 0.62, 0.8, x, 0.15, f + 0.02, 0, { n: 1 }); s.box(D, 2 * X, 0.08, 0.08, 0, 2.1, f + 0.03); for (const x of [-0.42, 0, 0.42]) { s.box('glass', 0.28, 3.05, 0.03, x, 2.3, f + 0.01); for (let i = 0; i < 6; i++) s.box(C, 0.28, 0.12, 0.04, x, 2.62 + i * 0.5, f + 0.012); } for (const x of [-0.63, -0.21, 0.21, 0.63]) s.box(D, 0.08, 3.15, 0.09, x, 2.25, f + 0.04); for (const x of [-1.25, 1.25]) for (let i = 0; i < 4; i++) win(s, f, x, 2.4 + i * 0.75, 0.24, 0.34, D);
    cornice(s, f, 2 * X, 5.62, C, 0.16); s.box(C, 2 * X - 0.7, 0.09, 0.12, 0, 6.15, f - 0.02); s.flag([0x24407c, 0xf4f0ea, 0x24407c], 1.0, 1.9, f + 0.1, 0.9, 0, { l: 0.55, hh: 0.36 }); });
  return q;
}
/** The Bowery Savings Bank (York & Sawyer, 1923): a doorway like a cathedral's, five storeys high, in sandstone, an office tower over it. (-z: 42nd Street) */
function bowery() {
  const q = new Skin(), X = 3.1, Z = 5.9, C = 0xcbb48c, D = 0xa58f6a;
  q.bar('ashlar', -X, X, -Z, Z, 0, 6.2, { top: 'roof' }); q.bar('limewin', -X + 0.1, X - 0.1, -Z + 0.35, Z - 0.6, 6.2, 13.2, { top: 'roof', rim: 0.2, rimc: C }); q.bar('limewin', -X + 0.55, X - 0.55, -Z + 1.1, Z - 1.6, 13.2, 15, { m: 2, top: null }); hip(q, 'slate', 0x4d5256, -X + 0.45, X - 0.45, -Z + 1, Z - 1.5, 15, 16.2, 1.1);
  face(q, N, (s) => { const f = Z; for (let k = 0; k < 4; k++) s.arch(k % 2 ? D : C, 3.6 - k * 0.34, 4.7 - k * 0.17, 0, 0.05, f + 0.16 - k * 0.045, 0, k === 3 ? 'panes' : 'dark', { frame: 0.17, d: 0.12, n: 14 }); s.wall('grille', 2, 1.15, 0, 0.05, f + 0.09, 0, { n: 3 }); s.box('bronze', 2.4, 0.12, 0.24, 0, 1.22, f + 0.12); s.sign('THE BOWERY SAVINGS BANK', 'stone', 0.2, 0, 5.1, f + 0.03, 0, { w: 4.6, back: C });
    for (const e of [-1, 1]) { for (let k = 0; k < 3; k++) s.cyl(k % 2 ? D : C, 0.06, 0.06, 2.8, 7, e * (1.85 - k * 0.17), 0.05, f + 0.34 - k * 0.07); s.box(C, 0.5, 6.2, 0.12, e * (X - 0.25), 0, f + 0.04); s.arch(D, 0.34, 0.8, e * (X - 0.27), 2, f + 0.1, 0, 'dark', { frame: 0.07, d: 0.05, n: 6 }); }
    for (let i = 0; i < 14; i++) s.arch(D, 0.26, 0.3, -X + 0.22 + i * (2 * X - 0.44) / 13, 5.5, f + 0.03, 0, C, { frame: 0.05, d: 0.1, n: 5 }); s.box(C, 2 * X + 0.1, 0.14, 0.3, 0, 5.88, f + 0.08); for (let i = 0; i < 9; i++) s.arch(D, 0.34, 0.75, -2.35 + i * 0.5875, 12.3, f - 0.35, 0, 'dark', { frame: 0.08, d: 0.08, n: 6 }); s.box(D, 2 * X, 0.12, 0.2, 0, 13.1, f - 0.28); });
  return q;
}
/** Hunter College's North Building (Shreve, Lamb & Harmon with Harrison & Fouilhoux, 1940): pale stone and glass in long bands, a slab of sixteen storeys between
 *  two lower wings, a forecourt with steps on Park Avenue. (-x: Park Avenue, +z: 68th Street) */
function northHall() {
  const q = new Skin(), X = 9.5, Z = 6.1, C = 0xd2ccbe, D = 0x9d988c, xw = -X + 1.7, H = 14.1, L = 7;
  q.bar('whitewin', xw, X, -Z, Z, 0, L, { top: 'roof', rim: 0.16, rimc: C }); q.bar('whitewin', xw - 0.7, 6.2, -3.5, 3.5, L, H, { top: 'roof', rim: 0.2, rimc: C }); q.bar('panel', -2.4, 1.8, -2, 2, H, 15.1, { top: 'roof', rim: 0.1 }); q.bar('panel', xw - 0.7, xw, -3.5, 3.5, 0, L, { top: null });
  const bands = (s, hw, f, y0, y1, k, ox = 0) => { for (let i = 0; i <= k; i++) s.box(i % 2 ? C : 0xc6c0b2, 2 * hw + 0.06, 0.16, 0.08, ox, y0 + (y1 - y0) * i / k, f + 0.03); };
  for (const [ry, e] of [[N, 1], [S, -1]]) face(q, ry, (s) => { const m = (X - xw) / 2, ox = -e * (xw + X) / 2; bands(s, m, Z, 1.7, L - 0.1, 7, ox); s.bar('ashlar', ox - m, ox + m, Z, Z + 0.05, 0, 1.3, { top: C }); for (let i = 0; i < 9; i++) { const x = ox - m + (i + 0.5) * 2 * m / 9; if (i === 4) { s.wall('doors', 1.3, 0.86, x, 0.03, Z + 0.07, 0, { n: 4 }); s.box(D, 1.7, 0.1, 0.6, x, 1.02, Z + 0.3); } else s.wall('lobby', 1.3, 0.72, x, 0.3, Z + 0.07, 0, { n: 2 }); } bands(s, (6.2 - xw + 0.7) / 2, 3.5, L + 0.5, H - 0.1, 7, -e * (6.2 + xw - 0.7) / 2); });
  face(q, E, (s) => { bands(s, Z, X, 1.7, L - 0.1, 7); s.bar('ashlar', -Z, Z, X, X + 0.05, 0, 1.3, { top: C }); for (let i = 0; i < 6; i++) s.wall('lobby', 1.3, 0.72, -5 + i * 2, 0.3, X + 0.07, 0, { n: 2 }); });
  // Park Avenue: the end of the slab, a tall window of five bays over the doors; the forecourt with its steps, walls and flags
  face(q, W, (s) => { const f = -xw + 0.7; s.box('glass', 4.2, 3.4, 0.04, 0, 1.5, f + 0.02); for (let i = 0; i <= 5; i++) s.box(C, 0.16, 3.6, 0.2, -2.1 + i * 0.84, 1.4, f + 0.09); for (let k = 0; k < 4; k++) s.box(0x6c706e, 4.2, 0.04, 0.06, 0, 2.1 + k * 0.7, f + 0.05); s.box(C, 4.9, 0.3, 0.3, 0, 5, f + 0.1); s.sign('HUNTER COLLEGE', 'dark', 0.24, 0, 5.03, f + 0.27, 0, { w: 3 });
    s.wall('doors', 3.8, 0.9, 0, 0.3, f + 0.05, 0, { n: 9 }); s.box(D, 4.5, 0.12, 0.8, 0, 1.3, f + 0.4); bands(s, 3.5, f, 5.6, H - 0.1, 12); for (const e of [-1, 1]) { s.bar('ashlar', e * 4.8 - 1.3, e * 4.8 + 1.3, f - 0.68, f - 0.62, 0, 1.3, { top: C }); bands(s, 1.3, f - 0.7, 1.7, L - 0.1, 7, e * 4.8); s.box(D, 0.24, 0.55, 1.0, e * 2.75, 0, f + 0.5); s.box(D, 2.5, 0.42, 0.9, e * 4.6, 0, f - 0.05); s.box(0x4c7034, 2.3, 0.2, 0.7, e * 4.6, 0.42, f - 0.05); }
    s.box(D, 5.2, 0.1, 1.05, 0, 0, f + 0.5).box(0xaaa598, 5.2, 0.1, 0.8, 0, 0.1, f + 0.4).box(D, 5.2, 0.1, 0.55, 0, 0.2, f + 0.28); });
  for (const z of [-2.9, 2.9]) q.flag(z < 0 ? US : [0x4b2e83, 0xf4f0ea], xw - 1.5, 0.5, z, 2.2, 0.5, { l: 0.9 });
  roofs(q, 4.4, 1.2, H); roofs(q, 7.6, 3.2, L, 1.1); return q;
}
/** The Pershing Square Building (York & Sawyer, 1923) beside it: tan brick over arches of two stones, coloured tile high up. (-z: 42nd Street, -x: Park Avenue) */
function pershing() {
  const q = new Skin(), X = 3.8, Z = 5.9, C = 0xc9b28a, D = 0x94714f;
  q.bar('ashlar', -X, X, -Z, Z, 0, 4.2, { top: 'roof' }); q.bar('buffwin', -X + 0.06, X - 0.06, -Z + 0.06, Z - 0.06, 4.2, 14.4, { top: 'roof', rim: 0.2, rimc: C, ribs: 1.9, rc: 0xb0946c, rd: 0.06, rw: 0.22 }); q.bar('buffwin', -X + 0.5, X - 0.5, -Z + 0.9, Z - 0.6, 14.4, 18.6, { top: 'roof', rim: 0.2, rimc: C }); q.bar('buffwin', -X + 1.1, X - 1.1, -Z + 1.9, Z - 1.6, 18.6, 20.6, { top: 'slate', rim: 0.16, rimc: C });
  const side = (s, f, hw, n) => {
    for (let i = 0; i < n; i++) { const x = -hw + (i + 0.5) * 2 * hw / n, w = 2 * hw / n * 0.66, mid = i === n >> 1; s.arch(C, w, 3.2, x, 0.1, f + 0.02, 0, 'panes', { frame: 0.2, d: 0.14, n: 12 }); for (let k = 1; k < 9; k += 2) { const a = Math.PI * (k + 0.5) / 9, r = w / 2 + 0.1; s.box(D, 0.14, 0.18, 0.04, x + Math.cos(a) * r, 3.22 - w / 2 + Math.sin(a) * r, f + 0.17); } s.wall(mid ? 'doors' : 'shops', w * 0.96, 0.82, x, 0.06, f + 0.05, 0, { n: mid ? 4 : 1 }); s.box('bronze', w, 0.07, 0.08, x, 0.9, f + 0.08); }
    for (let i = 0, m = Math.round(hw * 2 / 0.42); i < m; i++) s.arch(D, 0.26, 0.28, -hw + (i + 0.5) * 2 * hw / m, 3.72, f + 0.01, 0, C, { frame: 0.05, d: 0.1, n: 5 }); s.box(C, 2 * hw + 0.1, 0.14, 0.24, 0, 4.12, f + 0.06); s.box(0x3f6f7a, 2 * hw - 0.2, 0.12, 0.05, 0, 13.6, f - 0.03); s.box(0xb8863c, 2 * hw - 0.2, 0.12, 0.05, 0, 14.2, f - 0.03);
  };
  face(q, N, (s) => { side(s, Z, X, 3); s.sign('PERSHING SQUARE', 'gold', 0.18, 0, 0.98, Z + 0.14, 0, { w: 1.7 }); }); face(q, W, (s) => side(s, X, Z, 5)); face(q, S, (s) => side(s, Z, X, 3)); roofs(q, 0.6, 0.4, 20.6); return q;
}
/** The De Lamar mansion (C. P. H. Gilbert, 1905), Poland's consulate: banded granite with balconies, a mansard nearly half its height, crests of copper. (-x: Madison Avenue, +z: 37th Street) */
function delamar() {
  const q = new Skin(), X = 2.9, Z = 1.52, H = 3.7, C = 0xb3b1ab, D = 0x8b8983, G = 'verdigris', wings = [[-X, -1.05], [1.05, X]];
  q.bar('ashlar', -X, X, -Z, Z - 0.16, 0, H, { top: 'roof' }); courses(q, -X, X, -Z, Z - 0.16, 0.1, H - 0.4, 0.2, D); for (const [a, b] of wings) { q.bar('ashlar', a, b, Z - 0.3, Z, 0, H, { top: 'roof' }); courses(q, a, b, Z - 0.3, Z, 0.1, H - 0.4, 0.2, D); }
  slab(q, 0.12, -X - 0.1, X + 0.1, -Z, Z + 0.1, 1.18, C); slab(q, 0.1, -X - 0.08, X + 0.08, -Z, Z + 0.08, 2.75, C); slab(q, 0.2, -X - 0.2, X + 0.2, -Z, Z + 0.2, 3.2, C); slab(q, 0.12, -X - 0.28, X + 0.28, -Z, Z + 0.28, 3.4, C);
  hip(q, 'slate', 0x5c6064, -1.05, 1.05, -Z + 0.05, Z - 0.2, H - 0.1, 5, 0.42, G); for (const [a, b] of wings) hip(q, 'slate', 0x5c6064, a, b, -Z, Z, H - 0.1, 5.85, 0.36, G); // (a tall roof on each pavilion, a lower between them)
  const dorm = (s, x, f, k = 1) => { s.box(C, 0.52 * k, 0.72 * k, 0.4, x, H, f - 0.2); s.box('glass', 0.28 * k, 0.46 * k, 0.02, x, H + 0.1, f + 0.01); s.arch(C, 0.36 * k, 0.32 * k, x, H + 0.66 * k, f - 0.06, 0, D, { frame: 0.09, d: 0.1, n: 6 }); for (const e of [-1, 1]) s.box(C, 0.09, 0.8 * k, 0.12, x + e * 0.29 * k, H, f + 0.02); };
  const floor = (s, x, f, w = 0.4) => { win(s, f, x, 0.32, w, 0.58, C, { head: 1 }); win(s, f, x, 1.5, w, 1, C, { head: 2 }); win(s, f, x, 2.86, w * 0.9, 0.3, C); s.box(C, w + 0.36, 0.09, 0.26, x, 1.3, f + 0.12); s.rail(C, [x - w / 2 - 0.14, f + 0.2], [x + w / 2 + 0.14, f + 0.2], 1.38, 0.15, 0.09, { t: 0.04 }); };
  face(q, S, (s) => { for (const x of [-1.95, 1.95]) { floor(s, x - 0.4, Z); floor(s, x + 0.4, Z); dorm(s, x, Z, 1.15); } for (const x of [-0.6, 0.6]) floor(s, x, Z - 0.16); for (const x of [-0.55, 0.55]) dorm(s, x, Z - 0.16, 0.85); s.arch(C, 0.62, 1.1, 0, 0.05, Z - 0.14, 0, 'grille', { frame: 0.12, d: 0.14, n: 8 }); s.steps(C, 0.9, 0.16, 0.3, 2, 0, Z - 0.1); s.rail('iron', [-1, Z + 0.35], [1, Z + 0.35], 0, 0.5, 0.09, { t: 0.02 }); s.flag([0xf4f0ea, 0xc8202a], 0.75, 1.9, Z + 0.05, 1.1, 0.5, { l: 0.7, hh: 0.44 }); s.flag([0x24407c], 1.1, 1.9, Z + 0.05, 1, 0.5, { l: 0.65, hh: 0.42 }); });
  face(q, W, (s) => { for (const x of [-0.85, 0, 0.85]) floor(s, x, X, 0.38); dorm(s, 0, X, 1.35); for (const x of [-1, 1]) dorm(s, x, X, 0.8); });
  return q;
}
/** The Bryant Park Studios (Charles A. Rich, 1901): pink brick and pale stone, painters' windows two storeys high to the north light. (-z: 40th Street, -x: Sixth Avenue) */
function studios() {
  const q = new Skin(), X = 3.45, Z = 5.95, z1 = 0.6, H = 8.7, C = 0xd8cbb0, P = 0xa9604c, I = 0x3f4a44;
  q.bar('brick', -X, X, -Z, z1, 0, H, { top: 'roof' }); q.bar('brickwin', -X + 0.2, X, z1, Z, 0, 5.2, { top: 'roof', rim: 0.16, rimc: C }); q.bar('ashlar', -X - 0.03, X + 0.03, -Z - 0.03, z1 + 0.03, 0, 1.3, { top: C });
  const side = (s, f, hw, n, big, o = 0) => {
    const st = 2 * hw / n, pier = (i) => o + Math.max(-hw + 0.1, Math.min(hw - 0.1, -hw + i * st));
    for (let i = 0; i < n; i++) {
      const x = o - hw + (i + 0.5) * st, door = big && i === n >> 1; s.wall(door ? 'doors' : 'shops', st - 0.26, 0.84, x, 0.04, f + 0.05, 0, { n: door ? 3 : 1 }); s.arch(C, st * 0.46, 0.78, x, 7.72, f + 0.01, 0, 'glass', { frame: 0.1, d: 0.08, n: 7 });
      for (let j = 0; j < 3; j++) { const y = 1.55 + j * 2.1; if (big) { s.box(C, st - 0.2, 1.72, 0.06, x, y - 0.06, f + 0.02); s.box('glasslt', st - 0.42, 1.5, 0.03, x, y + 0.04, f + 0.045); for (const e of [-1, 0, 1]) s.box(I, 0.035, 1.5, 0.05, x + e * (st - 0.42) / 3.2, y + 0.04, f + 0.05); for (const v of [0.45, 0.98]) s.box(I, st - 0.42, 0.035, 0.05, x, y + v, f + 0.05); } else for (const v of [0.1, 1.12]) win(s, f, x, y + v, 0.36, 0.6, C, { head: 1 }); s.box(C, st, 0.1, 0.14, x, y + 1.72, f + 0.05); }
    }
    for (let i = 0; i <= n; i++) { s.box(P, 0.18, 6.6, 0.12, pier(i), 1.4, f + 0.05); for (let j = 0; j < 8; j++) s.box(C, 0.2, 0.16, 0.13, pier(i), 1.6 + j * 0.8, f + 0.055); } cornice(s, f, 2 * hw + 0.1, H - 0.05, C, 0.42, o);
  };
  face(q, N, (s) => { side(s, Z, X, 4, true); s.sign('BRYANT PARK STUDIOS', 'gold', 0.16, 0, 1.06, Z + 0.08, 0, { w: 2.4 }); }); face(q, W, (s) => side(s, X, (Z + z1) / 2, 5, false, -(Z - z1) / 2)); hip(q, 'slate', 'roof', -X + 0.1, X - 0.1, -Z + 0.1, z1 - 0.1, H, H + 1.1, 0.5, I); face(q, N, (s) => { for (const x of [-1.7, 0, 1.7]) s.panel('panes', [x - 0.65, H + 0.12, Z - 0.13], [x + 0.65, H + 0.12, Z - 0.13], [x + 0.65, H + 1, Z - 0.52], [x - 0.65, H + 1, Z - 0.52]); }); return q;
}
/** The Peninsula (Hiss and Weekes, 1905, as the Gotham): limestone, rusticated for four floors, its cornice green with age. (+x: Fifth Avenue, -z: 55th Street) */
function peninsula() {
  const q = new Skin(), X = 3.8, Z = 3.2, C = 0xc9c0ac, D = 0x9a927f, G = 'verdigris', H = 14.2;
  q.bar('ashlar', -X, X, -Z, Z, 0, 3.6, { top: 'roof' }); courses(q, -X, X, -Z, Z, 0.95, 3.2, 0.26, D); q.bar('limewin', -X + 0.06, X - 0.06, -Z + 0.06, Z - 0.06, 3.6, H, { m: 15, top: 'roof' }); slab(q, 0.12, -X, X, -Z, Z, 11.6, C);
  slab(q, 0.24, -X - 0.24, X + 0.24, -Z - 0.24, Z + 0.24, 3.5, C); slab(q, 0.22, -X - 0.1, X + 0.1, -Z - 0.1, Z + 0.1, H - 0.4, C); slab(q, 0.2, -X - 0.42, X + 0.42, -Z - 0.42, Z + 0.42, H, G); slab(q, 0.12, -X - 0.5, X + 0.5, -Z - 0.5, Z + 0.5, H + 0.2, G);
  const side = (s, f, hw, n, door) => {
    const st = 2 * hw / n;
    for (let i = 0; i < n; i++) { const x = -hw + (i + 0.5) * st; if (door && i === n >> 1) { s.wall('doors', st * 0.8, 0.86, x, 0.05, f + 0.02, 0, { n: 3 }); for (const e of [-1, 1]) s.column(C, x + e * st * 0.55, f + 0.3, 0, 1.25, 0.09, 'cor', 8); s.box(C, st * 1.5, 0.2, 0.5, x, 1.25, f + 0.25); } else { s.wall('shops', st * 0.78, 0.84, x, 0.05, f + 0.02, 0, { n: 1 }); s.arch(C, st * 0.42, 0.86, x, 1.12, f, 0, 'glass', { frame: 0.12, d: 0.07, n: 8 }); } win(s, f, x, 2.22, st * 0.34, 0.5, C, { head: 1 }); s.box(D, 0.2, 0.2, 0.12, x, 2.02, f + 0.06); }
    for (let i = 0, m = Math.round(hw * 2 / 0.34); i < m; i++) s.box(G, 0.12, 0.2, 0.36, -hw + (i + 0.5) * 2 * hw / m, H - 0.18, f + 0.18); for (let i = 0; i < n; i += 2) { const x = -hw + (i + 0.5) * st; s.box(C, st * 0.8, 0.1, 0.34, x, 4.4, f + 0.12); s.rail(C, [x - st * 0.38, f + 0.26], [x + st * 0.38, f + 0.26], 4.5, 0.2, 0.1, { t: 0.04 }); win(s, f - 0.05, x, 4.52, st * 0.32, 0.66, C, { head: 2 }); }
  };
  face(q, E, (s) => { side(s, X, Z, 5); s.sign('PENINSULA', 'stone', 0.24, 0, 3.0, X + 0.03, 0, { w: 4.6, gap: 1.7, back: C }); s.flag([0xd8a92c], 1.2, 2.3, X + 0.1, 1.2, 0, { l: 0.5, hh: 0.8 }); }); face(q, N, (s) => { side(s, Z, X, 6, true); s.flag(US, 1.4, 1.7, Z + 0.45, 1.1, 0.3, { l: 0.7 }); s.sign('THE PENINSULA', 'gold', 0.15, 0.64, 1.28, Z + 0.52, 0, { w: 1.8 }); });
  q.bar('panes', -1.6, 1.6, -1.6, 0.6, H + 0.3, H + 0.95, { top: 'glass' }); q.box(C, 0.8, 1.2, 1, 2.3, H + 0.3, 1.5); return q;
}
/** The University Club (Charles McKim, 1899): a Florentine palace of pink granite, three storeys that hide nine, the colleges' shields between the windows. (+x: Fifth Avenue, +z: 54th Street) */
function university() {
  const q = new Skin(), X = 5.2, Z = 2.75, H = 7, C = 0xc2ab9c, D = 0x96806f, T = [0.1, 2.5, 4.65];
  q.bar('ashlar', -X, X, -Z, Z, 0, H, { top: 'roof' }); courses(q, -X, X, -Z, Z, 0, 6.5, 0.2, D); for (const y of [2.42, 4.55]) slab(q, 0.13, -X - 0.1, X + 0.1, -Z - 0.1, Z + 0.1, y, C);
  const side = (s, f, hw, n) => {
    const st = 2 * hw / n;
    for (let i = 0; i < n; i++) {
      const x = -hw + (i + 0.5) * st; if (i) for (const y of [3.6, 5.6]) { s.box(0xe2dccd, 0.24, 0.32, 0.05, x - st / 2, y, f + 0.03); s.box(D, 0.1, 0.16, 0.06, x - st / 2, y + 0.08, f + 0.04); }
      for (let j = 0; j < 3; j++) { if (j === 0 && i === n >> 1 && n > 5) { s.arch(C, 0.72, 1.55, x, 0.05, f, 0, 'grille', { frame: 0.18, d: 0.2, n: 9 }); for (const e of [-1, 1]) s.column(C, x + e * 0.66, f + 0.26, 0, 1.7, 0.09, 'doric', 8); s.box(C, 1.7, 0.18, 0.44, x, 1.72, f + 0.2); continue; } s.arch(C, st * 0.42, [1.35, 1.45, 1.2][j], x, T[j] + 0.18, f, 0, 'glass', { frame: 0.13, d: 0.08, n: 8 }); s.box(D, 0.03, [1.2, 1.3, 1][j], 0.04, x, T[j] + 0.2, f + 0.02); win(s, f, x, T[j] + 1.68, st * 0.24, 0.24, C); if (j === 1) { s.box(C, st * 0.72, 0.07, 0.24, x, T[j] + 0.05, f + 0.1); s.rail(C, [x - st * 0.34, f + 0.2], [x + st * 0.34, f + 0.2], T[j] + 0.12, 0.16, 0.08, { t: 0.035 }); } }
    }
    cornice(s, f, 2 * hw + 0.3, H - 0.05, C, 0.44); balus(s, f, 2 * hw, H + 0.1, C);
  };
  face(q, S, (s) => { side(s, Z, X, 7); s.flag(US, -0.75, 2.3, Z + 0.1, 1.3, -0.2, { l: 0.8 }); }); face(q, E, (s) => side(s, X, Z, 5)); face(q, N, (s) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) win(s, Z, -4.5 + i * 1.28, 0.9 + j * 1.5, 0.36, 0.6, C); }); return q;
}
/** Bergdorf Goodman (Buchman & Kahn, 1928): seven houses in one front of white marble, the top floors back behind terraces under steep roofs. (+x: Fifth Avenue, -z: 58th Street, +z: 57th) */
function bergdorf() {
  const q = new Skin(), X = 4.05, Z = 5.95, C = MARBLE, D = 0xb9b4a8, H = 6.7, SHORT = [1.9, 1.4, 1.5, 1.4, 1.9];
  q.bar('travertine', -X, X, -Z, Z, 0, H, { top: 'roof', rim: 0.2, rimc: C }); q.bar('whitewin', -X + 0.2, X - 0.8, -Z + 0.8, Z - 0.8, H, 7.9, { m: 2, top: 'roof', rim: 0.12, rimc: C });
  const side = (s, f, hw, bays) => {
    let u = -hw;
    for (const b of bays) {
      const x = u + b / 2, n = b > 2 ? 3 : 2, st = (b - 0.3) / n; u += b; s.box(D, 0.05, H, 0.05, u - 0.02, 0, f + 0.02); s.box('dark', b - 0.24, 1.1, 0.02, x, 0.04, f + 0.012); s.wall(b > 2 ? 'lobby' : 'shops', b - 0.36, 0.98, x, 0.08, f + 0.03, 0, { n: b > 2 ? 2 : 1 }); s.box('bronze', b - 0.3, 0.06, 0.08, x, 1.08, f + 0.04);
      for (let k = 0; k < n; k++) { const v = x + (k - (n - 1) / 2) * st; s.arch(C, st * 0.5, 0.78, v, 1.53, f, 0, 'glass', { frame: 0.07, d: 0.05, n: 6 }); for (let j = 1; j < 5; j++) { const y = 1.55 + j * 0.92; s.box('glass', st * 0.5, 0.6, 0.02, v, y, f + 0.014); s.box(D, st * 0.6, 0.05, 0.06, v, y - 0.05, f + 0.03); s.box(D, 0.02, 0.6, 0.03, v, y, f + 0.02); } if (k) s.box(C, 0.12, 4.4, 0.06, x + (k - n / 2) * st, 1.5, f + 0.03); }
    }
    for (const y of [1.32, 5.98]) s.box(C, 2 * hw + 0.04, 0.12, 0.16, 0, y, f + 0.05);
  };
  face(q, E, (s) => { side(s, X, Z, [1.9, 1.5, 1.5, 2.1, 1.5, 1.5, 1.9]); s.box(C, 2.1, 3, 0.1, 0, 0, X + 0.04); courses(s, -1.05, 1.05, X, X + 0.09, 0, 2.9, 0.26, D); s.arch(C, 1.05, 1.75, 0, 0.05, X + 0.09, 0, 'panes', { frame: 0.18, d: 0.08, n: 12 }); s.wall('doors', 0.9, 0.86, 0, 0.05, X + 0.13, 0, { n: 3 }); s.box(C, 0.2, 0.34, 0.14, 0, 1.78, X + 0.12); s.box(0x3f5148, 1.24, 0.62, 0.06, 0, 2.16, X + 0.12); s.box(0xc9c5ba, 1.14, 0.52, 0.06, 0, 2.21, X + 0.13); s.sign('BERGDORF', 'stone', 0.18, 0, 2.47, X + 0.172, 0, { w: 1, back: 0xc9c5ba }); s.sign('GOODMAN', 'stone', 0.18, 0, 2.26, X + 0.172, 0, { w: 0.94, back: 0xc9c5ba }); for (const e of [-0.82, 0.82]) s.arch(C, 0.2, 0.32, e, 2.3, X + 0.09, 0, 'dark', { frame: 0.06, d: 0.05, n: 8 }); for (let i = 0; i < 4; i++) s.flag([0x6f4a86, 0xe9e4d8], -3.6 + i * 2.4, 1.5, X + 0.1, 1, 0.2, { l: 0.5, hh: 0.34 }); }); face(q, N, (s) => { side(s, Z, X, SHORT); s.sign('BERGDORF GOODMAN', 'gold', 0.18, 0, 1.16, Z + 0.1, 0, { w: 2.6 }); }); face(q, S, (s) => side(s, Z, X, SHORT));
  for (const [x0, z0, z2, y] of [[-1.6, -Z + 0.9, -2.6, 9.1], [-1.2, -1.8, 1.8, 8.8], [-1.6, 2.6, Z - 0.9, 9.1]]) hip(q, 'copper', 0x6d8f82, x0, X - 0.9, z0, z2, 7.9, y, 0.6); roofs(q, -2.7, 0, 7.9); return q;
}
/** The Graybar (Sloan & Robertson, 1927): a million square feet of brick on Lexington Avenue, light courts let into it, three portals with cones on their hawsers against the rats. (+x: Lexington) */
function graybar() {
  const q = new Skin(), X = 8.1, Z = 7.4, C = 0xc9bda2, D = 0x9c8a68, t = 'buffwin', top = { top: 'roof', rim: 0.18, rimc: C }, P = [-5.4, 0, 5.4], byDoor = (x) => P.some((v) => Math.abs(v - x) < 1.45);
  q.bar('ashlar', -X, X, -Z, Z, 0, 3.4, { top: 'roof' }); slab(q, 0.16, -X - 0.06, X + 0.06, -Z - 0.06, Z + 0.06, 3.3, C); slab(q, 0.1, -X - 0.04, X + 0.04, -Z - 0.04, Z + 0.04, 1.25, C);
  q.bar(t, -X, -1.2, -Z + 0.05, Z - 0.05, 3.4, 15.4, top); // (three great limbs with courts between them, on a back that joins them)
  for (const [z0, z1] of [[-Z + 0.05, -3.4], [-1.9, 1.9], [3.4, Z - 0.05]]) { q.bar(t, -1.2, X - 0.05, z0, z1, 3.4, 13.2, { ...top, skip: 'w' }); q.bar(t, -1.2, X - 0.7, z0 + 0.25, z1 - 0.25, 13.2, 15.4, { ...top, skip: 'w' }); q.bar(t, -1.6, X - 1.6, z0 + 0.5, z1 - 0.5, 15.4, 17.6, top); }
  face(q, E, (s) => { for (const [u, w] of [[-5.37, 2.1], [0, 2.2], [5.37, 2.1]]) for (const [y0, y1, f] of [[3.6, 12.6, X - 0.05], [13.3, 14.9, X - 0.7], [15.5, 17.2, X - 1.6]]) { s.box('dark', w, y1 - y0, 0.02, u, y0, f + 0.012); for (let k = 0; k < 5; k++) s.box(0xa88e66, 0.16, y1 - y0 + 0.25, 0.1, u - w / 2 + k * w / 4, y0, f + 0.05); for (let y = y0 + 0.5; y < y1; y += 0.72) s.box(0x6a5a44, w, 0.2, 0.03, u, y, f + 0.03); } });
  q.bar(t, -X + 1.2, 1.4, -Z + 1.3, Z - 1.3, 15.4, 19.8, top); q.bar(t, -X + 2.2, 0.4, -Z + 2.6, Z - 2.6, 19.8, 22.4, top); q.bar('brick', -4, -1.6, -2, 2, 22.4, 23.5, { top: 'roof', rim: 0.14, rimc: C });
  face(q, E, (s) => {
    const f = X; for (const x of P) { // the doorways: tall frames of stone, a canopy held by hawsers
      s.box(C, 2.1, 3, 0.16, x, 0, f + 0.06); s.box('dark', 1.3, 2.5, 0.03, x, 0.05, f + 0.145); doors(s, f + 0.15, x, 1.2); s.box('bronze', 1.3, 1.3, 0.03, x, 1.15, f + 0.155); for (const e of [-0.33, 0, 0.33]) s.box('gold', 0.04, 1.3, 0.05, x + e, 1.15, f + 0.17); s.box('bronze', 1.9, 0.1, 0.8, x, 0.98, f + 0.5); s.box('warm', 1.8, 0.02, 0.7, x, 0.97, f + 0.5);
      for (const e of [-1, 1]) { s.limb('steel', [x + e * 0.8, 1.05, f + 0.85], [x + e * 0.8, 2.1, f + 0.16], 0.016, 0.016, 5); s.cyl('steel', 0.02, 0.09, 0.05, 8, x + e * 0.8, 1.42, f + 0.6); s.box(D, 0.36, 1.9, 0.1, x + e * 0.86, 0.6, f + 0.17); for (let k = 0; k < 5; k++) s.box(C, 0.26, 0.05, 0.05, x + e * 0.86, 0.8 + k * 0.36, f + 0.23); }
    }
    s.sign('GRAYBAR BUILDING', 'gold', 0.2, 0, 1.1, f + 0.92, 0, { w: 1.9, board: 0.02, thick: 0.03 }); for (let i = 0; i < 12; i++) { const x = -6.85 + i * 1.245; if (!byDoor(x)) s.wall('shops', 1.1, 0.9, x, 0.05, f + 0.015, 0, { n: 1 }); }
  });
  for (const ry of [E, N, S, W]) { const f = ry === E || ry === W ? X : Z, hw = f === X ? Z : X; face(q, ry, (s) => { if (f === Z) for (let i = 0; i < 12; i++) s.wall(i % 5 === 2 ? 'lobby' : 'shops', 1.15, 0.9, -7.4 + i * 1.345, 0.05, Z + 0.015, 0, { n: 1 }); for (let i = 0, n = Math.round(hw * 2 / 1.25); i < n; i++) { const x = -hw + (i + 0.5) * 2 * hw / n; if (ry === E && byDoor(x)) continue; for (const y of [1.55, 2.3]) for (const e of [-0.27, 0.27]) win(s, f, x + e, y, 0.3, 0.46, C); } }); }
  return q;
}
/** The Barclay (Cross & Cross, 1926): brown brick round a court that opens to the south, two floors of limestone in front of it, flags over the door. (+z: 48th Street) */
function barclay() {
  const q = new Skin(), X = 6.2, Z = 6.15, H = 9.6, C = 0xc4b699, D = 0x9c8f74, t = 'brickwin', o = { top: 'roof', rim: 0.2, rimc: C };
  q.bar('ashlar', -X, X, -Z, Z, 0, 1.9, { top: 'roof' }); courses(q, -X, X, -Z, Z, 0, 1.9, 0.24, D); q.bar(t, -X + 0.04, X - 0.04, -Z + 0.04, -1.2, 1.9, H, o); for (const [a, b] of [[-X + 0.04, -2.3], [2.3, X - 0.04]]) q.bar(t, a, b, -1.2, Z - 0.04, 1.9, H, { ...o, skip: 'n' });
  for (const [y, h] of [[7.8, 0.1], [H - 0.1, 0.2]]) { slab(q, h, -X - 0.1, X + 0.1, -Z - 0.1, -1.1, y, C); for (const [a, b] of [[-X - 0.1, -2.2], [2.2, X + 0.1]]) slab(q, h, a, b, -1.2, Z + 0.1, y, C); }
  balus(q, Z, 4.6, 1.92, C); roofs(q, 0.5, -3.5, H, 1.2);
  face(q, S, (s) => { const f = Z; for (const x of [-1.2, 0, 1.2]) { s.arch(C, 0.8, 1.7, x, 0.05, f, 0, 'grille', { frame: 0.13, d: 0.1, n: 9 }); doors(s, f + 0.01, x, 0.74); } canopy(s, f, 0, 4, 1.1, 1.0, 0x23211f, 'THE BARCLAY', 'lit', 0.2); for (let i = 0; i < 4; i++) s.flag([US, [0x2a3550, 0xe9e4d8, 0x2a3550], US, [0x2a3550]][i], -1.8 + i * 1.2, 1.95, f + 0.1, 1.2, 0.2 - i * 0.1, { l: 0.72 }); for (const x of [-4.6, -3.2, 3.2, 4.6]) { win(s, f, x, 0.35, 0.5, 0.8, C, { head: 1 }); win(s, f, x, 1.38, 0.4, 0.3, C); } for (const x of [-2.1, 2.1]) s.box('warm', 0.09, 0.2, 0.1, x, 1.05, f + 0.1); });
  for (const ry of [E, W]) face(q, ry, (s) => { for (let i = 0; i < 8; i++) s.wall(i % 3 ? 'shops' : 'lobby', 1.2, 0.9, -5.25 + i * 1.5, 0.05, X + 0.015, 0, { n: 1 }); });
  return q;
}
/** River House (Bottomley, Wagner & White, 1931): grey-brown brick with stone at its corners, wings of fourteen storeys and a tower of twenty-six, its own forecourt behind iron gates. (+z: 52nd Street, +x: the river) */
function river() {
  const q = new Skin(), X = 6, Z = 5.95, C = 0xc8bda6, B = 0x8f7c66;
  const mass = (x0, x1, z0, z1, y0, y1) => { q.bar('buffwin', x0, x1, z0, z1, y0, y1, { top: 'roof', rim: 0.2, rimc: C }); for (const [x, a] of [[x0, 0.08], [x1, -0.08]]) for (const [z, b] of [[z0, 0.08], [z1, -0.08]]) for (let i = 0, n = Math.round((y1 - y0) / 0.5); i < n; i++) q.box(C, i % 2 ? 0.34 : 0.22, 0.26, i % 2 ? 0.34 : 0.22, x + a, y0 + i * 0.5, z + b); slab(q, 0.1, x0 - 0.04, x1 + 0.04, z0 - 0.04, z1 + 0.04, y1 - 1.3, C); };
  for (const s of [-1, 1]) for (const [a, z0, z1, y0, y1] of [[X, -Z, Z - 0.6, 0, 8.4], [X - 0.5, -Z + 0.5, Z - 1.6, 8.4, 9.9], [X - 1, -Z + 0.9, Z - 3.2, 9.9, 11]]) mass(s > 0 ? 2.7 : -a, s > 0 ? a : -2.7, z0, z1, y0, y1);
  mass(-2.7, 2.7, -Z, 1.2, 0, 14.4); mass(-2.2, 2.2, -Z + 0.5, 0.7, 14.4, 16);
  { const P = [[-1.7, -5], [1.7, -5], [2, -4.6], [2, -0.2], [1.7, 0.2], [-1.7, 0.2], [-2, -0.2], [-2, -4.6]]; q.ring('limewin', P, 16, 17.2, { m: 1, top: C }); for (const [x, z] of P) q.box(C, 0.26, 1.7, 0.26, x, 16, z); q.box(C, 2.2, 0.7, 2.6, 0, 17.2, -2.4); q.box(B, 1.3, 0.5, 1.7, 0, 17.9, -2.4); q.cyl('verdigris', 0.02, 0.3, 0.6, 6, 0, 18.4, -2.4); } // (the tower's head, its corners off)
  face(q, S, (s) => { const f = 1.2; s.arch(C, 1, 1.5, 0, 0.05, f, 0, 'grille', { frame: 0.2, d: 0.2, n: 9 }); for (const e of [-1, 1]) s.arch(C, 0.6, 1.2, e * 1.6, 0.05, f, 0, 'glass', { frame: 0.12, d: 0.1, n: 7 }); s.box(C, 5.2, 0.14, 0.2, 0, 1.75, f + 0.05); }); for (const ry of [E, W]) face(q, ry, (s) => { for (let i = 0; i < 8; i++) win(s, X, -4.6 + i * 1.3, 0.4, 0.4, 0.8, C, { head: 1 }); });
  // the forecourt: setts, a lawn to turn round, the gates
  q.box(0x86817a, 5.4, 0.04, 4.4, 0, 0, 3.4); q.cyl('hedge', 0.95, 0.95, 0.12, 14, 0, 0.02, 3.2); q.cyl(C, 0.3, 0.35, 0.4, 10, 0, 0.1, 3.2); for (const x of [-2.6, -0.9, 0.9, 2.6]) { q.box(C, 0.3, 1.1, 0.3, x, 0, Z - 0.3); q.box(C, 0.38, 0.1, 0.38, x, 1.1, Z - 0.3); q.ball(C, 0.12, x, 1.3, Z - 0.3); } for (const [a, b] of [[-2.45, -1.05], [1.05, 2.45]]) q.rail('iron', [a, Z - 0.3], [b, Z - 0.3], 0, 0.9, 0.1, { t: 0.025 }); q.sign('RIVER HOUSE', 'stone', 0.14, 0, 1.52, 1.42, 0, { w: 1.6, back: C }); return q;
}
/** The Film Center (Ely Jacques Kahn, 1929): tan brick with its shadows laid in bands, black stone and orange tile at the door. (-x: Ninth Avenue) */
function film() {
  const q = new Skin(), X = 2.7, Z = 6, C = 0xb89868, D = 0x7d6242, K = 0x23201f, o = { top: 'roof', rim: 0.18, rimc: C };
  q.bar('buffwin', -X, X, -Z, Z, 1.2, 8.6, o); q.bar('buffwin', -X + 0.6, X, -Z + 0.8, Z - 0.8, 8.6, 10.2, o); q.bar('buffwin', -X + 1.2, X, -Z + 2, Z - 2, 10.2, 11.4, o); q.box(K, 2 * X + 0.03, 1.2, 2 * Z + 0.03, 0, 0, 0); q.box(C, 2 * X + 0.12, 0.12, 2 * Z + 0.12, 0, 1.2, 0);
  for (const [ry, f, hw, n] of [[W, X, Z, 9], [N, Z, X, 4], [S, Z, X, 4]]) face(q, ry, (s) => {
    const st = 2 * hw / n; for (let i = 0; i < n; i++) { const door = ry === W && i === 4; s.wall(door ? 'doors' : 'shops', st - 0.22, 0.84, -hw + (i + 0.5) * st, 0.05, f + 0.03, 0, { n: door ? 3 : 1 }); } for (let j = 0; j < 10; j++) for (const k of [0, 0.09]) s.box(k ? D : C, 2 * hw, 0.045, 0.05, 0, 1.85 + j * 0.72 + k, f + 0.02); for (let i = 0; i <= n; i += 2) { const u = -hw + i * st, x = Math.max(-hw + 0.15, Math.min(hw - 0.15, u)); s.box(D, 0.2, 7.3, 0.1, x, 1.3, f + 0.05); s.box(C, 0.3, 0.5, 0.16, x, 8.4, f + 0.02); }
    if (ry === W) { s.box(K, 2.1, 1.5, 0.12, 0, 1.0, f + 0.07); for (let k = 0; k < 6; k++) s.box(k % 2 ? 0xc8622c : 'brass', 1.9 - k * 0.24, 0.07, 0.05, 0, 1.75 + k * 0.1, f + 0.14); s.sign('FILM CENTER BUILDING', 'gold', 0.17, 0, 1.4, f + 0.15, 0, { w: 1.9 }); }
  });
  roofs(q, 1, 0.4, 11.4); return q;
}
/** The Asia Society (Edward Larrabee Barnes, 1981): smooth slabs of red granite, small square windows two by two, one great half-round at the top. (-x: Park Avenue, +z: 70th Street) */
function asia() {
  const q = new Skin(), X = 2.5, Z = 3.05, H = 7.1, C = 0x6b4238, D = 0x4e2e27, L = 0x784c40;
  q.box(C, 2 * X, H, 2 * Z, 0, 0, 0); for (let i = 1; i < 16; i++) q.box(D, 2 * X + 0.01, 0.012, 2 * Z + 0.01, 0, i * H / 16, 0); q.box(L, 2 * X + 0.05, 0.05, 2 * Z + 0.05, 0, 1.9, 0); q.lid('roof', 2 * X - 0.3, 2 * Z - 0.3, 0, H + 0.02, 0);
  const pane = (s, x, y, f, w = 0.36, h = 0.4) => { s.box(D, w + 0.04, h + 0.04, 0.02, x, y - 0.02, f + 0.001); s.box('dark', w, h, 0.02, x, y, f + 0.006); s.box(0x3b464c, w * 0.9, h * 0.9, 0.02, x, y + 0.02, f + 0.011); };
  face(q, W, (s) => { const f = X; for (let i = 0; i <= 8; i++) s.box(D, 0.012, H, 0.01, -Z + i * 2 * Z / 8, 0, f + 0.002); for (let j = 0; j < 5; j++) for (const x of [-0.4, 0.05, 1.05, 1.5]) pane(s, x, 2.25 + j * 0.74, f); s.arch(L, 1.7, 1, -1.75, 5.35, f + 0.003, 0, 'dark', { frame: 0.05, d: 0.02, n: 14 }); for (const e of [-0.4, 0, 0.4]) s.box(0x9aa6aa, 0.03, 0.75, 0.03, -1.75 + e, 5.4, f + 0.03); s.box('dark', 1.5, 1.3, 0.03, -1.7, 0.03, f + 0.004); doors(s, f + 0.01, -1.7, 1.2); for (const [x, c] of [[-2.7, 0xb8402c], [-0.85, 0xc9703a]]) { s.box(c, 0.4, 2.6, 0.03, x, 2.1, f + 0.16); s.sign('ASIA', 'lit', 0.24, x, 4.2, f + 0.19, 0, { w: 0.34, back: c }); } s.sign('ASIA SOCIETY', 'stone', 0.18, 1.2, 1.2, f + 0.02, 0, { w: 1.7, back: C }); });
  face(q, S, (s) => { const f = Z; for (let i = 0; i <= 7; i++) s.box(D, 0.012, H, 0.01, -X + i * 2 * X / 7, 0, f + 0.002); for (let j = 0; j < 5; j++) for (const x of [-1.7, -0.2, 1.6]) pane(s, x, 2.25 + j * 0.74, f); pane(s, -1.2, 6.1, f, 1.4, 0.62); });
  face(q, E, (s) => { for (let j = 0; j < 5; j++) for (const x of [-1.8, -0.6, 0.6, 1.8]) pane(s, x, 2.25 + j * 0.74, X); }); return q;
}
/** Thomas Hunter Hall (C. B. J. Snyder, 1913): the college's old high school, red brick in Tudor dress, towers with battlements on Lexington Avenue. (+x: Lexington) */
function hunter() {
  const q = new Skin(), X = 2.35, Z = 5.9, C = 0xcfc5b2, H = 4.6;
  q.bar('brick', -X, X - 0.25, -Z, Z, 0, H, { top: 'roof' }); q.bar('ashlar', -X - 0.03, X - 0.22, -Z - 0.03, Z + 0.03, 0, 0.5, { top: C });
  const crest = (s, w, f, y, x = 0) => { const n = Math.max(3, Math.round(w / 0.36)); s.box(C, w + 0.06, 0.08, 0.2, x, y - 0.06, f - 0.04); for (let i = 0; i < n; i += 2) { const u = x - w / 2 + (i + 0.5) * w / n; s.box(BROWN, w / n, 0.24, 0.16, u, y, f - 0.08); s.box(C, w / n + 0.04, 0.05, 0.2, u, y + 0.24, f - 0.08); } };
  const bay = (s, x, f, w) => { for (let j = 0; j < 4; j++) { const y = 0.62 + j * 0.98; s.box(C, w + 0.12, 0.76, 0.05, x, y - 0.04, f + 0.02); s.box('glass', w, 0.66, 0.02, x, y, f + 0.045); for (let k = 0; k <= 3; k++) s.box(C, 0.035, 0.66, 0.05, x - w / 2 + k * w / 3, y, f + 0.045); s.box(C, w, 0.035, 0.05, x, y + 0.42, f + 0.045); } };
  face(q, E, (s) => {
    const f = X - 0.25; for (const x of [-3.85, -2.75, -1.65, 1.65, 2.75, 3.85]) bay(s, x, f, 0.8); crest(s, 10, f, H);
    for (const x of [-5.1, 0, 5.1]) {
      const w = x ? 1.5 : 1.9, h = x ? 5.2 : 5.8; s.block('brick', w, h, 0.9, x, 0, f - 0.15, 0, { top: 'roof' }); crest(s, w, f + 0.32, h, x); for (const e of [-1, 1]) for (let i = 0; i < 12; i++) s.box(C, i % 2 ? 0.2 : 0.12, 0.17, 0.05, x + e * (w / 2 - 0.06), 0.5 + i * (h - 0.8) / 12, f + 0.31);
      if (x) bay(s, x, f + 0.3, 0.7); else { s.arch(C, 0.9, 1.35, 0, 0.05, f + 0.3, 0, 'grille', { frame: 0.2, d: 0.12, n: 8 }); s.box(C, 1.4, 0.26, 0.08, 0, 1.75, f + 0.33); s.sign('HUNTER COLLEGE', 'stone', 0.14, 0, 1.8, f + 0.385, 0, { w: 1.3, back: C }); for (let k = 0; k < 2; k++) { s.box(C, 1.2, 1, 0.3, 0, 2.3 + k * 1.3, f + 0.36); for (const e of [-0.4, 0, 0.4]) s.box('glass', 0.32, 0.8, 0.02, e, 2.4 + k * 1.3, f + 0.52); } }
    }
  });
  for (const [ry, o] of [[N, 0.12], [S, -0.12]]) face(q, ry, (s) => { for (const x of [-1.6, -0.55, 0.5, 1.55]) bay(s, x + o, Z, 0.7); crest(s, 2 * X - 0.25, Z, H, o); }); return q;
}
/** One of the glass bridges that join Hunter's houses over the streets: l long along x, its floor three storeys up. */
function skywalk(l) {
  const q = new Skin(), y = 2.2, w = 0.62, n = Math.round(l / 0.7); q.box('steel', l, 0.14, w, 0, y, 0); q.box('steel', l, 0.12, w, 0, y + 0.72, 0); q.box('glasslt', l, 0.58, w - 0.08, 0, y + 0.14, 0);
  for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { const st = (l - 0.06) / n, x = -l / 2 + 0.03 + i * st, z = e * (w / 2 + 0.01); q.box('steel', 0.05, 0.6, 0.05, x, y + 0.13, e * w / 2); if (i < n) q.limb('steel', [x, y + (i % 2 ? 0.14 : 0.72), z], [x + st, y + (i % 2 ? 0.72 : 0.14), z], 0.03, 0.03, 4); }
  return q;
}
/** The Hyatt at Grand Central (Der Scutt with Gruzen, 1980): the Commodore's old bricks behind a skin of mirrors, a room of glass hung out over 42nd Street. (+z: 42nd Street, +x: Lexington) */
function hyatt() {
  const q = new Skin(), X = 8.1, Z = 7.3, H = 17.6, g = 'curtain', o = { top: 'roof', rim: 0.16, rimc: 0x59636a };
  q.bar('curtaindk', -X, X, -Z, Z, 1.05, 3.9, { ...o, m: 4 }); q.box(0x3a322a, 2 * X, 1.05, 2 * Z, 0, 0, 0);
  q.bar(g, -X, X, 1.1, Z, 3.9, H, { ...o, m: 19 }); q.bar(g, -X, -2.6, -Z, 1.1, 3.9, H, { ...o, m: 19, skip: 's' }); q.bar(g, 2.6, X, -Z, 1.1, 3.9, H - 2.8, { ...o, m: 15, skip: 's' }); q.bar(g, -2.6, 2.6, -2.2, 1.1, 3.9, 14, { ...o, m: 14, skip: 's' }); q.bar('louver', -6, 5, 2.4, 6, H, H + 1, { top: 'roof' });
  for (const [x, z] of [[-X, Z], [X, Z], [-X, -Z], [X, 1.1]]) q.box('chrome', 0.1, H - 1.1, 0.1, x, 1.05, z); for (let y = 4.6; y < H; y += 0.72) q.box(0x8fa3ae, 2 * X + 0.02, 0.05, 0.03, 0, y, Z + 0.01); // (a bright line at each floor, as the panes catch it)
  face(q, S, (s) => { // the Sungarden: a long box of panes hung out over the pavement, sloped below; the doors in brass under it
    const f = Z, a = -5.2, b = 5.2, k = f + 1.05; s.panel('panes', [a, 1.3, f], [b, 1.3, f], [b, 1.65, k], [a, 1.65, k], 8, 1); s.panel('panes', [a, 1.65, k], [b, 1.65, k], [b, 2.35, k], [a, 2.35, k], 10, 1); s.panel('panes', [a, 2.35, k], [b, 2.35, k], [b, 2.85, f], [a, 2.85, f], 10, 1); s.add('glass', quads([[[a, 1.3, f], [a, 1.65, k], [a, 2.35, k], [a, 2.85, f]], [[b, 1.65, k], [b, 1.3, f], [b, 2.85, f], [b, 2.35, k]]]));
    for (let i = 0; i <= 10; i++) { const x = a + i * (b - a) / 10; s.limb('brass', [x, 1.65, k], [x, 2.35, k], 0.03, 0.03, 4); s.limb('brass', [x, 2.35, k], [x, 2.85, f], 0.03, 0.03, 4); } for (const y of [1.65, 2.35]) s.box('brass', b - a, 0.05, 0.05, 0, y, k);
    s.wall('doors', 4.4, 0.92, 0, 0.03, f + 0.02, 0, { n: 10 }); for (const e of [-1, 1]) s.wall('lobby', 5.2, 0.92, e * 5.2, 0.05, f + 0.02, 0, { n: 5 }); s.sign('GRAND HYATT NEW YORK', 'gold', 0.24, 0, 1.0, f + 0.08, 0, { w: 4.2, board: 0.03, thick: 0.05 });
  });
  face(q, E, (s) => { for (let i = 0; i < 9; i++) s.wall(i % 2 ? 'lobby' : 'shops', 1.4, 0.92, -6.4 + i * 1.6, 0.05, X + 0.02, 0, { n: 1 }); }); return q;
}
/** Madame Tussauds, and the front of an old playhouse beside it: a drum of silver panes over the door, a black board of signs. (drawn on the plane z = 0, looking to +z) */
function wax() {
  const q = new Skin(), C = 0xd9d0bb, B = 0xb9ae96, K = 0x1b1c20, h = 5.4;
  q.box(C, 2.3, h, 0.24, 1.9, 0, 0.1); q.arch(C, 1.2, 2.5, 1.9, 0.95, 0.22, 0, 'panes', { frame: 0.2, d: 0.12, n: 12 }); for (const e of [-1, 1]) { pilaster(q, 0.22, 1.9 + e * 0.95, 0.9, h - 1.2, 0.24, C); for (const y of [1.3, 2.3, 3.5, 4.2]) win(q, 0.26, 1.9 + e * 0.95, y, 0.14, 0.4, B); } for (const x of [-0.35, 0, 0.35]) win(q, 0.22, 1.9 + x, 3.75, 0.26, 0.8, B); cornice(q, 0.22, 2.3, 4.8, C, 0.24, 1.9); q.box(C, 1.4, 0.4, 0.2, 1.9, 5.3, 0.1); q.wall('shops', 2, 0.8, 1.9, 0.04, 0.24, 0, { n: 2 });
  // the drum: wider at its top, glass over steel, on nothing but its own arms
  const n = 14, R0 = 1.15, R1 = 1.75, y0 = 1.25, y1 = 2.7, x0 = -1.2, P = (t, r, y) => [x0 + Math.cos(t) * r, y, 0.1 + Math.sin(t) * r * 0.62];
  for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n; q.add(i % 2 ? 0xb9c4ca : 0x93a3ad, quads([[P(b, R0, y0), P(a, R0, y0), P(a, R1, y1), P(b, R1, y1)]])); q.add('chrome', quads([[P(b, R1, y1), P(a, R1, y1), P(a, R1, y1 + 0.12), P(b, R1, y1 + 0.12)]])); q.add('warm', quads([[P(a, R0, y0), P(b, R0, y0), [x0, y0, 0.1]]])); q.limb('steel', P(a, R0, y0), P(a, R1, y1), 0.02, 0.02, 4); }
  q.box('dark', 3.4, 1.2, 0.05, x0, 0.03, 0.05); doors(q, 0.06, x0, 1.7); q.box(0x8f1c22, 0.7, 1.1, 0.06, x0 + 1.35, 0.03, 0.07); q.wall('posters', 0.6, 0.66, x0 - 1.35, 0.14, 0.09, 0, { n: 1 }); q.box(K, 1.9, 2.5, 0.14, x0 + 0.1, 3.15, 0.2); for (const [t, ink, k, y, w] of [['MADAME', 'gold', 0.3, 4.7, 1.6], ['TUSSAUDS', 'gold', 0.3, 4.3, 1.6], ['NEW YORK', 'lit', 0.14, 4.08, 0.9], ['WAX FIGURES', 'lit', 0.17, 3.4, 1.4]]) q.sign(t, ink, k, x0 + 0.1, y, 0.29, 0, { w, back: K });
  return q;
}
/** The canopy over the escalators at 34th Street-Hudson Yards (2015): a leaf of glass on white ribs, low at one end. (along x) */
function leaf() {
  const q = new Skin(), n = 9, m = 6, P = (i, j) => { const t = i / n, s = j / m * 2 - 1, k = Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.7; return [-2 + 4 * t, 0.12 + (0.35 + 0.95 * Math.sin(Math.PI * (0.12 + 0.66 * t))) * (1 - s * s * 0.92) * k, s * 0.95 * k]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; if (i < n - 2) q.add((i + j) % 2 ? 0xa9c2cb : 0x8fb0bd, quads([p])).add(0x6f8b96, quads([[...p].reverse()])); if (j % 2 === 0) q.limb('white', P(i, j), P(i + 1, j), 0.03, 0.03, 4); }
  for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) q.limb('white', P(i, j), P(i, j + 1), 0.035, 0.035, 4); for (let i = 0; i < n; i++) q.limb('white', P(i, m), P(i + 1, m), 0.03, 0.03, 4);
  q.box(0x9a9c9c, 4.1, 0.09, 2, 0, 0, 0); q.box('dark', 2.2, 0.03, 1.1, 0.3, 0.08, 0); for (const z of [-0.32, 0, 0.32]) q.box('steel', 2.2, 0.16, 0.08, 0.3, 0.08, z); for (const z of [-0.62, 0.62]) q.box('glasslt', 2.6, 0.3, 0.03, 0.3, 0.09, z);
  q.box('iron', 0.06, 1.3, 0.06, 2.35, 0, 0.8); q.sign('34 ST-HUDSON YARDS', 'lit', 0.17, 2.35, 1.12, 0.87, 0, { w: 1.7, board: 0.05, thick: 0.05 }); return q;
}
/** The Moynihan Connector (SOM and James Corner, 2023): along 30th Street a planted walk on bents of weathered steel; then a truss of yellow cedar over Dyer Avenue. Along x, its deck at y. */
function woodland(l, y, bents) {
  const q = new Skin(), R = 0x6d4634, D = 0x4f3226, w = 1.5, n = Math.round(l / 0.7); for (const e of [-1, 1]) { q.box(R, l, 0.34, 0.1, 0, y - 0.34, e * w / 2); q.rail('bronze', [-l / 2, e * w / 2], [l / 2, e * w / 2], y, 0.26, 0.16, { t: 0.02 }); } q.box(D, l, 0.08, w, 0, y - 0.3, 0); q.floor('ipe', l, 0.72, 0, y + 0.02, 0.28); q.floor('bed', l, 0.62, 0, y + 0.03, -0.42);
  for (const x of bents) { for (const e of [-1, 1]) q.limb(R, [x, 0, e * 0.35], [x, y - 0.34, e * 0.68], 0.11, 0.16, 4); q.box(D, 0.2, 0.14, w + 0.1, x, y - 0.46, 0); q.box(D, 0.36, 0.06, 1.1, x, 0, 0); }
  for (let i = 0; i < n; i++) { const x = -l / 2 + (i + 0.5) * l / n, h = 0.35 + (i * 7 % 5) * 0.12; q.limb(0x8a8378, [x, y, -0.45], [x, y + h, -0.42], 0.02, 0.012, 4); q.ball([0x6f8b45, 0x8a9a4c, 0x587238][i % 3], h * 0.42, x, y + h, -0.42, 1, 0.85, 1, 5); }
  return q;
}
function timber(l, y) {
  const q = new Skin(), T = 0xc89a58, T2 = 0xb58446, w = 1.5, h = 0.95, n = 9, st = l / n; // (Warren's truss: no uprights, the braces lean to and fro)
  for (const e of [-1, 1]) { const z = e * w / 2; q.box(T, l, 0.16, 0.16, 0, y - 0.12, z).box(T, l, 0.16, 0.16, 0, y + h, z); for (let i = 0; i < n; i++) { const x = -l / 2 + i * st; q.limb(T2, [x + 0.05, y, z], [x + st / 2, y + h + 0.05, z], 0.13, 0.13, 4).limb(T, [x + st / 2, y + h + 0.05, z], [x + st - 0.05, y, z], 0.13, 0.13, 4); } for (let i = 0; i <= n; i++) q.box('bronze', 0.14, 0.2, 0.2, -l / 2 + i * st, y - 0.14, z); q.rail('bronze', [-l / 2, z * 0.86], [l / 2, z * 0.86], y, 0.24, 0.2, { t: 0.016 }); }
  for (let i = 0; i <= 2 * n; i++) q.box(T2, 0.09, 0.1, w, -l / 2 + i * st / 2, y - 0.16, 0); q.floor('ipe', l, w - 0.2, 0, y + 0.02, 0); q.box(0x4a3626, l, 0.03, w - 0.1, 0, y - 0.05, 0); return q;
}
/** Its bent of weathered steel, where it turns and where it ends. */
const bent = (y) => { const q = new Skin(), R = 0x6d4634; for (const a of [-1, 1]) for (const b of [-1, 1]) q.limb(R, [a * 0.2, 0, b * 0.2], [a * 0.72, y - 0.2, b * 0.72], 0.12, 0.16, 4); q.box(R, 1.6, 0.3, 1.6, 0, y - 0.32, 0); q.floor('ipe', 1.6, 1.6, 0, y - 0.005, 0); for (const e of [-1, 1]) q.box(0x5b6a37, 0.3, 0.16, 1.5, e * 0.62, y, 0); return q; };

const HOUSES = { // [the drawing, the colour of its rubble]
  lincoln_vent_building: [fans, 0xb79d78], walter_kerr_theatre: [kerr, 0xb79d78], broadway_theatre: [broadway, 0x8a7a70], gershwin_theatre: [gershwin, 0xa29c90], paley_center: [paley, 0xbdb9ae], bowery_savings_bank: [bowery, 0xc6b38e], pershing_square_building: [pershing, 0xb79d78],
  de_lamar_mansion: [delamar, 0xaaa79f], bryant_park_studios: [studios, 0x9a5c4a], the_peninsula: [peninsula, 0xc9c0ac], university_club: [university, 0xb8a294], bergdorf_goodman: [bergdorf, MARBLE], graybar_building: [graybar, 0xb79d78], intercontinental_new_york_barclay: [barclay, 0x80503f],
  river_house: [river, 0xa08c70], film_center_building: [film, 0xb59b76], asia_society: [asia, 0x6b4238], thomas_hunter_hall: [hunter, 0x8a4c3c], hunter_north_building: [northHall, 0xc8c2b4], grand_hyatt_new_york: [hyatt, 0x4a6373], hudson_yards_station: [leaf, 0xa9c2cb],
};
export function buildNames(c) {
  const Q = parkQuarter(c, 'cityQ');
  for (const [id, [draw, tint]] of Object.entries(HOUSES)) { const o = ownAt(id); Q.put(id, o.x, o.z, o.rot, [o.w, o.d, o.height], draw(), { tint, hp: Math.round(26 + o.w * o.d * 0.9 + o.height * 6) }); }
  /** Something from one place of the grid to another, over a street. */
  const over = (id, a, b, w, h, draw, o) => { const [x0, z0] = onGrid(...a), [x1, z1] = onGrid(...b), l = Math.hypot(x1 - x0, z1 - z0), s = Q.put(id, (x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), [l, w, h], draw(l), { bridge: true, ...o }); if (s) s.overhead = true; };
  for (const [i, a, b] of [[0, [208.7, -270.6], [213.9, -270.6]], [1, [206.6, -280.6], [206.6, -276.3]]]) over('hunter_skywalk_' + i, a, b, 0.7, 3, skywalk, { hp: 24, tint: 0xa8b0b4, land: 'hunter_skywalk', name: 'Hunter College Skywalk' });
  const Y = 1.8, mc = { land: 'moynihan_connector', name: 'Moynihan Connector' }, wood = { hp: 50, tint: 0x6d4634, ...mc };
  over('mc_wood_0', [-162.3, 328.9], [-156.4, 323.7], 1.6, Y + 0.7, (l) => woodland(l, Y, [l * 0.44]), wood); over('mc_wood_1', [-156.4, 323.5], [-146.1, 323.5], 1.6, Y + 0.7, (l) => woodland(l, Y, [-l * 0.2, l * 0.2]), wood); over('mc_timber', [-145.2, 322.8], [-144.4, 312.1], 1.6, Y + 1.1, (l) => timber(l, Y), { hp: 60, tint: 0xc89a58, ...mc });
  for (const p of [[-145.3, 323.55], [-144.35, 311.35]]) { const [x, z] = onGrid(...p); Q.put('mc_bent', x, z, GRID, [1.6, 1.6, Y], bent(Y), { hp: 40, tint: 0x6d4634, ...mc }); }
  { const [x, z] = onGrid(-25, 141.3); Q.hang('amc_empire_25', wax(), GRID + N, { x, z, cast: true }); }
  return Q.done();
}
