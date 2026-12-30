// New York's other landmarks built in code: Chelsea Piers' head house, the Breuer Building, the Morgan Library, Marble Collegiate
// Church, the ruin of the Smallpox Hospital, the market under the Queensboro Bridge, the bridge at Tudor City, the Javits Center's
// entrance hall; and the letters on the roofs, canopies, doors and steps that the modelled houses lacked (Quarter.hang).
// Outlines: OpenStreetMap contributors, ODbL 1.0; the rest from photographs.
import { quads, gable } from './museumCampus.js';
import { Skin, GRID, rnd, parkQuarter } from './nycKit.js';
import { ownAt, JAVITS, PIERS } from './nycOwn.js';
import { span, lamp, lion } from './nycCivic.js';

const M = 0.2, EAST = GRID + Math.PI / 2, WEST = GRID - Math.PI / 2, NORTH = GRID + Math.PI, MARBLE = 0xd8d2c4, LIME = 0xcdc3ae;
const RED = 'neon';

/** Letters a man's height many times over, standing in their iron frame: lines from the top down, y the roof, h each letter. */
function roofSign(q, lines, h, y, x, z, c = RED) {
  const w = Math.max(...lines.map((l) => l.length)) * h * 1.02, step = h * 1.42, top = y + 0.5 + lines.length * step;
  lines.forEach((l, i) => q.letters(l, c, h, x, top - (i + 1) * step + h * 0.2, z, 0, { d: 0.09, th: 1.02, gap: 2.3 }));
  for (let i = 0; i <= 4; i++) { const u = x - w / 2 + w * i / 4; q.box('iron', 0.045, top - y, 0.045, u, y, z - 0.12); q.limb('iron', [u, y + (top - y) * 0.7, z - 0.12], [u, y, z - 0.9], 0.025, 0.025, 4); }
  for (let i = 0; i <= lines.length; i++) q.box('iron', w, 0.04, 0.04, x, y + 0.45 + i * step, z - 0.12);
  return q;
}
function letters(c, Q) {
  const e = new Skin(); roofSign(e, ['ESSEX', 'HOUSE'], 1.25, 28.25, 0, 0); Q.hang('jw_marriott_essex_house', e, NORTH, { x: 75.8, z: -103.77 });
  const t = new Skin(); roofSign(t, ['TUDOR', 'CITY'], 0.95, 16, 0, 0.3, 0xe9e2d2); Q.hang('tudor_tower', t, WEST, { x: 211.8, z: 286.15 });
}

/** Tudor City's bridge over 42nd Street: a stone deck on two piers and a flat arch, a stair down to the street at each end of it. */
function tudorBridge(c, Q) {
  const T = ownAt('tudor_city_bridge'), q = new Skin(), Y = 1.55, L = 9.3, w = 2.6, S1 = 0xa89a86;
  span(q, S1, 7.4, 0.62, 0, 0.42, w, 0, Y - 0.62, 0, Math.PI / 2, 12); q.lid(0x8d8a82, w, L, 0, Y + 0.01, 0); q.lid('asphalt', 1.66, L, 0, Y + 0.03, 0); for (let i = 0; i < 8; i++) q.box(0xd9b23a, 0.045, 0.012, 0.62, 0, Y + 0.036, -L / 2 + 0.6 + i * (L - 1.2) / 7); for (const s of [-1, 1]) q.box(0xb3ada0, 0.06, 0.05, L, s * 0.86, Y + 0.01, 0); /* (the roadway of Tudor City Place, between its kerbs) */ q.add(0x6f685c, quads([[[w / 2, Y - 0.24, L / 2], [-w / 2, Y - 0.24, L / 2], [-w / 2, Y - 0.24, -L / 2], [w / 2, Y - 0.24, -L / 2]]]));
  for (const s of [-1, 1]) { q.block('ashlar', w, Y - 0.02, 0.9, 0, 0, s * (L / 2 - 0.45)); q.rail(S1, [s * (w / 2 - 0.06), -L / 2], [s * (w / 2 - 0.06), L / 2], Y, 0.22, 0.16, { cap: 0xb7a994, top: 0.05, wide: 0.12, post: 0.06 }); q.sign('TUDOR CITY', 'gold', 0.24, s * (w / 2 + 0.03), Y - 0.24, 0, s * Math.PI / 2, { w: 2.4, back: 0x5a5144, board: 0.02, thick: 0.03 }); for (const v of [-1, 1]) lamp(q, s * (w / 2 - 0.1), v * 3.9, 0.6, { y: Y + 0.24, n: 1, c: 'iron' }); }
  const b = Q.put('tudor_city_bridge', T.x, T.z, T.rot, [w, L, 1.85], q, { hp: 90, tint: S1, one: false }); if (b) b.overhead = true;
}

/** The glass cube on the General Motors plaza: clear, so what one sees is its fins, its edges and the stair that winds down inside round a glass lift. */
function cube(c, Q) {
  const A = ownAt('apple_cube'), q = new Skin(), r = 0.98, E = 0xdfeaee;
  q.box(0xb9bcbc, 2.8, 0.05, 2.8, 0, 0, 0); q.box(0xd5d7d6, 2.3, 0.05, 2.3, 0, 0.05, 0);
  for (const s of [-1, 1]) for (let i = 0; i <= 3; i++) { const u = -r + i * 2 * r / 3, t = i % 3 ? 0.009 : 0.016; q.box(E, t, 2, 0.035, u, 0.1, s * r); q.box(E, 0.035, 2, t, s * r, 0.1, u); }
  for (const y of [0.1, 0.76, 1.42, 2.08]) for (const s of [-1, 1]) { const t = y > 0.2 && y < 2 ? 0.007 : 0.014; q.box(E, 2 * r, t, t, 0, y, s * r); q.box(E, t, t, 2 * r, s * r, y, 0); }
  for (let i = 1; i < 3; i++) { const u = -r + i * 2 * r / 3; q.box(E, 0.014, 0.05, 2 * r, u, 2.04, 0); q.box(E, 2 * r, 0.05, 0.014, 0, 2.04, u); }
  q.cyl('glass', 0.26, 0.26, 0.85, 12, 0, 0.1, 0); q.cyl(E, 0.28, 0.28, 0.03, 12, 0, 0.95, 0);
  for (let i = 0; i < 12; i++) { const a = i * 0.42; q.box(0xc9d6da, 0.36, 0.02, 0.14, Math.cos(a) * 0.5, 0.1 + 0.02 * (11 - i), -Math.sin(a) * 0.5, a); }
  for (const u of [-0.28, 0, 0.28]) q.box('steel', 0.02, 0.52, 0.05, u, 0.1, r + 0.01); q.box('steel', 0.58, 0.025, 0.12, 0, 0.62, r + 0.01);
  Q.put('apple_cube', A.x, A.z, GRID - Math.PI / 2, [2.1, 2.1, 2.1], q, { hp: 30, tint: 0xdfeaee });
}

function doorsAndSteps(c, Q) {
  // Carnegie Hall: its glass canopy, banners, bills (+z: 57th Street)
  const q = new Skin(), z = 32.8 * M; q.box(0x3a3f42, 5.3, 0.13, 0.5, 8.7 * M, 1.06, z + 0.2); q.box('cream', 5.1, 0.02, 0.4, 8.7 * M, 1.05, z + 0.2); q.sign('CARNEGIE HALL', 'gold', 0.17, 8.7 * M, 1.05, z + 0.47, 0, { w: 3 }); for (const x of [-3.2, 20.6]) q.limb('steel', [x * M, 1.7, z - 0.55], [x * M, 1.18, z + 0.3], 0.02, 0.02, 4);
  for (const x of [1.4, 6.2, 11.2, 16.2]) { q.box(0xa3161c, 0.34, 1.7, 0.03, x * M, 2.35, 29.6 * M); q.box(0xf0c25a, 0.2, 0.05, 0.035, x * M, 3.6, 29.6 * M); q.box('iron', 0.03, 0.03, 0.2, x * M, 4.04, 29.35 * M); } for (const x of [-17.6, -10, 22]) q.wall('posters', x > 0 ? 0.6 : 0.9, 0.72, x * M, 0.12, 29.45 * M + 0.02, 0, { n: x > 0 ? 1 : 2 });
  Q.hang('carnegie_hall', q, -0.509 + Math.PI, {});
  // St. Patrick's: the terrace with its steps on three sides, bronze doors, the gable over them crocketed, pinnacles
  const p = new Skin(), f = 57 * M, W = 9.5; p.box(MARBLE, W, 0.3, 0.95, 0, 0, f + 0.55); for (let i = 0; i < 4; i++) { p.box(0xc9c3b4, W + 0.16 * (4 - i), 0.06 * (i + 1), 0.95 + 0.1 * (4 - i), 0, 0, f + 0.5 + 0.05 * (4 - i)); }
  for (const s of [-1, 1]) { p.wall('grille', 0.66, 1.25, s * 14.2 * M, 0.3, 57.45 * M); p.box(MARBLE, 0.06, 1.3, 0.08, s * 14.2 * M, 0.3, 57.5 * M); lamp(p, s * 3.6, f + 0.85, 0.7, { y: 0.3, n: 1, c: 'iron' }); for (const u of [9.6, 18.8]) { p.box(MARBLE, 0.3, 0.5, 0.3, s * u * M, 6.9, 58 * M); p.cyl(MARBLE, 0.0, 0.2, 1, 4, s * u * M, 7.4, 58 * M); } }
  p.wall('grille', 1.12, 1.55, 0, 0.3, 53.6 * M); p.box('bronze', 0.05, 1.55, 0.05, 0, 0.3, 53.7 * M); p.box(MARBLE, 1.2, 0.1, 0.12, 0, 1.85, 53.8 * M);
  for (const s of [-1, 1]) { p.limb(0xe2dccd, [s * 4.6 * M, 14.8 * M, 56.9 * M], [0, 25.4 * M, 56.9 * M], 0.07, 0.06, 4); for (let k = 1; k < 7; k++) { const t = k / 7; p.box(0xe2dccd, 0.1, 0.12, 0.12, s * 4.6 * M * (1 - t), (14.8 + 10.6 * t) * M + 0.02, 56.9 * M); } p.box(MARBLE, 0.2, 2.8, 0.2, s * 5 * M, 0.3, 57 * M); p.cyl(MARBLE, 0, 0.14, 0.7, 4, s * 5 * M, 3.1, 57 * M); }
  p.cyl(0xe2dccd, 0, 0.1, 0.5, 5, 0, 25.2 * M, 56.9 * M); p.box('gold', 0.03, 0.3, 0.03, 0, 28 * M, 56.9 * M); p.box('gold', 0.18, 0.03, 0.03, 0, 29 * M, 56.9 * M);
  Q.hang('st_patricks_cathedral', p, -0.497 - Math.PI / 2, { x: 116 - 0.086, z: 66.6 - 0.119 }); // (the model is set by the middle of its box, which is not its origin)
  // the bus terminal: doors, shops, a lit canopy with its name, coaches at their platforms over it (+z: Eighth Avenue)
  const b = new Skin(); b.box(0x2f3336, 27.4, 0.95, 0.06, 0, 0, 119.4 * M);
  for (let i = 0; i < 9; i++) { const x = -12 + i * 3; b.wall([1, 4, 7].includes(i) ? 'doors' : 'shops', 2.7, 0.88, x, 0.03, 119.62 * M, 0); b.box(0x55595d, 0.2, 1, 0.12, x + 1.5, 0, 119.6 * M); }
  b.box(0xd8dcde, 27.6, 0.16, 0.42, 0, 0.98, 119.5 * M + 0.2); b.box('cream', 27, 0.02, 0.3, 0, 0.97, 119.5 * M + 0.2); for (const x of [-9, 0, 9]) b.sign('PORT AUTHORITY BUS TERMINAL', 'blue', 0.17, x, 0.98, 119.5 * M + 0.43, 0, { w: 4 });
  for (let i = 0; i < 6; i++) { const x = -13 + i * 2.05, y = 1.16; b.box('dark', 1.7, 0.84, 0.05, x, y, 119.35 * M); b.box(0xe9ecee, 0.62, 0.6, 0.12, x, y + 0.06, 119.5 * M); b.box('glass', 0.54, 0.26, 0.02, x, y + 0.3, 119.5 * M + 0.065); b.box([0x24509a, 0xa3161c, 0x1f7a4c][i % 3], 0.62, 0.07, 0.02, x, y + 0.14, 119.5 * M + 0.065); b.box('bulb', 0.4, 0.05, 0.02, x, y + 0.58, 119.5 * M + 0.065); for (const s of [-1, 1]) b.box('cream', 0.08, 0.05, 0.02, x + s * 0.23, y + 0.08, 119.5 * M + 0.07); b.box(0xf0c23a, 0.05, 0.84, 0.08, x + 1.02, y, 119.45 * M); }
  // (and along 42nd and 41st Streets shops and ways in under the trusses, where there was a bare wall)
  for (const [s, x0, z0, n] of [[1, 13.8, 3, 7], [-1, 14.1, -14.6, 13]]) for (let i = 0; i < n; i++) { const z = z0 + i * 3, x = s * (x0 + 0.07); if (z > 22.4) continue;
    b.box(0x2f3336, 0.08, 1.02, 3, s * (x0 + 0.02), 0, z); b.wall(i % 4 === 2 ? 'doors' : 'shops', 2.7, 0.86, x, 0.03, z, s * Math.PI / 2); b.box(0x55595d, 0.1, 1.02, 0.2, x, 0, z + 1.5); b.box(0xd8dcde, 0.34, 0.1, 3, s * (x0 + 0.2), 1, z); if (i % 4 === 2) b.sign(['BUSES', 'SUBWAY'][(i >> 2) % 2], 'blue', 0.15, s * (x0 + 0.38), 0.98, z, s * Math.PI / 2, { w: 1.4 }); }
  Q.hang('port_authority_bus_terminal', b, -0.503 + Math.PI / 2, {});
}

/** The Javits Center's crystal hall on Eleventh Avenue: a stepped house of dark glass in a white space frame, before it a round of paving, flags. */
function javits(c, Q) {
  const J = ownAt('javits_entrance'), q = new Skin(); // (+z: the avenue)
  q.bar('panes', -4, 4, -1.8, 1.2, 0, 2.6, { n: 8, nd: 3, m: 3, top: 'glass' }); q.bar('panes', -3, 3, -1.8, 0.4, 2.6, 3.8, { n: 6, nd: 2, m: 1, top: 'glass' }); q.bar('panes', -2, 2, -1.8, -0.4, 3.8, 4.8, { n: 4, nd: 1, m: 1, top: 'glass' });
  for (const [w, d, y] of [[8, 1.2, 2.6], [6, 0.4, 3.8], [4, -0.4, 4.8]]) { q.box(0xdfe3e5, w + 0.12, 0.08, 0.1, 0, y - 0.04, d + 0.03); for (const s of [-1, 1]) q.box(0xdfe3e5, 0.1, 0.08, d + 1.8, s * (w / 2 + 0.03), y - 0.04, (d - 1.8) / 2); }
  for (let i = 0; i <= 8; i++) q.box(0xdfe3e5, 0.05, 2.6, 0.08, -4 + i, 0, 1.25);
  q.wall('doors', 5, 0.86, 0, 0.03, 1.215, 0, { n: 8 }); q.box(0xdfe3e5, 5.6, 0.1, 1, 0, 0.92, 1.65); for (const s of [-1, 1]) q.box(0xdfe3e5, 0.08, 0.92, 0.08, s * 2.6, 0, 2.05); q.sign('JAVITS CENTER', 'dark', 0.4, 0, 1.04, 2.1, 0, { w: 4.4 });
  Q.put('javits_entrance', J.x, J.z, EAST, [8, 3.9, 4.8], q, { hp: 90, tint: 0x3d515e, box: [0, 0.15] });
  const g = new Skin(), n = 20; for (const [r0, r1, col] of [[0, 0.7, 0x5f6468], [0.7, 1.5, 0xb9b4a6], [1.5, 1.7, 0x5f6468], [1.7, 2.6, 0xa9a69c]]) g.add(col, quads(Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n, b = (i + 1) * 2 * Math.PI / n; return [[Math.cos(b) * r0, 0.055, Math.sin(b) * r0], [Math.cos(b) * r1, 0.055, Math.sin(b) * r1], [Math.cos(a) * r1, 0.055, Math.sin(a) * r1], [Math.cos(a) * r0, 0.055, Math.sin(a) * r0]]; }).map((k) => (r0 ? k : k.slice(0, 3))).map((k) => k.reverse()))); // (paving)
  { const [x, z] = JAVITS(20.6, 3.6); Q.ground(g, x, z, GRID); }
  for (let i = 0; i < 10; i++) { const p = new Skin(), [x, z] = JAVITS(23.1, -14.6 + i * 2.5); p.flag([[0xb22234, 0xf4f0ea, 0x24509a], [0x24509a, 0xf4f0ea, 0xe07a2a], [0xf4f0ea, 0x24509a]][i % 3], 0, 0, 0, 2.5, 0.8, { l: 0.7, hh: 0.42, pale: i % 3 === 1 }); p.cyl(0x8f8a82, 0.16, 0.18, 0.12, 8, 0, 0, 0); Q.small(p, x, z, GRID, 0.3); }
}

/** Chelsea Piers' head house, along the highway between the piers: three lengths of blue and white steel, a tower with a hipped roof at every joint. */
function chelsea(c, Q) {
  PIERS.forEach(([id, len], i) => {
    const o = ownAt(id), q = new Skin(), x = o.w / 2, z = len / 2, h = 3.3; // (+x: the highway)
    q.bar('panel', -x, x - 0.15, -z, z, 0, 1.15, { top: null }); q.bar('shed', -x, x, -z, z, 1.15, h, { top: 'roof', rim: 0.14, rimc: 0x2f5f93 }); q.box(0x2f5f93, 0.35, 0.09, 2 * z, x + 0.1, 1.12, 0);
    for (let k = 0, n = Math.round(len / 2.9); k < n; k++) { const v = -z + (k + 0.5) * len / n; q.wall((k + i) % 3 === 1 ? 'louver' : 'shops', len / n - 0.4, 0.95, x - 0.135, 0.05, v, Math.PI / 2); q.wall('curtaindk', len / n - 0.9, 0.62, x + 0.012, 1.75, v, Math.PI / 2, { m: 1 }); q.box(0xf0f3f4, 0.06, 0.06, len / n - 0.8, x + 0.03, 1.7, v); }
    for (let k = 0, n = Math.round(o.w / 3.2); k < n; k++) { const u = -x + (k + 0.5) * o.w / n; for (const s of [-1, 1]) q.wall('curtaindk', 2, 0.62, u, 1.75, s * (z + 0.012), s > 0 ? 0 : Math.PI, { m: 1 }); q.add(0xb9c0c4, gable(o.w / n * 0.8, 0.75, 2 * z - 2.4), u, h + 0.02, 0); q.box(0x8fa6b2, 0.3, 0.1, 2 * z - 2.6, u, h + 0.7, 0); }
    for (const s of len > 15 ? [-1, 1] : [1]) { const v = s * (z - 1.1); q.bar('shed', x - 1.9, x + 0.25, v - 1.05, v + 1.05, 1.15, 4.5, { top: null }); q.bar('panel', x - 1.9, x + 0.25, v - 1.05, v + 1.05, 0, 1.15, { top: null }); q.wall('doors', 1.6, 0.86, x + 0.262, 0.03, v, Math.PI / 2); const r = [[x - 2.05, v + 1.2], [x + 0.4, v + 1.2], [x + 0.4, v - 1.2], [x - 2.05, v - 1.2]], t = [x - 0.82, 5.6, v]; q.add(0x2f5f93, quads(r.map((a, k) => { const b = r[(k + 1) % 4]; return [[a[0], 4.48, a[1]], [b[0], 4.48, b[1]], t]; }))); q.cyl('steel', 0.02, 0.03, 0.9, 5, t[0], 5.55, v); q.box([0xe0562c, 0xf0c23a][(i + (s > 0 ? 1 : 0)) % 2], 0.02, 0.28, 0.5, t[0], 6.1, v + 0.26); }
    if (len > 15) { q.sign('CHELSEA PIERS', 'blue', 0.8, x + 0.06, 2.45, 0, Math.PI / 2, { w: 9, board: 0.05 }); q.sign(['SPORTS CENTER', 'GOLF CLUB', 'FIELD HOUSE'][i % 3], 'neon', 0.3, x + 0.06, 1.3, 6.4, Math.PI / 2, { w: 3 }); }
    Q.put(id, o.x, o.z, o.rot, [o.w, len, h + 0.5], q, { hp: 170, land: 'chelsea_piers', name: 'Chelsea Piers', tint: 0xb9c8d2, onWater: true });
  });
}

/** The Breuer Building (Marcel Breuer, 1966): grey granite, a stair turned upside down over its sunken court, one great slanted eye on the avenue. */
function breuer(c, Q) {
  const B = ownAt('breuer_building'), q = new Skin(), x = 3.45, z = 2.45, G = 'greystone', eye = (g, w, h, d) => { const a = [[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0]], b = [[-w * 0.36, h * 0.2, d], [w * 0.42, h * 0.1, d], [w * 0.38, h * 0.86, d], [-w * 0.4, h * 0.74, d]], l = []; for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; l.push([a[i], a[k], b[k], b[i]]); } g.add(0x4a4c50, quads(l)); g.add('glass', quads([b])); return g; };
  q.bar('curtaindk', -0.9, x - 0.2, -z + 0.2, z, 0, 1.15, { m: 1, top: null }); q.wall('doors', 1.4, 0.85, -0.912, 0.03, 0.4, -Math.PI / 2); // (the lobby, behind its moat)
  for (const [u, y0, y1] of [[-1.35, 1.15, 2.4], [-2.1, 2.4, 3.65], [-2.9, 3.65, 6]]) { q.bar(G, u, x, -z, z, y0, y1, { top: 'roof', rim: 0.12, rimc: 0x6d6d70 }); q.add(0x55565a, quads([[[u, y0, z], [u, y0, -z], [x, y0, -z], [x, y0, z]]])); }
  { const g = new Skin(); eye(g, 1.5, 1.15, 0.42); q.take(g, -Math.PI / 2, -2.905, 4.35, 0.95); } for (const [u, y, w] of [[-0.6, 2.65, 0.4], [0.8, 2.8, 0.34], [2.3, 2.7, 0.42], [-1.4, 4.2, 0.36], [0.2, 4.5, 0.42], [1.7, 4.15, 0.34], [2.8, 4.7, 0.3]]) { const g = new Skin(); eye(g, w, w * 1.1, 0.14); q.take(g, Math.PI, u, y, -z - 0.005); }
  q.bar('panel', x, x + 0.12, -z, z, 0, 6.2, { top: null }); q.box(0x8a8983, 6.35, 0.24, 0.18, 0.275, 5.98, z - 0.09);
  q.box(0x8a8983, 0.14, 0.42, 1.7, -x + 0.1, 0, -1.55); q.box(0x8a8983, 0.14, 0.42, 1.1, -x + 0.1, 0, 1.9); q.box(0x8a8983, 1.9, 0.07, 0.75, -2.5, 0.03, 0.4); q.box(0x8a8983, 1.7, 0.1, 0.9, -2.55, 0.92, 0.4); for (const s of [-1, 1]) q.box(0x8a8983, 0.12, 0.92, 0.12, -3.3, 0, 0.4 + s * 0.36); q.lid('greystone', 2.3, 4.8, -2.2, 0.02, 0);
  Q.put('breuer_building', B.x, B.z, GRID, [6.9, 4.9, 6.1], q, { hp: 150, tint: 0x77777a });
}

/** The Morgan: McKim's marble library of 1906 with its lionesses, the annexe beside it, the brownstone house, and glass between them. */
function morgan(c, Q) {
  const A = ownAt('morgan_library_museum'), L = ownAt('morgan_library'), q = new Skin(), m = 0xdcd6c8, br = 0x7a5a48; // (+z: 36th Street)
  q.bar('travertine', -3.9, 1.1, 0.5, 3.9, 0, 2.2, { rim: 0.12, rimc: m }); q.box(m, 5.2, 0.12, 3.6, -1.4, 1.95, 2.2); for (const u of [-3.6, -2.5, -0.3, 0.8]) q.box(m, 0.2, 1.75, 0.07, u, 0.15, 3.93); q.box(m, 0.9, 1.3, 0.1, -1.4, 0, 3.93); q.wall('doors', 0.6, 1, -1.4, 0.05, 3.992, 0, { n: 1 }); q.sign('THE MORGAN LIBRARY & MUSEUM', 'stone', 0.14, -1.4, 1.99, 4.012, 0, { w: 3.2, back: m });
  q.bar('steelsheet', -3.7, -0.4, -1, 0.5, 0, 1.75, { top: 'steelsheet' }); q.wall('curtainlt', 1.3, 1.5, -3.712, 0.05, -0.25, -Math.PI / 2, { m: 1 }); q.wall('doors', 0.7, 0.8, -3.725, 0.03, -0.25, -Math.PI / 2, { n: 1 }); q.bar('curtainlt', -0.4, 3.8, -3.8, 0.5, 0, 2.6, { m: 2, top: 'glass', ribs: 1.05, rc: 0xe6e2dc, rd: 0.06, rw: 0.06 });
  q.box(br, 3.3, 3.1, 2.8, -2.05, 0, -2.4); q.box(0x6a4d3e, 3.46, 0.14, 2.96, -2.05, 3.06, -2.4); q.lid('roof', 3.3, 2.8, -2.05, 3.21, -2.4); q.box(0x6a4d3e, 3.36, 0.08, 2.86, -2.05, 1.02, -2.4); for (let k = 0; k < 3; k++) for (const [y, h] of [[0.2, 0.66], [1.25, 0.68], [2.2, 0.56]]) { const v = -3.3 + k * 0.9; q.box(0x6a4d3e, 0.08, 0.06, 0.52, -3.74, y + h, v); q.wall('panes', 0.4, h, -3.712, y, v, -Math.PI / 2, { n: 1, m: 1 }); q.wall('panes', 0.4, h, -3.1 + k, y, -3.812, Math.PI, { n: 1, m: 1 }); }
  Q.put('morgan_library_museum', A.x, A.z, GRID, [A.w, A.d, 3.2], q, { hp: 110, tint: 0xd8d2c4 });
  const p = new Skin(), Z = 1.45, H = 2.35; // the library itself, about its own middle
  p.box(m, 5.4, 0.14, 2.96, 0, 0, 0); p.bar('travertine', -2.6, 2.6, -Z, Z - 0.35, 0.14, H, { top: 'roof', skip: 's' }); for (const s of [-1, 1]) { p.block('travertine', 1.75, H - 0.14, 0.35, s * 1.725, 0.14, Z - 0.175, 0, { top: null }); p.box(m, 0.55, 0.8, 0.05, s * 1.75, 0.75, Z + 0.02); p.box(0xcfc8b8, 0.4, 0.62, 0.04, s * 1.75, 0.84, Z + 0.045); }
  p.box(m, 1.7, H - 1.7, 0.35, 0, 1.7, Z - 0.175); p.wall('travertine', 1.7, 1.6, 0, 0.14, Z - 0.345); p.arch(m, 0.62, 1.15, 0, 0.16, Z - 0.34, 0, 'grille', { frame: 0.09, d: 0.05 }); for (const u of [-0.62, 0.62]) for (const s of [-0.11, 0.11]) p.column(m, u + s, Z - 0.1, 0.14, 1.58, 0.06, 'plain', 8);
  p.box(m, 5.4, 0.1, 3.06, 0, H - 0.36, 0); p.box(m, 5.5, 0.09, 3.16, 0, H - 0.06, 0); p.rail(m, [-2.65, Z - 0.02], [2.65, Z - 0.02], H + 0.03, 0.16, 0.14, { top: 0.04, wide: 0.08, post: 0.05 }); p.bar('copper', -0.7, 0.7, -0.9, 0.3, H, H + 0.4, { top: 'copper' });
  p.steps(m, 1.9, 0.16, 0.3, 3, 0, Z + 0.02); for (const s of [-1, 1]) { p.box(m, 0.4, 0.3, 0.5, s * 1.2, 0, Z + 0.2); lion(p, 0xd8d0c2, s * 1.2, 0.3, Z + 0.18, 0, 0.55); }
  Q.put('morgan_library', L.x, L.z, GRID, [5.4, 3.1, 2.5], p, { hp: 70, name: 'The Morgan Library & Museum', tint: 0xdcd6c8 });
}

/** A clock's face, r across from its middle, looking along +z: black, gilt round it, gilt hours and hands. */
export function clock(r) {
  const k = new Skin(), fan = (c, a, z) => k.add(c, quads(Array.from({ length: 16 }, (_, i) => { const p = i * Math.PI / 8, q = p + Math.PI / 8; return [[0, 0, z], [Math.cos(p) * a, Math.sin(p) * a, z], [Math.cos(q) * a, Math.sin(q) * a, z]]; })));
  fan('gold', r, 0); fan(0x1c1c20, r * 0.88, 0.012); for (let i = 0; i < 12; i++) k.add('gold', quads([[[-0.012, r * 0.62, 0.024], [0.012, r * 0.62, 0.024], [0.012, r * 0.82, 0.024], [-0.012, r * 0.82, 0.024]]]), 0, 0, 0, 0, 0, i * Math.PI / 6);
  for (const [a, l] of [[0.9, 0.7], [-1.9, 0.48]]) k.add('gold', quads([[[-0.018, -0.03, 0.03], [0.018, -0.03, 0.03], [0.01, r * l, 0.03], [-0.01, r * l, 0.03]]]), 0, 0, 0, 0, 0, a);
  return k;
}

/** Marble Collegiate Church (Samuel Warner, 1854): pale marble, round arches, and a spire in front with a gilded cock on it. */
function marble(c, Q) {
  const C = ownAt('marble_collegiate_church'), q = new Skin(), x = 4.3, z = 2.5, h = 2.9, m = 0xd9d3c5; // (+x: Fifth Avenue)
  q.bar('ashlar', -x, x - 0.6, -z + 0.25, z - 0.25, 0, h, { top: null }); q.take(new Skin().add('dark', gable(2 * z - 0.2, 1.75, 2 * x - 0.4)), Math.PI / 2, -0.3, h, 0);
  for (const s of [-1, 1]) { const L = Math.hypot(z - 0.1, 1.75); q.panel('slate', ...(s > 0 ? [[-x - 0.05, h - 0.02, z - 0.05], [x - 0.5, h - 0.02, z - 0.05], [x - 0.5, h + 1.78, 0], [-x - 0.05, h + 1.78, 0]] : [[x - 0.5, h - 0.02, -z + 0.05], [-x - 0.05, h - 0.02, -z + 0.05], [-x - 0.05, h + 1.78, 0], [x - 0.5, h + 1.78, 0]]), Math.round(L * 3), 2); q.box(m, 2 * x - 0.6, 0.12, 0.14, -0.3, h - 0.1, s * (z - 0.2)); for (let i = 0; i < 6; i++) { const u = -x + 0.7 + i * 1.28; q.arch(m, 0.42, 1.6, u, 0.7, s * (z - 0.24), s > 0 ? 0 : Math.PI, 'panes', { frame: 0.07, d: 0.05 }); if (i) q.box(m, 0.2, 2.5, 0.28, u - 0.64, 0, s * (z - 0.16)); } }
  // the front: gable, corner turrets, three round doors
  const f = x - 0.6; q.wall('ashlar', 2 * z - 0.4, h, f + 0.1, 0, 0, Math.PI / 2); q.add(m, quads([[[f + 0.1, h, z - 0.2], [f + 0.1, h, -z + 0.2], [f + 0.1, h + 1.9, 0]]])); for (const s of [-1, 1]) { q.box(m, 0.55, h + 0.9, 0.55, f - 0.05, 0, s * (z - 0.28)); q.cyl(m, 0, 0.36, 1, 4, f - 0.05, h + 0.9, s * (z - 0.28)); q.arch(m, 0.5, 1.15, f + 0.11, 0.18, s * 1.5, Math.PI / 2, 0xa3161c, { frame: 0.09, d: 0.07 }); q.arch(m, 0.36, 1.1, f + 0.11, 1.65, s * 1.5, Math.PI / 2, 'panes', { frame: 0.06, d: 0.05 }); }
  // the tower: square, then eight-sided, then its spire
  const t = f - 0.02, w = 0.82; q.bar('ashlar', t - w, t + w, -w, w, 0, 5.2, { top: null }); for (const a of [-w, w]) for (const b of [-w, w]) { q.box(m, 0.26, 5.35, 0.26, t + a, 0, b); q.cyl(m, 0, 0.17, 0.7, 4, t + a, 5.35, b); } q.arch(m, 0.72, 1.6, t + w + 0.012, 0.18, 0, Math.PI / 2, 'grille', { frame: 0.14, d: 0.1 }); q.arch(m, 0.5, 1.2, t + w + 0.012, 2.1, 0, Math.PI / 2, 'panes', { frame: 0.08, d: 0.06 });
  for (const [dx, dz, ry] of [[w, 0, Math.PI / 2], [-w, 0, -Math.PI / 2], [0, w, 0], [0, -w, Math.PI]]) { q.take(clock(0.3), ry, t + dx * 1.03, 3.86, dz * 1.03); q.arch(m, 0.5, 0.9, t + dx * 1.015, 4.2, dz * 1.015, ry, 'louver', { frame: 0.08, d: 0.05 }); }
  for (const y of [1.95, 3.45, 5.15]) q.box(m, 2 * w + 0.2, 0.09, 2 * w + 0.2, t, y, 0);
  q.cyl(m, 0.66, 0.7, 1.5, 8, t, 5.2, 0); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; q.arch(m, 0.26, 0.95, t + Math.sin(a) * 0.625, 5.45, Math.cos(a) * 0.625, a, 'louver', { frame: 0.05, d: 0.04, n: 6 }); q.cyl(m, 0, 0.07, 0.4, 4, t + Math.sin(a - 0.39) * 0.7, 6.65, Math.cos(a - 0.39) * 0.7); }
  q.cyl(m, 0.02, 0.62, 5.4, 8, t, 6.7, 0); for (const y of [8, 9.4, 10.6]) q.cyl(0xc9c2b2, 0.62 * (12.1 - y) / 5.4 + 0.03, 0.62 * (12.1 - y) / 5.4 + 0.05, 0.08, 8, t, y, 0); q.cyl('gold', 0.015, 0.015, 0.5, 4, t, 12.05, 0); q.limb('gold', [t, 12.5, -0.16], [t, 12.58, 0.12], 0.05, 0.03, 5); q.limb('gold', [t, 12.5, -0.14], [t, 12.72, -0.24], 0.03, 0.02, 4);
  q.box(m, 1.1, 0.16, 2 * z - 0.6, x - 0.1, 0, 0); q.steps(m, 1.4, 0.16, 0.3, 3, x + 0.42, 0, Math.PI / 2); q.rail('iron', [x + 0.4, -z], [x + 0.4, -0.8], 0, 0.34, 0.12, { t: 0.02 }); q.rail('iron', [x + 0.4, 0.8], [x + 0.4, z], 0, 0.34, 0.12, { t: 0.02 });
  Q.put('marble_collegiate_church', C.x, C.z, C.rot, [2 * x, 2 * z, 5.2], q, { hp: 130, tint: m });
}

/** Ivy up a wall: tongues of leaves of two greens, wide at the foot and ragged at the edges. */
function ivy(q, x, z, ry, w, h, seed) {
  const g = new Skin(), n = Math.max(4, Math.round(h / 0.17));
  for (let i = 0; i < n; i++) { const t = i / n, a = w * (0.62 - 0.42 * t), u = (rnd(seed + i * 3) - 0.5) * w * 0.4, y = h * t, d = 0.17 + rnd(seed + i) * 0.12, e = (rnd(seed + i * 7) - 0.5) * 0.1; g.add(i % 2 ? 0x46642f : 0x38522a, quads([[[u - a / 2, y, 0.01 + (i % 3) * 0.012], [u + a * 0.2, y - 0.03, 0.045], [u + a / 2 + e, y + d * 0.6, 0.015 + (i % 3) * 0.012], [u + e, y + d * 1.5, 0.03]]])); }
  q.take(g, ry, x, 0, z);
}

/** The Smallpox Hospital (James Renwick, 1856): three storeys of grey gneiss without floors or roof, every window open to the sky, ivy up its walls. */
function smallpox(c, Q) {
  const P = ownAt('smallpox_hospital'), q = new Skin(), H = 0.82; let seed = 3;
  const wall = (x0, z0, x1, z1, floors, o = {}) => { // a pierced wall: piers, sills, heads, a broken top
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 0.82)), b = l / n, ry = Math.atan2(-(z1 - z0), x1 - x0), at = (u) => [x0 + (x1 - x0) * u / l, z0 + (z1 - z0) * u / l], T = 0.17, tall = [];
    for (let i = 0; i <= n; i++) { const w = i % n ? b - 0.32 : (b - 0.32) / 2 + 0.06, u = i === 0 ? w / 2 - 0.06 : i === n ? l - w / 2 + 0.06 : i * b, [x, z] = at(u), hh = floors * H + (o.up || 0) - (rnd(seed++) < 0.35 ? rnd(seed) * 0.5 : 0); tall.push(hh); q.block('rubble', w, hh, T, x, 0, z, ry, { top: 0x6f6d66 }); if (rnd(seed++) < 0.45) ivy(q, x + Math.sin(ry) * 0.095, z + Math.cos(ry) * 0.095, ry, w * 0.95, hh * (0.4 + 0.55 * rnd(seed + 5)), seed); }
    for (let i = 0; i < n; i++) for (let k = 0; k < floors; k++) { const [x, z] = at((i + 0.5) * b), y = k * H, door = !k && o.door === i, low = Math.min(tall[i], tall[i + 1]); if (y + 0.3 > low) continue; if (!door) q.block('rubble', 0.32, 0.26, T, x, y, z, ry, { top: 0xa9a494 }); if (y + H - 0.02 > low || (k === floors - 1 && rnd(seed++) < 0.3)) continue; q.block('rubble', 0.32, H - 0.68, T, x, y + 0.68, z, ry, { top: 0x6f6d66 }); q.box(0xa9a494, 0.4, 0.05, T + 0.05, x, y + 0.66, z, ry); if (!door) q.box(0xa9a494, 0.38, 0.04, T + 0.06, x, y + 0.24, z, ry); }
  };
  // the long middle and its two wings, as the outline has them: open to the west and to the east
  const a = 3.3, b = 5; wall(-2.05, 2.75, -2.05, -2.85, 3, { door: 3, up: 0.1 }); wall(0.65, -2.85, 0.65, 2.75, 3);
  for (const s of [-1, 1]) { const v0 = s * 2.8, v1 = s * b; wall(...(s > 0 ? [-a, v1, a, v1] : [a, v1, -a, v1]), 3, { up: 0.15 }); wall(...(s > 0 ? [-a, v0, -a, v1] : [-a, v1, -a, v0]), 3); wall(...(s > 0 ? [a, v1, a, v0] : [a, v0, a, v1]), 3); wall(-a, v0, -2.05, v0, 3); wall(0.65, v0, a, v0, 3); }
  // the porch and its tower stump over the door, crenellated; timber props; grass inside
  q.bar('rubble', -2.75, -2.1, -0.75, 0.75, 1.9, 2.95, { top: 0x6f6d66 }); for (const v of [-0.62, 0.62]) q.block('rubble', 0.26, 1.9, 0.26, -2.6, 0, v); span(q, 0x74726a, 1.0, 0.72, 0, 0.45, 0.2, -2.66, 1.2, 0, Math.PI / 2); for (let i = 0; i < 4; i++) q.box(0x74726a, 0.16, 0.2, 0.2, -2.67, 2.95, -0.62 + i * 0.41);
  q.bar('bed', -2, 0.6, -2.8, 2.7, 0, 0.06, { top: 'bed' }); for (const s of [-1, 1]) q.lid('bed', 2 * a - 0.3, 2.1, 0, 0.05, s * 3.9); for (const v of [-1.8, 0, 1.8]) { q.limb('steel', [0.75, 0, v], [0.75, 2.2, v], 0.03, 0.03, 4); q.limb('steel', [1.9, 0, v], [0.75, 1.9, v], 0.03, 0.03, 4); }
  Q.put('smallpox_hospital', P.x, P.z, P.rot, [6.8, 10.3, 2.6], q, { hp: 70, tint: 0x74726a });
}

/** The market hall under the bridge at First Avenue: three granite arches glazed to the crown, Guastavino's tiled vaults behind the glass. */
function market(c, Q) {
  const B = ownAt('bridgemarket'), q = new Skin(), n = 3, w = B.w / n, z = B.d / 2, H = 3.3, g = 0xa39a8c;
  for (let i = 0; i < n; i++) { const x = -B.w / 2 + (i + 0.5) * w; span(q, g, w - 0.36, H, 1.7, 0.95, 0.24, x, 0, z - 0.12); q.arch(null, w - 0.36, 2.65, x, 0, z - 0.28, 0, 'panes'); q.wall('shops', w - 0.5, 0.92, x, 0.02, z - 0.23); q.box('verdigris', w - 0.4, 0.07, 0.4, x, 0.98, z - 0.05); q.add(0xc2ab84, quads(Array.from({ length: 6 }, (_, k) => { const a = Math.PI * k / 6, b = Math.PI * (k + 1) / 6, r = (w - 0.4) / 2; return [[Math.cos(a) * r, 1.7 + Math.sin(a) * 0.93, z - 0.3], [Math.cos(b) * r, 1.7 + Math.sin(b) * 0.93, z - 0.3], [Math.cos(b) * r, 1.7 + Math.sin(b) * 0.93, -z], [Math.cos(a) * r, 1.7 + Math.sin(a) * 0.93, -z]]; })), x, 0, 0); }
  for (let i = 0; i <= n; i++) { const x = -B.w / 2 + i * w; q.block('granite', 0.4, H, 2 * z, x, 0, 0); q.box(0xb4ab9c, 0.5, 0.14, 2 * z + 0.08, x, 1.62, 0); } q.block('granite', B.w, 0.45, 2 * z, 0, H - 0.45, 0, 0, { top: 0x8d857a }); q.box(0xb4ab9c, B.w + 0.4, 0.1, 2 * z + 0.12, 0, H, 0);
  q.sign('BRIDGEMARKET', 'gold', 0.26, 0, 1.03, z + 0.17, 0, { w: 2.4, board: 0.03, back: 0x2f5a44 });
  Q.put('bridgemarket', B.x, B.z, B.rot, [B.w, B.d, H + 0.1], q, { hp: 70, tint: g });
}

export function buildCorners(c) {
  const Q = parkQuarter(c, 'cityQ');
  for (const f of [letters, tudorBridge, cube, doorsAndSteps, javits, chelsea, breuer, morgan, marble, smallpox, market]) f(c, Q);
  return Q.done();
}
