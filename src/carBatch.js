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
// The skinned pedestrians of a desktop crowd have a batch of their own: see
// "Skinned crowds".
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
 *  sets: [[items, rootOf, reach, far], ...] (rootOf(item) -> its root Object3D;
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
  for (const w of _crowds.values()) w.n = 0;
  if (cull) {
    camera.updateMatrixWorld();
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_pm);
    _camPos.setFromMatrixPosition(camera.matrixWorld);
  }
  for (const [items, rootOf, reach = 12, far = 0] of sets) {
    if (!items) continue;
    for (const c of items) {
      const r = rootOf(c);
      if (c.dead || !r.parent || !r.visible) continue;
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
        if (!_frustum.intersectsSphere(_sphere)) { _sleep(c, r); continue; }
      } else if (c._farHidden) _showFar(c);
      if (c.crowd && _addToCrowd(c, r, root)) continue;
      if (c._asleep) _wake(c);
      r.updateMatrixWorld(true);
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
  for (const w of _crowds.values()) _showCrowd(w);
}
/** Upload a rewritten instance attribute's first n entries, not all it has room for. */
export function uploadFirst(attr, n) {
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, n * attr.itemSize);
  attr.needsUpdate = true;
}

// Far movers: their batched parts just aren't added; the meshes drawn on
// their own (skinned civilians, transparent glass) are hidden here and
// shown again on return. Only meshes this hid are restored.
function _hideFar(c, r) {
  if (c._farHidden) return;
  c._farHidden = [];
  r.traverse((o) => { if (o.isMesh && o.visible && !o.userData.batched) { o.visible = false; c._farHidden.push(o); } });
}
function _showFar(c) {
  for (const o of c._farHidden) o.visible = true;
  c._farHidden = null;
}

// Out of view: everything under the root hidden, so neither the draw list nor the shadow pass
// walks it (the batched parts are drawn by their batches). A root that is itself a mesh of its own
// (the procedural debris boxes) has only its matrix to keep.
function _sleep(c, r) {
  if (r.isMesh && !r.userData.batched) { r.updateMatrixWorld(true); return; }
  if (c._asleep) return;
  c._asleep = [];
  for (const o of r.children) if (o.visible) { o.visible = false; c._asleep.push(o); }
}
function _wake(c) {
  for (const o of c._asleep) o.visible = true;
  c._asleep = null;
}

// ---- Skinned crowds ----
// A hundred pedestrians are clones of one rigged model: the same geometry, material and 24 bones, in
// a hundred poses. One by one that is a draw, a bone texture upload and ~28 scene nodes' world
// matrices each, every frame (47 of them in view in Tokyo: 0.5 ms of a 3.3 ms frame). A mover with
// `crowd` set is drawn instead in one instanced draw for the lot: three's own skinning shader, over
// one bone texture with a row for each. Bones are posed in the mover's own frame and its root's
// matrix is the instance matrix, so a pose is worked out when its mixer has moved, not every frame
// (far pedestrians: every fourth).
const _crowds = new Map(); // `${geometry.id}:${material.id}` -> crowd
const _chain = [];
function _crowdFor(skin) {
  const key = skin.geometry.id + ':' + skin.material.id;
  let w = _crowds.get(key);
  if (!w) {
    const bones = skin.skeleton.bones.length, material = skin.material.clone();
    w = { key, skin, bones, n: 0, im: null, rows: null, texs: new Map(), uniforms: { boneTexture: { value: null }, bindMatrix: { value: skin.bindMatrix.clone() }, bindMatrixInverse: { value: new THREE.Matrix4() } }, material };
    material.defines = { ...material.defines, USE_SKINNING: '' }; // (three only sets it for a SkinnedMesh)
    const src = skin.material;
    material.onBeforeCompile = (shader, renderer) => {
      src.onBeforeCompile(shader, renderer);
      Object.assign(shader.uniforms, w.uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <skinning_pars_vertex>',
        THREE.ShaderChunk.skinning_pars_vertex.replace('int( i ) * 4', `( gl_InstanceID * ${bones} + int( i ) ) * 4`));
    };
    material.customProgramCacheKey = () => 'crowd' + bones + src.customProgramCacheKey();
    _growCrowd(w, 64);
    _crowds.set(key, w);
  }
  return w;
}
function _growCrowd(w, cap) {
  const old = w.im, im = new THREE.InstancedMesh(w.skin.geometry, w.material, cap);
  im.count = w.n;
  im.frustumCulled = false; // only those in view are in it
  im.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  im.matrixAutoUpdate = false;
  im.castShadow = false; im.receiveShadow = w.skin.receiveShadow;
  im.raycast = () => {};
  im.userData.carBatch = im.userData.crowdBatch = true;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const rows = new Float32Array(cap * w.bones * 16);
  if (old) {
    im.instanceMatrix.array.set(old.instanceMatrix.array); rows.set(w.rows);
    if (old.parent) old.parent.add(im);
    old.removeFromParent(); old.dispose();
    for (const t of w.texs.values()) t.dispose();
    w.texs.clear();
  }
  w.im = im; w.rows = rows; w.cap = cap;
  w.uniforms.boneTexture.value = _crowdTex(w, 16);
}
/** The bone texture of the first n rows' power of two: what a small crowd uploads is small. */
function _crowdTex(w, n) {
  let size = 16;
  while (size < n) size *= 2;
  let t = w.texs.get(size);
  if (!t) w.texs.set(size, t = new THREE.DataTexture(w.rows.subarray(0, size * w.bones * 16), w.bones * 4, size, THREE.RGBAFormat, THREE.FloatType));
  return t;
}
/** The crowd's mesh for items (built and shown in `parent` if it is not yet), for a shader prewarm
 *  that links what it finds in the scene. */
export function stageCrowd(items, rootOf, parent) {
  for (const c of items) {
    const rig = c.crowd && _rigOf(c, rootOf(c));
    if (!rig) continue;
    const im = _crowdFor(rig.skin).im;
    if (im.parent !== parent) parent.add(im);
    return;
  }
}
/** c's skinned mesh, and every node its bones hang from, parents first. False: not a crowd's. */
function _rigOf(c, r) {
  if (c._rig !== undefined) return c._rig;
  const skins = [];
  let others = 0;
  r.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); else if (o.isMesh) others++; });
  const skin = skins[0];
  if (skins.length !== 1 || others || Array.isArray(skin.material) || skin.material.transparent) return (c._rig = false);
  const nodes = [], up = [], at = new Map();
  const add = (o) => {
    let i = at.get(o);
    if (i === undefined) { const p = o.parent === r ? -1 : add(o.parent); at.set(o, i = nodes.length); nodes.push(o); up.push(p); }
    return i;
  };
  const bones = skin.skeleton.bones.map(add);
  return (c._rig = { skin, nodes, up, bones, posed: NaN, pose: new Float32Array(bones.length * 16) });
}
function _addToCrowd(c, r, root) {
  const rig = _rigOf(c, r);
  if (!rig) return false;
  const { skin } = rig;
  _sleep(c, r); // its own meshes and bones stay hidden, in view or not
  if (rig.posed !== c.mixer.time) {
    rig.posed = c.mixer.time;
    const { nodes, up, bones, pose } = rig, inv = skin.skeleton.boneInverses;
    for (let i = 0; i < nodes.length; i++) {
      const o = nodes[i], m = _chain[i] || (_chain[i] = new THREE.Matrix4());
      m.compose(o.position, o.quaternion, o.scale);
      if (up[i] >= 0) m.premultiply(_chain[up[i]]);
    }
    for (let i = 0; i < bones.length; i++) _pm.multiplyMatrices(_chain[bones[i]], inv[i]).toArray(pose, i * 16);
  }
  r.updateMatrix();
  if (r.parent === root) r.matrixWorld.copy(r.matrix); else r.matrixWorld.multiplyMatrices(r.parent.matrixWorld, r.matrix);
  const w = _crowdFor(skin);
  if (w.n === w.cap) _growCrowd(w, w.cap * 2);
  if (w.im.parent !== root) root.add(w.im);
  w.rows.set(rig.pose, w.n * w.bones * 16);
  w.im.setMatrixAt(w.n++, r.matrixWorld);
  return true;
}
function _showCrowd(w) {
  w.im.count = w.n;
  w.im.visible = w.n > 0;
  if (!w.n) return;
  uploadFirst(w.im.instanceMatrix, w.n);
  (w.uniforms.boneTexture.value = _crowdTex(w, w.n)).needsUpdate = true;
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
  for (const w of _crowds.values()) { w.im.removeFromParent(); w.n = w.im.count = 0; } // (its model and program are the next run's too)
}
