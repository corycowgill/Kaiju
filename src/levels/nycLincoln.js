// Lincoln Center (New York): the plaza round the Revson Fountain with the Koch Theater and Geffen Hall on either side of the
// Metropolitan Opera (a model of its own), Hearst Plaza with its pool, grove and tilted lawn before the Beaumont Theater,
// Juilliard across 65th Street, and Damrosch Park with its bandshell. Outlines from OpenStreetMap, the rest from photographs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { quads } from './museumCampus.js';
import { Skin, Quarter, rnd, skin } from './nycKit.js';
import { LINCOLN, ownAt } from './nycOwn.js';

const TR = 0xe0d9c8, TS = 0xc6bda9; // travertine, and in shade
const TAU = Math.PI * 2;

/** The Koch (Philip Johnson, 1964): blind travertine sides, and to the plaza four pairs of square piers, a balcony a quarter of
 *  the way up, great windows between and strings of jewel lamps in the narrow bays. Drawn with its front to +z. */
function koch() {
  const q = new Skin(), W = 11.9, D = 15.8, H = 5.6, f = D / 2;
  q.block('travertine', W, H, D - 1.5, 0, 0, -0.75, 0, { s: 'curtaindk', m: 5, top: null });
  q.box(TS, W, 0.07, D, 0, 0, 0);
  // the front wall behind the porch: doors under the balcony, the promenade's windows over it
  q.wall('doors', W - 0.5, 0.95, 0, 0.08, f - 1.48, 0, { n: 20 }); q.box(TR, W - 0.2, 0.3, 0.1, 0, 1.03, f - 1.47);
  const piers = [-5.65, -4.55, -2.2, -1.1, 1.1, 2.2, 4.55, 5.65];
  for (const x of piers) q.box(TR, 0.44, H, 0.5, x, 0, f - 0.3);
  for (const s of [-1, 1]) q.wall('travertine', 1.25, H, s * (W / 2 - 0.02), 0, f - 0.75, s * Math.PI / 2); // (its cheeks)
  q.box(TR, W - 0.1, 0.18, 1.3, 0, 1.38, f - 0.85);
  q.rail('bronze', [-W / 2 + 0.1, f - 0.24], [W / 2 - 0.1, f - 0.24], 1.56, 0.2, 0.16, { foot: 1, post: 0.05 });
  for (const a of [-5.1, -1.65, 1.65, 5.1]) { q.box('dark', 0.7, 3.8, 0.05, a, 1.6, f - 1.46); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) q.box('warm', 0.17, 0.17, 0.1, a + s * 0.16, 1.85 + i * 0.38, f - 1.4); }
  // the lintel and the roof's thin projecting slab
  q.box(TR, W + 0.1, 0.5, D + 0.05, 0, H, 0); q.box(TS, W + 0.02, 0.05, D, 0, H + 0.5, 0); q.box(TR, W + 0.5, 0.16, D + 0.45, 0, H + 0.55, 0); q.lid('roof', W, D - 0.6, 0, H + 0.72, 0);
  q.block('panel', 7, 0.45, 6, 0, H + 0.7, -3.2); for (const x of [-3.4, 3.6]) q.box('steel', 1.1, 0.3, 0.8, x, H + 0.7, 2);
  // the stage door side on 62nd Street, and the seasons' posters
  q.wall('shops', 4, 0.8, 0, 0.05, -f - 0.02 + 0.0, Math.PI, { n: 4 });
  for (const s of [-1, 1]) for (const [z, c] of [[4.6, 0x9c1f2c], [2.2, 0x1f3a68]]) { q.box(c, 0.04, 2.6, 1.3, s * (W / 2 + 0.03), 2.2, z); q.box('white', 0.05, 0.3, 0.9, s * (W / 2 + 0.035), 2.6, z); }
  return new Skin().take(q, Math.PI);
}
/** The Metropolitan Opera (Wallace Harrison, 1966): five shells of travertine, 29 m to the crown, over a wall of glass in a
 *  bronze lattice, with Chagall's two murals and the starburst lamps behind it; ribbed sides, and the stage tower. Front to +z. */
function met() {
  const q = new Skin(), W = 10.5, D = 27.4, f = D / 2, H = 5.7, bay = 2.02, r = 0.86, spring = 4.35, z0 = f - 1.35;
  // the front: piers that open into thin round vaults running back to the glass
  const l = [], TOP = H - 0.12, n = 10;
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * bay, p = (k) => { const a = Math.PI * k / n; return [x + Math.cos(a) * r, spring + Math.sin(a) * r * 1.12]; };
    for (let k = 0; k < n; k++) { const [a, b] = p(k), [c, d] = p(k + 1); l.push([[a, b, f], [a, TOP, f], [c, TOP, f], [c, d, f]], [[a, b, z0], [a, b, f], [c, d, f], [c, d, z0]]); }
    q.wall('panes', r * 2, spring - 1.05, x, 1.05, z0 + 0.01, 0, { n: 1, m: 2 }); q.wall('doors', r * 2, 0.9, x, 0.06, z0 + 0.03, 0, { n: 4 }); q.box('bronze', r * 2, 0.1, 0.12, x, 0.96, z0 + 0.03);
    { const b = []; for (let k = 0; k < n; k++) { const [a, c] = p(k), [d, e] = p(k + 1); b.push([[x, spring, z0 + 0.01], [a, c, z0 + 0.01], [d, e, z0 + 0.01]]); } q.add('dark', quads(b)); }
    // the lattice's heavier bars, no two bays alike
    for (let k = 0; k < 7; k++) { const u = (rnd(i * 11 + k) - 0.5) * 1.5, y = 1.2 + rnd(i * 7 + k * 3) * 2.8; q.box(0x6a5a3c, 0.035, 0.7 + rnd(k) * 0.9, 0.05, x + u, y, z0 + 0.03); q.box(0x6a5a3c, 0.5 + rnd(k * 2 + i) * 0.5, 0.035, 0.05, x + u * 0.6, y + 0.3, z0 + 0.03); }
    // what shines through it: the murals in the outer bays, the stair's gilt balconies and the lamps in the middle ones
    if (i === 0 || i === 4) { const [a, b, c] = i ? [0xe0b431, 0x3f77a8, 0xcf4a2e] : [0xb8242c, 0xf0c04a, 0x2f6fae]; q.box(a, 1.3, 2.2, 0.03, x, 1.6, z0 + 0.02); for (let k = 0; k < 7; k++) q.box(k % 2 ? b : c, 0.12 + rnd(k) * 0.25, 0.1 + rnd(k + 5) * 0.3, 0.04, x + (rnd(k * 3 + i) - 0.5) * 1, 1.8 + rnd(k * 5) * 1.7, z0 + 0.024); }
    else { for (const y of [1.55, 2.35]) q.box('gold', r * 1.9, 0.12, 0.03, x, y, z0 + 0.02); for (const [u, y] of [[-0.4, 3.6], [0.35, 3.9], [0, 3.3]]) for (let k = 0; k < 6; k++) { const a = k * TAU / 6; q.box('bulb', 0.05, 0.05, 0.05, x + u + Math.cos(a) * 0.12, y + Math.sin(a) * 0.12, z0 + 0.04); } }
  }
  q.add(TR, quads(l));
  for (let i = 0; i <= 5; i++) { const x = (i - 2.5) * bay, w = i % 5 ? bay - r * 2 : 0.5; q.box(TR, w, TOP, 1.35, i % 5 ? x : x + (i ? 0.03 : -0.03), 0, f - 0.675); }
  q.box(TR, W + 0.1, 0.24, 1.6, 0, TOP, f - 0.7); q.box(TS, W, 0.06, 1.5, 0, 0, f - 0.7);
  q.box(TR, bay * 4.4, 0.16, 1.4, 0, 1.02, z0 - 0.4);
  // the long sides, ribbed, their windows lost between the ribs
  const long = [[H - 0.1, z0, 2.4], [7.55, 2.4, -9.4], [4.7, -9.4, -f]];
  for (const [h, a, b] of long) {
    q.block('travertine', W, h, a - b, 0, 0, (a + b) / 2, 0, { e: 'travertine', w: 'travertine', top: 0x86837c, skip: a === z0 ? 's' : '' });
    for (const s of [-1, 1]) for (let i = 0, m = Math.round((a - b) / 0.62); i <= m; i++) { const z = a - (a - b) * i / m; q.box(TR, 0.12, h - (h > 7 ? 1.2 : 0.35), 0.16, s * (W / 2 + 0.05), 0, z); if (i < m) q.box('dark', 0.04, Math.min(h, H) - 1.5, 0.12, s * (W / 2 + 0.005), 1, z - (a - b) / m / 2); }
    q.box(TR, W + 0.16, 0.14, a - b + 0.06, 0, h - 0.06, (a + b) / 2); q.lid(0x86837c, W - 0.3, a - b - 0.3, 0, h + 0.09, (a + b) / 2);
  }
  q.block('panel', 1.8, 2.2, 10.2, -W / 2 - 0.88, 0, -8, 0, {}); q.wall('shops', 8, 0.8, -W / 2 - 1.8, 0.04, -8, -Math.PI / 2, { n: 8 });
  for (const [x, z, w, d] of [[-2, -3, 3, 4], [2.6, -5.5, 2, 3], [0, 6, 5, 2.4], [2, -11.5, 3, 2]]) q.box('steel', w, 0.35, d, x, (z < 2.4 && z > -9.4 ? 7.55 : z > 0 ? H - 0.1 : 4.7) + 0.08, z);
  return new Skin().take(q, Math.PI / 2);
}
/** Geffen Hall (Max Abramovitz, 1962; its inside of 2022): a glass box in a cage of tapering travertine piers that open into the
 *  roof like stems. Its front to the plaza, +z. */
function geffen() {
  const q = new Skin(), W = 11.9, D = 14.4, H = 4.85, a = W / 2 - 0.32, b = D / 2 - 0.32;
  q.box(TS, W, 0.08, D);
  q.block('curtain', W - 2.4, H, D - 2.4, 0, 0, 0, 0, { m: 6, top: null });
  for (const [ry, l, o] of [[0, W - 2.4, D / 2 - 1.18], [Math.PI, W - 2.4, D / 2 - 1.18], [Math.PI / 2, D - 2.4, W / 2 - 1.18], [-Math.PI / 2, D - 2.4, W / 2 - 1.18]]) q.wall('doors', l, 0.95, Math.sin(ry) * o, 0.08, Math.cos(ry) * o, ry, { n: Math.round(l / 0.42) });
  // the galleries at each floor, behind the piers
  for (const y of [1.15, 2.45, 3.7]) { q.box(TR, W - 1.2, 0.13, D - 1.2, 0, y, 0); }
  for (const s of [-1, 1]) { q.rail('bronze', [-W / 2 + 0.6, s * (D / 2 - 0.62)], [W / 2 - 0.6, s * (D / 2 - 0.62)], 1.28, 0.18, 0.5); q.rail('bronze', [s * (W / 2 - 0.62), -D / 2 + 0.6], [s * (W / 2 - 0.62), D / 2 - 0.6], 1.28, 0.18, 0.5); }
  const pier = (x, z, ry) => { // (square, slenderest a third of the way up, opening out under the roof on the wall's own line)
    const at = (y, w) => [y, w], P = [at(0.08, 0.2), at(1.7, 0.13), at(3.6, 0.17), at(4.35, 0.27), at(4.75, 0.52)], l = [];
    for (let i = 0; i + 1 < P.length; i++) { const [y0, w0] = P[i], [y1, w1] = P[i + 1], d0 = Math.min(0.24, w0 + 0.06), d1 = Math.min(0.24, w1 + 0.06);
      l.push([[-w0, y0, d0], [w0, y0, d0], [w1, y1, d1], [-w1, y1, d1]], [[w0, y0, -d0], [-w0, y0, -d0], [-w1, y1, -d1], [w1, y1, -d1]], [[w0, y0, d0], [w0, y0, -d0], [w1, y1, -d1], [w1, y1, d1]], [[-w0, y0, -d0], [-w0, y0, d0], [-w1, y1, d1], [-w1, y1, -d1]]); }
    q.add(TR, quads(l), x, 0, z, ry);
  };
  for (let i = 0; i <= 9; i++) { const x = -a + 2 * a * i / 9; for (const s of [-1, 1]) pier(x, s * b, 0); }
  for (let i = 1; i < 11; i++) { const z = -b + 2 * b * i / 11; for (const s of [-1, 1]) pier(s * a, z, Math.PI / 2); }
  q.box(TR, W, 0.42, D, 0, 4.75, 0); q.box(TS, W + 0.05, 0.05, D + 0.05, 0, 5.17, 0); q.box(TR, W - 0.05, 0.12, D - 0.05, 0, 5.22, 0); q.lid('roof', W - 0.4, D - 0.4, 0, 5.35, 0);
  q.block('panel', 6.4, 0.5, 8, 0, 5.34, -1); q.box('steel', 1.4, 0.28, 1, -3.9, 5.34, 3.6);
  q.sign('DAVID GEFFEN HALL', 'stone', 0.26, 0, 4.84, D / 2 + 0.012);
  return q;
}
/** The Beaumont (Eero Saarinen, 1965) and the Library for the Performing Arts on it and behind it: a deep travertine attic on
 *  two crossed piers over a wall of glass, and on the roof the little theatre of 2012 in its aluminium blinds. Front to +x. */
function beaumont() {
  const q = new Skin(), W = 16.5, D = 14.2, x1 = W / 2, zn = -D / 2, zs = D / 2, cut = 3.6; // (the plaza takes its corner by the Met: x over 1.65, z over zs - cut)
  const deck = [[-x1, zn], [x1, zn], [x1, zs - cut], [1.65, zs - cut], [1.65, zs], [-x1, zs]];
  q.ring('travertine', deck.map(([x, z]) => [x > 8 ? x - 1.6 : x, z]), 0, 2.15, { top: null, each: (i, l, dx, dz) => (dz < -0.9 && l > 9 ? 'curtaindk' : 'travertine') });
  q.wall('curtaindk', D - cut - 0.3, 2.0, x1 - 1.58, 0.1, (zn + zs - cut) / 2, Math.PI / 2, { m: 2, n: 18 }); q.wall('doors', 4.6, 0.85, x1 - 1.55, 0.02, (zn + zs - cut) / 2, Math.PI / 2, { n: 8 });
  // the attic: its beam runs the whole front, coffered underneath
  q.ring('travertine', deck, 2.15, 3.55, { top: 0x8b8880 }); q.flat(TS, [...deck].reverse().map(([x, z]) => [x, z]), 2.15);
  q.box(TS, W + 0.04, 0.05, D - cut, 0, 2.3, -cut / 2); q.box(TR, W + 0.12, 0.09, D - cut + 0.1, 0, 3.52, -cut / 2);
  q.flat(TS, deck, 2.13); for (let i = 0; i < 9; i++) q.box(TR, 1.5, 0.12, 0.09, x1 - 0.8, 2.04, zn + 0.5 + i * 1.2);
  for (const z of [zn + 2.1, zs - cut - 2.1]) { q.box(TR, 0.36, 2.15, 1.05, x1 - 0.7, 0, z); q.box(TR, 1.05, 2.15, 0.36, x1 - 0.7, 0, z); }
  // the narrow windows of the stacks, on Amsterdam Avenue and 65th Street
  q.wall('louver', D - 2, 0.42, -x1 - 0.012, 2.6, 0, -Math.PI / 2); q.wall('louver', W - 3, 0.42, 0, 2.6, zn - 0.012, Math.PI);
  q.wall('shops', 5, 0.85, -x1 - 0.012, 0.05, 2.5, -Math.PI / 2, { n: 6 }); q.sign('LIBRARY FOR THE PERFORMING ARTS', 'stone', 0.2, -x1 - 0.02, 1.35, 2.5, -Math.PI / 2);
  // the roof theatre in its blinds, and a planted roof
  q.block('curtain', 6.4, 1.3, 5.2, -1.6, 3.55, -2.6, 0, { m: 2 }); q.block('louver', 7.2, 0.95, 5.9, -1.6, 3.8, -2.6, 0, { top: null }); q.box('steel', 7.3, 0.06, 6, -1.6, 4.75, -2.6); q.box('steel', 7.3, 0.05, 6, -1.6, 4.9, -2.6);
  q.floor('bed', 5, 5.6, 4.6, 3.58, -2.2); q.block('panel', 2.6, 0.8, 2.6, -5.5, 3.55, 3.4);
  q.sign('LINCOLN CENTER THEATER', 'stone', 0.24, x1 + 0.02, 2.7, (zn + zs - cut) / 2, Math.PI / 2);
  return q;
}
/** Juilliard and Alice Tully Hall (Belluschi 1969; Diller Scofidio + Renfro 2009): a long travertine block with its window
 *  slots, whose upper storeys run on toward Broadway over a glass lobby and come to a point in the air. */
function juilliard() {
  const q = new Skin(), W = 26.6, D = 7.8, H = 7, x0 = -W / 2, n = -D / 2, s = D / 2;
  // the old block
  const xa = 3.4, L = xa - x0;
  q.block('travertine', L, H, D, (x0 + xa) / 2, 0, 0, 0, { skip: 'e' });
  for (const [ry, z] of [[0, s], [Math.PI, n]]) {
    const o = z > 0 ? 0.012 : -0.012;
    for (const [y, h, t] of [[0.95, 0.42, 'louver'], [2.2, 0.5, 'curtaindk'], [3.35, 0.5, 'curtaindk'], [4.5, 0.42, 'curtaindk'], [5.7, 0.55, 'curtaindk']]) q.wall(t, L - 2.4, h, (x0 + xa) / 2 - 0.2, y, z + o, ry, { m: 1 });
    q.box(TS, L + 0.05, 0.1, 0.16, (x0 + xa) / 2, 1.75, z); q.box(TS, L + 0.05, 0.1, 0.16, (x0 + xa) / 2, 6.55, z);
    for (let i = 0; i < 9; i++) q.box(TR, 0.32, H, 0.2, x0 + 0.5 + i * (L - 1) / 8, 0, z);
  }
  q.wall('curtaindk', D - 1.5, 4.4, x0 - 0.012, 1.8, 0, -Math.PI / 2, { m: 5 }); q.wall('shops', 6, 0.9, -6, 0.03, s + 0.03, 0, { n: 6 }); q.sign('THE JUILLIARD SCHOOL', 'stone', 0.3, -6, 1.12, s + 0.11);
  // the point: its plan narrows to Broadway's slant, its underside climbs from the lobby's eaves to the corner
  const P = [[xa, s], [W / 2 + 0.9, s], [W / 2 - 4.6, n], [xa, n]], lo = [1.75, 3.9, 2.9, 1.75], face = (a, b, t, m) => q.panel(t, [P[a][0], lo[a], P[a][1]], [P[b][0], lo[b], P[b][1]], [P[b][0], H, P[b][1]], [P[a][0], H, P[a][1]], m, 2);
  face(0, 1, 'travertine', 4); face(1, 2, 'curtainlt', 3); face(2, 3, 'travertine', 3);
  q.add(TS, quads([[[P[0][0], lo[0], P[0][1]], [P[3][0], lo[3], P[3][1]], [P[2][0], lo[2], P[2][1]], [P[1][0], lo[1], P[1][1]]]])); q.flat(0x8b8880, P, H);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const x = xa + 0.9 + i * 0.98, y = 4.45 + r * 0.85; if (rnd(r * 31 + i) > 0.16 && y > 1.75 + (x - xa) / 10.8 * 2.15 + 0.3) q.box('dark', 0.42, 0.36, 0.03, x, y, s + 0.005); }
  // the lobby of Tully Hall under it, and its stand of steps by the corner
  const lobby = 'curtain', g = [[xa, s - 0.35], [W / 2 - 1.1, s - 0.35], [W / 2 - 5, n + 0.3], [xa, n + 0.3]], gl = [1.75, 3.3, 2.6, 1.75], pane = (a, b, m) => q.panel(lobby, [g[a][0], 0.05, g[a][1]], [g[b][0], 0.05, g[b][1]], [g[b][0], gl[b], g[b][1]], [g[a][0], gl[a], g[a][1]], m, 1);
  pane(0, 1, 6); pane(1, 2, 5); pane(2, 3, 4);
  for (const [x, z, X, y] of [[6, s - 0.9, 7, 2.3], [9, s - 1.1, 10.2, 3], [7, n + 1, 7.8, 2.4]]) q.limb('white', [x, 0, z], [X, y, z], 0.1, 0.1, 7);
  q.sign('ALICE TULLY HALL', 'stone', 0.34, 7.6, 1.9 + 0.9, s + 0.03);
  // the roof
  for (const [x, z, w, d, h] of [[-9, 0.6, 5, 3, 0.7], [-1.5, -0.8, 6, 3, 0.55], [-5.6, 1.4, 1.6, 1.6, 0.9]]) q.block('panel', w, h, d, x, H, z);
  q.box(TR, L, 0.16, 0.14, (x0 + xa) / 2, H, s - 0.07); q.box(TR, L, 0.16, 0.14, (x0 + xa) / 2, H, n + 0.07); q.box(TR, 0.14, 0.16, D, x0 + 0.07, H, 0);
  return q;
}
/** The Guggenheim Bandshell (1969), open to the park (+x): a white shell folded like a leaf, coming to a point. */
function bandshell() {
  const q = new Skin(), H = 3.6, w = 2.9, N1 = 14, M = 11, l = [], b = [], C = 0xf0ece0;
  // each rib leans forward from the back wall: at (a) round the plan, at (t) up it
  const at = (i, j) => { const a = -1 + 2 * i / N1, t = j / M, r = Math.pow(1 - t, 0.8) * (1 + 1.2 * t), k = i % 2 ? 0.05 : -0.05; return [-1.5 + (1 - a * a) * -0.55 * r + Math.pow(t, 1.4) * 2.3 + k, 0.3 + t * (H - 0.3), a * w * Math.max(0.01, r)]; };
  for (let i = 0; i < N1; i++) for (let j = 0; j < M; j++) { const A = at(i, j), B = at(i + 1, j), D = at(i + 1, j + 1), E = at(i, j + 1), back = (p) => [p[0] - 0.14, p[1] + 0.03, p[2]]; l.push([B, A, E, D]); b.push([back(A), back(B), back(D), back(E)]); }
  q.add(C, quads(l)); q.add(0xd8d3c6, quads(b));
  // its rims, thick
  for (const i of [0, N1]) for (let j = 0; j < M; j++) q.limb(C, at(i, j), at(i, j + 1), 0.13, 0.11, 6);
  q.box(TS, 3.6, 0.3, 6.4, 0.3, 0, 0); q.box(0x8a6f52, 3.4, 0.03, 6.1, 0.35, 0.3, 0); for (let i = 0; i < 3; i++) q.box(TS, 0.3, 0.24 - i * 0.08, 5, 2.2 + i * 0.28, 0, 0);
  q.box('dark', 0.05, 0.8, 0.9, -1.62, 0.3, 0);
  return q;
}

export function buildLincoln(c) {
  const { animators, lite, tree, inRingBox } = c, Q = new Quarter(c), F = LINCOLN, r = F.r, on = (u, v) => F(u, v);
  const put = (id, h, paint, o) => { const p = ownAt(id); return Q.put(id, p.x, p.z, r, [p.w, p.d, h || p.height], paint, { tint: 0xd8d0be, ...o }); };
  put('david_h_koch_theater', 0, koch(), { hp: 300 });
  put('lincoln_center_met_opera', 0, met(), { hp: 420 });
  put('david_geffen_hall', 0, geffen(), { hp: 280 });
  put('vivian_beaumont_theater', 0, beaumont(), { hp: 280 });
  put('juilliard_school', 0, juilliard(), { hp: 320 });
  put('guggenheim_bandshell', 0, bandshell(), { hp: 60 });

  // ---- the plaza's paving: rings and spokes of travertine in dark setts, round the fountain ----
  {
    const g = new Skin(), Y = 0.052, LIGHT = 0xd3cab6, MID = 0x9b958a;
    g.floor('greystone', 17.3, 10.3, -2.6, Y, 0.1); g.floor('paving', 3, 26.4, 7.7, Y, 1);
    const band = (r0, r1, a0, a1, n, col, y) => { const l = []; for (let i = 0; i < n; i++) { const p = (k, q) => { const a = a0 + (a1 - a0) * k / n; return [Math.cos(a) * q, y, Math.sin(a) * q]; }; l.push([p(i, r1), p(i, r0), p(i + 1, r0), p(i + 1, r1)]); } g.add(col, quads(l)); };
    for (const [a, b] of [[1.9, 2.15], [3.1, 3.4], [4.55, 4.85]]) band(a, b, 0, TAU, 40, LIGHT, Y + 0.016);
    for (let i = 0; i < 16; i++) { const a = (i + 0.5) * TAU / 16; band(1.9, 4.9, a - 0.045, a + 0.045, 1, LIGHT, Y + 0.028); }
    // the square round the circle
    for (const [u, v, w, d] of [[-2.6, 5.05, 17.3, 0.24], [-2.6, -4.9, 17.3, 0.24], [5.95, 0.1, 0.24, 10.2], [-5.2, 0.1, 0.24, 10.2], [-10.9, 0.1, 0.3, 10.2], [-8, 0.1, 0.18, 10.2]]) g.lid(LIGHT, w, d, u, Y + 0.02, v);
    // the steps to Columbus Avenue (as low as a street can have them: their lit risers draw them)
    for (let i = 0; i < 6; i++) { g.lid(0xc9c1ae, 0.26, 24, 6.55 + i * 0.36, Y + 0.02, 0.6); g.lid(i % 2 ? 'warm' : 0xefe2c0, 0.05, 24, 6.71 + i * 0.36, Y + 0.022, 0.6); }
    // Hearst Plaza, and Damrosch Park's paving
    g.floor('paving', 9, 13.2, -15.9, Y, -11.8); g.floor('paving', 17, 13.4, -28.2, Y, 14.6); g.floor('paving', 11, 12, -12.8, Y, 14.2);
    for (let i = 0; i < 7; i++) g.lid(0xb9b2a2, 0.16, 13, -36 + i * 2.7, Y + 0.02, 14.6);
    // the pool, a sheet of dark water a hand deep
    g.box(0x5b5a55, 8.7, 0.045, 3.7, -15.8, Y, -14.75); g.lid('water', 8.45, 3.45, -15.8, Y + 0.058, -14.75);
    // the grove's bed
    g.floor('hedge', 8.4, 3.3, -13.7, Y + 0.018, -9.35); for (const v of [-7.6, -11.05]) g.box(0xcfc7b5, 8.7, 0.12, 0.16, -13.7, 0.02, v);
    Q.ground(g, F.x, F.z, r);
  }
  // ---- the Revson Fountain: a ring of black granite over the water, and the jets ----
  {
    const q = new Skin(), n = 28, R0 = 0.98, R1 = 1.4, l = [], G = 0x23252a;
    const p = (i, R, y) => [Math.cos(i * TAU / n) * R, y, Math.sin(i * TAU / n) * R];
    for (let i = 0; i < n; i++) l.push([p(i, R1, 0.2), p(i, R0, 0.2), p(i + 1, R0, 0.2), p(i + 1, R1, 0.2)], [p(i + 1, R1, 0.13), p(i, R1, 0.13), p(i, R1, 0.2), p(i + 1, R1, 0.2)], [p(i, R0, 0.06), p(i + 1, R0, 0.06), p(i + 1, R0, 0.2), p(i, R0, 0.2)], [p(i + 1, R1 - 0.12, 0.05), p(i, R1 - 0.12, 0.05), p(i, R1, 0.13), p(i + 1, R1, 0.13)]);
    q.add(G, quads(l)); q.cyl('water', R0 + 0.01, R0 + 0.01, 0.05, n, 0, 0.07, 0);
    for (let i = 0; i < 12; i++) q.box('warm', 0.05, 0.03, 0.05, Math.cos(i * TAU / 12) * 0.86, 0.12, Math.sin(i * TAU / 12) * 0.86);
    const [x, z] = on(0, 0), b = Q.put('revson_fountain', x, z, r, [2.8, 2.8, 0.5], q, { one: true, soft: true, name: 'Revson Fountain', tint: 0x33363a, hp: 20 });
    if (b) {
      const j = [];
      const jet = (u, v, h, w) => { const g = new THREE.CylinderGeometry(w * 1.7, w * 0.6, h, 5, 1, true); g.translate(u, h / 2 + 0.1, v); j.push(g); for (let k = 0; k < 5; k++) { const t = new THREE.OctahedronGeometry(w * (0.7 + rnd(k * 9 + u * 77 + v * 31)), 0), g2 = mergeGeometries([t.index ? t : (t.setIndex([...Array(t.attributes.position.count).keys()]), t)], false); g2.translate(u + (rnd(k + u * 13) - 0.5) * w * 7, h * (0.8 + 0.28 * rnd(k * 3 + v * 7)), v + (rnd(k * 5 + v * 11) - 0.5) * w * 7); j.push(g2); } };
      for (let i = 0; i < 24; i++) jet(Math.cos(i * TAU / 24) * 0.8, Math.sin(i * TAU / 24) * 0.8, 0.75, 0.018);
      for (let i = 0; i < 14; i++) jet(Math.cos(i * TAU / 14 + 0.2) * 0.45, Math.sin(i * TAU / 14 + 0.2) * 0.45, 1.35, 0.024);
      for (const [u, v] of [[0, 0], [0.14, 0.06], [-0.1, 0.12], [0.02, -0.15]]) jet(u, v, 2.2, 0.035);
      const paint = new Skin(); for (const g of j) paint.add('white', g);
      const jets = new THREE.Mesh(paint.geometry(), skin()); jets.position.set(x, 0, z); jets.name = 'revson jets'; jets.userData.procedural = true; c.scene.add(jets);
      animators.push({ update(dt, t) { if (b.destroyed) { jets.visible = false; return; } jets.scale.y = 0.72 + 0.28 * Math.sin(t * 0.7) * Math.sin(t * 0.23) + 0.03 * Math.sin(t * 9); jets.rotation.y = t * 0.05; } });
    }
  }
  // ---- Hearst Plaza: the two bronze shapes in the pool (Henry Moore's Reclining Figure, as rough stones), the grove, the tilted lawn ----
  {
    const q = new Skin(), B = 0x46564e;
    q.ball(B, 0.42, -0.62, 0.42, 0, 0.8, 1.15, 0.7, 9); q.ball(B, 0.24, -0.72, 0.98, 0.05, 1.1, 1.2, 0.8, 8); q.ball(B, 0.2, -0.45, 0.2, 0.2, 1.4, 1, 0.8, 7);
    q.ball(B, 0.5, 0.62, 0.34, 0.05, 1.05, 0.95, 0.62, 9); q.ball(B, 0.3, 0.95, 0.62, 0, 0.8, 1.2, 0.8, 8); q.ball(B, 0.24, 0.35, 0.2, -0.12, 1.3, 1, 0.9, 7);
    const [x, z] = on(-13.75, -14.4); Q.put('reclining_figure', x, z, r + 0.3, [2.4, 0.9, 1.3], q, { one: true, name: 'Reclining Figure', tint: 0x5f8f7c, hp: 24, uproot: { label: 'BRONZE', power: 0.9 } });
  }
  {
    // (grass on a warped roof over a glass restaurant: its low corner comes down to the plaza)
    const q = new Skin(), w = 8.8, d = 2.7, y = [[1.55, 0.75], [0.62, 0.2]], n = 8, m = 4, at = (i, j) => { const a = i / n, b = j / m; return [-w / 2 + a * w, y[0][0] * (1 - a) * (1 - b) + y[0][1] * a * (1 - b) + y[1][0] * (1 - a) * b + y[1][1] * a * b + 0.1, -d / 2 + b * d]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) q.panel('hedge', at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j), 1, 1);
    const edge = (list, t) => { for (let k = 0; k + 1 < list.length; k++) { const [a, b] = [list[k], list[k + 1]]; q.panel(t, [a[0], 0, a[2]], [b[0], 0, b[2]], [b[0], b[1] - 0.1, b[2]], [a[0], a[1] - 0.1, a[2]]); q.add(0xcfd2d0, quads([[[a[0], a[1] - 0.1, a[2]], [b[0], b[1] - 0.1, b[2]], b, a]])); } }, row = (k, f) => Array.from({ length: k + 1 }, (_, i) => f(i));
    edge(row(n, (i) => at(i, m)), 'curtainlt'); edge(row(n, (i) => at(n - i, 0)), 'curtainlt'); edge(row(m, (j) => at(0, j)), 'curtainlt'); edge(row(m, (j) => at(n, m - j)), 'curtainlt');
    const [x, z] = on(-13.8, -17.9); Q.put('illumination_lawn', x, z, r, [w, d, 1.6], q, { one: true, name: 'Laurie M. Tisch Illumination Lawn', tint: 0x55703a, hp: 40, soft: true });
  }
  const plant = (u, v, s, kind = 'plane') => { const [x, z] = on(u, v); if (!inRingBox(x, z)) tree(x, z, s, kind); };
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) if (!lite || (i + j) % 2) plant(-17.2 + i * 1.4, -10.6 + j * 1.2, 0.42);
  // ---- Damrosch Park: rows of planters with their trees, and benches ----
  for (const v of [9.4, 20.2]) for (let i = 0; i < 9; i++) {
    const u = -30 + i * 2.6; if (u > -8) continue;
    const q = new Skin(); q.box(0xc3bba9, 1.5, 0.2, 0.9); q.floor('flowers', 1.35, 0.75, 0, 0.21, 0); const [x, z] = on(u, v); Q.small(q, x, z, r, 0.7); if (!lite || i % 2) plant(u, v, 0.4);
  }
  for (let i = 0; i < (lite ? 8 : 16); i++) for (const v of [11.4, 12.7, 14, 15.3, 16.6, 17.9]) { const q = new Skin(); q.box(0x2e5a46, 0.05, 0.15, 0.95, 0, 0.0, 0); q.box(0x35674f, 0.26, 0.03, 0.95, -0.05, 0.15, 0); q.box(0x35674f, 0.04, 0.24, 0.95, 0.1, 0.17, 0); const [x, z] = on(-30.8 + i * 1.05, v); Q.small(q, x, z, r, 0.45); }
  // ---- benches and lamps on the plaza ----
  for (const [u, v] of [[-7.2, 3.6], [-7.2, 0], [-7.2, -3.4], [3.6, 4.1], [3.6, -3.9]]) { const q = new Skin(); q.box(0xd6cfbe, 0.34, 0.17, 1.5); const [x, z] = on(u, v); Q.small(q, x, z, r, 0.6); }
  for (const [u, v] of [[-9.6, 4.3], [-9.6, -4.2], [5.2, 4.3], [5.2, -4.2], [-10.8, -7], [-10.8, -16.6], [-20, 21], [-8, 21], [-33, 21.3], [-33, 8.8]]) { const q = new Skin(); q.cyl('bronze', 0.03, 0.05, 1.7, 6); q.cyl('warm', 0.13, 0.13, 0.32, 8, 0, 1.7, 0); q.cyl('bronze', 0.17, 0.17, 0.05, 8, 0, 2.02, 0); const [x, z] = on(u, v); Q.small(q, x, z, 0, 0.2); }
  return Q.done();
}
