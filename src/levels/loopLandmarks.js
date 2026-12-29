// The Loop's plazas and what stands on them: Picasso's great head on Daley Plaza, Calder's Flamingo and the glass post office on
// Federal Plaza, the Thompson Center's stepped glass quarter-drum, the Chicago Theatre's marquee and blade; and the medians of
// Michigan Avenue and Lake Shore Drive. From photographs, on the survey's plans. Units: .2 u a metre. +X east, -Z north.
//
// Everything that stands goes down: a building (place), or small and trodden flat (Trodden).
import * as THREE from 'three';
import { mats as parkMats, tufts, hash } from './grantPark.js';
import { Paint, quads, stone, makers } from './museumCampus.js';

const RUST = 0x6d4433, RUST2 = 0x5c382b, RED = 0xd8351c, REDS = 0xb82a17, GRANITE = 0x8f8b84, STEEL = 0x23282b, SALMON = 0xc58f7e, BLUE = 0x86a7bd, PALE = 0xd9d7d0, ROOF = 0x8b9094;

/** The survey's (and the filler's) blocks that stand where the plazas are. */
export const PLAZA_BLOCKS = ['fill_b218', 'fill_b219', 'gap_159', 'infill_15', 'infill_16'];

/** A flat plate, cut to an outline [[x, y], ...] and t thick, facing +z. */
const plate = (pts, t) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -t / 2);
  g.clearGroups(); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g;
};
/** A steel strap swept along a curve in the upright plane at yaw: pts [[u, y, half its width], ...], t thick. */
function strap(a, color, pts, t, ry, n = 14) {
  const c = new THREE.CatmullRomCurve3(pts.map(([u, y]) => new THREE.Vector3(u, y, 0))), w = (k) => { const f = k * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)); return pts[i][2] + (pts[i + 1][2] - pts[i][2]) * (f - i); };
  const L = [], R = [];
  for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), d = c.getTangent(i / n), h = w(i / n); L.push([p.x - d.y * h, Math.max(0, p.y + d.x * h)]); R.push([p.x + d.y * h, Math.max(0, p.y - d.x * h)]); }
  const q = [];
  for (let i = 0; i < n; i++) {
    const A = L[i], B = L[i + 1], C = R[i + 1], D = R[i], P = ([x, y], z) => [x, y, z * t / 2];
    q.push([P(D, 1), P(C, 1), P(B, 1), P(A, 1)], [P(A, -1), P(B, -1), P(C, -1), P(D, -1)], [P(A, 1), P(B, 1), P(B, -1), P(A, -1)], [P(D, -1), P(C, -1), P(C, 1), P(D, 1)]);
  }
  a.add(color, quads(q), 0, 0, 0, ry);
}

/** The Picasso: fifteen metres of rusted plate, looking south over its plaza. */
function picasso(lite) {
  const a = new Paint();
  a.box(GRANITE, 3.0, 0.14, 2.6);
  // the body: two uprights leaning together, open between them, and the plate that ties them behind
  for (const s of [-1, 1]) a.add(RUST, plate([[-0.95, 0], [0.75, 0], [0.5, 0.75], [0.3, 1.5], [-0.15, 1.7], [-0.45, 0.85]], 0.05), s * 0.34, 0.14, 0, Math.PI / 2);
  a.add(RUST2, plate([[-0.34, 0], [0.34, 0], [0.34, 0.5], [-0.34, 0.7]], 0.05), 0, 0.14, -0.62);
  // the head: a long flat face with its snout, two eyes set close, the nostrils
  a.add(RUST, plate([[-0.17, 1.15], [0.17, 1.15], [0.27, 1.55], [0.2, 2.1], [0.3, 2.45], [0.16, 2.86], [-0.16, 2.86], [-0.3, 2.45], [-0.2, 2.1], [-0.27, 1.55]], 0.05), 0, 0.14, 0.42);
  a.add(RUST2, plate([[0, 1.2], [0.36, 1.35], [0.12, 2.5], [0, 2.7]], 0.06), 0, 0.14, 0.44, -Math.PI / 2);
  for (const s of [-1, 1]) { a.add(0x2c1c16, new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10), s * 0.13, 2.55, 0.46, 0, Math.PI / 2); a.add(RUST, new THREE.TorusGeometry(0.1, 0.022, 4, 12), s * 0.13, 2.55, 0.46); a.ball(0x2c1c16, 0.035, s * 0.08, 1.42, 0.46, 1, 1.5, 0.5, 6); }
  // the two great wings behind it (a woman's hair, or a hound's ears), spread and drooping
  const wing = [[0.04, 1.0], [0.4, 0.86], [0.86, 1.05], [1.16, 1.55], [1.2, 2.1], [0.98, 2.62], [0.6, 2.9], [0.2, 2.86], [0.04, 2.55]];
  for (const s of [-1, 1]) a.add(RUST, plate(s > 0 ? wing : wing.map(([x, y]) => [-x, y]).reverse(), 0.05), 0, 0.14, -0.22, -s * 0.24);
  // the rods strung from the wings to the neck
  const n = lite ? 4 : 8; for (let i = 0; i < n; i++) { const t = i / (n - 1), x = (t - 0.5) * 0.5; a.limb(RUST2, [x * 1.25, 2.55 - Math.abs(x) * 0.4, -0.2], [x * 0.7, 1.32, 0.36], 0.014, 0.014, 4); }
  for (const s of [-1, 1]) a.limb(RUST2, [s * 0.3, 1.8, 0.1], [s * 0.14, 2.2, 0.42], 0.022, 0.022, 5);
  return a;
}
/** The Flamingo: Calder's vermilion arches, sixteen metres to the top. */
function flamingo(lite) {
  const a = new Paint(), n = lite ? 9 : 18;
  strap(a, RED, [[-1.75, 0, 0.1], [-1.35, 1.2, 0.17], [-0.7, 2.35, 0.27], [0.1, 2.92, 0.33], [0.85, 2.3, 0.24], [1.1, 1.1, 0.14], [1.2, 0, 0.09]], 0.05, 0, n);
  strap(a, RED, [[-1.45, 0, 0.1], [-1.05, 1.15, 0.16], [-0.35, 2.3, 0.24], [0.15, 2.7, 0.26], [0.75, 2.1, 0.18], [1.35, 0, 0.09]], 0.05, 1.25, n);
  strap(a, RED, [[-0.1, 2.75, 0.24], [0.7, 3.12, 0.2], [1.6, 2.75, 0.15], [2.15, 1.7, 0.11], [2.3, 0.75, 0.08], [2.32, 0, 0.055]], 0.05, -0.55, n); // (the neck, bending down to feed)
  // the ribs along the plates' backs, and the gussets where they meet
  for (const [u, y, ry] of [[-1.0, 1.75, 0], [0.75, 2.2, 0], [-0.7, 1.7, 1.25], [1.5, 2.6, -0.55]]) a.add(REDS, plate([[-0.3, -0.05], [0.3, -0.05], [0, 0.18]], 0.04), Math.cos(ry) * u, y, -Math.sin(ry) * u, ry + Math.PI / 2);
  a.add(REDS, plate([[-0.45, 0], [0.45, 0], [0.12, 0.62], [-0.2, 0.55]], 0.05), 0, 2.35, 0, 0.6);
  for (const [u, ry] of [[-1.75, 0], [1.2, 0], [-1.45, 1.25], [1.35, 1.25], [2.32, -0.55]]) a.box(REDS, 0.34, 0.03, 0.22, Math.cos(ry) * u, 0, -Math.sin(ry) * u, ry);
  return a;
}
/** The Loop Post Office: one tall storey of glass in black steel, under a flat roof. */
function postOffice(w, d, lite) {
  const h = 1.75, a = new Paint(); a.box('glass', w - 0.5, h - 0.2, d - 0.5, 0, 0.05, 0); a.box(GRANITE, w + 0.3, 0.05, d + 0.3); a.box(STEEL, w, 0.24, d, 0, h - 0.22, 0); a.box(ROOF, w - 0.3, 0.04, d - 0.3, 0, h + 0.02, 0); a.box(0x3b4043, w * 0.4, 0.3, d * 0.3, 0, h, 0);
  const nx = Math.round(w / (lite ? 1.8 : 0.9)), nz = Math.round(d / (lite ? 1.8 : 0.9));
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) a.box(STEEL, i % 5 ? 0.04 : 0.13, h - 0.2, i % 5 ? 0.09 : 0.16, -w / 2 + 0.1 + (w - 0.2) * i / nx, 0, s * (d / 2 - 0.18));
  for (let i = 0; i <= nz; i++) for (const s of [-1, 1]) a.box(STEEL, i % 5 ? 0.09 : 0.16, h - 0.2, i % 5 ? 0.04 : 0.13, s * (w / 2 - 0.18), 0, -d / 2 + 0.1 + (d - 0.2) * i / nz);
  a.box(0x596066, w * 0.5, 1.2, 0.2, 0, 0.05, 0); return a;
}
/** The Thompson Center: a block whose south-east front is a quarter round of glass that steps back twice, salmon and blue and
 *  silver, an arcade along its foot and a great sliced drum for a skylight. w x d x h, about its own middle. */
function thompson(w, d, h, lite) {
  const a = new Paint(), FL = 17, N = lite ? 10 : 20, y0 = h * 0.075, H = h * 0.86 - y0, fh = H / FL, X = -w / 2, Z = -d / 2;
  const front = (k) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N * Math.PI / 2, p = 2 / 2.7; return [X + w * k * Math.cos(t) ** p, Z + d * k * Math.sin(t) ** p]; }); // (squarer than a circle)
  const ring = (color, k, y, hh) => { // a storey's band: the curved front, its two flat backs, and its top
    const P = [[X, Z], ...front(k)], q = P.map((p, i) => { const r = P[(i + 1) % P.length]; return [[r[0], y, r[1]], [p[0], y, p[1]], [p[0], y + hh, p[1]], [r[0], y + hh, r[1]]]; }); a.add(color, quads(q));
    a.add(color, quads(P.slice(1, -1).map((p, i) => [[X, y + hh, Z], [P[i + 2][0], y + hh, P[i + 2][1]], [p[0], y + hh, p[1]]])));
  };
  for (let f = 0; f < FL; f++) {
    const k = f < 6 ? 1 : f < 12 ? 0.93 : 0.86, y = y0 + f * fh, c = [SALMON, BLUE, PALE][f % 3 === 0 ? 0 : f % 3 === 1 ? 1 : 2];
    ring('glass', k * 0.985, y, fh); ring(f === 5 || f === 11 || f === 16 ? SALMON : c, k, y + fh * 0.72, fh * 0.28);
  }
  // the bars of the curtain wall, every third one the full height in salmon
  for (const [k, f0, f1] of [[1, 0, 6], [0.93, 6, 12], [0.86, 12, 17]]) { const P = front(k); P.forEach(([x, z], i) => { if (lite && i % 2) return; a.box(i % 3 ? PALE : SALMON, 0.06, fh * (f1 - f0), 0.06, x, y0 + f0 * fh, z); }); for (let i = 1; i < 9; i++) { a.box(PALE, 0.06, fh * (f1 - f0), 0.06, X + w * k * i / 9, y0 + f0 * fh, Z - 0.01); a.box(PALE, 0.06, fh * (f1 - f0), 0.06, X - 0.01, y0 + f0 * fh, Z + d * k * i / 9); } }
  // the foot: a dark glazed hall behind an arcade of salmon columns
  ring('glass', 0.9, 0, y0); for (const [i, [x, z]] of front(0.985).entries()) if (!(i % 2) || !lite) a.cyl(SALMON, 0.17, 0.17, y0, lite ? 6 : 10, x, 0, z);
  ring(SALMON, 1.005, y0 - 0.12, 0.14);
  // the drum over the atrium, cut off on a slant toward the plaza
  const R = Math.min(w, d) * 0.25, cx = X + w * 0.36, cz = Z + d * 0.36, base = y0 + H - 0.05, m = lite ? 14 : 28, top = (t) => h - base - (h * 0.075) * (1 + Math.cos(t - Math.PI / 4)), at = (i) => { const t = i / m * Math.PI * 2; return [cx + Math.cos(t) * R, cz + Math.sin(t) * R, base + top(t)]; }, q = [], cap = [];
  for (let i = 0; i < m; i++) { const p = at(i), r = at(i + 1); q.push([[r[0], base, r[1]], [p[0], base, p[1]], [p[0], p[2], p[1]], [r[0], r[2], r[1]]]); cap.push([[cx, base + (h - base) - h * 0.075, cz], [r[0], r[2], r[1]], [p[0], p[2], p[1]]]); if (!lite || i % 2) a.box(i % 4 ? PALE : SALMON, 0.07, p[2] - base, 0.07, p[0], base, p[1]); }
  a.add('glass', quads(q)); a.add('glass', quads(cap)); for (let i = 1; i < 5; i++) a.add(PALE, new THREE.TorusGeometry(R + 0.02, 0.05, 4, m), cx, base + (h - base) * 0.17 * i, cz, 0, Math.PI / 2);
  return a;
}

/** A long planted bed down the middle of an avenue, in lengths that are trodden flat; or a concrete barrier with its own kerb. */
export function layMedians(trod, c, list) {
  const P = parkMats(), { lite, winter } = c, HALF = 0.27;
  for (const { pts, barrier } of list) {
    const seg = []; let s = 0;
    for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.6)); for (let k = 0; k < n; k++) seg.push([ax + (bx - ax) * (k + 0.5) / n, az + (bz - az) * (k + 0.5) / n, l / n, Math.atan2(bx - ax, bz - az), s += l / n]); }
    for (const [i, [x, z, l, ry, at]] of seg.entries()) {
      const a = new Paint();
      if (barrier) { a.box(0xb1aca1, 0.17, 0.09, l); a.box(0xbab5aa, 0.08, 0.2, l); } else { a.box(0xb9b3a6, HALF * 2, 0.11, l); a.box(0x4a3a2a, HALF * 2 - 0.1, 0.02, l + 0.002, 0, 0.1, 0); }
      for (const g of a.list) trod.add(stone(), g.rotateY(ry).translate(x, 0.05, z), x, z, l / 2);
      if (barrier || winter) continue;
      const T = [], F = [], k = lite ? 2 : 4, bloom = [P.rose, P.blush, P.salvia, P.white][Math.floor(at / 9) % 4]; // (one flower for a stretch, then another)
      for (let j = 0; j < k; j++) { const u = (j + 0.5) / k * l - l / 2, v = (hash(x + j, z) - 0.5) * 0.22; (j % 2 ? T : F).push([x + Math.sin(ry) * u + Math.cos(ry) * v, z + Math.cos(ry) * u - Math.sin(ry) * v, lite ? 0.24 : 0.2, (j % 2 ? 0.2 : 0.16) + hash(z, x + j) * 0.09]); }
      if (T.length) trod.add(P.leafA, tufts(T, 4).translate(0, 0.09, 0), x, z, 0.8); if (F.length) trod.add(lite ? P.leafA : bloom, tufts(F, lite ? 4 : 5).translate(0, 0.09, 0), x, z, 0.8);
    }
  }
}

/** c: what chicago.js hands buildGrantPark; medians: what streets.js left the paint out for. */
export function buildLoopLandmarks(c, { thompson: T = null } = {}) {
  const { lite, addBatch, polygonGeom } = c, { place } = makers(c, c.whole), P = parkMats(); stone();
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
  addBatch(polygonGeom(rect(-164.6, -174.2, -149.2, -164.8), 0.042, 1), P.plaza);
  addBatch(polygonGeom(rect(-164.6, -74.2, -144.6, -58.6), 0.042, 1), P.plaza);
  place('chicago_picasso', -156.4, -170.2, 2.6, 2.2, 3.05, picasso(lite), 40, { name: 'Chicago Picasso', tint: RUST });
  place('calder_flamingo', -148.9, -66.2, 4.2, 3.4, 3.15, flamingo(lite), 40, { name: "Calder's Flamingo", tint: RED });
  place('loop_post_office', -157.9, -67.8, 11.6, 11.4, 2.05, postOffice(11.6, 11.4, lite), 90, { name: 'Loop Post Office', tint: STEEL });
  { // Daley Plaza's square pool and its three flagstaffs
    const a = new Paint(); a.box(GRANITE, 2.6, 0.13, 2.6); a.box(0x33505a, 2.3, 0.02, 2.3, 0, 0.125, 0); for (let i = 0; i < 3; i++) { a.cyl(0xb9bdc0, 0.02, 0.03, 2.6, 5, -1.4 + i * 0.6, 0, -1.75); a.box([0xb22234, 0xf1ede4, 0x2f5fa8][i], 0.46, 0.3, 0.012, -1.16 + i * 0.6, 2.24, -1.75); }
    place('daley_plaza_fountain', -161.6, -168.6, 2.8, 4, 0.9, a, 12, { name: 'Daley Plaza', soft: true, tint: GRANITE });
  }
  if (T) place('thompson_center', T.x, T.z, 19.8, 22.6, T.h, thompson(19.4, 22.2, T.h, lite), Math.max(120, Math.round(T.h * 3 + 22)), { landmark: 'thompson_center', tint: 0x9fb0b8 });
}
