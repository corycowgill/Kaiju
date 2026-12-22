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

const PMUL = QUALITY_PROFILE.particleMul;
const CAP = PMUL >= 1 ? 1400 : (PMUL >= 0.5 ? 600 : 240);
const _pos = new Float32Array(CAP * 3), _vel = new Float32Array(CAP * 3), _rot = new Float32Array(CAP * 3), _spin = new Float32Array(CAP * 3);
const _size = new Float32Array(CAP), _age = new Float32Array(CAP), _life = new Float32Array(CAP), _rest = new Uint8Array(CAP);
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

/** n shards at `at` (spread: how far round it they start). o: { speed: [min, max] outward,
 *  up: [min, max], dir: { x, z } bias (unit), size: [min, max] u, color: a THREE.Color or
 *  0xRRGGBB (stone), life: s }. Scaled by the quality tier. */
let _rec = null;
/** Kaiju Cam: fn(at, n, o) hears every throw (the replay throws them again) */
export function setGritRecorder(fn) { _rec = fn || null; }
export function emitGrit(scene, at, n, o = {}) {
  if (!scene || n <= 0) return;
  if (_rec) _rec(at, n, o);
  _ensure(scene);
  n = Math.max(1, Math.round(n * Math.max(0.25, PMUL)));
  const sp = o.speed || [1, 5], up = o.up || [0, 4], sz = o.size || [0.1, 0.3], spread = o.spread || 0, life = o.life || 2.2;
  const dx = o.dir ? o.dir.x : 0, dz = o.dir ? o.dir.z : 0;
  _col.set(o.color != null ? o.color : 0x8a837a);
  for (let k = 0; k < n; k++) {
    let i;
    if (_n < CAP) i = _n++;
    else { i = _over; _over = (_over + 1) % CAP; }   // (full: the oldest go)
    const a = Math.random() * Math.PI * 2, r = spread * Math.sqrt(Math.random()), v = sp[0] + Math.random() * (sp[1] - sp[0]);
    _pos[i * 3] = at.x + Math.cos(a) * r; _pos[i * 3 + 1] = at.y + (Math.random() - 0.5) * spread * 0.4; _pos[i * 3 + 2] = at.z + Math.sin(a) * r;
    _vel[i * 3] = Math.cos(a) * v + dx * v; _vel[i * 3 + 1] = up[0] + Math.random() * (up[1] - up[0]); _vel[i * 3 + 2] = Math.sin(a) * v + dz * v;
    for (let q = 0; q < 3; q++) { _rot[i * 3 + q] = Math.random() * 6.28; _spin[i * 3 + q] = (Math.random() - 0.5) * 14; }
    _size[i] = sz[0] + Math.random() * (sz[1] - sz[0]);
    _age[i] = 0; _life[i] = life * (0.7 + Math.random() * 0.6); _rest[i] = 0;
    // (a little lighter or darker than its stone, some sooted)
    const k2 = 0.6 + Math.random() * 0.55;
    _im.instanceColor.array[i * 3] = _col.r * k2; _im.instanceColor.array[i * 3 + 1] = _col.g * k2; _im.instanceColor.array[i * 3 + 2] = _col.b * k2;
  }
  _im.instanceColor.needsUpdate = true;
}

/** Once a frame, on game time. */
export function tickGrit(now) {
  const dt = _lastNow === null ? 0 : Math.min(0.05, Math.max(0, now - _lastNow));
  _lastNow = now;
  if (!_im || !_n) { if (_im) _im.count = 0; return; }
  const m = _im.instanceMatrix.array, c = _im.instanceColor.array;
  let i = 0;
  while (i < _n) {
    _age[i] += dt;
    if (_age[i] >= _life[i]) {
      const j = --_n;
      if (i !== j) {
        for (let q = 0; q < 3; q++) {
          _pos[i * 3 + q] = _pos[j * 3 + q]; _vel[i * 3 + q] = _vel[j * 3 + q]; _rot[i * 3 + q] = _rot[j * 3 + q]; _spin[i * 3 + q] = _spin[j * 3 + q]; c[i * 3 + q] = c[j * 3 + q];
        }
        _size[i] = _size[j]; _age[i] = _age[j]; _life[i] = _life[j]; _rest[i] = _rest[j];
      }
      if (_over > _n) _over = 0;
      continue;
    }
    const i3 = i * 3;
    if (!_rest[i]) {
      _vel[i3 + 1] -= 28 * dt;
      _pos[i3] += _vel[i3] * dt; _pos[i3 + 1] += _vel[i3 + 1] * dt; _pos[i3 + 2] += _vel[i3 + 2] * dt;
      for (let q = 0; q < 3; q++) _rot[i3 + q] += _spin[i3 + q] * dt;
      const floor = _size[i] * 0.25;
      if (_pos[i3 + 1] < floor) {
        _pos[i3 + 1] = floor;
        if (_vel[i3 + 1] < -3) { _vel[i3 + 1] *= -0.3; _vel[i3] *= 0.45; _vel[i3 + 2] *= 0.45; for (let q = 0; q < 3; q++) _spin[i3 + q] *= 0.4; }
        else _rest[i] = 1;
      }
    }
    // (lies a moment, then shrinks away over its last 0.4 s)
    const left = _life[i] - _age[i], s = _size[i] * Math.min(1, left / 0.4);
    _Q.setFromEuler(_E.set(_rot[i3], _rot[i3 + 1], _rot[i3 + 2]));
    _M.compose(_P.set(_pos[i3], _pos[i3 + 1], _pos[i3 + 2]), _Q, _S.set(s, s * 0.7, s));
    _M.toArray(m, i * 16);
    i++;
  }
  _im.count = _n;
  _im.instanceMatrix.needsUpdate = true;
  _im.instanceColor.needsUpdate = true;
}

/** Drop every shard (a new city). */
export function resetGrit() { _n = 0; _over = 0; _lastNow = null; if (_im) _im.count = 0; }

/** For the loading screen's warm frame: the grit mesh with one shard on `stage`; returns how to take it off. */
export function stageGrit(stage) {
  _ensure(stage);
  _im.count = 1; _im.setMatrixAt(0, _M.makeScale(1, 1, 1)); _im.instanceMatrix.needsUpdate = true;
  return () => { _n = 0; _im.count = 0; if (_im.parent) _im.parent.remove(_im); };
}

/** Shards in flight or lying (tests). */
export function gritCount() { return _n; }
