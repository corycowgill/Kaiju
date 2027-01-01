// What the ground is made of, everywhere in the city, and the ground's own materials set up to be cut open.
//
// No level keeps a list of it: the streets, pavements and lawns are batches merged into one mesh a material. So once a city
// stands, its flat meshes are gone through one time: each triangle that lies on the ground is written into a grid of one
// unit squares, the topmost last, with the kind its material's name tells. Decks that stand above the ground (piers), and
// water, are written as what must not be cut.
//
// The same walk gives every ground mesh a copy of its material that is not drawn where the stencil has been marked
// (groundView.js marks the holes). A copy, because the same paving also lies on piers and the same stone stands in walls,
// and those must not have holes looked through them. It has the same shader: no new program.
import * as THREE from 'three';
import { KIND, isBlocked } from './groundField.js';

const FLAT = 0.14;          // u: what lies lower than this is ground (levels/sunken.js)
const DECK_TOP = 2.2;       // u: a flat top up to here is a deck, a quay, a podium
export const HOLE = 1;      // the stencil's mark

const NAMES = [
  [/ballast|gravel|yard/i, KIND.GRAVEL], [/sand|beach/i, KIND.SAND], [/brick/i, KIND.BRICK], [/asphalt|road|freeway|lane|lots?\b|line|zebra|yellow|white/i, KIND.ASPHALT],
  [/path|plaza|granite|court/i, KIND.PAVING],
  [/grass|lawn|turf|park|green|meadow|planting|strip|ivy/i, KIND.GRASS], [/soil|dirt|earth|(^| )bed( |$)|rock|mulch/i, KIND.SOIL],
  [/pave|sidewalk|plaza|kerb|curb|sett|marble|stone|path|concrete|tile|terrace/i, KIND.PAVING],
];
/** The kind of ground a material is, by its name and its mesh's (own), its shader's own class, or its colour. */
export function kindOf(m, own = '') {
  const cs = m.userData && m.userData.chicagoSurface, name = (m.name || '') + ' ' + own;
  if (/pool|water|fountain|pond/i.test(name)) return KIND.WATER;
  for (const [re, k] of NAMES) if (re.test(name)) return k;
  if (cs && cs.kind <= 2) return [KIND.GRASS, KIND.PAVING, KIND.ASPHALT][cs.kind];
  const c = m.color;
  if (c && c.g > c.r * 1.12 && c.g > c.b * 1.12) return KIND.GRASS;
  return KIND.LOT;
}

const _v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], _box = new THREE.Box3();

export class GroundSurface {
  constructor(bounds, pad = 24) {
    this.x0 = Math.floor(bounds.minX - pad); this.z0 = Math.floor(bounds.minZ - pad);
    this.w = Math.ceil(bounds.maxX + pad) - this.x0; this.d = Math.ceil(bounds.maxZ + pad) - this.z0;
    this.kind = new Uint8Array(this.w * this.d);          // KIND.LOT: the plain the city stands on
    this.top = new Float32Array(this.w * this.d).fill(-1); // (its height: the topmost counts)
    this.room = null;                                     // tenths of a unit to what must not be cut, at most 25.5
    this.isWater = null;
  }
  at(x, z) {
    const i = Math.floor(x) - this.x0, j = Math.floor(z) - this.z0;
    return i < 0 || j < 0 || i >= this.w || j >= this.d ? KIND.DECK : this.kind[j * this.w + i];
  }
  /** u from (x, z) to the nearest thing that must not be cut. */
  clear(x, z) {
    const u = x - 0.5 - this.x0, v = z - 0.5 - this.z0, i = Math.floor(u), j = Math.floor(v);
    if (!this.room || i < 0 || j < 0 || i >= this.w - 1 || j >= this.d - 1) return 0;
    const o = j * this.w + i, R = this.room, a = u - i, b = v - j;
    return ((R[o] * (1 - a) + R[o + 1] * a) * (1 - b) + (R[o + this.w] * (1 - a) + R[o + this.w + 1] * a) * b) * 0.1;
  }
  /** Write one triangle that lies at height y. */
  tri(ax, az, bx, bz, cx, cz, y, kind) {
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - this.x0)), i1 = Math.min(this.w - 1, Math.floor(Math.max(ax, bx, cx) - this.x0));
    const j0 = Math.max(0, Math.floor(Math.min(az, bz, cz) - this.z0)), j1 = Math.min(this.d - 1, Math.floor(Math.max(az, bz, cz) - this.z0));
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (!den) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = this.x0 + i + 0.5, z = this.z0 + j + 0.5, a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den, b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
      if (a < -1e-6 || b < -1e-6 || a + b > 1 + 1e-6) continue;
      const o = j * this.w + i;
      if (y >= this.top[o]) { this.top[o] = y; this.kind[o] = kind; }
    }
  }
  /** Water, holes under the streets, the ring, the edge of the world; then how far everything is from any of them. */
  finish({ isWater = null, hollow = null, arena = null } = {}) {
    const { w, d, kind } = this, big = 255;
    for (let j = 0, o = 0; j < d; j++) for (let i = 0; i < w; i++, o++) {
      const x = this.x0 + i + 0.5, z = this.z0 + j + 0.5;
      if (isWater && isWater(x, z)) kind[o] = kind[o] === KIND.DECK ? KIND.DECK : KIND.WATER;
      else if (hollow && hollow(x, z)) kind[o] = KIND.HOLLOW;
      else if (arena && Math.abs(x - arena.x) < arena.half + 1 && Math.abs(z - arena.z) < arena.half + 1) kind[o] = KIND.DECK;
    }
    // (a chamfer: twice over the grid, straight and slanting steps)
    const R = this.room = new Uint8Array(w * d), at = (i, j) => (i < 0 || j < 0 || i >= w || j >= d ? 0 : R[j * w + i]);
    for (let o = 0; o < R.length; o++) R[o] = isBlocked(kind[o]) ? 0 : big;
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const o = j * w + i; if (R[o]) R[o] = Math.min(R[o], at(i - 1, j) + 10, at(i, j - 1) + 10, at(i - 1, j - 1) + 14, at(i + 1, j - 1) + 14); }
    for (let j = d - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const o = j * w + i; if (R[o]) R[o] = Math.min(R[o], at(i + 1, j) + 10, at(i, j + 1) + 10, at(i + 1, j + 1) + 14, at(i - 1, j + 1) + 14); }
    this.top = null;
    return this;
  }
}

/** A material that is not drawn across a hole (what lies flat on the ground: cracks, dust, prints, scorch). */
export function outsideHoles(m) {
  m.stencilWrite = true; m.stencilRef = HOLE; m.stencilFunc = THREE.NotEqualStencilFunc;
  m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
  return m;
}
/** A copy of a ground material that leaves the marked holes open. (clone() leaves the shader hooks behind.) */
const _cut = new WeakMap();
function cuttable(m) {
  if (m.userData.groundCut) return m;
  let c = _cut.get(m);
  if (!c) {
    c = m.clone();
    c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
    c.name = m.name; c.defines = m.defines ? { ...m.defines } : m.defines;
    outsideHoles(c).userData.groundCut = true;
    _cut.set(m, c);
  }
  return c;
}

/** A merged mesh drawn as an instanced mesh of one, all of it lying flat on the street (paint, the strip along a platform): it is cut
 *  where a hole opens, as the ground is. */
function lowOne(o) {
  const g = o.geometry, e = o.instanceMatrix.array;
  if (!o.visible || o.material.transparent || o.material.stencilWrite || e[0] !== 1 || e[5] !== 1 || e[13] !== 0) return false;
  if (!g.boundingBox) g.computeBoundingBox();
  return g.boundingBox.max.y < 0.5 && g.boundingBox.min.y > -0.1;
}

/** Go through a built city. Returns its GroundSurface. skip: objects that are not the city's. */
export function readGround(scene, world, skip = null) {
  const S = new GroundSurface(world.bounds), report = [], sheets = S.sheets = [];
  for (const o of [...scene.children]) {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || Array.isArray(o.material) || (skip && skip.has(o)) || o.userData.rubblePool || o.userData.vfxPool || o.userData.groundView) continue;
    if (o.isInstancedMesh && o.count === 1 && !o.userData.lodFar && lowOne(o)) { o.material = cuttable(o.material); continue; }
    if (o.isInstancedMesh || o.isSkinnedMesh || o.userData.backdrop || o.userData.outerGround || o.userData.lodFar) continue;
    const m = o.material, g = o.geometry, P = g.attributes.position;
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (!g.boundingBox) g.computeBoundingBox();
    _box.copy(g.boundingBox).applyMatrix4(o.matrix);
    if (_box.min.y > DECK_TOP) continue;
    const named = !!(m.userData && m.userData.chicagoSurface && m.userData.chicagoSurface.kind <= 2), kind = kindOf(m, o.name), ix = g.index, n = ix ? ix.count : P.count;
    const flat = _box.max.y < FLAT && _box.min.y > -0.02, M = o.matrix, over = m.transparent || (!named && m.polygonOffset && m.polygonOffsetFactor < 0) || /line|yellow|white|zebra|paint/i.test(m.name || '');
    let low = 0, high = 0, lies = 0;
    const isLow = flat ? null : new Uint8Array(n / 3);
    for (let t = 0; t < n; t += 3) {
      for (let k = 0; k < 3; k++) _v[k].fromBufferAttribute(P, ix ? ix.getX(t + k) : t + k).applyMatrix4(M);
      const [a, b, c] = _v, y1 = Math.max(a.y, b.y, c.y), y0 = Math.min(a.y, b.y, c.y);
      // (the bed of a river drawn as one sheet under the whole city: a crater is deeper)
      if (y1 < -0.9 && y1 - y0 < 0.01 && Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) > 20000) { low++; lies += 1e6; if (isLow) isLow[t / 3] = 1; continue; }
      if (y1 < FLAT && y0 > -0.02) { low++; lies += Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2; if (isLow) isLow[t / 3] = 1; if (!over) S.tri(a.x, a.z, b.x, b.z, c.x, c.z, y1, kind); }
      else { high++; if (y1 - y0 < 0.05 && y1 <= DECK_TOP && y0 > 0 && (named || kind !== KIND.LOT)) S.tri(a.x, a.z, b.x, b.z, c.x, c.z, y1, KIND.DECK); }
    }
    if (!low) continue;
    report.push([o.name || '', m.name || '', kind, low, high, +_box.min.y.toFixed(3), +_box.max.y.toFixed(3), m.color ? m.color.getHexString() : '', m.map ? 1 : 0, over ? 'over' : '', m.transparent ? 'tr' : '']);
    if (!high) { o.material = cuttable(m); sheets.push({ mesh: o, order: o.renderOrder }); }
    else if (ix && lies > 60 && !o.userData.ownIndex) { // (own index: a mesh whose parts are wiped out of it as they fall, levels/oneMesh.js)
      // (less than that: a few thresholds and plinths, not worth a draw)
      // part of it lies on the ground, part of it stands (a kerb's stone in a quay, paving on a pier): two meshes of one geometry
      const A = ix.array, on = new A.constructor(low * 3), off = new A.constructor(high * 3);
      for (let t = 0, u = 0, v = 0; t < n; t += 3) { const to = isLow[t / 3] ? on : off; for (let k = 0; k < 3; k++) to[isLow[t / 3] ? u++ : v++] = A[t + k]; }
      const part = (arr) => { const q = new THREE.BufferGeometry(); for (const id in g.attributes) q.setAttribute(id, g.attributes[id]); q.setIndex(new THREE.BufferAttribute(arr, 1)); q.computeBoundingBox(); q.computeBoundingSphere(); return q; };
      const lie = new THREE.Mesh(part(on), cuttable(m));
      lie.castShadow = false; lie.receiveShadow = o.receiveShadow; lie.matrixAutoUpdate = false; lie.matrix.copy(o.matrix); lie.renderOrder = o.renderOrder; lie.name = (o.name || m.name || '') + ' (ground)';
      scene.add(lie); sheets.push({ mesh: lie, order: lie.renderOrder });
      o.geometry = part(off);
    }
  }
  const cuts = world.cut, drop = world.drop;
  S.finish({ isWater: world.isWater, arena: world.arena, hollow: cuts || drop ? (x, z) => !!((cuts && cuts(x, z)) || (drop && drop(x, z) > 0.2)) : null });
  S.report = report;
  return S;
}
