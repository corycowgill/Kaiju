// The trains of Washington's railway (dcRail.js): Amtrak's round-sided coaches behind a diesel or an electric, the Virginia line's and the
// Maryland line's double-deckers, a freight, the Metro. No company's sign on any of them. Each kind of car is one instanced draw.
// Units: .27 u a metre; a car lies along x, its front to +x.
import * as THREE from 'three';
import { trackGone, layCar, moving } from '../groundStand.js';
import { Mason, smooth } from './dcMason.js';
import { tube, IRON } from './dcSites.js';

const WIN = 0x1c2429, LIT = 0xf3ddb0, TOP = 0.18;
/** A body along x: prof: [[z, y, stuff of the stretch above it], ..] from the sill up one side to the middle of the roof; its ends shut. */
function shell(m, L, prof, x = 0) {
  const a = x - L / 2, b = x + L / 2;
  for (let k = 0; k + 1 < prof.length; k++) {
    const [z0, y0, c] = prof[k], [z1, y1] = prof[k + 1];
    m.quad(c, [a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1]).quad(c, [b, y0, -z0], [a, y0, -z0], [a, y1, -z1], [b, y1, -z1]).quad(c, [b, y0, z0], [b, y0, -z0], [b, y1, -z1], [b, y1, z1]).quad(c, [a, y0, -z0], [a, y0, z0], [a, y1, z1], [a, y1, -z1]);
  }
}
/** A nose: from section to section, each [x, y0, z0, y1, z1, stuff of the front between y0 and y1]; the cheeks in stuff side. */
function nose(m, back, front, side, z) { // front: [[x, y, half width, stuff above it], ..] from the sill up to the roof
  for (let k = 0; k + 1 < front.length; k++) {
    const [x0, y0, w0, c] = front[k], [x1, y1, w1] = front[k + 1]; m.quad(c, [x0, y0, w0], [x0, y0, -w0], [x1, y1, -w1], [x1, y1, w1]);
    const s = side(k); m.quad(s, [back, y0, z], [x0, y0, w0], [x1, y1, w1], [back, y1, z]).quad(s, [x0, y0, -w0], [back, y0, -z], [back, y1, -z], [x1, y1, -w1]);
  }
}
const wheels = (m, xs, r = 0.115) => {
  for (const x of xs) {
    if (m.far) { m.box(IRON, 0.62, 0.14, 0.62, x, 0.05, 0, 'tb'); continue; }
    m.box(0x34383a, 0.72, 0.1, 0.05, x, 0.12, 0.3).box(0x34383a, 0.72, 0.1, 0.05, x, 0.12, -0.3).box(IRON, 0.3, 0.14, 0.5, x, 0.12, 0); for (const d of [-0.24, 0.24]) for (const s of [-1, 1]) tube(m, 0x4a4643, [[x + d, r, s * 0.2], [x + d, r, s * 0.26]], r, 9);
  }
};
/** Panes and bands along both sides at z: [x, w, y0, y1, colour]. */
const panes = (m, z, list) => { for (const [x, w, y0, y1, c = WIN] of list) m.wall(c, [x - w / 2, z], [x + w / 2, z], y0, y1).wall(c, [x + w / 2, -z], [x - w / 2, -z], y0, y1); };
const row = (n, x0, x1, w, y0, y1, c) => Array.from({ length: n }, (_, i) => [x0 + (x1 - x0) * i / (n - 1), w, y0, y1, c]);
const fans = (m, n, x, step, y, r = 0.17) => { if (!m.far) for (let k = 0; k < n; k++) m.lathe(0x2a2d2f, [[r, y - 0.05], [r, y], [r * 0.85, y], [r * 0.85, y - 0.03], [0.001, y - 0.03]], 10, x + k * step, 0); };
const lamps = (m, x, y, z) => { for (const e of [-1, 1]) m.box(0xfff6d8, 0.03, 0.05, 0.08, x, y, e * z); };
const both = (m, f) => { m.at(0, 0, 0, f); m.at(0, 0, Math.PI, f); };
function stack(m, a, b) {
  m.box(0x5a4a40, 5.3, 0.1, 0.5, 0, 0.12, 0).box(0x5a4a40, 3.6, 0.2, 0.84, 0, 0.14, 0);
  for (const [c, y, x] of [[a, 0.3, 0], [b, 0.74, 0.06]]) { m.box(c, 3.5, 0.43, 0.68, x, y, 0, 'b'); if (!m.far) for (let k = 0; k < 16; k++) for (const s of [-1, 1]) m.box(c, 0.06, 0.38, 0.02, x - 1.68 + k * 0.224, y + 0.025, s * 0.345, 'tb'); m.wall(0x8f9496, [x + 1.755, 0.3], [x + 1.755, -0.3], y + 0.03, y + 0.4); }
  wheels(m, [-2.2, 2.2]);
}
const S1 = 0xb4b9bb, NAVY = 0x27477f, RED = 0xb02a2e, DULL = 0x8a9093;
const LOOKS = {
  // round-sided coaches of fluted steel: a row of small windows, three stripes
  coach: { L: 6.5, f(m) {
    shell(m, 6.5, [[0.33, 0.24, S1], [0.41, 0.42, S1], [0.43, 0.62, S1], [0.415, 0.86, S1], [0.35, 1.02, 0x9da3a6], [0.2, 1.12, 0x8d9396], [0.0001, 1.15, S1]]);
    panes(m, 0.434, [[0, 6.46, 0.455, 0.475, RED], [0, 6.46, 0.435, 0.455, 0xeceae4], [0, 6.46, 0.4, 0.435, NAVY], ...row(12, -2.45, 2.45, 0.3, 0.66, 0.8), [-3.0, 0.24, 0.3, 0.9, DULL], [3.0, 0.24, 0.3, 0.9, DULL]]);
    if (!m.far) { panes(m, 0.437, [...row(5, -1.9, 2.0, 0.22, 0.7, 0.77, LIT), [-3.0, 0.1, 0.62, 0.84], [3.0, 0.1, 0.62, 0.84]]); for (const y of [0.52, 0.56, 0.9]) m.box(0x9aa0a3, 6.4, 0.012, 0.88, 0, y, 0, 'ew'); m.box(0x6d7274, 1.2, 0.07, 0.4, -1.4, 1.1, 0).box(0x6d7274, 0.8, 0.06, 0.36, 1.7, 1.1, 0).box(IRON, 1.6, 0.14, 0.5, 0, 0.12, 0); both(m, () => m.wall(0x3a3f42, [3.254, 0.14], [3.254, -0.14], 0.36, 0.92)); }
    wheels(m, [-2.25, 2.25]);
  } },
  electric: { L: 5.3, f(m) {
    const G = 0xb9bec1; shell(m, 4.7, [[0.4, 0.22, NAVY], [0.43, 0.42, G], [0.43, 0.9, G], [0.34, 1.06, 0x6f7577], [0.0001, 1.09, G]]);
    both(m, () => { nose(m, 2.35, [[2.62, 0.22, 0.39, NAVY], [2.65, 0.42, 0.39, RED], [2.64, 0.48, 0.39, G], [2.6, 0.66, 0.39, WIN], [2.4, 0.96, 0.38, 0x6f7577], [2.35, 1.07, 0.33]], (k) => (k ? G : NAVY), 0.43); lamps(m, 2.64, 0.54, 0.27); });
    panes(m, 0.434, [[0, 4.6, 0.4, 0.5, NAVY], [0, 4.6, 0.5, 0.52, RED], ...row(5, -1.3, 1.3, 0.42, 0.62, 0.86, 0x7d8386), [-2.1, 0.2, 0.6, 0.84], [2.1, 0.2, 0.6, 0.84]]); m.box(0x54595b, 1.4, 0.08, 0.5, 0.2, 1.06, 0);
    for (const e of [-1, 1]) tube(m, IRON, [[-1.5, 1.09, e * 0.14], [-1.05, 1.32, e * 0.14], [-1.5, 1.52, e * 0.1]], 0.014, 3); m.box(IRON, 0.06, 0.02, 0.52, -1.5, 1.51, 0); wheels(m, [-1.5, 1.5]);
  } },
  diesel: { L: 5.7, f(m) {
    shell(m, 4.5, [[0.4, 0.22, NAVY], [0.42, 0.48, S1], [0.42, 0.96, S1], [0.3, 1.12, 0x6f7577], [0.0001, 1.14, S1]], -0.5);
    nose(m, 1.75, [[2.78, 0.22, 0.34, NAVY], [2.8, 0.56, 0.35, S1], [2.52, 0.78, 0.37, WIN], [2.2, 1.0, 0.37, 0x6f7577], [1.75, 1.13, 0.3]], (k) => (k ? S1 : NAVY), 0.42); lamps(m, 2.76, 0.62, 0.22);
    panes(m, 0.424, [[-0.5, 4.4, 0.46, 0.52, RED], [1.55, 0.3, 0.7, 0.92], ...row(6, -2.3, 0.6, 0.34, 0.62, 0.88, 0x767c7f)]); m.box(0x3f4446, 2.6, 0.07, 0.52, -0.9, 1.11, 0); fans(m, 4, -1.9, 0.5, 1.23); wheels(m, [-1.9, 1.6]); m.box(IRON, 1.5, 0.18, 0.6, -0.2, 0.08, 0);
  } },
  // the Virginia line's double-deckers: white, a red and a blue band, two rows of windows
  gallery: { L: 6.5, f(m) {
    const W = 0xd4d6d4; shell(m, 6.5, [[0.4, 0.22, W], [0.42, 0.3, W], [0.42, 1.12, W], [0.32, 1.24, 0x9da3a6], [0.0001, 1.27, W]]);
    panes(m, 0.424, [[0, 6.46, 0.3, 0.35, 0xa82a30], [0, 6.46, 0.35, 0.39, 0x23407a], [0, 5.9, 0.8, 0.81, 0x9da3a6], ...[-1, 1].flatMap((s) => [...row(5, s * 0.75, s * 2.7, 0.38, 0.5, 0.68), ...row(5, s * 0.75, s * 2.7, 0.38, 0.92, 1.06)]), [0, 0.62, 0.26, 0.86, 0x9aa0a3]]);
    if (!m.far) { panes(m, 0.427, [[-0.15, 0.2, 0.52, 0.78], [0.15, 0.2, 0.52, 0.78], [-1.8, 0.16, 0.54, 0.64, LIT], [1.3, 0.16, 0.54, 0.64, LIT]]); for (const e of [-1, 1]) m.box(0x6d7274, 1.3, 0.07, 0.42, e * 1.6, 1.24, 0); both(m, () => m.wall(WIN, [3.253, 0.12], [3.253, -0.12], 0.45, 0.8)); }
    wheels(m, [-2.2, 2.2]);
  } },
  commuter: { L: 5.4, f(m) {
    const W = 0xe2e3e0, U = 0x23407a; shell(m, 4.4, [[0.4, 0.22, U], [0.42, 0.5, W], [0.42, 0.98, W], [0.3, 1.13, 0x6f7577], [0.0001, 1.15, W]], -0.4);
    nose(m, 1.8, [[2.6, 0.22, 0.39, U], [2.6, 0.5, 0.39, 0xa82a30], [2.56, 0.7, 0.39, WIN], [2.2, 0.98, 0.39, W], [1.8, 1.14, 0.3]], (k) => (k ? W : U), 0.42); lamps(m, 2.59, 0.58, 0.26);
    panes(m, 0.424, [[-0.4, 4.36, 0.5, 0.55, 0xa82a30], [1.6, 0.28, 0.72, 0.94], ...row(5, -2.1, 0.8, 0.4, 0.64, 0.9, 0x83898c)]); m.box(0x3f4446, 2.4, 0.07, 0.5, -0.8, 1.13, 0); fans(m, 3, -1.7, 0.6, 1.25); wheels(m, [-1.75, 1.5]); m.box(IRON, 1.4, 0.18, 0.6, -0.1, 0.08, 0);
  } },
  // a freight's engine, dark blue, a yellow nose: a long hood with a walkway round it, the cab before it
  freight: { L: 5.9, f(m) {
    const U = 0x1c2c4c, Y = 0xe0ac2c; m.box(U, 5.7, 0.1, 0.82, 0, 0.2, 0).box(U, 3.7, 0.62, 0.52, -0.85, 0.3, 0, 'b').box(0x3a4048, 3.6, 0.06, 0.42, -0.85, 0.92, 0, 'b').box(U, 0.86, 0.66, 0.8, 1.42, 0.3, 0, 'b').box(U, 0.94, 0.05, 0.84, 1.42, 0.96, 0).box(Y, 0.72, 0.4, 0.62, 2.2, 0.3, 0, 'b').box(U, 0.8, 0.26, 0.76, -2.3, 0.66, 0);
    m.wall(WIN, [1.855, 0.36], [1.855, -0.36], 0.72, 0.92); for (const s of [-1, 1]) { m.box(0xfff6d8, 0.03, 0.05, 0.07, 2.57, 0.6, s * 0.14).box(Y, 3.4, 0.014, 0.014, -0.95, 0.56, s * 0.39); if (!m.far) for (let k = 0; k < 9; k++) m.box(Y, 0.014, 0.26, 0.014, -2.6 + k * 0.42, 0.3, s * 0.39, 'tb'); }
    panes(m, 0.264, row(8, -2.4, 0.6, 0.3, 0.42, 0.8, 0x101d38)); panes(m, 0.404, [[1.42, 0.4, 0.72, 0.9]]); fans(m, 3, -2.2, 0.5, 1.02, 0.19); wheels(m, [-1.95, 1.75]); m.box(IRON, 1.6, 0.17, 0.6, -0.1, 0.05, 0);
  } },
  stackA: { L: 5.4, f(m) { stack(m, 0x2b5a8c, 0xb0562e); } }, stackB: { L: 5.4, f(m) { stack(m, 0x3f7a55, 0x8f2f2a); } },
  hopper: { L: 4.6, f(m) {
    const G = 0x3b3d3f; both(m, () => m.quad(G, [-2.2, 0.34, 0.4], [2.2, 0.34, 0.4], [2.2, 0.98, 0.42], [-2.2, 0.98, 0.42]).quad(G, [1.75, 0.3, 0.4], [1.75, 0.3, -0.4], [2.2, 0.98, -0.42], [2.2, 0.98, 0.42]));
    m.box(0x17181a, 4.3, 0.02, 0.8, 0, 0.9, 0); for (let k = 0; k < 7; k++) m.lathe(0x141517, [[0.38, 0.9], [0.2, 1.02], [0.001, 1.06]], 6, -1.8 + k * 0.6, 0); if (!m.far) for (let k = 0; k <= 10; k++) for (const s of [-1, 1]) m.box(0x4b4e50, 0.05, 0.62, 0.04, -2.1 + k * 0.42, 0.35, s * 0.425, 'tb'); m.box(IRON, 4.4, 0.08, 0.3, 0, 0.22, 0); wheels(m, [-1.7, 1.7]);
  } },
  tank: { L: 4.4, f(m) {
    const K = 0x26282a; tube(m, K, [[-2.05, 0.62, 0], [-1.95, 0.62, 0], [1.95, 0.62, 0], [2.05, 0.62, 0]], [0.24, 0.38, 0.38, 0.24], m.far ? 8 : 14); m.lathe(K, [[0.13, 0.96], [0.13, 1.1], [0.001, 1.13]], 8, 0, 0).box(0x4b4e50, 0.9, 0.02, 0.5, 0, 1.0, 0).box(IRON, 4.3, 0.09, 0.4, 0, 0.2, 0).box(0xd8d6cc, 0.5, 0.14, 0.79, 1.1, 0.56, 0, 'ewtb');
    if (!m.far) for (const s of [-1, 1]) for (const d of [-0.1, 0.1]) m.box(0x4b4e50, 0.014, 0.8, 0.014, d, 0.2, s * 0.4, 'tb'); wheels(m, [-1.6, 1.6]);
  } },
  // the Metro's silver cars: doors by threes, a dark face
  metro: { L: 5.7, f(m) {
    const G = 0xb6bbbd; shell(m, 5.6, [[0.4, 0.2, 0x7d8386], [0.41, 0.3, G], [0.41, 0.86, G], [0.32, 0.98, 0x8d9396], [0.0001, 1.0, G]]);
    panes(m, 0.414, [[0, 5.5, 0.5, 0.78, 0x23292d], ...row(3, -1.8, 1.8, 0.5, 0.26, 0.84, 0xa3a9ac)]); panes(m, 0.418, [-1.8, 0, 1.8].flatMap((x) => [[x - 0.12, 0.17, 0.5, 0.78], [x + 0.12, 0.17, 0.5, 0.78]])); if (!m.far) panes(m, 0.418, [[-0.9, 0.7, 0.54, 0.74, LIT], [0.9, 0.7, 0.54, 0.74, 0xd8cda8], [-0.9, 1.2, 0.4, 0.42, 0x3a4044], [0.9, 1.2, 0.4, 0.42, 0x3a4044]]);
    both(m, () => { m.wall(0x1a1e21, [2.803, 0.38], [2.803, -0.38], 0.36, 0.92).wall(0x3a464c, [2.806, 0.34], [2.806, 0.05], 0.52, 0.8).wall(0x3a464c, [2.806, -0.05], [2.806, -0.34], 0.52, 0.8).box(0xffb020, 0.01, 0.06, 0.4, 2.808, 0.84, 0); lamps(m, 2.81, 0.4, 0.26); });
    m.box(0x6d7274, 1.4, 0.06, 0.5, 0, 0.98, 0); wheels(m, [-1.95, 1.95], 0.1);
  } },
  marc: { L: 6.3, f(m) {
    const W = 0xdcdedc; shell(m, 6.3, [[0.4, 0.2, W], [0.42, 0.3, W], [0.42, 1.08, W], [0.32, 1.2, 0x9da3a6], [0.0001, 1.23, W]]);
    panes(m, 0.424, [[0, 6.26, 0.26, 0.32, 0xc8642a], [0, 6.26, 0.32, 0.37, 0x23407a], [0, 4.0, 0.46, 0.64], [0, 4.0, 0.84, 1.02], [-2.45, 0.44, 0.38, 0.92, 0x9aa0a3], [2.45, 0.44, 0.38, 0.92, 0x9aa0a3], [-2.95, 0.3, 0.6, 0.8], [2.95, 0.3, 0.6, 0.8]]);
    if (!m.far) { panes(m, 0.427, [...row(7, -1.8, 1.8, 0.03, 0.46, 0.64, W), ...row(7, -1.8, 1.8, 0.03, 0.84, 1.02, W), [-0.9, 0.3, 0.88, 0.98, LIT]]); both(m, () => m.wall(WIN, [3.153, 0.12], [3.153, -0.12], 0.45, 0.8)); } wheels(m, [-2.35, 2.35]);
  } },
};

/**
 * Each line takes its turn: a train comes out of the haze or a tunnel, calls at the station, goes; after it one the other way.
 * One that is trodden on or struck stops, and the cars that were hit go over; one whose bridge falls goes down with it.
 */
export function trains(S, beds, Y) {
  const { c, lite } = S, { scene, world, animators, isWater, splash } = c, GAP = 0.2;
  const line = (D, o, i0 = 0, i1 = D.P.length - 1) => { const p = []; for (let i = i0; i <= i1; i++) { const [x, y, z] = D.A.at(i, o, TOP); p.push([x, y, z, D.of[i], D.k[i] === 't' && D.k[i - 2] === 't' && D.k[i + 2] === 't']); } return p; };
  const path = (P) => { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); return { P, s, total: s.at(-1) }; };
  const j = beds.branch.join, bx = beds.branch.P[j], far = (p) => Math.hypot(p[0] - bx[0], p[1] - bx[1]), mj = beds.main.P.reduce((b, p, i) => (far(p) < far(beds.main.P[b]) ? i : b), 0);
  const north = path([...line(beds.main, -0.6, 0, mj - 5), ...line(beds.branch, -0.6, j)]), south = path(line(beds.main, 0.6)), yw = path(line(beds.yellow, -0.58)), ye = path(line(beds.yellow, 0.58));
  const yardway = (t) => { const T = Y.tracks[t], n = 40; return path(Array.from({ length: n + 1 }, (_, i) => [T.a[0] + (T.b[0] - T.a[0]) * i / n, 0.11, T.a[1] + (T.b[1] - T.a[1]) * i / n, null, false])); };
  const rep = (k, n) => Array(n).fill(k), T0 = (way, runs, o = {}) => ({ way, runs, at: 0, wait: o.wait || 0, stops: o.stops || [], shuttle: !!o.shuttle, still: !!o.still, head: 0, v: 0, wreck: false });
  const stops = beds.main.stops || [], va = ['commuter', ...rep('gallery', lite ? 3 : 5)];
  const LINES = lite ? [T0(north, [[1, va], [-1, va]], { stops }), T0(ye, [[1, rep('metro', 4)]]), T0(yw, [[-1, rep('metro', 4)]], { wait: 14 })] : [
    T0(north, [[1, va], [-1, ['diesel', ...rep('coach', 6)]]], { stops }),
    T0(south, [[-1, ['freight', 'freight', 'stackA', 'stackB', 'stackB', 'stackA', 'tank', 'tank', 'hopper', 'hopper', 'hopper', 'stackA', 'stackB']], [1, ['freight', 'freight', ...rep('hopper', 6), 'stackB', 'stackA', 'tank', 'tank']]], { wait: 20 }),
    T0(ye, [[1, rep('metro', 6)]]), T0(yw, [[-1, rep('metro', 6)]], { wait: 11 }),
    T0(yardway(3), [[1, ['electric', ...rep('coach', 7)]]], { shuttle: true, wait: 6 }), T0(yardway(0), [[1, ['electric', ...rep('coach', 6)]]], { still: true }), T0(yardway(1), [[1, ['commuter', ...rep('marc', 5)]]], { still: true }),
    T0(yardway(2), [[1, ['commuter', ...rep('gallery', 5)]]], { still: true }), T0(yardway(5), [[1, ['commuter', ...rep('marc', 4)]]], { still: true }), T0(yardway(6), [[1, ['electric', ...rep('coach', 5)]]], { still: true }),
  ];
  const kinds = {}, m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(0, 0, 0, 'YZX'), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Matrix4().makeScale(0, 0, 0), boomAt = new THREE.Vector3(), cars = [];
  for (const T of LINES) T.sets = T.runs.map(([dir, list]) => {
    let back = 0; const own = list.map((k) => { const L = LOOKS[k].L, K = kinds[k] || (kinds[k] = { n: 0, im: null, dirty: true }), o = { k: K, slot: K.n++, L, off: back + L / 2, T, x: 0, y: -9, z: 0, ry: 0, rz: 0, state: 0, t: 0, side: 1, hide: true, drop: 0, wet: false, on: null }; back += L + GAP; cars.push(o); return o; });
    return { dir, cars: own, len: back - GAP };
  });
  for (const [k, K] of Object.entries(kinds)) {
    const m = new Mason(1.3, lite); LOOKS[k].f(m); const g = m.geometry(); g.userData.shared = g.userData.noTwin = true;
    const im = K.im = new THREE.InstancedMesh(g, smooth(), K.n); im.frustumCulled = false; im.castShadow = !lite; im.receiveShadow = true; im.name = 'dc train ' + k; for (let i = 0; i < K.n; i++) im.setMatrixAt(i, none); scene.add(im);
  }
  const A = {}, B = {}, at = (w, s, out) => {
    const { s: a, P } = w; let i = Math.min(P.length - 2, Math.max(0, Math.floor(s / w.total * (P.length - 1)))); while (i > 0 && a[i] > s) i--; while (i < P.length - 2 && a[i + 1] < s) i++;
    const t = (s - a[i]) / (a[i + 1] - a[i] || 1), p = P[i], q = P[i + 1]; out.x = p[0] + (q[0] - p[0]) * t; out.y = p[1] + (q[1] - p[1]) * t; out.z = p[2] + (q[2] - p[2]) * t; out.b = p[3]; out.in = p[4]; return out;
  };
  const LEVEL = { y: 0, a: 0 };
  const pose = (o) => {
    o.k.dirty = true; if (o.state === 2 || o.hide) { o.k.im.setMatrixAt(o.slot, none); return; }
    const r = o.state ? Math.min(1, o.t) : 0, k = r * r, roll = o.side * k * (o.wet ? 0.5 : 1.45), nx = Math.sin(o.ry), nz = Math.cos(o.ry);
    const G = o.wet || (!o.state && o.y > 0.6) ? LEVEL : layCar(o.x + nx * o.side * k * 0.7, o.z + nz * o.side * k * 0.7, Math.cos(o.ry), -Math.sin(o.ry), o.L), g = o.y > 0.6 ? k : 1; // (down off a bridge, or off its torn track)
    e4.set(roll, o.ry + (o.state ? o.side * r * 0.14 : 0), o.rz * (1 - k) + G.a * g); q4.setFromEuler(e4);
    o.k.im.setMatrixAt(o.slot, m4.compose(v3.set(o.x + nx * o.side * k * 0.7, G.y * g + o.y - o.drop * k + (o.state ? Math.sin(r * Math.PI) * 0.25 + Math.abs(Math.sin(roll)) * 0.42 : 0), o.z + nz * o.side * k * 0.7), q4, one));
  };
  const set = (T) => {
    const S1 = T.sets[T.at % T.sets.length], f = S1.dir;
    for (const o of S1.cars) {
      if (o.state) continue; const s = T.head - f * o.off, h = o.L * 0.36;
      if (s < h || s > T.way.total - h) { if (!o.hide) { o.hide = true; pose(o); } continue; }
      at(T.way, s - h, A); at(T.way, s + h, B); o.x = (A.x + B.x) / 2; o.y = (A.y + B.y) / 2; o.z = (A.z + B.z) / 2; o.ry = Math.atan2(-(B.z - A.z) * f, (B.x - A.x) * f); o.rz = Math.asin(Math.max(-0.3, Math.min(0.3, (B.y - A.y) * f / (h * 2)))); o.hide = A.in && B.in; o.on = A.b || B.b; pose(o);
    }
  };
  const boom = (o, s) => { boomAt.set(o.x, o.y + 0.5, o.z); world?.spawnExplosion?.(boomAt.clone(), s); };
  const fell = (o, x, z, whole) => {
    if (o.hide || o.state === 2) return;
    if (o.state === 1) { if (o.t < 1 || whole) return; o.state = 2; pose(o); boom(o, 0.9); world?.onCarDestroyed?.(); return; }
    o.state = 1; o.t = 0; o.side = (o.x - x) * Math.sin(o.ry) + (o.z - z) * Math.cos(o.ry) >= 0 ? 1 : -1; o.wet = !!isWater?.(o.x, o.z); o.drop = Math.max(0, o.y - (o.wet ? -2.2 : 0.12)); o.T.wreck = true; if (!whole) boom(o, 0.7); world?.shake?.(0.5, 0.35); world?.onCarDestroyed?.();
  };
  const near = (x, z, r) => {
    for (const o of cars) {
      if (o.hide || o.state === 2 || Math.abs(o.x - x) > r + 5 || Math.abs(o.z - z) > r + 5) continue;
      const dx = x - o.x, dz = z - o.z, k = Math.cos(o.ry), s = Math.sin(o.ry), u = Math.abs(dx * k - dz * s) - o.L / 2, w = Math.abs(dx * s + dz * k) - 0.45; if (Math.hypot(Math.max(0, u), Math.max(0, w)) < r) fell(o, x, z, false);
    }
  };
  world?.fellHooks?.push((x, z, r) => near(x, z, r));
  const broken = (T, s) => { const w = T.way; if (s < 0 || s > w.total) return false; at(w, s, A); return !!(A.b && A.b.destroyed) || (A.y < 0.6 && trackGone(A.x, A.z)); };
  const start = (T) => { const S1 = T.sets[T.at % T.sets.length]; T.called = -1; T.next = -1; T.leaving = false; T.v = T.shuttle ? 0 : 7; T.head = T.shuttle ? T.way.total : S1.dir > 0 ? 0.5 : T.way.total - 0.5; };
  for (const T of LINES) if (T.still) T.head = T.sets[0].len + 1.6; else start(T);
  LINES[0].head = LINES[0].way.total * 0.36; LINES[lite ? 1 : 2].head = LINES[lite ? 1 : 2].way.total * 0.7; // (two of them on their way already)
  /** Moves it on; is there anything to draw anew? */
  const run = (T, dt) => {
    if (T.wreck) return false; if (T.wait > 0) { T.wait -= dt; return false; }
    const S1 = T.sets[T.at % T.sets.length], w = T.way;
    if (T.shuttle) { // (in to the buffers, tail first; a while at the platform; out again)
      if (T.leaving) { T.v = Math.min(6, T.v + dt); T.head += T.v * dt; if (T.head - S1.len > w.total) { T.leaving = false; T.head = w.total; T.v = 5; T.wait = 18; } return true; }
      const room = T.head - S1.len - 1.8; T.v += Math.max(-4 * dt, Math.min(2 * dt, Math.min(6, Math.sqrt(3 * Math.max(0, room)) + 0.1) - T.v)); T.head -= Math.min(Math.max(0, room), T.v * dt); if (room < 0.04) { T.leaving = true; T.v = 0; T.wait = 24; } return true;
    }
    let to = Infinity; for (let i = 0; i < T.stops.length; i++) { const room = (T.stops[i] + S1.dir * S1.len / 2 - T.head) * S1.dir; if (i !== T.called && room > -0.3 && room < to) { to = room; T.next = i; } }
    const shut = broken(T, T.head + S1.dir * 1.5) || broken(T, T.head + S1.dir * 5) || broken(T, T.head + S1.dir * 9), want = shut ? 0 : Math.min(7.5, to < Infinity ? Math.sqrt(3 * Math.max(0, to)) + 0.12 : 7.5);
    T.v = Math.max(0, T.v + Math.max(-7 * dt, Math.min(1.6 * dt, want - T.v))); T.head += S1.dir * Math.min(Math.max(0, to), T.v * dt);
    if (to < 0.05) { T.called = T.next; T.wait = 9; T.v = 0; }
    if (S1.dir > 0 ? T.head - S1.len > w.total : T.head + S1.len < 0) { for (const o of S1.cars) { o.hide = true; pose(o); } T.at++; start(T); T.wait = 14; return false; }
    return T.v > 0;
  };
  for (const T of LINES) set(T);
  const list = Object.values(kinds), flush = () => { for (const K of list) if (K.dirty) { K.im.instanceMatrix.needsUpdate = true; K.dirty = false; } }; flush();
  let tread = 0;
  animators.push({ update(dt) {
    dt = Math.min(dt, 0.1);
    for (const T of LINES) if (!T.still && run(T, dt)) set(T);
    for (const o of cars) {
      if (o.state === 1 && o.t < 1) { o.t = Math.min(1, o.t + dt * (o.drop > 1 ? 1.25 : 1.7)); pose(o); if (o.t >= 1 && o.wet) { splash?.burst?.(o.x, o.z, 24, 1.4); o.state = 2; pose(o); } } else if (!o.state && !o.hide && o.on && o.on.destroyed) fell(o, o.on.x, o.on.z, true); else if (!o.hide && moving(o.x, o.z)) pose(o);
    }
    const kp = world?.kaijuPos; tread -= dt; if (kp && (kp.y || 0) < 2.5 && tread <= 0) { tread = 0.12; near(kp.x, kp.z, (world.tread ?? 1) < 1 ? 1 : 1.4); }
    flush();
  } });
  if (world) world.dcTrains = { LINES, cars };
}
