// First person (src/firstPerson.js): the claws come into the middle of the view when a blow
// lands, stay out of its middle at rest, and the arms are cut cleanly out of a rig.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { armTargets, createFpArms, REACH, POSES } from '../src/firstPerson.js';
import { COMBO } from '../src/meleeCombo.js';

const out = () => ({ L: new Array(7).fill(0), R: new Array(7).fill(0), fast: false });
// the claw tips on the screen (half heights from the middle, 70 degree lens)
const tip = (h, side) => { const n = Math.hypot(h[3], h[4], h[5]), k = REACH * 0.35, z = h[2] + h[5] / n * k, f = Math.tan(35 * Math.PI / 180) * z; return [(h[0] + h[3] / n * k) * side / f, (h[1] + h[4] / n * k) / f, z]; };

test('first person: every blow lands its claws round the middle of the view', () => {
  for (const kind of ['mid', 'low', 'air']) for (const [index, step] of COMBO.entries()) {
    const o = armTargets({ swing: { index, kind, t: step.windup, windup: step.windup, total: step.total } }, out());
    const [x, y, z] = index === 1 ? tip(o.L, -1) : tip(o.R, 1);
    assert.ok(Math.abs(x) < 0.4 && Math.abs(y) < 0.75 && z > 6, `${kind} ${index}: ${x.toFixed(2)}, ${y.toFixed(2)}`);
    assert.ok(o.fast);
  }
});
test('first person: at rest, walking and at a run the hands are in view and off the middle', () => {
  for (const s of [{}, { move: 1 }, { move: 1, sprint: 1 }]) for (let p = 0; p < 6.3; p += 0.4) {
    const o = armTargets({ ...s, phase: p, time: p }, out());
    for (const [h, side] of [[o.R, 1], [o.L, -1]]) {
      const [x, y] = tip(h, side);
      assert.ok(Math.abs(x) > 0.3 && Math.abs(x) < 1.6, `x ${x.toFixed(2)}`); assert.ok(y < -0.1 && y > -0.95, `y ${y.toFixed(2)}`);
    }
  }
});
test('first person: no pose shows an elbow (nor the cut end of the arm)', () => {
  const T = Math.tan(35 * Math.PI / 180); // (4.2: the shortest forearm of the nine, Gorrak's)
  const check = (name, h) => {
    const n = Math.hypot(h[3], h[4], h[5]), e = [h[0] - h[3] / n * 4.2, h[1] - h[4] / n * 4.2, h[2] - h[5] / n * 4.2];
    const x = Math.abs(e[0]) / (e[2] * T * 16 / 9), y = -e[1] / (e[2] * T);
    assert.ok(e[2] < 0.6 || x > 0.97 || y > 0.97, `${name}: elbow at ${x.toFixed(2)}, ${(-y).toFixed(2)}`);
  };
  for (const [name, p] of Object.entries(POSES)) {
    if (typeof p[0] === 'number') check(name, p);
    else for (const [kind, keys] of Object.entries(p)) for (let t = 0; t <= 0.5; t += 0.02) {
      const o = armTargets({ swing: { index: name === 'BOTH' ? 2 : 0, kind, t, windup: 0.16, total: 0.5 } }, out());
      check(`${name} ${kind} at ${t.toFixed(2)}`, o.R); void keys;
    }
  }
});
test('first person: a blow starts and ends where the hands rest; a full hand does not strike', () => {
  const idle = armTargets({}, out());
  for (const t of [0, COMBO[0].total]) { const o = armTargets({ swing: { index: 0, kind: 'mid', t, windup: COMBO[0].windup, total: COMBO[0].total } }, out()); for (let i = 0; i < 7; i++) assert.ok(Math.abs(o.R[i] - idle.R[i]) < 1e-6); }
  const hold = armTargets({ grab: 'hold' }, out()), hit = armTargets({ grab: 'hold', swing: { index: 0, kind: 'mid', t: 0.14, windup: 0.14, total: 0.46 } }, out());
  assert.deepEqual(hit.R, hold.R);
});
test('first person: the arms are cut out of a rig, sized alike, and follow the view', () => {
  // two boxes for forearms on a T-posed rig, and a body that must not come along
  const names = ['Hips', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'], xs = [0, 1, 2, 3, -1, -2, -3];
  const bones = names.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.set(xs[i], 0, 0); b.updateMatrixWorld(); return b; });
  const pos = [], si = [], sw = [], tri = (x, b) => { for (const [dx, dy] of [[0, 0], [0.9, 0], [0.4, 0.3]]) { pos.push(x + Math.sign(x) * dx, dy, 0); si.push(b, 0, 0, 0); sw.push(1, 0, 0, 0); } };
  names.forEach((_, i) => tri(xs[i], i));
  const g = new THREE.BufferGeometry(); // (positions interleaved, as the compressed models have them)
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Float32Array(pos), 3), 3, 0));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  const arms = createFpArms({ rest: { mesh, wq: bones.map(() => new THREE.Quaternion()), index: Object.fromEntries(names.map((n, i) => [n, i])) } });
  assert.equal(arms.mesh.geometry.index.count, 18, 'six triangles, not the hips');
  const cam = new THREE.PerspectiveCamera(70, 1.78, 0.4, 2000); cam.position.set(100, 22, -50); cam.rotation.y = 1.1;
  arms.reset(); for (let i = 0; i < 60; i++) arms.update(1 / 30, cam, {});
  arms.mesh.skeleton.update();
  const v = new THREE.Vector3(), inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  let left = 0, right = 0;
  for (let i = 0; i < arms.mesh.geometry.attributes.position.count; i++) {
    arms.mesh.getVertexPosition(i, v); v.applyMatrix4(inv);
    assert.ok(Number.isFinite(v.x + v.y + v.z) && v.length() < 24);
    if (i < 9) left += v.x; else right += v.x;
  }
  assert.ok(left < 0 && right > 0, 'the left arm on the left');
});
