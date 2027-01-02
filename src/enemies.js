import * as THREE from 'three';
import { wreckOnGround } from './groundUnits.js';
import { groundY, broken } from './groundStand.js';
import { initMilitaryMotion, observeTarget, moveMilitary, turnToward, damageMilitary, flightFloor } from './militaryMotion.js';
import { heapTopAt } from './rubbleHeap.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skinnedClone } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Rig, weld } from './armyRig.js';
import { ARMY_K } from './scale.js';
import { cachedFetch, normalizeGLTFMaterials, disposeInstance, withParseSlot, reportLoadError, assetURL, PictureLoader } from './assetCache.js';
import { MINI } from './miniKaiju.js';
/** How high a gunner takes the kaiju's feet to be: a leap is led by half; a small one may be up a tower, and stay there. */
const aimY = (y) => (MINI.k < 1 ? y : y * .5);

// Module-level scratch vectors reused by every AI tick to avoid GC churn.
const _aiVA = new THREE.Vector3();
const _aiVB = new THREE.Vector3();
const _aiVC = new THREE.Vector3();
const _aiVD = new THREE.Vector3();
// Skip skinned-mesh mixer ticks for enemies far from the kaiju. Off-screen
// or distant tanks/mechs/soldiers don't need bone-accurate animation; the
// AI logic still ticks every frame so positions/firing stay consistent.
const MIXER_CULL_DIST_SQ = 200 * 200;

// --------------- GLB enemy templates ---------------
const _glbLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // GLBs are meshopt-compressed (tools/optimize_assets.mjs)
const _templates = {
  soldier: null, mech: null, dreadnought: null, // (and one for each vehicle in ARMY)
  bossLivery: null, // { map, glow }: the boss mech's own paint (see BossMech)
};
// What the army drives and flies (assets/military, built by tools/army_kit: metres, nose to +Z, on its own ground).
// scale: units a metre. glow: how brightly its lights shine. rig: what its parts do (armyRig.js)
const ARMY = {
  tank:            { scale: 1,    glow: 1.6, rig: { track: 1.5, pitch: .19, kick: .75 } },
  juggernaut:      { scale: 1.1,  glow: 2.4, rig: { track: 3.2, pitch: .34, kick: 1, turret: 1.15 } },
  howitzer:        { scale: 1.12, glow: 1.6, rig: { track: 1.6, pitch: .21, kick: 1.2, turret: 1.1, lob: .8, rest: .1 } },
  shock_truck:     { scale: 1.15, glow: 2.8, rig: { pitch: .36 } },
  gunship:         { scale: .86,  glow: 1.6, rig: { turret: 3 } },
  missile_carrier: { scale: .72,  glow: 2.4, rig: { turret: 2.4 } },
  drone:           { scale: 1,    glow: 3.2, rig: {} },
  fighter:         { scale: .6,   glow: 2.2, rig: {} },
};
/** Put a unit's model on it, with the rig that moves its parts (actor._rig). false: not loaded (it stands in as boxes). */
export function fitModel(actor, root, key) {
  const tpl = _templates[key], spec = ARMY[key];
  if (!tpl) return false;
  const m = skinnedClone(tpl.scene);
  m.scale.setScalar(spec.scale); root.add(m);
  actor._glbModel = m; actor._rig = new Rig(m, spec.rig);
  return true;
}

// Enemy meshes used to set frustumCulled = false (skinned parts vanished
// when animated outside their bind-pose bounds), so every enemy was drawn
// in the main and shadow passes even off-screen. Instead each template
// SkinnedMesh gets a bounding sphere that encloses every pose of every clip
// (sampled once at load, some clips carry root motion) plus 30% margin;
// SkeletonUtils.clone copies it to every instance, so culling stays on.
const _bv = new THREE.Vector3();
function _padSkinnedBounds(root, clips = []) {
  const meshes = [];
  root.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  if (!meshes.length) return;
  const rest = [];
  root.traverse((o) => { if (o.isBone) rest.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
  const sample = () => {
    root.updateMatrixWorld(true);
    for (const m of meshes) {
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 5) { m.getVertexPosition(i, _bv); m.boundingSphere.expandByPoint(_bv); }
    }
  };
  for (const m of meshes) m.computeBoundingSphere();
  const mixer = new THREE.AnimationMixer(root);
  for (const clip of clips) {
    const a = mixer.clipAction(clip);
    a.play();
    for (let k = 0; k <= 12; k++) { mixer.setTime((clip.duration * k) / 12); sample(); }
    a.stop();
  }
  mixer.uncacheRoot(root);
  for (const [b, p, q, sc] of rest) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(sc); }
  root.updateMatrixWorld(true);
  for (const m of meshes) m.boundingSphere.radius *= 1.3;
}

/** Drop the tracks of a skinned template's clips that only ever say "where the bone already is".
 *  These rigs key the position, rotation and scale of all 24 bones, but only the rotations (and the
 *  hips' position) move: the other 47 of a clip's 72 tracks hold the rest pose, to 2e-6 of the model's
 *  size, and cost two thirds of every mixer update (75 soldiers: 0.39 ms a frame in a fight). */
export function trimClips(root, clips) {
  let size = 0;
  root.traverse((o) => { if (o.isBone) size = Math.max(size, Math.abs(o.position.x), Math.abs(o.position.y), Math.abs(o.position.z)); });
  const tol = { position: size * 2e-6, scale: 5e-5 }, rest = [];
  for (const clip of clips) clip.tracks = clip.tracks.filter((t) => {
    const at = t.name.lastIndexOf('.'), eps = tol[t.name.slice(at + 1)], node = eps && root.getObjectByName(t.name.slice(0, at));
    if (!node) return true;
    node[t.name.slice(at + 1)].toArray(rest);
    return t.values.some((v, i) => Math.abs(v - rest[i % 3]) > eps);
  });
}
/** Bones are not drawn, but the draw list and the shadow pass both walk a visible one's whole
 *  subtree looking for something that is: 24 nodes a soldier or a pedestrian, ~4,000 a frame.
 *  Hidden, the skeleton still poses the skin. (Not where a mesh hangs from a bone.) */
export function hideBones(root) {
  const tops = [];
  root.traverse((o) => { if (o.isBone && !(o.parent && o.parent.isBone)) tops.push(o); });
  for (const top of tops) { let bare = true; top.traverse((o) => { if (!o.isBone && o.type !== 'Object3D') bare = false; }); if (bare) top.visible = false; }
}

function _cachedGLB(url) {
  return cachedFetch(url).then((buf) => withParseSlot(() =>
    new Promise((resolve, reject) => _glbLoader.parse(buf, '', resolve, reject))
  )).then((gltf) => { normalizeGLTFMaterials(gltf.scene); return gltf; });
}

// Animated biped model config: each biped is ONE merged GLB (skinned mesh +
// every clip). Clips are named after the original per-animation file minus
// '.glb' (e.g. 'Running'), so these tables map game keys -> clip names.
const SOLDIER_FILE = './assets/enemies/soldier/soldier.glb';
const SOLDIER_ANIMS = {
  run:          'Running.glb',
  walk:         'Walking.glb',
  stand:        'Stand_Aim.glb',
  runAndShoot:  'Run_and_Shoot.glb',
};

const MECH_FILE = './assets/enemies/mech/mech.glb';
const BOSS_LIVERY = './assets/enemies/mech/boss_livery.webp', BOSS_GLOW = './assets/enemies/mech/boss_glow.webp';
/** The boss mech's glow: the Mk I's reactor red, the Mk II's violet. */
export const BOSS_GLOW_COLOR = { mk1: 0xff3814, mk2: 0x9a4cff };
const MECH_ANIMS = {
  run:       'Running.glb',
  idle:      'Alert.glb',
  walk:      'Walking.glb',
  quickWalk: 'Quick_Walk.glb',
  runFast:   'run_fast_3_inplace.glb',
  attack:    'Skill_01.glb',
};

/**
 * Load a merged biped GLB (skinned mesh + all clips).
 * Returns { scene, animations: { name: AnimationClip } }
 */
async function _loadBipedSet(file, animFiles, label, onProgress, startIdx, total) {
  let scene = null;
  const animations = {};
  try {
    const gltf = await _cachedGLB(file);
    scene = gltf.scene;
    // (seen from both sides, the soldier's webbing being open, and the plain kind of material: their files say the physical
    // one, for nothing it does. So soldiers, mechs and vehicles share a shader)
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      if (o.material.isMeshPhysicalMaterial) o.material = new THREE.MeshStandardMaterial().copy(o.material);
      o.material.side = THREE.DoubleSide;
    });
    trimClips(scene, gltf.animations);
    hideBones(scene);
    _padSkinnedBounds(scene, gltf.animations);
    const clips = new Map(gltf.animations.map((c) => [c.name, c]));
    for (const [name, animFile] of Object.entries(animFiles)) {
      const clip = clips.get(animFile.replace(/\.glb$/, ''));
      if (clip) animations[name] = clip;
      else reportLoadError('EnemyGLB', file, new Error(`${label} missing clip ${animFile}`));
    }
  } catch (e) {
    reportLoadError('EnemyGLB', file, e);
  }
  const idx = startIdx + Object.keys(animFiles).length;
  if (onProgress) onProgress(idx, total, label);
  return { scene, animations, nextIdx: idx };
}

/** Is the infantry's model here? (Without it nobody is sent: no people of boxes.) */
export const hasSoldiers = () => !!_templates.soldier;
/**
 * Load all enemy GLB templates, before spawning enemies; what is here already is not loaded again. Returns whether all of it is here.
 * @param {Function} [onProgress] - (loaded, total, label) callback
 */
export async function loadEnemyTemplates(onProgress, only = null /* these vehicles and nobody on foot: the first visit's street */) {
  // The vehicles, and the Havoc finale's boss (rigid: front faces +Z, bottom-centre origin)
  const staticFiles = (only || [...Object.keys(ARMY), 'dreadnought']).map((key) => ({ key, url: `./assets/military/${key}.glb` }));
  const soldierAnimCount = Object.keys(SOLDIER_ANIMS).length;
  const mechAnimCount = Object.keys(MECH_ANIMS).length;
  const total = staticFiles.length + soldierAnimCount + mechAnimCount;
  let loaded = 0;

  for (const { key, url } of staticFiles) {
    if (!_templates[key]) try {
      const s = weld((await _cachedGLB(url)).scene), lit = new Set(); // (one mesh, its parts bones: armyRig.js)
      s.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        o.material.side = THREE.DoubleSide; // (as the soldiers and mechs are: one shader for them all)
        if (o.material.emissiveMap && !lit.has(o.material)) { lit.add(o.material); o.material.emissiveIntensity = ARMY[key]?.glow ?? 1.6; }
      });
      _templates[key] = { scene: s };
    } catch (e) {
      reportLoadError('EnemyGLB', url, e);
    }
    loaded++;
    if (onProgress) onProgress(loaded, total, key);
  }

  if (only) return;
  // Load soldier biped
  const soldierResult = _templates.soldier ? { nextIdx: loaded + soldierAnimCount } : await _loadBipedSet(SOLDIER_FILE, SOLDIER_ANIMS, 'soldier', onProgress, loaded, total);
  if (soldierResult.scene) {
    _templates.soldier = { scene: soldierResult.scene, animations: soldierResult.animations };
  }
  loaded = soldierResult.nextIdx;

  // Load mech biped
  const mechResult = _templates.mech ? { nextIdx: loaded + mechAnimCount } : await _loadBipedSet(MECH_FILE, MECH_ANIMS, 'mech', onProgress, loaded, total);
  if (mechResult.scene) {
    _templates.mech = { scene: mechResult.scene, animations: mechResult.animations };
  }
  loaded = mechResult.nextIdx;
  // The boss mech's livery, on the mech's own UVs: dark armour, and a mask of its lights
  if (_templates.mech && !_templates.bossLivery) {
    try {
      const tl = new PictureLoader();
      const [map, glow] = await Promise.all([BOSS_LIVERY, BOSS_GLOW].map((u) => tl.loadAsync(assetURL(u))));
      for (const t of [map, glow]) { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; }
      _templates.bossLivery = { map, glow };
    } catch (e) {
      reportLoadError('EnemyGLB', BOSS_LIVERY, e);
    }
  }
  return ['soldier', 'mech', 'bossLivery', ...staticFiles.map((f) => f.key)].every((k) => _templates[k]);
}

/** Clone a biped template and set up an AnimationMixer with all its clips.
 *  Uses SkeletonUtils.clone so each instance shares geometry while still
 *  getting its own bones/skeleton wired up correctly. */
function _cloneBiped(tpl) {
  if (!tpl) return null;
  const clone = skinnedClone(tpl.scene);
  // A cloned Skeleton starts with all-zero bone matrices, so measuring it
  // (Box3.setFromObject -> computeBoundingBox) collapsed the mesh to ~0 height
  // and the spawn code scaled soldiers ~100x and mechs ~500x into the sky.
  // Pose the bones and drop any stale cached box before anyone measures it.
  // (The box is a CPU-skinned pass over every vertex, and every fresh clone of a template stands the same:
  // measured once. A wave's 75 soldiers measuring themselves were 35 of the 63 ms of the frame it spawned on.)
  clone.updateMatrixWorld(true);
  const boxes = tpl.boxes || (tpl.boxes = []);
  let k = 0;
  clone.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.skeleton.update();
    o.boundingBox = null;
    if (!boxes[k]) { o.computeBoundingBox(); boxes[k] = o.boundingBox.clone(); } else o.boundingBox = boxes[k].clone();
    k++;
  });
  const mixer = new THREE.AnimationMixer(clone);
  // (each clip's action made when it is first played: binding all of a soldier's costs more than cloning it)
  const actions = {};
  for (const [name, clip] of Object.entries(tpl.animations)) {
    Object.defineProperty(actions, name, { configurable: true, enumerable: true, get() {
      const value = mixer.clipAction(clip);
      Object.defineProperty(actions, name, { configurable: true, enumerable: true, writable: true, value });
      return value;
    } });
  }
  return { root: clone, mixer, actions };
}

// What each clip covers in a second at its own speed, in units of the model's height as built (9, 2 and 16): the feet were
// measured on the ground. A clip runs at the pace the unit moves at, so its feet do not slide.
const strides = (tall, clips) => Object.freeze(Object.fromEntries(Object.entries(clips).map(([k, v]) => [k, v * tall])));
const MECH_CLIPS = { walk: .88, quickWalk: .96, run: 2.72, runFast: 1.52 };
const MECH_STRIDE = strides(9, MECH_CLIPS), BOSS_STRIDE = strides(16, MECH_CLIPS), SOLDIER_STRIDE = strides(2, { run: 2.07, runAndShoot: 1.18, walk: .73 });
// A separate presentation pivot leaves skeleton clips and actor ground position intact.
const AIM_Y = { tank: .9, artillery: 1, soldier: .45, mech: 3.6, heli: .01, jet: .01, boss: 9 };
function setupMilitary(actor, key = '') {
  initMilitaryMotion(actor);
  // Its size beside the city and everything else in the street (scale.js): the whole unit, its muzzle, flag and lights with it
  actor._k = ARMY_K[key] || 1;
  actor.aimY = AIM_Y[actor.type]; // (where a throw, a beam or the kaiju's eye takes it to be, over its own ground)
  actor.root.scale.multiplyScalar(actor._k);
  const visual = new THREE.Group();
  while (actor.root.children.length) visual.add(actor.root.children[0]);
  actor.root.add(visual); actor._visual = visual;
}
function faceMilitary(actor, x, z, dt, rate = 2.4) {
  if (x || z) actor.root.rotation.y = turnToward(actor.root.rotation.y, Math.atan2(x, z), rate * dt);
}
// A unit out of sight (cullMilitary) keeps its animation's time: how long, and how far the clip in
// play would have run at its changing rate. Back in view, or on the way to another clip, one mixer
// update of that much puts it in the pose it would have had.
const _clipOf = (actor) => actor._actions?.[actor._currentAnim] || actor._driveAction || null;
function tickMixer(actor, dt) {
  if (!actor._asleep) { actor.mixer.update(dt); return; }
  const a = _clipOf(actor);
  actor._mixDt = (actor._mixDt || 0) + dt;
  actor._mixRun = (actor._mixRun || 0) + dt * (a ? a.timeScale : 1);
}
function settleMixer(actor) {
  const dt = actor._mixDt;
  if (!(dt > 0)) return;
  const a = _clipOf(actor), rate = a ? a.timeScale : 1;
  if (a) a.setEffectiveTimeScale(actor._mixRun / dt);
  actor._mixDt = actor._mixRun = 0;
  actor.mixer.update(dt);
  if (a) a.setEffectiveTimeScale(rate);
}
// ---- Units out of sight ----
// How far from its feet a unit's model (elites are 1.3x) and what is attached to it reach.
const SLEEP_REACH = { soldier: 4, tank: 14, heli: 15, jet: 18, artillery: 14, mech: 21 };
const _updateMatrixWorld = THREE.Object3D.prototype.updateMatrixWorld, _stay = () => {};
const _cullC = new THREE.Vector3(), _cullS = new THREE.Vector3();
/** Put every unit that cannot be seen to sleep, nor its shadow: hidden, its ~30 nodes (a soldier's
 *  bones, mostly) not walked for matrices, draws or shadows, its clip not evaluated. It moves, aims
 *  and fires as ever: its root's position is real, and a muzzle's getWorldPosition brings its own
 *  parents up to date. Call each frame with the camera's frustum, before the render.
 *  What is seen: the sphere round the unit, swept down the sun's light to the ground (that is where
 *  its shadow falls), against the view, with a margin that grows with distance: the shadow map is
 *  a frame old every other frame, and the view may have turned since. */
export function cullMilitary(enemies, frustum, eye, sun) {
  let down = 0;
  if (sun && sun.castShadow) {
    _cullS.subVectors(sun.target.position, sun.position).normalize();
    down = Math.max(0.05, -_cullS.y);
  }
  for (const e of enemies) {
    const reach = SLEEP_REACH[e.type];
    if (!reach || e.dead || e.commander) continue; // (a command tank's ring lies far outside it)
    const p = _cullC.copy(e.root.position), r = reach + p.distanceTo(eye) * 0.12;
    const run = down ? (p.y + reach + 10) / down : 0; // (to 10 u below the street)
    let seen = true;
    for (const pl of frustum.planes) {
      const d = pl.distanceToPoint(p);
      if (d < -r && d + pl.normal.dot(_cullS) * run < -r) { seen = false; break; }
    }
    if (seen === !e._asleep) continue;
    _sleep(e, !seen);
  }
}
function _sleep(actor, on) {
  actor._asleep = on;
  actor.root.visible = !on;
  actor.root.userData.kcSleep = on; // (Kaiju Cam: only out of the player's view, not gone)
  // (the instance's own update, not matrixWorldAutoUpdate: that one also stops a child's
  // getWorldPosition at this root, and the muzzle would fire from where it was)
  actor.root.updateMatrixWorld = on ? _stay : _updateMatrixWorld;
  if (!on && actor.mixer) settleMixer(actor);
}
const _aim = { x: 0, y: 0, z: 0 };
function animateMilitary(actor, dt, bank = 0, pitch = 0) {
  const v = actor._visual, speed = actor._moveSpeed || 0, rig = actor._rig;
  if (rig) {
    _aim.x = actor._targetX || 0; _aim.y = actor._targetY || 0; _aim.z = actor._targetZ || 0;
    rig.tick(dt, actor, _aim, (_aim.x - actor.root.position.x) ** 2 + (_aim.z - actor.root.position.z) ** 2 < 170 * 170 || actor.type === 'artillery');
    bank += rig.lean; pitch += rig.sway;
  }
  if (actor._gs) { bank += actor._gs.roll; pitch += actor._gs.pitch; } // (the slope it stands on: groundUnits.js)
  const gait = actor.type === 'soldier' ? 11 : 5;
  const stride = actor._stride?.[actor._currentAnim]; // (what the clip in play covers in a second, at this unit's size)
  const moving = Math.min(1.5, speed / (actor.speed || 1));
  const a = 1 - Math.exp(-dt * 10);
  v.rotation.z += (bank + actor._hitTilt - v.rotation.z) * a;
  v.rotation.x += (pitch - actor._recoil * .055 - v.rotation.x) * a;
  v.position.z = -actor._recoil * (actor.type === 'soldier' ? .12 : rig?.gun ? .2 : .45); // (its gun runs back too)
  v.position.y = (actor.type === 'soldier' || actor.type === 'mech') ? Math.sin(actor._tacticalTime * gait + actor._phase) * .045 * moving : 0;
  actor._driveAction?.setEffectiveTimeScale(moving * (actor.tactic === 'reverse' ? -1 : 1));
  const action = actor._actions?.[actor._currentAnim];
  if (action && ['run', 'walk', 'quickWalk', 'runFast', 'runAndShoot'].includes(actor._currentAnim)) action.setEffectiveTimeScale(moving < .02 ? 0 : stride ? Math.max(.3, Math.min(2.4, speed / (stride * actor.root.scale.y))) * (actor._reverse ? -1 : 1) : Math.max(.45, moving) * (actor._reverse ? -1 : 1)); // (its feet stay where they are put down)
  if (actor._actions && actor._currentAnim === 'attack') action?.setEffectiveTimeScale(1);
  if (actor.mixer && (actor.root.position.x - actor._targetX) ** 2 + (actor.root.position.z - actor._targetZ) ** 2 < MIXER_CULL_DIST_SQ) tickMixer(actor, dt);
}
/** Dust from under it as it goes: tracks, wheels, a mech's feet. half: how wide it is, back: how far behind its middle. */
function kickUpDust(actor, dt, world, half, back, size) {
  if (actor._asleep || !world.spawnTrackDust || !(actor._moveSpeed > 2)) return;
  if ((actor._dustT = (actor._dustT || 0) - dt) > 0) return;
  const k = actor._k || 1; half *= k; back *= k; size *= .25 + .75 * k;
  const p = actor.root.position, yaw = actor.root.rotation.y, s = Math.sin(yaw), c = Math.cos(yaw), side = (actor._dustSide = -(actor._dustSide || 1));
  if ((p.x - actor._targetX) ** 2 + (p.z - actor._targetZ) ** 2 > 130 * 130) return;
  actor._dustT = (.16 + 1 / (2 + actor._moveSpeed)) * (.4 + .6 * k);
  const way = actor._vx * s + actor._vz * c < 0 ? -1 : 1;
  world.spawnTrackDust(_aiVD.set(p.x - s * back * way + c * half * side, .15 + .35 * k, p.z - c * back * way - s * half * side), size);
}
/** A big gun going off: smoke out in front of it, and the dust it lifts from the street. */
function gunBlast(actor, world, size) {
  if (actor._asleep || !world.spawnTrackDust) return;
  size *= .15 + .85 * (actor._k || 1);
  const p = actor.root.position; // (_aiVB: the muzzle, _aiVC: the way it points, as muzzleShot leaves them)
  for (const k of [1.2, 3]) world.spawnTrackDust(_aiVD.copy(_aiVB).addScaledVector(_aiVC, k * size), 2.2 * size, 0xb9b4ab);
  if (_aiVB.y < 5) for (const s of [-1, 1]) world.spawnTrackDust(_aiVD.set((p.x + _aiVB.x) / 2 + _aiVC.z * s * 2.6 * size, .6, (p.z + _aiVB.z) / 2 - _aiVC.x * s * 2.6 * size), 2.8 * size);
}
// Muzzle velocities of world.spawnShell's profiles (game.js SHELL_PROFILES), for the lead
const SHELL_SPEED = { tank: 80, heli: 90, mech: 70, jet: 110, rifle: 140, boss: 75, rocket: 62 };
// A shot at where the target will be. Crews improve over a run (world.militarySkill, 0..1):
// a green crew leads by a fixed fraction of a second and scatters; a veteran leads by the
// shell's real time of flight and shoots straight, so a kaiju walking in a line gets hit.
function muzzleShot(actor, world, target, type, lead = .2, size = .4) {
  actor._muzzle?.getWorldPosition(_aiVB);
  if (!actor._muzzle) _aiVB.copy(actor.root.position);
  const skill = world.militarySkill ? world.militarySkill() : 0;
  const flight = Math.min(1.5, Math.hypot(target.x - _aiVB.x, target.z - _aiVB.z) / (SHELL_SPEED[type] || 80));
  const t = lead + (flight - lead) * skill, spread = (1 - skill) * (type === 'rifle' ? .05 : .03);
  _aiVC.set(target.x + actor._targetVX * t, aimY(target.y) + 8 * MINI.k, target.z + actor._targetVZ * t).sub(_aiVB).normalize();
  if (spread) { _aiVC.x += (Math.random() - .5) * 2 * spread; _aiVC.y += (Math.random() - .5) * spread; _aiVC.z += (Math.random() - .5) * 2 * spread; _aiVC.normalize(); }
  world.spawnShell(_aiVB, _aiVC, type); world.spawnMuzzleFlash(_aiVB, size * (.5 + .5 * (actor._k || 1)), _aiVC); actor._recoil = 1;
}
// Is there a building between the muzzle and the kaiju? (world.fireBlocked walks the line
// through the building grid.) A blocked gunner holds fire and manoeuvres for a clear line.
function fireBlocked(actor, world, target) {
  if (!world.fireBlocked) return false;
  actor._muzzle?.getWorldPosition(_aiVB);
  if (!actor._muzzle) _aiVB.copy(actor.root.position);
  _aiVC.set(target.x, aimY(target.y) + 8 * MINI.k, target.z);
  return world.fireBlocked(_aiVB, _aiVC);
}

// ---- Damage and death presentation ----
// A unit below half health trails smoke (thicker below a quarter), so the player can see
// what is nearly finished. Bosses have their own tells; soldiers are too small.
const HURT_Y = { tank: 2.6, artillery: 3, mech: 6.5, heli: .8, jet: .2 };
function hurtSmoke(actor, dt, world) {
  if (!(actor.hp < actor.maxHp * .5) || !world.spawnSmoke) return;
  actor._smokeT = (actor._smokeT || 0) - dt;
  if (actor._smokeT > 0) return;
  // (an aircraft leaves a trail, as a rocket does: standing puffs lay behind it in a row, like beads)
  const jet = actor.type === 'jet', air = jet || actor.type === 'heli';
  actor._smokeT = (actor.hp < actor.maxHp * .25 ? .2 : .42) * (jet ? .4 : 1);
  const p = actor.root.position;
  if ((p.x - actor._targetX) ** 2 + (p.z - actor._targetZ) ** 2 > 170 * 170) return;
  world.spawnSmoke(_aiVD.set(p.x, p.y + (HURT_Y[actor.type] || 2) * actor.root.scale.y, p.z), actor.type === 'mech' ? .7 : .42, air);
}
// A killed unit does not vanish: its model stays in the scene as a wreck, run as a world
// effect (tick / dead / life, so restarts and the effect cap clean it up like any other).
//   crash:  aircraft spin down trailing smoke and blow up where they land, hurting ground units there
//   hulk:   a vehicle burns out where it stopped
//   topple: a mech falls over, then burns
//   fall:   a soldier drops
//   giant:  the Mega-Mech goes over like a tower, blowing up on the way down, and burns where it lies
//   titan:  the Dreadnought tears itself apart along its hull for two seconds, throws its turret and burns out
const WRECK_CAP = { hulk: 6, topple: 3, fall: 14, crash: 8, giant: 2, titan: 1 };
const _wrecks = { hulk: 0, topple: 0, fall: 0, crash: 0, giant: 0, titan: 0 }, _charred = new WeakMap();
class Wreck {
  constructor(actor, world, kind) {
    this.actor = actor; this.world = world; this.kind = kind; this.root = actor.root; this.visual = actor._visual || actor.root;
    this.dead = false; this.wreck = true; this.t = 0; this.smokeT = 0;
    this.life = kind === 'crash' ? 6 : kind === 'hulk' ? 9 : kind === 'topple' ? 8 : kind === 'giant' ? 16 : kind === 'titan' ? 20 : 4;
    // (its marker is for the living)
    if (actor._flag) { actor._flag.removeFromParent(); actor._flag = null; }
    if (kind === 'giant') this.boom = 0;
    if (kind === 'titan') { this.boom = 0; this._char(); }
    this.vx = (actor._vx || 0); this.vz = (actor._vz || 0); this.vy = kind === 'crash' ? 3 : 0;
    this.spin = 0; this.fallW = kind === 'giant' ? .12 : .4; this.down = false; this.dir = actor._side < 0 ? -1 : 1;
    if (kind === 'hulk') {
      this._char(); this.visual.rotation.z = .1 * this.dir; this.visual.rotation.x = -.05;
      if (actor._crushed) { this.visual.scale.y *= .4; this.visual.scale.x *= 1.12; }
      const turret = actor._rig?.turret;
      if (turret && !actor._crushed && Math.random() < .7) {
        // Its ammunition goes up: the turret is thrown off, turns over once or half, and comes down on the hull or beside it
        const vy = 17 + Math.random() * 9, away = Math.random() < .35 ? 0 : 3.2 + Math.random() * 2.2, a = Math.random() * 6.28, floor = away ? .9 : turret.position.y + .15;
        const T = (vy + Math.sqrt(Math.max(0, vy * vy + 60 * (turret.position.y - floor)))) / 30;
        this.pop = { o: turret, t: 0, T, vy, y0: turret.position.y, x: Math.cos(a) * away / T, z: Math.sin(a) * away / T, over: away ? Math.PI * (Math.random() < .6 ? 1 : 2) + .2 : Math.PI * 2 + .16, side: (Math.random() - .5) * 1.6 };
      }
      world.spawnWreckFire?.(this.root.position, this.life - 1.5, actor.variant === 'juggernaut' ? 2.6 : 1.6);
    }
    if (kind === 'fall') {
      if (actor._crushed) { this.visual.scale.y *= .22; this.visual.scale.x *= 1.25; this.down = true; }
      else {
        // Thrown clear by what hit them
        const p = this.root.position, dx = p.x - (actor._targetX ?? p.x), dz = p.z - (actor._targetZ ?? p.z), d = Math.hypot(dx, dz) || 1, v = 3 + Math.random() * 6;
        this.vx = dx / d * v + (Math.random() - .5) * 3; this.vz = dz / d * v + (Math.random() - .5) * 3; this.vy = 4 + Math.random() * 6;
        this.fallW = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 7); this.spin = (Math.random() - .5) * 10; this.y0 = p.y;
      }
    }
    _wrecks[kind]++;
  }
  // Burnt-out look: a darkened copy of each of its materials, one for all the wrecks there ever are (a material of its
  // own for every wreck was set up from nothing in the frame it blew up in)
  _char() {
    this.root.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.isMeshBasicMaterial || !o.material.color) return; // (no colour: a drawn marker, like the command tank's rim)
      let m = _charred.get(o.material);
      if (!m) { m = o.material.clone(); m.color.multiplyScalar(.24); if (m.emissive) m.emissive.setScalar(0); m.roughness = 1; _charred.set(o.material, m); }
      o.material = m;
    });
  }
  _smoke(dt, every, y, size) {
    this.smokeT -= dt;
    if (this.smokeT > 0) return;
    this.smokeT = every; const p = this.root.position;
    this.world.spawnSmoke?.(_aiVD.set(p.x, p.y + y, p.z), size);
  }
  _end() {
    if (this.dead) return;
    this.dead = true; _wrecks[this.kind]--;
    this.root.parent && this.root.parent.remove(this.root);
    disposeInstance(this.root);
  }
  tick(dt) {
    if (this.dead) return;
    if (this.life <= 0 || !this.root.parent) { this._end(); return; } // (finishEffect, restart, or the cap)
    this.life -= dt; this.t += dt;
    const w = this.world, p = this.root.position, a = this.actor;
    if (this.kind !== 'crash' && (this.kind !== 'fall' || this.down)) wreckOnGround(a, p, this.root.rotation.y, this.kind === 'hulk' || this.kind === 'titan' ? this.visual : null, dt);
    if (this.kind === 'crash') {
      this.vy -= 30 * dt; p.y += this.vy * dt; p.x += this.vx * dt; p.z += this.vz * dt;
      if (a.type === 'jet') { this.visual.rotation.z += 5.5 * dt * this.dir; this.visual.rotation.x = Math.min(.9, this.visual.rotation.x + 1.2 * dt); }
      else {
        this.vx *= Math.exp(-dt * .9); this.vz *= Math.exp(-dt * .9);
        this.spin = Math.min(11, this.spin + 14 * dt); this.root.rotation.y += this.spin * dt * this.dir;
        this.visual.rotation.z = Math.sin(this.t * 9) * .3; this.visual.rotation.x = .25;
        for (const { r, axis, rate } of a._rig?.rotors || []) r.rotation[axis] += dt * rate * .4;
        if (!a._rig && a.rotor) a.rotor.rotation.y += dt * 12;
      }
      this._smoke(dt, .06, .3, .7);
      // Into the building under it, if there is one (it fell through the roof and out at the door)
      const wall = this.t > .12 && p.y > 1.5 && w.buildingHit?.(p);
      if (wall) {
        w.spawnExplosion(p.clone(), 1.3); w.shake(.5, .4);
        w.damageBuilding?.(wall, wall.maxHp * .12, p.clone());
        this._end();
        return;
      }
      if (p.y <= .6 + groundY(p.x, p.z)) {
        p.y = .6 + groundY(p.x, p.z);
        w.spawnExplosion(p.clone(), a.type === 'jet' ? 1.25 : 1.05); w.spawnDustBurst?.(p, 5, 7); w.shake(.5, .4); w.groundBlow?.('crash', p.x, p.z);
        // What it lands on takes the hit
        for (const e of w.enemies || []) {
          if (e.dead || e === a || e.type === 'boss' || e.type === 'heli' || e.type === 'jet' || !e.damage) continue;
          const q = e.root.position;
          if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 81) e.damage(35, w);
        }
        this._end();
      }
      return;
    }
    if (this.kind === 'titan') { this._titan(dt, w, p, a); return; }
    if (this.kind === 'giant' && !this.down) {
      // Its knees go; three blasts up the body as it leans; the ground jumps when it lands
      this.fallW += 1.55 * dt * (.35 + Math.abs(this.visual.rotation.x)); this.visual.rotation.x -= this.fallW * dt * this.dir;
      const lean = Math.abs(this.visual.rotation.x), s = Math.sin(lean) * -this.dir, yaw = this.root.rotation.y;
      this.visual.position.y = Math.sin(Math.min(1.5, lean)) * 1.4;
      if (this.boom < 4 && this.t > this.boom * .45) {
        const h = 5 + this.boom * 3; this.boom++;
        w.spawnExplosion(new THREE.Vector3(p.x + Math.sin(yaw) * s * h + (Math.random() - .5) * 4, Math.cos(lean) * h + 1, p.z + Math.cos(yaw) * s * h + (Math.random() - .5) * 4), 2.4 + this.boom * .4);
      }
      this._smoke(dt, .1, 9 * Math.cos(lean) + 1, 1.6);
      if (lean >= 1.5) {
        this.visual.rotation.x = -1.5 * this.dir; this.down = true; this._char();
        for (const h of [3, 8, 13]) { _aiVD.set(p.x + Math.sin(yaw) * s * h, 1.4, p.z + Math.cos(yaw) * s * h); w.spawnExplosion(_aiVD.clone(), h === 8 ? 4.2 : 2.8); w.spawnDustBurst?.(_aiVD, 10, 9); w.spawnWreckFire?.(_aiVD.clone(), this.life - 2, 2.4); }
        w.groundBlow?.('giant', p.x + Math.sin(yaw) * s * 10, p.z + Math.cos(yaw) * s * 10);
        w.shake(1.3, .9);
      }
      return;
    }
    if (this.kind === 'topple' && !this.down) {
      this.fallW += 5.5 * dt; this.visual.rotation.x -= this.fallW * dt * this.dir;
      // (it lies on the ground, or on the rubble there, not half in it: it turns about its feet, and has a depth)
      this.visual.position.y = Math.min(1, Math.abs(Math.sin(this.visual.rotation.x))) * ((this.dir > 0 ? 1.5 : 1.9) + heapTopAt(p.x, p.z) / (a._k || 1));
      if (Math.abs(this.visual.rotation.x) >= 1.5) {
        this.visual.rotation.x = -1.5 * this.dir; this.down = true; this._char();
        _aiVD.set(p.x, 1.1, p.z); w.spawnExplosion(_aiVD.clone(), 1.15); w.spawnDustBurst?.(_aiVD, 6, 8); w.shake(.6, .4); w.groundBlow?.('boom', p.x, p.z, .9);
      }
      return;
    }
    if (this.pop) {
      const q = this.pop, k = Math.min(1, (q.t += dt) / q.T);
      q.o.position.set(q.x * q.t, q.y0 + q.vy * q.t - 15 * q.t * q.t, q.z * q.t);
      q.o.rotation.set(q.over * k, q.o.rotation.y + dt * 2 * (1 - k), q.side * k);
      if (k === 1) { this.pop = null; _aiVD.copy(q.o.getWorldPosition(_aiVD)).setY(.4); w.spawnTrackDust?.(_aiVD, 1.8); w.spawnSparks?.(_aiVD.clone(), 5); }
    }
    if (this.kind === 'fall') {
      if (!this.down) {
        this.vy -= 30 * dt; p.x += this.vx * dt; p.z += this.vz * dt; p.y += this.vy * dt;
        this.visual.rotation.x += this.fallW * dt; this.root.rotation.y += this.spin * dt;
        const y0 = broken() ? groundY(p.x, p.z) : this.y0;
        if (p.y <= y0) { p.y = y0; this.down = true; if (a._gs) a._gs.g = y0; this.visual.rotation.x = this.fallW < 0 ? -1.5 : 1.5; w.spawnTrackDust?.(_aiVD.set(p.x, .15, p.z), .45); }
      }
    }
    else if (this.kind === 'giant') { this._smoke(dt, .28, 2.5, 1.7); if (this.life < 3) p.y -= dt * 2.4; return; }
    else this._smoke(dt, this.kind === 'hulk' ? .4 : .5, this.kind === 'hulk' ? 1.3 : 1.3, .8);
    const sink = this.kind === 'fall' ? .6 : 1.5;
    if (this.life < sink) p.y -= dt * (this.kind === 'fall' ? .6 : a.type === 'mech' ? 2 : 1.3); // (settles into the rubble and is gone)
  }
  /** The Dreadnought: blasts from end to end, the turret thrown, fires along the deck, and the hull settles on its broken tracks. */
  _titan(dt, w, p, a) {
    const yaw = this.root.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), at = (f, s, y) => new THREE.Vector3(p.x + fx * f + fz * s, y, p.z + fz * f - fx * s);
    const BLASTS = [[0, 9, 5], [.32, -11, 4.2], [.62, 11, 4.6], [1, -3, 5.5], [1.5, 13, 4], [1.95, 0, 7]];
    while (this.boom < BLASTS.length && this.t >= BLASTS[this.boom][0]) {
      const [, f, size] = BLASTS[this.boom++], q = at(f, (Math.random() - .5) * 9, 5 + Math.random() * 4);
      w.spawnExplosion(q, size); w.spawnDustBurst?.(q.clone().setY(1), 11, 10); w.shake(.7, .4);
      if (this.boom === 4) for (const f2 of [-12, -5, 4, 12]) w.spawnWreckFire?.(at(f2, (Math.random() - .5) * 7, 3.5), this.life - 2.5, 3);
      if (this.boom === BLASTS.length && a._turret) {
        // (in the units of the model it hangs in)
        const k = a._turret.parent.getWorldScale(_aiVD).x || 1;
        this.pop = { k, t: 0, y0: a._turret.position.y, x0: a._turret.position.x, z0: a._turret.position.z, x: (Math.random() < .5 ? -1 : 1) * 7, z: -4, r0: a._turret.rotation.y };
      }
    }
    if (this.pop) {
      const q = this.pop, T = 1.9, k = Math.min(1, (q.t += dt) / T), o = a._turret; // (up 22 u and down beside the hull)
      o.position.set(q.x0 + q.x * k * 1.5 / q.k, q.y0 + (88 * k * (1 - k) - (q.y0 * q.k - 2.2) * k) / q.k, q.z0 + q.z * k / q.k);
      o.rotation.set(k * (Math.PI + .25), q.r0 + k * 1.2, k * .3);
      if (k === 1) { this.pop = null; o.getWorldPosition(_aiVD).setY(.6); w.spawnExplosion(_aiVD.clone(), 1.6); w.spawnDustBurst?.(_aiVD, 9, 9); w.shake(.8, .4); }
    }
    const k = Math.min(1, this.t / 2.2);
    this.visual.rotation.z = .07 * this.dir * k; this.visual.rotation.x = -.035 * k; this.visual.position.y = -.9 * k;
    this._smoke(dt, .16, 7, 2.4);
    if (this.life < 4) p.y -= dt * 3.2;
  }
}
// Leave a wreck if this world runs effects and the cap allows; false = remove the unit as before.
function leaveWreck(actor, world, kind) {
  if (!world.effects || !actor.root.parent || _wrecks[kind] >= WRECK_CAP[kind]) return false;
  if (actor._asleep) _sleep(actor, false); // (a wreck is the effects' to run)
  world.effects.push(new Wreck(actor, world, kind));
  return true;
}
/** Wrecks in the scene now, by kind (tests). */
export function getWreckCounts() { return { ..._wrecks }; }
// A swatted aircraft (game.js _swatTick sets actor._fling, the blow's direction) does not spin down
// where it was: it leaves as a projectile and crashes into what is in its way (src/flungWreck.js,
// through world.flingAircraft, which returns false when it cannot take it).
function flungOut(actor, world) {
  if (!actor._fling || !world.flingAircraft || !world.effects || !actor.root.parent) return false;
  if (actor._asleep) _sleep(actor, false);
  return !!world.flingAircraft(actor, actor._fling);
}
/** grabThrow.js: a unit picked up by the kaiju is the hand's to move (not asleep off screen). */
export function wakeUnit(actor) { if (actor._asleep) _sleep(actor, false); }
// The parts a unit is built from, for the variants in enemyVariants.js (Juggernaut, drone, missile carrier, shock truck)
export { setupMilitary, faceMilitary, animateMilitary, muzzleShot, fireBlocked, hurtSmoke, leaveWreck, kickUpDust, gunBlast };

// Military units. Each has hp, type, mesh, ai().

export class Tank {
  constructor(x, z, model = 'tank') {
    this.type = 'tank';
    this.hp = 50;
    this.maxHp = 50;
    this.dead = false;
    this.cooldown = Math.random() * 2;
    this.shootRange = 90;
    this.speed = 6.5;

    const root = new THREE.Group();
    root.position.set(x, 0, z);

    if (!fitModel(this, root, model)) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 5.0),
        new THREE.MeshStandardMaterial({ color: 0x788055, roughness: 0.85 }));
      body.position.y = 0.6; body.castShadow = true;
      root.add(body);
    }

    // Muzzle point for shooting (front of the tank, barrel height)
    this._muzzle = this._rig?.muzzle || new THREE.Object3D();
    if (!this._rig) { this._muzzle.position.set(0, 1.5, 3); root.add(this._muzzle); }

    this.root = root;
    setupMilitary(this, model);
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz);
    if (dist < 4.5 * MINI.k) { this._crushed = true; this.die(world); return; }
    const nx = dx / dist, nz = dz / dist;
    this.cooldown -= dt;
    const skill = world.militarySkill ? world.militarySkill() : 0;
    this._blocked = Math.max(0, (this._blocked || 0) - dt); this._scoot = Math.max(0, (this._scoot || 0) - dt);
    if (this._windup <= 0 && this._stagger <= 0 && this.cooldown <= 0 && dist < this.shootRange) {
      if (fireBlocked(this, world, kaijuPos)) {
        // No line of fire: do not waste the round on a building; swing wide and look again
        this.cooldown = .4; if (!this._blocked) this._side = -this._side; this._blocked = 2.4;
      } else {
        this._windup = .7 - skill * .2; this.cooldown = 2.8 - skill * .9 + this._unitId % 3 * .3;
        this._muzzle.getWorldPosition(_aiVB); world.spawnHitPulse?.(_aiVB, 0xffbb55);
      }
    }
    const brace = this._windup > 0;
    // (veteran crews keep more room: they back off sooner and hold a wider ring)
    // (and a trained crew with a holed tank pulls right back to the edge of its range and fights from there)
    const hurt = skill >= .3 && this.hp < this.maxHp * .4 && !this._rush;
    const near = hurt ? this.shootRange - 14 : 48 + skill * 10;
    this.tactic = brace ? 'brace' : dist < near ? 'reverse' : this._blocked ? 'reposition' : this._scoot ? 'scoot' : 'flank';
    const radial = dist > (hurt ? this.shootRange - 2 : 78) ? 1 : dist < near ? -1 : this._blocked ? .45 : .15;
    const flank = dist < 110 && dist > near ? this._side * (this._blocked ? 1.25 : this._scoot ? 1.05 : .65) : 0;
    moveMilitary(this, dt, world, brace ? 0 : nx * radial - nz * flank, brace ? 0 : nz * radial + nx * flank, this.speed, 3.2);
    if (brace || radial < 0) faceMilitary(this, nx, nz, dt, 1.9);
    else faceMilitary(this, this._vx, this._vz, dt, 1.9);
    if (brace) {
      this._windup = Math.max(.001, this._windup - dt);
      const error = Math.abs(Math.atan2(Math.sin(Math.atan2(nx, nz) - this.root.rotation.y), Math.cos(Math.atan2(nx, nz) - this.root.rotation.y)));
      if (this._windup <= .001 && error < .22) { this._windup = 0; if (dist < this.shootRange + 8) { muzzleShot(this, world, kaijuPos, 'tank', .25, .9); gunBlast(this, world, 1); this._scoot = 1.1 + skill; if (skill > .3 && this._unitId % 2) this._side = -this._side; } } // (shoot and scoot)
      if (dist > this.shootRange + 20) this._windup = 0;
    }
    hurtSmoke(this, dt, world); kickUpDust(this, dt, world, 1.5, 4, 1.5);
    animateMilitary(this, dt, -this._vx * Math.cos(this.root.rotation.y) * .006 + this._vz * Math.sin(this.root.rotation.y) * .006);
  }


  damage(amount, world) {
    damageMilitary(this, amount, world);
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    world.spawnExplosion(this.root.position.clone().setY(1.1), 0.75);
    if (!this._crushed) world.groundBlow?.('boom', this.root.position.x, this.root.position.z, 0.85);
    world.shake(0.3, 0.3);
    if (!leaveWreck(this, world, 'hulk')) { this.root.parent && this.root.parent.remove(this.root); disposeInstance(this.root); }
    world.onTankKilled?.();
  }
}

export class Helicopter {
  constructor(x, z, model = 'gunship') {
    this.type = 'heli';
    this.hp = 35;
    this.maxHp = 35;
    this.dead = false;
    this.cooldown = 1.5 + Math.random();
    this.speed = 14;
    this.altitude = 18 + Math.random() * 8;

    const root = new THREE.Group();
    root.position.set(x, this.altitude, z);

    if (fitModel(this, root, model)) {
      this.rotor = this._glbModel.getObjectByName('rotor_main'); this._muzzle = this._rig.muzzle;
    } else {
      // Minimal fallback
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0x7a8a66, roughness: 0.55, metalness: 0.3 }));
      body.scale.set(1.0, 0.9, 1.6); body.castShadow = true;
      root.add(body);
      const dark = new THREE.MeshStandardMaterial({ color: 0x222222 });
      const rotor = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 0.3), dark);
      rotor.position.y = 1.4; root.add(rotor);
      const rotor2 = rotor.clone(); rotor2.rotation.y = Math.PI / 2; rotor.add(rotor2);
      this.rotor = rotor;
      this.tailRotor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.15), dark);
      this.tailRotor.position.set(0.3, 0.4, -3.9); root.add(this.tailRotor);
    }

    this.root = root;
    setupMilitary(this, model);
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist, nz = dz / dist;
    this._passT = Math.max(0, (this._passT || 0) - dt); this.cooldown -= dt;
    const skill = world.militarySkill ? world.militarySkill() : 0;
    // A trained pilot in a damaged machine stops flying gun runs through claw range: it stands off and fires from there
    const hurt = skill >= .3 && this.hp < this.maxHp * .45 && !this._rush, far = hurt ? 124 : 82, close = hurt ? 100 : 58;
    // A wingman (game.js wave formations set _lead and its slot) flies off its leader's tail: the same circle,
    // and its gun run a beat after the leader's. A damaged one drops out of the wing and fights alone.
    const lead = this._lead && !this._lead.dead && !hurt ? this._lead : null;
    if (lead) {
      this._side = lead._side;
      if (lead._passT > 0) { if (!this._passT && !this._wingRun) this.cooldown = Math.min(this.cooldown, .22 * (this._slotI || 1)); if (this._passT > 0) this._wingRun = true; }
      else { this._wingRun = false; if (this.cooldown < .5) this.cooldown = .5; }
    }
    if (!this._passT && this.cooldown <= 0 && dist < (hurt ? 150 : 125) && this._stagger <= 0) { this._passT = 1.05 + skill * .35; this._burstCD = 0; this._rockets = skill >= .25 ? 2 : 0; this.cooldown = 4.8 - skill * 1.2; }
    const pass = this._passT > 0, breaking = !pass && this.cooldown > 1.2;
    this.tactic = pass ? 'strafe' : breaking ? 'break' : 'ingress';
    const radial = breaking ? (dist < (hurt ? 140 : 125) ? -1 : 0) : dist > far ? 1 : dist < close ? -1 : 0;
    let mx = nx * radial - nz * this._side * .8, mz = nz * radial + nx * this._side * .8, pace = breaking ? 1.2 : 1;
    if (lead) {
      const ly = lead.root.rotation.y, lp = lead.root.position, sx = this._slotX || 0, sz = this._slotZ || 0;
      const ex = lp.x + Math.cos(ly) * sx - Math.sin(ly) * sz - p.x, ez = lp.z - Math.sin(ly) * sx - Math.cos(ly) * sz - p.z, ed = Math.hypot(ex, ez);
      if (ed > 2) { const pull = Math.min(2.2, ed / 7); mx = mx * .5 + ex / ed * pull; mz = mz * .5 + ez / ed * pull; pace = ed > 14 ? 1.4 : 1.15; }
    }
    moveMilitary(this, dt, world, mx, mz, this.speed * pace, 0, true);
    faceMilitary(this, nx, nz, dt, 2.3);
    p.y += (Math.max(this.altitude, flightFloor(this, dt, world)) + Math.sin(this._tacticalTime * 1.5 + this._phase) * .45 - p.y) * (1 - Math.exp(-dt * 3));
    const lateral = this._vx * nz - this._vz * nx, forward = this._vx * nx + this._vz * nz;
    hurtSmoke(this, dt, world);
    animateMilitary(this, dt, -lateral / this.speed * .22, forward / this.speed * .1);
    this._spinRotors(dt);
    if (pass && this._stagger <= 0) {
      this._burstCD -= dt;
      if (this._burstCD <= 0 && dist < (hurt ? 160 : 140)) { this._burstCD = .34 - skill * .08; muzzleShot(this, world, kaijuPos, 'heli', .18, .4); }
      // Later waves: the gun run ends with a pair of rockets off the stub wings
      if (this._rockets && this._passT < .3 && dist < (hurt ? 160 : 130)) {
        const gun = this._muzzle, pods = this._rig?.rockets;
        if (pods?.length) this._muzzle = pods[this._rockets % 2];
        muzzleShot(this, world, kaijuPos, 'rocket', .3, .6); this._muzzle = gun;
        this._rockets--;
      }
    }
  }


  // (a loaded model's are its rig's to turn: armyRig.js)
  _spinRotors(dt) {
    if (this._rig) return;
    if (this.rotor) this.rotor.rotation.y += dt * 30;
    if (this.tailRotor) this.tailRotor.rotation.x += dt * 40;
  }

  damage(amount, world) {
    damageMilitary(this, amount, world);
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    const crash = flungOut(this, world) || leaveWreck(this, world, 'crash');   // (swatted: it is flung; hit: it spins down and blows up where it lands)
    world.spawnExplosion(this.root.position.clone(), crash ? .7 : 1.2);
    world.shake(0.4, 0.4);
    if (!crash) { this.root.parent && this.root.parent.remove(this.root); disposeInstance(this.root); }
    world.onHeliKilled?.();
  }
}

export class Mech {
  // Mini-mech that walks toward kaiju and shoots missiles - tougher
  constructor(x, z) {
    this.type = 'mech';
    this.hp = 220;
    this.maxHp = 220;
    this.dead = false;
    this.armored = true;
    this.cooldown = 2.0 + Math.random();
    this.speed = 4.4;
    this._stride = MECH_STRIDE;
    this._currentAnim = '';

    const root = new THREE.Group();
    root.position.set(x, 0, z);

    // The authored mech faces +Z, the same axis as the actor and muzzle.
    const biped = _cloneBiped(_templates.mech);
    if (biped) {
      const box = new THREE.Box3().setFromObject(biped.root);
      const size = box.getSize(new THREE.Vector3());
      const targetH = 9.0; // (before scale.js: 6.6 in the street)
      const s = targetH / size.y;
      biped.root.scale.setScalar(s);
      box.setFromObject(biped.root);
      biped.root.position.y = -box.min.y;
      root.add(biped.root);
      this.mixer = biped.mixer;
      this._actions = biped.actions;
      // Start with walk
      if (biped.actions.walk) { biped.actions.walk.play(); this._currentAnim = 'walk'; }
      else if (biped.actions.run) { biped.actions.run.play(); this._currentAnim = 'run'; }
    } else {
      // Minimal fallback
      const armor = new THREE.MeshStandardMaterial({ color: 0x6b7e94, roughness: 0.45, metalness: 0.55 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.5, 2.4), armor);
      torso.position.y = 6.0; torso.castShadow = true; root.add(torso);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.2), armor);
      head.position.set(0, 8.0, 0); root.add(head);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.0, 1.2), armor);
      legL.position.set(-1.0, 2.0, 0); root.add(legL);
      const legR = legL.clone(); legR.position.x = 1.0; root.add(legR);
      this.legL = legL; this.legR = legR;
      this.legPhase = 0;
    }

    // Muzzle point for shooting
    this._muzzle = new THREE.Object3D();
    this._muzzle.position.set(0, 5.0, 2.0);
    root.add(this._muzzle);

    this.root = root;
    setupMilitary(this, 'mech');
  }

  _playAnim(name, reverse = false) {
    const action = this._actions?.[name];
    if (!action) return;
    this._reverse = reverse;
    const rate = reverse ? -1 : 1;
    if (this._currentAnim === name) {
      action.setEffectiveTimeScale(rate);
      return;
    }
    if (this._asleep) settleMixer(this);
    this._actions[this._currentAnim]?.fadeOut(.2);
    action.reset().setEffectiveTimeScale(rate);
    if (reverse) action.time = action.getClip().duration;
    action.fadeIn(.2).play();
    this._currentAnim = name;
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz);
    if (dist < 5 * MINI.k) { this.die(world); return; }
    const nx = dx / dist, nz = dz / dist;
    this.cooldown -= dt; this._attackHold = Math.max(0, this._attackHold - dt);
    const skill = world.militarySkill ? world.militarySkill() : 0;
    this._blocked = Math.max(0, (this._blocked || 0) - dt);
    if (this.cooldown <= 0 && this._stagger <= 0 && dist < 110 && this._windup <= 0 && fireBlocked(this, world, kaijuPos)) { this.cooldown = .4; this._blocked = 2; } // (walk round the building first)
    if (this.cooldown <= 0 && this._stagger <= 0 && dist < 110 && this._windup <= 0) {
      this._windup = .65; this._attackHold = 1.2; this.cooldown = (3 - skill * .8 + this._unitId % 3 * .2) * (skill >= .3 && this.hp < this.maxHp * .35 ? .65 : 1); // (a crippled mech stops pacing itself)
      this._playAnim('attack'); this._muzzle.getWorldPosition(_aiVB); world.spawnHitPulse?.(_aiVB, 0xffaa55);
    }
    const attack = this._attackHold > 0, radial = dist > 52 ? 1 : dist < 32 ? -1 : this._blocked ? .4 : 0, side = this._blocked ? this._side * .9 : 0;
    this.tactic = attack ? 'volley' : radial < 0 ? 'backstep' : this._blocked ? 'reposition' : 'advance';
    moveMilitary(this, dt, world, attack ? 0 : nx * radial - nz * side, attack ? 0 : nz * radial + nx * side, this.speed * (dist > 85 ? 1.35 : 1), 3);
    // (walking round something, it turns more than half the way it is going: it went sideways like a crab)
    if (!attack && side && this._moveSpeed > .4) faceMilitary(this, nx * .4 + this._vx / this._moveSpeed * .6, nz * .4 + this._vz / this._moveSpeed * .6, dt, 2);
    else faceMilitary(this, nx, nz, dt, 2);
    if (!attack) this._playAnim(this._moveSpeed < .2 ? 'idle' : dist > 85 ? (this._actions?.runFast ? 'runFast' : 'run') : 'walk', radial < 0);
    if (this._windup > 0) {
      this._windup -= dt;
      if (this._windup <= 0 && this._stagger <= 0 && dist < 125) {
        this._muzzle.position.x = -1.4; muzzleShot(this, world, kaijuPos, 'mech', .25);
        this._muzzle.position.x = 1.4; muzzleShot(this, world, kaijuPos, 'mech', .25); this._muzzle.position.x = 0;
      }
    }
    if (this.legL) { const gait = Math.sin(this._tacticalTime * 6) * Math.min(1, this._moveSpeed / this.speed) * .35; this.legL.rotation.x = gait; this.legR.rotation.x = -gait; }
    hurtSmoke(this, dt, world); kickUpDust(this, dt, world, 1.3, 0, 1.5);
    animateMilitary(this, dt);
  }


  damage(amount, world) {
    damageMilitary(this, amount, world);
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    const topple = leaveWreck(this, world, 'topple');   // (it falls over, and goes up when it lands)
    if (topple) world.spawnSparks(this.root.position.clone().setY(4.4), 10);
    else { world.spawnExplosion(this.root.position.clone().setY(3), 1.2); world.shake(0.6, 0.4); this.root.parent && this.root.parent.remove(this.root); disposeInstance(this.root); }
    world.onMechKilled?.();
  }
}

// -------------------------- Jet fighter --------------------------
// Fast, high altitude, makes strafing passes with rockets, then banks away.
export class Jet {
  constructor(x, z) {
    this.type = 'jet';
    this.hp = 55;
    this.maxHp = 55;
    this.dead = false;
    this.altitude = 38 + Math.random() * 8;
    this.speed = 65;
    this.cooldown = 1.0 + Math.random();
    this.passDir = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
    this.state = 'approach'; // approach -> strafe -> egress
    this.egressTimer = 0;

    const root = new THREE.Group();
    root.position.set(x, this.altitude, z);

    if (fitModel(this, root, 'fighter')) this._muzzle = this._rig.muzzle;
    else {
      // Procedural fallback
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6a7080, roughness: 0.3, metalness: 0.6 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x222222 });

      const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.3, 6.0, 8), bodyMat);
      fuselage.rotation.x = Math.PI / 2;
      root.add(fuselage);

      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 8), bodyMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.z = 3.5;
      root.add(nose);

      const wings = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.18, 1.6), bodyMat);
      wings.position.z = 0.0;
      root.add(wings);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.9), bodyMat);
      tail.position.set(0, 0.0, -2.6);
      root.add(tail);

      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.9), bodyMat);
      fin.position.set(0, 0.5, -2.6);
      root.add(fin);

      const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), accentMat);
      cockpit.position.set(0, 0.4, 1.2);
      cockpit.scale.set(1, 0.6, 1.4);
      root.add(cockpit);
    }

    if (!this._rig) {
      // (the model has its own flames: armyRig.js)
      const burner = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.4, 6), new THREE.MeshBasicMaterial({ color: 0xffaa44 }));
      burner.rotation.x = -Math.PI / 2;
      burner.position.z = -3.4;
      root.add(burner);
      this.burner = burner;
    }

    this.root = root;
    setupMilitary(this, 'fighter');
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz);
    const oldYaw = this.root.rotation.y;
    // A wingman (game.js wave formations) flies its leader's pass from a slot off its wing: the pair comes in together
    const lead = this._lead && !this._lead.dead ? this._lead : null;
    if (lead) {
      if (this.state !== lead.state) { this.state = lead.state; if (this.state === 'approach') this._bombed = false; }
      const lp = lead.root.position, d = lead.passDir, sx = this._slotX || 0, sz = this._slotZ || 0;
      const ex = lp.x + d.z * sx - d.x * sz - p.x, ez = lp.z - d.x * sx - d.z * sz - p.z;
      this.passDir.set(d.x + Math.max(-.5, Math.min(.5, ex * .03)), 0, d.z + Math.max(-.5, Math.min(.5, ez * .03)));
    }
    if (lead && this.state !== 'strafe') { /* (the leader flies the approach and the egress) */ } else if (this.state === 'approach') {
      const heading = turnToward(Math.atan2(this.passDir.x, this.passDir.z), Math.atan2(dx, dz), dt * 1.15);
      this.passDir.set(Math.sin(heading), 0, Math.cos(heading));
      if (dist < 75) this.state = 'strafe';
    } else if (this.state === 'strafe') {
      this.cooldown -= dt;
      if (this.cooldown <= 0 && dist < 105 && this._stagger <= 0) { this.cooldown = .45; muzzleShot(this, world, kaijuPos, 'jet', .15); }
      // A strike jet (game.js marks them in later waves) lets one bomb go on each pass, led to where the kaiju is
      // walking: the ring on the ground shows where it lands
      if (this.bomber && !this._bombed && dist < 70 && this._stagger <= 0) {
        this._bombed = true;
        _aiVB.copy(p); _aiVC.set(kaijuPos.x + this._targetVX * 1.4, 0, kaijuPos.z + this._targetVZ * 1.4);
        world.spawnArtilleryShell?.(_aiVB, _aiVC);
      }
      if (dist > 100) { this.state = 'egress'; this.egressTimer = 1.8; }
    } else {
      this.egressTimer -= dt;
      if (this.egressTimer <= 0) { this.state = 'approach'; this._bombed = false; }
    }
    this.tactic = this.state;
    moveMilitary(this, dt, world, this.passDir.x, this.passDir.z, this.speed, 0, true);
    faceMilitary(this, this._vx, this._vz, dt, 2.2);
    const turn = Math.atan2(Math.sin(this.root.rotation.y - oldYaw), Math.cos(this.root.rotation.y - oldYaw)) / dt;
    p.y += (Math.max(this.altitude + (this.state === 'egress' ? 5 : 0), flightFloor(this, dt, world, 1.4, 6)) - p.y) * (1 - Math.exp(-dt * 2.6));
    hurtSmoke(this, dt, world);
    animateMilitary(this, dt, Math.max(-.65, Math.min(.65, -turn * .4)), this.state === 'egress' ? -.06 : .02);
    if (this.burner) this.burner.scale.y = 1.15 + Math.sin(this._tacticalTime * 30 + this._phase) * .12;
  }


  damage(amount, world) {
    damageMilitary(this, amount, world);
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    const crash = flungOut(this, world) || leaveWreck(this, world, 'crash');   // (swatted: it is flung; else it rolls in trailing smoke and hits the ground)
    world.spawnExplosion(this.root.position.clone(), crash ? .7 : 1.4);
    world.shake(0.5, 0.4);
    if (!crash) { this.root.parent && this.root.parent.remove(this.root); disposeInstance(this.root); }
    world.onJetKilled?.();
  }
}

// -------------------------- Artillery --------------------------
// Long-range battery: relocates under pressure, then aims and lobs marked shells.
export class Artillery {
  constructor(x, z, model = 'howitzer') {
    this.type = 'artillery';
    this.hp = 70;
    this.maxHp = 70;
    this.dead = false;
    this.cooldown = 2.5 + Math.random() * 2;

    const root = new THREE.Group();
    root.position.set(x, 0, z);

    if (!fitModel(this, root, model)) {
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x383830, roughness: 0.85 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 4.4), baseMat);
      base.position.y = 0.6; base.castShadow = true;
      root.add(base);
    }

    // Muzzle point for firing (front of vehicle, raised)
    this._muzzle = this._rig?.muzzle || new THREE.Object3D();
    if (!this._rig) { this._muzzle.position.set(0, 2.5, 3.5); root.add(this._muzzle); }

    this.root = root;
    setupMilitary(this, model);
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz);
    if (dist < 5 * MINI.k) { this.die(world); return; }
    const nx = dx / dist, nz = dz / dist;
    const retreat = dist < 95;
    // (left behind, it comes up: it used to stand where it was dropped, too far off to fire, and hold the wave open)
    this._up = !retreat && this._windup <= 0 && dist > (this._up ? 215 : 255);
    // (a trained battery does not fire twice from the same spot: after each round it shifts along its arc)
    this._shift = Math.max(0, (this._shift || 0) - dt);
    const shift = !retreat && this._shift > 0 && this._windup <= 0;
    this.tactic = retreat ? 'relocate' : this._windup > 0 ? 'aim' : this._up ? 'advance' : shift ? 'shift' : 'battery';
    moveMilitary(this, dt, world, retreat ? -nx - nz * this._side * .3 : this._up ? nx : shift ? -nz * this._side : 0, retreat ? -nz + nx * this._side * .3 : this._up ? nz : shift ? nx * this._side : 0, this._up ? 9 : shift ? 6.5 : 4, 4);
    // (on the move the hull points where its tracks take it; the gun stays on the target by itself)
    if ((shift || this._up || this._rush) && this._moveSpeed > .5) faceMilitary(this, this._vx, this._vz, dt, 1.6);
    else faceMilitary(this, nx, nz, dt, 1.2);
    this.cooldown -= dt;
    if (retreat || this._up || this._stagger > 0) this._windup = 0;
    else if (this._windup > 0) {
      this._windup -= dt;
      if (this._windup <= 0 && dist < 320) {
        this._muzzle.getWorldPosition(_aiVB);
        // (the shell flies 2.4 s: a veteran battery aims well ahead of a walking kaiju, and the
        // ground ring still shows where, so changing direction beats it)
        const lead = .55 + 1.05 * (world.militarySkill ? world.militarySkill() : 0);
        _aiVC.set(kaijuPos.x + this._targetVX * lead, 0, kaijuPos.z + this._targetVZ * lead);
        world.spawnArtilleryShell?.(_aiVB, _aiVC); world.spawnMuzzleFlash(_aiVB, 1.2); this._recoil = 1;
        _aiVC.sub(_aiVB).setY(0).normalize().setY(.9).normalize(); gunBlast(this, world, 1.5);
        if ((world.militarySkill ? world.militarySkill() : 0) >= .3) { this._shift = 3.4; if (this._unitId % 2) this._side = -this._side; }
      }
    } else if (this.cooldown <= 0 && dist < 300) {
      this._windup = 1; this.cooldown = 5.5 + this._unitId % 3 * .4;
      this._muzzle.getWorldPosition(_aiVB); world.spawnHitPulse?.(_aiVB, 0xffbb55);
    }
    hurtSmoke(this, dt, world); kickUpDust(this, dt, world, 1.5, 4, 1.5);
    animateMilitary(this, dt);
  }


  damage(amount, world) {
    damageMilitary(this, amount, world);
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    world.spawnExplosion(this.root.position.clone().setY(1.2), 0.9);
    if (!this._crushed) world.groundBlow?.('boom', this.root.position.x, this.root.position.z, 0.85);
    world.shake(0.4, 0.3);
    if (!leaveWreck(this, world, 'hulk')) { this.root.parent && this.root.parent.remove(this.root); disposeInstance(this.root); }
    world.onArtilleryKilled?.();
  }
}

// -------------------------- Infantry / Soldier --------------------------
// Tiny, fragile, swarming ground unit. Spawned in groups of 4-6.
const _uniforms = [0xffffff, 0xe6dcc4, 0xb9c4b0].map((color) => ({ color, of: new Map() }));
let _uniformN = 0;
const _tubeGeom = (() => {
  const parts = [[.075, .075, 1.5, 0], [.13, .1, .22, .8], [.12, .075, .2, -.82]], p = [], n = [], ix = [];
  for (const [a, b, len, z] of parts) {
    const g = new THREE.CylinderGeometry(a, b, len, 8).rotateX(Math.PI / 2).translate(0, 0, z), o = p.length / 3;
    p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (const i of g.index.array) ix.push(i + o); g.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix);
  g.userData.shared = true;
  return g;
})();
const _tubeMat = new THREE.MeshStandardMaterial({ color: 0x3e4632, roughness: .7, metalness: .2 });
export class Soldier {
  constructor(x, z) {
    this.type = 'soldier';
    this.hp = 8;
    this.maxHp = 8;
    this.dead = false;
    this.cooldown = 0.5 + Math.random();
    this.speed = 3.7;
    this._stride = SOLDIER_STRIDE;
    this._currentAnim = '';

    const root = new THREE.Group();
    root.position.set(x, 0, z);

    const biped = _cloneBiped(_templates.soldier);
    if (biped) {
      const box = new THREE.Box3().setFromObject(biped.root);
      const size = box.getSize(new THREE.Vector3());
      const targetH = 2.0; // (before scale.js: SOLDIER_H in the street)
      const s = targetH / size.y;
      biped.root.scale.setScalar(s);
      box.setFromObject(biped.root);
      biped.root.position.y = -box.min.y;
      // (the model faces +Z, as the mech's does. It was turned about: every soldier ran backwards and shot out of his back)
      const shade = _uniforms[_uniformN++ % _uniforms.length];
      biped.root.traverse((o) => {
        if (!o.isMesh) return;
        let m = shade.of.get(o.material);
        if (!m) { m = o.material.clone(); m.color.setHex(shade.color); shade.of.set(o.material, m); }
        o.material = m;
      });
      root.add(biped.root);
      this.mixer = biped.mixer;
      this._actions = biped.actions;
      // Start running
      if (biped.actions.run) { biped.actions.run.play(); this._currentAnim = 'run'; }
    } else {
      // Minimal fallback
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6a7a40, roughness: 0.95 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.5), bodyMat);
      torso.position.y = 1.4; root.add(torso);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.0, 0.3), bodyMat);
      legL.position.set(-0.18, 0.5, 0); root.add(legL);
      const legR = legL.clone(); legR.position.x = 0.18; root.add(legR);
      this.legL = legL; this.legR = legR;
      this.walkPhase = Math.random() * Math.PI * 2;
    }

    // Muzzle point for shooting
    this._muzzle = new THREE.Object3D();
    this._muzzle.position.set(0.3, 1.4, 0.8);
    root.add(this._muzzle);

    this.root = root;
    setupMilitary(this, 'soldier');
  }

  _playAnim(name) {
    if (!this._actions || this._currentAnim === name || !this._actions[name]) return;
    if (this._asleep) settleMixer(this);
    if (this._actions[this._currentAnim]) this._actions[this._currentAnim].fadeOut(0.15);
    this._actions[name].reset().fadeIn(0.15).play();
    this._currentAnim = name;
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    const p = this.root.position, dx = kaijuPos.x - p.x, dz = kaijuPos.z - p.z, dist = Math.hypot(dx, dz);
    if (dist < 4 * MINI.k) { this.damage(999, world); return; }
    const nx = dx / dist, nz = dz / dist;
    this.cooldown -= dt;
    if (dist > 64) this._burst = 0;
    const brace = (this._burst || 0) > 0, radial = dist > 38 ? 1 : dist < 20 ? -1 : 0;
    const flank = dist < 80 ? this._side * .55 : this._side * .22;
    this.tactic = brace ? 'fire' : radial < 0 ? 'fall-back' : 'skirmish';
    moveMilitary(this, dt, world, brace ? 0 : nx * radial - nz * flank, brace ? 0 : nz * radial + nx * flank, this.speed * (radial < 0 ? 1.2 : dist < 40 ? .55 : 1), .8); // (they sprint out from under the feet, and creep when holding a firing line)
    faceMilitary(this, this._moveSpeed > .5 && dist > 65 ? this._vx : nx, this._moveSpeed > .5 && dist > 65 ? this._vz : nz, dt, 5);
    if (this.cooldown <= 0 && dist < 60 && this._stagger <= 0) {
      if (!this._burst) this._burst = 2;
      muzzleShot(this, world, kaijuPos, 'rifle', .08, .2); this._burst--;
      this.cooldown = this._burst ? .18 : 1.5 + this._unitId % 4 * .12;
    }
    // The squad's rocket man (game.js marks one a squad in later waves): a flash at the tube, then a rocket
    if (this.rpg && !this._tube) {
      const t = this._tube = new THREE.Mesh(_tubeGeom, _tubeMat);
      t.position.set(-.3, 1.66, .06); t.rotation.x = -.18; this._visual.add(t);
      const end = this._tubeEnd = new THREE.Object3D(); end.position.z = .95; t.add(end); // (the rocket leaves from here, not from his rifle)
    }
    if (this.rpg && this._stagger <= 0) {
      this._rpgT = (this._rpgT ?? 2 + this._unitId % 4) - dt;
      if (this._rpgAim > 0) {
        if ((this._rpgAim -= dt) <= 0 && dist < 110 && !fireBlocked(this, world, kaijuPos)) { const gun = this._muzzle; this._muzzle = this._tubeEnd; muzzleShot(this, world, kaijuPos, 'rocket', .25, .5); this._muzzle = gun; }
      } else if (this._rpgT <= 0 && dist < 95 && dist > 16) {
        this._rpgT = 6 + this._unitId % 3 * .5; this._rpgAim = .55;
        this._tubeEnd.getWorldPosition(_aiVB);
        world.spawnHitPulse?.(_aiVB, 0xff5533);
      }
    }
    this._playAnim(this._moveSpeed < .3 ? 'stand' : dist < 60 ? 'runAndShoot' : 'run');
    if (this.legL) { const gait = Math.sin(this._tacticalTime * 11 + this._phase) * Math.min(1, this._moveSpeed / this.speed) * .6; this.legL.rotation.x = gait; this.legR.rotation.x = -gait; }
    animateMilitary(this, dt);
  }


  damage(amount, world) {
    damageMilitary(this, amount, world);
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    world.spawnSparks(this.root.position.clone().setY(.5), 4);
    if (!leaveWreck(this, world, 'fall')) { this.root.parent && this.root.parent.remove(this.root); disposeInstance(this.root); }
    world.onSoldierKilled?.();
  }
}

// -------------------------- Boss Mech --------------------------
// Massive boss enemy that appears every few waves.
export class BossMech {
  constructor(x, z) {
    this.type = 'boss';
    this.hp = 1500;
    this.maxHp = 1500;
    this.dead = false;
    this.armored = true;
    this.cooldown = 3.0;
    this.specialCooldown = 8.0;
    this.speed = 4.5;
    this._stride = BOSS_STRIDE;
    this._currentAnim = '';
    // Telegraphed attacks (see update): cannon volleys charge for
    // VOLLEY_WINDUP s with glowing muzzles before firing at where the
    // kaiju IS at release (dodge by moving); the ground pound shows a
    // growing red warning disc for SLAM_WINDUP s and only hits if the
    // kaiju is still inside SLAM_RADIUS when it lands.
    this._volleyT = 0;   // >0 while charging a volley
    this._slamT = 0;     // >0 while winding up a ground pound
    this._chargePulseT = 0;

    const root = new THREE.Group();
    root.position.set(x, 0, z);

    // Use the same mech GLB but scaled up massively for the boss
    const biped = _cloneBiped(_templates.mech);
    if (biped) {
      const box = new THREE.Box3().setFromObject(biped.root);
      const size = box.getSize(new THREE.Vector3());
      const targetH = 16.0; // massive boss
      const s = targetH / size.y;
      biped.root.scale.setScalar(s);
      // Its own livery instead of the mech's grey: near-black armour with the mech's lights
      // (chest core, joint discs, markers) glowing, from a repainted copy of the mech's
      // texture and a mask of those lights. (It was the whole texture multiplied by red.)
      // Memoized per source material so meshes sharing one share the clone.
      const livery = _templates.bossLivery, tintCache = new Map();
      this._liveryMats = [];
      biped.root.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const src = o.material;
        let m = tintCache.get(src);
        if (!m) {
          m = src.clone();
          if (livery) {
            m.map = livery.map; m.color.set(0xffffff);
            m.emissiveMap = livery.glow; m.emissive = new THREE.Color(BOSS_GLOW_COLOR.mk1);
            m.emissiveIntensity = 2.4; // (past the bloom threshold: the lights read as lit)
            m.metalness = 0.55; m.roughness = 0.42;
          } else {
            m.color.set(0x4a4e58); // no livery loaded: the mech's texture, darkened
          }
          tintCache.set(src, m);
          this._liveryMats.push(m);
        }
        o.material = m;
      });
      box.setFromObject(biped.root);
      biped.root.position.y = -box.min.y;
      root.add(biped.root);
      this.mixer = biped.mixer;
      this._actions = biped.actions;
      if (biped.actions.walk) { biped.actions.walk.play(); this._currentAnim = 'walk'; }
      else if (biped.actions.run) { biped.actions.run.play(); this._currentAnim = 'run'; }
    } else {
      // Minimal fallback
      const armor = new THREE.MeshStandardMaterial({ color: 0x556677, roughness: 0.4, metalness: 0.6 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(6.0, 6.0, 4.0), armor);
      torso.position.y = 11.0; torso.castShadow = true; root.add(torso);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7.0, 2.2), armor);
      legL.position.set(-1.6, 4.0, 0); root.add(legL);
      const legR = legL.clone(); legR.position.x = 1.6; root.add(legR);
      this.legL = legL; this.legR = legR;
      this.legPhase = 0;
    }

    // Muzzle points for dual-cannon fire
    this._muzzleL = new THREE.Object3D();
    this._muzzleL.position.set(-4.0, 12.5, 2.0);
    root.add(this._muzzleL);
    this._muzzleR = new THREE.Object3D();
    this._muzzleR.position.set(4.0, 12.5, 2.0);
    root.add(this._muzzleR);

    this.root = root;
    setupMilitary(this);
  }

  _playAnim(name) {
    if (!this._actions || this._currentAnim === name || !this._actions[name]) return;
    if (this._actions[this._currentAnim]) this._actions[this._currentAnim].fadeOut(0.25);
    this._actions[name].reset().fadeIn(0.25).play();
    this._currentAnim = name;
  }

  /** The colour its lights glow (BOSS_GLOW_COLOR). */
  setGlow(hex) {
    this._glowHex = hex;
    for (const m of this._liveryMats || []) if (m.emissiveMap) m.emissive.set(hex);
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    // Its lights breathe, and flare while it charges a volley or winds up a slam
    if (this._liveryMats) {
      this._glowT = (this._glowT || 0) + dt;
      const k = this._volleyT > 0 || this._slamT > 0 ? 4.2 + Math.sin(this._glowT * 26) * 1.2 : 2.4 + Math.sin(this._glowT * 2.6) * 0.5;
      for (const m of this._liveryMats) if (m.emissiveMap) m.emissiveIntensity = k;
    }
    this._attackHold = Math.max(0, this._attackHold - dt);
    const myPos = this.root.position;
    _aiVA.subVectors(kaijuPos, myPos); _aiVA.y = 0;
    const dist = _aiVA.length();
    if (dist > 0.001) _aiVA.divideScalar(dist);

    if (dist > 30 && this._volleyT <= 0 && this._slamT <= 0 && this._attackHold <= 0) {
      moveMilitary(this, dt, world, _aiVA.x, _aiVA.z, this.speed, 6);
      if (this._actions) {
        this._playAnim(dist > 60 ? (this._actions.runFast ? 'runFast' : 'run') : 'walk');
      } else if (this.legL) {
        this.legPhase = (this.legPhase || 0) + dt * 4;
        this.legL.position.y = 4.0 + Math.sin(this.legPhase) * 0.5;
        this.legR.position.y = 4.0 + Math.sin(this.legPhase + Math.PI) * 0.5;
      }
    } else {
      moveMilitary(this, dt, world, 0, 0, this.speed, 6);
      if (this._actions && this._volleyT <= 0 && this._slamT <= 0 && this._attackHold <= 0) this._playAnim('idle');
      else if (this.legL) { this.legL.position.y = 4.0; this.legR.position.y = 4.0; }
    }
    faceMilitary(this, _aiVA.x, _aiVA.z, dt, 1.5);
    animateMilitary(this, dt);

    const VOLLEY_WINDUP = 0.9, SLAM_WINDUP = 1.5, SLAM_RADIUS = 45;

    // Cannon volley: charge (glowing muzzles) -> fire 2 shells.
    this.cooldown -= dt;
    if (this._volleyT > 0) {
      this._volleyT -= dt;
      this._chargePulseT -= dt;
      if (this._chargePulseT <= 0) {
        this._chargePulseT = 0.18;
        for (const muzzle of [this._muzzleL, this._muzzleR]) {
          muzzle.getWorldPosition(_aiVB);
          world.spawnHitPulse(_aiVB.clone(), 0xff3322);
        }
      }
      if (this._volleyT <= 0) {
        this._attackHold = .8;
        if (this._actions) this._playAnim('attack');
        for (const muzzle of [this._muzzleL, this._muzzleR]) {
          muzzle.getWorldPosition(_aiVB);
          _aiVC.set(kaijuPos.x, aimY(kaijuPos.y) + 8 * MINI.k, kaijuPos.z).sub(_aiVB).normalize();
          world.spawnShell(_aiVB, _aiVC, 'boss');
          world.spawnMuzzleFlash(_aiVB, 0.6);
        }
      }
    } else if (this.cooldown <= 0 && dist < 160 && this._slamT <= 0) {
      this.cooldown = 2.8 + Math.random() * 0.8; // was a 1.2 s volley cadence
      this._volleyT = VOLLEY_WINDUP;
      this._chargePulseT = 0;
      world.onBossWindup?.('volley', this, VOLLEY_WINDUP);
    }

    // Special: telegraphed ground pound at close range.
    this.specialCooldown -= dt;
    if (this._slamT > 0) {
      this._slamT -= dt;
      if (this._slamT <= 0) {
        world.spawnShockwave(myPos.clone(), 0xff3333, SLAM_RADIUS);
        world.shake(1.0, 0.6);
        const dx = kaijuPos.x - myPos.x;
        const dz = kaijuPos.z - myPos.z;
        if (dx * dx + dz * dz < SLAM_RADIUS * SLAM_RADIUS) world.onBossSlam?.();
      }
    } else if (this.specialCooldown <= 0 && dist < 55 && this._volleyT <= 0) {
      this.specialCooldown = 9 + Math.random() * 3;
      this._slamT = SLAM_WINDUP; this._attackHold = SLAM_WINDUP + .35;
      this._warnFx = world.spawnBossTelegraph?.(myPos.clone(), SLAM_RADIUS, SLAM_WINDUP);
      world.onBossWindup?.('slam', this, SLAM_WINDUP);
      if (this._actions) this._playAnim('attack');
    }
  }

  damage(amount, world) {
    damageMilitary(this, amount, world);
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    this._warnFx?.cancel?.(); // (the red disc of a blow that never comes lay over the falling wreck)
    // Multi-stage death
    world.spawnExplosion(this.root.position.clone().setY(8), 2.5);
    world.shake(1.2, .8);
    // (it was gone in the frame it died, in the slow motion meant to show it)
    if (!leaveWreck(this, world, 'giant')) {
      world.spawnExplosion(this.root.position.clone().setY(12), 2.0);
      this.root.parent && this.root.parent.remove(this.root);
      disposeInstance(this.root);
    }
    world.onBossKilled?.();
  }
}

// The Havoc finale's boss: a land fortress, not a bigger mech. The hull is slow and turns
// slowly; its twin-gun turret tracks the kaiju on its own but cannot traverse past
// TURRET_ARC either side of the bow (so get behind it), its rocket racks reach anywhere
// (each rocket marks where it will land), and its hull crushes what is alongside. Below half
// health it fires faster and its rain grows.
// The model's parts are separate nodes, posed here every frame (no clips): `turret` yaws,
// `barrels` elevate and kick back on each shot, `rack_L` / `rack_R` raise to launch, `radar`
// spins; `muzzle_*` and `rocket_*` are the points the shots leave from.
const TURRET_ARC = 1.75, TURRET_RATE = 0.95;
const _wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const DREADNOUGHT_LENGTH = 36;
const MUZ = [0.38, 0.6];
export class Dreadnought {
  constructor(x, z) {
    this.type = 'boss';
    this.kind = 'dreadnought';
    this.hp = 2600;
    this.maxHp = 2600;
    this.dead = false;
    this.armored = true;
    this.speed = 3.4;
    this.cooldown = 4.0;         // main battery
    this.rainCooldown = 7.0;     // rocket rain
    this.specialCooldown = 6.0;  // hull crush
    this._volleyT = 0; this._slamT = 0; this._chargePulseT = 0;
    this._ripple = 0; this._rippleT = 0;   // second pair of a broadside
    this._rain = 0; this._rainT = 0;       // rockets still to launch
    this._smokeT = 0; this.overdrive = false;
    this._turretYaw = 0; this._gunPitch = 0; this._gunKick = 0; this._rackLift = 0; this._dustT = 0; this._rumble = Math.random() * 10;

    const root = new THREE.Group();
    root.position.set(x, 0, z);
    let len = DREADNOUGHT_LENGTH, wid = 18, tall = 13;
    const tpl = _templates.dreadnought && skinnedClone(_templates.dreadnought.scene);
    if (tpl) {
      const box = new THREE.Box3().setFromObject(tpl);
      const size = box.getSize(new THREE.Vector3());
      const s = DREADNOUGHT_LENGTH / Math.max(size.x, size.z);
      tpl.scale.setScalar(s);
      box.setFromObject(tpl);
      tpl.position.y = -box.min.y;
      root.add(tpl);
      len = size.z * s; wid = size.x * s; tall = size.y * s;
      const node = (n) => tpl.getObjectByName(n) || null;
      this._turret = node('turret'); this._barrels = node('barrels'); this._radar = node('radar');
      this._racks = [node('rack_L'), node('rack_R')].filter(Boolean);
      if (this._barrels) this._barrelRest = this._barrels.position.z;
      this._muzzleL = node('muzzle_L'); this._muzzleR = node('muzzle_R');
      this._rackL = node('rocket_L'); this._rackR = node('rocket_R');
    } else {
      const armor = new THREE.MeshStandardMaterial({ color: 0x4a5148, roughness: 0.6, metalness: 0.5 });
      const hull = new THREE.Mesh(new THREE.BoxGeometry(wid, 5, len), armor);
      hull.position.y = 3; hull.castShadow = true; root.add(hull);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 8), armor);
      tower.position.set(0, 9, -4); tower.castShadow = true; root.add(tower);
    }
    this.radius = Math.max(wid, len) / 2;
    this.height = tall;
    const mk = (px, py, pz) => { const o = new THREE.Object3D(); o.position.set(px, py, pz); root.add(o); return o; };
    // (the model's twin barrels and its two rocket racks, as fractions of its bounds)
    this._muzzleL ||= mk(-wid * 0.055, tall * MUZ[0], len * 0.49);
    this._muzzleR ||= mk(wid * 0.055, tall * MUZ[0], len * 0.49);
    this._rackL ||= mk(-wid * 0.34, tall * MUZ[1], -len * 0.02);
    this._rackR ||= mk(wid * 0.34, tall * MUZ[1], -len * 0.02);

    this.root = root;
    setupMilitary(this);
  }

  update(dt, world, kaijuPos) {
    if (this.dead || !(dt > 0)) return;
    observeTarget(this, kaijuPos, dt);
    this._attackHold = Math.max(0, (this._attackHold || 0) - dt);
    const myPos = this.root.position;
    _aiVA.subVectors(kaijuPos, myPos); _aiVA.y = 0;
    const dist = _aiVA.length();
    if (dist > 0.001) _aiVA.divideScalar(dist);
    if (!this.overdrive && this.hp < this.maxHp * 0.5) { this.overdrive = true; world.onBossPhase?.(this); }
    const pace = this.overdrive ? 0.7 : 1;

    // Grinds forward until it is in gun range; never stops turning onto its target
    const driving = dist > 62 && this._slamT <= 0;
    if (driving) moveMilitary(this, dt, world, Math.sin(this.root.rotation.y), Math.cos(this.root.rotation.y), this.speed, this.radius * 0.6);
    else moveMilitary(this, dt, world, 0, 0, this.speed, this.radius * 0.6);
    faceMilitary(this, _aiVA.x, _aiVA.z, dt, this.overdrive ? 0.55 : 0.42);
    animateMilitary(this, dt);
    // ---- the parts ----
    // Turret: traverses towards the kaiju at its own rate, stopped at the arc's ends.
    const want = _wrapPi(Math.atan2(_aiVA.x, _aiVA.z) - this.root.rotation.y);
    const reach = Math.max(-TURRET_ARC, Math.min(TURRET_ARC, want));
    const step = TURRET_RATE * (this.overdrive ? 1.3 : 1) * dt;
    this._turretYaw += Math.max(-step, Math.min(step, reach - this._turretYaw));
    // (how far off the guns' line the kaiju is: they fire only when laid on it)
    const aimOff = Math.abs(_wrapPi(want - this._turretYaw));
    const ease = 1 - Math.exp(-dt * 6);
    // Guns: elevate onto the kaiju's chest, kick back on a shot and run out again
    const pitch = Math.max(-0.1, Math.min(0.4, Math.atan2(aimY(kaijuPos.y) + 8 * MINI.k - this.height * MUZ[0], Math.max(20, dist))));
    this._gunPitch += (pitch - this._gunPitch) * ease;
    this._gunKick *= Math.exp(-dt * 5);
    // Racks: raised while a salvo is coming or leaving, stowed otherwise
    const lift = this._rain > 0 || this.rainCooldown < 1.4 ? 0.55 : 0;
    this._rackLift += (lift - this._rackLift) * (1 - Math.exp(-dt * 3.5));
    if (this._turret) this._turret.rotation.y = this._turretYaw;
    if (this._barrels) { this._barrels.rotation.x = -this._gunPitch; this._barrels.position.z = this._barrelRest - this._gunKick * 0.075; }
    for (const rack of this._racks || []) rack.rotation.x = -this._rackLift;
    if (this._radar) this._radar.rotation.y += dt * (this.overdrive ? 3.4 : 1.5);
    // Hull: the engine's shudder, harder under way, and dust off the tracks
    this._rumble += dt * (driving ? 38 : 21);
    if (this._visual) this._visual.position.y = Math.sin(this._rumble) * (driving ? 0.05 : 0.02);
    if (driving && (this._dustT -= dt) <= 0) {
      this._dustT = 0.45;
      const fx = Math.sin(this.root.rotation.y), fz = Math.cos(this.root.rotation.y), side = Math.random() < 0.5 ? -1 : 1;
      world.spawnSmoke?.(new THREE.Vector3(myPos.x - fx * this.radius * 0.9 + fz * side * this.radius * 0.45, 1.2, myPos.z - fz * this.radius * 0.9 - fx * side * this.radius * 0.45), 0.9);
    }

    if (this.overdrive && (this._smokeT -= dt) <= 0) {
      this._smokeT = 0.35;
      world.spawnSmoke?.(_aiVB.copy(myPos).setY(this.height * 0.8).clone(), 1.6);
    }

    // ---- main battery: a charged broadside of four shells, two and two ----
    const fire = () => {
      for (const muzzle of [this._muzzleL, this._muzzleR]) {
        muzzle.getWorldPosition(_aiVB);
        _aiVC.set(kaijuPos.x, aimY(kaijuPos.y) + 8 * MINI.k, kaijuPos.z).sub(_aiVB).normalize();
        world.spawnShell(_aiVB, _aiVC, 'boss');
        world.spawnMuzzleFlash(_aiVB, 1.6, _aiVC);
      }
      this._recoil = 1; this._gunKick = 1;
    };
    this.cooldown -= dt;
    if (this._ripple > 0 && (this._rippleT -= dt) <= 0) { this._ripple--; this._rippleT = 0.28; fire(); }
    if (this._volleyT > 0) {
      this._volleyT -= dt;
      if ((this._chargePulseT -= dt) <= 0) {
        this._chargePulseT = 0.16;
        for (const muzzle of [this._muzzleL, this._muzzleR]) { muzzle.getWorldPosition(_aiVB); world.spawnHitPulse(_aiVB.clone(), 0xff3322); }
      }
      if (this._volleyT <= 0) {
        if (aimOff < 0.2) { fire(); this._ripple = 1; this._rippleT = 0.28; }
      }
    } else if (this.cooldown <= 0 && dist < 190 && aimOff < 0.14) {
      this.cooldown = (3.4 + Math.random() * 0.8) * pace;
      this._volleyT = 1.0; this._chargePulseT = 0;
      world.onBossWindup?.('volley', this, 1.0);
    }

    // ---- rocket rain: lobbed rockets, each with its own landing mark ----
    this.rainCooldown -= dt;
    if (this._rain > 0 && (this._rainT -= dt) <= 0) {
      this._rain--; this._rainT = 0.2;
      (this._rain % 2 ? this._rackL : this._rackR).getWorldPosition(_aiVB);
      const a = Math.random() * Math.PI * 2, r = this._rain === 0 ? 0 : 8 + Math.random() * 22;
      // (the last one is aimed where the kaiju is heading: keep moving, and change direction)
      const lead = this._rain === 0 ? 2.2 : 1.0;
      _aiVC.set(kaijuPos.x + Math.cos(a) * r + (this._targetVX || 0) * lead, 0, kaijuPos.z + Math.sin(a) * r + (this._targetVZ || 0) * lead);
      world.spawnArtilleryShell?.(_aiVB.clone(), _aiVC.clone());
      world.spawnMuzzleFlash(_aiVB, 0.5);
    } else if (this.rainCooldown <= 0 && dist < 260 && this._rain <= 0) {
      this.rainCooldown = (10 + Math.random() * 3) * pace;
      this._rain = this.overdrive ? 8 : 5; this._rainT = 1.1; // (the racks come up first)
      world.onBossWindup?.('rain', this, 1.1);
    }

    // ---- hull crush: what stands alongside it gets run down ----
    const CRUSH_WINDUP = 1.3, CRUSH_RADIUS = this.radius + 14;
    this.specialCooldown -= dt;
    if (this._slamT > 0) {
      this._slamT -= dt;
      if (this._slamT <= 0) {
        world.spawnShockwave(myPos.clone(), 0xff5522, CRUSH_RADIUS);
        world.shake(1.1, 0.6);
        const dx = kaijuPos.x - myPos.x, dz = kaijuPos.z - myPos.z;
        if (dx * dx + dz * dz < CRUSH_RADIUS * CRUSH_RADIUS) world.onBossSlam?.();
      }
    } else if (this.specialCooldown <= 0 && dist < CRUSH_RADIUS - 4) {
      this.specialCooldown = (7 + Math.random() * 3) * pace;
      this._slamT = CRUSH_WINDUP;
      this._warnFx = world.spawnBossTelegraph?.(myPos.clone(), CRUSH_RADIUS, CRUSH_WINDUP);
      world.onBossWindup?.('slam', this, CRUSH_WINDUP);
    }
  }

  damage(amount, world) {
    damageMilitary(this, amount, world);
  }

  die(world) {
    if (this.dead) return;
    this.dead = true;
    this._warnFx?.cancel?.();
    const p = this.root.position, fx = Math.sin(this.root.rotation.y), fz = Math.cos(this.root.rotation.y);
    for (const k of [-0.4, -0.15, 0.15, 0.4]) world.spawnExplosion(new THREE.Vector3(p.x + fx * k * DREADNOUGHT_LENGTH, 6 + Math.abs(k) * 8, p.z + fz * k * DREADNOUGHT_LENGTH), 2.6);
    world.shake(2.0, 1.2);
    if (!leaveWreck(this, world, 'titan')) { this.root.parent && this.root.parent.remove(this.root); disposeInstance(this.root); }
    world.onBossKilled?.();
  }
}


/** Loaded enemy templates, for tools/smoke_test.mjs (read-only). */
export function getTemplateStats() {
  const anims = (t) => (t ? Object.keys(t.animations) : []);
  return {
    ...Object.fromEntries(Object.keys(ARMY).map((k) => [k, !!_templates[k]])),
    dreadnought: !!_templates.dreadnought,
    soldier: { loaded: anims(_templates.soldier), expected: Object.keys(SOLDIER_ANIMS) },
    mech: { loaded: anims(_templates.mech), expected: Object.keys(MECH_ANIMS) },
  };
}
