// What the renderer pays per pixel and per draw, without changing the picture.
//
//  cutLightCost()     point lights that add nothing to a pixel are not shaded for it
//  installFastDraw()  three r160's per-draw work, done once per material instead of once per draw
//  quickStill()       the scene's lists: what may move, what may be seen, what may cast
//  keepDrawList()     what has not changed since the last picture goes into the next without being asked again
//
// three comes from a CDN and is pinned (index.html's import map), so both patch it at run
// time, and both leave three as it was when what they expect is not there.
import * as THREE from 'three';

// ---------------------------------------------------------------- point lights
/** Every lit pixel ran the whole surface shader for each of the 8 point lights (the 5 pooled effect
 *  lights, nearly always dark, and the 3 neons with a 46 u reach), though a dark or out-of-reach
 *  light adds exactly nothing. Skipped, they cost the distance test alone: 4K Tokyo, RTX 4060: GPU
 *  12.5 -> 10.8 ms on the heavy headings. As a loop rather than the eight copies three unrolls: with
 *  the test in each, eight copies were a third faster again to run and 10% slower to link (each link
 *  is a wait behind the loading screen, or a freeze); the loop links 18% faster than stock.
 *  Before anything compiles, and before look.js patches the same chunk. */
export function cutLightCost() {
  const C = THREE.ShaderChunk, src = C.lights_fragment_begin;
  const a = src.indexOf('#pragma unroll_loop_start'), end = '#pragma unroll_loop_end', b = src.indexOf(end);
  const unrolled = src.slice(a, b + end.length);
  const call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  if (a < 0 || b < a || !unrolled.includes('NUM_POINT_LIGHTS') || !unrolled.includes('getPointLightInfo( pointLight, geometryPosition, directLight );') || !unrolled.includes(call)) {
    console.warn('[renderPerf] lights_fragment_begin has changed: point lights as three shades them');
    return;
  }
  C.lights_fragment_begin = src.slice(0, a) + `#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	${unrolled}
	#else
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		if ( directLight.visible ) {
			${call}
		}
	}
	#endif` + src.slice(b + end.length);
}

// ---------------------------------------------------------------- draws
// three r160 spends 4-5 us of script on every draw: per draw it compares twenty program settings,
// looks a vertex array up by three string keys, walks the geometry's attributes and (for two
// instanced meshes of one geometry) points the vertex array at the other's matrices; per material
// it copies some thirty values into uniform objects and walks them all again to upload them, the
// lights' sixty numbers, the fog and the 112 of the look layer's block among them, though those are
// the same for every material of a frame.
//
// Here a draw that three has made once is remembered: its program, its own vertex array, and the
// list of what its material uploads (each with where the value comes from). The next one uploads
// what differs and draws. What is the same for a whole pass (camera, lights, fog, look block) goes
// up once per program per pass. Everything that is not a plain mesh in the main scene or its
// shadow map (lines, points, morphs, the post chain), and any draw whose material, geometry,
// program or lights changed since it was remembered, goes to three's own code, which does what it
// always did, and is remembered afresh.
//
// The two share one GL state. All of three's state caches but two can be reached (renderer.state,
// the uniforms' caches, the texture units) and are used as they are. The two that cannot: three
// believes its own vertex array is bound (so it is bound again before three goes on), and that the
// last material it drew is still in its program (so the program is unbound, and three refreshes).
const K = { GEN: 0, TEX: 1, SHADOW: 2, OPACITY: 3, ROUGH: 4, METAL: 5, ENVI: 6, AOI: 7, DIFFUSE: 8, EMISSIVE: 9, NSCALE: 10, IOR: 11, SPECI: 12, SPECC: 13, ATEST: 14, MAT3: 15, SLOT: 16, FOGC: 17, FOGD: 18, BLOCK: 19 };
// A material's maps: the sampler's uniform is named after the slot, its uv matrix slot + 'Transform'
const SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'lightMap'];
const slotTex = (m, s) => {
  switch (s) {
    case 0: return m.map; case 1: return m.normalMap; case 2: return m.roughnessMap; case 3: return m.metalnessMap;
    case 4: return m.aoMap; case 5: return m.emissiveMap; case 6: return m.alphaMap; default: return m.lightMap;
  }
};
const VALUES = { opacity: K.OPACITY, roughness: K.ROUGH, metalness: K.METAL, envMapIntensity: K.ENVI, aoMapIntensity: K.AOI, diffuse: K.DIFFUSE, emissive: K.EMISSIVE,
  normalScale: K.NSCALE, ior: K.IOR, specularIntensity: K.SPECI, specularColor: K.SPECC, alphaTest: K.ATEST };
// The same for every material of a pass
const PER_PASS = new Set(['ambientLightColor', 'directionalLights', 'directionalLightShadows', 'directionalShadowMatrix', 'hemisphereLights', 'pointLights']);
const SAMPLER_2D = 0x8b5e, PMREM = 306, TRIANGLES = 4;

/** Every frame three goes through everything in the scene, first to ask whether it has moved and then whether it is to be drawn: thousands of
 *  batches, tiles and houses that never move, half of them the near or the far likeness of something whose other likeness is the one
 *  shown. Only to look at each costs a fetch from memory, and a tenth of a frame went on it. So two lists are kept here: of what is to
 *  be asked (not what had matrixWorldAutoUpdate off when it came into the scene), and of what may be seen (not what scene.rest.hide took
 *  off: city.js, for what it makes invisible by distance; nor what scene.rest.sleep did: carBatch.js, a car with nothing of its own to
 *  show). scene.children is the second of them from the end of scene.onBeforeRender, where the distances are looked at, until the
 *  shadow pass or the end of the picture, and at all other times everything, as ever. The shadow pass goes through a third: most of a
 *  city never casts. */
export function quickStill(scene) {
  const O3 = THREE.Object3D.prototype, ask = [], live = [], cast = [], away = new Set(), dozing = new Set(); // (O3's own asked for at each call: Kaiju Cam puts its hooks there, tape.js)
  let full = scene.children, sifted = false, length = -1, last = null, replay = false; // (as the lists were left: put in or taken out by another way than these two, they are made anew)
  let once = null, eye = null, beat = Infinity; // (once: makes the list that the next look at scene.children is given, and only that one)
  const same = () => full.length === length && full[length - 1] === last, left = () => { length = full.length; last = full[length - 1]; };
  const drop = (list, o) => { const i = list.indexOf(o); if (i >= 0) list.splice(i, 1); }; // (not lastIndexOf: five times as slow in V8, and a fight takes out dozens a frame)
  Object.defineProperty(scene, 'children', { configurable: true, enumerable: true, get: () => { if (once !== null) { const f = once; once = null; return f(live); } return sifted ? live : full; }, set: (v) => { full = v; length = -1; } });
  // (what has children is asked as ever, and what is no mesh. castShadow given later than here: noticed when the list is made anew)
  const casts = (o) => (o.castShadow === true || o.isMesh !== true || o.children.length > 0) && !dozing.has(o);
  const casting = () => { if (replay || !same()) return full; if (++beat > 14) { beat = 0; cast.length = 0; for (const c of full) if (casts(c)) cast.push(c); } return cast; };
  scene.add = function (...o) {
    if (o.length !== 1) return O3.add.apply(this, o); // (three hands them on one by one)
    sifted = false; once = null; const ok = same(), c = o[0]; O3.add.call(this, c);
    if (ok) { if (c && c.parent === this) { live.push(c); if (c.matrixWorldAutoUpdate === true) ask.push(c); if (casts(c)) cast.push(c); } left(); }
    return this;
  };
  scene.remove = function (...o) {
    if (o.length !== 1) return O3.remove.apply(this, o);
    sifted = false; once = null; const ok = same(), c = o[0]; O3.remove.call(this, c);
    if (ok && c && c.parent !== this) { drop(ask, c); drop(cast, c); const dozed = dozing.delete(c); if (!away.delete(c) && (!dozed || replay)) drop(live, c); c._kr = undefined; left(); }
    return this;
  };
  scene.updateMatrixWorld = function (force) {
    sifted = false; once = null; const again = replay; replay = !!this.userData.replay; // (a replay puts things in and out of the list itself: anew each time, and once after)
    if (!same() || replay || again) {
      for (const o of away) if (o.parent !== this) away.delete(o);
      for (const o of dozing) if (o.parent !== this) dozing.delete(o);
      beat = Infinity; ask.length = live.length = 0; for (const c of full) { if (c.matrixWorldAutoUpdate === true) ask.push(c); if (!away.has(c) && (replay || !dozing.has(c))) live.push(c); } left();
    }
    if (force || this.matrixAutoUpdate || this.matrixWorldNeedsUpdate) { O3.updateMatrixWorld.call(this, force); return; }
    for (let i = 0; i < ask.length; i++) { const c = ask[i]; if (c.matrixWorldAutoUpdate === true) c.updateMatrixWorld(false); }
  };
  scene.rest = {
    hide(o) { if (o.parent === scene && !away.has(o)) { away.add(o); drop(live, o); } },
    show(o) { if (away.delete(o) && o.parent === scene) live.push(o); },
    /** o has nothing to show and casts nothing until it is woken, whatever the picture is of. (A replay shows what was there: all of them) */
    sleep(o) { if (o.parent === scene && !dozing.has(o)) { dozing.add(o); if (!replay && !away.has(o)) drop(live, o); drop(cast, o); } },
    wake(o) { if (dozing.delete(o) && o.parent === scene) { if (!replay && !away.has(o)) live.push(o); if (casts(o)) cast.push(o); } },
    sift(on, camera = null) { sifted = on && same(); once = null; eye = sifted && !replay ? camera : null; },
    /** The next look at the children is the shadow pass's. */
    shade() { sifted = false; once = casting; },
    /** f(live): what the next look at the children is given; null: nothing out of the way. */
    once(f) { once = f; },
    /** Whose eyes the lists were last sifted for, while they are (null: not, or a replay is on). */
    eye: () => (sifted ? eye : null),
    counts: () => [full.length, live.length, ask.length, cast.length, dozing.size],
  };
}

// A geometry given another attribute, or one less, counts on (_fv): what was remembered of it is looked at again
let _counted = false;
function countAttributes() {
  if (_counted) return;
  _counted = true;
  for (const f of ['setAttribute', 'deleteAttribute']) {
    const o = THREE.BufferGeometry.prototype[f];
    THREE.BufferGeometry.prototype[f] = function (a, b) { this._fv = (this._fv | 0) + 1; return o.call(this, a, b); };
  }
}

/** The picture's draw list. three makes it anew every frame, and asks every mesh it finds in the picture, attribute by attribute, each
 *  through two lookups, whether something of it has still to go to the card: 2.5 ms of a fight's 19, and nearly always the answer is no
 *  (walls, lamps, trees, pieces that lie still). Here a mesh is asked for its versions, as one sum, and goes straight into the list when
 *  that is what it was; anything else is left for three to go through as ever, which is also how everything gets to the card. What a
 *  version does not say is looked at too: another geometry, other attributes, another instance buffer. Where it is, how large, whether it
 *  is shown, its material and its place in the order are read anew each time, as three does.
 *  @param camera the player's: other pictures (the mirror's, a cube's) and replays are three's own
 *  Returns { on } (set false: three goes through everything), or null where it does not apply. on: whether it is used where the page does
 *  not say; ?quicklist=0 / 1 overrides. */
export function keepDrawList(scene, renderer, camera, on = false) {
  const asked = location.search.match(/[?&]quicklist=([01])\b/), R = scene.rest;
  if (THREE.REVISION !== '160' || !R || !renderer.renderLists || !renderer.capabilities.isWebGL2 || !(asked ? asked[1] === '1' : on)) return null;
  countAttributes();
  // What is thrown away takes its buffers with it, those it shares with others too. A version more, and all who share them are asked again
  // (three makes a buffer that is not there from the whole array whatever the version: this costs no upload there would not have been)
  const older = (a) => { if (a) { if (a.isInterleavedBufferAttribute) a = a.data; a.version++; } };
  const gone = THREE.BufferGeometry.prototype.dispose;
  THREE.BufferGeometry.prototype.dispose = function () { this._fv = (this._fv | 0) + 1; for (const k in this.attributes) older(this.attributes[k]); gone.call(this); };
  const goneIM = THREE.InstancedMesh.prototype.dispose;
  THREE.InstancedMesh.prototype.dispose = function () { older(this.instanceMatrix); older(this.instanceColor); return goneIM.call(this); };

  const ctl = { on: true, kept: 0, asked: 0 }; // (of the last picture: put in the list here, and left to three)
  // (a lost context: every buffer is gone, and three's lists are others when it comes back. Three goes through everything from then on)
  renderer.domElement.addEventListener('webglcontextlost', () => { ctl.on = false; R.once(null); });

  // BARE: a group or a bone, nothing of its own to draw. null: three's (lights, skinned meshes, sprites, lines, points)
  const BARE = {}, _ps = new THREE.Matrix4(), _f = new THREE.Frustum(), P = new Float64Array(24), rest = [];
  let list = null, mask = 0, p2 = 0, p6 = 0, p10 = 0, p14 = 0, p3 = 0, p7 = 0, p11 = 0, p15 = 0;
  const kindOf = (o) => (o.isMesh === true ? (o.isSkinnedMesh === true || o.isBatchedMesh === true ? null : { g: null, at: null, gv: 0, im: null, ic: null, d: [], odd: false, v: -1, n: 0 })
    : o.isGroup === true || o.isBone === true || o.type === 'Object3D' ? BARE : null);
  /** What of o can have to go to the card. */
  function learn(o, r, g) {
    const at = g.attributes, d = r.d;
    r.g = g; r.at = at; r.gv = g._fv; r.im = o.instanceMatrix; r.ic = o.instanceColor; r.v = -1; r.odd = false; d.length = 0;
    for (const k in at) { const a = at[k]; d.push(a.isInterleavedBufferAttribute === true ? a.data : a); }
    if (r.im) d.push(r.im);
    if (r.ic) d.push(r.ic);
    for (const k in g.morphAttributes) r.odd = true; // (shapes to blend: three's)
  }
  /** A mesh as three's projectObject has it. True: dealt with here (drawn, or out of the picture); false: three is to ask it. */
  function mesh(o, r) {
    if ((o.layers.mask & mask) === 0) return true;
    const g = o.geometry, s = o.boundingSphere !== undefined ? o.boundingSphere : g.boundingSphere;
    if (s === null) return false;
    const c = s.center, e = o.matrixWorld.elements, cx = c.x, cy = c.y, cz = c.z, w = 1 / (e[3] * cx + e[7] * cy + e[11] * cz + e[15]);
    const x = (e[0] * cx + e[4] * cy + e[8] * cz + e[12]) * w, y = (e[1] * cx + e[5] * cy + e[9] * cz + e[13]) * w, z = (e[2] * cx + e[6] * cy + e[10] * cz + e[14]) * w;
    if (o.frustumCulled) {
      const q = -(s.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10])));
      for (let i = 0; i < 24; i += 4) if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] < q) return true;
    }
    const m = o.material;
    if (r.g !== g || r.at !== g.attributes || r.gv !== g._fv || r.im !== o.instanceMatrix || r.ic !== o.instanceColor) learn(o, r, g);
    const d = r.d;
    let v = 0;
    for (let i = 0; i < d.length; i++) v += d[i].version;
    // (twice past three: it looks at a geometry once per count of its frames, and a shadow pass has the count of the picture after it,
    // so what changed between the two gets to the card only with the next)
    if (v !== r.v) { r.v = v; r.n = 0; }
    if (r.n < 2 || r.odd) { r.n++; return false; }
    if (m.isMaterial !== true) return false;
    if (m.visible) { ctl.kept++; list.push(o, g, m, 0, (p2 * x + p6 * y + p10 * z + p14) * (1 / (p3 * x + p7 * y + p11 * z + p15)), null); }
    return true;
  }
  function visit(o) {
    let r = o._kr;
    if (r === undefined) r = o._kr = kindOf(o);
    // (a group with an order of its own gives it to all that is in it: three's, whole)
    if (r === null || (r === BARE ? o.isGroup === true && o.renderOrder !== 0 : !mesh(o, r))) { rest.push(o); return; }
    const c = o.children;
    for (let i = 0; i < c.length; i++) if (c[i].visible !== false) visit(c[i]);
  }
  function walk(live) {
    _ps.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _f.setFromProjectionMatrix(_ps);
    for (let i = 0; i < 6; i++) { const q = _f.planes[i], n = q.normal; P[i * 4] = n.x; P[i * 4 + 1] = n.y; P[i * 4 + 2] = n.z; P[i * 4 + 3] = q.constant; }
    const e = _ps.elements; p2 = e[2]; p6 = e[6]; p10 = e[10]; p14 = e[14]; p3 = e[3]; p7 = e[7]; p11 = e[11]; p15 = e[15];
    mask = camera.layers.mask; ctl.kept = 0; rest.length = 0;
    for (let i = 0; i < live.length; i++) if (live[i].visible !== false) visit(live[i]);
    ctl.asked = rest.length;
    return rest;
  }
  // (three empties the list, and the next thing it does is to go through the scene: from the first look at its children on, what is
  // kept is in the list and what is returned is the rest)
  const lists = renderer.renderLists, get = lists.get;
  lists.get = (s, depth) => {
    const l = get(s, depth);
    if (s === scene && !l._kept) {
      const init = l.init, finish = l.finish;
      l._kept = true;
      l.init = () => { init(); if (ctl.on && R.eye() === camera) { list = l; R.once(walk); } };
      l.finish = () => { finish(); R.once(null); rest.length = 0; };
    }
    return l;
  };
  return ctl;
}

/** @param renderer the game's  @param block a Float32Array uniform every material shares (look.js lookData)
 *  Returns { on } (set false: three draws everything), or null where it does not apply.
 *  on: whether it is used where the page does not say (game.js: on desktop); ?fastdraw=0 / 1 overrides.
 *  It was off from 2026-12-11 to 12-24: worst frames had got worse uncapped, single GL calls held up by a GPU
 *  process that fell behind. Buildings that come apart have since tripled the draws of a fight. Measured again on
 *  v1.30.30 against v1.30.29 (RTX 4060, 60 Hz, the real clock, with that build's other savings): New York fight
 *  47 -> 53 fps, frames over 33 ms 30 -> 19; Tokyo rampage 1% low 28-30 -> 31-33, slowest frames no longer. Drawn both ways,
 *  some 280 moments of every mode (first person inside its own frames, where hooks change the material) were
 *  the same picture. */
export function installFastDraw(renderer, block, on = false) {
  const asked = location.search.match(/[?&]fastdraw=([01])\b/);
  if (THREE.REVISION !== '160' || !renderer.capabilities.isWebGL2 || !(asked ? asked[1] === '1' : on)) return null;
  const gl = renderer.getContext(), state = renderer.state, properties = renderer.properties, info = renderer.info;
  const slow = renderer.renderBufferDirect, render0 = renderer.render;
  if (!slow || !render0 || !state || !state.useProgram || !state.setMaterial || !properties || !info.update) return null;
  const ctl = { on: true, fast: 0, slow: 0, vaos: 0 }; // (vaos: vertex arrays of ours alive now)
  let textures = null;       // three's WebGLTextures, met on the first upload
  // A lost context: three makes its state, texture and property managers anew when it comes back, and
  // every GL object is gone. Three draws everything from then on.
  renderer.domElement.addEventListener('webglcontextlost', () => { ctl.on = false; textures = null; threeVAO = glVAO = null; inFast = false; P = C = OFF; });

  // ---- what three has bound and uploaded
  const bindVAO = gl.bindVertexArray;
  let threeVAO = null, glVAO = null;
  gl.bindVertexArray = function (v) { threeVAO = glVAO = v; bindVAO.call(gl, v); };
  const deleteVAO = gl.deleteVertexArray;
  gl.deleteVertexArray = function (v) { if (v === threeVAO) threeVAO = null; if (v === glVAO) glVAO = null; deleteVAO.call(gl, v); }; // (one that is bound is unbound by that)
  // The GL buffer of each attribute array (three keeps them to itself)
  const bufferData = gl.bufferData, deleteBuffer = gl.deleteBuffer;
  const bufOf = new WeakMap(), gone = new WeakSet();
  let epoch = 0;             // up by one whenever an array's buffer is made again
  gl.bufferData = function (target, data) {
    bufferData.apply(gl, arguments);
    // (part of an array, sent with an offset: fxBatch.js's cards, one array for every run of them. No geometry of three's,
    // and counted as one it had every remembered draw look its buffers up again while there was any effect on screen)
    if (arguments.length > 3) return;
    if ((target !== gl.ARRAY_BUFFER && target !== gl.ELEMENT_ARRAY_BUFFER) || !ArrayBuffer.isView(data)) return;
    const b = gl.getParameter(target === gl.ARRAY_BUFFER ? gl.ARRAY_BUFFER_BINDING : gl.ELEMENT_ARRAY_BUFFER_BINDING), old = bufOf.get(data);
    if (old !== undefined) epoch++;
    bufOf.set(data, old && !gone.has(old) ? null : b); // (two attributes over one array: which buffer is whose? three draws those)
  };
  gl.deleteBuffer = function (b) { if (b) { gone.add(b); epoch++; } deleteBuffer.call(gl, b); }; // (vertex arrays over it are checked again)
  countAttributes();

  // ---- passes
  // Everything outside the materials that a program depends on, as one number
  const keys = [];
  let lastKey = 0;
  const passKey = (scene, target) => {
    const cs = target === null ? renderer.outputColorSpace : 'srgb-linear', tm = target === null ? renderer.toneMapping : 0, sh = renderer.shadowMap.enabled ? renderer.shadowMap.type : -1;
    for (const k of keys) if (k.fog === scene.fog && k.env === scene.environment && k.cs === cs && k.tm === tm && k.sh === sh) return k.id;
    if (keys.length > 24) keys.length = 0;
    keys.push({ fog: scene.fog, env: scene.environment, cs, tm, sh, id: ++lastKey });
    return lastKey;
  };
  // P: the pass renderer.render() is making (OFF: not one for us). C: the one the draws belong to: P, or
  // the shadow map three draws inside it (no scene, its own camera).
  const OFF = { scene: undefined, camera: null };
  let P = OFF, C = OFF, serial = 0;
  const _v = new THREE.Vector3(), _em = new THREE.Color();
  renderer.render = function (scene, camera) {
    const prev = P;
    toThree(true);
    P = C = OFF;
    const env = scene.environment;
    if (ctl.on && scene.isScene === true && !camera.isArrayCamera && scene.overrideMaterial === null && !renderer.localClippingEnabled && renderer.clippingPlanes.length === 0 && !renderer.xr.isPresenting
      && (!env || env.mapping === PMREM)) {
      const target = renderer.getRenderTarget();
      P = { scene, camera, target, key: passKey(scene, target), serial: ++serial, lightsV: -1, fog: scene.fog, fogC: new THREE.Color(), shadow: false };
      if (P.fog) P.fog.color.getRGB(P.fogC, target === null ? renderer.outputColorSpace : THREE.ColorManagement.workingColorSpace);
    }
    try { render0.call(renderer, scene, camera); } finally { toThree(false); P = prev; C = OFF; }
  };
  /** The draws from here on are this pass's. */
  function into(c) { C = c; curPI = curPP = null; boundT.length = 0; }
  let inFast = false, curPI = null, curPP = null;
  const boundT = [], boundV = []; // texture and its version on each unit, while the fast draws go on
  /** The state back as three believes it is; mid: it will draw on in this pass. */
  function toThree(mid) {
    if (glVAO !== threeVAO) { glVAO = threeVAO; bindVAO.call(gl, threeVAO); }
    if (inFast && mid) state.useProgram(null);
    inFast = false;
  }

  // ---- programs
  let sigs = new Map();
  function progInfo(prog) {
    if (prog._fast) return prog._fast;
    const U = prog.getUniforms(), m = U.map, A = prog.getAttributes(), attrs = [];
    for (const name in A) if (A[name].location >= 0) attrs.push({ name, loc: A[name].location, n: A[name].locationSize });
    const s = attrs.map((x) => `${x.name}:${x.loc}`).sort().join();
    if (!sigs.has(s)) sigs.set(s, sigs.size);
    return (prog._fast = { prog, U, attrs, sig: sigs.get(s), serial: -1,
      mv: m.modelViewMatrix, nm: m.normalMatrix, mm: m.modelMatrix, rs: m.receiveShadow, proj: m.projectionMatrix, view: m.viewMatrix, cam: m.cameraPosition,
      ortho: m.isOrthographic, exp: m.toneMappingExposure, bm: m.bindMatrix, bmi: m.bindMatrixInverse, bones: m.boneTexture });
  }

  // ---- materials: what one uploads
  const known = new Set();   // every uniform name of three's own shaders (the ones below that are not handled: three draws those)
  const KIND = (o, g, m) => (o.isInstancedMesh ? (o.instanceColor !== null ? 3 : 1) : 0) | (o.isSkinnedMesh ? 4 : 0)
    | (m.vertexColors === true && g.attributes.color && g.attributes.color.itemSize === 4 ? 8 : 0) | (g.attributes.tangent && (m.normalMap || m.anisotropy > 0) ? 16 : 0);
  function eligible(o, g, m) {
    if (!o.isMesh || o.isBatchedMesh || m.wireframe || m.clippingPlanes) return false;
    for (const k in g.morphAttributes) if (g.morphAttributes[k]) return false;
    if (m.transparent && m.side === THREE.DoubleSide && m.forceSinglePass === false) return false; // (two draws, each with the material changed under it)
    if (m.isShaderMaterial) return !m.isRawShaderMaterial && !m.lights && !m.clipping && !(m.uniformsGroups && m.uniformsGroups.length);
    if (m.envMap && !(m.isMeshStandardMaterial && m.envMap.mapping === PMREM)) return false;
    return !!(m.isMeshStandardMaterial || m.isMeshBasicMaterial || m.isMeshLambertMaterial || m.isMeshDepthMaterial);
  }
  const disposed = (e) => {
    const m = e.target;
    m.removeEventListener('dispose', disposed);
    if (m._fp) for (const pp of m._fp.plans) if (pp) pp.dead = true;
    m._fp = undefined;
  };
  const fits = (pp, m) => !pp.dead && pp.version === m.version && pp.key === C.key && (!pp.lit || pp.lightsV === C.lightsV);
  /** The plan of a material for draws of one kind; made from what three has just drawn when `learn`. */
  function planFor(m, kind, learn) {
    const fp = m._fp, pp = fp && fp.plans[kind];
    if (pp && fits(pp, m)) return pp;
    if (!learn) return null;
    const mp = properties.get(m), prog = mp.currentProgram;
    if (!prog || !prog.program || mp.__version !== m.version) return null;
    if (!fp) { m._fp = { plans: [], made: 0 }; m.addEventListener('dispose', disposed); }
    if (pp) pp.dead = true;
    return (m._fp.plans[kind] = makePlan(m, kind, mp, prog, ++m._fp.made > 64)); // (a material that changes its version all the time is three's)
  }
  function makePlan(m, kind, mp, prog, no) {
    if (!known.size) for (const k in THREE.ShaderLib) for (const id in THREE.ShaderLib[k].uniforms || {}) known.add(id);
    const pi = progInfo(prog), vals = mp.uniforms, shader = m.isShaderMaterial === true;
    const pp = { pi, vals, shader, version: m.version, key: C.key, lit: mp.needsLights === true, lightsV: mp.lightsStateVersion, dead: false, ok: !no, ops: [], pass: [] };
    let unit = kind & 4 && pi.bones ? 1 : 0; // (the bones' texture first, as three does)
    for (const u of pi.U.seq) {
      const id = u.id;
      if (!(id in vals)) continue;
      const op = { k: K.GEN, u, id, v: vals[id], unit: -1, slot: -1 };
      const sampler = u.seq === undefined && u.type >= 0x8b5d && u.type <= 0x8b62 || u.type >= 0x8dc1 && u.type <= 0x8dd8;
      if (sampler) {
        if (u.type !== SAMPLER_2D || (u.size > 1)) { pp.ok = false; break; }
        op.unit = unit++;
        op.slot = shader ? -1 : SLOTS.indexOf(id);
        op.k = op.slot >= 0 ? K.SLOT : !shader && id === 'directionalShadowMap' ? K.SHADOW : K.TEX;
        if (op.k === K.SHADOW ? !Array.isArray(op.v.value) : Array.isArray(op.v.value)) { pp.ok = false; break; }
        if (op.k === K.TEX && !shader && known.has(id) && id !== 'envMap' && id !== 'uLookMap') { pp.ok = false; break; }
      } else if (m.fog === true && C.fog && id.startsWith('fog')) {
        if (!C.fog.isFogExp2 || (id !== 'fogColor' && id !== 'fogDensity')) { pp.ok = false; break; }
        op.k = id === 'fogColor' ? K.FOGC : K.FOGD;
      }
      else if (block && op.v.value === block) op.k = K.BLOCK;
      else if (!shader && id in VALUES) op.k = VALUES[id];
      else if (!shader && id.endsWith('Transform') && SLOTS.includes(id.slice(0, -9))) { op.k = K.MAT3; op.slot = SLOTS.indexOf(id.slice(0, -9)); } else if (!shader && known.has(id) && !PER_PASS.has(id)) { pp.ok = false; break; }
      // (the materials of one program share their lights, fog and block; three's ShaderMaterials may each have their own)
      if (!shader && (PER_PASS.has(id) || op.k === K.FOGC || op.k === K.FOGD || op.k === K.BLOCK)) pp.pass.push(op); else pp.ops.push(op);
    }
    return pp;
  }

  // ---- uniforms
  const f1 = (u, v) => { const c = u.cache; if (c[0] !== v) { gl.uniform1f(u.addr, v); c[0] = v; } };
  const f3 = (u, r, g, b) => { const c = u.cache; if (c[0] !== r || c[1] !== g || c[2] !== b) { gl.uniform3f(u.addr, r, g, b); c[0] = r; c[1] = g; c[2] = b; } };
  const _f16 = new Float32Array(16), _f9 = new Float32Array(9);
  function m4(u, e) {
    const c = u.cache;
    if (c.length === 16) { let i = 0; while (i < 16 && c[i] === e[i]) i++; if (i === 16) return; }
    for (let i = 0; i < 16; i++) _f16[i] = c[i] = e[i];
    gl.uniformMatrix4fv(u.addr, false, _f16);
  }
  function m3(u, e) {
    const c = u.cache;
    if (c.length === 9) { let i = 0; while (i < 9 && c[i] === e[i]) i++; if (i === 9) return; }
    for (let i = 0; i < 9; i++) _f9[i] = c[i] = e[i];
    gl.uniformMatrix3fv(u.addr, false, _f9);
  }
  /** texture.updateMatrix(), a sine and a cosine, for the textures that moved. */
  function uvMatrix(t) {
    const o = t.offset, r = t.repeat, c = t.center, k = t._fm || (t._fm = [NaN, 0, 0, 0, 0, 0, 0]);
    if (k[0] === o.x && k[1] === o.y && k[2] === r.x && k[3] === r.y && k[4] === t.rotation && k[5] === c.x && k[6] === c.y) return;
    k[0] = o.x; k[1] = o.y; k[2] = r.x; k[3] = r.y; k[4] = t.rotation; k[5] = c.x; k[6] = c.y;
    t.updateMatrix();
  }
  const _noTex = new THREE.Texture();
  function bindTex(u, unit, tex) {
    const c = u.cache;
    if (c[0] !== unit) { gl.uniform1i(u.addr, unit); c[0] = unit; }
    if (!tex) tex = _noTex;
    if (boundT[unit] === tex && boundV[unit] === tex.version) return;
    textures.setTexture2D(tex, unit);
    boundT[unit] = tex.isVideoTexture ? null : tex; boundV[unit] = tex.version;
  }
  function refresh(pp, m) {
    const ops = pp.ops, shader = pp.shader, vals = pp.vals;
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i], u = o.u;
      switch (o.k) {
        case K.SLOT: bindTex(u, o.unit, slotTex(m, o.slot) || o.v.value); break;
        case K.TEX: bindTex(u, o.unit, (shader ? vals[o.id] : o.v).value); break;
        case K.SHADOW: bindTex(u, o.unit, o.v.value[0]); break;
        case K.MAT3: {
          const t = slotTex(m, o.slot);
          if (!t) break;
          if (t._fs !== C.serial) { t._fs = C.serial; if (t.matrixAutoUpdate === true) uvMatrix(t); }
          m3(u, t.matrix.elements);
          break;
        }
        case K.OPACITY: f1(u, m.opacity); break;
        case K.ROUGH: f1(u, m.roughness); break;
        case K.METAL: f1(u, m.metalness); break;
        case K.ENVI: f1(u, m.envMapIntensity); break;
        case K.AOI: f1(u, m.aoMapIntensity); break;
        case K.DIFFUSE: { const c = m.color; f3(u, c.r, c.g, c.b); break; }
        case K.EMISSIVE: { _em.copy(m.emissive).multiplyScalar(m.emissiveIntensity); f3(u, _em.r, _em.g, _em.b); break; }
        case K.NSCALE: { const n = m.normalScale, s = m.side === THREE.BackSide ? -1 : 1, c = u.cache, x = n.x * s, y = n.y * s; if (c[0] !== x || c[1] !== y) { gl.uniform2f(u.addr, x, y); c[0] = x; c[1] = y; } break; }
        case K.IOR: f1(u, m.ior); break;
        case K.SPECI: f1(u, m.specularIntensity); break;
        case K.SPECC: { const c = m.specularColor; f3(u, c.r, c.g, c.b); break; }
        case K.ATEST: f1(u, m.alphaTest); break;
        case K.FOGC: f3(u, C.fogC.r, C.fogC.g, C.fogC.b); break;
        case K.FOGD: f1(u, C.fog.density); break;
        case K.BLOCK: if (u._fs !== C.serial) { u._fs = C.serial; u.setValue(gl, block, textures); } break;
        default: { const v = shader ? vals[o.id] : o.v; if (v.needsUpdate !== false) u.setValue(gl, v.value, textures); }
      }
    }
    if (shader) m.uniformsNeedUpdate = false;
  }
  /** A program's first draw of a pass: the camera, and what all its materials share. */
  function startProgram(pi, pp) {
    pi.serial = C.serial;
    const cam = C.camera;
    if (pi.proj) pi.proj.setValue(gl, cam.projectionMatrix);
    if (pi.view) pi.view.setValue(gl, cam.matrixWorldInverse);
    if (pi.cam) pi.cam.setValue(gl, _v.setFromMatrixPosition(cam.matrixWorld));
    if (pi.ortho) pi.ortho.setValue(gl, cam.isOrthographicCamera === true);
    if (pi.exp) pi.exp.setValue(gl, renderer.toneMappingExposure);
    for (const o of pp.pass) {
      if (o.k === K.FOGC) f3(o.u, C.fogC.r, C.fogC.g, C.fogC.b);
      else if (o.k === K.FOGD) f1(o.u, C.fog.density);
      else o.u.setValue(gl, o.v.value, textures);
    }
  }

  // ---- vertex arrays
  function glType(a) {
    const x = a.array;
    if (x instanceof Float32Array) return gl.FLOAT;
    if (x instanceof Uint16Array) return a.isFloat16BufferAttribute ? gl.HALF_FLOAT : gl.UNSIGNED_SHORT;
    if (x instanceof Int16Array) return gl.SHORT;
    if (x instanceof Uint32Array) return gl.UNSIGNED_INT;
    if (x instanceof Int32Array) return gl.INT;
    if (x instanceof Int8Array) return gl.BYTE;
    return gl.UNSIGNED_BYTE;
  }
  const bufferOf = (data) => { const b = bufOf.get(data.array); return b && !gone.has(b) ? b : null; };
  /** A geometry's vertex array for programs that number its attributes alike; an instanced mesh has its own. Null: not everything is on the GPU yet. */
  function makeVAO(pi, g, o, m) {
    const list = [], src = [], bufs = [];
    for (const a of pi.attrs) {
      let ga = g.attributes[a.name];
      if (ga === undefined && o.isInstancedMesh) { if (a.name === 'instanceMatrix') ga = o.instanceMatrix; else if (a.name === 'instanceColor' && o.instanceColor) ga = o.instanceColor; }
      if (ga === undefined) { if (m.defaultAttributeValues && m.defaultAttributeValues[a.name] !== undefined) return null; continue; }
      if (ga.isGLBufferAttribute) return null;
      const data = ga.isInterleavedBufferAttribute ? ga.data : ga, b = bufferOf(data);
      if (!b) return null;
      list.push([a, ga, data, b]); src.push(data); bufs.push(b);
    }
    const index = g.index;
    if (index !== null) { const b = bufferOf(index); if (!b) return null; src.push(index); bufs.push(b); }
    const vao = gl.createVertexArray();
    ctl.vaos++;
    bindVAO.call(gl, vao); glVAO = vao;
    for (const [a, ga, data, b] of list) {
      const type = glType(data), bytes = data.array.BYTES_PER_ELEMENT, size = ga.itemSize / a.n;
      const integer = type === gl.INT || type === gl.UNSIGNED_INT || ga.gpuType === THREE.IntType;
      const inter = ga.isInterleavedBufferAttribute === true, stride = (inter ? data.stride : ga.itemSize) * bytes;
      const per = inter ? (data.isInstancedInterleavedBuffer ? data.meshPerAttribute : 0) : (ga.isInstancedBufferAttribute ? ga.meshPerAttribute : 0);
      if (per && o.isInstancedMesh !== true && g._maxInstanceCount === undefined) g._maxInstanceCount = per * (inter ? data.count : ga.count);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      for (let i = 0; i < a.n; i++) {
        const loc = a.loc + i, off = inter ? (ga.offset + size * i) * bytes : size * i * bytes;
        gl.enableVertexAttribArray(loc);
        if (per) gl.vertexAttribDivisor(loc, per);
        if (integer) gl.vertexAttribIPointer(loc, size, type, stride, off); else gl.vertexAttribPointer(loc, size, type, ga.normalized, stride, off);
      }
    }
    if (index !== null) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[bufs.length - 1]);
    return { vao, g, sig: pi.sig, src, bufs, epoch, index, indexV: index !== null ? index.version : 0, indexType: index !== null ? glType(index) : 0, indexBytes: index !== null ? index.array.BYTES_PER_ELEMENT : 0, gv: g._fv, position: g.attributes.position };
  }
  const live = (vd) => {
    if (vd.epoch === epoch) return true;
    if (vd.vao === null) return false;
    for (let i = 0; i < vd.src.length; i++) if (bufOf.get(vd.src[i].array) !== vd.bufs[i] || gone.has(vd.bufs[i])) return false;
    vd.epoch = epoch;
    return true;
  };
  // Ours go with what they were made for: a geometry's when it is disposed (three may upload it and draw it
  // again later: they are made again then), an instanced mesh's own when it or its geometry is.
  const dropVAO = (vd) => {
    if (vd.vao) { gl.deleteVertexArray(vd.vao); ctl.vaos--; }
    vd.vao = null; vd.epoch = -1;
    if (vd.g._fgi) vd.g._fgi.delete(vd);
  };
  function geometryGone(e) {
    const g = e.target;
    g.removeEventListener('dispose', geometryGone);
    if (g._fg) for (const vd of g._fg) dropVAO(vd);
    if (g._fgi) for (const vd of [...g._fgi]) dropVAO(vd);
    g._fg = g._fgi = undefined;
  }
  function meshGone(e) {
    const o = e.target;
    o.removeEventListener('dispose', meshGone);
    o._fdl = false;
    for (const r of [o._fd, o._fs]) if (r && r.vd && r.inst) dropVAO(r.vd);
    o._fd = o._fs = undefined;
  }
  const watch = (g) => { if (!g._fg && !g._fgi) g.addEventListener('dispose', geometryGone); };
  function vaoFor(pi, g, o, m, r) {
    if (o.isInstancedMesh) {
      const old = r && r.vd;
      if (old) {
        if (r.g === g && r.im === o.instanceMatrix && r.ic === o.instanceColor && old.sig === pi.sig && old.gv === g._fv && old.index === g.index && old.position === g.attributes.position && live(old)) { old.indexV = g.index !== null ? g.index.version : 0; return old; }
        r.vd = null;
        dropVAO(old);
      }
      const vd = makeVAO(pi, g, o, m);
      if (vd) {
        watch(g);
        (g._fgi || (g._fgi = new Set())).add(vd);
        if (!o._fdl) { o._fdl = true; o.addEventListener('dispose', meshGone); }
      }
      return vd;
    }
    watch(g);
    const list = g._fg || (g._fg = []);
    for (let i = list.length - 1; i >= 0; i--) {
      const vd = list[i];
      if (vd.gv !== g._fv || vd.index !== g.index || vd.position !== g.attributes.position || !live(vd)) { dropVAO(vd); list.splice(i, 1); } else if (vd.sig === pi.sig) { vd.indexV = g.index !== null ? g.index.version : 0; return vd; }
    }
    const vd = makeVAO(pi, g, o, m);
    if (vd) list.push(vd);
    return vd;
  }

  // ---- draws
  /** Remember a draw (learn: three has just made it). Null: it cannot be made without three yet. */
  function remember(o, g, m, learn) {
    const r = C.shadow ? o._fs : o._fd;
    if (!eligible(o, g, m)) return put(o, { g, m, gv: g._fv, ok: false, pp: null, vd: null, inst: false, im: null, ic: null, kind: 0 });
    if (textures === null) return null;
    const kind = KIND(o, g, m), pp = planFor(m, kind, learn);
    if (!pp) return null;
    if (g.index !== null && g.index.version > 0 && !learn) return null; // (is this version of it on the GPU? three sees to that as it draws)
    const inst = o.isInstancedMesh === true;
    let vd = null;
    if (pp.ok) {
      vd = vaoFor(pp.pi, g, o, m, r);
      if (!vd) { put(o, undefined); return null; }
    }
    return put(o, { g, m, gv: g._fv, ok: pp.ok, pp, vd, inst, im: inst ? o.instanceMatrix : null, ic: inst ? o.instanceColor : null, kind });
  }
  const put = (o, r) => {
    const old = C.shadow ? o._fs : o._fd;
    if (old && old.inst && old.vd && old.vd !== (r && r.vd)) dropVAO(old.vd); // (an instanced mesh's own)
    if (C.shadow) o._fs = r; else o._fd = r;
    return r;
  };
  function learn(camera, scene, g, m, o) {
    toThree(true);
    ctl.slow++;
    slow.call(renderer, camera, scene, g, m, o, null);
    const mp = properties.get(m);
    if (textures === null) {
      // (the uniforms' class takes the texture manager as an argument: the next upload brings it)
      const C = mp.currentProgram && mp.currentProgram.getUniforms().constructor, up = C && C.upload;
      if (up && !C._fast) { C._fast = true; C.upload = function (a, b, c, t) { textures = t; C.upload = up; up.call(C, a, b, c, t); }; }
      return;
    }
    if (mp.needsLights) C.lightsV = mp.lightsStateVersion;
    const r = C.shadow ? o._fs : o._fd;
    // (the first lit draw of every pass comes through here, for the lights' version: nothing about it is new)
    if (r && r.ok && r.g === g && r.m === m && r.gv === g._fv && (!r.inst || (r.im === o.instanceMatrix && r.ic === o.instanceColor)) && fits(r.pp, m)
      && r.vd.index === g.index && (g.index === null || r.vd.indexV === g.index.version) && r.vd.position === g.attributes.position && live(r.vd)) return;
    remember(o, g, m, true);
  }

  renderer.renderBufferDirect = function (camera, scene, g, m, o, group) {
    let ours = group === null && P !== OFF;
    if (ours) {
      if (scene === P.scene) {
        ours = camera === P.camera && renderer.getRenderTarget() === P.target;
        if (ours && C !== P) into(P);
      } else if (scene === null && m.isMeshDepthMaterial === true && m.wireframe === false) {
        if (C.shadow !== true || C.camera !== camera) into({ scene: null, camera, target: null, key: -1, serial: ++serial, lightsV: -1, fog: null, fogC: null, shadow: true });
      } else ours = false;
    }
    if (!ours) {
      toThree(true);
      slow.call(renderer, camera, scene, g, m, o, group);
      return;
    }
    try { draw(camera, scene, g, m, o); } catch (e) {
      // (nothing known throws here; if something does, the game goes on drawn by three)
      console.warn('[renderPerf] fast draws off:', e);
      ctl.on = false; P = C = OFF;
      toThree(true);
      slow.call(renderer, camera, scene, g, m, o, group);
    }
  };
  function draw(camera, scene, g, m, o) {
    let r = C.shadow ? o._fs : o._fd;
    if (r === undefined || r.g !== g || r.m !== m || r.gv !== g._fv || (r.inst && (r.im !== o.instanceMatrix || r.ic !== o.instanceColor))) {
      r = remember(o, g, m, false);
      if (r === null) return learn(camera, scene, g, m, o);
    }
    let pp = r.pp;
    if (r.ok) {
      if (!fits(pp, m)) {
        pp = planFor(m, r.kind, false);
        if (pp === null) return learn(camera, scene, g, m, o);
        if (pp.ok && pp.pi.sig !== r.pp.pi.sig) { r = remember(o, g, m, false); if (r === null) return learn(camera, scene, g, m, o); }
        r.pp = pp; r.ok = pp.ok;
      }
    } else if (pp !== null && !fits(pp, m)) return learn(camera, scene, g, m, o);
    if (!r.ok) {
      toThree(true);
      ctl.slow++;
      return slow.call(renderer, camera, scene, g, m, o, null);
    }
    const index = g.index;
    let vd = r.vd;
    if (vd.index !== index || (index !== null && vd.indexV !== index.version) || vd.position !== g.attributes.position || (vd.epoch !== epoch && !live(vd))) {
      put(o, undefined);
      return learn(camera, scene, g, m, o);
    }
    let skin = null;
    if (r.kind & 4) { skin = o.skeleton; if (!skin || skin.boneTexture === null) return learn(camera, scene, g, m, o); }

    // three has the state now: take it
    if (!inFast) { inFast = true; curPI = curPP = null; boundT.length = 0; }
    ctl.fast++;
    const pi = pp.pi;
    if (curPI !== pi) {
      state.useProgram(pi.prog.program);
      curPI = pi;
      if (pi.serial !== C.serial) startProgram(pi, pp);
    }
    if (skin !== null) {
      if (pi.bm) m4(pi.bm, o.bindMatrix.elements);
      if (pi.bmi) m4(pi.bmi, o.bindMatrixInverse.elements);
      if (pi.bones) bindTex(pi.bones, 0, skin.boneTexture);
    }
    // (mirrored: the sign of the matrix's upper 3x3)
    const e = o.matrixWorld.elements;
    const cw = e[0] * (e[5] * e[10] - e[6] * e[9]) - e[4] * (e[1] * e[10] - e[2] * e[9]) + e[8] * (e[1] * e[6] - e[2] * e[5]) < 0;
    if (curPP !== pp) { refresh(pp, m); state.setMaterial(m, cw); curPP = pp; } else {
      if (pp.shader && m.uniformsNeedUpdate === true) refresh(pp, m);
      // (every time, as three does: the shadow map's one material takes the side of each thing it draws, and in first person
      // the body is drawn with its colour and depth masked by a hook, and the arms in the same skin without. What has not
      // changed costs a comparison)
      state.setMaterial(m, cw);
    }
    if (pi.rs) { const c = pi.rs.cache, v = o.receiveShadow; if (c[0] !== v) { gl.uniform1i(pi.rs.addr, v); c[0] = v; } }
    if (pi.mv) m4(pi.mv, o.modelViewMatrix.elements);
    if (pi.nm) m3(pi.nm, o.normalMatrix.elements);
    if (pi.mm) m4(pi.mm, e);

    const dr = g.drawRange, n = index !== null ? index.count : vd.position !== undefined ? vd.position.count : Infinity;
    const start = dr.start > 0 ? dr.start : 0, end = dr.start + dr.count < n ? dr.start + dr.count : n, count = end - start;
    if (count < 0 || count === Infinity) return;
    let times = 1;
    if (r.inst) times = o.count;
    else if (g.isInstancedBufferGeometry === true) times = Math.min(g.instanceCount, g._maxInstanceCount !== undefined ? g._maxInstanceCount : Infinity);
    else {
      if (glVAO !== vd.vao) { glVAO = vd.vao; bindVAO.call(gl, vd.vao); }
      if (index !== null) gl.drawElements(TRIANGLES, count, vd.indexType, start * vd.indexBytes); else gl.drawArrays(TRIANGLES, start, count);
      info.update(count, TRIANGLES, 1);
      return;
    }
    if (times === 0) return;
    if (glVAO !== vd.vao) { glVAO = vd.vao; bindVAO.call(gl, vd.vao); }
    if (index !== null) gl.drawElementsInstanced(TRIANGLES, count, vd.indexType, start * vd.indexBytes, times); else gl.drawArraysInstanced(TRIANGLES, start, count, times);
    info.update(count, TRIANGLES, times);
  }
  return ctl;
}
