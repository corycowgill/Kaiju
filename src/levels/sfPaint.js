// What San Francisco's own landmarks are built with (sfCivic.js, sfWaterfront.js, sfDowntown.js): walls with real openings in them,
// round arches, columns, cornices, domes, balustrades, letters. A building is ONE mesh of ONE material, its colours and its glass
// cells of a small palette, so it costs a draw and no picture is downloaded or stretched; the look layer (look.js) gives its walls
// their courses of stone or brick, its panes the sky and, at night, the lit rooms: warm walls (red more than 1.35 times blue) come
// out in brick, others in ashlar, bluish and very dark ones as glass. What is no wall (doors, frames, signs, awnings, metal) says so in
// the alpha of its gloss cell, and gets no courses.
//
// Units are the game's (.2 u a metre). A part is written straight into the arrays, through a frame that can be moved and turned
// (at): most are drawn on a wall, x along it, y up, z out of it.
import * as THREE from 'three';

const CELLS = 64, _cells = new Map();
let _mat = null, _tint = null, _gloss = null, _glow = null;
// Surfaces that are more than a colour: [colour, roughness, metalness, glow]
const SURF = {
  glass: [0x4d7186, 0.18, 0.35], glassD: [0x26343e, 0.2, 0.3], glassG: [0x4f7f78, 0.2, 0.3], glassW: [0x7d97a5, 0.22, 0.3], glassWarm: [0x4a4034, 0.3, 0.1, 0x2c1a08], glassB: [0x3b362e, 0.16, 0.4], lit: [0xd9d2be, 0.7, 0, 0x4a3414],
  gold: [0xd8a838, 0.36, 0.55], steel: [0xb9c0c4, 0.35, 0.6], chrome: [0xd5dadd, 0.2, 0.8], bronze: [0x6b5236, 0.5, 0.45], blueSteel: [0x2c6a9e, 0.32, 0.55], white: [0xeeece4, 0.6, 0],
  neon: [0xe04030, 0.5, 0, 0xff3014], neonW: [0xfff0d0, 0.5, 0, 0xffd080], neonB: [0x4a90d8, 0.5, 0, 0x2070d0], neonG: [0x40b060, 0.5, 0, 0x18a040], neonY: [0xf0c040, 0.5, 0, 0xe09018], dial: [0xf3efe0, 0.6, 0, 0x4a4028], pool: [0x3a6b72, 0.08, 0.35],
};
const SMOOTH = 0x1000000;
/** The colour, without courses. */
export const smooth = (c) => (typeof c === 'number' ? c | SMOOTH : c);
/** The one material of all of it. */
export function sfStone() {
  if (_mat) return _mat;
  const tex = (srgb, v) => { const t = new THREE.DataTexture(new Uint8Array(CELLS * CELLS * 4).fill(v), CELLS, CELLS); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true; t.needsUpdate = true; return t; };
  _tint = tex(true, 255); _gloss = tex(false, 255); _glow = tex(true, 0);
  _mat = new THREE.MeshStandardMaterial({ name: 'sf stone', color: 0xffffff, roughness: 1, metalness: 1, map: _tint, roughnessMap: _gloss, metalnessMap: _gloss, emissive: 0xffffff, emissiveMap: _glow, emissiveIntensity: 0.9 });
  _mat.userData.shared = true;
  return _mat;
}
function cell(c) {
  let i = _cells.get(c);
  if (i === undefined) {
    sfStone(); _cells.set(c, i = _cells.size); if (i >= CELLS * CELLS) throw new Error('sfPaint: palette full');
    const [h, r, m, g] = typeof c === 'string' ? SURF[c] : [c, 0.84, 0.02, 0], rgb = (v) => [v >> 16 & 255, v >> 8 & 255, v & 255, 255], wall = typeof c === 'number' && c < SMOOTH;
    _tint.image.data.set(rgb(h), i * 4); _gloss.image.data.set([0, Math.round(r * 255), Math.round(m * 255), wall ? 255 : 0], i * 4); _glow.image.data.set(rgb(g || 0), i * 4);
    _tint.needsUpdate = _gloss.needsUpdate = _glow.needsUpdate = true;
  }
  return i;
}

// A plain sans-serif of straight strokes on a grid of 4 by 6, for names that stand on buildings
const FONT = { A: '0004264440|0242', B: '00063645443303|3342413000', C: '4536160501103041', D: '0006364541 3000', E: '46060040|0333', F: '460600|0333', G: '45361605011030414323', H: '0006|4046|0343', I: '2026', J: '4641301001',
  K: '0006|4602|1340', L: '060040', M: '0006234640', N: '00064046', O: '103041453616050110', P: '00063645443303', Q: '103041453616050110|2240', R: '00063645443303|2340', S: '453616050413334241301001', T: '2026|0646', U: '060110304146', V: '062046', W: '0610233046',
  X: '0046|0640', Y: '062346|2320', Z: '06460040', 0: '103041453616050110', 1: '152620', 2: '05163645440040', 3: '051636454433134241301001', 4: '30360242', 5: '460604344341301001', 6: '4536160501103041423303', 7: '064610', 8: '130405163645443342413010010213', 9: '011030414536160504133344', '-': '1333', "'": '2625', '&': '4014152635340201102042', '.': '2021' };
const strokes = (ch) => (FONT[ch] || '').replace(/ /g, '').split('|').filter(Boolean).map((s) => s.match(/../g).map((p) => [+p[0], +p[1]]));

const TAU = Math.PI * 2;
/** A ring of points the way round that the walls want it: seen from above (north up) against the clock. */
export const ccw = (R) => { let a = 0; for (let i = 0, j = R.length - 1; i < R.length; j = i++) a += R[j][0] * -R[i][1] + R[i][0] * R[j][1]; return a > 0 ? R : [...R].reverse(); };
export const rect = (w, d, x = 0, z = 0) => [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]];
/** The ring pushed out by k all round. */
export function grow(R, k) {
  const n = R.length, u = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  return R.map((p, i) => { const e = u(R[(i + n - 1) % n], p), f = u(p, R[(i + 1) % n]), d = 1 + e[0] * f[0] + e[1] * f[1], q = k / Math.max(0.3, d); return [p[0] - (e[1] + f[1]) * q, p[1] + (e[0] + f[0]) * q]; });
}
/** A ring from polar points: n sides, radii rx rz. */
export const oval = (rx, rz, n, x = 0, z = 0, a0 = 0, a1 = TAU) => Array.from({ length: a1 - a0 < TAU - 1e-6 ? n + 1 : n }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [x + Math.sin(t) * rx, z + Math.cos(t) * rz]; });

export class Paint {
  constructor(lite = false) { this.lite = lite; this.P = []; this.N = []; this.U = []; this.I = []; this.F = [1, 0, 0, 0, 0]; }
  /** What fn draws stands at (x, y, z), turned by ry. */
  at(x, y, z, ry, fn) {
    const o = this.F, [C, S, X, Y, Z] = o, c = Math.cos(ry), s = Math.sin(ry);
    this.F = [C * c - S * s, S * c + C * s, X + x * C + z * S, Y + y, Z - x * S + z * C]; fn(this); this.F = o; return this;
  }
  _v(x, y, z, nx, ny, nz, i) {
    const [c, s, X, Y, Z] = this.F;
    this.P.push(X + x * c + z * s, Y + y, Z - x * s + z * c); this.N.push(nx * c + nz * s, ny, -nx * s + nz * c); this.U.push((i % CELLS + 0.5) / CELLS, (Math.floor(i / CELLS) + 0.5) / CELLS);
  }
  /** A flat face, its corners against the clock as it is looked at. */
  face(c, ...q) {
    const i = cell(c), v = this.P.length / 3, [a, b, d] = q; let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-9 && q.length > 3) { const e = q[3]; ux = d[0] - b[0]; uy = d[1] - b[1]; uz = d[2] - b[2]; wx = e[0] - b[0]; wy = e[1] - b[1]; wz = e[2] - b[2]; nx = uy * wz - uz * wy; ny = uz * wx - ux * wz; nz = ux * wy - uy * wx; l = Math.hypot(nx, ny, nz); }
    if (l < 1e-9) return this;
    for (const p of q) this._v(p[0], p[1], p[2], nx / l, ny / l, nz / l, i);
    for (let k = 2; k < q.length; k++) this.I.push(v, v + k - 1, v + k);
    return this;
  }
  /** An upright rectangle facing out of the wall: its middle at x, its foot at y. */
  pane(c, w, h, x, y, z) { return this.slab(smooth(c), w, h, x, y, z); }
  /** The same as a piece of wall, with its courses. */
  slab(c, w, h, x, y, z = 0.012) { return w > 0 && h > 0 ? this.face(c, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]) : this; }
  /** A bar of a fence: its front and its back, no more (there are thousands). */
  picket(c, w, h, x, y) { const z = w / 2; return this.slab(c, w, h, x, y, z).face(c, [x + w / 2, y, -z], [x - w / 2, y, -z], [x - w / 2, y + h, -z], [x + w / 2, y + h, -z]); }
  box(c, w, h, d, x = 0, y = 0, z = 0, ry = 0) {
    if (ry) return this.at(x, y, z, ry, (a) => a.box(c, w, h, d));
    const X0 = x - w / 2, X1 = x + w / 2, Y1 = y + h, Z0 = z - d / 2, Z1 = z + d / 2;
    this.face(c, [X0, y, Z1], [X1, y, Z1], [X1, Y1, Z1], [X0, Y1, Z1]).face(c, [X1, y, Z0], [X0, y, Z0], [X0, Y1, Z0], [X1, Y1, Z0]);
    this.face(c, [X1, y, Z1], [X1, y, Z0], [X1, Y1, Z0], [X1, Y1, Z1]).face(c, [X0, y, Z0], [X0, y, Z1], [X0, Y1, Z1], [X0, Y1, Z0]);
    this.face(c, [X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0]);
    if (y + this.F[3] > 0.02) this.face(c, [X0, y, Z0], [X1, y, Z0], [X1, y, Z1], [X0, y, Z1]);
    return this;
  }
  /** A block on a wall: no back to it. z: where the wall is, d: how far it stands out. */
  lump(c, w, h, d, x, y, z = 0) {
    const X0 = x - w / 2, X1 = x + w / 2, Y1 = y + h, Z = z + d;
    this.face(c, [X0, y, Z], [X1, y, Z], [X1, Y1, Z], [X0, Y1, Z]).face(c, [X0, Y1, Z], [X1, Y1, Z], [X1, Y1, z], [X0, Y1, z]).face(c, [X1, y, Z], [X1, y, z], [X1, Y1, z], [X1, Y1, Z]).face(c, [X0, y, z], [X0, y, Z], [X0, Y1, Z], [X0, Y1, z]);
    return y + this.F[3] > 0.02 ? this.face(c, [X0, y, z], [X1, y, z], [X1, y, Z], [X0, y, Z]) : this;
  }
  /** The end of a wall that stands before the one beside it: at x, from z0 out to z1, facing s (1: right, -1: left). */
  jamb(c, x, z0, z1, y, h, s) { return s > 0 ? this.face(c, [x, y, z1], [x, y, z0], [x, y + h, z0], [x, y + h, z1]) : this.face(c, [x, y, z0], [x, y, z1], [x, y + h, z1], [x, y + h, z0]); }
  /** A body turned on a lathe: pts [[r, y], ..] from the foot up; a0..a1 a part of the way round (0 the front). flat: facets. */
  lathe(c, pts, n, x = 0, y = 0, z = 0, o = {}) {
    const a0 = o.a0 || 0, a1 = o.a1 ?? TAU, sx = o.sx || 1, sz = o.sz || 1, i = cell(c);
    const at = (t, r, h) => [x + Math.sin(t) * r * sx, y + h, z + Math.cos(t) * r * sz];
    if (o.flat) { for (let k = 0; k + 1 < pts.length; k++) for (let j = 0; j < n; j++) { const t = a0 + (a1 - a0) * j / n, u = a0 + (a1 - a0) * (j + 1) / n, [r, h] = pts[k], [R, H] = pts[k + 1]; if (R < 1e-4) this.face(c, at(t, r, h), at(u, r, h), at(u, 0, H)); else this.face(c, at(t, r, h), at(u, r, h), at(u, R, H), at(t, R, H)); } return this; }
    for (let k = 0; k + 1 < pts.length; k++) {
      const [r, h] = pts[k], [R, H] = pts[k + 1], l = Math.hypot(R - r, H - h) || 1, nr = (H - h) / l, ny = (r - R) / l, v = this.P.length / 3;
      // (a smooth curve: its normals half way between one band's and the next's, unless it turns a corner)
      const nrm = (e) => { const q = pts[k + (e ? 2 : -1)]; if (!q) return [nr, ny]; const A = e ? [R, H] : q, B = e ? q : [r, h], m = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, mr = (B[1] - A[1]) / m, my = (A[0] - B[0]) / m; if (mr * nr + my * ny < 0.75) return [nr, ny]; const s = Math.hypot(nr + mr, ny + my); return [(nr + mr) / s, (ny + my) / s]; };
      const n0 = nrm(0), n1 = nrm(1);
      for (let j = 0; j <= n; j++) { const t = a0 + (a1 - a0) * j / n, s = Math.sin(t), q = Math.cos(t); this._v(x + s * r * sx, y + h, z + q * r * sz, s * n0[0], n0[1], q * n0[0], i); this._v(x + s * R * sx, y + H, z + q * R * sz, s * n1[0], n1[1], q * n1[0], i); }
      for (let j = 0; j < n; j++) { const e = v + j * 2; if (r > 1e-4) this.I.push(e, e + 2, e + 3); if (R > 1e-4) this.I.push(e, e + 3, e + 1); }
    }
    return this;
  }
  cyl(c, rt, rb, h, n, x = 0, y = 0, z = 0, o = {}) { this.lathe(c, [[rb, 0], [rt, h]], n, x, y, z, o); if (!o.open && rt > 0) this.disc(o.top || c, rt, n, x, y + h, z, o); return this; }
  disc(c, r, n, x, y, z, o = {}) { const a0 = o.a0 || 0, a1 = o.a1 ?? TAU, R = []; for (let j = 0; j < (o.a1 === undefined ? n : n + 1); j++) { const t = a0 + (a1 - a0) * j / n; R.push([x + Math.sin(t) * r * (o.sx || 1), y, z + Math.cos(t) * r * (o.sz || 1)]); } return this.face(c, ...R); }
  ball(c, r, x, y, z, sx = 1, sy = 1, sz = 1, n = 8) { const m = Math.max(3, n >> 1); return this.lathe(c, Array.from({ length: m + 1 }, (_, i) => { const t = Math.PI * i / m; return [Math.sin(t) * r + (i === 0 || i === m ? 0 : 0), -Math.cos(t) * r * sy]; }), n, x, y, z, { sx, sz }); }
  /** A round limb from a to b. */
  limb(c, a, b, r0, r1 = r0, n = 6) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), e = u.clone().cross(d).normalize(), f = d.clone().cross(e), i = cell(c), v = this.P.length / 3;
    for (let j = 0; j <= n; j++) { const t = TAU * j / n, C = Math.cos(t), S = Math.sin(t), nx = e.x * C + f.x * S, ny = e.y * C + f.y * S, nz = e.z * C + f.z * S; this._v(a[0] + nx * r0, a[1] + ny * r0, a[2] + nz * r0, nx, ny, nz, i); this._v(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx, ny, nz, i); }
    for (let j = 0; j < n; j++) { const q = v + j * 2; this.I.push(q, q + 2, q + 3, q, q + 3, q + 1); }
    return this;
  }
  /** Any geometry of three.js', turned (YXZ), scaled and put down. */
  add(c, g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)));
    const p = g.attributes.position, n = g.attributes.normal, i = cell(c), v = this.P.length / 3;
    for (let k = 0; k < p.count; k++) this._v(p.getX(k), p.getY(k), p.getZ(k), n.getX(k), n.getY(k), n.getZ(k), i);
    if (g.index) for (let k = 0; k < g.index.count; k++) this.I.push(v + g.index.getX(k)); else for (let k = 0; k < p.count; k++) this.I.push(v + k);
    g.dispose(); return this;
  }

  // ---- by their plan
  /** The walls of a plan (no roof unless top: its colour). */
  prism(c, R0, y, h, o = {}) {
    const R = ccw(R0), T = o.up ? ccw(o.up) : R; // (up: a plan of as many points for its top)
    if (c !== null) R.forEach((p, i) => { const k = (i + 1) % R.length, q = R[k]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-4) this.face(c, [p[0], y, p[1]], [q[0], y, q[1]], [T[k][0], y + h, T[k][1]], [T[i][0], y + h, T[i][1]]); });
    if (o.top !== undefined) this.lid(o.top, T, y + h);
    if (o.under !== undefined) this.lid(o.under, R, y, true);
    return this;
  }
  /** A flat roof (or, under, a ceiling seen from below) on a plan. */
  lid(c, R0, y, under = false) {
    const R = ccw(R0), i = cell(c), v = this.P.length / 3, T = THREE.ShapeUtils.triangulateShape(R.map(([x, z]) => new THREE.Vector2(x, -z)), []);
    for (const [x, z] of R) this._v(x, y, z, 0, under ? -1 : 1, 0, i);
    for (const [p, q, r] of T) this.I.push(v + p, v + (under ? r : q), v + (under ? q : r));
    return this;
  }
  /** A moulding round a plan, standing `out` before its walls: its front, its top and its underside, nothing across the rooms. */
  band(c, R0, y, h, out, o = {}) {
    const R = ccw(R0), A = grow(R, out), B = o.in ? grow(R, -o.in) : R, n = R.length;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, a = A[i], b = A[k], p = B[i], q = B[k];
      if (o.skip && o.skip(i)) continue;
      this.face(c, [a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]).face(c, [a[0], y + h, a[1]], [b[0], y + h, b[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]]);
      if (y + this.F[3] > 0.02) this.face(c, [p[0], y, p[1]], [q[0], y, q[1]], [b[0], y, b[1]], [a[0], y, a[1]]);
      if (o.in) this.face(c, [q[0], y, q[1]], [p[0], y, p[1]], [p[0], y + h, p[1]], [q[0], y + h, q[1]]);
    }
    return this;
  }
  /** A cornice: a few steps out, dentils under it. */
  cornice(c, R, y, h, out, o = {}) {
    this.band(c, R, y, h * 0.35, out * 0.4).band(c, R, y + h * 0.35, h * 0.4, out).band(c, R, y + h * 0.75, h * 0.25, out * 1.2);
    if (!this.lite && o.dentils) this.sides(R, (a, l) => { const n = Math.floor(l / o.dentils); for (let i = 0; i < n; i++) a.box(c, o.dentils * 0.5, h * 0.28, out * 0.45, (i + 0.5) * l / n - l / 2, y + h * 0.09, out * 0.55); });
    return this;
  }
  /** Each side of a plan in turn, drawn on as a wall about its middle: fn(a, length, which). */
  sides(R0, fn) {
    const R = ccw(R0);
    R.forEach((p, i) => { const q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 1e-3) this.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(-(q[1] - p[1]), q[0] - p[0]), (a) => fn(a, l, i)); });
    return this;
  }
  /** A cornice on a wall, w wide with its foot at y: h high, standing out by `out`, dentils every `dent`. */
  entab(c, w, x, y, h, out, dent = 0, z = 0) {
    this.lump(c, w, h * 0.4, out * 0.3, x, y, z).lump(c, w + out * 0.8, h * 0.35, out * 0.8, x, y + h * 0.4, z).lump(c, w + out * 1.4, h * 0.25, out * 1.15, x, y + h * 0.75, z);
    if (dent && !this.lite) { const n = Math.max(1, Math.round(w / dent)); for (let i = 0; i < n; i++) this.lump(c, dent * 0.45, h * 0.22, out * 0.62, x - w / 2 + (i + 0.5) * w / n, y + h * 0.18, z); }
    return this;
  }
  /** The walls of a court in the middle of a block, looking in: fn(a, length, which). */
  court(R, fn) { return this.sides(R, (a, l, i) => a.at(0, 0, 0, Math.PI, (b) => fn(b, l, i))); }
  /** A roof with four slopes on w x d, h high, its ridge r long (0: a point); flat on top if it is cut at k of its height. */
  hip(c, w, d, h, x, y, z, r = 0, k = 1, top = c) {
    const long = w >= d, tx = (w / 2) * (1 - k) + (long ? r / 2 : 0) * k, tz = (d / 2) * (1 - k) + (long ? 0 : r / 2) * k;
    return this.prism(c, rect(w, d, x, z), y, h * k, { up: rect(Math.max(tx * 2, 1e-3), Math.max(tz * 2, 1e-3), x, z), ...(k < 1 || (tx > 0.01 && tz > 0.01) ? { top } : {}) });
  }
  /** A gabled roof, w across, d along z, h to its ridge, its gable ends in `end`. */
  gable(c, w, h, d, x = 0, y = 0, z = 0, ry = 0, end = c, over = 0) {
    return this.at(x, y, z, ry, (a) => { const X = w / 2, Z = d / 2, e = over * h / X;
      a.face(end, [-X, 0, Z], [X, 0, Z], [0, h, Z]).face(end, [X, 0, -Z], [-X, 0, -Z], [0, h, -Z]);
      a.face(c, [X + over, -e, Z + over], [X + over, -e, -Z - over], [0, h, -Z - over], [0, h, Z + over]).face(c, [-X - over, -e, -Z - over], [-X - over, -e, Z + over], [0, h, Z + over], [0, h, -Z - over]); });
  }
  /** A barrel roof along x, w long, d across, h high at its crown. */
  vault(c, w, d, h, x, y, z, n = 8, end = c, ry = 0) {
    return this.at(x, y, z, ry, (a) => { const p = (i) => { const t = Math.PI * i / n; return [Math.sin(t) * h, Math.cos(t) * d / 2]; };
      for (let i = 0; i < n; i++) { const [y0, z0] = p(i), [y1, z1] = p(i + 1); a.face(c, [-w / 2, y0, z0], [w / 2, y0, z0], [w / 2, y1, z1], [-w / 2, y1, z1]); if (end !== null) a.face(end, [w / 2, 0, 0], [w / 2, y1, z1], [w / 2, y0, z0]).face(end, [-w / 2, 0, 0], [-w / 2, y0, z0], [-w / 2, y1, z1]); } });
  }

  // ---- on a wall (x along it, z out)
  /** A stretch of wall w wide from y up h, its middle at x, with openings in it: [{ u, w, h, y, arch, glass, mv, mh, frame, sill, ped, key, trim, blind }], none
   *  above another. deep: how far in the glass stands. rust: [every how much a joint, its colour]. */
  wall(c, w, y, h, ops = [], o = {}) {
    const deep = o.deep ?? 0.07, x0 = -w / 2 + (o.x || 0), x1 = w / 2 + (o.x || 0), lite = this.lite, Z = o.z || 0;
    if (Z || o.ry) return this.at(0, 0, Z, 0, (a) => a.wall(c, w, y, h, ops, { ...o, z: 0 }));
    const solid = (a, b) => { if (b - a < 1e-4) return; this.slab(c, b - a, h, (a + b) / 2, y, 0); if (!lite && o.rust) for (let q = o.rust[0]; q < h - 0.02; q += o.rust[0]) this.slab(o.rust[1], b - a, 0.02, (a + b) / 2, y + q - 0.01, 0.011); };
    let from = x0;
    if (lite) { this.slab(c, w, h, o.x || 0, y, 0); from = null; }
    for (const q of [...ops].sort((p, r) => p.u - r.u)) {
      const l = q.u - q.w / 2, r = q.u + q.w / 2, b = y + (q.y || 0), H = q.h, R = q.w / 2, gothic = q.arch === 'gothic', spring = q.arch ? H - R * (gothic ? 1.732 : q.arch === true ? 1 : q.arch) : H, n = lite ? 5 : q.w > 0.9 ? 12 : 8, g = smooth(q.glass || 'glassD'), D = q.deep ?? deep;
      const arc = (i, k = 1) => { const t = Math.PI * (1 - i / n); return [q.u + Math.cos(t) * R * k, b + spring + (gothic ? Math.sqrt(Math.max(0, 4 - (Math.abs(Math.cos(t)) + 1) ** 2)) * R : Math.sin(t) * (H - spring)) * k]; };
      const pts = q.arch ? Array.from({ length: n + 1 }, (_, i) => arc(i)) : null;
      if (lite) { if (pts) this.face(g, [l, b, 0.014], [r, b, 0.014], ...pts.slice().reverse().map((p) => [p[0], p[1], 0.014])); else this.pane(g, q.w, H, q.u, b, 0.014); } else {
        solid(from, l); from = r;
        if (b > y + 1e-4) this.slab(c, q.w, b - y, q.u, y, 0);
        // over it, and its reveals
        if (pts) for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; this.face(c, [ax, ay, 0], [bx, by, 0], [bx, y + h, 0], [ax, y + h, 0]); this.face(q.trim || c, [bx, by, 0], [ax, ay, 0], [ax, ay, -D], [bx, by, -D]); } else { if (y + h - b - H > 1e-4) this.slab(c, q.w, y + h - b - H, q.u, b + H, 0); this.face(q.trim || c, [r, b + H, 0], [l, b + H, 0], [l, b + H, -D], [r, b + H, -D]); }
        this.face(q.trim || c, [l, b, 0], [l, b, -D], [l, b + spring, -D], [l, b + spring, 0]).face(q.trim || c, [r, b, -D], [r, b, 0], [r, b + spring, 0], [r, b + spring, -D]);
        if (b > 0.03) this.face(q.trim || c, [l, b, -D], [l, b, 0], [r, b, 0], [r, b, -D]); // (its sill: seen from above)
        if (pts) this.face(g, [l, b, -D], [r, b, -D], ...pts.slice().reverse().map((p) => [p[0], p[1], -D])); else this.pane(g, q.w, H, q.u, b, -D);
        const f = q.frame, t = q.bar || 0.022;
        if (f !== undefined) {
          for (let i = 1; i < (q.mv ?? 2); i++) { const u = l + q.w * i / (q.mv ?? 2), k = pts ? Math.sqrt(Math.max(0, 1 - ((u - q.u) / R) ** 2)) * (H - spring) : 0; this.pane(f, t, spring + k, u, b, -D + 0.012); }
          for (let i = 1; i < (q.mh ?? 2); i++) this.pane(f, q.w, t, q.u, b + spring * i / (pts ? (q.mh ?? 2) - 1 || 1 : q.mh ?? 2) - t / 2, -D + 0.013);
          if (q.edge ?? q.w > 0.34) { this.pane(f, t, spring, l + t / 2, b, -D + 0.014).pane(f, t, spring, r - t / 2, b, -D + 0.014).pane(f, q.w, t, q.u, b, -D + 0.014); if (!pts) this.pane(f, q.w, t, q.u, b + H - t, -D + 0.014); }
        }
      }
      if (q.sill && !lite) this.lump(q.sill === true ? c : q.sill, q.w + 0.1, 0.035, 0.06, q.u, b - 0.035);
      if (q.hood) { const k = q.hoodc || c; if (gothic) { if (!lite) for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], g = 1 + q.hood / R, G = (x, y) => [q.u + (x - q.u) * g, b + spring + (y - b - spring) * g, 0.03]; this.face(k, [ax, ay, 0.03], [bx, by, 0.03], G(bx, by), G(ax, ay)); } } else if (pts) this.archivolt(k, R, q.hood, q.u, b + spring, 0.03, (H - spring) / R); else if (!lite) { this.lump(k, q.w + 0.16, 0.05, 0.09, q.u, b + H + 0.03); if (q.hood === 'ped') this.face(k, [q.u - q.w / 2 - 0.08, b + H + 0.08, 0.07], [q.u + q.w / 2 + 0.08, b + H + 0.08, 0.07], [q.u, b + H + 0.2, 0.07]); if (q.hood === 'seg') this.archivolt(k, q.w / 2 + 0.03, 0.05, q.u, b + H + 0.08, 0.06, 0.35); } }
      if (q.key && !lite) this.lump(q.key === true ? c : q.key, Math.max(0.05, q.w * 0.12), Math.max(0.1, q.w * 0.2), 0.06, q.u, b + H - 0.02);
      if (q.jamb && !lite) for (const s of [-1, 1]) this.lump(q.hoodc || c, q.jamb, spring, 0.035, q.u + s * (q.w / 2 + q.jamb / 2), b);
    }
    if (!lite) solid(from, x1);
    return this;
  }
  /** Many storeys alike, light in triangles: panes set back behind whole piers and the bands under the sills. n bays, f floors of h each,
   *  from y up. pier, sp: how much of a bay and of a floor is wall. mull, bar: a colour for the bars of its windows. */
  grid(c, w, y, h, n, f, o = {}) {
    const p = o.pier ?? 0.4, q = o.sp ?? 0.38, D = o.deep ?? 0.07, H = h * f, b = w / n, g = o.glass || 'glass', X = o.x || 0, sc = o.spc ?? c, sz = o.spz || 0, lite = this.lite;
    return this.at(X, y, o.z || 0, 0, (a) => {
      a.pane(g, w, H, 0, 0, -D);
      for (let j = 0; j <= f; j++) { // (the wall over each window and under the next one)
        const y0 = j ? (j - 1) * h + h - q * h * 0.45 : 0, y1 = j < f ? j * h + q * h * 0.55 : H; if (y1 - y0 < 1e-3) continue;
        a.slab(sc, w, y1 - y0, 0, y0, -sz); if (lite) continue;
        if (j < f) a.face(o.sill || sc, [-w / 2, y1, -sz], [w / 2, y1, -sz], [w / 2, y1, -D], [-w / 2, y1, -D]); if (j) a.face(sc, [-w / 2, y0, -D], [w / 2, y0, -D], [w / 2, y0, -sz], [-w / 2, y0, -sz]);
      }
      const P = p * b, out = o.out || 0;
      for (let i = 0; i <= n; i++) {
        const e = i === 0 || i === n, u = -w / 2 + i * b, l = i ? P / 2 : 0, r = i < n ? P / 2 : 0, pc = o.pc ?? c;
        a.face(pc, [u - l, 0, out], [u + r, 0, out], [u + r, H, out], [u - l, H, out]); if (lite) continue;
        if (r) a.face(pc, [u + r, 0, out], [u + r, 0, -D], [u + r, H, -D], [u + r, H, out]); if (l) a.face(pc, [u - l, 0, -D], [u - l, 0, out], [u - l, H, out], [u - l, H, -D]);
        if (out && e) { if (!r) a.jamb(pc, u, -D, out, 0, H, 1); else a.jamb(pc, u, -D, out, 0, H, -1); }
      }
      if (o.mull !== undefined && !lite) for (let i = 0; i < n; i++) for (let k = 1; k < (o.mv ?? 2); k++) a.pane(o.mull, 0.02, H, -w / 2 + (i + 0.5) * b + (k / (o.mv ?? 2) - 0.5) * (b - P), 0, -D + 0.012);
      if (o.bar !== undefined && !lite) for (let j = 0; j < f; j++) a.pane(o.bar, w, 0.02, 0, (j + 0.56 + q * 0.05) * h, -D + 0.013);
    });
  }
  /** A front of storeys, from y up, in groups [{ h, f, n, k: 'grid' | 'arch' | 'rect' | 'plain' | 'band', .. }]: grid as above, the others openings cut in a wall
   *  (w, oh: how much of the bay and of the storey they take, oy: how high they begin). pil: [w, d] flat piers on the bay lines, col: { r, kind } half columns. pitch: a bay's width. */
  front(w, y, groups, o = {}) {
    for (const G of groups) {
      const c = G.c ?? o.c, f = G.f || 1, H = G.h * f, n = G.n || Math.max(1, Math.round(w / (G.pitch || o.pitch || 0.8))), b = w / n;
      if (G.k === 'band') { this.lump(G.c ?? o.trim ?? c, w + (G.out ?? 0.08) * (o.ends ?? 1.99), G.h, G.out ?? 0.08, 0, y); if (G.cor && !this.lite) { const m = Math.round(w / G.cor); for (let i = 0; i < m; i++) this.lump(G.c ?? o.trim ?? c, G.cor * 0.45, G.h * 0.5, G.out * 0.6, (i + 0.5) * w / m - w / 2, y - G.h * 0.5); } } else if (G.k === 'plain') this.wall(c, w, y, H, [], G); else if (G.k === 'arch' || G.k === 'rect') { for (let j = 0; j < f; j++) this.wall(c, w, y + j * G.h, G.h, this.row(n, w, { glass: o.glass, frame: o.frame, ...G, w: b * (G.w ?? 0.5), h: G.h * (G.oh ?? 0.62), y: G.h * (G.oy ?? 0.2), arch: G.k === 'arch' ? G.rise || true : false }), G); } else this.grid(c, w, y, G.h, n, f, { glass: o.glass, ...G });
      if (G.pil || G.col) for (let i = 0; i <= n; i += G.every || 1) { const u = Math.max(-w / 2 + (G.pil ? G.pil[0] / 2 : G.col.r * 1.3), Math.min(w / 2 - (G.pil ? G.pil[0] / 2 : G.col.r * 1.3), -w / 2 + i * b)); if (G.pil) { this.lump(G.pc ?? c, G.pil[0], H, G.pil[1], u, y); if (!this.lite && H > 0.5) this.lump(G.pc ?? c, G.pil[0] * 1.25, G.pil[0] * 0.6, G.pil[1] * 1.5, u, y + H - G.pil[0] * 0.6); } else this.column(G.pc ?? c, G.col.r, H, u, y, G.col.z ?? 0.02, G.col.kind || 'ionic', { half: true, n: 10 }); }
      y += H;
    }
    return y;
  }
  /** A whole building on a plan: the same storeys on every side (sideOf(i, l): other groups for one of them, null: none), a roof. */
  block(R, groups, o = {}) {
    let y = o.y || 0; for (const G of groups) y += G.h * (G.f || 1);
    this.sides(R, (a, l, i) => { const g = o.sideOf ? o.sideOf(i, l) : undefined; if (g !== null) a.front(l, o.y || 0, g || groups, o); });
    if (o.roof !== null) { const p = o.para ?? 0.18; this.lid(o.roof ?? 0x9a968c, R, y - p); if (p) this.sides(grow(R, -0.09), (a, l) => a.face(o.c, [l / 2, y - p, 0], [-l / 2, y - p, 0], [-l / 2, y, 0], [l / 2, y, 0]).face(o.c, [-l / 2, y, 0.09], [l / 2, y, 0.09], [l / 2, y, 0], [-l / 2, y, 0])); }
    return this;
  }
  /** n openings alike along a wall w wide. */
  row(n, w, q, x = 0) { return Array.from({ length: n }, (_, i) => ({ ...q, u: x - w / 2 + w * (i + 0.5) / n })); }
  /** The moulding round an arch's head: its inner radius r, t wide, standing out. k: its rise for a radius. */
  archivolt(c, r, t, x, y, out, k = 1) {
    const n = this.lite ? 5 : r > 0.45 ? 12 : 8, at = (i, R, z) => { const a = Math.PI * (1 - i / n); return [x + Math.cos(a) * R, y + Math.sin(a) * (r * k + R - r), z]; };
    for (let i = 0; i < n; i++) { this.face(c, at(i, r, out), at(i + 1, r, out), at(i + 1, r + t, out), at(i, r + t, out)); if (!this.lite) this.face(c, at(i, r + t, out), at(i + 1, r + t, out), at(i + 1, r + t, 0), at(i, r + t, 0)); }
    return this;
  }
  /** A column h high on y: a shaft in facets, which read as its flutes, on a base, under a capital ('doric', 'ionic', 'leaf'). half: against a wall. */
  column(c, r, h, x, y, z, kind = 'doric', o = {}) {
    const half = o.half ? { a0: -Math.PI / 2, a1: Math.PI / 2 } : {}, n = Math.ceil((this.lite ? 6 : o.n || (r < 0.13 ? 10 : 12)) / (o.half ? 2 : 1)), b = kind === 'doric' ? 0.035 : 0.05, k = kind === 'leaf' ? r * 2.3 : r, q = h * b, cap = o.cap || c;
    const block = (p, w, t, y0, d = w) => (o.half ? this.lump(p, w, t, d / 2, x, y0, z) : this.box(p, w, t, d, x, y0, z));
    block(c, r * 2.6, q, y);
    if (!this.lite) this.lathe(c, [[r * 1.26, 0], [r * 1.04, q * 0.9]], n, x, y + q, z, half);
    this.lathe(c, r < 0.13 || this.lite ? [[r, q], [r * 0.86, h - k]] : [[r, q], [r * 0.98, h * 0.4], [r * 0.84, h - k]], n, x, y, z, { flat: !this.lite, ...half });
    if (kind === 'leaf') { this.lathe(cap, this.lite ? [[r * 0.86, 0], [r * 1.35, k * 0.85]] : [[r * 0.86, 0], [r * 1.0, k * 0.4], [r * 1.35, k * 0.85]], n, x, y + h - k, z, { flat: !this.lite, ...half }); block(cap, r * 2.7, k * 0.15, y + h - k * 0.15); } else if (kind === 'ionic') { if (!this.lite) for (const s of [-1, 1]) this.limb(cap, [x + s * r * 0.92, y + h - k * 0.55, z - (o.half ? 0 : r * 0.9)], [x + s * r * 0.92, y + h - k * 0.55, z + r * 0.95], r * 0.38, r * 0.38, 7); block(cap, r * 2.5, k * 0.5, y + h - k * 0.5, r * 2); } else { this.lathe(cap, [[r * 0.84, 0], [r * 1.2, k * 0.5]], n, x, y + h - k, z, half); block(cap, r * 2.5, k * 0.5, y + h - k * 0.5); }
    return this;
  }
  /** A row of balusters with rails and posts, l long along x on y, h high; every: posts this far apart. */
  balustrade(c, l, h, x, y, z, ry = 0, every = 1.2) {
    return this.at(x, y, z, ry, (a) => {
      const L = l / 2, rail = (y0, y1, d) => a.pane(c, l, y1 - y0, 0, y0, d).face(c, [L, y0, -d], [-L, y0, -d], [-L, y1, -d], [L, y1, -d]).face(c, [-L, y1, d], [L, y1, d], [L, y1, -d], [-L, y1, -d]);
      rail(0, h * 0.16, 0.05); rail(h * 0.84, h, 0.055);
      const m = every > l * 2 ? 0 : Math.max(1, Math.round(l / every)); if (m) for (let i = 0; i <= m; i++) a.prism(c, rect(0.13, 0.13, -L + l * i / m, 0), 0, h * 1.04, { top: c });
      if (a.lite) { a.pane(c, l, h * 0.5, 0, h * 0.2, 0); return; }
      const n = Math.round(l / 0.16); for (let i = 0; i < n; i++) { const u = -l / 2 + l * (i + 0.5) / n; a.prism(c, [[u - 0.04, 0.025], [u + 0.04, 0.025], [u, -0.045]], h * 0.16, h * 0.68); }
    });
  }
  /** A pediment on y: w wide, h high, its field set back, d deep; facing z. */
  pediment(c, w, h, d, x, y, z, field = c, t = 0.12) {
    return this.at(x, y, z, 0, (a) => {
      const X = w / 2, ang = Math.atan2(h, X), l = Math.hypot(h, X);
      a.face(field, [-X, 0, -t], [X, 0, -t], [0, h, -t]); a.face(c, [X, 0, -d], [-X, 0, -d], [0, h, -d]);
      a.box(c, w + t, t * 0.8, d + t, 0, -t * 0.8, -d / 2 + t / 2);
      for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(l + t, t, d + t); a.add(c, g, s * X / 2, h / 2 + t * 0.4, -d / 2 + t / 2, 0, 0, -s * ang); }
    });
  }
  /** Steps down toward z from height h: n of them, w wide, `run` in all; cheek: walls beside them. */
  steps(c, w, h, run, n, x, z, cheek = 0, y = 0) {
    const m = this.lite ? Math.min(3, n) : n;
    for (let i = 0; i < m; i++) this.box(c, w, h * (m - i) / (m + 1), run / m + 0.003, x, y, z + run * (i + 0.5) / m);
    if (cheek) for (const s of [-1, 1]) this.box(c, cheek, h, run * 0.8, x + s * (w + cheek) / 2, y, z + run * 0.4);
    return this;
  }
  /** Strips over a turned body, n of them round it, w wide, standing out: a dome's ribs. */
  ribs(c, pts, n, w, out, x, y, z, a0 = 0) {
    for (let j = 0; j < n; j++) this.at(x, y, z, a0 + j * TAU / n, (a) => { for (let k = 0; k + 1 < pts.length; k++) { const [r, h] = pts[k], [R, H] = pts[k + 1], q = w / 2 * Math.min(1, r / pts[0][0] + 0.25), Q = w / 2 * Math.min(1, R / pts[0][0] + 0.25);
      a.face(c, [-q, h, r + out], [q, h, r + out], [Q, H, R + out], [-Q, H, R + out]); if (!a.lite) a.face(c, [q, h, r + out], [q, h, r - 0.02], [Q, H, R - 0.02], [Q, H, R + out]).face(c, [-q, h, r - 0.02], [-q, h, r + out], [-Q, H, R + out], [-Q, H, R - 0.02]); } });
    return this;
  }
  /** A flag flying to +x of the turn ry from the top of its staff, h high on y. kind: 'us', 'ca', 'sf', or a colour. */
  flag(kind, h, x, y, z, ry = 0.5, k = 1) {
    this.limb('steel', [x, y, z], [x, y + h, z], 0.022 * k, 0.012 * k, 5); if (!this.lite) this.ball('gold', 0.035 * k, x, y + h, z, 1, 1, 1, 6);
    const W = 0.62 * k, H = 0.4 * k, n = this.lite ? 1 : 4, wave = (u) => Math.sin(u * 5) * 0.05 * k * u;
    return this.at(x, y + h - H - 0.03 * k, z, ry, (a) => {
      const part = (k, u0, u1, v0, v1, o = 0) => { const c = smooth(k), m = Math.max(1, Math.round(n * (u1 - u0))); for (let i = 0; i < m; i++) { const p = u0 + (u1 - u0) * i / m, q = u0 + (u1 - u0) * (i + 1) / m; for (const s of [1, -1]) { const A = [p * W, v0 * H, wave(p) + s * (0.004 + o)], B = [q * W, v0 * H, wave(q) + s * (0.004 + o)], C = [q * W, v1 * H, wave(q) + s * (0.004 + o)], D = [p * W, v1 * H, wave(p) + s * (0.004 + o)]; if (s > 0) a.face(c, A, B, C, D); else a.face(c, B, A, D, C); } } };
      if (kind === 'us') { for (let i = 0; i < 7; i++) part(i % 2 ? 0xe8e4da : 0xa8323a, 0, 1, i / 7, (i + 1) / 7); part(0x2f3c6e, 0, 0.42, 0.43, 1, 0.012); } else if (kind === 'ca') { part(0xe8e4da, 0, 1, 0.16, 1); part(0xa8323a, 0, 1, 0, 0.16); part(0x7a5a3c, 0.34, 0.68, 0.36, 0.64, 0.012); part(0xa8323a, 0.08, 0.18, 0.74, 0.9, 0.012); } else if (kind === 'sf') { part(0xe8e4da, 0, 1, 0, 1); part(0xc9a03c, 0, 1, 0, 0.1, 0.012); part(0xc9a03c, 0, 1, 0.9, 1, 0.012); part(0xb07a28, 0.36, 0.64, 0.3, 0.72, 0.012); } else part(kind, 0, 1, 0, 1);
    });
  }
  /** Whatever stands on the wall that runs from p to q, left to right as it is looked at: fn(a, length). */
  run(p, q, fn) { return this.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(p[1] - q[1], q[0] - p[0]), (a) => fn(a, Math.hypot(q[0] - p[0], q[1] - p[1]))); }
  /** A sign that stands out from a wall at x, y its foot, h high: its letters one under another on both sides, a rounded head. w: how far it stands out. */
  blade(word, c, ink, h, w, x, y, z = 0.08, o = {}) {
    const n = word.length, t = 0.16, k = h * 0.94 / n; c = smooth(c);
    this.box(c, t, h, w, x, y, z + w / 2); if (o.edge !== undefined) for (const s of [0, 1]) this.box(o.edge, t * 1.5, 0.05, w * 1.06, x, y + s * h - 0.02, z + w / 2);
    if (o.cap !== undefined) this.ball(o.cap, w * 0.42, x, y + h, z + w / 2, 0.5, 0.8, 1, 8);
    for (const s of [-1, 1]) this.at(x, y, z + w / 2, s * Math.PI / 2, (a) => { for (let i = 0; i < n; i++) if (word[i] !== ' ') a.text(ink, word[i], k * 0.74, 0, h * 0.97 - (i + 1) * k + k * 0.13, t / 2 + 0.012, 0, 0.2); });
    return this;
  }
  /** A theatre's canopy: w wide, d deep, h high, its foot at y, lit underneath, a white board for the bill, bulbs along its edge. */
  marquee(c, w, d, h, x, y, o = {}) {
    c = smooth(c); if (o.trim !== undefined) o = { ...o, trim: smooth(o.trim) };
    this.box(c, w, h, d, x, y, d / 2); this.face('lit', [x - w / 2 + 0.05, y - 0.012, 0.02], [x + w / 2 - 0.05, y - 0.012, 0.02], [x + w / 2 - 0.05, y - 0.012, d - 0.05], [x - w / 2 + 0.05, y - 0.012, d - 0.05]);
    const E = (a, l) => { if (o.board !== undefined) a.pane(o.board, l - 0.14, h * 0.62, 0, y + h * 0.17); a.lump(o.trim ?? c, l, 0.05, 0.04, 0, y).lump(o.trim ?? c, l, 0.05, 0.04, 0, y + h - 0.05); if (o.word) a.text(o.ink ?? 0x202020, o.word, h * 0.42, 0, y + h * 0.28, 0.03, 0, 0.18); };
    this.at(x, 0, d, 0, (a) => E(a, w)); for (const s of [-1, 1]) this.at(x + s * w / 2, 0, d / 2, s * Math.PI / 2, (a) => { if (o.board !== undefined) a.pane(o.board, d - 0.14, h * 0.62, 0, y + h * 0.17); a.lump(o.trim ?? c, d, 0.05, 0.04, 0, y).lump(o.trim ?? c, d, 0.05, 0.04, 0, y + h - 0.05); });
    return this;
  }
  /** Letters h high from y up, their middle at x, on the wall (z out); t: their thickness (0: painted on). back: open letters, seen from behind as well (the wrong way round, as they are). */
  text(c, s, h, x, y, z = 0.02, t = 0, bold = 0.17, back = false) {
    const k = h / 6, W = [...s].map((ch) => (ch === ' ' ? 2.6 : ch === 'I' || ch === '1' || ch === "'" || ch === '.' ? 2.4 : ch === 'M' || ch === 'W' ? 5.4 : 5.4)), all = W.reduce((a, b) => a + b, 0) - 1.4, b = h * bold / 2;
    let u = -all / 2; c = smooth(c);
    [...s].forEach((ch, i) => {
      const o = ch === 'I' || ch === '1' || ch === "'" || ch === '.' ? -1.5 : 0;
      for (const l of strokes(ch)) for (let j = 0; j + 1 < l.length; j++) {
        const ax = x + (u + o + l[j][0]) * k, ay = y + l[j][1] * k, bx = x + (u + o + l[j + 1][0]) * k, by = y + l[j + 1][1] * k, d = Math.hypot(bx - ax, by - ay) || 1, ex = (bx - ax) / d * b, ey = (by - ay) / d * b, q = b * 0.55 / b;
        const P = [[ax - ex * q + ey, ay - ey * q - ex], [bx + ex * q + ey, by + ey * q - ex], [bx + ex * q - ey, by + ey * q + ex], [ax - ex * q - ey, ay - ey * q + ex]];
        this.face(c, ...P.map(([p, r]) => [p, r, z + t]));
        if (back) this.face(c, ...P.map(([p, r]) => [p, r, z]).reverse());
        if (t && !this.lite) for (let e = 0; e < 4; e++) { const [p, r] = P[e], [P1, R1] = P[(e + 1) % 4]; this.face(c, [p, r, z], [P1, R1, z], [P1, R1, z + t], [p, r, z + t]); }
      }
      u += W[i];
    });
    return this;
  }
  /** Letters round a circle on a wall, their feet r from its middle (x, y): over it, or (low) under it. */
  ring(c, s, h, r, x, y, z = 0.02, low = false, bold = 0.17) {
    const w = h * 0.92, q = Object.create(this), n = s.length; let C = 1, S = 0, X = 0, Y = 0;
    q.face = (k, ...P) => { this.face(k, ...P.map(([a, b, e]) => [X + a * C - b * S, Y + a * S + b * C, e])); return q; };
    for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * w / (r + (low ? -h / 2 : h / 2)), g = low ? t : -t, R = low ? -r : r; C = Math.cos(g); S = Math.sin(g); X = x - S * R; Y = y + C * R; if (s[i] !== ' ') q.text(c, s[i], h, 0, 0, z, 0, bold); }
    return this;
  }
  /** A clock's face, r across from its middle, on a wall. */
  clock(r, x, y, z = 0.03, rim = 0xc9c3b4, hand = 0x1d2022, face = 'dial', hour = 10.2) {
    const n = this.lite ? 10 : 20, R = (k, o, i0 = n) => Array.from({ length: i0 }, (_, i) => { const t = TAU * i / i0; return [x + Math.sin(-t) * r * k, y + Math.cos(t) * r * k, z + o]; });
    this.face(rim, ...R(1.12, 0)).face(face, ...R(1, 0.015));
    if (!this.lite) for (let i = 0; i < 12; i++) { const t = TAU * i / 12, s = Math.sin(t), q = Math.cos(t), w = r * (i % 3 ? 0.035 : 0.06); this.face(hand, ...[[0.74, -1], [0.74, 1], [0.92, 1], [0.92, -1]].map(([k, e]) => [x + s * r * k - q * w * -e, y + q * r * k + s * w * -e, z + 0.028])); }
    for (const [t, l, w] of [[hour / 12 * TAU, 0.5, 0.06], [(hour % 1) * TAU, 0.8, 0.045]]) { const s = Math.sin(t), q = Math.cos(t); this.face(hand, [x - q * r * w - s * r * 0.12, y + s * r * w - q * r * 0.12, z + 0.04], [x + q * r * w - s * r * 0.12, y - s * r * w - q * r * 0.12, z + 0.04], [x + q * r * w * 0.6 + s * r * l, y - s * r * w * 0.6 + q * r * l, z + 0.04], [x - q * r * w * 0.6 + s * r * l, y + s * r * w * 0.6 + q * r * l, z + 0.04]); }
    return this;
  }
  /** A canvas awning on a wall, w wide, h high, standing out by d; stripes of a second colour. */
  awning(c, w, h, d, x, y, c2 = null) {
    c = smooth(c); if (c2 !== null) c2 = smooth(c2);
    const n = c2 !== null && !this.lite ? Math.max(3, Math.round(w / 0.16)) : 1;
    for (let i = 0; i < n; i++) { const a = x - w / 2 + w * i / n, b = a + w / n, q = i % 2 ? c2 : c; this.face(q, [a, y, d], [b, y, d], [b, y + h, 0.01], [a, y + h, 0.01]).face(q, [a, y - 0.07, d], [b, y - 0.07, d], [b, y, d], [a, y, d]).face(q, [b, y - 0.002, d], [a, y - 0.002, d], [a, y + h - 0.002, 0.01], [b, y + h - 0.002, 0.01]); }
    return this.face(c, [x - w / 2, y, 0.01], [x - w / 2, y, d], [x - w / 2, y + h, 0.01]).face(c, [x + w / 2, y, d], [x + w / 2, y, 0.01], [x + w / 2, y + h, 0.01]);
  }
  /** An iron fire escape on a wall: n landings, `every` apart, the first at y; w wide. */
  fireEscape(c, n, every, w, x, y) {
    if (this.lite) return this;
    for (let i = 0; i < n; i++) { const Y = y + i * every; this.box(c, w, 0.02, 0.2, x, Y, 0.1); for (const q of [0.09, 0.17]) this.pane(c, w, 0.014, x, Y + q, 0.2); for (let j = 0; j <= 5; j++) this.pane(c, 0.012, 0.17, x - w / 2 + w * j / 5, Y, 0.2);
      if (i + 1 < n) { const s = i % 2 ? 1 : -1; this.limb(c, [x - s * w * 0.35, Y, 0.12], [x + s * w * 0.35, Y + every, 0.12], 0.012, 0.012, 4).limb(c, [x - s * w * 0.35, Y, 0.18], [x + s * w * 0.35, Y + every, 0.18], 0.012, 0.012, 4); } }
    return this;
  }
  tris() { return this.I.length / 3; }
  /** The geometry of all of it. */
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.U), 2));
    g.setIndex(this.P.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.I), 1) : new THREE.BufferAttribute(new Uint16Array(this.I), 1));
    g.userData.template = true; // (kept from run to run, as a loaded model is: assetCache.js)
    return g;
  }
}

/** A landmark's model from what draws it: draw(a) with a.lite for the light version (phones, and far off). { group, lod } */
export function sfModel(draw, lite) {
  const make = (l) => { const a = new Paint(l); draw(a); return a.geometry(); }, g = new THREE.Group(), m = new THREE.Mesh(make(lite), sfStone());
  m.castShadow = m.receiveShadow = true; g.add(m); g.userData.procedural = true;
  return { group: g, geometry: m.geometry, lod: lite ? null : make(true) };
}

/** Where a point (x, z) of a lot turned by r about (X, Z) lies on the map. */
export const spot = (X, Z, r, x, z) => ({ x: X + x * Math.cos(r) + z * Math.sin(r), z: Z - x * Math.sin(r) + z * Math.cos(r) });
