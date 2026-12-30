// What stands and is painted along Seattle's kerbs: the cycle tracks of Second Avenue, Pike and Pine, Seventh, Ninth and the waterfront
// with their posts, and the people who ride on them; Bell Street's four blocks laid as a park; each district's own lamps, the street
// clocks, letter boxes, pay stations, painted signal cabinets, scooters for hire, bicycles at the racks.
// Tracks and clocks from OpenStreetMap contributors, ODbL 1.0 (tools/build_seattle_cycle.py). Units: .2 u a metre. +X east, -Z north.
import * as THREE from 'three';
import { F, LAMPS, along, many, groundOf, hash, METAL, GLOW } from './seattleParkKit.js';
import { Skin } from './seattleKit.js';

const PI = Math.PI, IRON = METAL + 0x24322c;

// ---- cycle tracks ----
/** Where the tracks of the map lie in the game's (wider) streets: { runs: [{ kind, pts: [x, z, street?, dx, dz, w] }], on(x, z) }. */
export function planCycle({ data, edgeAt, clear }) {
  const runs = [], cells = new Map(), key = (x, z) => Math.floor(x / 1.2) * 4096 + Math.floor(z / 1.2);
  for (const [kind, side, P] of data.lines) {
    let run = []; const cut = () => { if (run.length > 3) runs.push({ kind, pts: run }); run = []; };
    along(P, 1.5, (p, q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, X = (q[0] - p[0]) / l, Z = (q[1] - p[1]) / l, x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, e = edgeAt(x, z, side ? 1 : 1.7), f = e && X * e[4] + Z * e[5]; let c;
      if (e && Math.abs(f) > 0.9 && e[6] >= 1.9) { // (beside the kerb, on the side it has in the map)
        const s = side || ((x - e[0]) * -Z + (z - e[1]) * X >= 0 ? 1 : -1), dx = e[4] * Math.sign(f), dz = e[5] * Math.sign(f), w = kind === 2 ? 0.74 : 0.5, o = s * (e[6] - w / 2 - 0.03); c = [e[0] - dz * o, e[1] + dx * o, true, dx, dz, w, s];
      } else if (side || e && e[6] - Math.hypot(x - e[0], z - e[1]) > 0.4 && Math.abs(f) > 0.5) return; else c = [x, z, false, X, Z, 0.6, 1];
      if (!clear(c[0], c[1])) return cut(); const n = run[run.length - 1]; if (n && Math.hypot(c[0] - n[0], c[1] - n[1]) > 6.5) cut(); run.push(c);
    }); cut();
  }
  // (a street that has them on the map twice, as a tag and as a way: once)
  for (const r of runs) for (const c of r.pts) { const k = key(c[0], c[1]), had = cells.get(k); if (had && had !== r) c.twice = true; else cells.set(k, r); }
  return { runs, on: (x, z) => { const i = Math.floor(x / 1.2), j = Math.floor(z / 1.2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const c of cells.get((i + a) * 4096 + j + b)?.pts || []) if (c[2] && Math.hypot(c[0] - x, c[1] - z) < 0.95) return true; return false; } };
}

const wheel = (a, z, c) => { const n = 10; for (let i = 0; i < n; i++) { const p = i / n * 2 * PI, q = (i + 1) / n * 2 * PI, P = (t, r, x) => [x, 0.15 + Math.sin(t) * r, z + Math.cos(t) * r]; for (const s of [-1, 1]) { const Q = [P(p, 0.15, s * 0.006), P(q, 0.15, s * 0.006), P(q, 0.128, s * 0.006), P(p, 0.128, s * 0.006)]; a.quad(c, ...(s > 0 ? Q : Q.reverse())); } if (i % 5 === 0) a.quad(0x8a8f92, P(p, 0.128, 0.004), P(p + 0.09, 0.128, 0.004), P(p + PI + 0.09, 0.128, 0.004), P(p + PI, 0.128, 0.004)).quad(0x8a8f92, P(p + PI, 0.128, -0.004), P(p + PI + 0.09, 0.128, -0.004), P(p + 0.09, 0.128, -0.004), P(p, 0.128, -0.004)); } };
/** A bicycle, facing +z; its frame white, for its owner's colour. */
export const bicycle = (a) => { const c = 0xf4f4f0, k = 0x24282a, bar = (c, p, q, r) => a.limb(c, p, q, r, r, 3); wheel(a, 0.23, k); wheel(a, -0.23, k); bar(c, [0, 0.12, -0.02], [0, 0.4, -0.08], 0.009); bar(c, [0, 0.12, -0.02], [0, 0.36, 0.155], 0.01); bar(c, [0, 0.36, -0.072], [0, 0.39, 0.15], 0.009); bar(c, [0, 0.12, -0.02], [0, 0.15, -0.23], 0.008); bar(c, [0, 0.33, -0.066], [0, 0.15, -0.23], 0.007); bar(k, [0, 0.44, 0.145], [0, 0.15, 0.23], 0.009); a.box(k, 0.2, 0.014, 0.014, 0, 0.445, 0.15).box(k, 0.055, 0.022, 0.1, 0, 0.405, -0.08); };

export function layCycle({ scene, world, lite, plan, inlaid, big, people }) {
  const g = new Skin(lite), marks = [], post = lite ? null : many(scene, (a) => a.box(0xf0f0ea, 0.022, 0.3, 0.022, 0, 0, 0).box(0x3a3f42, 0.05, 0.015, 0.05, 0, 0, 0)); let len = 0, riders = 0;
  const strip = (c, A, B, o, w, y) => { const q = (P, k) => [P[0] - P[4] * k, y, P[1] + P[3] * k]; g.quad(c, q(A, o + w / 2), q(B, o + w / 2), q(B, o - w / 2), q(A, o - w / 2)); };
  for (const r of plan.runs) {
    let since = 9, since2 = 0;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const A = r.pts[i], B = r.pts[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (A.twice || B.twice || !A[2] || !B[2] || l > 3.2 || A[3] * B[3] + A[4] * B[4] < 0.9) { since = 0; continue; }
      if (big((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) { since = 0; continue; } // (a crossing)
      const s = A[6], w = A[5]; len += l; strip(since < 3 && r.kind ? 0x2f7a4c : r.kind ? 0x3b4245 : 0x43474a, A, B, 0, w, 0.066); strip(0xe8e6de, A, B, -s * (w / 2 + 0.01), 0.035, 0.068); if (r.kind === 2 && i % 2) strip(0xd9b13a, A, B, 0, 0.026, 0.068);
      if (r.kind && post && i % 2) post(A[0] + A[4] * s * (w / 2 + 0.08), A[1] - A[3] * s * (w / 2 + 0.08)); since += l; since2 += l; if (since > 2 && since2 > 11) { since2 = 0; marks.push([A[0], A[1], Math.atan2(A[3], A[4]) + PI]); }
    }
    const L = r.pts.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]) : 0), 0); if (L > 22 && !lite) riders += people.ride(r.pts.map((p) => [p[0], p[1]]), Math.max(1, Math.round(L / (r.kind === 2 ? 30 : 44))), r.kind === 2);
  }
  const put = (o, n) => { o.name = n; o.receiveShadow = true; o.castShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); scene.add(o); }, m = g.build().children[0]; if (m) { m.material = inlaid; put(m, 'cycle tracks'); }
  if (marks.length) { // (the painted bicycle)
    const t = new Skin(lite), c = 0xe8e6de, ring = (x) => { for (let i = 0; i < 8; i++) { const p = i / 8 * 2 * PI, q = (i + 1) / 8 * 2 * PI, P = (a, r) => [x + Math.cos(a) * r, 0, -0.05 + Math.sin(a) * r]; t.quad(c, P(p, 0.075), P(p, 0.1), P(q, 0.1), P(q, 0.075)); } }, line = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), X = -(b[1] - a[1]) / l * 0.013, Z = (b[0] - a[0]) / l * 0.013; t.quad(c, [a[0] - X, 0, a[1] - Z], [a[0] + X, 0, a[1] + Z], [b[0] + X, 0, b[1] + Z], [b[0] - X, 0, b[1] - Z]); };
    ring(-0.13); ring(0.13); line([-0.13, -0.05], [-0.06, -0.2]); line([-0.06, -0.2], [0.08, -0.2]); line([-0.06, -0.2], [0, -0.05]); line([0, -0.05], [0.08, -0.2]); line([0.07, -0.24], [0.13, -0.05]); line([-0.13, -0.05], [0, -0.05]); const G = t.build().children[0].geometry, im = new THREE.InstancedMesh(G, inlaid, marks.length), M = new THREE.Matrix4(); marks.forEach(([x, z, a], i) => im.setMatrixAt(i, M.makeRotationY(a).setPosition(x, 0.069, z))); im.frustumCulled = false; put(im, 'cycle marks');
  }
  return { length: Math.round(len), marks: marks.length, riders };
}

// ---- Bell Street Park (2014): First Avenue to Fifth, one level from house to house ----
const BELL = [[-60.5, -108.4], [-47.8, -123.1], [-34.6, -137.9], [-21.7, -152.6], [-10, -166]], cutBack = (a, b, by) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = by / l; return [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], [b[0] - (b[0] - a[0]) * k, b[1] - (b[1] - a[1]) * k]]; };
const BLOCKS = BELL.slice(1).map((b, i) => cutBack(BELL[i], b, 4.1));
export const onBell = (x, z) => x > -64 && x < -6 && z < -104 && z > -170 && BLOCKS.some(([a, b]) => { const X = b[0] - a[0], Z = b[1] - a[1], t = ((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z); return t > 0 && t < 1 && Math.hypot(x - a[0] - X * t, z - a[1] - Z * t) < 1.2; });
export function layBell({ beds, addBatch, ribbon, free, people, lite }) {
  const M = { setts: groundOf('setts'), stone: groundOf('stone'), weave: groundOf('weave') };
  for (const [a, b] of BLOCKS) {
    addBatch(ribbon([a, b], -3.1, 3.1, 0.064, 1), M.stone); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.2), q = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i < n; i++) { const o = (hash(i, a[0]) - 0.5) * 1.1; addBatch(ribbon([q(i / n), q((i + 0.5) / n)], -2.1 + o, 1.9 + o, 0.0665, 1), i % 2 ? M.setts : M.weave); }
    const X = (b[0] - a[0]), Z = (b[1] - a[1]), l = Math.hypot(X, Z), dx = X / l, dz = Z / l, ry = Math.atan2(dx, dz);
    for (let d = 0.8, i = 0; d < l; d += 1.7, i++) for (const s of [-1, 1]) { const k = hash(i, s + a[0]), o = s * (2.15 + (i % 3) * 0.16), x = a[0] + dx * d - dz * o, z = a[1] + dz * d + dx * o; if (!free(x, z) || k < 0.12) continue; const face = ry + (s > 0 ? -PI / 2 : PI / 2);
      beds.piece(x, z, 0.5, (B) => B.at(x, 0.06, z, k < 0.55 ? ry : face, () => (k < 0.55 ? F.planter(B, 0.42, 1.25, 0x6b6e6e, 0.16) : k < 0.75 ? F.bench(B) : k < 0.88 ? F.table(B, 0) : F.slab(B, 0.6, 0x9a9c98)))); if (k >= 0.55 && k < 0.75 && hash(x, z) < 0.6) people.add(x + Math.sin(face) * 0.02, z + Math.cos(face) * 0.02, face, 'sit', 0.26); }
    people.stroll([a, b], lite ? 1 : 5, 1.9, 0.07);
  }
}

// ---- lamps by district ----
const SHORE = [[-124, -98], [-76, -58], [-48, -26], [-20, -3], [2, 17], [19, 41], [38, 72], [56, 104], [72, 130], [92, 160], [97, 205]], near = (P, x, z) => { let b = 1e9; for (let i = 1; i < P.length; i++) { const p = P[i - 1], X = P[i][0] - p[0], Z = P[i][1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * X + (z - p[1]) * Z) / (X * X + Z * Z))); b = Math.min(b, Math.hypot(x - p[0] - X * t, z - p[1] - Z * t)); } return b; };
// (Jackson and King Streets: dragons of steel wound round the poles, 2002)
const dragon = (a) => {
  const P = [], c = 0xc8302a; a.cyl(METAL + 0x3f4a48, 0.05, 0.07, 0.12, 6).limb(METAL + 0x3f4a48, [0, 0, 0], [0, 1.75, 0], 0.032, 0.022, 6).bar(METAL + 0x3f4a48, [0, 1.7, 0], [0, 1.78, 0.62], 0.02).box(METAL + 0x5b6368, 0.09, 0.04, 0.2, 0, 1.75, 0.62).box(GLOW + 0xfff0cc, 0.07, 0.008, 0.14, 0, 1.742, 0.62);
  for (let i = 0; i <= 12; i++) { const t = i / 12, q = t * 9.2; P.push([Math.cos(q) * (0.075 + t * 0.03), 0.72 + t * 0.62, Math.sin(q) * (0.075 + t * 0.03)]); } a.pipe(c, P, 0.03, 4); const h = P[12]; a.box(0xe0a92c, 0.1, 0.08, 0.13, h[0], h[1] - 0.02, h[2] + 0.05).box(c, 0.07, 0.03, 0.09, h[0], h[1] - 0.03, h[2] + 0.13); for (const s of [-1, 1]) a.limb(0xe0a92c, [h[0] + s * 0.03, h[1] + 0.05, h[2] + 0.02], [h[0] + s * 0.07, h[1] + 0.14, h[2] - 0.05], 0.01, 0.003, 3); for (let i = 1; i < 12; i += 2) a.box(0x2f8a5a, 0.022, 0.05, 0.022, P[i][0] * 1.4, P[i][1] + 0.01, P[i][2] * 1.4);
};
/** lamp(x, z, ry) -> true where a district has its own. */
export const districtOf = (x, z) => (x > 108 && x < 200 && z > 134 && z < 212 ? 'globes' : x > 206 && z > 168 && z < 262 ? 'red' : near(SHORE, x, z) < 7.5 ? 'mast' : null);
export function districtLamps(scene, lite) {
  const made = {}, of = (k, fn) => made[k] ||= many(scene, fn, lite), at = {}, note = (k, x, z) => { (at[k] ||= []).push([+x.toFixed(1), +z.toFixed(1)]); }; districtLamps.at = at; let n = 0;
  return (x, z, ry) => {
    const k = districtOf(x, z); if (k === 'globes') { of('globes', LAMPS.globes)(x, z, ry); note('globes', x, z); return true; }
    if (k === 'red') { note('red', x, z); (n++ % 2 ? of('dragon', dragon) : of('lantern', LAMPS.lantern))(x, z, ry); return true; }
    if (k) { of('mast', LAMPS.mast)(x, z, ry); note('mast', x, z); return true; }
    return false;
  };
}

// ---- clocks and the small things of the kerb ----
const dial = (a, r, x, y, z, ry, t) => a.at(x, y, z, ry, () => { a.disc(IRON, r * 1.12, 0, 0, 0, 0, 16).disc(GLOW + 0xf6efd8, r, 0, 0, 0.006, 0, 16); for (let i = 0; i < 12; i++) { const q = i * PI / 6; a.box(0x22262a, 0.012, 0.026, 0.004, Math.sin(q) * r * 0.84, Math.cos(q) * r * 0.84 - 0.013, 0.01); } for (const [q, l] of [[t * 0.52, 0.5], [t * 6.28, 0.78]]) a.bar(0x22262a, [0, 0, 0.014], [Math.sin(q) * r * l, Math.cos(q) * r * l, 0.014], 0.014, 0.006); });
const CLOCKS = [[93.57, -70.45, 0.846, 4, 0x24432f], [126.8, 191.55, 0, 2, 0x24322c], [5.32, -303.84, 1.571, 2, 0x5a2a24], [98.07, 20.21, -0.54, 2, 0x24322c]];
const streetClock = (a, faces, c) => { a.cyl(METAL + c, 0.12, 0.15, 0.1, 8).cyl(METAL + c, 0.09, 0.11, 0.22, 8, 0, 0.1, 0).limb(METAL + c, [0, 0.3, 0], [0, 1.06, 0], 0.05, 0.036, 8).cyl(METAL + 0xb08a3a, 0.055, 0.055, 0.03, 8, 0, 0.32, 0).cyl(METAL + 0xb08a3a, 0.05, 0.05, 0.03, 8, 0, 1.02, 0); if (faces === 4) { a.box(METAL + c, 0.36, 0.4, 0.36, 0, 1.08, 0).hip(METAL + c, 0.42, 0.42, 0.14, 0, 1.48, 0, 0, 0.04).ball(METAL + 0xb08a3a, 0.035, 0, 1.65, 0, 6); for (let i = 0; i < 4; i++) dial(a, 0.145, Math.sin(i * PI / 2) * 0.185, 1.28, Math.cos(i * PI / 2) * 0.185, i * PI / 2, 10.17); } else { a.at(0, 1.28, 0, 0, () => { for (const s of [0, PI]) dial(a, 0.17, 0, 0, s ? -0.07 : 0.07, s, 10.17); }); const n = 14; for (let i = 0; i < n; i++) { const p = i / n * 2 * PI, q = (i + 1) / n * 2 * PI, P = (t, z) => [Math.cos(t) * 0.195, 1.28 + Math.sin(t) * 0.195, z]; a.quad(METAL + c, P(p, 0.07), P(p, -0.07), P(q, -0.07), P(q, 0.07)); } a.ball(METAL + 0xb08a3a, 0.04, 0, 1.52, 0, 6); } };

const ART = [[0x2f6fa8, 0xe8b23a, 0xd8503a], [0x3a8a6a, 0xf0e6d0, 0xe07a3a], [0x5a3a8a, 0x5ac0c8, 0xf0c84a], [0xc84a7a, 0x2a3a5a, 0xf0e6d0]];
const KERB = {
  letters: (a) => { a.box(0x1f4a8a, 0.18, 0.3, 0.17, 0, 0.06, 0); for (const x of [-0.07, 0.07]) for (const z of [-0.06, 0.06]) a.box(0x1f4a8a, 0.03, 0.06, 0.03, x, 0, z); const n = 6; for (let i = 0; i < n; i++) { const p = i / n * PI, q = (i + 1) / n * PI, P = (t, x) => [x, 0.36 + Math.sin(t) * 0.085, -Math.cos(t) * 0.085]; a.quad(0x2a5a9c, P(p, 0.09), P(p, -0.09), P(q, -0.09), P(q, 0.09)); for (const s of [-1, 1]) { const T = [P(p, s * 0.09), P(q, s * 0.09), [s * 0.09, 0.36, 0]]; a.quad(0x1f4a8a, ...(s > 0 ? [T[1], T[0], T[2], T[2]] : [T[0], T[1], T[2], T[2]])); } } a.box(0xf0f0ea, 0.12, 0.05, 0.004, 0, 0.24, 0.087).box(0x16365f, 0.13, 0.025, 0.01, 0, 0.39, 0.08); },
  pay: (a) => { a.box(METAL + 0x5b6368, 0.1, 0.46, 0.08, 0, 0, 0).box(0x2f6a9a, 0.12, 0.13, 0.09, 0, 0.46, 0).box(0x9ab4a0, 0.07, 0.04, 0.004, 0, 0.4, 0.043).box(0xf0f0ea, 0.05, 0.07, 0.004, 0, 0.49, 0.047); },
  scooters: (a) => { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.2, c = i < 3 ? 0x5ac83a : 0x2a3038; a.box(c, 0.06, 0.02, 0.3, x, 0.05, -0.02).box(0x22262a, 0.02, 0.07, 0.07, x, 0, 0.16).box(0x22262a, 0.02, 0.07, 0.07, x, 0, -0.18).limb(0xe9ebe6, [x, 0.07, 0.13], [x, 0.42, 0.07], 0.012, 0.012, 4).box(0x22262a, 0.16, 0.014, 0.014, x, 0.42, 0.07); } },
  wayfinder: (a) => { a.box(0x25493f, 0.2, 0.72, 0.035, 0, 0.04, 0).box(0x8a9a94, 0.24, 0.04, 0.09, 0, 0, 0); for (const s of [-1, 1]) a.box(0xe9e6d8, 0.16, 0.28, 0.003, 0, 0.24, s * 0.019).box(0xe0a92c, 0.2, 0.05, 0.003, 0, 0.68, s * 0.019); },
};
/** Every `step` along both kerbs of the streets: f(x, z on the kerb, heading out of the street, along, the block's length, count). */
export function alongKerbs(chains, step, f) { let i = 0; for (const c of chains) { if (c.road?.expressway || c.hw < 1.5) continue; const P = c.pts, S = [0]; for (let k = 1; k < P.length; k++) S.push(S[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); const l = S[S.length - 1]; if (l < 8) continue; for (let d = c.hw + 1.4, k = 1; d < l - 3; d += step) { while (S[k] < d) k++; const a = P[k - 1], b = P[k], m = S[k] - S[k - 1] || 1, X = (b[0] - a[0]) / m, Z = (b[1] - a[1]) / m, t = d - S[k - 1]; for (const s of [-1, 1]) f(a[0] + X * t - Z * s * c.hw, a[1] + Z * t + X * s * c.hw, Math.atan2(-Z * s, X * s), d, l, i++); } } }
const cabinet = (a, k) => { const c = ART[k]; a.box(0x9a9c98, 0.32, 0.04, 0.24, 0, 0, 0).box(c[0], 0.27, 0.48, 0.19, 0, 0.04, 0).box(0x7f8486, 0.29, 0.02, 0.21, 0, 0.52, 0); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = (hash(i, k) - 0.5) * 0.2, y = 0.1 + hash(k, i) * 0.34, r = 0.025 + hash(i, k + 5) * 0.04; a.disc(c[1 + i % 2], r, x, y, s * 0.098, s > 0 ? 0 : PI, 7); } };

export function furnishKerbs({ scene, world, beds, lite, chains, racks, free, ok, edgeAt }) {
  for (let [x, z, ry, n, c] of CLOCKS) { const e = edgeAt(x, z, 0.4); if (e) { const at = (d, s) => [e[0] + e[2] * s * (e[6] + 0.4) + e[4] * d, e[1] + e[3] * s * (e[6] + 0.4) + e[5] * d], p = [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6].flatMap((d) => [at(d, 1), at(d, -1)]).find((p) => free(...p)); if (!p) continue; [x, z] = p; } if (ok(x, z)) beds.piece(x, z, 0.5, (b) => b.at(x, 0.03, z, ry, () => streetClock(b, n, c))); } // (on the walk: the game's streets are wider)
  if (lite) return {}; const st = {}, M = {}, put = (k, x, z, ry) => { if (!free(x, z)) return false; (M[k] ||= many(scene, KERB[k] || ((a) => cabinet(a, +k.slice(3)))))(x, z, ry, 1, 0.045); (st.at ||= {})[k] ||= [+x.toFixed(1), +z.toFixed(1), +ry.toFixed(2)]; st[k] = (st[k] || 0) + 1; return true; };
  const town = (x, z) => x > -150 && x < 205 && z > -235 && z < 262 || z < -235 && x > 20 && x < 165 || x < -150 && z < -225 || x > 200 && z > 165 && z < 262;
  alongKerbs(chains, 3.4, (x, z, ry, d, l, i) => { // (their fronts to the walk, the signal cabinets at the corners)
    if (!town(x, z)) return; const k = hash(x, z), end = Math.min(d, l - d) < 5, at = (out) => [x + Math.sin(ry) * out, z + Math.cos(ry) * out], way = (n, out, r = 0) => put(n, ...at(out), ry + r);
    if (end) { if (k < 0.1) way('art' + i % 4, 0.75, PI / 2); else if (k < 0.17) way('letters', 0.26, 0); else if (k < 0.21) way('wayfinder', 0.3, PI / 2); } else if (k < 0.13) way('pay', 0.16, 0); else if (k < 0.185) way('scooters', 0.3, PI / 2 + 0.5); else if (k < 0.2) way('letters', 0.26, 0);
  });
  // (bicycles locked to the racks the map has: OpenStreetMap)
  const cyc = [0x2a3a4a, 0xb03a30, 0x2f7a8a, 0xd8d8d0, 0xe0a02a].map((c) => many(scene, (a) => { const q = a.quad.bind(a), l = a.limb.bind(a), p = (k) => (k === 0xf4f4f0 ? c : k); a.quad = (k, ...r) => q(p(k), ...r); a.limb = (k, ...r) => l(p(k), ...r); bicycle(a); })); let bikes = 0;
  for (let i = 0; i + 2 < racks.length; i += 3) { const [x, z, ry] = racks.slice(i, i + 3); if (!ok(x, z)) continue; for (const s of [-1, 0, 1]) if (hash(x + s, z) < 0.45) { cyc[Math.floor(hash(z, x + s) * 5)](x + Math.cos(ry) * (s * 0.26 + 0.04), z - Math.sin(ry) * (s * 0.26 + 0.04), ry + (hash(x, s) < 0.5 ? PI : 0), 1, 0.04); bikes++; } }
  st.bikes = bikes; return st;
}
