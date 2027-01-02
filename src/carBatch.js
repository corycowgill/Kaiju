// Moving traffic and flying debris drawn as instanced batches: one draw per
// (geometry, material) pair instead of one per part (~135 car draws -> ~20 in
// the Loop; an ult's ~140 debris chunks -> ~12). Each Car keeps its own scene graph (position, LOD swaps, explode,
// gameplay reads), but its part meshes are hidden and their world matrices
// are copied into shared InstancedMeshes every frame, culled per part with
// the same frustum test three applies to a Mesh, so the same parts are
// drawn with the same transforms and materials.
// Transparent and skinned parts stay individual meshes (sort order;
// per-mesh skeletons), and so does any part hidden by other code. Works for
// any list of { root, dead } movers (cars; the phone-LOW box civilians).
import * as THREE from 'three';

const _frustum = new THREE.Frustum();
const _pm = new THREE.Matrix4();
const _sphere = new THREE.Sphere();
const _camPos = new THREE.Vector3();
const _batches = new Map(); // `${geometry.id}:${material.id}` -> { im, n }

function _batchFor(part, root) {
  // (the one it was in last frame, nearly always: no key built, no lookup)
  const last = part._batch;
  if (last && last.geometry === part.geometry && last.material === part.material && last.im && last.n < last.im.instanceMatrix.count && last.im.parent === root) return last;
  const key = part.geometry.id + ':' + part.material.id;
  let b = _batches.get(key);
  if (!b || b.n >= b.im.instanceMatrix.count) {
    const cap = b ? b.im.instanceMatrix.count * 2 : 32;
    const im = new THREE.InstancedMesh(part.geometry, part.material, cap);
    im.frustumCulled = false; // culled per part below
    im.matrixAutoUpdate = false;
    im.castShadow = part.castShadow;
    im.receiveShadow = part.receiveShadow;
    im.raycast = () => {}; // gameplay raycasts never targeted car parts
    im.userData.carBatch = true;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); // rewritten every frame
    if (b) {
      for (let i = 0; i < b.n; i++) { b.im.getMatrixAt(i, _pm); im.setMatrixAt(i, _pm); }
      if (b.im.parent) b.im.parent.remove(b.im);
      b.im.dispose();
      b.im = im;
    } else {
      b = { im, n: 0, idle: 0, geometry: part.geometry, material: part.material };
      _batches.set(key, b);
    }
  }
  if (b.im.parent !== root) root.add(b.im);
  part._batch = b;
  return b;
}

const _parts = (c, r) => {
  if (!c._batchParts) {
    c._batchParts = [];
    // Template-shared materials only: a mesh that owns its material (the
    // procedural debris boxes) would get a batch of its own
    r.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.material && !Array.isArray(o.material)
        && !o.material.transparent && !o.userData._ownedMat) c._batchParts.push(o);
    });
  }
  return c._batchParts;
};

/** Copy every live mover's visible parts into the batches. Call once per
 *  frame before rendering, after the movers and the camera have moved.
 *  sets: [[items, rootOf, reach, far, rigid], ...] (rootOf(item) -> its root Object3D;
 *  an item is gone once item.dead or its root has no parent; reach: a
 *  radius around the root holding everything it draws; far (phones): past
 *  this camera distance the item isn't drawn at all, its own meshes hidden
 *  too, while its AI and gameplay carry on).
 *  The movers' world matrices are kept here, not by the renderer (their
 *  roots get matrixWorldAutoUpdate off, which takes a scene that does not
 *  move: game.js sets its matrixAutoUpdate off): updated once, and only for
 *  movers whose reach is in view. Off-screen ones (skinned civilians: ~2,800
 *  nodes) aren't drawn, so their matrices wait until they're back in view, and
 *  what they draw themselves is hidden until then: left visible, a mesh
 *  would be drawn where it was last seen. (Nothing here casts a shadow.)
 *  cull=false (shader prewarm): batch every part, in view or not. */
export function batchMovers(sets, root, camera, cull = true) {
  for (const b of _batches.values()) b.n = 0;
  if (cull) {
    camera.updateMatrixWorld();
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_pm);
    _camPos.setFromMatrixPosition(camera.matrixWorld);
  }
  for (const [items, rootOf, reach = 12, far = 0, rigid = false] of sets) {
    if (!items) continue;
    for (const c of items) {
      const r = rootOf(c);
      if (c.dead || !r.parent || (!r.visible && !r.userData.batched)) continue; // (a mover that is one mesh is hidden by its own batching)
      if (cull) {
        r.matrixWorldAutoUpdate = false;
        _sphere.center.copy(r.position);
        if (r.parent !== root) _sphere.center.applyMatrix4(r.parent.matrixWorld);
        _sphere.radius = reach;
        if (far) {
          // A few units of hysteresis so one walking back and forth on the
          // edge doesn't flicker
          const lim = c._farHidden ? far - 4 : far;
          if (_sphere.center.distanceToSquared(_camPos) > lim * lim) { _hideFar(c, r); continue; }
          if (c._farHidden) _showFar(c);
        }
        if (!_frustum.intersectsSphere(_sphere)) { _sleep(c, r, root); continue; }
      } else if (c._farHidden) _showFar(c);
      if (c._asleep) _wake(c, r, root);
      if (!rigid || r.parent !== root || !cull || _moved(c, r)) r.updateMatrixWorld(true);
      for (const p of _parts(c, r)) {
        if (!p.visible && !p.userData.batched) continue; // hidden by someone else
        if (!p.geometry.boundingSphere) p.geometry.computeBoundingSphere();
        p.visible = false;
        p.userData.batched = true;
        if (cull && p.frustumCulled) {
          _sphere.copy(p.geometry.boundingSphere).applyMatrix4(p.matrixWorld);
          if (!_frustum.intersectsSphere(_sphere)) continue;
        }
        const b = _batchFor(p, root);
        b.im.setMatrixAt(b.n++, p.matrixWorld);
      }
    }
  }
  for (const [key, b] of _batches) {
    if (b.n || !cull) b.idle = 0;
    else if (++b.idle >= 60) {
      b.im.removeFromParent();
      b.im.dispose();
      b.im = null; // (a part that still points here asks again)
      _batches.delete(key);
      continue;
    }
    b.im.count = b.n;
    b.im.visible = b.n > 0 || !cull;
    if (b.n) uploadFirst(b.im.instanceMatrix, b.n);
  }
}
// (rigid: nothing in it moves by itself, a car. At a red light, or far off where it is moved every few frames, its matrices are still last frame's)
function _moved(c, r) {
  const p = r.position, q = r.quaternion, s = r.scale, a = c._stood;
  if (a && a[0] === p.x && a[1] === p.y && a[2] === p.z && a[3] === q.x && a[4] === q.y && a[5] === q.z && a[6] === q.w && a[7] === s.x && a[8] === s.y) return false;
  const b = a || (c._stood = new Float64Array(9)); b[0] = p.x; b[1] = p.y; b[2] = p.z; b[3] = q.x; b[4] = q.y; b[5] = q.z; b[6] = q.w; b[7] = s.x; b[8] = s.y; return true;
}
/** Upload a rewritten instance attribute's first n entries, not all it has room for. */
export function uploadFirst(attr, n) {
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, n * attr.itemSize);
  attr.needsUpdate = true;
}
/** Upload entries from .. to - 1 of an instance attribute written here and there. One range, grown over all that was written
 *  since the last upload: three clears it only as it sends, and a mesh out of sight sends nothing until it is drawn again.
 *  Marked whole meanwhile (needsUpdate and no range: the replay putting things back, kaijuCam/tape.js), it goes whole. A first
 *  upload, or one after a lost context, is of everything whatever the ranges say. */
export function uploadSpan(attr, from, to) {
  if (attr.onUploadCallback !== _sent) { attr.onUploadCallback = _sent; attr._sentV = 0; } // (marked before it was ours: whole, once)
  const R = attr.updateRanges;
  let a = from * attr.itemSize, b = to * attr.itemSize;
  if (attr._sentV === attr.version) { R.length = 0; attr.addUpdateRange(a, b - a); } else if (R.length) {
    for (const r of R) { a = Math.min(a, r.start); b = Math.max(b, r.start + r.count); }
    R.length = 1; R[0].start = a; R[0].count = b - a;
  }
  attr.needsUpdate = true;
}
function _sent() { this._sentV = this.version; this.updateRanges.length = 0; } // (three: just sent. Its first upload leaves the ranges standing)

// Far movers: their batched parts just aren't added; the meshes drawn on
// their own (skinned civilians, transparent glass) are hidden here and
// shown again on return. Only meshes this hid are restored.
function _hideFar(c, r) {
  if (c._farHidden) return;
  c._farHidden = [];
  r.traverse((o) => { if (o.isMesh && o.visible && !o.userData.batched) { o.visible = false; o.userData.kcSleep = true; c._farHidden.push(o); } });
}
function _showFar(c) {
  for (const o of c._farHidden) { o.visible = true; o.userData.kcSleep = false; }
  c._farHidden = null;
}

// Out of view: everything under the root hidden, so neither the draw list nor the shadow pass
// walks it (the batched parts are drawn by their batches). A root that is itself a mesh of its own
// (the procedural debris boxes) has only its matrix to keep.
function _sleep(c, r, root) {
  if (r.isMesh && !r.userData.batched) { r.updateMatrixWorld(true); return; }
  if (c._asleep) return;
  c._asleep = [];
  for (const o of r.children) if (o.visible) { o.visible = false; o.userData.kcSleep = true; c._asleep.push(o); } // (kcSleep: Kaiju Cam tapes it as there)
  if (!r.isMesh) root.rest?.sleep(r); // (nor is the root itself asked: renderPerf.js)
}
function _wake(c, r, root) {
  root.rest?.wake(r);
  for (const o of c._asleep) { o.visible = true; o.userData.kcSleep = false; }
  c._asleep = null;
}

const _carRoot = (c) => c.root;
/** Cars only (the START shader prewarm's staged traffic). */
export function batchCars(cars, root, camera, cull = true) { batchMovers([[cars, _carRoot]], root, camera, cull); }

/** Scene ownership ends on replay/level change. Geometry and materials belong
 * to the source actors/templates; only the batch's instance buffers are ours. */
export function resetMoverBatches() {
  for (const b of _batches.values()) {
    b.im.removeFromParent();
    b.im.dispose();
    b.im = null;
  }
  _batches.clear();
}
