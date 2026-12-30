// Seattle's south end: the ballpark with its roof rolled off over the tracks, the football stadium under its two arches with the
// Event Center behind it, the two railway stations and the gate of Chinatown. Each stand of a stadium is a building of its own: one
// goes in over the field and brings them down one after another. Measured on the aerial photograph of 2025 and OpenStreetMap's
// outlines (OpenStreetMap contributors, ODbL 1.0), and written in the map's own units. How the rows are read: seattleLandmarks.js.
import { METAL, SHINY, GLOW, ringOf, rect, grow } from './seattleKit.js';
import { decks, cars } from './seattleDowntown.js';
import { here, there } from './seattleShore.js';

const PI = Math.PI, WHITE = 0xe9e7e0, CREAM = 0xe0d6c0, DARK = 0x1d2224, IRON = METAL + 0x33383b, CONC = 0xb5b2a9, CONW = 0xa4a29a, LAMP = GLOW + 0xffe9b0, SOFF = 0x4a5052, LIME = 0xd6cbb2;
const lerp = (a, b, t) => a + (b - a) * t, hump = (t) => 4 * t * (1 - t);

// ---- stands: strips run along a line ----
/** The line: P: [x, z, k] with the field on its right hand going down the list; n0, n1: which way out at its two ends. Each point's own way out, k times as long. */
function line(P, n0, n1) {
  const O = P.slice(1).map((q, i) => { const p = P[i], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); return [-dz / l, dx / l, l]; });
  let u = 0;
  return P.map((p, i) => {
    const a = O[i - 1] || O[0], b = O[i] || O[i - 1]; let nx = a[0] + b[0], nz = a[1] + b[1], l = Math.hypot(nx, nz), k = p[2] ?? 1; nx /= l; nz /= l; k /= Math.max(0.6, nx * a[0] + nz * a[1]);
    const e = !i ? n0 : i === P.length - 1 ? n1 : null; if (e) { l = Math.hypot(...e); nx = e[0] / l; nz = e[1] / l; k = p[2] ?? 1; }
    if (i) u += O[i - 1][2]; return { x: p[0], z: p[1], nx: nx * k, nz: nz * k, u };
  });
}
const spot = (f, d, y) => [f.x + f.nx * d, y, f.z + f.nz * d];
/** Strips [stuff, d0, y0, d1, y1] along it, d out from the line: one going up shows to the field, one going out to the sky, down to the street, in to the ground. */
function sweep(a, F, prof) {
  for (const [c, d0, y0, d1, y1] of prof) for (let i = 0; i + 1 < F.length; i++) {
    const [p, q] = [F[i], F[i + 1]], A0 = spot(p, d0, y0), A1 = spot(p, d1, y1), B0 = spot(q, d0, y0), B1 = spot(q, d1, y1), u = 200 - q.u;
    if (y1 < y0) a.quad(c, A1, B1, B0, A0, p.u); else a.quad(c, B0, A0, A1, B1, u);
  }
}
/** The two ends of a stand closed: [stuff, [d, y] x 4]. */
const ends = (a, F, list, which = [0, F.length - 1]) => { for (const i of which) for (const [c, ...Q] of list) a.both(c, ...Q.map(([d, y]) => spot(F[i], d, y))); };
/** fn(at(d, y), i) every step or so along it. */
function along(F, step, fn) {
  let n = 0;
  for (let i = 0; i + 1 < F.length; i++) {
    const p = F[i], q = F[i + 1], m = Math.max(1, Math.round((q.u - p.u) / step));
    for (let k = i ? 1 : 0; k <= m; k++) { const t = k / m, f = { x: lerp(p.x, q.x, t), z: lerp(p.z, q.z, t), nx: lerp(p.nx, q.nx, t), nz: lerp(p.nz, q.nz, t) }; fn((d, y) => spot(f, d, y), n++, f); }
  }
}
/** What make builds flat, facing +z, laid on a surface: fn(x, y, z) -> its place. n: which way it then looks. */
function drape(a, make, fn, n = [0, 1, 0]) {
  const B = a.a, i0 = B.pos.length, o = a.t; a.t = [1, 0, 0, 0, 0]; make(a); a.t = o; const [c, s, X, Y, Z] = o;
  for (let i = i0; i < B.pos.length; i += 3) { const [x, y, z] = fn(B.pos[i], B.pos[i + 1], B.pos[i + 2]); B.pos[i] = X + x * c + z * s; B.pos[i + 1] = Y + y; B.pos[i + 2] = Z - x * s + z * c; B.nor[i] = n[0] * c + n[2] * s; B.nor[i + 1] = n[1]; B.nor[i + 2] = -n[0] * s + n[2] * c; }
}
/** A flat spot, a flat strip, on the ground. */
const flatStrip = (a, c, p, q, w, y) => { const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), u = -dz / l * w / 2, v = dx / l * w / 2; a.quad(c, [p[0] + u, y, p[1] + v], [q[0] + u, y, q[1] + v], [q[0] - u, y, q[1] - v], [p[0] - u, y, p[1] - v]); };
/** The part of a ring between x0 and x1 (k 0) or z0 and z1 (k 1). */
const slice = (R, k, lo, hi) => { const cut = (P, at, s) => { const o = []; P.forEach((p, j) => { const q = P[(j + 1) % P.length], g = (p[k] - at) * s, h = (q[k] - at) * s; if (g >= 0) o.push(p); if (g * h < 0) { const t = g / (g - h); o.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); return o; }; return cut(cut(R, lo, 1), hi, -1); };

// ---- T-Mobile Park (1999): green steel over brick and stone, the plate at the south-west; its three roofs stand rolled away on the east ----
const PAD = 0x1d4a3a, GREEN = METAL + 0x2f4f47, LEDS = 0x18222b, ROOFC = 0x8f9597;
const BOWL = [[PAD, 0, 0, 0, 0.24], ['seatG', 0.05, 0.24, 4.3, 1.72], [CONW, 4.3, 1.72, 4.9, 1.72], [DARK, 4.9, 1.72, 4.9, 2.3], [SOFF, 4.9, 2.3, 3.8, 2.3], [LEDS, 3.8, 2.3, 3.8, 2.56], ['seatG', 3.8, 2.56, 5.4, 3.1], ['cwD', 5.4, 3.1, 5.4, 3.62], [SOFF, 5.4, 3.62, 4.8, 3.62], [PAD, 4.8, 3.62, 4.8, 3.92],
  ['seatG', 4.8, 3.92, 9.0, 6.2], [CONW, 9.0, 6.2, 9.0, 6.5], [CONW, 9.0, 6.5, 9.25, 6.5], ['ribG', 9.25, 6.5, 9.25, 4.6], [CONW, 9.25, 4.6, 8.2, 3.72], [CONW, 8.2, 3.72, 8.2, 3.4], [DARK, 8.2, 3.4, 8.2, 2.55], ['conc', 8.2, 2.55, 8.2, 1.45], [DARK, 8.2, 1.45, 8.2, 0.7], ['conc', 8.2, 0.7, 8.2, 0]];
const BOWL_END = [[CONW, [0, 0], [8.2, 0], [8.2, 1.72], [0, 0.24]], [CONW, [3.8, 2.3], [8.2, 2.3], [8.2, 3.62], [3.8, 2.56]], [CONW, [4.8, 3.62], [8.2, 3.72], [9.25, 4.6], [4.8, 3.92]], [CONW, [4.8, 3.92], [9.25, 4.6], [9.25, 6.5], [9.0, 6.2]]];
/** The steel behind: columns, raking struts, the canopy with its lattice edge. */
function ballSteel(a, F, canopy) {
  if (canopy) {
    sweep(a, F, [['seamW', 6.8, 7.12, 10.0, 6.92], [SOFF, 10.0, 6.84, 6.8, 7.04], [GREEN, 6.8, 7.02, 6.8, 7.14], [GREEN, 10.0, 6.94, 10.0, 6.8]]);
    along(F, a.lite ? 3.4 : 1.7, (at, i) => { a.bar(GREEN, at(9.1, 5.9), at(9.1, 6.95), 0.09); a.bar(GREEN, at(6.9, 6.98), at(9.95, 6.8), 0.06, 0.1); if (!a.lite) { a.limb(GREEN, at(9.25, 5.0), at(10.0, 6.75), 0.045, 0.045, 4); a.limb(GREEN, at(7.2, 6.95), at(9.0, 6.1), 0.04, 0.04, 4); } });
    let last = null; if (!a.lite) { along(F, 0.85, (at, i) => { const p = at(10.02, i % 2 ? 6.9 : 6.35); if (last) a.limb(GREEN, last, p, 0.035, 0.035, 3); last = p; }); let b = null; along(F, 3, (at) => { const p = at(10.02, 6.33); if (b) a.limb(GREEN, b, p, 0.05, 0.05, 4); b = p; }); }
  }
  along(F, a.lite ? 3.4 : 1.7, (at) => { a.bar(GREEN, at(9.25, 0), at(9.25, 4.8), 0.16); if (a.lite) return; a.limb(GREEN, at(9.25, 3.4), at(8.2, 2.2), 0.05, 0.05, 4); a.limb(GREEN, at(9.27, 4.7), at(9.27, 6.45), 0.045, 0.045, 4); });
  if (a.lite) return; for (const y of [2.2, 3.2]) { let b = null; along(F, 3, (at) => { const p = at(9.25, y); if (b) a.bar(GREEN, b, p, 0.07, 0.14); b = p; }); }
}
const LF = [[145.9, 366.5, 0.62], [145.1, 371.2, 0.86], [142.9, 377.0, 0.97], [141.6, 382.4]], HP = [[141.6, 382.4], [141.75, 386.8], [143.7, 389.5], [147.6, 390.2]], RL = [[147.6, 390.2], [153, 390.1], [158.6, 389.2], [163.0, 388.6, 0.98]], RF = [[165.0, 388.0, 0.82], [166.3, 379, 0.82], [165.0, 374.0, 0.82]], CF = [[164.9, 373.2], [162.6, 370.4], [157.7, 367.5]], BP = [[157.4, 366.3], [146.6, 366.3]];
const STREET = (o = {}) => [{ h: 1.05, pane: 'greenSash', arch: 1, pw: 0.62, ph: 0.76, foot: 0.06, line: LIME, lh: 0.1, lo: 0.14, ...o }, { h: 1.0, n: 2, pane: 'greenSash', pw: 0.62, ph: 0.6, sill: LIME }];
const brickRow = (a, R, h = 2.2) => a.mass('brick', R, 0, STREET(), { bay: 1.75, h, foot: ['lime', 0.9], pier: [0x7a3b2b, 0.2, 0.05, 0], cornice: [LIME, 0.16, 0.12], parapet: 0.22, roof: 'pave' });
const dugout = (a, x, z, ry) => a.at(x, 0, z, ry, () => { a.box(DARK, 3.0, 0.24, 0.5, 0, 0, 0, 0, PAD).box(PAD, 3.1, 0.07, 0.62, 0, 0.24, 0).box(0x7a5a3a, 2.7, 0.05, 0.08, 0, 0.05, 0.27); });
const pole = (a, x, z) => a.limb(SHINY + 0xf0c81e, [x, 0, z], [x, 2.6, z], 0.045, 0.045, 5).box(SHINY + 0xf0c81e, 0.03, 1.6, 0.2, x, 0.8, z);

function ballWest(a) {
  const F = line(LF, [-0.55, -0.83], [-1, 0]); sweep(a, F, BOWL); ends(a, F, BOWL_END, [0]); ballSteel(a, F, true); dugout(a, 142.2, 380.6, PI / 2 + 0.2); pole(a, 146.0, 366.4);
  brickRow(a, [[128.6, 374.2], [133.0, 374.2], [132.9, 382.4], [128.6, 382.4]]); brickRow(a, [[128.5, 362.4], [131.2, 362.4], [131.2, 374.2], [128.6, 374.2]], 2.05); a.plant(129.8, 2.06, 366, 1.2, 3, 0.4).plant(130.6, 2.2, 378.6, 1.4, 2.2, 0.4);
  // the north gate: a bow of steel with the park's name over a row of turnstiles, a tower of stairs behind it
  const G = [132.6, 139.0]; for (const x of G) a.box('lime', 0.5, 1.7, 0.5, x, 0, 362.2).ball(LAMP, 0.12, x, 1.85, 362.2, 6);
  const bow = (t) => [lerp(G[0], G[1], t), 1.6 + 1.0 * hump(t), 362.2]; for (let i = 0; i < 10; i++) { a.limb(GREEN, bow(i / 10), bow((i + 1) / 10), 0.05, 0.05, 4); a.limb(GREEN, [bow(i / 10)[0], 1.5, 362.2], [bow((i + 1) / 10)[0], 1.5, 362.2], 0.03, 0.03, 4); a.limb(GREEN, bow(i / 10), [bow(i / 10)[0], 1.5, 362.2], 0.02, 0.02, 3); }
  a.text('T-MOBILE PARK', 0.42, 135.8, 1.72, 362.15, PI, WHITE, { deep: 0.06, bold: 0.1 }).text('LEFT FIELD', 0.2, 135.8, 1.28, 362.15, PI, 0xd8b45a, { deep: 0.04 }); for (let i = 0; i < 9; i++) a.box(GREEN, 0.05, 1.1, 0.5, 133.2 + i * 0.65, 0, 362.6);
  a.mass('ribG', rect(2.4, 2.4, 136.2, 366.0), 0, Array(5).fill({ h: 1.2, pane: 'louver', pw: 0.7, ph: 0.4, foot: 0.3 }), { bay: 2.4, pier: [0x2f4f47, 0.16, 0.05, 0], parapet: 0.2, cornice: [0x2f4f47, 0.14, 0.1] });
}
function ballPlate(a, { lite }) {
  const F = line(HP, [-1, 0], [0, 1]); sweep(a, F, BOWL); ballSteel(a, F, true); dugout(a, 141.6 + 1.0, 384.4, PI / 2);
  // the backstop's net, the press box's lit row
  if (!lite) for (const [x, z] of [[142.2, 387.2], [143.0, 388.6], [144.3, 389.4], [146, 389.7]]) a.limb(IRON, [x, 0, z], [x, 2.0, z], 0.025, 0.025, 4);
  brickRow(a, [[128.6, 382.4], [132.9, 382.4], [133.4, 391.2], [128.4, 391.2]]);
  // the rotunda at First and Edgar Martinez: a quarter drum of brick over stone, tall lights, the name over the doors
  const X = 133.2, Z = 395.6, r = 4.8, n = 8, arc = (R, t) => [X - Math.cos(t) * R, Z + Math.sin(t) * R], R = [[X + 1.6, Z + r], [X + 1.6, 391.2], [X - r, 391.2], ...Array.from({ length: n + 1 }, (_, i) => arc(r, i / n * PI / 2))];
  a.mass('brick', R, 0, [{ h: 1.15, pane: 'door', pw: 0.7, ph: 0.72, foot: 0.02, line: LIME, lh: 0.14, lo: 0.18 }, { h: 1.75, pane: 'greenSash', arch: 1, pw: 0.62, ph: 0.76, foot: 0.12, hood: LIME, ht: 0.06, legs: false }, { h: 0.5 }], { bay: 0.95, foot: ['lime', 1.1], pier: [LIME, 0.1, 0.05, 0], cornice: [LIME, 0.22, 0.22], parapet: 0.3, roof: 'pave' });
  // (on a plain course of brick over the piers, which are as pale as the letters)
  for (let i = 0; i < 12; i++) { const [p, q] = [arc(r + 0.115, 0.17 + i * 0.103), arc(r + 0.115, 0.17 + (i + 1) * 0.103)]; a.quad('brick', [p[0], 2.88, p[1]], [q[0], 2.88, q[1]], [q[0], 3.3, q[1]], [p[0], 3.3, p[1]]); }
  const S = [...'T-MOBILE PARK']; S.forEach((ch, i) => { if (ch === ' ') return; const t = 0.26 + i / (S.length - 1) * 1.05, [x, z] = arc(r + 0.12, t); a.text(ch, 0.34, x, 2.92, z, Math.atan2(-Math.cos(t), Math.sin(t)), SHINY + 0xf2ead6, { deep: 0.06, bold: 0.11 }); });
  if (!lite) { for (let i = 0; i <= 6; i++) { const [x, z] = arc(4.1, i / 6 * PI / 2), [u, v] = arc(2.6, i / 6 * PI / 2); a.bar(GREEN, [x, 3.4, z], [x, 4.4, z], 0.08); a.bar(GREEN, [x, 4.4, z], [u, 4.4, v], 0.06, 0.1); } for (const q of [2.6, 3.3, 4.1]) for (let i = 0; i < 6; i++) { const [x, z] = arc(q, i / 6 * PI / 2), [u, v] = arc(q, (i + 1) / 6 * PI / 2); a.bar(GREEN, [x, 4.46, z], [u, 4.46, v], 0.05); } for (const t of [0.3, 0.8, 1.3]) { const [x, z] = arc(r + 0.55, t); a.limb(IRON, [x, 0, z], [x, 0.9, z], 0.02, 0.02, 4).ball(LAMP, 0.07, x, 0.96, z, 5); } }
  brickRow(a, [[134.8, 398.2], [147.6, 398.6], [147.6, 401.6], [134.8, 401.6]]); rails(a, 136, 147.6);
}
/** The roof's southern track, on top of the street front. */
const rails = (a, x0, x1, z = 401.0, y = 2.42) => { a.box('conc', x1 - x0, 0.3, 0.6, (x0 + x1) / 2, y - 0.2, z); for (const s of [-0.16, 0.16]) a.box(METAL + 0x8d9294, x1 - x0, 0.05, 0.05, (x0 + x1) / 2, y + 0.1, z + s); };
function ballSouth(a) {
  const F = line(RL, [0, 1], [0.12, 1]); sweep(a, F, BOWL); ends(a, F, BOWL_END, [F.length - 1]); ballSteel(a, F, true); dugout(a, 149.6, 389.5, 0.02); pole(a, 163.4, 388.0);
  brickRow(a, [[147.6, 398.6], [163.6, 398.0], [163.6, 401.6], [147.6, 401.6]]); rails(a, 147.6, 163.6);
}
function ballRight(a) {
  const F = line(RF, [1, 0.1], [1, 0]); sweep(a, F, BOWL); ends(a, F, BOWL_END); ballSteel(a, F, false);
  a.mass('ribG', rect(0.9, 14, 173.6, 381), 0, [{ h: 1.3, pane: 'roll', pw: 0.6, ph: 0.8, foot: 0.02 }, { h: 1.1, pane: 'louver', pw: 0.8, ph: 0.5 }, { h: 1.1, pane: 'office', pw: 0.8, ph: 0.5 }, { h: 1.1, pane: 'louver', pw: 0.8, ph: 0.5 }], { bay: 1.75, pier: [0x2f4f47, 0.18, 0.07, 0], parapet: 0.12, cornice: [0x2f4f47, 0.16, 0.1] });
}
function ballCenter(a, { lite }) {
  // center field: the batter's eye, the terrace over it, bleachers, and the board: 201 ft by 57
  const F = line(CF, [0.86, -0.5], [0.3, -0.95]); sweep(a, F, [[PAD, 0, 0, 0, 0.24], [0x2a3a34, 0.05, 0.24, 0.5, 0.24], [0x20352c, 0.5, 0.24, 0.5, 1.5], ['pave', 0.5, 1.5, 2.0, 1.5], [CONW, 2.0, 1.5, 2.0, 1.7], ['seatG', 2.0, 1.7, 5.2, 3.2], [CONW, 5.2, 3.2, 5.2, 3.45], ['ribG', 5.3, 3.45, 5.3, 0]]); ends(a, F, [[CONW, [0.5, 0], [5.3, 0], [5.3, 1.5], [0.5, 1.5]], [CONW, [2.0, 1.5], [5.3, 1.5], [5.3, 3.45], [2.0, 1.7]]]);
  if (!lite) for (let i = 0; i < 9; i++) { const t = i / 8, x = lerp(164.4, 159.2, t), z = lerp(370.6, 367.0, t); a.box(0x8a6a44, 0.3, 0.02, 0.3, x, 1.72, z).limb(IRON, [x, 1.5, z], [x, 1.72, z], 0.015, 0.015, 3); }
  a.at(168.2, 0, 367.5, -0.895, () => {
    a.box(0x1a1f22, 12.4, 3.7, 0.36, 0, 4.0, 0).box(GREEN, 12.7, 0.14, 0.5, 0, 7.7, 0).box(GREEN, 12.7, 0.14, 0.5, 0, 3.88, 0); a.quad(GLOW + 0x16365c, [-6, 4.25, 0.2], [6, 4.25, 0.2], [6, 7.5, 0.2], [-6, 7.5, 0.2]);
    a.text('SEATTLE', 1.25, 0, 5.75, 0.2, 0, GLOW + 0xe8f2f4, { deep: 0.02, bold: 0.1, thin: 1 }).text('T-MOBILE PARK', 0.5, 0, 5.0, 0.2, 0, GLOW + 0x6fc0c8, { deep: 0.02, thin: 1 }); for (let i = 0; i < 10; i++) a.quad(GLOW + 0x2c6aa0, [-5.2 + i * 1.06, 4.4, 0.215], [-4.4 + i * 1.06, 4.4, 0.215], [-4.4 + i * 1.06, 4.75, 0.215], [-5.2 + i * 1.06, 4.75, 0.215]);
    for (const x of [-5, -1.7, 1.7, 5]) { a.bar(GREEN, [x, 0, -0.3], [x, 7.6, -0.3], 0.26); a.bar(GREEN, [x, 0, -1.2], [x, 6.4, -0.4], 0.16); } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) a.bar(GREEN, [s * (5 - i * 3.3), 4, -0.32], [s * (1.7 - i * 3.3), 7.6, -0.32], 0.08);
  });
}
function ballNorth(a, { lite }) {
  const F = line(BP, [0, -1], [0, -1]); sweep(a, F, [[PAD, 0, 0, 0, 0.24], [PAD, 0, 0.24, 0.05, 0.24], [PAD, 0.05, 0.24, 0.05, 0], [LEDS, 1.95, 0, 1.95, 1.2], [CONW, 1.95, 1.2, 1.95, 1.45], ['seatG', 1.95, 1.45, 4.45, 2.8], [CONW, 4.45, 2.8, 4.45, 3.0], [CONW, 4.45, 3.0, 4.6, 3.0], ['ribG', 4.6, 3.0, 4.6, 1.4], ['lime', 4.6, 1.4, 4.6, 0]]);
  ends(a, F, [[CONW, [1.95, 0], [4.6, 0], [4.6, 3], [1.95, 1.45]]]); a.quad(GLOW + 0x3a2c14, [147.4, 0.5, 364.37], [156.6, 0.5, 364.37], [156.6, 1.1, 364.37], [147.4, 1.1, 364.37]); if (!lite) for (const [s, x] of [['SEATTLE', 149.4], ['VISITORS', 154.4]]) a.text(s, 0.24, x, 0.68, 364.38, 0, GLOW + 0xffc060, { deep: 0.02, thin: 1 });
  // the bullpens, side by side under the bleachers: two mounds, two plates
  a.quad(0x4a7a3c, [146.6, 0.05, 366.24], [157.4, 0.05, 366.24], [157.4, 0.05, 364.36], [146.6, 0.05, 364.36]); a.box(PAD, 0.1, 0.5, 1.86, 152, 0, 365.3); for (const x of [147.9, 151.2, 153, 156.4]) a.lathe(0xa8683f, [[0.44, 0.05], [0.12, 0.13]], 10, x, 0, 365.3).box(WHITE, 0.03, 0.02, 0.12, x, 0.13, 365.3);
  // the bleachers' bow of steel with the name, seen from the plate and from the street
  const B = 361.95, n = lite ? 8 : 14, top = (t) => 5.0 + 1.0 * hump(t), px = (t) => lerp(147.2, 156.8, t);
  for (const x of [147.2, 150.4, 153.6, 156.8]) a.bar(GREEN, [x, 0, B], [x, top((x - 147.2) / 9.6), B], 0.16);
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; a.limb(GREEN, [px(t0), top(t0), B], [px(t1), top(t1), B], 0.06, 0.06, 4); a.limb(GREEN, [px(t0), 4.3, B], [px(t1), 4.3, B], 0.06, 0.06, 4); a.limb(GREEN, [px(t0), i % 2 ? top(t0) : 4.3, B], [px(t1), i % 2 ? 4.3 : top(t1), B], 0.035, 0.035, 3); }
  a.box(0x2a4a42, 7.2, 0.8, 0.1, 152, 3.4, B); a.text('T-MOBILE PARK', 0.5, 152, 3.55, B + 0.05, 0, WHITE, { deep: 0.05, bold: 0.1 }).text('T-MOBILE PARK', 0.5, 152, 3.55, B - 0.05, PI, WHITE, { deep: 0.05, bold: 0.1 }); rails(a, 146.6, 157.4, 361.9, 3.1);
}
/** The three roofs, together over the tracks: four bowed trusses, the panels hung between them, on wheels. */
const RZ = [361.2, 401.8], RXN = 170.2, RXS = 164.3, BAY = 5.3, rx = (i, t) => lerp(RXN, RXS, t) + BAY * i, rz = (t) => lerp(RZ[0], RZ[1], t), skinY = (t) => 6.5 + 5.0 * hump(t), beamY = (t) => 7.2 + 7.0 * hump(t), hemY = (t) => 6.3 + 3.2 * hump(t);
function ballRoof(a, { lite }) {
  const n = lite ? 10 : 18, m = lite ? 10 : 16;
  for (let p = 0; p < 3; p++) { const up = p === 1 ? 0.22 : 0, f = (s, t) => [rx(p + s, t), skinY(t) + up, rz(t)]; a.surf('ribG', f, 1, n, 5.3, 6, true); a.surf(SOFF, (s, t) => [rx(p + s, t), skinY(t) - 0.2 + up, rz(t)], 1, n); }
  for (let i = 0; i < n; i++) { const t = i / n, q = (i + 1) / n; for (const [k, s] of [[0, 0], [3, 1]]) { const P = [[rx(k, t), hemY(t), rz(t)], [rx(k, q), hemY(q), rz(q)], [rx(k, q), skinY(q) + 0.1, rz(q)], [rx(k, t), skinY(t) + 0.1, rz(t)]]; a.both(ROOFC, ...(s ? [P[1], P[0], P[3], P[2]] : P)); } }
  for (let i = 0; i < 4; i++) {
    const top = (t) => [rx(i, t), beamY(t), rz(t)], low = (s, t) => [rx(i, t) + s * 0.55, skinY(t) + 0.12, rz(t)], G = METAL + 0x46524f;
    for (let k = 0; k < m; k++) { const t0 = k / m, t1 = (k + 1) / m, tm = (t0 + t1) / 2; for (const s of [-1, 1]) { a.limb(G, low(s, t0), low(s, t1), 0.09, 0.09, 4); a.limb(G, low(s, t0), top(tm), 0.055, 0.055, 3); a.limb(G, top(tm), low(s, t1), 0.055, 0.055, 3); } if (k) a.limb(G, top(tm - 1 / m), top(tm), 0.11, 0.11, 4); if (!lite) a.limb(G, low(-1, t0), low(1, t0), 0.04, 0.04, 3); }
    // its legs, trucks and the piers the tracks run on
    for (const [t, z, s] of [[0, 361.55, 1], [1, 401.3, -1]]) { const x = rx(i, t), e = low(0, t); for (const d of [-0.9, 0.9]) { a.bar(G, [x + d, 2.75, z], [x, e[1], e[2]], 0.24, 0.24); a.bar(G, [x + d, 2.75, z], [x, 8.1, rz(t + s * 0.05)], 0.14, 0.14); } a.box(SHINY + 0x3a6a5c, 2.3, 0.34, 0.5, x, 2.42, z); if (!lite) for (let w = 0; w < 5; w++) a.cyl(IRON, 0.13, 0.13, 0.12, 8, x - 0.88 + w * 0.44, 2.24, z); a.box('conc', 0.62, 2.1, 0.62, x, 0, z); }
  }
  for (const z of [361.55, 401.3]) { const [x0, x1] = z < 380 ? [168.6, 186.8] : [163.7, 181.4]; a.box('conc', x1 - x0, 0.3, 0.7, (x0 + x1) / 2, 2.0, z); for (const s of [-0.16, 0.16]) a.box(METAL + 0x8d9294, x1 - x0, 0.05, 0.05, (x0 + x1) / 2, 2.3, z + s); }
  // the name on the roof, read from the west, and on its eastern hem
  if (!lite) drape(a, () => a.text('T-MOBILE PARK', 2.0, 0, 0, 0, 0, WHITE, { deep: 0.03, thin: 1, bold: 0.11, gap: 0.3 }), (x, y) => { const t = 0.5 + x / 40.6; return [rx(0.42, t) + y, skinY(t) + 0.05, rz(t)]; });
  drape(a, () => a.text('T-MOBILE PARK', 0.95, 0, 0, 0, 0, WHITE, { deep: 0.04, thin: 1, bold: 0.11, gap: 0.34 }), (x, y) => { const t = 0.5 - x / 40.6; return [rx(3, t) + 0.05, lerp(hemY(t), skinY(t), 0.28) + y, rz(t)]; }, [1, 0, 0]);
}

// ---- Lumen Field (2002): two stands under navy roofs that hang from white arches of 720 ft, the north end open to the town ----
const LX = 163.55, NAVY = 0x25365c, NAVY2 = 0x1c2a4a, PINK = 0xa85c48, PINKW = 0x9c5442, WSTEEL = METAL + 0xd8dcdd;
const WALL = [[272.8, 152.4], [275, 149.6], [279.5, 145.6], [288.4, 141.9], [293, 141.4], [298.5, 141.4], [303.5, 142.3], [308.8, 144.3], [313.6, 147.2], [318.4, 151.6]], outer = (z) => { let i = 0; while (i < WALL.length - 2 && WALL[i + 1][0] < z) i++; const [a, b] = [WALL[i], WALL[i + 1]]; return lerp(a[1], b[1], Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])))); };
const RIM = [[272.9, 151.4], [279, 144.4], [284.6, 141.6], [288.4, 140.9], [295.6, 140.6], [300.4, 140.8], [305.2, 141.9], [310, 143.8], [314.8, 146.9], [318.9, 151.2]], rim = (z) => { let i = 0; while (i < RIM.length - 2 && RIM[i + 1][0] < z) i++; const [a, b] = [RIM[i], RIM[i + 1]]; return lerp(a[1], b[1], Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])))); };
const RT = (z) => (z - 272.9) / 46, inY = (z) => 8.7 + 3.1 * hump(RT(z)), outY = (z) => 8.1 + 0.6 * hump(RT(z));
const GRAND = [[CONC, 0, 0, 0, 0.32], ['seatB', 0.05, 0.32, 5.0, 2.1], [CONW, 5.0, 2.1, 5.3, 2.1], [DARK, 5.3, 2.1, 5.3, 2.85], [SOFF, 5.3, 2.85, 4.6, 2.85], [NAVY, 4.6, 2.85, 4.6, 3.12], ['seatB', 4.6, 3.12, 6.6, 3.9], ['cwD', 6.6, 3.9, 6.6, 4.75], [SOFF, 6.6, 4.75, 5.8, 4.75], [GLOW + 0x2f6fb0, 5.8, 4.75, 5.8, 4.98], ['seatB', 5.8, 4.98, 11.9, 7.4], [CONW, 11.9, 7.4, 11.9, 7.62], [CONW, 11.9, 7.62, 12.2, 7.62], ['conc', 12.2, 7.62, 12.2, 6.7], ['conc', 12.2, 6.7, 10.4, 5.2], ['pave', 10.4, 5.06, 14.0, 5.06]];
const GRAND_END = [[CONW, [0, 0], [6.6, 0], [6.6, 2.1], [0, 0.32]], [CONW, [4.6, 2.85], [6.6, 2.85], [6.6, 3.9], [4.6, 3.12]], [CONW, [5.8, 4.75], [10.4, 5.06], [12.2, 6.7], [5.8, 4.98]], [CONW, [5.8, 4.98], [12.2, 6.7], [12.2, 7.62], [11.9, 7.4]], [CONW, [6.6, 0], [14, 0], [14, 5.06], [6.6, 5.0]]];
/** A brick front of the stadium's: tall bays between piers, in each the parapets of four decks. */
function bays(a, F, d, o = {}) {
  const { top = 5.35, pier = PINK, rail = 0xb4b4ae, step = 1.75 } = o;
  sweep(a, F, [[DARK, d - 0.45, 4.4, d - 0.45, 0], [pier, d, top, d, 4.35], [pier, d, 4.35, d - 0.45, 4.35], [pier, d - 0.2, top - 0.02, d, top - 0.02], ['conc', d, 0.95, d, 0], [CONW, d - 0.45, 0.95, d, 0.95], [pier, d - 0.2, 5.0, d - 0.2, top]]);
  for (const y of a.lite ? [1.7, 3.2] : [1.4, 2.25, 3.1, 3.95]) sweep(a, F, [[rail, d - 0.14, y + 0.3, d - 0.14, y], [rail, d - 0.4, y + 0.3, d - 0.14, y + 0.3], [CONW, d - 0.14, y, d - 0.44, y]]);
  along(F, step, (at, i, f) => { const p = at(d - 0.1, 0); a.box(pier, 0.44, 3.5, 0.34, p[0], 0.9, p[2], Math.atan2(f.nx, f.nz)); });
}
function lumenSide(e) {
  return (a, { lite }) => {
    const X = (x) => (e ? 2 * LX - x : x), o = e ? 1 : -1, zs = [279.5, 283.6, 288.4, 293, 298.5, 303.5, 308.8, 313.6], front = (z) => (z < 284 ? 157.0 : z < 288 ? 156 : z > 313 ? 157.2 : z > 308 ? 156 : 155.7);
    const P = zs.map((z) => [X(front(z)), z, (front(z) - outer(z)) / 14.2]), n = (z, s) => [o * Math.abs(front(z) - outer(z)), s]; if (e) P.reverse();
    const F = line(P, e ? n(313.6, 4.6) : n(279.5, -4.2), e ? n(279.5, -4.2) : n(313.6, 4.6)); sweep(a, F, GRAND); ends(a, F, GRAND_END); bays(a, F, 14.2, e ? { pier: 0x8b8b86, rail: WHITE } : {});
    // the raking steel under the high seats
    along(F, lite ? 4 : 2.2, (at) => { a.bar(WSTEEL, at(13.7, 5.1), at(12.3, 7.0), 0.13); a.bar(WSTEEL, at(13.7, 5.1), at(14.6, 8.0), 0.13); a.bar(WSTEEL, at(12.3, 7.4), at(14.6, 8.0), 0.09); });
    // the blocks at either end: brick, with the arch's foot on a tower of it
    for (const [z0, z1, zt, s] of [[272.8, 279.5, 274.2, -1], [318.6, 313.6, 317.4, 1]]) {
      const zc = [z0 + (s < 0 ? 0.4 : -0.2), z1], R = [[X(153.6), zc[0]], [X(outer(z0) - 0.4), zc[0]], [X(outer((z0 + z1) / 2)), (z0 + z1) / 2], [X(outer(z1)), z1], [X(153.6), z1]]; a.mass(PINKW, R, 0, [{ h: 1.0, pane: 'door', pw: 0.4, ph: 0.7, foot: 0.02 }, { h: 1.3, pane: 'factory', pw: 0.62, ph: 0.6 }, { h: 1.3, pane: 'factory', pw: 0.62, ph: 0.6 }, { h: 1.3, pane: 'factory', pw: 0.62, ph: 0.6 }], { bay: 2.2, h: 5.3, foot: [CONW, 0.95], pier: [PINK, 0.3, 0.1, 0], parapet: 0.3, roof: 'pave' });
      const T = rect(2.7, 2.3, X(151.9), zt); a.mass(PINKW, T, 5.3, [{ h: 3.1 }], { min: 99, bay: 9, parapet: 0.1, roof: CONW }); for (const y of [6.0, 6.7, 7.4]) a.band(PINK, T, y, 0.07, 0.04); a.band(CONC, T, 8.25, 0.16, 0.08);
    }
    // the roof, its letters read from outside
    const z0 = 272.9, z1 = 318.9, A = e ? [z1, z0] : [z0, z1], inX = (z) => 152.3 - 0.5 * (1 - hump(RT(z))), Y = (z, t) => lerp(outY(z), inY(z), t) + 0.32 * Math.sin(t * PI), at = (dy) => (s, t) => { const z = lerp(A[0], A[1], s); return [X(lerp(rim(z), inX(z), t)), Y(z, t) + dy, z]; }, N = lite ? 12 : 26;
    a.surf(NAVY, at(0), N, lite ? 2 : 5, 46, 11); a.surf(0xb9bfc2, at(-0.24), N, lite ? 1 : 3, 46, 11, true);
    for (let i = 0; i < N; i++) { const [u, v] = [i / N, (i + 1) / N], g = (s, t, d) => at(d)(s, t); a.quad(WHITE, g(u, 0, -0.26), g(v, 0, -0.26), g(v, 0, 0.03), g(u, 0, 0.03)); a.quad(WHITE, g(v, 1, -0.26), g(u, 1, -0.26), g(u, 1, 0.03), g(v, 1, 0.03)); if (!lite && i) for (let k = 0; k < 5; k++) a.bar(NAVY2, g(u, k / 5, 0.015), g(u, (k + 1) / 5, 0.015), 0.05, 0.03); if (!lite) a.bar(WSTEEL, g(u, 0.02, -0.3), g(u, 0.98, -0.3), 0.07, 0.1); }
    const lay = (x0, dir) => (x, y) => { const X0 = x0 + y, z = 296.4 + (e ? -x : x), t = (X0 - rim(z)) / (inX(z) - rim(z)); return [X(X0), Y(z, t) + 0.05, z]; };
    drape(a, () => a.text('LUMEN', 2.6, 0, 0, 0, 0, WHITE, { deep: 0.02, thin: 1, bold: 0.12, wide: 0.86, gap: 0.6 }), lay(146.0)); drape(a, () => a.text('FIELD', 1.5, 0, 0, 0, 0, 0x7fb6d8, { deep: 0.02, thin: 1, bold: 0.12, wide: 0.7, gap: 0.5 }), lay(143.2));
    // the arch: three tubes laced together, white, its hangers to the roof's edge; under that a bowstring
    const M = lite ? 14 : 26, za = (t) => lerp(271.0, 321.0, t), hi = (t) => [X(151.5), 8.5 + 7.3 * hump(t), za(t)], lo = (t, s) => { const z = Math.max(z0, Math.min(z1, za(t))); return [X(151.5 + s * 0.8), Math.max(8.4, inY(z) + 0.1), za(t)]; };
    for (let i = 0; i < M; i++) { const t = i / M, q = (i + 1) / M, w = 0.2 + 0.26 * hump((t + q) / 2) ** 0.5; a.bar(WHITE, hi(t), hi(q), w * 1.6, w); for (const s of [-1, 1]) a.limb(WSTEEL, lo(t, s), lo(q, s), 0.12, 0.12, 4); if (i) { for (const s of [-1, 1]) a.limb(WHITE, lo(t, s), [hi(t)[0], hi(t)[1], hi(t)[2]], 0.08, 0.08, 4); if (!lite) a.limb(WSTEEL, lo(t, -1), lo(t, 1), 0.05, 0.05, 3); } }
    const bow = (z) => inY(z) - 0.3 - 1.5 * hump(RT(z)); for (let i = 0; i < (lite ? 10 : 22); i++) { const K = lite ? 10 : 22, u = lerp(z0 + 0.6, z1 - 0.6, i / K), v = lerp(z0 + 0.6, z1 - 0.6, (i + 1) / K), m = (u + v) / 2, x = X(152.2); a.limb(WSTEEL, [x, bow(u), u], [x, bow(v), v], 0.12, 0.12, 4); a.limb(WSTEEL, [x, bow(u), u], [x, inY(m) - 0.2, m], 0.05, 0.05, 3); a.limb(WSTEEL, [x, inY(m) - 0.2, m], [x, bow(v), v], 0.05, 0.05, 3); }
    if (!lite) for (let i = 0; i < 12; i++) { const z = 280 + i * 2.95; a.box(LAMP, 0.12, 0.1, 0.9, X(152.6), inY(z) - 0.42, z); }
    if (e) { a.text('LUMEN FIELD', 0.7, ...[X(outer(291) - 0.06), 4.5, 296], PI / 2, WHITE, { deep: 0.06, bold: 0.11 }); return; }
    // the name on the brick, toward the north-west plaza
    const u = Math.atan2(F[0].nx + F[2].nx, F[0].nz + F[2].nz), w0 = spot(F[0], 14.26, 0), w1 = spot(F[2], 14.26, 0), ry = Math.atan2(-(w1[2] - w0[2]), w1[0] - w0[0]), mid = (t) => [lerp(w0[0], w1[0], t), lerp(w0[2], w1[2], t)]; void u;
    const [x1, y1] = mid(0.34), [x2, y2] = mid(0.68); a.text('LUMEN', 0.72, x1, 4.5, y1, ry, WHITE, { deep: 0.08, bold: 0.12, wide: 0.8, gap: 0.42 }).text('FIELD', 0.72, x2, 4.5, y2, ry, SHINY + 0x3f8fd0, { deep: 0.08, bold: 0.12, wide: 0.64, gap: 0.4 });
  };
}
const goal = (a, z, s) => { const Y = SHINY + 0xf2cf2a; a.limb(Y, [LX, 0, z], [LX, 0.6, z], 0.05, 0.05, 5).limb(Y, [LX, 0.6, z], [LX, 0.66, z + s * 0.4], 0.045, 0.045, 5).bar(Y, [LX - 0.56, 0.66, z + s * 0.4], [LX + 0.56, 0.66, z + s * 0.4], 0.04); for (const q of [-0.56, 0.56]) a.limb(Y, [LX + q, 0.66, z + s * 0.4], [LX + q, 2.7, z + s * 0.4], 0.022, 0.022, 4); };
function lumenNorth(a, { lite }) {
  const F = line([[170.2, 284.9], [166.4, 284.2], [160.7, 284.2], [156.9, 284.9]], [0.35, -1], [-0.35, -1]); sweep(a, F, [[CONC, 0, 0, 0, 0.32], ['seatB', 0.05, 0.32, 2.2, 1.2], [CONW, 2.2, 1.2, 2.2, 1.45], ['pave', 2.2, 1.45, 4.6, 1.45], ['conc', 4.6, 1.45, 4.6, 0]]); ends(a, F, [[CONW, [0, 0], [4.6, 0], [4.6, 1.45], [0, 0.32]]]); goal(a, 285.3, 1);
  // the bleachers: a steep fan of bare benches, screens of mesh down both flanks, the tower at its head
  const w = (t) => lerp(5.1, 1.62, t), y = (t) => lerp(1.7, 6.5, t), z = (t) => lerp(281.4, 274.3, t);
  a.quad('rib', [LX - w(0), y(0), z(0)], [LX + w(0), y(0), z(0)], [LX + w(1), y(1), z(1)], [LX - w(1), y(1), z(1)]); a.wall(CONW, w(0) * 2, 0.7, LX, 1.0, z(0) + 0.01); if (!lite) { for (let i = 1; i < 16; i++) { const t = i / 16; a.box(METAL + 0xaab0b2, w(t) * 2 - 0.3, 0.03, 0.12, LX, y(t) + 0.04, z(t)); } for (const q of [-0.34, 0.34]) a.bar(0x6d7072, [LX + w(0) * q, y(0) + 0.07, z(0)], [LX + w(1) * q, y(1) + 0.07, z(1)], 0.14, 0.05); }
  for (const s of [-1, 1]) { const n = lite ? 3 : 8, P = (t, k) => [LX + s * (w(t) + (1 - k) ** 2 * 1.5 * (1 - 0.5 * t)), lerp(0, y(t) + 0.2, k), z(t)]; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const q = [P(i / n, j / 4), P((i + 1) / n, j / 4), P((i + 1) / n, (j + 1) / 4), P(i / n, (j + 1) / 4)]; a.both('ribG', ...(s < 0 ? [q[1], q[0], q[3], q[2]] : q)); } if (!lite) for (let i = 0; i <= 8; i++) a.limb(METAL + 0x5d6466, P(i / 8, 0), P(i / 8, 1), 0.05, 0.04, 4); }
  const T = [LX, 273.1], H = 11.6, bk = 0x5e6568; for (const s of [-1, 1]) { a.box('ribG', 0.12, H - 0.5, 2.1, T[0] + s * 1.42, 0.5, T[1]); for (const q of [-1, 1]) a.box(IRON, 0.18, H, 0.18, T[0] + s * 1.42, 0, T[1] + q * 1.05); }
  a.box(0x2a2f33, 2.7, H - 0.6, 0.1, T[0], 0.4, T[1] + 0.1); a.box(IRON, 3.1, 0.7, 2.3, T[0], H - 0.1, T[1]); a.text('LUMEN FIELD', 0.26, T[0], H + 0.1, T[1] - 1.16, PI, WHITE, { deep: 0.03 });
  // four lit discs up the side toward the town
  for (const [i, c] of [0xeef0ea, 0x7ac03c, 0xf0b428, 0xeef0ea].entries()) { const y = 2.5 + i * 2.15; a.disc(GLOW + c, 0.86, T[0], y, T[1] - 0.92, PI, 20); a.disc(0x3a4043, 0.94, T[0], y, T[1] - 0.9, PI, 20); if (lite) continue; for (let k = 0; k < 8; k++) { const t = k / 8 * PI * 2; a.box(0x2c3134, 0.06, 0.2, 0.02, T[0] + Math.sin(t) * 0.55, y + Math.cos(t) * 0.55 - 0.1, T[1] - 0.94); } for (const s of [-1, 1]) a.limb(IRON, [T[0] - s * 1.3, y - 1.05, T[1] - 0.98], [T[0] + s * 1.3, y + 1.05, T[1] - 0.98], 0.035, 0.035, 3); }
  a.box(0x14181b, 2.9, 4.6, 0.16, T[0], 6.7, T[1] + 1.1); a.quad(GLOW + 0x1d4a7a, [T[0] - 1.3, 6.9, T[1] + 1.2], [T[0] + 1.3, 6.9, T[1] + 1.2], [T[0] + 1.3, 11.1, T[1] + 1.2], [T[0] - 1.3, 11.1, T[1] + 1.2]); a.text('SEATTLE', 0.36, T[0], 9.6, T[1] + 1.2, 0, GLOW + 0xe8f2f4, { deep: 0.02, thin: 1 }); a.flag(T[0], H + 0.6, T[1], 1.9, 'us', 0.6); void bk;
}
function lumenSouth(a, { lite }) {
  const F = line([[156.9, 308.7], [160.6, 309.5], [166.5, 309.5], [170.2, 308.7]], [-0.42, 1], [0.42, 1]); goal(a, 308.95, -1);
  sweep(a, F, [[CONC, 0, 0, 0, 0.32], ['seatB', 0.05, 0.32, 5.6, 2.7], [CONW, 5.6, 2.7, 5.6, 2.9], [DARK, 6.0, 2.9, 6.0, 3.7], [CONW, 5.6, 2.9, 6.0, 2.9], [SOFF, 6.0, 3.7, 5.4, 3.7], [NAVY, 5.4, 3.7, 5.4, 4.0], ['seatB', 5.4, 4.0, 8.8, 5.5], [CONW, 8.8, 5.5, 8.8, 5.8], [CONW, 8.8, 5.8, 9.1, 5.8], ['conc', 9.1, 5.8, 9.1, 5.1], ['pave', 9.1, 5.06, 10.6, 5.06]]); ends(a, F, [[CONW, [0, 0], [6, 0], [6, 2.7], [0, 0.32]], [CONW, [5.4, 3.7], [9.1, 5.1], [9.1, 5.8], [5.4, 4.0]]]); bays(a, F, 10.8);
  // the boards at its back, the name on them, and the glass between them
  a.box(0x1a1f22, 5.2, 2.6, 0.4, LX, 5.7, 318.2); a.quad(GLOW + 0x1d4a7a, [LX + 2.4, 5.95, 317.98], [LX - 2.4, 5.95, 317.98], [LX - 2.4, 8.05, 317.98], [LX + 2.4, 8.05, 317.98]); a.text('LUMEN FIELD', 0.5, LX, 6.9, 317.97, PI, GLOW + 0xe8f2f4, { deep: 0.02, thin: 1 });
  for (const s of [-1, 1]) { a.box(NAVY, 4.6, 1.5, 0.2, LX + s * 5.4, 5.6, 317.9); for (const q of [3.4, 5.4, 7.4]) a.bar(WSTEEL, [LX + s * q, 5.1, 318.8], [LX + s * q, 7.0, 318.0], 0.1); } a.mass('ribG', rect(5.6, 1.8, LX, 319.3), 5.06, [{ h: 1.5, pane: 'office', pw: 0.7 }], { bay: 1.8, parapet: 0.12 }); if (!lite) a.plant(LX - 1.2, 6.57, 319.3, 1.6, 1.0, 0.4);
}
/** The Event Center: a hall of 325,000 sq ft under a low white vault; the garage leans on its east side. */
function eventCenter(a, { lite }) {
  const R = [[143.3, 321.9], [166.9, 326.4], [162.3, 354.2], [143.3, 353.1]], H = 3.5, E = (z) => lerp(166.9, 162.3, (z - 326.4) / 27.8), zN = (x) => 321.9 + (x - 143.3) * 0.19, zS = (x) => 353.1 + (x - 143.3) * 0.058; a.prism(PINKW, R, 0.9, H - 0.9, null).prism('conc', R, 0, 0.9, null).band(PINK, R, H - 0.35, 0.35, 0.07); void E;
  a.facade(R, 0, 2.3, [{ h: 1.2, pane: 'roll', pw: 0.5, ph: 0.76, foot: 0.02 }, { h: 1.1, pane: 'factory', pw: 0.66, ph: 0.6 }], { pier: [PINK, 0.42, 0.1, 0] });
  // the vault: rises to the middle from both long sides
  const n = lite ? 10 : 20, f = (s, t) => { const x = lerp(143.3, lerp(166.9, 162.3, t), s); return [x, H + 0.05 + 1.35 * hump(s), lerp(zN(x), zS(x), t)]; }; a.surf('seamW', f, n, lite ? 1 : 3, 24, 5, true); for (const [t, s] of [[0, -1], [1, 1]]) for (let i = 0; i < n; i++) { const p = f(i / n, t), q = f((i + 1) / n, t), b = [p[0], H - 0.05, p[2]], c = [q[0], H - 0.05, q[2]]; if (s > 0) a.quad(PINKW, b, c, q, p); else a.quad(PINKW, c, b, p, q); }
  if (!lite) for (const [u, v] of [[0.2, 0.15], [0.55, 0.2], [0.78, 0.12], [0.15, 0.45], [0.5, 0.5], [0.8, 0.42], [0.8, 0.62], [0.12, 0.8], [0.45, 0.82], [0.72, 0.85]]) { const [x, y, z] = f(u, v); a.box('ribG', 2.0, 0.34, 0.6, x, y - 0.1, z, 0, 0x9a9e9e); }
  a.box(0x35506a, 0.7, 0.14, 7, 143.0, 1.12, 338).text('EVENT CENTER', 0.62, 143.18, 2.55, 338, -PI / 2, WHITE, { deep: 0.07, bold: 0.11 }); for (const z of [335, 337, 339, 341]) a.pane('door', 1.5, 0.95, 143.26, 0, z, -PI / 2);
  for (const z of [326, 331, 345, 350]) a.quad([NAVY, 0x2f6f4a][Math.round(z) % 2], [143.15, 1.3, z - 0.4], [143.15, 1.3, z + 0.4], [143.15, 2.7, z + 0.4], [143.15, 2.7, z - 0.4]);
}
function lumenGarage(a, { lite }) {
  const R = [[168.0, 325.6], [178.3, 327.0], [177.4, 331.0], [180.6, 331.6], [176.5, 353.6], [163.6, 351.6]]; decks(a, R, 3, 1.0, 0xa9a69c, null, lite); for (const [x, z] of [[176.4, 352], [178.6, 333.6]]) a.mass('conc', rect(1.7, 1.7, x, z), 0, Array(4).fill({ h: 1, pane: 'louver', pw: 0.5 }), { bay: 1.7, parapet: 0.12 });
  if (lite) return; const C = [0xb8bcbe, 0x7d2a26, 0x2f4f7a, 0xe4e4e0, 0x3a3d40, 0x5a7a5c], L = []; for (let i = 0; i < 34; i++) { const r = i % 4, k = i >> 2, z = 330 + k * 2.3; L.push([lerp(168.4, 175.2, r / 3) - (z - 328) * 0.17, z, PI / 2 - 0.17, C[(i * 7 + k) % 6]]); } cars(a, L, 3.01);
}

// ---- King Street Station (1906) and Union Station (1911) ----
const BR = 0x8a4232, GRANITE = 0xb7b0a2, OLIVE = 0x5b5f3a;
function kingStation(a, { lite }) {
  // an ell of brick on granite, a belt of cream terra-cotta under the eaves, the hipped roof of green-brown tile
  const R = [[185.0, 224.6], [188.7, 224.6], [188.7, 218.2], [193.1, 218.2], [193.1, 229.3], [185.0, 229.3]], H = 2.85;
  a.mass('brown', R, 0, [{ h: 1.3, pane: 'sash', n: 2, pw: 0.66, ph: 0.62, foot: 0.2, hood: CREAM, line: CREAM, lh: 0.06, lo: 0.08 }, { h: 1.05, pane: 'sash', n: 2, pw: 0.66, ph: 0.6, foot: 0.12, hood: CREAM, sill: CREAM }], { bay: 1.45, h: H, foot: ['gran', 0.34], pier: [0x6e4234, 0.16, 0.05, 0], roof: 'gravel', parapet: 0 });
  a.band(CREAM, R, 2.36, 0.34, 0.07).band(CREAM, R, 2.68, 0.12, 0.2); a.prism('brown', grow(R, -0.1), 2.8, 0.34, null).cap('gravel', grow(R, -0.1), 3.14).band(CREAM, grow(R, -0.1), 3.1, 0.07, 0.06);
  // the hips: one along each arm
  const rise = 1.0, y = 3.16, W = [185.3, 192.8, 224.9, 229.0], N = [189.0, 192.8, 218.5, 229.0], ro = 'olive';
  const hipped = ([x0, x1, z0, z1]) => { const w = x1 - x0, d = z1 - z0, m = Math.min(w, d) / 2, r = Math.min(rise, m * 0.62), A = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], T = w > d ? [[x0 + m, z0 + m], [x1 - m, z0 + m]] : [[x0 + m, z1 - m], [x0 + m, z0 + m]]; const q = w > d ? [[A[0], A[1], T[1], T[0]], [A[1], A[2], T[1], T[1]], [A[2], A[3], T[0], T[1]], [A[3], A[0], T[0], T[0]]] : [[A[0], A[1], T[0], T[0]], [A[1], A[2], T[1], T[0]], [A[2], A[3], T[1], T[1]], [A[3], A[0], T[0], T[1]]]; for (const [p, e, g, h] of q) a.quad(ro, [p[0], y, p[1]], [e[0], y, e[1]], [g[0], y + r, g[1]], [h[0], y + r, h[1]]); }; hipped(W); hipped(N);
  // the letters over the north front, lit red; its iron canopy, and those along the tracks and King Street
  const sx = 190.9; for (const s of [-1, 1]) a.bar(IRON, [sx + s * 1.9, 3.1, 218.25], [sx + s * 1.9, 3.5, 218.25], 0.04); a.bar(IRON, [sx - 2.0, 3.22, 218.25], [sx + 2.0, 3.22, 218.25], 0.04); a.text('KING STREET STATION', 0.24, sx, 3.27, 218.2, PI, GLOW + 0xe8583a, { deep: 0.04, bold: 0.1, wide: 0.5, gap: 0.24 });
  const shed = (x0, x1, z0, z1, h = 1.22, sup = []) => { a.box('seam', x1 - x0, 0.07, z1 - z0, (x0 + x1) / 2, h, (z0 + z1) / 2, 0, METAL + 0x8d9496); a.box(METAL + 0x3c4a42, x1 - x0 + 0.06, 0.13, z1 - z0 + 0.06, (x0 + x1) / 2, h - 0.08, (z0 + z1) / 2); for (const [x, z] of sup) a.limb(IRON, [x, 0, z], [x, h, z], 0.045, 0.035, 6).ball(IRON, 0.08, x, h - 0.12, z, 5); };
  const row = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1))); shed(188.5, 193.3, 217.1, 218.2, 1.22, row(5, (t) => [lerp(188.8, 193, t), 217.3])); shed(193.1, 194.3, 217.1, 230.5, 1.22, row(8, (t) => [194.1, lerp(217.6, 230.2, t)])); shed(184.6, 194.3, 229.3, 230.6, 1.22, row(7, (t) => [lerp(184.8, 193, t), 230.4])); shed(186.3, 187.7, 210.0, 222.4, 1.22, row(8, (t) => [186.5, lerp(210.4, 222, t)]));
  for (let i = 0; i < 3; i++) a.pane('wood', 0.7, 0.92, 189.7 + i * 1.2, 0.02, 218.17, PI).pane('wood', 0.7, 0.92, 186.0 + i * 0.9, 0.02, 229.34, 0);
  // the tower: 242 ft, after St. Mark's in Venice
  const [x, z] = [187.75, 223.6], P = (w) => rect(w, w, x, z); a.prism('gran', P(2.16), 0, 0.5, null).prism('brown', P(2.06), 0.5, 6.4, null); for (let k = 0; k < 4; k++) a.at(x, 0, z, k * PI / 2, () => { for (const u of [-0.98, 0.98]) a.box(0x5e382c, 0.12, 6.5, 0.05, u, 0.5, 1.04); for (const u of [-0.42, 0, 0.42]) { a.box(0x5e382c, 0.05, 5.6, 0.03, u, 0.9, 1.04); } for (let i = 0; i < 4; i++) a.pane('sashDk', 0.2, 0.36, i % 2 ? 0.21 : -0.21, 1.5 + i * 1.4, 1.052); });
  a.band(CREAM, P(2.06), 6.72, 0.2, 0.14).prism('brown', P(2.06), 6.9, 1.55, null); for (let k = 0; k < 4; k++) a.at(x, 0, z, k * PI / 2, () => { for (const u of [-0.56, 0, 0.56]) { a.arch('sashDk', 0.4, 1.12, u, 7.08, 1.05, 0, 7); a.hood(CREAM, 0.4, 1.12, u, 7.08, 1.03, 0, 0.07, 0.05, 7); } a.rail(CREAM, [[-1.1, 1.16], [1.1, 1.16]], 6.92, 0.2, 0.28, 0.02); });
  a.band(CREAM, P(2.06), 8.42, 0.22, 0.2).prism('brown', P(2.0), 8.6, 0.62, null).band(CREAM, P(2.0), 9.18, 0.1, 0.08).prism('brown', P(1.94), 9.26, 1.86, null);
  for (let k = 0; k < 4; k++) a.at(x, 0, z, k * PI / 2, () => { a.disc(CREAM, 0.6, 0, 10.2, 0.985, 0, 24).disc(0xf4f0e2, 0.5, 0, 10.2, 0.997, 0, 24).box(CREAM, 1.3, 0.08, 0.04, 0, 9.46, 0.98).box(CREAM, 1.3, 0.08, 0.04, 0, 10.88, 0.98); for (let i = 0; i < 12; i++) { const t = i * PI / 6, u = Math.sin(t) * 0.41, v = 10.2 + Math.cos(t) * 0.41; a.quad(0x24211e, [u - 0.02, v - 0.035, 1.004], [u + 0.02, v - 0.035, 1.004], [u + 0.02, v + 0.035, 1.004], [u - 0.02, v + 0.035, 1.004]); } a.quad(0x24211e, [-0.022, 10.17, 1.012], [0.022, 10.17, 1.012], [0.014, 10.58, 1.012], [-0.014, 10.58, 1.012]).quad(0x24211e, [-0.015, 10.18, 1.012], [0.0, 10.22, 1.012], [-0.28, 10.34, 1.012], [-0.29, 10.31, 1.012]); for (const u of [-0.9, 0.9]) a.box(CREAM, 0.14, 1.86, 0.05, u, 9.26, 0.98); });
  a.band(CREAM, P(1.94), 11.06, 0.2, 0.18); a.prism('brown', P(1.6), 11.24, 0.5, null).band(CREAM, P(1.6), 11.68, 0.1, 0.1); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.box('brown', 0.34, 0.5, 0.34, x + u * 0.86, 11.24, z + v * 0.86, 0, CREAM); a.lathe(CREAM, [[0.2, 11.74], [0.02, 12.3]], 4, x + u * 0.86, 0, z + v * 0.86, PI / 4, PI / 4 + 6.2832); }
  a.lathe(ro, [[1.22, 11.78], [0.1, 14.2]], 4, x, 0, z, PI / 4, PI / 4 + 6.2832); for (let k = 0; k < 4; k++) a.at(x, 0, z, k * PI / 2, () => a.box(CREAM, 0.34, 0.4, 0.3, 0, 12.0, 0.6).pane('sashDk', 0.2, 0.28, 0, 12.05, 0.76)); a.lathe(CREAM, [[0.12, 14.15], [0.14, 14.35], [0.02, 14.7]], 8, x, 0, z).limb(METAL + 0xc9a24a, [x, 14.6, z], [x, 14.95, z], 0.02, 0.012, 4); void lite;
}
function unionStation(a, { lite }) {
  const X = 209.93, zN = 212.9, zS = 227.05, W = 8.86, x0 = X - W / 2, x1 = X + W / 2, T = CREAM, fl = [{ h: 1.3, pane: 'sash', n: 2, pw: 0.7, ph: 0.52, foot: 0.32, hood: T }, { h: 1.1, pane: 'sash', n: 2, pw: 0.7, ph: 0.6, foot: 0.2, sill: T }, { h: 0.3 }, { h: 1.05, pane: 'sash', n: 2, pw: 0.7, ph: 0.62, foot: 0.16, sill: T }];
  // the side ranges: three storeys, a great cornice under the third, red tiles
  for (const s of [-1, 1]) { const R = rect(2.3, zS - zN - 1.9, X + s * (W / 2 - 1.15), (zN + zS) / 2 - 0.35); a.mass('brick', R, 0, fl, { bay: 1.35, h: 3.75, foot: ['terra', 0.42], pier: [0x7a3b2b, 0.1, 0.04, 0.42], parapet: 0 }); a.band(T, R, 2.38, 0.26, 0.06).band(T, R, 2.62, 0.12, 0.2).band(T, R, 3.62, 0.16, 0.2); a.at(X + s * (W / 2 - 1.15), 3.78, (zN + zS) / 2 - 0.35, 0, () => a.hip('tile', 2.3, zS - zN - 1.9, 0.5, 0, 0, 0, 0, 0.16)); }
  // the hall between them: a barrel under a low gable, the half-round light at its south end
  const c0 = X - 2.7, c1 = X + 2.7, hallR = [[c0, zN + 0.5], [c1, zN + 0.5], [c1, zS - 1.1], [c0, zS - 1.1]]; a.prism('brick', hallR, 0, 4.2, null); a.quad('seam', [c1 + 0.1, 4.2, zS - 1.0], [c1 + 0.1, 4.2, zN + 0.6], [X, 5.1, zN + 0.6], [X, 5.1, zS - 1.0]).quad('seam', [c0 - 0.1, 4.2, zN + 0.6], [c0 - 0.1, 4.2, zS - 1.0], [X, 5.1, zS - 1.0], [X, 5.1, zN + 0.6]); a.at(X, 0, (zN + zS) / 2, 0, () => { for (const s of [-1, 1]) a.quad('cwC', [s * 0.9 - 0.02, 4.82, s * 5], [s * 0.9 - 0.02, 4.82, -s * 5], [s * 0.05, 5.12, -s * 5], [s * 0.05, 5.12, s * 5]); });
  a.quad('brick', [c0, 4.2, zS - 1.1], [c1, 4.2, zS - 1.1], [X, 5.1, zS - 1.1], [X, 5.1, zS - 1.1]); a.arch('lattice', 4.4, 2.5, X, 1.75, zS - 1.07, 0, 12, 0.5); a.hood(T, 4.4, 2.5, X, 1.75, zS - 1.1, 0, 0.16, 0.1, 12, 0.5); a.mass('brick', rect(W, 1.2, X, zS - 0.6), 0, [{ h: 1.4, pane: 'sash', n: 2, pw: 0.6, ph: 0.6 }], { bay: 1.5, h: 1.6, foot: ['terra', 0.4], parapet: 0.12, cornice: [T, 0.12, 0.1] });
  // the front: a broad pavilion with a pediment of brick, the clock in it, a balustrade over the great cornice, the green iron canopy
  const f0 = X - 3.05, f1 = X + 3.05, fz = zN - 0.0, R = [[f0, zN], [f1, zN], [f1, zN + 1.4], [f0, zN + 1.4]]; a.prism('brick', R, 0.42, 3.55, null).prism('terra', R, 0, 0.42, null);
  const g = [[f0, 3.97], [f0 + 0.5, 4.35], [X, 5.25], [f1 - 0.5, 4.35], [f1, 3.97]]; for (let i = 0; i < 4; i++) { const [p, q] = [g[i], g[i + 1]]; a.quad('brick', [q[0], 3.97, zN], [p[0], 3.97, zN], [p[0], p[1], zN], [q[0], q[1], zN]).quad('brick', [p[0], 3.97, zN + 1.4], [q[0], 3.97, zN + 1.4], [q[0], q[1], zN + 1.4], [p[0], p[1], zN + 1.4]); a.quad('gravel', [p[0], p[1], zN + 1.4], [q[0], q[1], zN + 1.4], [q[0], q[1], zN], [p[0], p[1], zN]); for (const [d, h, o] of [[0, 0.1, 0.1], [-0.42, 0.16, 0.24]]) a.bar(T, [p[0], p[1] + d, zN - o / 2], [q[0], q[1] + d, zN - o / 2], o, h); }
  a.box(T, 6.3, 0.26, 0.12, X, 2.38, zN - 0.02).box(T, 6.6, 0.14, 0.36, X, 2.62, zN - 0.08); for (const [u, w] of [[-2.45, 1.0], [0, 3.0], [2.45, 1.0]]) { a.box(T, w, 0.05, 0.12, X + u, 3.12, zN - 0.12).box(T, w, 0.06, 0.12, X + u, 2.78, zN - 0.12); if (!lite) for (let i = 0; i < w / 0.13; i++) a.box(T, 0.05, 0.3, 0.05, X + u - w / 2 + 0.06 + i * 0.13, 2.84, zN - 0.12); } for (const u of [-3.05, -1.72, 1.72, 3.05]) a.box(T, 0.28, 0.42, 0.2, X + u, 2.76, zN - 0.1);
  a.disc(T, 0.42, X, 3.98, zN - 0.01, PI, 20).disc(0xf4f0e2, 0.32, X, 3.98, zN - 0.025, PI, 20); a.quad(0x24211e, [X + 0.015, 3.98, zN - 0.035], [X - 0.015, 3.98, zN - 0.035], [X - 0.015, 4.24, zN - 0.035], [X + 0.015, 4.24, zN - 0.035]).quad(0x24211e, [X, 3.965, zN - 0.035], [X, 3.995, zN - 0.035], [X - 0.2, 4.08, zN - 0.035], [X - 0.2, 4.05, zN - 0.035]);
  for (const s of [-1, 1]) { a.box('brick', 1.0, 3.96, 0.1, X + s * 2.5, 0, zN - 0.05); a.pane('sash', 0.34, 0.5, X + s * 2.5, 1.55, zN - 0.12, PI); } for (const u of [-1.35, 0, 1.35]) { a.pane('pair', 0.86, 0.66, X + u, 1.5, zN - 0.02, PI).box(T, 0.96, 0.06, 0.08, X + u, 1.46, zN - 0.03); a.pane('wood', 1.0, 1.05, X + u, 0.02, zN - 0.02, PI).box(T, 1.12, 0.1, 0.06, X + u, 1.08, zN - 0.02); }
  const V = METAL + 0x2f6b4e; a.at(X, 1.22, zN, PI, () => { a.quad(V, [-2.15, 0.02, 1.35], [2.15, 0.02, 1.35], [2.15, 0.26, 0], [-2.15, 0.26, 0]); a.box(V, 4.3, 0.13, 0.08, 0, -0.06, 1.35).box(V, 4.3, 0.05, 1.35, 0, -0.06, 0.68); for (const u of [-1.9, -0.65, 0.65, 1.9]) { a.bar(V, [u, 0.0, 1.3], [u, 0.98, 0], 0.03); a.limb(V, [u, -0.5, 0.05], [u, -0.06, 1.0], 0.035, 0.03, 4); } if (!lite) for (let i = 0; i < 24; i++) a.ball(LAMP, 0.03, -2.1 + i * 0.183, -0.02, 1.41, 4); }); a.text('UNION STATION', 0.2, X, 1.32, zN - 1.4, PI, SHINY + 0xd8b04a, { deep: 0.03, wide: 0.6, gap: 0.62 });
  for (const [i, k] of ['us', 'wa', 0x2f6fa0].entries()) a.flag(x1 - 0.5 - i * 0.62, 0, zN - 1.9, 3.0, k, PI + 0.5); a.limb(METAL + 0xc9ccd0, [X, 5.2, zN + 0.7], [X, 7.2, zN + 0.7], 0.03, 0.015, 4); void x0; void fz;
}
/** The gate of 2008 over South King Street: 45 ft, four red columns, painted beams, a roof of tiles over three. x across, the street along z in its own frame. */
function chinatownGate(a, { lite }) {
  const RED = SHINY + 0xa8231f, BLUE = 0x2a5f96, TEAL = 0x1f8a78, GOLD = SHINY + 0xd9a83c, ORG = 0xc06a34, k = 1.12, beam = (w, h, y, d, x = 0) => { a.box(BLUE, w, h, d, x, y, 0); for (const s of [-1, 1]) { a.at(x, y, s * (d / 2 + 0.004), s > 0 ? 0 : PI, () => { const n = Math.max(3, Math.round(w / 0.5)); for (let i = 0; i < n; i++) { const u = -w / 2 + w / n * (i + 0.5); a.quad([TEAL, 0xd8c890, 0x7fa06a][i % 3], [u - w / n * 0.42, h * 0.18, 0], [u + w / n * 0.42, h * 0.18, 0], [u + w / n * 0.42, h * 0.82, 0], [u - w / n * 0.42, h * 0.82, 0]); if (!lite) a.disc(i % 3 ? GOLD : 0xc8402e, h * 0.2, u, h * 0.5, 0.004, 0, 8); } }); } };
  for (const s of [-1, 1]) for (const q of [-1, 1]) { a.cyl(RED, 0.085, 0.095, 1.42 * k, 12, s * 1.62, 0.16, q * 0.27); a.lathe('conc', [[0.17, 0], [0.17, 0.1], [0.12, 0.18]], 10, s * 1.62, 0, q * 0.27); }
  beam(3.5, 0.13, 1.42, 0.3); beam(3.56, 0.24, 1.58, 0.42); for (const s of [-1, 1]) for (const q of [-1, 1]) a.at(s * 1.35, 1.24, q * 0.2, 0, () => a.quad(TEAL, [-0.26, 0.18, 0], [0.26, 0.18, 0], [s * 0.26, -0.02, 0], [s * 0.26, -0.02, 0]).quad(TEAL, [0.26, 0.18, 0], [-0.26, 0.18, 0], [s * 0.26, -0.02, 0], [s * 0.26, -0.02, 0]));
  // the lattice of red over the beams with the tablet in its middle, a painted beam on that
  for (const s of [-1, 1]) for (const x of [0.28, 0.62, 0.96, 1.3]) { a.box(RED, 0.05, 0.42, 0.34, s * x, 1.82, 0); if (x < 1.3) for (const y of [1.94, 2.06, 2.16]) a.box(RED, 0.34, 0.02, 0.3, s * (x + 0.17), y, 0); } beam(2.75, 0.2, 2.24, 0.4); for (const s of [0, PI]) a.at(0, 0, 0, s, () => a.box(BLUE, 0.4, 0.86, 0.06, 0, 1.74, 0.27).box(SHINY + 0xc8201c, 0.3, 0.76, 0.03, 0, 1.79, 0.31).text('CHINATOWN', 0.075, 0, 2.46, 0.33, 0, GOLD, { down: true, deep: 0.01, thin: 1 }));
  // brackets under each roof, three rows out
  const br = (x0, x1, y, d) => { const n = Math.max(2, Math.round((x1 - x0) / 0.3)); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); for (const s of [-1, 1]) for (let r = 0; r < (lite ? 1 : 3); r++) a.box(r % 2 ? 0x2f7fb0 : TEAL, 0.17 - r * 0.02, 0.06, 0.1, x, y + r * 0.07, s * (d + r * 0.085)); } }; br(-1.25, 1.25, 2.46, 0.2); for (const s of [-1, 1]) br(s > 0 ? 1.4 : -2.0, s > 0 ? 2.0 : -1.4, 1.86, 0.2);
  // roofs: tiles swept up at the corners, their undersides pale, a ridge with a beast at each end
  const roof = (w, d, h, x, y, s0) => { const f = (g) => (s, t) => { const u = (s - 0.5) * 2, e = 1 - t, lift = 0.2 * e * e * Math.abs(u) ** 4, X = u * (w / 2) * lerp(1, s0, t), Z = d / 2 * e; return [x + X, y + h * (t ** 1.25) + lift, g * Z]; }, n = lite ? 8 : 16; for (const g of [1, -1]) { const q = f(g), h2 = (s, t) => q(g > 0 ? s : 1 - s, t); a.surf('tileO', h2, n, 4, w, h * 1.6); a.surf(0xd8d4c4, (s, t) => { const p = h2(s, t); return [p[0], p[1] - 0.05, p[2]]; }, n, 2, w, h, true); for (let i = 0; i < n; i++) { const [p, r] = [h2(i / n, 0), h2((i + 1) / n, 0)]; a.quad(ORG, [p[0], p[1] - 0.06, p[2]], [r[0], r[1] - 0.06, r[2]], [r[0], r[1] + 0.02, r[2]], [p[0], p[1] + 0.02, p[2]]); if (!lite) a.box(0xa03020, 0.03, 0.03, 0.12, (p[0] + r[0]) / 2, (p[1] + r[1]) / 2 - 0.12, (p[2] + r[2]) / 2 - g * 0.05); } }
    for (const e of [0, 1]) { const A = [0, 0.33, 0.66, 1], P = (t, g) => f(g)(e, t); for (let i = 0; i < 3; i++) for (const g of [1, -1]) { a.limb(ORG, P(A[i], g), P(A[i + 1], g), 0.04, 0.04, 4); } const [p1, p2, tp] = [P(0, 1), P(0, -1), P(1, 1)]; a.both(0x8f2f24, p1, p2, tp, tp); if (!lite) for (const g of [1, -1]) for (const t of [0.02, 0.14, 0.26]) { const p = P(t, g); a.ball(ORG, 0.05, p[0], p[1] + 0.07, p[2], 5, 0.8, 1.3, 1); } }
    a.box(ORG, w * s0, 0.12, 0.09, x, y + h - 0.02, 0); for (const s of [-1, 1]) if (s0 > 0.6) { a.ball(ORG, 0.09, x + s * w * s0 / 2, y + h + 0.14, 0, 6, 0.9, 1.5, 0.7); a.limb(ORG, [x + s * w * s0 / 2, y + h + 0.2, 0], [x + s * (w * s0 / 2 - 0.14), y + h + 0.32, 0], 0.04, 0.02, 4); } };
  roof(3.3, 1.3, 0.46, 0, 2.62, 0.72); for (const s of [-1, 1]) roof(1.22, 1.1, 0.36, s * 1.72, 2.04, 0.5); a.lathe(IRON, [[0.03, 3.06], [0.1, 3.2], [0.1, 3.3], [0.02, 3.42]], 8, 0, 0, 0);
}

const T = 't_mobile_park', L = 'lumen_field', park = { hp: 260, tint: 0x9a8f84, is: T, map: false }, field = { hp: 320, tint: 0xa9a6a0, is: L, map: false };
export const SOUTH = [
  here(T, 'T-Mobile Park', [128.4, 361.6, 146.4, 382.4], 7.2, ballWest, { ...park, is: undefined, map: true, site: [157.8, 381.6, 59, 41], lots: ['b373', 'b374', 'b375', 'b477', 'b652'] }),
  here('t_mobile_plate', null, [128.4, 382.4, 147.6, 401.8], 7.2, ballPlate, park),
  here('t_mobile_south', null, [147.6, 387.4, 163.6, 401.8], 7.2, ballSouth, park),
  here('t_mobile_right', null, [164.4, 373.6, 174.2, 389.2], 6.6, ballRight, park),
  here('t_mobile_center', null, [157.6, 361.6, 172.8, 373.4], 7.8, ballCenter, { ...park, metal: true, hp: 160 }),
  here('t_mobile_bullpen', null, [146.4, 361.6, 157.5, 366.4], 6.0, ballNorth, { ...park, metal: true, hp: 120 }),
  here('t_mobile_roof', 'T-Mobile Park Roof', [163.4, 361.0, 187.0, 402.0], 14.3, ballRoof, { hp: 420, tint: 0x8d9396, map: false, metal: true, high: true, bridge: true }),
  here(L, 'Lumen Field', [141.2, 271.0, 157.2, 321.0], 15.9, lumenSide(false), { ...field, is: undefined, map: true, site: [163.55, 296, 46, 50], lots: ['b1713'] }),
  here('lumen_east', null, [169.9, 271.0, 185.9, 321.0], 15.9, lumenSide(true), field),
  here('lumen_north', null, [157.2, 271.9, 169.9, 285.6], 12.4, lumenNorth, { ...field, metal: true, hp: 200 }),
  here('lumen_south', null, [155.9, 308.6, 171.2, 320.6], 8.4, lumenSouth, field),
  here('lumen_event_center', 'Lumen Field Event Center', [143.1, 321.9, 165, 354.3], 4.9, eventCenter, { hp: 260, tint: 0xa36a58, lots: ['fill_b0', 'fill_b4'] }),
  there('lumen_garage', null, [172.1, 339.6, -0.169, 13.4, 28.4], 3.3, lumenGarage, { hp: 140, tint: 0xa9a69c, map: false, lots: ['fill_b7', 'fill_b8', 'fill_b11', 'fill_b9'] }),
  here('king_street_station', 'King Street Station', [184.6, 209.8, 194.5, 230.7], 14.95, kingStation, { hp: 240, tint: 0x6d4434, lots: ['b496'] }),
  here('union_station', 'Union Station', [205.4, 211.0, 214.45, 227.2], 5.4, unionStation, { hp: 220, tint: 0x8a4a38 }),
  { id: 'chinatown_gate', name: 'Historic Chinatown Gate', x: 227.6, z: 225.6, rot: PI / 2, w: 4.7, d: 1.4, h: 3.4, make: chinatownGate, fixed: true, hp: 60, tint: 0xa8402e, bridge: true },
];
export const SOUTH_DROP = ['fill_p0', 'park_11', 'park_15', 'park_85', 'park_252', 'park_447', 'fill_p1', 'fill_p6'];

/** The two fields: mown stripes, base paths and foul lines; yard lines and numbers. */
export function SOUTH_GROUND(a, { lite }) {
  // (the plate's own axes: u to first base, v to third)
  const H = [144.64, 386.5], g = (u, v) => [H[0] + u * 0.997 + v * 0.0767, H[1] + u * 0.0767 - v * 0.997], TRACK = 0xa06a48, DIRT = 0xb0754c, G1 = 0x4d8a3e, G2 = 0x3f7a36;
  const wall = [[145.95, 366.35], [154.5, 366.3], [157.7, 367.5], [162.6, 370.4], [164.95, 373.4], [166.25, 379], [165.0, 388.1], [158.6, 389.2], [153, 390.1], [147.6, 390.2], [143.7, 389.5], [141.75, 386.8], [141.6, 382.4], [142.9, 377], [145.1, 371.2]];
  a.cap(TRACK, wall, 0.03); const turf = grow(wall, -0.95); for (let i = 0; i < 16; i++) { const x = 140.6 + i * 1.62, S = slice(turf, 0, x, x + 1.62); if (S.length > 2) a.cap(i % 2 ? G1 : G2, S, 0.045); }
  const arc = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * 1.93 - 0.18; arc.push(g(2.6 + Math.cos(t) * 5.8, 2.6 + Math.sin(t) * 5.8)); } a.cap(DIRT, [g(-0.35, -0.35), g(7.5, -0.35), ...arc.filter((p) => { const u = (p[0] - H[0]) * 0.997 + (p[1] - H[1]) * 0.0767, v = (p[0] - H[0]) * 0.0767 - (p[1] - H[1]) * 0.997; return u > -0.34 && v > -0.34; }), g(-0.35, 7.5)], 0.06);
  a.cap(DIRT, ringOf(1.0, 18, ...H), 0.062); a.cap(G1, [g(0.95, 0.5), g(4.9, 0.5), g(5.0, 4.4), g(4.4, 5.0), g(0.5, 4.9), g(0.5, 0.95)], 0.076); const M = g(2.61, 2.61); a.lathe(DIRT, [[0.58, 0.076], [0.16, 0.15]], 14, M[0], 0, M[1]).cap(DIRT, ringOf(0.16, 10, ...M), 0.15).box(WHITE, 0.12, 0.02, 0.03, M[0], 0.15, M[1], -0.75);
  for (const [p, q] of [[g(0.1, 0), g(19.6, 0)], [g(0, 0.1), g(0, 20.1)]]) flatStrip(a, WHITE, p, q, 0.05, 0.078); for (const [u, v] of [[5.49, 0], [5.49, 5.49], [0, 5.49]]) { const [x, z] = g(u, v); a.box(WHITE, 0.12, 0.05, 0.12, x, 0.05, z, -0.077); } if (!lite) for (const s of [-0.28, 0.28]) { const [x, z] = [H[0] + s * 0.7, H[1] + s * 0.7]; for (const [p, q] of [[[-0.12, -0.2], [0.12, -0.2]], [[-0.12, 0.2], [0.12, 0.2]]]) flatStrip(a, WHITE, [x + p[0], z + p[1]], [x + q[0], z + q[1]], 0.03, 0.08); } a.cap(WHITE, [g(0.06, -0.06), g(0.06, 0.06), g(-0.06, 0.06), g(-0.1, 0), g(-0.06, -0.06)], 0.079);
  // football: a field of 100 yards and two ends, .914 u for five
  const Z0 = 296.9, y5 = 0.9144, w = 4.88, F = [[157, 285.0], [170.1, 285.0], [171.3, 288], [171.3, 306], [170.1, 308.6], [157, 308.6], [155.8, 306], [155.8, 288]]; for (let i = -14; i < 14; i++) { const S = slice(F, 1, Z0 + i * y5, Z0 + (i + 1) * y5); if (S.length > 2) a.cap(i % 2 ? 0x4f8a45 : 0x447c3c, S, 0.03); }
  for (const s of [-1, 1]) { const q = Z0 + s * 10 * y5; a.quad(NAVY, [LX - w, 0.042, Math.max(q, q + s * 2 * y5)], [LX + w, 0.042, Math.max(q, q + s * 2 * y5)], [LX + w, 0.042, Math.min(q, q + s * 2 * y5)], [LX - w, 0.042, Math.min(q, q + s * 2 * y5)]); drape(a, () => a.text('SEATTLE', 1.15, 0, -0.57, 0, 0, WHITE, { deep: 0.02, thin: 1, bold: 0.11, wide: 0.8, gap: 0.34 }), (x, y) => [LX + s * x, 0.054, q + s * y5 - s * y]); }
  for (let i = -10; i <= 10; i++) flatStrip(a, WHITE, [LX - w, Z0 + i * y5], [LX + w, Z0 + i * y5], 0.045, 0.043); for (const s of [-1, 1]) { flatStrip(a, WHITE, [LX + s * w, Z0 - 12 * y5], [LX + s * w, Z0 + 12 * y5], 0.12, 0.05); flatStrip(a, WHITE, [LX - w, Z0 + s * 12 * y5], [LX + w, Z0 + s * 12 * y5], 0.12, 0.055); if (lite) continue; for (let i = -4; i <= 4; i++) drape(a, () => a.text(String(50 - Math.abs(i) * 10), 0.42, 0, 0, 0, 0, WHITE, { deep: 0.02, thin: 1, bold: 0.12 }), (x, y) => [LX + s * (3.1 - y), 0.05, Z0 + i * 2 * y5 + s * x]); for (let i = 0; i < 100; i++) if (i % 5) flatStrip(a, WHITE, [LX + s * 0.7, Z0 - 10 * y5 + i * y5 / 5], [LX + s * 0.85, Z0 - 10 * y5 + i * y5 / 5], 0.03, 0.043); }
  // the plaza north of it, the station's forecourts
  a.quad('pave', [144, 0.03, 272.6], [184, 0.03, 272.6], [184, 0.03, 262.2], [144, 0.03, 262.2]); a.quad('pave', [187.8, 0.03, 217], [193.2, 0.03, 217], [189.6, 0.03, 209.8], [187.8, 0.03, 209.8]); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) a.quad((i + j) % 2 ? 0x9a5a48 : 0xb4a898, [205.4 + i, 0.03, 210.4 + j * 0.6], [206.4 + i, 0.03, 210.4 + j * 0.6], [206.4 + i, 0.03, 209.8 + j * 0.6], [205.4 + i, 0.03, 209.8 + j * 0.6]);
  if (lite) return; for (let i = 0; i < 9; i++) { const [x, z] = [190.2 + (i % 3) * 0.95 - (i > 5 ? 0.6 : 0), 211.4 + Math.floor(i / 3) * 1.1]; a.box(0x7a7468, 0.4, 0.2, 0.4, x, 0, z).bush(x, 0.2, z, 0.26); } for (let i = 0; i < 6; i++) a.limb(IRON, [188, 0, 210.6 + i * 1.2], [188, 0.75, 210.6 + i * 1.2], 0.02, 0.02, 4).ball(LAMP, 0.07, 188, 0.8, 210.6 + i * 1.2, 5);
}
