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
