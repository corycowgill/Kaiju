// The Art Institute of Chicago as it stands: the 1893 front on Michigan Avenue with its steps, urns, flags and Edward Kemeys' two
// bronze lions, the ranges behind it, Gunsaulus Hall over the railway, the court, the school, Renzo Piano's Modern Wing under its
// "flying carpet", and his Nichols Bridgeway over Monroe Street down to Millennium Park; the two gardens with their sculptures.
// Ground, tracks and trees from the survey (assets/levels/chicago_artinstitute.json, made by tools/build_art_institute.py from
// OpenStreetMap), the buildings from photographs. Units: .2 u a metre. +X east, -Z north.
//
// Everything that stands goes down: a building (place), a thing that tips over (prop), or small and trodden flat (Trodden).
import * as THREE from 'three';
import { mats as parkMats, Trodden, slab, hash } from './grantPark.js';
import { Paint, quads, gable, stone, makers, unbury } from './museumCampus.js';

const LIME = 0xcfc3a6, PALE = 0xddd3ba, SHADE = 0xaa9e84, JOINT = 0xb9ad91, BLIND = 0xbcb092, DARK = 0x1f2427, ROOF = 0x77806f;
const GREY = 0xb4b1a8, WHITE = 0xe9eae6, STEEL = 0xc3c8ca, IRON = 0x2c2f31, SKY = 0x9fadae, TAN = 0xd3c7af;
const BRIDGE = [[-30.0, -96.4], [-30.7, -131.2]], DECK = 2.72; // (the bridge's middle line, and how high it leaves the museum)

/** An opening with a round head, w wide and h high in all, facing +z, its foot at y 0. */
function arch(w, h, n = 8) {
  const r = w / 2, s = new THREE.Shape();
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0);
  return new THREE.ShapeGeometry(s, n);
}
/** An arched opening in a wall facing +z: the hole, its moulding, its keystone. */
function bay(a, x, y, z, w, h, fill, lite) {
  a.add(fill, arch(w, h, lite ? 5 : 9), x, y, z + 0.012);
  a.add(PALE, new THREE.TorusGeometry(w / 2 + 0.035, 0.035, 4, lite ? 7 : 12, Math.PI), x, y + h - w / 2, z);
  for (const s of [-1, 1]) a.box(PALE, 0.07, h - w / 2, 0.06, x + s * (w / 2 + 0.035), y, z);
  if (!lite) a.box(PALE, 0.09, 0.14, 0.1, x, y + h - 0.02, z + 0.01);
}

/** The Michigan Avenue building, its front +z: 19.5 wide, 13.4 deep, the pavilion 6.1 wide before it. */
function front(lite, winter) {
  const a = new Paint(), W = 19.5, D = 13.4, Z = D / 2, PW = 6.1, PZ = Z + 0.62, G = 0.42; // G: the terrace the doors open on
  // ---- the two wings: a rusticated floor of windows, blind arches over it, the frieze and the cornice ----
  a.box(LIME, W, 2.95, D);
  a.box(PALE, W + 0.12, 0.42, D + 0.12); // the plinth
  for (let i = 0; i < 4; i++) a.box(JOINT, W + 0.02, 0.018, D + 0.02, 0, 0.62 + i * 0.22);
  a.box(PALE, W + 0.12, 0.1, D + 0.12, 0, 1.5); a.box(PALE, W + 0.08, 0.06, D + 0.08, 0, 2.52);
  a.box(PALE, W + 0.2, 0.07, D + 0.2, 0, 2.86); a.box(LIME, W + 0.4, 0.1, D + 0.4, 0, 2.93); a.box(PALE, W + 0.12, 0.16, D + 0.12, 0, 3.03);
  // (the blocks under the cornice)
  if (!lite) for (let i = 0; i < 74; i++) { const x = -W / 2 + W * (i + 0.5) / 74; if (Math.abs(x) > PW / 2) a.box(SHADE, 0.1, 0.05, 0.12, x, 2.875, Z + 0.12); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = s * (PW / 2 + 0.78 + i * 1.3);
    a.box(PALE, 0.62, 0.72, 0.05, x, 0.62, Z); a.box(DARK, 0.48, 0.58, 0.07, x, 0.69, Z); a.box(0x5a5f60, 0.03, 0.58, 0.08, x, 0.69, Z); a.box(PALE, 0.72, 0.06, 0.12, x, 1.36, Z);
    bay(a, x, 1.62, Z, 0.78, 0.82, BLIND, lite); a.box(PALE, 0.6, 0.035, 0.04, x, 1.78, Z);
    if (i < 4) { a.box(PALE, 0.13, 0.98, 0.07, x + s * 0.65, 1.55, Z); if (!lite) a.add(PALE, new THREE.TorusGeometry(0.075, 0.025, 4, 9), x + s * 0.65, 2.3, Z + 0.04); }
  }
  for (const s of [-1, 1]) { // the side walls: blind arches again
    const b = new Paint();
    for (let i = 0; i < 6; i++) { bay(b, (i - 2.5) * 1.95, 1.62, W / 2, 0.86, 0.82, BLIND, lite); if (i % 2) b.box(DARK, 0.5, 0.56, 0.05, (i - 2.5) * 1.95, 0.69, W / 2); }
    a.take(b, s * Math.PI / 2);
  }
  // ---- the pavilion ----
  const pz = PZ - Z;
  a.box(LIME, PW, 3.55, pz + 0.6, 0, 0, Z + pz / 2 - 0.3); a.box(PALE, PW + 0.1, G, pz + 0.06, 0, 0, Z + pz / 2 + 0.02);
  for (let i = 0; i < 4; i++) a.box(JOINT, PW + 0.02, 0.018, 0.02, 0, 0.66 + i * 0.22, PZ);
  a.box(PALE, PW + 0.12, 0.1, 0.12, 0, 1.6, PZ);
  // three doors and a window either side, all arched; over them three great arches between columns, a banner in each
  for (let i = -2; i <= 2; i++) {
    bay(a, i * 1.12, G, PZ, 0.62, 1.02, DARK, lite); a.box(0x4a4438, 0.6, 0.03, 0.05, i * 1.12, G + 0.68, PZ);
    if (Math.abs(i) < 2) a.box(0x4a4438, 0.03, 0.68, 0.05, i * 1.12, G, PZ);
  }
  for (let i = -1; i <= 1; i++) {
    bay(a, i, 1.76, PZ, 0.66, 1.18, 0x2a2624, lite); a.box(PALE, 0.72, 0.16, 0.09, i, 1.66, PZ);
    a.box(0xb3232e, 0.44, 0.78, 0.05, i, 1.86, PZ + 0.02); a.box(0xf0ece2, 0.3, 0.05, 0.02, i, 2.14, PZ + 0.05); a.box(0xf0ece2, 0.3, 0.05, 0.02, i, 2.04, PZ + 0.05);
  }
  for (const x of [-1.5, -0.5, 0.5, 1.5]) { a.box(PALE, 0.16, 0.14, 0.14, x, 1.7, PZ + 0.03); a.cyl(PALE, 0.05, 0.06, 1.02, lite ? 6 : 9, x, 1.84, PZ + 0.05); a.box(PALE, 0.17, 0.12, 0.15, x, 2.86, PZ + 0.03); }
  for (const s of [-1, 1]) {
    a.box(SHADE, 0.8, 0.34, 0.03, s * 2.3, 2.62, PZ);
    for (let i = 0; i < 5; i++) a.box(PALE, 0.08, 0.26, 0.05, s * 2.3 + (i - 2) * 0.15, 2.66, PZ);
    for (const o of [1.72, 2.92]) a.box(PALE, 0.12, 1.36, 0.06, s * o, 1.68, PZ);
  }
  // (the museum's name is cut in the frieze: a line of strokes at this size)
  a.box(PALE, PW + 0.12, 0.07, 0.12, 0, 3.04, PZ);
  if (!lite) for (let i = 0; i < 28; i++) if (![3, 7, 17, 20].includes(i)) a.box(SHADE, 0.055, 0.1, 0.02, (i - 13.5) * 0.13, 3.2, PZ + 0.004);
  a.box(PALE, PW + 0.34, 0.09, pz + 0.9, 0, 3.42, Z + pz / 2 - 0.2); a.box(LIME, PW + 0.6, 0.1, pz + 1.1, 0, 3.5, Z + pz / 2 - 0.2);
  // the pediment with its raking cornice, and the roof running back from it
  const RH = 1.0, RW = PW + 0.3, back = 5.4, ang = Math.atan2(RH, RW / 2), len = Math.hypot(RH, RW / 2) + 0.18;
  a.add(LIME, gable(RW, RH, 0.7), 0, 3.6, PZ - 0.35); a.add(ROOF, gable(RW, RH, back), 0, 3.6, PZ - 0.7 - back / 2); a.box(LIME, PW, 0.65, back, 0, 2.95, PZ - 0.7 - back / 2);
  for (const s of [-1, 1]) {
    a.add(PALE, new THREE.BoxGeometry(len, 0.13, 0.95), s * RW / 4, 3.6 + RH / 2 + 0.05, PZ - 0.32, 0, 0, -s * ang);
    a.box(PALE, 0.26, 0.3, 0.3, s * (RW / 2 + 0.05), 3.6, PZ - 0.05); a.add(PALE, new THREE.ConeGeometry(0.12, 0.3, 5), s * (RW / 2 + 0.05), 4.03, PZ - 0.05);
  }
  a.box(PALE, 0.26, 0.16, 0.3, 0, 4.58, PZ - 0.12); a.ball(PALE, 0.13, 0, 4.86, PZ - 0.12, 1, 1.35, 0.8);
  // ---- the roofs: skylights over the galleries ----
  a.box(ROOF, W - 0.7, 0.12, D - 0.7, 0, 3.1);
  for (const s of [-1, 1]) for (const z of [2.6, -0.6, -3.9]) {
    a.add(SKY, gable(1.7, 0.5, 5.6), s * 6.2, 3.22, z, Math.PI / 2);
    if (!lite) for (let i = 0; i < 6; i++) a.box(0x8f9690, 0.03, 0.03, 1.7, s * 6.2 - 2.5 + i, 3.33, z);
  }
  a.add(SKY, gable(3.2, 0.7, 4.6), 0, 3.22, -3.6);
  // ---- the terrace, the steps, the urns, the balustrades ----
  const n = 7, run = 0.95, sw = 5.2, Z1 = PZ + 0.6;
  a.box(PALE, PW + 1.3, G - 0.02, 0.62, 0, 0, PZ + 0.3);
  for (let i = 0; i < n; i++) a.box(i % 2 ? PALE : 0xcbbf9f, sw, (G - 0.03) * (n - i) / n, run / n + 0.005, 0, 0, Z1 + run * (i + 0.5) / n);
  for (let i = -1; i <= 1; i++) a.limb(IRON, [i * 1.3, G + 0.28, Z1], [i * 1.3, 0.3, Z1 + run], 0.014, 0.014, 4).box(IRON, 0.02, 0.28, 0.02, i * 1.3, G, Z1).box(IRON, 0.02, 0.3, 0.02, i * 1.3, 0, Z1 + run);
  for (const s of [-1, 1]) {
    a.box(LIME, 0.42, G + 0.06, run * 0.72, s * (sw / 2 + 0.21), 0, Z1 + run * 0.36);
    for (const [x, z] of [[s * (sw / 2 + 0.21), PZ + 0.86], [s * 2.0, PZ + 0.22]]) {
      a.box(PALE, 0.36, 0.3, 0.36, x, G, z); a.cyl(PALE, 0.09, 0.14, 0.1, 8, x, G + 0.3, z); a.cyl(PALE, 0.27, 0.1, 0.2, 10, x, G + 0.4, z); a.cyl(PALE, 0.3, 0.3, 0.04, 10, x, G + 0.6, z);
      if (winter) { a.add(0x3f5a34, new THREE.ConeGeometry(0.2, 0.42, 6), x, G + 0.84, z); continue; }
      for (let i = 0; i < 6; i++) a.ball(i % 3 ? 0xc75a94 : 0x5c8a3a, 0.11, x + Math.cos(i * 1.05) * 0.17, G + 0.68, z + Math.sin(i * 1.05) * 0.17, 1, 0.8, 1, 5);
      for (let i = 0; i < 5; i++) { const u = Math.cos(i * 1.26), v = Math.sin(i * 1.26); a.limb(0x6f8a45, [x, G + 0.66, z], [x + u * 0.13, G + 1.04, z + v * 0.13], 0.03, 0.004, 3); }
    }
    const x0 = PW / 2 + 0.72, w = W / 2 - x0, m = lite ? 9 : 26; // before the wing
    a.box(PALE, w, 0.1, 0.12, s * (x0 + w / 2), 0, Z + 0.62); a.box(PALE, w, 0.05, 0.13, s * (x0 + w / 2), 0.34, Z + 0.62);
    for (let i = 0; i <= m; i++) { const t = i % 5 ? 0.06 : 0.14; a.box(i % 5 ? LIME : PALE, t, 0.3, t, s * (x0 + w * i / m), 0.08, Z + 0.62); }
  }
  // ---- the flags on their leaning staffs: the museum's, the city's, the country's ----
  const flag = (x, kind) => {
    a.limb(0xd8d2c0, [x, 1.72, PZ + 0.04], [x, 2.5, PZ + 0.86], 0.018, 0.012, 5); a.ball(0xc9a24a, 0.03, x, 2.52, PZ + 0.88, 1, 1, 1, 5);
    const w = 0.4, h = 0.62, z0 = PZ + 0.4, y0 = 1.76, part = (c, ya, yb, za, zb, o) => a.box(c, 0.012 + o, (yb - ya) * h, (zb - za) * w, x, y0 + ya * h, z0 + (za + zb) / 2 * w);
    if (kind === 'us') { for (let i = 0; i < 7; i++) part(i % 2 ? 0xf1ede4 : 0xb22234, 0, 1, i / 7, (i + 1) / 7, 0); part(0x3c3b6e, 0.6, 1, 0.46, 1, 0.006); } else if (kind === 'city') {
      part(0xf4f2ec, 0, 1, 0, 1, 0); part(0x9fcfe6, 0, 1, 0.18, 0.34, 0.006); part(0x9fcfe6, 0, 1, 0.66, 0.82, 0.006);
      for (let i = 0; i < 4; i++) part(0xcf2030, 0.14 + i * 0.2, 0.24 + i * 0.2, 0.44, 0.56, 0.008);
    } else { part(0xb3232e, 0, 1, 0, 1, 0); part(0xf4f2ec, 0.3, 0.7, 0.25, 0.75, 0.006); }
  };
  flag(-1.95, 'museum'); flag(-0.5, 'city'); flag(0.5, 'us'); flag(1.95, 'museum');
  return a;
}

/** Which way a ring goes round: 1 with (dz, -dx) of an edge pointing out of it. */
const turnOf = (R) => { let A = 0; R.forEach(([x, z], i) => { const [u, v] = R[(i + 1) % R.length]; A += x * v - u * z; }); return A > 0 ? 1 : -1; };

/** A plain range of the museum: walls on a plan (about its own middle), a cornice, skylights, rows of windows along each long wall. */
function range(rings, h, o, polygonGeom) {
  const a = new Paint(), c = o.wall || LIME, trim = o.trim || PALE;
  const grow = (k) => rings.map((R, q) => { // (the plan pushed out by k all round)
    const s = turnOf(R) * (q ? -1 : 1) * k * 0.7, unit = (p, r) => { const l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1; return [(r[0] - p[0]) / l, (r[1] - p[1]) / l]; };
    return R.map((p, i) => { const e = unit(R[(i + R.length - 1) % R.length], p), f = unit(p, R[(i + 1) % R.length]); return [p[0] + s * (e[1] + f[1]), p[1] - s * (e[0] + f[0])]; });
  });
  // (a band goes round the wall and not across the rooms within)
  const within = grow(-0.02), band = (k, y, t) => grow(k).forEach((R, q) => a.add(trim, slab(q ? [within[q], R] : [R, within[q]], y, t, polygonGeom)));
  a.add(c, slab(rings, 0, h, polygonGeom)); band(0.05, 0, 0.3); band(0.12, h - 0.18, 0.14); a.add(ROOF, slab(grow(-0.25), h - 0.05, 0.1, polygonGeom));
  rings.forEach((R, k) => {
    const s = turnOf(R) * (k ? -1 : 1);
    R.forEach((p, i) => {
      const q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(l / (o.bay || 1.1));
      if (l < 1.6) return;
      const dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, ry = Math.atan2(dz * s, -dx * s);
      for (let j = 0; j < n; j++) for (const [y, wh, ww, col] of o.win) { const t = l * (j + 0.5) / n; a.box(col, l / n * ww, h * wh, 0.05, p[0] + dx * t, h * y, p[1] + dz * t, ry); }
    });
  });
  for (const [x, z, w, d, r] of o.sky || []) a.add(SKY, gable(w, Math.min(0.5, w * 0.24), d), x, h + 0.05, z, r || 0);
  return a;
}

/** A wall of glass from u0 to u1, floor y0 to y1, white fins before it: along `dir` ('x' or 'z') with the other at `at`, facing s. */
function curtain(a, dir, u0, u1, at, s, y0, y1, step) {
  const l = u1 - u0, m = (u0 + u1) / 2, n = Math.max(2, Math.round(l / step));
  const put = (c, w, h, t, u, y, o) => (dir === 'x' ? a.box(c, w, h, t, u, y, at + s * o) : a.box(c, t, h, w, at + s * o, y, u));
  put('glass', l, y1 - y0, 0.04, m, y0, 0);
  for (let i = 0; i <= n; i++) put(WHITE, 0.035, y1 - y0 + 0.24, 0.09, u0 + l * i / n, y0, 0.06);
  for (const k of [0.34, 0.67]) put(WHITE, l, 0.05, 0.06, m, y0 + (y1 - y0) * k, 0.03);
}

/** The Modern Wing, about (-19.3, -96.6): limestone and glass, a glazed court between its two pavilions, the sunshade over all. */
function modernWing(lite) {
  const a = new Paint(), X = (x) => x + 19.3, V = (z) => z + 96.6, fin = lite ? 0.75 : 0.34;
  const block = (c, x0, x1, z0, z1, y, h) => a.box(c, x1 - x0, h, z1 - z0, X((x0 + x1) / 2), y, V((z0 + z1) / 2));
  block(0xe4e2da, -20.4, -9.5, -102.5, -95.4, 0, 2.95); // the east pavilion
  block(0xd9d0bd, -29.2, -23.2, -102.6, -97.1, 0, 2.5); block(0xd9d0bd, -28.1, -23.0, -97.2, -87.1, 0, 2.5); // the west one: its terrace is as high as the bridge
  block('glass', -23.1, -20.4, -102.5, -87.3, 0, 2.7); a.add('glass', gable(2.9, 0.45, 15.2), X(-21.75), 2.7, V(-94.9)); // Griffin Court
  for (let i = 0, n = lite ? 8 : 20; i < n; i++) a.box(WHITE, 2.85, 0.05, 0.05, X(-21.75), 2.7, V(-102.3 + i * 15 / n));
  // limestone ends, glass between them
  for (const x of [-20.3, -9.7]) block(TAN, x - 0.25, x + 0.25, -102.8, -95.2, 0, 3.0);
  block(TAN, -29.3, -28.8, -102.85, -96.95, 0, 2.6); block(TAN, -23.55, -23.05, -102.95, -102.25, 0, 2.6);
  curtain(a, 'x', X(-20), X(-10), V(-102.62), -1, 0.1, 2.9, fin); curtain(a, 'x', X(-20), X(-10), V(-95.3), 1, 0.1, 2.9, fin); curtain(a, 'x', X(-28.7), X(-23.6), V(-102.72), -1, 0.1, 2.3, fin);
  curtain(a, 'z', V(-101.9), V(-95.9), X(-9.42), 1, 0.25, 2.8, fin); curtain(a, 'z', V(-101.8), V(-98), X(-29.32), -1, 0.2, 2.3, fin); curtain(a, 'z', V(-94), V(-88), X(-28.22), -1, 0.9, 2.2, fin);
  block(WHITE, -20.6, -9.4, -102.8, -95.2, 2.93, 0.12); block(0x8d9294, -19.8, -10.2, -101.9, -96.1, 3.03, 0.24);
  // the terrace on the west pavilion behind its steel screen, the restaurant at its back
  block(0xbdb6a6, -28.95, -23.45, -102.4, -97.4, 2.5, 0.04); block(WHITE, -28.0, -23.2, -94.9, -88.7, 2.5, 0.7); a.box('glass', 4.6, 0.52, 0.05, X(-25.6), 2.6, V(-94.93)); block(WHITE, -28.4, -22.9, -95.5, -88.5, 3.2, 0.06);
  for (let i = 0, n = lite ? 9 : 20; i <= n; i++) a.box(WHITE, 0.03, 0.62, 0.03, X(-29.2 + 6 * i / n), 2.5, V(-102.55));
  a.box(WHITE, 6, 0.035, 0.035, X(-26.2), 2.85, V(-102.55));
  // the porch on Monroe Street
  a.box(WHITE, 3.2, 0.06, 1.2, X(-21.75), 1.05, V(-103)); a.box(DARK, 1.6, 0.8, 0.05, X(-21.75), 0, V(-102.56)); for (const s of [-1, 1]) a.cyl(WHITE, 0.03, 0.03, 1.05, 6, X(-21.75 + s * 1.4), 0, V(-103.45));
  // ---- the flying carpet: blades on beams on slender columns, wide of the walls ----
  const x0 = -22.0, x1 = -8.4, z0 = -104.0, z1 = -91.6, y = 3.62, W = x1 - x0, L = z1 - z0, n = lite ? 16 : 38, mx = X((x0 + x1) / 2), mz = V((z0 + z1) / 2);
  for (let i = 0; i < n; i++) a.add(WHITE, new THREE.BoxGeometry(W, 0.03, L / n * 0.72), mx, y + 0.2, V(z0 + L * (i + 0.5) / n), 0, -0.32);
  for (let i = 0; i <= 8; i++) a.box(WHITE, 0.07, 0.15, L, X(x0 + W * i / 8), y, mz);
  for (const z of [z0, z1]) a.box(WHITE, W + 0.1, 0.1, 0.1, mx, y + 0.12, V(z));
  for (const x of [x0, x1]) a.box(WHITE, 0.1, 0.1, L, X(x), y + 0.12, mz);
  for (let i = 1; i < 8; i++) {
    const x = X(x0 + W * i / 8); a.cyl(WHITE, 0.05, 0.05, y, 7, x, 0, V(z0 + 0.35)); a.cyl(WHITE, 0.05, 0.05, y, 7, x, 0, V(z1 - 0.25));
    for (const z of [-101.4, -96.6]) for (const s of [-1, 1]) a.limb(WHITE, [x, 3.02, V(z)], [x, y, V(z + s * 0.7)], 0.025, 0.025, 4);
  }
  return a;
}

/** The bridge's deck a share t of its way down to the park. */
const bridgeAt = (t) => { const [[ax, az], [bx, bz]] = BRIDGE; return [ax + (bx - ax) * t, 0.07 + (DECK - 0.07) * (1 - t), az + (bz - az) * t]; };
/** A span of the Nichols Bridgeway from t0 to t1, about (cx, cz): a rounded white hull, a deck, a rail each side. */
function bridge(t0, t1, cx, cz, lite) {
  const a = new Paint(), HW = 0.47, n = Math.ceil((t1 - t0) * (lite ? 12 : 24)), m = lite ? 6 : 10, l = [];
  const sec = (t) => { // (the hull across: from the west edge, under, to the east edge)
    const [x, y, z] = bridgeAt(t), deep = Math.min(0.36, y - 0.02), r = [];
    for (let i = 0; i <= m; i++) { const w = i / m * Math.PI; r.push([x - cx - Math.cos(w) * HW, y - 0.03 - Math.pow(Math.sin(w), 0.75) * deep, z - cz]); }
    return r;
  };
  for (let k = 0; k < n; k++) { const p = sec(t0 + (t1 - t0) * k / n), q = sec(t0 + (t1 - t0) * (k + 1) / n); for (let i = 0; i < m; i++) l.push([p[i], p[i + 1], q[i + 1], q[i]]); }
  for (const t of [t0, t1]) { const p = sec(t); for (let i = 1; i < m; i++) l.push(t === t1 ? [p[0], p[i], p[i + 1]] : [p[0], p[i + 1], p[i]]); }
  a.add(WHITE, quads(l));
  const A = bridgeAt(t0), B = bridgeAt(t1), flat = Math.hypot(B[0] - A[0], B[2] - A[2]), run = Math.hypot(flat, B[1] - A[1]), tilt = Math.atan2(A[1] - B[1], flat), ry = Math.atan2(A[0] - B[0], A[2] - B[2]);
  const x = (A[0] + B[0]) / 2 - cx, y = (A[1] + B[1]) / 2, z = (A[2] + B[2]) / 2 - cz, beam = (c, w, h, o, up) => a.add(c, new THREE.BoxGeometry(w, h, run), x + o, y + up, z, ry, -tilt);
  beam(0x9b9d9c, HW * 2 - 0.06, 0.03, 0, -0.015);
  for (const s of [-1, 1]) {
    beam(WHITE, 0.05, 0.08, s * (HW - 0.01), 0); beam(0x6d5b4e, 0.045, 0.03, s * (HW + 0.015), 0.27);
    if (lite) beam(0xa9aeb0, 0.012, 0.05, s * HW, 0.14); else for (const u of [0.1, 0.155, 0.21]) beam(0xa9aeb0, 0.01, 0.01, s * HW, u);
    for (let i = 0, k = Math.round(run / (lite ? 1.6 : 0.62)); i <= k; i++) { const p = bridgeAt(t0 + (t1 - t0) * i / k); a.box(STEEL, 0.022, 0.27, 0.03, p[0] - cx + s * HW, p[1], p[2] - cz); }
  }
  return a;
}

/** The front, cut upright at x = -cut and cut into its south wing, its middle and its north wing: each breaks by itself. */
function sections(a, cut) {
  const D = 13.4, out = [-1, 0, 1].map(() => new Paint()), at = ['position', 'normal', 'uv'];
  for (const g of unbury(a.list)) {
    if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, whole = b.max.x <= -cut ? 0 : b.min.x >= cut ? 2 : b.min.x >= -cut && b.max.x <= cut ? 1 : -1;
    if (whole >= 0) { out[whole].list.push(g); continue; }
    const n = g.index ? g.toNonIndexed() : g, N = n.attributes.position.count, size = [3, 3, 2], get = (i) => at.flatMap((k, j) => Array.from({ length: size[j] }, (_, q) => n.attributes[k].getComponent(i, q)));
    for (const [k, lo, hi] of [[0, -Infinity, -cut], [1, -cut, cut], [2, cut, Infinity]]) {
      const V = [];
      for (let i = 0; i < N; i += 3) {
        let p = [get(i), get(i + 1), get(i + 2)];
        for (const [x, s] of [[lo, 1], [hi, -1]]) { if (!Number.isFinite(x)) continue; const o = []; p.forEach((v, q) => { const w = p[(q + 1) % p.length], d = (v[0] - x) * s, e = (w[0] - x) * s; if (d >= 0) o.push(v); if (d * e < 0) o.push(v.map((c, j) => c + (w[j] - c) * d / (d - e))); }); p = o; }
        for (let q = 1; q + 1 < p.length; q++) V.push(p[0], p[q], p[q + 1]);
      }
      if (!V.length) continue;
      const h = new THREE.BufferGeometry(); let o = 0; at.forEach((key, j) => { const F = new Float32Array(V.length * size[j]); V.forEach((v, i) => { for (let q = 0; q < size[j]; q++) F[i * size[j] + q] = v[o + q]; }); o += size[j]; h.setAttribute(key, new THREE.BufferAttribute(F, size[j])); });
      h.setIndex([...Array(V.length).keys()]); out[k].list.push(h);
    }
    g.dispose();
  }
  // (the party walls between them, seen once a neighbour is gone)
  out[0].box(SHADE, 0.05, 2.95, D - 0.1, -cut - 0.03); out[2].box(SHADE, 0.05, 2.95, D - 0.1, cut + 0.03); for (const s of [-1, 1]) out[1].box(SHADE, 0.05, 2.95, D - 0.1, s * (cut - 0.03));
  return out;
}

/** c: chicago.js's own helpers and what it is building; J the survey. */
export function buildArtInstitute(c) {
  const { K, scene, world, J, M, lite, winter, ring, glb, addBatch, polygonGeom, ribbon, decal, pointInPoly, makeParkTree, TREE } = c;
  const P = parkMats(), G = J.ground, Y = 0.045, trod = new Trodden(), { place, prop, proto } = makers(c, c.whole), AIC = 'Art Institute of Chicago'; stone();
  const HEDGE = lite ? P.leafA : P.hedge;
  const flat = (list, y, mat, uv = 1) => { for (const p of list) addBatch(polygonGeom(p[0], y, uv, p.slice(1)), mat); };
  const span = (r) => { const x = r.map((p) => p[0]), z = r.map((p) => p[1]); return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]; };
  const thing = (a, x, z, ry = 0) => { if (!lite) prop(proto(a), x, z, ry); else trod.add(stone(), a.build().children[0].geometry.rotateY(ry).translate(x, 0, z), x, z, 0.8); }; // (phones: all in one draw, and trodden flat)
  const plain = lite || !!ring; // (a title match has its crowd to draw: the lighter models)
  const few = lite && !!ring; // (a title match on a phone: half a mile off)

  // ---- ground, and the railway in its cut ----
  flat(G.path, Y, P.path); flat(G.plaza, Y, P.plaza); flat(G.bed, Y, P.bed); flat(G.pool, Y + 0.01, winter ? M.path : P.pool); flat(G.ballast, Y, M.ballast, 1 / 6);
  for (const r of J.rails) {
    addBatch(ribbon(r, -0.24, 0.24, Y + 0.004, 1 / 3), decal(M.trackBed, 4), false);
    for (const s of [-1, 1]) addBatch(ribbon(r, s * 0.1435 - 0.022, s * 0.1435 + 0.022, Y + 0.02), M.railSteel, false);
  }
  for (const [x, z0, z1] of [[-32.6, -103, -81.2], [-32.6, -77.2, -63]]) for (let z = z0; z < z1; z += 1.4) { const l = Math.min(1.4, z1 - z); trod.add(M.concrete, new THREE.BoxGeometry(0.1, 0.24, l).translate(x, 0.15, z + l / 2), x, z + l / 2, 0.6); }

  // (what each stands on, seen once a wall is down: no lawn under a museum)
  const base = (R) => addBatch(polygonGeom(R, Y + 0.003), M.concrete);
  base([[-53.7, -88.5], [-53.7, -69.2], [-40.6, -69.2], [-40.6, -88.5]]); for (const [x0, z0, x1, z1] of [[-29.1, -102.4, -9.6, -97.2], [-28, -97.2, -20.5, -87.4], [-20.5, -97.2, -9.6, -95.5]]) base([[x0, z0], [x0, z1], [x1, z1], [x1, z0]]);
  // ---- Michigan Avenue: the front, and the lions either side of its steps, looking west ----
  for (const [i, a] of sections(front(plain, winter), 3.6).entries()) { const mid = i === 1; place('art_institute', mid ? -47.2 : -46.8, -78.85 + (i - 1) * 6.675, mid ? 14.6 : 13.6, mid ? 7.2 : 6.15, mid ? 4.6 : 3.4, a, mid ? 170 : 130, { landmark: 'art_institute', ry: -Math.PI / 2, tint: LIME, at: [-47.2, -78.85] }); }
  if (glb) for (const [which, z, name] of [['south', -74.75, 'South Lion'], ['north', -82.95, 'North Lion']]) {
    const b = new K.Building(-55.35, z, 1.2, 0.8, 1.42, { skipWindows: true });
    b._skipBodyIM = true; b.maxHp = b.hp = 24; b.landmarkId = 'art_institute_lion_' + which; b.landmarkName = name; b.debrisTint = 0x4f8a78; b.uproot = { label: 'BRONZE LION', power: 0.8 };
    b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); c.buildings.push(b); c.grid.add(b);
    K.queueGLB({ url: `./assets/buildings/chicago/art_institute_lion_${which}.glb`, h: 1.42, building: b, maxW: 0, maxD: 0, rotY: -Math.PI / 2, landmark: true });
  }

  // ---- the ranges behind, each on its surveyed plan ----
  const lay = (id, ring0, h, hp, name, o, holes = []) => {
    addBatch(polygonGeom(ring0, Y + 0.003, 1, holes), M.concrete);
    const [x0, z0, x1, z1] = span(ring0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rel = (r) => r.map(([u, v]) => [u - cx, v - cz]);
    place(id, cx, cz, x1 - x0, z1 - z0, h + 0.3, range([ring0, ...holes].map(rel), h, { ...o, sky: o.sky.map(([u, v, ...r]) => [u - cx, v - cz, ...r]) }, polygonGeom), hp, { name, tint: o.wall || LIME });
  };
  const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], two = [[0.2, 0.24, 0.36, DARK], [0.56, 0.24, 0.36, SHADE]];
  lay('art_institute_north', box(-43.4, -101.4, -40.2, -88.75), 2.5, 110, AIC, { win: two, sky: [[-41.8, -95, 1.6, 11.4]] });
  lay('art_institute_south', box(-42.95, -68.95, -39.6, -56.75), 2.5, 110, AIC, { win: two, sky: [[-41.3, -62.8, 1.7, 11]] });
  { // Gunsaulus Hall, on piers and girders over the tracks
    const a = new Paint(), w = 12.0, d = 3.5;
    a.box(LIME, w, 1.45, d, 0, 1.15); a.box(0x57605c, w, 0.24, d + 0.1, 0, 0.95); a.box(PALE, w, 0.12, d + 0.24, 0, 2.52); a.box(ROOF, w, 0.08, d - 0.3, 0, 2.62); a.add(SKY, gable(1.5, 0.36, w - 0.8), 0, 2.68, 0, Math.PI / 2);
    for (const x of [-5.75, 1.1, 5.75]) for (const z of [-1.4, 0, 1.4]) a.box(GREY, 0.42, 1, 0.5, x, 0, z);
    for (const s of [0, 1]) { const b = new Paint(); for (let i = 0; i < 9; i++) bay(b, (i - 4) * 1.3, 1.45, d / 2, 0.66, 0.86, 'glass', lite); a.take(b, s * Math.PI); }
    place('art_institute_hall', -34.0, -79.2, w, d, 2.9, a, 90, { name: 'Gunsaulus Hall', tint: LIME });
  }
  lay('art_institute_east', [[-28.0, -86.9], [-22.9, -87.0], [-10.6, -90.0], [-7.0, -86.7], [-5.6, -82.1], [-5.55, -77.3], [-7.6, -75.15], [-28.0, -74.8]], 2.6, 240, 'McKinlock Court',
    { win: [[0.2, 0.26, 0.4, DARK], [0.58, 0.24, 0.4, DARK]], bay: 1.25, sky: [[-25.2, -80.5, 2.2, 9.5], [-18.3, -85.2, 1.9, 7, Math.PI / 2], [-10.4, -80, 2.1, 7]] }, [box(-22.2, -82.4, -14.5, -76.6)]);
  lay('art_institute_rice', box(-27.1, -74.7, -19.2, -54.8), 2.7, 200, 'Rice Building', { win: [[0.62, 0.2, 0.5, SHADE]], bay: 1.4, sky: [[-25.0, -64.8, 1.8, 17], [-21.4, -64.8, 1.8, 17]] });
  lay('art_institute_school', [[-19.0, -74.8], [-6.7, -74.9], [-6.5, -57.6], [-9.5, -57.5], [-11.0, -59.7], [-19.0, -59.7]], 2.2, 170, 'School of the Art Institute',
    { wall: 0xaaa69b, trim: 0x8d8a80, win: [[0.18, 0.62, 0.78, 'glass']], bay: 1.6, sky: [[-14.4, -70, 2.6, 4]] });
  if (!few) {
    const a = new Paint(); a.box(0xa08d70, 2.7, 1.9, 7.4); a.box(PALE, 2.85, 0.14, 7.55, 0, 1.9);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) a.box(DARK, 0.05, 0.9, 0.6, s * 1.35, 0.6, (i - 2) * 1.4);
    place('jackson_substation', -31.2, -58.9, 2.7, 7.4, 2, a, 60, { name: 'Jackson Substation', tint: 0xa08d70 });
  }

  // ---- the Modern Wing, and the bridge from its terrace over Monroe Street to the park: three spans, each on its own feet ----
  place('modern_wing', -19.3, -96.6, 20.4, 15.4, 3.9, modernWing(plain), 260, { name: 'Modern Wing', tint: 0xe0ddd4 });
  [[0, 0.3], [0.3, 0.68], [0.68, 1]].forEach(([t0, t1], i) => {
    const p = bridgeAt(t0), q = bridgeAt(t1), cx = (p[0] + q[0]) / 2, cz = (p[2] + q[2]) / 2, a = bridge(t0, t1, cx, cz, plain);
    const foot = (t, r) => { // two raking legs on a concrete drum
      const [x, y, z] = bridgeAt(t), u = x - cx, v = z - cz, h = y - 0.36;
      a.cyl(GREY, r, r, h * 0.42, lite ? 10 : 18, u, 0, v); a.box(STEEL, 0.8, 0.07, 0.22, u, h, v);
      for (const s of [-1, 1]) a.limb(WHITE, [u + s * 0.12, h * 0.42, v], [u + s * 0.3, h, v], 0.06, 0.05, 6);
    };
    if (i === 0) { a.box(WHITE, 1.7, 0.1, 0.9, p[0] - cx + 0.75, DECK - 0.09, p[2] - cz + 0.1); foot(0.22, 0.36); } else if (i === 1) foot(0.5, 0.62);
    place('nichols_bridgeway', cx, cz, 1.05, p[2] - q[2], p[1] + 0.28, a, [90, 80, 40][i], { name: 'Nichols Bridgeway', soft: i === 2, tint: 0xe4e5e1 });
  });

  flat([[[[-32.4, -130.9], [-32.4, -133.2], [-27.6, -133.2], [-27.6, -132.2], [-29.6, -130.9]]]], Y - 0.002, P.path); // (where it lands)

  // ---- the gardens: planters, clipped hedges, beds, trees ----
  const hedge = (x0, z0, x1, z1, h = 0.26, t = 0.32) => {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 1.1)), ry = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n, z = z0 + (z1 - z0) * (i + 0.5) / n; trod.add(HEDGE, new THREE.BoxGeometry(l / n, h, t).rotateY(ry).translate(x, h / 2 + 0.03, z), x, z, 0.5); }
  };
  for (const [z0, z1] of [[-73.4, -69.4], [-88.3, -84.3], [-65.8, -62.2], [-61, -56.8], [-100.6, -93.6]]) hedge(-54.8, z0, -54.8, z1);
  hedge(-54, -54.6, -43.4, -54.6);
  for (const [R] of G.bed) {
    const [x0, z0, x1, z1] = span(R), w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, step = plain ? 1.5 : 0.7;
    if (w * d < 1) { // (the south garden's raised planters: a hawthorn stands in each)
      if (z > -66) { trod.add(M.concrete, slab([R], 0.03, 0.16, polygonGeom), x, z, 0.4); trod.add(HEDGE, new THREE.BoxGeometry(w * 0.8, 0.1, d * 0.8).translate(x, 0.2, z), x, z, 0.4); }
      continue;
    }
    if (!winter) for (let i = x0 + 0.3; i < x1; i += step) for (let k = z0 + 0.3; k < z1; k += step) {
      const u = i + (hash(i, k) - 0.5) * 0.4, v = k + (hash(k, i) - 0.5) * 0.4, r = 0.17 + hash(u, v) * 0.12, t = 0.12 + hash(v, u) * 0.16;
      if (pointInPoly(u, v, R)) trod.add(hash(u * 3, v) > 0.8 && !lite ? P.leafB : P.leafA, new THREE.SphereGeometry(r, 5, 3).scale(1, t / r, 1).rotateY(u * 7).translate(u, 0.05 + t * 0.6, v), u, v, r);
    }
  }
  let trees = 0;
  for (const [x, z] of J.trees) if (hash(x, z) < (lite ? (ring ? 0.25 : 0.5) : ring ? 0.12 : 1) && !(x < -54.2 && z > -90 && z < -68)) { scene.add(makeParkTree(x, z, (0.4 + hash(z, x * 3) * 0.2) * TREE, winter)); trees++; }

  // ---- the sculptures ----
  if (!few) {
    const red = 0xc4281c, a = new Paint(), sheets = [ // Calder's Flying Dragon: plates of red steel (each drawn from both sides)
      [[-1.1, 0.06, 0.1], [-0.5, 0.06, 0.1], [0.05, 0.95, 0]], [[0.1, 0.95, 0], [0.5, 0.06, -0.3], [0.95, 0.06, -0.3]], [[-0.3, 0.6, 0], [1.5, 1.2, 0], [0.4, 1.02, 0]],
      [[-0.9, 1.45, 0.02], [0.2, 0.75, 0.02], [0.3, 1.05, 0.02]], [[0, 0.8, -0.02], [-0.3, 0.06, -0.5], [0, 0.06, -0.5]]];
    a.add(red, quads(sheets.flatMap((q) => [q, [...q].reverse()]))); thing(a, -48.9, -95.9, Math.PI / 2);
    const s = new Paint(); s.box(GREY, 0.7, 0.08, 0.5); // David Smith's Cubi VII: polished boxes, end on end
    for (const [x, y, w, h, r] of [[0, 0.08, 0.16, 0.4, 0], [0.05, 0.42, 0.3, 0.2, 0.5], [-0.1, 0.6, 0.2, 0.22, -0.4], [0.12, 0.72, 0.42, 0.14, 0.9], [-0.04, 0.9, 0.18, 0.2, 0.2]]) s.add(STEEL, new THREE.BoxGeometry(w, h, 0.13), x, y + h / 2, 0, 0, 0, r);
    thing(s, -50.6, -99.6, 0.4);
    const h = new Paint(), br = 0x4b4133; h.box(GREY, 0.6, 0.1, 0.6); // Henry Moore's Large Interior Form: a tall, hollowed bronze
    h.add(br, new THREE.TorusGeometry(0.17, 0.075, 6, 12), 0, 0.42, 0, 0.3, 0, 0, 1, 1.5, 1); h.add(br, new THREE.TorusGeometry(0.11, 0.065, 6, 10), 0.02, 0.84, 0, 0.9, 0, 0.2, 1, 1.4, 1); h.ball(br, 0.1, 0.03, 1.08, 0, 1, 1.3, 0.9);
    thing(h, -53.1, -101.0);
    // the Fountain of the Great Lakes against the south range: five basins, each spilling into the next
    const f = new Paint(); f.box(0xa39c8c, 3.4, 1.5, 0.35, 0, 0, -0.5); f.box(PALE, 3.6, 0.1, 0.5, 0, 1.5, -0.5); f.box(SHADE, 2.9, 0.22, 1.5, 0, 0, 0.3); f.box(0x4d7d80, 2.7, 0.03, 1.3, 0, 0.2, 0.3);
    for (const [x, y, r] of [[-0.75, 0.42, 0.42], [0.05, 0.62, 0.38], [0.7, 0.86, 0.34], [0.1, 1.12, 0.3], [-0.45, 1.34, 0.26]]) {
      f.cyl(0x55705f, 0.1, 0.16, y, 7, x, 0, -0.12); f.cyl(0x55705f, r, r * 0.35, 0.13, 12, x, y - 0.06, -0.05); f.cyl(0x7fa9aa, r * 0.86, r * 0.86, 0.02, 12, x, y + 0.06, -0.05); f.box(0xa9c6c8, r * 0.5, 0.24, 0.02, x + 0.12, y - 0.22, -0.05 + r * 0.95);
    }
    thing(f, -43.9, -62.0, -Math.PI / 2);
  }
  const trodden = trod.build(scene, world);
  if (world) world.artInstitute = { trees, trodden };
}
