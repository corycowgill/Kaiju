import * as THREE from 'three';

// ---- Tail follow-through ----
// The retargeted clips are two-legged motions: in the walks and runs they turn
// each tail bone of Tridon, Mechra and Ferrumaw only 3-9 degrees, so a tail
// 27-33 u long trailed behind like a plank. _makeTailLayer runs after the mixer
// every frame and adds only rotation on top of the clip's pose: each segment is
// a damped spring that lags behind where the clip puts it (a turn whips it, a
// stop swings it on), plus a wag locked to the stride of whichever gait clip is
// playing. The clips themselves are not changed. Its weight drops in the
// one-shots (which swing the tail themselves), falls to nothing in a held death
// pose, and is off under the wrestling layer, which poses the tail its own way.
// Whatever the clip and the springs ask for, no segment goes into the street: each
// lies on it instead (a tail 30 u long under a crouch, or Mechra's as he stands,
// used to run on underground).
const TAIL_GAIT = { walk: 1, walkBack: 1, walkBackIP: 1, run: 1.3, sprint: 1.35 };
const TAIL_UP = new THREE.Vector3(0, 1, 0);

/** The tail bones from the base out (Tail, Tail02, ...), or null under two */
function _tailChain(root) {
  const bones = [];
  let b = root.getObjectByName('Tail');
  while (b && b.isBone) {
    bones.push(b);
    b = b.children.find((c) => c.isBone && /^Tail\d*$/.test(c.name));
  }
  return bones.length >= 2 ? bones : null;
}

/** A gait clip's stride, from the hips' sideways sway (one sway per stride):
 *  { c: strides in the clip, phi } so that the sway ~ cos(2 pi c t / dur - phi). */
function _strideOf(root, clip, hips) {
  const track = clip.tracks.find((t) => t.name === 'Hips.position');
  if (!track || !hips?.parent || !(clip.duration > 0)) return null;
  // the root's sideways axis, in the space the hips track is keyed in
  const q = hips.parent.getWorldQuaternion(new THREE.Quaternion())
    .premultiply(root.getWorldQuaternion(new THREE.Quaternion()).invert()).invert();
  const lat = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const T = track.times, V = track.values, dur = clip.duration;
  let best = null, bestMag = 0;
  for (let c = 1; c <= 24; c++) {
    const f = c / dur;
    if (f < 0.35 || f > 3) continue;
    let a = 0, b = 0;
    for (let k = 0; k < T.length; k++) {
      const x = V[k * 3] * lat.x + V[k * 3 + 1] * lat.y + V[k * 3 + 2] * lat.z, ang = 2 * Math.PI * c * T[k] / dur;
      a += x * Math.cos(ang); b += x * Math.sin(ang);
    }
    const mag = a * a + b * b;
    if (mag > bestMag) { bestMag = mag; best = { c, phi: Math.atan2(b, a) }; }
  }
  return best;
}

/** How far the tail's skin hangs below each segment's end, in u: [bones], from the bind pose (0 without a skin). */
function _thickness(root, bones, ends) {
  const out = bones.map(() => 0);
  let mesh = null;
  root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh) return out;
  const g = mesh.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, own = bones.map((b) => mesh.skeleton.bones.indexOf(b));
  const E = bones.map((b, i) => ends[i].clone().applyMatrix4(b.matrixWorld)), D = bones.map((b, i) => E[i].clone().sub(b.getWorldPosition(new THREE.Vector3()))), v = new THREE.Vector3(), d = new THREE.Vector3();
  mesh.skeleton.update();
  for (let i = 0; i < J.count; i += 2) {
    let k = 0;
    for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, k)) k = c;
    if (!own.includes(J.getComponent(i, k))) continue;
    mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
    // (what is level with the segment's end along its line)
    for (let n = 0; n < E.length; n++) if (Math.abs(d.subVectors(v, E[n]).dot(D[n])) < 0.2 * D[n].lengthSq() && d.lengthSq() < 60) out[n] = Math.max(out[n], -d.y);
  }
  return out;
}

export function makeTailLayer(root, actions, animations) {
  const bones = _tailChain(root);
  if (!bones) return null;
  const n = bones.length;
  root.updateMatrixWorld(true);
  // Where each segment ends, in its own bone's space: the next bone, and past
  // the last one the last segment carried on
  const ends = [];
  for (let i = 0; i < n - 1; i++) ends.push(bones[i + 1].position.clone());
  {
    const a = bones[n - 2].getWorldPosition(new THREE.Vector3()), b = bones[n - 1].getWorldPosition(new THREE.Vector3());
    ends.push(bones[n - 1].worldToLocal(b.clone().multiplyScalar(2).sub(a)));
  }
  const thick = _thickness(root, bones, ends);
  const strides = new Map();
  const hips = root.getObjectByName('Hips');
  for (const name of Object.keys(TAIL_GAIT)) {
    const clip = animations[name];
    if (clip && !strides.has(clip)) strides.set(clip, _strideOf(root, clip, hips));
  }
  // Springs: stiff at the base, loose at the tip, so a turn travels out along the tail
  const K = [], C = [], wagShare = [];
  const wagBones = Math.max(1, Math.round(n / 3));
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const w0 = 11 - 5 * u;               // natural frequency, rad/s
    K.push(w0 * w0); C.push(2 * (0.45 + 0.15 * u) * w0);   // damping ratio 0.45 .. 0.6
    wagShare.push(i < wagBones ? 1 / wagBones : 0);
  }
  const maxBend = Math.min(0.4, 1.5 / n);  // per segment, radians (a 3-bone tail folds 69 deg at most, Tridon's 6 bones 86)
  const pre = bones.map(() => new THREE.Quaternion()), post = bones.map(() => new THREE.Quaternion());
  // Each segment's end, simulated (Verlet: the velocity is where it is now less where it
  // was, so the length and bend limits correct it with no bounce off the stop)
  const sim = bones.map(() => ({ p: new THREE.Vector3(), q: new THREE.Vector3(), base: new THREE.Vector3(), live: false }));
  const P = new THREE.Vector3(), T = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), tgt = new THREE.Vector3(),
    vel = new THREE.Vector3(), dir = new THREE.Vector3(), mv = new THREE.Vector3();
  const qp = new THREE.Quaternion(), qpi = new THREE.Quaternion(), dw = new THREE.Quaternion(), tq = new THREE.Quaternion(),
    sc = new THREE.Vector3(), tmp = new THREE.Vector3();
  let weight = 0, time = 0, touched = false;

  function reset() {
    for (const s of sim) s.live = false;
    weight = 0; touched = false;
  }

  /** opts.target: the weight to head for (0..1), set by the caller from the clip that plays */
  function update(dt, target) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.05);
    time += dt;
    // The mixer rewrites the tail every frame a clip plays. If it did not (no clip running),
    // take back last frame's bend rather than stacking another on top of it.
    if (touched) for (let i = 0; i < n; i++) if (bones[i].quaternion.equals(post[i])) bones[i].quaternion.copy(pre[i]);
    touched = false;
    weight += (target - weight) * (1 - Math.exp(-dt * 5));
    if (target <= 0 && weight < 0.01) { weight = 0; for (const s of sim) s.live = false; return; }
    // the wag: the stride of each gait clip at its own weight (crossfades blend it)
    let wag = 0, gaitW = 0;
    for (const name in TAIL_GAIT) {
      const action = actions[name];
      if (!action || !action.isRunning()) continue;
      const w = action.getEffectiveWeight(), s = strides.get(action.getClip());
      if (!(w > 0) || !s) continue;
      const clip = action.getClip();
      wag -= w * TAIL_GAIT[name] * Math.cos(2 * Math.PI * s.c * action.time / clip.duration - s.phi);
      gaitW += w;
    }
    // standing: a slow idle sway instead
    wag = wag * 0.21 +Math.max(0, 1 - gaitW) * 0.035 * Math.sin(time * 1.15);
    const floor = Math.min(0, root.position.y); // (up in a leap the street is still where it was; wading it is under the water)
    const steps = Math.min(3, Math.ceil(dt * 60 - 1e-6)), h = dt / steps;
    bones[0].parent.updateWorldMatrix(true, false);
    bones[0].updateMatrixWorld(true);
    for (let i = 0; i < n; i++) {
      const b = bones[i], s = sim[i];
      pre[i].copy(b.quaternion);
      P.setFromMatrixPosition(b.matrixWorld);
      T.copy(ends[i]).applyMatrix4(b.matrixWorld);
      d.subVectors(T, P);
      const len = d.length();
      if (len < 1e-4) { post[i].copy(b.quaternion); continue; }
      d.divideScalar(len);
      side.crossVectors(TAIL_UP, d);
      const sl = side.length();
      tgt.copy(T);
      if (sl > 1e-3 && wagShare[i]) tgt.addScaledVector(side, wag * wagShare[i] * len / sl);
      // a jump cut (a respawn, a reset pose): start the spring where the clip is
      if (!s.live || s.base.distanceToSquared(P) > 400) {
        s.p.copy(tgt); s.q.copy(tgt); s.base.copy(P); s.live = true;
      }
      // The segment's end rides along with its joint: walking leaves no drag behind,
      // only a change of direction (a turn, a stop, the clip's sway) is left to lag
      mv.subVectors(P, s.base);
      s.p.add(mv); s.q.add(mv); s.base.copy(P);
      const pull = K[i] * h * h, keep = Math.exp(-C[i] * h);
      for (let k = 0; k < steps; k++) {
        vel.subVectors(s.p, s.q).multiplyScalar(keep);
        s.q.copy(s.p);
        s.p.add(vel).addScaledVector(tmp.subVectors(tgt, s.p), pull);
        // back onto the segment's sphere, inside the bend limit
        dir.subVectors(s.p, P);
        const dl = dir.length();
        if (dl < 1e-4) { s.p.copy(T); continue; }
        dir.divideScalar(dl);
        dw.setFromUnitVectors(d, dir);
        const ang = 2 * Math.acos(Math.min(1, Math.abs(dw.w)));
        if (ang > maxBend) { dw.copy(tq.identity().slerp(dw, maxBend / ang)); dir.copy(d).applyQuaternion(dw); }
        s.p.copy(dir).multiplyScalar(len).add(P);
      }
      dir.subVectors(s.p, P).normalize();
      dw.setFromUnitVectors(d, dir);
      if (weight < 0.999) dw.copy(tq.identity().slerp(dw, weight));
      // on the street, not in it
      dir.copy(d).applyQuaternion(dw);
      const up = Math.min(0.6, (floor + thick[i] - P.y) / len);
      if (dir.y < up) {
        const flat = Math.hypot(dir.x, dir.z) || 1e-6, k = Math.sqrt(1 - up * up) / flat;
        dir.set(dir.x * k, up, dir.z * k);
        dw.setFromUnitVectors(d, dir);
      }
      // world rotation dw at the joint -> local: q' = (Qp^-1 dw Qp) q
      b.parent.matrixWorld.decompose(tmp, qp, sc);
      qpi.copy(qp).invert();
      dw.premultiply(qpi).multiply(qp);
      b.quaternion.premultiply(dw);
      post[i].copy(b.quaternion);
      b.updateMatrixWorld(true);
    }
    touched = true;
  }
  return { bones, update, reset, get weight() { return weight; } };
}
