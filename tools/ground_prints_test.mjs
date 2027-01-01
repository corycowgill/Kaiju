// Footprints (src/groundPrints.js, src/kaijuFeet.js): one print for every foot that comes down, where the ground can take one.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.location = { search: '?q=high' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const THREE = await import('three');
const { KIND, press } = await import('../src/groundField.js');
const { feetOf, SOLE_PX } = await import('../src/kaijuFeet.js');
const { GroundPrints, PRINTS } = await import('../src/groundPrints.js');

const sole = (key, side) => {
  const N = SOLE_PX, P = new Float32Array(N * N), half = 7;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i / N * 2 - 1) * half / 2.5, v = (j / N * 2 - 1) * half / 4; P[j * N + i] = Math.max(0, Math.min(1, (1 - Math.hypot(u, v)) * 4)); }
  return { key, side, cu: 0, cv: 1, L: 8, W: 5, half, plant: 1.5, toe: 0.5, press: P };
};
/** Two legs on a body: foot(side, x, z, lift) puts one where it is wanted (u). */
const kaiju = (key = 'test', size = 1) => {
  const root = new THREE.Group(), bones = [], index = {}, wp = [], k = 18 * size;
  root.scale.setScalar(k);
  for (const n of ['Hips', 'LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase']) { const b = new THREE.Bone(); index[n] = bones.push(b) - 1; wp.push(new THREE.Vector3(0, n === 'Hips' ? 12 : 1.5, 0)); (n === 'Hips' ? root : /Toe/.test(n) ? bones[bones.length - 2] : bones[0]).add(b); }
  const glb = { root, rest: { bones, index, wp }, soles: [sole(key, 0), sole(key, 1)] }, at = (n, x, y, z) => bones[index[n]].position.set(x / 18, y / 18, z / 18);
  at('Hips', 0, 12, 0);
  const foot = (s, x, z, lift) => { const n = s ? 'Right' : 'Left'; at(n + 'Foot', x, lift - 10.5, z); at(n + 'ToeBase', 0, -1, 2); };
  foot(0, 4, 0, 0); foot(1, -4, 0, 0);
  return { glb, foot, root };
};
const city = (kindAt = () => KIND.ASPHALT, o = {}) => {
  const calls = { press: [], landing: [], crater: [] };
  const ground = { kindAt, solid: (x, z) => kindAt(x, z) < KIND.DECK, heightAt: o.heightAt || (() => 0), press: (q) => calls.press.push(q), landing: (f, d) => calls.landing.push([f, d]), crater: (...a) => calls.crater.push(a),
    field: { brokenAt: o.brokenAt || (() => 0), page: () => -1, worth: [], stamped: 0, count: o.heightAt ? 1 : 0 } };
  const world = { time: 1, ground, arena: o.arena || null, isWater: o.isWater || null };
  return { world, calls, prints: new GroundPrints(new THREE.Scene(), world) };
};
/** n steps of 9 u forward; returns what was told of each footfall. */
const walk = (C, K, n, told = []) => {
  const body = { glb: K.glb, free: true, air: false, fast: false, step: (at, kind) => told.push([at.x, at.z, kind]), drop: null }, dt = 1 / 60, z0 = [0, 0];
  for (let i = 0; i < n; i++) { const s = i & 1; for (let t = 0; t <= 24; t++) {
    const q = t / 24, lift = 5 * Math.sin(Math.PI * Math.min(1, q * 1.2)), z = z0[s] + 9 * Math.min(1, q * 1.2);
    K.foot(s, s ? -4 : 4, z, Math.max(0, lift)); if (t === 24) z0[s] = z;
    C.world.time += dt; C.prints.step([body]);
  } }
  return told;
};

test('a walk leaves one print a step, left and right by turns', () => {
  const C = city(), K = kaiju(), told = walk(C, K, 6);
  assert.equal(told.length, 6); assert.deepEqual(told.map((a) => a[0] > 0), [true, false, true, false, true, false]);
  assert.ok(told.every((a) => a[2] === KIND.ASPHALT));
  const n = C.prints.counts(); assert.equal(n.hard, 6); assert.equal(n.soft, 0); assert.ok(n.slabs >= 6, 'slabs at the toes'); assert.equal(C.calls.press.length, 0);
});
test('soft ground gives way itself, and a kaiju that stands still leaves nothing more', () => {
  const C = city(() => KIND.GRASS), K = kaiju(), told = walk(C, K, 4);
  assert.equal(C.calls.press.length, 4); assert.equal(C.prints.counts().soft, 4); assert.equal(C.prints.counts().hard, 0);
  const P = C.calls.press[0]; assert.ok(P.depth >= 0.4 && P.depth < 0.75, `${P.depth}`); assert.ok(P.mask(0, 0) > 0.9); assert.equal(P.mask(3, 3), 0);
  for (let i = 0; i < 60; i++) { C.world.time += 1 / 60; C.prints.step([{ glb: K.glb, free: true }]); }
  assert.equal(told.length, 4); assert.equal(C.calls.press.length, 4);
});
test('no print in water, on the mat of the ring, in a crater; the step is told all the same', () => {
  for (const C of [city(() => KIND.WATER), city(undefined, { isWater: () => true }), city(undefined, { arena: { cx: 0, cz: 0, half: 90, matHalf: 94 } }), city(undefined, { heightAt: () => -1, brokenAt: () => 1 })]) {
    const told = walk(C, kaiju(), 2), n = C.prints.counts();
    assert.equal(told.length, 2); assert.ok(told.every((a) => a[2] === null)); assert.equal(n.hard + n.soft + n.slabs, 0);
  }
});
test('a foot half over the water leaves no mark that would lie on it', () => {
  const C = city((x) => (x > 4.5 ? KIND.WATER : KIND.PAVING)), K = kaiju(); walk(C, K, 2);
  assert.equal(C.prints.counts().hard, 1);
});
test('the oldest prints go: the pool never grows', () => {
  const C = city(), K = kaiju(); walk(C, K, PRINTS + 9);
  assert.equal(C.prints.counts().hard, PRINTS);
  C.prints.clear(); assert.equal(C.prints.counts().hard, 0);
});
test('a stomp is a hole under each sole, one for one landing, and none on a deck', () => {
  const C = city(), K = kaiju(); C.prints.step([{ glb: K.glb, free: true }]);
  assert.equal(C.prints.stomp(K.glb), true); assert.equal(C.calls.landing.length, 1); assert.equal(C.calls.landing[0][0].length, 2);
  assert.equal(C.prints.stomp(K.glb), true); assert.equal(C.calls.landing.length, 1, 'told twice');
  C.world.time += 1; C.prints.stomp(K.glb, 'duel'); assert.ok(C.calls.landing[1][1] < C.calls.landing[0][1]);
  C.world.time += 1; C.prints.stomp(K.glb, 'lone', { x: 4, z: 0 }); assert.equal(C.calls.landing[2][0].length, 1); assert.ok(C.calls.landing[2][1] < C.calls.landing[1][1]);
  const D = city(() => KIND.DECK); assert.equal(D.prints.stomp(kaiju().glb), false); assert.equal(D.calls.landing.length, 0);
});
test('the body stands as deep as the ground under it, not past a unit and a half, and comes up again', () => {
  let deep = -1; const C = city(undefined, { heightAt: () => deep }), K = kaiju(), b = { glb: K.glb, free: true }, run = (s) => { let last = C.prints.sunk(K.glb), most = 0; for (let t = 0; t < s; t += 1 / 60) { C.world.time += 1 / 60; C.prints.step([b]); const y = C.prints.sunk(K.glb); most = Math.max(most, Math.abs(y - last)); last = y; } return most; };
  run(0.05); assert.ok(run(1) < 0.25, 'no jump'); assert.ok(Math.abs(C.prints.sunk(K.glb) + 1) < 0.01);
  deep = -4; run(1); assert.ok(Math.abs(C.prints.sunk(K.glb) + 1.5) < 0.01);
  b.air = true; run(1); assert.equal(C.prints.sunk(K.glb), 0);
});
test('a city without broken ground, and a kaiju without feet, are no fault', () => {
  const K = kaiju(), W = { time: 1, ground: undefined, arena: null }, P = new GroundPrints(new THREE.Scene(), W), told = walk({ world: W, prints: P }, K, 2);
  assert.equal(told.length, 2); assert.equal(P.stomp(K.glb), false); assert.equal(P.sunk(K.glb), 0); assert.equal(P.sunk(null), 0);
  P.step([{ glb: { root: K.root }, free: true }, { glb: null }]); assert.equal(feetOf({}), null);
});
test('a sole pressed into the ground leaves it deeper inside than out, with a lip that keeps its turf', () => {
  const S = press({ x: 0, z: 0, yaw: 0, L: 8, W: 5, depth: 0.5, mask: (u, v) => (Math.hypot(u, v) < 1 ? 1 : 0) });
  assert.ok(S.soft); assert.ok(S.x0 < -2.5 && S.x1 > 2.5 && S.z0 < -4 && S.z1 > 4);
});
