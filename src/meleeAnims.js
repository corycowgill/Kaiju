// SMASH animations for Havoc: nine swings, three per direction, built in code on the shared kaiju
// rig (wrestling/animRig.js: the same pose channels mean the same motion on all nine bodies), so
// every kaiju has an upward swipe, a downward slam and a heavy finisher whatever clips its GLB
// came with, and each clip's contact frame is where the combo says the blow lands (meleeCombo.js
// COMBO[i].windup). A GLB without a usable skeleton falls back to its own clips (FALLBACK).
// Also here: the lean that shows the kaiju being hit (applyHitTilt), laid over whatever clip plays.
import * as THREE from 'three';
import { buildRig, bakeClip, newPose, resetPose, mixPose, mirrorPose, ramp, rampIn, pulse, wobble } from './wrestling/animRig.js';

// ---------------------------------------------------------------------------
// Pose building blocks (conventions: animRig.js; pitch > 0 bows forward, yaw > 0 turns left)
// ---------------------------------------------------------------------------
export function torso(P, pitch, yaw, roll) {
  P.s1p += pitch * 0.4; P.s2p += pitch * 0.3; P.s3p += pitch * 0.3;
  P.s1y += yaw * 0.3; P.s2y += yaw * 0.35; P.s3y += yaw * 0.35;
  P.s1r += roll * 0.4; P.s2r += roll * 0.3; P.s3r += roll * 0.3;
}
export function tail(P, R, yaw, lift = 0) {
  if (R.iTail >= 0) { P.tly += yaw; P.tlp += lift; return; }
  P.hyaw += yaw * 0.35; P.s1y -= yaw * 0.35;
}
export function wings(P, R, raise, sweep = 0) {
  const k = R.quirks.wings;
  P.cLr += raise * k; P.cRr += raise * k; P.cLy += sweep * k; P.cRy += sweep * k;
}
export function hand(P, s, x, y, z) { if (s === 'L') { P.aLx = x; P.aLy = y; P.aLz = z; } else { P.aRx = x; P.aRy = y; P.aRz = z; } }
export function elbow(P, s, x, y, z) { if (s === 'L') { P.eLx = x; P.eLy = y; P.eLz = z; } else { P.eRx = x; P.eRy = y; P.eRz = z; } }

/** What every swing starts from and returns to: upright, knees a little bent, hands up in front. */
export function ready(P, R) {
  P.hy = -0.9; P.hpit = 0.03;
  torso(P, 0.14, 0, 0);
  P.fLx = 0.7; P.fLz = 0.6; P.fLyaw = 0.1; P.fRx = 0.9; P.fRz = -0.5; P.fRyaw = 0.2;
  hand(P, 'L', 0.28, -0.3, 0.55); elbow(P, 'L', 0.7, -0.7, -0.2);
  hand(P, 'R', 0.3, -0.34, 0.5); elbow(P, 'R', 0.7, -0.7, -0.2);
  P.hdp = -0.05;
  if (R.iTail >= 0) P.tlp = 0.1;
  return P;
}
const _stack = [newPose(), newPose()];
let _sp = 0;
/** P = lerp(P, ready + fn, w). */
export function blend(P, R, w, fn) {
  if (w <= 0.0005) return;
  const Q = _stack[_sp++];
  resetPose(Q); ready(Q, R); fn(Q, R);
  mixPose(P, Q, w);
  _sp--;
}

const K = {
  // ---- straight: left jab, right hook, right haymaker ----
  jabWind(Q) { torso(Q, 0.02, 0.24, 0); hand(Q, 'L', 0.32, -0.14, 0.3); Q.hz -= 0.6; },
  jabHit(Q) {
    torso(Q, 0.08, -0.5, 0); Q.hyaw -= 0.12; Q.hz += 2.4; Q.fLz += 1.8; Q.fRpit = 0.3;
    hand(Q, 'L', 0.0, 0.02, 1.0); elbow(Q, 'L', 0.6, -0.4, -0.3); Q.hLp = 0.25;
    hand(Q, 'R', 0.28, -0.05, 0.42); Q.hdp -= 0.05;
  },
  hookWind(Q) { torso(Q, 0.02, -0.5, 0); hand(Q, 'R', 0.8, -0.02, 0.0); elbow(Q, 'R', 0.8, 0.1, -0.6); Q.hz -= 0.5; Q.hx -= 0.6; },
  hookHit(Q) {
    torso(Q, 0.1, 0.6, -0.06); Q.hyaw += 0.25; Q.hz += 1.8; Q.hx += 0.8; Q.fRpit = 0.55; Q.fRz += 0.8;
    hand(Q, 'R', -0.28, 0.06, 0.82); elbow(Q, 'R', 1, 0.15, -0.1); Q.hRp = 0.2;
    hand(Q, 'L', 0.2, 0.12, 0.4); Q.hdy -= 0.3;
  },
  hookThru(Q) {
    torso(Q, 0.18, 0.85, -0.1); Q.hyaw += 0.35; Q.hz += 1.2; Q.hx += 1.0; Q.fRpit = 0.6; Q.fRz += 1.2;
    hand(Q, 'R', -0.55, -0.08, 0.55); elbow(Q, 'R', 0.6, 0.2, -0.4); hand(Q, 'L', 0.25, 0.05, 0.35); Q.hdy -= 0.55;
  },
  heavyWind(Q, R) {
    Q.hz -= 2.2; Q.hy -= 1.0; Q.hyaw -= 0.45; torso(Q, 0.1, -0.8, 0.06);
    hand(Q, 'R', 0.6, 0.02, -0.55); elbow(Q, 'R', 0.7, 0.4, -1); hand(Q, 'L', 0.08, 0.05, 0.86);
    Q.hdy += 0.75; Q.fRx += 0.6; Q.fLpit = 0.25; tail(Q, R, 0.35); wings(Q, R, 0.3, 0.3);
  },
  heavyHit(Q, R) {
    Q.hz += 3.2; Q.hy -= 0.6; Q.hyaw += 0.35; torso(Q, 0.22, 0.75, -0.06); Q.fLz += 1.5; Q.fRz += 2.4; Q.fRpit = 0.65;
    hand(Q, 'R', -0.2, 0.1, 0.96); elbow(Q, 'R', 1, 0.3, -0.2); Q.hRp = 0.2;
    hand(Q, 'L', 0.45, -0.25, 0.1); Q.hdy -= 0.6; tail(Q, R, -0.45); wings(Q, R, -0.1, 0.4);
  },
  heavyThru(Q, R) {
    Q.hz += 2.6; Q.hy -= 1.6; Q.hyaw += 0.5; torso(Q, 0.4, 1.0, -0.12); Q.fLz += 1.5; Q.fRz += 3.0; Q.fRpit = 0.5;
    hand(Q, 'R', -0.65, -0.2, 0.5); elbow(Q, 'R', 0.5, 0.4, -0.5); hand(Q, 'L', 0.5, -0.3, -0.1); Q.hdy -= 0.9; Q.hdp -= 0.1; tail(Q, R, -0.6);
  },
  // ---- up: a right-arm swipe from the hip to over the head (the left is its mirror), and both arms at once ----
  swipeWind(Q) {
    Q.hy -= 1.8; torso(Q, 0.24, -0.45, 0);
    hand(Q, 'R', 0.55, -0.78, -0.15); elbow(Q, 'R', 0.8, -0.2, -0.8); hand(Q, 'L', 0.25, -0.2, 0.5);
    Q.hdp -= 0.3;
  },
  swipeHit(Q, R) {
    Q.hy += 1.4; Q.hz += 0.6; torso(Q, -0.42, 0.5, -0.08); Q.fRpit = 0.5; Q.fLpit = 0.3;
    hand(Q, 'R', -0.05, 1.0, 0.22); elbow(Q, 'R', 1, 0.3, -0.2);
    hand(Q, 'L', 0.4, -0.45, -0.1); Q.hdp -= 0.5; Q.nkp -= 0.25; wings(Q, R, 0.5, -0.2); tail(Q, R, -0.2);
  },
  swipeThru(Q, R) {
    Q.hy += 0.6; torso(Q, -0.2, 0.95, -0.1);
    hand(Q, 'R', -0.6, 0.6, 0.1); elbow(Q, 'R', 0.8, 0.4, -0.3); hand(Q, 'L', 0.45, -0.5, -0.2);
    Q.hdp -= 0.3; Q.hdy -= 0.4; wings(Q, R, 0.2, 0.2);
  },
  upWind(Q) {
    Q.hy -= 3.4; torso(Q, 0.42, 0, 0);
    hand(Q, 'L', 0.5, -0.75, -0.25); hand(Q, 'R', 0.5, -0.75, -0.25); elbow(Q, 'L', 0.8, -0.2, -0.8); elbow(Q, 'R', 0.8, -0.2, -0.8);
    Q.hdp -= 0.35;
  },
  upHit(Q, R) {
    Q.hy += 2.2; Q.hz += 0.8; torso(Q, -0.55, 0, 0); Q.fLpit = 0.6; Q.fRpit = 0.6;
    hand(Q, 'L', 0.12, 1.0, 0.15); hand(Q, 'R', 0.12, 1.0, 0.15); elbow(Q, 'L', 1, 0.2, -0.2); elbow(Q, 'R', 1, 0.2, -0.2);
    Q.hdp -= 0.55; Q.nkp -= 0.3; wings(Q, R, 1.0, -0.3); if (R.iTail >= 0) Q.tlp += 0.2;
  },
  upThru(Q, R) {
    Q.hy += 0.4; torso(Q, -0.12, 0, 0);
    hand(Q, 'L', 0.55, 0.5, 0.5); hand(Q, 'R', 0.55, 0.5, 0.5); elbow(Q, 'L', 1, 0.1, -0.3); elbow(Q, 'R', 1, 0.1, -0.3);
    Q.hdp -= 0.3; wings(Q, R, 0.4, 0.2);
  },
  // ---- down: a right hammer-fist into the street (the left is its mirror), and both fists from overhead ----
  slamUp(Q) {
    Q.hy += 0.5; torso(Q, -0.22, -0.25, 0);
    hand(Q, 'R', 0.25, 0.9, 0.05); elbow(Q, 'R', 1, 0.2, -0.3); hand(Q, 'L', 0.3, -0.2, 0.5);
    Q.hdp += 0.15;
  },
  slamDown(Q, R) {
    Q.hy -= 3.4; Q.hz += 1.4; torso(Q, 0.72, 0.3, 0); Q.fLz += 1.0;
    hand(Q, 'R', 0.02, -0.45, 0.88); elbow(Q, 'R', 1, -0.2, -0.2);
    hand(Q, 'L', 0.45, -0.5, 0.05); Q.hdp -= 0.3; wings(Q, R, -0.3, 0.3);
  },
  hammerUp(Q, R) {
    torso(Q, -0.4, 0, 0); Q.hy += 1.1; Q.hz -= 0.6;
    hand(Q, 'L', 0.1, 0.95, 0.02); hand(Q, 'R', 0.1, 0.95, 0.02); elbow(Q, 'L', 1, 0.2, -0.2); elbow(Q, 'R', 1, 0.2, -0.2);
    Q.hdp += 0.25; wings(Q, R, 0.6, -0.2);
  },
  hammerDown(Q, R) {
    torso(Q, 0.85, 0, 0); Q.hy -= 4.2; Q.hz += 2.0; Q.fLz += 1.2;
    hand(Q, 'L', 0.03, -0.42, 0.9); hand(Q, 'R', 0.03, -0.42, 0.9); elbow(Q, 'L', 1, -0.2, -0.2); elbow(Q, 'R', 1, -0.2, -0.2);
    Q.hdp -= 0.45; Q.nkp -= 0.15; wings(Q, R, -0.3, 0.3);
  },
};

// The light swings land at 0.14 / 0.16 s and the heavy ones at 0.30 s: meleeCombo.js COMBO windups.
const jab = { dur: 0.50, hit: 0.14, pose(t, P, R) {
  ready(P, R);
  blend(P, R, pulse(t, 0, 0.05, 0.05, 0.10), K.jabWind);
  blend(P, R, rampIn(t, 0.05, 0.14) * (1 - ramp(t, 0.22, 0.48)), K.jabHit);
  P.hz += 0.5 * wobble(t, 0.14, 30, 9);
} };
const hook = { dur: 0.55, hit: 0.16, pose(t, P, R) {
  ready(P, R);
  blend(P, R, pulse(t, 0, 0.06, 0.06, 0.12), K.hookWind);
  blend(P, R, rampIn(t, 0.06, 0.16) * (1 - ramp(t, 0.26, 0.53)), K.hookHit);
  blend(P, R, pulse(t, 0.16, 0.26, 0.26, 0.45) * 0.6, K.hookThru);
} };
const heavy = { dur: 1.05, hit: 0.30, pose(t, P, R) {
  ready(P, R);
  blend(P, R, ramp(t, 0, 0.18) * (1 - rampIn(t, 0.2, 0.29)), K.heavyWind);
  blend(P, R, rampIn(t, 0.2, 0.30) * (1 - ramp(t, 0.36, 0.52)), K.heavyHit);
  blend(P, R, ramp(t, 0.33, 0.5) * (1 - ramp(t, 0.62, 1.02)), K.heavyThru);
} };
const swipe = { dur: 0.50, hit: 0.14, pose(t, P, R) {
  ready(P, R);
  blend(P, R, pulse(t, 0, 0.05, 0.06, 0.11), K.swipeWind);
  blend(P, R, rampIn(t, 0.06, 0.14) * (1 - ramp(t, 0.2, 0.34)), K.swipeHit);
  blend(P, R, ramp(t, 0.17, 0.3) * (1 - ramp(t, 0.34, 0.5)), K.swipeThru);
} };
const swipeUp = { dur: 1.05, hit: 0.30, pose(t, P, R) {
  ready(P, R);
  blend(P, R, ramp(t, 0, 0.17) * (1 - rampIn(t, 0.19, 0.29)), K.upWind);
  blend(P, R, rampIn(t, 0.19, 0.30) * (1 - ramp(t, 0.42, 0.62)), K.upHit);
  blend(P, R, ramp(t, 0.4, 0.58) * (1 - ramp(t, 0.66, 1.02)), K.upThru);
} };
const slam = { dur: 0.50, hit: 0.14, pose(t, P, R) {
  ready(P, R);
  blend(P, R, pulse(t, 0, 0.06, 0.07, 0.12), K.slamUp);
  blend(P, R, rampIn(t, 0.07, 0.14) * (1 - ramp(t, 0.24, 0.48)), K.slamDown);
  P.hy += 0.6 * wobble(t, 0.14, 26, 8);
} };
const hammer = { dur: 1.05, hit: 0.30, pose(t, P, R) {
  ready(P, R);
  blend(P, R, ramp(t, 0, 0.16) * (1 - rampIn(t, 0.2, 0.29)), K.hammerUp);
  blend(P, R, rampIn(t, 0.2, 0.30) * (1 - ramp(t, 0.5, 1.0)), K.hammerDown);
  P.hy += 0.8 * wobble(t, 0.30, 24, 7);
} };
const mirrored = (def) => ({ dur: def.dur, hit: def.hit, pose(t, P, R) { def.pose(t, P, R); mirrorPose(P); } });

/** Clip key -> definition. `hit`: the contact frame (seconds into the clip). */
export const MELEE_DEFS = Object.freeze({
  m_jab: jab, m_hook: hook, m_heavy: heavy,
  m_swipe_r: swipe, m_swipe_l: mirrored(swipe), m_swipe_up: swipeUp,
  m_slam_r: slam, m_slam_l: mirrored(slam), m_hammer: hammer,
});
/** The clip for each direction ('mid' | 'air' | 'low') and combo blow (0, 1, 2 = the finisher). */
export const MELEE_CLIPS = Object.freeze({
  mid: ['m_jab', 'm_hook', 'm_heavy'],
  air: ['m_swipe_r', 'm_swipe_l', 'm_swipe_up'],
  low: ['m_slam_r', 'm_slam_l', 'm_hammer'],
});
/** A kaiju without the shared skeleton: the first of these its GLB has (kaijuLoader.js keys). */
export const FALLBACK = Object.freeze({
  mid: [['meleePunch', 'punch'], ['meleePunch', 'punch'], ['skill1', 'meleePunch', 'punch']],
  air: [['cast1', 'skill1', 'punch'], ['cast1', 'skill1', 'punch'], ['skill1', 'cast3', 'punch']],
  low: [['meleeStomp', 'stomp', 'punch'], ['meleeStomp', 'stomp', 'punch'], ['stomp', 'meleeStomp', 'punch']],
});

// Baked clips are shared by every instance of a kaiju: key -> { R, clips } (null: no usable rig)
const RIGS = new Map();
const NEEDS = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'LeftShoulder', 'RightShoulder', 'LeftToeBase', 'RightToeBase'];
/** This kaiju's rig ({ R: buildRig's model, clips }), or null when its skeleton is not the shared one. */
export function rigFor(glb) {
  if (!glb || !glb.rest || !glb.key || !glb.addClip) return null;
  if (!RIGS.has(glb.key)) {
    let rig = null;
    try { if (NEEDS.every((n) => glb.rest.index[n] !== undefined)) rig = { R: buildRig(glb.key, glb.rest), clips: {} }; } catch (e) { rig = null; }
    RIGS.set(glb.key, rig);
  }
  return RIGS.get(glb.key);
}
/** Run fn(mixer) with the skeleton in `clip`, the root unturned; then everything is put back as it was. */
export function posed(glb, clip, fn) {
  const { root, rest } = glb, yaw = root.rotation.y, q = rest.bones.map((b) => b.quaternion.clone()), p = rest.bones.map((b) => b.position.clone());
  const m = new THREE.AnimationMixer(root), a = m.clipAction(clip);
  root.rotation.y = 0; a.play();
  const out = fn(m);
  a.stop(); m.uncacheRoot(root);
  root.rotation.y = yaw;
  for (let i = 0; i < rest.bones.length; i++) { rest.bones[i].quaternion.copy(q[i]); rest.bones[i].position.copy(p[i]); }
  root.updateMatrixWorld(true);
  return out;
}
/** Skin vertices of the soles: the lowest of what the feet (and shins: some carry the foot) move, in the bind pose. */
function solesOf(glb) {
  if (glb.rest.soles) return glb.rest.soles;
  const g = glb.rest.mesh.geometry, P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, per = {};
  for (let i = 0; i < P.count; i++) {
    let k = 0;
    for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, k)) k = c;
    const n = glb.rest.names[J.getComponent(i, k)];
    if (/^(Left|Right)(Foot|ToeBase|Leg)$/.test(n) && P.getY(i) < 0.06) (per[n] ||= []).push(i); // (0.06: about 1 u)
  }
  const out = [];
  for (const n in per) for (let i = 0, step = Math.max(1, Math.floor(per[n].length / 24)); i < per[n].length; i += step) out.push(per[n][i]);
  return (glb.rest.soles = out);
}
/** Lift the hips, key by key, by however far a sole is under the street (a baked pose knows the ankles, not the soles). */
function liftSoles(glb, clip) {
  if (!glb.rest.mesh) return;
  const soles = solesOf(glb), mesh = glb.rest.mesh, track = clip.tracks.find((t) => t.name === 'Hips.position'), n = track.times.length, lift = new Float32Array(n), v = new THREE.Vector3();
  posed(glb, clip, (m) => {
    for (let k = 0; k < n; k++) {
      m.setTime(Math.min(track.times[k], clip.duration - 1e-4)); glb.root.updateMatrixWorld(true); mesh.skeleton.update();
      for (const i of soles) lift[k] = Math.max(lift[k], glb.root.position.y - mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y);
    }
  });
  for (let k = 0; k < n; k++) track.values[k * 3 + 1] += Math.max(lift[k], (lift[Math.max(0, k - 1)] + 2 * lift[k] + lift[Math.min(n - 1, k + 1)]) / 4) / glb.rest.unit;
}
/** Bake def (a { dur, pose } definition) once per kaiju and register it as the one-shot `key`; false without a
 *  usable rig. after(glb, clip, def): a last pass over a clip just baked, in place of lifting its soles out of the street. */
export function ensureClip(glb, key, def, after = liftSoles) {
  const rig = rigFor(glb);
  if (!rig || !def) return false;
  if (glb.actions[key]) return true;
  try {
    let clip = rig.clips[key];
    if (!clip) { clip = bakeClip(rig.R, key, def); after(glb, clip, def); rig.clips[key] = clip; }
    glb.addClip(key, clip, true);
    return true;
  } catch (e) { return false; }
}
const ensure = (glb, rig, key) => ensureClip(glb, key, MELEE_DEFS[key]);
/** Bake and register every swing for a loaded kaiju, a few per slice (behind the loading screen). */
export async function prebakeMeleeClips(glb, sliceMs = 16) {
  const rig = rigFor(glb);
  if (!rig) return false;
  let t0 = performance.now();
  for (const key in MELEE_DEFS) {
    if (ensure(glb, rig, key)) glb.readyLayer?.(key);
    if (performance.now() - t0 > sliceMs) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); }
  }
  return true;
}
/**
 * Play the swing for direction `kind` and combo blow `index`; step = its COMBO entry (the clip
 * holds the body for step.total, after which walking may cut in). Returns the clip key played,
 * or '' when the kaiju has nothing to play.
 */
export function playMeleeSwing(glb, kind, index, step, rate = 1) {
  if (!glb) return '';
  const rig = rigFor(glb), key = (MELEE_CLIPS[kind] || MELEE_CLIPS.mid)[index] || 'm_jab';
  if (rig && ensure(glb, rig, key)) {
    // (the clip's contact frame is the combo's: played at its own speed; rate: the chain sped up)
    const def = MELEE_DEFS[key];
    // (over the gait: the legs walk on under it)
    if (glb.playLayer(key, 0.07, def.hit / step.windup * rate, { commit: Math.min(step.total, def.dur) / rate, stay: 0.08 })) return key; // (stay: the guard is up until the next blow of the chain)
  }
  for (const name of (FALLBACK[kind] || FALLBACK.mid)[index] || FALLBACK.mid[0]) {
    if (glb.playOnce(name, 0.1, 1.4 * rate, { commit: step.total / rate, restart: true })) return name;
  }
  return '';
}

// ---------------------------------------------------------------------------
// Hit reaction: lean the whole body about its feet, and bend the lower spine a little further
// ---------------------------------------------------------------------------
const _q = new THREE.Quaternion(), _qs = new THREE.Quaternion(), _axis = new THREE.Vector3();
function tiltRig(glb) {
  if (glb._hitTilt !== undefined) return glb._hitTilt;
  let T = null;
  const arm = glb.root && glb.root.getObjectByName('Armature');
  if (arm) {
    T = { arm, q0: arm.quaternion.clone(), p0: arm.position.clone(), on: false, spine: [] };
    const rest = glb.rest;
    if (rest) {
      for (const name of ['Spine02', 'Spine01']) {
        const i = rest.index[name], p = i === undefined ? -1 : rest.parent[i];
        if (p < 0) continue;
        // the parent's bind orientation in the root's frame: a root-frame rotation r becomes c^-1 r c in the bone's
        T.spine.push({ bone: rest.bones[i], c: rest.wq[p].clone(), ci: rest.wq[p].clone().invert(), base: new THREE.Quaternion(), wrote: new THREE.Quaternion(0, 0, 0, 0) });
      }
    }
  }
  return (glb._hitTilt = T);
}
/**
 * Lean the kaiju by the tilt vector (tx, tz): radians, in its own frame (x = its left, z =
 * forward), the way its head moves. Call every frame after the mixer has posed the skeleton;
 * (0, 0) puts everything back. 55% of the angle is the whole body about its feet, the rest
 * bends the lower spine so the chest gives more than the legs.
 */
export function applyHitTilt(glb, tx, tz) {
  const T = glb && tiltRig(glb);
  if (!T) return;
  const a = Math.hypot(tx, tz);
  if (a < 1e-4) {
    if (T.on) {
      T.arm.quaternion.copy(T.q0); T.arm.position.copy(T.p0); T.on = false;
      for (const s of T.spine) { if (s.bone.quaternion.equals(s.wrote)) s.bone.quaternion.copy(s.base); s.wrote.set(0, 0, 0, 0); }
    }
    return;
  }
  // the head moves along d = (tx, tz) / a: turn about up x d
  _axis.set(tz / a, 0, -tx / a);
  _q.setFromAxisAngle(_axis, a * 0.55);
  T.arm.quaternion.copy(_q).multiply(T.q0);
  T.arm.position.copy(T.p0).applyQuaternion(_q);
  T.on = true;
  _q.setFromAxisAngle(_axis, a * 0.3);
  for (const s of T.spine) {
    const b = s.bone;
    if (b.quaternion.equals(s.wrote)) b.quaternion.copy(s.base);   // the mixer did not pose it this frame: do not lean twice
    s.base.copy(b.quaternion);
    _qs.copy(s.ci).multiply(_q).multiply(s.c);
    b.quaternion.premultiply(_qs);
    s.wrote.copy(b.quaternion);
  }
}
