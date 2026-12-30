// Seattle's north end: the armory on Lake Union that is the history museum, the outdoor store under its glass climbing tower, the leaning
// substation, three small churches, the foundation's two bent houses round their pool, a fire station and the newspaper's globe.
// Measured on the aerial photograph of 2025 and OpenStreetMap's outlines (OpenStreetMap contributors, ODbL 1.0). How the rows are
// read: seattleLandmarks.js; here() and there(), a building written in the map's own units: seattleShore.js.
import { Color } from 'three';
import { METAL, SHINY, GLOW, ringOf, rect, grow } from './seattleKit.js';
import { here, there } from './seattleShore.js';

const PI = Math.PI, TAU = PI * 2, WHITE = 0xe9e7e0, IRON = METAL + 0x33383b, CONC = 0xb5b2a9, DARK = 0x23282b, NAVY = 0x22335c, GOLD = SHINY + 0xd9b04a, LAMP = GLOW + 0xffe9b0;
const lerp = (a, b, t) => a + (b - a) * t;
const crux = (a, x, y, z, h, ry = 0) => a.at(x, y, z, ry, () => a.box(GOLD, h * 0.09, h, h * 0.09, 0, 0, 0).box(GOLD, h * 0.5, h * 0.09, h * 0.09, 0, h * 0.62, 0));

/** The Naval Reserve Armory of 1942, since 2012 the Museum of History & Industry: two white storeys behind piers, a band of blue, the drill hall over them, a blue fin at either gable. */
function mohai(a, { lite }) {
  const R = [[84.0, -430.5], [93.0, -430.5], [93.0, -418.35], [84.0, -418.35]], H = 1.72, W = 0xf0eee4;
  a.mass('white', R, 0, [{ h: 0.88, pane: 'sashDk', n: 2, pw: 0.66, ph: 0.66, foot: 0.2 }, { h: 0.72, pane: 'sashDk', n: 2, pw: 0.66, ph: 0.74, foot: 0.12 }], { bay: 1.02, h: H, pier: [W, 0.26, 0.1, 0.16], parapet: 0.14, foot: ['gran', 0.14] });
  a.band(W, R, H - 0.02, 0.1, 0.12).band(NAVY, R, H - 0.24, 0.16, 0.03); if (!lite) for (let i = 0; i < 34; i++) for (const s of [0, 1]) a.box(W, 0.05, 0.07, 0.02, s ? 93.04 : 83.96, H - 0.2, -430 + i * 0.35, PI / 2);
  // the drill hall: a low gable on walls of white, shoulders at its corners, the name along both sides
  const Q = [85.6, 92.1, -428.4, -419.9], [x0, x1, z0, z1] = Q, X = 88.35, e = 2.6, r = 3.35; a.prism('white', [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], H, e - H, null);
  a.quad('seam', [x1 + 0.12, e - 0.04, z1], [x1 + 0.12, e - 0.04, z0], [X, r, z0], [X, r, z1]).quad('seam', [x0 - 0.12, e - 0.04, z0], [x0 - 0.12, e - 0.04, z1], [X, r, z1], [X, r, z0]);
  for (const [z, s] of [[z1, 1], [z0, -1]]) { const P = [[x0 - 0.1, H], [x1 + 0.2, H], [x1 + 0.2, e + 0.12], [x1 - 0.7, e + 0.12], [x1 - 0.95, e + 0.22], [X, r + 0.14], [x0 + 1.05, e + 0.22], [x0 + 0.8, e + 0.12], [x0 - 0.1, e + 0.12]]; for (let i = 2; i < P.length - 1; i++) { const T = [P[0], P[i], P[i + 1]], f = (q, d) => [q[0], q[1], z + d]; a.both('white', f(P[0], s * 0.03), f(P[i], s * 0.03), f(P[i + 1], s * 0.03), f(P[i + 1], s * 0.03)); void T; } a.both('white', [x0 - 0.1, H, z + s * 0.03], [x1 + 0.2, H, z + s * 0.03], [x1 + 0.2, e + 0.12, z + s * 0.03], [x0 - 0.1, e + 0.12, z + s * 0.03]);
    a.box(NAVY, 0.86, 2.36, 0.5, X, H, z + s * 0.2).box(W, 0.9, 0.05, 0.54, X, 4.06, z + s * 0.2); a.text('MOHAI', 0.3, X, 3.5, z + s * 0.46, s > 0 ? 0 : PI, WHITE, { down: true, deep: 0.03, bold: 0.11 }); for (const q of [-1, 1]) a.pane('factory', 0.6, 0.9, X + q * 1.35, H + 0.12, z + s * 0.05, s > 0 ? 0 : PI); }
  a.box('white', 0.62, 0.16, z1 - z0, X, r - 0.06, (z0 + z1) / 2); for (const [x, s] of [[x0, -1], [x1, 1]]) { a.text('MUSEUM OF HISTORY & INDUSTRY', 0.32, x + s * 0.01, H + 0.46, (z0 + z1) / 2, s * PI / 2, NAVY, { deep: 0.02, bold: 0.1, wide: 0.5 }); if (!lite) for (let i = 0; i < 9; i++) a.pane('office', 0.62, 0.24, x + s * 0.03, H + 0.12, z0 + 0.6 + i * 0.91, s * PI / 2); }
  // the officers' wardroom on the lake side, like a ship's bridge; the west door between two seals of the Navy's time; sails over the terrace
  a.mass('white', [[86.8, -428.5], [86.8, -429.65], [87.4, -430.3], [88.97, -430.3], [89.6, -429.65], [89.6, -428.5]], H, [{ h: 0.62, pane: 'pair', pw: 0.8, ph: 0.6 }], { bay: 0.7, parapet: 0.08, pc: W }); a.box('white', 0.3, 1.86, 2.3, 83.85, 0, -424.5).box(W, 0.36, 0.1, 2.4, 83.85, 1.86, -424.5); for (const z of [-424.95, -424.5, -424.05]) a.pane('door', 0.36, 0.95, 83.68, 0, z, -PI / 2); for (const z of [-425.4, -423.6]) a.disc(0xb9ab7c, 0.15, 83.69, 1.3, z, -PI / 2, 14);
  for (const z of [-429.6, -428.2, -420.4]) { const P = [[84.0, 1.25, z - 0.7], [84.0, 1.25, z + 0.7], [82.6, 0.85, z + 0.55], [82.6, 1.15, z - 0.55]]; a.both(0xf4f3ee, P[0], P[1], P[2], P[3]); for (const i of [2, 3]) a.limb(METAL + 0xc9ccd0, [P[i][0], 0, P[i][2]], P[i], 0.025, 0.02, 4); }
  if (!lite) { a.plant(84.9, H + 0.02, -426.5, 0.5, 3, 0.2).plant(92.5, H + 0.02, -424, 0.4, 5, 0.2); for (const [x, k] of [[82.2, 'us'], [82.2, 'wa']]) a.flag(x, 0, k === 'us' ? -423.4 : -425.6, 2.6, k, -PI / 2); a.limb(METAL + 0xc9ccd0, [88.35, 3.3, -424], [88.35, 5.0, -424], 0.03, 0.015, 4); }
}

/** The outdoor co-operative's store (1996): dark ribbed steel over timber, and a rock of 65 ft to climb in a tower of glass and rust-red pipes. */
function rei(a, { lite }) {
  const RUST = METAL + 0xa65f3e, E = 198.55, N = -271.65, S = -253.75, W = 189.45, H = 3.0; a.mass('ribD', [[W, N], [E, N], [E, S], [W, S]], 0, [{ h: H }], { min: 99, bay: 9, foot: [CONC, 0.16], roof: 'white', parapet: 0.12, pc: 0x3b4045 });
  // the freeway side: six bays, three tall windows high up in each, doors and steel awnings below, two gaps with their bracing
  a.at(E, 0, (N + S) / 2, PI / 2, () => { const L = S - N; for (let i = 0; i < 6; i++) { const u = -L / 2 + 2.6 + i * 2.6 + (i > 2 ? 1.0 : 0); for (const q of [-0.8, 0, 0.8]) a.pane('factory', 0.72, 0.8, u + q, 1.86, 0.03); if (i === 1) continue; for (const q of [-0.8, 0, 0.8]) { a.pane('shop', 0.68, 0.66, u + q, 0.06, 0.03).pane('factory', 0.62, 0.26, u + q, 0.96, 0.03); } a.box(METAL + 0xd4d7d8, 2.3, 0.04, 0.5, u, 0.84, 0.26); } for (const u of [-L / 2 + 9.0, L / 2 - 0.55]) { a.box('cwC', 0.8, H - 0.1, 0.05, u, 0, 0.01); a.bar(IRON, [u - 0.4, 0.1, 0.05], [u + 0.4, 1.5, 0.05], 0.05).bar(IRON, [u + 0.4, 0.1, 0.05], [u - 0.4, 1.5, 0.05], 0.05).bar(IRON, [u - 0.4, 1.5, 0.05], [u + 0.4, 2.9, 0.05], 0.05).bar(IRON, [u + 0.4, 1.5, 0.05], [u - 0.4, 2.9, 0.05], 0.05); } a.text('REI', 0.62, -L / 2 + 5.2, 0.95, 0.03, 0, 0xc4633c, { deep: 0.06, bold: 0.13, wide: 0.7 }); });
  for (const [x, n, s] of [[194, N, PI], [194, S, 0]]) a.front({ x: x - (s ? 0 : 0.9), y: 0, z: n, ry: s, w: s ? 8.6 : 5.6, bays: s ? 5 : 3, floors: [{ h: 1.1, pane: 'factory', pw: 0.7, ph: 0.7 }, { h: 0.7 }, { h: 1.0, pane: 'factory', pw: 0.7, ph: 0.76 }], pier: [IRON, 0.1, 0.05] });
  // the west wing over its parking, the court's side of timber and glass
  a.mass('ribD', [[183.65, N], [W, N], [W, -264.4], [183.65, -264.4]], 0, [{ h: 1.0, pane: 'louver', pw: 0.78, ph: 0.66, foot: 0.2 }, { h: 1.2, pane: 'factory', pw: 0.7, ph: 0.66 }], { bay: 1.5, h: 2.35, foot: ['conc', 0.2], roof: 'white', parapet: 0.1, pc: 0x3b4045 }); a.front({ x: W, y: 0, z: -259.1, ry: -PI / 2, w: 10.4, bays: 7, floors: [{ h: 1.35, pane: 'tall', pw: 0.86, ph: 0.9, foot: 0.03 }, { h: 0.2 }, { h: 1.2, pane: 'factory', pw: 0.86, ph: 0.86 }], pier: [0x9a6a42, 0.14, 0.1] });
  a.box('seam', 1.5, 0.06, 10.4, W - 0.75, 1.42, -259.1, 0, 0x5b6166); for (let i = 0; i < 6; i++) a.limb(0x9a6a42, [W - 1.4, 0, -263.8 + i * 1.88], [W - 1.4, 1.42, -263.8 + i * 1.88], 0.07, 0.06, 6); a.at(188.0, 0, -259.0, -0.58, () => { for (const [x, z] of [[-0.9, -0.8], [0.9, -0.8], [0.9, 0.8], [-0.9, 0.8]]) a.limb(0x9a6a42, [x, 0, z], [x, 1.0, z], 0.07, 0.06, 6); a.gable('shake', 2.2, 2.0, 0.6, 0, 1.0, 0, 0, 0.2, 'cedar'); });
  a.plant(195.4, H + 0.02, -266, 2, 2, 0.5).plant(195.4, H + 0.02, -259.6, 2, 2, 0.5).plant(186.6, 2.38, -270.4, 1.6, 1.4, 0.4);
  // the tower
  a.at(196.62, 0, -253.55, -0.549, () => {
    const k = 1.4, T = 4.9, rock = [0x8f7d68, 0x85735f, 0x9a8872]; for (const [y, r, x, z, h] of [[0, 0.78, 0, 0, 0.9], [0.8, 0.7, 0.1, -0.08, 0.9], [1.5, 0.62, -0.06, 0.06, 0.9], [2.2, 0.5, 0.08, 0.1, 0.85], [2.9, 0.38, 0, -0.04, 0.8], [3.5, 0.24, 0.05, 0, 0.7]]) a.lathe(rock[Math.round(y * 3) % 3], [[r * 0.94, y], [r * 1.06, y + h * 0.35], [r * 0.9, y + h * 0.7], [r * 0.55, y + h]], 7, x, 0, z, y, y + 6.2832);
    a.clear(() => { for (let i = 0; i < 4; i++) a.at(0, 0, 0, i * PI / 2, () => a.quad(0xffffff, [-k, 0.1, k], [k, 0.1, k], [k, T, k], [-k, T, k])); }); if (lite) for (const i of [1, 2]) a.at(0, 0, 0, i * PI / 2, () => a.wall('cwC', 2 * k, T, 0, 0, -k + 0.02));
    for (let i = 0; i < 4; i++) a.at(0, 0, 0, i * PI / 2, () => { const z = k + 0.06; a.limb(RUST, [-k - 0.06, 0, z], [-k - 0.06, T + 0.25, z], 0.075, 0.075, 6); a.limb(RUST, [0, 0, z], [0, T, z], 0.05, 0.05, 5); for (let j = 1; j < 6; j++) { const y = j * T / 5; a.limb(RUST, [-k - 0.2, y, z], [k + 0.2, y, z], 0.045, 0.045, 5); if (lite) continue; const y0 = y - T / 5; a.limb(RUST, [-k, y0, z], [0, y, z], 0.03, 0.03, 4).limb(RUST, [0, y0, z], [k, y, z], 0.03, 0.03, 4).limb(RUST, [0, y0, z], [-k, y, z], 0.03, 0.03, 4).limb(RUST, [k, y0, z], [0, y, z], 0.03, 0.03, 4); for (const y1 of [y - 0.33, y - 0.66]) a.box(METAL + 0x5d7a74, 2 * k, 0.025, 0.03, 0, y1, k); } if (!lite) for (let j = -4; j < 5; j++) a.box(METAL + 0x5d7a74, 0.025, T, 0.03, j * 0.3, 0, k); });
    a.box('white', 2.9, 0.12, 2.9, 0, T, 0, 0, 0xe4e4e0).box('ribG', 0.9, 0.3, 0.9, 0, T + 0.12, 0, 0, 0xb9bdbd);
  });
}

// ---- Denny Substation (2018): a yard of transformers behind walls of steel panels that lean and fold, a public walk climbing round them ----
const YARD = { nw: [155.4, -244.1], ne: [170.9, -245.7], se: [171.8, -227.1], sw: [148.8, -226.4] };
/** A stretch of the wall from p to q as seen from outside, left to right: h0, h1 its height at each end; folded out at a crease and back in over it. */
function lean(p, q, h0, h1, glass) {
  return (a, { lite }) => {
    const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), out = [-dz / L, dx / L], P = (t, k, d) => { const h = lerp(h0, h1, t) * k; return [lerp(p[0], q[0], t) + out[0] * d, h, lerp(p[1], q[1], t) + out[1] * d]; }, n = lite ? 3 : Math.round(L / 1.5);
    for (let i = 0; i < n; i++) { const [u, v] = [i / n, (i + 1) / n], c = (t) => 0.36 + 0.14 * Math.sin(t * 7), S = i % 3 === 1 ? 'clapN' : 'ribG'; a.quad(glass && i > n * 0.3 && i < n * 0.8 ? 'cwG' : S, P(u, 0, -0.1), P(v, 0, -0.1), P(v, c(v), 0.28), P(u, c(u), 0.28)); a.quad('clapN', P(u, c(u), 0.28), P(v, c(v), 0.28), P(v, 1, -0.55), P(u, 1, -0.55)); a.quad(0x8b9092, P(v, 1, -0.55), P(v, 0, -0.75), P(u, 0, -0.75), P(u, 1, -0.55)); if (!lite) a.bar(METAL + 0xc4c8ca, P(u, 1.005, -0.55), P(u, c(u) + 0.005, 0.285), 0.03).bar(METAL + 0xc4c8ca, P(u, c(u) + 0.005, 0.285), P(v, c(v) + 0.005, 0.285), 0.04); }
    for (const t of [0, 1]) a.both(0x9a9fa1, P(t, 0, -0.75), P(t, 0, -0.1), P(t, 0.4, 0.28), P(t, 1, -0.55));
  };
}
// (the walls carry names of their own: whatever is called a substation goes up in a blast of its own when it falls, src/city.js _setPieces; once is enough)
const wallRow = (id, p, q, h0, h1, glass) => { const w = Math.hypot(q[0] - p[0], q[1] - p[1]), r = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), n = [Math.sin(r), Math.cos(r)]; return there(id, null, [(p[0] + q[0]) / 2 - n[0] * 0.23, (p[1] + q[1]) / 2 - n[1] * 0.23, r, w, 1.04], Math.max(h0, h1), lean(p, q, h0, h1, glass), { minor: true, map: false, hp: 60, tint: 0x9a9fa1, metal: true }); };
function ramp(a, { lite }) {
  // the walk: up the west side on a wedge of concrete, glass along its edge
  const A = [147.3, -227.0], B = [154.0, -245.0], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), o = [dz / L * 0.62, -dx / L * 0.62], P = (t, s, y) => [lerp(A[0], B[0], t) + o[0] * s, y, lerp(A[1], B[1], t) + o[1] * s]; const Y = (t) => 0.1 + 1.15 * t;
  a.quad('conc', P(1, -1, Y(1)), P(0, -1, Y(0)), P(0, 1, Y(0)), P(1, 1, Y(1))); a.quad('conc', P(1, 1, 0), P(0, 1, 0), P(0, 1, Y(0)), P(1, 1, Y(1))).quad('conc', P(0, -1, 0), P(1, -1, 0), P(1, -1, Y(1)), P(0, -1, Y(0))); a.both('conc', P(1, -1, 0), P(1, 1, 0), P(1, 1, Y(1)), P(1, -1, Y(1))); if (lite) return;
  for (const s of [-0.94, 0.94]) for (let i = 0; i < 12; i++) { const t = i / 12, q = (i + 1) / 12; a.clear(() => a.both(0xffffff, P(t, s, Y(t)), P(q, s, Y(q)), P(q, s, Y(q) + 0.24), P(t, s, Y(t) + 0.24))); a.limb(IRON, P(t, s, Y(t)), P(t, s, Y(t) + 0.26), 0.012, 0.012, 3); a.limb(METAL + 0xc4c8ca, P(t, s, Y(t) + 0.25), P(q, s, Y(q) + 0.25), 0.014, 0.014, 3); }
}
/** A transformer: its tank, radiators, the expansion barrel, three bushings of brown porcelain with rings. */
function transformer(a, x, z, lite) {
  a.box('conc', 1.7, 0.1, 1.3, x, 0, z).box(0x8f9a94, 1.0, 0.62, 0.6, x, 0.1, z, 0, 0x848e88); a.at(x - 0.1, 0.9, z - 0.34, 0, () => a.limb(0x8f9a94, [-0.34, 0, 0], [0.34, 0, 0], 0.11, 0.11, 8)); for (const s of [-1, 1]) for (let i = 0; i < (lite ? 2 : 6); i++) a.box(0x7d8882, 0.05, 0.5, 0.24, x - 0.4 + i * (lite ? 0.8 : 0.16), 0.16, z + s * 0.42);
  for (const q of [-0.3, 0, 0.3]) { a.limb(0x6a3f2c, [x + q, 0.72, z + 0.1], [x + q, 1.2, z + 0.1], 0.045, 0.03, 6); if (!lite) for (let k = 0; k < 4; k++) a.cyl(0x7d4a34, 0.07, 0.07, 0.025, 8, x + q, 0.8 + k * 0.1, z + 0.1); a.ball(METAL + 0xc4c8ca, 0.035, x + q, 1.22, z + 0.1, 5); }
}
function yard(a, { lite }) {
  // green-roofed halls for the switchgear, the control house, four transformers under their gantries
  for (const [x, z, w, d, h] of [[156.6, -233.4, 2.5, 8.2, 1.1], [166.2, -236.4, 6.1, 2.7, 1.3], [158.3, -242.4, 3.9, 2.2, 1.1]]) { a.prism('ribG', rect(w, d, x, z), 0, h, null); a.front({ x, y: 0, z: z + d / 2, w: w - 0.4, bays: Math.max(1, Math.round(w / 1.3)), floors: [{ h, pane: 'roll', pw: 0.62, ph: 0.8, foot: 0.02 }] }); a.gable(METAL + 0x5b7a66, w > d ? d : w, w > d ? w : d, 0.36, x, h, z, w > d ? PI / 2 : 0, 0.14, 'ribG'); }
  a.mass('white', [[153.1, -232.2], [154.1, -231.8], [154.0, -227.4], [150.7, -227.6]], 0, [{ h: 0.7, pane: 'office', pw: 0.7 }, { h: 0.7, pane: 'office', pw: 0.7 }], { bay: 1.4, parapet: 0.1, roof: 'white' }); for (const z of [-240.0, -236.0, -233.6, -231.2]) transformer(a, 159.9, z, lite); a.box(0xb0604a, 1.2, 0.4, 0.8, 159.9, 0, -229.8);
  const G = METAL + 0xa9afb1; for (const x of [161.6, 163.6]) for (const z of [-233.4, -229.4]) { a.limb(G, [x - 0.14, 0, z], [x, 1.9, z], 0.05, 0.04, 4).limb(G, [x + 0.14, 0, z], [x, 1.9, z], 0.05, 0.04, 4); } for (const z of [-233.4, -229.4]) { a.bar(G, [161.4, 1.85, z], [163.8, 1.85, z], 0.12); for (const x of [161.9, 162.6, 163.3]) { a.limb(0x7d4a34, [x, 1.8, z], [x, 1.5, z], 0.04, 0.04, 6); if (z < -230 && !lite) for (let i = 0; i < 6; i++) a.limb(METAL + 0x8d9294, [x, 1.5 - Math.sin(i / 6 * PI) * 0.16, z + i * 0.667], [x, 1.5 - Math.sin((i + 1) / 6 * PI) * 0.16, z + (i + 1) * 0.667], 0.012, 0.012, 3); } }
  if (!lite) for (let i = 0; i < 18; i++) a.box([0xc99a3a, 0xb88a34, 0xa9a69c][i % 3], 0.36, 0.2 + (i % 3) * 0.1, 0.3, 164.8 + (i % 6) * 0.72, 0, -234.0 + Math.floor(i / 6) * 0.6); a.box(0xb9b4a6, 2.0, 2.2, 1.8, 164.0, 0, -229.7, 0, 0x9a9890);
}
/** Transforest: 110 ft of pale steel, half pylon, half tree. */
function transforest(a, { lite }) {
  const S = METAL + 0xb9ccd2, n = lite ? 5 : 11, H = 6.7, r = (y) => 0.72 - 0.42 * Math.min(1, y / 2.4) + (y > 4.6 ? (y - 4.6) * 0.16 : 0), at = (k, y) => [Math.cos(k * PI / 2 + 0.7) * r(y), y, Math.sin(k * PI / 2 + 0.7) * r(y)];
  for (let i = 0; i < n; i++) { const [u, v] = [H * i / n, H * (i + 1) / n]; for (let k = 0; k < 4; k++) { a.limb(S, at(k, u), at(k, v), 0.045, 0.045, 4); a.limb(S, at(k, u), at(k + 1, v), 0.022, 0.022, 3).limb(S, at(k + 1, u), at(k, v), 0.022, 0.022, 3).limb(S, at(k, v), at(k + 1, v), 0.022, 0.022, 3); } }
  for (let i = 0; i < (lite ? 6 : 20); i++) { const t = i * 2.4, y = 4.2 + (i % 5) * 0.5, l = 0.7 + (i % 3) * 0.24, q = [Math.cos(t) * (r(y) + l), y + l * 0.7, Math.sin(t) * (r(y) + l)]; a.limb(S, [Math.cos(t) * r(y) * 0.8, y, Math.sin(t) * r(y) * 0.8], q, 0.03, 0.012, 3); if (!lite) for (const s of [-0.5, 0.5]) a.limb(S, q, [q[0] + Math.cos(t + s) * 0.3, q[1] + 0.22, q[2] + Math.sin(t + s) * 0.3], 0.012, 0.006, 3); }
}

// ---- the small churches ----
const ONION = [[0.62, 0], [0.92, 0.22], [1.0, 0.5], [0.88, 0.82], [0.56, 1.14], [0.24, 1.42], [0.05, 1.8]];
/** Saint Spiridon's Orthodox Cathedral (1941): brick, ivory drums, blue onion domes. */
function spiridon(a, { lite }) {
  const DOME = SHINY + 0x24406e, IV = 0xe9dfc2, [X, Z] = [186, -303.25], onion = (x, y, z, r, h) => { a.cyl(IV, r * 0.66, r * 0.66, h, 10, x, y, z, true); a.lathe(IV, [[r * 0.8, h - 0.05], [r * 0.8, h]], 10, x, y, z); if (!lite && r > 0.3) for (let i = 0; i < 8; i++) a.at(x, y, z, i * PI / 4, () => a.arch('sashDk', 0.14, h * 0.62, 0, h * 0.16, r * 0.64 + 0.02, 0, 5)); a.lathe(DOME, ONION.map(([q, v]) => [q * r, h + v * r]), lite ? 8 : 14, x, y, z); a.ball(GOLD, r * 0.12, x, y + h + r * 1.82, z, 5); crux(a, x, y + h + r * 1.86, z, r * 0.8, PI / 2); };
  a.prism('brick', rect(4.2, 1.9, X, Z), 0, 1.35, null).band(IV, rect(4.2, 1.9, X, Z), 1.27, 0.1, 0.07); a.at(X, 1.35, Z, PI / 2, () => a.gable('seam', 1.9, 4.2, 0.5, 0, 0, 0, 0, 0.1, 'brick')); for (const s of [-1, 1]) for (const x of [-1.5, -0.7, 1.7]) a.at(X + x, 0, Z + s * 0.95, s > 0 ? 0 : PI, () => { a.arch('glassRed', 0.3, 0.74, 0, 0.36, 0.02, 0, 7); a.hood(IV, 0.3, 0.74, 0, 0.36, 0, 0, 0.05, 0.04, 7); });
  a.mass('brick', rect(1.9, 2.4, X + 0.6, Z), 0, [{ h: 1.9, pane: 'glassRed', arch: 1, pw: 0.3, ph: 0.6, foot: 0.24, hood: IV }], { bay: 1.0, parapet: 0, cornice: [IV, 0.1, 0.08], roof: 'seam' }); onion(X + 0.6, 1.9, Z, 0.52, 0.62); for (const s of [-1, 1]) for (const q of [-1, 1]) onion(X + 0.6 + s * 0.68, 1.9, Z + q * 0.86, 0.24, 0.34);
  a.cyl('brick', 0.62, 0.62, 1.2, 10, X + 2.0, 0, Z); a.lathe('seam', [[0.68, 1.2], [0.05, 1.5]], 10, X + 2.0, 0, Z); onion(X + 1.95, 1.42, Z, 0.18, 0.16); onion(X - 1.45, 1.72, Z, 0.3, 0.42); a.box('brick', 0.6, 1.0, 0.9, X - 2.2, 0, Z).gable('seam', 0.9, 0.6, 0.3, X - 2.2, 1.0, Z, PI / 2, 0.08, 'brick').pane('wood', 0.5, 0.74, X - 2.51, 0.1, Z, -PI / 2); a.at(0, 0, 0, 0, () => a.steps(CONC, 0.8, 0.12, 0.3, 2, X - 2.5, Z, -PI / 2));
}
/** Immanuel Lutheran (1912): white shingles, a corner tower with its rose windows and a spire. */
function immanuel(a, { lite }) {
  const [x0, x1, z0, z1] = [153.4, 159.2, -271.7, -268.0], zc = (z0 + z1) / 2, T = 0xf2f0e6; a.prism('clapW', rect(x1 - x0, z1 - z0, (x0 + x1) / 2, zc), 0.4, 1.0, null).prism(CONC, rect(x1 - x0, z1 - z0, (x0 + x1) / 2, zc), 0, 0.4, null);
  for (const s of [-1, 1]) { const z = zc + s * 1.85, i0 = zc + s * 1.05; const q = [[x0, 1.36, z + s * 0.12], [x1, 1.36, z + s * 0.12], [x1, 1.72, i0], [x0, 1.72, i0]]; a.quad('seam', ...(s > 0 ? q : [q[1], q[0], q[3], q[2]])); a.at((x0 + x1) / 2, 0, z, s > 0 ? 0 : PI, () => { for (let i = 0; i < 5; i++) { const u = -2.2 + i * 1.1; a.arch('tall', 0.56, 0.86, u, 0.46, 0.02, 0, 8); a.hood(T, 0.56, 0.86, u, 0.46, 0, 0, 0.06, 0.04, 8); if (!lite) a.disc(0x8fb0aa, 0.1, u, 1.16, 0.04, 0, 8); } }); }
  a.prism('clapW', rect(x1 - x0, 2.1, (x0 + x1) / 2, zc), 1.7, 0.42, null); a.at((x0 + x1) / 2, 2.12, zc, PI / 2, () => a.gable('seam', 2.1, x1 - x0, 0.72, 0, 0, 0, 0, 0.14, 'clapW')); if (!lite) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) a.arch('pair', 0.5, 0.26, x0 + 1 + i * 1.25, 1.78, zc + s * 1.07, s > 0 ? 0 : PI, 7);
  a.at(x1, 0, zc + 0.5, PI / 2, () => { a.arch('glassRed', 1.1, 1.2, 0, 0.9, 0.04, 0, 10); a.hood(T, 1.1, 1.2, 0, 0.9, 0, 0, 0.08, 0.05, 10); });
  const [tx, tz] = [159.55, -270.9], P = (w) => rect(w, w, tx, tz); a.prism(CONC, P(1.72), 0, 0.5, null).prism('clapW', P(1.62), 0.5, 2.7, null).band(T, P(1.62), 1.0, 0.06, 0.05).band(T, P(1.62), 3.12, 0.12, 0.09); for (let k = 0; k < 4; k++) a.at(tx, 0, tz, k * PI / 2, () => { a.pane('pair', 0.7, 0.42, 0, 1.2, 0.82).disc(T, 0.42, 0, 2.32, 0.815, 0, 18).disc(0x8b9a92, 0.36, 0, 2.32, 0.825, 0, 18); for (let i = 0; i < 8; i++) { const t = i * PI / 4; a.disc(i % 2 ? 0x77887f : 0x9c8f6a, 0.085, Math.sin(t) * 0.23, 2.32 + Math.cos(t) * 0.23, 0.832, 0, 8); } a.disc(0x9c8f6a, 0.09, 0, 2.32, 0.833, 0, 8).pane('louver', 0.76, 0.24, 0, 3.32, 0.62); a.box('clapW', 0.34, 0.24, 0.14, 0, 3.66 + 0.24, 0.46).pane('louver', 0.2, 0.2, 0, 3.92, 0.54); });
  a.cap('seam', P(1.7), 3.24).prism('clapW', P(1.22), 3.24, 0.46, null).band(T, P(1.22), 3.62, 0.1, 0.1); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) a.box(T, 0.14, 0.2, 0.14, tx + u * 0.56, 3.72, tz + v * 0.56); a.lathe('ribG', [[0.62, 3.72], [0.02, 5.75]], 8, tx, 0, tz, PI / 8, PI / 8 + 6.2832); crux(a, tx, 5.7, tz, 0.44, PI / 2); a.pane('door', 0.62, 0.8, tx + 0.87, 0.24, tz, PI / 2).steps(CONC, 0.9, 0.24, 0.4, 3, tx + 0.86, tz, PI / 2);
}
/** Saint Paul's, Queen Anne (1963): a tent of folded shingles down to the ground, glass in its gables. */
function saintPaul(a, { lite }) {
  const [x, z] = [-201.7, -370.9], w = 2.1, h = 4.1, n = 6, L = 6.6, G = 0x4f5a48;
  for (let i = 0; i < n; i++) { const u = z - L / 2 + L / n * i, v = u + L / n, m = (u + v) / 2; for (const s of [-1, 1]) { const foot = (q, d) => [x + s * (w + d), 0, q], head = (q, d) => [x + s * 0.02, h + d, q], A = [foot(u, 0), foot(m, 0.24), foot(v, 0)], B = [head(u, -0.16), head(m, 0.12), head(v, -0.16)]; for (const k of [0, 1]) { const q = [A[k], A[k + 1], B[k + 1], B[k]]; a.quad('shake', ...(s > 0 ? [q[1], q[0], q[3], q[2]] : q)).quad(0x5c4a38, ...(s > 0 ? q : [q[1], q[0], q[3], q[2]])); } } }
  for (const s of [-1, 1]) { const Z = z + s * (L / 2 - 0.5), f = (u, y) => [x + u, y, Z]; for (const [y0, y1] of [[0, 1.2], [1.2, 2.4], [2.4, 3.5]]) { const k = (y) => w * (1 - y / h) - 0.06, q = [f(-k(y0), y0), f(k(y0), y0), f(k(y1), y1), f(-k(y1), y1)]; a.both(y0 ? 'cwC' : 'cedar', ...q); } a.pane('wood', 0.7, 0.86, x, 0, Z + s * 0.03, s > 0 ? 0 : PI); for (const u of [-0.7, 0, 0.7]) a.bar(G, [x + u, 1.2, Z + s * 0.03], [x + u, h * (1 - Math.abs(u) / w) - 0.2, Z + s * 0.03], 0.06); a.bar(G, [x - 1.44, 1.2, Z + s * 0.03], [x + 1.44, 1.2, Z + s * 0.03], 0.06, 0.12); }
  a.mass('cedar', rect(1.6, 3.2, x + 1.5, z + 1.8), 0, [{ h: 0.7, pane: 'office', pw: 0.6 }], { bay: 1.1, parapet: 0.06, roof: 'gravel' }); if (!lite) a.box(0x5a4632, 0.1, 2.0, 0.1, x - 1.6, 0, z - 3.35).box(0x5a4632, 0.7, 0.1, 0.1, x - 1.6, 1.4, z - 3.35);
}

// ---- the globe of the Post-Intelligencer (1948), 30 ft across, on the roof of its last house by the shore ----
const LAND = ['........####............', '#.######.##..###########', '...#####....##########..', '....###....##########...', '.....##....######.###...', '......###..#####.#.##...', '.......###...##....####.', '.......##....###...###..', '.......#.....#.....##..#', '.......#................', '........................', '########################'];
function globeHouse(a, { lite }) {
  const P = [[-3.1, -7.9], [3.1, -7.9], [3.1, 5.4], [1.6, 7.9], [-3.1, 7.9]]; a.mass('white', P, 0, Array(4).fill({ h: 0.8, pane: 'office', pw: 0.92, ph: 0.56, foot: 0.24 }), { bay: 1.25, h: 3.3, pier: [0xdedcd4, 0.08, 0.05, 0], roof: 'gravel', parapet: 0.2, foot: ['gran', 0.2] }); a.prism('white', rect(2.6, 2.5, 0.3, 0.6), 3.3, 0.6).band(WHITE, rect(2.6, 2.5, 0.3, 0.6), 3.82, 0.1, 0.06); a.plant(-0.4, 3.32, -4.4, 2.2, 1.6, 0.4).plant(0.6, 3.32, 4.6, 1.8, 1.4, 0.4); a.pane('door', 1.0, 0.8, 0, 0, 7.93).box(IRON, 1.6, 0.08, 0.6, 0, 0.9, 8.2);
  const [x, y, z, r] = [0.3, 5.12, 0.6, 0.92], SEA = SHINY + 0x2f8a92, EARTH = SHINY + 0x5fb27a, n = 24, m = 12, V = (i, j) => { const t = i / n * 6.28318, b = PI / 2 - j / m * PI; return [x + Math.sin(t) * Math.cos(b) * r, y + Math.sin(b) * r, z + Math.cos(t) * Math.cos(b) * r]; };
  a.lathe(METAL + 0x7a8a88, [[0.62, 3.9], [0.34, 4.05], [0.3, 4.3]], 12, x, 0, z); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) a.quad(LAND[j][i] === '#' ? EARTH : SEA, V(i, j + 1), V(i + 1, j + 1), V(i + 1, j), V(i, j)); if (!lite) for (let k = 0; k < 6; k++) { const t = k * PI / 6; for (let i = 0; i < 24; i++) { const g = (q) => [x + Math.sin(t) * Math.cos(q) * r * 1.012, y + Math.sin(q) * r * 1.012, z + Math.cos(t) * Math.cos(q) * r * 1.012]; a.limb(GLOW + 0x9fe0e6, g(i / 24 * 6.2832), g((i + 1) / 24 * 6.2832), 0.008, 0.008, 3); } }
  // the belt round its middle with the two letters it is called by, the eagle over it
  a.lathe(IRON, [[r + 0.1, -0.05], [r + 0.13, 0], [r + 0.1, 0.05]], 28, x, y - 0.3, z); a.lathe(IRON, [[r + 0.1, -0.03], [r + 0.13, 0], [r + 0.1, 0.03]], 28, x, y + 0.24, z); [..."IT'S IN THE P-I  "].forEach((c, k) => { if (c !== ' ') a.at(x, 0, z, k * PI / 8.5 - 0.4, () => a.text(c, 0.42, 0, y - 0.22, r + 0.1, 0, GLOW + 0xe8483a, { deep: 0.05, bold: 0.14, wide: 0.7 })); });
  // the eagle, its wings thrown up and nearly closed over its back
  const E = SHINY + 0xb98a34, D = SHINY + 0x94692a, Y = y + r; a.cyl(E, 0.08, 0.14, 0.14, 8, x, Y - 0.02, z); a.ball(E, 0.14, x, Y + 0.42, z, 8, 0.9, 1.9, 0.8).ball(E, 0.075, x, Y + 0.74, z + 0.07, 7).limb(SHINY + 0xe0b84a, [x, Y + 0.73, z + 0.12], [x, Y + 0.7, z + 0.2], 0.025, 0.006, 4);
  for (const s of [-1, 1]) { const w = (u, v, q) => [x + s * u, Y + v, z + q]; [[0.06, 0.24, 0.05, 0.3, 1.42], [0.1, 0.3, 0.0, 0.36, 1.26], [0.12, 0.34, -0.05, 0.4, 1.06], [0.12, 0.34, -0.1, 0.4, 0.84]].forEach(([u0, u1, q, t0, h], i) => a.both(i % 2 ? D : E, w(0.05, 0.34, q), w(u1 * 0.8, 0.44 - i * 0.03, q - 0.02), w(u1, h - 0.16, q - 0.06), w(u0 + 0.06, h, q - 0.05))); a.limb(E, w(0.05, 0.22, 0), w(0.05, 0.08, 0.03), 0.03, 0.02, 4); } a.both(E, [x - 0.1, Y + 0.08, z - 0.12], [x + 0.1, Y + 0.08, z - 0.12], [x + 0.05, Y + 0.32, z - 0.05], [x - 0.05, Y + 0.32, z - 0.05]);
}

/** Fire Station 2 (1921): two storeys of brick, five red doors for the engines on Fourth Avenue. */
function station2(a, { lite }) {
  const T = 0xddd3bb, R = rect(10.6, 6.3); a.mass('brick', R, 0, [{ h: 1.25 }, { h: 0.95, pane: 'sash', n: 3, pw: 0.74, ph: 0.58, foot: 0.2, sill: T, hood: T }], { bay: 1.95, h: 2.35, foot: ['gran', 0.16], pier: [0x7a3b2b, 0.22, 0.06, 0], cornice: [T, 0.18, 0.18], parapet: 0.32 });
  for (let i = 0; i < 5; i++) { const u = -3.9 + i * 1.95; a.box(T, 1.5, 1.14, 0.06, u, 0, 3.15); a.pane('red', 1.28, 1.02, u, 0, 3.19); } for (const [x, ry, w] of [[5.32, PI / 2, 3], [-5.32, -PI / 2, 3]]) for (let i = 0; i < w; i++) a.pane('greenSash', 0.8, 0.66, x, 0.3, -1.9 + i * 1.9, ry); a.box(T, 9.8, 0.24, 0.05, 0, 1.2, 3.17); a.text('SEATTLE FIRE DEPARTMENT', 0.17, 0, 1.235, 3.19, 0, 0x3a2a20, { deep: 0.02, wide: 0.6, gap: 0.4 }); a.box(T, 1.2, 0.4, 0.12, 0, 2.5, 3.1).text('2', 0.3, 0, 2.54, 3.16, 0, 0x3a2a20, { deep: 0.02 }); a.box('brick', 1.3, 1.6, 1.3, -4.2, 2.35, -2.2, 0, 0x8a8880); a.flag(4.4, 2.6, 2.7, 1.6, 'us', 0.4); if (!lite) a.plant(1.5, 2.37, -1, 1.8, 1.4, 0.4);
}

// ---- the Gates Foundation (2011): two bent houses of glass and stone round a court of water, a garage under a meadow ----
const BEND = [[-70.45, -344.03], [-70.79, -347.89], [-69.8, -349.9], [-67.5, -351.3], [-64.98, -351.1], [-63.18, -349.96], [-48.29, -338.26], [-52.0, -334.19], [-61.57, -343.36], [-63.49, -343.8], [-64.45, -343.48], [-65.23, -342.84], [-65.88, -340.98], [-65.12, -334.68], [-65.4, -331.0], [-68.64, -330.58], [-69.37, -332.75]];
const BEND2 = [[-49.1, -320.57], [-45.4, -326.6], [-43.4, -327.8], [-40.75, -326.4], [-47.45, -315.53], [-50.23, -311.52], [-52.6, -310.4], [-55.62, -311.73], [-56.75, -313.75], [-56.83, -326.77], [-52.78, -326.77], [-52.75, -320.68], [-51.83, -319.47], [-50.31, -319.31]];
function bent(P, n) {
  return (a, { lite }) => {
    const H = n * 0.86 + 0.24, ST = 0xd2c6ac; a.prism('cwC', P, 0, H, null); a.prism('lime', grow(P, 0.03), 0, 0.3, null); for (let i = 1; i <= n; i++) a.band(i === n ? CONC : ST, P, i * 0.86, i === n ? 0.24 : 0.16, 0.1); a.rim(ST, P, H, 0.2, 0.2); a.cap('gravel', P, H + 0.01); const I = grow(P, -1.1); a.prism('ribG', I, H, 0.44, 0x9aa0a0); if (!lite) { const J = grow(P, -0.4); for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 4) continue; for (let k = 1; k < l / 0.9; k++) { const t = k * 0.9 / l; a.box(METAL + 0x8b7a5c, 0.05, H - 0.4, 0.12, lerp(p[0], q[0], t), 0.3, lerp(p[1], q[1], t), Math.atan2(q[1] - p[1], -(q[0] - p[0]))); } } void J; }
  };
}
function gatesNorth(a, o) {
  bent(BEND, 5)(a, o); a.mass('lime', rect(15.4, 4.0, -52.2, -347.9), 0, [{ h: 0.9, pane: 'office', pw: 0.86, ph: 0.6 }, { h: 0.8, pane: 'office', pw: 0.86, ph: 0.6 }], { bay: 1.3, parapet: 0.12, roof: 'sedum' }); a.mass('lime', rect(2.0, 10.6, -70.1, -338.5), 0, [{ h: 0.9, pane: 'office', pw: 0.86, ph: 0.6 }], { bay: 1.3, parapet: 0.12, roof: 'sedum' }); a.mass('white', rect(2.6, 6.2, -53.0, -337.0).map(([x, z]) => { const u = x + 53.0, v = z + 337.0, c = 0.79, s = 0.61; return [-53.0 + u * s + v * c, -337.0 - u * c + v * s]; }), 0, [{ h: 0.9, pane: 'shop', pw: 0.9, ph: 0.8, foot: 0.05 }], { bay: 1.4, parapet: 0.1, roof: 'sedum' });
}
function gatesSouth(a, o) {
  bent(BEND2, 5)(a, o); if (o.lite) return;
  // the net between its arms: rings of cord in sunset colours, hung from the roofs' edges
  const C = [-49.0, -327.9], A = [[-52.8, 4.4, -326.6], [-45.6, 4.4, -326.4], [-50.9, 4.4, -320.4], [-43.4, 4.4, -328.0], [-52.8, 4.4, -323.8]], ring = (r, y, k) => [C[0] + Math.sin(k) * r, y, C[1] + Math.cos(k) * r * 0.75], L = [[0.3, 1.9], [0.7, 2.4], [1.3, 3.0], [2.0, 3.5], [2.6, 3.8]], hue = [0xd8487a, 0xe8784a, 0xb05ac0, 0x5a7ad0, 0x7ab0e0]; for (let i = 0; i < L.length; i++) for (let k = 0; k < 14; k++) { const t0 = k / 14 * 6.2832, t1 = (k + 1) / 14 * 6.2832; a.limb(hue[i], ring(...L[i], t0), ring(...L[i], t1), 0.018, 0.018, 3); if (i) { a.limb(hue[i], ring(...L[i - 1], t0), ring(...L[i], t0 + 0.22), 0.012, 0.012, 3); a.limb(hue[i], ring(...L[i - 1], t0), ring(...L[i], t0 - 0.22), 0.012, 0.012, 3); } } for (const p of A) { const t = Math.atan2(p[0] - C[0], (p[2] - C[1]) / 0.75); for (const d of [-0.3, 0.3]) a.limb(0x8a7ab0, p, ring(2.6, 3.8, t + d), 0.014, 0.014, 3); }
}
function gatesGarage(a, { lite }) {
  const P = [[-72.6, -325.0], [-58.8, -325.0], [-58.8, -304.25], [-62.4, -304.25], [-70.0, -304.8], [-70.0, -309.8], [-72.6, -309.9]]; a.mass('lime', P, 0, [{ h: 1.0, pane: 'louver', pw: 0.86, ph: 0.62 }, { h: 0.7, pane: 'louver', pw: 0.86, ph: 0.5 }], { bay: 1.6, parapet: 0.12, roof: 'sedum', pier: [0xc6baa0, 0.12, 0.05, 0] }); for (const x of [-69.2, -65.7, -62.2]) a.box('gravel', 0.3, 0.06, 20, x, 1.7, -314.8, 0, 0xb0aca0); a.box('gravel', 13, 0.06, 0.3, -65.4, 1.7, -310.1, 0, 0xb0aca0);
  a.mass('cwC', rect(3.3, 9.3, -60.4, -329.4), 0, [{ h: 1.2 }], { min: 99, bay: 9, parapet: 0.1, roof: 'pave', pc: CONC }); a.box('cwD', 1.4, 0.16, 4.6, -60.3, 1.3, -327.6); a.lathe('cwC', [[1.0, 0], [1.25, 1.5]], 14, -70.7, 0, -307.6); a.cap('white', ringOf(1.25, 14, -70.7, -307.6), 1.5); if (!lite) a.box(IRON, 1.6, 0.06, 0.5, -70.7, 0.9, -306.2);
}

export const NORTH = [
  here('mohai', 'Museum of History & Industry', [83.6, -431, 93.2, -418.2], 4.1, mohai, { hp: 150, tint: 0xd8d5ca }),
  here('rei', 'REI Seattle', [183.6, -271.7, 198.65, -251.5], 5.2, rei, { hp: 180, tint: 0x4a5054, lots: ['b323'] }),
  here('denny_substation', 'Denny Substation', [149.9, -243.7, 169.4, -227.2], 2.0, yard, { minor: true, map: true, hp: 80, tint: 0x8f9a94, metal: true, site: [160.2, -236, 23, 19.5], lots: ['b2115', 'b2116', 'b2117', 'b2118', 'b2119', 'b1766'] }),
  wallRow('denny_wall_w', YARD.nw, YARD.sw, 1.5, 1.7), wallRow('denny_wall_s', YARD.sw, YARD.se, 1.7, 2.3, true), wallRow('denny_wall_e', YARD.se, YARD.ne, 2.3, 1.9), wallRow('denny_wall_n', YARD.ne, YARD.nw, 1.9, 1.5),
  there('denny_walk', null, [150.65, -236.0, 1.214, 19.2, 1.25], 1.5, ramp, { minor: true, map: false, hp: 40 }),
  { id: 'transforest', name: 'Transforest', x: 145.4, z: -228.9, w: 1.7, d: 1.7, h: 6.9, make: transforest, minor: true, soft: true, metal: true, fixed: true, hp: 40, tint: 0xb9ccd2 },
  here('st_spiridon', "St. Spiridon Orthodox Cathedral", [183.3, -304.6, 188.7, -301.9], 4.4, spiridon, { hp: 80, tint: 0x8a4a38, lots: ['b1844'] }),
  here('immanuel_lutheran', 'Immanuel Lutheran Church', [153.3, -271.9, 160.9, -267.8], 6.2, immanuel, { hp: 90, tint: 0xd8d5ca, lots: ['b944'] }),
  here('st_pauls_episcopal', "St. Paul's Episcopal Church", [-204.1, -374.4, -199.3, -367.4], 4.2, saintPaul, { hp: 70, tint: 0x66544a, lots: ['b624'] }),
  { id: 'pi_globe', name: 'Seattle Post-Intelligencer Globe', x: -254.98, z: -233.14, rot: 0.69, w: 6.4, d: 16.0, h: 7.3, make: globeHouse, hp: 160, tint: 0xc9c6bc, rooms: 'offices', heroes: ['seattle_housing_authority'], lots: ['fill_b103'] },
  { id: 'seattle_fire_station_2', name: 'Seattle Fire Station No. 2', x: -31.69, z: -169.52, rot: -0.718, w: 10.7, d: 6.5, h: 2.95, make: station2, hp: 90, tint: 0x8a4a38, rooms: 'halls', heroes: ['seattle_fire_station_no_2'] },
  here('gates_foundation', 'Gates Foundation campus', [-71.4, -351.5, -44.4, -330.5], 4.9, gatesNorth, { hp: 220, tint: 0xbdb298, rooms: 'offices', site: [-56.4, -327.8, 32, 47] }),
  here('gates_foundation_s', null, [-57.0, -328.2, -40.6, -310.3], 4.9, gatesSouth, { hp: 180, tint: 0xbdb298, rooms: 'offices', is: 'gates_foundation' }),
  here('gates_garage', null, [-72.7, -334.1, -58.6, -304.1], 1.9, gatesGarage, { hp: 90, tint: 0xbdb298, is: 'gates_foundation', minor: true }),
];

export function NORTH_GROUND(a, { lite }) {
  // the foundation's court: pale stone, the dark pool; the substation's gravel; the museum's terrace
  a.cap('pave', [[-64.4, -340.8], [-52.0, -333.8], [-46.4, -338.4], [-41.6, -338.2], [-40.8, -326.8], [-58.4, -326.8], [-58.4, -334.4], [-64.2, -334.4]], 0.03); a.quad(SHINY + 0x1d3a44, [-57.6, 0.05, -327.4], [-52.4, 0.05, -327.4], [-52.4, 0.05, -330.0], [-57.6, 0.05, -330.0]).quad(SHINY + 0x1d3a44, [-51.0, 0.05, -328.8], [-41.2, 0.05, -328.8], [-41.2, 0.05, -330.0], [-51.0, 0.05, -330.0]);
  a.cap('gravel', [[155.0, -243.4], [170.2, -244.9], [171.0, -227.8], [149.6, -227.2]], 0.03); a.quad('pave', [81.8, 0.03, -418.3], [84.0, 0.03, -418.3], [84.0, 0.03, -430.6], [81.8, 0.03, -430.6]); void lite;
}

/** What one knows across Lake Union, 1,8 km off, in the surround's one unlit mesh: Gas Works Park, the rusty towers of the gas plant on its
 *  point with Kite Hill beside them, and the Aurora Bridge over the way out of the lake. addBox(x, z, w, h, d, rot, tint, roof, y0). */
export function northShore({ addBox, lite, into: { pos, uv, col, idx } }) {
  const C = (h) => new Color(h), RUST = C(0x7a4a36), DARK = C(0x5a4038), GREEN = C(0x6f8f56), STEEL = C(0x7f9288), CONC = C(0xa8a69c), ROAD = C(0x6a6c6e);
  const drum = (x, z, r, h, c, y0 = 0, r1 = r) => { const n = 10, i0 = pos.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * TAU, l = 0.72 + 0.34 * Math.max(0, Math.sin(a) * 0.75 - Math.cos(a) * 0.66); for (const [q, y] of [[r, y0], [r1, y0 + h]]) { pos.push(x + Math.cos(a) * q, y, z + Math.sin(a) * q); uv.push(0.5, 0.03); col.push(c.r * l, c.g * l, c.b * l); } } for (let i = 0; i < n; i++) { const k = i0 + i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } const t = pos.length / 3; pos.push(x, y0 + h, z); uv.push(0.5, 0.03); col.push(c.r, c.g, c.b); for (let i = 0; i < n; i++) idx.push(t, i0 + i * 2 + 3, i0 + i * 2 + 1); };
  drum(92, -818, 15, 2.6, GREEN, 0, 4); // Kite Hill
  for (const [x, z, r, h] of [[112, -820, 1.5, 4.9], [115.4, -821, 1.5, 4.6], [118.6, -819, 1.2, 4.1], [121.4, -820.5, 1.2, 3.6], [113.6, -825, 0.9, 3.3], [117, -825.4, 0.9, 3.8], [124, -823, 1.7, 1.9]]) { drum(x, z, r, h, h > 4.4 ? DARK : RUST); drum(x, z, r * 0.55, 0.7, RUST, h, r * 0.3); }
  addBox(118, -833, 14, 1.5, 5, 0, C(0x9a5a48), DARK); if (!lite) for (const [x, w, y] of [[113.7, 3, 3.6], [117, 3, 3.0], [120, 2.6, 2.6]]) addBox(x, -820, w, 0.35, 0.35, 0, RUST, RUST, y);
  // the bridge of 1932: its deck 50 m up, the steel deeper toward its two great piers, thin legs under both ends
  const X = -73.7, y = 9.6; addBox(X, -849, 4.2, 0.7, 136, 0, STEEL, ROAD, y); for (const z of [-832, -886]) { addBox(X, z, 4.4, 2.4, 3.4, 0, CONC, CONC); for (const [o, h] of [[0, 7.2], [5, 4.4], [10, 2.6], [16, 1.4]]) for (const q of o ? [-1, 1] : [0]) addBox(X, z + q * o, 3.8, h, o ? 5.4 : 3, 0, STEEL, STEEL, y - h); }
  for (const z of [-784, -793, -802, -811, -905, -913]) addBox(X, z, 3.6, y, 0.8, 0, CONC, CONC);
}
