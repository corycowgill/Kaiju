// Kaiju Cam's tape: a reversible record of everything a Havoc run draws, so the run can be
// played back afterwards in the very scene it was played in, from any camera, forwards,
// backwards and in slow motion, with no second simulation (Rapier's contacts and the
// game's dice would never fall the same way twice).
//
// Twenty times a second the tape notes what changed since the last sample, each change as
// its value before and after:
//  - nodes: an object's local matrix (or world matrix, for the ones the game places by
//    hand), whether it is visible, an instanced mesh's count; and every node the run adds
//    to the scene or takes out of it, with its parent and place;
//  - arrays: instanced matrices and colours (the city's buildings, rubble, scorch marks...),
//    the index and vertex arrays of the meshes made during the run, a structure's cell mask,
//    an effect card's data: only the runs of numbers that changed;
//  - looks: which geometry, material and instance buffer a pooled mesh uses, a material's
//    opacity and colours and its numeric uniforms, a light's strength and colour, an effect
//    sprite's numbers;
//  - channels: whatever else the game hands it (getters and setters of plain numbers).
// Played forwards a sample applies its "after" values, backwards its "before" ones, so the
// scene can be wound back to the start of the run and forward again to any moment, and in
// between two samples the matrices are blended so slow motion stays smooth.
//
// Memory: about 10-40 MB a minute in a rampage. Past the budget the oldest seconds are let
// go (the replay then starts later in the run).

import * as THREE from 'three';

const OP_NODE = 1, OP_ADD = 2, OP_REM = 3, OP_ARR = 4, OP_VEC = 5;
const PIECE_MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'], PIECE_NUMS = ['opacity', 'emissiveIntensity', 'roughness', 'metalness', 'envMapIntensity', 'aoMapIntensity'];
const NODE_LEN = 18;               // the comparison: position, rotation, scale (or a matrix 16), visible, instance count
const NODE_PAY = 12;               // what is kept: position 3, rotation 4, scale 3, visible, instance count
const FAR2 = 260 * 260;            // a top-level node further than this from the kaiju is sampled a quarter as often
const FORM_LOCAL = 0, FORM_WORLD = 1;
const fround = Math.fround;

class Grow {
  constructor(T, n) { this.T = T; this.a = new T(n); this.n = 0; }
  room(k) { if (this.n + k > this.a.length) { let m = this.a.length * 2; while (m < this.n + k) m *= 2; const b = new this.T(m); b.set(this.a.subarray(0, this.n)); this.a = b; } }
  push(v) { if (this.n >= this.a.length) this.room(1); this.a[this.n++] = v; }
  take() { return this.a.slice(0, this.n); }
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _row2 = new Float32Array(NODE_PAY), _trs = new Float32Array(NODE_PAY);
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();

/**
 * opts: { rate (samples / s, 20), budget (bytes, 220 MB), excluded(node) -> true for nodes
 *   the game redraws from other state every frame (batched cars, culled rubble) }
 */
export function createTape(opts = {}) {
  const rate = opts.rate || 20;
  let budget = opts.budget || 220e6;
  const excludedFn = opts.excluded || (() => false);
  const keepBones = opts.keepBones || (() => false), whole = !!opts.whole;
  const focus = opts.focus || (() => null);           // () -> {x, z}: the kaiju (near it everything is sampled every time)   // (root) -> true: record this skeleton bone by bone (the player's kaiju)
  let scene = null, recording = false;

  // ---- what is tracked
  const nodes = [];      // id -> { o, sh: Float32Array(NODE_LEN), form, live, hot, dyn, look }
  const liveIds = [];    // the ids of the nodes now in the scene (nodes keeps a place for every one there ever was: 160,000 by the sixth wave)
  // (id -> does it have to be asked this sample at all: 0 yes, 1 it lies still and waits for its turn, 2 never, 3 traffic, every
  // fourth. One small number each beside the next, so that the thousands passed over are not fetched from all over the memory)
  const REST = 1, NEVER = 2, TRAFFIC = 3;
  let rest = new Uint8Array(16384);
  const enlist = (r, id) => { if (!r.listed) { r.listed = true; liveIds.push(id); } };
  const watched = [];    // the ids of the arrays to look at: not those of a mesh that is out of the scene
  const watch = (A, id) => { if (!A.listed) { A.listed = true; watched.push(id); } };
  const arrays = [];     // id -> { get(): TypedArray|null, ver(): number, sh: Float32Array, onApply(), interp }
  // (id -> what has the version of an array, and the version it had when it was last found untouched and its owner in the scene,
  // else -1: the many that lie still are asked for this one number and no more)
  const verOf = [], still = [];
  const newArray = (A, o = null) => { arrays.push(A); verOf.push(o); still.push(-1); };
  const arrayOf = new Map();   // a typed-array holder (attribute / texture / fx / custom) -> array id
  const vecs = [];       // id -> { size, get(out), set(v), sh: Float32Array }
  const refs = [null];   // id -> object (geometries, materials, attributes, textures), 0 = null
  const refId = new Map();
  const ref = (o) => { if (!o) return 0; let i = refId.get(o); if (i === undefined) { i = refs.length; refs.push(o); refId.set(o, i); } return i; };
  const refAs = (o, was) => (o && refs[was] === o ? was : ref(o)); // (nearly always what it was when last noted down: no need to look its number up)
  const looks = new Map();  // material / carve-uniform holder / fx -> vec id

  // ---- the record
  const ticks = [];      // { t, I: Int32Array, F: Float32Array }
  let first = 0;         // the oldest tick still held
  let bytes = 0, nextT = 0, lastT = 0;
  let I = new Grow(Int32Array, 4096), F = new Grow(Float32Array, 65536);
  let structural = 0;    // ops already in I (adds / removes) this tick
  // A sample is taken in one frame and written out in the next (sample, finish): what comes and goes between the two is
  // noted on a page of its own, the next sample's
  let open = false, openT = 0, openI = new Grow(Int32Array, 4096), openF = new Grow(Float32Array, 65536);
  const lateId = [], lateCur = [];   // the arrays still to be compared, as they stood when the sample was taken
  let arena = new ArrayBuffer(1 << 18), used = 0;

  // ---- playback state
  let cursor = 0;        // ticks applied (state = after tick cursor-1)
  let blended = -1;      // a tick whose blend is in the scene (undo before moving)

  // ================================================================== registering
  function regNode(o, dyn) {
    if (o.__kcid !== undefined) { const r = nodes[o.__kcid]; if (r && r.o === o) return r; }
    if (excludedFn(o)) { o.__kcx = true; return null; }
    const r = { o, sh: new Float32Array(NODE_LEN), trs: new Float32Array(NODE_PAY), auto: o.matrixAutoUpdate, form: FORM_LOCAL, live: true, hot: 0, dyn, look: -1, deps: null, skip: false, mat: null, mask: null, mx: null, el: null, mark: !!o.userData?.kcMinor };
    r.form = !o.matrixAutoUpdate && o.matrixWorldAutoUpdate === false ? FORM_WORLD : FORM_LOCAL;
    o.__kcid = nodes.length; nodes.push(r); enlist(r, o.__kcid);
    if (nodes.length > rest.length) { const b = new Uint8Array(rest.length * 2); b.set(rest); rest = b; }
    readNode(r, r.sh); readTRS(r, r.trs);
    _label = (o.name || o.type) + '#' + o.__kcid;
    if (dyn || o.isLight || o.isFxMesh) regLook(r);
    if (o.isInstancedMesh) { ownAttr(r, o.instanceMatrix, true, dyn); if (o.instanceColor) ownAttr(r, o.instanceColor, false, dyn); }
    return r;
  }
  /** The buffer of an instanced mesh the run made: looked at only while that mesh is in the scene (one two meshes share: always) */
  function ownAttr(r, attr, interp, dyn) {
    const had = arrayOf.get(attr);
    regAttr(attr, interp);
    const id = arrayOf.get(attr), A = id >= 0 ? arrays[id] : null;
    if (!A) return;
    if (had !== undefined) { if (A.owner && A.owner === r) return; A.owner = null; watch(A, id); return; }
    if (dyn) { A.owner = r; (r.own || (r.own = [])).push(id); }
  }
  function regTree(o, dyn) {
    if (o.__kcx || excludedFn(o)) { o.__kcx = true; return; }
    const r = regNode(o, dyn);
    if (r) r.live = true;
    for (const c of o.children) regTree(c, dyn);
  }
  function setLive(o, live) {
    if (o.__kcx) return;
    const r = o.__kcid !== undefined ? nodes[o.__kcid] : null;
    if (r && r.o === o) { r.live = live; rest[o.__kcid] = 0; if (live) { r.hot = 40; r.fresh = true; enlist(r, o.__kcid); if (r.own) for (const id of r.own) if (arrays[id]) watch(arrays[id], id); } else if (r.own) for (const id of r.own) still[id] = -1; }
    for (const c of o.children) setLive(c, live);
  }
  /** An attribute / typed array to diff by version */
  let _label = '';
  function regAttr(attr, interp) {
    if (!attr || !attr.array || arrayOf.has(attr)) return;
    const id = arrays.length;
    newArray({ label: _label + (attr.isInstancedBufferAttribute ? ':inst' : ':attr') + attr.array.length, attr,
      get: () => attr.array, ver: () => attr.version, v: attr.version, sh: attr.array.slice(), interp: !!interp,
      onApply: () => { attr.clearUpdateRanges?.(); attr.needsUpdate = true; },
    }, attr);
    arrayOf.set(attr, id); watch(arrays[id], id);
  }
  function regTexture(tex) {
    if (!tex || !tex.isDataTexture || !tex.image?.data || arrayOf.has(tex)) return;
    const id = arrays.length;
    newArray({ get: () => tex.image.data, ver: () => tex.version, v: tex.version, sh: tex.image.data.slice(), interp: false, onApply: () => { tex.needsUpdate = true; } }, tex);
    arrayOf.set(tex, id); watch(arrays[id], id);
  }
  // A geometry made during the run: its index (pooled pieces reuse theirs for the next piece)
  // and its small vertex arrays (an effect's ribbon). A big vertex array (a baked wreck, a
  // building's rooms) is made once and never changed: no copy of it is kept.
  // (r: the node that draws it. While that one is out of the scene its arrays are not looked at; drawn by a second, always)
  const geoOf = new Map();
  function regGeometry(g, r = null) {
    if (!g) return;
    if (arrayOf.has(g)) {
      const G = geoOf.get(g);
      if (G && G.r !== r) { geoOf.delete(g); for (const id of G.ids) if (arrays[id]) { arrays[id].owner = null; watch(arrays[id], id); } }
      return;
    }
    arrayOf.set(g, -1);
    const from = arrays.length;
    regVerts(g);
    if (!r || arrays.length === from) return;
    const ids = []; for (let id = from; id < arrays.length; id++) { arrays[id].owner = r; ids.push(id); (r.own || (r.own = [])).push(id); }
    geoOf.set(g, { r, ids });
  }
  function regVerts(g) {
    if (g.userData?.rooms?.g === g || g.userData?.kcOnce) return;   // (a building's rooms: made once, and again from their recipe when shown: city.js)
    if (g.index) regAttr(g.index, false);
    for (const k in g.attributes) { const a = g.attributes[k]; if (a.isInterleavedBufferAttribute || !a.array || a.array.length > 6000) continue; regAttr(a, false); }
  }
  /** A plain-number channel: get(out, was) fills out (size numbers; was: as they were last noted down), set(v) puts them back */
  function regVec(size, get, set) {
    const id = vecs.length, sh = new Float32Array(size);
    get(sh, sh);
    vecs.push({ size, get, set, sh });
    return id;
  }

  // What a mesh / light / sprite looks like: [geometry, material, instance buffer, draw range,
  // light numbers]; its material's numbers and an effect card's are channels of their own
  function regLook(r) {
    const o = r.o;
    const size = 8;
    r.look = regVec(size, (out, was) => {
      out[0] = refAs(o.geometry || null, was[0]); out[1] = refAs(Array.isArray(o.material) ? null : o.material || null, was[1]);
      out[2] = o.isInstancedMesh ? refAs(o.instanceMatrix, was[2]) : 0;
      const dr = o.geometry?.drawRange; out[3] = dr ? dr.start : 0; out[4] = dr ? (dr.count === Infinity ? -1 : dr.count) : 0;
      if (o.isLight) { out[5] = o.intensity; out[6] = o.color ? o.color.getHex() : 0; out[7] = o.distance || 0; }
      else { out[5] = o.castShadow ? 1 : 0; out[6] = 0; out[7] = 0; }
    }, (v) => {
      if (o.isMesh || o.isPoints || o.isLine) {
        const g = refs[v[0]], m = refs[v[1]];
        if (g && o.geometry !== g) o.geometry = g;
        if (m && o.material !== m) o.material = m;
        if (o.isInstancedMesh && v[2]) { const a = refs[v[2]]; if (a && o.instanceMatrix !== a) o.instanceMatrix = a; }
        if (o.geometry?.drawRange) { o.geometry.drawRange.start = v[3]; o.geometry.drawRange.count = v[4] < 0 ? Infinity : v[4]; }
        if (!o.isLight) o.castShadow = v[5] > 0.5;
      }
      if (o.isLight) { o.intensity = v[5]; o.color?.setHex(v[6]); if ('distance' in o) o.distance = v[7]; }
    });
    vecs[r.look].refs = 3;   // (its first three numbers are places in refs)
    r.deps = [r.look];
    seeLook(o, r);
  }
  // The things a look points at get channels of their own when first seen
  function seeLook(o, r) {
    if (o.geometry && r.dyn) { r.geo = o.geometry; regGeometry(o.geometry, r); }
    const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of ms) { regMaterial(m); _dep(r, looks.get(m)); }
    if (o.userData?.carve) { regCarve(o.userData.carve); _dep(r, looks.get(o.userData.carve)); }
    if (o.isFxMesh && o.fx) { regFx(o); _dep(r, looks.get(o.fx)); for (const a of fxArrays.get(o.fx) || []) _depA(r, a); }
    if (o.isInstancedMesh) { ownAttr(r, o.instanceMatrix, true, r.dyn); if (o.instanceColor) ownAttr(r, o.instanceColor, false, r.dyn); }
  }
  const fxArrays = new Map();
  function _dep(r, id) { if (id !== undefined && id >= 0 && !r.deps.includes(id)) r.deps.push(id); }
  function _depA(r, id) { (r.arrs || (r.arrs = [])).includes(id) || r.arrs.push(id); }
  function regMaterial(m) {
    if (!m || looks.has(m)) return;
    // the numbers a material animates: opacity, colours, emissive, and its numeric uniforms
    const U = m.uniforms ? Object.entries(m.uniforms).filter(([, u]) => u && _numLen(u.value) > 0) : [];
    // (a broken building's pieces: their materials go round from one building to the next (city.js _stMat), pictures and
    // all. Not told of it, a replay hung the later building's walls on the one that fell first: shop fronts up a tower)
    if (m.userData?.stDepth) { regPieceMaterial(m); return; }
    let size = 9; for (const [, u] of U) size += _numLen(u.value);
    const id = regVec(size, (out) => {
      out[0] = m.opacity; out[1] = m.visible ? 1 : 0;
      out[2] = m.color ? m.color.r : 0; out[3] = m.color ? m.color.g : 0; out[4] = m.color ? m.color.b : 0;
      out[5] = m.emissive ? m.emissive.r : 0; out[6] = m.emissive ? m.emissive.g : 0; out[7] = m.emissiveIntensity ?? 0; out[8] = m.emissive ? m.emissive.b : 0;
      let k = 9; for (const [, u] of U) k = _numGet(u.value, out, k);
    }, (v) => {
      m.opacity = v[0]; m.visible = v[1] > 0.5;
      if (m.color) m.color.setRGB(v[2], v[3], v[4]);
      if (m.emissive) { m.emissive.r = v[5]; m.emissive.g = v[6]; m.emissive.b = v[8]; }
      if (m.emissiveIntensity !== undefined) m.emissiveIntensity = v[7];
      let k = 9; for (const [, u] of U) k = _uSet(u, v, k);
    });
    looks.set(m, id);
    if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value?.isDataTexture) regTexture(u.value);
  }
  function regPieceMaterial(m) {
    const T = PIECE_MAPS.length, N = PIECE_NUMS.length;
    const id = regVec(T + N + 9, (out, was) => {
      for (let i = 0; i < T; i++) out[i] = refAs(m[PIECE_MAPS[i]] || null, was[i]);
      for (let i = 0; i < N; i++) out[T + i] = m[PIECE_NUMS[i]] ?? 0;
      const k = T + N, c = m.color, e = m.emissive, n = m.normalScale;
      out[k] = m.visible ? 1 : 0; out[k + 1] = c ? c.r : 0; out[k + 2] = c ? c.g : 0; out[k + 3] = c ? c.b : 0;
      out[k + 4] = e ? e.r : 0; out[k + 5] = e ? e.g : 0; out[k + 6] = e ? e.b : 0; out[k + 7] = n ? n.x : 0; out[k + 8] = n ? n.y : 0;
    }, (v) => {
      for (let i = 0; i < T; i++) { const t = refs[v[i]] || null; if (t && m[PIECE_MAPS[i]]) m[PIECE_MAPS[i]] = t; } // (which maps it has never changes: city.js _pieceKey)
      for (let i = 0; i < N; i++) if (m[PIECE_NUMS[i]] !== undefined) m[PIECE_NUMS[i]] = v[T + i];
      const k = T + N;
      m.visible = v[k] > 0.5; m.color?.setRGB(v[k + 1], v[k + 2], v[k + 3]); m.emissive?.setRGB(v[k + 4], v[k + 5], v[k + 6]); m.normalScale?.set(v[k + 7], v[k + 8]);
    });
    vecs[id].refs = T;
    looks.set(m, id);
  }
  function regCarve(U) {
    if (looks.has(U)) return;
    const keys = Object.keys(U).filter((k) => _numLen(U[k].value) > 0);
    let size = 2; for (const k of keys) size += _numLen(U[k].value);
    const id = regVec(size, (out, was) => {
      out[0] = refAs(U.uCarveMask?.value || null, was[0]); out[1] = refAs(U.uCarveBend?.value || null, was[1]);
      let i = 2; for (const k of keys) i = _numGet(U[k].value, out, i);
    }, (v) => {
      if (U.uCarveMask) U.uCarveMask.value = refs[v[0]] || null;
      if (U.uCarveBend) U.uCarveBend.value = refs[v[1]] || null;
      let i = 2; for (const k of keys) i = _uSet(U[k], v, i);
    });
    vecs[id].refs = 2;
    looks.set(U, id);
    if (U.uCarveMask?.value) regTexture(U.uCarveMask.value);
    if (U.uCarveBend?.value) regTexture(U.uCarveBend.value);
  }
  function regFx(o) {
    const fx = o.fx;
    if (looks.has(fx)) return;
    const keys = Object.keys(fx).filter((k) => typeof fx[k] === 'number');
    const id = regVec(Math.max(1, keys.length), (out) => { for (let i = 0; i < keys.length; i++) out[i] = fx[keys[i]]; },
      (v) => { for (let i = 0; i < keys.length; i++) fx[keys[i]] = v[i]; });
    looks.set(fx, id);
    for (const k of Object.keys(fx)) {
      const a = fx[k];
      if (ArrayBuffer.isView(a) && !arrayOf.has(a)) {
        const aid = arrays.length;
        newArray({ get: () => fx[k], ver: null, v: 0, sh: Float32Array.from(a), interp: false, onApply: () => {}, due: true });
        arrayOf.set(a, aid);
        (fxArrays.get(fx) || fxArrays.set(fx, []).get(fx)).push(aid);
      }
    }
  }

  // ================================================================== reading nodes
  // What a node is compared by: its own position / rotation / scale when three composes its
  // matrix, else the matrix the game set; with whether it shows and an instanced mesh's count
  function readNode(r, out) {
    const o = r.o;
    if (r.auto) {
      const p = o.position, q = o.quaternion, sc = o.scale;
      out[0] = p.x; out[1] = p.y; out[2] = p.z; out[3] = q.x; out[4] = q.y; out[5] = q.z; out[6] = q.w; out[7] = sc.x; out[8] = sc.y; out[9] = sc.z;
      for (let i = 10; i < 16; i++) out[i] = 0;
    } else {
      const e = (r.form === FORM_WORLD ? o.matrixWorld : o.matrix).elements;
      for (let i = 0; i < 16; i++) out[i] = e[i];
    }
    out[16] = o.visible || o.userData?.kcSleep ? 1 : 0;
    out[17] = o.isInstancedMesh ? o.count : 0;
    return out;
  }
  /** Is it as it was last read? (Asked of thousands a sample, and nearly all of them are: nothing is copied for it. The
   *  numbers are rounded as the record's are, one that is not a number is never the same) */
  function same(r) {
    const o = r.o, sh = r.sh;
    if (r.auto) {
      const p = o.position, q = o.quaternion, sc = o.scale;
      if (sh[0] !== fround(p.x) || sh[1] !== fround(p.y) || sh[2] !== fround(p.z) || sh[3] !== fround(q.x) || sh[4] !== fround(q.y) || sh[5] !== fround(q.z) || sh[6] !== fround(q.w) || sh[7] !== fround(sc.x) || sh[8] !== fround(sc.y) || sh[9] !== fround(sc.z)) return false;
    } else {
      const mx = r.form === FORM_WORLD ? o.matrixWorld : o.matrix;
      if (r.mx !== mx) { r.mx = mx; r.el = mx.elements; } // (a matrix keeps its row of numbers for life: two fetches from memory fewer)
      const e = r.el;
      for (let i = 0; i < 16; i++) if (sh[i] !== fround(e[i])) return false;
    }
    return sh[16] === (o.visible || o.userData?.kcSleep ? 1 : 0) && sh[17] === (o.isInstancedMesh ? fround(o.count) : 0);
  }
  // What is kept of it: position, rotation, scale, visible, count
  function readTRS(r, out) {
    const o = r.o;
    if (r.auto) { const p = o.position, q = o.quaternion, sc = o.scale; out[0] = p.x; out[1] = p.y; out[2] = p.z; out[3] = q.x; out[4] = q.y; out[5] = q.z; out[6] = q.w; out[7] = sc.x; out[8] = sc.y; out[9] = sc.z; }
    else { (r.form === FORM_WORLD ? o.matrixWorld : o.matrix).decompose(_p, _q, _s); out[0] = _p.x; out[1] = _p.y; out[2] = _p.z; out[3] = _q.x; out[4] = _q.y; out[5] = _q.z; out[6] = _q.w; out[7] = _s.x; out[8] = _s.y; out[9] = _s.z; }
    out[10] = o.visible || o.userData?.kcSleep ? 1 : 0;
    out[11] = o.isInstancedMesh ? o.count : 0;
    return out;
  }
  function writeNode(r, v) {
    const o = r.o;
    if (r.form === FORM_WORLD || !o.matrixAutoUpdate) {
      _p.set(v[0], v[1], v[2]); _q.set(v[3], v[4], v[5], v[6]); _s.set(v[7], v[8], v[9]);
      if (r.form === FORM_WORLD) { o.matrixWorld.compose(_p, _q, _s); if (!o.matrixAutoUpdate) o.matrix.copy(o.matrixWorld); }
      else { o.matrix.compose(_p, _q, _s); o.matrixWorldNeedsUpdate = true; }
    } else {
      o.position.set(v[0], v[1], v[2]); o.quaternion.set(v[3], v[4], v[5], v[6]); o.scale.set(v[7], v[8], v[9]);
    }
    o.visible = v[10] > 0.5;
    if (o.isInstancedMesh) o.count = v[11];
  }

  // ================================================================== the hooks
  const O3 = THREE.Object3D.prototype;
  const _add = O3.add, _remove = O3.remove;
  function inScene(o) { for (let p = o; p; p = p.parent) if (p === scene) return true; return false; }
  /** The pooled parts below c (cards, ribbons, stones), put on the tape beside it. An effect takes its group out of the scene first and
   *  only then gives them back, and dresses it before it goes in: their own comings and goings were never seen, and every explosion
   *  and power that had ended before the run did was wound back to an empty group. */
  function parts(c, op) {
    c.traverse((o) => {
      const p = o.parent;
      if (o !== c && o.userData.poolKey && o.__kcid !== undefined && p.__kcid !== undefined) { I.push(op); I.push(o.__kcid); I.push(p.__kcid); I.push(p.children.indexOf(o)); structural++; }
    });
  }
  function hookAdd(...objs) {
    if (!recording || objs.length !== 1) return _add.apply(this, objs);
    const c = objs[0];
    if (!c || c === this || !c.isObject3D) return _add.call(this, c);
    const tracked = inScene(this) && !this.__kcx;
    _add.call(this, c);   // (three's add takes it off its old parent first: hookRemove logs that)
    if (tracked && c.parent === this && !c.__kcx && !excludedFn(c)) {
      regTree(c, true);
      setLive(c, true);
      const pr = regNode(this, false);
      if (pr && c.__kcid !== undefined) { I.push(OP_ADD); I.push(c.__kcid); I.push(pr.o.__kcid); I.push(this.children.length - 1); structural++; parts(c, OP_ADD); }
    }
    return this;
  }
  function hookRemove(...objs) {
    if (!recording || objs.length !== 1) return _remove.apply(this, objs);
    const c = objs[0];
    const idx = c ? this.children.indexOf(c) : -1;
    if (idx >= 0 && c.__kcid !== undefined && !c.__kcx && this.__kcid !== undefined && inScene(this)) {
      flushTree(c); parts(c, OP_REM);
      I.push(OP_REM); I.push(c.__kcid); I.push(this.__kcid); I.push(idx); structural++;
      setLive(c, false);
    }
    return _remove.call(this, c);
  }

  // ================================================================== recording
  /** Start recording the run in `scene` at run time t (seconds). */
  function start(sc, t) {
    clear();
    scene = sc;
    regTree(scene, false);
    for (const r of nodes) { r.dyn = false; const g = r.o.geometry; if (g?.index && (r.o.isMesh && !r.o.isInstancedMesh)) regAttr(g.index, false); }
    startArrays = arrays.length; startNodes = nodes.length; purgedAt = 0;
    recording = true;
    O3.add = hookAdd; O3.remove = hookRemove;
    AM.update = hookMixer;
    nextT = t; lastT = t;
  }

  // ---- animation players (the crowds, soldiers, mechs): their clips' times, not their bones
  const AM = THREE.AnimationMixer.prototype, _mixUpdate = AM.update;
  const mixers = new Map();   // mixer -> { vec, n }
  function hookMixer(dt) {
    if (recording && !mixers.has(this)) regMixer(this);
    return _mixUpdate.call(this, dt);
  }
  function regMixer(mx) {
    const root = mx.getRoot();
    if (!root?.isObject3D || keepBones(root)) { mixers.set(mx, null); return; }
    // its bones leave the node record: the clips pose them again on playback
    root.traverse((o) => { if (o.isBone) { o.__kcx = true; const r = o.__kcid !== undefined ? nodes[o.__kcid] : null; if (r && r.o === o) r.skip = true; } });
    const rec = { mx, n: -1, vec: -1 };
    mixers.set(mx, rec);
    mixRefresh(rec);
  }
  function mixRefresh(rec) {
    const acts = rec.mx._actions;
    if (acts.length === rec.n) return;
    rec.n = acts.length;
    const list = acts.slice();
    rec.vec = regVec(list.length * 3, (out) => {
      for (let i = 0; i < list.length; i++) { const a = list[i]; out[i * 3] = a.time; out[i * 3 + 1] = a.enabled && a.isRunning() ? a.getEffectiveWeight() : 0; out[i * 3 + 2] = a.timeScale; }
    }, (v) => {
      for (let i = 0; i < list.length; i++) { const a = list[i]; a.time = v[i * 3]; a.enabled = true; a.setEffectiveWeight(v[i * 3 + 1]); if (v[i * 3 + 1] > 0 && !a.isRunning()) a.play(); a.paused = true; }
      rec.dirty = true;
    });
  }
  function stop() {
    if (O3.add === hookAdd) O3.add = _add;
    if (O3.remove === hookRemove) O3.remove = _remove;
    if (AM.update === hookMixer) AM.update = _mixUpdate;
    // (a last sample of everything: the scene as the tape leaves it is its end)
    sample(lastT + 1 / rate, true);
    recording = false;
    if (I.n) flushTick(lastT);
    cursor = ticks.length;
  }

  let pace = 1; // (how much further apart the samples are than the rate says: kaijuCam.js, while the frames are long)
  let coldSlice = 0, stamp = 0, sampleNo = 0, spanOf = 1;
  /** Note a node's change since its last record; true when it changed */
  function nodeCheck(r, id) {
    if (same(r)) return false;
    readNode(r, r.sh); readTRS(r, _trs);
    I.push(OP_NODE); I.push(id); I.push(spanOf); I.push(0);
    r.lastTick = ticks.length + (open ? 1 : 0); // (the one still open has its place already)
    F.room(NODE_PAY * 2);
    F.a.set(r.trs, F.n); F.n += NODE_PAY; F.a.set(_trs, F.n); F.n += NODE_PAY;
    r.trs.set(_trs);
    return true;
  }
  /** A subtree about to leave the scene: what it did since the last sample is noted first
   *  (wound back, it comes back as it was when it went, not as it is now) */
  function flushTree(o) {
    if (o.__kcx) return;
    const id = o.__kcid, r = id !== undefined ? nodes[id] : null;
    if (r && r.o === o && r.live && !r.skip) {
      if (o.matrixAutoUpdate !== r.auto) { r.auto = o.matrixAutoUpdate; r.form = !r.auto && o.matrixWorldAutoUpdate === false ? FORM_WORLD : FORM_LOCAL; r.sh[0] = NaN; }
      spanOf = 1; nodeCheck(r, id);
      if (r.deps) for (const d of r.deps) vecCheck(d);
    }
    for (const c of o.children) flushTree(c);
  }
  function vecCheck(id) {
    const v = vecs[id];
    if (!v) return;
    const cur = v.cur || (v.cur = new Float32Array(v.size));
    v.get(cur, v.sh);
    let changed = false;
    for (let i = 0; i < v.size; i++) if (v.sh[i] !== cur[i]) { changed = true; break; }
    if (!changed) return;
    I.push(OP_VEC); I.push(id); I.push(v.size); I.push(0);
    F.room(v.size * 2); F.a.set(v.sh, F.n); F.n += v.size; F.a.set(cur, F.n); F.n += v.size;
    v.sh.set(cur);
  }
  const dueV = [], dueA = [], globalVecs = [];
  const groups = [], touched = []; // (what the game says it has written to, instead of being asked every sample: group / touch)
  function due(id) { const v = vecs[id]; if (v && v.stamp !== stamp) { v.stamp = stamp; dueV.push(id); } }
  /** Once a frame while recording, after the frame's simulation: takes a sample when it is due.
   *  All of it is read in that one frame (nodes, looks and arrays of one moment: a building's emptied slot and the wreck that
   *  took its place are never a frame apart); the comparing of the arrays, on copies, and the writing down wait for the next
   *  (finish). The tape is the same to the last number either way. (opts.whole: both halves at once, for the tests) */
  function sample(t, full = false) {
    if (!recording) return false;
    finish();
    if (t < nextT && !full) return false;
    const now = full || whole;
    nextT = Math.max(nextT + pace / rate, t + 0.5 * pace / rate);
    lastT = t;
    // nodes: the hot ones (changed lately) every sample, the rest a quarter at a time
    coldSlice = (coldSlice + 1) & 3;
    stamp++;
    dueV.length = 0; dueA.length = 0;
    sampleNo++;
    const fc = focus();
    const isFar = (o) => { if (!fc || o.parent !== scene) return false; const x = (o.matrixAutoUpdate ? o.position.x : o.matrix.elements[12]) - fc.x, z = (o.matrixAutoUpdate ? o.position.z : o.matrix.elements[14]) - fc.z; return x * x + z * z > FAR2; };
    for (const rec of mixers.values()) {
      if (!rec) continue;
      const root = rec.mx.getRoot();
      if (!root?.parent) continue;
      if (!full && isFar(root) && ((rec.vec & 3) !== coldSlice)) continue;
      mixRefresh(rec); due(rec.vec);
    }
    for (const id of globalVecs) { const v = vecs[id]; if (v?.ver) { const n = v.ver(); if (n === v.v) continue; v.v = n; } due(id); }
    const said = full ? groups : touched;
    for (const G of said) due(G.vec);
    let kept = 0;
    for (let j = 0, nLive = liveIds.length; j < nLive; j++) {
      const id = liveIds[j], w = rest[id];
      if (w !== 0 && (w === NEVER || (!full && (w === REST ? (id & 3) !== coldSlice : ((id + sampleNo) & 3) !== 0)))) { liveIds[kept++] = id; continue; }
      const r = nodes[id];
      if (!r || !r.live) { if (r) r.listed = false; continue; } // (it left: off the list)
      liveIds[kept++] = id;
      if (r.skip) { rest[id] = NEVER; continue; }
      // (what was there from the start and lies still waits for its turn: passed over before anything is asked of the object
      // itself. In a big city that is most of the scene, and asking cost 5 ms a sample)
      rest[id] = r.minor ? TRAFFIC : 0;
      if (!full && !r.dyn && !r.minor && r.hot <= 0 && !r.fresh && (id & 3) !== coldSlice) { rest[id] = REST; continue; }
      // (the traffic and the crowd: a quarter of the samples, an eighth far off; blended across the gap)
      // (what the run throws up - sprites, shards, the parts of a unit - every other sample; a piece of
      // a building and the kaiju itself, every one)
      const minor = r.minor || (r.mark ? (r.minor = true) : false), half = !minor && r.dyn && !r.o.userData?.carve && !r.o.userData?.kcFull;
      if (!full) {
        if (minor) { if (isFar(r.o) ? ((id + sampleNo) & 7) : ((id + sampleNo) & 3)) continue; }
        // (one just back in the scene: at once, or it slid in from where its last life ended)
        else if (half) { if (!r.fresh && (id + sampleNo) & 1) continue; }
        else if ((id & 3) !== coldSlice && (r.hot <= 0 || isFar(r.o))) continue;
      }
      spanOf = (minor || half) && !r.fresh ? Math.min(minor ? 8 : 2, Math.max(1, ticks.length - (r.lastTick ?? ticks.length - 1))) : 1;
      if (r.o.matrixAutoUpdate !== r.auto) {   // (it went from placed by three to placed by hand, or back)
        r.auto = r.o.matrixAutoUpdate; r.form = !r.auto && r.o.matrixWorldAutoUpdate === false ? FORM_WORLD : FORM_LOCAL; r.sh[0] = NaN;
      }
      r.fresh = false;
      if (nodeCheck(r, id) || (r.o.isLight && r.o.intensity > 0.05)) r.hot = 40; // (a lamp that stands still and dies down: it stayed lit)
      else if (r.hot > 0) r.hot--;
      if (r.hot <= 0 && !r.dyn && !minor) rest[id] = REST;
      // (a piece of a building that lies still looks as it did: now and then is enough. There are hundreds)
      if (r.look >= 0 && (r.hot > 0 || (r.dyn && (full || !r.o.userData?.carve || ((id + sampleNo) & 15) === 0)))) {
        const o = r.o, m = o.material, U = o.userData?.carve;
        // (new geometry, material or carve uniforms on a pooled mesh: track them from now. r.geo, r.mat, r.mask: the ones known already)
        if (r.dyn && o.geometry && r.geo !== o.geometry) { r.geo = o.geometry; regGeometry(o.geometry, r); }
        if (m && r.mat !== m && !Array.isArray(m)) { if (!looks.has(m)) { regMaterial(m); _dep(r, looks.get(m)); } r.mat = m; }
        if (U) { if (!looks.has(U)) { regCarve(U); _dep(r, looks.get(U)); } else if (U.uCarveMask?.value && r.mask !== U.uCarveMask.value) { regTexture(U.uCarveMask.value); if (arrayOf.has(U.uCarveMask.value)) r.mask = U.uCarveMask.value; } if (U.uCarveBend?.value && !arrayOf.has(U.uCarveBend.value)) regTexture(U.uCarveBend.value); }
        if (o.isInstancedMesh && !arrayOf.has(o.instanceMatrix)) regAttr(o.instanceMatrix, true);
        if (o.isFxMesh && o.fx && !looks.has(o.fx)) { regFx(o); _dep(r, looks.get(o.fx)); for (const a of fxArrays.get(o.fx) || []) _depA(r, a); }
        for (const d of r.deps) due(d);
        if (r.arrs) for (const a of r.arrs) if (arrays[a] && arrays[a].stamp !== stamp) { arrays[a].stamp = stamp; dueA.push(a); }
      }
    }
    liveIds.length = kept;
    // looks and other number channels: the ones in use
    for (const id of dueV) vecCheck(id);
    // arrays: the ones whose version moved, the effect cards in use, the game's own; as runs of changes
    kept = 0;
    // (the last sample looks at all of them: what was done to one out of the scene has to be on the tape, to be undone)
    if (full) for (let id = 0; id < arrays.length; id++) if (arrays[id] && !arrays[id].due) watch(arrays[id], id);
    for (let j = 0, nW = watched.length; j < nW; j++) {
      const id = watched[j], o = verOf[id];
      if (o && o.version === still[id]) { watched[kept++] = id; continue; }
      const A = arrays[id];
      if (!A || (!full && A.owner && !A.owner.live)) { if (A) A.listed = false; continue; }
      watched[kept++] = id;
      if (A.due) continue;   // (an effect card's: only while its sprite is in the scene, below)
      // (one that changes every sample and is not blended (colours, masks): every other sample)
      if (!full && !A.interp && (A.streak || 0) > 8 && ((id + sampleNo) & 1)) continue;
      if (A.ver) { const v = A.attr ? A.attr.version : A.ver(); if (v === A.v) { A.streak = 0; if (o && !full) still[id] = v; continue; } A.v = v; }
      compare(id, now);
    }
    watched.length = kept;
    for (const G of said) for (const id of G.arrs) compare(id, now);
    for (const G of touched) G.on = false;
    touched.length = 0;
    for (const id of dueA) compare(id, now); // (all of them: they are due in every second sample already, and half were always due in the one they were left out of)
    open = true; openT = t;
    [I, F, openI, openF] = [openI, openF, I, F];
    if (now || !openI.n) finish(); // (nothing moved: there may be no tick at all, and what is noted next has to know its number)
    return true;
  }
  /** The second half of a sample: its arrays compared, its tick written. (Whoever asks about the ticks comes through here first) */
  function finish() {
    if (!open) return;
    open = false;
    [I, F, openI, openF] = [openI, openF, I, F];
    for (let i = 0; i < lateId.length; i++) diffArray(lateId[i], arrays[lateId[i]], lateCur[i]);
    lateId.length = lateCur.length = 0; used = 0;
    flushTick(openT);
    [I, F, openI, openF] = [openI, openF, I, F];
    if (/* 40 ms each time */ first - purgedAt > rate * 25) { purgedAt = first; purge(); }
  }
  /** An array to compare: as it lies there when finish() follows at once, else a copy of it */
  function compare(id, now) {
    const cur = arrays[id].get();
    if (!cur) return;
    if (now) { lateId.push(id); lateCur.push(cur); return; }
    if (used + cur.byteLength > arena.byteLength) { arena = new ArrayBuffer(Math.max(arena.byteLength, cur.byteLength) * 2); used = 0; } // (the copies in the old one keep it until they are done with)
    const c = new cur.constructor(arena, used, cur.length);
    c.set(cur); used = (used + cur.byteLength + 7) & ~7;
    lateId.push(id); lateCur.push(c);
  }
  function diffArray(id, A, cur) {
    let sh = A.sh;
    if (sh.length !== cur.length) {
      // (it grew or shrank: diff the common part, the rest as one run from zeros)
      const n = Math.max(sh.length, cur.length), s2 = new cur.constructor(n); s2.set(sh.subarray(0, Math.min(sh.length, n)));
      A.sh = sh = s2;
    }
    const n = Math.min(sh.length, cur.length), at = I.n;
    I.push(OP_ARR); I.push(id); I.push(0); I.push(0);
    const segs = sh instanceof Float32Array && cur instanceof Float32Array ? diffFloats(sh, cur, n) : diffOther(sh, cur, n);
    if (segs) { I.a[at + 2] = segs; A.streak = (A.streak || 0) + 1; } else { I.n = at; A.streak = 0; }
  }
  // (The same twice, once for floats alone. A line that is given more than four kinds of array reads every one of them the slow
  // way, thirty times slower: floats, bytes, the indices' two kinds and a loaded model's small whole numbers are five)
  function diffFloats(sh, cur, n) {
    let segs = 0;
    // (a city's matrices, nearly all as they were: passed over two at a time. A pair that is equal as one number is equal as two)
    const two = n > 255 && !(sh.byteOffset & 7) && !(cur.byteOffset & 7), n2 = n >> 1, S2 = two ? new Float64Array(sh.buffer, sh.byteOffset, n2) : null, C2 = two ? new Float64Array(cur.buffer, cur.byteOffset, n2) : null;
    for (let i = 0; i < n; i++) {
      if (two && !(i & 1)) { let w = i >> 1; while (w < n2 && S2[w] === C2[w]) w++; i = w << 1; if (i >= n) break; }
      if (sh[i] === cur[i] || (sh[i] !== sh[i] && cur[i] !== cur[i])) continue;
      // a run: to the next stretch of 8 unchanged
      let j = i + 1, quiet = 0;
      while (j < n && quiet < 8) { if (sh[j] === cur[j]) quiet++; else quiet = 0; j++; }
      const end = j - quiet, len = end - i;
      F.room(2 + len * 2);
      const f = F.a, k = F.n + 2 - i; f[F.n] = i; f[F.n + 1] = len; F.n += 2 + len * 2;
      for (let e = i; e < end; e++) { f[k + e] = sh[e]; f[k + len + e] = sh[e] = cur[e]; }
      segs++;
      i = end - 1;
    }
    return segs;
  }
  function diffOther(sh, cur, n) {
    let segs = 0;
    // (a building's mask is a hundred thousand bytes, nearly all as they were: passed over four bytes at a time, an index too)
    const B = sh.BYTES_PER_ELEMENT, four = sh.constructor === cur.constructor && B <= 4 && !(sh.byteOffset & 3) && !(cur.byteOffset & 3), z = B === 1 ? 2 : B === 2 ? 1 : 0, n4 = n >> z, S4 = four ? new Uint32Array(sh.buffer, sh.byteOffset, n4) : null, C4 = four ? new Uint32Array(cur.buffer, cur.byteOffset, n4) : null;
    for (let i = 0; i < n; i++) {
      if (four && !(i & ((1 << z) - 1))) { let w = i >> z; while (w < n4 && S4[w] === C4[w]) w++; i = w << z; if (i >= n) break; }
      if (sh[i] === cur[i] || (sh[i] !== sh[i] && cur[i] !== cur[i])) continue;
      let j = i + 1, quiet = 0;
      while (j < n && quiet < 8) { if (sh[j] === cur[j]) quiet++; else quiet = 0; j++; }
      const end = j - quiet, len = end - i;
      F.room(2 + len * 2);
      F.a[F.n++] = i; F.a[F.n++] = len;
      F.a.set(sh.subarray(i, end), F.n); F.n += len;
      F.a.set(cur.subarray(i, end), F.n); F.n += len;
      sh.set(cur.subarray(i, end), i);
      segs++;
      i = end - 1;
    }
    return segs;
  }
  function flushTick(t) {
    if (!I.n && ticks.length && t - ticks[ticks.length - 1].t < 0.5) { /* nothing new: no tick */ return; }
    const tk = { t, I: I.take(), F: F.take() };
    ticks.push(tk);
    bytes += tk.I.byteLength + tk.F.byteLength + 64;
    I.n = 0; F.n = 0; structural = 0;
    // over budget: the oldest seconds go (rewinding stops there)
    while (bytes > budget && ticks.length - first > rate * 20) { const o = ticks[first]; bytes -= o.I.byteLength + o.F.byteLength + 64; ticks[first] = null; first++; }
  }
  // What only the seconds that have gone made use of goes with them. (It was kept to the end of the run: every piece of
  // every building ever hit, its mesh, its mask and a copy of it. Some 700 buildings on, the page died of it.)
  // Kept: what is in the scene, what any op still on the tape names, and what those look like, now or then.
  let purgedAt = 0, startArrays = 0, startNodes = 0;
  function purge() {
    const uN = new Uint8Array(nodes.length), uV = new Uint8Array(vecs.length), uA = new Uint8Array(arrays.length), uR = new Uint8Array(refs.length + 64);
    for (let k = first; k <= ticks.length; k++) {
      const tk = ticks[k], Ia = tk ? tk.I : I.a.subarray(0, I.n), Fa = tk ? tk.F : F.a; // (the last: what is noted for the next one)
      for (let i = 0, f = 0; i < Ia.length; i += 4) {
        const type = Ia[i], id = Ia[i + 1], a = Ia[i + 2];
        if (type === OP_NODE) { uN[id] = 1; f += NODE_PAY * 2; }
        else if (type === OP_VEC) { uV[id] = 1; const n = vecs[id]?.refs || 0; for (let e = 0; e < n; e++) { uR[Fa[f + e]] = 1; uR[Fa[f + a + e]] = 1; } f += a * 2; }
        else if (type === OP_ARR) { uA[id] = 1; for (let s = 0; s < a; s++) f += 2 + Fa[f + 1] * 2; }
        else { uN[id] = 1; uN[a] = 1; }
      }
    }
    const objs = new Set();   // geometries, materials, attributes, textures and uniform sets still wanted
    const keepNode = (o) => {
      const id = o.__kcid, r = id !== undefined ? nodes[id] : null;
      if (r && r.o === o) uN[id] = 1;
      if (o.geometry) objs.add(o.geometry);
      if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) objs.add(m);
      if (o.instanceMatrix) objs.add(o.instanceMatrix); if (o.instanceColor) objs.add(o.instanceColor);
      if (o.userData?.carve) objs.add(o.userData.carve);
      if (o.fx) objs.add(o.fx);
    };
    // (a subtree goes and comes as one: its parts are kept with it)
    for (let id = 0; id < nodes.length; id++) { const r = nodes[id]; if (r && (uN[id] || r.live || id < startNodes)) { uN[id] = 1; if (r.live) keepNode(r.o); else r.o.traverse(keepNode); } }
    for (let id = 0; id < nodes.length; id++) {
      const r = nodes[id];
      if (!r) continue;
      if (!uN[id]) { delete r.o.__kcid; nodes[id] = null; continue; }
      r.mat = r.mask = null; // (what it knew of them may be let go below)
      if (r.deps) for (const d of r.deps) uV[d] = 1;
      if (r.arrs) for (const a of r.arrs) uA[a] = 1;
    }
    for (const id of globalVecs) uV[id] = 1;
    for (const G of groups) uV[G.vec] = 1;
    for (const [mx, rec] of mixers) { if (!rec) continue; const root = mx.getRoot(); if (uV[rec.vec] || (root && inScene(root))) uV[rec.vec] = 1; else mixers.delete(mx); }
    for (const [o, id] of looks) if (objs.has(o)) uV[id] = 1;
    for (let id = 0; id < vecs.length; id++) { const v = vecs[id]; if (v && uV[id]) for (let e = 0; e < (v.refs || 0); e++) uR[v.sh[e]] = 1; }
    for (let i = 1; i < refs.length; i++) { const o = refs[i]; if (!o) continue; if (uR[i]) objs.add(o); else if (!objs.has(o)) { refs[i] = null; refId.delete(o); } }
    // (what those hold in turn: a geometry its arrays, a material or a set of uniforms its mask)
    for (const o of [...objs]) {
      if (o.isBufferGeometry) { if (o.index) objs.add(o.index); for (const k in o.attributes) objs.add(o.attributes[k]); }
      const U = o.isMaterial ? o.uniforms : o.uCarveMask ? o : null;
      if (U) for (const k in U) if (U[k]?.value?.isTexture) objs.add(U[k].value);
    }
    for (const [o, id] of looks) if (!uV[id] && !objs.has(o)) { looks.delete(o); fxArrays.delete(o); }
    for (const id of looks.values()) uV[id] = 1;
    for (let id = 0; id < vecs.length; id++) if (!uV[id]) vecs[id] = null;
    for (const [o, id] of arrayOf) {
      if (id >= 0 ? id < startArrays || uA[id] || objs.has(o) || arrays[id]?.due || arrays[id]?.own : objs.has(o)) continue;
      arrayOf.delete(o); geoOf.delete(o);
      if (id >= 0) arrays[id] = verOf[id] = null;
    }
    for (let id = startArrays; id < arrays.length; id++) if (arrays[id]?.due && !arrays[id].own && !uA[id]) arrays[id] = null;
    for (const [o, id] of arrayOf) if (id >= 0 && !arrays[id]) arrayOf.delete(o);
  }

  function clear() {
    if (O3.add === hookAdd) O3.add = _add;
    if (O3.remove === hookRemove) O3.remove = _remove;
    if (AM.update === hookMixer) AM.update = _mixUpdate;
    mixers.clear(); fxArrays.clear(); geoOf.clear();
    recording = false;
    for (const r of nodes) if (r) delete r.o.__kcid;
    groups.length = 0; touched.length = 0;
    nodes.length = 0; rest.fill(0); liveIds.length = 0; arrays.length = still.length = verOf.length = 0; watched.length = 0; vecs.length = 0; globalVecs.length = 0; refs.length = 1; refId.clear(); arrayOf.clear(); looks.clear();
    ticks.length = 0; first = 0; bytes = 0; cursor = 0; blended = -1; I.n = 0; F.n = 0;
    open = false; openI.n = openF.n = 0; lateId.length = lateCur.length = 0; used = 0;
    if (arena.byteLength > 1 << 18) arena = new ArrayBuffer(1 << 18);
  }

  // ================================================================== playback
  function applyTick(k, fwd) {
    const tk = ticks[k];
    const Ia = tk.I, Fa = tk.F;
    // (walk the ops to find each one's payload, then apply in order or reverse)
    const ops = [];
    let f = 0;
    for (let i = 0; i < Ia.length;) {
      const type = Ia[i], id = Ia[i + 1], a = Ia[i + 2], b = Ia[i + 3];
      ops.push(i, f);
      if (type === OP_NODE) f += NODE_PAY * 2;
      else if (type === OP_VEC) f += a * 2;
      else if (type === OP_ARR) { for (let s = 0; s < a; s++) { const len = Fa[f + 1]; f += 2 + len * 2; } }
      i += 4;
      void id; void b;
    }
    const touched = [];
    const n = ops.length / 2;
    for (let q = 0; q < n; q++) {
      const k2 = fwd ? q : n - 1 - q;
      const i = ops[k2 * 2], f0 = ops[k2 * 2 + 1];
      const type = Ia[i], id = Ia[i + 1], a = Ia[i + 2], b = Ia[i + 3];
      if (type === OP_NODE) {
        const r = nodes[id]; if (!r) continue;
        writeNode(r, Fa.subarray(fwd ? f0 + NODE_PAY : f0, (fwd ? f0 + NODE_PAY : f0) + NODE_PAY));
      } else if (type === OP_VEC) {
        const v = vecs[id]; if (!v) continue;
        v.set(Fa.subarray(fwd ? f0 + a : f0, (fwd ? f0 + a : f0) + a));
      } else if (type === OP_ARR) {
        const A = arrays[id]; if (!A) continue;
        const cur = A.get(); if (!cur) continue;
        let f = f0;
        for (let s = 0; s < a; s++) {
          const start = Fa[f], len = Fa[f + 1], src = fwd ? f + 2 + len : f + 2;
          const m = Math.min(len, cur.length - start);
          for (let e = 0; e < m; e++) cur[start + e] = Fa[src + e];
          f += 2 + len * 2;
        }
        touched.push(A);
      } else if (type === OP_ADD || type === OP_REM) {
        const c = nodes[id]?.o, p = nodes[a]?.o;
        if (!c || !p) continue;
        const adding = (type === OP_ADD) === fwd;
        if (adding) {
          if (c.parent && c.parent !== p) { const j = c.parent.children.indexOf(c); if (j >= 0) c.parent.children.splice(j, 1); }
          if (c.parent !== p) { p.children.splice(Math.min(b, p.children.length), 0, c); c.parent = p; }
          // (a pooled layer of puffs goes from one effect to the next, and neither its own matrix nor its group's moves while it is there: nobody
          // works out anew where it is, and a replay showed the dust of a stomp where the layer's last effect had been)
          if (c.matrixWorldAutoUpdate) c.matrixWorldNeedsUpdate = true;
        } else if (c.parent === p) {
          const j = p.children.indexOf(c); if (j >= 0) p.children.splice(j, 1); c.parent = null;
        }
      }
    }
    for (const A of touched) A.onApply();
    poseMixers();
  }
  function poseMixers() {
    for (const rec of mixers.values()) if (rec && rec.dirty) { rec.dirty = false; _mixUpdate.call(rec.mx, 0); }
  }
  /** Blend tick k's node matrices and interpolated arrays between before (0) and after (1) */
  // Blend tick k toward time t. ahead: a later tick (only its ops whose span reaches back over t,
  // the traffic sampled every few ticks, are blended; the rest are not reached yet)
  const spanBlends = [];   // [node id, tick, payload offset] blended ahead, put back before the next view
  function blendTick(k, t, ahead = false) {
    const tk = ticks[k], Ia = tk.I, Fa = tk.F;
    const prevT = k > first ? ticks[k - 1].t : tk.t;
    let f = 0;
    for (let i = 0; i < Ia.length; i += 4) {
      const type = Ia[i], id = Ia[i + 1], a = Ia[i + 2];
      if (type === OP_NODE) {
        const r = nodes[id];
        const span = a > 1 ? a : 1;
        const t0 = span > 1 ? ticks[Math.max(first, k - span)].t : prevT;
        let u = tk.t > t0 ? (t - t0) / (tk.t - t0) : 1;
        if (r && u > 0 && !(ahead && span <= 1)) {
          u = Math.min(1, u);
          if (ahead) spanBlends.push(id, k, f);
          const g = f + NODE_PAY;
          for (let e = 0; e < 3; e++) { _row2[e] = Fa[f + e] + (Fa[g + e] - Fa[f + e]) * u; _row2[7 + e] = Fa[f + 7 + e] + (Fa[g + 7 + e] - Fa[f + 7 + e]) * u; }
          _qa.set(Fa[f + 3], Fa[f + 4], Fa[f + 5], Fa[f + 6]); _qb.set(Fa[g + 3], Fa[g + 4], Fa[g + 5], Fa[g + 6]); _qa.slerp(_qb, u);
          _row2[3] = _qa.x; _row2[4] = _qa.y; _row2[5] = _qa.z; _row2[6] = _qa.w;
          _row2[10] = u < 0.5 ? Fa[f + 10] : Fa[g + 10]; _row2[11] = u < 0.5 ? Fa[f + 11] : Fa[g + 11];
          writeNode(r, _row2);
        }
        f += NODE_PAY * 2;
      } else if (type === OP_VEC) f += a * 2;
      else if (type === OP_ARR) {
        const u = tk.t > prevT ? Math.min(1, Math.max(0, (t - prevT) / (tk.t - prevT))) : 1;
        const A = arrays[id], cur = !ahead && A?.interp ? A.get() : null;
        for (let s = 0; s < a; s++) {
          const start = Fa[f], len = Fa[f + 1];
          if (cur) { const m = Math.min(len, cur.length - start); for (let e = 0; e < m; e++) cur[start + e] = Fa[f + 2 + e] + (Fa[f + 2 + len + e] - Fa[f + 2 + e]) * u; }
          f += 2 + len * 2;
        }
        if (cur) A.onApply();
      }
    }
  }
  /** Seek to run time t: whole samples applied up to t, the next one blended in. */
  function view(t) { return seek(t, Infinity); }
  /** The same, at most `budget` samples this call: false while it is still on its way (a long
   *  jump through a heavy run is spread over a few frames instead of one long stall) */
  function seek(t, budget = Infinity) {
    finish();
    if (!ticks.length) return true;
    // undo the blends left in the scene (back to the exact state of the ticks' "before")
    unblend();
    // the last tick at or before t
    let lo = first, hi = ticks.length - 1, k = first - 1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (ticks[mid].t <= t) { k = mid; lo = mid + 1; } else hi = mid - 1; }
    const want = Math.max(k + 1, first);     // ticks applied
    let n = 0;
    while (cursor < want && n < budget) { applyTick(cursor, true); cursor++; n++; }
    while (cursor > want && n < budget) { cursor--; applyTick(cursor, false); n++; }
    if (cursor !== want) return false;
    // blend the next sample in, and the sparse samples of the traffic a few ticks on
    if (cursor < ticks.length && cursor >= first) {
      const a = cursor > first ? ticks[cursor - 1].t : ticks[first].t;
      if (t > a + 1e-4) {
        blendTick(cursor, t); blended = cursor;
        for (let k = cursor + 1; k < Math.min(ticks.length, cursor + 8); k++) blendTick(k, t, true);
      }
    }
    return true;
  }
  function unblend() {
    // (ahead first, newest first: each puts its node back to its "before", which is where it
    // stood all through the gap)
    for (let i = spanBlends.length - 3; i >= 0; i -= 3) {
      const f = spanBlends[i + 2];
      writeNode(nodes[spanBlends[i]], ticks[spanBlends[i + 1]].F.subarray(f, f + NODE_PAY));
    }
    spanBlends.length = 0;
    if (blended >= 0) { applyTick(blended, false); blended = -1; }
  }
  /** Back to the end of the run (the scene as it was when the tape stopped) */
  function toEnd() {
    finish(); unblend();
    while (cursor < ticks.length) { applyTick(cursor, true); cursor++; }
  }

  return {
    start, stop, sample, view, seek, toEnd, clear,
    /** Is a sample due at run time t? (what the game gathers for one is gathered only then) */
    wants: (t) => recording && t >= nextT,
    /** (QA) nodes and arrays looked at in a sample, and how many of each were there from the start */
    get watching() {
      const by = {}; for (const id of watched) { const A = arrays[id]; if (!A) continue; const k = id < startArrays ? 'start' : !A.attr ? (A.own ? 'channel' : 'texture') : A.owner ? 'owned' : (A.label || '').replace(/[0-9]+/g, '#'); by[k] = (by[k] || 0) + 1; }
      return { nodes: liveIds.length, startNodes, arrays: watched.length, by: Object.fromEntries(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 12)) };
    },
    get recording() { return recording; },
    set pace(p) { pace = p; },
    get t0() { finish(); return ticks.length > first ? ticks[first].t : 0; },
    get t1() { finish(); return ticks.length ? ticks[ticks.length - 1].t : 0; },
    /** (QA) What the tape holds on to besides its ticks, in MB */
    held() {
      const seen = new Set(), by = {}; let shadow = 0;
      const add = (k, a) => { if (a && a.buffer && !seen.has(a.buffer)) { seen.add(a.buffer); by[k] = (by[k] || 0) + a.buffer.byteLength / 1e6; } };
      for (const A of arrays) if (A) { shadow += A.sh.byteLength / 1e6; add('arrays', A.get()); }
      const geo = (k, g) => { if (!g) return; add(k + '.index', g.index?.array); for (const n in g.attributes) add(k + '.verts', g.attributes[n].array || g.attributes[n].data?.array); };
      for (const r of nodes) if (r) { geo(r.live ? 'live' : 'gone', r.o.geometry); add(r.live ? 'live.im' : 'gone.im', r.o.instanceMatrix?.array); }
      for (const o of refs) if (o?.isBufferGeometry) geo('refs', o); else if (o?.isTexture) add('refs.tex', o.image?.data);
      by.kept = nodes.reduce((n, r) => n + !!r, 0) + arrays.reduce((n, a) => n + !!a, 0);
      by.shadow = shadow; by.refs = refs.length; by.nodes = nodes.length; by.arraysN = arrays.length;
      for (const k in by) by[k] = Math.round(by[k]);
      return by;
    },
    get bytes() { finish(); return bytes; },
    get budget() { return budget; }, set budget(b) { finish(); budget = b; },
    get ticks() { finish(); return ticks.length - first; },
    get nodes() { return nodes.length; },
    get arrays() { return arrays.length; },
    get channels() { return vecs.length; },
    /** Arrays and a few numbers that belong together and lie still for most of a run (one stone's rubble). They are looked at
     *  only when touch(group) says that they were written to. first: the numbers as they were when the run began */
    group(gets, size, get, set, first) {
      const arrs = gets.map((g) => { const id = arrays.length; newArray({ get: g, ver: null, v: 0, sh: g().slice(), interp: false, onApply: () => {}, own: true, due: true }); return id; });
      const vec = regVec(size, get, set), G = { arrs, vec, on: false };
      vecs[vec].sh.set(first); groups.push(G);
      return G;
    },
    /** o is one of the traffic or the crowd: a quarter of the samples does for it. (Said here, and not looked for on every object
     *  of the city; the mark stays on it for when it comes back into the scene) */
    minor(o) { const r = o.__kcid !== undefined ? nodes[o.__kcid] : null; if (r && r.o === o) { if (r.mark) return; r.mark = true; } o.userData.kcMinor = true; },
    touch(G) { if (!G.on) { G.on = true; touched.push(G); } },
    /** A channel of plain numbers the game keeps outside the scene graph (ver() -> a number that moves when they do) */
    channel(size, get, set, ver = null) { const id = regVec(size, get, set); if (ver) { vecs[id].ver = ver; vecs[id].v = ver(); } globalVecs.push(id); return id; },
    /** The numeric uniforms of a uniforms object (a shader's { name: { value } }), as one channel */
    uniforms(U) {
      if (!U || looks.has(U)) return -1;
      const keys = Object.keys(U).filter((k) => U[k] && _numLen(U[k].value) > 0);
      let size = 0; for (const k of keys) size += _numLen(U[k].value);
      if (!size) return -1;
      const id = regVec(size, (out) => { let i = 0; for (const k of keys) i = _numGet(U[k].value, out, i); },
        (v) => { let i = 0; for (const k of keys) i = _uSet(U[k], v, i); });
      looks.set(U, id); globalVecs.push(id);
      return id;
    },
    /** A typed array the game keeps outside the scene graph (holder: any object, get() -> the array; ver() -> a number that
     *  moves when it was written to: without one it is compared whole, every sample) */
    array(holder, get, onApply = () => {}, interp = false, ver = null) {
      if (arrayOf.has(holder)) return arrayOf.get(holder);
      const a = get(); if (!a) return -1;
      const id = arrays.length;
      newArray({ get, ver, v: ver ? ver() : 0, sh: a.slice(), interp, onApply, own: true });
      arrayOf.set(holder, id); watch(arrays[id], id);
      return id;
    },
    /** QA: what the last n ticks held, by kind and the heaviest arrays / nodes */
    debug(n = 20) {
      finish();
      const out = { ops: {}, arr: {}, node: {}, vec: 0 };
      for (let k = Math.max(first, ticks.length - n); k < ticks.length; k++) {
        const Ia = ticks[k].I, Fa = ticks[k].F; let fo = 0;
        for (let i = 0; i < Ia.length; i += 4) {
          const type = Ia[i], id = Ia[i + 1], a = Ia[i + 2];
          out.ops[type] = (out.ops[type] || 0) + 1;
          if (type === OP_NODE) { const nm = (nodes[id].o.name || nodes[id].o.type); out.node[nm] = (out.node[nm] || 0) + 1; fo += NODE_PAY * 2; }
          else if (type === OP_VEC) { out.vec += a * 2; fo += a * 2; }
          else if (type === OP_ARR) { let fl = 0; for (let q = 0; q < a; q++) { const len = Fa[fo + 1]; fl += 2 + len * 2; fo += 2 + len * 2; } const L = arrays[id].label || ('custom' + id); out.arr[L] = (out.arr[L] || 0) + fl; }
        }
      }
      const top = (o) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, 12);
      return { ops: out.ops, vecFloats: out.vec, arr: top(out.arr), node: top(out.node) };
    },
    /** Where in the run the scene now stands (run seconds, after view / toEnd) */
    get at() { return cursor > first && ticks[cursor - 1] ? ticks[cursor - 1].t : this.t0; },
  };
}

function _numLen(v) {
  if (typeof v === 'number') return 1;
  if (!v || v.isTexture) return 0;
  if (v.isColor) return 3;
  if (v.isVector2) return 2;
  if (v.isVector3) return 3;
  if (v.isVector4 || v.isQuaternion) return 4;
  if (Array.isArray(v)) { let n = 0; for (const e of v) n += _numLen(e); return n; }
  if (ArrayBuffer.isView(v) && v.length <= 64) return v.length;
  return 0;
}
function _numGet(v, out, k) {
  if (typeof v === 'number') { out[k] = v; return k + 1; }
  if (!v || v.isTexture) return k;
  if (v.isColor) { out[k] = v.r; out[k + 1] = v.g; out[k + 2] = v.b; return k + 3; }
  if (v.isVector2) { out[k] = v.x; out[k + 1] = v.y; return k + 2; }
  if (v.isVector3) { out[k] = v.x; out[k + 1] = v.y; out[k + 2] = v.z; return k + 3; }
  if (v.isVector4 || v.isQuaternion) { out[k] = v.x; out[k + 1] = v.y; out[k + 2] = v.z; out[k + 3] = v.w; return k + 4; }
  if (Array.isArray(v)) { for (const e of v) k = _numGet(e, out, k); return k; }
  if (ArrayBuffer.isView(v) && v.length <= 64) { for (let i = 0; i < v.length; i++) out[k + i] = v[i]; return k + v.length; }
  return k;
}
function _uSet(u, src, k) {
  if (typeof u.value === 'number') { u.value = src[k]; return k + 1; }
  return _numSet(u.value, src, k);
}
function _numSet(v, src, k) {
  if (typeof v === 'number') return k + 1;   // (a bare number uniform cannot be written through its value: see regMaterial)
  if (!v || v.isTexture) return k;
  if (v.isColor) { v.setRGB(src[k], src[k + 1], src[k + 2]); return k + 3; }
  if (v.isVector2) { v.set(src[k], src[k + 1]); return k + 2; }
  if (v.isVector3) { v.set(src[k], src[k + 1], src[k + 2]); return k + 3; }
  if (v.isVector4 || v.isQuaternion) { v.set(src[k], src[k + 1], src[k + 2], src[k + 3]); return k + 4; }
  if (Array.isArray(v)) { for (const e of v) k = _numSet(e, src, k); return k; }
  if (ArrayBuffer.isView(v) && v.length <= 64) { for (let i = 0; i < v.length; i++) v[i] = src[k + i]; return k + v.length; }
  return k;
}
