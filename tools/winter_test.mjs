// Winter Chicago: a stage over the ordinary city. What its snow is put on and taken off again, that the summer water keeps
// its shader, and that nothing outside the menu knows the stage's own key.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

globalThis.window = globalThis;
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.location = { search: '?q=high' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const THREE = await import('three');
const chunk0 = THREE.ShaderChunk.emissivemap_fragment;
const { setSnow, snowOn, snowMaterial, dressSnow, snowCount } = await import('../src/levels/winterSnow.js');
const { DUST } = await import('../src/rubbleLook.js');
const { WINTER_LOOK, makeSnowfall, snowBanks, treeLights, christmasTree } = await import('../src/levels/chicagoWinter.js');
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const std = (o = {}, name = '') => { const m = new THREE.MeshStandardMaterial(o); m.name = name; return m; };

test('summer: no shader text, no material is touched', () => {
  assert.equal(THREE.ShaderChunk.emissivemap_fragment, chunk0);
  const m = std(), v = m.version; snowMaterial(m);
  assert.equal(m.version, v); assert.equal(m.defines.LOOK_SNOW, undefined); assert.equal(snowOn(), false);
  assert.equal(setSnow(false), false, 'no change'); assert.equal(THREE.ShaderChunk.emissivemap_fragment, chunk0);
});

test('winter puts snow on what stands in the city, and summer takes all of it off again', () => {
  const dust = DUST.getHex(), wall = std({}, 'gen_low2_loft'), ground = std(), beacon = std(), glass = std({ transparent: true }), ring = std({}, 'arena_mat'), stands = std({}, 'arena_struct'), rooms = new THREE.MeshLambertMaterial(), water = std();
  ground.userData.chicagoWeather = true; beacon.userData.snow = 0; water.customProgramCacheKey = () => 'chi-water-ice-v1';
  const city = new THREE.Group(), box = new THREE.BoxGeometry();
  for (const m of [wall, ground, beacon, glass, ring, rooms, water, stands]) city.add(new THREE.Mesh(box, m));
  const pool = new THREE.InstancedMesh(box, std(), 1); pool.userData.rubblePool = true; city.add(pool);
  assert.equal(setSnow(true), true); assert.equal(setSnow(true), false);
  assert.ok(THREE.ShaderChunk.emissivemap_fragment.startsWith(chunk0) && THREE.ShaderChunk.emissivemap_fragment.includes('LOOK_SNOW'));
  dressSnow(city);
  assert.deepEqual([wall, ground, beacon, glass, ring, rooms, water, pool.material, stands].map((m) => m.defines?.LOOK_SNOW), [1, 2, undefined, undefined, undefined, undefined, undefined, undefined, 1]);
  assert.equal(wall.defines.STANDARD, '', 'its own defines stay'); assert.equal(snowCount(), 3); assert.notEqual(DUST.getHex(), dust);
  const v = wall.version; dressSnow(city); assert.equal(wall.version, v, 'a second time: nothing to do');
  assert.equal(setSnow(false), true); assert.equal(snowCount(), 0); assert.equal(DUST.getHex(), dust);
  for (const m of [wall, ground]) { assert.deepEqual(m.defines, { STANDARD: '' }); }
  assert.ok(wall.version > v, 'its summer program is looked up again');
});

test('the snow term brings no uniform of its own, and is all behind its define', async () => {
  const { SNOW_GLSL } = await import('../src/levels/winterSnow.js');
  assert.doesNotMatch(SNOW_GLSL, /\buniform\b/);
  const t = SNOW_GLSL.trim(); assert.ok(t.startsWith('#if defined( LOOK_SNOW )') && t.endsWith('#endif'));
  assert.equal((t.match(/^\s*#if/gm) || []).length, (t.match(/^\s*#endif/gm) || []).length);
});

test('ice is laid over the summer water: that keeps its text and its key', async () => {
  globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }) };
  const { makeWaterMaterial, bakeShoreField } = await import('../src/levels/chicago_water.js');
  const square = [[-20, -20], [20, -20], [20, 20], [-20, 20]], field = bakeShoreField([{ kind: 'lake', polygon: square, holes: [] }], [], { x0: -40, z0: -40, x1: 40, z1: 40 });
  const compile = (m) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(sh); return sh; };
  const summer = makeWaterMaterial(field), ice = makeWaterMaterial(field, { ice: true }), a = compile(summer), b = compile(ice);
  assert.equal(summer.customProgramCacheKey(), 'chi-water-lakefront-v7a'); assert.notEqual(ice.customProgramCacheKey(), summer.customProgramCacheKey());
  assert.doesNotMatch(a.fragmentShader, /wIce/); assert.equal(a.vertexShader, b.vertexShader);
  assert.ok((b.fragmentShader.match(/wIce/g) || []).length >= 6, 'the plates, the waves and the reflection all know the ice');
  assert.deepEqual(Object.keys(a.uniforms), Object.keys(b.uniforms));
});

test('the light of the winter key is made of fields the look layer knows', async () => {
  const look = read('src/look.js'), first = look.slice(look.indexOf('const KEYS = ['), look.indexOf('{ // sunset'));
  for (const k of Object.keys(WINTER_LOOK.key)) assert.match(first, new RegExp(`\\b${k}:`), k);
});

test('snow in the air is one draw that follows the clock it is given, off the replay tape', () => {
  const scene = new THREE.Scene(); let t = 3;
  const s = makeSnowfall(scene, () => t, 50), cam = new THREE.PerspectiveCamera(70, 1.6, 0.5, 2000); cam.position.set(400, 20, -300); cam.updateMatrixWorld();
  assert.equal(scene.children.length, 1); assert.equal(s.userData.kcDerived, true); assert.equal(s.frustumCulled, false); assert.equal(s.material.depthWrite, false);
  const gl = { getRenderTarget: () => null, getDrawingBufferSize: (v) => v.set(1280, 720) };
  s.onBeforeRender(gl, scene, cam); assert.equal(s.material.uniforms.uT.value, 3); assert.equal(s.material.uniforms.uCam.value.x, 400);
  t = 1; s.onBeforeRender(gl, scene, cam); assert.equal(s.material.uniforms.uT.value, 1, 'and back, in a replay');
});

test('the banks stand beside the street, face up, and keep out of the lanes', () => {
  const roads = [{ kind: 'major', width: 6, points: [[-60, 0], [60, 0]] }, { kind: 'minor', width: 4, points: [[0, -60], [0, 60]] }];
  const on = (x, z, pad) => Math.abs(z) < 3 + pad && Math.abs(x) < 60 || Math.abs(x) < 2 + pad && Math.abs(z) < 60;
  const gs = snowBanks(roads, { on, skip: () => false }); assert.ok(gs.length);
  let n = 0;
  for (const g of gs) {
    const p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { n++; assert.ok(p.getY(i) >= 0 && p.getY(i) < 0.6); assert.ok(q.getY(i) > 0, 'its top is up'); if (i % 4 === 1) assert.ok(!on(p.getX(i), p.getZ(i), 0), `a crest in the lanes at ${p.getX(i)}, ${p.getZ(i)}`); }
  }
  assert.ok(n > 300);
});

test('the tree goes over like any other: slender, under ten units, on its foot', () => {
  const { body, lights } = christmasTree(); body.computeBoundingBox(); lights.computeBoundingBox();
  const b = body.boundingBox.clone().union(lights.boundingBox), h = b.max.y - b.min.y, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
  assert.ok(h < 10 && w <= h * 1.25 && b.min.y < 0.5, `${h} x ${w}`);
  assert.ok(lights.attributes.position.count / 3 < 6000);
  const wood = new THREE.CylinderGeometry(1, 1, 8, 8, 6), strung = treeLights(wood, 40, 0.1); assert.equal(strung.attributes.position.count, 40 * 12); assert.equal(strung.userData.noTwin, true, 'no coarse twin of bulbs');
});

test('the stage is a menu entry over chicago: saves, online, tour and missions never see its key', async () => {
  const game = read('src/game.js');
  assert.match(game, /chicago_winter: \{ base: 'chicago', winter: true,/);
  assert.match(game, /playerStorage\.setItem\(LEVEL_KEY, _base\(level\)\)/);
  assert.match(game, /level: _base\(selectedLevel\), winter: world\.winter/);
  assert.match(game, /const needSwitch = world\.stage !== selectedLevel/);
  assert.equal((game.match(/onlineUI\.open\(modePicker\.value, _base\(selectedLevel\)/g) || []).length, 3); assert.doesNotMatch(game, /onlineUI\.open\(modePicker\.value, selectedLevel/);
  assert.match(game, /_stageOpen = \(lv\) => !LEVELS\[lv\]\.winter \|\| !isHidden\('santa'\)/);
  const { CITIES } = await import('../src/online/protocol.js'), { CHALLENGE_CITIES } = await import('../src/havocChallenges.js'), { TROPHY_CITIES } = await import('../src/achievements.js');
  for (const list of [CITIES, CHALLENGE_CITIES, TROPHY_CITIES]) assert.equal(list.includes('chicago_winter'), false);
  const page = read('index.html'); assert.match(page, /\.level-card\[hidden\] \{ display: none; \}/); assert.match(page, /:not\(\[data-level="chicago_winter"\]\) \{ display: none; \}/);
});
