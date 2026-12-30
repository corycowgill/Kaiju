// What the map says of the lots where no house stands: the towers going up (Eighth Avenue at 46th, 70 Hudson Yards, Eighth at
// 33rd) with their cranes swinging, the ground being opened for others (3 Hudson Boulevard, 625 Madison), the Hudson Tunnel's
// yard at Twelfth Avenue, lots gone to weeds behind plywood, a garage, a school's yard, and the lawns of the estates.
// Lots: OpenStreetMap contributors, ODbL 1.0. Each as [x, z, w along its street, d along its avenue] in the street grid's turn.
import * as THREE from 'three';
import { quads } from './museumCampus.js';
import { Skin, parkQuarter, skin, rnd, world, GRID, fewSeen } from './nycKit.js';

const ESTATES = [[[-106.9, -252.6], [-93.1, -277.3], [-79.8, -269.9], [-78.4, -267.1], [-75.2, -265.5], [-72.8, -269.6], [-65.7, -265.8], [-59.6, -276.9], [-42.9, -267.5], [-64.2, -228.9], [-74.9, -234.8], [-71.9, -240.2], [-94.6, -252.7], [-97.6, -247.3]], // the Amsterdam Houses
  [[463.6, -58.6], [434.9, -5.6], [420.6, 20.8], [428.6, 25], [438.8, 16.3], [446.3, 11.4], [452.1, 8.1], [457, 3.1], [463.6, -4]]]; // Rockefeller University
/** On the layout, before it is built (nycStreets.js): grass and trees for the estates. */
export function lotsInLayout(L) {
  ESTATES.forEach((polygon, k) => {
    L.parks.push({ name: '', kind: 'lawn', surface: 'grass', polygon, paths: [] });
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of polygon) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let x = x0, i = 0; x < x1; x += 4.4) for (let z = z0; z < z1; z += 4.4, i++) { const X = x + rnd(i + k * 50) * 3.6, Z = z + rnd(i + 7.7) * 3.6; let c = false; for (let a = 0, b = polygon.length - 1; a < polygon.length; b = a++) if ((polygon[a][1] > Z) !== (polygon[b][1] > Z) && X < (polygon[b][0] - polygon[a][0]) * (Z - polygon[a][1]) / (polygon[b][1] - polygon[a][1]) + polygon[a][0]) c = !c; if (c && rnd(i * 1.7) < 0.7) L.trees?.push([+X.toFixed(1), +Z.toFixed(1), 'plane']); }
  });
}

const STEEL = 0x7b3b2a, CONC = 0xa8a49a, PLY = 0x24483a, ORANGE = 0xe06a1c, YEL = 0xe3a818, DARK = 0x222528, EARTH = 0x6b5a46;
/** A frame going up: columns and beams, floors poured so far, a core of concrete ahead of them, netting, glass on the lowest, the hoist up its side. */
function frame(w, d, n, o = {}) {
  const q = new Skin(), h = o.h || 0.84, C = o.steel ? STEEL : CONC, nx = Math.max(2, Math.round(w / 1.6)), nz = Math.max(2, Math.round(d / 1.7)), top = n * h, open = o.open ?? 3; // (the top floors: bare columns)
  q.box(0x9c988e, w * 0.36, top + h * 2.2, d * 0.34, 0, 0, 0); for (let i = 1; i < n + 2; i++) q.box(0x86827a, w * 0.365, 0.03, d * 0.345, 0, i * h, 0);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { if (i && j && i < nx && j < nz) continue; const x = (i / nx - 0.5) * (w - 0.16), z = (j / nz - 0.5) * (d - 0.16); q.box(C, 0.11, top + (rnd(i * 5 + j) < 0.6 ? h * 0.8 : 0), 0.11, x, 0, z); if (o.steel) q.box(0x5f2c20, 0.15, 0.03, 0.15, x, top - 0.01, z); }
  for (let k = 1; k <= n; k++) {
    if (k <= n - open) q.box(CONC, w, 0.09, d, 0, k * h - 0.09, 0); else for (const s of [-1, 1]) q.box(C, w - 0.16, 0.12, 0.07, 0, k * h - 0.12, s * (d / 2 - 0.08)).box(C, 0.07, 0.12, d - 0.16, s * (w / 2 - 0.08), k * h - 0.12, 0);
    if (k > n - open) { for (let i = 1; i < nx; i++) q.box(C, 0.05, 0.09, d - 0.2, (i / nx - 0.5) * (w - 0.16), k * h - 0.1, 0); continue; }
    if (k > (o.glass || 0) && k > 1) { const c = k % 3 === 1 ? 0x2c3134 : ORANGE, y = k * h - h + 0.02; for (const [W, x, z, r] of [[w, 0, d / 2, 0], [w, 0, -d / 2, Math.PI], [d, w / 2, 0, Math.PI / 2], [d, -w / 2, 0, -Math.PI / 2]]) if (rnd(k * 7 + r) < 0.72) { const m = Math.max(1, Math.round(W / 1.6)); for (let i = 0; i < m; i++) if (rnd(k * 3.3 + i + r) < 0.8) { const u = ((i + 0.5) / m - 0.5) * W, X = x + u * Math.cos(r), Z = z - u * Math.sin(r), b = 0.03 * rnd(i + k); q.box(c, r % Math.PI ? 0.02 : W / m - 0.04, h * 0.42, r % Math.PI ? W / m - 0.04 : 0.02, X, y + b, Z); } } else q.rail(c, [x - W / 2 * Math.cos(r), z + W / 2 * Math.sin(r)], [x + W / 2 * Math.cos(r), z - W / 2 * Math.sin(r)], y, 0.24, 0.8, { t: 0.014 }); }
    if (rnd(k * 9.1) < 0.6) q.box(rnd(k) < 0.5 ? 0xb99a6a : 0x7f8a90, 0.5, 0.16, 0.3, (rnd(k + 2) - 0.5) * w * 0.3 + w * 0.3 * (k % 2 ? 1 : -1), k * h, d * 0.32 * (k % 3 ? 1 : -1));
  }
  if (o.glass) q.block('curtain', w + 0.05, o.glass * h - 0.1, d + 0.05, 0, 0.02 + h, 0, 0, { top: null });
  { const x = w * 0.22, z = d / 2 + 0.24, H = (n - open) * h + 0.8; for (const s of [-1, 1]) q.box(0xb5341f, 0.035, H, 0.035, x + s * 0.09, 0, z - 0.1); for (let y = 0.1; y < H; y += 0.28) q.box(0xb5341f, 0.2, 0.02, 0.03, x, y, z - 0.1); q.box(0xd8b02c, 0.4, 0.5, 0.3, x, H * 0.55, z + 0.08).box(DARK, 0.3, 0.24, 0.01, x, H * 0.55 + 0.18, z + 0.235); }
  return q;
}
const MASTS = 0xe9e6dc, lattice = (q, c, w, y0, y1, step, t = 0.022) => { for (const a of [-1, 1]) for (const b of [-1, 1]) q.box(c, t * 2, y1 - y0, t * 2, a * w, y0, b * w); let k = 0; for (let y = y0; y < y1 - 0.05; y += step, k++) for (const s of [-1, 1]) { const e = Math.min(y1, y + step), f = k % 2 ? 1 : -1; q.limb(c, [-w * f, y, s * w], [w * f, e, s * w], t * 0.7, t * 0.7, 3).limb(c, [s * w, y, w * f], [s * w, e, -w * f], t * 0.7, t * 0.7, 3); } };
function mast(h) { const q = new Skin(); q.box(CONC, 1.1, 0.18, 1.1, 0, 0, 0); lattice(q, MASTS, 0.17, 0.18, h, 0.42); q.cyl(0x3a3d40, 0.26, 0.26, 0.12, 10, 0, h, 0); return q; }
/** What turns on the mast: the cab, the counterweights, the raised jib and its rope (jib along +x). */
function jib(L = 8, up = 0.85) {
  const q = new Skin(), c = Math.cos(up), s = Math.sin(up), R = 0xc2341f, P = (t, o, z) => [0.3 + c * L * t - s * o, 0.35 + s * L * t + c * o, z];
  q.box(DARK, 2.3, 0.12, 0.5, -0.5, 0.12, 0).box(CONC, 0.5, 0.5, 0.56, -1.5, 0.02, 0).box(0x55595c, 0.6, 0.34, 0.42, -0.75, 0.24, 0).box(MASTS, 0.34, 0.42, 0.3, 0.42, 0.2, 0.36).box('glass', 0.35, 0.22, 0.31, 0.43, 0.34, 0.36);
  const n = Math.round(L / 0.5); for (const z of [-0.12, 0.12]) q.limb(R, P(0, 0, z), P(1, 0.06, z * 0.4), 0.026, 0.02, 4); q.limb(R, P(0, 0.05, 0), P(1, 0.1, 0), 0.024, 0.02, 4); q.limb(R, P(0.06, 0.24, 0), P(0.94, 0.2, 0), 0.026, 0.02, 4);
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 0.5) / n, e = (i + 1) / n; for (const z of [-0.12, 0.12]) q.limb(R, P(a, 0, z), P(b, 0.22, 0), 0.012, 0.012, 3).limb(R, P(b, 0.22, 0), P(e, 0, z), 0.012, 0.012, 3); }
  const A = [-0.55, 1.9, 0]; for (const z of [-0.16, 0.16]) q.limb(R, [0.1, 0.2, z], A, 0.03, 0.03, 4).limb(R, [-1.1, 0.2, z], A, 0.025, 0.025, 4); q.limb(DARK, A, P(0.93, 0.18, 0), 0.012, 0.012, 3);
  const T = P(1, 0.05, 0); q.limb(DARK, T, [T[0], T[1] - 3.4, 0], 0.01, 0.01, 3).box(YEL, 0.12, 0.18, 0.1, T[0], T[1] - 3.55, 0); for (const u of [-0.3, 0.3]) q.limb(DARK, [T[0], T[1] - 3.55, 0], [T[0] + u, T[1] - 3.95, 0], 0.006, 0.006, 3); q.box(STEEL, 1.0, 0.09, 0.07, T[0], T[1] - 4.04, 0);
  return q;
}
/** A digger, facing +x. */
function digger(k = YEL) {
  const q = new Skin(); for (const s of [-1, 1]) { q.box(DARK, 1.5, 0.26, 0.26, 0, 0.03, s * 0.42); for (const u of [-0.75, 0.75]) q.add(DARK, new THREE.CylinderGeometry(0.13, 0.13, 0.26, 10), u, 0.16, s * 0.42, 0, Math.PI / 2); for (let i = 0; i < 9; i++) q.box(0x3b3e41, 0.07, 0.03, 0.28, -0.7 + i * 0.175, 0.285, s * 0.42); }
  q.cyl(0x4a4d50, 0.3, 0.3, 0.1, 10, 0, 0.28, 0).box(k, 1.35, 0.32, 0.86, -0.18, 0.38, 0).box(DARK, 0.3, 0.42, 0.86, -0.86, 0.4, 0).box(k, 0.5, 0.2, 0.4, -0.35, 0.7, -0.2).box(k, 0.52, 0.56, 0.36, 0.26, 0.7, 0.24).box('glass', 0.54, 0.34, 0.37, 0.265, 0.84, 0.24).box(k, 0.54, 0.05, 0.38, 0.25, 1.26, 0.24).box(DARK, 0.06, 0.2, 0.06, -0.5, 0.9, -0.24);
  const a = [0.4, 0.7, -0.08], b = [1.35, 1.75, -0.08], c = [2.05, 1.05, -0.08], e = [1.95, 0.42, -0.08]; q.limb(k, a, b, 0.12, 0.1, 4).limb(k, b, c, 0.1, 0.08, 4).limb(k, c, e, 0.07, 0.07, 4).limb('steel', [0.6, 0.55, -0.08], [1.1, 1.32, -0.08], 0.035, 0.035, 5).limb('steel', [1.2, 1.78, -0.08], [1.78, 1.45, -0.08], 0.03, 0.03, 5);
  q.box(0x54585a, 0.34, 0.3, 0.44, 1.86, 0.16, -0.08); for (let i = 0; i < 4; i++) q.box(0x8d9396, 0.1, 0.05, 0.05, 1.68, 0.14, -0.26 + i * 0.12); return q;
}
const heap = (r, h, k = EARTH, s = 1) => { const q = new Skin(), P = [], n = 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283; P.push([a, r * (0.8 + 0.35 * rnd(i + s))]); } const f = [], g = []; for (let i = 0; i < n; i++) { const [a, ra] = P[i], [b, rb] = P[(i + 1) % n], A = [Math.cos(a) * ra, 0.03, Math.sin(a) * ra], B = [Math.cos(b) * rb, 0.03, Math.sin(b) * rb], m = 0.5, C = [A[0] * m, h * (0.6 + 0.25 * rnd(i + s * 3)), A[2] * m], D = [B[0] * m, h * (0.6 + 0.25 * rnd((i + 1) % n + s * 3)), B[2] * m]; (i % 2 ? f : g).push([B, A, C, D]); f.push([D, C, [0, h, 0], [0, h, 0]]); } q.add(k, quads(f)); q.add(k === EARTH ? 0x5d4e3c : 0x8b877e, quads(g)); return q; };
const box = (k, h2) => { const q = new Skin(); for (let j = 0; j < (h2 ? 2 : 1); j++) { const y = 0.03 + j * 0.95; q.box(j ? 0xe2e0d8 : k, 2.15, 0.92, 0.86, 0, y, 0); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) q.box(j ? 0xcfccc3 : k, 0.05, 0.8, 0.012, -0.98 + i * 0.178, y + 0.06, s * 0.436); for (const u of [-0.6, 0.35]) q.box(0x232d34, 0.42, 0.3, 0.01, u, y + 0.42, 0.448).box(0xf0eee6, 0.48, 0.03, 0.02, u, y + 0.4, 0.45); q.box(0x5a6064, 0.3, 0.72, 0.01, 0.86, y + 0.04, 0.448); } if (h2) { q.box('steel', 2.2, 0.03, 0.34, 0, 0.95, 0.62).rail('steel', [-1.1, 0.78], [1.1, 0.78], 0.98, 0.34, 0.5, { t: 0.014 }); for (let i = 0; i < 6; i++) q.box('steel', 0.2, 0.02, 0.3, -1.2 - 0.17 * i, 0.95 - i * 0.155, 0.62); } return q; };
const loo = () => { const q = new Skin(), K = 0x2a6fa8; q.box(K, 0.36, 0.76, 0.36, 0, 0.03, 0).box(0xe6e4dc, 0.38, 0.06, 0.38, 0, 0.79, 0).box(0x3d85c0, 0.26, 0.62, 0.01, 0, 0.08, 0.183).box(0xf0eee6, 0.05, 0.05, 0.012, 0.08, 0.42, 0.188); return q; };
const pipes = (k = 0x8b8f92) => { const q = new Skin(); [[-0.2, 0.12], [0.02, 0.12], [0.24, 0.12], [-0.09, 0.31], [0.13, 0.31]].forEach(([z, y]) => q.add(k, new THREE.CylinderGeometry(0.1, 0.1, 1.9, 9), 0, y, z, 0, 0, Math.PI / 2)); return q; };
const steelwork = () => { const q = new Skin(); for (let i = 0; i < 5; i++) q.box(STEEL, 1.9, 0.09, 0.03, 0, 0.05 + (i > 2 ? 0.13 : 0), -0.2 + (i % 3) * 0.17 + (i > 2 ? 0.08 : 0)).box(STEEL, 1.9, 0.02, 0.1, 0, 0.13 + (i > 2 ? 0.13 : 0), -0.2 + (i % 3) * 0.17 + (i > 2 ? 0.08 : 0)); return q; };
const bars = (k) => { const q = new Skin(); q.box(CONC, 0.62, 0.14, 0.62, 0, 0.03, 0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i % 3 === 0 || j % 3 === 0) q.box(0x7a4a34, 0.018, 0.7 + 0.25 * rnd(k + i * 4 + j), 0.018, -0.21 + i * 0.14, 0.15, -0.21 + j * 0.14); for (const y of [0.35, 0.6]) q.box(0x7a4a34, 0.46, 0.014, 0.46, 0, y, 0); return q; };
const mixer = () => { const q = new Skin(), W = 0xe8e6de; q.box(DARK, 2.5, 0.12, 0.5, 0, 0.24, 0).box(W, 0.55, 0.62, 0.76, 1.12, 0.28, 0).box('glass', 0.3, 0.26, 0.78, 1.26, 0.6, 0).box(0xb5341f, 0.57, 0.08, 0.78, 1.12, 0.3, 0); q.add(W, new THREE.CylinderGeometry(0.3, 0.42, 0.75, 12), 0.35, 0.82, 0, 0, 0, Math.PI / 2 - 0.22).add(0xb5341f, new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), -0.15, 0.72, 0, 0, 0, Math.PI / 2 - 0.22).add(W, new THREE.CylinderGeometry(0.42, 0.2, 0.65, 12), -0.6, 0.84, 0, 0, 0, Math.PI / 2 - 0.22); q.box(0x8d9396, 0.2, 0.4, 0.3, -1.1, 0.55, 0); for (const u of [1.05, -0.45, -0.9]) for (const s of [-1, 1]) q.add(DARK, new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12), u, 0.2, s * 0.32, 0, Math.PI / 2).add(0xb5babd, new THREE.CylinderGeometry(0.09, 0.09, 0.17, 8), u, 0.2, s * 0.32, 0, Math.PI / 2); return q; };

// kind, its place, and what goes on there: a frame [w, d, floors, options], a crane [u, v, mast], things [what, u, v, turn]
const SITES = [
  { id: 'eighth_avenue_tower', at: [-78.3, 50, 4.7, 9.3], frame: [3.9, 6.6, 12, { glass: 3 }, 0, -0.9], crane: [0, 3.6, 15.5, 7.5], things: [['loo', -1.6, 4.1, 0], ['steel', 1.1, 4.1, 0.1]] },
  { id: 'seventy_hudson_yards', at: [-277.4, 122.9, 4.7, 9], frame: [3.9, 4.6, 6, { steel: 1 }, 0, -1.8], crane: [-1.3, 1.6, 10.5, 7], things: [['mixer', 0.4, 2.7, 0.2], ['steel', 0.7, 3.8, 0], ['loo', -1.8, 3.9, 0]] },
  { id: 'eighth_33rd_tower', at: [-173.2, 218.9, 8.7, 9.3], frame: [5.6, 5.4, 9, { steel: 1, glass: 2 }, 0.9, -1.4], crane: [-2.9, -1, 13, 8], things: [['office2', 2.6, 3.7, Math.PI], ['loo', -3.7, 3.9, 0], ['loo', -3.2, 3.9, 0], ['digger', -1.6, 2.7, 0.4], ['pipes', 0.4, 4, 0]] },
  { id: 'hansberry_plaza', at: [-166.3, -53.1, 5.7, 9.3], frame: [4.6, 6.6, 6, { open: 1, glass: 0 }, 0.2, -0.9], things: [['mixer', 0.4, 3.3, 3.3], ['loo', -2.3, 4.1, 0], ['steel', -1.2, 4.2, 0]] },
  { id: 'hudson_boulevard_3', at: [-310.2, 122.3, 4, 10.3], things: [['digger', -0.4, -2.6, 0.9], ['heap', 0.7, -4.2, 0], ['bars', -1.1, -0.4, 0], ['bars', 0.2, -0.4, 0], ['bars', 1.4, -0.4, 0], ['bars', -1.1, 1.1, 0], ['bars', 0.2, 1.1, 0], ['bars', 1.4, 1.1, 0], ['office', 0.2, 4.3, Math.PI], ['pipes', 0.2, 2.6, 0]] },
  { id: 'madison_625', at: [196.8, -35.3, 5, 7], things: [['digger', 0.2, 0.9, 2.5], ['heap', -1.2, -1.9, 0], ['heap', 0.8, -2.5, 0], ['bars', 1.8, -0.7, 0], ['office', -1, 3, Math.PI], ['loo', 1.9, 3, 0]] },
  { id: 'hudson_tunnel_yard', at: [-390.4, 170.8, 11.3, 8], frame: [4.4, 4.6, 3, { open: 0, h: 0.95 }, -3, -0.8], crane: [0.6, -0.9, 8.5, 6.5], things: [['office2', 3.7, 3.1, Math.PI], ['digger', 3, -1.8, 2.6], ['heap', 4.6, -2.7, 0], ['heap', 3.6, 0.6, 0], ['pipes', -4, 3, 0], ['pipes', -1.8, 3, 0], ['mixer', 0.6, 2.4, 0.2]] },
  { id: 'hudson_tunnel_yard_south', at: [-398.7, 183.1, 8.7, 8.3], things: [['office', -2.8, 3.2, Math.PI], ['heap', 2.4, -2.2, 0], ['heap', 3.1, -0.4, 0], ['digger', 0.2, -1.6, 0], ['pipes', -2.6, -2.8, 0], ['pipes', -2.6, -1.8, 0], ['pipes', -2.6, -0.8, 0], ['steel', 0.6, 2.4, 0.1], ['steel', 2.8, 2.6, 0], ['bars', -0.6, 0.9, 0]] },
  { id: 'lot_39th', at: [-276.8, 87.7, 5.7, 8.7], weeds: 1, things: [['heap', 1, -2.4, 0], ['pipes', -1.2, 1.6, 1.4]] },
  { id: 'lot_first_60th', at: [271.3, -29.1, 6.7, 4], weeds: 1, things: [['heap', -1.8, 0.4, 0]] },
  { id: 'lot_second_39th', at: [217.4, 319.4, 4.3, 6.7], weeds: 1, things: [['heap', 0.6, -1.6, 0]] },
];
const REACH = { heap: 0.7, bars: 0.35, loo: 0.25, digger: 1.1, mixer: 1.2, pipes: 0.9, steel: 0.9, office: 1.1, office2: 1.2 };
const MAKE = { heap: (i) => heap(0.95, 0.75, EARTH, i), bars, loo, digger: (i) => digger(i % 2 ? YEL : ORANGE), mixer, pipes: () => pipes(), steel: steelwork, office: () => box(0x2f5f93, false), office2: () => box(0x2f5f93, true) };

/** c: the level's hands (nycLandmarks.js). */
export function buildLots(c) {
  const { scene, world: W, lite, animators, L, onRoad } = c, Q = parkQuarter(c, 'lateQ'), cranes = [], n = { sites: 0, cranes: 0 };
  const plot = ([x, z, w, d], floor, y = 0.047) => { const q = new Skin(); q.lid(floor, w + 0.5, d + 0.5, 0, y, 0); return [q, (u, v) => world(x, z, GRID, u, v)]; };
  const run = (x, z, w, d, draw, step, gate = null) => { // (round the lot, a length at a time; gate: [side, from, to] left open)
    for (const [k, len, u, v, a] of [[0, w, 0, d / 2, 0], [1, w, 0, -d / 2, Math.PI], [2, d, w / 2, 0, Math.PI / 2], [3, d, -w / 2, 0, -Math.PI / 2]]) { const m = Math.max(1, Math.round(len / step)); for (let i = 0; i < m; i++) { const t = ((i + 0.5) / m - 0.5) * len; if (gate && gate[0] === k && Math.abs(t - gate[1]) < gate[2]) continue; const [X, Z] = world(x, z, GRID, u + t * Math.cos(a), v - t * Math.sin(a)); const q = new Skin(); draw(q, len / m, i + k * 7); Q.small(q, X, Z, GRID + a, len / m * 0.45); } }
  };
  const plywood = (q, l, i) => { q.box(PLY, l + 0.01, 0.8, 0.03, 0, 0.03, 0).box(0x1b382d, l + 0.02, 0.05, 0.07, 0, 0.82, 0); const m = Math.round(l / 0.45); for (let k = 0; k <= m; k++) q.box(0x1f4033, 0.02, 0.8, 0.045, (k / m - 0.5) * l, 0.03, 0); if (i % 2) q.sign('POST NO BILLS', 'stone', 0.1, 0, 0.5, 0.018, 0, { w: l * 0.6 }); else q.box(0x9fb0b4, 0.26, 0.26, 0.036, 0, 0.42, 0).box(DARK, 0.22, 0.22, 0.04, 0, 0.44, 0); };
  const link = (q, l) => { q.box(0x55605c, 0.045, 0.95, 0.045, -l / 2, 0.03, 0); for (const v of lite ? [0.9] : [0.05, 0.27, 0.48, 0.69, 0.9]) q.box(0x7d8884, l, v === 0.9 ? 0.03 : 0.008, 0.01, 0, v, 0); if (!lite) for (let i = 1, m = Math.round(l / 0.18); i < m; i++) q.box(0x7d8884, 0.007, 0.86, 0.007, (i / m - 0.5) * l, 0.05, 0); };
  for (const [i, s] of SITES.entries()) {
    const [x, z, w, d] = s.at; if (c.inRingBox?.(x, z, w / 2, d / 2)) continue; n.sites++;
    const [g, on] = plot(s.at, s.weeds ? 0x6d695f : EARTH); if (s.weeds) for (let k = 0; k < (lite ? 8 : 26); k++) { const u = (rnd(k + i) - 0.5) * (w - 0.6), v = (rnd(k * 1.9 + i) - 0.5) * (d - 0.6), r = 0.25 + rnd(k * 2.3) * 0.5; g.add(rnd(k * 3.1) < 0.5 ? 0x5f7038 : 0x7a7a48, new THREE.CircleGeometry(r, 7), u, 0.052 + k * 0.0002, v, 0, -Math.PI / 2); } else for (const [u, v, a, l] of [[0, d * 0.1, 0.2, w * 0.8], [w * 0.1, -d * 0.2, 1.4, d * 0.5]]) for (const e of [-0.2, 0.2]) g.box(0x564736, l, 0.004, 0.12, u + e * Math.sin(a), 0.05, v + e * Math.cos(a), a); // (weeds; or ruts)
    Q.ground(g, x, z, GRID);
    run(x, z, w + 0.4, d + 0.4, s.weeds ? link : plywood, s.weeds ? 1.6 : 1.7, s.weeds ? null : [0, w * 0.2, 0.9]);
    if (s.weeds) for (let k = 0; k < (lite ? 3 : 9); k++) { const [X, Z] = on((rnd(k * 5.1 + i) - 0.5) * (w - 1), (rnd(k * 6.3 + i) - 0.5) * (d - 1)), q = new Skin(), h = 0.25 + rnd(k) * 0.5; for (let j = 0; j < 5; j++) { const a = j * 1.26 + k; q.limb(j % 2 ? 0x5f7038 : 0x7f8a4a, [0, 0.03, 0], [Math.cos(a) * h * 0.45, h * (0.7 + 0.3 * rnd(j + k)), Math.sin(a) * h * 0.45], 0.05, 0.01, 4); } Q.small(q, X, Z, 0, 0.3); }
    if (s.frame) { const [fw, fd, fl, o, u, v] = s.frame, [X, Z] = on(u, v), h = o.h || 0.84; Q.put(s.id, X, Z, GRID, [fw, fd, (fl + 1.2) * h], frame(fw, fd, fl, o), { one: true, land: null, hp: 20 + fl * 4, tint: o.steel ? 0x8a6a5c : CONC }); }
    if (s.crane) { const [u, v, h, l] = s.crane, [X, Z] = on(u, v), m = mast(h); if (lite) for (const g of jib().list) m.put(g.scale(l / 8, l / 8, l / 8), 0, h + 0.1, 0, rnd(i) * 6 - GRID); // (a phone's stand still, a draw less)
      const b = Q.put(s.id + '_crane', X, Z, GRID, [0.7, 0.7, h], m, { one: true, bridge: true, land: null, hp: 14, tint: 0xd8d4c8 }); if (b && !lite) cranes.push({ b, x: X, z: Z, h, k: l / 8, ry: rnd(i) * 6, from: rnd(i) * 6, to: rnd(i + 3) * 6, t: rnd(i) * 9, state: 0, vy: 0, rz: 0 }); }
    s.things.forEach(([what, u, v, r], k) => { if (lite && k % 2) return; const [X, Z] = on(u, v); Q.small(MAKE[what](k + i), X, Z, GRID + r, REACH[what]); });
  }
  // ---- a taxi garage (46th Street between Eleventh and Twelfth), and the school's yard on 52nd ----
  { const w = 8, d = 5.6, q = new Skin(), Y = 1.3; q.block('brick', w, Y, d, 0, 0, 0, 0, { top: 'roof', rim: 0.18, rimc: 0x9a5a48 }); for (let i = 0; i < 4; i++) { const u = -2.95 + i * 1.6; q.wall('louver', 1.25, 0.95, u, 0.02, d / 2 + 0.015).box(YEL, 0.07, 0.95, 0.06, u - 0.68, 0, d / 2 + 0.03).box(YEL, 0.07, 0.95, 0.06, u + 0.68, 0, d / 2 + 0.03); }
    q.box(0x5a4a3c, 0.4, 0.8, 0.03, 3.4, 0, d / 2 + 0.01).box(YEL, w - 0.3, 0.3, 0.05, 0, 1.0, d / 2 + 0.03).sign('TAXI GARAGE   BRAKES   FLATS FIXED', 'dark', 0.2, 0, 1.05, d / 2 + 0.06, 0, { w: w - 0.8 }); q.box(0x9a9fa2, 1.1, 0.4, 0.7, -2, Y, -0.8).box(0x8a9094, 0.6, 0.3, 0.6, 1.4, Y, 0.4).cyl('steel', 0.08, 0.08, 0.7, 8, 2.6, Y, -1.4);
    const [x, z] = world(-238, -38.3, GRID, 0, -1.6); Q.put('taxi_garage', x, z, GRID, [w, d, Y + 0.2], q, { one: true, land: null, hp: 22, tint: 0x9a5a48 }); const [t] = plot([0, 0, 8, 3], 0x4b4c4f); const [tx, tz] = world(-238, -38.3, GRID, 0, 2.9); Q.ground(t, tx, tz, GRID); }
  { const x = -121.5, z = -101.3, w = 8, d = 9, [g] = plot([x, z, w, d], 0x5c6064); g.lid(0x3f6f8a, 5, 6.4, -0.8, 0.052, 0.6).lid(0x4d8a62, 1.7, 1.9, -0.8, 0.056, -1.6).lid(0x4d8a62, 1.7, 1.9, -0.8, 0.056, 2.8); const P = (a, b, u, v) => g.box(0xeceae2, a, 0.002, b, u, 0.0585, v); P(5, 0.04, -0.8, -2.6); P(5, 0.04, -0.8, 3.8); P(0.04, 6.4, -3.3, 0.6); P(0.04, 6.4, 1.7, 0.6); P(5, 0.04, -0.8, 0.6); [0xc8402c, 0xe3a818, 0x3f8a5a, 0x2f6f9e, 0xe07a2a].forEach((k, i) => g.lid(k, 0.5, 0.5, 2.9, 0.053, -2.6 + i * 0.52)); // (hopscotch down the side)
    Q.ground(g, x, z, GRID); run(x, z, w + 0.3, d + 0.3, link, 1.6, [0, 3, 0.7]);
    for (const s of [-1, 1]) { const q = new Skin(), [X, Z] = world(x, z, GRID, -0.8, 0.6 + s * 3.35); q.limb(0x55605c, [-0.1, 0.03, 0], [-0.1, 1.0, 0], 0.04, 0.035, 6).limb(0x55605c, [-0.1, 1.0, 0], [0.24, 1.16, 0], 0.03, 0.03, 5).box(0xe8e6df, 0.03, 0.36, 0.6, 0.26, 0.98, 0).box(0xc0392b, 0.034, 0.03, 0.24, 0.262, 1.06, 0).add(0xe06a1c, new THREE.TorusGeometry(0.09, 0.01, 4, 10), 0.38, 1.04, 0, 0, Math.PI / 2); Q.small(q, X, Z, GRID + (s > 0 ? Math.PI / 2 : -Math.PI / 2), 0.5); } }
  // ---- the lit diamonds at both ends of 47th Street's trade ----
  for (const a of [64.2, 111.8]) for (const s of [-1, 1]) { const u = -59.05 + s * 2.55, q = new Skin(), g = 'warm'; q.cyl(0x2b2d30, 0.16, 0.2, 0.24, 8, 0, 0.03, 0).cyl(0x3a3d41, 0.05, 0.07, 2.5, 8, 0, 0.25, 0); q.cyl(0x3a3d41, 0.2, 0.06, 0.1, 8, 0, 2.72, 0);
    const y = 2.82, r = 0.42; q.add(g, new THREE.ConeGeometry(r, 0.5, 8, 1, true), 0, y + 0.25, 0, 0, Math.PI).add(g, new THREE.CylinderGeometry(r * 0.62, r, 0.2, 8, 1, true), 0, y + 0.6, 0).add(0xf6f2e4, new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.01, 8), 0, y + 0.7, 0); for (let i = 0; i < 8; i++) { const t = i / 8 * 6.283 + 0.0, c = Math.cos(t), z = Math.sin(t); q.limb(0x3a3d41, [0, y, 0], [c * r, y + 0.5, z * r], 0.014, 0.014, 4).limb(0x3a3d41, [c * r, y + 0.5, z * r], [c * r * 0.62, y + 0.7, z * r * 0.62], 0.014, 0.014, 4); }
    Q.small(q, a * 0.875 + u * 0.483, a * 0.483 - u * 0.875, GRID, 0.3); }
  Object.assign(n, Q.done());
  // ---- the cranes swing, wait, and swing back ----
  n.cranes = cranes.length; if (!cranes.length) return n;
  const im = new THREE.InstancedMesh(jib().geometry(), skin(), cranes.length), o = new THREE.Object3D(); im.name = 'crane jibs'; im.castShadow = !lite; im.receiveShadow = true; im.frustumCulled = false; o.rotation.order = 'YXZ'; scene.add(im); fewSeen(c, im, 14, 700);
  const pose = (q, i) => { o.position.set(q.x, q.y ?? q.h + 0.1, q.z); o.rotation.set(0, q.ry, q.rz); o.scale.setScalar(q.k); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.instanceMatrix.needsUpdate = true; };
  cranes.forEach(pose);
  animators.push({ update(dt) {
    dt = Math.min(dt, 0.05);
    for (let i = 0; i < cranes.length; i++) {
      const q = cranes[i]; if (q.state === 2) continue;
      if (q.b.destroyed && !q.state) { q.state = 1; q.y = q.h + 0.1; }
      if (q.state) { q.vy -= 9 * dt; q.y += q.vy * dt; q.rz = Math.max(-0.85, q.rz - dt * 0.9); if (q.y <= 0.1) { q.y = 0.1; q.rz = -0.8; q.state = 2; W?.spawnExplosion?.(new THREE.Vector3(q.x, 0.6, q.z), 0.8); W?.shake?.(0.4, 0.3); } pose(q, i); continue; }
      q.t += dt; if (q.t > 26) { q.t = 0; q.from = q.ry; q.to = q.from + (rnd(q.x + q.from) - 0.5) * 3.4; } if (q.t > 12) continue; const f = q.t / 12; q.ry = q.from + (q.to - q.from) * f * f * (3 - 2 * f); pose(q, i);
    }
  } });
  return n;
}
