// The Museum Campus as it is (Chicago): the Field Museum, the Shedd Aquarium and the Adler Planetarium in cut stone, the
// gardens and walks between them, Burnham Harbor's docks, the memorials by Soldier Field, and Northerly Island with its concert
// lawn and prairie. Ground, trees, docks and sheds from the survey (assets/levels/chicago_museumcampus.json, made by
// tools/build_museum_campus.py from OpenStreetMap), the buildings from photographs. Units: .2 u a metre. +X east, -Z north.
//
// Everything that stands goes down: a building (place), a thing that tips over (prop), or small and trodden flat (Trodden).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mats as parkMats, Trodden, slab, geo, hash } from './grantPark.js';

// ---- one mesh a building: its colours, and its glass, are cells of one small palette ----
const CELLS = 32, _cells = new Map();
let _stone = null, _tint = null, _gloss = null;
export function stone() {
  if (_stone) return _stone;
  const tex = (srgb) => { const t = new THREE.DataTexture(new Uint8Array(CELLS * CELLS * 4).fill(255), CELLS, CELLS); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true; t.needsUpdate = true; return t; };
  _tint = tex(true); _gloss = tex(false);
  _stone = new THREE.MeshStandardMaterial({ name: 'campus stone', color: 0xffffff, roughness: 1, metalness: 1, map: _tint, roughnessMap: _gloss, metalnessMap: _gloss });
  _stone.userData.shared = true;
  return _stone;
}
/** The palette cell of a colour (or 'glass'), as [u, v]. */
function cell(color) {
  let i = _cells.get(color);
  if (i === undefined) {
    stone(); _cells.set(color, i = _cells.size); const h = color === 'glass' ? 0x5f8496 : color;
    _tint.image.data.set([h >> 16 & 255, h >> 8 & 255, h & 255, 255], i * 4); _gloss.image.data.set(color === 'glass' ? [0, 46, 90, 255] : [0, 209, 5, 255], i * 4); _tint.needsUpdate = _gloss.needsUpdate = true;
  }
  return [(i % CELLS + 0.5) / CELLS, (Math.floor(i / CELLS) + 0.5) / CELLS];
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** Of a list of parts, what of their boxes' sides is buried in another box is cut out: nobody sees it from the street, and with a wall torn
 *  open a plinth's top lay over the museum's floors like a sheet. */
export function unbury(list) {
  const all = [];
  for (const g of list) {
    if (g.type !== 'BoxGeometry') continue;
    g.computeBoundingBox(); const { min, max } = g.boundingBox, P = g.attributes.position, lo = min.toArray(), hi = max.toArray();
    let square = true;
    for (let i = 0; i < P.count && square; i++) for (let k = 0; k < 3; k++) { const v = P.getComponent(i, k); if (Math.abs(v - lo[k]) > 1e-4 && Math.abs(v - hi[k]) > 1e-4) square = false; }
    if (square) all.push({ g, lo, hi });
  }
  const E = 0.004, IN = 0.008, wide = all.filter((o) => (o.hi[0] - o.lo[0]) * (o.hi[2] - o.lo[2]) > 0.3 || o.hi[1] - o.lo[1] > 0.5);
  for (const o of all) {
    const pos = [], nor = [], idx = [];
    let cut = false;
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const u = (k + 1) % 3, v = (k + 2) % 3, at = s > 0 ? o.hi[k] : o.lo[k], out = at + s * E;
      let left = [[o.lo[u], o.hi[u], o.lo[v], o.hi[v]]];
      for (const q of wide) {
        if (q === o || !left.length || q.lo[k] > out || q.hi[k] < out) continue;
        const a0 = q.lo[u] + IN, a1 = q.hi[u] - IN, b0 = q.lo[v] + IN, b1 = q.hi[v] - IN, next = [];
        for (const r of left) {
          const c0 = Math.max(a0, r[0]), c1 = Math.min(a1, r[1]), d0 = Math.max(b0, r[2]), d1 = Math.min(b1, r[3]);
          // (a piece worth it: not a nick out of a wall for every pier on it)
          if (c1 <= c0 || d1 <= d0 || ((c1 - c0) * (d1 - d0) < 0.6 && (c0 > r[0] || c1 < r[1] || d0 > r[2] || d1 < r[3]))) { next.push(r); continue; }
          cut = true;
          if (c0 > r[0]) next.push([r[0], c0, r[2], r[3]]); if (c1 < r[1]) next.push([c1, r[1], r[2], r[3]]);
          if (d0 > r[2]) next.push([c0, c1, r[2], d0]); if (d1 < r[3]) next.push([c0, c1, d1, r[3]]);
        }
        left = next;
      }
      for (const [a, b, c, d] of left) {
        const n = pos.length / 3;
        for (const [x, y] of s > 0 ? [[a, c], [b, c], [b, d], [a, d]] : [[a, c], [a, d], [b, d], [b, c]]) { const p = [0, 0, 0], m = [0, 0, 0]; p[k] = at; p[u] = x; p[v] = y; m[k] = s; pos.push(...p); nor.push(...m); }
        idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
    }
    if (!cut) continue;
    const U = o.g.attributes.uv, uv = new Float32Array(pos.length / 3 * 2);
    for (let i = 0; i < uv.length; i += 2) { uv[i] = U.getX(0); uv[i + 1] = U.getY(0); }
    o.g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.g.setIndex(idx);
  }
  return list.filter((g) => g.index === null || g.index.count > 0);
}
export class Paint {
  constructor() { this.list = []; }
  add(color, g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)));
    const [u, v] = cell(color), a = new Float32Array(g.attributes.position.count * 2);
    for (let i = 0; i < a.length; i += 2) { a[i] = u; a[i + 1] = v; }
    g.setAttribute('uv', new THREE.BufferAttribute(a, 2));
    this.list.push(g); return this;
  }
  box(c, w, h, d, x = 0, y = 0, z = 0, ry = 0) { return this.add(c, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, ry); }
  cyl(c, rt, rb, h, n, x = 0, y = 0, z = 0, open = false) { return this.add(c, new THREE.CylinderGeometry(rt, rb, h, n, 1, open), x, y + h / 2, z); }
  ball(c, r, x, y, z, sx = 1, sy = 1, sz = 1, n = 8) { return this.add(c, new THREE.SphereGeometry(r, n, Math.max(4, n >> 1)), x, y, z, 0, 0, 0, sx, sy, sz); }
  /** A round limb from a to b. */
  limb(c, a, b, r0, r1 = r0, n = 6) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, n, 1, n < 6); // (a rail or a wire: nobody sees its ends)
    g.applyQuaternion(_q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l)));
    return this.add(c, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  /** What another one holds, turned about the origin first. */
  take(o, ry) { for (const g of o.list) { g.rotateY(ry); this.list.push(g); } return this; }
  build() {
    const g = new THREE.Group();
    if (!this.list.length) return g;
    const q = new THREE.Mesh(mergeGeometries(unbury(this.list), false), stone()); q.castShadow = q.receiveShadow = true; g.add(q);
    for (const o of this.list) o.dispose();
    return g;
  }
}
/** Quads (or triangles), each one's corners going round anticlockwise as seen from outside. */
export function quads(list) {
  const pos = [], nor = [], uv = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const q of list) {
    const v = pos.length / 3;
    a.set(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]); b.set(q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]); a.cross(b);
    if (a.lengthSq() < 1e-14 && q.length > 3) { a.set(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]); b.cross(a); a.copy(b); } // (its first corner is no corner)
    a.normalize();
    q.forEach((p, i) => { pos.push(...p); nor.push(a.x, a.y, a.z); uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0); });
    idx.push(v, v + 1, v + 2); if (q.length > 3) idx.push(v, v + 2, v + 3);
  }
  return geo(pos, nor, uv, idx);
}
/** A gabled roof, w across, d along z, h to its ridge (it stands on y 0). */
export const gable = (w, h, d) => { const x = w / 2, z = d / 2; return quads([[[-x, 0, z], [x, 0, z], [0, h, z]], [[x, 0, -z], [-x, 0, -z], [0, h, -z]], [[x, 0, z], [x, 0, -z], [0, h, -z], [0, h, z]], [[-x, 0, -z], [-x, 0, z], [0, h, z], [0, h, -z]]]); };
/** A length of a ring from angle a0 to a1 (x = cos, z = sin), r0..r1, its top at h0 inside and h1 outside. */
function sector(r0, r1, a0, a1, y, h0, h1, n) {
  const l = [], at = (r, i, up) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * r, up, Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) {
    l.push(r0 > 0.01 ? [at(r0, i + 1, h0), at(r1, i + 1, h1), at(r1, i, h1), at(r0, i, h0)] : [[0, h0, 0], at(r1, i + 1, h1), at(r1, i, h1)]);
    l.push([at(r1, i, h1), at(r1, i + 1, h1), at(r1, i + 1, y), at(r1, i, y)]);
    if (r0 > 0.01) l.push([at(r0, i + 1, h0), at(r0, i, h0), at(r0, i, y), at(r0, i + 1, y)]);
  }
  l.push([at(r0, 0, h0), at(r1, 0, h1), at(r1, 0, y), at(r0, 0, y)], [at(r1, n, h1), at(r0, n, h0), at(r0, n, y), at(r1, n, y)]);
  return quads(l);
}

const MARBLE = 0xd3cfc2, SHADE = 0xb5b0a2, DARK = 0x23272a, ROOF = 0x7f8a80, BRONZE = 0x4b4133, GRANITE = 0x8f7d6e;

/** A column on its base, with its capital. */
function column(a, c, x, z, y, h, r) {
  a.box(c, r * 2.7, h * 0.03, r * 2.7, x, y, z);
  a.cyl(c, r * 0.84, r, h * 0.9, 10, x, y + h * 0.03, z, true);
  a.box(c, r * 2.5, h * 0.07, r * 2.2, x, y + h * 0.93, z);
}
/** Steps down toward +z from height h at z: n treads, w wide, `run` long in all, between two cheek walls. */
function stair(a, c, w, h, run, n, x, z) {
  for (let i = 0; i < n; i++) a.box(c, w, h * (n - i) / (n + 1), run / n, x, 0, z + run * (i + 0.5) / n);
  for (const s of [-1, 1]) { a.box(c, 0.5, h, run * 0.62, x + s * (w / 2 + 0.25), 0, z + run * 0.31); a.box(c, 0.6, h * 0.5, run * 0.4, x + s * (w / 2 + 0.25), 0, z + run * 0.8); }
}
/** A run of wall facing +z before the turn: windows between flat piers, `f` floors of them ([foot, height], shares of h). */
function windows(a, w, y, h, x, z, ry, bays, f, pier = MARBLE) {
  const cs = Math.cos(ry), sn = Math.sin(ry), put = (u, o) => [x + u * cs + o * sn, z - u * sn + o * cs];
  for (let i = 0; i <= bays; i++) { const [px, pz] = put(-w / 2 + w * i / bays, 0.03); a.box(pier, w / bays * 0.26, h, 0.14, px, y, pz, ry); }
  for (let i = 0; i < bays; i++) for (const [y0, k] of f) {
    const [px, pz] = put(-w / 2 + w * (i + 0.5) / bays, 0.02);
    a.add(DARK, new THREE.PlaneGeometry(w / bays * 0.46, h * k), px, y + h * (y0 + k / 2), pz, ry);
  }
}
/** A temple front facing +z, its middle at x, its columns' line at z: n columns, entablature and pediment. */
function temple(a, w, y, h, n, x, z, deep, o = {}) {
  const c = o.color || MARBLE, r = o.r || h * 0.062, span = w - r * 3;
  a.box(SHADE, w - 0.3, h, 0.2, x, y, z - deep);
  for (let i = 0; i < n; i++) column(a, c, x - span / 2 + span * i / (n - 1), z, y, h, r);
  for (let i = 0; i < n - 1; i++) {
    const u = x - span / 2 + span * (i + 0.5) / (n - 1);
    a.add(DARK, new THREE.PlaneGeometry(span / (n - 1) * 0.5, h * 0.62), u, y + h * 0.33, z - deep + 0.115);
    if (o.banners) a.add(o.banners[i % o.banners.length], new THREE.BoxGeometry(span / (n - 1) * 0.36, h * 0.66, 0.03), u, y + h * 0.56, z - r * 0.4);
  }
  a.box(c, w + 0.1, h * 0.17, deep + r * 2.4, x, y + h, z - deep / 2); a.box(c, w + 0.5, h * 0.045, deep + r * 2.4 + 0.4, x, y + h * 1.17, z - deep / 2);
  a.add(SHADE, gable(w + 0.3, w * 0.13, deep + r * 2.4 + 0.1), x, y + h * 1.215, z - deep / 2);
  for (const s of [-1, 1]) a.add(c, new THREE.BoxGeometry(w * 0.53, 0.14, deep + r * 2.4 + 0.5), x + s * (w * 0.25 + 0.05), y + h * 1.235 + w * 0.066, z - deep / 2, 0, 0, -s * Math.atan(0.26)); // (the raking cornice, and the roof behind it)
}

/** Its middle at the origin, its great stair to the north (-z). */
function fieldMuseum() {
  const a = new Paint(), B = 0.75;
  a.box(SHADE, 44.4, B, 20.4); a.box(MARBLE, 44.8, 0.09, 20.8, 0, B);
  // the long three-storey body, its end pavilions standing out, and the great hall across the middle, higher
  a.box(MARBLE, 42, 4.1, 17.6, 0, B); a.box(MARBLE, 42.5, 0.22, 18.1, 0, B + 3.05); a.box(MARBLE, 42.6, 0.24, 18.2, 0, B + 4.1);
  for (const s of [-1, 1]) {
    a.box(MARBLE, 5, 4.35, 19.6, s * 19, B); a.box(MARBLE, 5.4, 0.26, 20, s * 19, B + 4.35); a.add(ROOF, gable(5.2, 0.7, 19.8), s * 19, B + 4.61, 0);
    a.box(ROOF, 9.5, 0.28, 13.5, s * 11.2, B + 4.34); a.add(0x9fb0ae, gable(4.6, 0.6, 12.4), s * 11.2, B + 4.62, 0); // (the light courts' long skylights)
    for (const f of [-1, 1]) {
      windows(a, 9.4, B + 0.25, 2.7, s * 11.6, f * 8.82, f > 0 ? 0 : Math.PI, 9, [[0.06, 0.36], [0.54, 0.38]]);
      windows(a, 9.4, B + 3.3, 0.72, s * 11.6, f * 8.82, f > 0 ? 0 : Math.PI, 9, [[0.15, 0.7]]);
      windows(a, 4, B + 0.25, 3.6, s * 19, f * 9.82, f > 0 ? 0 : Math.PI, 3, [[0.05, 0.34], [0.48, 0.4]]);
    }
    windows(a, 17, B + 0.25, 3.6, s * 21.52, 0, s * Math.PI / 2, 13, [[0.05, 0.34], [0.48, 0.4]]);
    // the caryatid porch at each end
    a.box(MARBLE, 1.5, 0.5, 5, s * 22.2, 0.4); a.box(MARBLE, 1.6, 0.3, 5.2, s * 22.2, 3.0);
    for (let i = 0; i < 4; i++) { const z = -1.95 + i * 1.3; a.cyl(MARBLE, 0.15, 0.24, 1.5, 7, s * 22.6, 0.9, z); a.ball(MARBLE, 0.15, s * 22.6, 2.5, z, 1, 1.2, 1, 6); a.box(MARBLE, 0.34, 0.3, 0.34, s * 22.6, 2.7, z); }
  }
  a.box(MARBLE, 13.6, 5.3, 19.4, 0, B); a.box(MARBLE, 14, 0.24, 19.8, 0, B + 5.3); a.add(ROOF, gable(12.6, 1.35, 19), 0, B + 5.54, 0);
  a.box(0xa9b7b4, 1.6, 0.3, 14, 0, B + 6.75);
  for (const f of [-1, 1]) {
    const q = new Paint();
    temple(q, 10.2, B + 0.05, 4.1, 6, 0, 11.4, 1.7, { r: 0.33, banners: f < 0 ? [0x8a2b2b, 0x1f2d3a] : [0x1f3a34, 0x7a5a1e] });
    q.box(SHADE, 11.6, B, 3.2, 0, 0, 10.9); stair(q, MARBLE, f < 0 ? 10.4 : 7, B, f < 0 ? 2.6 : 1.7, 7, 0, 12.5);
    for (const s of [-1, 1]) { q.box(MARBLE, 1.5, 4.7, 1.9, s * 6.0, B, 10.2); q.box(MARBLE, 1.8, 0.24, 2.2, s * 6.0, B + 4.7, 10.2); q.box(MARBLE, 0.7, 0.8, 0.7, s * 6.3, 0, 14.4); q.ball(0xb9b08f, 0.26, s * 6.3, 1.0, 14.4, 1, 1, 1, 6); }
    a.take(q, f < 0 ? Math.PI : 0);
  }
  return a.build();
}

/** The Shedd of 1930: a Doric front to the west (-x), a cross of low marble wings, and the eight-sided hall with its tiled roof. */
function shedd() {
  const a = new Paint(), W = 0xd8d5cb;
  a.box(SHADE, 15.4, 0.5, 19, 0.2);
  a.box(W, 11.6, 3.0, 11, 0.4, 0.5); a.box(W, 9.2, 3.0, 17.8, -0.6, 0.5); a.box(W, 11.9, 0.2, 11.3, 0.4, 3.5); a.box(W, 9.6, 0.2, 18.2, -0.6, 3.5); a.box(ROOF, 8.6, 0.1, 17, -0.6, 3.68);
  // (blank marble, scored in courses, a few tall windows: the tanks want no daylight)
  for (const f of [-1, 1]) {
    windows(a, 8.6, 0.6, 2.7, -0.6, f * 8.92, f > 0 ? 0 : Math.PI, 5, [[0.2, 0.5]], W);
    for (const s of [-1, 1]) windows(a, 3, 0.6, 2.7, s > 0 ? 4.02 : -5.22, f * 7.2, s * Math.PI / 2, 2, [[0.2, 0.5]], W);
  }
  for (const y of [1.2, 1.9, 2.6]) a.box(SHADE, 9.24, 0.025, 17.84, -0.6, y);
  const oct = (c, r0, r1, y, h, open = false) => a.add(c, new THREE.CylinderGeometry(r1, r0, h, 8, 1, open), 0.4, y + h / 2, 0, Math.PI / 8);
  oct(W, 5.1, 5.1, 3.6, 1.5, true); oct(W, 5.4, 5.4, 5.0, 0.18);
  for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4, k = Math.cos(Math.PI / 8) * 5.1 + 0.02; for (const u of [-1.1, 0, 1.1]) a.add(DARK, new THREE.PlaneGeometry(0.6, 0.75), 0.4 + Math.sin(t) * k + Math.cos(t) * u, 4.35, Math.cos(t) * k - Math.sin(t) * u, t); }
  oct(0x6f8f83, 5.2, 0.7, 5.18, 1.7); oct(W, 0.7, 0.62, 6.8, 0.5); oct(0x6f8f83, 0.75, 0.05, 7.3, 0.55); a.cyl(BRONZE, 0.02, 0.03, 0.7, 5, 0.4, 7.8, 0);
  const q = new Paint();
  temple(q, 6.6, 0.55, 2.75, 6, 0, 9.4, 1.6, { r: 0.24, color: W, banners: [0x1f6f8f, 0xd08a2a, 0x2f8f7a] });
  q.box(W, 6.8, 3.0, 3.6, 0, 0.5, 6.6); q.box(SHADE, 7.4, 0.55, 3, 0, 0, 8.8); stair(q, W, 6.8, 0.55, 1.7, 6, 0, 10.1);
  return a.take(q, -Math.PI / 2).build();
}
/** The Oceanarium of 1991: a quarter-moon toward the lake, its wall one long window. */
function oceanarium() {
  const a = new Paint(), A = -1.5, B = 1.24, W = 0xd8d5cb;
  a.add(W, sector(0, 12.9, A, B, 0, 2.3, 2.3, 26)); a.add(ROOF, sector(0, 12.5, A, B, 2.3, 2.42, 2.36, 26));
  a.add('glass', sector(12.9, 13.1, A + 0.12, B - 0.1, 0.45, 2.0, 2.0, 26)); a.add(W, sector(12.8, 13.35, A, B, 2.0, 2.5, 2.5, 26)); a.add(W, sector(12.9, 13.4, A, B, 0, 0.45, 0.45, 26));
  for (let i = 0; i <= 26; i++) { const t = A + 0.12 + (B - A - 0.22) * i / 26; a.box(0xe0ddd2, 0.12, 1.6, 0.09, Math.cos(t) * 13.12, 0.42, Math.sin(t) * 13.12, -t); }
  a.add('glass', gable(2.4, 0.7, 6), 6.4, 2.4, 0.5);
  for (const [x, z] of [[4, -6], [8.5, -5], [5, 6.5], [9.4, 4]]) a.box(0x9a9a94, 1.1, 0.35, 0.8, x, 2.4, z);
  return a.build();
}
/** The Adler of 1930: three twelve-sided drums of rainbow granite and the dome. Its door and steps to the west (-x). */
function adler() {
  const a = new Paint(), G2 = 0x9c8877, // (each open where the next stands on it, over, and where it stands on another, under: nothing lies across its rooms)
    dodeca = (c, r, y, h, over = 0, under = 0) => {
      a.add(c, new THREE.CylinderGeometry(r, r, h, 12, 1, true), 0, y + h / 2, 0, Math.PI / 12);
      const cap = (inner, up) => { const l = []; for (let i = 0; i < 12; i++) { const p = (k, q) => { const t = (i + k) * Math.PI / 6 + Math.PI / 12; return [Math.sin(t) * q, y + up * h, Math.cos(t) * q]; }; l.push(up ? [p(0, inner), p(0, r), p(1, r), p(1, inner)] : [p(0, inner), p(1, inner), p(1, r), p(0, r)]); } a.add(c, quads(l)); };
      cap(Math.max(0.001, over - 0.02), 1); if (under && under < r) cap(under - 0.02, 0);
    };
  dodeca(0x6e6157, 5.1, 0, 0.35, 4.6); dodeca(GRANITE, 4.6, 0.35, 1.45, 4.6); dodeca(G2, 4.75, 1.8, 0.14, 4.0, 4.6); dodeca(GRANITE, 4.0, 1.94, 0.75, 4.0); dodeca(G2, 4.1, 2.69, 0.1, 3.45, 4.0); dodeca(GRANITE, 3.45, 2.79, 0.55, 3.3); dodeca(0x6b6d68, 3.3, 3.34, 0.12, 3.08);
  for (let i = 0; i < 12; i++) {
    const t = i * Math.PI / 6 + Math.PI / 12; // a pier at each corner, a bronze sign of the zodiac on it
    a.box(G2, 0.5, 1.6, 0.5, Math.sin(t) * 4.52, 0.35, Math.cos(t) * 4.52, t); a.box(BRONZE, 0.28, 0.4, 0.04, Math.sin(t) * 4.79, 1.2, Math.cos(t) * 4.79, t);
  }
  a.add(0x8f938c, new THREE.SphereGeometry(3.12, 28, 9, 0, Math.PI * 2, 0, Math.PI / 2), 0, 3.44, 0, 0, 0, 0, 1, 0.86, 1);
  for (let i = 1; i < 6; i++) { const t = i * 0.26; a.add(0x767a74, new THREE.TorusGeometry(3.13 * Math.cos(t), 0.025, 4, 28), 0, 3.44 + 3.13 * Math.sin(t) * 0.86, 0, 0, Math.PI / 2); }
  for (let i = 0; i < 14; i++) a.add(0x767a74, new THREE.TorusGeometry(3.13, 0.02, 4, 9, Math.PI / 2), 0, 3.44, 0, i * Math.PI / 7, 0, 0, 1, 0.86, 1);
  a.cyl(BRONZE, 0.12, 0.16, 0.25, 6, 0, 6.1);
  const q = new Paint();
  q.box(GRANITE, 2.7, 2.1, 0.9, 0, 0, 4.7); q.box(DARK, 1.3, 1.1, 0.1, 0, 0.62, 5.13); q.box(BRONZE, 1.5, 0.12, 0.14, 0, 1.74, 5.14); stair(q, G2, 2.6, 0.62, 1.9, 7, 0, 5.15);
  for (const s of [-1, 1]) q.box(0xc79a2c, 0.5, 1.1, 0.03, s * 1.02, 0.75, 5.16);
  return a.take(q, -Math.PI / 2).build();
}
/** The glass half-ring wrapped round it on the lake side (1999). */
function adlerWing() {
  const a = new Paint(), A = -Math.PI / 2, B = Math.PI / 2, BAR = 0xc3c8ca;
  a.add(0x8b8f90, sector(5.9, 10.3, A, B, 0, 0.35, 0.35, 24)); a.add('glass', sector(6.0, 10.1, A + 0.03, B - 0.03, 0.35, 2.5, 1.0, 24));
  for (let i = 0; i <= 24; i++) {
    const t = A + 0.03 + (B - A - 0.06) * i / 24, c = Math.cos(t), s = Math.sin(t);
    a.limb(BAR, [c * 6, 2.53, s * 6], [c * 10.13, 1.03, s * 10.13], 0.045, 0.045, 4); a.limb(BAR, [c * 10.13, 0.3, s * 10.13], [c * 10.13, 1.03, s * 10.13], 0.045, 0.045, 4);
  }
  for (const r of [6.0, 8.0]) a.add(BAR, sector(r, r + 0.12, A, B, 2.4 - (r - 6) * 0.366, 2.58 - (r - 6) * 0.366, 2.54 - (r - 6) * 0.366, 24));
  return a.build();
}

/** A bronze figure h high standing at y, facing +z; pose: 'sit', 'arm' (one raised), 'run'. */
function figure(a, h, x, y, z, pose = '', c = BRONZE) {
  const k = h / 1.8, sit = pose === 'sit', P = (u, v, w) => [x + u * k, y + v * k, z + w * k];
  if (sit) { a.box(c, 0.6 * k, 0.5 * k, 0.6 * k, x, y, z - 0.1 * k); for (const s of [-0.13, 0.13]) { a.limb(c, P(s, 0.55, 0), P(s, 0.5, 0.45), 0.1 * k); a.limb(c, P(s, 0.5, 0.45), P(s, 0, 0.45), 0.08 * k); } }
  else for (const s of [-1, 1]) a.limb(c, P(s * 0.12, 0.9, 0), P(s * 0.14, 0, pose === 'run' ? s * 0.4 : s * 0.06), 0.11 * k, 0.08 * k);
  const b = sit ? 0.5 : 0.85;
  a.limb(c, P(0, b, 0), P(0, b + 0.62, pose === 'run' ? 0.12 : 0), 0.19 * k, 0.23 * k, 7); a.ball(c, 0.13 * k, ...P(0, b + 0.82, pose === 'run' ? 0.16 : 0), 1, 1.2, 1, 7);
  a.limb(c, P(-0.24, b + 0.58, 0), P(-0.32, b + 0.08, 0.18), 0.07 * k); a.limb(c, P(0.24, b + 0.58, 0), pose === 'arm' ? P(0.42, b + 1.15, 0.2) : P(0.32, b + 0.08, 0.2), 0.07 * k);
}
/** A horse facing +z with its rider, on y. */
function rider(a, x, y, z, k) {
  const c = BRONZE, P = (u, v, w) => [x + u * k, y + v * k, z + w * k];
  a.limb(c, P(0, 1.25, -0.75), P(0, 1.32, 0.65), 0.34 * k, 0.32 * k, 8); a.limb(c, P(0, 1.4, 0.55), P(0, 2.1, 1.05), 0.24 * k, 0.15 * k); a.limb(c, P(0, 2.12, 0.98), P(0, 1.85, 1.5), 0.15 * k, 0.08 * k);
  for (const [u, w, lift] of [[-0.18, 0.6, 0.5], [0.18, 0.6, 0], [-0.18, -0.7, 0], [0.18, -0.7, 0]]) a.limb(c, P(u, 1.15, w), P(u, lift, w + (lift ? 0.35 : 0)), 0.12 * k, 0.07 * k, 5);
  a.limb(c, P(0, 1.35, -0.95), P(0, 0.6, -1.25), 0.1 * k, 0.05 * k, 5);
  a.limb(c, P(0, 1.55, 0), P(0, 2.35, 0), 0.18 * k, 0.22 * k, 7); a.ball(c, 0.14 * k, ...P(0, 2.6, 0), 1, 1.15, 1, 7); a.limb(c, P(0.2, 2.25, 0), P(0.5, 2.9, 0.2), 0.07 * k); a.limb(c, P(0.5, 2.9, 0.2), P(0.42, 3.7, 0), 0.025 * k, 0.015 * k, 4);
  for (const s of [-1, 1]) a.limb(c, P(s * 0.28, 1.6, 0.05), P(s * 0.4, 0.95, 0.2), 0.1 * k, 0.07 * k, 5);
}

/** A clump of grass at x, z: n blades h high leaning out over r. */
function blades(x, z, r, h, n) {
  const l = [];
  for (let i = 0; i < n; i++) {
    const t = i / n * 6.283 + hash(x + i, z) * 1.4, c = Math.cos(t), s = Math.sin(t), w = 0.02 + r * 0.09, k = h * (0.7 + hash(z, x + i) * 0.5), a = [x + c * r * 0.2 - s * w, 0.03, z + s * r * 0.2 + c * w], b = [x + c * r * 0.2 + s * w, 0.03, z + s * r * 0.2 - c * w], p = [x + c * r, k, z + s * r];
    l.push([a, b, p], [b, a, p]);
  }
  const g = quads(l), N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * 0.35, 0.93, N.getZ(i) * 0.35); // (lit as the lawn is)
  return g;
}
/** Blossoms over such a clump. */
function blossoms(x, z, r, h, n) {
  const l = [];
  for (let i = 0; i < n; i++) { const t = i * 2.4 + hash(x, z + i) * 2, d = r * (0.2 + 0.75 * hash(z + i, x)), u = x + Math.cos(t) * d, v = z + Math.sin(t) * d, y = h * (0.8 + hash(x + i, z + i) * 0.4), q = 0.032 + r * 0.12; l.push([[u - q, y, v], [u, y + q * 0.5, v + q], [u + q, y, v], [u, y + q * 0.5, v - q]]); }
  return quads(l);
}

/** What puts up a building (it falls), and a small thing that tips over; proto: a thing's parts, for prop. */
export function makers({ K, scene, buildings, grid, names }, one = null) { // (one: phones draw them all as a single OneMesh; each still falls by itself)
  const place = (id, x, z, w, d, h, paint, hp, o = {}) => {
    const mesh = paint.isGroup ? paint : paint.build(), b = new K.Building(x, z, w, d, h, { skipWindows: true });
    b._skipBodyIM = true; b.maxHp = b.hp = hp; b.landmarkId = o.landmark || id; if (names.has(b.landmarkId)) b.landmarkName = names.get(b.landmarkId); else if (o.name) b.landmarkName = o.name;
    b.pendingGLB = id + ' (procedural)'; b.debrisTint = o.tint || 0xc4beb0; if (o.soft) b.crushOnContact = true; if (o.rooms) b.furnished = o.rooms;
    b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); buildings.push(b); grid.add(b);
    const m0 = o.at || [x, z];
    if (one && !paint.isGroup) { one.add(b, mesh.children[0].geometry, m0[0], m0[1], o.ry || 0); return b; }
    mesh.position.set(m0[0], 0, m0[1]); mesh.rotation.y = o.ry || 0; mesh.name = id; mesh.userData.procedural = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); scene.add(mesh); b.customMesh = mesh;
    return b;
  };
  const proto = (a) => a.build().children.map((q) => { q.geometry.userData.noTwin = true; return [q.geometry, q.material]; });
  const prop = (pr, x, z, ry = 0, s = 1, y = 0) => {
    const g = new THREE.Group();
    for (const [geometry, mat] of pr) { const q = new THREE.Mesh(geometry, mat); q.receiveShadow = true; g.add(q); }
    g.position.set(x, y, z); g.rotation.y = ry; if (s.isVector3) g.scale.copy(s); else g.scale.setScalar(s);
    g.userData.instance = true; g.userData.instanceTile = Infinity; scene.add(g);
  };
  return { place, prop, proto };
}

/** Builds it all. c: what chicago.js hands buildGrantPark, with J this survey. */
export function buildMuseumCampus(c) {
  const { K, scene, world, J, M, lite, high, winter, ring, buildings, grid, addBatch, polygonGeom, makeParkTree, pointInPoly, TREE, names } = c;
  const P = parkMats(), G = J.ground, T = J.things, Y = 0.045, trod = new Trodden(); stone();
  const few = lite && !!ring; // a title match on a phone, half a mile off: the museums and trees, not each memorial, flag and seat
  const at = (n) => (few ? null : T[n]), area = (r) => { let s = 0; r.forEach(([x, z], i) => { const [u, v] = r[(i + 1) % r.length]; s += x * v - u * z; }); return Math.abs(s / 2); };
  const mid = (r) => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
  const flat = (list, y, mat) => { for (const p of list) addBatch(polygonGeom(p[0], y, 1, p.slice(1)), mat); };
  /** A turned lot's box: how wide and deep it is along the map's axes. */
  const turned = (l, w, r) => { const k = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)); return [l * k + w * s, l * s + w * k]; };
  const { place, prop, proto } = makers(c, c.whole), minor = makers(c, c.whole || c.minor).place;
  const scatter = (list, step, f) => {
    for (const p of list) {
      const xs = p[0].map((q) => q[0]), zs = p[0].map((q) => q[1]), x1 = Math.max(...xs), z1 = Math.max(...zs);
      for (let x = Math.floor(Math.min(...xs) / step) * step; x < x1; x += step) for (let z = Math.floor(Math.min(...zs) / step) * step; z < z1; z += step) {
        const u = x + hash(x, z) * step, v = z + hash(z, x) * step;
        if (pointInPoly(u, v, p[0]) && !p.slice(1).some((h) => pointInPoly(u, v, h))) f(u, v);
      }
    }
  };

  // ---- ground ----
  // Under a museum or its steps: nothing grows
  const under = (x, z) => (x > 38.4 && x < 84.4 && z > 205.4 && z < 227.4) || (x > 54 && x < 69 && z > 200.6 && z < 231.4) || (x > 98.6 && x < 119.6 && z > 175.6 && z < 195.8 && (x > 103 || Math.abs(z - 185.7) < 4.6))
    || (x > 119 && Math.hypot(x - 119.9, z - 186) < 13.9) || Math.hypot(x - 231.2, z - 213.15) < (x > 231 ? 10.8 : 5.4) || (x > 223.6 && x < 231 && Math.abs(z - 213.15) < 2);
  flat(J.park, 0.031, M.grass); flat(G.path, Y, P.path); flat(G.plaza, Y, P.plaza); flat(G.bed, Y, P.bed); flat(G.meadow, Y, P.meadow);
  flat(G.pond, Y + 0.01, winter ? M.path : P.pool);
  // (what each stands on, seen once a wall is down: no lawn under a museum)
  for (const R of [[[40.5, 207], [40.5, 226], [82.3, 226], [82.3, 207]], [[106, 176.6], [106, 194.8], [118.2, 194.8], [118.2, 176.6]], Array.from({ length: 24 }, (_, i) => [231.2 + Math.cos(i * 0.2618) * 4.6, 213.15 + Math.sin(i * 0.2618) * 4.6]), [[119.9, 186], ...Array.from({ length: 20 }, (_, i) => { const t = -1.5 + 2.74 * i / 19; return [119.9 + Math.cos(t) * 12.7, 186 + Math.sin(t) * 12.7]; })]]) addBatch(polygonGeom(R, Y + 0.003), M.concrete);
  // Beds: a small one is a clipped hedge, a large one flowers and shrubs; the prairie stands in tufts
  const flowers = winter ? [P.straw, P.leafA] : [P.leafA, P.leafB, P.leafA, P.rose, P.salvia, P.white, P.blush], big = [];
  for (const p of G.bed) {
    const A = area(p[0]), [x, z] = mid(p[0]); if (under(x, z)) continue;
    if (A < 3.2 && p.length === 1 && pointInPoly(x, z, p[0])) trod.add(P.hedge, slab(p, 0.02, 0.15 + hash(x, z) * 0.06, polygonGeom), x, z, Math.sqrt(A) * 0.5); else big.push(p);
  }
  scatter(big, lite ? 1.4 : ring ? 0.95 : 0.62, (x, z) => {
    if (under(x, z)) return;
    const h = hash(x * 3, z), k = flowers[Math.floor(hash(Math.floor(x / 2.4), Math.floor(z / 2.4)) * flowers.length)], r = 0.17 + h * 0.13, t = 0.11 + h * 0.13, leaf = k === P.leafB || k === P.straw ? k : P.leafA;
    trod.add(leaf, blades(x, z, r, t, lite ? 4 : 6), x, z, r);
    if (k !== leaf && !lite) trod.add(k, blossoms(x, z, r, t, 5), x, z, r);
  });
  scatter(G.meadow, lite ? 5 : high && !ring ? 1.35 : 2.2, (x, z) => {
    const h = hash(x, z * 2), r = 0.2 + h * 0.2, t = 0.2 + h * 0.26;
    trod.add(h < 0.6 || winter ? P.straw : P.leafB, blades(x, z, r, t, lite ? 3 : 6), x, z, r);
    if (h > 0.8 && !winter && !lite) trod.add(h > 0.9 ? P.salvia : P.white, blossoms(x, z, r, t, 4), x, z, r);
  });
  // The trees, where each stands
  // (a title match has its crowd to draw: fewer of them then)
  const most = winter ? (lite ? 90 : 170) : lite ? 260 : ring ? 300 : high ? 1100 : 700, share = Math.min(1, most / J.trees.length);
  let trees = 0;
  for (const [x, z] of J.trees) if (!under(x, z) && (share >= 1 || hash(x * 1.7, z * 2.3) <= share)) { scene.add(makeParkTree(x, z, (0.52 + hash(z, x * 3) * 0.34) * TREE, winter && hash(x, z) < 0.3)); trees++; }

  // ---- Burnham Harbor: floating docks and their fingers, a length at a time ----
  const plank = (l, w) => {
    for (let i = 0; i + 1 < l.length; i++) {
      const [ax, az] = l[i], [bx, bz] = l[i + 1], n = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(n / 1.8)), r = Math.atan2(-(bz - az), bx - ax);
      for (let k = 0; k < m; k++) {
        const x = ax + (bx - ax) * (k + 0.5) / m, z = az + (bz - az) * (k + 0.5) / m, px = x + Math.sin(r) * (w / 2 + 0.04), pz = z + Math.cos(r) * (w / 2 + 0.04);
        trod.add(M.cornice, new THREE.BoxGeometry(n / m - 0.03, 0.1, w).rotateY(r).translate(x, 0.29, z), x, z, n / m / 2);
        if (w > 0.4 && !lite) trod.add(M.wall, new THREE.CylinderGeometry(0.05, 0.05, 0.75, 5).translate(px, 0.35, pz), px, pz, 0.1);
      }
    }
  };
  for (const l of J.docks) plank(l, 0.5);
  for (const l of J.fingers) plank(l, 0.2);

  // ---- the museums ----
  place('field_museum', 61.4, 216.4, 45.5, 20.5, 6.4, fieldMuseum(), 480);
  place('shedd_aquarium', 111, 185.7, 13, 18, 5.4, shedd(), 380, { name: 'Shedd Aquarium' });
  place('shedd_oceanarium', 126.2, 186, 13.4, 25, 2.4, oceanarium(), 200, { name: 'Shedd Oceanarium', at: [119.9, 186] });
  place('adler_planetarium', 231.2, 213.15, 9.4, 9.4, 5.6, adler(), 300, { tint: 0x8a7a6c });
  place('adler_sky_pavilion', 237.4, 213.15, 8, 20.6, 2.3, adlerWing(), 110, { name: 'Adler Sky Pavilion', at: [231.2, 213.15], tint: 0x8a9298 });

  // ---- statues and memorials ----
  const plinth = (w, h, col = MARBLE) => { const a = new Paint(); a.box(col, w * 1.35, h * 0.14, w * 1.35); a.box(col, w, h * 0.72, w, 0, h * 0.14); a.box(col, w * 1.15, h * 0.14, w * 1.15, 0, h * 0.86); return a; };
  let one = null; // (phones: the lesser statues are one cast, one draw)
  const statue = (n, h, pose, w, base, ry, col) => { if (!at(n)) return; if (lite) { if (!one) { const a = plinth(0.6, 0.5, GRANITE); figure(a, 0.85, 0, 0.5, 0, 'arm'); one = proto(a); } prop(one, at(n)[0], at(n)[1], ry, h / 0.85); return; } const a = plinth(w, base, col); figure(a, h, 0, base, 0, pose); prop(proto(a), at(n)[0], at(n)[1], ry); };
  if (at('Tadeusz Kosciuszko Monument')) { const a = plinth(0.9, 1.5, 0xd6d3ca); a.box(0xd6d3ca, 1.0, 0.3, 1.5, 0, 1.3); rider(a, 0, 1.6, 0, 0.52); place('kosciuszko_monument', 136.5, 214.9, 1.6, 1.6, 3.4, a, 40, { ry: -Math.PI / 2, soft: true, name: 'Kosciuszko Monument' }); }
  statue('Karel Havlicek Monument', 0.85, 'arm', 0.6, 0.9, -Math.PI / 2); statue('Nicolaus Copernicus Monument', 1.0, 'sit', 0.8, 0.7, -Math.PI / 2, 0x4a4644);
  statue('American Doughboy', 0.7, 'run', 0.5, 0.4, Math.PI, GRANITE); statue('George Halas', 0.75, '', 0.5, 0.3, 0, GRANITE); statue('Walter Payton', 0.75, 'run', 0.6, 0.3, 0, GRANITE);
  if (at('Italo Balbo Monument')) { const a = plinth(0.55, 0.9, 0xcfc6b2); a.cyl(0xb7a98c, 0.13, 0.16, 1.5, 9, 0, 0.9); a.box(0xcfc6b2, 0.4, 0.12, 0.4, 0, 2.4); prop(proto(a), at('Italo Balbo Monument')[0], at('Italo Balbo Monument')[1]); } // (a Roman column, a gift from Ostia in 1933)
  if (at('Big Beaver Totem Pole')) {
    const a = new Paint(), col = [0x8b3a2c, 0x2f6f62, 0x26292b, 0xb8a27a];
    for (let i = 0; i < 8; i++) { a.cyl(col[i % 4], 0.13, 0.15, 0.38, 8, 0, i * 0.38); a.box(col[(i + 1) % 4], 0.2, 0.09, 0.1, 0, i * 0.38 + 0.2, 0.13); a.box(col[(i + 2) % 4], 0.07, 0.05, 0.16, 0, i * 0.38 + 0.11, 0.15); }
    a.box(col[0], 0.9, 0.12, 0.08, 0, 2.6, 0.05); prop(proto(a), at('Big Beaver Totem Pole')[0], at('Big Beaver Totem Pole')[1], Math.PI);
  }
  if (at('Brachiosaurus Replica')) { // the great skeleton on the north-west terrace: thirteen metres to the top of its head
    const a = new Paint(), b = 0x8f8468;
    a.box(0x6d6a62, 2.6, 0.1, 1.3); a.ball(b, 0.42, 0, 1.25, 0, 1.6, 1, 0.8);
    const neck = [[0.55, 1.45, 0], [0.95, 1.95, 0], [1.2, 2.45, 0], [1.4, 2.72, 0]], tail = [[-0.55, 1.2, 0], [-1.1, 0.95, 0], [-1.7, 0.75, 0.1], [-2.2, 0.7, 0.2]];
    for (let i = 0; i < 3; i++) { a.limb(b, neck[i], neck[i + 1], 0.17 - i * 0.04, 0.13 - i * 0.04); a.limb(b, tail[i], tail[i + 1], 0.16 - i * 0.05, 0.11 - i * 0.05); }
    a.limb(b, neck[3], [1.75, 2.66, 0], 0.09, 0.05);
    for (const [x, z, h] of [[0.45, 0.24, 1.25], [0.5, -0.24, 1.25], [-0.42, 0.22, 1.05], [-0.36, -0.22, 1.05]]) a.limb(b, [x, h, z], [x, 0.1, z], 0.13, 0.09);
    for (let i = 0; i < 5; i++) a.add(0xb3a888, new THREE.TorusGeometry(0.4 - Math.abs(i - 2) * 0.05, 0.022, 4, 10), -0.4 + i * 0.2, 1.25, 0, Math.PI / 2);
    prop(proto(a), at('Brachiosaurus Replica')[0], at('Brachiosaurus Replica')[1], 0.5);
  }
  if (at('Olmec Head')) { const a = new Paint(); a.box(0x8d8a82, 0.7, 0.12, 0.7); a.ball(0x5d5a54, 0.3, 0, 0.42, 0, 1, 1.1, 0.95, 9); a.box(0x55524c, 0.62, 0.12, 0.6, 0, 0.5, 0); a.box(0x524f49, 0.14, 0.14, 0.1, 0, 0.34, 0.28); prop(proto(a), at('Olmec Head')[0], at('Olmec Head')[1], Math.PI); }
  if (at('Man with Fish')) { // Stephan Balkenhol's, five metres of painted bronze, in its pool before the Shedd
    const a = new Paint(); a.cyl(0x55585a, 0.42, 0.46, 0.16, 12); figure(a, 0.95, 0, 0.16, 0, '', 0xb9a184); a.limb(0xd9dcd8, [0, 0.68, 0], [0, 1.0, 0.02], 0.13, 0.15, 8); a.limb(0x2a2d33, [0, 0.62, 0], [0, 0.18, 0], 0.13, 0.13, 7);
    a.limb(0x6f8f9b, [-0.34, 0.62, 0.2], [0.34, 0.86, 0.2], 0.11, 0.06, 7); prop(proto(a), at('Man with Fish')[0], at('Man with Fish')[1], -Math.PI / 2);
  }
  // Man Enters the Cosmos (Henry Moore's bowstring sundial), and America's Courtyard: a galaxy of rough granite blocks
  if (at('Man Enters The Cosmos')) {
    const a = new Paint(), g = 0x6b5a34; a.cyl(0x8a857b, 0.7, 0.75, 0.12, 14);
    a.add(g, new THREE.TorusGeometry(0.62, 0.05, 6, 18, Math.PI), 0, 0.78, 0, 0.6, -0.7); a.add(g, new THREE.TorusGeometry(0.62, 0.05, 6, 18, Math.PI), 0, 0.76, 0, 0.6 + Math.PI / 2, 0.8); a.limb(g, [-0.45, 0.2, -0.3], [0.45, 1.3, 0.3], 0.015, 0.015, 4);
    prop(proto(a), at('Man Enters The Cosmos')[0], at('Man Enters The Cosmos')[1]);
  }
  if (at("America's Courtyard")) {
    const [x, z] = at("America's Courtyard");
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) { const t = k * Math.PI / 2 + i * 0.19, r = 0.7 + i * 0.19, h = 0.14 + hash(k, i) * 0.16, u = x + Math.cos(t) * r, v = z + Math.sin(t) * r; trod.add(i % 3 ? M.concrete : M.terracotta, new THREE.BoxGeometry(0.17, h, 0.13).rotateY(-t).translate(u, 0.04 + h / 2, v), u, v, 0.12); }
  }
  // The Gold Star Families memorial: a curved wall of black granite by its pool; the police memorial is another, by its court
  for (const [n, r] of [['Gold Star Families Memorial', 3.4], ['Chicago Police Memorial', 2.6]]) {
    if (!at(n)) continue;
    const a = new Paint(); a.add(0x2a2c2f, sector(r, r + 0.22, -0.62, 0.62, 0.05, 0.62, 0.62, 12)); a.add(0x8f8b82, sector(r - 0.35, r, -0.66, 0.66, 0.02, 0.2, 0.2, 12)); for (const s of [-0.7, 0.7]) a.cyl(0x9a9484, 0.13, 0.15, 0.9, 7, Math.cos(s) * (r + 0.1), 0, Math.sin(s) * (r + 0.1));
    place(n.toLowerCase().replace(/ /g, '_'), at(n)[0] + 1.2, at(n)[1], 1, r * 1.2, 0.65, a, 30, { soft: true, name: n, at: [at(n)[0] + 1.2 - r, at(n)[1]], tint: 0x3a3c40 });
  }
  // The children's garden's globes, and flags before the museums and the stadium
  { const a = new Paint(); a.cyl(0x8f8b82, 0.42, 0.46, 0.08, 12); a.ball(0x3f6f92, 0.36, 0, 0.44, 0, 1, 1, 1, 12); for (const [t, y] of [[0.4, 0.5], [2.3, 0.4], [4.1, 0.55]]) a.ball(0x5f8a4c, 0.17, Math.cos(t) * 0.24, y, Math.sin(t) * 0.24, 1, 1, 1, 6);
    const globe = proto(a); for (const n of ["Culture Earth and Earth's Moon", 'Geography Earth']) if (at(n)) prop(globe, at(n)[0], at(n)[1], 0, 1.3); }
  const flag = (c1, c2, c3) => { const a = new Paint(); a.cyl(0xb9bcbc, 0.018, 0.035, 3.4, 6); a.ball(0xc9a23a, 0.05, 0, 3.43, 0, 1, 1, 1, 6); for (const [k, y] of [[c1, 3.18], [c2, 3.0], [c3, 2.82]]) a.add(k, new THREE.BoxGeometry(0.85, 0.18, 0.02), 0.44, y, 0); return proto(a); };
  const us = flag(0xa8323a, 0xe0ddd4, 0xa8323a), chi = flag(0x7fb4d4, 0xe6e4de, 0x7fb4d4), team = flag(0x23456b, 0xc2562a, 0x23456b);
  [[54, 199.4, us], [68.8, 199.4, chi], [99.2, 181.2, chi], [99.2, 190.4, us], [224.6, 209.6, us], [224.6, 216.8, chi], [57, 262, us], [60, 262, chi], [63, 262, team], [73, 262, team], [76, 262, chi], [79, 262, us]].slice(few ? 12 : 0).forEach(([x, z, f]) => prop(f, x, z, -0.5 + hash(x, z) * 0.3));

  // ---- the concert pavilion on Northerly Island ----
  { // the stage: a black house open to the south-east, under a white roof on trusses, a screen each side
    const a = new Paint(), w = 12.4, RY = 0.762;
    a.box(0x2a2c30, w, 0.5, 7); a.box(0x1b1d20, w, 4.2, 0.3, 0, 0.5, -3.3);
    for (const s of [-1, 1]) {
      a.box(0x1f2124, 0.3, 4.2, 5.6, s * (w / 2 - 0.2), 0.5, -0.6); a.box(0x24272b, 1.1, 5.4, 1.1, s * (w / 2 + 0.7), 0, 2.9); a.box(0x24508a, 2.5, 1.5, 0.12, s * (w / 2 + 2.1), 2.4, 2.9); a.box(0x111214, 0.6, 2.4, 0.5, s * (w / 2 - 1.2), 2.3, 3.3);
      for (const o of [1.0, 3.3]) a.cyl(0x777b7e, 0.06, 0.06, 2.4, 5, s * (w / 2 + o), 0, 2.9);
    }
for (let i = 0; i < 12; i++) { const t = (i - 5.5) * 0.145; a.add(0xd9dad6, new THREE.BoxGeometry(1.26, 0.16, 8.4), Math.sin(t) * 8.4, 4.9 + (Math.cos(t) - Math.cos(0.8)) * 6.2, 0.2, 0, 0, -t * 0.8); } a.box(0x9aa0a4, w + 1.2, 0.22, 0.22, 0, 4.6, 3.6);
    for (let i = 0; i < 9; i++) a.box([0xd24a3a, 0x3a7ad2, 0xe0b040][i % 3], 0.22, 0.16, 0.22, -5 + i * 1.25, 4.36, 3.5);
    place('northerly_pavilion', 199.5, 287, 13.4, 13.4, 5.6, a, 170, { ry: RY, name: 'Huntington Bank Pavilion', tint: 0x4a4e55 });
    const ox = 199.5 - Math.sin(RY) * 1.5, oz = 287 - Math.cos(RY) * 1.5, blocks = [];
    for (let r = 7; r < 15; r += 0.62) for (let t = -0.62; t <= 0.62; t += 1.15 / r) if (Math.abs(Math.abs(t) - 0.24) > 0.045) blocks.push([ox + Math.sin(RY + t) * r, oz + Math.cos(RY + t) * r, RY + t]); // (aisles left open)
    const X = 0.48, A0 = 0.05, A1 = 0.17, F = 0.12, R = -0.02;
    for (const [x, z, A] of lite ? blocks.filter((_, i) => i % 2) : blocks) {
      const g = quads([[[-X, A0, F], [X, A0, F], [X, A1, F], [-X, A1, F]], [[X, A0, R], [-X, A0, R], [-X, A1, R], [X, A1, R]], [[-X, A1, F], [X, A1, F], [X, A1, R], [-X, A1, R]]]);
      trod.add(M.bridgeGrey, g.rotateY(A).translate(x, 0, z), x, z, 0.45);
    }
  }

  // ---- what else is built: boathouses, clubs, the beach house, stands, tents and huts ----
  const hutA = new Paint(); hutA.box(0xb8b1a2, 0.94, 0.8, 0.9); hutA.box(DARK, 0.5, 0.3, 0.92, 0.1, 0.32); hutA.box(0x4c6f62, 1.08, 0.14, 1.06, 0, 0.8);
  const canA = new Paint(); for (const x of [-0.44, 0.44]) for (const z of [-0.4, 0.4]) canA.cyl(0x8f9496, 0.03, 0.03, 0.9, 4, x, 0, z); canA.box(0x8b3f33, 1, 0.1, 1, 0, 0.9);
  const hut = proto(hutA), canopy = proto(canA);
  const ST = { // walls, roof, height to the eaves
    'Burnham Park Yacht Club': [0xd8d6ce, 0x3d5d7a, 1.5], 'Northerly Island Visitor Center': [0xcfcabd, 0x6f757a, 1.4], 'Maintenance Building': [0x9b9a90, 0x6b6f70, 1.3], 'Burmham Harbor Master Office': [0xc9b796, 0x4f6d62, 1.5],
    'Judd Goldman Adaptive Sailing Center': [0xd6d3c8, 0x2f5a8a, 1.0], 'Landscape Garage': [0x9a8f80, 0x5f6466, 1.0], 'Museum Campus Cafe': [0xd2c8b2, 0x3f6f5e, 0.9], 'Doane Observatory': [0xc8c2b4, 0x9aa0a0, 1.0],
  };
  for (let [x, z, l, w, r, name, kind] of J.sheds) {
    if (l * w > 100 || (Math.abs(x - 199.5) < 1 && Math.abs(z - 287) < 1)) continue; // (the stadium's own bowl, the stage)
    const wide = turned(l, w, r);
    if (few && kind === 'grandstand') continue;
    if (kind === 'grandstand') {
      const a = new Paint(), n = 6; for (let i = 0; i < n; i++) a.box(i % 2 ? 0x8a9298 : 0x7b838a, l, 0.28 * (i + 1), w / n + 0.01, 0, 0, w / 2 - w * (i + 0.5) / n);
      const cx = 206.5, cz = 294.5; // (the seats look over the lawn in front of the stage)
      minor('northerly_grandstand', x, z, ...wide, 1.7, a, 45, { ry: r + (Math.sin(r) * (cx - x) + Math.cos(r) * (cz - z) < 0 ? Math.PI : 0), soft: true, tint: 0x858c92 }); continue;
    }
    if (few && kind === 'tent') kind = 'roof';
    if (kind === 'tent') {
      const a = new Paint(); a.box(0xd4d2ca, l, 0.12, w, 0, 1.02);
      for (const s of [-1, 0, 1]) a.add(0xdedcd4, quads([0, 1, 2, 3].map((i) => { const X = l / 6, Z = w / 2, q = [[-X, Z], [X, Z], [X, -Z], [-X, -Z]], [u, v] = q[i], [p, o] = q[(i + 1) % 4]; return [[u, 0, v], [p, 0, o], [0, 1.1, 0]]; })), s * l / 3, 1.14, 0);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) a.cyl(0x9aa0a0, 0.04, 0.04, 1.05, 5, -l / 2 + 0.1 + (l - 0.2) * i / 4, 0, s * (w / 2 - 0.1));
      minor('lakefront_tent', x, z, ...wide, 2, a, 30, { ry: r, soft: true, tint: 0xd8d6ce }); continue;
    }
    if (kind === 'roof') { prop(canopy, x, z, r, new THREE.Vector3(l, 1, Math.max(w, 0.5))); continue; }
    const s = ST[name], beach = !name && l > 2.1 && w > 1.9 && x > 213 && z < 260;
    if (lite && !beach) { prop(hut, x, z, r, new THREE.Vector3(l, s ? s[2] : 1, Math.max(w, 0.5))); continue; } // (phones: every shed the one hut)
    if (l * w < 6 && !s && !beach) { prop(hut, x, z, r, new THREE.Vector3(l, 0.85, Math.max(w, 0.5))); continue; }
    const a = new Paint(), [wall, roof, h] = s || (beach ? [0x9a5a45, 0x4d6b60, 0.95] : [0xc0b8a8, 0x6d7274, 1.0]), bays = Math.max(2, Math.round(l / 0.9));
    a.box(wall, l, h, w); a.box(roof, l + 0.35, 0.1, w + 0.35, 0, h);
    if (name === 'Doane Observatory') { a.cyl(0xc8c2b4, 0.85, 0.9, 0.5, 14, 0, h); a.add(0xb9bebe, new THREE.SphereGeometry(0.88, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, h + 0.5, 0); a.box(DARK, 0.2, 0.8, 0.5, 0, h + 0.55, 0.62); }
    else a.add(roof, gable(w + 0.35, Math.min(0.9, w * 0.2), l + 0.35), 0, h + 0.1, 0, Math.PI / 2);
    for (const f of [0, Math.PI]) windows(a, l * 0.94, 0.1, h * 0.82, 0, (f ? -1 : 1) * w / 2, f, bays, [[0.3, 0.52]], wall);
    minor((name || (beach ? 'beach_house' : 'campus_shed')).toLowerCase().replace(/ /g, '_'), x, z, ...wide, h + 0.6, a, 40, { ry: r, soft: true, tint: wall, name: beach ? '12th Street Beach House' : name === 'Burmham Harbor Master Office' ? 'Burnham Harbor Master' : name });
  }

  const trodden = trod.build(scene, world);
  if (world) world.museumCampus = { trees, trodden, docks: J.docks.length };
}
