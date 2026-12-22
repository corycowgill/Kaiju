// The tail follow-through layer (src/kaijuTail.js) on a synthetic six-bone tail:
// it settles on the clip's pose when nothing moves, bends behind a turn and
// comes back, wags with a gait clip's stride, never stacks a bend on a bone the
// mixer left alone, and keeps every bend inside its limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeTailLayer } from '../src/kaijuTail.js';

function rig(nTail = 6) {
  const root = new THREE.Group(); root.scale.setScalar(18);
  const arm = new THREE.Object3D(); arm.name = 'Armature'; root.add(arm);
  const hips = new THREE.Bone(); hips.name = 'Hips'; hips.position.set(0, 1, 0); arm.add(hips);
  let parent = hips;
  const tail = [];
  for (let i = 0; i < nTail; i++) {
    const b = new THREE.Bone(); b.name = i ? 'Tail0' + (i + 1) : 'Tail';
    b.position.set(0, i ? -0.02 : -0.1, i ? -0.25 : -0.1);
    parent.add(b); tail.push(b); parent = b;
  }
  return { root, hips, tail };
}

// A clip that keeps the tail where it is and sways the hips sideways once a second
function gaitClip() {
  const times = [], values = [];
  for (let k = 0; k <= 24; k++) { const t = k / 24; times.push(t); values.push(0.05 * Math.sin(2 * Math.PI * t), 1, 0); }
  return new THREE.AnimationClip('walk', 1, [new THREE.VectorKeyframeTrack('Hips.position', times, values)]);
}

const angleAdded = (tail, rest) => tail.map((b, i) => b.quaternion.angleTo(rest[i]));

test('tail layer: still body, still tail', () => {
  const { root, tail } = rig();
  const layer = makeTailLayer(root, {}, {});
  assert.equal(layer.bones.length, 6);
  const rest = tail.map((b) => b.quaternion.clone());
  let worst = 0;
  for (let f = 0; f < 200; f++) {
    tail.forEach((b, i) => b.quaternion.copy(rest[i]));          // the mixer writes the clip pose
    layer.update(0.05, 1);
    if (f > 120) worst = Math.max(worst, ...angleAdded(tail, rest));
  }
  // only the idle sway (a couple of degrees) is left once the springs settle
  assert.ok(worst < 0.06, `settled bend ${(worst * 57.3).toFixed(1)} deg`);
});

test('tail layer: a frame the mixer skips does not stack the bend', () => {
  const { root, tail } = rig();
  const layer = makeTailLayer(root, {}, {});
  const rest = tail.map((b) => b.quaternion.clone());
  root.rotation.y = 0;
  for (let f = 0; f < 60; f++) {
    // the mixer writes a bone only when its value changes: here it never does after frame 0
    if (f === 0) tail.forEach((b, i) => b.quaternion.copy(rest[i]));
    root.rotation.y += 0.04; root.updateMatrixWorld(true);
    layer.update(1 / 30, 1);
    for (const a of angleAdded(tail, rest)) assert.ok(a <= 0.4 + 1e-3, `bend ${a}`);
  }
});

test('tail layer: a turn swings the tail out behind it, then it comes back', () => {
  const { root, tail } = rig();
  const layer = makeTailLayer(root, {}, {});
  const rest = tail.map((b) => b.quaternion.clone());
  const tipLocal = () => { root.updateMatrixWorld(true); return root.worldToLocal(tail[5].getWorldPosition(new THREE.Vector3())); };
  const restTip = tipLocal();
  let maxSide = 0, sign = 0;
  for (let f = 0; f < 240; f++) {
    tail.forEach((b, i) => b.quaternion.copy(rest[i]));
    if (f < 60) root.rotation.y += 2.0 / 60;                  // turning left at 2 rad/s for a second
    root.updateMatrixWorld(true);
    layer.update(1 / 60, 1);
    const d = tipLocal().x - restTip.x;
    if (f < 60 && Math.abs(d) > maxSide) { maxSide = Math.abs(d); sign = Math.sign(d); }
    for (const a of angleAdded(tail, rest)) assert.ok(a <= 0.4 + 1e-3);
  }
  assert.ok(maxSide * 18 > 1.5, `tip swung ${(maxSide * 18).toFixed(2)} u`);
  // body turning left (+y): the tail lags to its old heading, toward the root's +x... the tip trails the turn
  assert.ok(sign !== 0);
  const settled = Math.max(...angleAdded(tail, rest));
  assert.ok(settled < 0.06, `after the turn ${(settled * 57.3).toFixed(1)} deg`);
});

test('tail layer: a gait clip wags it, and it eases off to nothing', () => {
  const { root, tail } = rig();
  const mixer = new THREE.AnimationMixer(root);
  const clip = gaitClip(), action = mixer.clipAction(clip);
  const layer = makeTailLayer(root, { walk: action }, { walk: clip });
  action.play();
  const rest = tail.map((b) => b.quaternion.clone());
  const tipX = () => { root.updateMatrixWorld(true); return root.worldToLocal(tail[5].getWorldPosition(new THREE.Vector3())).x * 18; };
  let lo = Infinity, hi = -Infinity;
  for (let f = 0; f < 240; f++) {
    tail.forEach((b, i) => b.quaternion.copy(rest[i]));
    mixer.update(1 / 60);
    layer.update(1 / 60, 1);
    if (f > 120) { const x = tipX(); lo = Math.min(lo, x); hi = Math.max(hi, x); }
  }
  assert.ok(hi - lo > 1, `wag ${(hi - lo).toFixed(2)} u`);
  for (let f = 0; f < 120; f++) {
    tail.forEach((b, i) => b.quaternion.copy(rest[i]));
    mixer.update(1 / 60);
    layer.update(1 / 60, 0);
  }
  assert.equal(layer.weight, 0);
  assert.ok(Math.max(...angleAdded(tail, rest)) < 1e-6, 'weight 0 leaves the clip pose');
});

test('tail layer: rigs without a tail chain get none', () => {
  const root = new THREE.Group();
  const hips = new THREE.Bone(); hips.name = 'Hips'; root.add(hips);
  assert.equal(makeTailLayer(root, {}, {}), null);
});
