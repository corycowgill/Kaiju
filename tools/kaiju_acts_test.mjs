// What the kaiju does with its body in Havoc (src/kaijuActs.js): feet that stay where they are planted, a leap that
// lands when the stomp does, a sweep that comes home, arms that are not wrung, and overlays that come off again.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ACT_DEFS, GAIT_DEFS, LEAP, SWEEP, BREATH_AT, DASH, sweepTurn, touch, unpose } from '../src/kaijuActs.js';
import { buildRig, bakeClip, newPose, solvePose } from '../src/wrestling/animRig.js';
import { MONSTERS } from '../src/monsters.js';

// A stand-in for the shared biped rig. arm: where the elbow and the wrist are from the shoulder (left side)
function fakeRest(arm = [[5, 0, 0.2], [9, 0, 0]]) {
  const names = [], parent = [], wp = [], wq = [], index = {};
  const add = (name, par, x, y, z) => { index[name] = names.length; names.push(name); parent.push(par === null ? -1 : index[par]); wp.push(new THREE.Vector3(x, y, z)); wq.push(new THREE.Quaternion()); };
  add('Hips', null, 0, 16, 0); add('Spine02', 'Hips', 0, 18, 0); add('Spine01', 'Spine02', 0, 21, 0); add('Spine', 'Spine01', 0, 24, 0);
  add('neck', 'Spine', 0, 27, 0); add('Head', 'neck', 0, 29, 0);
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    add(side + 'Shoulder', 'Spine', s * 2, 26, 0); add(side + 'Arm', side + 'Shoulder', s * 4, 26, 0);
    add(side + 'ForeArm', side + 'Arm', s * (4 + arm[0][0]), 26 + arm[0][1], arm[0][2]); add(side + 'Hand', side + 'ForeArm', s * (4 + arm[1][0]), 26 + arm[1][1], arm[1][2]);
    add(side + 'UpLeg', 'Hips', s * 3, 15, 0); add(side + 'Leg', side + 'UpLeg', s * 3, 8, 0.6);
    add(side + 'Foot', side + 'Leg', s * 3, 1.5, 0); add(side + 'ToeBase', side + 'Foot', s * 3, 0.4, 2.4);
  }
  return { names, parent, wp, wq, index, bones: names.map((name) => ({ name })), unit: 1, origin: new THREE.Vector3(), lp: [], lq: [] };
}
/** The rig's joints in a definition's pose at time t. */
function at(R, def, t) {
  bakeClip(R, 'x', { dur: 1 / 30, pose: (_t, P, rig) => def.pose(t, P, rig, def.dur) });
  return { L: R._P[R.leg[0].iEnd].clone(), R: R._P[R.leg[1].iEnd].clone(), LT: R._P[R.leg[0].iToe].clone(), RT: R._P[R.leg[1].iToe].clone(), head: R._P[R.iHead].clone(), hips: R._P[R.iHips].clone() };
}

test('every gait made here plants its feet: on the ground a foot goes back as fast as the body goes forward', () => {
  for (const key in GAIT_DEFS) for (const name in GAIT_DEFS[key]) {
    const def = GAIT_DEFS[key][name], R = buildRig(key, fakeRest()), dt = def.dur / 240;
    const speed = MONSTERS[key].stats.speed * (name === 'run' ? 32 : 18);
    assert.ok(Math.abs(def.speed - speed) < 0.6, `${key} ${name}: made for ${def.speed}, the body does ${speed}`);
    assert.ok(Math.abs(MONSTERS[key].stride[name] * 18 - def.speed) < 0.6, `${key} ${name}: monsters.js plays it at its own pace`);
    let still = 0, worst = 0;
    for (let i = 0; i < 240; i++) {
      const a = at(R, def, i * dt), b = at(R, def, i * dt + dt);
      // (the toes: the heel may be up)
      const planted = ['LT', 'RT'].filter((f) => a[f].y < 0.75 && b[f].y < 0.75);
      if (!planted.length) continue;
      const slip = Math.min(...planted.map((f) => Math.abs((b[f].z - a[f].z) / dt + def.speed)));
      worst = Math.max(worst, slip); still++;
    }
    assert.ok(still > 60, `${key} ${name}: a foot is down for ${still} of 240`);
    assert.ok(worst < def.speed * 0.3, `${key} ${name}: slips at ${worst.toFixed(1)} u/s under a body at ${def.speed}`);
  }
});

test('all nine run on a gait of their own and have a mouth', () => {
  for (const key in MONSTERS) {
    assert.ok(GAIT_DEFS[key]?.run, key);
    assert.equal(MONSTERS[key].mouth?.length, 3, key);
  }
});

test('the acts bake on the rig, and the leap leaves and meets the ground when the stomp does', () => {
  const R = buildRig('test', fakeRest());
  for (const key in ACT_DEFS) {
    const def = ACT_DEFS[key], clip = bakeClip(R, key, def);
    for (const tr of clip.tracks) for (const v of tr.values) assert.ok(Number.isFinite(v), `${key} ${tr.name}`);
  }
  const leap = ACT_DEFS.h_leap, foot = R.leg[0].ankle0.y;
  const up = at(R, leap, (LEAP.crouch + LEAP.land) / 2), down = at(R, leap, LEAP.land + 0.04), stand = at(R, leap, 0);
  assert.ok(up.L.y > foot + 3 && up.R.y > foot + 3, 'knees drawn up at the top');
  assert.ok(Math.abs(down.L.y - foot) < 0.8 && Math.abs(down.R.y - foot) < 0.8, 'both feet down as it lands');
  assert.ok(at(R, leap, LEAP.crouch * 0.9).hips.y < stand.hips.y - 2 && down.hips.y < stand.hips.y - 1.5, 'it gathers itself, and gives as it lands');
  // the breath: the head is out over the aim when it leaves, and stays there
  const b = ACT_DEFS.h_breath, h = at(R, b, BREATH_AT + 0.03).head, s = at(R, b, 0).head;
  assert.ok(h.z > s.z + 1.5, `head thrust out (${(h.z - s.z).toFixed(1)})`);
  for (const t of [0.6, 0.8, 1.0]) assert.ok(at(R, b, t).head.distanceTo(h) < 1.2, 'and held there');
  assert.ok(ACT_DEFS.h_dash.dur > 46 / DASH.speed + 0.2, 'the longest charge does not outrun its clip');
});

test('the tail sweep turns the body one way, lashes the other and comes home', () => {
  const end = SWEEP.wind + SWEEP.whip + SWEEP.back;
  assert.equal(sweepTurn(0), 0); assert.ok(Math.abs(sweepTurn(end)) < 1e-9);
  assert.ok(sweepTurn(SWEEP.wind) < -1.4 && sweepTurn(SWEEP.wind + SWEEP.whip) > 1.4);
  for (let t = 0; t < end; t += 1 / 60) assert.ok(Math.abs(sweepTurn(t + 1 / 60) - sweepTurn(t)) < 0.4, `a jump at ${t.toFixed(2)}`);
});

test('an arm is not wrung about its length, whichever way it is bent as it stands in the bind pose', () => {
  // the arms of Ferrumaw (bent backwards a little), of a T-pose, and of one bent forwards
  for (const [name, arm] of Object.entries({ back: [[4.3, -5.4, 0.6], [8.9, -10, -0.5]], straight: [[5, 0, 0], [10, 0, 0]], forward: [[4.3, -5.4, 0], [8, -10, 2]] })) {
    const R = buildRig('test', fakeRest(arm)), P = newPose();
    P.aLx = 0.3; P.aLy = -0.5; P.aLz = 0.55; // (hands up in front, elbows down and out)
    solvePose(R, P);
    const A = R.arm[0], u = R.wp[A.iLo].clone().sub(R.wp[A.iUp]).normalize(), q = R._D[A.iUp].clone();
    // the turn left over once the arm points where it points
    const swing = new THREE.Quaternion().setFromUnitVectors(u, u.clone().applyQuaternion(q)), twist = swing.invert().multiply(q);
    const deg = 2 * Math.acos(Math.min(1, Math.abs(twist.w))) * 57.3;
    assert.ok(deg < 75, `${name}: twisted by ${deg.toFixed(0)} degrees`);
  }
});

test('what is laid over the clips comes off before the next frame', () => {
  const bone = new THREE.Object3D(), glb = {};
  bone.quaternion.setFromEuler(new THREE.Euler(0.1, 0.2, 0.3));
  const was = bone.quaternion.clone();
  for (let i = 0; i < 5; i++) {
    unpose(glb); // (the mixer writes nothing in a frame that stands still)
    touch(glb, bone); touch(glb, bone);
    bone.rotateY(0.5);
  }
  assert.ok(bone.quaternion.angleTo(was) < 0.5 + 1e-6, 'it does not pile up');
  unpose(glb);
  assert.ok(bone.quaternion.angleTo(was) < 1e-6);
});
