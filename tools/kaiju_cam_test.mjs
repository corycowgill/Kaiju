// KAIJU CAM (src/kaijuCam): the tape winds a scene back to any sample and forward again
// exactly; the highlights gather moments into clips and pick a reel; the director's shots
// cover their clip and stay finite.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTape } from '../src/kaijuCam/tape.js';
import { createMomentLog, buildClips, pickReel } from '../src/kaijuCam/highlights.js';
import { planShots, shotPose, clipRate, clipDuration } from '../src/kaijuCam/director.js';

// A small world that changes in every way the tape records
function world() {
  const scene = new THREE.Scene();
  const kaiju = new THREE.Group(); kaiju.name = 'kaiju'; scene.add(kaiju);
  const arm = new THREE.Bone(); arm.name = 'arm'; kaiju.add(arm);
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 8);
  for (let i = 0; i < 8; i++) im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 10, 0, 0));
  scene.add(im);
  const placed = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ transparent: true }));
  placed.matrixAutoUpdate = false; placed.userData.kcFull = true; // (what is not marked is sampled half as often)
  return { scene, kaiju, arm, im, placed };
}
// What the scene looks like: every number the tape should restore
function snapshot(W, extra) {
  const out = [];
  W.scene.traverse((o) => {
    out.push(o.uuid, o.parent ? o.parent.uuid : '-', o.visible ? 1 : 0);
    if (o.matrixAutoUpdate) out.push(...o.position.toArray().map((v) => +v.toFixed(4)), ...o.quaternion.toArray().map((v) => +v.toFixed(4)));
    else out.push(...o.matrix.elements.map((v) => +v.toFixed(4)));
    if (o.isInstancedMesh) out.push(o.count, ...Array.from(o.instanceMatrix.array, (v) => +v.toFixed(4)));
    if (o.material && o.material.opacity !== undefined && o !== W.scene) out.push(+o.material.opacity.toFixed(4));
  });
  if (extra) out.push(...extra());
  return JSON.stringify(out);
}

test('kaiju cam tape: winds back to the start and forward to every sample, exactly', () => {
  const W = world();
  const tape = createTape({ rate: 20 });
  let custom = 0;
  tape.start(W.scene, 0);
  tape.channel(1, (o) => { o[0] = custom; }, (v) => { custom = v[0]; });
  const snaps = [snapshot(W, () => [custom])], times = [0];
  const debris = [];
  let t = 0;
  for (let f = 1; f <= 120; f++) {
    t = f / 60;
    // the kaiju walks and turns, its arm swings
    W.kaiju.position.set(t * 10, 0, Math.sin(t) * 4); W.kaiju.rotation.y = t * 0.5; W.arm.rotation.x = Math.sin(t * 6);
    // a building slot falls over
    if (f > 30) { W.im.setMatrixAt(3, new THREE.Matrix4().makeRotationZ(Math.min(1.5, (f - 30) / 30)).setPosition(30, 0, 0)); W.im.instanceMatrix.needsUpdate = true; }
    if (f === 90) { W.im.setMatrixAt(3, new THREE.Matrix4().makeScale(0, 0, 0)); W.im.count = 6; W.im.instanceMatrix.needsUpdate = true; }
    // a piece placed by hand, fading (a mesh the run makes: its look and its material's numbers are taped)
    if (f === 1) W.scene.add(W.placed);
    W.placed.matrix.makeTranslation(0, 20 - t * 5, 0); W.placed.material.opacity = Math.max(0, 1 - t / 2);
    // debris thrown and taken away
    if (f % 20 === 0) { const d = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); d.userData.kcFull = true; d.position.set(f, 5, 0); W.scene.add(d); debris.push(d); }
    for (const d of debris) d.position.y += 0.1;
    if (f === 70) W.scene.remove(debris.shift());
    if (f === 100) W.kaiju.visible = false;
    custom = f;
    if (tape.sample(t)) { snaps.push(snapshot(W, () => [custom])); times.push(t); }
  }
  tape.stop();
  const end = snapshot(W, () => [custom]);
  assert.ok(tape.ticks >= 35, `ticks ${tape.ticks}`);
  // every sample, back to front then front to back
  // (a node that stood still is looked at every fourth sample: its first move can be noted up to
  // three samples late, so the first few samples are not compared; the start itself is)
  const cmp = (k) => k === 0 || k > 4;
  for (let k = snaps.length - 1; k >= 0; k--) { tape.view(times[k] + 1e-6); if (cmp(k)) assert.equal(snapshot(W, () => [custom]), snaps[k], `back to sample ${k}`); }
  for (let k = 0; k < snaps.length; k++) { tape.view(times[k] + 1e-6); if (cmp(k)) assert.equal(snapshot(W, () => [custom]), snaps[k], `forward to sample ${k}`); }
  // between two samples: blended, then the exact sample again
  tape.view(times[10] + 0.025);
  tape.view(times[5] + 1e-6);
  assert.equal(snapshot(W, () => [custom]), snaps[5], 'a blend leaves nothing behind');
  tape.toEnd();
  assert.equal(snapshot(W, () => [custom]), end, 'and back to the end of the run');
});

test('kaiju cam tape: a pooled layer that goes from one still group to another stands where each of them is', () => {
  const scene = new THREE.Scene(), tape = createTape({ rate: 20 }), layer = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  scene.matrixAutoUpdate = false; layer.matrixAutoUpdate = false; layer.userData.poolKey = 'puff'; // (as game.js has its scene)
  const effect = (x) => { const g = new THREE.Group(); g.position.x = x; g.updateMatrix(); g.matrixAutoUpdate = false; g.add(layer); scene.add(g); return g; }; // (powerVfx.js PowerEffect)
  const at = () => { scene.updateMatrixWorld(); return layer.matrixWorld.elements[12]; };
  tape.start(scene, 0); let g = null; const was = [];
  for (let f = 1; f <= 90; f++) { const t = f / 60; if (f === 20 || f === 50) { if (g) { scene.remove(g); g.remove(layer); } g = effect(f); } const x = g ? at() : null; tape.sample(t); was.push([t, x]); }
  tape.stop();
  for (const order of [[1.2, 0.6, 1.2], [0.6, 0.1, 0.6]]) for (const t of order) { tape.view(t); if (t > 0.5) assert.equal(at(), was.find((w) => w[0] >= t - 1e-6)[1], `at ${t} s`); }
  tape.clear?.();
});

test('kaiju cam tape: what the game hands it outside the scene graph (arrays, channels, uniforms)', () => {
  const W = world();
  const tape = createTape({ rate: 20 });
  const set = { at: new Float32Array(8), count: 0 };
  const U = { uTime: { value: 0 }, uRing: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
  tape.start(W.scene, 0);
  tape.array(set, () => set.at);
  tape.channel(1, (o) => { o[0] = set.count; }, (v) => { set.count = v[0]; });
  tape.uniforms(U);
  for (let f = 1; f <= 40; f++) {
    const t = f / 20;
    set.at[f % 8] = f; set.count = Math.min(8, f);
    U.uTime.value = t; U.uRing.value[f % 2].set(f, f, t, 1);
    tape.sample(t);
  }
  tape.stop();
  tape.view(0.5 + 1e-6);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} vs ${b}`);
  assert.equal(set.count, 8); near(U.uTime.value, 0.5);
  tape.view(0.05 + 1e-6);
  assert.equal(set.count, 1); assert.equal(set.at[1], 1); assert.equal(set.at[2], 0); near(U.uTime.value, 0.05);
  assert.equal(U.uRing.value[1].x, 1);
  tape.toEnd();
  near(U.uTime.value, 2); assert.equal(set.count, 8);
});

test('kaiju cam highlights: moments become clips, the reel keeps the best and ends on the fall', () => {
  const log = createMomentLog();
  log.add('building', 10, 0, 5, 0, 0.3);
  log.add('building', 10.5, 5, 5, 0, 0.3);
  log.add('tower', 11, 20, 30, 0, 1);
  log.add('kill', 40, 0, 0, 0, 0.2);
  log.add('demolished', 60, 100, 20, 50, 1.5);
  log.add('timber', 90, -50, 25, 0, 1);
  log.add('death', 120, 0, 15, 0, 1);
  const clips = buildClips(log.list, 0, 123);
  assert.equal(clips.length, 5);
  const first = clips[0];
  assert.equal(first.kind, 'tower'); assert.equal(first.moments.length, 3);
  assert.ok(first.t0 < 10 && first.t1 > 11 && first.peak === 11);
  for (const c of clips) assert.ok(c.t0 >= 0 && c.t1 <= 123 && c.t1 > c.t0);
  const reel = pickReel(clips, 4);
  assert.equal(reel.length, 4);
  assert.equal(reel[reel.length - 1].kind, 'death');
  assert.ok(reel.some((c) => c.kind === 'demolished'));
  assert.ok(!reel.some((c) => c.kind === 'kill'), 'small fry is left out');
  for (let i = 1; i < reel.length; i++) assert.ok(reel[i].t0 >= reel[i - 1].t0, 'in the order it happened');
});

test('kaiju cam director: shots cover their clip, slow motion round the peak, poses are finite', () => {
  const clip = { t0: 10, t1: 18, peak: 13, x: 100, y: 40, z: 50, kind: 'tower', title: 'TOWER DOWN', moments: [] };
  const kaijuAt = (t) => ({ x: t * 2, y: 0, z: 0, yaw: 0.3 });
  const shots = planShots(clip, kaijuAt, () => true, 32);
  assert.ok(shots.length >= 2);
  assert.equal(shots[0].t0, clip.t0); assert.equal(shots[shots.length - 1].t1, clip.t1);
  for (let i = 1; i < shots.length; i++) assert.equal(shots[i].t0, shots[i - 1].t1);
  assert.equal(clipRate(clip, 10), 1);
  assert.ok(clipRate(clip, 13.5) < 0.5);
  assert.ok(clipDuration(clip) > clip.t1 - clip.t0);
  const out = { pos: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 } };
  for (let t = clip.t0; t <= clip.t1; t += 0.25) {
    const s = shots.find((x) => t >= x.t0 && t <= x.t1);
    shotPose(s, t, kaijuAt(t), out);
    for (const v of [out.pos.x, out.pos.y, out.pos.z, out.look.x, out.look.y, out.look.z]) assert.ok(Number.isFinite(v));
  }
  // a camera never stands where clear() says it cannot see
  const blocked = planShots({ ...clip, kind: 'timber' }, kaijuAt, (p) => p.y > 60, 32);
  assert.ok(blocked.every((s) => s.kind !== 'orbit' || s.h > 0));
  const death = planShots({ ...clip, kind: 'death' }, kaijuAt, null, 32);
  assert.ok(death.some((s) => s.kind === 'kaijuOrbit'));
});

test('kaiju cam tape: the traffic, sampled every few ticks, still glides between its samples', () => {
  const scene = new THREE.Scene();
  const car = new THREE.Group(); car.userData.kcMinor = true; scene.add(car);
  const tape = createTape({ rate: 20 });
  tape.start(scene, 0);
  for (let f = 1; f <= 120; f++) { const t = f / 60; car.position.x = t * 20; tape.sample(t); }
  tape.stop();
  // anywhere in the run: within a sample's drive of where it really was, and moving every view
  let last = -1, worst = 0;
  for (let t = 0.3; t < 1.9; t += 0.013) {
    tape.view(t);
    worst = Math.max(worst, Math.abs(car.position.x - t * 20));
    assert.ok(car.position.x >= last - 1e-6, 'never goes backwards');
    last = car.position.x;
  }
  assert.ok(worst < 1.6, `off by ${worst.toFixed(2)} u at most (20 u/s)`);
  tape.view(0); assert.ok(Math.abs(car.position.x) < 1e-6, 'and back at the start');
  tape.toEnd(); assert.ok(Math.abs(car.position.x - 40) < 1e-4, 'and at the end');
});

test('kaiju cam tape: past its budget the oldest seconds go, and what is left still plays', () => {
  const W = world(), tape = createTape({ rate: 20, budget: 1e9 });
  tape.start(W.scene, 0);
  const step = (f) => { const t = f / 60; W.kaiju.position.x = t * 10; tape.sample(t); };
  for (let f = 1; f <= 3000; f++) step(f);
  tape.budget = 1000; // (memory ran short in the middle of a run)
  for (let f = 3001; f <= 3600; f++) step(f);
  tape.stop();
  assert.ok(tape.t0 > 20, `the start went (${tape.t0.toFixed(1)} s)`);
  assert.ok(tape.t1 - tape.t0 > 15, 'some twenty seconds stay whatever the budget');
  tape.view(tape.t0 + 5);
  assert.ok(Math.abs(W.kaiju.position.x - (tape.t0 + 5) * 10) < 0.6);
});

test('the tape lets go of what only its lost seconds used, and still winds back exactly', async () => {
  const { createTape } = await import('../src/kaijuCam/tape.js');
  const scene = new THREE.Scene(), tape = createTape({ rate: 20, budget: 400000 });
  tape.start(scene, 0);
  const pool = [], live = [], said = new Map();
  const make = () => {
    const mask = new THREE.DataTexture(new Uint8Array(256), 8, 8), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90), 3)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(60), 1));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); m.userData.carve = { uCarveMask: { value: mask }, uCarveGlow: { value: 1 } }; m.userData.kcFull = true;
    return m;
  };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const state = () => live.map((m) => [m.userData.tag, +m.position.x.toFixed(3), m.geometry.index.array[0], m.userData.carve.uCarveMask.value.image.data[0]].join()).sort().join('|');
  let tag = 0, most = 0, t = 0;
  for (let k = 0; k < 4000; k++) {
    t = k / 20;
    // (pieces come and go; every third comes back out of the pool as another piece, its arrays written over)
    if (k % 2 === 0) { const m = rnd() < 0.34 && pool.length ? pool.shift() : make(); m.userData.tag = ++tag; m.geometry.index.array[0] = tag % 60000; m.geometry.index.needsUpdate = true; const x = m.userData.carve.uCarveMask.value; x.image.data[0] = tag % 251; x.needsUpdate = true; scene.add(m); live.push(m); }
    if (live.length > 12) { const m = live.shift(); scene.remove(m); pool.push(m); if (pool.length > 20) pool.pop(); }
    for (const m of live) m.position.x += rnd();
    tape.sample(t, true);
    said.set(k, live.map((m) => [m, +m.position.x.toFixed(3), m.geometry.index.array[0], m.userData.carve.uCarveMask.value.image.data[0]]));
    if (k > 800) most = Math.max(most, tape.held().kept);
  }
  tape.stop();
  assert.ok(tag > 1900, `${tag} pieces came and went`);
  assert.ok(most < 1500, `${most} things kept`);
  const from = Math.ceil(tape.t0 * 20) + 2, to = 3999;
  for (const k of [to, to - 40, from + 5, from + 60, to - 3, from]) {
    tape.view(k / 20 + 1e-4);
    const want = said.get(k), have = new Set(scene.children);
    assert.equal(have.size, want.length, `at ${k}: ${have.size} in the scene, not ${want.length}`);
    for (const [m, x, i, d] of want) {
      assert.ok(have.has(m), `at ${k}: a piece is missing`);
      assert.ok(Math.abs(m.position.x - x) < 0.02, `at ${k}: ${m.position.x} is not ${x}`);
      assert.equal(m.geometry.index.array[0], i); assert.equal(m.userData.carve.uCarveMask.value.image.data[0], d);
    }
  }
  tape.clear();
});

// ---- A sample is read in one frame, and its arrays are compared and its tick written in the next (tape.js: sample, finish)
class Card extends THREE.Mesh { constructor(n) { super(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial()); this.fx = { n, opacity: 1, d: new Float32Array(n * 8) }; this.userData.poolKey = 'card'; } }
Card.prototype.isFxMesh = true;
/** A small city under attack, moved by its own dice: the same run for every recorder that tapes it. Whatever a frame changes it changes
 *  before the recorder's turn (step) and after it (late), so there is always something between the two halves of a sample */
function fight(seed, tell = true) {
  let sd = seed; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, ri = (n) => Math.floor(rnd() * n), M = new THREE.Matrix4(), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  const scene = new THREE.Scene(), kaiju = new THREE.Group(), arm = new THREE.Bone(), box = new THREE.BoxGeometry(); kaiju.add(arm); scene.add(kaiju); scene.matrixAutoUpdate = false;
  const lamp = new THREE.PointLight(0xffaa66, 0); scene.add(lamp);
  const props = Array.from({ length: 24 }, (_, i) => { const p = new THREE.Mesh(box, new THREE.MeshBasicMaterial()); p.position.set(i, 0, 5); p.updateMatrix(); p.matrixAutoUpdate = i % 2 === 0; scene.add(p); return p; });
  const cars = Array.from({ length: 6 }, (_, i) => { const c = new THREE.Group(); c.add(new THREE.Mesh(box, props[0].material)); c.position.x = i * 9; if (!tell) c.userData.kcMinor = true; scene.add(c); return c; });
  const crates = Array.from({ length: 5 }, (_, i) => { const c = new THREE.Mesh(box, props[0].material); c.position.y = i; scene.add(c); return c; }); // (there from the start, and moved only while they are away)
  // the buildings: one place each in an instanced mesh; one that fell is taken out of it and its wreck, a pooled mesh, stands there instead
  const im = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial(), 40); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(120).fill(1), 3); scene.add(im);
  const at = (i, y = 0) => M.makeRotationY(i).setPosition(i * 10, y, 0); for (let i = 0; i < 40; i++) im.setMatrixAt(i, at(i));
  const wreckOf = new Array(40).fill(null), pool = [], cards = [], fx = [], set = { at: new Float32Array(400), n: 0, on: false, G: null }, crowd = { at: new Float32Array(90) };
  const maps = Array.from({ length: 5 }, () => new THREE.Texture()); let tag = 0;
  const wreck = () => {
    const mat = new THREE.MeshStandardMaterial({ map: maps[0] }), g = new THREE.BufferGeometry(); mat.userData.stDepth = true; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90), 3)); g.setIndex(new THREE.BufferAttribute(new (rnd() < 0.5 ? Uint16Array : Uint32Array)(64), 1));
    const w = new THREE.InstancedMesh(g, mat, 1); w.matrixAutoUpdate = false; w.userData.carve = { uCarveMask: { value: new THREE.DataTexture(new Uint8Array(256), 8, 8) }, uCarveGlow: { value: 1 }, uCarveMin: { value: [new THREE.Vector3(), new THREE.Vector3()] } }; return w;
  };
  const fall = (i) => { // (the pool hands out the one that came back last: out of the scene and into it again as another building within a frame)
    const w = pool.pop() || wreck(), U = w.userData.carve; wreckOf[i] = w; tag++;
    w.material.map = maps[ri(5)]; w.material.color.setRGB(rnd(), rnd(), rnd()); w.castShadow = rnd() < 0.5; w.geometry.index.array.fill(tag, ri(20), 30 + ri(30)); w.geometry.index.needsUpdate = true; U.uCarveGlow.value = tag; U.uCarveMin.value[1].set(tag, 1, 2);
    U.uCarveMask.value.image.data.fill(tag % 250, ri(99), 99 + ri(200)); U.uCarveMask.value.needsUpdate = true; w.matrix.copy(at(i)); w.matrixWorld.copy(w.matrix);
    im.setMatrixAt(i, NONE); im.instanceMatrix.needsUpdate = true; scene.add(w);
  };
  const rise = (i) => { const w = wreckOf[i]; wreckOf[i] = null; scene.remove(w); pool.push(w); im.setMatrixAt(i, at(i)); im.instanceMatrix.needsUpdate = true; };
  const churn = (p) => {
    if (rnd() < p) { const i = ri(40); if (wreckOf[i]) { rise(i); if (rnd() < 0.7) { const j = wreckOf.indexOf(null, ri(20)); if (j >= 0) fall(j); } } else fall(i); }
    if (rnd() < p) { const g = new THREE.Group(); g.position.set(rnd() * 50, 3, 0); for (let i = 0; i <= ri(3); i++) { const c = cards.pop() || new Card(3); c.fx.opacity = 1; g.add(c); } (rnd() < 0.8 ? scene : cars[ri(6)]).add(g); fx.push(g); }
    if (fx.length > 4 && rnd() < p * 1.5) { const g = fx.shift(); g.removeFromParent(); for (const c of [...g.children]) { g.remove(c); cards.push(c); } }
    for (const g of fx) for (const c of g.children) { c.fx.opacity *= 0.97; for (let k = 0; k < 24; k++) c.fx.d[k] += k * 0.01 + 0.1; }
    if (rnd() < p) { const c = cars[ri(6)]; if (c.parent) scene.remove(c); else scene.add(c); }
    if (rnd() < p * 0.4) { const c = crates[ri(5)]; if (c.parent) scene.remove(c); if (rnd() < 0.7) { c.position.x = rnd(); scene.add(c); } }
  };
  return { scene, kaiju, im, wreckOf,
    extra(tape) { // (as the game does before a sample that is due: extraArrays)
      if (tell) for (const c of cars) tape.minor(c);
      if (set.on) { set.on = false; if (!set.G) set.G = tape.group([() => set.at], 1, (o) => { o[0] = set.n; }, (v) => { set.n = v[0]; }, [0]); tape.touch(set.G); }
      tape.array(crowd, () => crowd.at);
    },
    step(t) {
      kaiju.position.set(Math.sin(t) * 40, 0, t); kaiju.rotation.y = t; arm.rotation.x = Math.sin(t * 7); lamp.intensity = rnd() < 0.1 ? 3 : lamp.intensity * 0.8;
      for (const c of cars) c.position.x += 0.3; if (rnd() < 0.2) { const p = props[ri(24)]; p.position.y += rnd(); p.visible = rnd() < 0.8; p.updateMatrix(); }
      churn(0.4); for (let i = 0; i < 40; i++) if (wreckOf[i] && i % 3 === 0) { wreckOf[i].matrix.copy(at(i, -t)); wreckOf[i].matrixWorld.copy(wreckOf[i].matrix); }
      const k = ri(40); if (!wreckOf[k]) { im.setMatrixAt(k, at(k, rnd())); im.instanceMatrix.needsUpdate = true; } im.instanceColor.array[ri(120)] = rnd(); im.instanceColor.needsUpdate = true;
      if (rnd() < 0.3) { set.at[set.n * 4 % 400] = t; set.n++; set.on = true; } crowd.at[ri(90)] = t;
    },
    late() { churn(0.4); },
    /** each building stands or its wreck does: never both, never neither */
    whole() { const e = im.instanceMatrix.array, down = new Set(scene.children.filter((o) => o.isInstancedMesh && o !== im).map((o) => Math.round(o.matrix.elements[12] / 10))); for (let i = 0; i < 40; i++) if ((e[i * 16 + 5] !== 0) === down.has(i)) return i; return -1; },
    /** what no sample may miss or be late with: the buildings, the wrecks and their looks, the crates */
    truth() {
      const out = [...im.instanceMatrix.array]; for (const c of crates) out.push(c.parent ? Math.fround(c.position.x) : -1); // (a tape keeps floats)
      for (const w of scene.children.filter((o) => o.userData.carve).sort((a, b) => a.matrix.elements[12] - b.matrix.elements[12])) { const m = w.material, U = w.userData.carve; out.push(...Float32Array.from(w.matrix.elements, (x) => +x.toFixed(3)), maps.indexOf(m.map), ...Float32Array.of(m.color.r, m.color.g, m.color.b), w.castShadow, U.uCarveGlow.value, U.uCarveMin.value[1].x, ...w.geometry.index.array, ...U.uCarveMask.value.image.data); }
      return out;
    },
    state() {
      const out = [], F = (a) => { for (let i = 0; i < a.length; i++) out.push(a[i]); }, name = (o) => (o ? (o.userData.nr ??= ++names) : 0);
      scene.traverse((o) => {
        out.push(name(o), name(o.parent), o.visible ? 1 : 0); if (o.matrixAutoUpdate) { F(o.position.toArray()); F(o.quaternion.toArray()); F(o.scale.toArray()); } else F(o.matrix.elements);
        if (o.isLight) out.push(o.intensity); if (o.fx) { out.push(o.fx.opacity); F(o.fx.d); } if (o.isInstancedMesh) { out.push(o.count); F(o.instanceMatrix.array); if (o.instanceColor) F(o.instanceColor.array); }
        const U = o.userData.carve; if (U) { const m = o.material; out.push(name(m.map), m.color.r, m.color.g, m.color.b, o.castShadow ? 1 : 0, U.uCarveGlow.value, U.uCarveMin.value[1].x); F(o.geometry.index.array); F(U.uCarveMask.value.image.data); }
      });
      F(set.at); out.push(set.n); F(crowd.at); return out;
    } };
}
let names = 0;
/** Tape a fight and play it back: what it shows at every sample, going back and going forward, and between two; and what each sample saw */
function filmed(seed, { frames = 200, fps = 60, tell = true, every = 1, tape = null, ...opts } = {}) {
  names = 0; const W = fight(seed, tell), T = tape || createTape({ rate: 20, ...opts }), at = [], saw = [];
  T.start(W.scene, 0);
  for (let f = 1; f <= frames; f++) { const t = f / fps; W.step(t); if (T.wants(t)) W.extra(T); if (T.sample(t)) { saw.push(at.length % every ? null : W.truth()); at.push(t); } W.late(); }
  T.stop();
  const shown = [], from = at.findIndex((t) => t >= T.t0);
  for (let k = at.length - 1 - (at.length - 1) % every; k >= from; k -= every) { T.view(at[k] + 1e-6); assert.deepEqual(W.truth(), saw[k], `seed ${seed}, sample ${k}: what stood there in the frame it was taken`); assert.equal(W.whole(), -1, `seed ${seed}, sample ${k}: a building and its wreck, or neither`); shown.push(W.state()); }
  for (let k = from; k < at.length; k += every) { T.view(at[k] + 1e-6); shown.push(W.state()); T.view(at[k] + 0.4 / fps); shown.push(W.state()); }
  T.toEnd(); shown.push(W.state());
  const out = { shown, t0: T.t0, t1: T.t1, bytes: T.bytes, kept: T.held().kept, samples: at.length }; T.clear(); return out;
}
const sameFilm = (a, b, what) => { assert.equal(a.shown.length, b.shown.length, what); for (let i = 0; i < a.shown.length; i++) assert.deepEqual(a.shown[i], b.shown[i], `${what}: view ${i} of ${a.shown.length}`); assert.deepEqual([a.t0, a.t1, a.samples], [b.t0, b.t1, b.samples], what); };

test('kaiju cam tape: a sample written out in the next frame is the one taken all at once, wherever the run stops', () => {
  // (three frames to a sample: stopped right after one was read, a frame later and two; and with a sample due in every frame)
  for (const [seed, frames, fps] of [[3, 199, 60], [3, 200, 60], [3, 201, 60], [8, 160, 60], [21, 70, 15]]) {
    const a = filmed(seed, { frames, fps, whole: true }), b = filmed(seed, { frames, fps });
    sameFilm(a, b, `seed ${seed}, ${frames} frames`); assert.equal(a.bytes, b.bytes);
  }
});

test('kaiju cam tape: the oldest seconds go, and what only they used, between the two halves of a sample', () => {
  for (const seed of [5, 12]) {
    const o = { frames: 2400, fps: 20, rate: 10, budget: 200000, every: 9 }, a = filmed(seed, { ...o, whole: true }), b = filmed(seed, o), all = filmed(seed, { ...o, budget: 1e9, every: 400 });
    assert.ok(b.t0 > 60 && b.kept < all.kept * 0.8, `from ${b.t0.toFixed(0)} s, ${b.kept} things kept of ${all.kept}`);
    sameFilm(a, b, `seed ${seed}`);
  }
});

test('kaiju cam tape: what leaves the scene while the oldest seconds are thrown out is not thrown out with them', () => {
  // (each lay still so long that nothing on the tape names it any more, and one goes in every frame, the frames of the clearing too)
  const scene = new THREE.Scene(), mover = new THREE.Group(), tape = createTape({ rate: 10, budget: 1000 }), left = [], there = []; scene.add(mover); tape.start(scene, 0);
  for (let i = 0; i < 700; i++) { const m = new THREE.Mesh(); m.position.x = i; scene.add(m); left.push(m); }
  for (let f = 1; f <= 1500; f++) { mover.position.x = f; if (tape.sample(f / 20)) there.push([f / 20, scene.children.length]); if (f > 860) scene.remove(left.pop()); }
  tape.stop(); assert.ok(tape.t0 > 50);
  for (const [t, n] of there.reverse()) if (t >= tape.t0) { tape.view(t + 1e-6); assert.equal(scene.children.length, n, `at ${t} s`); }
  tape.clear();
});

test('kaiju cam tape: given up or started again between the two halves of a sample, nothing of the old run is left', () => {
  const add = THREE.Object3D.prototype.add, fresh = filmed(4, { frames: 90 }), tape = createTape({ rate: 20 }), W = fight(9); let f = 0;
  const half = () => { tape.start(W.scene, 0); for (f = 1; ; f++) { W.step(f / 60); if (tape.sample(f / 60) && f > 30) break; W.late(); } W.late(); };
  half(); tape.clear(); assert.deepEqual([tape.recording, tape.ticks, tape.bytes, tape.nodes], [false, 0, 0, 0]); assert.equal(THREE.Object3D.prototype.add, add); assert.equal(tape.sample(9), false);
  half(); sameFilm(fresh, filmed(4, { frames: 90, tape }), 'started again'); // (start() with the old run's sample half done)
});

test('kaiju cam tape: the game is asked for its numbers only in the frame of a sample', () => {
  const W = world(), tape = createTape({ rate: 20 }), set = { at: new Float32Array(600) }; let asked = 0, n = 0; tape.start(W.scene, 0); tape.array(set, () => { asked++; return set.at; }, () => {}, true);
  for (let f = 1; f <= 60; f++) { W.kaiju.position.x = f; set.at.fill(f); const had = asked, took = tape.sample(f / 60); assert.equal(asked > had, took, `frame ${f}`); n += took; }
  assert.ok(n >= 19 && n <= 21, `${n} samples`); tape.stop(); tape.view(0.5 + 1e-6); assert.equal(set.at[300], W.kaiju.position.x, 'an array and a node of one sample are of one frame');
});

test('kaiju cam tape: the traffic may be named by the game instead of marked', () => { sameFilm(filmed(6, { frames: 150, tell: false }), filmed(6, { frames: 150 }), 'told'); });

test('kaiju cam tape: arrays of every kind come back as they were, longer, shorter, with holes in them', () => {
  const kinds = [Float32Array, Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Uint8ClampedArray]; let sd = 5; const ri = (n) => Math.floor(((sd = (sd * 16807) % 2147483647) / 2147483647) * n);
  const W = world(), tape = createTape({ rate: 20 }), hs = kinds.map((T) => ({ T, a: new T(new ArrayBuffer(6000), T.BYTES_PER_ELEMENT * ri(4), 700) })), saw = []; tape.start(W.scene, 0); for (const h of hs) tape.array(h, () => h.a, () => {}, true);
  for (let f = 1; f <= 40; f++) {
    for (const h of hs) { if (f % 9 === 0) { const b = new h.T(500 + ri(400)); b.set(h.a.subarray(0, b.length)); h.a = b; } for (let k = ri(5); k > 0; k--) h.a.fill([NaN, -0, 0, 7, 120][ri(5)], ri(700), ri(900)); h.a[h.a.length - 1] = f; }
    tape.sample(f / 20); saw.push(hs.map((h) => h.a.slice()));
    for (const h of hs) h.a[ri(h.a.length)] = 99; // (after its turn: the next sample's)
  }
  tape.stop();
  for (const k of [39, 30, 17, 3, 12, 26, 38]) { tape.view((k + 1) / 20 + 1e-6); hs.forEach((h, i) => { const n = Math.min(h.a.length, saw[k][i].length); assert.deepEqual(Array.from(h.a.subarray(0, n), (x) => x + 0), Array.from(saw[k][i].subarray(0, n), (x) => x + 0), `${h.T.name} at ${k}`); }); }
});

test('kaiju cam: a game that misses frames is asked for fewer samples, one that keeps up for all of them', async () => {
  const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k in t ? t[k] : (t[k] = any())), set: (t, k, v) => { t[k] = v; return true; }, apply: () => any() });
  const g = globalThis, had = { window: g.window, document: g.document, now: performance.now }; g.window = any(); g.document = any();
  try {
    const { createKaijuCam } = await import('../src/kaijuCam/kaijuCam.js');
    const samples = (ms, s = 20) => { let t = 5000; performance.now = () => t; const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root); const K = createKaijuCam({ scene, kaiju: () => ({ root }) }); K.begin(); for (const end = t + s * 1000; t < end;) { t += ms; root.position.x += 0.1; K.frame(ms / 1000); } const n = K.tape.ticks / s; K.reset(); return n; };
    const all = samples(1000 / 60); assert.ok(all > 18, `${all} a second`); assert.ok(samples(1000 / 144) > 18, 'of 144');
    const few = samples(19.5); assert.ok(few > 9 && few < 14.5, `${few} a second`);
  } finally { performance.now = had.now; g.window = had.window; g.document = had.document; }
});
