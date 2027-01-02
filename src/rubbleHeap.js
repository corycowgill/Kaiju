// Rubble heaps: the mound a fallen building leaves on its lot.
//
// A building that came down used to leave a few scattered pieces (and, the ones that fell in
// bands, some wreck blocks) on a bare lot. Now its lot also gets a heap of its own broken
// floors: a low, lumpy, faceted mound of slabs, chunks and bent beams, the building's stone
// in colour, as wide as its footprint and as high as it was tall allows. The heap rises while
// the building falls into it (the pancaked storeys pile up), so the stack sinks into a pile
// and not into the street.
//
// All of them are one InstancedMesh (one draw), a ring of HEAP_CAP lots, the oldest reused.
// Its geometry is made once; each heap is an instance matrix and colour.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isMobile } from './quality.js';
import { heapMaterial, dustyMaterial } from './rubbleLook.js';
import { uploadSpan } from './carBatch.js';

const HEAP_CAP = isMobile ? 160 : 800;
const HEAP_CELL = 12; // (a wide lot gets several: one mound stretched over a city block was a plain, its slabs the size of houses)
const _rand = (a, b) => a + Math.random() * (b - a);
let _im = null;
let _next = 0, _count = 0;
const _heaps = [];     // per slot: { x, z, sx, sy, sz, ry, t0, dur, grow, gy, tx, tz } (gy: how far the ground under it has gone down; tx, tz: how it tips)
const _growing = [];   // slots still rising

/** The unit mound: radius 0.5, height 1, flat bottom at y = 0. */
function _geometry() {
  // (seeded, so every run's heaps look the same and a test can count on it)
  let seed = 7;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  const parts = [];
  const paint = (g, fn) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {   // (one colour per face: it reads as broken faces)
      const [r, gg, b] = fn();
      for (let k = 0; k < 3; k++) { c[(i + k) * 3] = r; c[(i + k) * 3 + 1] = gg; c[(i + k) * 3 + 2] = b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  };
  const grey = (lo, hi) => () => { const v = rnd(lo, hi); return [v, v * 0.97, v * 0.93]; };
  // The mound: rings of ground raised toward the middle, every point pushed up, down and about, the rim ragged and
  // running out flat into the street (a squashed ball stood on it like a boulder, its sides too steep for rubble)
  const RINGS = isMobile ? 5 : 8, SEGS = isMobile ? 12 : 22, at = [], tri = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SEGS; j++) {
    const q = i / RINGS, rim = 0.5 * (0.84 + 0.16 * Math.sin(j / SEGS * 18.85 + 1.3) * Math.sin(j / SEGS * 43.98)), a = (j + (i % 2) * 0.5 + rnd(-0.28, 0.28)) / SEGS * Math.PI * 2, r = i ? rim * (q + rnd(-0.35, 0.35) / RINGS * (i < RINGS ? 1 : 0.3)) : 0;
    at.push([Math.cos(a) * r, i === RINGS ? 0 : Math.max(0.02, (1 - q * q) ** 1.25 * rnd(0.72, 1.08) + rnd(-0.05, 0.07)), Math.sin(a) * r]);
  }
  for (let j = 0; j < SEGS; j++) at[j] = [0, 0.95, 0];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEGS; j++) {
    const k = (j + 1) % SEGS, A = at[i * SEGS + j], B = at[i * SEGS + k], C = at[(i + 1) * SEGS + j], D = at[(i + 1) * SEGS + k];
    if (i) tri.push(...A, ...B, ...(i % 2 ? D : C)); // (the odd rings stand half a step round)
    if (i % 2) tri.push(...A, ...D, ...C); else tri.push(...B, ...D, ...C);
  }
  const mound = new THREE.BufferGeometry();
  mound.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tri), 3));
  mound.computeVertexNormals();
  parts.push(paint(mound, grey(0.78, 1.08)));
  const surf = (r) => { const q = Math.min(1, r / 0.46); return Math.max(0, 1 - q * q) ** 1.25 * 0.98; };
  // Broken floor slabs and chunks bedded into it
  for (let i = 0; i < 34; i++) {
    const a = rnd(0, Math.PI * 2), r = Math.sqrt(rnd(0, 1)) * 0.49, slab = rnd(0, 1) < 0.5;
    const g = new THREE.BoxGeometry(slab ? rnd(0.08, 0.2) : rnd(0.03, 0.08), slab ? rnd(0.02, 0.05) : rnd(0.04, 0.09), slab ? rnd(0.06, 0.15) : rnd(0.03, 0.08));
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * r, surf(r) * rnd(0.8, 1.0), Math.sin(a) * r),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-0.9, 0.9), rnd(0, Math.PI), rnd(-0.9, 0.9))),
      new THREE.Vector3(1, 1, 1)));
    parts.push(paint(g, grey(slab ? 0.26 : 0.18, slab ? 0.46 : 0.36)));
  }
  // Bent beams and rebar sticking out, rust brown
  for (let i = 0; i < 6; i++) {
    const a = rnd(0, Math.PI * 2), r = rnd(0.05, 0.42), len = rnd(0.14, 0.34);
    const g = new THREE.BoxGeometry(rnd(0.008, 0.016), len, rnd(0.008, 0.016));
    g.translate(0, len / 2, 0);
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * r, surf(r) * 0.7, Math.sin(a) * r),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0.5, 1.25) * (rnd(0, 1) < 0.5 ? -1 : 1), rnd(0, Math.PI), rnd(-0.4, 0.4))),
      new THREE.Vector3(1, 1, 1)));
    parts.push(paint(g, () => { const v = rnd(0.12, 0.2); return [v * 1.25, v * 0.8, v * 0.6]; }));
  }
  parts.forEach((g, i) => { if (!g.attributes.normal) g.computeVertexNormals(); g.setAttribute('aMound', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i ? 0 : 1), 1)); });
  const geo = mergeGeometries(parts);
  geo.computeBoundingSphere();
  return geo;
}

function _ensure(scene) {
  if (!_im) {
    _im = new THREE.InstancedMesh(_geometry(), heapMaterial(), HEAP_CAP);
    _im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(HEAP_CAP * 3), 3);
    _im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    _im.count = 0;
    _im.castShadow = false;    // (low and everywhere: receive only)
    _im.receiveShadow = true;
    _im.frustumCulled = false; // (lots across the whole city)
    _im.matrixAutoUpdate = false;
    _im.userData.rubbleHeap = true;
  }
  if (_im.parent !== scene) {   // (a new city, or after an in-place restart swept it out)
    _next = 0; _count = 0; _im.count = 0; _heaps.length = 0; _growing.length = 0;
    scene.add(_im);
  }
}

const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _P = new THREE.Vector3(), _S = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);
const _col = new THREE.Color(), _stone = new THREE.Color();
function _pose(i, g) {
  const h = _heaps[i];
  h.grow = g;
  const e = 1 - (1 - g) * (1 - g);
  _Q.setFromAxisAngle(_UP, h.ry);
  if (h.tx || h.tz) _Q.premultiply(_tip.setFromUnitVectors(_UP, _P.set(-h.tx, 1, -h.tz).normalize()));
  _M.compose(_P.set(h.x, -0.05 + h.gy, h.z), _Q, _S.set(h.sx * (0.65 + 0.35 * e), Math.max(0.001, h.sy * e), h.sz * (0.65 + 0.35 * e)));
  _im.setMatrixAt(i, _M);
  uploadSpan(_im.instanceMatrix, i, i + 1);
}

const _tip = new THREE.Quaternion();
/** The heap in slot i lies on the ground as it is at (x, z) (at: how far under the street that is, u, minus): down with it, and
 *  tipped as it slopes. false: as it lay. */
function _settle(i, at) {
  const h = _heaps[i], c = Math.cos(h.ry), s = Math.sin(h.ry), a = h.sx * 0.44, b = h.sz * 0.44;
  const e = at(h.x + c * a, h.z - s * a), w = at(h.x - c * a, h.z + s * a), n = at(h.x + s * b, h.z + c * b), o = at(h.x - s * b, h.z - c * b), m = at(h.x, h.z);
  // (its rim lies on the ground all round: nearer the lowest side than the middle)
  const y = Math.min(0.6 * m + 0.1 * (e + w + n + o), 0.25 * (e + w + n + o)), su = THREE.MathUtils.clamp((e - w) / (2 * a), -0.16, 0.16), sv = THREE.MathUtils.clamp((n - o) / (2 * b), -0.16, 0.16);
  const tx = c * su + s * sv, tz = -s * su + c * sv;
  if (Math.abs(y - h.gy) + Math.abs(tx - h.tx) + Math.abs(tz - h.tz) < 0.002) return false;
  h.gy = y; h.tx = tx; h.tz = tz;
  return true;
}

/** A heap on a fallen building's lot. (x, z): its middle; w, d: its footprint; h: how tall it
 *  stood; color: its stone (a THREE.Color or 0xRRGGBB, or null: concrete). It rises from
 *  nothing at `now` over `dur` s (0: at once). Returns its slot. */
/** rot: the lot's turn (three's rotation.y: w and d are then its own sides); low: a share of the usual height
 *  (a building that came down as pieces lies on its heap: the heap is the bed, not the show). */
export function addRubbleHeap(scene, x, z, w, d, h, color, now = 0, dur = 0, rot = 0, low = 1) {
  if (!scene) return -1;
  const nx = Math.min(4, Math.max(1, Math.round(w / HEAP_CELL))), nz = Math.min(4, Math.max(1, Math.round(d / HEAP_CELL)));
  if (nx * nz < 2) return _addHeap(scene, x, z, w, d, h, color, now, dur, rot, low);
  // Several, running into each other: highest in the middle of the lot, each turned its own way
  const c = Math.cos(rot), s = Math.sin(rot), cw = w / nx, cd = d / nz;
  let slot = -1;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const u = (i + 0.5) * cw - w / 2 + _rand(-0.12, 0.12) * cw, v = (j + 0.5) * cd - d / 2 + _rand(-0.12, 0.12) * cd;
    const out = Math.max(nx > 2 ? Math.abs(u) / (w / 2) : 0, nz > 2 ? Math.abs(v) / (d / 2) : 0);
    slot = _addHeap(scene, x + c * u + s * v, z - s * u + c * v, cw * 1.3, cd * 1.3, h, color, now, dur, rot + _rand(-0.35, 0.35), low * (1.1 - 0.45 * out) * _rand(0.75, 1.15));
  }
  return slot;
}
function _addHeap(scene, x, z, w, d, h, color, now, dur, rot, low) {
  _ensure(scene);
  const i = _next;
  _next = (_next + 1) % HEAP_CAP;
  _count = Math.min(HEAP_CAP, _count + 1);
  const gi = _growing.indexOf(i);
  if (gi >= 0) _growing.splice(gi, 1);
  const quarter = Math.random() < 0.5, fw = Math.max(2, w), fd = Math.max(2, d);
  _heaps[i] = {
    x: x + _rand(-0.04, 0.04) * fw, z: z + _rand(-0.04, 0.04) * fd,
    // (a quarter-turned mound swaps its axes, to keep the lot's shape; a little over the lot's edges)
    sx: (quarter ? fd : fw) * _rand(1.0, 1.15), sz: (quarter ? fw : fd) * _rand(1.0, 1.15),
    sy: THREE.MathUtils.clamp(h * 0.07, 1.1, 7.5) * _rand(0.85, 1.15) * low,
    ry: rot + (quarter ? Math.PI / 2 : 0) + (Math.random() < 0.5 ? 0 : Math.PI), t0: now, dur, grow: 0, gy: 0, tx: 0, tz: 0,
  };
  // Concrete grey, toward the building's own stone, a little lighter or darker
  if (color != null) _stone.set(color); else _stone.setRGB(0.62, 0.6, 0.57);
  // (the stone's hue, not its brightness: a heap is never white nor black)
  { const l = Math.max(0.08, _stone.r * 0.3 + _stone.g * 0.59 + _stone.b * 0.11); _stone.multiplyScalar(0.6 / l); }
  _col.setRGB(0.61, 0.6, 0.575).lerp(_stone, 0.22).multiplyScalar(_rand(1.25, 1.55));
  _im.setColorAt(i, _col);
  uploadSpan(_im.instanceColor, i, i + 1);
  _im.count = _count;
  if (dur > 0) { _pose(i, 0); _growing.push(i); } else _pose(i, 1);
  return i;
}

/** Heaps still rising, on game time, and the ones the ground gives way under. Once a frame (city.js _updateFalls). at(x, z): how
 *  far the ground there lies over or under the street, or null: nothing is broken; boxes: where it is moving ({ x0, x1, z0, z1 }). */
export function updateRubbleHeaps(now, at = null, boxes = null) {
  if (at && boxes && boxes.length) for (let i = 0; i < _count; i++) {
    const h = _heaps[i], r = h ? (h.sx + h.sz) * 0.35 : 0;
    if (h && boxes.some((q) => h.x > q.x0 - r && h.x < q.x1 + r && h.z > q.z0 - r && h.z < q.z1 + r) && _settle(i, at)) _pose(i, h.grow);
  }
  for (let k = _growing.length - 1; k >= 0; k--) {
    const i = _growing[k], h = _heaps[i];
    if (!h) { _growing.splice(k, 1); continue; }
    const g = THREE.MathUtils.clamp((now - h.t0) / h.dur, 0, 1);
    if (at) _settle(i, at);
    _pose(i, g);
    if (g >= 1 || now < h.t0 - 1) { if (g < 1) _pose(i, 1); _growing.splice(k, 1); }
  }
}

/** For the loading screen's warm frame: the heaps' mesh, with one instance, on `stage`
 *  (its program linked before the first heap); returns how to take it off again. */
export function stageRubbleHeaps(stage) {
  _ensure(stage); _capEnsure(stage);
  _im.count = 1; _capIM.count = 1;
  _im.setMatrixAt(0, _M.makeScale(1, 1, 1)); _capIM.setMatrixAt(0, _M);
  uploadSpan(_im.instanceMatrix, 0, 1); uploadSpan(_capIM.instanceMatrix, 0, 1);
  return () => {
    _im.count = 0; _count = 0; _next = 0; _heaps.length = 0; _growing.length = 0; if (_im.parent) _im.parent.remove(_im);
    _capIM.count = 0; _capCount = 0; _capNext = 0; if (_capIM.parent) _capIM.parent.remove(_capIM);
  };
}

/** How high the heaps laid last will stand at (x, z), risen: 0 on open ground. What lies on a heap is put there. */
export function heapTopAt(x, z) {
  let top = 0;
  for (let k = 1; k <= Math.min(_count, 40); k++) {
    const h = _heaps[(_next - k + HEAP_CAP) % HEAP_CAP];
    if (!h) continue;
    const dx = x - h.x, dz = z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry), u = (c * dx - s * dz) / h.sx, v = (s * dx + c * dz) / h.sz, q = (u * u + v * v) * 4;
    if (q < 1) top = Math.max(top, h.sy * (1 - q) ** 1.25 * 0.9);
  }
  return top;
}
/** Heaps on the ground now (tests). */
export function rubbleHeapCount() { return _count; }
/** The risen heap whose mound comes nearest (x, z), within `reach` of its edge: { x, z, r } (a scratch
 *  object), or null. grabThrow.js pulls its boulders out of it. */
const _near = { x: 0, z: 0, r: 0 };
export function nearestRubbleHeap(x, z, reach) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < _count; i++) {
    const h = _heaps[i];
    if (!h || h.grow < 0.6) continue;
    const r = (h.sx + h.sz) * 0.25, d = Math.hypot(h.x - x, h.z - z) - r;
    if (d < reach && d < bd) { bd = d; best = i; }
  }
  if (best < 0) return null;
  const h = _heaps[best];
  _near.x = h.x; _near.z = h.z; _near.r = (h.sx + h.sz) * 0.25;
  return _near;
}

// ---- Caps: the rubble lying on a crushed low building (city.js squash). A house or shop crushed
// where it stands keeps its own model, flattened and tilted; a low, sooty mound of its broken roof
// and floors strewn over what is left of it makes it read as a wreck, not as a shorter building.
// Placed with the ruin's own transform, so it lies on the tilted roof. One instanced mesh of the
// low-poly mound, a ring of CAP_CAP, the oldest reused.
const CAP_CAP = isMobile ? 240 : 1200;
/** The unit cap: broken slabs, chunks and bent beams strewn over a 1 x 1 roof, 1 high at most,
 *  foot at y 0. No mound: a dome on a crushed house read as a grey boulder on the lot. */
function _capGeometry() {
  let seed = 11;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  const parts = [];
  const box = (sx, sy, sz, x, y, z, rx, ry, rz, col) => {
    const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) { const [r, gg, b] = col(); for (let k = 0; k < 3; k++) { c[(i + k) * 3] = r; c[(i + k) * 3 + 1] = gg; c[(i + k) * 3 + 2] = b; } }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
  };
  const grey = (lo, hi) => () => { const v = rnd(lo, hi); return [v, v * 0.97, v * 0.93]; };
  // Roof and floor slabs, broken and tipped, heaped a little toward the middle
  for (let i = 0; i < 12; i++) {
    const x = rnd(-0.4, 0.4), z = rnd(-0.4, 0.4), mid = 1 - Math.max(Math.abs(x), Math.abs(z)) / 0.45;
    box(rnd(0.16, 0.36), rnd(0.06, 0.12), rnd(0.14, 0.32), x, rnd(0.05, 0.3) + mid * 0.35, z, rnd(-0.6, 0.6), rnd(0, Math.PI), rnd(-0.6, 0.6), grey(0.3, 0.62));
  }
  // Chunks and blocks
  for (let i = 0; i < 10; i++) {
    const s = rnd(0.06, 0.15);
    box(s, s * rnd(0.7, 1.2), s * rnd(0.8, 1.3), rnd(-0.45, 0.45), rnd(0.03, 0.45), rnd(-0.45, 0.45), rnd(0, 3), rnd(0, 3), rnd(0, 3), grey(0.22, 0.5));
  }
  // Bent beams and rebar, rust brown, sticking up at angles
  for (let i = 0; i < 4; i++) {
    const len = rnd(0.35, 0.7);
    box(0.03, len, 0.03, rnd(-0.35, 0.35), len * 0.35, rnd(-0.35, 0.35), rnd(0.5, 1.2) * (rnd(0, 1) < 0.5 ? -1 : 1), rnd(0, Math.PI), rnd(-0.4, 0.4), () => { const v = rnd(0.2, 0.32); return [v * 1.3, v * 0.8, v * 0.6]; });
  }
  for (const g of parts) g.computeVertexNormals();
  const geo = mergeGeometries(parts);
  geo.computeBoundingSphere();
  return geo;
}
let _capIM = null, _capNext = 0, _capCount = 0;
function _capEnsure(scene) {
  if (!_capIM) {
    const mat = dustyMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), { dust: 0.5 });
    _capIM = new THREE.InstancedMesh(_capGeometry(), mat, CAP_CAP);
    _capIM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP_CAP * 3), 3);
    _capIM.count = 0;
    _capIM.castShadow = false; _capIM.receiveShadow = true;
    _capIM.frustumCulled = false; _capIM.matrixAutoUpdate = false;
    _capIM.userData.ruinCap = true;
  }
  if (_capIM.parent !== scene) { _capNext = 0; _capCount = 0; _capIM.count = 0; scene.add(_capIM); }
}
const _soot = new THREE.Color(0.16, 0.15, 0.14);
/** A cap on a crushed building: M places the unit mound (radius 0.5, height 1, foot at y 0) in
 *  the world; color: the building's stone (or null). Returns its number (they go on counting when the ring is full). */
export function addRuinCap(scene, M, color = null) {
  if (!scene || !M) return -1;
  _capEnsure(scene);
  const no = _capNext++, i = no % CAP_CAP;
  _capCount = Math.min(CAP_CAP, _capCount + 1);
  _capIM.setMatrixAt(i, M);
  uploadSpan(_capIM.instanceMatrix, i, i + 1);
  // Its stone, greyed with dust and darkened with soot (some burnt nearly black)
  if (color != null) _stone.set(color); else _stone.setRGB(0.6, 0.57, 0.53);
  _col.setRGB(0.55, 0.53, 0.5).lerp(_stone, 0.35).lerp(_soot, _rand(0.35, 0.72));
  _capIM.setColorAt(i, _col);
  uploadSpan(_capIM.instanceColor, i, i + 1);
  _capIM.count = _capCount;
  return no;
}
/** Where a cap lies, into M; and to lay it otherwise (the ground under its ruin has gone down), unless a newer one has its place. */
export function getRuinCap(no, M) { _capIM.getMatrixAt(no % CAP_CAP, M); return M; }
export function setRuinCap(no, M) { if (no < _capNext - CAP_CAP) return; const i = no % CAP_CAP; _capIM.setMatrixAt(i, M); uploadSpan(_capIM.instanceMatrix, i, i + 1); }
/** Caps on the ground now (tests). */
export function ruinCapCount() { return _capCount; }
