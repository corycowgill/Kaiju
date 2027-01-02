// Footprints (src/groundPrints.js, src/kaijuFeet.js): one print for every foot that comes down, where the ground can take one.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.location = { search: '?q=high' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const THREE = await import('three');
const { KIND, press } = await import('../src/groundField.js');
const { feetOf, soleMask, FAINT, SOLE_PX } = await import('../src/kaijuFeet.js');
const { toneOf, TONES, GroundView } = await import('../src/groundView.js');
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
  const P = C.calls.press[0], d = P.depth * P.mask(0, 0); assert.ok(d >= 0.4 && d < 0.75, `${d}`); assert.equal(P.mask(3, 3), 0);
  for (let i = 0; i < 60; i++) { C.world.time += 1 / 60; C.prints.step([{ glb: K.glb, free: true }]); }
  assert.equal(told.length, 4); assert.equal(C.calls.press.length, 4);
});
test('a foot that was on a lawn carries earth on to the street, less with each step, and a new lawn fills it up', () => {
  // (six steps of each foot: one on the grass, then on the street)
  const C = city((x, z) => (z < 14 ? KIND.GRASS : KIND.PAVING)), K = kaiju(); walk(C, K, 14);
  const how = C.prints.pool.hard.geo.attributes.aHow.array, by = [[], []], at = C.prints.pool.hard.geo.attributes.aAt?.array;
  const n = C.prints.counts().hard, all = Array.from({ length: n }, (_, i) => how[i * 4]); for (let i = 0; i < n; i++) by[i & 1].push(all[i]);
  for (const side of by) {
    const mud = side.map((v) => (v - Math.floor(v + 0.02)) / 0.45); assert.ok(side.every((v) => Math.floor(v + 0.02) === KIND.PAVING), side.join());
    [1, 0.7, 0.45, 0.25, 0.1, 0].forEach((m, i) => { if (i < mud.length) assert.ok(Math.abs(mud[i] - m) < 1e-3, `print ${i}: ${mud[i]}`); }); assert.ok(mud.length >= 6);
  }
  // (the kinds stay apart in the shader, muddy or not: 1.5, 3.5 and 7.5 are its limits)
  for (let k = 0; k <= 3; k++) { const v = Math.fround(k + 0.45); assert.equal(v < 1.5, k < 1.5); assert.ok(v < 3.5); }
});
test('no earth is carried where snow lies, nor by a foot that has been in the water, nor off sand', () => {
  for (const first of [KIND.SAND, KIND.WATER]) { const C = city((x, z) => (z < 14 ? first : KIND.PAVING)); walk(C, kaiju(), 8); const how = C.prints.pool.hard.geo.attributes.aHow.array; for (let i = 0; i < C.prints.counts().hard; i++) assert.equal(how[i * 4], KIND.PAVING); }
  const C = city((x, z) => (z < 14 ? KIND.GRASS : KIND.PAVING)); C.world.winter = {}; walk(C, kaiju(), 8); assert.ok(C.prints.counts().hard > 0); assert.equal(C.prints.pool.hard.geo.attributes.aHow.array[0], KIND.PAVING);
});
test('earth is washed off in a river, and gone when the next run begins', () => {
  const side = (C) => Array.from(C.prints.pool.hard.geo.attributes.aHow.array).filter((v, i) => i % 4 === 0).slice(0, C.prints.counts().hard);
  const wade = city((x, z) => (z < 14 ? KIND.GRASS : z < 34 ? KIND.WATER : KIND.PAVING)); walk(wade, kaiju(), 14); assert.ok(wade.prints.counts().hard > 4); assert.ok(side(wade).every((v) => v === KIND.PAVING), side(wade).join());
  const K = kaiju(); walk(city(() => KIND.GRASS), K, 4); const next = city(() => KIND.PAVING); next.prints.ready(K.glb); walk(next, K, 4); assert.equal(next.prints.counts().hard, 4); assert.ok(side(next).every((v) => v === KIND.PAVING), side(next).join());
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
test('nor one that reaches over it with its toes or its side alone', () => {
  // (a step of 9 u forward from z 0, the sole 8 long and 5 wide, its middle a unit before the ankle)
  for (const wet of [(x, z) => z > 13.6, (x) => x > 6.3]) { const C = city((x, z) => (wet(x, z) ? KIND.WATER : KIND.PAVING)); walk(C, kaiju(), 1); assert.equal(C.prints.counts().hard, 0); }
  const C = city((x, z) => (z > 15 ? KIND.WATER : KIND.PAVING)); walk(C, kaiju(), 1); assert.equal(C.prints.counts().hard, 1, 'one that stands clear of it');
});
test('what stands under a sole goes down, by the size of the sole, for the one who treads and nobody else', () => {
  const felled = (size, fells, kind = KIND.ASPHALT) => { const C = city(() => kind), K = kaiju('test', size), hit = []; C.world.fellProps = (x, z, r) => hit.push([x, z, r]);
    const b = { glb: K.glb, free: true, fells }; for (const lift of [0, 0, 4, 4, 4, 2, 0, 0, 0, 0]) for (let i = 0; i < 4; i++) { K.foot(0, 4, lift ? 3 : 9, lift); C.world.time += 1 / 60; C.prints.step([b]); } return hit; };
  const big = felled(1, true), under = (H, x, z) => H.some((h) => Math.hypot(h[0] - x, h[1] - z) < h[2]);
  assert.ok(big.length >= 4 && big.length <= 6, `${big.length} circles`); const wide = big.filter((h) => h[2] > 2), mx = wide.reduce((a, h) => a + h[0], 0) / wide.length, mz = wide.reduce((a, h) => a + h[1], 0) / wide.length;
  for (const [u, v] of [[0, 0], [0, 3.6], [0, -3.6], [2.2, 0], [-2.2, 0], [1.6, 2.4], [-1.6, -2.4], [0, 4.2]]) assert.ok(under(big, mx + u, mz + v), `${u}, ${v}`);
  for (const [u, v] of [[0, 6.5], [5, 0], [-5, 0]]) assert.ok(!under(big, mx + u, mz + v), `not ${u}, ${v}`);
  assert.equal(felled(1, false).length, 0); assert.ok(felled(1, true, KIND.GRASS).length >= 2);
  const small = felled(1 / 6, true); assert.ok(small.length && small.every((h) => h[2] < 1), 'a small one fells little');
});
test('the slabs at the toes are of this city\'s own ground, and of more than one outline', () => {
  GroundView.prototype.tones.call(null, [null, [0.3, 0.2, 0.1]]);
  assert.deepEqual(toneOf(KIND.ASPHALT).toArray(), [0.3, 0.2, 0.1]); assert.deepEqual(toneOf(KIND.PAVING).toArray(), TONES[KIND.PAVING]);
  const C = city(), K = kaiju(); walk(C, K, 30); const S = C.prints.pool.slabs, c = new THREE.Color(); let n = 0;
  for (const o of S) for (let j = 0; j < o.count; j++) { o.getColorAt(j, c); n++; assert.ok(c.r > c.g && c.g > c.b, 'warm, as the street is'); }
  assert.equal(n, C.prints.counts().slabs); assert.ok(S.length > 1 && S.every((o) => o.count > 0)); GroundView.prototype.tones.call(null, null);
});
test('a print in a lawn is torn as far as the sole goes, and not between the toes', () => {
  // (three toes on a pad)
  const N = SOLE_PX, half = 7, P = new Float32Array(N * N), on = (x, z) => Math.hypot(x, z + 2) < 2 || [-2, 0, 2].some((t) => Math.abs(x - t * (1 + Math.max(0, z) * 0.12)) < 0.45 && z > -1 && z < 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) P[j * N + i] = on(((i + 0.5) / N * 2 - 1) * half, ((j + 0.5) / N * 2 - 1) * half) ? 1 : 0;
  const three = { key: 'three toes', side: 0, L: 8, W: 6, half, press: P }, S = press({ x: 0, z: 0, yaw: 0, L: 8, W: 6, depth: 0.5 / FAINT, lip: 0.2, mask: soleMask(three) });
  let in0 = 0, torn = 0, out = 0; for (let z = -7; z <= 7; z += 0.25) for (let x = -7; x <= 7; x += 0.25) { const o = S.at(x, z); if (on(x, z)) { in0++; if (o[1] > 0.5) torn++; } else if (o[1] > 0.5) out++; }
  assert.ok(torn > in0 * 0.8, `${torn} of ${in0} under it`); assert.ok(out < in0 * 0.45, `${out} beside its ${in0}`);
  assert.ok(S.at(1.3, 2.6)[1] < 0.5, 'between two toes'); assert.ok(S.at(0, -2)[0] < -0.35, 'as deep as it was asked for');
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
test('the body stands as deep as the ground under it, down to the floor of a hole stomped again and again, and comes up again', () => {
  let deep = -1; const C = city(undefined, { heightAt: () => deep }), K = kaiju(), b = { glb: K.glb, free: true }, run = (s) => { let last = C.prints.sunk(K.glb), most = 0; for (let t = 0; t < s; t += 1 / 60) { C.world.time += 1 / 60; C.prints.step([b]); const y = C.prints.sunk(K.glb); most = Math.max(most, Math.abs(y - last)); last = y; } return most; };
  run(0.05); assert.ok(run(1) < 0.25, 'no jump'); assert.ok(Math.abs(C.prints.sunk(K.glb) + 1) < 0.01);
  deep = -4; run(1); assert.ok(Math.abs(C.prints.sunk(K.glb) + 2.05) < 0.01);
  b.air = true; run(1); assert.equal(C.prints.sunk(K.glb), 0);
});
test('one foot in a hole: on whole street the other holds the body up, in rubble it gives way', () => {
  const at = (loose) => { const C = city(undefined, { heightAt: (x) => (x > 0 ? -1.8 : -0.3), brokenAt: () => loose }), K = kaiju(), b = { glb: K.glb, free: true }; for (let i = 0; i < 90; i++) { C.world.time += 1 / 60; C.prints.step([b]); } return C.prints.sunk(K.glb); };
  assert.ok(at(0) > -0.9 && at(0) < -0.6, `${at(0)}`); assert.ok(at(1) < -1.15 && at(1) > -1.5, `${at(1)}`);
});
/** One with whole legs, their knees a little forward: thigh, shin and foot hang on each other. */
const walker = (size = 1) => {
  const root = new THREE.Group(), bones = [], index = {}, wp = [], add = (n, on, x, y, z) => { const b = new THREE.Bone(); b.position.set(x / 18, y / 18, z / 18); index[n] = bones.push(b) - 1; wp.push(new THREE.Vector3(0, n === 'Hips' ? 15 : 1.5, 0)); (on ? bones[index[on]] : root).add(b); return b; };
  root.scale.setScalar(18 * size); add('Hips', null, 0, 15, 0);
  for (const [S, x] of [['Left', 5], ['Right', -5]]) { add(S + 'UpLeg', 'Hips', x, -1, 0); add(S + 'Leg', S + 'UpLeg', 0, -6, 1.5); add(S + 'Foot', S + 'Leg', 0, -6.5, -1.5); add(S + 'ToeBase', S + 'Foot', 0, -1, 2); }
  const glb = { root, rest: { bones, index, wp }, soles: [sole('walker', 0), sole('walker', 1)] }, v = new THREE.Vector3(), at = (n) => { root.updateMatrixWorld(true); return bones[index[n]].getWorldPosition(v).clone(); };
  return { glb, root, at, pose: () => bones.map((b) => b.quaternion.toArray().join()).join() };
};
/** n pictures of it standing there: its root goes down with its feet, as game.js puts it. */
const stands = (C, K, n, b = {}) => { Object.assign(b, { glb: K.glb, free: b.free ?? true }); for (let i = 0; i < n; i++) { C.world.time += 1 / 60; K.root.position.y = C.prints.sunk(K.glb); C.prints.step([b]); } return b; };
test('each leg finds its own ground: the body as low as the lower foot, the other drawn up under it', () => {
  for (const size of [1, 1 / 6]) {
    const C = city(undefined, { heightAt: (x) => (x > 0 ? 0 : -1 * size) }), K = walker(size), L0 = K.at('LeftFoot'), R0 = K.at('RightFoot'), knee = K.at('LeftLeg'), bare = K.pose(), b = stands(C, K, 90);
    assert.ok(Math.abs(C.prints.sunk(K.glb) + size) < 0.01, 'on the lower one'); const L = K.at('LeftFoot'), R = K.at('RightFoot');
    assert.ok(Math.abs(L.y - L0.y) < 0.02 * size && Math.abs(R.y - (R0.y - size)) < 0.02 * size, `both on their ground: ${L.y - L0.y}, ${R.y - R0.y}`);
    assert.ok(Math.hypot(L.x - L0.x, L.z - L0.z) < 0.01 * size, 'and where it stood'); assert.ok(K.at('LeftLeg').z > knee.z + 0.5 * size, 'the knee goes forward');
    const held = K.pose(); stands(C, K, 200, b); assert.equal(K.pose(), held, 'it does not pile up'); C.prints.step([b]); assert.equal(K.pose(), held, 'nor in a picture in which the fight stands still');
    // (what asks where a foot is gets the clip's own)
    feetOf(K.glb).read(0); assert.equal(K.pose(), bare); assert.ok(feetOf(K.glb).foot.every((f) => f.stands === 1 && Math.abs(f.lift) < 1e-6));
    // taken hold of: the clip has the legs again, by and by
    stands(C, K, 1, b); let last = K.at('LeftLeg'), most = 0; b.free = false; for (let i = 0; i < 20; i++) { stands(C, K, 1, b); const q = K.at('LeftLeg'); most = Math.max(most, Math.abs(q.z - last.z)); last = q; } assert.equal(K.pose(), bare); assert.ok(most < 0.9 * size, `${most}`);
    // (it falls down dead, and the fight's clock has stopped: no leg is left bent after the street)
    b.free = true; stands(C, K, 60, b); assert.notEqual(K.pose(), bare); K.root.rotation.z = 1.45; C.prints.step([b]); assert.equal(K.glb.rest.bones[K.glb.rest.index.LeftLeg].quaternion.x, 0); K.root.rotation.z = 0;
  }
});
test('a punch thrown in a hole ends as deep as it began; a body taken hold of is let go of the ground', () => {
  for (const [still, deep] of [[true, -1], [false, 0]]) {
    const C = city(undefined, { heightAt: () => -1 }), K = walker(), b = stands(C, K, 90); assert.ok(Math.abs(C.prints.sunk(K.glb) + 1) < 0.01);
    b.free = false; b.still = still; stands(C, K, 54, b); assert.ok(Math.abs(C.prints.sunk(K.glb) - deep) < 0.01, `${C.prints.sunk(K.glb)}`);
  }
});
test('a foot that is lifted is drawn up only as far as it would be in the ground, and one well over it not at all', () => {
  for (const [up, want] of [[1.3, 1.5], [3, 3]]) {
    const C = city(undefined, { heightAt: (x) => (x > 0 ? 0 : -1.5) }), K = walker(), B = K.glb.rest; B.bones[B.index.LeftFoot].position.y += up / 18; stands(C, K, 90);
    assert.ok(Math.abs(C.prints.sunk(K.glb) + 1.5) < 0.01, 'the body goes by the one that stands'); const y = K.at('LeftFoot').y - (up > 2 ? -1.5 : 0); assert.ok(Math.abs(y - (up > 2 ? 1.5 + want : want)) < 0.06, `${y}`);
  }
});
test('a foot that is down from one picture to the next comes to its ground in a few, not in one', () => {
  const C = city(undefined, { heightAt: (x) => (x > 0 ? -0.5 : 0) }), K = walker(), B = K.glb.rest, foot = B.bones[B.index.LeftFoot], y0 = K.at('LeftFoot').y, bend = () => K.at('LeftFoot').y - K.root.position.y - y0;
  B.bones[B.index.LeftLeg].position.set(0, -5.5 / 18, 3 / 18); foot.position.set(0, -7 / 18, -3 / 18); // (its knee well bent: a leg that can be let down)
  foot.position.y += 3 / 18; const b = stands(C, K, 60); assert.ok(Math.abs(C.prints.sunk(K.glb)) < 0.01, 'on the other one'); assert.ok(Math.abs(bend() - 3) < 0.01, 'in the air: as the clip has it');
  foot.position.y -= 3 / 18; let last = 0, most = 0; for (let i = 0; i < 90; i++) { stands(C, K, 1, b); const y = bend(); most = Math.max(most, Math.abs(y - last)); last = y; }
  assert.ok(most > 0.01 && most < 0.2, `${most} u in one picture`); assert.ok(Math.abs(K.at('LeftFoot').y - (y0 - 0.5)) < 0.02, 'and there it stands');
});
test('a sole lies down on its slope, no further than an ankle goes, about its own middle', () => {
  for (const [slope, tilt] of [[0.1, Math.atan(0.1)], [0.7, 0.26]]) {
    const C = city(undefined, { heightAt: (x, z) => z * slope }), K = walker(); stands(C, K, 90); const f = K.glb.rest.bones[K.glb.rest.index.LeftFoot], up = new THREE.Vector3(0, 1, 0).applyQuaternion(f.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(Math.abs(Math.acos(up.y) - tilt) < 0.01 && up.z < 0 && Math.abs(up.x) < 0.01, `${up.toArray()}`);
    // the sole's middle (1 u ahead of the ankle, 1.5 under it) stays over the same spot
    const m = K.at('LeftFoot').add(new THREE.Vector3(0, -1.5, 1).applyQuaternion(f.getWorldQuaternion(new THREE.Quaternion()))); assert.ok(Math.hypot(m.x - 5, m.z - 1) < 0.02 && Math.abs(m.y - slope) < (slope > 0.5 ? 0.2 : 0.05), `${m.toArray()}`); // (so steep a one is as far as the leg goes)
  }
});
test('on whole ground, in the air and in water no bone of the legs is touched', () => {
  for (const [C, b] of [[city(undefined, { heightAt: () => 0 }), {}], [city(), {}], [city(undefined, { heightAt: (x) => (x > 0 ? 0 : -1) }), { air: true }], [city(undefined, { heightAt: (x) => (x > 0 ? 0 : -1) }), { free: false }]]) { const K = walker(), bare = K.pose(); stands(C, K, 40, b); assert.equal(K.pose(), bare); assert.equal(C.prints.sunk(K.glb), 0); }
});
test('a step is heard by what it treads on, in two quiet voices at the most, and the next kaiju\'s takes none of the player\'s', async () => {
  const C = city(), at = { x: 0, z: 0 }, on = (k) => C.prints.sound(at, k);
  assert.deepEqual([KIND.ASPHALT, KIND.PAVING, KIND.BRICK, KIND.GRASS, KIND.SOIL, KIND.SAND, KIND.GRAVEL, KIND.DECK].map(on), ['hard', 'hard', 'hard', 'soft', 'soft', 'sand', 'gravel', 'deck']);
  assert.equal(on(null), ''); assert.equal(city(undefined, { heightAt: () => -1, brokenAt: () => 1 }).prints.sound(at, null), 'gravel', 'broken street'); const hole = (h, b) => city(undefined, { heightAt: (x) => (Math.abs(x) < 2 ? h : 0), brokenAt: (x) => (Math.abs(x) < 2 ? b : 0) }).prints.sound(at, KIND.ASPHALT); assert.deepEqual([hole(-1, 1.1), hole(-0.1, 1.5), hole(-0.1, 1), hole(0, 0)], ['gravel', 'gravel', 'hard', 'hard'], 'its middle in the hole, its toes on a whole slab; a slab that is only cracked'); assert.equal(new GroundPrints(new THREE.Scene(), { time: 1 }).sound(at, null), '');
  const audio = (await import('../src/audio.js')).default, keep = [audio.ctx, audio.sfxOut, audio._play, audio._noiseBuf], made = []; let now = 1, water = 0;
  const P = () => ({ value: 0, top: 0, setValueAtTime(v) { this.top = Math.max(this.top, v); }, exponentialRampToValueAtTime(v, t) { assert.ok(v > 0 && t > now - 1e-9); this.top = Math.max(this.top, v); }, linearRampToValueAtTime() {} });
  const node = (k) => () => { const n = { k, gain: P(), frequency: P(), Q: P(), connect() {}, disconnect() {}, start() {}, stop(t) { n.end = t; } }; made.push(n); return n; };
  audio.ctx = { get currentTime() { return now; }, sampleRate: 48000, createBuffer: (c, n) => { const d = new Float32Array(n); return { length: n, getChannelData: () => d }; }, createGain: node('gain'), createOscillator: node('tone'), createBiquadFilter: node('filter'), createBufferSource: node('noise') };
  audio.sfxOut = {}; const played = []; audio._play = (...a) => { played.push(a); return a[0] === 'water_step' ? !!++water : true; };
  try {
    const like = new Set();
    for (const w of ['hard', 'soft', 'sand', 'gravel', 'deck', 'snow']) {
      made.length = 0; now += 2; audio.footstep(false, w); const src = made.filter((n) => n.end); assert.equal(src.length, 1, w); assert.ok(src[0].end - now < 0.4); const f = made.find((n) => n.k === 'filter');
      like.add(w === 'deck' ? 'tone' : f.type + Math.round(Math.log2(f.frequency.value) * 1.4)); const loud = Math.max(...made.filter((n) => n.k === 'gain').map((n) => n.gain.top)); assert.ok(loud > 0.005 && loud < 0.7, `${w} ${loud}`);
      made.length = 0; for (let i = 0; i < 5; i++) audio.footstep(false, w, { other: i > 2 }); assert.equal(made.filter((n) => n.end).length, 1, 'two at once, and no more');
    }
    assert.equal(like.size, 6, [...like].join()); now += 2; made.length = 0; played.length = 0;
    audio.footstep(false, '', {}); assert.equal(made.length, 0, 'ground that is none of these: the sample alone'); audio.footstep(true, 'hard'); assert.equal(water, 1); assert.equal(made.length, 0, 'in water the splash alone');
    played.length = 0; audio.footstep(false, 'hard', { vol: 0.02 }); assert.equal(played.length + made.length, 0, 'too far off'); audio.footstep(false, 'hard', { vol: 0.4, other: true, size: 1 / 6 }); assert.equal(played[0][1], 0.4); assert.ok(played[0][2] > 1.3, 'a small one treads higher'); assert.equal(played[0][4], true, 'out of other voices than the player\'s');
  } finally { [audio.ctx, audio.sfxOut, , audio._noiseBuf] = keep; delete audio._play; audio._stepEnds = []; }
});
test('the pad answers a step, never in place of a blow, and not at all with vibration off', async () => {
  const text = (await import('node:fs')).readFileSync(new URL('../src/game.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n'), a = text.indexOf('const _rumbleAt = {'), code = text.slice(a, text.indexOf('\n}\n', a) + 3), felt = []; let now = 1000, on = true;
  const pad = { connected: true, vibrationActuator: { playEffect: (k, o) => { felt.push(o); return Promise.resolve(); } } }, rumble = new Function('_inputNow', 'navigator', 'settings', 'performance', code + 'return rumble;')('pad', { getGamepads: () => [pad] }, { get: () => on }, { now: () => now });
  assert.match(text, /function _playerFootDown[\s\S]{0,700}rumble\(\(run \? 0\.3 : 0\.22\)[^\n]*true\);/);
  const step = () => rumble(0.22, 0.12, 70, true); step(); now += 400; step(); assert.equal(felt.length, 2); now += 20; rumble(0.9, 0.9, 300); assert.equal(felt.length, 3, 'a blow just after a step is felt');
  now += 150; step(); assert.equal(felt.length, 3, 'a step does not cut it short'); now += 200; step(); assert.equal(felt.length, 4); on = false; now += 400; step(); assert.equal(felt.length, 4);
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
