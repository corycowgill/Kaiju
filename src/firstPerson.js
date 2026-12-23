// First person (SETTINGS · camera view): the kaiju's own arms in the view, and where they are.
//
// The body is no help here: these kaiju are hunched, the head a good 8 u ahead of the
// shoulders, so through a whole combo the hands stay behind the eyes (measured: Gorrak and
// Tridon never show one). As in any first-person game the arms in the view are a pair of
// their own: the kaiju's forearms and claws, cut out of its model when it is first needed
// (its triangles, its material; the model itself is not touched), and posed here in the
// space of the view. The body is not drawn while they are (it still casts its shadow).
//
// They are drawn in the front slice of the depth range: in front of the whole world, so neither
// the building a claw is tearing at nor a roof just under the eyes ever covers them.
//
// armTargets() is plain numbers (tools/first_person_test.mjs); createFpArms() is the scene side.

import * as THREE from 'three';

/** Units of the view: an arm is REACH long from the elbow to the claw tips, whichever kaiju it is */
export const REACH = 9.5;

// A pose of one hand, for the right side (x is mirrored for the left):
// [wrist x (right), y (up), z (ahead), then the way the forearm points x, y, z, palm (1 down, -1 up)]
// (The elbow is always past the edge of the picture: an upper arm seen end-on, right by the
// lens, is a big pale tube. tools/first_person_test.mjs holds every pose to that.)
const IDLE = [5.7, -4.1, 8.2, -0.16, 0.34, 0.93, 1];
const BACK = [6.6, -6.2, 6.2, -0.1, 0.35, 0.93, 1];      // the other hand while one strikes
// Each blow: wound up, landing (the claws on the middle of the view), swung through
const BLOWS = {
  mid: [[7.6, -0.4, 5.0, -0.05, 0.68, 0.73, 1], [0.5, -1.7, 8.2, -0.4, 0.5, 0.77, 1], [-5.6, -4.6, 7.4, -0.72, 0.1, 0.69, 1]],
  low: [[5.6, 0.4, 5.0, -0.06, 0.93, 0.36, 1], [0.9, -2.9, 8.6, -0.22, 0.16, 0.96, 1], [0.4, -6.6, 8.6, -0.16, -0.2, 0.96, 1]],
  air: [[6.2, -7.2, 6.4, -0.05, 0.1, 0.99, -1], [0.9, -1.2, 7.4, -0.14, 0.66, 0.74, -1], [-1.4, 1.0, 5.4, -0.2, 0.95, 0.24, -1]],
};
// The finisher: both hands
const BOTH = {
  mid: [[4.6, 0.4, 5.0, -0.05, 0.95, 0.3, 1], [2.2, -2.0, 8.2, -0.22, 0.4, 0.89, 1], [2.9, -6.8, 8.2, -0.1, -0.1, 0.99, 1]],
  low: [[4.6, 0.6, 5.0, -0.05, 0.96, 0.27, 1], [2.4, -3.0, 8.6, -0.18, 0.14, 0.97, 1], [2.9, -7.4, 8.6, -0.1, -0.2, 0.97, 1]],
  air: [[4.6, -7.0, 6.4, -0.05, 0.1, 0.99, -1], [2.3, -1.2, 7.4, -0.14, 0.68, 0.72, -1], [2.8, 1.0, 5.4, -0.05, 0.97, 0.24, -1]],
};
const ROAR = [6.5, -0.7, 6.8, 0.16, 0.86, 0.48, 1];
const BEAM = [7.4, -5.2, 7.4, 0.12, 0.2, 0.97, 1];
const CHARGE = [3.4, -2.9, 8.6, -0.1, 0.3, 0.95, 1];
const ULT = [5.8, -0.5, 6.4, 0.08, 0.92, 0.38, -1];
const LEAP = [6.2, 0.0, 6.0, 0.1, 0.88, 0.46, 1];
const REACHOUT = [1.8, -3.4, 8.8, -0.14, 0.14, 0.97, 1];
const HOLD = [5.8, -6.0, 8.6, -0.06, 0.26, 0.96, -1];
const COCKED = [7.6, -2.6, 4.6, -0.05, 0.5, 0.86, -1];

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (u) => u * u * (3 - 2 * u);
const mix = (a, b, u, out) => { for (let i = 0; i < 7; i++) out[i] = a[i] + (b[i] - a[i]) * u; return out; };

export const POSES = { IDLE, BACK, BLOWS, BOTH, ROAR, BEAM, CHARGE, ULT, LEAP, REACHOUT, HOLD, COCKED };
/** The striking hand at time t of a blow: wind-up, a fast strike that lands at `windup`, the
 *  swing through, and back to rest by `total`. rest: the pose it leaves and returns to. */
export function blowPose(keys, t, windup, total, rest, out) {
  const back = windup * 0.55;
  if (t <= back) return mix(rest, keys[0], ease(clamp01(t / back)), out);
  if (t <= windup) { const u = clamp01((t - back) / (windup - back)); return mix(keys[0], keys[1], u * u, out); }
  const through = windup + Math.min(0.12, (total - windup) * 0.35);
  if (t <= through) return mix(keys[1], keys[2], ease(clamp01((t - windup) / (through - windup))), out);
  return mix(keys[2], rest, ease(clamp01((t - through) / (total - through))), out);
}

/**
 * Where the hands want to be. s: {
 *   swing: null | { index, kind ('mid' | 'low' | 'air'), t, windup, total },
 *   grab: '' | 'lift' | 'hold' | 'windup', lifted (0..1 through the lift), beam, roar, charge, ult, leap (0..1 strengths),
 *   phase (the walk cycle, rad), move (0..1), sprint (0..1), turn (yaw rate, rad/s), time }
 * out: { L: [7], R: [7], fast } (fast: follow at once, a blow is on)
 */
export function armTargets(s, out) {
  const R = out.R, L = out.L;
  mix(IDLE, IDLE, 0, R); mix(IDLE, IDLE, 0, L);
  // the walk: the hands ride up and down with the stride and swing against each other, more at a run
  const sw = Math.sin(s.phase || 0), lift = Math.abs(Math.cos(s.phase || 0)), m = s.move || 0, run = s.sprint || 0;
  for (const [h, d] of [[R, 1], [L, -1]]) {
    h[1] += m * (0.35 - lift * 0.7) * (0.5 + run * 0.5) + run * 0.7 + Math.sin((s.time || 0) * 1.3 + d) * 0.1;
    h[2] += m * sw * d * (0.5 + run * 1.7);
    h[0] -= run * 0.5;
  }
  const stance = (key, w) => { if (w > 0) { mix(R, key, Math.min(1, w), R); mix(L, key, Math.min(1, w), L); } };
  stance(BEAM, s.beam || 0);
  stance(CHARGE, s.charge || 0);
  stance(LEAP, s.leap || 0);
  if (s.roar > 0) { stance(ROAR, s.roar); const q = s.roar * 0.22; R[0] += Math.sin((s.time || 0) * 47) * q; L[1] += Math.sin((s.time || 0) * 53) * q; }
  stance(ULT, s.ult || 0);
  out.fast = false;
  if (s.grab === 'lift') mix(REACHOUT, HOLD, ease(clamp01((s.lifted || 0) * 1.35)), R); // (the thing comes up on the palm, not on its own)
  else if (s.grab === 'hold') mix(R, HOLD, 1, R);
  else if (s.grab === 'windup') mix(R, COCKED, 1, R);
  if (s.swing) {
    const w = s.swing, kind = BLOWS[w.kind] ? w.kind : 'mid';
    out.fast = true;
    if (w.index === 2) {
      blowPose(BOTH[kind], w.t, w.windup, w.total, R, R);
      blowPose(BOTH[kind], w.t, w.windup, w.total, L, L);
    } else {
      // right, then left; the other hand draws back (never the one that is carrying something)
      const right = w.index === 0 && !s.grab, hit = right ? R : L, off = right ? L : R;
      blowPose(BLOWS[kind], w.t, w.windup, w.total, hit, hit);
      if (!(s.grab && off === R)) mix(off, BACK, Math.sin(Math.PI * clamp01(w.t / w.total)), off);
    }
  }
  // a turn leaves them a little behind
  const lag = Math.max(-1.1, Math.min(1.1, (s.turn || 0) * 0.28));
  R[0] += lag; L[0] -= lag;
  return out;
}

const _bm = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3();
const _mA = new THREE.Matrix4(), _view = new THREE.Matrix4();
/** The rotation whose columns are the direction a, the back of the hand b (squared to a) and their cross */
function basis(a, b, out) {
  _x.copy(a).normalize();
  _z.crossVectors(_x, b); if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1).cross(_x);
  _z.normalize(); _y.crossVectors(_z, _x);
  return out.makeBasis(_x, _y, _z);
}

// (an interleaved attribute has no getComponent in this three)
const GET = ['getX', 'getY', 'getZ', 'getW'];
const read = (attr, i, c) => attr[GET[c]](i);

/** The pair of arms of a loaded kaiju (kaijuLoader.js), or null for a rig without them */
export function createFpArms(glb) {
  const rest = glb.rest, src = rest && rest.mesh;
  if (!src) return null;
  const g = src.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, P = g.attributes.position, I = rest.index;
  const sides = [];
  const role = new Map();    // bone index -> [side, 0 upper arm | 1 forearm | 2 hand]
  for (const [i, name] of ['Left', 'Right'].entries()) {
    const a = I[name + 'Arm'], f = I[name + 'ForeArm'], h = I[name + 'Hand'];
    if (a === undefined || f === undefined || h === undefined) return null;
    role.set(a, [i, 0]); role.set(f, [i, 1]); role.set(h, [i, 2]);
    // where the joints are in the space the vertices are kept in, and which way is up there
    const at = (b) => new THREE.Matrix4().copy(src.skeleton.boneInverses[b]).invert();
    const Mf = at(f), up = new THREE.Vector3(0, 1, 0);
    Mf.decompose(_pos, _q, _s);
    up.applyQuaternion(_q2.copy(rest.wq[f]).invert()).applyQuaternion(_q);
    sides.push({ shoulder: new THREE.Vector3().setFromMatrixPosition(at(a)), elbow: _pos.clone(), wrist: new THREE.Vector3().setFromMatrixPosition(at(h)), up, tip: 0 });
  }
  // ---- cut out: the triangles that belong to an arm, their vertices weighted to its three bones only
  const n = P.count, own = new Int8Array(n).fill(-1);
  for (let v = 0; v < n; v++) {
    let k = 0;
    for (let c = 1; c < 4; c++) if (read(W, v, c) > read(W, v, k)) k = c;
    const r = role.get(read(J, v, k));
    if (r) own[v] = r[0];
  }
  // (the arm itself: what else hangs on an upper arm - Gorrak's coat of spikes, a wing - is not
  // part of the picture. Its girth is the forearm's, and some.)
  const line = new THREE.Line3(), near = new THREE.Vector3(), q0 = new THREE.Vector3();
  const off = (v, A, B) => { q0.set(read(P, v, 0), read(P, v, 1), read(P, v, 2)); line.set(A, B).closestPointToPoint(q0, true, near); return near.distanceTo(q0); };
  for (const [i, S] of sides.entries()) {
    const girth = [], upper = [];
    for (let v = 0; v < n; v++) {
      if (own[v] !== i) continue;
      let k = 0;
      for (let c = 1; c < 4; c++) if (read(W, v, c) > read(W, v, k)) k = c;
      const r = role.get(read(J, v, k))[1];
      if (r === 1) girth.push(off(v, S.elbow, S.wrist)); else if (r === 0) upper.push(v);
    }
    girth.sort((x, y) => x - y);
    const most = girth.length ? girth[Math.floor(girth.length * 0.9)] * 1.6 : Infinity;
    for (const v of upper) if (off(v, S.shoulder, S.elbow) > most) own[v] = -1;
  }
  const ix = g.index, count = ix ? ix.count : n, map = new Int32Array(n).fill(-1), verts = [], index = [];
  for (let t = 0; t + 2 < count; t += 3) {
    const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2;
    if (own[a] < 0 || own[a] !== own[b] || own[a] !== own[c]) continue;
    for (const v of [a, b, c]) { if (map[v] < 0) { map[v] = verts.length; verts.push(v); } index.push(map[v]); }
  }
  if (!index.length) return null;
  const geo = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(g.attributes)) {
    if (name === 'skinIndex' || name === 'skinWeight') continue;
    const size = attr.itemSize, arr = new Float32Array(verts.length * size);
    for (let i = 0; i < verts.length; i++) for (let c = 0; c < size; c++) arr[i * size + c] = read(attr, verts[i], c);
    geo.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  const si = new Uint16Array(verts.length * 4), sw = new Float32Array(verts.length * 4), p = new THREE.Vector3();
  for (let i = 0; i < verts.length; i++) {
    const v = verts[i], side = own[v], w = [0, 0, 0];
    for (let c = 0; c < 4; c++) { const r = role.get(read(J, v, c)); w[r && r[0] === side ? r[1] : 0] += read(W, v, c); }
    const sum = w[0] + w[1] + w[2] || 1;
    for (let c = 0; c < 3; c++) { si[i * 4 + c] = side * 3 + c; sw[i * 4 + c] = w[c] / sum; }
    const S = sides[side];
    if (w[2] / sum > 0.5) S.tip = Math.max(S.tip, p.fromBufferAttribute(P, v).distanceTo(S.elbow));
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.setIndex(index);
  geo.userData.shared = true;   // (kept with its kaiju from run to run)
  // ---- its own six bones: each turns about its joint
  const bones = [], inverses = [];
  for (const S of sides) {
    S.scale = REACH / Math.max(1e-6, S.tip || S.elbow.distanceTo(S.wrist) * 1.8);
    S.fore = S.elbow.distanceTo(S.wrist) * S.scale;
    S.upper = S.elbow.distanceTo(S.shoulder) * S.scale;
    S.R0 = basis(_pos.subVectors(S.wrist, S.elbow).clone(), S.up, new THREE.Matrix4()).transpose();
    S.U0 = basis(_pos.subVectors(S.elbow, S.shoulder).clone(), S.up, new THREE.Matrix4()).transpose();
    for (const joint of [S.elbow, S.elbow, S.wrist]) {
      const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false;
      bones.push(b); inverses.push(new THREE.Matrix4().makeTranslation(-joint.x, -joint.y, -joint.z));
    }
  }
  const mesh = new THREE.SkinnedMesh(geo, src.material);
  mesh.name = 'first-person arms';
  mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
  mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
  mesh.castShadow = false; mesh.receiveShadow = false;   // (they stand in the shadow of the body's own head)
  mesh.userData.kcDerived = true;                        // (Kaiju Cam tapes the body, not these)
  mesh.onBeforeRender = (r) => r.getContext().depthRange(0, 0.02);
  mesh.onAfterRender = (r) => r.getContext().depthRange(0, 1);
  mesh.visible = false;
  const target = { L: new Array(7).fill(0), R: new Array(7).fill(0), fast: false };
  const cur = { L: IDLE.slice(), R: IDLE.slice() };
  const dir = new THREE.Vector3(), back = new THREE.Vector3(), wrist = new THREE.Vector3(), elbow = new THREE.Vector3();
  // write one bone: the rest frame R0 turned to (dir, back), scaled, standing at `at` in the view
  const setBone = (b, R0, a, bk, at, k, stretch = 1) => {
    basis(a, bk, _mA).scale(_s.set(k * stretch, k, k)).multiply(R0);
    _mA.setPosition(at);
    b.matrixWorld.multiplyMatrices(_view, _mA);
  };
  return {
    mesh,
    cur,
    fore: sides.map((S) => S.fore),
    /** Once a frame, after the camera is placed. s: see armTargets. */
    update(dt, camera, s) {
      armTargets(s, target);
      const k = 1 - Math.exp(-dt * (target.fast ? 42 : 13));
      mix(cur.R, target.R, k, cur.R); mix(cur.L, target.L, k, cur.L);
      camera.updateMatrixWorld();
      _view.copy(camera.matrixWorld);
      // (a wide lens would push the hands to the middle, a narrow one off the screen: they keep their place)
      const lens = Math.tan(camera.fov * Math.PI / 360) / Math.tan(35 * Math.PI / 180);
      for (let i = 0; i < 2; i++) {
        const S = sides[i], h = i ? cur.R : cur.L, m = i ? 1 : -1;
        wrist.set(h[0] * m * lens, h[1] * lens, -h[2]);
        dir.set(h[3] * m, h[4], -h[5]).normalize();
        elbow.copy(wrist).addScaledVector(dir, -S.fore);
        back.set(0.25 * m, h[6], 0.25);                        // (the back of the hand: up, a little outward)
        setBone(bones[i * 3 + 1], S.R0, dir, back, elbow, S.scale);
        setBone(bones[i * 3 + 2], S.R0, dir, back, wrist, S.scale);
        // the upper arm, back to a shoulder below and behind the eyes, as long as that takes:
        // where it was cut from the body is never in the picture
        dir.set(elbow.x - 6 * m, elbow.y + 8, elbow.z - 5);
        const far = dir.length(); dir.multiplyScalar(1 / far);
        setBone(bones[i * 3], S.U0, dir, back, elbow, S.scale, Math.max(1, far / S.upper));
      }
    },
    /** The hands at rest at once (the view was just switched on) */
    reset() { for (let i = 0; i < 7; i++) cur.R[i] = cur.L[i] = i === 1 ? -9 : IDLE[i]; },
    dispose() { mesh.removeFromParent(); mesh.skeleton.dispose(); geo.dispose(); },
  };
}
