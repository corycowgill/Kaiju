// Seattle's old stone and brick, and what stood between: the Pioneer Building and its row on First Avenue, the Eagles Auditorium and the
// tower over it, the Times Square Building in its wedge, the Frye on First Hill, the ballpark's garage. Outlines: OpenStreetMap
// contributors, ODbL 1.0; heights and roofs off the aerial photograph of 2025. How the rows are read: seattleLandmarks.js.
import * as THREE from 'three';
import { METAL, GLOW, SHINY, rect, grow, ringOf } from './seattleKit.js';
import { here, there } from './seattleShore.js';
import { decks, cars, bridge } from './seattleDowntown.js';

const PI = Math.PI, WHITE = 0xe9e7e0, IRON = METAL + 0x33383b, STEEL = METAL + 0xb9bfc4, DARK = 0x23282b, CREAM = 0xe2d8c0, LAMP = GLOW + 0xffe9b0;
const lerp = (a, b, t) => a + (b - a) * t, mid = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
/** The wall from p to q as a place to put things on (seattleTown.js): side 1 faces to the right hand going from p to q. */
const face = (p, q, side = 1) => { const dx = q[0] - p[0], dz = q[1] - p[1], w = Math.hypot(dx, dz), n = [-dz / w * side, dx / w * side]; return { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, w, ry: Math.atan2(n[0], n[1]) }; };
const on = (a, f, fn, o = 0) => a.at(f.x + Math.sin(f.ry) * o, 0, f.z + Math.cos(f.ry) * o, f.ry, () => fn(f.w));

// ---- First Avenue at Pioneer Place: the Pioneer Building (1892) in red brick over rough sandstone, its bays of painted iron; the Howard
// Building, Lowman & Hanford's, and the Lowman Building (1906) with its gables and its slates ----
const W0 = [130.65, 138.7], SW = [134.6, 144.9], SE = [140.36, 141.46], NE = [136.38, 135.12], RED = 0x8a3a28, BLUE = 0x7e929d, ROUGH = 0xa99a7c;
/** A round bay of painted iron from y0 to y1 on a wall's edge: a window to each side and storey. */
function ironBay(a, x, z, ry, r, y0, floors, lite) {
  let y = y0; const n = lite ? 8 : 14; a.lathe(BLUE, [[r * 0.5, y0 - 0.26], [r * 1.02, y0]], n, x, y0 * 0, z);
  for (const [h, round] of floors) {
    a.cyl(BLUE, r, r, h, n, x, y, z, true); a.cyl(0x98a8b0, r * 1.1, r * 1.1, 0.07, n, x, y + h - 0.07, z); if (!lite) a.cyl(0x7d9099, r * 1.05, r * 1.05, 0.04, n, x, y + h * 0.17, z);
    for (const t of [-1, 0, 1]) { const b = ry + t * 1.0, u = x + Math.sin(b) * (r + 0.012), v = z + Math.cos(b) * (r + 0.012); if (round) a.arch('sash', r * 0.62, h * 0.62, u, y + h * 0.22, v, b, 6); else a.pane('sash', r * 0.66, h * 0.6, u, y + h * 0.22, v, b); }
    y += h;
  }
  a.cyl(0xa3b2b9, r * 1.16, r * 1.04, 0.16, n, x, y, z); a.dome(0xa3b2b9, r * 1.1, 0.16, x, y + 0.16, z, n, 2);
}
function pioneer(a, { lite }) {
  const P = [W0, SW, SE, NE], H = 5.35, S = [1.05, 0.86, 0.84, 0.82, 0.96, 0.82], T = { pane: 'sash', n: 3, pw: 0.76, ph: 0.68, foot: 0.12 };
  a.prism('gran', P, 0, 0.12, null); a.prism('sand', P, 0.12, S[0] - 0.12, null); a.prism('brick', P, S[0], H - S[0], null).cap('white', P, H).rim(BLUE, P, H - 0.02, 0.22, 0.2).band(BLUE, P, H - 0.26, 0.24, 0.07).band(0xa3b2b9, P, H + 0.1, 0.12, 0.12); let y = S[0]; for (const h of S.slice(1, 5)) { a.band(RED, P, y - 0.05, 0.1, 0.06); y += h; if (!lite) a.band(RED, P, y - 0.2, 0.05, 0.025); }
  const up = [{ h: S[1], ...T }, { h: S[2], ...T }, { h: S[3], ...T }, { h: S[4], pane: 'lattice', arch: 1, pw: 0.72, ph: 0.76, foot: 0.06, hood: RED, ht: 0.09 }, { h: S[5] - 0.2, pane: 'sash', n: 4, pw: 0.84, ph: 0.74, foot: 0.1 }], pier = [0x84402f, 0.17, 0.07, 0];
  const part = (p, q, t0, t1, bays, ground = 'shop') => on(a, face(mid(p, q, t0), mid(p, q, t1)), (w) => { a.front({ w, bays, y: S[0], floors: up, pier }); for (let i = 0; i < bays; i++) { const u = -w / 2 + (i + 0.5) * w / bays; if (ground === 'arch') { a.arch('shop', w / bays * 0.62, 0.8, u, 0.14, 0.025).hood(ROUGH, w / bays * 0.62, 0.8, u, 0.14, 0, 0, 0.12, 0.07); } else { a.pane('shop', w / bays * 0.8, 0.62, u, 0.16, 0.025); if (!lite) { a.quad(0x5a7488, [u - w / bays * 0.42, 0.74, 0.42], [u + w / bays * 0.42, 0.74, 0.42], [u + w / bays * 0.42, 0.98, 0.03], [u - w / bays * 0.42, 0.98, 0.03]).quad(0x44596a, [u + w / bays * 0.42, 0.74, 0.42], [u - w / bays * 0.42, 0.74, 0.42], [u - w / bays * 0.42, 0.98, 0.03], [u + w / bays * 0.42, 0.98, 0.03]); } } } });
  part(W0, SW, 0.02, 0.35, 2); part(W0, SW, 0.63, 0.92, 2); part(SW, SE, 0.1, 0.46, 2); part(SW, SE, 0.64, 0.99, 2, 'arch');
  // the middle of the west front: the arch with the name, four small arches, the bay between two pillars of rough stone, the name again
  on(a, face(mid(W0, SW, 0.36), mid(W0, SW, 0.62)), (W) => {
    a.box('sand', W, 1.92, 0.24, 0, 0, 0.0); a.arch(DARK, 0.86, 1.12, 0, 0.1, 0.125, 0, 10); a.pane('wood', 0.62, 0.62, 0, 0.1, 0.13); a.arch(LAMP, 0.6, 0.3, 0, 0.74, 0.13, 0, 8); a.hood(ROUGH, 0.86, 1.12, 0, 0.1, 0.1, 0, 0.2, 0.1, 12); for (const s of [-1, 1]) for (let i = 0; i < (lite ? 1 : 3); i++) a.cyl(0xc4b494, 0.045, 0.045, 0.55, 6, s * (0.49 + i * 0.075), 0.12, 0.25); a.steps('gran', 0.8, 0.1, 0.24, 2, 0, 0.2);
    if (!lite) { const N = 'PIONEER BUILDING'; for (let i = 0; i < N.length; i++) { const t = PI - 0.32 - (i + 0.5) / N.length * (PI - 0.64), r = 0.53; if (N[i] !== ' ') a.at(0, 0, 0, 0, () => a.text(N[i], 0.1, Math.cos(t) * r, 0.79 + Math.sin(t) * r - 0.05, 0.21, 0, 0x5a4c38, { deep: 0.012, thin: true })); } }
    for (let i = 0; i < 4; i++) a.arch('sashDk', 0.28, 0.44, -0.54 + i * 0.36, 1.42, 0.13, 0, 6).hood(ROUGH, 0.28, 0.44, -0.54 + i * 0.36, 1.42, 0.12, 0, 0.04, 0.04, 6);
    for (const s of [-1, 1]) { const x = s * (W / 2 - 0.1); a.ball(ROUGH, 0.17, x, 1.5, 0.14, 7); const m = lite ? 5 : 14; for (let i = 0; i < m; i++) a.lathe(i % 2 ? ROUGH : 0x9d8e70, [[0.12, 0], [0.17, 0.12 * 14 / m], [0.12, 0.25 * 14 / m]], 7, x, 1.56 + i * 3.6 / m, 0.14); a.cyl(0xa3b2b9, 0.2, 0.16, 0.24, 8, x, H - 0.16, 0.12); }
    const b = [[-0.6, 0], [-0.36, 0.42], [0.36, 0.42], [0.6, 0]]; a.prism(BLUE, b, 2.0, 2.3, BLUE); a.band(0xa3b2b9, b, 2.0, 0.07, 0.05).band(0xa3b2b9, b, 4.24, 0.1, 0.07); a.prism(0x7d9099, [[-0.45, 0], [-0.25, 0.28], [0.25, 0.28], [0.45, 0]], 1.9, 0.1, null, (i) => i === 3);
    a.at(0, 0, 0.0, 0, () => { for (const [y0, hh, r] of [[2.12, 0.52, 0], [2.88, 0.52, 0], [3.6, 0.58, 1]]) { if (r) a.arch('lattice', 0.6, hh, 0, y0, 0.44, 0, 8).hood(0xa3b2b9, 0.6, hh, 0, y0, 0.43, 0, 0.05, 0.03, 8); else a.pane('sash', 0.28, hh, -0.16, y0, 0.44).pane('sash', 0.28, hh, 0.16, y0, 0.44); for (const s of [-1, 1]) a.pane('sash', 0.24, hh, s * 0.49, y0, 0.225, s * 1.052); } });
    a.pane('sash', 0.32, 0.5, -0.42, 4.42, 0.03).pane('sash', 0.32, 0.5, 0, 4.42, 0.03).pane('sash', 0.32, 0.5, 0.42, 4.42, 0.03); a.box(RED, W * 0.74, 0.42, 0.1, 0, 4.98, 0.04); a.hood(0xa84a34, 0.7, 0.35, 0, 5.0, 0.09, 0, 0.09, 0.03, 10, 0.5, false); if (!lite) a.text('PIONEER', 0.09, 0, 5.03, 0.1, 0, 0xc06a50, { deep: 0.015, thin: true });
  });
  // the corner, its door under a round arch, and the bay in the south front
  a.cyl('sand', 0.5, 0.5, 1.75, lite ? 8 : 14, 134.42, 0, 144.62); a.at(134.42, 0, 144.62, -0.55, () => { a.arch(DARK, 0.44, 0.9, 0, 0.1, 0.52).hood(ROUGH, 0.44, 0.9, 0, 0.1, 0.46, 0, 0.1, 0.12); for (const t of [-0.75, 0, 0.75]) a.arch('sashDk', 0.2, 0.42, Math.sin(t) * 0.515, 1.2, Math.cos(t) * 0.515, t, 6); }); ironBay(a, 134.42, 144.62, -0.55, 0.52, 1.95, [[0.82], [0.8], [0.9, 1], [0.86]], lite);
  const sb = mid(SW, SE, 0.55), f = face(SW, SE); ironBay(a, sb[0], sb[1], f.ry, 0.5, 1.1, [[0.86], [0.84], [0.82], [0.96, 1], [0.94]], lite);
  // over the alley and on the roof: its two long skylights
  on(a, face(SE, NE), (W) => a.front({ w: W, bays: 6, y: S[0], floors: Array(5).fill({ h: 0.85, pane: 'sashDk', pw: 0.36, ph: 0.6, foot: 0.2 }) }));
  for (const [x, z, l] of [[136.0, 139.2, 2.0], [137.0, 141.2, 2.6]]) a.at(x, H, z, 0.556 + PI / 2, () => { a.box(WHITE, 0.9, 0.12, l, 0, 0, 0); a.gable('cwG', 0.86, l, 0.34, 0, 0.12, 0, 0, 0.02, 'cwG', 0); });
}
function howard(a) {
  const P = [[130.62, 138.65], [129.68, 137.18], [135.42, 133.6], [136.34, 135.06]], T = 0xd0b68a; a.mass('buff', P, 0, [{ h: 1.1 }, { h: 0.95 }, { h: 1.05 }], { min: 99, parapet: 0.22, cornice: [T, 0.18, 0.16], roof: 'white' });
  on(a, face(P[1], P[0], 1), (w) => { a.front({ w, bays: 3, floors: [{ h: 1.1, pane: 'shop', pw: 0.86, ph: 0.76, foot: 0.05, line: T, lh: 0.1, lo: 0.14 }, { h: 0.95, pane: 'sash', pw: 0.62, ph: 0.68, foot: 0.12, sill: T, line: T }, { h: 1.05, pane: 'sash', arch: 1, pw: 0.66, ph: 0.74, foot: 0.08, hood: T, ht: 0.07 }], pier: [0xa8824e, 0.12, 0.06, 1.1] }); });
}
function hanford(a, { lite }) {
  const P = [[129.63, 137.1], [128.52, 135.35], [134.27, 131.76], [135.38, 133.55]], T = 0xc89a72, H = 5.4, b = { pane: 'sash', n: 1, pw: 0.62, ph: 0.64, foot: 0.16, sill: T }; a.mass('brick', P, 0, [{ h: H }], { min: 99, parapet: 0.2, cornice: [T, 0.18, 0.14], roof: 'gravel' });
  on(a, face(P[1], P[0], 1), (w) => { a.front({ w, bays: 4, floors: [{ h: 1.1, line: T, lh: 0.1, lo: 0.12 }, { h: 0.72, ...b, line: T }, { h: 0.7, ...b }, { h: 0.7, ...b }, { h: 0.7, ...b, line: T }, { h: 0.76, ...b, arch: 1, hood: T }] }); a.pane('shop', w * 0.9, 0.72, 0, 0.08, 0.03); a.box(DARK, w * 0.94, 0.2, 0.08, 0, 0.84, 0.03); if (!lite) a.text('LOWMAN & HANFORD', 0.11, 0, 0.885, 0.075, 0, 0xd8b25a, { deep: 0.01, thin: true }); });
  // its south wall over the Howard Building still carries the painted name
  on(a, face(P[3], P[0], -1), (w) => { a.pane('sashDk', 0.3, 0.5, 1.2, 4.2, 0.03).pane('sashDk', 0.3, 0.5, 2.2, 4.2, 0.03); if (!lite) a.text('LOWMAN & HANFORD CO', 0.24, -0.4, 4.85, 0.02, 0, 0xd8c8b0, { deep: 0.004, thin: true, bold: 0.11 }); });
}
function lowman(a, { lite }) {
  // in its own frame: First Avenue to -x, Cherry Street to -z
  const w = 6.84, d = 3.24, P = rect(w, d), T = 0xd6ccb4, G = 0x2a332f, y0 = 1.5, S = 'slate';
  a.prism(G, P, 0, y0, null); a.facade(P, 0, 1.12, [{ h: 0.94, pane: 'shop', pw: 0.86, ph: 0.86, foot: 0.04, line: G, lh: 0.1, lo: 0.14 }, { h: 0.56, pane: 'factory', pw: 0.86, ph: 0.74, foot: 0.08 }], { pier: [0x1f2725, 0.12, 0.06, 0], skip: (i) => Math.abs(P[i][0] - P[(i + 1) % 4][0]) > 1 && P[i][1] > 0 });
  const f = { h: 0.74, pane: 'sash', pw: 0.56, ph: 0.62, foot: 0.18, sill: T }, H = 1.5 + 0.74 * 6 + 0.8; a.prism('buff', P, y0, H - y0 + 0.62, null); a.band(T, P, y0 - 0.02, 0.14, 0.14); a.facade(P, y0, 0.56, [...Array(6).fill(f), { ...f, h: 0.8, arch: 1, ph: 0.7, foot: 0.12, hood: T }, { h: 0.62, pane: 'sash', pw: 0.6, ph: 0.66, foot: 0.18 }], { pier: lite ? null : [0xc2ab7c, 0.1, 0.05, 0] }); a.band(T, P, H - 0.04, 0.14, 0.13); if (!lite) a.band(T, P, H - 0.16, 0.06, 0.06);
  // the roof: slates up to a flat, two great gables and the dormers between them
  const R = H + 0.62; a.hip(S, w, d, 0.95, 0, R, 0, 0, 0.08, 0.45); a.band(T, P, R - 0.04, 0.07, 0.07);
  const great = (x, z, ry, g, h) => a.at(x, R, z, ry, () => { a.gable(S, g, 1.7, h, 0, -0.02, -0.82, 0, 0.05, 'buff', 0.05); for (const s of [-1, 1]) a.bar(T, [s * (g / 2 + 0.04), 0, 0.06], [0, h + 0.04, 0.06], 0.1, 0.08); a.disc(DARK, 0.09, 0, h * 0.66, 0.045, 0, 10); a.ball(T, 0.07, 0, h + 0.08, 0.04, 5); for (const u of [-0.34, 0, 0.34]) a.pane('sash', 0.24, 0.42, u, 0.08, 0.042); });
  great(-w / 2, -0.5, -PI / 2, 2.1, 1.28); great(w / 2 - 1.0, -d / 2, PI, 1.9, 1.15);
  const dorm = (x, z, ry, W) => a.at(x, R, z, ry, () => { a.box('buff', W, 0.52, 0.9, 0, 0, -0.42); a.hip(S, W, 0.9, 0.34, 0, 0.52, -0.42, 0, 0.05, 0.1); const n = Math.round(W / 0.36); for (let i = 0; i < n; i++) a.pane('sash', 0.26, 0.4, -W / 2 + (i + 0.5) * W / n, 0.06, 0.042); });
  dorm(-w / 2, 1.15, -PI / 2, 0.76); for (const x of [-2.2, -0.75, 0.75]) dorm(x, -d / 2, PI, 1.06); if (!lite) a.limb(IRON, [0, R + 0.9, 0], [0, R + 2.2, 0], 0.03, 0.01, 4);
}

// ---- Seventh and Union: the Eagles Auditorium (1925), terra cotta over an arcade, green copper along its top; One Convention Place (1987) ----
function eagles(a, { lite }) {
  const P = rect(7.38, 10.85), T = 0xddd2bc, V = METAL + 0x3f8f78, H = 5.5, y0 = 1.55; // Seventh Avenue to -x, Union Street to +z
  a.prism('terra', P, 0, H, null).cap('gravel', P, H).rim('terra', P, H, 0.2, 0.2); a.prism('gran', grow(P, 0.03), 0, 0.3, null);
  const street = (i) => { const p = P[i], q = P[(i + 1) % 4]; return (p[0] + q[0]) / 2 < -1 || (p[1] + q[1]) / 2 > 1; }, skip = (i) => !street(i), six = (h, more) => ({ h, pane: 'sash', n: 3, pw: 0.7, ph: 0.68, foot: 0.12, ...more });
  a.facade(P, 0, 1.8, [{ h: y0, pane: 'shop', arch: 1, rise: 0.22, pw: 0.76, ph: 0.8, foot: 0.03, hood: T, ht: 0.16, legs: false }], { skip }); a.facade(P, y0, 1.8, [six(0.86, { hood: T }), six(0.78), six(0.76), six(0.78, { line: T, lh: 0.1, lo: 0.12 }), six(0.7)], { skip, pier: [T, 0.3, 0.1, 0] });
  a.band(T, P, y0 - 0.12, 0.16, 0.12).band(V, P, H - 0.1, 0.16, 0.2).band(V, P, H + 0.06, 0.14, 0.34);
  // each window of the first storey its little pediment, each pilaster its capital, the copper's cresting
  for (const f of [face([-3.69, -5.425], [-3.69, 5.425], 1), face([-3.69, 5.425], [3.69, 5.425])]) on(a, f, (w) => { const n = Math.round(w / 1.8), B = w / n; for (let i = 0; i < n; i++) { const u = -w / 2 + (i + 0.5) * B; a.hood(T, 0.5, 0.2, u, y0 + 0.72, 0, 0, 0.07, 0.1, 6, 0.4, false); a.box(T, 1.2, 0.06, 0.16, u, y0 + 0.06, 0.08); } if (!lite) { for (let i = 0; i <= n; i++) a.box(T, 0.42, 0.2, 0.26, Math.max(-w / 2 + 0.2, Math.min(w / 2 - 0.2, -w / 2 + i * B)), y0 + 3.02, 0.06); const m = Math.round(w / 0.44); for (let i = 0; i < m; i++) a.box(V, 0.14, 0.13, 0.05, -w / 2 + (i + 0.5) * w / m, H + 0.2, 0.3); } });
  a.facade(P, 0, 2.2, Array(6).fill({ h: 0.9, pane: 'sashDk', pw: 0.3, ph: 0.55, foot: 0.25 }), { skip: street }); a.text('ACT', 0.42, 0, 0.98, 5.6, 0, GLOW + 0xff5a3a, { deep: 0.05, bold: 0.11 }); a.box(DARK, 1.5, 0.1, 0.5, 0, 0.88, 5.66);
  a.at(-3.9, 1.7, 5.6, -PI / 4, () => a.box(0x2f6f9a, 0.03, 3.1, 0.3, 0, 0, 0.1)); a.plant(-0.8, H, 1.2, 2.2, 1.4, 0.4).plant(1.8, H, -2.4, 1.6, 1.2, 0.4); a.box('conc', 1.6, 0.8, 1.8, 2.0, H, 2.6, 0, 0x99958b);
}
/** The tower, in the map's units. */
function oneConvention(a, { lite }) {
  const P = [[145.62, -68.57], [149.36, -70.26], [151.6, -70.95], [152.48, -68.61], [151.99, -68.3], [154.24, -64.65], [145.82, -59.48], [142.0, -65.61], [144.05, -66.87], [143.72, -67.4]], H = 17.6, n = lite ? 8 : 23, Q = [[146.4, -68.0], [150.7, -69.4], [153.2, -64.9], [146.2, -60.8], [143.4, -65.4]];
  a.prism('cwG', P, 0, H, 'gravel'); a.prism('gran', grow(P, 0.05), 0, 0.3, null); a.band(0xd6d2c6, P, 1.35, 0.36, 0.14); for (let i = 1; i < n; i++) a.band(0xcfd4cc, P, 1.6 + i * (H - 1.6) / n, 0.13, 0.035);
  a.rim(0xd6d2c6, P, H, 0.24, 0.16); a.prism('cwG', Q, H, 1.2, 'gravel'); a.rim(0xd6d2c6, Q, H + 1.2, 0.18, 0.14); a.plant(148.4, H + 1.2, -65.4, 3, 2, 0.5, 0.553); if (!lite) for (const [x, z] of [[146, -66], [151, -66.4]]) a.limb(STEEL, [x, H + 1.2, z], [x, H + 3.2, z], 0.03, 0.01, 4);
  on(a, face(P[7], P[6], 1), (w) => { a.pane('door', 1.0, 0.8, 0, 0.05, 0.09); a.box(DARK, 2.2, 0.1, 0.8, 0, 1.0, 0.4); a.pane('shop', 2.0, 0.8, -2.2, 0.12, 0.09).pane('shop', 2.0, 0.8, 2.2, 0.12, 0.09); });
}

// ---- The Times Square Building (1916): the newspaper's wedge of white terra cotta, eight great arches a side, eagles along its top (drawn in .7 u from Olive Way, whose lanes run nearer here) ----
const TN = [[60.6, -86.2], [68.95, -95.5]], TS = [[61.3, -85.5], [71.95, -92.3]], TH = 4.62, CUT = 0.4075;
/** From t0 to t1 of its length. */
const timesPart = (t0, t1) => (a, { lite }) => {
  const [n0, n1, s0, s1] = [mid(...TN, t0), mid(...TN, t1), mid(...TS, t0), mid(...TS, t1)], P = [n0, n1, s1, s0], T = 0xf0ead8, L = 0xd9d0ba, tip = t0 === 0, end = t1 === 1; a.prism('terra', P, 0, TH, null).cap('white', P, TH);
  const wall = (p, q, side) => on(a, face(p, q, side), (w) => {
    a.box('gran', w, 0.16, 0.06, 0, 0, 0.02); a.box(L, w, 0.1, 0.22, 0, 1.12, 0.06).box(L, w, 0.06, 0.12, 0, 1.72, 0.04).box(T, w + 0.1, 0.16, 0.44, 0, TH - 0.12, 0.1).box(L, w, 0.12, 0.2, 0, TH - 0.26, 0.06); a.box('terra', w, 0.34, 0.16, 0, TH + 0.04, 0.02, 0, T);
    const X = (t) => ((t - t0) / (t1 - t0) - 0.5) * w * side;
    for (let i = 0; i < 8; i++) { const t = 0.13 + (i + 0.5) * 0.0925; if (t < t0 || t > t1) continue; const x = X(t); a.arch('tall', 0.92, 1.95, x, 1.92, 0.03, 0, 10); a.hood(L, 0.92, 1.95, x, 1.92, 0, 0, 0.1, 0.05, 10); a.pane('sashDk', 0.24, 0.36, x - 0.3, 1.3, 0.03).pane('sashDk', 0.24, 0.36, x, 1.3, 0.03).pane('sashDk', 0.24, 0.36, x + 0.3, 1.3, 0.03); if (i % 3 === 1) a.arch('shop', 0.5, 0.82, x, 0.16, 0.03).hood(L, 0.5, 0.82, x, 0.16, 0, 0, 0.09, 0.05); else a.pane('shop', 0.8, 0.8, x, 0.16, 0.03); if (!lite) a.disc(L, 0.13, x + 0.6, 3.95, 0.05, 0, 8); }
    for (const t of [0.075, 0.935]) if (t > t0 && t < t1) { const x = X(t); for (const [y, h] of [[1.3, 0.36], [1.95, 0.62], [2.75, 0.62], [3.55, 0.5]]) for (const s of [-1, 1]) a.pane('sashDk', 0.26, h, x + s * 0.18, y, 0.03); a.arch('shop', 0.5, 0.84, x, 0.16, 0.03).hood(L, 0.5, 0.84, x, 0.16, 0, 0, 0.1, 0.06); }
    if (!lite) for (let y = 0.3; y < 1.1; y += 0.2) a.box(0xc4bba4, w, 0.02, 0.012, 0, y, 0.004);
    // the eagles: wings spread on their blocks
    const m = Math.round(w / 0.62); for (let i = 0; i < m; i++) { const x = -w / 2 + (i + 0.5) * w / m; a.box(T, 0.16, 0.1, 0.14, x, TH + 0.38, 0.03); if (!lite) { a.ball(T, 0.045, x, TH + 0.58, 0.05, 4, 1, 1.7, 1); for (const s of [-1, 1]) a.both(T, [x, TH + 0.5, 0.04], [x + s * 0.16, TH + 0.52, 0.0], [x + s * 0.13, TH + 0.68, -0.02], [x, TH + 0.6, 0.03]); } }
  });
  wall(n0, n1, -1); wall(s0, s1, 1);
  if (end) on(a, face(n1, s1, -1), (w) => { a.front({ w, bays: 4, floors: [{ h: 1.15, pane: 'shop', pw: 0.74, ph: 0.76, foot: 0.12, line: L, lo: 0.2 }, { h: 0.6, pane: 'sashDk', n: 2, pw: 0.6, ph: 0.6, line: L }, { h: 0.86, pane: 'sash', n: 2, pw: 0.62, ph: 0.68 }, { h: 0.86, pane: 'sash', n: 2, pw: 0.62, ph: 0.68 }, { h: 0.86, pane: 'sash', n: 2, pw: 0.62, ph: 0.6 }] }); a.box(T, w + 0.2, 0.16, 0.44, 0, TH - 0.12, 0.1).box('terra', w, 0.34, 0.16, 0, TH + 0.04, 0.02, 0, T); });
  if (tip) { // the round prow, with the door in it
    const x = 61.15, z = -86.0, q = lite ? 9 : 18, ry = Math.atan2(-0.763, 0.645); a.cyl('terra', 0.66, 0.66, TH, q, x, 0, z).cyl(L, 0.78, 0.74, 0.1, q, x, 1.12, z).cyl(L, 0.74, 0.7, 0.07, q, x, 3.46, z).cyl(T, 0.95, 0.76, 0.2, q, x, TH - 0.14, z).cyl('terra', 0.7, 0.7, 0.32, q, x, TH + 0.04, z);
    a.at(x, 0, z, ry, () => { a.arch(DARK, 0.5, 0.94, 0, 0.06, 0.67).hood(T, 0.5, 0.94, 0, 0.06, 0.56, 0, 0.13, 0.16); a.pane('wood', 0.36, 0.56, 0, 0.06, 0.68); for (const [y, h] of [[1.32, 0.4], [1.98, 0.6], [2.72, 0.56], [3.66, 0.42]]) a.pane('sashDk', 0.26, h, 0, y, 0.672); a.steps('gran', 0.7, 0.06, 0.16, 1, 0, 0.66); });
  }
  const c = mid(mid(n0, n1, 0.6), mid(s0, s1, 0.6), 0.5); a.plant(c[0], TH, c[1], 1.8, 1.0, 0.4, 0.7); if (end) a.flag(69.8, TH, -92.9, 2.4, 'us', 0.7).plant(68.2, TH, -91.6, 1.2, 1.2, 0.5, 0.7);
};

// ---- The Frye Art Museum (1952; its front by Olson Sundberg, 1997): bare concrete, a colonnade beside a long pool, a round room under glass blocks ----
const FR = 0.553, FC = 0xc2beb4, fu = (u, v) => [u * 0.851 + v * 0.525, -u * 0.525 + v * 0.851]; // along Cherry Street, along Terry Avenue
const FRYE = [[272.2, 27.2], [275.7, 25.1], [277.8, 28.0], [279.4, 31.2], [280.5, 32.9], [275.9, 35.8], [275.3, 34.6], [274.0, 32.4], [272.2, 29.6]];
function frye(a, { lite }) {
  a.mass('conc', FRYE, 0, [{ h: 1.1 }], { min: 99, parapet: 0.12, roof: 'white' }); a.prism('conc', [[272.6, 27.3], [275.6, 25.5], [279.3, 31.5], [276.4, 33.4]], 1.1, 0.42, 'white'); for (let i = 0; i < 4; i++) a.at(275.2 + i * 0.86, 1.52, 27.8 + i * 1.38, FR, () => { a.box(0xaaa79e, 2.7, 0.1, 0.5, 0, 0, 0); a.box('cwC', 2.5, 0.16, 0.24, 0, 0.1, 0); });
  // the pool between the galleries and the street, and the colonnade over it
  const pool = [fu(215.4, 167.2), fu(216.5, 167.2), fu(216.5, 173.6), fu(215.4, 173.6)]; a.prism(0x8f8b82, grow(pool, 0.08), 0, 0.1, 0x9a968c); a.cap(SHINY + 0x24424a, pool, 0.112);
  const n = 9; for (let i = 0; i <= n; i++) { const [x, z] = fu(214.8, 166.6 + i * 0.98); a.box(FC, 0.86, 1.0, 0.24, x, 0, z, FR); } a.at(...[fu(214.82, 171.1)].flatMap(([x, z]) => [x, 1.0, z]), FR, () => a.box(FC, 0.98, 0.14, 9.5, 0, 0, 0)); if (!lite) for (let i = 0; i < 18; i++) { const [x, z] = fu(214.05, 166.4 + i * 0.5); a.bush(x, 0, z, 0.22, 'sedum'); }
  on(a, face(FRYE[8], FRYE[6], 1), (w) => { a.pane('shop', w * 0.4, 0.8, -w * 0.25, 0.08, 0.03); });
  // the round room
  const [dx, dz] = [274.94, 34.35], q = lite ? 12 : 24; a.cyl('conc', 0.96, 0.96, 1.72, q, dx, 0, dz).cyl('cwC', 0.94, 0.94, 0.42, q, dx, 1.72, dz).cyl(0xb9b5aa, 1.0, 1.0, 0.08, q, dx, 2.14, dz); for (const [x, z] of [[-0.3, -0.35], [0.35, 0.05], [-0.25, 0.35]]) a.dome('cwC', 0.26, 0.2, dx + x, 2.22, dz + z, 10, 3);
  // the door: a block of concrete by itself, the name cut over it
  a.at(...[fu(214.95, 175.35)].flatMap(([x, z]) => [x, 0, z]), FR, () => { a.box(FC, 0.34, 1.3, 0.9, -0.52, 0, -0.45).box(FC, 0.34, 1.3, 0.9, 0.52, 0, -0.45).box(FC, 1.38, 0.42, 0.9, 0, 0.88, -0.45).box(METAL + 0x6a5a48, 1.46, 0.05, 0.98, 0, 1.3, -0.45); a.box(FC, 0.7, 0.18, 0.7, 0, 0, -0.55); a.pane('door', 0.5, 0.66, 0, 0.18, -0.5); a.box(0x8a867c, 0.7, 0.72, 0.06, 0, 0.16, -0.56); a.steps(0xb0aca2, 0.68, 0.18, 0.4, 4, 0, -0.2); a.text('FRYE', 0.17, 0, 1.0, 0.005, 0, 0x3a3631, { deep: 0.025, gap: 0.7 }); });
  on(a, face(FRYE[4], FRYE[5], 1), (w) => { a.text('FRYE ART MUSEUM', 0.2, 0.4, 0.72, 0.02, 0, 0x4a463f, { deep: 0.025 }); a.pane('greenSash', 0.9, 0.5, -1.9, 0.3, 0.03); });
}
function fryeNorth(a, { lite }) {
  const P = [[266.5, 23.8], [269.6, 22.0], [272.9, 26.7], [272.2, 27.2], [272.2, 29.4], [271.3, 29.9], [270.3, 30.0]], C = [[268.9, 26.1], [270.8, 25.1], [271.7, 26.5], [269.8, 27.6]]; a.mass('conc', P, 0, [{ h: 1.15 }], { min: 99, parapet: 0.12, roof: 'white' }); a.rim(0xaaa79e, C, 1.15, 0.12, 0.08); a.cap(0x3a4440, C, 1.17);
  on(a, face(P[0], P[6], 1), (w) => { for (let i = 0; i < 5; i++) a.box(FC, 0.14, 1.15, 0.1, -w / 2 + (i + 0.5) * w / 5, 0, 0.03); if (!lite) for (let i = 0; i < 9; i++) a.bush(-w / 2 + (i + 0.5) * w / 9, 0, 0.5, 0.24, 'leaf'); });
}
function fryeEast(a) {
  const P = [[277.8, 28.0], [281.2, 26.0], [281.9, 24.8], [283.6, 24.1], [284.6, 25.2], [285.9, 26.1], [284.2, 27.1], [285.6, 29.0], [280.8, 32.3], [280.3, 31.5], [279.4, 31.2]]; a.mass('conc', P, 0, [{ h: 1.0, pane: 'factory', pw: 0.5, ph: 0.4, foot: 0.4 }], { bay: 1.7, min: 1.5, parapet: 0.12, roof: 'white' }); a.box('conc', 4.2, 0.4, 1.4, 281.4, 1.0, 29.2, FR, 0xcfccc2); a.plant(282.6, 1.0, 25.9, 1.2, 0.7, 0.35, FR).plant(281.0, 1.4, 29.4, 1.6, 0.8, 0.3, FR);
}

// ---- The ballpark's garage, open to the sky, its round stair at the corner and the way over the street from it ----
function ballparkGarage(a, { lite }) {
  const P = [[145.0, 411.1], [155.6, 411.1], [155.6, 444.3], [145.0, 444.3]], h = 0.62; decks(a, P, 5, h, 0xc4c1b6, null, lite); const L = [], C = [0x8f2f2a, 0x2f4a6a, 0xd8d6cf, 0x33383b, 0x9a9d9c, 0x5a6a4a, 0xc9b48a]; for (let i = 0; i < 44; i++) if ((i * 7) % 5 < 3) L.push([[146.0, 149.6, 151.0, 154.6][i % 4], 413.4 + Math.floor(i / 4) * 2.8, PI / 2, C[(i * 5) % 7]]); if (!lite) cars(a, L, h * 5);
  a.cyl('conc', 1.15, 1.15, h * 5 + 0.9, lite ? 10 : 18, 145.1, 0, 411.6).cyl('cwG', 1.17, 1.17, h * 4, lite ? 10 : 18, 145.1, 0.5, 411.6, true); a.cyl(STEEL, 1.5, 1.5, 0.1, 18, 145.1, h * 5 + 0.9, 411.6); a.box('conc', 1.2, 1.0, 3.2, 145.9, h * 5, 415.2, 0, 0xaaa69b); if (!lite) for (const z of [420, 430, 440]) for (const x of [147.8, 152.8]) a.limb(STEEL, [x, h * 5, z], [x, h * 5 + 1.5, z], 0.03, 0.02, 4).box(STEEL, 0.5, 0.04, 0.12, x, h * 5 + 1.5, z);
}

// ---- across Pioneer Place from it: the Mutual Life Building (1890-1905), rough sandstone below, six storeys of pale brick over it ----
function mutual(a, { lite }) {
  const P = [[115.75, 142.45], [115.75, 148.65], [122.25, 148.75], [122.3, 142.55]], S = 0xb3a68c, B = 0xc4ab84, T = 0xd6c8a8, f = { h: 0.68, pane: 'sash', pw: 0.6, ph: 0.66, foot: 0.16, sill: T };
  a.prism('sand', P, 0, 1.18, null); a.prism('buff', P, 1.18, 4.2, null).cap('gravel', P, 5.38).rim(B, P, 5.38, 0.2); a.facade(P, 0, 1.24, [{ h: 1.18, pane: 'shop', arch: 1, pw: 0.7, ph: 0.8, foot: 0.06, hood: S, ht: 0.12 }], { pier: lite ? null : [S, 0.2, 0.07, 0] });
  a.facade(P, 1.18, 0.78, [f, { ...f, line: T, lh: 0.05, lo: 0.06 }, f, f, { ...f, arch: 1, ph: 0.72, foot: 0.12, hood: T, ht: 0.05, line: T, lh: 0.06, lo: 0.06 }, { h: 0.78, pane: 'sash', n: 2, pw: 0.7, ph: 0.56, foot: 0.12 }], { pier: lite ? null : [B, 0.13, 0.05, 0] });
  a.band(S, P, 1.1, 0.16, 0.12).band(T, P, 5.26, 0.2, 0.22).band(T, P, 5.12, 0.07, 0.1);
  // the way in on the avenue, under a round arch and a bay of stone
  on(a, face(P[2], P[3], 1), () => { a.box('sand', 1.5, 1.95, 0.2, 0, 0, 0.0).arch(DARK, 0.8, 1.0, 0, 0.08, 0.105, 0, 10).pane('wood', 0.56, 0.62, 0, 0.08, 0.11).hood(S, 0.8, 1.0, 0, 0.08, 0.08, 0, 0.17, 0.1, 10); for (const u of [-0.36, 0, 0.36]) a.pane('sash', 0.28, 0.42, u, 1.4, 0.105); a.box(T, 1.6, 0.08, 0.28, 0, 1.95, 0.02); if (!lite) a.text('MUTUAL LIFE BUILDING', 0.1, 0, 1.24, 0.105, 0, 0x5a4c38, { deep: 0.012, thin: true }); });
  if (!lite) a.plant(118.2, 5.4, 145, 1.4, 0.9, 0.45).plant(120.6, 5.4, 146.8, 0.8, 0.8, 0.3);
}

// ---- The Westin's podium has its corner off where Westlake Avenue and its streetcar go by: the model's is square, and the rails ran in at
// one wall and out at the other. East of x its low faces (up to the roof, h) are cut away and the cut is closed with a wall of its bays. ----
export function cutPodium(b, x, h) {
  const slots = (b._glbSlots || []).filter((s) => s.im.geometry?.attributes?.position && s.im.geometry.index); if (!slots.length) return false;
  const M = new THREE.Matrix4(), v = new THREE.Vector3(), K = [.156, .969], GLASS = [.219, .969];
  for (const s of slots) {
    const g = s.im.geometry; if (g.userData.cut) continue; g.userData.cut = true;
    s.im.getMatrixAt(s.idx, M); if (s.im.matrixWorld) M.premultiply(s.im.matrixWorld); if (Math.abs(M.determinant()) < 1e-9) { g.userData.cut = false; return false; }
    const back = M.clone().invert(), turn = new THREE.Matrix3().getNormalMatrix(back), { position: P, normal: N, uv: U } = g.attributes, pos = [], nor = [], uv = [], ends = [], n = new THREE.Vector3();
    const put = (q) => { v.set(q[0], q[1], q[2]).applyMatrix4(back); pos.push(v.x, v.y, v.z); nor.push(q[3], q[4], q[5]); uv.push(q[6], q[7]); };
    for (let t = 0; t < g.index.count; t += 3) {
      let T = [0, 1, 2].map((e) => { const i = g.index.getX(t + e); v.fromBufferAttribute(P, i).applyMatrix4(M); return [v.x, v.y, v.z, N.getX(i), N.getY(i), N.getZ(i), U.getX(i), U.getY(i)]; });
      if (T.every((q) => q[1] < h + .1) && T.some((q) => q[0] > x)) {
        const R = []; for (let e = 0; e < 3; e++) { const p = T[e], q = T[(e + 1) % 3]; if (p[0] <= x) R.push(p); if ((p[0] <= x) !== (q[0] <= x)) { const m = (x - p[0]) / (q[0] - p[0]), c = p.map((w, j) => w + (q[j] - w) * m); R.push(c); ends.push(c[2]); } }
        T = R;
      }
      for (let e = 1; e + 1 < T.length; e++) { put(T[0]); put(T[e]); put(T[e + 1]); }
    }
    if (ends.length) {
      n.set(1, 0, 0).applyMatrix3(turn).normalize(); const z0 = Math.min(...ends), z1 = Math.max(...ends), c = Math.round((z1 - z0) / 1.05), w = (z1 - z0) / c;
      const quad = (X, a, d, y0, y1, u) => { const q = (z, y) => [X, y, z, n.x, n.y, n.z, ...u]; for (const p of [q(d, y0), q(a, y0), q(a, y1), q(d, y0), q(a, y1), q(d, y1)]) put(p); };
      quad(x, z0, z1, 0, h, K); for (let i = 0; i < c; i++) for (const [y0, y1] of [[.12, 1.2], [1.48, 1.86]]) quad(x + .02, z0 + (i + .14) * w, z0 + (i + .86) * w, y0, y1, GLASS);
    }
    for (const [name, a, l] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, l));
    g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i)); g.computeBoundingBox(); g.computeBoundingSphere();
  }
  return true;
}

export const OLD = [
  there('the_mutual_life_building', 'Mutual Life Building', [119.0, 145.6, 0, 6.5, 6.25], 5.6, mutual, { hp: 120, tint: 0xb8a27c, rooms: 'offices', lots: ['b394'], fixed: false }),
  there('pioneer_building', 'Pioneer Building', [135.75, 139.65, 0.556, 6.5, 6.6], 5.7, pioneer, { hp: 130, tint: 0x8a4a3a, rooms: 'offices', lots: ['b42'] }),
  there('howard_building', null, [133.15, 136.0, 0.556, 6.2, 1.7], 3.3, howard, { hp: 60, tint: 0xa8824e, rooms: 'offices', map: false }),
  there('lowman_hanford_building', null, [132.1, 134.36, 0.556, 6.2, 2.1], 5.6, hanford, { hp: 80, tint: 0x9a4a34, rooms: 'offices', map: false }),
  { id: 'lowman_building', name: 'Lowman Building', x: 130.51, z: 132.17, rot: 0.555, w: 6.5, d: 3.2, h: 8.6, make: lowman, hp: 130, tint: 0xa89468, rooms: 'offices' },
  { id: 'eagles_auditorium', name: 'Eagles Auditorium (ACT Theatre)', x: 151.81, z: -56.81, rot: 0.554, w: 6.5, d: 10.8, h: 5.8, make: eagles, hp: 150, tint: 0xcfc3ab, rooms: 'halls', fixed: true },
  there('one_convention_place', null, [148.9, -65.6, 0.55, 9.6, 7.6], 18.8, oneConvention, { hp: 280, tint: 0x8fb0a8, rooms: 'offices', map: false, fixed: true }),
  there('times_square_building', 'Times Square Building', [67.9, -91.6, 0.7, 6.4, 3.0], 5.0, timesPart(CUT, 1), { hp: 130, tint: 0xd8cfb8, rooms: 'offices', site: [66.8, -90.4, 13, 11], fixed: true }),
  there('times_square_prow', null, [63.1, -87.6, 0.7, 4.4, 1.3], 5.0, timesPart(0, CUT), { hp: 90, tint: 0xd8cfb8, rooms: 'offices', is: 'times_square_building', fixed: true }),
  there('frye_art_museum', 'Frye Art Museum', [...fu(218.1, 170.4), FR, 7.0, 9.0], 2.3, frye, { hp: 110, tint: 0xb1aea5, rooms: 'halls', site: [276.0, 29.2, 20, 15] }),
  there('frye_north', null, [...fu(216.4, 163.2), FR, 3.9, 5.6], 1.4, fryeNorth, { hp: 60, tint: 0xb1aea5, rooms: 'halls', is: 'frye_art_museum' }),
  there('frye_east', null, [...fu(225.2, 172.2), FR, 7.0, 4.8], 1.6, fryeEast, { hp: 70, tint: 0xb1aea5, rooms: 'halls', is: 'frye_art_museum' }),
  here('t_mobile_park_garage', null, [145.0, 411.1, 155.6, 444.3], 4.2, ballparkGarage, { hp: 160, tint: 0xb5b2a9, map: false }),
  bridge('t_mobile_garage_bridge', 143.7, 405.6, PI / 2, 8.6, 0.9, 1.9, 0.6, 'cwG', METAL + 0x2f4f46),
];
