// The West Side Yard, where the Long Island's trains lie between the rush hours: thirty tracks side by side from Eleventh Avenue
// to the High Line, silver trains with black faces and a yellow band, the canopied walks between them, light masts, the
// workshops along 30th Street, a wall round it all. Two of the trains are being shunted. Tracks: OpenStreetMap contributors,
// ODbL 1.0; the rest from photographs. Laid out in the yard's own frame: s along the tracks (east), o across them (south).
import * as THREE from 'three';
import { trackGone, layCar, moving } from '../groundStand.js';
import { quads } from './museumCampus.js';
import { Skin, parkQuarter, skin, rnd } from './nycKit.js';
import { nycGround } from './nycMaterials.js';
import { chicagoWeather } from './chicagoMaterials.js';

const FI = 0.4939, C = Math.cos(FI), Q = Math.sin(FI), at = (s, o) => [s * C - o * Q, s * Q + o * C];
const EAST = -226.9, SOUTH = 312.95; // (the wall below Eleventh Avenue; the fence beside the last track)
// [where it lies across, its west end]
const TRACKS = [[283.25, -269], [284.15, -269], [285.04, -269], [286.24, -269], [287.14, -267.8], [288.03, -267.8], [289.2, -267.8], [290.2, -267.8], [291.18, -267.8], [292.34, -271], [293.33, -271], [294.32, -271], [295.32, -271.4], [296.32, -271.4], [297.31, -271.4], [298.31, -271], [299.3, -271], [300.3, -271], [301.47, -271], [302.46, -271], [303.44, -271], [304.43, -271], [305.42, -265.7], [306.41, -265.7], [307.58, -265.7], [308.55, -265.7], [309.52, -265.7], [310.49, -265.7], [311.46, -265.7], [312.42, -250.3]];
const WALKS = [288.61, 291.76, 300.88, 306.99], LEN = 5.1, STEP = 5.2, WIDE = 0.62;
/** The ground of the yard, and what the survey's parks have there that is not (streetsInLayout asks). */
export const inYard = (x, z, pad = 0) => { const s = x * C + z * Q, o = -x * Q + z * C; return s > -272 + pad && s < -226 && o > 282.8 && o < 321.5 - pad / 3; };
export const YARD_LOT = [[-239, 314.6], [-229, 314.6], [-229, 320.8], [-239, 320.8]].map(([s, o]) => at(s, o));

let _sleepers = null;
function sleepers() { // ties in dirty stone, a length of eight, two metres and a half across
  if (_sleepers) return _sleepers;
  const W = 256, H = 512, cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H; // (left the ties, right the stone alone)
  const g = cv.getContext('2d'); let n = 3; const r = () => rnd(n++);
  g.fillStyle = '#6f675b'; g.fillRect(0, 0, W * 2, H); for (let i = 0; i < 12000; i++) { const k = 52 + r() * 92 | 0, x = r() * W * 2, y = r() * H, a = 2 + r() * 5, b = 2 + r() * 4; g.fillStyle = 'rgba(20,17,14,.4)'; g.fillRect(x + 1, y + 1.5, a, b); g.fillStyle = `rgb(${k + 8},${k + 1},${k - 7 + r() * 8 | 0})`; g.fillRect(x, y, a, b); }
  for (let i = 0; i < 8; i++) { const y = i * 64 + 14, k = 0.8 + r() * 0.4; g.fillStyle = `rgb(${88 * k | 0},${76 * k | 0},${64 * k | 0})`; g.fillRect(8 + r() * 5, y, W - 20, 32); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(8, y + 31, W - 16, 4); for (let j = 0; j < 14; j++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,16,12' : '170,160,145'},.18)`; g.fillRect(10 + r() * 120, y + r() * 30, 40 + r() * 90, 1.5); } g.fillStyle = '#3a2a20'; for (const x of [66, 190]) g.fillRect(x - 16, y + 5, 32, 22); }
  g.fillStyle = 'rgba(30,20,12,.3)'; for (const x of [66, 190]) g.fillRect(x - 13, 0, 26, H); g.fillStyle = 'rgba(16,14,12,.35)'; g.fillRect(100, 0, 56, H); // (rust off the rails, oil between them)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.shared = true;
  const { normalMap, roughnessMap } = nycGround(new THREE.MeshStandardMaterial(), 'asphalt'); // (the streets' own shader, but by the sheet's own places)
  _sleepers = chicagoWeather(new THREE.MeshStandardMaterial({ roughness: 1, map: t, normalMap, roughnessMap }), 4); _sleepers.name = 'NYC yard sleepers'; _sleepers.userData.shared = true; return _sleepers;
}

/** An M7 of the Long Island Rail Road, along x about its middle, both ends alike. */
function car() {
  const q = new Skin(), G = 0x8d9497, D = 0x1c1f22, PANE = 0x232d34, L = LEN / 2, w = WIDE / 2, y0 = 0.17, prof = [[w, y0], [w, 0.62], [w - 0.05, 0.72], [w - 0.15, 0.79], [0, 0.81]];
  for (const s of [-1, 1]) {
    const f = [], P = (u, y, v) => [u, y, s * v], side = (u0, u1, a, b, out, l = f) => { const p = [P(u0, a, w + out), P(u1, a, w + out), P(u1, b, w + out), P(u0, b, w + out)]; l.push(s > 0 ? p : p.reverse()); };
    for (let i = 0; i < 4; i++) { const [a, ya] = prof[i], [b, yb] = prof[i + 1], p = [P(-L, ya, a), P(L, ya, a), P(L, yb, b), P(-L, yb, b)]; f.push(s > 0 ? p : p.reverse()); } q.add(0x9aa1a4, quads(f.slice(0, 1))); q.add(G, quads(f.slice(1)));
    const gl = [], dr = [], ln = []; for (const m of [-1, 1]) { for (let i = 0; i < 4; i++) side(m * (0.3 + i * 0.27) - 0.1, m * (0.3 + i * 0.27) + 0.1, 0.43, 0.59, 0.004, gl); side(m * 2.2 - 0.11, m * 2.2 + 0.11, 0.43, 0.59, 0.004, gl); side(m * 1.62 - 0.17, m * 1.62 + 0.17, y0 + 0.03, 0.65, 0.004, dr); for (const e of [-0.08, 0.08]) side(m * 1.62 + e - 0.045, m * 1.62 + e + 0.045, 0.42, 0.6, 0.008, gl); }
    for (const y of [0.24, 0.31, 0.38]) side(-L, L, y, y + 0.012, 0.003, ln); q.add(PANE, quads(gl)); q.add(0x7c8386, quads(dr)); q.add(0x6d7477, quads(ln));
  }
  for (const e of [-1, 1]) { // the face: a black mask, windows, the yellow band, lamps
    const X = e * (L + 0.012), F = (v0, v1, a, b, x = X) => { const p = [[x, a, v1], [x, a, v0], [x, b, v0], [x, b, v1]]; return e > 0 ? p : p.reverse(); };
    q.add(D, quads([F(-w, w, y0 + 0.02, 0.64), F(-w + 0.06, w - 0.06, 0.64, 0.75)])); q.add(0xe8b41c, quads([F(-w, -0.08, 0.27, 0.37, X + e * 0.004), F(0.08, w, 0.27, 0.37, X + e * 0.004), F(-0.08, 0.08, 0.21, 0.37, X + e * 0.004)])); q.add(PANE, quads([F(-w + 0.03, -0.1, 0.4, 0.58, X + e * 0.004), F(0.1, w - 0.03, 0.4, 0.58, X + e * 0.004), F(-0.05, 0.05, 0.42, 0.58, X + e * 0.004)]));
    q.add(0xfff3cf, quads([F(-0.07, -0.02, 0.67, 0.71, X + e * 0.006), F(0.02, 0.07, 0.67, 0.71, X + e * 0.006)])); q.add(0xc8281e, quads([F(-0.25, -0.2, 0.3, 0.34, X + e * 0.008), F(0.2, 0.25, 0.3, 0.34, X + e * 0.008)])); q.box(0x2a2624, 0.16, 0.07, 0.12, e * (L + 0.02), 0.13, 0);
    q.box(0x2b2927, 0.95, 0.12, 0.4, e * 1.75, 0.08, 0); const wh = []; for (const d of [-0.26, 0.26]) for (const s of [-1, 1]) { const u = e * 1.75 + d, z = s * 0.215, r = 0.09, p = [0, 1, 2, 3, 4, 5].map((k) => [u + Math.cos(k * Math.PI / 3) * r * s, 0.09 + Math.sin(k * Math.PI / 3) * r, z]); wh.push([p[0], p[1], p[2], p[3]], [p[3], p[4], p[5], p[0]]); } q.add(0x4a4540, quads(wh));
    q.box(0x6f7578, 0.62, 0.035, 0.34, e * 1.35, 0.8, 0).box(0x45494b, 0.3, 0.02, 0.26, e * 2.0, 0.805, 0);
  }
  q.box(0x24272a, 2.1, 0.13, 0.5, 0, 0.06, 0); return q;
}

export function buildYard(c) {
  const { scene, world: W, lite, animators } = c, K = parkQuarter(c, 'lateQ'), g0 = new THREE.BufferGeometry(), P = [], U = [], I = [], prop = (q, s, o, r = 0.4, ry = 0) => { const [x, z] = at(s, o); K.small(q, x, z, ry - FI, r); };
  // ---- the ground, the ties, the rails ----
  const quad = (s0, s1, o0, o1, y, u, v) => { const n = P.length / 3; for (const [s, o, a, b] of [[s0, o0, u[0], 0], [s0, o1, u[1], 0], [s1, o1, u[1], v], [s1, o0, u[0], v]]) { const [x, z] = at(s, o); P.push(x, y, z); U.push(a, b); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
{ const l = [282.85, ...TRACKS.slice(1).map(([o], k) => (o + TRACKS[k][0]) / 2), SOUTH]; for (let o = SOUTH + 1; o < 322.1; o++) l.push(o); // (the stone between, a strip at a time)
    for (let k = 1; k < l.length; k++) { const w = l[k] < 306 ? -271.9 : l[k] < 313 ? -270 : -270 + (l[k] - 312) * 1.25; quad(w, EAST, l[k - 1], l[k], 0.049, k % 2 ? [0.51, 0.99] : [0.99, 0.51], (EAST - w) / 2.1); } }
  const rails = new Skin(), [ox, oz] = at(-250, 300);
  for (const [o, w] of TRACKS) { quad(w, EAST, o - 0.27, o + 0.27, 0.0555, [0.004, 0.496], (EAST - w) / 1.05); for (const s of [-1, 1]) rails.box(0x6e5a4a, EAST - w, 0.026, 0.026, (EAST + w) / 2 + 250, 0.05, o - 300 + s * 0.1435); if (!lite) rails.box(0x8a857a, EAST - w, 0.035, 0.02, (EAST + w) / 2 + 250, 0.055, o - 300 + 0.245); rails.box(0xc8a21c, 0.12, 0.2, 0.34, w + 250.1, 0.05, o - 300); }
  g0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g0.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g0.setIndex(I); g0.computeVertexNormals(); c.addBatch(g0, sleepers(), false);
  K.ground(rails, ox, oz, -FI);
  // ---- Eleventh Avenue on its green girders over the tracks, each with its number ----
  const CON = 0xa9a498, GR = 0x47705a, TAN = 0xb39a68, secs = [[283.25 - 0.5, 291.76], [291.76, 300.88], [300.88, 306.99], [306.99, SOUTH + 0.05]];
  secs.forEach(([a, b], k) => {
    const q = new Skin(), w = b - a, m = (a + b) / 2, T = TRACKS.map(([o], i) => [o - m, i + 1]).filter(([v]) => Math.abs(v) < w / 2); // (local x: along the avenue; its face looks west)
    q.box(CON, w, 0.16, 0.74, 0, 1.1, 0).box(GR, w, 0.2, 0.06, 0, 1.0, 0.4).box(GR, w, 0.03, 0.12, 0, 1.0, 0.42).box(GR, w, 0.03, 0.12, 0, 1.2, 0.42).box(0x17181a, w, 1.02, 0.5, 0, 0, -0.1); q.wall('panel', w, 1.3, 0, 0, -0.36, Math.PI);
    for (const [v, i] of T) { q.box(CON, 0.13, 1.02, 0.6, v - 0.5, 0, 0.06); q.box(0xf0b418, 0.2, 0.16, 0.02, v, 1.32, 0.4); q.sign(String(i), 'dark', 0.12, v, 1.335, 0.412, 0, { w: 0.16 }); } q.box(CON, 0.13, 1.02, 0.6, w / 2 - 0.06, 0, 0.06);
    q.rail(0x8d9396, [-w / 2, 0.36], [w / 2, 0.36], 1.26, 0.42, 0.5, { t: 0.014 });
    const [x, z] = at(EAST + 0.36, m); K.put('west_side_yard_' + k, x, z, -FI - Math.PI / 2, [w, 0.8, 1.3], q, { land: null, one: true, hp: 16, tint: CON });
  });
  // ---- the walks, canopies on green posts; the masts; the walls ----
  for (const o of lite ? [291.76, 300.88] : WALKS) for (let s = -262; s < -230; s += 3) {
    const q = new Skin(); q.box(0x9a968c, 3, 0.2, 0.36, 0, 0.05, 0).box(0x6b4a42, 3, 0.03, 0.5, 0, 0.98, 0).box(GR, 3, 0.06, 0.04, 0, 0.93, 0.2).box(GR, 3, 0.06, 0.04, 0, 0.93, -0.2); for (const u of [-1, 0.5]) q.box(GR, 0.05, 0.72, 0.05, u, 0.25, 0); if (Math.round(s) % 2) q.box(0xd8d6cc, 0.34, 0.4, 0.18, -0.3, 0.25, 0); prop(q, s, o, 1.1);
  }
  for (const o of [286, 297.8, 309]) for (const s of [-266.6, -254, -241.5, -229.5]) { const q = new Skin(); q.cyl('steel', 0.02, 0.04, 3.0, 6, 0, 0.05, 0, true).box('steel', 0.5, 0.03, 0.05, 0, 3.0, 0); for (const u of [-0.22, 0, 0.22]) q.box(0xe9ebe6, 0.14, 0.05, 0.12, u, 2.95, 0.06); prop(q, s, o === 286 ? 285.64 : o === 309 ? 306.99 : 300.88, 0.3); }
  const wall = (s0, o0, s1, o1) => { const l = Math.hypot(s1 - s0, o1 - o0), n = Math.round(l / 2), r = Math.atan2(-(o1 - o0), s1 - s0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, q = new Skin(); q.box(TAN, l / n - 0.03, 0.62, 0.07, 0, 0.04, 0).box(0x9c875a, l / n, 0.05, 0.11, 0, 0.64, 0).box(0x9c875a, 0.06, 0.62, 0.1, -l / n / 2 + 0.03, 0.04, 0); if (!lite) q.rail(0x8d9396, [-l / n / 2, 0], [l / n / 2, 0], 0.69, 0.34, 0.5, { t: 0.012 }); prop(q, s0 + (s1 - s0) * t, o0 + (o1 - o0) * t, 0.9, r); } };
  wall(-271.6, 282.82, EAST, 282.82); wall(EAST - 0.05, SOUTH + 0.2, EAST - 0.05, 321.6); wall(-257, 321.8, -245.5, 322.1); wall(-242.5, 322.1, EAST, 322.1);
  if (!lite) for (let s = -262; s < EAST - 3; s += 3) if (Math.abs(s + 244) > 1.6) { const q = new Skin(); q.rail(0x8d9396, [-1.5, 0], [1.5, 0], 0.05, 0.5, 0.75, { t: 0.014 }).box(0x8d9396, 3, 0.012, 0.012, 0, 0.3, 0); prop(q, s, SOUTH + 0.12, 1.2); }
  // ---- the workshops, and what lies about ----
  const put = (id, q, s, o, [w, d, h], ry = 0, hp = 22) => { const [x, z] = at(s, o); return K.put('west_side_yard_' + id, x, z, ry - FI, [w, d, h], q, { land: null, one: true, hp, tint: 0xd8d6ce }); };
  { const q = new Skin(); q.block('whitewin', 11, 1.55, 2.9, 0, 0, 0, 0, { n: 14, nd: 4, m: 2, top: 0xb9b7b0 }).box(0xe4e1d8, 11.1, 0.1, 3.0, 0, 1.55, 0).box(0x8f9598, 1.2, 0.35, 0.8, -3, 1.62, 0.3).box(0x8f9598, 0.7, 0.3, 0.6, 1.2, 1.62, -0.5).box(0x9a9fa2, 1.6, 0.25, 0.7, 3.6, 1.62, 0.2); q.block('whitewin', 4, 0.75, 2.2, -2.6, 1.6, 0, 0, { n: 6, nd: 3, m: 1, top: 0xb9b7b0 }); for (const u of [-4.2, 0.4, 3.4]) q.box(0x4e5a62, 0.9, 0.95, 0.03, u, 0, -1.46); put('shops', q, -255.4, 317.3, [11, 2.9, 2.3]); }
  { const q = new Skin(); q.block('whitewin', 5, 0.85, 1.8, 0, 0, 0, 0, { n: 7, nd: 3, m: 1, top: 0xc3c1ba }).box(0xe4e1d8, 5.08, 0.07, 1.88, 0, 0.85, 0).box(0x8f9598, 0.7, 0.24, 0.5, 1, 0.92, 0); put('office', q, -243.2, 315.1, [5, 1.8, 0.95]); }
  const box = (k) => { const q = new Skin(); q.box(k, 1.22, 0.52, 0.49, 0, 0.03, 0); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) q.box(k === 0xe6e4dc ? 0xc9c7bf : k, 0.03, 0.46, 0.012, -0.55 + i * 0.1, 0.06, s * 0.249); return q; };
  [[-247.6, 317.6, 0xe6e4dc, 0], [-247.6, 318.3, 0x9c2f26, 0.03], [-246.1, 318, 0x2f5f93, 1.5], [-248, 319.8, 0xe6e4dc, 0.1]].forEach(([s, o, k, r]) => prop(box(k), s, o, 0.7, r));
  for (const [s, o, r, k] of [[-244.2, 318.2, 0.1, 0x7a6550], [-243.4, 319.1, 0, 0x8d7458], [-242.2, 318.3, 1.4, 0x7a6550], [-245, 320.4, 0, 0x6e6a64]]) { const q = new Skin(); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) q.box(rnd(i + j * 5 + s) < 0.5 ? k : 0x5f4f40, 0.9, 0.055, 0.1, (rnd(i * 3 + j) - 0.5) * 0.08, 0.05 + j * 0.06, -0.17 + i * 0.115); prop(q, s, o, 0.5, r); }
  { // the red crane that lifts the rails
    const q = new Skin(), R = 0xc2341f, D = 0x24272a; q.box(R, 2.3, 0.2, 0.66, 0, 0.32, 0).box(R, 0.8, 0.42, 0.6, -0.5, 0.52, 0).box(D, 0.5, 0.34, 0.26, 0.15, 0.52, 0.2).box('glass', 0.52, 0.2, 0.27, 0.15, 0.62, 0.2).box(0x3a3d40, 0.4, 0.4, 0.58, -1.05, 0.52, 0);
    for (const u of [-0.8, 0.8]) for (const s of [-1, 1]) { q.add(D, new THREE.CylinderGeometry(0.27, 0.27, 0.2, 12), u, 0.29, s * 0.34, 0, Math.PI / 2); q.add(0xd8d6ce, new THREE.CylinderGeometry(0.12, 0.12, 0.21, 8), u, 0.29, s * 0.34, 0, Math.PI / 2); } for (const u of [-1.25, 1.25]) q.box(R, 0.12, 0.1, 1.7, u, 0.3, 0).box(D, 0.2, 0.24, 0.2, u, 0.05, 0.8).box(D, 0.2, 0.24, 0.2, u, 0.05, -0.8);
    q.limb(0xd8d4cc, [-0.55, 0.85, -0.05], [2.6, 3.1, -0.05], 0.12, 0.1, 4).limb(R, [2.4, 2.96, -0.05], [4.6, 4.5, -0.05], 0.08, 0.07, 4).limb(0x3a3d40, [0.2, 0.7, -0.05], [1.2, 2.05, -0.05], 0.05, 0.05, 5).limb('steel', [4.6, 4.5, -0.05], [4.6, 1.5, -0.05], 0.012, 0.012, 3).box(0xe8b41c, 0.12, 0.16, 0.1, 4.6, 1.36, -0.05); put('crane', q, -236, 313.9 + 7.0, [2.4, 0.9, 1.1], 0.35, 10);
  }
  const n = K.done();
  // ---- the trains: how each track is let, from its east end ----
  const cars = [], movers = [];
  TRACKS.forEach(([o, w], i) => {
    const most = Math.floor((EAST - 0.4 - w) / STEP), shunt = i === 8 || i === 21; let k = shunt ? 4 : rnd(i * 3.1 + 2) < 0.16 ? 0 : Math.min(most, 3 + Math.floor(rnd(i * 7.7) * 6)); if (lite && !shunt) k = i % 2 ? Math.min(k, 5) : 0;
    const from = rnd(i * 5.3) < 0.5 ? EAST - 0.4 : w + 0.4 + k * STEP, list = []; for (let j = 0; j < k; j++) { const q = { s: from - STEP * (j + 0.5), o, state: 0, t: 0, side: 1, w: 0, slip: 0 }; cars.push(q); list.push(q); }
    if (shunt) movers.push({ list, a: w + 0.6 + k * STEP, b: EAST - 0.5, v: i === 8 ? 1.5 : 1.15, off: i * 7, wreck: false });
  });
  const im = new THREE.InstancedMesh(car().geometry(), skin(), cars.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), sc = new THREE.Vector3(); im.name = 'yard trains'; im.castShadow = !lite; im.receiveShadow = true; scene.add(im);
  const pose = (i) => { const p = cars[i], a = Math.min(1, p.t), [x, z] = at(p.s, p.o + p.side * p.slip * a), flat = p.state === 2 ? 1 - 0.7 * a : 1, G = layCar(x, z, C, Q, LEN); e.set(p.state === 1 ? p.side * a * p.w : 0, -FI + (p.state ? p.side * a * 0.07 : 0), G.a); q.setFromEuler(e); im.setMatrixAt(i, M.compose(v.set(x, G.y + 0.07 + (p.state === 1 ? Math.sin(a * p.w) * 0.24 : 0), z), q, sc.set(1, flat, p.state === 2 ? 1 + 0.12 * a : 1))); };
  for (let i = 0; i < cars.length; i++) pose(i);
  let live = 0;
  const near = (x, z, R) => {
    const s = x * C + z * Q, o = -x * Q + z * C; if (s < -275 - R || s > EAST + R + 3 || o < 281 - R || o > 314 + R) return;
    let booms = 0;
    for (let i = 0; i < cars.length; i++) {
      const p = cars[i]; if (p.state === 2 || Math.hypot(Math.max(0, Math.abs(p.s - s) - LEN / 2), Math.max(0, Math.abs(p.o - o) - WIDE / 2)) >= R * 0.8) continue; if (p.state === 1 && p.t < 1) continue;
      if (!p.state) { p.state = 1; p.t = 0; p.side = p.o >= o ? 1 : -1; p.w = 0.35 + rnd(i) * 0.5; p.slip = 0.12 + rnd(i + 9) * 0.25; } else { p.state = 2; p.t = 0; W?.onCarDestroyed?.(); if (booms++ < 2) W?.spawnExplosion?.(new THREE.Vector3(...((a) => [a[0], 0.6, a[1]])(at(p.s, p.o))), 0.7); }
      live = 1; for (const m of movers) if (m.list.includes(p) && !m.wreck) { m.wreck = true; W?.shake?.(0.4, 0.3); }
    }
  };
  W?.fellHooks?.push(near);
  let tread = 0;
  animators.push({ update(dt, t) {
    let up = false;
    for (const m of movers) { if (m.wreck) continue; const run = m.b - m.a, T = run / m.v * 1.5, all = 2 * (T + 9), p = (t + m.off) % all, f = p < T ? p / T : p < T + 9 ? 1 : p < 2 * T + 9 ? 1 - (p - T - 9) / T : 0, h = m.a + run * f * f * (3 - 2 * f); if (h === m.at) continue; m.at = h; m.list.forEach((k, j) => { k.s = h - STEP * (j + 0.5); }); up = true; }
    if (moving(at(-250, 297)[0], at(-250, 297)[1], 40)) for (let i = 0; i < cars.length; i++) { const p = cars[i], [x, z] = at(p.s, p.o); if (moving(x, z, LEN)) { pose(i); up = true; } } // (the ground under them is going)
    for (const m of movers) if (!m.wreck && m.list.length) for (const k of [m.list[0].s + LEN * 0.7, m.list[m.list.length - 1].s - LEN * 0.7]) if (trackGone(...at(k, m.list[0].o))) m.wreck = true;
    if (live) { live = 0; for (let i = 0; i < cars.length; i++) { const p = cars[i]; if (p.state && p.t < 1) { p.t = Math.min(1, p.t + dt * (p.state === 1 ? 1.8 : 4)); pose(i); live = 1; } } up = true; }
    if (up) { for (const m of movers) if (!m.wreck) for (const k of m.list) pose(k.i ??= cars.indexOf(k)); im.instanceMatrix.needsUpdate = true; }
    const k = W?.kaijuPos; tread -= dt; if (k && (k.y || 0) < 2 && tread <= 0) { tread = 0.15; near(k.x, k.z, 1.9); }
  } });
  return { cars: cars.length, ...n };
}
