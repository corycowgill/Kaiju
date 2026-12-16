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

const HEAP_CAP = isMobile ? 120 : 400;
const _rand = (a, b) => a + Math.random() * (b - a);
let _im = null;
let _next = 0, _count = 0;
const _heaps = [];     // per slot: { x, z, sx, sy, sz, ry, t0, dur, grow }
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
  // The mound: an icosphere squashed into a dome, every corner pushed in or out by a hash of
  // where it is (corners shared by faces move together: it stays closed), the bottom flat
  const mound = new THREE.IcosahedronGeometry(0.5, 2);   // (polyhedra come non-indexed)
  const p = mound.attributes.position;
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.78 + 0.44 * hash(+x.toFixed(4), +y.toFixed(4), +z.toFixed(4));
    x *= k; z *= k; y = Math.max(0, y * k * 2.0);
    p.setXYZ(i, Math.max(-0.5, Math.min(0.5, x)), y, Math.max(-0.5, Math.min(0.5, z)));
  }
  mound.computeVertexNormals();
  parts.push(paint(mound, grey(0.42, 0.62)));
  const surf = (r) => { const q = Math.min(1, r / 0.5); return Math.max(0, 1 - q * q) * 0.9; };
  // Broken floor slabs and chunks bedded into it
  for (let i = 0; i < 24; i++) {
    const a = rnd(0, Math.PI * 2), r = Math.sqrt(rnd(0, 1)) * 0.47, slab = rnd(0, 1) < 0.45;
    const g = new THREE.BoxGeometry(slab ? rnd(0.12, 0.28) : rnd(0.05, 0.12), slab ? rnd(0.025, 0.05) : rnd(0.05, 0.11), slab ? rnd(0.1, 0.22) : rnd(0.05, 0.12));
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * r, surf(r) * rnd(0.8, 1.0), Math.sin(a) * r),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-0.9, 0.9), rnd(0, Math.PI), rnd(-0.9, 0.9))),
      new THREE.Vector3(1, 1, 1)));
    parts.push(paint(g, grey(slab ? 0.55 : 0.4, slab ? 0.78 : 0.66)));
  }
  // Bent beams and rebar sticking out, rust brown
  for (let i = 0; i < 6; i++) {
    const a = rnd(0, Math.PI * 2), r = rnd(0.05, 0.38), len = rnd(0.25, 0.5);
    const g = new THREE.BoxGeometry(rnd(0.018, 0.03), len, rnd(0.018, 0.03));
    g.translate(0, len / 2, 0);
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * r, surf(r) * 0.7, Math.sin(a) * r),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0.5, 1.25) * (rnd(0, 1) < 0.5 ? -1 : 1), rnd(0, Math.PI), rnd(-0.4, 0.4))),
      new THREE.Vector3(1, 1, 1)));
    parts.push(paint(g, () => { const v = rnd(0.22, 0.34); return [v * 1.25, v * 0.8, v * 0.6]; }));
  }
  for (const g of parts) if (!g.attributes.normal) g.computeVertexNormals();
  const geo = mergeGeometries(parts);
  geo.computeBoundingSphere();
  return geo;
}

function _ensure(scene) {
  if (!_im) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    _im = new THREE.InstancedMesh(_geometry(), mat, HEAP_CAP);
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
  _M.compose(_P.set(h.x, -0.05, h.z), _Q, _S.set(h.sx * (0.65 + 0.35 * e), Math.max(0.001, h.sy * e), h.sz * (0.65 + 0.35 * e)));
  _im.setMatrixAt(i, _M);
  _im.instanceMatrix.needsUpdate = true;
}

/** A heap on a fallen building's lot. (x, z): its middle; w, d: its footprint; h: how tall it
 *  stood; color: its stone (a THREE.Color or 0xRRGGBB, or null: concrete). It rises from
 *  nothing at `now` over `dur` s (0: at once). Returns its slot. */
export function addRubbleHeap(scene, x, z, w, d, h, color, now = 0, dur = 0) {
  if (!scene) return -1;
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
    sy: THREE.MathUtils.clamp(h * 0.07, 1.1, 7.5) * _rand(0.85, 1.15),
    ry: (quarter ? Math.PI / 2 : 0) + (Math.random() < 0.5 ? 0 : Math.PI), t0: now, dur, grow: 0,
  };
  // Concrete grey, toward the building's own stone, a little lighter or darker
  if (color != null) _stone.set(color); else _stone.setRGB(0.62, 0.6, 0.57);
  _col.setRGB(0.62, 0.6, 0.57).lerp(_stone, 0.45).multiplyScalar(_rand(0.85, 1.05));
  _im.setColorAt(i, _col);
  _im.instanceColor.needsUpdate = true;
  _im.count = _count;
  if (dur > 0) { _pose(i, 0); _growing.push(i); } else _pose(i, 1);
  return i;
}

/** Heaps still rising, on game time. Once a frame (city.js _updateFalls). */
export function updateRubbleHeaps(now) {
  for (let k = _growing.length - 1; k >= 0; k--) {
    const i = _growing[k], h = _heaps[i];
    if (!h) { _growing.splice(k, 1); continue; }
    const g = THREE.MathUtils.clamp((now - h.t0) / h.dur, 0, 1);
    _pose(i, g);
    if (g >= 1 || now < h.t0 - 1) { if (g < 1) _pose(i, 1); _growing.splice(k, 1); }
  }
}

/** For the loading screen's warm frame: the heaps' mesh, with one instance, on `stage`
 *  (its program linked before the first heap); returns how to take it off again. */
export function stageRubbleHeaps(stage) {
  _ensure(stage);
  _im.count = 1;
  _im.setMatrixAt(0, _M.makeScale(1, 1, 1));
  _im.instanceMatrix.needsUpdate = true;
  return () => { _im.count = 0; _count = 0; _next = 0; _heaps.length = 0; _growing.length = 0; if (_im.parent) _im.parent.remove(_im); };
}

/** Heaps on the ground now (tests). */
export function rubbleHeapCount() { return _count; }
