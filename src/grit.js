// Grit: the fine rubble a collapse rains down (docs/destruction-plan.md 1.2).
//
// Chunks (city.js _throwChunks, _shed) are a few dozen pooled meshes; dust and smoke are
// sprites. Between them a real collapse sheds thousands of small pieces: gravel, tile, plaster.
// Control's lesson is that density comes from cheap layers, so this is one: a pool of small,
// solid, stone-coloured shards in ONE InstancedMesh (lit, not additive: grit is dark), thrown
// with gravity, bouncing once or twice off the street, lying a moment, then shrinking away.
// SoA arrays, live shards packed at the front (swap-remove); the oldest are overwritten when it
// is full. Ticked once a frame by city.js (_updateFalls).

import * as THREE from 'three';
import { QUALITY_PROFILE } from './quality.js';
import { uploadSpan } from './carBatch.js';
import { groundY } from './groundStand.js';

const PMUL = QUALITY_PROFILE.particleMul;
const CAP = PMUL >= 1 ? 1400 : (PMUL >= 0.5 ? 600 : 240);
const _pos = new Float32Array(CAP * 3), _vel = new Float32Array(CAP * 3), _rot = new Float32Array(CAP * 3), _spin = new Float32Array(CAP * 3);
const _size = new Float32Array(CAP), _age = new Float32Array(CAP), _life = new Float32Array(CAP), _rest = new Uint8Array(CAP);   // (rest: 1 lying, 2 lying and its matrix written)
// How high the ground lies under a shard (a crater, its rim): asked as it comes down past TOP, and again where it would touch, not every frame
const _low = new Float32Array(CAP), TOP = 2;
/** Has what falls at (x, y, z) met the ground? own: how high its middle lies then. A[i]: the height that was found there for it. */
function _met(A, i, x, y, z, own) {
  if (y >= A[i] + own) return false;
  return y < (A[i] = groundY(x, z)) + own;
}
let _n = 0, _over = 0, _im = null, _lastNow = null;
const _col = new THREE.Color(), _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _P = new THREE.Vector3(), _S = new THREE.Vector3();

function _ensure(scene) {
  if (!_im) {
    const geo = new THREE.TetrahedronGeometry(0.5, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    _im = new THREE.InstancedMesh(geo, mat, CAP);
    _im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3);
    _im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    _im.count = 0;
    _im.frustumCulled = false;
    _im.castShadow = false; _im.receiveShadow = false;
    _im.matrixAutoUpdate = false;
    _im.userData.grit = true;
  }
  if (_im.parent !== scene) { _n = 0; _im.count = 0; scene.add(_im); }
}

// ---- What spills out of rooms torn open: paper, that comes fluttering down for seconds after, and small things off
// desks and shelves. One more instanced mesh, boxes, on the same terms (emitGrit with o.bits throws them).
const BITS = PMUL >= 1 ? 760 : PMUL >= 0.5 ? 260 : 0, _bitS = 14;   // (p 3, v 3, rot 3, spin 3, age, life; size apart)
const _bit = new Float32Array(BITS * _bitS), _bitD = new Float32Array(BITS * 3), _bitP = new Uint8Array(BITS), _bitL = new Float32Array(BITS);   // (P: 1 paper, 0 a thing, 2 a thing lying, its matrix written; L: as _low)
const BIT_COL = [0x3a4a66, 0x22242a, 0x8c5a34, 0xb08a58, 0x9a9da2, 0xb5432e, 0x3f6d5c];
let _bn = 0, _bover = 0, _bim = null;
function _emitBits(scene, at, n, o) {
  if (!BITS) return;
  if (!_bim) {
    _bim = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), BITS);
    _bim.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BITS * 3), 3);
    _bim.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    _bim.count = 0; _bim.frustumCulled = false; _bim.matrixAutoUpdate = false; _bim.userData.grit = true;
  }
  if (_bim.parent !== scene) { _bn = 0; _bim.count = 0; scene.add(_bim); }
  const sp = o.speed || [2, 8], spread = o.spread || 1, dx = o.dir ? o.dir.x : 0, dz = o.dir ? o.dir.z : 0;
  let lo = BITS, hi = -1;
  for (let k = 0, m = Math.floor(n * PMUL + Math.random()); k < m; k++) {
    let i;
    if (_bn < BITS) i = _bn++; else { i = _bover; _bover = (_bover + 1) % BITS; }
    const b = i * _bitS, paper = o.paper || Math.random() < 0.72, v = sp[0] + Math.random() * (sp[1] - sp[0]), a = Math.random() * 6.2832, r = spread * Math.random();
    _bit[b] = at.x + Math.cos(a) * r + dx * 0.5; _bit[b + 1] = at.y + (Math.random() - 0.5) * spread * 1.6; _bit[b + 2] = at.z + Math.sin(a) * r + dz * 0.5;
    _bit[b + 3] = dx * v + Math.cos(a) * v * 0.45; _bit[b + 4] = 1 + Math.random() * 5; _bit[b + 5] = dz * v + Math.sin(a) * v * 0.45;
    for (let q = 6; q < 9; q++) _bit[b + q] = Math.random() * 6.28;
    for (let q = 9; q < 12; q++) _bit[b + q] = (Math.random() - 0.5) * (paper ? 9 : 12);
    _bit[b + 12] = 0; _bit[b + 13] = paper ? 6 + Math.random() * 5 + Math.min(16, Math.max(0, at.y) / 2.4) : // (time to come down from where it was)
      4 + Math.random() * 3;
    _bitP[i] = paper ? 1 : 0; _bitL[i] = TOP;
    const s = 0.12 + Math.random() * 0.2;
    if (paper) { _bitD[i * 3] = 0.13; _bitD[i * 3 + 1] = 0.006; _bitD[i * 3 + 2] = 0.18; } else { _bitD[i * 3] = s; _bitD[i * 3 + 1] = s * (0.3 + Math.random() * 0.9); _bitD[i * 3 + 2] = s * (0.6 + Math.random() * 0.7); }
    _col.set(paper ? 0xf2f0e8 : BIT_COL[Math.floor(Math.random() * BIT_COL.length)]);
    _col.toArray(_bim.instanceColor.array, i * 3);
    if (i < lo) lo = i; if (i > hi) hi = i;
  }
  if (hi >= 0) uploadSpan(_bim.instanceColor, lo, hi + 1);
}
function _tickBits(dt) {
  if (!_bim) return;
  if (!_bn) { _bim.count = 0; return; }
  const m = _bim.instanceMatrix.array, c = _bim.instanceColor.array;
  let lo = -1, hi = -1, cLo = -1, cHi = -1;   // (first and last place written: matrices, colours. The rest is on the GPU as it is)
  for (let i = 0; i < _bn;) {
    const b = i * _bitS;
    if ((_bit[b + 12] += dt) >= _bit[b + 13]) {
      const j = --_bn;
      if (i !== j) { _bit.copyWithin(b, j * _bitS, (j + 1) * _bitS); _bitD.copyWithin(i * 3, j * 3, j * 3 + 3); c.copyWithin(i * 3, j * 3, j * 3 + 3); _bitP[i] = _bitP[j] === 1 ? 1 : 0; _bitL[i] = _bitL[j]; if (cLo < 0) cLo = i; cHi = i; }
      if (_bover > _bn) _bover = 0;
      continue;
    }
    const paper = _bitP[i] === 1, own = paper ? 0.05 : _bitD[i * 3 + 1] * 0.5;
    if (_bitL[i] === TOP || _bit[b + 1] > _bitL[i] + own + 1e-4) {
      if (paper) {   // (the air has it: it loses its throw at once, and slides from side to side as it sinks)
        const k = Math.exp(-2.2 * dt), t = _bit[b + 12] * 2.6 + i;
        _bit[b + 3] *= k; _bit[b + 5] *= k; _bit[b + 4] += (-2.6 - _bit[b + 4]) * Math.min(1, dt * 1.8);
        _bit[b] += Math.sin(t) * 1.3 * dt; _bit[b + 2] += Math.cos(t * 0.83) * 1.3 * dt;
      } else _bit[b + 4] -= 28 * dt;
      for (let q = 0; q < 3; q++) { _bit[b + q] += _bit[b + 3 + q] * dt; _bit[b + 6 + q] += _bit[b + 9 + q] * dt * (paper ? 0.45 : 1); }
      if (_bit[b + 4] < 0 && _met(_bitL, i, _bit[b], _bit[b + 1], _bit[b + 2], own)) {
        const floor = _bitL[i] + own;
        if (!paper && _bit[b + 4] < -4) { _bit[b + 1] = floor + 0.001; _bit[b + 4] *= -0.28; _bit[b + 3] *= 0.5; _bit[b + 5] *= 0.5; }
        else { _bit[b + 1] = floor; _bit[b + 6] = _bit[b + 8] = 0; }   // (down, flat)
      }
    } else if (_bitP[i] === 2 && _bit[b + 13] - _bit[b + 12] >= 0.5) { i++; continue; }   // (lies as it was written, until it shrinks)
    const s = Math.min(1, (_bit[b + 13] - _bit[b + 12]) / 0.5);
    _Q.setFromEuler(_E.set(_bit[b + 6], _bit[b + 7], _bit[b + 8]));
    _M.compose(_P.set(_bit[b], _bit[b + 1], _bit[b + 2]), _Q, _S.set(_bitD[i * 3] * s, _bitD[i * 3 + 1] * s, _bitD[i * 3 + 2] * s));
    _M.toArray(m, i * 16);
    if (!paper && _bitL[i] !== TOP && _bit[b + 1] <= _bitL[i] + own + 1e-4) _bitP[i] = 2;
    if (lo < 0) lo = i; hi = i;
    i++;
  }
  _bim.count = _bn;
  if (hi >= 0) uploadSpan(_bim.instanceMatrix, lo, hi + 1);
  if (cHi >= 0) uploadSpan(_bim.instanceColor, cLo, cHi + 1);
}

/** n shards at `at` (spread: how far round it they start). o: { speed: [min, max] outward,
 *  up: [min, max], dir: { x, z } bias (unit), size: [min, max] u, color: a THREE.Color or
 *  0xRRGGBB (stone), life: s; bits: true: paper and small things out of a room instead }. Scaled by the quality tier. */
let _rec = null;
/** Kaiju Cam: fn(at, n, o) hears every throw (the replay throws them again) */
export function setGritRecorder(fn) { _rec = fn || null; }
export function emitGrit(scene, at, n, o = {}) {
  if (!scene || n <= 0) return;
  if (_rec) _rec(at, n, o);
  if (o.bits) { _emitBits(scene, at, n, o); return; }
  _ensure(scene);
  n = Math.max(1, Math.round(n * Math.max(0.25, PMUL)));
  const sp = o.speed || [1, 5], up = o.up || [0, 4], sz = o.size || [0.1, 0.3], spread = o.spread || 0, life = o.life || 2.2;
  const dx = o.dir ? o.dir.x : 0, dz = o.dir ? o.dir.z : 0;
  _col.set(o.color != null ? o.color : 0x8a837a);
  let lo = CAP, hi = -1;
  for (let k = 0; k < n; k++) {
    let i;
    if (_n < CAP) i = _n++;
    else { i = _over; _over = (_over + 1) % CAP; }   // (full: the oldest go)
    const a = Math.random() * Math.PI * 2, r = spread * Math.sqrt(Math.random()), v = sp[0] + Math.random() * (sp[1] - sp[0]);
    _pos[i * 3] = at.x + Math.cos(a) * r; _pos[i * 3 + 1] = at.y + (Math.random() - 0.5) * spread * 0.4; _pos[i * 3 + 2] = at.z + Math.sin(a) * r;
    _vel[i * 3] = Math.cos(a) * v + dx * v; _vel[i * 3 + 1] = up[0] + Math.random() * (up[1] - up[0]); _vel[i * 3 + 2] = Math.sin(a) * v + dz * v;
    for (let q = 0; q < 3; q++) { _rot[i * 3 + q] = Math.random() * 6.28; _spin[i * 3 + q] = (Math.random() - 0.5) * 14; }
    _size[i] = sz[0] + Math.random() * (sz[1] - sz[0]);
    _age[i] = 0; _life[i] = life * (0.7 + Math.random() * 0.6); _rest[i] = 0; _low[i] = TOP;
    // (a little lighter or darker than its stone, some sooted)
    const k2 = 0.6 + Math.random() * 0.55;
    _im.instanceColor.array[i * 3] = _col.r * k2; _im.instanceColor.array[i * 3 + 1] = _col.g * k2; _im.instanceColor.array[i * 3 + 2] = _col.b * k2;
    if (i < lo) lo = i; if (i > hi) hi = i;
  }
  uploadSpan(_im.instanceColor, lo, hi + 1);
}

/** Once a frame, on game time. */
export function tickGrit(now) {
  const dt = _lastNow === null ? 0 : Math.min(0.05, Math.max(0, now - _lastNow));
  _lastNow = now;
  _tickBits(dt);
  if (!_im || !_n) { if (_im) _im.count = 0; return; }
  const m = _im.instanceMatrix.array, c = _im.instanceColor.array;
  let i = 0, lo = -1, hi = -1, cLo = -1, cHi = -1;   // (as in _tickBits)
  while (i < _n) {
    _age[i] += dt;
    if (_age[i] >= _life[i]) {
      const j = --_n;
      if (i !== j) {
        for (let q = 0; q < 3; q++) {
          _pos[i * 3 + q] = _pos[j * 3 + q]; _vel[i * 3 + q] = _vel[j * 3 + q]; _rot[i * 3 + q] = _rot[j * 3 + q]; _spin[i * 3 + q] = _spin[j * 3 + q]; c[i * 3 + q] = c[j * 3 + q];
        }
        _size[i] = _size[j]; _age[i] = _age[j]; _life[i] = _life[j]; _rest[i] = _rest[j] ? 1 : 0; _low[i] = _low[j];   // (its matrix is still to be written here)
        if (cLo < 0) cLo = i; cHi = i;
      }
      if (_over > _n) _over = 0;
      continue;
    }
    const i3 = i * 3;
    if (!_rest[i]) {
      _vel[i3 + 1] -= 28 * dt;
      _pos[i3] += _vel[i3] * dt; _pos[i3 + 1] += _vel[i3 + 1] * dt; _pos[i3 + 2] += _vel[i3 + 2] * dt;
      for (let q = 0; q < 3; q++) _rot[i3 + q] += _spin[i3 + q] * dt;
      if (_vel[i3 + 1] < 0 && _met(_low, i, _pos[i3], _pos[i3 + 1], _pos[i3 + 2], _size[i] * 0.25)) {
        _pos[i3 + 1] = _low[i] + _size[i] * 0.25;
        if (_vel[i3 + 1] < -3) { _vel[i3 + 1] *= -0.3; _vel[i3] *= 0.45; _vel[i3 + 2] *= 0.45; for (let q = 0; q < 3; q++) _spin[i3 + q] *= 0.4; }
        else _rest[i] = 1;
      }
    }
    // (lies a moment, as it was written, then shrinks away over its last 0.4 s)
    const left = _life[i] - _age[i];
    if (_rest[i] === 2 && left >= 0.4) { i++; continue; }
    const s = _size[i] * Math.min(1, left / 0.4);
    _Q.setFromEuler(_E.set(_rot[i3], _rot[i3 + 1], _rot[i3 + 2]));
    _M.compose(_P.set(_pos[i3], _pos[i3 + 1], _pos[i3 + 2]), _Q, _S.set(s, s * 0.7, s));
    _M.toArray(m, i * 16);
    if (_rest[i]) _rest[i] = 2;
    if (lo < 0) lo = i; hi = i;
    i++;
  }
  _im.count = _n;
  if (hi >= 0) uploadSpan(_im.instanceMatrix, lo, hi + 1);
  if (cHi >= 0) uploadSpan(_im.instanceColor, cLo, cHi + 1);
}

/** Drop every shard (a new city). */
export function resetGrit() { _n = 0; _over = 0; _lastNow = null; if (_im) _im.count = 0; _bn = 0; _bover = 0; if (_bim) _bim.count = 0; }

/** For the loading screen's warm frame: the grit mesh with one shard on `stage`; returns how to take it off. */
export function stageGrit(stage) {
  _ensure(stage);
  _im.count = 1; _im.setMatrixAt(0, _M.makeScale(1, 1, 1)); uploadSpan(_im.instanceMatrix, 0, 1);
  return () => { _n = 0; _im.count = 0; if (_im.parent) _im.parent.remove(_im); };
}

/** Shards in flight or lying (tests). */
export function gritCount() { return _n; }
