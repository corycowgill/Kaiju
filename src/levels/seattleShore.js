// Seattle's shore: the timber sheds of the old piers, the two halls of the Aquarium, the fireboats' station, the ferry terminal with
// its slips, and Pike Place Market up from the water. Measured on the aerial photograph of 2025 and OpenStreetMap's outlines
// (OpenStreetMap contributors, ODbL 1.0), and written in the map's own units: `here` and `there` move a building's makings to its
// middle. How the rows are read: seattleLandmarks.js.
import { METAL, SHINY, GLOW, ringOf, rect, grow } from './seattleKit.js';
import { decks, cars } from './seattleDowntown.js';

const WHITE = 0xe9e7e0, CREAM = 0xe6d9ae, STEEL = METAL + 0xb9bfc4, DARK = 0x2a2e31, IRON = METAL + 0x33383b, CONC = 0xb5b2a9, LAMP = GLOW + 0xffe9b0, PI = Math.PI;
/** A row whose maker works in the map's own places: its box is x0, z0, x1, z1. */
export const here = (id, name, [x0, z0, x1, z1], h, make, o = {}) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; return { id, name, x, z, w: x1 - x0, d: z1 - z0, h, fixed: true, map: !!name && !o.minor, make: (a, c) => a.at(-x, 0, -z, 0, () => make(a, c)), ...o }; };
/** ...its box turned: middle x, z, rot, w by d. */
export const there = (id, name, [x, z, rot, w, d], h, make, o = {}) => ({ id, name, x, z, rot, w, d, h, fixed: true, map: !!name && !o.minor, make: (a, c) => a.at(0, 0, 0, -rot, () => a.at(-x, 0, -z, 0, () => make(a, c))), ...o });
const lerp = (a, b, t) => a + (b - a) * t;

// ---- the pier sheds (1900-1905): long timber halls whose ends run with the shore road, a low gable, a monitor with a row of lights along it ----
/** nw, ne, se, sw: the plan's corners; eave; hm: how high the roof comes to the monitor's foot, between z m0 and m1; mh: the monitor's walls;
 *  wall, low + lowH: clapboards, others below; roof, trim; long: the storeys of its long sides; bays; W, E (a, l, top): the ends' own things, in a frame facing out. */
function shed(a, o) {
  const { nw, ne, se, sw, eave, hm, m0, m1, mh = 0.36, wall, low = wall, lowH = 0, roof = 'slate', trim = WHITE, long, bay = 1.4, lights = 'pair', mwall = wall } = o, z0 = (nw[1] + ne[1]) / 2, z1 = (sw[1] + se[1]) / 2;
  const W = (z) => lerp(nw[0], sw[0], (z - z0) / (z1 - z0)), E = (z) => lerp(ne[0], se[0], (z - z0) / (z1 - z0)), top = hm + mh, zm = (m0 + m1) / 2, rg = top + (m1 - m0) * 0.12, ov = 0.14, mid = (z) => (W(z) + E(z)) / 2, len = (z) => E(z) - W(z);
  const strip = (c, za, zb, y, ya, yb) => { a.quad(c, [W(za), y, za], [W(zb), y, zb], [W(zb), yb, zb], [W(za), ya, za]); a.quad(c, [E(zb), y, zb], [E(za), y, za], [E(za), ya, za], [E(zb), yb, zb]); };
  for (const [y, h, c] of lowH ? [[0, lowH, low], [lowH, eave - lowH, wall]] : [[0, eave, wall]]) { a.wall(c, len(z1), h, mid(z1), y, z1).wall(c, len(z0), h, mid(z0), y, z0, PI); strip(c, z0, z1, y, y + h, y + h); }
  strip(wall, z0, m0, eave, eave, hm); strip(mwall, m0, zm, eave, top, rg); strip(mwall, zm, m1, eave, rg, top); strip(wall, m1, z1, eave, hm, eave);
  // roofs, each a little over its walls
  const slope = (za, ya, zb, yb, s) => { const A = [[E(za) + ov, ya, za], [W(za) - ov, ya, za], [W(zb) - ov, yb, zb], [E(zb) + ov, yb, zb]]; if (s > 0) a.quad(roof, A[1], A[0], A[3], A[2]); else a.quad(roof, ...A); for (const q of [0, 1]) { const [p, e] = q ? [A[1], A[2]] : [A[0], A[3]]; a.bar(trim, [p[0], p[1] - 0.05, p[2]], [e[0], e[1] - 0.05, e[2]], 0.05, 0.11); } a.bar(trim, [A[0][0], ya - 0.05, za], [A[1][0], ya - 0.05, za], 0.05, 0.09); };
  const k0 = (hm - eave) / (m0 - z0), k1 = (hm - eave) / (z1 - m1), k2 = (rg - top) / (zm - m0);
  slope(z0 - ov, eave - k0 * ov, m0, hm, -1); slope(z1 + ov, eave - k1 * ov, m1, hm, 1); slope(m0 - ov, top - k2 * ov, zm, rg, -1); slope(m1 + ov, top - k2 * ov, zm, rg, 1);
  a.wall(wall, len(m1), mh, mid(m1), hm, m1).wall(wall, len(m0), mh, mid(m0), hm, m0, PI);
  if (!a.lite) for (const [z, r] of [[m1, 0], [m0, PI]]) a.front({ x: mid(z), y: hm, z, ry: r, w: len(z) - 0.6, bays: Math.round(len(z) / 0.95), floors: [{ h: mh, pane: lights, pw: 0.84, ph: 0.62, foot: 0.24 }], pier: [trim, 0.04, 0.03] });
  if (long) for (const [z, r] of [[z1, 0], [z0, PI]]) a.front({ x: mid(z), y: 0, z, ry: r, w: len(z) - 0.3, bays: Math.round(len(z) / bay), floors: long, pier: o.posts });
  if (lowH) for (const [z, r] of [[z1, 1], [z0, -1]]) a.box(trim, len(z), 0.06, 0.05, mid(z), lowH - 0.03, z + r * 0.02);
  const end = (P, Q, fn) => { const dx = Q[0] - P[0], dz = Q[1] - P[1], l = Math.hypot(dx, dz), u = (z) => (z - (P[1] + Q[1]) / 2) / dz * l; a.at((P[0] + Q[0]) / 2, 0, (P[1] + Q[1]) / 2, Math.atan2(-dz, dx), () => fn(a, l, u)); };
  if (o.W) end([W(z0), z0], [W(z1), z1], o.W); if (o.E) end([E(z1), z1], [E(z0), z0], o.E);
  return { W, E, z0, z1, top, rg, zm };
}
/** A parasol, a table under it. */
const sunshade = (a, x, z, c, y = 0) => { a.limb(0x8a7a62, [x, y, z], [x, y + 0.5, z], 0.014, 0.014, 4); a.lathe(c, [[0.3, 0.4], [0.02, 0.56]], 8, x, y, z); a.box(0x9a8468, 0.26, 0.02, 0.26, x, y + 0.16, z); };
const basket = (a, x, y, z) => a.ball('flower', 0.1, x, y, z, 6);

function pier56(a, { lite }) {
  const T = 0xefe2b4, sm = { pane: 'pair', pw: 0.34, ph: 0.4, foot: 0.32 }, gable = (word) => (a, l, u) => {
    for (const q of [-0.42, -0.22, 0.22, 0.42]) { a.box(T, 0.44, 0.44, 0.05, q * l, 1.12, 0.02); a.pane('pair', 0.34, 0.34, q * l, 1.17, 0.05); }
    for (const q of [-0.3, 0.3]) { a.box(T, 1.04, 0.96, 0.05, q * l, 0, 0.02); a.pane('roll', 0.88, 0.86, q * l, 0, 0.055); }
    a.box(T, 2.1, 0.8, 0.06, 0, 1.12, 0.02); for (const q of [-0.7, 0, 0.7]) a.pane('factory', 0.6, 0.66, q, 1.18, 0.06); a.box(DARK, 2.5, 0.05, 0.42, 0, 1.06, 0.2); a.rail(IRON, [[-1.25, 0.4], [1.25, 0.4]], 1.1, 0.24, 0.3);
    a.text(word, 0.3, u(67.8), 2.0, 0.03, 0, 0x2f4a48, { deep: 0.05, bold: 0.1 });
  };
  shed(a, { nw: [11.9, 64.4], ne: [33.0, 64.4], se: [36.5, 71.2], sw: [16.1, 71.2], eave: 1.56, hm: 1.98, m0: 66.6, m1: 69.0, mh: 0.4, wall: 'clapT', low: 'clapC', lowH: 0.95, mwall: 'clapC', trim: T, lights: 'factory',
    long: [{ h: 0.95, pane: 'greenSash', pw: 0.34, ph: 0.6, foot: 0.24 }, { h: 0.61, ...sm }], bay: 1.15, W: gable('PIER 56'), E: gable('PIER 56') });
  a.plant(28, 1.86, 70, 0.9, 0.5, 0.3).plant(26.2, 1.86, 70, 0.5, 0.5, 0.26);
  a.quad(0xa3262a, [21, 0.74, 72.2], [36.6, 0.74, 72.2], [36.4, 0.98, 71.22], [21, 0.98, 71.22]); if (lite) return; for (let i = 0; i < 9; i++) a.limb(WHITE, [21 + i * 1.95, 0, 72.18], [21 + i * 1.95, 0.75, 72.18], 0.016, 0.016, 3);
  for (let i = 0; i < 9; i++) sunshade(a, 17.6 + i * 0.42 + (i > 4 ? 14.5 : 0), 71.7 + (i % 2) * 0.24, 0xa3262a); for (let i = 0; i < 6; i++) basket(a, 18 + i * 3.1, 0.86, 71.5); cars(a, [[9.6, 66.2, 1.57, 0x8f9498], [9.8, 68.2, 1.57, 0x7d2a26], [9.6, 69.6, 1.57, 0xd2d3d0], [11.2, 70.6, 0, 0x2f4f7a]], 0);
}
function pier55(a, { lite }) {
  const T = 0xc9b083, BLUE = 0x4a6a9a, s = shed(a, { nw: [31.4, 79.5], ne: [42.0, 79.5], se: [45.2, 85.7], sw: [31.4, 85.7], eave: 1.05, hm: 1.62, m0: 81.0, m1: 83.6, mh: 0.42, wall: 'clapR', roof: 'shake', trim: T,
    long: [{ h: 1.05, pane: 'pair', pw: 0.36, ph: 0.44, foot: 0.34 }], bay: 1.3, E: (a, l, u) => {
      a.box(T, 2.5, 1.02, 0.05, 0, 0, 0.02); for (const q of [-0.8, 0, 0.8]) a.pane('shop', 0.68, 0.92, q, 0.02, 0.05); a.box(BLUE, 2.5, 0.24, 0.08, u(82.3), 1.16, 0.02); a.text('PIER 55', 0.17, u(82.3), 1.2, 0.07, 0, 0xe8d59a, { deep: 0.02 }); a.box(T, 1.9, 0.44, 0.04, u(82.3), 1.52, 0.02); for (const q of [-0.6, 0, 0.6]) a.pane('sash', 0.42, 0.34, u(82.3) + q, 1.57, 0.045);
      for (const q of [-0.4, 0.4]) { a.quad(0x8e3a2e, [q * l - 0.8, 0.8, 0.5], [q * l + 0.8, 0.8, 0.5], [q * l + 0.8, 1.04, 0], [q * l - 0.8, 1.04, 0]); a.pane('shop', 1.4, 0.74, q * l, 0.02, 0.03); }
    } });
  // the west pavilion: a tall gable with its windows in frames, a round-headed door; low roofs either side
  a.box('clapR', 0.9, 2.2, 2.7, 31.1, 0, 82.3); a.gable('shake', 2.7, 0.9, 0.62, 31.1, 2.2, 82.3, PI / 2, 0.14, 'clapR');
  a.at(30.65, 0, 82.3, -PI / 2, () => {
    for (const x of [-1.3, -0.45, 0.45, 1.3]) a.box(T, 0.07, 2.2, 0.05, x, 0, 0.02); for (const y of [0.98, 1.34, 1.72, 2.16]) a.box(T, 2.66, 0.05, 0.06, 0, y, 0.02);
    for (const x of [-0.88, 0, 0.88]) { a.pane('sash', 0.7, 0.3, x, 1.03, 0.03); a.pane('sash', 0.7, 0.34, x, 1.78, 0.03); } a.box(BLUE, 1.7, 0.2, 0.08, -0.4, 1.46, 0.02); a.text('PIER 55', 0.14, -0.4, 1.49, 0.07, 0, 0xe8d59a, { deep: 0.02 });
    a.arch('door', 0.6, 0.86, 0, 0, 0.04); a.hood(T, 0.6, 0.86, 0, 0, 0.02, 0, 0.12, 0.05, 8); a.disc(0x3a2a24, 0.17, 0, 2.5, 0.03); for (const x of [-0.88, 0.88]) a.pane('shop', 0.7, 0.8, x, 0.06, 0.03);
    for (const e of [-1, 1]) { a.quad('shake', [e * 2.1 - 0.75, 0.78, 0.7], [e * 2.1 + 0.75, 0.78, 0.7], [e * 2.1 + 0.75, 1.02, -0.35], [e * 2.1 - 0.75, 1.02, -0.35]); for (const x of [-0.7, 0.7]) a.limb(T, [e * 2.1 + x, 0, 0.62], [e * 2.1 + x, 0.8, 0.62], 0.025, 0.025, 4); a.pane('shop', 1.4, 0.76, e * 2.1, 0, -0.33 + 0.02); }
  });
  a.box('clapR', 0.72, 1.02, 0.72, 36.6, 1.95, 82.3); a.box(BLUE, 0.78, 0.15, 0.78, 36.6, 2.76, 82.3); a.hip('shake', 0.72, 0.72, 0.3, 36.6, 2.97, 82.3, 0, 0.16); for (const r of [0, PI / 2, PI, -PI / 2]) a.at(36.6, 2.79, 82.3, r, () => a.text('PIER 55', 0.09, 0, 0, 0.395, 0, 0xe8d59a, { deep: 0.01, thin: true }));
  a.plant(34.4, 1.98, 81.4, 0.7, 0.6, 0.3); if (lite) return; for (let i = 0; i < 5; i++) basket(a, 32.8 + i * 2.2, 0.78, 86.0);
}
function pier54(a, { lite }) {
  const T = 0x3d6494, win = { pane: 'sash', pw: 0.4, ph: 0.46, foot: 0.3 }, s = shed(a, { nw: [31.6, 92.5], ne: [50.6, 92.5], se: [54.3, 101.0], sw: [36.6, 101.0], eave: 1.3, hm: 2.02, m0: 94.7, m1: 97.3, mh: 0.42, wall: 'clapA', trim: T,
    long: [{ h: 1.3, ...win, hood: T, sill: T }], bay: 1.5, W: (a, l, u) => { for (const q of [-0.36, -0.12, 0.12, 0.36]) { a.box(T, 0.62, 0.62, 0.05, q * l, 0.5, 0.02); a.pane('pair', 0.5, 0.5, q * l, 0.56, 0.05); } a.text('PIER 54', 0.36, u(96), 1.86, 0.03, 0, T, { deep: 0.05, bold: 0.1 }); },
    E: (a, l, u) => {
      // Alaskan Way: the restaurant's curved canopy with its bulbs and the big neon name, the curiosity shop beside it, the fish bar at the south
      const g = u(96); a.box(T, 2.0, 0.42, 0.05, g, 1.5, 0.02); for (const q of [-0.7, 0, 0.7]) a.pane('sash', 0.5, 0.34, g + q, 1.54, 0.05); a.text('54', 0.36, g, 2.06, 0.03, 0, T, { deep: 0.05, bold: 0.12 });
      const B = Array.from({ length: 9 }, (_, i) => { const t = (i / 8 - 0.5) * 1.5; return [Math.sin(t) * 2.4, 0.06 + (Math.cos(t) - 0.73) * 2.4]; }), X = -l * 0.2;
      a.at(X, 0, 0, 0, () => { a.slab('conc', [...B, [1.62, 0], [-1.62, 0]], 0.94, 0.3, WHITE); for (let i = 0; i < 8; i++) { const [p, q] = [B[i], B[i + 1]], r = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], L = Math.hypot(q[0] - p[0], q[1] - p[1]); a.wall('bulb', L, 0.1, m[0] + Math.sin(r) * 0.012, 0.95, m[1] + Math.cos(r) * 0.012, r); } a.text("IVAR'S", 0.62, 0, 1.28, 0.62, 0, GLOW + 0xf0452f, { deep: 0.06, bold: 0.1, back: true }); a.text('ACRES OF CLAMS', 0.15, 0, 1.07, 0.73, 0, GLOW + 0x8fd0f0, { deep: 0.02 }); for (const q of [-1.1, -0.36, 0.36, 1.1]) a.pane(q * q < 1 ? 'door' : 'shop', 0.66, 0.84, q, 0, 0.03); });
      a.at(l * 0.24, 0, 0, 0, () => { a.box(0x2f5a48, 2.6, 0.26, 0.1, 0, 0.98, 0.02); a.text('YE OLDE CURIOSITY SHOP', 0.13, 0, 1.04, 0.075, 0, 0xf0d27a, { deep: 0.02 }); for (const q of [-0.88, 0, 0.88]) a.pane(q ? 'shop' : 'door', 0.76, 0.9, q, 0, 0.03); for (const q of [-1.42, 1.42]) { a.cyl(0x7a4a2e, 0.09, 0.11, 1.5, 7, q, 0, 0.2); for (let i = 0; i < 4; i++) { a.box([0xa3322a, 0x2f6a5a, 0xe0cfa0, 0x2a2826][i], 0.2, 0.26, 0.2, q, 0.16 + i * 0.32, 0.22); a.ball(0xf0ead8, 0.03, q - 0.05, 0.32 + i * 0.32, 0.33, 4).ball(0xf0ead8, 0.03, q + 0.05, 0.32 + i * 0.32, 0.33, 4); } } });
    } });
  a.box('gravel', 4.4, 0.08, 1.9, 51.0, 1.3, 99.9); a.plant(39.6, 1.6, 98.6, 1.2, 0.5, 0.3).plant(42.4, 1.6, 98.6, 1.2, 0.5, 0.3).plant(46.8, 1.6, 98.6, 0.9, 0.5, 0.3);
  // the south apron's long blue awning over the outdoor tables, the fish bar's white pavilion
  a.quad(0x2f55a0, [38.6, 0.72, 102.3], [52.6, 0.72, 102.3], [52.9, 1.0, 101.02], [38.4, 1.0, 101.02]); a.box(WHITE, 14, 0.12, 0.03, 45.6, 0.62, 102.32); if (!lite) { for (const x of [41, 45.6, 50.2]) a.text("IVAR'S", 0.1, x, 0.63, 102.34, 0, 0x2f55a0, { deep: 0.01, thin: true }); for (let i = 0; i < 10; i++) { a.limb(WHITE, [38.8 + i * 1.52, 0, 102.28], [38.8 + i * 1.52, 0.72, 102.28], 0.016, 0.016, 3); if (i < 9) { a.box(0x8a7356, 0.6, 0.03, 0.22, 39.5 + i * 1.52, 0.17, 101.75); for (const e of [-0.2, 0.2]) a.box(0x8a7356, 0.6, 0.02, 0.09, 39.5 + i * 1.52, 0.1, 101.75 + e); } } }
}
function pier59(a, { lite }) {
  // the Aquarium's shed: black-green boards, lime trims, a curved parapet to the street with its number, the name under it
  const LIME = 0x8fb83c, pr = { pane: 'pair', pw: 0.5, ph: 0.42, foot: 0.36, n: 2 };
  shed(a, { nw: [-22.6, 22.0], ne: [2.0, 22.0], se: [6.5, 26.7], sw: [-18.6, 26.7], eave: 1.72, hm: 2.12, m0: 22.7, m1: 24.7, mh: 0.42, wall: 'clapD', roof: 'gravel', trim: 0x2c3230, lights: 'factory', long: [{ h: 0.86, pane: 'factory', pw: 0.72, ph: 0.74, foot: 0.06 }, { h: 0.86, ...pr, line: 0x4a5a32, lh: 0.05 }], bay: 1.6,
    W: (a, l) => { for (const q of [-0.3, 0, 0.3]) { a.pane('factory', 1.2, 0.8, q * l, 0.05, 0.03); a.pane('pair', 0.5, 0.4, q * l - 0.3, 1.15, 0.03).pane('pair', 0.5, 0.4, q * l + 0.3, 1.15, 0.03); } },
    E: (a, l) => {
      const h = 1.95, w = l + 0.1, R = 1.9, n = lite ? 8 : 14, P = [[-w * 0.38, h + 0.1], [-w * 0.38, h + 0.42]]; for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * 2; P.push([t * w * 0.3, h + 0.42 + Math.sqrt(Math.max(0, 1 - t * t)) * 0.72]); } P.push([w * 0.38, h + 0.42], [w * 0.38, h + 0.1]);
      a.box('clapD', w, h, 0.24, 0, 0, 0.02); a.box('clapD', w + 0.14, 0.62, 0.32, 0, h - 0.42, 0.05); a.box(LIME, w + 0.24, 0.05, 0.4, 0, h - 0.44, 0.06).box(LIME, w + 0.24, 0.05, 0.4, 0, h + 0.2, 0.06);
      for (let i = 0; i + 1 < P.length; i++) { const [p, q] = [P[i], P[i + 1]]; if (Math.abs(q[0] - p[0]) > 0.001) a.both('clapD', [p[0], h + 0.1, 0.1], [q[0], h + 0.1, 0.1], [q[0], q[1], 0.1], [p[0], p[1], 0.1]); a.bar(LIME, [p[0], p[1], 0.1], [q[0], q[1], 0.1], 0.14, 0.05); }
      a.text('SEATTLE AQUARIUM', 0.3, 0, h - 0.26, 0.22, 0, METAL + 0xc4c0a8, { deep: 0.05, gap: 0.42 });
      a.at(0, h + 0.62, 0.12, 0, () => { const c = METAL + 0xc4c0a8; for (let i = 0; i < 20; i++) { const t = i * PI / 10, e = (i + 1) * PI / 10; a.quad(c, [Math.cos(t) * 0.33, Math.sin(t) * 0.33, 0.03], [Math.cos(t) * 0.38, Math.sin(t) * 0.38, 0.03], [Math.cos(e) * 0.38, Math.sin(e) * 0.38, 0.03], [Math.cos(e) * 0.33, Math.sin(e) * 0.33, 0.03]); } a.text('59', 0.32, 0, -0.16, 0, 0, c, { deep: 0.05 }); });
      for (let i = 0; i < 6; i++) { const x = (i - 2.5) * w / 6.4; a.box(LIME, 0.5, 0.42, 0.02, x, 1.04, 0.14); a.pane('pair', 0.44, 0.36, x, 1.07, 0.155); } for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.98; a.box(WHITE, 0.9, 0.86, 0.04, x, 0, 0.14); a.pane(i % 3 ? 'door' : 'factory', 0.82, 0.8, x, 0.02, 0.165); } for (const e of [-1, 1]) a.pane('factory', 0.8, 0.6, e * w * 0.41, 0.2, 0.15);
    } });
  if (!lite) { for (let i = 0; i < 9; i++) a.quad(METAL + 0x23303f, [-4.4 + i * 0.75, 2.02, 25.5], [-3.75 + i * 0.75, 2.02, 25.5], [-3.75 + i * 0.75, 2.17, 24.85], [-4.4 + i * 0.75, 2.17, 24.85]); }
}
function aquariumDome(a, { lite }) {
  // the hall of 1977 beside it: low, of concrete and shingles, with the round roof of the underwater dome
  const P = [[-15.8, 10.4], [-12.7, 10.4], [-11.7, 11.0], [-6.1, 15.4], [-6.1, 21.7], [-15.8, 21.7]]; a.mass('conc', P, 0, [{ h: 0.5 }, { h: 0.75, pane: 'office', pw: 0.5, ph: 0.4 }], { bay: 1.5, roof: 'gravel', parapet: 0.12, cornice: [0x6f7a72, 0.16, 0.1] });
  a.cyl('conc', 1.75, 1.75, 1.6, 22, -9.9, 0, 17.4, true); a.lathe('seam', [[1.86, 1.6], [0.9, 1.95], [0.86, 2.12], [0.1, 2.24]], 22, -9.9, 0, 17.4); a.cyl(CONC, 1.45, 1.45, 1.42, 16, -13.6, 0, 13.0, true); a.lathe('gravel', [[1.5, 1.42], [1.2, 1.56], [0.7, 1.56]], 16, -13.6, 0, 13.0); a.cap(SHINY + 0x3f8a9a, ringOf(0.7, 14, -13.6, 13.0), 1.55);
  a.cyl(CONC, 1.0, 1.0, 1.5, 6, -13.3, 0, 19.2); a.box('conc', 1.4, 0.5, 1.1, -8.4, 1.35, 13.4 + 1.4); if (!lite) a.rail(IRON, [[-15.6, 10.6], [-15.6, 21.4]], 1.37, 0.22, 0.7);
}

// ---- the Ocean Pavilion (2024): a hall of cedar slats that leans out over its glass foot, a wall of glass to the south, a garden on top ----
function oceanPavilion(a, { lite }) {
  const B = [[-2.43, 14.95], [0.1, 13.49], [-0.73, 12.12], [-6.1, 3.5], [-7.0, 2.2], [-7.7, 2.05], [-8.5, 2.75], [-9.46, 4.37], [-9.8, 5.5], [-9.9, 6.73], [-9.6, 7.8], [-8.56, 9.39], [-5.76, 12.03]], y0 = 1.12, y1 = 3.2, I = grow(B, -0.32), O = grow(B, 0.02), n = B.length;
  const F = grow(B, -1.15); a.prism('cwC', F, 0, y0, null); if (!lite) a.facade(F, 0, 0.8, [{ h: y0, pane: 'tall', pw: 0.94, ph: 0.96, foot: 0 }], { min: 0.6 });
  a.cap(0x23282c, I, y0, [], true); for (let i = 0; i < n; i++) { // the slats: each row a little further out than the one below
    const j = (i + 1) % n; if (!i) continue; a.quad(i < 3 ? 'ribD' : 'cedar', [I[i][0], y0, I[i][1]], [I[j][0], y0, I[j][1]], [O[j][0], y1, O[j][1]], [O[i][0], y1, O[i][1]]);
  }
  // the glass end: seven panes by four, the great tank's blue behind it, the name along its foot
  const [p, q] = [B[0], B[1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), r = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
  a.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, r, () => {
    a.wall('cwC', L, y1 - y0, 0, y0, -0.02); for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) a.quad(METAL + (k ? [0x5f8296, 0x7397a8, 0x86a8b8][k - 1] : 0x3f6272), [-L / 2 + i * L / 7 + 0.02, y0 + k * 0.52 + 0.02, 0.01], [-L / 2 + (i + 1) * L / 7 - 0.02, y0 + k * 0.52 + 0.02, 0.01], [-L / 2 + (i + 1) * L / 7 - 0.02, y0 + (k + 1) * 0.52 - 0.02, 0.01], [-L / 2 + i * L / 7 + 0.02, y0 + (k + 1) * 0.52 - 0.02, 0.01]);
    a.box(DARK, L + 0.1, 0.09, 0.1, 0, y0 - 0.07, 0).box(DARK, L + 0.1, 0.07, 0.1, 0, y1 - 0.02, 0); for (const e of [-1, 1]) a.box(DARK, 0.08, y1 - y0, 0.1, e * L / 2, y0, 0); a.text('SEATTLE AQUARIUM', 0.17, 0, y0 + 0.14, 0.02, 0, 0xf4f4f0, { deep: 0.02, gap: 0.7, bold: 0.07 });
  });
  a.at(-3.3, y0 - 0.012, 11.6, 0, () => { a.cap(0x3a4044, ringOf(0.95, 20), 0, [], true); a.cap(GLOW + 0x4fb4dc, ringOf(0.8, 20), -0.004, [], true); if (!lite) for (const [x, z, t] of [[0.3, 0.2, 0.4], [-0.35, -0.1, 2]]) a.at(x, -0.008, z, t, () => a.cap(0x2a5a76, [[-0.22, 0], [0, 0.09], [0.24, 0], [0, -0.09]], 0, [], true)); }); // (the shark tank's window in the soffit, over the square)
  a.cap('deck', O, y1 + 0.01); a.rim(0x4a4038, O, y1, 0.1, 0.06); const G = grow(B, -0.75); a.prism(CONC, G, y1, 0.16, null); a.cap('sedum', G, y1 + 0.17); a.cap('pave', [[-4.6, 11.4], [-2.6, 13.6], [-1.7, 12.9], [-3.6, 10.2]], y1 + 0.18);
  if (!lite) { const H = O.map((v) => [v[0], v[1]]); a.rail(STEEL, [...H, H[0]], y1 + 0.1, 0.24, 0.9); for (let i = 0; i < 34; i++) { const t = i * 2.399, k = Math.sqrt((i + 0.5) / 34), x = -5.6 + Math.sin(t) * k * 2.4 + (i % 5) * 0.2, z = 7.4 + Math.cos(t) * k * 3.9; a.bush(x, y1 + 0.15, z, 0.14 + (i % 4) * 0.05, i % 3 ? 'leaf' : 'jungle'); } }
  // at its back: the dark block with the open stair, the lift in its ribbed tower
  const S = [[-0.9, 11.7], [0.4, 10.95], [-4.7, 2.95], [-6.0, 3.6]]; a.prism('ribD', S, 0, 2.5, 'gravel'); a.rail(IRON, [[0.3, 10.9], [-4.6, 3.1]], 2.5, 0.24, 0.8);
  a.at(-0.05, 0, 11.9, 0.5585, () => { a.box('ribD', 0.9, 4.1, 0.95, 0.1, 0, 0.1); a.pane('lattice', 0.5, 3.6, 0.14, 0.35, 0.58); a.wall('cwG', 0.7, 3.6, 0.56, 0.35, 0.1, PI / 2); a.box(DARK, 1.0, 0.08, 1.05, 0.1, 4.1, 0.1); });
  if (!lite) for (let k = 0; k < 4; k++) { const [u0, u1] = k % 2 ? [0.62, 0.28] : [0.28, 0.62], P = (u) => [lerp(0.75, -4.35, u), lerp(10.8, 2.75, u)], A = P(u0), C = P(u1); a.bar(0x3a4044, [A[0], 0.05 + k * 0.62, A[1]], [C[0], 0.62 + k * 0.62, C[1]], 0.5, 0.07); a.limb(STEEL, [A[0] + 0.24, 0.3 + k * 0.62, A[1] - 0.14], [C[0] + 0.24, 0.87 + k * 0.62, C[1] - 0.14], 0.014, 0.014, 3); }
}

// ---- boats: a hull with its bow to +x, decks over it ----
/** L long, W wide; hull, top: colours; decks: [x0, x1, width share, height, windows' picture] one over another. */
function boat(a, L, W, hull, boot, list, o = {}) {
  const P = (k, u = 1) => [[-L / 2, -W / 2 * k], [L * 0.16, -W / 2 * k], [L * 0.36, -W * 0.34 * k], [L / 2 * u, 0], [L * 0.36, W * 0.34 * k], [L * 0.16, W / 2 * k], [-L / 2, W / 2 * k]], lo = P(0.82, 0.9), mid = P(1), y0 = -0.3, y1 = 0.02, y2 = o.free ?? 0.26, n = lo.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; a.quad(boot, [lo[j][0], y0, lo[j][1]], [lo[i][0], y0, lo[i][1]], [mid[i][0], y1, mid[i][1]], [mid[j][0], y1, mid[j][1]]); const up = (i === 2 || i === 3) ? 0.09 : 0; const h = (q) => y2 + (q === 3 ? 0.16 : q === 2 || q === 4 ? 0.07 : 0); a.quad(hull, [mid[j][0], y1, mid[j][1]], [mid[i][0], y1, mid[i][1]], [mid[i][0], h(i), mid[i][1]], [mid[j][0], h(j), mid[j][1]]); if (up) a.quad(WHITE, [mid[i][0], y1, mid[i][1]], [mid[j][0], y1, mid[j][1]], [mid[j][0], h(j), mid[j][1]], [mid[i][0], h(i), mid[i][1]]); }
  a.cap(o.deck ?? 0x9a8a72, mid, y2 - 0.03); let y = y2; for (const [x0, x1, k, h, pane] of list) { const w = W * k; a.box(o.top ?? WHITE, x1 - x0, h, w, (x0 + x1) / 2, y, 0); if (pane) for (const [z, r] of [[w / 2, 0], [-w / 2, PI]]) { const m = Math.max(1, Math.round((x1 - x0) / 0.42)); for (let i = 0; i < m; i++) a.pane(pane, (x1 - x0) / m * 0.74, h * 0.46, x0 + (i + 0.5) * (x1 - x0) / m, y + h * 0.4, z + Math.sign(z) * 0.012, r); } if (pane) a.pane(pane, w * 0.8, h * 0.46, x1 + 0.012, y + h * 0.4, 0, PI / 2); y += h; a.box(o.top ?? WHITE, x1 - x0 + 0.1, 0.03, w + 0.1, (x0 + x1) / 2, y, 0); y += 0.03; }
  return y;
}
const monitor = (a, x, y, z, r) => a.at(x, y, z, r, () => { const c = SHINY + 0xb0261f; a.cyl(c, 0.06, 0.07, 0.12, 7, 0, 0, 0); a.limb(c, [0, 0.12, 0], [0.12, 0.24, 0], 0.045, 0.04, 6); a.limb(c, [0.1, 0.22, 0], [0.42, 0.38, 0], 0.035, 0.024, 6); });
/** The Leschi (2007): 33 m, black below, white above, red water cannon. */
function leschi(a, { lite }) {
  const y = boat(a, 6.6, 1.55, 0x24262a, 0x7a2420, [[-1.3, 1.5, 0.86, 0.42], [-0.6, 1.1, 0.72, 0.4, 'office']], { free: 0.3, deck: 0x6f7376 });
  a.box(SHINY + 0xb0261f, 2.86, 0.06, 1.37, 0.1, 0.36, 0); for (const e of [1, -1]) a.at(0.25, 0, 0, e > 0 ? 0 : PI, () => { a.text('FIRE RESCUE', 0.13, -0.4, 0.5, 0.675, 0, 0xb0261f, { deep: 0.012, thin: true }); });
  monitor(a, 0.9, y, 0.25, 0.5); monitor(a, 0.9, y, -0.25, -0.5); monitor(a, 2.2, 0.33, 0, 0); monitor(a, -2.3, 0.3, 0.3, 2.6); a.limb(WHITE, [0.2, y, 0], [0.2, y + 0.9, 0], 0.03, 0.02, 5); for (const q of [0.4, 0.62]) a.bar(WHITE, [0.2, y + q, -0.22], [0.2, y + q, 0.22], 0.025); a.box(WHITE, 0.1, 0.06, 0.42, 0.3, y + 0.8, 0); a.cyl(SHINY + 0xb0261f, 0.14, 0.14, 0.32, 9, -1.0, y - 0.42, 0);
  if (!lite) a.rail(WHITE, [[-3.2, 0.72], [-1.4, 0.74]], 0.28, 0.2, 0.4).rail(WHITE, [[-3.2, -0.72], [-1.4, -0.74]], 0.28, 0.2, 0.4).rail(WHITE, [[1.6, 0.62], [3.0, 0.1], [1.6, -0.62]], 0.36, 0.2, 0.4);
}
/** Water from a boat's monitors: [x, y, z from the middle of it, how far it carries, how high, r]. Half a minute of it, half a minute none, while she is afloat. */
const spray = (J) => (b, c) => c.waters.add({ x: b.x, z: b.z, on: () => !b.destroyed, play: (t, i) => { const q = (t * 0.018 + 0.1) % 1; return q < 0.55 ? Math.min(1, q * 16, (0.55 - q) * 16) * (0.94 + 0.08 * Math.sin(t * 2.3 + i * 2)) : 0; }, jets: J.map(([x, y, z, dx, dz, h, r]) => ({ x: b.x + x, y, z: b.z + z, dx, dz, h, r, drop: 0.05 - y })) });
const smallFireboat = (a) => { boat(a, 3.0, 0.9, SHINY + 0xb0261f, 0x24262a, [[-0.6, 0.7, 0.72, 0.42, 'office']], { free: 0.2, deck: 0x8a8d8e }); monitor(a, 0.95, 0.2, 0, 0); a.limb(WHITE, [-0.2, 0.6, 0], [-0.2, 1.0, 0], 0.02, 0.012, 4); };
const tourBoat = (L, n) => (a, { lite }) => { const y = boat(a, L, L * 0.24, WHITE, 0x1f3560, [[-L * 0.4, L * 0.2, 0.92, 0.42, 'office'], [-L * 0.36, L * 0.1, 0.84, 0.36, n > 1 ? 'office' : null]].slice(0, n), { free: 0.28 }); a.box(0x1f3560, L * 0.62, 0.05, L * 0.226, -L * 0.1, 0.31, 0); a.box(WHITE, 0.6, 0.34, L * 0.13, L * 0.04, y, 0); a.pane('office', L * 0.1, 0.18, L * 0.04 + 0.312, y + 0.1, 0, PI / 2); a.cyl(0x1f3560, 0.1, 0.11, 0.3, 8, -L * 0.18, y, 0); if (!lite) a.rail(WHITE, [[-L * 0.38, L * 0.1], [L * 0.0, L * 0.1]], y, 0.2, 0.4).rail(WHITE, [[-L * 0.38, -L * 0.1], [L * 0.0, -L * 0.1]], y, 0.2, 0.4); a.flag(-L * 0.46, 0.28, 0, 0.7, 'us', PI); };

function fireStation5(a, { lite }) {
  const RED = SHINY + 0xa3242a, C = 'conc'; a.mass(C, rect(2.4, 4.5, 55.1, 108.1), 0, [{ h: 0.72, pane: 'office', pw: 0.5, ph: 0.4 }, { h: 0.66, pane: 'office', pw: 0.7, ph: 0.56 }], { bay: 1.1, parapet: 0 }); a.box(CONC, 2.9, 0.09, 5.0, 55.1, 1.38, 108.1); a.box(0x8f2a2c, 2.94, 0.05, 5.04, 55.1, 1.34, 108.1);
  a.mass(C, rect(2.2, 4.4, 57.4, 108.2), 0, [{ h: 0.84 }], { parapet: 0 }); a.box(CONC, 2.7, 0.08, 4.8, 57.5, 0.84, 108.2); a.box(0x8f2a2c, 2.74, 0.05, 4.84, 57.5, 0.8, 108.2); a.cap(METAL + 0x23303f, rect(1.4, 2.2, 55.1, 108.6), 1.48);
  a.at(58.51, 0, 108.4, PI / 2, () => { for (const x of [-1.2, 0, 1.2]) { a.box(RED, 1.08, 0.78, 0.05, x, 0, 0.01); a.pane('factory', 0.92, 0.7, x, 0.02, 0.04); } a.text('SEATTLE FIRE DEPARTMENT', 0.12, 0, 0.93, 0.3, 0, RED, { deep: 0.03 }); });
  // the hose tower: concrete with red fins, glass at its head, a flat hipped hat
  a.at(57.4, 0, 105.95, 0, () => { a.box(C, 0.72, 2.9, 0.72, 0, 0, 0); for (const r of [0, PI / 2, PI, -PI / 2]) a.at(0, 0, 0, r, () => { for (const x of [-0.27, 0.27]) a.box(RED, 0.07, 2.86, 0.07, x, 0, 0.37); a.pane('tall', 0.36, 1.1, 0, 1.7, 0.375); }); a.hip('seamW', 0.72, 0.72, 0.26, 0, 2.94, 0, 0, 0.32); a.box(0x8f2a2c, 1.3, 0.04, 1.3, 0, 2.9, 0); a.text('5', 0.34, 0.375, 1.15, 0, PI / 2, RED, { deep: 0.04 }); });
  a.flag(58.4, 0, 110.9, 2.3, 'us', 0.6); if (!lite) cars(a, [[52.9, 106.6, 0, 0xb0261f], [52.9, 108.6, 0, 0xd8d8d4]], 0);
}
const waterTent = (a) => { a.hip(0xf0efe9, 3.0, 2.0, 0.34, 54.6, 0.72, 103.7, 0, 0.1); for (const [x, z] of [[53.2, 102.8], [56, 102.8], [53.2, 104.6], [56, 104.6]]) a.limb(WHITE, [x, 0, z], [x, 0.74, z], 0.03, 0.03, 4); for (const x of [53.9, 55.2]) { a.box(0x9a8468, 0.7, 0.03, 0.24, x, 0.17, 103.7); a.box('fish', 0.6, 0.1, 0.2, x, 0.2, 103.7); } };
/** A float with its piles. */
const float = (x0, z0, x1, z1, gang) => (a) => { a.box('deck', x1 - x0, 0.22, z1 - z0, (x0 + x1) / 2, -0.12, (z0 + z1) / 2, 0, 'deck'); for (const x of [x0 + 0.2, x1 - 0.2]) for (const z of [z0 - 0.08, z1 + 0.08]) { a.cyl(0x4a4038, 0.09, 0.1, 1.1, 7, x, -0.4, z); a.cyl(WHITE, 0.02, 0.1, 0.1, 7, x, 0.7, z); } if (gang) { a.bar(0x8a8f92, gang[0], gang[1], 0.34, 0.05); for (const e of [-0.16, 0.16]) a.limb(STEEL, [gang[0][0], gang[0][1] + 0.24, gang[0][2] + e], [gang[1][0], gang[1][1] + 0.24, gang[1][2] + e], 0.014, 0.014, 3); } };

// ---- Pier 70 (1902, made over in 1998): barn red to the bay under a curved 70, slate boards along the sides ----
/** Its street end (e) stands on a box of its own, turned with the road. */
const pier70 = (e) => (a, { lite }) => {
  const T = 0xefe9dc, RED = 'clapR', two = [{ h: 0.98, pane: 'office', pw: 0.66, ph: 0.5, foot: 0.24, line: 0x55636c, lh: 0.05 }, { h: 0.84, pane: 'office', pw: 0.6, ph: 0.46, foot: 0.26 }], face = (a, l, u) => {
    const w = l * 0.62, h = 1.82, P = []; a.box(RED, w, h + 0.36, 0.3, 0, 0, 0.0); for (let i = 0; i <= 10; i++) { const t = i / 5 - 1; P.push([t * 0.95, h + 0.36 + Math.sqrt(1 - t * t) * 0.34]); }
    for (let i = 0; i < 10; i++) { a.quad(RED, [P[i][0], h + 0.36, 0.15], [P[i + 1][0], h + 0.36, 0.15], [P[i + 1][0], P[i + 1][1], 0.15], [P[i][0], P[i][1], 0.15]).bar(T, [P[i][0], P[i][1], 0.1], [P[i + 1][0], P[i + 1][1], 0.1], 0.16, 0.06); } a.box(T, w + 0.12, 0.07, 0.4, 0, h + 0.33, 0); a.text('70', 0.42, 0, h + 0.2, 0.16, 0, 0xf6f2e6, { deep: 0.05, bold: 0.12 });
    a.box(T, w + 0.05, 0.07, 0.36, 0, 0.98, 0); for (let i = 0; i < 9; i++) { const x = (i - 4) * w / 9.4; for (const [y, e] of [[0.06, 0.82], [1.14, 0.56]]) { a.box(T, w / 9.4 * 0.86, e + 0.05, 0.03, x, y, 0.15); a.pane('factory', w / 9.4 * 0.76, e, x, y + 0.02, 0.17); } }
    for (const e of [-1, 1]) { a.box('cwC', l * 0.17, 1.66, 0.26, e * l * 0.41, 0, 0, 0, 'gravel'); a.box(T, l * 0.18, 0.08, 0.34, e * l * 0.41, 1.66, 0); }
  };
  shed(a, { ...(e ? { nw: [-197.4, -142.6], ne: [-189.4, -142.6], se: [-181.6, -134.9], sw: [-189.6, -134.9] } : { nw: [-217.0, -142.6], ne: [-197.4, -142.6], se: [-189.6, -134.9], sw: [-209.2, -134.9] }), eave: 1.8, hm: 2.42, m0: -140.8, m1: -138.6, mh: 0.3, wall: 'clapS', roof: 'gravel', trim: 0x55636c, lights: 'office', long: two, bay: 1.5,
    W: e ? null : (a, l, u) => { face(a, l, u); if (lite) return; a.box('deck', l * 0.98, 0.06, 1.1, 0, 0.94, 0.68); a.rail(WHITE, [[-l * 0.48, 1.2], [l * 0.48, 1.2]], 1.0, 0.24, 0.5); for (let i = 0; i < 8; i++) { a.limb(T, [(i - 3.5) * l * 0.13, 0, 1.15], [(i - 3.5) * l * 0.13, 0.95, 1.15], 0.03, 0.03, 4); if (i % 2) sunshade(a, (i - 3.5) * l * 0.13, 0.75, 0xd2552f, 1.0); } },
    E: !e ? null : (a, l, u) => { face(a, l, u); a.box(0x33424a, 2.4, 0.1, 0.7, 0, 0.9, 0.35); a.text('PIER 70', 0.24, 0, 1.02, 0.66, 0, 0xf6f2e6, { deep: 0.04 }); } });
  if (e) return void a.plant(-188.4, 1.98, -135.9, 2.2, 0.7, 0.36);
  for (const x of [-211.6, -199.6]) { a.gable('gravel', 2.0, 2.2, 0.9, x, 1.9, -141.6, 0, 0.12, 'clapS'); a.at(x, 0, -142.72, PI, () => { a.box('clapS', 2.0, 1.95, 0.1, 0, 0, 0); a.pane('factory', 1.1, 0.7, 0, 1.15, 0.06); a.pane('roll', 1.1, 0.86, 0, 0, 0.06); }); }
  if (!lite) for (let i = 0; i < 9; i++) a.box(METAL + 0x8fa6b0, 0.36, 0.08, 0.3, -207 + i * 1.75, 2.02, -137.0); a.plant(-201.7, 1.98, -135.9, 2.4, 0.7, 0.36);
  if (!lite) for (const x of [-203.5, -194.8]) a.at(x, 0.5, -134.85, 0, () => { a.box(RED, 1.0, 1.3, 0.5, 0, 0, 0.25); a.pane('factory', 0.8, 0.44, 0, 0.7, 0.51); for (const e of [-0.4, 0.4]) a.bar(T, [e, 0, 0.45], [e, -0.45, 0], 0.05); });
};

// ---- Colman Dock (2019-2023): the waiting hall on its columns over the cars, the entrance on the promenade, the three slips ----
/** The white fins and orange panels of its walls: a storey l wide from y up by h, facing +z. */
function fins(a, l, y, h, k = 0.3) { a.wall('cwD', l, h, 0, y, 0); const n = Math.round(l / (a.lite ? k * 2 : k)); for (let i = 0; i < n; i++) { const x = -l / 2 + (i + 0.5) * l / n; if (i % 14 === 12) a.box(0xd9822b, l / n * 0.9, h * 0.94, 0.05, x, y + h * 0.03, 0.02); else a.box(WHITE, 0.05, h * 0.86, 0.14, x, y + h * 0.1, 0.08); } }
function colmanHall(a, { lite }) {
  const x0 = 47.6, x1 = 56.2, z0 = 126.1, z1 = 142.6, X = (x0 + x1) / 2, Z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, y0 = 1.36, y1 = 2.7;
  for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) a.cyl(CONC, 0.17, 0.17, y0, lite ? 5 : 9, x0 + 0.5 + i * (w - 1) / 3, 0, z0 + 0.6 + k * (d - 1.2) / 6, true);
  a.slab(CONC, rect(w, d, X, Z), y0 - 0.16, 0.2, 0x3a4a56); const o = 0.7; a.cap(0x8f938f, rect(w - 0.4, d - 0.4, X, Z), y0 + 0.05);
  for (const [x, z, r, l] of [[x1 - o, Z, PI / 2, d - o * 2], [x0 + o, Z, -PI / 2, d - o * 2], [X, z1 - o, 0, w - o * 2], [X, z0 + o, PI, w - o * 2]]) a.at(x, 0, z, r, () => { fins(a, l, y0 + 0.04, y1 - y0 - 0.06); if (!lite) a.rail(STEEL, [[-l / 2 - o, o - 0.05], [l / 2 + o, o - 0.05]], y0 + 0.04, 0.24, 0.8); });
  a.slab('ribG', rect(w + 0.3, d + 0.3, X, Z), y1, 0.2, 0x3a4248); for (const x of [x0 + 2.6, x0 + 4.5]) { a.box('ribG', 1.7, 0.06, d - 1.6, x, y1 + 0.2, Z); } // (the ribs of its roof, the light slots, the wells of its machines)
  for (const [x, z] of [[50.2, 133], [52, 133], [50.2, 135.5], [52, 135.5]]) a.at(x, y1 + 0.24, z, -0.52, () => a.box(0x2a3238, 0.12, 0.14, 1.6, 0, 0, 0)); for (const z of [129.2, 139.2]) { a.box('cwD', 1.1, 0.36, 4.4, 54.2, y1 + 0.18, z, 0, 0xe4e4de); a.box('ribG', 1.3, 0.06, 4.6, 54.2, y1 + 0.54, z); a.plant(54.2, y1 + 0.6, z - 0.9, 0.7, 1.2, 0.2); }
  a.at(x1 - o + 0.16, 2.18, Z, PI / 2, () => a.box(0x2f3b45, 7.6, 0.5, 0.04, 0, -0.08, 0).text('SEATTLE FERRY TERMINAL', 0.34, 0, 0, 0.02, 0, METAL + 0xf2f2ee, { deep: 0.07, bold: 0.1 })); a.at(x0 + o - 0.16, 2.18, Z, -PI / 2, () => a.box(0x2f3b45, 3.0, 0.56, 0.04, 0, -0.08, 0).text('SEATTLE', 0.4, 0, 0, 0.02, 0, METAL + 0xf2f2ee, { deep: 0.07, bold: 0.1 }));
  for (const [x, z] of [[55.4, 131], [55.4, 138], [49, 141.6]]) { a.box('conc', 0.9, y0, 1.3, x, 0, z); a.pane('door', 0.6, 0.8, x + 0.46, 0, z, PI / 2); }
}
const DOCK = 0.554; // (the promenade's slant)
/** The entrance hall, its own frame: +x to the street. Its south part stands on the ground, the north part (N) on posts: the cars leave the ships under it. */
const colmanEntry = (N) => (a, { lite }) => {
  const L = N ? 7.0 : 10.8, w = 3.2, y0 = 1.36, y1 = 2.62; if (!N) { a.box('cwD', w - 0.5, y0, L - 1.2, 0, 0, 0.4); a.at(w / 2 - 0.25, 0, 0.4, PI / 2, () => { for (let i = 0; i < 9; i++) a.pane(i % 4 === 2 ? 'door' : 'shop', 0.92, 1.0, (i - 4) * 1.02, 0.02, 0.02); for (const x of [-2.04, 2.04]) a.box(0xd9822b, 1.1, 0.1, 0.8, x, 1.08, 0.4); }); }
  a.slab(CONC, rect(w, L), y0 - 0.14, 0.18, 0x3a4a56); for (const z of N ? [-L / 2 + 0.5, 0] : [-L / 2 + 0.4]) for (const x of [-1.3, 1.3]) a.cyl(CONC, 0.14, 0.14, y0, 7, x, 0, z, true);
  for (const [x, z, r, l] of [[w / 2 - 0.12, 0, PI / 2, L], [-w / 2 + 0.12, 0, -PI / 2, L], [0, N ? -L / 2 + 0.1 : L / 2 - 0.1, N ? PI : 0, w - 0.3]]) a.at(x, 0, z, r, () => fins(a, l, y0 + 0.04, y1 - y0 - 0.06));
  a.at(0, y1, 0, 0, () => { const b = L / 2, e = 0.28, s = N ? -1 : 1, q = w / 2 + e, H = 0.24; for (const k of [-1, 1]) { const A = [k * q, 0, k * b], B = [k * q, 0, -k * b], C = [k * 0.7, H, -k * b], D = [k * 0.7, H, k * b]; if (k * s > 0) { A[2] = s * (b + e); D[2] = s * (b - 0.6); } else { B[2] = s * (b + e); C[2] = s * (b - 0.6); } a.quad('ribG', A, B, C, D); a.quad(0x3a4a56, [B[0], -0.02, B[2]], [A[0], -0.02, A[2]], [A[0] - k * e, -0.02, A[2]], [B[0] - k * e, -0.02, B[2]]); } // (a low hipped roof, flat along the middle)
    const z1 = s * (b + e), z2 = s * (b - 0.6); a.quad('ribG', [-s * q, 0, z1], [s * q, 0, z1], [s * 0.7, H, z2], [-s * 0.7, H, z2]); a.quad('ribG', [-0.7, H, Math.max(-s * b, z2)], [0.7, H, Math.max(-s * b, z2)], [0.7, H, Math.min(-s * b, z2)], [-0.7, H, Math.min(-s * b, z2)]); });
  if (!lite) { // (what is in it, seen when its wall is down: benches back to back, a counter, the boats on a board, lamps)
    a.cap(0xb9bcb6, rect(w - 0.4, L - 0.4), y0 + 0.06); for (let z = -L / 2 + 1.1; z < L / 2 - 0.8; z += 1.7) { for (const s of [-1, 1]) a.box(0x2f7a64, 0.85, 0.09, 0.1, -0.3, y0 + 0.06, z + s * 0.08).box(0x2f7a64, 0.85, 0.13, 0.025, -0.3, y0 + 0.14, z + s * 0.02); a.box(0xe6e8e6, 0.07, y1 - y0 - 0.06, 0.07, 0.75, y0 + 0.06, z + 0.6); a.box(GLOW + 0xfff0c8, 0.5, 0.02, 0.08, 0, y1 - 0.06, z); }
    a.box(0xb08a5c, 0.22, 0.22, 1.5, -1.1, y0 + 0.06, -0.4).box(0x1f3a34, 0.05, 0.34, 1.5, -1.3, y0 + 0.62, -0.4); for (let i = 0; i < 4; i++) a.box(GLOW + 0xffc45a, 0.02, 0.03, 1.2, -1.26, y0 + 0.68 + i * 0.065, -0.4);
  }
  for (const [z, l] of N ? [[-0.4, 1.8]] : [[-2.2, 1.1], [2.2, 1.9]]) a.box('cwD', 0.9, 0.3, l, 0.4, y1 + 0.16, z, 0, 0x9aa0a2);
  if (!N) a.at(w / 2 + 0.06, 1.98, 0, PI / 2, () => a.box(0x2f3b45, 7.2, 0.48, 0.04, 0, -0.08, 0).text('SEATTLE FERRY TERMINAL', 0.32, 0, 0, 0.02, 0, METAL + 0xf2f2ee, { deep: 0.06, bold: 0.1 }));
}
/** The timber portals and planters along the promenade in front of it. */
const portals = (a) => { for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 1.75; for (const x of [-0.75, 0.75]) a.box(0xb8722e, 0.12, 0.86, 0.12, x, 0, z); a.box(0xb8722e, 1.9, 0.14, 0.14, 0, 0.86, z); a.box(0x7a4a2e, 1.2, 0.14, 1.2, 0, 0, z + 0.86); a.ball('leaf', 0.3, 0.1, 0.24, z + 0.8, 6, 1, 0.7, 1.4); } };
function colmanWalk(a, { lite }) {
  // the bridge that sweeps from the entrance to the hall, over the first of the waiting cars; a strip of roof along its outer side
  const I = [[56.4, 137.5], [57.2, 135.0], [59.0, 132.1], [61.6, 130.1], [65.2, 129.2], [68.2, 130.2]], O = [[56.2, 132.2], [57.4, 130.6], [59.4, 128.4], [62.6, 126.0], [65.0, 124.7], [66.6, 125.2]], y = 1.24, n = I.length - 1, k = (i, e, h) => [lerp(O[i][0], I[i][0], e), y + h, lerp(O[i][1], I[i][1], e)];
  a.slab('pave', [...O, ...I.slice().reverse()], y, 0.14, CONC); if (!lite) a.rail(STEEL, I, y + 0.14, 0.26, 0.5).rail(STEEL, O, y + 0.14, 0.26, 0.5);
  for (let i = 0; i < n; i++) { a.quad('ribG', k(i + 1, 0.02, 0.74), k(i, 0.02, 0.74), k(i, 0.3, 0.68), k(i + 1, 0.3, 0.68)); a.quad(0x4a5258, k(i, 0.02, 0.73), k(i + 1, 0.02, 0.73), k(i + 1, 0.3, 0.67), k(i, 0.3, 0.67)); a.limb(STEEL, k(i, 0.15, 0.1), k(i, 0.15, 0.7), 0.025, 0.025, 4); if (i) { const p = k(i, 0.5, 0); a.cyl(CONC, 0.2, 0.14, y, 8, p[0], 0, p[2], true); } }
}
/** A slip: the span the cars roll over between two green towers with their sheaves, the passengers' covered bridge beside it, timber wing walls. z: its middle; g: the bridge's z; k: how it slants. */
const slip = (z, g, k = 0) => (a, { lite }) => {
  const GREEN = METAL + 0x2f6b4f, X = (x) => z + (46.6 - x) * k; a.quad('conc', [39.6, 0.1, X(39.6) + 1.05], [46.8, 0.03, z + 1.05], [46.8, 0.03, z - 1.05], [39.6, 0.1, X(39.6) - 1.05]); for (const e of [-1, 1]) { a.bar(0x6b6f70, [39.6, 0.02, X(39.6) + e * 1.1], [46.8, -0.05, z + e * 1.1], 0.12, 0.34); a.rail(WHITE, [[39.9, X(39.9) + e * 1.12], [46.7, z + e * 1.12]], 0.1, 0.26, 0.9); a.bar(0xe0b83a, [39.7, 0.13, X(39.7) + e * 0.92], [46.7, 0.06, z + e * 0.92], 0.06, 0.03); }
  a.quad(0xd8c23a, [39.6, 0.104, X(39.6) + 0.04], [46.8, 0.034, z + 0.04], [46.8, 0.034, z - 0.04], [39.6, 0.104, X(39.6) - 0.04]);
  for (const e of [-1, 1]) { const q = X(41.4) + e * 1.5; for (const x of [41.0, 41.8]) a.box(GREEN, 0.14, 3.1, 0.14, x, -0.4, q); for (const y of [0.7, 1.5, 2.3]) { a.bar(GREEN, [41.0, y, q], [41.8, y, q], 0.08); if (!lite) a.bar(GREEN, [41.0, y, q], [41.8, y + 0.8, q], 0.05); } a.box(CONC, 0.5, 0.9, 0.24, 41.4, 1.1, q); a.cyl(METAL + 0x8a8f92, 0.3, 0.3, 0.1, 12, 41.4, 2.68, q); }
  a.bar(GREEN, [41.4, 2.72, X(41.4) - 1.6], [41.4, 2.72, X(41.4) + 1.6], 0.34, 0.26);
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const x = 40.2 - i * 0.42, q = X(x) + e * (2.1 + i * 0.26); a.cyl(0x4a3d32, 0.12, 0.13, 1.3, 6, x, -0.5, q); if (i < 6 && !lite) a.bar(0x5a4a3c, [x, 0.5, q], [x - 0.42, 0.5, q + e * 0.26], 0.16, 0.24); }
  if (g) { a.box('seamW', 7.4, 0.6, 0.86, 42.8, 1.36, g); a.at(42.8, 0, g, 0, () => { for (const [q, r] of [[0.44, 0], [-0.44, PI]]) for (let i = 0; i < (lite ? 5 : 10); i++) a.pane('office', lite ? 1.3 : 0.62, 0.36, (i - (lite ? 2 : 4.5)) * (lite ? 1.45 : 0.73), 1.5, q, r); }); a.gable('verd', 0.86, 7.4, 0.2, 42.8, 1.96, g, PI / 2, 0.08, 'seamW'); a.box('verd', 1.6, 0.76, 1.3, 38.6, 1.3, g); for (const x of [38.6, 41.4, 44.6]) { a.box(GREEN, 0.12, 1.7, 0.12, x, -0.4, g - 0.38).box(GREEN, 0.12, 1.7, 0.12, x, -0.4, g + 0.38); a.bar(GREEN, [x, 1.3, g - 0.45], [x, 1.3, g + 0.45], 0.14); } }
};
const tollHouse = (a) => { a.mass('ribG', rect(2.9, 2.1, 79.3, 142.0), 0, [{ h: 1.0, pane: 'office', pw: 0.7, ph: 0.5 }], { bay: 0.8, parapet: 0 }); a.hip('verd', 2.9, 2.1, 0.42, 79.3, 1.0, 142.0, 0, 0.18); a.box('ribG', 2.0, 0.9, 0.9, 78.2, 0, 140.5, 0, 'gravel'); };
const tollBooths = (a) => { for (let i = 0; i < 4; i++) { const x = 63 + i * 1.6; a.box(CONC, 0.5, 0.05, 1.5, x, 0, 148.6); a.box('ribG', 0.36, 0.62, 0.6, x, 0.05, 148.6); a.pane('office', 0.44, 0.26, x + 0.185, 0.3, 148.6, PI / 2).pane('office', 0.44, 0.26, x - 0.185, 0.3, 148.6, -PI / 2); a.box(0x2f6b4f, 0.4, 0.06, 0.4, x, 0.95, 149.1); a.limb(STEEL, [x, 0, 149.1], [x, 0.96, 149.1], 0.02, 0.02, 4); } a.box('verd', 6.6, 0.08, 1.7, 65.4, 1.1, 148.6); for (const x of [62.4, 68.4]) a.limb(STEEL, [x, 0, 148.6], [x, 1.1, 148.6], 0.05, 0.05, 6); };
const HUES = [0xd8d9d6, 0x2e3134, 0x8f9498, 0x7d2a26, 0x2f4f7a, 0xb9b4a6, 0x3d4a44, 0xe6e4dc, 0x5a6a78, 0x9a8a6a];
/** A block of waiting cars, nose to the west. */
const queue = (x0, z0, nx, nz, dx = 1.12, dz = 0.62, ry = PI / 2) => (a) => cars(a, Array.from({ length: nx * nz }, (_, i) => [x0 + (i % nx) * dx, z0 + Math.floor(i / nx) * dz, ry, HUES[(i * 7 + nx + nz) % 10]]).filter((_, i) => (i * 5) % 11 !== 3), 0);
const dolphin = (x, z) => (a, { lite }) => { const n = lite ? 9 : 26; for (let i = 0; i < n; i++) { const t = i * 2.399, r = Math.sqrt((i + 0.4) / n) * 1.5, h = 1.5 + ((i * 7) % 5) * 0.06; a.cyl(i % 4 ? 0x5a4a3a : 0x473a2e, 0.13, 0.15, h, lite ? 5 : 6, x + Math.sin(t) * r * 1.5, -0.55, z + Math.cos(t) * r); } a.box(0x3a3f42, 3.6, 0.14, 0.12, x, 0.5, z - 1.55).box(0x3a3f42, 3.6, 0.14, 0.12, x, 0.5, z + 1.55); for (const e of [-1, 1]) a.box(0x23262a, 0.16, 0.9, 2.6, x + e * 2.4, -0.2, z); a.limb(STEEL, [x, 0.8, z], [x, 1.7, z], 0.03, 0.03, 4).ball(GLOW + 0xe0432f, 0.06, x, 1.74, z, 5); };
function pier50(a, { lite }) { a.slab('ribG', rect(9.2, 2.3, 66.4, 156.6), 0.98, 0.12, 0x3f6f9a); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) a.limb(STEEL, [62.4 + i * 2, 0, 156.6 + e], [62.4 + i * 2, 0.98, 156.6 + e], 0.05, 0.05, 6); a.box('cwG', 6.4, 0.8, 1.3, 66.6, 0, 156.6); a.text('WATER TAXI', 0.24, 66.4, 1.12, 157.7, 0, 0x2f4f7a, { deep: 0.05, back: true }); a.text('WATER TAXI', 0.24, 66.4, 1.12, 155.5, PI, 0x2f4f7a, { deep: 0.05 }); if (!lite) for (let i = 0; i < 4; i++) a.box(0x8a7356, 0.9, 0.04, 0.2, 63.2 + i * 2.2, 0.2, 157.5); }
/** A water taxi: two hulls, a cabin. */
const waterTaxi = (a) => { for (const e of [-0.34, 0.34]) a.at(0, 0, e, 0, () => boat(a, 5.2, 0.42, 0x23508a, 0x1c2a3a, [], { free: 0.24, deck: WHITE })); a.box(WHITE, 3.8, 0.12, 1.1, -0.5, 0.2, 0); a.box(WHITE, 3.0, 0.42, 1.02, -0.5, 0.32, 0); for (const [z, r] of [[0.515, 0], [-0.515, PI]]) for (let i = 0; i < 7; i++) a.pane('office', 0.34, 0.2, -1.8 + i * 0.42, 0.44, z, r); a.box(0xe0b83a, 3.02, 0.05, 1.04, -0.5, 0.34, 0); a.box(WHITE, 1.0, 0.34, 0.8, 0.3, 0.74, 0); a.pane('office', 0.7, 0.2, 0.81, 0.82, 0, PI / 2); a.limb(STEEL, [0, 1.08, 0], [0, 1.6, 0], 0.02, 0.014, 4); };

// ---- Pike Place Market (1907-20 and 2017) ----
const C1 = 'clapC', EAVE = 0x4f8a6a;
/** A stall: a sloped bench of goods l long along x, its front to +z; crates under it, a lamp or two over it. */
function stall(a, l, kind, lamp = 1.02) { a.box(0x6f5236, l, 0.22, 0.42, 0, 0, 0); a.quad(kind, [-l / 2, 0.24, 0.24], [l / 2, 0.24, 0.24], [l / 2, 0.46, -0.2], [-l / 2, 0.46, -0.2]); a.wall(kind, l, 0.12, 0, 0.11, 0.216); a.box(0x8a6a44, l, 0.03, 0.03, 0, 0.225, 0.24); if (a.lite) return; for (const x of [-l * 0.25, l * 0.25]) { a.limb(DARK, [x, lamp, 0.1], [x, lamp + 0.1, 0.1], 0.006, 0.006, 3); a.lathe(0x2f6b52, [[0.09, 0], [0.02, 0.06]], 8, x, lamp - 0.04, 0.1); a.ball(LAMP, 0.035, x, lamp - 0.04, 0.1, 5); } }
const GOODS = ['fruit', 'flower', 'fish', 'fruit', 'flower', 'fruit', 'fish', 'flower'];
function mainArcade(a, { lite }) {
  // Pike Place's side: an open arcade with its stalls, a low storey of small panes over it; behind and to the water the tall back, cream over posts of concrete with panels of coloured slats
  const E = [[12.3, -15.4], [23.9, -5.2], [26.3, -3.0], [27.2, -2.3], [28.1, -0.3]], W = [[25.3, 1.6], [23.4, 1.6], [22.6, 0.4], [20.9, -2.4], [17.5, -4.9], [14.2, -10.2], [11.4, -14.7]], IN = [[12.15, -13.95], [23.0, -4.2], [25.2, -2.2], [26.1, -1.5], [26.7, 0.3]];
  const front = [...E, ...IN.slice().reverse()], back = [...IN, ...W], y1 = 1.1, y2 = 1.86, y3 = 3.36;
  a.slab('deck', front, y1 - 0.08, 0.08, WHITE); a.prism(C1, front, y1, y2 - y1, null); a.facade(front, y1, 1.0, [{ h: y2 - y1, pane: 'greenSash', pw: 0.66, ph: 0.56, foot: 0.24 }], { min: 2, skip: (i) => i > 4 }); a.cap('verd', grow(front, 0.12), y2 + 0.05); a.prism(EAVE, grow(front, 0.12), y2 - 0.08, 0.13, null);
  for (const [p, q] of [[E[0], E[1]], [E[1], E[2]], [E[2], E[4]]]) { // posts, awnings, stalls
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 1.28)), r = Math.atan2(-(q[1] - p[1]), q[0] - p[0]) + PI; a.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, r, () => {
      for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * l; a.cyl(0xd9cfa8, 0.07, 0.08, y1 - 0.08, 7, x * 0.985, 0, -0.1, true); if (!lite) a.box(EAVE, 0.24, 0.08, 0.2, x * 0.985, y1 - 0.2, -0.1); }
      for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * l; a.quad([0x2f6b52, 0x2f6b52, 0xa3322a, 0x2f6b52][i % 4], [x - l / n * 0.46, 0.8, 0.36], [x + l / n * 0.46, 0.8, 0.36], [x + l / n * 0.46, 1.04, 0.0], [x - l / n * 0.46, 1.04, 0.0]); if (l > 4 || i) a.at(x, 0, -0.42, 0, () => stall(a, l / n * 0.86, GOODS[i % 8])); }
    });
  }
  a.prism('shops', IN.slice(0, 5).concat([[26.4, 0.4], [25.0, -1.4], [22.9, -4.0], [12.1, -13.8]]), 0, y1, null);
  a.prism('conc', back, 0, 2.1, null, (i) => i < 4); a.prism(C1, back, 2.1, y3 - 2.1, null); a.prism(C1, back, y1, 2.1 - y1, null, (i) => i > 3); a.cap('verd', grow(back, 0.14), y3 + 0.07); a.prism(EAVE, grow(back, 0.14), y3 - 0.09, 0.16, null);
  a.facade(back, 2.1, 1.4, [{ h: y3 - 2.1, pane: 'greenSash', pw: 0.42, ph: 0.44, foot: 0.32 }], { min: 1.5, skip: (i) => i > 8 && i < 10 });
  for (const [p, q, blue] of [[W[6], W[5]], [W[5], W[4]], [W[4], W[3], 1], [W[3], W[2]], [W[2], W[1]]]) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), r = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), n = Math.max(1, Math.round(l / 1.45)); a.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, r, () => { // the water side
    if (blue) { // (the stairs down to Western Avenue: flights in a dark bay under the pale blue corner of glass)
      a.box(0xa9c8d2, l, 0.42, 0.1, 0, 2.06, 0.04); a.box('cwC', l * 0.96, 0.6, 0.12, 0, 2.5, 0.04); a.box(0x2c2a28, l * 0.96, 2.0, 0.02, 0, 0, 0.02); for (const e of [-1, 1]) a.box(0xc3bda9, 0.24, 2.06, 0.5, e * (l / 2 - 0.12), 0, 0.2);
      for (let k = 0; k < 3; k++) { const e = k % 2 ? -1 : 1, x0 = -e * (l / 2 - 0.4), x1 = e * (l / 2 - 0.4), y = k * 0.66; for (let i = 0; i < (lite ? 4 : 9); i++) { const m = lite ? 4 : 9, t = (i + 0.5) / m; a.box(0xa9a598, Math.abs(x1 - x0) / m + 0.02, 0.09, 0.34, lerp(x0, x1, t), y + t * 0.66 - 0.05, 0.26); } a.limb(STEEL, [x0, y + 0.24, 0.42], [x1, y + 0.9, 0.42], 0.014, 0.014, 3).limb(STEEL, [x0, y + 0.13, 0.42], [x1, y + 0.79, 0.42], 0.01, 0.01, 3); } return; }
    a.box('conc', l, 0.16, 0.5, 0, 2.0, 0.18); for (let i = 0; i <= n; i++) a.box(0xc3bda9, 0.2, 2.0, 0.42, (i / n - 0.5) * l * 0.97, 0, 0.16); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * l; a.box(0x4a4238, l / n - 0.22, 2.0, 0.02, x, 0, 0.01); a.pane('mosaic', l / n - 0.3, 1.5, x, 0.44, 0.03); a.box('leaf', l / n - 0.4, 0.2, 0.16, x, 0, 0.12); } }); }
  a.at(14.35, 0, -10.0, Math.atan2(-(W[4][1] - W[5][1]), W[4][0] - W[5][0]), () => a.text('PIKE PLACE MARKET', 0.4, 3.1, 2.68, 0.03, 0, 0x3f8f86, { deep: 0.05, bold: 0.1 }));
  marketSign(a); for (const [x, z, w, d] of [[17.2, -9.0, 0.9, 1.3], [20.4, -5.4, 1.1, 0.8], [22.6, -2.2, 0.8, 1.2]]) a.plant(x, y3 + 0.08, z, w, d, 0.3, 0.8); if (!lite) for (const [x, z] of [[18.8, -7.2], [15.6, -11.0]]) a.cyl(METAL + 0xa9afb1, 0.09, 0.09, 0.6, 7, x, y3, z);
}
/** The sign over its corner, seen down Pike Street: red neon on a frame of black steel, the clock at its head. */
function marketSign(a) {
  const RED = GLOW + 0xe8202a, B = METAL + 0x1d1f21; a.at(25.35, 3.5, -1.05, 2.214, () => {
    for (let i = 0; i <= 6; i++) { const x = -2.2 + i * 0.73; a.bar(B, [x, 0, 0], [x, 1.12, 0], 0.05); a.bar(B, [x, 0, -0.55], [x, 0.9, -0.02], 0.04); } for (const y of [0.14, 0.52, 0.58, 1.12]) a.bar(B, [-2.2, y, 0], [2.2, y, 0], 0.04);
    a.text('PUBLIC MARKET', 0.42, 0.28, 0.64, 0.03, 0, RED, { deep: 0.07, bold: 0.12, wide: 0.54, gap: 0.22, back: true }).text('CENTER', 0.3, 0.28, 0.18, 0.03, 0, RED, { deep: 0.07, bold: 0.12, back: true });
    a.at(-2.28, 0.86, 0.04, 0, () => { for (const [q, c] of [[0, 0], [PI, 1]]) a.at(0, 0, c ? -0.02 : 0.02, q, () => { a.disc(RED, 0.44, 0, 0, 0, 0, 24).disc(0xf3efe2, 0.37, 0, 0, 0.012, 0, 24); for (let i = 0; i < 12; i++) { const t = i * PI / 6; a.bar(DARK, [Math.sin(t) * 0.29, Math.cos(t) * 0.29, 0.03], [Math.sin(t) * 0.345, Math.cos(t) * 0.345, 0.03], 0.012, 0.025); } a.quad(DARK, [-0.012, -0.05, 0.03], [0.012, -0.05, 0.03], [0.012, 0.3, 0.03], [-0.012, 0.3, 0.03]).quad(DARK, [-0.04, 0.012, 0.032], [0.02, -0.03, 0.032], [0.2, 0.12, 0.032], [0.19, 0.135, 0.032]); }); });
  });
}
/** The North Arcade's day stalls: a long open shed with a green roof on posts. */
function northArcade(a, { lite }) {
  const L = 15, w = 1.5; for (const e of [-1, 1]) for (let i = 0; i <= 10; i++) a.cyl(0xd9cfa8, 0.05, 0.06, 1.12, 6, e * (w / 2 - 0.06), 0, (i / 10 - 0.5) * (L - 0.3), true); a.box(C1, w, 0.24, L, 0, 1.08, 0, 0, 'deck'); a.gable('verd', w, L, 0.3, 0, 1.32, 0, 0, 0.18, C1);
  for (let i = 0; i < 10; i++) { a.at(w / 2 - 0.3, 0, (i - 4.5) * 1.47, PI / 2, () => stall(a, 1.2, ['flower', 'flower', 'fruit', 'flower', 'fish'][i % 5], 0.98)); if (i % 3) a.at(-w / 2 + 0.3, 0, (i - 4.5) * 1.47, -PI / 2, () => stall(a, 1.2, ['fruit', 'flower'][i % 2], 0.98)); } if (!lite) for (let i = 0; i < 6; i++) a.quad(0x2f6b52, [w / 2 + 0.34, 0.8, (2.5 - i) * 2.5 + 1.1], [w / 2 + 0.34, 0.8, (2.5 - i) * 2.5 - 1.1], [w / 2, 1.06, (2.5 - i) * 2.5 - 1.1], [w / 2, 1.06, (2.5 - i) * 2.5 + 1.1]);
}
function marketFront(a, { lite }) {
  // 2017: concrete storeys to the water, a timber terrace on them, a hall of green steel and glass, the lofts at its south end
  const P = [[-12.0, -30.7], [-4.6, -24.1], [-1.2, -22.6], [4.6, -17.7], [-4.24, -12.2], [-5.45, -14.1], [-4.82, -14.5], [-6.64, -17.3], [-15.6, -26.9]], h = 2.1, G = METAL + 0x6fa088;
  a.mass('conc', P, 0, [{ h: 0.72, pane: 'shop', pw: 0.8, ph: 0.74, foot: 0.04 }, { h: 0.69, pane: 'office', pw: 0.66, ph: 0.62 }, { h: 0.69, pane: 'office', pw: 0.66, ph: 0.62 }], { bay: 1.25, roof: 'deck', parapet: 0, pier: [CONC, 0.12, 0.12] }); a.band('cedar', P, 1.44, 0.12, 0.05); a.band(CONC, P, h - 0.12, 0.14, 0.1); if (!lite) a.rail(STEEL, [...grow(P, -0.06), grow(P, -0.06)[0]], h, 0.3, 0.7);
  const Q = [[-11.7, -30.0], [-4.7, -23.7], [-6.9, -21.4], [-13.9, -27.4]], y = h + 0.95; a.prism('cwG', grow(Q, -0.12), h, 0.8, null); a.facade(Q, h, 0.9, [{ h: 0.82, pane: 'lattice', pw: 0.94, ph: 0.96, foot: 0.02 }], { pier: [G, 0.07, 0.06] }); // the producers' hall: saw-edged roof strips on green frames
  for (let i = 0; i < 8; i++) { const f = (u, v) => [lerp(lerp(Q[0][0], Q[1][0], u), lerp(Q[3][0], Q[2][0], u), v), lerp(lerp(Q[0][1], Q[1][1], u), lerp(Q[3][1], Q[2][1], u), v)], A = f(i / 8, -0.12), B = f((i + 1) / 8, -0.12), C = f((i + 1) / 8, 1.2), D = f(i / 8, 1.2); a.quad('seamW', [B[0], y + 0.02, B[1]], [A[0], y + 0.18, A[1]], [D[0], y + 0.18, D[1]], [C[0], y + 0.02, C[1]]); a.quad(G, [A[0], y + 0.16, A[1]], [B[0], y, B[1]], [C[0], y, C[1]], [D[0], y + 0.16, D[1]]); a.quad('seamW', [D[0], y + 0.18, D[1]], [C[0], y + 0.02, C[1]], [B[0], y + 0.02, B[1]], [A[0], y + 0.18, A[1]]); const p = f(i / 8, 1.12); a.limb(G, [p[0], h, p[1]], [p[0], y + 0.1, p[1]], 0.03, 0.03, 4); }
  const T = [[-1.9, -19.4], [0.5, -15.2], [4.5, -17.7], [-0.9, -22.2]]; a.mass(C1, T, h, [{ h: 0.62, pane: 'pair', pw: 0.5 }, { h: 0.62, pane: 'pair', pw: 0.5 }], { bay: 1.1, parapet: 0.12, cornice: [EAVE, 0.1, 0.08] }); a.plant(1.2, h + 1.25, -18.6, 1.2, 1.2, 0.3);
  if (!lite) for (let i = 0; i < 9; i++) { const x = -12.4 + (i % 5) * 1.5 - (i > 4 ? 0.2 : 0), z = -25.6 + (i % 5) * 1.6 + (i > 4 ? 1.1 : 0); a.at(x, h, z, 0.85, () => { a.box(0xb99a5c, 0.62, 0.03, 0.26, 0, 0.17, 0); for (const e of [-0.24, 0.24]) a.box(0xb99a5c, 0.62, 0.02, 0.1, 0, 0.1, e); }); } for (const [x, z] of [[-3.2, -13.9], [-2.3, -13.3]]) a.cyl(0xc2502c, 0.42, 0.42, 3.5, 14, x, 0.0, z); // (the vents of the garage, red as a ship's)
}
function marketGarage(a, { lite }) { const P = [[-4.0, -11.6], [1.8, -15.1], [3.74, -12.5], [5.12, -13.2], [8.2, -12.2], [13.0, -4.9], [4.64, 0.35], [3.6, 0.4]]; decks(a, P, 4, 0.52, 0xb5b0a2, null, lite); a.at(8.2, 2.08, -8.4, 0.557, () => { a.box('conc', 4.2, 0.62, 5.6, 0, 0, 0, 0, 'gravel'); a.plant(0.8, 0.62, 1, 1.2, 1.6, 0.3); }); cars(a, [[-1.2, -9.4, 1.0, 0xd8d9d6], [-0.6, -8.2, 1.0, 0x7d2a26], [0.2, -7.0, 1.0, 0x8f9498], [2.6, -5.6, 1.0, 0x2e3134], [2.2, -3.4, 1.0, 0xe6e4dc], [3.2, -2.2, 1.0, 0x5a6a78], [3.0, -9.8, 1.0, 0x2f4f7a], [6.6, -3.0, 1.0, 0xb9b4a6]], 2.09); a.at(10.7, 0, -8.45, 0.557 + PI / 2, () => { a.text('PARKING', 0.3, 0, 1.62, 0.1, 0, 0x2f6b52, { deep: 0.05 }); a.box(0x2f6b52, 1.8, 0.1, 0.5, 0, 0.8, 0.3); }); }
const skyBridge = (a) => { a.at(8.2, 0, -13.35, 0.222, () => { a.box(C1, 5.0, 0.66, 1.1, 0, 1.44, 0); for (const [z, r] of [[0.56, 0], [-0.56, PI]]) for (let i = 0; i < 5; i++) a.pane('greenSash', 0.7, 0.4, (i - 2) * 0.98, 1.58, z, r); a.gable('verd', 1.1, 5.0, 0.24, 0, 2.1, 0, PI / 2, 0.1, C1); }); };
/** A block of the Market's: brick or cream over shops. */
const shopsUnder = (stuff, P, floors, o = {}) => (a, c) => { a.mass(stuff, P, 0, [{ h: 0.92, pane: 'shop', pw: 0.86, ph: 0.72, foot: 0.05, line: o.trim ?? WHITE, lh: 0.09 }, ...floors], { bay: o.bay || 1.15, cornice: [o.corn ?? 0xd8ceb0, 0.16, 0.14], parapet: 0.16, ...o }); o.more?.(a, c); };
const cornerMarket = shopsUnder('brick', [[25.15, -10.85], [30.22, -13.88], [33.0, -9.05], [29.6, -6.95]], [{ h: 0.96, pane: 'tall', pw: 0.72, ph: 0.8, foot: 0.12, arch: true, rise: 0.5, hood: 0xe2dccb, ht: 0.06, line: 0xe2dccb, lh: 0.06 }, { h: 0.62, pane: 'sash', n: 2, pw: 0.6, ph: 0.62, foot: 0.18, hood: 0xe2dccb }], { bay: 1.5, foot: ['terra', 0.92], corn: 0xe2dccb,
  more: (a) => { a.at(31.3, 0, -8.0, 0.553, () => { a.text('CORNER MARKET', 0.26, 0, 1.0, 0.06, 0, 0xf0e8d0, { deep: 0.04 }); }); for (const [p, q] of [[[25.15, -10.85], [29.6, -6.95]], [[29.6, -6.95], [33.0, -9.05]]]) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(l / 1.4); a.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(-(q[1] - p[1]), q[0] - p[0]), () => { for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * l; a.quad(i % 2 ? 0x2f6b52 : 0xa3322a, [x - 0.62, 0.66, 0.42], [x + 0.62, 0.66, 0.42], [x + 0.62, 0.88, 0.02], [x - 0.62, 0.88, 0.02]); if (!a.lite) a.at(x, 0, 0.22, 0, () => stall(a, 1.0, GOODS[(i + 1) % 8], 0.6)); } }); } a.plant(29.2, 2.52, -10.8, 1.2, 1.4, 0.3, 0.55); } });
const sanitary = shopsUnder('cream', [[26.4, -20.0], [30.15, -13.98], [25.05, -10.95], [24.4, -11.5], [21.1, -16.0], [21.5, -16.9]], [{ h: 0.8, pane: 'pair', pw: 0.74, ph: 0.64 }, { h: 0.74, pane: 'pair', pw: 0.74, ph: 0.6 }], { corn: EAVE, trim: EAVE, more: (a) => { a.at(22.75, 0, -13.75, 0.846 + PI + PI / 2, () => a.text('SANITARY MARKET', 0.28, 0, 1.0, 0.06, 0, 0x2f6b52, { deep: 0.04 })); a.plant(26, 2.5, -15, 1.4, 1.6, 0.34, 0.5); } });
const firstPine = shopsUnder('terra', [[21.35, -17.1], [20.01, -19.13], [19.16, -18.7], [17.0, -22.6], [22.4, -26.0], [26.2, -20.2]], [0, 1, 2, 3].map((i) => ({ h: 0.68, pane: 'pair', n: 2, pw: 0.7, ph: 0.62, line: i ? 0 : 0xd8ceb0, sill: 0xd8ceb0 })), { bay: 1.4, more: (a) => a.plant(21.6, 3.7, -21.6, 1.6, 1.6, 0.4, 0.5) });
const triangle = shopsUnder('buff', [[13.95, -20.7], [15.98, -21.95], [17.9, -18.9], [20.5, -14.9]], [{ h: 0.76, pane: 'pair', n: 2, pw: 0.7, ph: 0.6, hood: 0xe2dccb }], { bay: 1.3, more: (a) => { a.at(17.2, 0, -17.85, 0.846 - PI / 2, () => a.quad(0xf0efe9, [-3.4, 0.7, 0.8], [3.0, 0.7, 0.8], [3.0, 0.9, 0.02], [-3.4, 0.9, 0.02])); } });
const economy = shopsUnder('cream', [[30.9, 0.1], [36.34, -3.95], [40.05, 1.95], [34.43, 5.6]], [{ h: 0.86, pane: 'tall', pw: 0.8, ph: 0.7, line: 0xd8ceb0 }], { corn: EAVE, trim: EAVE, more: (a) => { a.at(33.6, 0, -1.95, Math.atan2(4.05, 5.44) + PI, () => a.text('ECONOMY MARKET', 0.28, 0, 0.98, 0.06, 0, 0x2f6b52, { deep: 0.04 })); a.at(35.6, 1.78, 1.2, 0.556, () => { a.box('conc', 2.2, 0.4, 3.0, 0, 0, 0, 0, 'gravel'); a.plant(0, 0.4, 0, 1.2, 1.4, 0.3); }); } });
const downUnder = shopsUnder('brown', [[33.2, 5.75], [31.97, 6.9], [30.02, 4.05], [27.91, 5.2], [26.1, 2.2], [29.3, 0.2]], [{ h: 0.72, pane: 'pair', pw: 0.6, ph: 0.6 }], { corn: 0x8a7a62 });

const dry = { minor: true, soft: true, hp: 20 }, sea = { minor: true, soft: true, wet: true, hp: 30 };
export const SHORE = [
  here('pier_56', 'Pier 56', [9.2, 64.3, 36.6, 72.3], 2.9, pier56, { tint: 0x7a9a94, wet: true, hp: 150 }),
  here('pier_55', 'Pier 55', [30.4, 79.4, 45.4, 86.1], 3.3, pier55, { tint: 0x8e3a2e, wet: true, hp: 130, lots: ['b2196'] }),
  here('ivars_pier_54', "Pier 54 (Ivar's Acres of Clams)", [31.5, 92.4, 54.6, 102.4], 2.9, pier54, { tint: 0xb9b095, wet: true, hp: 150 }),
  here('seattle_aquarium', 'Seattle Aquarium', [-22.7, 21.9, 6.7, 26.9], 3.1, pier59, { tint: 0x3c4148, wet: true, hp: 160 }),
  here('aquarium_dome', null, [-15.9, 10.3, -6.0, 21.8], 2.3, aquariumDome, { tint: 0xa9a69c, wet: true, is: 'aquarium_dome', hp: 90 }),
  there('ocean_pavilion', 'Seattle Aquarium Ocean Pavilion', [-5.1, 8.6, 0.5585, 6.9, 13.9], 4.2, oceanPavilion, { tint: 0xa98a68, hp: 170 }),
  here('fire_station_5', 'Fire Station 5', [53.8, 105.5, 58.9, 110.5], 3.2, fireStation5, { tint: 0xa9a69c, heroes: ['seattle_fire_station_5'], lots: ['b1994'], hp: 90 }),
  here('fire_dock_tent', null, [53, 102.7, 56.2, 104.7], 1.1, waterTent, { ...dry, lots: ['b2159'] }),
  { id: 'fireboat_leschi', name: null, x: 46.3, z: 109.35, rot: PI, w: 6.6, d: 1.6, h: 1.6, fixed: true, map: false, make: leschi, metal: true, ...sea, hp: 60, run: spray([[-0.9, 1.02, 0.3, -3.6, 1.3, 1.9, 0.11], [-0.9, 1.02, -0.3, -3.9, -1.0, 2.1, 0.11], [-2.2, 0.62, 0, -3.4, 0.2, 1.5, 0.09]]) },
  { id: 'fireboat_small', name: null, x: 44.9, z: 106.5, rot: PI, w: 3.0, d: 0.9, h: 1, fixed: true, map: false, make: smallFireboat, metal: true, ...sea, run: spray([[-0.95, 0.42, 0, -2.4, -0.7, 1.1, 0.07]]) },
  here('fire_float', null, [43.3, 107.15, 51.9, 108.35], 0.7, float(43.3, 107.15, 49.8, 108.35, [[49.6, 0.1, 107.7], [52.8, 0.02, 107.7]]), sea),
  { id: 'tour_boat_a', name: null, x: 25.9, z: 77.3, rot: PI, w: 7.2, d: 1.75, h: 1.7, fixed: true, map: false, make: tourBoat(7.2, 2), ...sea, hp: 60 },
  { id: 'tour_boat_b', name: null, x: 25.6, z: 82.6, rot: PI, w: 5.4, d: 1.3, h: 1.4, fixed: true, map: false, make: tourBoat(5.4, 1), ...sea, hp: 45 },
  { id: 'tour_boat_c', name: null, x: 15.4, z: 60.2, rot: 0, w: 5.0, d: 1.2, h: 1.4, fixed: true, map: false, make: tourBoat(5.0, 1), ...sea, hp: 45 },
  here('pier_70', 'Pier 70', [-217.6, -143.4, -189.5, -134.3], 3.2, pier70(0), { tint: 0x6f7f8a, wet: true, hp: 150 }),
  there('pier_70_street', null, [-189.5, -138.75, 0.79, 5.8, 11.4], 3.2, pier70(1), { is: 'pier_70', tint: 0x6f7f8a, wet: true, hp: 90 }),
  here('colman_dock', 'Colman Dock (Seattle Ferry Terminal)', [47.4, 125.9, 56.4, 142.8], 3.3, colmanHall, { tint: 0x9aa0a2, wet: true, hp: 170, heroes: ['water_taxi_fast_ferries_terminal'], lots: ['b1740', 'b1742', 'b1745', 'b1719', 'b1950', 'b2072', 'b2105'] }),
  { id: 'colman_entry', name: null, x: 71.74, z: 130.48, rot: DOCK, w: 3.4, d: 10.8, h: 3, fixed: true, map: false, make: colmanEntry(0), is: 'colman_dock', tint: 0x9aa0a2, hp: 110 },
  { id: 'colman_entry_n', name: null, x: 67.06, z: 122.91, rot: DOCK, w: 3.4, d: 7, h: 3, fixed: true, map: false, make: colmanEntry(1), is: 'colman_dock', tint: 0x9aa0a2, hp: 80, bridge: true, high: true },
  { id: 'colman_portals', name: null, x: 75.05, z: 128.70, rot: DOCK, w: 1.9, d: 10.4, h: 1, fixed: true, map: false, make: portals, tint: 0xb8722e, ...dry },
  here('colman_walk', null, [55.0, 124.0, 74, 141.5], 2, colmanWalk, { minor: true, hp: 60, high: true, bridge: true }),
  here('colman_slip_1', null, [37.4, 121.6, 46.9, 128.6], 3, slip(124.6, 128.1), { ...sea, hp: 60, metal: true, bridge: true, high: true }),
  here('colman_slip_2', null, [37.4, 129.8, 46.9, 135.4], 3, slip(132.8, 130.75), { ...sea, hp: 60, metal: true, bridge: true, high: true }),
  here('colman_slip_3', null, [37.4, 140.0, 46.9, 147.2], 3, slip(143.4, 141.0, 0.11), { ...sea, hp: 60, metal: true, bridge: true, high: true }),
  here('ferry_toll_house', null, [77.2, 140.0, 80.8, 143.1], 1.5, tollHouse, dry), here('ferry_toll_booths', null, [62.1, 147.8, 68.8, 149.5], 1.2, tollBooths, dry),
  here('ferry_queue_1', null, [57.6, 133.3, 68.4, 136.4], 0.5, queue(58.4, 133.6, 9, 5), dry), here('ferry_queue_2', null, [57.2, 138.9, 69, 140.1], 0.5, queue(57.6, 139.5, 16, 1, 0.72, 1, 0.1), dry), here('ferry_queue_3', null, [57.2, 143.4, 68.2, 146.0], 0.5, queue(58, 143.6, 9, 4), { ...dry, desk: true }),
  here('dolphin_n', null, [25.2, 126.8, 30.6, 130.0], 1.3, dolphin(27.9, 128.4), sea), here('dolphin_s', null, [24.8, 139.4, 30.2, 142.6], 1.3, dolphin(27.4, 141.0), sea),
  here('pier_50', null, [61.7, 155.4, 71.1, 157.8], 1.5, pier50, { ...dry, wet: true }),
  { id: 'water_taxi', name: null, x: 52.4, z: 158.9, rot: 0.55, w: 5.2, d: 1.1, h: 1.6, fixed: true, map: false, make: waterTaxi, ...sea, hp: 45 },
  // the Market
  there('pike_place_market', 'Pike Place Market (Main Arcade)', [19.15, -6.95, 0.745, 5.7, 22.1], 4.6, mainArcade, { instead: ['pike_place_sign'], tint: 0xd8c89c, hp: 170, lots: ['b663', 'b1079'] }),
  { id: 'market_north_arcade', name: null, x: 6.27, z: -20.22, rot: 0.846, w: 1.7, d: 15, h: 1.7, fixed: true, map: false, make: northArcade, tint: 0xd8c89c, ...dry, hp: 40 },
  there('market_front', 'MarketFront', [-6.85, -20.8, 0.868, 9.7, 20.6], 3.5, marketFront, { tint: 0xa9a69c, hp: 150 }),
  there('market_garage', null, [4.5, -8.2, 0.557, 10.9, 14.8], 2.8, marketGarage, { tint: 0xa9a69c, hp: 130 }),
  there('market_skybridge', null, [8.2, -13.35, 0.222, 5.0, 1.2], 2.4, skyBridge, { minor: true, bridge: true, high: true, hp: 40 }),
  there('corner_market', 'Corner Market', [29.16, -10.0, 0.5585, 6.0, 5.8], 2.9, cornerMarket, { tint: 0x8c4633, hp: 110 }),
  there('sanitary_market', 'Sanitary Public Market', [25.47, -15.24, 0.5585, 6.6, 7.0], 2.8, sanitary, { tint: 0xd8cbab, hp: 110 }),
  there('first_and_pine', 'First & Pine Building', [21.51, -21.32, 0.5585, 6.8, 7.0], 4, firstPine, { tint: 0xe2dccb, hp: 120 }),
  there('triangle_market', 'Triangle Building', [17.98, -18.66, 0.85, 2.3, 8.7], 2.1, triangle, { tint: 0xbd9d72, minor: true, hp: 50 }),
  there('economy_market', 'Economy Market', [35.36, 0.84, 0.5585, 6.8, 7.1], 2.6, economy, { tint: 0xd8cbab, hp: 110 }),
  there('market_down_under', null, [29.71, 4.13, 0.5585, 4.2, 7.1], 2, downUnder, { tint: 0x643f30, minor: true, hp: 50 }),
];

/** The ferries' places in the slips, nose out: [x, z, heading]. */
export const BERTHS = [[25.4, 124.2, -PI / 2], [25.4, 145.6, -PI / 2 + 0.1]];
/** And of the one that is laid up. */
export const LAID_UP = [25.4, 132.8, -PI / 2];
/** Landmark models of the map, put right: the Overlook Walk clear of the Market's garage. */
export const SHORE_MOVED = { overlook_walk: { x: -7.0, z: -7.3, rot: 0.5585, w: 7.6, d: 24 } };
/** Pier decks of the map that stood a man's height over the ground they belong to, or are built here. */
export const DROP = new Set(['park_262', 'park_440', 'park_445', 'park_446', 'park_396', 'park_397', 'fill_p53']);
export function SHORE_GROUND(a, { lite }) {
  if (lite) return; const line = (x0, z0, x1, z1, w = 0.05, c = 0xe2dfd4) => { const l = Math.hypot(x1 - x0, z1 - z0), p = -(z1 - z0) / l * w / 2, q = (x1 - x0) / l * w / 2; a.quad(c, [x0 + p, 0.032, z0 + q], [x1 + p, 0.032, z1 + q], [x1 - p, 0.032, z1 - q], [x0 - p, 0.032, z0 - q]); };
  for (let i = 0; i < 24; i++) { const z = 133.0 + i * 0.7; line(57.2, z, 69.2, z); if (z > 144) line(50.8, z, 55.6, z); } for (const x of [57.2, 69.3]) line(x, 133, x, 149.1); for (let i = 0; i < 40; i++) line(50.8 + i * 0.46, 149.6, 51.1 + i * 0.46, 149.2, 0.05); // the holding lanes
  a.cap('pave', [[59.5, 104.9], [64.3, 111.7], [66.6, 116.5], [70.4, 122.4], [73.0, 124.0], [71.8, 121.2], [66.5, 111.9], [61.2, 104.3]], 0.03);
}
