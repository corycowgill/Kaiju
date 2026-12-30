// Seattle's downtown elders and the library among them: the Central Library's folded net of steel and glass, the Jackson Federal Building
// on its brick plaza, the Exchange Building's block and the Norton's, the Arctic Building with its walruses and the white ribs behind it,
// the Dexter Horton's three light courts, the Hoge, the Alaska and the Colman, the
// old Federal Office Building under its caps of terra cotta, the Federal Reserve with glass on its stone. Outlines: OpenStreetMap contributors, ODbL 1.0; heights
// and roofs off the aerial photograph of 2025. How the rows are read: seattleLandmarks.js.
import { METAL, GLOW, rect, grow } from './seattleKit.js';
import { there } from './seattleShore.js';
import { cars } from './seattleDowntown.js';

const PI = Math.PI, WHITE = 0xe9e7e0, IRON = METAL + 0x33383b, STEEL = METAL + 0xb9bfc4, DARK = 0x23282b, CREAM = 0xe6dfce, LAMP = GLOW + 0xffe9b0;
/** The wall from p to q as a place to put things on (seattleTown.js): it faces to the right hand going from p to q; side -1: to the left. */
const face = (p, q, side = 1) => { const dx = q[0] - p[0], dz = q[1] - p[1], w = Math.hypot(dx, dz), n = [-dz / w * side, dx / w * side]; return { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, w, ry: Math.atan2(n[0], n[1]) }; };
const on = (a, f, fn, o = 0) => a.at(f.x + Math.sin(f.ry) * o, 0, f.z + Math.cos(f.ry) * o, f.ry, () => fn(f.w));

// ---- The Central Library (OMA, 2004): five boxes of rooms pushed out over the streets by turns, one net of steel and glass drawn over
// them all: east and south at the foot, west and north for the stacks, east and south again on top ----
function library(a, { lite }) {
  const T = { u: [-4.3, 7.2], v: [-3.4, 5.5] }, S = { u: [-7.1, 5.5], v: [-7.1, 3.83] }, B = { u: [-5, 7.3], v: [-5, 7.1] }, yT = 11.2, yF = 10.3, yS = 8.4, yB = 4.9, y0 = 1.15, N = 'net', E = METAL + 0xd5dadc;
  // a side of the skin from one level's rectangle to the next's: k 0 south, 1 east, 2 north, 3 west
  const C = (q, k, y) => { const c = [[q.u[0], y, q.v[1]], [q.u[1], y, q.v[1]], [q.u[1], y, q.v[0]], [q.u[0], y, q.v[0]]]; return [c[k], c[(k + 1) % 4]]; };
  const side = (c, p, y1, q, y2, k) => { const [l, r] = C(p, k, y1), [m, n] = C(q, k, y2); a.quad(c, l, r, n, m); };
  for (let k = 0; k < 4; k++) { side('cwC', B, 0, B, y0, k); side(N, B, y0, S, yB, k); side(N, S, yB, S, yS, k); if (k < 2) { side(N, S, yS, T, yF, k); side(N, T, yF, T, yT, k); } else side(N, S, yS, T, yT, k); }
  a.both(N, [T.u[1], yF, T.v[0]], [T.u[1], yT, T.v[0]], [S.u[1], yS, S.v[0]], [S.u[1], yS, S.v[0]]).both(N, [T.u[0], yF, T.v[1]], [T.u[0], yT, T.v[1]], [S.u[0], yS, S.v[1]], [S.u[0], yS, S.v[1]]);
  // the folds
  const e = (p, q, t = 0.09) => a.bar(E, p, q, t); for (let k = 0; k < 4; k++) { for (const [q, y] of [[T, yT], [S, yS], [S, yB], [B, y0]]) { const [l, r] = C(q, k, y); e(l, r); } if (k < 2) { const [l, r] = C(T, k, yF); e(l, r); } const c = (q, y) => C(q, k, y)[0]; e(c(B, y0), c(S, yB)); e(c(S, yB), c(S, yS)); e(c(S, yS), c(T, yT)); }
  // the roof: plant sunk in it, the shed over the atrium's glass
  const R = [[T.u[0], T.v[0]], [T.u[1], T.v[0]], [T.u[1], T.v[1]], [T.u[0], T.v[1]]]; a.cap('white', R, yT); a.rim(WHITE, R, yT, 0.12, 0.14); a.box(DARK, 2.4, 0.02, 2.4, 0.4, yT, -1.8).plant(0.4, yT + 0.02, -1.8, 2.0, 2.0, 0.25); a.box('cwD', 2.7, 0.24, 2.6, -0.6, yT, 2.1, 0, 0x2f383c); a.box('ribG', 0.7, 0.6, 2.7, 1.2, yT, 2.0);
  // the foot: the doors on Fourth and on Fifth, posts behind the glass
  for (const [x, z, ry, t, o] of [[B.u[0], 1.2, -PI / 2, 'CENTRAL LIBRARY', 1.05], [B.u[1], -0.6, PI / 2, 'SEATTLE PUBLIC LIBRARY', 0.5]]) a.at(x, 0, z, ry, () => { a.box(STEEL, 3.6, 0.08, o + 0.05, 0, 0.92, o / 2 - 0.025); // (o: how far the roof over the doors comes out; Fifth Avenue is near)
    for (const s of [-1, 1]) a.pane('door', 0.7, 0.74, s * 0.4, 0.05, 0.05); a.text(t, 0.17, 0, 1.0, o + 0.01, 0, 0x3a4246, { deep: 0.03, bold: 0.1 }); if (!lite) for (const s of [-1.7, 1.7]) a.limb(STEEL, [s, 0, o - 0.1], [s, 0.92, o - 0.1], 0.03, 0.03, 5); });
  if (!lite) for (let i = 0; i < 6; i++) { a.limb(0x8f9698, [-4.6 + i * 2.2, 0, 6.6], [-6.4 + i * 2.2, 4.9, 3.6], 0.09, 0.09, 6); a.box(0xd8c23a, 0.9, 0.5, 0.05, -4 + i * 2, 0.3, 6.9); }
}

// ---- The Henry M. Jackson Federal Building (1974): 37 storeys of tan concrete, ribbed, its corners cut, a mansard of brown metal; brick terraces ----
const FED = [[107.35, 81.26], [111.3, 87.67], [111.03, 88.87], [104.55, 92.85], [103.34, 92.54], [99.43, 86.2], [99.82, 84.85], [106.14, 80.97]], TAN = 0xd0c0a4;
function federal(a, { lite }) {
  const y0 = 1.4, n = 34, h = 0.8, H = y0 + n * h, w = { h, pane: 'office', pw: 0.72, ph: 0.5, foot: 0.3 }, rib = [0xd6c7ab, 0.11, 0.11, 0], X = grow(FED, -0.34);
  a.prism('cwD', grow(FED, -0.7), 0, y0, null); a.facade(FED, 0, 1.24, [{ h: y0 }], { pier: [TAN, 0.3, 0.16, 0] }); a.prism('tan', X, y0, H - y0, null); a.band(TAN, X, y0 - 0.04, 0.3, 0.3); a.facade(X, y0, 0.62, Array.from({ length: n }, (_, i) => (i === 11 || i === n - 1 ? { h, pane: 'louver', pw: 0.86, ph: 0.86, foot: 0.06 } : w)), { pier: rib, min: 0.5 });
  for (let i = 1; i <= n; i += lite ? 4 : 1) a.band(0xc4b396, X, y0 + i * h - 0.09, 0.13, 0.13); a.band(TAN, X, H - 0.05, 0.3, 0.3);
  const O = grow(X, 0.3), I = grow(X, -2.1); for (let i = 0; i < O.length; i++) { const j = (i + 1) % O.length, k = 0x5f4c40; a.both(METAL + k, [O[i][0], H + 0.25, O[i][1]], [O[j][0], H + 0.25, O[j][1]], [I[j][0], H + 1.05, I[j][1]], [I[i][0], H + 1.05, I[i][1]]); a.both(0x4a3d35, [I[i][0], H, I[i][1]], [I[j][0], H, I[j][1]], [I[j][0], H + 1.05, I[j][1]], [I[i][0], H + 1.05, I[i][1]]); }
  a.cap('white', X, H); a.plant(105.4, H, 86.9, 2.6, 2.0, 0.6, 0.551); on(a, face(FED[3], FED[2]), (W) => a.text('HENRY M. JACKSON FEDERAL BUILDING', 0.24, 0, 1.44, 0.03, 0, 0x3a2f26, { deep: 0.04 }));
}
/** Its plaza: brick beds in six-sided steps with trees' bushes in them. */
function federalPlaza(a, { lite }) { const B = 0x8f5f4a; for (const [u, v, r] of [[-3.0, 0.3, 0.8], [-1.6, -0.5, 0.6], [-0.4, 0.5, 0.7], [1.0, -0.3, 0.8], [2.4, 0.5, 0.6], [3.3, -0.6, 0.7]]) { const P = Array.from({ length: 6 }, (_, i) => [u + Math.cos(i * 1.0472) * r, v + Math.sin(i * 1.0472) * r]); a.prism('brick', P, 0, 0.3, B); a.prism('brick', grow(P, -0.18), 0.3, 0.14, 0x4a3a2a); if (!lite || r > 0.7) for (let k = 0; k < 3; k++) a.bush(u + Math.cos(k * 2.1) * r * 0.36, 0.42, v + Math.sin(k * 2.1) * r * 0.36, 0.26); } a.steps('brick', 5.0, 0.3, 0.9, 3, 0, 1.0); }

// ---- Second Avenue between Marion and Columbia: the Exchange Building (1930), stepped and fluted; the Bank of California's temple; the Norton (1959) ----
const STONE = 0xc9b088;
/** Both its parts about the block's middle: the tower on Second Avenue, the wing on First with the low hall in its elbow. */
const exchange = (wing) => (a, o) => a.at(115.25, 0, 100.17, 0.552, () => exchangeParts(a, o, wing));
function exchangeParts(a, { lite }, wing) {
  const f = { h: 0.72, pane: 'sashDk', pw: 0.46, ph: 0.62, foot: 0.2 }, W = rect(3.54, 7.2, -5.37, 0), E = rect(10.74, 3.8, 1.77, -1.7), L = rect(4.18, 3.6, -1.51, 1.65), pier = [STONE, 0.17, 0.1, 0], base = [{ h: 1.3, pane: 'tall', pw: 0.56, ph: 0.72, foot: 0.08, line: STONE, lh: 0.1, lo: 0.2 }];
  // each pier ends in a flower of terra cotta over the step
  const flowers = (R, y) => { if (!lite) for (let i = 0; i < 4; i++) { const p = R[i], q = R[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(l / 0.72); for (let k = 0; k <= n; k++) a.ball(0xd6bf98, 0.14, p[0] + (q[0] - p[0]) * k / n, y + 0.16, p[1] + (q[1] - p[1]) * k / n, 5, 1, 1.6, 1); } };
  if (wing) { a.mass('sand', L, 0, [{ h: 3.0 }], { min: 99, parapet: 0.15 }); a.prism('gran', grow(W, 0.12), 0, 0.42, null);
  const w1 = a.mass('sand', W, 0, [...base, ...Array(15).fill(f)], { bay: 0.72, pier, parapet: 0.3 }); a.band(STONE, W, w1 - 0.1, 0.16, 0.1); flowers(W, w1); return a.plant(-5.4, w1, 1.4, 1.5, 1.1, 0.4); }
  a.prism('gran', grow(E, 0.12), 0, 0.42, null);
  const e1 = a.mass('sand', E, 0, [...base, ...Array(17).fill(f)], { bay: 0.72, pier, parapet: 0.26 }), E2 = grow(E, -0.36), E3 = rect(8.6, 2.0, 1.22, -1.7), e2 = a.mass('sand', E2, e1, [f, f], { bay: 0.72, pier, parapet: 0.24 }), e3 = a.mass('sand', E3, e2, [f], { bay: 0.72, pier, parapet: 0.3 });
  flowers(E, e1); flowers(E2, e2);
  a.plant(-0.6, e3, -1.7, 1.6, 1.0, 0.4); a.box('sand', 1.8, 0.7, 1.4, 3.6, e3, -1.7);
  // Second Avenue's door
  a.at(7.16, 0, -1.7, PI / 2, () => { a.box(DARK, 1.5, 1.24, 0.08, 0, 0.04, 0.08); a.arch(LAMP, 0.9, 1.0, 0, 0.1, 0.14, 0, 8).hood(METAL + 0xb08d3a, 0.9, 1.0, 0, 0.1, 0.12, 0, 0.09, 0.06); a.pane('door', 0.6, 0.62, 0, 0.1, 0.16); a.text('EXCHANGE BUILDING', 0.15, 0, 1.36, 0.1, 0, METAL + 0xb08d3a, { deep: 0.03 }); });
}
function bankOfCalifornia(a) {
  const P = [[121.24, 96.27], [123.21, 99.44], [117.62, 102.89], [115.65, 99.71]], T = 0xd8ceb8; a.mass('lime', P, 0, [{ h: 1.9 }], { min: 99, cornice: [T, 0.2, 0.2], parapet: 0.26, roof: 'white', foot: ['gran', 0.2] });
  on(a, face(P[0], P[1], -1), (w) => { a.box(DARK, w * 0.8, 1.2, 0.02, 0, 0.24, 0.0); for (let i = 0; i < 4; i++) { const u = -w * 0.33 + i * w * 0.22; a.cyl(T, 0.12, 0.14, 1.26, 10, u, 0.2, 0.14).box(T, 0.36, 0.08, 0.36, u, 1.46, 0.14).box(T, 0.38, 0.08, 0.38, u, 0.14, 0.14); } a.pane('door', 0.5, 0.7, 0, 0.2, 0.03); for (const s of [-1, 1]) a.pane('tall', 0.5, 0.9, s * w * 0.22, 0.3, 0.03); });
  on(a, face(P[2], P[1]), (w) => a.front({ w, bays: 6, floors: [{ h: 1.6, pane: 'tall', arch: 1, pw: 0.52, ph: 0.7, foot: 0.18, hood: T }] }));
}
const NORTON = [[126.38, 105.94], [124.08, 102.23], [113.07, 109.01], [115.37, 112.72]];
function norton(a, { lite }) {
  const M = METAL + 0x8d9498, y0 = 1.7, H = 13.0; a.prism('gran', grow(NORTON, -0.3), 0, 0.79, null).prism('cwD', grow(NORTON, -0.5), 0.79, y0, null); a.mass('cwD', NORTON, y0, [{ h: H - y0 }], { min: 99, parapet: 0.12, pc: 0x6d7478, roof: 'white' }); a.facade(NORTON, y0, 0.62, [{ h: H - y0 }], { pier: [M, 0.05, 0.05, 0] });
  if (!lite) for (let i = 1; i < 16; i++) a.band(0x5d6569, NORTON, y0 + i * 0.706 - 0.03, 0.05, 0.03); a.band(M, NORTON, y0 - 0.06, 0.14, 0.05); a.facade(NORTON, 0.8, 2.2, [{ h: 0.9 }], { pier: [0x6d7478, 0.2, 0.12, 0] });
  for (const [x, z] of [[119.4, 106.6], [121.6, 105.2]]) a.plant(x, H, z, 1.7, 1.3, 0.5, 0.551);
}
function nortonGarage(a) { const P = [[111.7, 107.1], [114.9, 112.2], [126.2, 105.2], [123.6, 100.9], [118.0, 104.3], [117.3, 103.3]]; a.prism('gran', P, 0, 0.8, 'pave'); a.rim(0xa9a59b, P, 0.8, 0.16, 0.08); on(a, face(P[0], P[1]), (w) => { for (let i = 0; i < 3; i++) a.pane('roll', 1.3, 0.6, -w / 2 + (i + 0.5) * w / 3, 0.04, 0.03); }); for (const [x, z] of [[116.6, 105.8], [118.8, 104.6], [115.4, 107.4]]) a.box('gran', 0.7, 0.24, 0.7, x, 0.8, z, 0.551, 0x5a4a38).bush(x, 0.98, z, 0.34); }

// ---- Third and Cherry: the Arctic Building (1916) with a walrus between every two windows of its third floor, its room under a dome; the
// Pacific Building's white ribs (1971); the garage of 1919 and the open deck behind them ----
const ARC = [[156.44, 100.58], [153.92, 102.14], [157.3, 107.6], [157.55, 108.15], [158.1, 108.25], [163.7, 104.85], [162.3, 102.5], [158.94, 104.6]];
/** A walrus's head of terra cotta over its shield, blue flutes under it. */
function walrus(a, u, lite) {
  const y = 1.86; a.disc(0xc98f68, 0.1, u, y + 0.28, 0.05, 0, lite ? 6 : 10); for (const s of [-1, 0, 1]) a.box(s ? 0x8fb8b4 : 0xd8cfbc, 0.05, 0.22, 0.05, u + s * 0.055, y, 0.03); a.box(0xddd4c0, 0.24, 0.05, 0.08, u, y - 0.05, 0.03);
  a.ball(0xe4dac4, 0.085, u, y + 0.47, 0.1, lite ? 4 : 6, 1, 0.9, 1.1); if (lite) return; a.ball(0xd8ccb2, 0.06, u, y + 0.43, 0.17, 5, 1.35, 0.8, 0.8); for (const s of [-1, 1]) a.limb(0xf6f1e2, [u + s * 0.035, y + 0.42, 0.2], [u + s * 0.03, y + 0.22, 0.2], 0.018, 0.006, 4);
}
function arctic(a, { lite }) {
  const T = 0xeee8d8, F = { h: 0.72, pane: 'greenSash', pw: 0.56, ph: 0.64, foot: 0.2, hood: T, sill: T }, floors = [{ h: 0.98 }, { h: 0.76, pane: 'greenSash', n: 3, pw: 0.8, ph: 0.68, foot: 0.14 }, { h: 0.82, ...F, ph: 0.6 }, ...Array(5).fill(F), { ...F, h: 0.66 }], H = floors.reduce((s, f) => s + f.h, 0);
  a.prism('terra', ARC, 0, H, null).cap('gravel', ARC, H).rim('terra', ARC, H, 0.16, 0.2); const hall = [[156.5, 100.6], [159.8, 98.6], [162.2, 102.5], [158.9, 104.5]]; a.mass('buff', hall, 0, [{ h: 1.0, pane: 'factory', pw: 0.5, ph: 0.6 }, { h: 0.9, pane: 'factory', pw: 0.5, ph: 0.6 }], { bay: 1.4, parapet: 0.16 }); a.cyl('conc', 1.5, 1.55, 0.3, 20, 159.5, 1.9, 101.7).dome('verd', 1.5, 0.5, 159.5, 2.2, 101.7, lite ? 10 : 20, 3).ball(LAMP, 0.16, 159.5, 2.76, 101.7, 6);
  const f = [face(ARC[1], ARC[2]), face(ARC[4], ARC[5]), face(ARC[0], ARC[1]), face(ARC[5], ARC[6]), face(ARC[6], ARC[7]), face(ARC[7], ARC[0])]; // the last sides look into the court
  f.forEach((q, k) => on(a, q, (w) => {
    const n = Math.max(1, Math.round(w / 0.78)); a.front({ w, bays: n, floors: k < 2 ? floors : floors.map((g) => ({ ...g, pane: g.h > 0.9 ? null : 'sashDk', n: 1, pw: 0.4 })) }); if (k > 1) return;
    for (let i = 0; i < 4; i++) { const B = w / 4, u = -w / 2 + (i + 0.5) * B; a.pane('shop', B * 0.84, 0.66, u, 0.08, 0.03); a.quad(0x2f86b0, [u - B * 0.44, 0.7, 0.5], [u + B * 0.44, 0.7, 0.5], [u + B * 0.44, 0.94, 0.03], [u - B * 0.44, 0.94, 0.03]).quad(0x246a8c, [u + B * 0.44, 0.7, 0.5], [u - B * 0.44, 0.7, 0.5], [u - B * 0.44, 0.94, 0.03], [u + B * 0.44, 0.94, 0.03]); }
    for (let i = 0; i <= n; i++) walrus(a, Math.max(-w / 2 + 0.14, Math.min(w / 2 - 0.14, -w / 2 + i * w / n)), lite); if (!lite) for (let i = 0; i < n; i++) a.ball(LAMP, 0.045, -w / 2 + (i + 0.5) * w / n, H + 0.2, 0.36, 4);
    if (k === 1) { a.at(0.4, 0, 0, 0, () => { a.box(T, 1.3, 1.02, 0.24, 0, 0, 0.08); for (const s of [-1, 1]) a.cyl(T, 0.07, 0.08, 0.84, 8, s * 0.42, 0.08, 0.26); a.pane('door', 0.5, 0.7, 0, 0.06, 0.21); a.steps('gran', 0.9, 0.06, 0.16, 1, 0, 0.3); if (!lite) a.text('ARCTIC BUILDING', 0.1, 0, 0.88, 0.21, 0, 0x4a4438, { deep: 0.015, thin: true }); }); }
  }));
  for (const [y, h, k] of [[0.96, 0.05, 0.05], [1.68, 0.1, 0.12], [H - 0.14, 0.12, 0.14], [H, 0.12, 0.34]]) a.band(T, ARC, y, h, k); if (!lite) a.band(0xd8cfbb, ARC, H - 0.28, 0.06, 0.05); a.flag(157.9, H, 107.2, 1.9, 'us', 0.4);
}
function pacific(a, { lite }) {
  const P = [[154.0, 102.02], [150.4, 96.2], [154.23, 93.84], [157.83, 99.65]], H = 17.4, n = lite ? 8 : 22; a.prism('cwD', grow(P, -0.12), 0, H - 1.0, null); a.prism('white', P, H - 1.0, 1.0, 'white').rim('white', P, H, 0.18, 0.14); a.facade(P, 0, 0.5, [{ h: H - 1.0 }], { pier: [0xe4e2da, 0.24, 0.12, 0] }); for (let i = 1; i < n; i++) a.band(0xb9b7b0, grow(P, -0.12), 1.4 + i * (H - 2.4) / n, 0.2, 0.03); a.box(DARK, 2, 0.06, 2, 153.6, H, 98.4, 0.554).plant(153.6, H + 0.06, 98.4, 2.0, 1.6, 0.5, 0.554);
  a.mass('white', [[154.36, 93.9], [156.1, 92.7], [159.7, 98.4], [157.9, 99.6]], 0, [{ h: 1.0, pane: 'shop', pw: 0.8, ph: 0.7, foot: 0.05 }, ...Array(5).fill({ h: 0.66, pane: 'office', pw: 0.7, ph: 0.6 })], { bay: 1.3, parapet: 0.15 });
}
function centralGarage(a, { lite }) { const P = [[156.3, 92.7], [162.4, 88.95], [165.9, 94.6], [159.85, 98.3]]; a.mass('buff', P, 0, [{ h: 0.8, pane: 'roll', pw: 0.72, ph: 0.8, foot: 0.02 }, ...Array(4).fill({ h: 0.62, pane: 'factory', pw: 0.72, ph: 0.64, foot: 0.18 })], { bay: 1.4, parapet: 0.24, cornice: [0xd0b68a, 0.12, 0.1], pier: [0xa8824e, 0.2, 0.05, 0] }); if (!lite) cars(a, [[159, 93.4, 0.55, 0xd8d6cf], [161.6, 92, 0.55, 0x2f4a6a], [163, 94, 0.55, 0x8f2f2a]], 3.29); }
function openDeck(a, { lite }) { const P = [[160.9, 98.5], [166.2, 95.2], [169.5, 100.6], [164.2, 103.9]]; a.prism('conc', P, 0, 0.5, 'gravel'); a.rim(0xaaa69b, P, 0.5, 0.18, 0.08); const C = [0x33383b, 0xd8d6cf, 0x2f4a6a, 0x9a9d9c, 0x8f2f2a, 0x5a6a4a, 0xc9b48a]; if (!lite) cars(a, C.map((c, i) => [162.4 + (i % 4) * 1.35 + (i > 3 ? 1.4 : 0), 99.0 - (i % 4) * 0.84 + (i > 3 ? 2.6 : 0), 0.553, c]), 0.51); }

// ---- Second and Cherry: the Dexter Horton (1924), three light courts open to the south; the two halls behind it; the Hoge (1911); the Alaska (1904) ----
const DEX = [[141.31, 118.75], [143.74, 117.26], [141.14, 113.04], [142.19, 112.4], [144.79, 116.62], [147.22, 115.14], [144.62, 110.91], [145.65, 110.28], [148.25, 114.5], [150.44, 113.16], [147.84, 108.94], [148.83, 108.33], [151.43, 112.55], [153.86, 111.07], [149.86, 104.58], [137.32, 112.27]];
function dexter(a, { lite }) {
  const O = [DEX[0], DEX[13], DEX[14], DEX[15]], T = 0xeae4d4, f = { h: 0.74, pane: 'sashDk', pw: 0.44, ph: 0.62, foot: 0.2, line: lite ? 0 : 0xcfc8b6, lh: 0.03, lo: 0.03 };
  a.mass('terra', O, 0, [{ h: 1.15, pane: 'shop', pw: 0.72, ph: 0.76, foot: 0.05, line: T, lh: 0.08, lo: 0.12 }, { h: 0.75, pane: 'sashDk', n: 3, pw: 0.74, ph: 0.66, foot: 0.14 }], { bay: 1.45, pier: [T, 0.26, 0.09, 0], parapet: 0.14, cornice: [T, 0.14, 0.16], skip: (i) => i === 2 });
  const y = a.mass('terra', DEX, 1.9, [...Array(9).fill(f), { ...f, h: 0.8, line: T, lh: 0.1, lo: 0.14 }, { ...f, h: 0.76 }], { bay: 0.78, skip: (i, l) => i === 14 || l < 1.6, pier: [T, 0.14, 0.05, 0], parapet: 0.2, cornice: [T, 0.18, 0.2] });
  for (const i of [2, 6, 10]) on(a, face(DEX[i], DEX[i + 1]), (w) => a.front({ w, bays: 1, y: 1.9, floors: Array(11).fill({ h: 0.74, pane: 'sashDk', pw: 0.5, ph: 0.6 }) }));
  // the bare wall over the neighbours, and its name
  on(a, face(DEX[14], DEX[15], 1), (w) => { a.front({ w, bays: 9, y: 4.4, floors: Array(8).fill({ h: 0.74, pane: 'sash', pw: 0.2, ph: 0.5, foot: 0.25 }) }); a.box(0x1f2f4f, 7.4, 0.66, 0.06, 1.2, y - 1.02, 0.05); a.text('DEXTER HORTON BUILDING', 0.42, 1.2, y - 0.9, 0.08, 0, WHITE, { deep: 0.02, thin: true, bold: 0.12 }); });
  for (const [x, z] of [[140.6, 113.6], [146.2, 109.0], [150.0, 107.4]]) a.plant(x, y, z, 1.5, 1.1, 0.4, 0.55); on(a, face(DEX[15], DEX[0]), (w) => { a.box(T, 1.7, 1.5, 0.2, 0, 0, 0.06); a.arch(DARK, 0.9, 1.16, 0, 0.06, 0.17, 0, 10).hood(METAL + 0xa8842f, 0.9, 1.16, 0, 0.06, 0.16, 0, 0.08, 0.04, 10); a.pane('door', 0.62, 0.66, 0, 0.06, 0.19); });
}
function chamber(a, { lite }) {
  const P = [[146.14, 98.7], [149.7, 104.5], [143.75, 108.13], [140.19, 102.32]], T = 0xb5907a; a.mass('rose', P, 0, [{ h: 2.8 }], { min: 99, parapet: 0.1, roof: 'gravel', foot: ['gran', 0.14] });
  on(a, face(P[0], P[1], -1), (w) => { for (let i = 0; i < 3; i++) { const u = (i - 1) * w * 0.31; a.arch(DARK, 1.35, 1.12, u, 0.08, 0.03, 0, 12).hood(T, 1.35, 1.12, u, 0.08, 0.02, 0, 0.16, 0.08, 12); a.pane(i === 1 ? 'door' : 'shop', 0.9, 0.62, u, 0.08, 0.04); } a.box(T, w, 0.08, 0.12, 0, 1.4, 0.04); for (let i = 0; i < 6; i++) { const u = -w / 2 + (i + 0.5) * w / 6; for (const s of [-1, 1]) a.pane('sashDk', 0.24, 0.42, u + s * 0.15, 1.52, 0.03).arch('sashDk', 0.24, 0.46, u + s * 0.15, 2.06, 0.03, 0, 6); a.hood(T, 0.56, 0.52, u, 2.04, 0.02, 0, 0.06, 0.05, 8); } if (!lite) for (let i = 0; i < 22; i++) a.box(T, 0.1, 0.13, 0.1, -w / 2 + (i + 0.5) * w / 22, 2.62, 0.04); });
  // the great room's roof behind, a terrace toward Third Avenue
  a.at(144.95, 2.8, 103.43, 0.551, () => { a.gable('slate', 3.7, 6.6, 0.62, -1.5, 0.02, 0, 0, 0.05, 'rose'); a.plant(1.7, 0.02, 1.1, 1.3, 1.0, 0.3); if (!lite) { a.box('gran', 2.2, 0.03, 2.4, 1.9, 0.02, -1.7, 0, 'pave'); for (const [x, z] of [[1.0, -2.6], [2.8, -2.6], [2.8, -0.8]]) a.bush(x, 0.1, z, 0.22); } });
}
function unitedWay(a) {
  const P = [[139.1, 102.9], [142.8, 108.75], [137.5, 111.98], [133.92, 106.15]], T = 0xd8ceb8; a.mass('lime', P, 0, [{ h: 1.0, pane: 'tall', pw: 0.5, ph: 0.72, foot: 0.12, line: T }, { h: 0.9, pane: 'sashDk', pw: 0.4, ph: 0.6, foot: 0.16 }], { bay: 1.15, cornice: [T, 0.18, 0.18], parapet: 0.24, roof: 'white', foot: ['gran', 0.16] }); a.at(138.47, 1.92, 107.5, 0.55, () => { a.box(WHITE, 2.9, 0.12, 2.9); a.hip('cwC', 2.7, 2.7, 0.9, 0, 0.12, 0, 0, 0); });
}
const HOG = [[129.2, 121.78], [130.85, 120.78], [131.39, 121.66], [133.04, 120.65], [132.52, 119.81], [135.09, 118.24], [137.09, 121.5], [131.23, 125.09]];
function hoge(a, { lite }) {
  const T = 0xc2ab94, f = { h: 0.68, pane: 'pair', pw: 0.56, ph: 0.56, foot: 0.2, sill: CREAM }; a.prism('rose', HOG, 0, 2.2, null); a.facade(HOG, 0, 1.05, [{ h: 1.0, pane: 'tall', pw: 0.62, ph: 0.76, foot: 0.12 }, { h: 0.58, pane: 'pair', pw: 0.62, ph: 0.7, foot: 0.1, line: T, lh: 0.12, lo: 0.2 }, { h: 0.62, pane: 'pair', pw: 0.56, ph: 0.62, foot: 0.16 }], { pier: [T, 0.28, 0.1, 0], min: 1.6 }); a.band(T, HOG, 2.14, 0.2, 0.24);
  a.prism('taupe', HOG, 2.2, 8.16, null); a.facade(HOG, 2.2, 1.05, Array(12).fill(f), { min: 1.6 }); a.prism('rose', HOG, 10.36, 2.0, null); a.facade(HOG, 10.36, 1.05, [{ h: 0.6, pane: 'pair', pw: 0.5, ph: 0.6, line: T, lh: 0.1, lo: 0.18 }, { h: 0.62, ...f, h: 0.62 }, { ...f, h: 0.62 }], { min: 1.6 }); a.band(T, HOG, 10.3, 0.12, 0.12).band(T, HOG, 12.2, 0.12, 0.2).band(T, HOG, 12.34, 0.16, 0.42); a.cap('white', HOG, 12.36).rim('rose', HOG, 12.36, 0.22, 0.2);
  // the brackets under the cornice, with a lion's head between
  if (!lite) for (const [p, q] of [[HOG[7], HOG[6]], [HOG[6], HOG[5]]]) on(a, face(p, q), (w) => { const n = Math.round(w / 0.36); for (let i = 0; i < n; i++) a.box(T, 0.12, 0.3, 0.26, -w / 2 + (i + 0.5) * w / n, 12.04, 0.1); });
  a.plant(133.6, 12.36, 121.8, 1.5, 1.1, 0.4, 0.55); a.limb(IRON, [136.4, 12.5, 121.2], [136.4, 14.2, 121.2], 0.03, 0.01, 4);
}
const ALA = [[143.7, 122.2], [149.15, 118.8], [150.58, 121.05], [149.1, 121.95], [150.2, 123.7], [151.7, 122.8], [152.95, 124.75], [147.42, 128.2]];
function alaska(a, { lite }) {
  const T = 0xefe8d6, f = { h: 0.72, pane: 'sash', n: 2, pw: 0.62, ph: 0.62, foot: 0.18, sill: T }; const y = a.mass('cream', ALA, 0, [{ h: 1.0, pane: 'shop', pw: 0.8, ph: 0.74, foot: 0.06 }, { h: 0.74, pane: 'sash', n: 3, pw: 0.76, ph: 0.66, foot: 0.12, line: T, lh: 0.12, lo: 0.16 }, ...Array(11).fill(f), { ...f, h: 0.66, line: T }], { bay: 0.98, min: 1.6, pier: [0xe2d9c4, 0.14, 0.05, 1.74], parapet: 0.2, roof: 'gravel' });
  a.band(T, ALA, y - 0.74, 0.1, 0.12).band(T, ALA, y - 0.06, 0.12, 0.2).band(METAL + 0x9fb8a4, ALA, y + 0.06, 0.14, 0.4); if (!lite) for (const [p, q] of [[ALA[0], ALA[7]], [ALA[1], ALA[0]]]) on(a, face(p, q, 1), (w) => { const n = Math.round(w / 0.9); for (let i = 0; i <= n; i++) a.disc(T, 0.13, -w / 2 + i * w / n, y - 0.4, 0.07, 0, 8); });
  a.box('cream', 1.7, 0.7, 2.6, 147.2, y, 124.0, 0.55); a.plant(149.6, y, 124.6, 1.2, 1.0, 0.35, 0.55);
}
const COL = [[97.1, 106.9], [103.0, 103.4], [110.7, 115.9], [104.9, 119.5]];
function colman(a, { lite }) {
  const T = 0xb9ae98, V = METAL + 0x5f8a76, y0 = 1.95, H = 5.6; a.mass('gran', COL, 0, [{ h: 1.1, pane: 'shop', pw: 0.76, ph: 0.74, foot: 0.05, line: T, lh: 0.1, lo: 0.1 }, { h: 0.85, pane: 'pair', pw: 0.62, ph: 0.64, foot: 0.18, line: T, lh: 0.1, lo: 0.12 }], { bay: 1.3, parapet: 0.01, pier: [0x8f8a7f, 0.24, 0.06, 0] });
  a.prism('brick', COL, y0, H - y0, null); a.facade(COL, y0, 1.3, [{ h: 0.92, pane: 'pair', pw: 0.6, ph: 0.64, foot: 0.16, hood: T }, { h: 0.9, pane: 'pair', pw: 0.6, ph: 0.64, foot: 0.16, hood: T }, { h: 0.9, pane: 'pair', pw: 0.6, ph: 0.64, foot: 0.16, hood: T, line: T, lh: 0.1, lo: 0.1 }, { h: 0.86, pane: 'pair', pw: 0.6, ph: 0.6, foot: 0.16 }], { pier: ['brick', 0.3, 0.05, 0] });
  a.band(V, COL, H, 0.14, 0.44).band(V, COL, H - 0.12, 0.12, 0.16); a.cap('white', COL, H + 0.02).rim(V, COL, H + 0.1, 0.1, 0.1); if (!lite) for (let i = 0; i < 4; i++) on(a, face(COL[i], COL[(i + 1) % 4], -1), (w) => { const n = Math.round(w / 0.42); for (let k = 0; k < n; k++) a.box(V, 0.1, 0.18, 0.34, -w / 2 + (k + 0.5) * w / n, H - 0.18, 0.2); });
  // its two light wells, the plant, and along First Avenue the canopy of iron and glass
  for (const [x, z] of [[101.4, 109.2], [104.8, 114.6]]) a.box(DARK, 2.4, 0.03, 1.5, x, H + 0.03, z, 0.555); a.plant(105.4, H + 0.03, 110.0, 1.8, 1.2, 0.5, 0.555).plant(107.6, H + 0.03, 115.0, 1.6, 1.2, 0.5, 0.555);
  on(a, face(COL[1], COL[2], -1), (w) => { a.both('cwC', [-w * 0.32, 0.9, 0.86], [w * 0.32, 0.9, 0.86], [w * 0.32, 1.02, 0.04], [-w * 0.32, 1.02, 0.04]); a.box(IRON, w * 0.64, 0.14, 0.05, 0, 0.8, 0.86); if (!lite) for (let i = 0; i <= 8; i++) a.bar(IRON, [-w * 0.32 + i * w * 0.08, 0.95, 0.84], [-w * 0.32 + i * w * 0.08, 1.5, 0.04], 0.025); a.text('COLMAN BUILDING', 0.2, 0, 1.13, 0.05, 0, METAL + 0xc9a24a, { deep: 0.04 }); });
}

// ---- The old Federal Office Building (1932): red brick on a stone foot, every pier and corner under a stepped cap of cream terra cotta as if
// it had snowed; two wings and a front that climbs to its middle; a yard behind, roofed over, with arches to Western Avenue ----
function federalOffice(a, { lite }) {
  const Z = 0xe2d8c2, AL = METAL + 0xc4c9cb, y0 = 1.5, f = 0.74;
  // one body: R its plan, from y to H, the bays of its open sides with brick piers and pale panels under the windows, and the cap
  const body = (R, y, H, sides) => {
    a.prism('brick', R, y, H - y, 'gravel');
    for (const i of sides) on(a, face(R[i], R[(i + 1) % 4], -1), (w) => {
      const c = 0.62, n = Math.max(1, Math.round((w - 2 * c) / 1.02)), b = (w - 2 * c) / n, k = Math.max(1, Math.round((H - y - 0.62) / f)), g = (H - y - 0.62) / k;
      for (let q = 0; q < n; q++) { const u = -w / 2 + c + (q + 0.5) * b; a.box(AL, b * 0.6, k * g - 0.1, 0.03, u, y + 0.06, 0.01); for (let r = 0; r < k; r++) (r === k - 1 ? a.arch('tall', b * 0.6, g * 0.86, u, y + r * g + 0.14, 0.04, 0, 6, 0.16) : a.pane('pair', b * 0.6, g * 0.62, u, y + r * g + 0.24, 0.04)); }
      a.box(Z, w - 2 * c, 0.34, 0.07, 0, H - 0.3, 0.02);
      for (let q = 0; q <= n; q++) { const u = -w / 2 + c + q * b; a.box('brick', b * 0.26, H - y - 0.5, 0.14, u, y, 0.04); a.box(Z, b * 0.3, 0.86, 0.18, u, H - 0.68, 0.05); if (!lite) a.box(Z, b * 0.14, 0.24, 0.17, u, H - 0.92, 0.05).box(Z, b * 0.17, 0.2, 0.13, u, H + 0.18, 0.05); }
      // the corners: a broad cap with the brick showing through it in steps
      for (const s of [-1, 1]) { const u = s * (w / 2 - c * 0.45); a.box(Z, c * 0.9, 1.05, 0.12, u, H - 0.72, 0.02).box(Z, c * 0.6, 0.18, 0.14, u, H + 0.33, 0.02); if (!lite) a.box('brick', c * 0.5, 0.34, 0.05, u, H - 0.74, 0.07).box('brick', c * 0.24, 0.62, 0.05, u, H - 0.74, 0.073).box('brick', c * 0.38, 0.14, 0.05, u, H - 0.26, 0.071); }
    });
  };
  a.at(90.55, 0, 97.7, 0.546, () => {
    const q = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], X = 7.0, V = 6.65, stone = (R, sides, h, pane) => { a.prism('lime', R, 0, h, null); a.facade(R, 0, 1.15, [{ h: h * 0.55, pane, pw: 0.5, ph: 0.68, foot: 0.12 }, { h: h * 0.45, pane: 'sashDk', pw: 0.44, ph: 0.66, foot: 0.16 }], { skip: (i) => !sides.includes(i), min: 1 }); a.band(0xd0c4ac, R, h - 0.08, 0.14, 0.08); };
    const N = q(-X, 3.8, -V, -3.1), S = q(-X, 3.8, 3.0, V), E = q(3.8, X, -V, V); stone(N, [0, 3], y0, 'tall'); stone(S, [2, 3], y0, 'tall'); stone(E, [0, 1, 2], y0, 'tall');
    body(N, y0, 6.0, [0, 2, 3]); body(S, y0, 6.0, [0, 2, 3]); body(E, y0, 6.3, [0, 1, 2, 3]); body(q(4.0, X - 0.02, -4.4, 4.4), 6.3, 7.4, [0, 1, 2, 3]); body(q(4.1, X - 0.04, -2.3, 2.3), 7.4, 8.4, [0, 1, 2, 3]);
    // the stepped top of the middle, the chimneys, the flag
    for (const [w, d, y, h] of [[2.5, 3.2, 8.4, 0.34], [2.1, 2.5, 8.74, 0.26], [1.6, 1.7, 9.0, 0.22]]) a.box('terra', w, h, d, 5.4, y, 0); for (const v of [-3.6, 3.6]) a.box('terra', 0.5, 0.8, 0.7, 4.7, 7.4, v).box(DARK, 0.3, 0.02, 0.44, 4.7, 8.2, v); a.flag(5.4, 9.22, 0, 1.7, 'us', 0.5);
    for (const v of [-4.9, 4.9]) a.box('buff', 1.3, 0.7, 1.4, -2.6, 6.0, v, 0, 'white');
    // the yard's roof and the wall on Western Avenue
    a.prism('gran', q(-X + 0.02, 1.5, -3.1, 3.0), 0, 2.3, 'white').band(0xd0c4ac, q(-X + 0.02, 1.5, -3.1, 3.0), 2.18, 0.16, 0.06); a.prism('gran', q(1.5, 3.8, -3.1, 3.0), 0, 1.3, 'gravel'); a.plant(-2.2, 2.3, 0, 1.6, 1.3, 0.5);
    a.at(-X, 0, 0, -PI / 2, () => { for (let i = 0; i < 5; i++) { const u = -2.4 + i * 1.2; a.arch(DARK, 0.92, 0.92, u, 0.04, 0.03, 0, 8, 0.2).pane('sashDk', 0.42, 0.62, u, 1.26, 0.03); } });
    // First Avenue's door between two lamps of bronze
    const G = METAL + 0xa8802f; a.at(X, 0, 0, PI / 2, () => { a.box('lime', 2.6, 1.72, 0.2, 0, 0, 0.1); for (const s of [-1, 0, 1]) a.pane('door', 0.5, 0.94, s * 0.72, 0.08, 0.21); a.text('FEDERAL OFFICE BUILDING', 0.14, 0, 1.3, 0.21, 0, 0x4a4438, { deep: 0.02, thin: true }); a.steps('gran', 2.7, 0.08, 0.2, 2, 0, 0.24); if (!lite) for (const s of [-1.55, 1.55]) { a.box('gran', 0.3, 0.16, 0.3, s, 0, 0.32).cyl(G, 0.03, 0.05, 0.4, 6, s, 0.16, 0.32).cyl(G, 0.14, 0.05, 0.16, 8, s, 0.5, 0.32); for (let k = 0; k < 3; k++) a.limb(G, [s + Math.cos(k * 2.1) * 0.08, 0.16, 0.32 + Math.sin(k * 2.1) * 0.08], [s + Math.cos(k * 2.1) * 0.13, 0.64, 0.32 + Math.sin(k * 2.1) * 0.13], 0.014, 0.014, 4); a.ball(LAMP, 0.09, s, 0.7, 0.32, 6); } });
  });
}
// ---- The old Federal Reserve Bank (1950): four storeys of plain limestone; since 2022 seven of glass set over them on a dark gap ----
function federalReserve(a, { lite }) {
  const K = 0x2a2e30, T = 0xb8ab98, y0 = 3.5; a.at(100.93, 0, 69.84, 0.564, () => {
    const R = rect(5.9, 13.0), G = rect(6.2, 13.3); a.prism('pearl', R, 0, y0, K).band(K, R, y0 - 0.05, 0.08, 0.05); a.prism(K, rect(5.2, 12.3), y0, 0.3, null).box(K, 6.16, 0.04, 13.26, 0, y0 + 0.27, 0); a.prism('cwC', G, y0 + 0.3, 4.9, 'white').rim(0x9fb0b2, G, y0 + 5.2, 0.12, 0.1); a.facade(G, y0 + 0.3, 0.52, [{ h: 4.9 }], { pier: [METAL + 0x9fb0b2, 0.025, 0.03, 0] });
    if (!lite) for (let i = 1; i < 7; i++) a.band(METAL + 0x7f9294, G, y0 + 0.3 + i * 0.7, 0.03, 0.02); a.band(K, G, y0 + 0.24, 0.1, 0.02); a.box('cwD', 2.6, 0.5, 6.2, -0.2, y0 + 5.2, 0.6, 0, 'white'); a.plant(-1.8, y0 + 5.2, 4.6, 1.4, 1.4, 0.4); if (!lite) a.box('deck', 4.4, 0.03, 2.6, 0.2, y0 + 5.2, -4.8);
    const win = (w, n, W, pw) => { for (let r = 1; r < 4; r++) for (let i = 0; i < n; i++) a.pane('office', pw, 0.44, -W / 2 + (i + 0.5) * W / n, 0.72 + (r - 1) * 0.84 + 0.2, 0.02); };
    // Second Avenue and the alley: twelve windows a floor between fins; the ends: three
    for (const s of [1, -1]) a.at(s * 2.95, 0, 0, s * PI / 2, () => { win(13, 12, 11.2, 0.62); for (let i = 0; i <= 12; i++) a.box(T, 0.1, 2.56, 0.12, -5.6 + i * 11.2 / 12, 0.8, 0.04); a.box(T, 11.4, 0.08, 0.14, 0, 0.74, 0.04).box(T, 11.4, 0.08, 0.14, 0, 3.34, 0.04); for (let i = 0; i < 10; i++) if (s < 0 || Math.abs(i - 4.5) > 1) a.pane('sashDk', 0.26, 0.34, -5 + i * 1.11, 0.22, 0.02); if (s > 0) { a.box(K, 1.9, 0.66, 0.05, 0, 0.02, 0.02); for (const k of [-0.5, 0.5]) a.pane('door', 0.6, 0.56, k, 0.03, 0.06); } });
    for (const s of [1, -1]) a.at(0, 0, s * 6.5, s > 0 ? 0 : PI, () => { win(5.9, 3, 5.0, 0.74); for (let i = 0; i < 3; i++) a.pane('sashDk', 0.6, 0.42, -1.67 + i * 1.67, 0.16, 0.02); });
  });
}
/** Its terrace toward Madison Street: walls of red granite, hedges, and at the corner the black block a bronze Adam stands on (wanted: Botero's). */
function reserveTerrace(a) { const Q = 0x6a4a44; a.at(100.93, 0, 69.84, 0.564, () => { a.box('gran', 5.6, 0.24, 0.42, -0.1, 0, 6.72, 0, 0x5a4a38); a.box(Q, 5.7, 0.28, 0.07, -0.1, 0, 6.95); for (let i = 0; i < 6; i++) if (i !== 5) a.bush(-2.4 + i * 0.86, 0.26, 6.74, 0.17); a.box(0x17191b, 0.32, 0.3, 0.32, 2.4, 0.24, 6.74); }); }

const F = 0.551;
export const HIGH = [
  { id: 'seattle_central_library', name: 'Seattle Central Library', fixed: true, x: 147.85, z: 40.45, rot: 0.555, w: 14.2, d: 14.0, h: 11.6, make: library, hp: 330, tint: 0x8a9aa4 },
  there('henry_m_jackson_federal_building', 'Henry M. Jackson Federal Building', [105.35, 86.91, F, 9.0, 9.0], 30, federal, { hp: 340, tint: 0xcbbba0, rooms: 'offices' }),
  there('federal_plaza', null, [108.6, 91.8, F, 7.4, 1.8], 0.8, federalPlazaAt, { minor: true, soft: true, map: false, hp: 14, tint: 0x8f5f4a }),
  there('exchange_building', 'Exchange Building', [115.95, 97.92, 0.552, 10.5, 3.5], 17.2, exchange(false), { hp: 230, tint: 0xb59a70, rooms: 'offices', lots: ['b117'] }),
  there('exchange_wing', null, [112.46, 101.89, 0.552, 7.4, 7.0], 12.6, exchange(true), { hp: 190, tint: 0xb59a70, rooms: 'offices', map: false, is: 'exchange_building' }),
  there('bank_of_california', null, [119.43, 99.58, 0.553, 6.4, 3.6], 2.3, bankOfCalifornia, { hp: 60, tint: 0xcfc5ae, rooms: 'halls', map: false }),
  there('norton_building', 'Norton Building', [119.72, 107.47, F, 12.8, 4.3], 13.5, norton, { hp: 220, tint: 0x5d6569, rooms: 'offices', lots: ['b1008'] }),
  there('norton_garage', null, [115.4, 107.2, F, 6.0, 5.0], 1.3, nortonGarage, { hp: 60, tint: 0x96928b, map: false }),
  there('arctic_building', 'Arctic Building', [158.9, 103.5, 0.553, 6.9, 7.4], 7.3, arctic, { hp: 150, tint: 0xe2dccb, rooms: 'hotel', lots: ['b33'] }),
  there('pacific_building', null, [155.05, 97.27, 0.554, 6.5, 6.9], 17.8, pacific, { hp: 260, tint: 0xdedcd4, rooms: 'offices', map: false }),
  there('grand_central_garage', null, [161.2, 93.6, 0.551, 6.6, 6.4], 3.6, centralGarage, { hp: 90, tint: 0xbd9d72, map: false }),
  there('third_avenue_deck', null, [165.2, 99.5, 0.553, 6.0, 6.0], 0.9, openDeck, { hp: 40, tint: 0xaaa69b, map: false }),
  there('dexter_horton_building', 'Dexter Horton Building', [145.59, 111.67, 0.55, 14.5, 7.5], 10.6, dexter, { hp: 230, tint: 0xe2dccb, rooms: 'offices', lots: ['b155', 'b639', 'b640'] }),
  there('chamber_of_commerce_building', null, [144.95, 103.43, F, 6.8, 6.8], 3.4, chamber, { hp: 80, tint: 0xb5907a, rooms: 'halls', map: false }),
  there('united_way_building', null, [138.38, 107.46, F, 6.1, 6.8], 2.3, unitedWay, { hp: 70, tint: 0xcfc5ae, rooms: 'offices', map: false }),
  there('federal_office_building', 'Federal Office Building', [90.5, 97.6, 0.546, 13.9, 13.0], 9.4, federalOffice, { hp: 230, tint: 0x8c4633, rooms: 'offices', lots: ['b229', 'b1655', 'b1656'] }),
  there('old_federal_reserve_bank_building', 'Old Federal Reserve Bank Building', [100.93, 69.84, 0.564, 5.9, 13.0], 9.2, federalReserve, { hp: 200, tint: 0xb8ab98, rooms: 'offices', lots: ['b342'] }),
  there('federal_reserve_terrace', null, [104.46, 75.5, 0.564, 5.5, 0.4], 0.6, reserveTerrace, { minor: true, soft: true, map: false, hp: 14, tint: 0x6a4a44 }),
  there('hoge_building', 'Hoge Building', [133.14, 121.64, 0.55, 6.8, 3.8], 12.8, hoge, { hp: 170, tint: 0x8a7763, rooms: 'offices', lots: ['b144'] }),
  there('alaska_building', 'Alaska Building', [148.33, 123.48, 0.553, 6.4, 7.1], 11, alaska, { hp: 170, tint: 0xd8cbab, rooms: 'hotel', lots: ['b179', 'b1035'] }),
  there('colman_building', 'Colman Building', [104.0, 111.4, 0.555, 6.3, 14.3], 6, colman, { hp: 180, tint: 0x8c4633, rooms: 'offices', lots: ['b287'] }),
];
/** The federal plaza's beds, along its foot. */
function federalPlazaAt(a, o) { a.at(108.6, 0, 91.8, 0.551, () => federalPlaza(a, o)); }
/** The brick of that plaza, between the tower and its two streets. */
export function HIGH_GROUND(a) { a.cap(0x9c7460, [[104.5, 95.2], [115.3, 88.8], [110.5, 80.6], [107.9, 81.6], [111.6, 87.7], [111.2, 89.1], [104.6, 93.1]], 0.066); }
