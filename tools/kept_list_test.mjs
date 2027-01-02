// The picture's draw list as src/renderPerf.js keeps it (keepDrawList), against three's own: a real WebGLRenderer on a card that only takes
// notes. Whatever is added, taken out, hidden, moved, written, swapped or thrown away, the list must hold the same things in the same order
// at the same depths, and everything in it must be on the card as it now is.
import test from 'node:test';
import assert from 'node:assert/strict';

// ---- a card that draws nothing and remembers which array it was sent last for each buffer, and at which version
class WebGL2RenderingContext {}
const versions = new Map(); // array -> the version of what holds it, now
function card() {
  const held = new Map(), GL = new WebGL2RenderingContext(), K = { VERSION: 0x1f02, VIEWPORT: 0x0ba2, SCISSOR_BOX: 0x0c10 };
  let bound = null;
  const own = {
    held, VERSION: K.VERSION, SHADING_LANGUAGE_VERSION: 0x8b8c, VIEWPORT: K.VIEWPORT, SCISSOR_BOX: K.SCISSOR_BOX, ARRAY_BUFFER: 0x8892, ELEMENT_ARRAY_BUFFER: 0x8893,
    FRAMEBUFFER_COMPLETE: 0x8cd5, ACTIVE_UNIFORMS: 0x8b86, ACTIVE_ATTRIBUTES: 0x8b89, LINK_STATUS: 0x8b82, FLOAT: 0x1406, UNSIGNED_INT: 0x1405, INT: 0x1404,
    getContextAttributes: () => ({ alpha: false, depth: true, stencil: false, antialias: false }),
    getParameter: (p) => (p === K.VERSION ? 'WebGL 2.0' : p === 0x8b8c ? 'WebGL GLSL ES 3.00' : p === K.VIEWPORT || p === K.SCISSOR_BOX ? [0, 0, 64, 64] : 16),
    getExtension: () => null, getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getProgramParameter: (p, k) => (k === 0x8b86 || k === 0x8b89 ? 0 : true), getShaderParameter: () => true, getProgramInfoLog: () => '', getShaderInfoLog: () => '', getShaderSource: () => '',
    checkFramebufferStatus: () => 0x8cd5, getError: () => 0, isContextLost: () => false,
    bindBuffer(target, b) { bound = b; }, deleteBuffer(b) { if (b && b.array && held.get(b.array) === b) held.delete(b.array); },
    bufferData(target, data) { bound.array = data; bound.v = versions.get(data); held.set(data, bound); }, bufferSubData(target, at, data) { assert.equal(bound.array, data); bound.v = versions.get(data); },
  };
  for (const k of ['createBuffer', 'createTexture', 'createProgram', 'createShader', 'createFramebuffer', 'createRenderbuffer', 'createVertexArray']) own[k] = () => ({});
  return new Proxy(GL, { get: (t, k) => (k === 'constructor' ? WebGL2RenderingContext : k in own ? own[k] : typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? (own[k] = 90000 + Object.keys(own).length) : (own[k] = () => {})), set: (t, k, v) => { own[k] = v; return true; } });
}
globalThis.WebGL2RenderingContext = WebGL2RenderingContext;
globalThis.location ||= { search: '' };
const THREE = await import('three');
const { quickStill, keepDrawList } = await import('../src/renderPerf.js');
const makeRenderer = () => {
  const gl = card(), heard = {};
  const canvas = { width: 64, height: 64, style: {}, addEventListener: (k, f) => { (heard[k] ||= []).push(f); }, removeEventListener() {}, getContext: () => gl };
  const r = new THREE.WebGLRenderer({ canvas, context: gl }); r.held = gl.held; r.hear = (k) => { for (const f of heard[k] || []) f({ preventDefault() {} }); };
  return r;
};
const items = (r, s) => { const l = r.renderLists.get(s, 0); return [...l.opaque, ...l.transmissive, ...l.transparent]; };

test('the kept draw list is the one three makes, and sends the card the same', () => {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
  const R = makeRenderer(), Q = makeRenderer(); R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false;
  const cam = new THREE.PerspectiveCamera(60, 1, 0.5, 400), other = new THREE.PerspectiveCamera(50, 1, 0.5, 400); cam.position.set(0, 20, 60); cam.layers.enable(2); other.position.set(40, 30, 0); other.lookAt(0, 0, 0);
  // (Q draws the same things from a scene of its own, which has nothing kept and goes through all of them)
  const scene = new THREE.Scene(), plain = new THREE.Scene(); plain.matrixWorldAutoUpdate = false; scene.matrixAutoUpdate = false;
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(8, 8); sun.shadow.camera.left = sun.shadow.camera.bottom = -80; sun.shadow.camera.right = sun.shadow.camera.top = 80; sun.position.set(30, 60, 20); scene.add(sun, sun.target);
  quickStill(scene); const kept = keepDrawList(scene, R, cam, true); assert.ok(kept && kept.on);
  const shade = sun.shadow.updateMatrices; sun.shadow.updateMatrices = function (l) { scene.rest.shade(); shade.call(this, l); };
  scene.onBeforeRender = (r, s, c) => { scene.rest.sift(true, c); }; scene.onAfterRender = () => { scene.rest.sift(false); };

  // ---- what there is: geometries of their own, with shared corners, interleaved, with shapes to blend; materials of every list
  const at = (n = 2) => new THREE.BufferAttribute(new Float32Array(n * 3).map(() => rnd()), 3);
  const shared = { position: at(), normal: at() }, ball = () => new THREE.Sphere(new THREE.Vector3(rnd() * 2, rnd() * 2, 0), 1 + rnd() * 3);
  const geo = () => { const g = new THREE.BufferGeometry(), k = rnd(); g.boundingSphere = ball();
    if (k < 0.5) for (const n in shared) g.attributes[n] = shared[n]; else if (k < 0.6) { const b = new THREE.InterleavedBuffer(new Float32Array(12), 6); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(b, 3, 3)); } else { g.setAttribute('position', at()); g.setAttribute('normal', at()); }
    if (k > 0.9) g.morphAttributes.position = [at()];
    g.addGroup(0, 1, 0); g.addGroup(1, 1, 1); return g; };
  const mats = Array.from({ length: 9 }, (_, i) => new THREE.MeshBasicMaterial({ transparent: i % 3 === 0 })); mats.push(new THREE.MeshPhysicalMaterial({ transmission: 0.5 })); for (const m of mats) m.visible = true;
  const geos = Array.from({ length: 90 }, geo), all = [], out = [], groups = [];
  const im = () => new THREE.InstancedBufferAttribute(new Float32Array(32).map((_, i) => (i % 5 === 0 ? 1 : 0)), 16);
  const place = (o) => { o.position.set((rnd() - 0.5) * 160, rnd() * 20, (rnd() - 0.5) * 160); o.scale.setScalar(0.4 + rnd() * 2); o.rotation.y = rnd() * 6; };
  const make = () => {
    const k = rnd(), g = pick(geos), m = rnd() < 0.06 ? [pick(mats), pick(mats)] : pick(mats); let o;
    if (k < 0.5) o = new THREE.Mesh(g, m); else if (k < 0.85) { o = new THREE.InstancedMesh(g, m, 2); o.instanceMatrix = rnd() < 0.3 && all.length ? (all.find((q) => q.isInstancedMesh) || o).instanceMatrix : im(); if (rnd() < 0.5) o.boundingSphere = ball(); if (rnd() < 0.3) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(6), 3); } else if (k < 0.9) { o = new THREE.Sprite(new THREE.SpriteMaterial()); } else if (k < 0.93) o = new THREE.Points(g, new THREE.PointsMaterial()); else { o = new THREE.Group(); if (rnd() < 0.3) o.renderOrder = 2; groups.push(o); }
    place(o); o.castShadow = rnd() < 0.3; if (rnd() < 0.15) o.frustumCulled = false; if (rnd() < 0.2) { o.updateMatrixWorld(); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; } return o;
  };
  const hid = new Set(), inScene = (o) => { for (let p = o; p; p = p.parent) if (p === scene) return true; return false; };
  let drawn = 0, straight = 0, shadows = 0; const casters = []; // (the draws themselves are left out: what goes to the card goes as the list is made)
  R.renderBufferDirect = (c, s, g, m, o) => { if (s === null) casters.push(o); }; Q.renderBufferDirect = () => {};
  const empty = new THREE.Scene(), parts = (o) => { const g = o.geometry, L = g ? [...Object.values(g.attributes), ...(g.morphAttributes.position || [])].map((q) => (q.isInterleavedBufferAttribute ? q.data : q)) : []; for (const q of [o.instanceMatrix, o.instanceColor]) if (q) L.push(q); return L; };
  const note = (o) => { for (const q of parts(o)) versions.set(q.array, q.version); };
  const fresh = (o, n) => {
    for (const q of parts(o)) assert.equal(R.held.get(q.array)?.v, q.version, `what is drawn is on the card, step ${n}`);
    // (and three has its ear at what is drawn, both of them here: a thing thrown away must give its buffers back)
    if (!o.isSprite) assert.equal(o.geometry._listeners.dispose.length, 2, `a geometry's end will be heard, step ${n}`); if (o.isInstancedMesh) assert.equal(o._listeners.dispose.length, 2, `a mesh's end will be heard, step ${n}`);
  };
  const look = (n) => {
    scene.traverse(note); casters.length = 0;
    // (three looks at a geometry once per count of its frames, and a shadow pass has the count of the next picture: with another picture in
    // between, as the game's own passes are, everything must be there at once, else with the picture after the next)
    const apart = rnd() < 0.7, dark = rnd() < 0.4; if (apart) R.render(empty, other);
    R.shadowMap.needsUpdate = dark;
    const eye = rnd() < 0.1 ? other : cam; eye.updateMatrixWorld(); R.render(scene, eye); const mine = items(R, scene).map((i) => ({ ...i }));
    if (eye === cam) { drawn += mine.length; straight += kept.kept; }
    plain.children = scene.children; Q.render(plain, eye); const theirs = items(Q, plain);
    assert.equal(mine.length, theirs.length, `as many, step ${n}`);
    for (let i = 0; i < mine.length; i++) for (const k of ['object', 'geometry', 'material', 'groupOrder', 'renderOrder', 'z', 'group', 'id']) assert.ok(mine[i][k] === theirs[i][k], `${k} of ${i}, step ${n}`);
    if (apart) for (const i of mine) fresh(i.object, n);
    if (dark) { shadows += casters.length; for (const o of casters) assert.ok(o.castShadow); }
  };
  for (let n = 0; n < 4000; n++) {
    const r = rnd(), o = pick(all), here = o && inScene(o);
    if (r < 0.2 || !o) { const q = make(); (groups.length && rnd() < 0.35 ? pick(groups.filter(inScene)) || scene : scene).add(q); all.push(q); }
    else if (r < 0.26 && here) { o.removeFromParent(); out.push(o); }
    else if (r < 0.32 && out.length) scene.add(out.pop());
    else if (r < 0.37) { if (!hid.has(o)) o.visible = !o.visible; }
    else if (r < 0.5) { place(o); o.updateMatrix(); if (!o.matrixWorldAutoUpdate) o.matrixWorld.copy(o.matrix); }
    else if (r < 0.6 && o.geometry) { const g = o.geometry; pick([...Object.values(g.attributes), ...(g.morphAttributes.position || [])]).needsUpdate = true; }
    else if (r < 0.65 && o.isInstancedMesh) (o.instanceColor && rnd() < 0.5 ? o.instanceColor : o.instanceMatrix).needsUpdate = true;
    else if (r < 0.69 && o.isInstancedMesh) o.instanceMatrix = im();
    else if (r < 0.71 && o.isInstancedMesh) { o.instanceColor = o.instanceColor && rnd() < 0.3 ? null : new THREE.InstancedBufferAttribute(new Float32Array(6), 3); }
    else if (r < 0.75 && o.isMesh) { o.geometry = pick(geos); if (o.isInstancedMesh) o.boundingSphere = null; }
    else if (r < 0.78 && o.isMesh) o.material = rnd() < 0.1 ? [pick(mats), pick(mats)] : pick(mats);
    else if (r < 0.8) { const g = pick(geos); g.setAttribute('normal', at()); }
    else if (r < 0.82) { const g = pick(geos); g.attributes = { position: rnd() < 0.7 ? pick(geos).attributes.position : at(), normal: g.attributes.normal }; }
    else if (r < 0.85) { const g = pick(geos); if (rnd() < 0.7) g.dispose(); else { const own = g.attributes; g.attributes = {}; g.dispose(); g.attributes = own; } } // (the second: only its vertex array, as city.js lets a piece go)
    else if (r < 0.87 && o.isInstancedMesh) o.dispose();
    else if (r < 0.9) { const m = pick(mats); if (rnd() < 0.5) m.visible = !m.visible; else m.transparent = !m.transparent; }
    else if (r < 0.92) o.renderOrder = Math.floor(rnd() * 3) - 1;
    else if (r < 0.94) o.layers.mask = rnd() < 0.5 ? 1 : pick([2, 4, 0]);
    else if (r < 0.95) o.frustumCulled = !o.frustumCulled;
    else if (r < 0.96 && o.parent === scene) { if (rnd() < 0.5) { o.visible = false; scene.rest.hide(o); hid.add(o); } else { scene.rest.show(o); hid.delete(o); o.visible = true; } }
    else if (r < 0.97 && o.geometry) { const b = o.boundingSphere || o.geometry.boundingSphere; if (b) b.radius = 1 + rnd() * 6; }
    else if (r < 0.98 && here) { scene.userData.replay = true; look(n); scene.userData.replay = false; }
    cam.position.x += rnd() - 0.5; cam.rotation.y = (rnd() - 0.5) * 2;
    if (rnd() < 0.7) look(n);
  }
  assert.ok(drawn > 20000, 'something to see: ' + drawn); assert.ok(straight > drawn * 0.4, `most of it is not asked again: ${straight} of ${drawn}`); assert.ok(shadows > 1000);
  // ---- a lost card: everything is three's from then on
  kept.kept = 0; R.hear('webglcontextlost'); assert.equal(kept.on, false);
});
